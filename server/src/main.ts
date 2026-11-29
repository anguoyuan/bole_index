import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { SignJWT } from 'jose';
import { bindingNonce, isHex, isValidOrcid, normalizeArxivId, normalizeOrcid, type VoteBody } from '@bole/core';
import { config } from './config.ts';
import { DEV_CLIENT, DEV_ISSUER, loadGenesis } from './genesis.ts';
import { Store } from './store.ts';
import { App, HttpError } from './app.ts';
import { KuboIpfs, LocalIpfs } from './ipfs.ts';
import { Chain } from './chain.ts';
import { Router, html, json, rateLimiter, readBody, readJson, redirect, serveStatic } from './http.ts';

const { genesis, hash, oracle, devIssuer } = await loadGenesis(config);
const store = new Store(config.dataDir);
const ipfs = config.kuboUrls.length ? new KuboIpfs(config.kuboUrls) : new LocalIpfs();
const { rpcUrl, contract, publisherKey, chainId } = config.chain;
const chain = rpcUrl && contract && publisherKey ? new Chain({ rpcUrl, chainId, contract, publisherKey }) : null;
if (!config.devMode && !config.unanchored && (!chain || ipfs.kind !== 'kubo')) {
  throw new Error('production mode requires CHAIN_RPC_URL, ANCHOR_CONTRACT, PUBLISHER_PRIVATE_KEY and KUBO_URLS (or UNANCHORED=1 for a pilot)');
}

const app = new App({ cfg: config, genesis, genesisHash: hash, store, oracle, ipfs, chain });
await app.replay();
await app.reconcileWithChain();

// --------------------------------------------------------------- ORCID login

const pending = new Map<string, { pub: string; at: number }>();
function takePending(state: string | null) {
  const p = state ? pending.get(state) : undefined;
  if (state) pending.delete(state);
  if (!p || Date.now() - p.at > 15 * 60_000) throw new HttpError(400, 'login session expired, please try again');
  return p;
}

async function bindAndRedirect(res: Parameters<typeof redirect>[0], orcid: string, pub: string, idToken: string) {
  if (app.ledger.bindings.get(orcid)?.pub !== pub) await app.submitBind(orcid, pub, idToken);
  redirect(res, `/#/bound/${orcid}`);
}

const voteLimit = rateLimiter(20, config.trustedProxies);
const router = new Router();

router.on('GET', '/auth/orcid/start', (_req, res, _m, url) => {
  const pub = url.searchParams.get('pub') ?? '';
  if (!isHex(pub, 32)) throw new HttpError(400, 'pub must be a 32-byte hex Ed25519 public key');
  const state = randomBytes(16).toString('hex');
  pending.set(state, { pub, at: Date.now() });
  if (pending.size > 10_000) pending.delete(pending.keys().next().value!);
  if (config.devMode) return redirect(res, `/dev/orcid?state=${state}&lang=${url.searchParams.get('lang') === 'zh' ? 'zh' : 'en'}`);
  const q = new URLSearchParams({
    client_id: genesis.orcid.clientId,
    response_type: 'code',
    scope: 'openid',
    redirect_uri: `${config.publicUrl}/auth/orcid/callback`,
    state,
    nonce: bindingNonce(pub),
  });
  redirect(res, `${genesis.orcid.issuer}/oauth/authorize?${q}`);
});

router.on('GET', '/auth/orcid/callback', async (_req, res, _m, url) => {
  try {
    if (url.searchParams.get('error')) throw new Error(url.searchParams.get('error_description') ?? 'ORCID login cancelled');
    const { pub } = takePending(url.searchParams.get('state'));
    const tokenRes = await fetch(`${genesis.orcid.issuer}/oauth/token`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: genesis.orcid.clientId,
        client_secret: config.orcid.clientSecret ?? '',
        grant_type: 'authorization_code',
        code: url.searchParams.get('code') ?? '',
        redirect_uri: `${config.publicUrl}/auth/orcid/callback`,
      }),
    });
    const tok = (await tokenRes.json()) as { id_token?: string; orcid?: string; error_description?: string };
    if (!tokenRes.ok || !tok.id_token || !tok.orcid) throw new Error(tok.error_description ?? 'ORCID token exchange failed');
    await bindAndRedirect(res, tok.orcid, pub, tok.id_token);
  } catch (e) {
    redirect(res, `/#/error/${encodeURIComponent((e as Error).message)}`);
  }
});

if (config.devMode && devIssuer) {
  router.on('GET', '/dev/orcid', (_req, res, _m, url) => {
    const state = (url.searchParams.get('state') ?? '').replace(/[^0-9a-f]/g, '');
    const zh = url.searchParams.get('lang') === 'zh';
    html(res, `<!doctype html><meta charset="utf-8"><title>Dev ORCID</title>
<body style="font:16px system-ui;max-width:34em;margin:4em auto;line-height:1.6">
<h2>${zh ? '本地模拟 ORCID 登录（仅开发模式）' : 'Simulated ORCID sign-in (dev mode only)'}</h2>
<p>${zh ? '生产环境中这一步由 orcid.org 完成，令牌由 ORCID 的私钥签名。' : 'In production this step happens on orcid.org, and the token is signed with ORCID’s private key.'}</p>
<form method="post" action="/dev/orcid"><input type="hidden" name="state" value="${state}">
<label>ORCID iD <input name="orcid" value="0000-0002-1825-0097" size="22"></label>
<button>${zh ? '登录' : 'Sign in'}</button></form>
<p style="color:#666">${zh ? '可用的测试 iD' : 'Test iDs you can use'}: 0000-0002-1825-0097, 0000-0002-1694-233X, 0000-0001-5109-3700</p></body>`);
  });
  router.on('POST', '/dev/orcid', async (req, res) => {
    try {
      const form = new URLSearchParams(await readBody(req));
      const orcid = normalizeOrcid(form.get('orcid') ?? '');
      if (!orcid) throw new Error('invalid ORCID iD (check digit)');
      const { pub } = takePending(form.get('state'));
      const idToken = await new SignJWT({ nonce: bindingNonce(pub) })
        .setProtectedHeader({ alg: 'RS256', kid: devIssuer.kid })
        .setIssuer(DEV_ISSUER)
        .setAudience(DEV_CLIENT)
        .setSubject(orcid)
        .setIssuedAt()
        .setExpirationTime('10m')
        .sign(devIssuer.privateKey);
      await bindAndRedirect(res, orcid, pub, idToken);
    } catch (e) {
      redirect(res, `/#/error/${encodeURIComponent((e as Error).message)}`);
    }
  });
  router.on('POST', '/dev/anchor', async (_req, res) => json(res, 200, { batch: await app.anchorPending() }));
}

// ----------------------------------------------------------------------- API

router.on('GET', '/api/genesis', (_req, res) =>
  json(res, 200, {
    genesis,
    genesisHash: hash,
    devMode: config.devMode,
    unanchored: !config.devMode && !chain,
    chain: chain ? { chainId, contract, explorer: config.chain.explorer } : null,
    ipfsGateway: config.ipfsGateway,
  }),
);

router.on('GET', '/api/stats', (_req, res) => json(res, 200, app.stats()));

router.on('GET', /^\/api\/me\/([0-9X-]+)$/, (_req, res, m) => {
  if (!isValidOrcid(m[1])) throw new HttpError(400, 'invalid ORCID iD');
  json(res, 200, app.me(m[1]));
});

router.on('GET', '/api/leaderboard', (_req, res, _m, url) =>
  json(res, 200, app.ledger.leaderboard(Math.min(500, Number(url.searchParams.get('limit') ?? 100)))),
);

router.on('GET', '/api/papers', (_req, res) => {
  const list = [...app.ledger.papers.values()]
    .map((p) => ({ arxiv: p.arxiv, title: p.title, citations: p.citations, votes: p.votes, recognition: p.citations + p.votes }))
    .sort((a, b) => b.votes - a.votes || b.recognition - a.recognition)
    .slice(0, 200);
  json(res, 200, list);
});

router.on('GET', /^\/api\/papers\/(.+)$/, async (_req, res, m) => {
  const id = normalizeArxivId(decodeURIComponent(m[1]));
  if (!id) throw new HttpError(400, 'not a valid arXiv identifier');
  const p = app.ledger.papers.get(id);
  if (p) return json(res, 200, { ...p, recognition: p.citations + p.votes, known: true });
  const info = await app.preview(id).catch((e) => {
    throw new HttpError(503, `lookup failed: ${(e as Error).message}`);
  });
  if (!info) throw new HttpError(404, `arXiv:${id} does not exist`);
  json(res, 200, { ...info, votes: 0, recognition: info.citations, known: false });
});

router.on('POST', '/api/votes', async (req, res) => {
  voteLimit(req);
  const { body, sig } = await readJson<{ body: VoteBody; sig: string }>(req);
  const r = await app.submitVote(body, sig);
  json(res, 201, { seq: r.entry.seq, recognitionAtVote: r.recognitionAtVote, entry: r.entry });
});

router.on('GET', '/api/log', (_req, res, _m, url) =>
  json(res, 200, app.log(Math.max(0, Number(url.searchParams.get('from') ?? 0)), Number(url.searchParams.get('limit') ?? 100))),
);

router.on('GET', '/api/batches', (_req, res) => json(res, 200, app.batches));

router.on('GET', /^\/api\/proof\/(\d+)$/, (_req, res, m) => json(res, 200, app.proof(Number(m[1]))));

/** Mirror of every batch document this server published; content is checked against the on-chain root by verifiers. */
router.on('GET', /^\/ipfs\/([A-Za-z0-9-]+)$/, (_req, res, m) => {
  const bytes = app.readBlob(m[1]);
  if (!bytes) throw new HttpError(404, 'unknown cid');
  res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=31536000, immutable' });
  res.end(bytes);
});

const server = createServer((req, res) => void router.handle(req, res, serveStatic(config.webDir)));
server.listen(config.port, () => {
  console.log(`伯乐指数 server on ${config.publicUrl} (${config.devMode ? 'DEV MODE' : chain ? 'production' : 'UNANCHORED pilot'}; ipfs=${ipfs.kind}; chain=${chain ? chainId : 'none'})`);
  console.log(`genesis ${hash}`);
});

// ------------------------------------------------------------- background jobs

const every = (ms: number, fn: () => Promise<unknown>, name: string) =>
  setInterval(() => fn().catch((e) => console.error(`[${name}]`, (e as Error).message)), ms).unref();

every(config.batchIntervalMs, () => app.anchorPending(), 'batch');
every(Math.min(config.paperRefreshMs, 3600_000), () => app.refreshPapers(), 'oracle');

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    console.log('shutting down');
    server.close(() => process.exit(0));
  });
}

/**
 * End-to-end test of the whole system on a local chain:
 *   hardhat node → deploy BoleAnchor → server (dev ORCID, offline citations)
 *   → bind two scholars → votes, forgeries, limits → anchor a batch
 *   → bole-verify rebuilds every score from chain + IPFS and matches the server
 *   → tamper with the stored batch → bole-verify must fail.
 *
 * Run: npm run build -w @bole/contracts && node scripts/e2e.ts
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import { PROTOCOL, generateKeyPair, signBody, genesisHash, type Genesis, type KeyPair, type VoteBody } from '@bole/core';

const root = fileURLToPath(new URL('..', import.meta.url));
const data = mkdtempSync(join(tmpdir(), 'bole-e2e-'));
const RPC_PORT = 8546;
const PORT = 8799;
const RPC = `http://127.0.0.1:${RPC_PORT}`;
const BASE = `http://127.0.0.1:${PORT}`;
// Hardhat's well-known first dev account. Never use on a real network.
const DEV_KEY = '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80';
const ALICE = '0000-0002-1825-0097';
const BOB = '0000-0002-1694-233X';

const children: ChildProcess[] = [];
function start(cmd: string, args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv; shell?: boolean } = {}) {
  const spawnOpts = { cwd: opts.cwd ?? root, env: { ...process.env, ...opts.env } };
  const c = opts.shell ? spawn([cmd, ...args].join(' '), { ...spawnOpts, shell: true }) : spawn(cmd, args, spawnOpts);
  c.stdout?.on('data', (d) => process.env.E2E_VERBOSE && process.stdout.write(`  | ${d}`));
  c.stderr?.on('data', (d) => process.stderr.write(`  ! ${d}`));
  children.push(c);
  return c;
}
function stopAll() {
  for (const c of children) {
    if (c.pid === undefined || c.exitCode !== null) continue;
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F']);
    else c.kill('SIGTERM');
  }
}
async function waitFor(what: string, fn: () => Promise<boolean>, ms = 60_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await fn().catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`timed out waiting for ${what}`);
}
const step = (s: string) => console.log(`\n▶ ${s}`);

async function devLogin(orcid: string, pub: string) {
  const r1 = await fetch(`${BASE}/auth/orcid/start?pub=${pub}`, { redirect: 'manual' });
  const state = new URL(r1.headers.get('location')!, BASE).searchParams.get('state')!;
  const r2 = await fetch(`${BASE}/dev/orcid`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ state, orcid }),
  });
  assert.equal(r2.headers.get('location'), `/#/bound/${orcid}`);
}

async function vote(orcid: string, arxiv: string, key: KeyPair, signer: KeyPair = key) {
  const body: VoteBody = { type: 'vote', protocol: PROTOCOL, orcid, arxiv, ts: Date.now(), pub: key.publicKey };
  const r = await fetch(`${BASE}/api/votes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ body, sig: signBody(body, signer.secretKey) }),
  });
  return { status: r.status, json: (await r.json()) as { error?: string; recognitionAtVote?: number; seq?: number } };
}

function verify(contract: string): { code: number; out: string } {
  const r = spawnSync(
    process.execPath,
    ['verifier/src/cli.ts', '--rpc', RPC, '--contract', contract, '--genesis', join(data, 'genesis.json'), '--gateway', BASE, '--compare', BASE],
    { cwd: root, encoding: 'utf8' },
  );
  return { code: r.status ?? -1, out: r.stdout + r.stderr };
}

try {
  step('start local chain');
  start('npx', ['hardhat', 'node', '--port', String(RPC_PORT)], { cwd: join(root, 'contracts'), shell: true });
  await waitFor('hardhat node', async () => (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' })).ok);

  step('create dev genesis');
  process.env.DATA_DIR = data;
  process.env.DEV_MODE = '1';
  const { config } = await import('../server/src/config.ts');
  const { loadGenesis } = await import('../server/src/genesis.ts');
  const { hash } = await loadGenesis(config);
  const genesis = JSON.parse(readFileSync(join(data, 'genesis.json'), 'utf8')) as Genesis;
  assert.equal(genesisHash(genesis), hash);

  step('deploy BoleAnchor');
  const artifact = JSON.parse(readFileSync(join(root, 'contracts/artifacts/contracts/BoleAnchor.sol/BoleAnchor.json'), 'utf8'));
  const account = privateKeyToAccount(DEV_KEY);
  const wallet = createWalletClient({ chain: hardhat, transport: http(RPC), account });
  const pub = createPublicClient({ chain: hardhat, transport: http(RPC) });
  const tx = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [`0x${hash}`, [account.address]] });
  const contract = (await pub.waitForTransactionReceipt({ hash: tx })).contractAddress!;
  console.log(`  contract ${contract}`);

  step('start server');
  start(process.execPath, ['server/src/main.ts'], {
    env: {
      DATA_DIR: data,
      DEV_MODE: '1',
      PORT: String(PORT),
      CITATION_SOURCES: process.env.CITATION_SOURCES ?? 'offline',
      CHAIN_RPC_URL: RPC,
      CHAIN_ID: '31337',
      ANCHOR_CONTRACT: contract,
      PUBLISHER_PRIVATE_KEY: DEV_KEY,
      BATCH_INTERVAL_MS: String(3600_000),
    },
  });
  await waitFor('server', async () => (await fetch(`${BASE}/api/stats`)).ok);

  step('ORCID binding (OpenID nonce commits to the browser key)');
  const alice = generateKeyPair();
  const bob = generateKeyPair();
  await devLogin(ALICE, alice.publicKey);
  await devLogin(BOB, bob.publicKey);
  const me = (await (await fetch(`${BASE}/api/me/${ALICE}`)).json()) as { binding: { pub: string } };
  assert.equal(me.binding.pub, alice.publicKey);

  step('votes');
  let r = await vote(ALICE, '1706.03762', alice);
  assert.equal(r.status, 201, r.json.error);
  assert.equal(r.json.recognitionAtVote, 0);
  r = await vote(BOB, '1706.03762', bob);
  assert.equal(r.json.recognitionAtVote, 1, 'Alice’s vote counts toward recognition');
  r = await vote(ALICE, '2501.00001', alice);
  assert.equal(r.status, 201);

  step('rules are enforced');
  r = await vote(ALICE, '2401.00002', alice);
  assert.equal(r.status, 400);
  assert.match(r.json.error!, /monthly limit/);
  r = await vote(BOB, '1706.03762', bob);
  assert.match(r.json.error!, /already voted/);
  r = await vote(BOB, '2401.00002', bob, alice); // claims Bob's key, signed with Alice's
  assert.match(r.json.error!, /bad vote signature/);
  r = await vote(BOB, '2401.00002', alice); // Alice's key is not bound to Bob
  assert.match(r.json.error!, /currently bound key/);

  const stats = (await (await fetch(`${BASE}/api/stats`)).json()) as { papers: number };
  assert.equal(stats.papers, 2, 'rejected votes must not trigger paper snapshots');

  const board = (await (await fetch(`${BASE}/api/leaderboard`)).json()) as { orcid: string; index: number }[];
  // 1706.03762: recognition 2 now; Alice voted at 0 (→1), Bob at 1. 2501.00001: recognition 1, Alice at 0.
  assert.deepEqual(board.map((x) => [x.orcid, x.index]), [[ALICE, 3], [BOB, 2]]);

  step('anchor batch on chain');
  const a = (await (await fetch(`${BASE}/dev/anchor`, { method: 'POST' })).json()) as { batch: { cid: string; txHash: string; toSeq: number } };
  assert.ok(a.batch.txHash, 'anchored on chain');
  console.log(`  batch cid=${a.batch.cid} tx=${a.batch.txHash}`);

  step('inclusion proof');
  const proof = (await (await fetch(`${BASE}/api/proof/3`)).json()) as { anchored: boolean };
  assert.ok(proof.anchored);

  step('independent verifier rebuilds the index from chain + IPFS');
  let v = verify(contract);
  console.log(v.out.split('\n').map((l) => '  ' + l).join('\n'));
  assert.equal(v.code, 0);
  assert.match(v.out, /server leaderboard matches/);

  step('tampering with stored data is detected');
  const blobDir = join(data, 'ipfs');
  const file = join(blobDir, readdirSync(blobDir)[0]);
  const original = readFileSync(file, 'utf8');
  writeFileSync(file, original.replace('"citations":0', '"citations":99999'));
  v = verify(contract);
  assert.notEqual(v.code, 0);
  assert.match(v.out, /do not match on-chain Merkle root/);
  console.log('  ✓ verifier rejected the tampered batch');
  writeFileSync(file, original);

  console.log('\n✅ end-to-end test passed');
} catch (e) {
  console.error('\n❌ end-to-end test failed:', e);
  process.exitCode = 1;
} finally {
  stopAll();
}

#!/usr/bin/env node
/**
 * bole-verify — rebuilds the entire Bole Index from public data only:
 *   1. reads every batch anchor from the BoleAnchor contract on Base;
 *   2. fetches each batch document from IPFS (local node or gateways);
 *   3. checks it against the on-chain Merkle root, sequence range and time window;
 *   4. replays every entry through the same rule engine (@bole/core) — verifying
 *      ORCID-signed bindings and voter-signed votes — and prints the scores.
 *
 * With --pin it also pins every batch to a local Kubo node: this is how the
 * participating institutions keep independent copies of the whole ledger.
 *
 * Usage:
 *   node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x... \
 *        --genesis genesis.json [--gateway https://ipfs.io,https://dweb.link] \
 *        [--kubo http://127.0.0.1:5001 --pin] [--orcid 0000-...] [--compare https://bole.example]
 *        [--json state.json] [--watch 600]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createPublicClient, http } from 'viem';
import {
  Ledger,
  boleAnchorAbi,
  checkBatch,
  genesisHash,
  type AnchoredBatch,
  type BatchDocument,
  type Genesis,
} from '@bole/core';

const { values: opt } = parseArgs({
  options: {
    rpc: { type: 'string', default: 'https://mainnet.base.org' },
    contract: { type: 'string' },
    genesis: { type: 'string' },
    gateway: { type: 'string', default: 'https://ipfs.io,https://dweb.link' },
    kubo: { type: 'string' },
    pin: { type: 'boolean', default: false },
    orcid: { type: 'string' },
    compare: { type: 'string' },
    json: { type: 'string' },
    top: { type: 'string', default: '20' },
    watch: { type: 'string' },
  },
});

if (!opt.contract || !opt.genesis) {
  console.error('required: --contract <address> --genesis <file or URL>');
  process.exit(2);
}

async function loadText(src: string): Promise<string> {
  if (/^https?:\/\//.test(src)) {
    const r = await fetch(src);
    if (!r.ok) throw new Error(`${src}: HTTP ${r.status}`);
    return r.text();
  }
  return readFileSync(src, 'utf8');
}

async function fetchCid(cid: string): Promise<string> {
  const errors: string[] = [];
  if (opt.kubo) {
    try {
      const r = await fetch(`${opt.kubo}/api/v0/cat?arg=${cid}`, { method: 'POST', signal: AbortSignal.timeout(30_000) });
      if (r.ok) return await r.text();
      errors.push(`kubo ${r.status}`);
    } catch (e) {
      errors.push(`kubo ${(e as Error).message}`);
    }
  }
  for (const gw of opt.gateway!.split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)) {
    try {
      const r = await fetch(`${gw}/ipfs/${cid}`, { signal: AbortSignal.timeout(60_000) });
      if (r.ok) return await r.text();
      errors.push(`${gw} ${r.status}`);
    } catch (e) {
      errors.push(`${gw} ${(e as Error).message}`);
    }
  }
  throw new Error(`could not fetch ${cid}: ${errors.join('; ')}`);
}

async function pin(cid: string): Promise<void> {
  const r = await fetch(`${opt.kubo}/api/v0/pin/add?arg=${cid}`, { method: 'POST', signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`pin ${cid}: HTTP ${r.status} ${await r.text()}`);
}

async function run(): Promise<boolean> {
  const genesis = JSON.parse(await loadText(opt.genesis!)) as Genesis;
  const gHash = genesisHash(genesis);
  const client = createPublicClient({ transport: http(opt.rpc) });
  const address = opt.contract as `0x${string}`;
  const read = <T>(functionName: string, args: unknown[] = []) =>
    client.readContract({ address, abi: boleAnchorAbi, functionName, args } as never) as Promise<T>;

  const problems: string[] = [];
  const onchainGenesis = (await read<string>('genesisHash')).slice(2);
  if (onchainGenesis !== gHash) problems.push(`genesis mismatch: contract ${onchainGenesis}, file ${gHash}`);

  const count = Number(await read<bigint>('batchCount'));
  const ledger = new Ledger(genesis);
  let prevRoot = '';
  let prevAnchoredAt = genesis.startsAt;

  for (let i = 0; i < count; i++) {
    const b = await read<{ root: string; fromSeq: bigint; toSeq: bigint; timestamp: bigint; publisher: string; cid: string }>('getBatch', [BigInt(i)]);
    const onchain: AnchoredBatch = {
      index: i,
      root: b.root.slice(2),
      fromSeq: Number(b.fromSeq),
      toSeq: Number(b.toSeq),
      anchoredAt: Number(b.timestamp) * 1000,
      cid: b.cid,
      publisher: b.publisher,
    };
    let doc: BatchDocument;
    try {
      doc = JSON.parse(await fetchCid(onchain.cid)) as BatchDocument;
    } catch (e) {
      problems.push(`batch ${i}: ${(e as Error).message}`);
      console.error(`✗ batch ${i}: unavailable — cannot continue replay past this point`);
      break;
    }
    const errs = checkBatch(doc, onchain, { genesisHash: gHash, prevRoot, prevAnchoredAt, slackMs: genesis.timestampSlackMs });
    if (errs.length) {
      problems.push(...errs.map((e) => `batch ${i}: ${e}`));
      console.error(`✗ batch ${i}: ${errs.join('; ')}`);
      if (errs.some((e) => /root|count|seq/.test(e))) break;
    }
    for (const entry of doc.entries) await ledger.apply(entry);
    if (opt.pin && opt.kubo) await pin(onchain.cid);
    console.log(`✓ batch ${i}  seq ${onchain.fromSeq}–${onchain.toSeq}  ${new Date(onchain.anchoredAt).toISOString()}  ${onchain.cid}${opt.pin ? '  pinned' : ''}`);
    prevRoot = onchain.root;
    prevAnchoredAt = onchain.anchoredAt;
  }

  console.log(`\n${count} batches, ${ledger.nextSeq} entries, ${ledger.bindings.size} scholars, ${ledger.papers.size} papers`);
  if (ledger.rejections.length) {
    console.log(`\n${ledger.rejections.length} entries in the log break a rule and were not counted:`);
    for (const r of ledger.rejections.slice(0, 50)) console.log(`  seq ${r.seq} (${r.type}): ${r.reason}`);
  }

  if (opt.orcid) {
    const s = ledger.score(opt.orcid);
    console.log(`\n${opt.orcid}  伯乐指数 = ${s.index.toFixed(4)}`);
    for (const h of s.holdings) {
      console.log(`  arXiv:${h.arxiv}  投票时承认度 ${h.recognitionAtVote}  现在 ${h.recognitionNow}  价值 ${h.value.toFixed(4)}  ${h.title}`);
    }
  } else {
    console.log(`\n伯乐指数 top ${opt.top}:`);
    ledger.leaderboard(Number(opt.top)).forEach((r, i) => console.log(`  ${String(i + 1).padStart(3)}. ${r.orcid}  ${r.index.toFixed(4)}  (${r.votes} votes)`));
  }

  if (opt.compare) {
    const theirs = (await (await fetch(`${opt.compare.replace(/\/$/, '')}/api/leaderboard?limit=500`)).json()) as { orcid: string; index: number }[];
    const anchoredThrough = ledger.nextSeq - 1;
    const stats = (await (await fetch(`${opt.compare.replace(/\/$/, '')}/api/stats`)).json()) as { anchoredThroughSeq: number; entries: number };
    if (stats.entries - 1 !== anchoredThrough) {
      console.log(`\nnote: server has ${stats.entries} entries, ${stats.entries - 1 - anchoredThrough} not yet anchored; scores may differ until the next batch.`);
    } else {
      const mine = new Map(ledger.leaderboard(500).map((r) => [r.orcid, r.index]));
      const diff = theirs.filter((r) => Math.abs((mine.get(r.orcid) ?? 0) - r.index) > 1e-9);
      if (diff.length) problems.push(`server leaderboard differs for ${diff.length} scholars: ${diff.slice(0, 5).map((d) => d.orcid).join(', ')}`);
      else console.log(`\n✓ server leaderboard matches the independently computed one`);
    }
  }

  if (opt.json) {
    const scores = [...ledger.holdings.keys()].map((o) => ledger.score(o));
    writeFileSync(opt.json, JSON.stringify({ genesisHash: gHash, batches: count, entries: ledger.nextSeq, rejections: ledger.rejections, scores, papers: [...ledger.papers.values()] }, null, 2));
    console.log(`\nfull state written to ${opt.json}`);
  }

  if (problems.length) {
    console.error(`\n✗ ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    return false;
  }
  console.log('\n✓ ledger verified: every batch matches its on-chain root and every score follows from signed entries');
  return true;
}

if (opt.watch) {
  const ms = Number(opt.watch) * 1000;
  for (;;) {
    await run().catch((e) => console.error('run failed:', (e as Error).message));
    await new Promise((r) => setTimeout(r, ms));
  }
} else {
  process.exit((await run()) ? 0 : 1);
}

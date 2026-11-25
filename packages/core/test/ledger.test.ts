import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ledger, generateKeyPair, buildBatch, checkBatch, genesisHash, type Entry } from '../src/index.ts';
import { makeWorld, ALICE, BOB, CAROL } from './helpers.ts';

async function applyAll(ledger: Ledger, entries: Entry[]) {
  const reasons = [];
  for (const e of entries) reasons.push(await ledger.apply(e));
  return reasons;
}

test('the example from the rules: vote at recognition 8, later 8000 → worth 1000', async () => {
  const w = await makeWorld();
  const ledger = new Ledger(w.genesis);
  const alice = generateKeyPair();
  const r = await applyAll(ledger, [
    await w.bind(ALICE, alice.publicKey),
    w.paper('2301.00001', 8),
    w.vote(ALICE, '2301.00001', alice),
  ]);
  assert.deepEqual(r, [null, null, null]);
  assert.equal(ledger.score(ALICE).holdings[0].recognitionAtVote, 8);
  // A year later: 7999 citations + Alice's own vote = 8000.
  await ledger.apply(w.paper('2301.00001', 7999, [], Date.UTC(2027, 0, 10)));
  assert.equal(ledger.recognition('2301.00001'), 8000);
  assert.equal(ledger.score(ALICE).index, 1000);
});

test('late voters on famous papers earn almost nothing; votes themselves add recognition', async () => {
  const w = await makeWorld();
  const ledger = new Ledger(w.genesis);
  const a = generateKeyPair();
  const b = generateKeyPair();
  await applyAll(ledger, [
    await w.bind(ALICE, a.publicKey),
    await w.bind(BOB, b.publicKey),
    w.paper('2301.00001', 0),
    w.vote(ALICE, '2301.00001', a), // recognition 0 → treated as 1 share
    w.vote(BOB, '2301.00001', b), // recognition 1 (Alice's vote)
    w.paper('2301.00002', 8000),
    w.vote(ALICE, '2301.00002', a),
  ]);
  assert.equal(ledger.recognition('2301.00001'), 2);
  const s = ledger.score(ALICE);
  assert.equal(s.holdings[0].value, 2); // 2 / max(1,0)
  assert.equal(s.holdings[1].value, 8001 / 8000);
  assert.equal(ledger.score(BOB).index, 2);
  assert.deepEqual(ledger.leaderboard().map((x) => x.orcid), [ALICE, BOB]);
});

test('two votes per UTC month, one vote per paper, no self-votes', async () => {
  const w = await makeWorld();
  const ledger = new Ledger(w.genesis);
  const a = generateKeyPair();
  await applyAll(ledger, [
    await w.bind(ALICE, a.publicKey),
    w.paper('2301.00001', 1),
    w.paper('2301.00002', 1),
    w.paper('2301.00003', 1),
    w.paper('2301.00004', 1, [ALICE]),
  ]);
  w.setClock(Date.UTC(2026, 0, 31, 23, 0));
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00001', a)), null);
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00001', a)), 'already voted for this paper');
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00002', a)), null);
  assert.match((await ledger.apply(w.vote(ALICE, '2301.00003', a)))!, /monthly limit/);
  w.setClock(Date.UTC(2026, 1, 1, 0, 1));
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00004', a)), 'authors cannot vote for their own paper');
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00003', a)), null);
  assert.equal(ledger.votesUsed(ALICE, '2026-01'), 2);
  assert.equal(ledger.votesUsed(ALICE, '2026-02'), 1);
  assert.equal(ledger.rejections.length, 3);
});

test('signatures and bindings cannot be forged', async () => {
  const w = await makeWorld();
  const ledger = new Ledger(w.genesis);
  const a = generateKeyPair();
  const mallory = generateKeyPair();
  await applyAll(ledger, [await w.bind(ALICE, a.publicKey), w.paper('2301.00001', 1)]);

  // Server (or anyone) signing a vote for Alice with a different key.
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00001', mallory)), 'vote not signed with the currently bound key');
  // Claiming Alice's key but signing with another.
  const forged = w.vote(ALICE, '2301.00001', { publicKey: a.publicKey, secretKey: mallory.secretKey });
  assert.equal(await ledger.apply(forged), 'bad vote signature');
  // Tampering with a signed vote.
  const v = w.vote(ALICE, '2301.00001', a);
  const tampered = { ...v, body: { ...v.body, arxiv: '2301.00002' } } as Entry;
  assert.equal(await ledger.apply(tampered), 'bad vote signature');
  w.resetSeq(ledger.nextSeq);
  // An id_token whose nonce commits to a different key.
  const wrongNonce = await w.bind(BOB, mallory.publicKey, undefined, { nonce: 'deadbeef' });
  assert.equal(await ledger.apply(wrongNonce), 'id_token nonce does not commit to this key');
  // An id_token issued to another application.
  assert.match((await ledger.apply(await w.bind(BOB, mallory.publicKey, undefined, { aud: 'OTHER' })))!, /id_token invalid/);
  // A paper snapshot not signed by a genesis oracle.
  const fakePaper = w.paper('2301.00009', 99999);
  fakePaper.body = { ...fakePaper.body, oracle: mallory.publicKey } as Entry['body'];
  assert.equal(await ledger.apply(fakePaper), 'unknown oracle key');
  assert.equal(ledger.score(ALICE).holdings.length, 0);
});

test('key rotation: newer login wins, replaying an old token does not roll back', async () => {
  const w = await makeWorld();
  const ledger = new Ledger(w.genesis);
  const k1 = generateKeyPair();
  const k2 = generateKeyPair();
  const old = await w.bind(ALICE, k1.publicKey, 1_000);
  await applyAll(ledger, [old, await w.bind(ALICE, k2.publicKey, 2_000), w.paper('2301.00001', 1)]);
  assert.equal(ledger.bindings.get(ALICE)!.pub, k2.publicKey);
  assert.equal(await ledger.apply({ ...old, seq: ledger.nextSeq }), 'id_token already used');
  w.resetSeq(ledger.nextSeq);
  assert.equal(await ledger.apply(await w.bind(ALICE, k1.publicKey, 1_500)), 'a newer binding already exists');
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00001', k1)), 'vote not signed with the currently bound key');
  assert.equal(await ledger.apply(w.vote(ALICE, '2301.00001', k2)), null);
  // A key cannot serve two ORCID iDs.
  assert.equal(await ledger.apply(await w.bind(CAROL, k2.publicKey)), 'key already bound to another ORCID iD');
});

test('batches: tampering with any entry breaks the on-chain root', async () => {
  const w = await makeWorld();
  const a = generateKeyPair();
  const entries = [await w.bind(ALICE, a.publicKey), w.paper('2301.00001', 3), w.vote(ALICE, '2301.00001', a)];
  const gh = genesisHash(w.genesis);
  const { doc } = buildBatch({ genesisHash: gh, index: 0, prevRoot: '', entries });
  const onchain = { index: 0, root: doc.root, fromSeq: 0, toSeq: 2, anchoredAt: Date.UTC(2026, 0, 10, 1), cid: 'x', publisher: '0x' };
  const ctx = { genesisHash: gh, prevRoot: '', prevAnchoredAt: Date.UTC(2026, 0, 9), slackMs: 3_600_000 };
  assert.deepEqual(checkBatch(doc, onchain, ctx), []);

  const evil = structuredClone(doc);
  (evil.entries[1].body as { citations: number }).citations = 0;
  assert.ok(checkBatch(evil, onchain, ctx).includes('entries do not match on-chain Merkle root'));

  const dropped = structuredClone(doc);
  dropped.entries.splice(2, 1);
  assert.ok(checkBatch(dropped, onchain, ctx).length > 0);

  // A vote back-dated far before the previous anchor is flagged.
  assert.ok(checkBatch(doc, onchain, { ...ctx, prevAnchoredAt: Date.UTC(2026, 0, 12) }).some((e) => e.includes('timestamp')));
});

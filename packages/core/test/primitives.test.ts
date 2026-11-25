import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalize,
  normalizeArxivId,
  isValidOrcid,
  normalizeOrcid,
  merkleRoot,
  merkleProof,
  verifyMerkleProof,
  sha256Hex,
  generateKeyPair,
  signMessage,
  verifyMessage,
} from '../src/index.ts';

test('canonical JSON sorts keys, drops undefined, rejects floats', () => {
  assert.equal(canonicalize({ b: 1, a: [true, null, 'x'], c: undefined }), '{"a":[true,null,"x"],"b":1}');
  assert.equal(canonicalize({ z: { y: 1, x: 2 } }), '{"z":{"x":2,"y":1}}');
  assert.throws(() => canonicalize({ a: 0.5 }));
  assert.throws(() => canonicalize({ a: 2 ** 60 }));
});

test('arXiv ids are normalised to version-less canonical form', () => {
  assert.equal(normalizeArxivId('2301.01234v3'), '2301.01234');
  assert.equal(normalizeArxivId('arXiv:1706.03762'), '1706.03762');
  assert.equal(normalizeArxivId('https://arxiv.org/abs/1706.03762v7'), '1706.03762');
  assert.equal(normalizeArxivId('https://arxiv.org/pdf/2106.09685.pdf'), '2106.09685');
  assert.equal(normalizeArxivId('0704.0001'), '0704.0001');
  assert.equal(normalizeArxivId('hep-th/9901001v2'), 'hep-th/9901001');
  assert.equal(normalizeArxivId('math.ag/0601001'), 'math.AG/0601001');
  assert.equal(normalizeArxivId('2313.00001'), null); // month 13
  assert.equal(normalizeArxivId('1412.00001'), null); // 5 digits before 2015
  assert.equal(normalizeArxivId('2301.0123'), null); // 4 digits after 2015
  assert.equal(normalizeArxivId('not a paper'), null);
});

test('ORCID check digits', () => {
  assert.ok(isValidOrcid('0000-0002-1825-0097'));
  assert.ok(isValidOrcid('0000-0002-1694-233X'));
  assert.ok(!isValidOrcid('0000-0002-1825-0098'));
  assert.equal(normalizeOrcid('https://orcid.org/0000-0002-1694-233x'), '0000-0002-1694-233X');
});

test('Ed25519 sign / verify', () => {
  const k = generateKeyPair();
  const sig = signMessage(k.secretKey, 'hello');
  assert.ok(verifyMessage(k.publicKey, 'hello', sig));
  assert.ok(!verifyMessage(k.publicKey, 'hellO', sig));
  assert.ok(!verifyMessage(generateKeyPair().publicKey, 'hello', sig));
  assert.ok(!verifyMessage(k.publicKey, 'hello', 'zz'));
});

test('Merkle proofs verify for every leaf of every tree size', () => {
  for (let n = 1; n <= 17; n++) {
    const leaves = Array.from({ length: n }, (_, i) => sha256Hex(`leaf ${i}`));
    const root = merkleRoot(leaves);
    for (let i = 0; i < n; i++) {
      const proof = merkleProof(leaves, i);
      assert.ok(verifyMerkleProof(leaves[i], proof, root), `n=${n} i=${i}`);
      assert.ok(!verifyMerkleProof(sha256Hex('other'), proof, root));
    }
  }
  assert.notEqual(merkleRoot([sha256Hex('a'), sha256Hex('b')]), merkleRoot([sha256Hex('b'), sha256Hex('a')]));
});

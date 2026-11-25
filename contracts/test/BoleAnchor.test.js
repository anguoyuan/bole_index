const assert = require('node:assert/strict');
const hre = require('hardhat');

const ROOT = '0x' + '11'.repeat(32);
const ROOT2 = '0x' + '22'.repeat(32);
const GENESIS = '0x' + 'ab'.repeat(32);

async function deploy(n = 1) {
  const wallets = await hre.viem.getWalletClients();
  const publishers = wallets.slice(0, n).map((w) => w.account.address);
  const anchor = await hre.viem.deployContract('BoleAnchor', [GENESIS, publishers]);
  const as = (i) =>
    hre.viem.getContractAt('BoleAnchor', anchor.address, { client: { wallet: wallets[i] } });
  return { anchor, wallets, as };
}

async function rejects(promise, name) {
  await assert.rejects(promise, (e) => {
    assert.match(String(e.message), new RegExp(name));
    return true;
  });
}

describe('BoleAnchor', () => {
  it('stores the genesis hash and appends batches contiguously', async () => {
    const { anchor } = await deploy();
    assert.equal(await anchor.read.genesisHash(), GENESIS);
    await anchor.write.anchor([ROOT, 0n, 9n, 'bafy-first']);
    await anchor.write.anchor([ROOT2, 10n, 10n, 'bafy-second']);
    assert.equal(await anchor.read.batchCount(), 2n);
    assert.equal(await anchor.read.nextSeq(), 11n);
    const b = await anchor.read.getBatch([1n]);
    assert.equal(b.root, ROOT2);
    assert.equal(b.cid, 'bafy-second');
    assert.equal(b.fromSeq, 10n);
    assert.ok(b.timestamp > 0n);
  });

  it('rejects gaps, overlaps, empty ranges and outsiders', async () => {
    const { anchor, as } = await deploy();
    await rejects(anchor.write.anchor([ROOT, 1n, 5n, 'x']), 'SeqGap');
    await anchor.write.anchor([ROOT, 0n, 5n, 'x']);
    await rejects(anchor.write.anchor([ROOT, 3n, 8n, 'x']), 'SeqGap');
    await rejects(anchor.write.anchor([ROOT, 6n, 5n, 'x']), 'BadRange');
    await rejects(anchor.write.anchor(['0x' + '00'.repeat(32), 6n, 6n, 'x']), 'EmptyRoot');
    await rejects(anchor.write.anchor([ROOT, 6n, 6n, '']), 'BadCid');
    const outsider = await as(1);
    await rejects(outsider.write.anchor([ROOT, 6n, 6n, 'x']), 'NotPublisher');
  });

  it('has no way to change an anchored batch', async () => {
    const { anchor } = await deploy();
    const art = await hre.artifacts.readArtifact('BoleAnchor');
    const writers = art.abi
      .filter((f) => f.type === 'function' && !['view', 'pure'].includes(f.stateMutability))
      .map((f) => f.name)
      .sort();
    assert.deepEqual(writers, ['anchor', 'approve', 'propose']);
    assert.ok(!art.abi.some((f) => /owner|upgrade|delete|set/i.test(f.name || '')));
    await anchor.write.anchor([ROOT, 0n, 0n, 'x']);
  });

  it('changes publishers only by strict majority', async () => {
    const { wallets, as } = await deploy(3);
    const p0 = await as(0);
    const p1 = await as(1);
    const newcomer = wallets[3].account.address;
    await p0.write.propose([newcomer, true]); // 1 of 3: not enough
    assert.equal(await p0.read.isPublisher([newcomer]), false);
    await rejects(p0.write.approve([0n]), 'AlreadyApproved');
    await p1.write.approve([0n]); // 2 of 3: majority
    assert.equal(await p0.read.isPublisher([newcomer]), true);
    assert.equal(await p0.read.publisherCount(), 4n);
    await rejects(p1.write.approve([0n]), 'AlreadyExecuted');
    const p3 = await as(3);
    await p3.write.anchor([ROOT, 0n, 0n, 'x']);
  });
});

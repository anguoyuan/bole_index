// Deploys BoleAnchor.
//   GENESIS_HASH=0x...  PUBLISHERS=0xabc,0xdef  npx hardhat run scripts/deploy.js --network baseSepolia
// GENESIS_HASH is printed by `npm run genesis -w @bole/server`.
const hre = require('hardhat');

async function main() {
  const genesisHash = process.env.GENESIS_HASH;
  if (!/^0x[0-9a-fA-F]{64}$/.test(genesisHash || '')) throw new Error('set GENESIS_HASH=0x<64 hex>');
  const [deployer] = await hre.viem.getWalletClients();
  const publishers = (process.env.PUBLISHERS || deployer.account.address).split(',').map((s) => s.trim());
  const anchor = await hre.viem.deployContract('BoleAnchor', [genesisHash, publishers]);
  const pc = await hre.viem.getPublicClient();
  console.log(JSON.stringify({
    network: hre.network.name,
    chainId: await pc.getChainId(),
    address: anchor.address,
    genesisHash,
    publishers,
  }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Deploys BoleAnchor to any EVM chain (local anvil/hardhat, Base Sepolia, Base).
 *
 *   node scripts/deploy-anchor.ts --rpc <url> --genesis <genesis.json> \
 *        [--publishers 0xA,0xB] [--out deployment.json]
 *
 * The deployer key is read from the DEPLOYER_PRIVATE_KEY environment variable
 * (never pass keys on the command line). Requires `npm run build -w @bole/contracts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { genesisHash, type Genesis } from '@bole/core';

const { values: opt } = parseArgs({
  options: {
    rpc: { type: 'string' },
    genesis: { type: 'string' },
    publishers: { type: 'string' },
    out: { type: 'string' },
  },
});
const key = process.env.DEPLOYER_PRIVATE_KEY as `0x${string}` | undefined;
if (!opt.rpc || !opt.genesis || !key) {
  console.error('usage: DEPLOYER_PRIVATE_KEY=0x... node scripts/deploy-anchor.ts --rpc <url> --genesis <file> [--publishers 0x..,0x..] [--out file]');
  process.exit(2);
}

const genesis = JSON.parse(readFileSync(opt.genesis, 'utf8')) as Genesis;
const hash = genesisHash(genesis);
const artifact = JSON.parse(
  readFileSync(fileURLToPath(new URL('../contracts/artifacts/contracts/BoleAnchor.sol/BoleAnchor.json', import.meta.url)), 'utf8'),
);
const account = privateKeyToAccount(key);
const transport = http(opt.rpc);
const pub = createPublicClient({ transport });
const chainId = await pub.getChainId();
const chain = { id: chainId, name: `chain-${chainId}`, nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [opt.rpc] } } };
const wallet = createWalletClient({ account, chain, transport });
const publishers = (opt.publishers ?? account.address).split(',').map((s) => s.trim()) as `0x${string}`[];

const tx = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode, args: [`0x${hash}`, publishers] });
const receipt = await pub.waitForTransactionReceipt({ hash: tx });
if (receipt.status !== 'success' || !receipt.contractAddress) throw new Error(`deployment failed: ${tx}`);

const result = { chainId, address: receipt.contractAddress, genesisHash: hash, publishers, txHash: tx, block: Number(receipt.blockNumber) };
console.log(JSON.stringify(result, null, 2));
if (opt.out) writeFileSync(opt.out, JSON.stringify(result, null, 2) + '\n');

import { createPublicClient, createWalletClient, http, type Chain as ViemChain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base, baseSepolia, hardhat } from 'viem/chains';
import { boleAnchorAbi, type AnchoredBatch } from '@bole/core';

const CHAINS: Record<number, ViemChain> = { 8453: base, 84532: baseSepolia, 31337: hardhat };

/** Writes batch anchors to the BoleAnchor contract on Base. */
export class Chain {
  private readonly pub;
  private readonly wallet;
  private readonly address: `0x${string}`;

  constructor(opts: { rpcUrl: string; chainId: number; contract: `0x${string}`; publisherKey: `0x${string}` }) {
    const chain = CHAINS[opts.chainId];
    if (!chain) throw new Error(`unsupported chain id ${opts.chainId}`);
    this.address = opts.contract;
    this.pub = createPublicClient({ chain, transport: http(opts.rpcUrl) });
    this.wallet = createWalletClient({ chain, transport: http(opts.rpcUrl), account: privateKeyToAccount(opts.publisherKey) });
  }

  async genesisHash(): Promise<string> {
    const h = await this.pub.readContract({ address: this.address, abi: boleAnchorAbi, functionName: 'genesisHash' });
    return h.slice(2);
  }

  async assertPublisher(): Promise<void> {
    const ok = await this.pub.readContract({
      address: this.address,
      abi: boleAnchorAbi,
      functionName: 'isPublisher',
      args: [this.wallet.account.address],
    });
    if (!ok) throw new Error(`${this.wallet.account.address} is not a publisher on ${this.address}`);
  }

  async batches(fromIndex = 0): Promise<AnchoredBatch[]> {
    const n = Number(await this.pub.readContract({ address: this.address, abi: boleAnchorAbi, functionName: 'batchCount' }));
    const out: AnchoredBatch[] = [];
    for (let i = fromIndex; i < n; i++) out.push(await this.batch(i));
    return out;
  }

  async batch(index: number): Promise<AnchoredBatch> {
    const b = await this.pub.readContract({
      address: this.address,
      abi: boleAnchorAbi,
      functionName: 'getBatch',
      args: [BigInt(index)],
    });
    return {
      index,
      root: b.root.slice(2),
      fromSeq: Number(b.fromSeq),
      toSeq: Number(b.toSeq),
      anchoredAt: Number(b.timestamp) * 1000,
      cid: b.cid,
      publisher: b.publisher,
    };
  }

  async anchor(root: string, fromSeq: number, toSeq: number, cid: string): Promise<{ txHash: string; anchoredAt: number }> {
    const txHash = await this.wallet.writeContract({
      address: this.address,
      abi: boleAnchorAbi,
      functionName: 'anchor',
      args: [`0x${root}`, BigInt(fromSeq), BigInt(toSeq), cid],
    });
    const receipt = await this.pub.waitForTransactionReceipt({ hash: txHash });
    if (receipt.status !== 'success') throw new Error(`anchor tx ${txHash} reverted`);
    const block = await this.pub.getBlock({ blockNumber: receipt.blockNumber });
    return { txHash, anchoredAt: Number(block.timestamp) * 1000 };
  }
}

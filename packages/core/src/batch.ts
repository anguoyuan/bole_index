import { canonicalize } from './canonical.ts';
import { merkleRoot } from './merkle.ts';
import { PROTOCOL, entryHash, type BatchDocument, type Entry } from './records.ts';

export function buildBatch(args: {
  genesisHash: string;
  index: number;
  prevRoot: string;
  entries: Entry[];
}): { doc: BatchDocument; bytes: string } {
  const { entries } = args;
  if (entries.length === 0) throw new Error('empty batch');
  const doc: BatchDocument = {
    protocol: PROTOCOL,
    genesisHash: args.genesisHash,
    index: args.index,
    fromSeq: entries[0].seq,
    toSeq: entries[entries.length - 1].seq,
    root: merkleRoot(entries.map(entryHash)),
    prevRoot: args.prevRoot,
    entries,
  };
  return { doc, bytes: canonicalize(doc) };
}

/** What the anchor contract stores for a batch. */
export interface AnchoredBatch {
  index: number;
  root: string;
  fromSeq: number;
  toSeq: number;
  /** Block timestamp of the anchoring transaction (ms). */
  anchoredAt: number;
  cid: string;
  publisher: string;
}

/**
 * Checks a batch document fetched from IPFS against what the chain says.
 * Returns a list of problems (empty = consistent).
 */
export function checkBatch(
  doc: BatchDocument,
  onchain: AnchoredBatch,
  ctx: { genesisHash: string; prevRoot: string; prevAnchoredAt: number; slackMs: number },
): string[] {
  const errs: string[] = [];
  if (doc.protocol !== PROTOCOL) errs.push(`protocol ${doc.protocol}`);
  if (doc.genesisHash !== ctx.genesisHash) errs.push('genesis hash mismatch');
  if (doc.index !== onchain.index) errs.push(`index ${doc.index} != on-chain ${onchain.index}`);
  if (doc.fromSeq !== onchain.fromSeq || doc.toSeq !== onchain.toSeq) errs.push('seq range differs from chain');
  if (doc.prevRoot !== ctx.prevRoot) errs.push('prevRoot does not link to previous batch');
  if (!Array.isArray(doc.entries) || doc.entries.length !== doc.toSeq - doc.fromSeq + 1) {
    errs.push('entry count does not match seq range');
    return errs;
  }
  doc.entries.forEach((e, i) => {
    if (e.seq !== doc.fromSeq + i) errs.push(`entry ${i} has seq ${e.seq}`);
  });
  const root = merkleRoot(doc.entries.map(entryHash));
  if (root !== doc.root) errs.push('document root does not match its entries');
  if (root !== onchain.root) errs.push('entries do not match on-chain Merkle root');
  // Votes carry a voter-chosen timestamp; it must fall inside the batch's anchor window,
  // which bounds back-dating (e.g. into last month's budget) to one batch interval.
  for (const e of doc.entries) {
    if (e.body.type !== 'vote') continue;
    const ts = e.body.ts;
    if (ts > onchain.anchoredAt + ctx.slackMs || ts < ctx.prevAnchoredAt - ctx.slackMs) {
      errs.push(`vote seq ${e.seq} timestamp outside anchor window`);
    }
  }
  return errs;
}

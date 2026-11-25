import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, concatBytes } from '@noble/hashes/utils.js';

/**
 * Binary Merkle tree over 32-byte leaf hashes (the entry hashes of a batch).
 * Domain-separated (0x00 leaf, 0x01 node) so a leaf can never be passed off as
 * an inner node. An odd node at the end of a level is promoted unchanged.
 */
const LEAF = new Uint8Array([0]);
const NODE = new Uint8Array([1]);

const leafHash = (h: Uint8Array) => sha256(concatBytes(LEAF, h));
const nodeHash = (l: Uint8Array, r: Uint8Array) => sha256(concatBytes(NODE, l, r));

function levels(leavesHex: string[]): Uint8Array[][] {
  if (leavesHex.length === 0) throw new Error('merkle: no leaves');
  const out: Uint8Array[][] = [leavesHex.map((h) => leafHash(hexToBytes(h)))];
  while (out[out.length - 1].length > 1) {
    const cur = out[out.length - 1];
    const next: Uint8Array[] = [];
    for (let i = 0; i < cur.length; i += 2) {
      next.push(i + 1 < cur.length ? nodeHash(cur[i], cur[i + 1]) : cur[i]);
    }
    out.push(next);
  }
  return out;
}

export function merkleRoot(leavesHex: string[]): string {
  const lv = levels(leavesHex);
  return bytesToHex(lv[lv.length - 1][0]);
}

export interface ProofStep {
  hash: string;
  /** true if the sibling sits to the left of the running hash. */
  left: boolean;
}

export function merkleProof(leavesHex: string[], index: number): ProofStep[] {
  const lv = levels(leavesHex);
  const proof: ProofStep[] = [];
  let i = index;
  for (let d = 0; d < lv.length - 1; d++) {
    const level = lv[d];
    const sibling = i % 2 === 0 ? i + 1 : i - 1;
    if (sibling < level.length) proof.push({ hash: bytesToHex(level[sibling]), left: sibling < i });
    i = Math.floor(i / 2);
  }
  return proof;
}

export function verifyMerkleProof(leafHex: string, proof: ProofStep[], rootHex: string): boolean {
  let h = leafHash(hexToBytes(leafHex));
  for (const step of proof) {
    const s = hexToBytes(step.hash);
    h = step.left ? nodeHash(s, h) : nodeHash(h, s);
  }
  return bytesToHex(h) === rootHex;
}

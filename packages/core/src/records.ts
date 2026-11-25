import type { JSONWebKeySet } from 'jose';
import { canonicalize } from './canonical.ts';
import { sha256Hex, signMessage, verifyMessage } from './crypto.ts';
import type { OrcidTrust } from './orcid.ts';

export const PROTOCOL = 'bole/1';

/**
 * A vote, signed by the voter's own Ed25519 key. The server cannot forge one.
 * Recognition at vote time is NOT part of the signed body: it is derived
 * deterministically from the log by every verifier.
 */
export interface VoteBody {
  type: 'vote';
  protocol: typeof PROTOCOL;
  orcid: string;
  /** Canonical arXiv id, without version. */
  arxiv: string;
  /** Milliseconds since epoch, chosen by the voter; bounded by anchor times. */
  ts: number;
  /** The voter's public key (must be the key currently bound to `orcid`). */
  pub: string;
}

/**
 * Binds an ORCID iD to a voting key. Self-certifying: `idToken` is signed by
 * ORCID and carries nonce = bindingNonce(pub). No signature from Bole needed.
 */
export interface BindBody {
  type: 'bind';
  protocol: typeof PROTOCOL;
  orcid: string;
  pub: string;
  idToken: string;
}

/**
 * A citation snapshot of a paper, signed by an oracle key listed in genesis.
 * This is the one external input the protocol cannot verify cryptographically;
 * it is therefore timestamped, signed and published so anyone can audit it
 * against the public source named in `source`.
 */
export interface PaperBody {
  type: 'paper';
  protocol: typeof PROTOCOL;
  arxiv: string;
  title: string;
  citations: number;
  /** ORCID iDs of the paper's authors, as reported by the source. Authors cannot vote for it. */
  authorOrcids: string[];
  source: string;
  fetchedAt: number;
  /** Oracle public key. */
  oracle: string;
}

export type Body = VoteBody | BindBody | PaperBody;

export interface Entry {
  /** Position in the global log, starting at 0, without gaps. */
  seq: number;
  /** Server receive time (ms). Informational; rules use signed/anchored times. */
  recordedAt: number;
  body: Body;
  /** Ed25519 signature over signingMessage(body) — by the voter (vote) or oracle (paper). */
  sig?: string;
}

export interface Genesis {
  protocol: typeof PROTOCOL;
  name: string;
  /** Rules start applying from this moment (ms). */
  startsAt: number;
  votesPerMonth: number;
  orcid: OrcidTrust & { jwks: JSONWebKeySet };
  /** Public keys allowed to sign paper snapshots. */
  oracleKeys: string[];
  /** Max allowed distance (ms) between a vote's ts and its batch's anchor window. */
  timestampSlackMs: number;
}

export function signingMessage(body: Body): string {
  return `${PROTOCOL}\n${canonicalize(body)}`;
}

export function signBody(body: Body, secretKeyHex: string): string {
  return signMessage(secretKeyHex, signingMessage(body));
}

export function verifyBodySignature(body: Body, publicKeyHex: string, sig: string | undefined): boolean {
  return typeof sig === 'string' && verifyMessage(publicKeyHex, signingMessage(body), sig);
}

export function entryHash(entry: Entry): string {
  return sha256Hex(canonicalize(entry));
}

export function genesisHash(genesis: Genesis): string {
  return sha256Hex(canonicalize(genesis));
}

/** UTC calendar month, e.g. "2026-11". The two-vote budget resets on the 1st. */
export function monthOf(ts: number): string {
  return new Date(ts).toISOString().slice(0, 7);
}

/** The document stored on IPFS for each anchored batch. */
export interface BatchDocument {
  protocol: typeof PROTOCOL;
  genesisHash: string;
  index: number;
  fromSeq: number;
  toSeq: number;
  /** Merkle root over entryHash(entry) of `entries`, in order. Equals the on-chain root. */
  root: string;
  /** Root of the previous batch ("" for the first), chaining the documents together. */
  prevRoot: string;
  entries: Entry[];
}

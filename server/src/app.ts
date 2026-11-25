import {
  Ledger,
  PROTOCOL,
  buildBatch,
  entryHash,
  merkleProof,
  monthOf,
  signBody,
  type Body,
  type Entry,
  type Genesis,
  type KeyPair,
  type PaperBody,
  type VoteBody,
} from '@bole/core';
import type { Config } from './config.ts';
import { lookupPaper, type PaperInfo } from './oracle.ts';
import type { Store, BatchRecord } from './store.ts';
import type { Ipfs } from './ipfs.ts';
import type { Chain } from './chain.ts';

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * The sequencer: accepts entries, checks them against the rule engine, appends
 * them to the log, and periodically publishes batches to IPFS and Base.
 * It cannot forge votes or bindings (both are signed by keys it doesn't hold).
 */
export class App {
  readonly ledger: Ledger;
  readonly genesisHash: string;
  private readonly cfg: Config;
  private readonly store: Store;
  private readonly oracle: KeyPair;
  private readonly ipfs: Ipfs;
  private readonly chain: Chain | null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly lastFetch = new Map<string, number>();
  private readonly previewCache = new Map<string, { at: number; info: PaperInfo | null }>();
  private batching = false;

  constructor(args: { cfg: Config; genesis: Genesis; genesisHash: string; store: Store; oracle: KeyPair; ipfs: Ipfs; chain: Chain | null }) {
    this.cfg = args.cfg;
    this.ledger = new Ledger(args.genesis);
    this.genesisHash = args.genesisHash;
    this.store = args.store;
    this.oracle = args.oracle;
    this.ipfs = args.ipfs;
    this.chain = args.chain;
  }

  async replay(): Promise<void> {
    for (const e of this.store.log.items) {
      const reason = await this.ledger.apply(e);
      if (reason) console.warn(`[replay] seq ${e.seq} rejected: ${reason}`);
    }
    console.log(`[replay] ${this.store.log.items.length} entries, ${this.store.batches.items.length} batches`);
  }

  /** Serialises all writes so entries get gap-free sequence numbers. */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async appendUnlocked(body: Body, sig?: string): Promise<Entry> {
    const entry: Entry = { seq: this.ledger.nextSeq, recordedAt: Date.now(), body, sig };
    const reason = await this.ledger.check(entry);
    if (reason) throw new HttpError(400, reason);
    this.store.log.append(entry);
    await this.ledger.apply(entry);
    return entry;
  }

  submitBind(orcid: string, pub: string, idToken: string): Promise<Entry> {
    return this.exclusive(() => this.appendUnlocked({ type: 'bind', protocol: PROTOCOL, orcid, pub, idToken }));
  }

  private paperBody(info: PaperInfo): PaperBody {
    return {
      type: 'paper',
      protocol: PROTOCOL,
      arxiv: info.arxiv,
      title: info.title,
      citations: info.citations,
      authorOrcids: info.authorOrcids,
      source: info.source,
      fetchedAt: Date.now(),
      oracle: this.oracle.publicKey,
    };
  }

  /** Appends a signed snapshot if the paper is new or its data changed. Must hold the lock. */
  private async recordPaperUnlocked(info: PaperInfo): Promise<void> {
    this.lastFetch.set(info.arxiv, Date.now());
    const cur = this.ledger.papers.get(info.arxiv);
    if (cur && !info.complete) {
      // A partial lookup (some source failed or is rate-limited) may raise the
      // count and add authors, but never lower or drop them, so a flaky source
      // cannot make the record oscillate.
      if (info.citations < cur.citations) return;
      info = { ...info, authorOrcids: [...new Set([...cur.authorOrcids, ...info.authorOrcids])].sort() };
    }
    const changed =
      !cur ||
      cur.citations !== info.citations ||
      cur.title !== info.title ||
      cur.authorOrcids.join() !== info.authorOrcids.join();
    if (!changed) return;
    const body = this.paperBody(info);
    await this.appendUnlocked(body, signBody(body, this.oracle.secretKey));
  }

  async preview(arxiv: string): Promise<PaperInfo | null> {
    const hit = this.previewCache.get(arxiv);
    if (hit && Date.now() - hit.at < 3600_000) return hit.info;
    const info = await lookupPaper(arxiv, this.cfg);
    this.previewCache.set(arxiv, { at: Date.now(), info });
    return info;
  }

  async submitVote(body: VoteBody, sig: string): Promise<{ entry: Entry; recognitionAtVote: number }> {
    if (!body || body.type !== 'vote') throw new HttpError(400, 'not a vote');
    if (Math.abs(Date.now() - body.ts) > 5 * 60_000) throw new HttpError(400, 'timestamp too far from server time; check your clock');

    // Cheap checks first (signature, binding, budget) so bad requests never reach external APIs.
    const pre = await this.ledger.check({ seq: this.ledger.nextSeq, recordedAt: 0, body, sig });
    if (pre && pre !== 'no citation snapshot for this paper') throw new HttpError(400, pre);

    const stale = Date.now() - (this.lastFetch.get(body.arxiv) ?? 0) > this.cfg.paperRefreshMs;
    let info: PaperInfo | null = null;
    if (!this.ledger.papers.has(body.arxiv) || stale) {
      try {
        info = await lookupPaper(body.arxiv, this.cfg);
      } catch (e) {
        if (!this.ledger.papers.has(body.arxiv)) throw new HttpError(503, `could not look up paper: ${(e as Error).message}`);
      }
      if (info === null && !this.ledger.papers.has(body.arxiv)) throw new HttpError(404, `arXiv:${body.arxiv} does not exist`);
    }

    return this.exclusive(async () => {
      if (info) await this.recordPaperUnlocked(info);
      const entry = await this.appendUnlocked(body, sig);
      const h = this.ledger.holdings.get(body.orcid)!;
      return { entry, recognitionAtVote: h[h.length - 1].recognitionAtVote };
    });
  }

  /** Refreshes citation snapshots of every paper that has been voted on. */
  async refreshPapers(): Promise<void> {
    for (const arxiv of [...this.ledger.papers.keys()]) {
      if (Date.now() - (this.lastFetch.get(arxiv) ?? 0) < this.cfg.paperRefreshMs) continue;
      try {
        const info = await lookupPaper(arxiv, this.cfg);
        if (info) await this.exclusive(() => this.recordPaperUnlocked(info));
      } catch (e) {
        console.warn(`[oracle] ${arxiv}: ${(e as Error).message}`);
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  // ------------------------------------------------------------------ batches

  get batches(): BatchRecord[] {
    return this.store.batches.items;
  }

  async reconcileWithChain(): Promise<void> {
    if (!this.chain) return;
    const onchainGenesis = await this.chain.genesisHash();
    if (onchainGenesis !== this.genesisHash) {
      throw new Error(`contract genesis ${onchainGenesis} != local genesis ${this.genesisHash}`);
    }
    await this.chain.assertPublisher();
    // Recover batches anchored by us (or another publisher) that the local mirror missed.
    for (const b of await this.chain.batches(this.batches.length)) {
      const prevRoot = this.batches.at(-1)?.root ?? '';
      this.store.batches.append({ ...b, prevRoot, txHash: null });
      console.log(`[chain] recovered batch ${b.index} (${b.cid})`);
    }
  }

  async anchorPending(): Promise<BatchRecord | null> {
    if (this.batching) return null;
    this.batching = true;
    try {
      const last = this.batches.at(-1);
      const fromSeq = last ? last.toSeq + 1 : 0;
      const entries = this.store.log.items.slice(fromSeq);
      if (entries.length === 0) return null;
      const index = this.batches.length;
      const { doc, bytes } = buildBatch({ genesisHash: this.genesisHash, index, prevRoot: last?.root ?? '', entries });
      const cid = await this.ipfs.add(bytes);
      this.store.saveBlob(cid, bytes);
      let txHash: string | null = null;
      let anchoredAt = Date.now();
      if (this.chain) ({ txHash, anchoredAt } = await this.chain.anchor(doc.root, doc.fromSeq, doc.toSeq, cid));
      const rec: BatchRecord = { index, fromSeq: doc.fromSeq, toSeq: doc.toSeq, root: doc.root, prevRoot: doc.prevRoot, cid, txHash, anchoredAt };
      this.store.batches.append(rec);
      console.log(`[batch] #${index} seq ${rec.fromSeq}-${rec.toSeq} cid=${cid}${txHash ? ` tx=${txHash}` : ' (no chain configured)'}`);
      return rec;
    } finally {
      this.batching = false;
    }
  }

  readBlob(cid: string): string | null {
    return this.store.readBlob(cid);
  }

  proof(seq: number) {
    const entry = this.store.log.items[seq];
    if (!entry) throw new HttpError(404, 'no such entry');
    const batch = this.batches.find((b) => b.fromSeq <= seq && seq <= b.toSeq);
    const hash = entryHash(entry);
    if (!batch) return { entry, entryHash: hash, anchored: false };
    const leaves = this.store.log.items.slice(batch.fromSeq, batch.toSeq + 1).map(entryHash);
    return { entry, entryHash: hash, anchored: true, batch, proof: merkleProof(leaves, seq - batch.fromSeq) };
  }

  log(from: number, limit: number): Entry[] {
    return this.store.log.items.slice(from, from + Math.min(limit, 500));
  }

  me(orcid: string) {
    const month = monthOf(Date.now());
    const used = this.ledger.votesUsed(orcid, month);
    return {
      orcid,
      binding: this.ledger.bindings.get(orcid) ?? null,
      month,
      votesUsed: used,
      votesLeft: Math.max(0, this.ledger.genesis.votesPerMonth - used),
      score: this.ledger.score(orcid),
    };
  }

  stats() {
    let votes = 0;
    for (const h of this.ledger.holdings.values()) votes += h.length;
    const last = this.batches.at(-1);
    return {
      entries: this.ledger.nextSeq,
      scholars: this.ledger.bindings.size,
      voters: this.ledger.holdings.size,
      papers: this.ledger.papers.size,
      votes,
      batches: this.batches.length,
      anchoredThroughSeq: last ? last.toSeq : -1,
      lastAnchoredAt: last?.anchoredAt ?? null,
    };
  }
}

import { decodeJwt } from 'jose';
import { isCanonicalArxivId } from './arxiv.ts';
import { isHex } from './crypto.ts';
import { bindingNonce, isValidOrcid, verifyIdToken } from './orcid.ts';
import {
  PROTOCOL,
  monthOf,
  verifyBodySignature,
  type BindBody,
  type Entry,
  type Genesis,
  type PaperBody,
  type VoteBody,
} from './records.ts';

export interface Binding {
  pub: string;
  iat: number;
  seq: number;
}

export interface PaperState {
  arxiv: string;
  title: string;
  citations: number;
  authorOrcids: string[];
  /** Number of valid Bole votes so far. */
  votes: number;
  snapshotSeq: number;
  fetchedAt: number;
  source: string;
}

export interface Holding {
  arxiv: string;
  seq: number;
  ts: number;
  /** Recognition (citations + votes) just before this vote. Shares held = 1 / max(1, this). */
  recognitionAtVote: number;
}

export interface ValuedHolding extends Holding {
  title: string;
  recognitionNow: number;
  /** recognitionNow / max(1, recognitionAtVote) */
  value: number;
}

export interface Score {
  orcid: string;
  index: number;
  holdings: ValuedHolding[];
}

export type Rejection = { seq: number; type: string; reason: string };

/**
 * The deterministic rule engine. Feeding the same entries in the same order
 * always yields the same state, in the browser, on the server or in the
 * independent verifier. This file *is* the definition of the Bole Index.
 */
export class Ledger {
  readonly genesis: Genesis;
  readonly bindings = new Map<string, Binding>();
  readonly pubOwner = new Map<string, string>();
  readonly papers = new Map<string, PaperState>();
  readonly holdings = new Map<string, Holding[]>();
  readonly rejections: Rejection[] = [];
  private readonly monthCounts = new Map<string, number>();
  private readonly voted = new Set<string>();
  private readonly seenTokens = new Set<string>();
  nextSeq = 0;

  constructor(genesis: Genesis) {
    if (genesis.protocol !== PROTOCOL) throw new Error(`unsupported protocol ${genesis.protocol}`);
    this.genesis = genesis;
  }

  /** Returns null if the entry would be accepted at the current state, otherwise the reason. */
  async check(entry: Entry): Promise<string | null> {
    if (entry.seq !== this.nextSeq) return `expected seq ${this.nextSeq}, got ${entry.seq}`;
    const body = entry.body as { type?: unknown; protocol?: unknown };
    if (body?.protocol !== PROTOCOL) return 'wrong protocol';
    switch (body.type) {
      case 'bind':
        return this.checkBind(entry.body as BindBody);
      case 'paper':
        return this.checkPaper(entry.body as PaperBody, entry.sig);
      case 'vote':
        return this.checkVote(entry.body as VoteBody, entry.sig);
      default:
        return `unknown entry type ${String(body.type)}`;
    }
  }

  /**
   * Applies an entry from the log. Every entry consumes its seq; entries that
   * break a rule are recorded as rejections and have no effect.
   */
  async apply(entry: Entry): Promise<string | null> {
    const reason = await this.check(entry);
    if (entry.seq !== this.nextSeq) throw new Error(reason ?? 'seq mismatch');
    if (reason) {
      this.rejections.push({ seq: entry.seq, type: String((entry.body as { type?: unknown }).type), reason });
    } else {
      this.commit(entry);
    }
    this.nextSeq++;
    return reason;
  }

  private async checkBind(b: BindBody): Promise<string | null> {
    if (!isValidOrcid(b.orcid)) return 'invalid ORCID iD';
    if (!isHex(b.pub, 32)) return 'invalid public key';
    if (typeof b.idToken !== 'string') return 'missing id_token';
    if (this.seenTokens.has(b.idToken)) return 'id_token already used';
    let v;
    try {
      v = await verifyIdToken(b.idToken, this.genesis.orcid);
    } catch (e) {
      return `id_token invalid: ${(e as Error).message}`;
    }
    if (v.orcid !== b.orcid) return 'id_token is for a different ORCID iD';
    if (v.nonce !== bindingNonce(b.pub)) return 'id_token nonce does not commit to this key';
    const current = this.bindings.get(b.orcid);
    // Replaying an older (public) token must never roll a user back to an old key.
    if (current && v.iat <= current.iat) return 'a newer binding already exists';
    const owner = this.pubOwner.get(b.pub);
    if (owner && owner !== b.orcid) return 'key already bound to another ORCID iD';
    return null;
  }

  private checkPaper(p: PaperBody, sig?: string): string | null {
    if (!this.genesis.oracleKeys.includes(p.oracle)) return 'unknown oracle key';
    if (!verifyBodySignature(p, p.oracle, sig)) return 'bad oracle signature';
    if (!isCanonicalArxivId(p.arxiv)) return 'non-canonical arXiv id';
    if (!Number.isSafeInteger(p.citations) || p.citations < 0) return 'invalid citation count';
    if (!Array.isArray(p.authorOrcids) || !p.authorOrcids.every(isValidOrcid)) return 'invalid author ORCID list';
    if (typeof p.title !== 'string' || typeof p.source !== 'string') return 'invalid metadata';
    if (!Number.isSafeInteger(p.fetchedAt)) return 'invalid fetchedAt';
    const prev = this.papers.get(p.arxiv);
    if (prev && p.fetchedAt < prev.fetchedAt) return 'snapshot older than current one';
    return null;
  }

  private checkVote(v: VoteBody, sig?: string): string | null {
    if (!isValidOrcid(v.orcid)) return 'invalid ORCID iD';
    if (!isCanonicalArxivId(v.arxiv)) return 'non-canonical arXiv id';
    if (!Number.isSafeInteger(v.ts)) return 'invalid timestamp';
    if (v.ts < this.genesis.startsAt) return 'vote before genesis';
    const binding = this.bindings.get(v.orcid);
    if (!binding) return 'ORCID iD has no bound key';
    if (binding.pub !== v.pub) return 'vote not signed with the currently bound key';
    if (!verifyBodySignature(v, v.pub, sig)) return 'bad vote signature';
    if (this.voted.has(`${v.orcid}|${v.arxiv}`)) return 'already voted for this paper';
    const used = this.monthCounts.get(`${v.orcid}|${monthOf(v.ts)}`) ?? 0;
    if (used >= this.genesis.votesPerMonth) return `monthly limit of ${this.genesis.votesPerMonth} votes reached`;
    // Paper-dependent checks last: the server treats a missing snapshot as
    // "look it up", and must not do so for votes that fail anyway.
    const paper = this.papers.get(v.arxiv);
    if (!paper) return 'no citation snapshot for this paper';
    if (paper.authorOrcids.includes(v.orcid)) return 'authors cannot vote for their own paper';
    return null;
  }

  private commit(entry: Entry): void {
    const body = entry.body;
    if (body.type === 'bind') {
      const prev = this.bindings.get(body.orcid);
      if (prev) this.pubOwner.delete(prev.pub);
      const iat = decodeJwt(body.idToken).iat as number;
      this.bindings.set(body.orcid, { pub: body.pub, iat, seq: entry.seq });
      this.pubOwner.set(body.pub, body.orcid);
      this.seenTokens.add(body.idToken);
    } else if (body.type === 'paper') {
      const prev = this.papers.get(body.arxiv);
      this.papers.set(body.arxiv, {
        arxiv: body.arxiv,
        title: body.title,
        citations: body.citations,
        authorOrcids: [...body.authorOrcids],
        votes: prev?.votes ?? 0,
        snapshotSeq: entry.seq,
        fetchedAt: body.fetchedAt,
        source: body.source,
      });
    } else {
      const paper = this.papers.get(body.arxiv)!;
      const recognitionAtVote = paper.citations + paper.votes;
      paper.votes++;
      const list = this.holdings.get(body.orcid) ?? [];
      list.push({ arxiv: body.arxiv, seq: entry.seq, ts: body.ts, recognitionAtVote });
      this.holdings.set(body.orcid, list);
      this.voted.add(`${body.orcid}|${body.arxiv}`);
      const key = `${body.orcid}|${monthOf(body.ts)}`;
      this.monthCounts.set(key, (this.monthCounts.get(key) ?? 0) + 1);
    }
  }

  /** 承认度: citations + Bole votes. */
  recognition(arxiv: string): number {
    const p = this.papers.get(arxiv);
    return p ? p.citations + p.votes : 0;
  }

  votesUsed(orcid: string, month: string): number {
    return this.monthCounts.get(`${orcid}|${month}`) ?? 0;
  }

  hasVoted(orcid: string, arxiv: string): boolean {
    return this.voted.has(`${orcid}|${arxiv}`);
  }

  score(orcid: string): Score {
    const holdings = (this.holdings.get(orcid) ?? []).map((h) => {
      const recognitionNow = this.recognition(h.arxiv);
      return {
        ...h,
        title: this.papers.get(h.arxiv)?.title ?? '',
        recognitionNow,
        value: recognitionNow / Math.max(1, h.recognitionAtVote),
      };
    });
    return { orcid, index: holdings.reduce((s, h) => s + h.value, 0), holdings };
  }

  leaderboard(limit = 100): { orcid: string; index: number; votes: number }[] {
    return [...this.holdings.keys()]
      .map((orcid) => {
        const s = this.score(orcid);
        return { orcid, index: s.index, votes: s.holdings.length };
      })
      .sort((a, b) => b.index - a.index || a.orcid.localeCompare(b.orcid))
      .slice(0, limit);
  }
}

import { arxivDoi, normalizeOrcid } from '@bole/core';
import type { Config } from './config.ts';

/**
 * The citation oracle: the one place where the ledger takes input it cannot
 * verify cryptographically. Its outputs are signed, timestamped and published,
 * naming the public source, so anyone can audit them after the fact.
 */
export interface PaperInfo {
  arxiv: string;
  title: string;
  citations: number;
  authorOrcids: string[];
  source: string;
  /** false if some configured source failed (snapshot may be partial). */
  complete: boolean;
}

const UA = { 'User-Agent': 'bole-index/0.1 (+https://github.com/arxivcomment/bole_index)' };

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown | null> {
  const res = await fetch(url, { headers: { ...UA, ...headers }, signal: AbortSignal.timeout(15_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return res.json();
}

/** Confirms the paper exists on arXiv and returns its title, or null if it does not exist. */
export async function fetchArxivTitle(id: string): Promise<string | null> {
  const res = await fetch(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}&max_results=1`, {
    headers: UA,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`arXiv responded ${res.status}`);
  const xml = await res.text();
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(xml)?.[1];
  if (!entry || /<id>[^<]*api\/errors/.test(entry)) return null;
  const title = /<title[^>]*>([\s\S]*?)<\/title>/.exec(entry)?.[1];
  if (!title || title.trim() === 'Error') return null;
  return decodeXml(title.replace(/\s+/g, ' ').trim());
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

type SourceResult = { citations: number; authorOrcids: string[]; title?: string };

async function openAlex(id: string, cfg: Config): Promise<SourceResult> {
  const mailto = cfg.openAlexMailto ? `?mailto=${encodeURIComponent(cfg.openAlexMailto)}` : '';
  const w = (await getJson(`https://api.openalex.org/works/doi:${arxivDoi(id)}${mailto}`)) as {
    cited_by_count?: number;
    display_name?: string;
    authorships?: { author?: { orcid?: string | null } }[];
  } | null;
  if (!w) return { citations: 0, authorOrcids: [] };
  return {
    citations: w.cited_by_count ?? 0,
    title: w.display_name,
    authorOrcids: (w.authorships ?? []).map((a) => (a.author?.orcid ? normalizeOrcid(a.author.orcid) : null)).filter((x): x is string => !!x),
  };
}

async function semanticScholar(id: string, cfg: Config): Promise<SourceResult> {
  const headers: Record<string, string> = cfg.semanticScholarKey ? { 'x-api-key': cfg.semanticScholarKey } : {};
  const p = (await getJson(
    `https://api.semanticscholar.org/graph/v1/paper/arXiv:${encodeURIComponent(id)}?fields=title,citationCount,authors.externalIds`,
    headers,
  )) as { citationCount?: number; title?: string; authors?: { externalIds?: { ORCID?: string } | null }[] } | null;
  if (!p) return { citations: 0, authorOrcids: [] };
  return {
    citations: p.citationCount ?? 0,
    title: p.title,
    authorOrcids: (p.authors ?? []).map((a) => (a.externalIds?.ORCID ? normalizeOrcid(a.externalIds.ORCID) : null)).filter((x): x is string => !!x),
  };
}

const SOURCES: Record<string, (id: string, cfg: Config) => Promise<SourceResult>> = {
  openalex: openAlex,
  semanticscholar: semanticScholar,
  offline: async () => ({ citations: 0, authorOrcids: [] }),
};

/**
 * Looks a paper up in every configured source. Citations = the maximum across
 * sources (they index different versions of the same work); authors = union.
 * Returns null if the paper does not exist on arXiv.
 */
export async function lookupPaper(id: string, cfg: Config): Promise<PaperInfo | null> {
  const offline = cfg.citationSources.length === 1 && cfg.citationSources[0] === 'offline';
  const title = offline ? `arXiv:${id}` : await fetchArxivTitle(id);
  if (title === null) return null;

  const names = cfg.citationSources.filter((s) => s in SOURCES);
  const results = await Promise.allSettled(names.map((n) => SOURCES[n](id, cfg)));
  const ok = results.flatMap((r, i) => (r.status === 'fulfilled' ? [{ name: names[i], ...r.value }] : []));
  if (ok.length === 0) {
    const why = results.map((r) => (r.status === 'rejected' ? String(r.reason?.message ?? r.reason) : '')).join('; ');
    throw new Error(`no citation source answered: ${why}`);
  }
  return {
    arxiv: id,
    title,
    citations: Math.max(...ok.map((r) => r.citations)),
    authorOrcids: [...new Set(ok.flatMap((r) => r.authorOrcids))].sort(),
    source: ok.map((r) => r.name).join('+'),
    complete: ok.length === names.length,
  };
}

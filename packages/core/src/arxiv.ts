/**
 * arXiv identifiers. Votes are cast on a paper, not on a version, so the
 * canonical form drops the version suffix:
 *   new style  2301.01234   (YYMM.NNNN before 2015, YYMM.NNNNN since)
 *   old style  hep-th/9901001, math.AG/0601001
 */
const NEW_STYLE = /^(\d{2})(\d{2})\.(\d{4,5})(v\d+)?$/;
const OLD_STYLE = /^([a-z-]+(?:\.[a-z]{2})?)\/(\d{7})(v\d+)?$/i;

export function normalizeArxivId(input: string): string | null {
  if (typeof input !== 'string') return null;
  let s = input.trim();
  s = s.replace(/^https?:\/\/(www\.|export\.)?arxiv\.org\/(abs|pdf|html)\//i, '');
  s = s.replace(/\.pdf$/i, '');
  s = s.replace(/^arxiv:/i, '');
  s = s.replace(/\/$/, '');

  const m = NEW_STYLE.exec(s);
  if (m) {
    const month = Number(m[2]);
    if (month < 1 || month > 12) return null;
    const yymm = Number(m[1] + m[2]);
    // Five-digit sequence numbers started in 1501.
    if (m[3].length === 5 && yymm < 1501) return null;
    if (m[3].length === 4 && yymm >= 1501) return null;
    return `${m[1]}${m[2]}.${m[3]}`;
  }
  const o = OLD_STYLE.exec(s);
  if (o) {
    const [archive, sub] = o[1].split('.');
    return `${archive.toLowerCase()}${sub ? '.' + sub.toUpperCase() : ''}/${o[2]}`;
  }
  return null;
}

export function isCanonicalArxivId(s: unknown): s is string {
  return typeof s === 'string' && normalizeArxivId(s) === s;
}

export function arxivAbsUrl(id: string): string {
  return `https://arxiv.org/abs/${id}`;
}

/** arXiv mints DataCite DOIs of the form 10.48550/arXiv.<id> for every paper. */
export function arxivDoi(id: string): string {
  return `10.48550/arXiv.${id}`;
}

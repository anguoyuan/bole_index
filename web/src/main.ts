import {
  PROTOCOL,
  generateKeyPair,
  normalizeArxivId,
  normalizeOrcid,
  publicKeyOf,
  signBody,
  isHex,
  type KeyPair,
  type VoteBody,
} from '@bole/core';
import { errText, lang, locale, setLang, t } from './i18n.ts';

// ------------------------------------------------------------------ helpers

const $app = document.getElementById('app')!;
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number, d = 2) => n.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: n < 10 && n % 1 ? d : 0 });
const date = (ms: number) => new Date(ms).toLocaleDateString(locale());
const dateTime = (ms: number) => new Date(ms).toLocaleString(locale());

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data as { error?: string }).error ?? `HTTP ${r.status}`);
  return data as T;
}

// ------------------------------------------------------- the voter's own key

/**
 * The voting key lives only in this browser. The server never sees the secret;
 * that is what makes it impossible for the operators to cast votes for anyone.
 */
const KEY = 'bole.key';
const ORCID = 'bole.orcid';

function loadKey(): KeyPair | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as KeyPair | null;
    return k && isHex(k.secretKey, 32) ? k : null;
  } catch {
    return null;
  }
}
function ensureKey(): KeyPair {
  let k = loadKey();
  if (!k) {
    k = generateKeyPair();
    localStorage.setItem(KEY, JSON.stringify(k));
  }
  return k;
}
const myOrcid = () => localStorage.getItem(ORCID);

function login() {
  location.href = `/auth/orcid/start?pub=${ensureKey().publicKey}&lang=${lang}`;
}

// ----------------------------------------------------------------- state

interface GenesisInfo {
  genesisHash: string;
  devMode: boolean;
  unanchored?: boolean;
  genesis: { votesPerMonth: number; name: string };
  chain: { chainId: number; contract: string; explorer: string } | null;
  ipfsGateway: string;
}
let info: GenesisInfo;

interface Holding { arxiv: string; title: string; seq: number; ts: number; recognitionAtVote: number; recognitionNow: number; value: number }
interface Me { orcid: string; binding: { pub: string } | null; month: string; votesUsed: number; votesLeft: number; score: { index: number; holdings: Holding[] } }

/** Header, navigation and footer: re-rendered when the language changes. */
function renderChrome() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t('title');
  const o = myOrcid();
  document.getElementById('header')!.innerHTML = `
    <a href="#/" class="brand">${t('brand')} <small>${t('brandSub')}</small></a>
    <nav>
      <a href="#/">${t('navHome')}</a>
      <a href="#/papers">${t('navPapers')}</a>
      <a href="#/ledger">${t('navLedger')}</a>
      <a href="#/about">${t('navRules')}</a>
      ${o ? `<a href="#/me">${t('myIndex')}</a> <span class="muted mono">${esc(o)}</span>` : `<button id="login-btn">${t('login')}</button>`}
      <button class="secondary lang" id="lang-btn" title="Language / 语言">${lang === 'zh' ? 'EN' : '中文'}</button>
    </nav>`;
  document.getElementById('login-btn')?.addEventListener('click', login);
  document.getElementById('lang-btn')!.addEventListener('click', () => {
    setLang(lang === 'zh' ? 'en' : 'zh');
    renderChrome();
    route();
  });
  document.getElementById('footer')!.innerHTML = info
    ? t('footer')
    : t('footer');
}

// ------------------------------------------------------------------ views

function holdingsTable(hs: Holding[]) {
  if (!hs.length) return `<p class="muted">${t('noHoldings')}</p>`;
  return `<table><thead><tr><th>${t('colPaper')}</th><th class="num">${t('colRecAtVote')}</th><th class="num">${t('colShares')}</th><th class="num">${t('colRecNow')}</th><th class="num">${t('colValue')}</th></tr></thead><tbody>
  ${hs
    .map(
      (h) => `<tr><td><a href="#/paper/${esc(h.arxiv)}">arXiv:${esc(h.arxiv)}</a><br><span class="muted">${esc(h.title)}</span><br>
      <span class="muted">${date(h.ts)} · <a href="#/proof/${h.seq}">${t('record', { seq: h.seq })}</a></span></td>
      <td class="num">${h.recognitionAtVote}</td><td class="num">1/${Math.max(1, h.recognitionAtVote)}</td>
      <td class="num">${h.recognitionNow}</td><td class="num"><b>${fmt(h.value, 3)}</b></td></tr>`,
    )
    .join('')}</tbody></table>`;
}

async function viewHome() {
  const [stats, board] = await Promise.all([
    api<{ scholars: number; votes: number; papers: number; batches: number }>('/api/stats'),
    api<{ orcid: string; index: number; votes: number }[]>('/api/leaderboard?limit=20'),
  ]);
  $app.innerHTML = `
  <h1>${t('heroTitle')}</h1>
  <p class="lead">${t('heroLead')}</p>
  ${info.devMode ? `<div class="notice">${t('devNotice')}</div>` : info.unanchored ? `<div class="notice">${t('pilotNotice')}</div>` : ''}
  <div class="stats">
    <div class="stat"><b>${stats.scholars}</b><span>${t('statScholars')}</span></div>
    <div class="stat"><b>${stats.votes}</b><span>${t('statVotes')}</span></div>
    <div class="stat"><b>${stats.papers}</b><span>${t('statPapers')}</span></div>
    <div class="stat"><b>${stats.batches}</b><span>${t('statBatches')}</span></div>
  </div>
  <div id="vote-box"></div>
  <h2>${t('board')}</h2>
  ${
    board.length
      ? `<table><thead><tr><th>#</th><th>${t('colScholar')}</th><th class="num">${t('colVotes')}</th><th class="num">${t('colIndex')}</th></tr></thead><tbody>
      ${board.map((r, i) => `<tr><td>${i + 1}</td><td><a class="mono" href="#/scholar/${esc(r.orcid)}">${esc(r.orcid)}</a></td><td class="num">${r.votes}</td><td class="num"><b>${fmt(r.index, 3)}</b></td></tr>`).join('')}
      </tbody></table>`
      : `<p class="muted">${t('noVotesYet')}</p>`
  }`;
  renderVoteBox(document.getElementById('vote-box')!);
}

async function renderVoteBox(el: HTMLElement) {
  const orcid = myOrcid();
  if (!orcid) {
    el.innerHTML = `<div class="card"><p>${t('loginPrompt')}</p><button id="lg">${t('login')}</button></div>`;
    el.querySelector('#lg')!.addEventListener('click', login);
    return;
  }
  const me = await api<Me>(`/api/me/${orcid}`);
  const key = loadKey();
  if (!me.binding || !key || me.binding.pub !== key.publicKey) {
    el.innerHTML = `<div class="card"><p>${t('keyMismatch', { orcid: esc(orcid) })}</p><button id="lg">${t('relogin')}</button> <a href="#/key">${t('importKey')}</a></div>`;
    el.querySelector('#lg')!.addEventListener('click', login);
    return;
  }
  const dis = me.votesLeft ? '' : 'disabled';
  el.innerHTML = `<div class="card">
    <div class="row" style="justify-content:space-between"><b>${t('castTitle')}</b><span class="pill">${t('votesLeft', { left: me.votesLeft, total: info.genesis.votesPerMonth })}</span></div>
    <p class="muted">${t('arxivHint')}</p>
    <div class="row"><input type="text" id="arxiv" placeholder="${t('arxivPlaceholder')}" ${dis}><button id="look" ${dis}>${t('lookup')}</button></div>
    <div id="preview"></div></div>`;
  const input = el.querySelector<HTMLInputElement>('#arxiv')!;
  const preview = el.querySelector<HTMLElement>('#preview')!;
  const look = async () => {
    const id = normalizeArxivId(input.value);
    if (!id) return void (preview.innerHTML = `<div class="error">${t('badArxiv')}</div>`);
    preview.innerHTML = `<p class="muted">${t('lookingUp', { id: esc(id) })}</p>`;
    try {
      const p = await api<{ title: string; citations: number; votes: number; recognition: number }>(`/api/papers/${encodeURIComponent(id)}`);
      const r = p.recognition;
      preview.innerHTML = `<div class="notice"><b>${esc(p.title)}</b><br>
        <span class="muted">${t('paperMeta', { id: esc(id), citations: p.citations, votes: p.votes })}</span><br>
        ${t('sharesNow', { r, r1: Math.max(1, r), future: Math.max(1, r) * 100 })}</div>
        <p class="muted">${t('irreversible')}</p>
        <button id="cast">${t('confirmVote')}</button>`;
      preview.querySelector('#cast')!.addEventListener('click', async (ev) => {
        (ev.target as HTMLButtonElement).disabled = true;
        try {
          const body: VoteBody = { type: 'vote', protocol: PROTOCOL, orcid, arxiv: id, ts: Date.now(), pub: key.publicKey };
          const sig = signBody(body, key.secretKey);
          const res = await api<{ seq: number; recognitionAtVote: number }>('/api/votes', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ body, sig }),
          });
          preview.innerHTML = `<div class="notice good">${t('voted', { seq: res.seq, r: res.recognitionAtVote, r1: Math.max(1, res.recognitionAtVote) })} <a href="#/proof/${res.seq}">${t('viewProof')}</a></div>`;
          setTimeout(route, 1500);
        } catch (e) {
          preview.innerHTML = `<div class="error">${esc(errText(e))}</div>`;
        }
      });
    } catch (e) {
      preview.innerHTML = `<div class="error">${esc(errText(e))}</div>`;
    }
  };
  el.querySelector('#look')!.addEventListener('click', look);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && look());
}

async function viewScholar(orcid: string, mine = false) {
  const me = await api<Me>(`/api/me/${orcid}`);
  $app.innerHTML = `
    <h1>${mine ? t('myIndex') : t('scholar')} <a class="mono" style="font-size:1rem" href="https://orcid.org/${esc(orcid)}" target="_blank" rel="noopener">${esc(orcid)}</a></h1>
    <div class="big">${fmt(me.score.index, 3)}</div>
    <p class="muted">${t('indexSummary', { n: me.score.holdings.length, month: me.month, used: me.votesUsed })}</p>
    ${mine ? '<div id="vote-box"></div>' : ''}
    <h2>${mine ? t('shares') : t('scholarShares')}</h2>${holdingsTable(me.score.holdings)}
    ${mine ? `<h2>${t('keyTitle')}</h2><p class="muted">${t('yourPub')} <span class="mono">${esc(me.binding?.pub ?? '—')}</span><br><a href="#/key">${t('backupKey')}</a> · <a href="#" id="logout">${t('logout')}</a></p>` : ''}`;
  if (mine) {
    renderVoteBox(document.getElementById('vote-box')!);
    document.getElementById('logout')!.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem(ORCID);
      renderChrome();
      location.hash = '#/';
    });
  }
}

async function viewPaper(id: string) {
  const p = await api<{ arxiv: string; title: string; citations: number; votes: number; recognition: number; known: boolean; source?: string }>(
    `/api/papers/${encodeURIComponent(id)}`,
  );
  $app.innerHTML = `<h1>${esc(p.title)}</h1>
    <p><a href="https://arxiv.org/abs/${esc(p.arxiv)}" target="_blank" rel="noopener">arXiv:${esc(p.arxiv)}</a></p>
    <div class="stats"><div class="stat"><b>${p.recognition}</b><span>${t('recognition')}</span></div><div class="stat"><b>${p.citations}</b><span>${t('citations')}</span></div><div class="stat"><b>${p.votes}</b><span>${t('statVotes')}</span></div></div>
    ${p.source ? `<p class="muted">${t('citationsFrom', { source: esc(p.source) })}</p>` : ''}${p.known ? '' : `<p class="muted">${t('noVotesOnPaper')}</p>`}
    <div id="vote-box"></div>`;
  renderVoteBox(document.getElementById('vote-box')!);
}

async function viewPapers() {
  const list = await api<{ arxiv: string; title: string; citations: number; votes: number; recognition: number }[]>('/api/papers');
  $app.innerHTML = `<h1>${t('papersTitle')}</h1><table><thead><tr><th>${t('colPaper')}</th><th class="num">${t('colCitations')}</th><th class="num">${t('colVotes')}</th><th class="num">${t('recognition')}</th></tr></thead><tbody>
    ${list.map((p) => `<tr><td><a href="#/paper/${esc(p.arxiv)}">arXiv:${esc(p.arxiv)}</a><br><span class="muted">${esc(p.title)}</span></td><td class="num">${p.citations}</td><td class="num">${p.votes}</td><td class="num"><b>${p.recognition}</b></td></tr>`).join('')}
    </tbody></table>`;
}

async function viewLedger() {
  const stats = await api<{ entries: number; anchoredThroughSeq: number }>('/api/stats');
  const [batches, log] = await Promise.all([
    api<{ index: number; fromSeq: number; toSeq: number; root: string; cid: string; txHash: string | null; anchoredAt: number }[]>('/api/batches'),
    api<{ seq: number; recordedAt: number; body: { type: string; orcid?: string; arxiv?: string; citations?: number } }[]>(
      `/api/log?from=${Math.max(0, stats.entries - 30)}&limit=30`,
    ),
  ]);
  const c = info.chain;
  const explorer = c && c.chainId !== 31337 ? c.explorer : null; // a local chain has no public explorer
  const types: Record<string, string> = { vote: t('typeVote'), bind: t('typeBind'), paper: t('typePaper') };
  $app.innerHTML = `<h1>${t('ledgerTitle')}</h1>
    <p class="lead">${t('ledgerLead')}</p>
    <div class="card"><div>${t('genesisHash')} <span class="mono">${esc(info.genesisHash)}</span></div>
    <div>${c ? `${t('anchorContract')} ${explorer ? `<a class="mono" target="_blank" rel="noopener" href="${esc(explorer)}/address/${esc(c.contract)}">${esc(c.contract)}</a>` : `<span class="mono">${esc(c.contract)}</span>`} (chain ${c.chainId})` : `<span class="bad">${t('noChain')}</span>`}</div>
    <div>${t(stats.anchoredThroughSeq < 0 ? 'noneAnchored' : 'recordedThrough', { n: stats.entries, what: c ? t('anchored') : t('packed'), seq: stats.anchoredThroughSeq })}</div></div>
    <h2>${t('batches')}</h2>
    ${batches.length ? `<table><thead><tr><th>#</th><th>${t('colRecords')}</th><th>${t('colTime')}</th><th>${t('colIpfsTx')}</th></tr></thead><tbody>
      ${[...batches].reverse().map((b) => `<tr><td>${b.index}</td><td class="num">${b.fromSeq}–${b.toSeq}</td><td>${dateTime(b.anchoredAt)}</td>
        <td><a class="mono" target="_blank" rel="noopener" href="${b.cid.startsWith('local-') ? '' : esc(info.ipfsGateway)}/ipfs/${esc(b.cid)}">${esc(b.cid.slice(0, 24))}…</a><br>
        ${b.txHash ? (explorer ? `<a class="mono" target="_blank" rel="noopener" href="${esc(explorer)}/tx/${esc(b.txHash)}">${esc(b.txHash.slice(0, 24))}…</a>` : `<span class="mono">${esc(b.txHash.slice(0, 24))}…</span>`) : '<span class="muted">—</span>'}</td></tr>`).join('')}
      </tbody></table>` : `<p class="muted">${t('noBatches')}</p>`}
    <h2>${t('latest')}</h2>
    <table><thead><tr><th>#</th><th>${t('colType')}</th><th>${t('colContent')}</th><th>${t('colTime')}</th></tr></thead><tbody>
    ${[...log].reverse().map((e) => `<tr><td><a href="#/proof/${e.seq}">${e.seq}</a></td><td>${types[e.body.type] ?? esc(e.body.type)}</td>
      <td class="mono">${esc(e.body.orcid ?? '')} ${e.body.arxiv ? 'arXiv:' + esc(e.body.arxiv) : ''} ${e.body.citations !== undefined ? t('citationsN', { n: e.body.citations }) : ''}</td><td>${dateTime(e.recordedAt)}</td></tr>`).join('')}
    </tbody></table>`;
}

async function viewProof(seq: number) {
  const p = await api<{ entry: unknown; entryHash: string; anchored: boolean; batch?: { index: number; root: string; cid: string; txHash: string | null }; proof?: unknown }>(`/api/proof/${seq}`);
  const tx = p.batch?.txHash ? t('txSuffix', { tx: esc(p.batch.txHash) }) : '';
  $app.innerHTML = `<h1>${t('record', { seq })}</h1>
    ${p.anchored ? `<div class="notice good">${t('inBatch', { i: p.batch!.index, root: esc(p.batch!.root), tx })}</div>` : `<div class="notice">${t('notAnchored')}</div>`}
    <h2>${t('recordContent')}</h2><pre class="card mono" style="white-space:pre-wrap">${esc(JSON.stringify(p.entry, null, 2))}</pre>
    <h2>${t('hashProof')}</h2><pre class="card mono" style="white-space:pre-wrap">${esc(JSON.stringify({ entryHash: p.entryHash, proof: p.proof ?? null }, null, 2))}</pre>`;
}

function viewKey() {
  const k = loadKey();
  $app.innerHTML = `<h1>${t('keyPageTitle')}</h1>
    <p>${t('keyPageLead')}</p>
    <div class="card"><b>${t('publicKey')}</b><div class="mono">${esc(k?.publicKey ?? t('notGenerated'))}</div></div>
    <div class="card"><b>${t('backupTitle')}</b><p class="muted">${t('backupWarn')}</p>
      <button class="secondary" id="show">${t('showSecret')}</button><div id="sk" class="mono"></div></div>
    <div class="card"><b>${t('importTitle')}</b><div class="row"><input type="text" id="imp" placeholder="${t('importPlaceholder')}"><button id="doimp">${t('importBtn')}</button></div><div id="impmsg"></div></div>`;
  document.getElementById('show')!.addEventListener('click', () => (document.getElementById('sk')!.textContent = k?.secretKey ?? ''));
  document.getElementById('doimp')!.addEventListener('click', () => {
    const sk = (document.getElementById('imp') as HTMLInputElement).value.trim().toLowerCase();
    if (!isHex(sk, 32)) return void (document.getElementById('impmsg')!.innerHTML = `<div class="error">${t('badFormat')}</div>`);
    localStorage.setItem(KEY, JSON.stringify({ secretKey: sk, publicKey: publicKeyOf(sk) }));
    viewKey();
  });
}

function viewAbout() {
  $app.innerHTML = `<h1>${t('rulesTitle')}</h1>
  <p class="lead">${t('rulesLead')}</p>
  <ol>
    <li>${t('rule1', { n: info.genesis.votesPerMonth })}</li>
    <li>${t('rule2')}</li>
    <li>${t('rule3')}</li>
    <li>${t('rule4')}</li>
  </ol>
  <p>${t('ruleExample')}</p>
  <h2>${t('trustTitle')}</h2>
  <ul>
    <li>${t('trustId')}</li>
    <li>${t('trustVote')}</li>
    <li>${t('trustPaper')}</li>
    <li>${t('trustStore')}</li>
    <li>${t('trustChain')}</li>
    <li>${t('trustVerify')}</li>
  </ul>`;
}

// ------------------------------------------------------------------ router

async function route() {
  const [page, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const arg = decodeURIComponent(rest.join('/'));
  try {
    if (page === 'bound') {
      const o = normalizeOrcid(arg);
      if (o) localStorage.setItem(ORCID, o);
      renderChrome();
      location.replace('#/me');
      return;
    }
    if (page === 'error') {
      $app.innerHTML = `<div class="error">${esc(errText(arg))}</div><p><a href="#/">${t('back')}</a></p>`;
      return;
    }
    if (page === 'me') {
      const o = myOrcid();
      return o ? await viewScholar(o, true) : login();
    }
    const scholar = normalizeOrcid(arg);
    if (page === 'scholar' && scholar) return await viewScholar(scholar, scholar === myOrcid());
    if (page === 'paper') return await viewPaper(arg);
    if (page === 'papers') return await viewPapers();
    if (page === 'ledger') return await viewLedger();
    if (page === 'proof') return await viewProof(Number(arg));
    if (page === 'key') return viewKey();
    if (page === 'about') return viewAbout();
    await viewHome();
  } catch (e) {
    $app.innerHTML = `<div class="error">${esc(errText(e))}</div>`;
  }
}

(async () => {
  renderChrome();
  $app.innerHTML = `<p class="muted">${t('loading')}</p>`;
  info = await api<GenesisInfo>('/api/genesis');
  renderChrome();
  window.addEventListener('hashchange', route);
  route();
})();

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

// ------------------------------------------------------------------ helpers

const $app = document.getElementById('app')!;
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number, d = 2) => n.toLocaleString('zh-CN', { maximumFractionDigits: d, minimumFractionDigits: n < 10 && n % 1 ? d : 0 });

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
  location.href = `/auth/orcid/start?pub=${ensureKey().publicKey}`;
}

// ----------------------------------------------------------------- state

interface GenesisInfo {
  genesisHash: string;
  devMode: boolean;
  genesis: { votesPerMonth: number; name: string };
  chain: { chainId: number; contract: string; explorer: string } | null;
  ipfsGateway: string;
}
let info: GenesisInfo;

interface Holding { arxiv: string; title: string; seq: number; ts: number; recognitionAtVote: number; recognitionNow: number; value: number }
interface Me { orcid: string; binding: { pub: string } | null; month: string; votesUsed: number; votesLeft: number; score: { index: number; holdings: Holding[] } }

function renderWho() {
  const o = myOrcid();
  document.getElementById('who')!.innerHTML = o
    ? `<a href="#/me">我的伯乐指数</a> <span class="muted mono">${esc(o)}</span>`
    : `<button id="login-btn">用 ORCID 登录</button>`;
  document.getElementById('login-btn')?.addEventListener('click', login);
}

// ------------------------------------------------------------------ views

function holdingsTable(hs: Holding[]) {
  if (!hs.length) return `<p class="muted">还没有投过票。</p>`;
  return `<table><thead><tr><th>论文</th><th class="num">投票时承认度</th><th class="num">伯乐股</th><th class="num">现在承认度</th><th class="num">价值</th></tr></thead><tbody>
  ${hs
    .map(
      (h) => `<tr><td><a href="#/paper/${esc(h.arxiv)}">arXiv:${esc(h.arxiv)}</a><br><span class="muted">${esc(h.title)}</span><br>
      <span class="muted">${new Date(h.ts).toLocaleDateString('zh-CN')} · <a href="#/proof/${h.seq}">记录 #${h.seq}</a></span></td>
      <td class="num">${h.recognitionAtVote}</td><td class="num">1/${Math.max(1, h.recognitionAtVote)}</td>
      <td class="num">${h.recognitionNow}</td><td class="num"><b>${fmt(h.value, 3)}</b></td></tr>`,
    )
    .join('')}</tbody></table>`;
}

async function viewHome() {
  const [stats, board] = await Promise.all([
    api<{ scholars: number; votes: number; papers: number; batches: number; entries: number; anchoredThroughSeq: number }>('/api/stats'),
    api<{ orcid: string; index: number; votes: number }[]>('/api/leaderboard?limit=20'),
  ]);
  $app.innerHTML = `
  <h1>在一篇好工作出名之前认出它</h1>
  <p class="lead">每位学者每月两票，投给当月读到的、最认可的两篇论文。投票时论文的承认度越低，得到的伯乐股越多；论文日后被学界承认，伯乐股就随之升值。</p>
  ${info.devMode ? `<div class="notice">开发模式：ORCID 登录是本地模拟的，数据不是真实账本。</div>` : ''}
  <div class="stats">
    <div class="stat"><b>${stats.scholars}</b><span>认证学者</span></div>
    <div class="stat"><b>${stats.votes}</b><span>伯乐票</span></div>
    <div class="stat"><b>${stats.papers}</b><span>论文</span></div>
    <div class="stat"><b>${stats.batches}</b><span>已上链批次</span></div>
  </div>
  <div id="vote-box"></div>
  <h2>伯乐榜</h2>
  ${
    board.length
      ? `<table><thead><tr><th>#</th><th>学者 (ORCID)</th><th class="num">票数</th><th class="num">伯乐指数</th></tr></thead><tbody>
      ${board.map((r, i) => `<tr><td>${i + 1}</td><td><a class="mono" href="#/scholar/${esc(r.orcid)}">${esc(r.orcid)}</a></td><td class="num">${r.votes}</td><td class="num"><b>${fmt(r.index, 3)}</b></td></tr>`).join('')}
      </tbody></table>`
      : `<p class="muted">还没有人投票。成为第一位伯乐。</p>`
  }`;
  renderVoteBox(document.getElementById('vote-box')!);
}

async function renderVoteBox(el: HTMLElement) {
  const orcid = myOrcid();
  if (!orcid) {
    el.innerHTML = `<div class="card"><p>用 ORCID 登录后即可投票。登录时浏览器会生成一把只属于你的签名密钥，ORCID 会为它作证。</p><button id="lg">用 ORCID 登录</button></div>`;
    el.querySelector('#lg')!.addEventListener('click', login);
    return;
  }
  const me = await api<Me>(`/api/me/${orcid}`);
  const key = loadKey();
  if (!me.binding || !key || me.binding.pub !== key.publicKey) {
    el.innerHTML = `<div class="card"><p>这个浏览器里的密钥和 ${esc(orcid)} 当前绑定的密钥不一致（可能换了设备，或者清空了浏览器数据）。重新登录 ORCID 就能把这台设备上的新密钥绑定上去，之前投的票仍然有效。</p><button id="lg">重新用 ORCID 登录</button> <a href="#/key">导入备份的密钥</a></div>`;
    el.querySelector('#lg')!.addEventListener('click', login);
    return;
  }
  el.innerHTML = `<div class="card">
    <div class="row" style="justify-content:space-between"><b>投出伯乐票</b><span class="pill">${me.month} 剩余 ${me.votesLeft} / ${info.genesis.votesPerMonth} 票</span></div>
    <p class="muted">输入 arXiv 编号或链接，例如 2401.01234 或 https://arxiv.org/abs/2401.01234</p>
    <div class="row"><input type="text" id="arxiv" placeholder="arXiv 编号" ${me.votesLeft ? '' : 'disabled'}><button id="look" ${me.votesLeft ? '' : 'disabled'}>查询</button></div>
    <div id="preview"></div></div>`;
  const input = el.querySelector<HTMLInputElement>('#arxiv')!;
  const preview = el.querySelector<HTMLElement>('#preview')!;
  const look = async () => {
    const id = normalizeArxivId(input.value);
    if (!id) return void (preview.innerHTML = `<div class="error">不是有效的 arXiv 编号。</div>`);
    preview.innerHTML = `<p class="muted">查询 arXiv:${esc(id)}…</p>`;
    try {
      const p = await api<{ title: string; citations: number; votes: number; recognition: number }>(`/api/papers/${encodeURIComponent(id)}`);
      const r = p.recognition;
      preview.innerHTML = `<div class="notice"><b>${esc(p.title)}</b><br>
        <span class="muted">arXiv:${esc(id)} · 引用 ${p.citations} · 伯乐票 ${p.votes}</span><br>
        当前承认度 <b>${r}</b>，现在投票得到 <b>1/${Math.max(1, r)}</b> 份伯乐股。如果它日后承认度涨到 ${Math.max(1, r) * 100}，这一票价值 100。</div>
        <p class="muted">投票会用你本地的密钥签名并永久记录，不能撤回。</p>
        <button id="cast">确认投票</button>`;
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
          preview.innerHTML = `<div class="notice good">已记录为第 #${res.seq} 条。投票时承认度 ${res.recognitionAtVote}，你获得 1/${Math.max(1, res.recognitionAtVote)} 份伯乐股。<a href="#/proof/${res.seq}">查看存证</a></div>`;
          setTimeout(route, 1500);
        } catch (e) {
          preview.innerHTML = `<div class="error">${esc((e as Error).message)}</div>`;
        }
      });
    } catch (e) {
      preview.innerHTML = `<div class="error">${esc((e as Error).message)}</div>`;
    }
  };
  el.querySelector('#look')!.addEventListener('click', look);
  input.addEventListener('keydown', (e) => e.key === 'Enter' && look());
}

async function viewScholar(orcid: string, mine = false) {
  const me = await api<Me>(`/api/me/${orcid}`);
  $app.innerHTML = `
    <h1>${mine ? '我的伯乐指数' : '学者'} <a class="mono" style="font-size:1rem" href="https://orcid.org/${esc(orcid)}" target="_blank" rel="noopener">${esc(orcid)}</a></h1>
    <div class="big">${fmt(me.score.index, 3)}</div>
    <p class="muted">伯乐指数 = Σ 现在承认度 ÷ 投票时承认度 · 已投 ${me.score.holdings.length} 票 · ${me.month} 已用 ${me.votesUsed} 票</p>
    ${mine ? '<div id="vote-box"></div>' : ''}
    <h2>伯乐股</h2>${holdingsTable(me.score.holdings)}
    ${mine ? `<h2>密钥</h2><p class="muted">你的签名公钥 <span class="mono">${esc(me.binding?.pub ?? '—')}</span>。<a href="#/key">备份或导入密钥</a> · <a href="#" id="logout">在此设备退出</a></p>` : ''}`;
  if (mine) {
    renderVoteBox(document.getElementById('vote-box')!);
    document.getElementById('logout')!.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem(ORCID);
      renderWho();
      location.hash = '#/';
    });
  }
}

async function viewPaper(id: string) {
  const p = await api<{ arxiv: string; title: string; citations: number; votes: number; recognition: number; known: boolean; source?: string; authorOrcids: string[] }>(
    `/api/papers/${encodeURIComponent(id)}`,
  );
  $app.innerHTML = `<h1>${esc(p.title)}</h1>
    <p><a href="https://arxiv.org/abs/${esc(p.arxiv)}" target="_blank" rel="noopener">arXiv:${esc(p.arxiv)}</a></p>
    <div class="stats"><div class="stat"><b>${p.recognition}</b><span>承认度</span></div><div class="stat"><b>${p.citations}</b><span>引用（${esc(p.source ?? '')}）</span></div><div class="stat"><b>${p.votes}</b><span>伯乐票</span></div></div>
    ${p.known ? '' : '<p class="muted">还没有人投过这篇论文。</p>'}
    <div id="vote-box"></div>`;
  renderVoteBox(document.getElementById('vote-box')!);
}

async function viewPapers() {
  const list = await api<{ arxiv: string; title: string; citations: number; votes: number; recognition: number }[]>('/api/papers');
  $app.innerHTML = `<h1>论文</h1><table><thead><tr><th>论文</th><th class="num">引用</th><th class="num">伯乐票</th><th class="num">承认度</th></tr></thead><tbody>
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
  $app.innerHTML = `<h1>公开账本</h1>
    <p class="lead">每条记录都由签名者本人签名，打包后存入 IPFS，并把 Merkle 根写进 Base 上的合约。任何人都可以用开源验证器 <span class="mono">bole-verify</span> 从链上重算所有人的伯乐指数，不需要信任这台服务器。</p>
    <div class="card"><div>创世规则哈希 <span class="mono">${esc(info.genesisHash)}</span></div>
    <div>${c ? `锚定合约 <a class="mono" target="_blank" rel="noopener" href="${esc(c.explorer)}/address/${esc(c.contract)}">${esc(c.contract)}</a>（chain ${c.chainId}）` : '<span class="bad">未配置区块链（开发模式）</span>'}</div>
    <div>已记录 ${stats.entries} 条，已${c ? '上链' : '打包'}至 #${stats.anchoredThroughSeq}</div></div>
    <h2>批次</h2>
    ${batches.length ? `<table><thead><tr><th>#</th><th>记录</th><th>时间</th><th>IPFS / 交易</th></tr></thead><tbody>
      ${[...batches].reverse().map((b) => `<tr><td>${b.index}</td><td class="num">${b.fromSeq}–${b.toSeq}</td><td>${new Date(b.anchoredAt).toLocaleString('zh-CN')}</td>
        <td><a class="mono" target="_blank" rel="noopener" href="${b.cid.startsWith('local-') ? '' : esc(info.ipfsGateway)}/ipfs/${esc(b.cid)}">${esc(b.cid.slice(0, 24))}…</a><br>
        ${b.txHash && c ? `<a class="mono" target="_blank" rel="noopener" href="${esc(c.explorer)}/tx/${esc(b.txHash)}">${esc(b.txHash.slice(0, 24))}…</a>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
      </tbody></table>` : '<p class="muted">还没有批次。</p>'}
    <h2>最新记录</h2>
    <table><thead><tr><th>#</th><th>类型</th><th>内容</th><th>时间</th></tr></thead><tbody>
    ${[...log].reverse().map((e) => `<tr><td><a href="#/proof/${e.seq}">${e.seq}</a></td><td>${({ vote: '投票', bind: '绑定', paper: '引用快照' } as Record<string, string>)[e.body.type] ?? esc(e.body.type)}</td>
      <td class="mono">${esc(e.body.orcid ?? '')} ${e.body.arxiv ? 'arXiv:' + esc(e.body.arxiv) : ''} ${e.body.citations !== undefined ? '引用 ' + e.body.citations : ''}</td><td>${new Date(e.recordedAt).toLocaleString('zh-CN')}</td></tr>`).join('')}
    </tbody></table>`;
}

async function viewProof(seq: number) {
  const p = await api<{ entry: unknown; entryHash: string; anchored: boolean; batch?: { index: number; root: string; cid: string; txHash: string | null }; proof?: unknown }>(`/api/proof/${seq}`);
  $app.innerHTML = `<h1>记录 #${seq}</h1>
    ${p.anchored ? `<div class="notice good">已包含在第 ${p.batch!.index} 批，Merkle 根 <span class="mono">${esc(p.batch!.root)}</span>${p.batch!.txHash ? `，交易 <span class="mono">${esc(p.batch!.txHash)}</span>` : ''}。</div>` : `<div class="notice">尚未上链，会在下一批次锚定。</div>`}
    <h2>记录内容</h2><pre class="card mono" style="white-space:pre-wrap">${esc(JSON.stringify(p.entry, null, 2))}</pre>
    <h2>条目哈希与 Merkle 证明</h2><pre class="card mono" style="white-space:pre-wrap">${esc(JSON.stringify({ entryHash: p.entryHash, proof: p.proof ?? null }, null, 2))}</pre>`;
}

function viewKey() {
  const k = loadKey();
  $app.innerHTML = `<h1>签名密钥</h1>
    <p>你的投票由这把 Ed25519 密钥签名，私钥只保存在这个浏览器里。丢失私钥不会丢失已投的票；在新设备上重新登录 ORCID 会绑定一把新密钥。</p>
    <div class="card"><b>公钥</b><div class="mono">${esc(k?.publicKey ?? '（尚未生成）')}</div></div>
    <div class="card"><b>备份私钥</b><p class="muted">私钥能以你的名义投票，请妥善保管。</p>
      <button class="secondary" id="show">显示私钥</button><div id="sk" class="mono"></div></div>
    <div class="card"><b>导入私钥</b><div class="row"><input type="text" id="imp" placeholder="64 位十六进制私钥"><button id="doimp">导入</button></div><div id="impmsg"></div></div>`;
  document.getElementById('show')!.addEventListener('click', () => (document.getElementById('sk')!.textContent = k?.secretKey ?? ''));
  document.getElementById('doimp')!.addEventListener('click', () => {
    const sk = (document.getElementById('imp') as HTMLInputElement).value.trim().toLowerCase();
    if (!isHex(sk, 32)) return void (document.getElementById('impmsg')!.innerHTML = '<div class="error">格式不对</div>');
    localStorage.setItem(KEY, JSON.stringify({ secretKey: sk, publicKey: publicKeyOf(sk) }));
    viewKey();
  });
}

function viewAbout() {
  $app.innerHTML = `<h1>规则</h1>
  <p class="lead">伯乐指数奖励这样的学者：善用有限的阅读时间，在一篇好工作出名之前就认出它。</p>
  <ol>
    <li>每位学者每月（UTC 自然月）有 <b>${info.genesis.votesPerMonth}</b> 票，投给当月读到的、自己最认可的论文。同一篇论文只能投一次，不能投自己署名的论文。</li>
    <li>投票时记下论文的<b>承认度</b> = 引用数 + 伯乐票数，投票者获得 <span class="formula">1 / max(1, 承认度)</span> 份伯乐股。</li>
    <li>每份伯乐股的价值等于论文<b>当前</b>的承认度。</li>
    <li>学者所有伯乐股的价值之和就是他的伯乐指数：<span class="formula">Σ 现在承认度 ÷ 投票时承认度</span>。</li>
  </ol>
  <p>例：承认度为 8 时投票，得 1/8 股；一年后承认度涨到 8000，这一票值 1000。承认度 8000 时才投，即使再翻一倍也只值 2。</p>
  <h2>为什么不需要相信我们</h2>
  <ul>
    <li><b>身份</b>：用 ORCID 登录。浏览器生成的签名公钥被写进 ORCID 签发的 id_token（OpenID nonce），任何人都能用 ORCID 的公钥验证"这把密钥属于这个 ORCID"。</li>
    <li><b>投票</b>：每张票由投票者本人的私钥签名，服务器没有私钥，伪造不了任何人的票。</li>
    <li><b>论文</b>：以 arXiv 编号认证。引用数来自公开数据源（OpenAlex、Semantic Scholar），每次快照都会签名、记时间并公开，可以随时对照核查。</li>
    <li><b>存储</b>：记录按批打包存入 IPFS，由多所高校和机构的节点各自保存。</li>
    <li><b>不可篡改</b>：每批的 Merkle 根写入 Base 区块链上的合约。合约没有管理员、不能升级，也没有任何修改或删除记录的函数。</li>
    <li><b>可重算</b>：全部代码开源。任何人运行 <span class="mono">bole-verify</span>，都能从链上和 IPFS 独立重算每个人的伯乐指数。</li>
  </ul>`;
}

// ------------------------------------------------------------------ router

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const [page, ...rest] = parts;
  const arg = decodeURIComponent(rest.join('/'));
  try {
    if (page === 'bound') {
      const o = normalizeOrcid(arg);
      if (o) localStorage.setItem(ORCID, o);
      renderWho();
      location.replace('#/me');
      return;
    }
    if (page === 'error') {
      $app.innerHTML = `<div class="error">${esc(arg)}</div><p><a href="#/">返回首页</a></p>`;
      return;
    }
    if (page === 'me') {
      const o = myOrcid();
      return o ? await viewScholar(o, true) : login();
    }
    if (page === 'scholar' && normalizeOrcid(arg)) return await viewScholar(normalizeOrcid(arg)!, normalizeOrcid(arg) === myOrcid());
    if (page === 'paper') return await viewPaper(arg);
    if (page === 'papers') return await viewPapers();
    if (page === 'ledger') return await viewLedger();
    if (page === 'proof') return await viewProof(Number(arg));
    if (page === 'key') return viewKey();
    if (page === 'about') return viewAbout();
    await viewHome();
  } catch (e) {
    $app.innerHTML = `<div class="error">${esc((e as Error).message)}</div>`;
  }
}

(async () => {
  info = await api<GenesisInfo>('/api/genesis');
  document.getElementById('genesis')!.innerHTML = `创世 <span class="mono">${esc(info.genesisHash.slice(0, 12))}…</span>`;
  renderWho();
  window.addEventListener('hashchange', route);
  route();
})();

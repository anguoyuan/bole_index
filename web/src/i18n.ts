/** UI strings in Chinese and English. `{name}` placeholders are filled by t(). */
export type Lang = 'zh' | 'en';

const zh = {
  title: '伯乐指数 · Bole Index',
  brand: '伯乐指数',
  brandSub: 'Bole Index',
  navHome: '首页',
  navPapers: '论文',
  navLedger: '账本',
  navRules: '规则',
  myIndex: '我的伯乐指数',
  login: '用 ORCID 登录',
  relogin: '重新用 ORCID 登录',
  loading: '加载中…',
  footer: '开源 · 每张票由投票者本人签名 · 记录存于 IPFS 并锚定在 Base 上',
  genesis: '创世',

  heroTitle: '在一篇好工作出名之前认出它',
  heroLead: '每位学者每月两票，投给当月读到的、最认可的两篇论文。投票时论文的承认度越低，得到的伯乐股越多；论文日后被学界承认，伯乐股就随之升值。',
  devNotice: '开发模式：ORCID 登录是本地模拟的，数据不是真实账本。',
  statScholars: '认证学者',
  statVotes: '伯乐票',
  statPapers: '论文',
  statBatches: '已上链批次',
  board: '伯乐榜',
  colScholar: '学者 (ORCID)',
  colVotes: '票数',
  colIndex: '伯乐指数',
  noVotesYet: '还没有人投票。成为第一位伯乐。',

  loginPrompt: '用 ORCID 登录后即可投票。登录时浏览器会生成一把只属于你的签名密钥，ORCID 会为它作证。',
  keyMismatch: '这个浏览器里的密钥和 {orcid} 当前绑定的密钥不一致（可能换了设备，或者清空了浏览器数据）。重新登录 ORCID 就能把这台设备上的新密钥绑定上去，之前投的票仍然有效。',
  importKey: '导入备份的密钥',
  castTitle: '投出伯乐票',
  votesLeft: '{month} 剩余 {left} / {total} 票',
  arxivHint: '输入 arXiv 编号或链接，例如 2401.01234 或 https://arxiv.org/abs/2401.01234',
  arxivPlaceholder: 'arXiv 编号',
  lookup: '查询',
  badArxiv: '不是有效的 arXiv 编号。',
  lookingUp: '查询 arXiv:{id}…',
  paperMeta: 'arXiv:{id} · 引用 {citations} · 伯乐票 {votes}',
  sharesNow: '当前承认度 <b>{r}</b>，现在投票得到 <b>1/{r1}</b> 份伯乐股。如果它日后承认度涨到 {future}，这一票价值 100。',
  irreversible: '投票会用你本地的密钥签名并永久记录，不能撤回。',
  confirmVote: '确认投票',
  voted: '已记录为第 #{seq} 条。投票时承认度 {r}，你获得 1/{r1} 份伯乐股。',
  viewProof: '查看存证',

  scholar: '学者',
  indexFormula: '伯乐指数 = Σ 现在承认度 ÷ 投票时承认度 · 已投 {n} 票 · {month} 已用 {used} 票',
  shares: '伯乐股',
  noHoldings: '还没有投过票。',
  colPaper: '论文',
  colRecAtVote: '投票时承认度',
  colShares: '伯乐股',
  colRecNow: '现在承认度',
  colValue: '价值',
  record: '记录 #{seq}',
  keyTitle: '密钥',
  yourPub: '你的签名公钥',
  backupKey: '备份或导入密钥',
  logout: '在此设备退出',

  recognition: '承认度',
  citationsFrom: '引用（{source}）',
  noVotesOnPaper: '还没有人投过这篇论文。',
  papersTitle: '论文',
  colCitations: '引用',

  ledgerTitle: '公开账本',
  ledgerLead: '每条记录都由签名者本人签名，打包后存入 IPFS，并把 Merkle 根写进 Base 上的合约。任何人都可以用开源验证器 bole-verify 从链上重算所有人的伯乐指数，不需要信任这台服务器。',
  genesisHash: '创世规则哈希',
  anchorContract: '锚定合约',
  noChain: '未配置区块链（开发模式）',
  recordedThrough: '已记录 {n} 条，已{what}至 #{seq}',
  anchored: '上链',
  packed: '打包',
  batches: '批次',
  colRecords: '记录',
  colTime: '时间',
  colIpfsTx: 'IPFS / 交易',
  noBatches: '还没有批次。',
  latest: '最新记录',
  colType: '类型',
  colContent: '内容',
  typeVote: '投票',
  typeBind: '绑定',
  typePaper: '引用快照',
  citationsN: '引用 {n}',

  inBatch: '已包含在第 {i} 批，Merkle 根 <span class="mono">{root}</span>{tx}。',
  txSuffix: '，交易 <span class="mono">{tx}</span>',
  notAnchored: '尚未上链，会在下一批次锚定。',
  recordContent: '记录内容',
  hashProof: '条目哈希与 Merkle 证明',

  keyPageTitle: '签名密钥',
  keyPageLead: '你的投票由这把 Ed25519 密钥签名，私钥只保存在这个浏览器里。丢失私钥不会丢失已投的票；在新设备上重新登录 ORCID 会绑定一把新密钥。',
  publicKey: '公钥',
  notGenerated: '（尚未生成）',
  backupTitle: '备份私钥',
  backupWarn: '私钥能以你的名义投票，请妥善保管。',
  showSecret: '显示私钥',
  importTitle: '导入私钥',
  importPlaceholder: '64 位十六进制私钥',
  importBtn: '导入',
  badFormat: '格式不对',

  back: '返回首页',

  rulesTitle: '规则',
  rulesLead: '伯乐指数奖励这样的学者：善用有限的阅读时间，在一篇好工作出名之前就认出它。',
  rule1: '每位学者每月（UTC 自然月）有 <b>{n}</b> 票，投给当月读到的、自己最认可的论文。同一篇论文只能投一次，不能投自己署名的论文。',
  rule2: '投票时记下论文的<b>承认度</b> = 引用数 + 伯乐票数，投票者获得 <span class="formula">1 / max(1, 承认度)</span> 份伯乐股。',
  rule3: '每份伯乐股的价值等于论文<b>当前</b>的承认度。',
  rule4: '学者所有伯乐股的价值之和就是他的伯乐指数：<span class="formula">Σ 现在承认度 ÷ 投票时承认度</span>。',
  ruleExample: '例：承认度为 8 时投票，得 1/8 股；一年后承认度涨到 8000，这一票值 1000。承认度 8000 时才投，即使再翻一倍也只值 2。',
  trustTitle: '为什么不需要相信我们',
  trustId: '<b>身份</b>：用 ORCID 登录。浏览器生成的签名公钥被写进 ORCID 签发的 id_token（OpenID nonce），任何人都能用 ORCID 的公钥验证“这把密钥属于这个 ORCID”。',
  trustVote: '<b>投票</b>：每张票由投票者本人的私钥签名，服务器没有私钥，伪造不了任何人的票。',
  trustPaper: '<b>论文</b>：以 arXiv 编号认证。引用数来自公开数据源（OpenAlex、Semantic Scholar），每次快照都会签名、记时间并公开，可以随时对照核查。',
  trustStore: '<b>存储</b>：记录按批打包存入 IPFS，由多所高校和机构的节点各自保存。',
  trustChain: '<b>不可篡改</b>：每批的 Merkle 根写入 Base 区块链上的合约。合约没有管理员、不能升级，也没有任何修改或删除记录的函数。',
  trustVerify: '<b>可重算</b>：全部代码开源。任何人运行 <span class="mono">bole-verify</span>，都能从链上和 IPFS 独立重算每个人的伯乐指数。',
};

type Dict = Record<keyof typeof zh, string>;

const en: Dict = {
  title: 'Bole Index · 伯乐指数',
  brand: 'Bole Index',
  brandSub: '伯乐指数',
  navHome: 'Home',
  navPapers: 'Papers',
  navLedger: 'Ledger',
  navRules: 'Rules',
  myIndex: 'My Bole Index',
  login: 'Sign in with ORCID',
  relogin: 'Sign in with ORCID again',
  loading: 'Loading…',
  footer: 'Open source · every vote is signed by the voter · records stored on IPFS and anchored on Base',
  genesis: 'genesis',

  heroTitle: 'Recognize good work before it becomes famous',
  heroLead: 'Each scholar has two votes a month, for the two papers they most endorse among those they read that month. The lower a paper’s recognition when you vote, the more Bole shares you receive; as the community comes to recognize the paper, your shares grow in value.',
  devNotice: 'Dev mode: ORCID sign-in is simulated locally; this is not a real ledger.',
  statScholars: 'verified scholars',
  statVotes: 'Bole votes',
  statPapers: 'papers',
  statBatches: 'anchored batches',
  board: 'Leaderboard',
  colScholar: 'Scholar (ORCID)',
  colVotes: 'Votes',
  colIndex: 'Bole Index',
  noVotesYet: 'No votes yet. Be the first Bole.',

  loginPrompt: 'Sign in with ORCID to vote. Your browser generates a signing key that only you hold, and ORCID vouches for it.',
  keyMismatch: 'The key in this browser does not match the key currently bound to {orcid} (perhaps a new device, or browser data was cleared). Sign in with ORCID again to bind this device’s key; your earlier votes remain valid.',
  importKey: 'Import a backed-up key',
  castTitle: 'Cast a Bole vote',
  votesLeft: '{month}: {left} / {total} votes left',
  arxivHint: 'Enter an arXiv ID or link, e.g. 2401.01234 or https://arxiv.org/abs/2401.01234',
  arxivPlaceholder: 'arXiv ID',
  lookup: 'Look up',
  badArxiv: 'Not a valid arXiv ID.',
  lookingUp: 'Looking up arXiv:{id}…',
  paperMeta: 'arXiv:{id} · {citations} citations · {votes} Bole votes',
  sharesNow: 'Current recognition <b>{r}</b>: voting now gives you <b>1/{r1}</b> of a Bole share. If its recognition later reaches {future}, this vote is worth 100.',
  irreversible: 'Your vote is signed with your local key and recorded permanently. It cannot be withdrawn.',
  confirmVote: 'Confirm vote',
  voted: 'Recorded as entry #{seq}. Recognition at vote: {r}; you received 1/{r1} of a Bole share.',
  viewProof: 'View proof',

  scholar: 'Scholar',
  indexFormula: 'Bole Index = Σ recognition now ÷ recognition at vote · {n} votes cast · {used} used in {month}',
  shares: 'Bole shares',
  noHoldings: 'No votes yet.',
  colPaper: 'Paper',
  colRecAtVote: 'Recognition at vote',
  colShares: 'Shares',
  colRecNow: 'Recognition now',
  colValue: 'Value',
  record: 'Entry #{seq}',
  keyTitle: 'Key',
  yourPub: 'Your signing public key',
  backupKey: 'Back up or import key',
  logout: 'Sign out on this device',

  recognition: 'recognition',
  citationsFrom: 'citations ({source})',
  noVotesOnPaper: 'Nobody has voted for this paper yet.',
  papersTitle: 'Papers',
  colCitations: 'Citations',

  ledgerTitle: 'Public ledger',
  ledgerLead: 'Every record is signed by its author, batched into IPFS, and its Merkle root written to a contract on Base. Anyone can rebuild every Bole Index from the chain with the open-source verifier bole-verify, without trusting this server.',
  genesisHash: 'Genesis hash',
  anchorContract: 'Anchor contract',
  noChain: 'No blockchain configured (dev mode)',
  recordedThrough: '{n} entries recorded, {what} through #{seq}',
  anchored: 'anchored',
  packed: 'batched',
  batches: 'Batches',
  colRecords: 'Entries',
  colTime: 'Time',
  colIpfsTx: 'IPFS / transaction',
  noBatches: 'No batches yet.',
  latest: 'Latest entries',
  colType: 'Type',
  colContent: 'Content',
  typeVote: 'vote',
  typeBind: 'binding',
  typePaper: 'citation snapshot',
  citationsN: '{n} citations',

  inBatch: 'Included in batch {i}, Merkle root <span class="mono">{root}</span>{tx}.',
  txSuffix: ', transaction <span class="mono">{tx}</span>',
  notAnchored: 'Not anchored yet; it will be in the next batch.',
  recordContent: 'Entry',
  hashProof: 'Entry hash and Merkle proof',

  keyPageTitle: 'Signing key',
  keyPageLead: 'Your votes are signed with this Ed25519 key, whose private part is stored only in this browser. Losing it does not lose your past votes; signing in with ORCID on a new device binds a new key.',
  publicKey: 'Public key',
  notGenerated: '(not generated yet)',
  backupTitle: 'Back up private key',
  backupWarn: 'Anyone with the private key can vote in your name. Keep it safe.',
  showSecret: 'Show private key',
  importTitle: 'Import private key',
  importPlaceholder: '64 hex characters',
  importBtn: 'Import',
  badFormat: 'Wrong format',

  back: 'Back to home',

  rulesTitle: 'Rules',
  rulesLead: 'The Bole Index rewards scholars who use their limited reading time well and recognize a good piece of work before it becomes famous.',
  rule1: 'Each scholar has <b>{n}</b> votes per calendar month (UTC), for the papers they most endorse among those they read that month. One vote per paper; you cannot vote for papers you authored.',
  rule2: 'At the moment of a vote the paper’s <b>recognition</b> = citations + Bole votes is recorded, and the voter receives <span class="formula">1 / max(1, recognition)</span> Bole shares.',
  rule3: 'Each share is worth the paper’s <b>current</b> recognition.',
  rule4: 'A scholar’s Bole Index is the total value of their shares: <span class="formula">Σ recognition now ÷ recognition at vote</span>.',
  ruleExample: 'Example: vote at recognition 8 and you get 1/8 of a share; if recognition reaches 8,000 a year later, that vote is worth 1,000. Vote at 8,000 and, even if it doubles, you gain only 2.',
  trustTitle: 'Why you don’t have to trust us',
  trustId: '<b>Identity</b>: sign in with ORCID. The public key generated in your browser is committed into the ORCID-signed id_token (OpenID nonce), so anyone can verify with ORCID’s public keys that the key belongs to that ORCID iD.',
  trustVote: '<b>Votes</b>: each vote is signed with the voter’s own private key. The server holds no private keys and cannot forge anyone’s vote.',
  trustPaper: '<b>Papers</b>: identified by arXiv ID. Citation counts come from public sources (OpenAlex, Semantic Scholar); every snapshot is signed, timestamped and published, so it can be audited at any time.',
  trustStore: '<b>Storage</b>: records are batched into IPFS and kept by nodes at multiple universities and institutions.',
  trustChain: '<b>Tamper-proof</b>: each batch’s Merkle root is written to a contract on the Base blockchain. The contract has no administrator, cannot be upgraded, and has no function that alters or deletes a record.',
  trustVerify: '<b>Recomputable</b>: all code is open source. Anyone can run <span class="mono">bole-verify</span> to rebuild every scholar’s Bole Index from the chain and IPFS.',
};

const DICTS: Record<Lang, Dict> = { zh, en };
const LANG_KEY = 'bole.lang';

export let lang: Lang = (() => {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved === 'zh' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
})();

export function setLang(l: Lang): void {
  lang = l;
  localStorage.setItem(LANG_KEY, l);
}

export const locale = () => (lang === 'zh' ? 'zh-CN' : 'en-US');

/** Rule-engine and server messages are English; show the common ones in Chinese too. */
const ERRORS_ZH: [RegExp, string][] = [
  [/monthly limit of (\d+) votes reached/, '本月 $1 票已经用完'],
  [/already voted for this paper/, '你已经投过这篇论文'],
  [/authors cannot vote for their own paper/, '不能投自己署名的论文'],
  [/not signed with the currently bound key/, '这张票不是用当前绑定的密钥签名的，请重新登录 ORCID'],
  [/bad vote signature/, '投票签名无效'],
  [/has no bound key/, '这个 ORCID 还没有绑定密钥，请先登录'],
  [/arXiv:(\S+) does not exist/, 'arXiv:$1 不存在'],
  [/not a valid arXiv identifier/, '不是有效的 arXiv 编号'],
  [/timestamp too far from server time/, '你的电脑时间与服务器相差太多，请校准时间'],
  [/too many requests/, '请求太频繁，请稍后再试'],
  [/login session expired/, '登录会话已过期，请重新登录'],
  [/could not look up paper|lookup failed/, '暂时查不到论文信息，请稍后再试'],
];

export function errText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (lang !== 'zh') return msg;
  for (const [re, zhMsg] of ERRORS_ZH) {
    const m = re.exec(msg);
    if (m) return zhMsg.replace(/\$(\d)/g, (_, i) => m[Number(i)] ?? '');
  }
  return msg;
}

export function t(key: keyof Dict, params: Record<string, string | number> = {}): string {
  return DICTS[lang][key].replace(/\{(\w+)\}/g, (_, k) => (k in params ? String(params[k]) : `{${k}}`));
}

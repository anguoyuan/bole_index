/** UI strings in Chinese and English. `{name}` placeholders are filled by t(). */
export type Lang = 'zh' | 'en';

const zh = {
  title: '伯乐指数 · Bole Index',
  brand: '伯乐指数',
  brandSub: 'Bole Index',
  navHome: '首页',
  navPapers: '论文',
  navLedger: '投票记录',
  navRules: '规则',
  myIndex: '我的伯乐指数',
  login: '用 ORCID 登录',
  relogin: '重新用 ORCID 登录',
  loading: '加载中…',
  footer: '代码开源 · 每张票由投票者本人签名 · 投票记录保存在 IPFS 上，并写入 Base 区块链',

  heroTitle: '在好论文出名之前认出它',
  heroLead: '每位学者每月可以投两票，投给自己当月读到的最好的论文。投票时论文越不出名，你得到的伯乐股越多；论文日后越受认可，你的伯乐股就越值钱。',
  devNotice: '当前是开发模式：ORCID 登录是模拟的，这里的数据不是正式记录。',
  pilotNotice: '试运行阶段：ORCID 登录是真实的，但投票尚未锚定到区块链，暂不具备防篡改保证。',
  statScholars: '已认证学者',
  statVotes: '伯乐票',
  statPapers: '论文',
  statBatches: '已写入区块链的批次',
  board: '排行榜',
  colScholar: '学者（ORCID）',
  colVotes: '票数',
  colIndex: '伯乐指数',
  noVotesYet: '还没有人投票。',

  loginPrompt: '投票前请先用 ORCID 登录。登录时，浏览器会生成一把只有你持有的签名密钥，你的每一票都用它签名。',
  keyMismatch: '这个浏览器里的签名密钥与 {orcid} 当前登记的密钥不同，可能是换了设备或清除了浏览器数据。请重新登录 ORCID，为这个浏览器登记新密钥。你之前投的票仍然有效。',
  importKey: '导入备份的密钥',
  castTitle: '投票',
  votesLeft: '本月剩余 {left} 票（每月 {total} 票）',
  arxivHint: '输入 arXiv 编号或链接，例如 2401.01234 或 https://arxiv.org/abs/2401.01234',
  arxivPlaceholder: 'arXiv 编号',
  lookup: '查询',
  badArxiv: '这不是有效的 arXiv 编号。',
  lookingUp: '正在查询 arXiv:{id}…',
  paperMeta: 'arXiv:{id} · 引用 {citations} 次 · 伯乐票 {votes} 张',
  sharesNow: '这篇论文现在的承认度是 <b>{r}</b>。现在投票，你得到 <b>1/{r1}</b> 份伯乐股；日后这一票的价值 = 论文届时的承认度 ÷ {r1}。',
  irreversible: '投票会用你的密钥签名并永久保存，不能撤回。',
  confirmVote: '确认投票',
  voted: '投票成功，记录编号 #{seq}。投票时承认度为 {r}，你得到 1/{r1} 份伯乐股。',
  viewProof: '查看这条记录',

  scholar: '学者',
  indexSummary: '共投 {n} 票，本月（{month}）已用 {used} 票。',
  shares: '我的投票',
  scholarShares: '投票明细',
  noHoldings: '还没有投过票。',
  colPaper: '论文',
  colRecAtVote: '投票时承认度',
  colShares: '伯乐股',
  colRecNow: '现在承认度',
  colValue: '价值',
  record: '记录 #{seq}',
  keyTitle: '签名密钥',
  yourPub: '你的签名公钥：',
  backupKey: '备份或导入密钥',
  logout: '在这个浏览器退出',

  recognition: '承认度',
  citations: '引用',
  citationsFrom: '数据来源：{source}',
  noVotesOnPaper: '还没有人投过这篇论文。',
  papersTitle: '被投票的论文',
  colCitations: '引用',

  ledgerTitle: '投票记录',
  ledgerLead: '这里公开全部记录。每条记录都有签名，按批保存到 IPFS，每批的指纹写入 Base 区块链。任何人都能用开源工具 bole-verify 从区块链和 IPFS 重新算出每个人的伯乐指数，核对本站公布的结果。',
  genesisHash: '规则文件指纹',
  anchorContract: '区块链合约地址',
  noChain: '没有连接区块链（开发模式）',
  recordedThrough: '共 {n} 条记录，其中第 0 至第 {seq} 条已{what}。',
  noneAnchored: '共 {n} 条记录，还没有记录{what}。',
  anchored: '写入区块链',
  packed: '打包',
  batches: '批次',
  colRecords: '包含记录',
  colTime: '时间',
  colIpfsTx: 'IPFS 地址 / 区块链交易',
  noBatches: '还没有批次。',
  latest: '最新记录',
  colType: '类型',
  colContent: '内容',
  typeVote: '投票',
  typeBind: '登记密钥',
  typePaper: '更新引用数',
  citationsN: '引用 {n} 次',

  inBatch: '这条记录已包含在第 {i} 批中，并已写入区块链。该批的指纹（Merkle 根）是 <span class="mono">{root}</span>{tx}。',
  txSuffix: '，交易编号 <span class="mono">{tx}</span>',
  notAnchored: '这条记录还没有写入区块链，会随下一批写入。',
  recordContent: '记录内容',
  hashProof: '记录指纹与包含证明',

  keyPageTitle: '签名密钥',
  keyPageLead: '你的每一票都用这把密钥签名。私钥只保存在这个浏览器里，本站看不到。私钥丢了，已投的票不受影响；在新设备上重新登录 ORCID 即可登记新密钥。',
  publicKey: '公钥',
  notGenerated: '（尚未生成）',
  backupTitle: '备份私钥',
  backupWarn: '拿到私钥的人可以用你的名义投票，请妥善保管。',
  showSecret: '显示私钥',
  importTitle: '导入私钥',
  importPlaceholder: '64 位十六进制私钥',
  importBtn: '导入',
  badFormat: '格式不对，私钥应为 64 位十六进制字符。',

  back: '返回首页',

  rulesTitle: '规则',
  rulesLead: '伯乐指数奖励这样的学者：善用有限的阅读时间，在好论文出名之前认出它。',
  rule1: '每位学者每个自然月（按 UTC 时间）有 <b>{n}</b> 票，投给自己当月读到的最好的论文。同一篇论文只能投一次。不能投自己署名的论文。',
  rule2: '投票时，系统记下论文当时的<b>承认度</b>（引用数 + 伯乐票数），投票者得到 <span class="formula">1 ÷ 承认度</span> 份伯乐股。承认度为 0 时按 1 计算。',
  rule3: '每份伯乐股的价值，等于论文<b>现在</b>的承认度。',
  rule4: '一位学者所有伯乐股的价值之和，就是这位学者的伯乐指数：<span class="formula">Σ（现在承认度 ÷ 投票时承认度）</span>。',
  ruleExample: '例如：在承认度为 8 时投票，得到 1/8 份伯乐股；一年后承认度涨到 8000，这一票值 1000。如果在承认度 8000 时才投票，即使它再翻一倍，这一票也只值 2。',
  trustTitle: '为什么伯乐指数可信',
  trustId: '<b>身份真实</b>：学者用 ORCID 登录。登录时，ORCID 签发一份凭证，写明浏览器里的签名密钥属于这个 ORCID 账号。任何人都能核验这份凭证。',
  trustVote: '<b>票无法伪造</b>：每张票都用投票者本人的私钥签名。本站没有任何人的私钥，无法替别人投票。',
  trustPaper: '<b>论文真实</b>：论文以 arXiv 编号识别。引用数取自公开数据库 OpenAlex 和 Semantic Scholar，每次取数都签名、记录时间并公开，任何人都能对照数据库核查。',
  trustStore: '<b>记录不会丢失</b>：记录按批保存到 IPFS，由多所高校和机构各自保存一份完整副本。',
  trustChain: '<b>记录无法篡改</b>：每批记录的指纹写入 Base 区块链上的合约。合约没有管理员，不能升级，也没有任何修改或删除记录的功能。',
  trustVerify: '<b>结果可以复核</b>：全部代码开源。任何人都能运行 <span class="mono">bole-verify</span>，从区块链和 IPFS 重新算出每个人的伯乐指数。',
};

type Dict = Record<keyof typeof zh, string>;

const en: Dict = {
  title: 'Bole Index · 伯乐指数',
  brand: 'Bole Index',
  brandSub: '伯乐指数',
  navHome: 'Home',
  navPapers: 'Papers',
  navLedger: 'Records',
  navRules: 'Rules',
  myIndex: 'My Bole Index',
  login: 'Sign in with ORCID',
  relogin: 'Sign in with ORCID again',
  loading: 'Loading…',
  footer: 'Open source · Every vote is signed by the voter · Records are stored on IPFS and written to the Base blockchain',

  heroTitle: 'Recognize good papers before they become famous',
  heroLead: 'Each scholar gets two votes a month for the best papers they read that month. The less known a paper is when you vote, the more Bole shares you receive; the more the paper is recognized later, the more your shares are worth.',
  devNotice: 'Development mode: ORCID sign-in is simulated, and the data here is not an official record.',
  pilotNotice: 'Pilot: ORCID sign-in is real, but votes are not yet anchored on-chain, so the record is not tamper-evident yet.',
  statScholars: 'verified scholars',
  statVotes: 'Bole votes',
  statPapers: 'papers',
  statBatches: 'batches on the blockchain',
  board: 'Leaderboard',
  colScholar: 'Scholar (ORCID)',
  colVotes: 'Votes',
  colIndex: 'Bole Index',
  noVotesYet: 'No votes yet.',

  loginPrompt: 'Sign in with ORCID to vote. When you sign in, your browser creates a signing key that only you hold, and every vote you cast is signed with it.',
  keyMismatch: 'The signing key in this browser differs from the key currently registered for {orcid}, perhaps because you switched devices or cleared browser data. Sign in with ORCID again to register this browser’s key. Your earlier votes remain valid.',
  importKey: 'Import a backed-up key',
  castTitle: 'Vote',
  votesLeft: '{left} votes left this month ({total} per month)',
  arxivHint: 'Enter an arXiv ID or link, e.g. 2401.01234 or https://arxiv.org/abs/2401.01234',
  arxivPlaceholder: 'arXiv ID',
  lookup: 'Look up',
  badArxiv: 'This is not a valid arXiv ID.',
  lookingUp: 'Looking up arXiv:{id}…',
  paperMeta: 'arXiv:{id} · {citations} citations · {votes} Bole votes',
  sharesNow: 'This paper’s recognition is now <b>{r}</b>. If you vote now, you receive <b>1/{r1}</b> of a Bole share; the vote will later be worth the paper’s recognition at that time ÷ {r1}.',
  irreversible: 'Your vote will be signed with your key and kept permanently. It cannot be withdrawn.',
  confirmVote: 'Confirm vote',
  voted: 'Vote recorded as entry #{seq}. Recognition at the time of voting: {r}. You received 1/{r1} of a Bole share.',
  viewProof: 'View this record',

  scholar: 'Scholar',
  indexSummary: '{n} votes in total; {used} used this month ({month}).',
  shares: 'My votes',
  scholarShares: 'Votes',
  noHoldings: 'No votes yet.',
  colPaper: 'Paper',
  colRecAtVote: 'Recognition at vote',
  colShares: 'Bole shares',
  colRecNow: 'Recognition now',
  colValue: 'Value',
  record: 'Record #{seq}',
  keyTitle: 'Signing key',
  yourPub: 'Your signing public key:',
  backupKey: 'Back up or import key',
  logout: 'Sign out in this browser',

  recognition: 'recognition',
  citations: 'citations',
  citationsFrom: 'Source: {source}',
  noVotesOnPaper: 'Nobody has voted for this paper yet.',
  papersTitle: 'Papers that received votes',
  colCitations: 'Citations',

  ledgerTitle: 'Records',
  ledgerLead: 'All records are public. Each record is signed, records are saved to IPFS in batches, and each batch’s fingerprint is written to the Base blockchain. Anyone can use the open-source tool bole-verify to recompute every Bole Index from the blockchain and IPFS and compare it with the results published here.',
  genesisHash: 'Rules file fingerprint',
  anchorContract: 'Blockchain contract address',
  noChain: 'No blockchain connected (development mode)',
  recordedThrough: '{n} records in total; records 0 to {seq} have been {what}.',
  noneAnchored: '{n} records in total; none have been {what} yet.',
  anchored: 'written to the blockchain',
  packed: 'batched',
  batches: 'Batches',
  colRecords: 'Records',
  colTime: 'Time',
  colIpfsTx: 'IPFS address / blockchain transaction',
  noBatches: 'No batches yet.',
  latest: 'Latest records',
  colType: 'Type',
  colContent: 'Content',
  typeVote: 'vote',
  typeBind: 'key registration',
  typePaper: 'citation update',
  citationsN: '{n} citations',

  inBatch: 'This record is in batch {i}, which has been written to the blockchain. The batch fingerprint (Merkle root) is <span class="mono">{root}</span>{tx}.',
  txSuffix: '; transaction <span class="mono">{tx}</span>',
  notAnchored: 'This record has not been written to the blockchain yet. It will be included in the next batch.',
  recordContent: 'Record content',
  hashProof: 'Record fingerprint and inclusion proof',

  keyPageTitle: 'Signing key',
  keyPageLead: 'Every vote you cast is signed with this key. The private key is stored only in this browser; this site cannot see it. If you lose it, your past votes are not affected; sign in with ORCID on a new device to register a new key.',
  publicKey: 'Public key',
  notGenerated: '(not created yet)',
  backupTitle: 'Back up private key',
  backupWarn: 'Anyone who has your private key can vote in your name. Keep it safe.',
  showSecret: 'Show private key',
  importTitle: 'Import private key',
  importPlaceholder: '64 hexadecimal characters',
  importBtn: 'Import',
  badFormat: 'Wrong format: the private key must be 64 hexadecimal characters.',

  back: 'Back to home',

  rulesTitle: 'Rules',
  rulesLead: 'The Bole Index rewards scholars who use their limited reading time well and recognize good papers before they become famous.',
  rule1: 'Each scholar has <b>{n}</b> votes per calendar month (UTC), for the best papers they read that month. Each paper can receive only one vote from a scholar. Scholars cannot vote for papers they authored.',
  rule2: 'When a scholar votes, the system records the paper’s <b>recognition</b> (citations + Bole votes) at that moment, and the voter receives <span class="formula">1 ÷ recognition</span> Bole shares. A recognition of 0 counts as 1.',
  rule3: 'Each Bole share is worth the paper’s <b>current</b> recognition.',
  rule4: 'A scholar’s Bole Index is the total value of all their shares: <span class="formula">Σ (recognition now ÷ recognition at vote)</span>.',
  ruleExample: 'Example: a vote cast at recognition 8 gives 1/8 of a share. If recognition reaches 8,000 a year later, that vote is worth 1,000. A vote cast at recognition 8,000 is worth only 2, even if recognition later doubles.',
  trustTitle: 'Why the Bole Index can be trusted',
  trustId: '<b>Real identities</b>: scholars sign in with ORCID. During sign-in, ORCID issues a signed statement that the signing key in the browser belongs to that ORCID account. Anyone can check this statement.',
  trustVote: '<b>Votes cannot be forged</b>: each vote is signed with the voter’s own private key. This site holds no one’s private key, so it cannot vote on anyone’s behalf.',
  trustPaper: '<b>Real papers</b>: papers are identified by arXiv ID. Citation counts come from the public databases OpenAlex and Semantic Scholar; each lookup is signed, timestamped and published, so anyone can check it against those databases.',
  trustStore: '<b>Records are not lost</b>: records are saved to IPFS in batches, and multiple universities and institutions each keep a full copy.',
  trustChain: '<b>Records cannot be altered</b>: each batch’s fingerprint is written to a contract on the Base blockchain. The contract has no administrator, cannot be upgraded, and has no function that changes or deletes records.',
  trustVerify: '<b>Results can be checked</b>: all code is open source. Anyone can run <span class="mono">bole-verify</span> to recompute every Bole Index from the blockchain and IPFS.',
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
  [/monthly limit of (\d+) votes reached/, '本月的 $1 票已经用完。'],
  [/already voted for this paper/, '你已经投过这篇论文。'],
  [/authors cannot vote for their own paper/, '不能投自己署名的论文。'],
  [/not signed with the currently bound key/, '这张票的签名密钥不是你当前登记的密钥。请重新登录 ORCID。'],
  [/bad vote signature/, '投票签名无效。'],
  [/has no bound key/, '这个 ORCID 还没有登记签名密钥。请先登录。'],
  [/arXiv:(\S+) does not exist/, 'arXiv 上没有编号为 $1 的论文。'],
  [/not a valid arXiv identifier/, '这不是有效的 arXiv 编号。'],
  [/timestamp too far from server time/, '你的电脑时间与服务器相差太多，请校准电脑时间后重试。'],
  [/too many requests/, '请求太频繁，请稍后再试。'],
  [/login session expired/, '登录已过期，请重新登录。'],
  [/could not look up paper|lookup failed/, '暂时查不到这篇论文的信息，请稍后再试。'],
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

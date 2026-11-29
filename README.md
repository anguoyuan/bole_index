<div align="center">

# Bole Index · 伯乐指数

**Swift horses are many, but a Bole is rare.**<br>
Why research needs a metric for discovery.

[![ci](https://github.com/anguoyuan/bole_index/actions/workflows/ci.yml/badge.svg)](https://github.com/anguoyuan/bole_index/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Rules](#the-bole-index) · [Tamper-proof records](#a-record-no-one-can-alter) · [Quick start](#quick-start) · [Verify](#verify-independently) · [Protocol](docs/PROTOCOL.md) · [Deploy](docs/DEPLOY.md) · [中文](#中文)

</div>

---

## Swift horses are many, but a Bole is rare: why research needs a metric for discovery

An old Chinese saying has it that swift horses are common, but a Bole, the legendary judge of horses who could tell a champion at a glance, is rare. Research now faces the same shortage. The hard part is shifting from **producing work** to **recognizing good work**.

### The bottleneck has moved

Before AI, papers were hard to write and easy to find. Every experiment was run by hand, and every sentence was polished by its author. Papers were few, the community could review each one with care, and good work tended to surface.

Now writing gets easier by the month, and finding gets harder. AI can run the experiments and draft the paper, and submissions to top conferences have soared. The pool of reviewers, and the hours they have to give, has not grown to match. Telling the good papers from the rest is harder every year.

### Recognizing good work still takes people

AI can run experiments and write papers, but recognizing good work is a human job. It takes a person to check the argument, to exercise taste, and to judge whether the question and its answer matter.

This may sound doubtful at first. Self-improving AI is the idea of the moment, and Anthropic has had great success training its models with Constitutional AI. Both look like AI judging and discovering good work on its own.

But research exists, beyond dispute, to benefit humanity. Only people can feel and accumulate human experience in full, across every modality. Only people can say without bias which problems matter, which ones touch our own lives, and which work is worth more.

Constitutional AI, in truth, amplifies the taste and values people hold today. Dario has likened the constitution to a letter left by a deceased parent for a child. But each generation meets its own circumstances and its own challenges, and no parent's letter can be expected to hold good forever as the natural, social and economic world changes.

### Old metrics reward output. A new one should reward discovery

Citation counts and the h-index measure output: one paper acknowledges another by citing it. **Recognition, in other words, is paid for in papers.** As AI drives the cost of a paper sharply down and work of uneven quality floods in, that currency inflates and the metrics lose their robustness. We have already seen paper and citation counts inflated by all manner of tricks.

What holds steady is **the time a scholar has for reading**. That is firm ground for a new metric: one built on discovery, to complement the citation-based ones.

### The Bole Index

So we built the Bole Index. It rewards scholars who **spend their scarce reading time well and recognize good work before it is famous.**

The rules are simple:

- Every scholar has **two votes a month**, to cast for the two papers they most admire of those they read that month.
- When a vote is cast, the system records the paper's **recognition score** (its citations plus its Bole votes) and issues the voter **Bole shares** equal to the reciprocal of that score. A vote cast at a score of 8 earns 1/8 of a share.
- A share is always worth the paper's **current** recognition score. If the score reaches 8,000 a year later, that 1/8 share is worth 8,000 × 1/8 = 1,000.
- A scholar's **Bole Index** is the combined value of all their shares.

In other words, the Bole Index records how many times over each paper you backed has grown in recognition since you voted for it. The earlier you spot work that goes on to matter, the more you earn. Backing a paper that is already famous earns next to nothing: vote at a score of 8,000 and, even if the paper doubles from there, your share is worth just 2.

$$
\text{Bole Index} \;=\; \sum_{\text{your votes}} \frac{\text{recognition now}}{\text{recognition when you voted}}
$$

| Recognition when you vote | Shares received | Recognition a year later | Value of the vote |
|---:|---:|---:|---:|
| 8 | 1/8 | 8,000 | **1,000** |
| 100 | 1/100 | 8,000 | 80 |
| 8,000 | 1/8,000 | 16,000 | 2 |

### A record no one can alter

We use a blockchain to keep the Bole records honest. Votes are stored over IPFS on servers at multiple universities and institutions, and are periodically written to the Base blockchain. All of our code is open source on GitHub. **No administrator can alter the record.**

How each part is protected:

| Part | How it works | Could the site operator cheat? |
|---|---|---|
| **Identity** | Scholars sign in with ORCID. During sign-in, ORCID issues a signed statement that the signing key in the scholar's browser belongs to their ORCID iD. Anyone can check this statement with ORCID's public keys. | No. Only ORCID can issue these statements. |
| **Votes** | Each vote is signed with the voter's own private key, which never leaves the voter's browser. | No. The operator has no voter's private key, so it cannot forge votes. |
| **Papers** | Papers are identified by arXiv ID; the site checks that the paper exists on arXiv. Citation counts come from OpenAlex and Semantic Scholar. Each lookup is signed, timestamped and published. | It could publish a wrong citation count, but anyone can compare the published count with the databases and expose it. |
| **Storage** | Records are saved to IPFS in batches. Multiple universities and institutions each keep a full copy. | No. Deleting the operator's copy does not delete the others. |
| **Blockchain** | Each batch's fingerprint (Merkle root) is written to Base. The [contract](contracts/contracts/BoleAnchor.sol) has no administrator, cannot be upgraded, and has no function that changes or deletes records. | No. Once written, a record cannot be changed. |
| **Results** | All code is open source. Anyone can run `bole-verify` to recompute every Bole Index from Base and IPFS. | No. A wrong published score would not match the recomputed one. |

```mermaid
flowchart LR
  B["Scholar's browser<br/>holds the private key"] -- "ORCID sign-in<br/>registers the key" --> S["Bole server<br/>checks the rules"]
  B -- "signed vote" --> S
  O["OpenAlex / Semantic Scholar"] -- "citation counts" --> S
  S -- "batches of records" --> I["IPFS<br/>copies at universities"]
  S -- "batch fingerprints" --> C["Base blockchain<br/>BoleAnchor contract"]
  C --> V["bole-verify<br/>anyone can recompute every score"]
  I --> V
```

Swift horses will only grow more numerous. We hope the Boles, too, will be seen and rewarded.

---

## Quick start

Requires Node.js 22.18 or later. Node runs the TypeScript source directly; only the web front end needs a build step (`npm run build:web`).

```bash
git clone https://github.com/anguoyuan/bole_index.git
cd bole_index
npm install

npm test          # protocol unit tests + contract tests
npm run e2e       # full run on a local blockchain: deploy, vote, write to chain, verify, detect tampering

# Development mode: simulated ORCID sign-in; no blockchain or IPFS needed
npm run build:web
DEV_MODE=1 node server/src/main.ts          # Windows: $env:DEV_MODE=1; node server/src/main.ts
# open http://localhost:8787
```

In development mode, `curl -X POST localhost:8787/dev/anchor` saves all pending records as a batch immediately, instead of waiting for the hourly batch.

## Verify independently

Anyone can recompute every Bole Index from the blockchain and IPFS, without relying on the Bole server:

```bash
node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x<BoleAnchor address> --genesis genesis.json
```

Optional flags:

| Flag | What it does |
|---|---|
| `--orcid 0000-0002-1825-0097` | Show one scholar's votes in detail |
| `--compare https://<bole-site>` | Check that the leaderboard published by the site matches the recomputed one |
| `--kubo http://127.0.0.1:5001 --pin` | Pin every batch to a local IPFS node |
| `--watch 600` | Re-verify every 600 seconds |
| `--json state.json` | Save all recomputed scores to a file |

## Repository layout

```
packages/core/   Protocol core: canonical JSON, Ed25519, ORCID id_token verification, Merkle trees, rule engine
                 (the server, the browser and the verifier run the same code)
contracts/       BoleAnchor.sol: the Base contract that stores batch fingerprints; records can only be added
server/          Bole server: ORCID sign-in, vote checks, citation lookups, IPFS batches, blockchain writes
verifier/        bole-verify: recomputes all scores independently and keeps an IPFS copy
web/             Web front end (plain TypeScript, bundled with esbuild)
scripts/e2e.ts   End-to-end test
docs/            Protocol spec (PROTOCOL.md) and deployment guide (DEPLOY.md)
```

## Get involved

- **Universities and research institutions**: keep a full copy of the records and check every score by running an IPFS node and `bole-verify`. One command starts both: `docker compose --profile replica up -d`. Participating institutions can also be authorized to write batches to the contract. See the [deployment guide](docs/DEPLOY.md).
- **Developers**: issues and pull requests are welcome. The rule engine in [`packages/core/src/ledger.ts`](packages/core/src/ledger.ts) is the definition of the Bole Index.
- **Known limitations**: citation counts depend on outside databases; the server can refuse a vote, although it cannot forge one; fake accounts and groups that vote for each other remain a risk. [PROTOCOL.md §7](docs/PROTOCOL.md#7-已知局限与对策) discusses each one.

---

## 中文

[规则](#伯乐指数) · [记录不可篡改](#记录不可篡改) · [快速开始](#快速开始) · [独立验证](#独立验证) · [协议](docs/PROTOCOL.md) · [部署](docs/DEPLOY.md) · [English](#swift-horses-are-common-a-bole-is-rare-research-needs-a-metric-that-rewards-discovery)

### 千里马常有，而伯乐不常有：AI 时代，科研需要一个奖励“发现”的指标

千里马常有，而伯乐不常有。当下科研的难点正在从**完成工作**转向**发现好工作**。

### 难点变了

AI 时代之前，写论文相对困难，发现论文相对简单。没有 AI 的辅助时，每篇论文都需要学者亲手做实验，一句一句打磨文稿，总体数量少，社区可以对每篇论文认真审稿，发现高质量工作相对容易。

AI 时代里，写论文变得越来越容易，而发现好论文变得困难。AI 可以自己做实验，写论文，顶会的论文投稿量激增，但审稿人的数量和投入时间没有变，从中鉴别高质量论文变得越来越困难。

### 发现好工作，仍然要靠人

虽然做实验写论文可以由 AI 完成，但发现高质量的工作必须靠人，包含人对论证过程的验证，人的品味，对问题和结论是否重要的判断。

这个论点初看可能会被质疑，毕竟当下 self-improve AI 大火，Anthropic 使用宪法 AI 的方式做训练也取得了很大的成功，这乍看起来都是 AI 自己评价和发现好工作的例子。

但是，科研的目的无可争议是造福人类；只有人能够全方位全模态感受和积累人的体验；只有人才能无偏地指出什么问题重要，什么事情是切身相关的，什么工作更有价值。

宪法 AI 其实是放大人的当前品味和价值观的一种方式。就像达里奥说的，这份宪法就像已故父母留给孩子的一封信；而每一代人面临的环境和挑战都不同，我们不能指望父母的信能在自然社会经济环境变化后一直奏效。

### 旧指标奖励“完成”，新指标要奖励“发现”

引用数、H 指数这些指标，衡量的是“完成工作”：一篇论文通过引用，对另一篇论文表示承认。也就是说，**承认是用论文来支付的**。当 AI 让写论文的成本大幅下降、良莠不齐的论文激增，这种“货币”就会通胀，指标的鲁棒性随之下降。用各种手段异常抬高论文数和引用数的例子，我们已经见过不少。

相对稳定的，是**学者能投入的阅读时间**。新指标正可以立足于此：我们需要一个基于“发现工作”的指标，作为引用类指标的补充。

### 伯乐指数

于是我们设计了伯乐指数。它奖励这样的学者：**善用有限的阅读时间，在一篇好工作出名之前就认出它。**

规则很简单：

- 每位学者每月有**两票**，投给当月读到的、自己最认可的两篇论文。
- 投票时，系统记下这篇论文当时的**承认度**，即引用数与伯乐票数之和，并按其倒数给予投票者**伯乐股**。在承认度为 8 时投票，得到 1/8 份伯乐股。
- 每份伯乐股的价值，等于这篇论文**当前**的承认度。如果一年后承认度涨到 8000，这 1/8 份伯乐股就值 8000 × 1/8 = 1000。
- 一位学者所有伯乐股的价值之和，就是他的**伯乐指数**。

换句话说，伯乐指数记录的是：你投过票的每一篇论文，在你投票之后，社区承认度涨到了原来的多少倍。越早认出日后重要的工作，得分越高。给已经成名的论文锦上添花，几乎不得分：在承认度 8000 时才投票，即使它再翻一倍，也只得 2。

$$
\text{伯乐指数} \;=\; \sum_{\text{你投过的每一票}} \frac{\text{论文现在的承认度}}{\text{投票时的承认度}}
$$

| 投票时承认度 | 获得伯乐股 | 一年后承认度 | 这一票的价值 |
|---:|---:|---:|---:|
| 8 | 1/8 | 8,000 | **1,000** |
| 100 | 1/100 | 8,000 | 80 |
| 8,000 | 1/8,000 | 16,000 | 2 |

### 记录不可篡改

我们通过区块链的方式保证伯乐指标的记录真实性。伯乐指标的投票记录通过 IPFS 储存在多所高校和机构的服务器中，并定期写入 Base 区块链。我们把所有的代码在 GitHub 开源。**没有管理人员能够修改记录。**

各环节如何防止作假：

| 环节 | 做法 | 网站运营方能否作假 |
|---|---|---|
| **学者身份** | 学者用 ORCID 登录。登录时，ORCID 签发一份凭证，写明学者浏览器里的签名密钥属于这个 ORCID 账号。任何人都能用 ORCID 的公钥核验这份凭证。 | 不能。只有 ORCID 能签发这种凭证。 |
| **投票** | 每张票都用投票者本人的私钥签名。私钥只保存在投票者的浏览器里。 | 不能。运营方没有任何人的私钥，无法伪造投票。 |
| **论文** | 论文以 arXiv 编号识别，网站会到 arXiv 核实论文存在。引用数取自 OpenAlex 和 Semantic Scholar，每次取数都签名、记录时间并公开。 | 运营方可能公布错误的引用数，但任何人都能对照数据库发现。 |
| **存储** | 记录按批保存到 IPFS，多所高校和机构各自保存一份完整副本。 | 不能。删掉运营方的副本，其他副本仍在。 |
| **区块链** | 每批记录的指纹（Merkle 根）写入 Base。[合约](contracts/contracts/BoleAnchor.sol)没有管理员，不能升级，也没有修改或删除记录的功能。 | 不能。记录一旦写入就无法修改。 |
| **结果** | 全部代码开源。任何人都能运行 `bole-verify`，从 Base 和 IPFS 重新算出每个人的伯乐指数。 | 不能。公布的分数如果有误，会与重算结果不一致。 |

```mermaid
flowchart LR
  B["学者的浏览器<br/>保存私钥"] -- "ORCID 登录<br/>登记密钥" --> S["伯乐服务器<br/>检查规则"]
  B -- "签名的投票" --> S
  O["OpenAlex / Semantic Scholar"] -- "引用数" --> S
  S -- "按批保存记录" --> I["IPFS<br/>多所高校保存副本"]
  S -- "每批的指纹" --> C["Base 区块链<br/>BoleAnchor 合约"]
  C --> V["bole-verify<br/>任何人都能重算全部分数"]
  I --> V
```

千里马会越来越多。我们希望，伯乐也能被看见、被奖励。

### 快速开始

需要 Node.js 22.18 或更高版本。Node 直接运行 TypeScript 源码，只有网页前端需要构建（`npm run build:web`）。

```bash
git clone https://github.com/anguoyuan/bole_index.git
cd bole_index
npm install

npm test          # 协议单元测试 + 合约测试
npm run e2e       # 在本地区块链上完整跑一遍：部署、投票、写入区块链、验证、检测篡改

# 开发模式：模拟 ORCID 登录，不需要区块链和 IPFS
npm run build:web
DEV_MODE=1 node server/src/main.ts          # Windows: $env:DEV_MODE=1; node server/src/main.ts
# 打开 http://localhost:8787
```

开发模式下，运行 `curl -X POST localhost:8787/dev/anchor` 会立即把待处理的记录保存为一批，不必等每小时一次的自动打包。

### 独立验证

任何人都能不依赖伯乐服务器，从区块链和 IPFS 重新算出每个人的伯乐指数：

```bash
node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x<BoleAnchor 地址> --genesis genesis.json
```

可选参数：

| 参数 | 作用 |
|---|---|
| `--orcid 0000-0002-1825-0097` | 查看某位学者每一票的明细 |
| `--compare https://<伯乐指数站点>` | 检查网站公布的排行榜是否与重算结果一致 |
| `--kubo http://127.0.0.1:5001 --pin` | 把所有批次 pin 到本机 IPFS 节点 |
| `--watch 600` | 每 600 秒重新验证一次 |
| `--json state.json` | 把重算出的全部分数保存到文件 |

### 项目结构

```
packages/core/   协议核心：规范化 JSON、Ed25519、ORCID id_token 验证、Merkle 树、规则引擎
                 （服务器、浏览器、验证器运行同一份代码）
contracts/       BoleAnchor.sol：Base 上保存批次指纹的合约，记录只能添加
server/          伯乐服务器：ORCID 登录、检查投票、查询引用数、保存批次到 IPFS、写入区块链
verifier/        bole-verify：独立重算全部分数，并在 IPFS 上保存一份副本
web/             网页前端（原生 TypeScript，esbuild 打包）
scripts/e2e.ts   端到端测试
docs/            协议规范 PROTOCOL.md、部署指南 DEPLOY.md
```

### 加入我们

- **高校和研究机构**：运行一个 IPFS 节点和 `bole-verify`，保存一份完整记录并复核每个人的分数。一条命令即可同时启动：`docker compose --profile replica up -d`。参与机构还可以获得向合约写入批次的权限。详见[部署指南](docs/DEPLOY.md)。
- **开发者**：欢迎提 Issue 和 PR。规则引擎在 [`packages/core/src/ledger.ts`](packages/core/src/ledger.ts)，它就是伯乐指数的定义。
- **已知局限**：引用数依赖外部数据库；服务器可以拒收投票，但无法伪造投票；虚假账号和互相投票的小团体仍是风险。[PROTOCOL.md §7](docs/PROTOCOL.md#7-已知局限与对策) 逐条讨论了这些问题。

---

<div align="center">

[MIT License](LICENSE) · Code, rules and every vote are public · 代码、规则与全部投票记录公开

</div>

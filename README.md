<div align="center">

# Bole Index · 伯乐指数

**Swift horses are common; a Bole is rare.**<br>
In the age of AI, research needs a metric that rewards discovery.

[![ci](https://github.com/anguoyuan/bole_index/actions/workflows/ci.yml/badge.svg)](https://github.com/anguoyuan/bole_index/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Rules](#the-bole-index) · [Tamper-proof records](#records-no-one-can-rewrite) · [Quick start](#quick-start) · [Verify](#verify-independently) · [Protocol](docs/PROTOCOL.md) · [Deploy](docs/DEPLOY.md) · [中文](#中文)

</div>

---

## Swift horses are common; a Bole is rare: research needs a metric that rewards discovery

Swift horses are common; a Bole is rare. (Bole was the legendary horse judge of ancient China, who could spot a great horse before anyone else.) The hard part of research today is shifting from **doing the work** to **discovering good work**.

### The bottleneck has moved

Before the AI era, writing a paper was relatively hard and discovering one was relatively easy. Without AI assistance, scholars had to run every experiment by hand and polish the manuscript sentence by sentence. The total number of papers was small, the community could review each one carefully, and high-quality work was comparatively easy to find.

In the AI era, writing papers is becoming ever easier, while discovering good papers is becoming harder. AI can run experiments and write papers on its own, and submissions to top conferences have surged, yet the number of reviewers and the time they can invest have not changed. Picking out the high-quality papers is becoming more and more difficult.

### Discovering good work still takes people

Although experiments and writing can be done by AI, discovering high-quality work must rely on humans: human verification of the argument, human taste, and human judgment about whether a question and its conclusions matter.

This claim may be questioned at first glance. After all, self-improving AI is all the rage, and Anthropic has had great success training models with Constitutional AI; both look like examples of AI evaluating and discovering good work by itself.

But the purpose of research is, indisputably, to benefit humanity. Only humans can feel and accumulate human experience fully and across every modality. Only humans can say without bias which problems matter, which things bear on our own lives, and which work is more valuable.

Constitutional AI is in fact a way of amplifying people's current taste and values. As Dario has put it, the constitution is like a letter a deceased parent leaves for their child; but every generation faces a different environment and different challenges, and we cannot expect a parent's letter to keep working once natural, social and economic conditions have changed.

### Old metrics reward doing; a new one should reward discovering

Citations and the h-index measure completed work: one paper recognizes another by citing it. **Recognition, in other words, is paid in papers.** When AI makes papers cheap and work of mixed quality pours out, that currency inflates and the metrics become less robust. We have already seen paper counts and citations pushed up by abnormal means.

What stays roughly fixed is **the time a scholar can spend reading**. That is where a new metric can stand. We need a measure based on discovering work, to sit alongside the citation-based ones.

### The Bole Index

So we designed the Bole Index. It rewards scholars who **use their limited reading time well and recognize a good piece of work before it becomes famous.**

The rules are simple:

- Each scholar gets **two votes a month**, for the two papers they most endorse among those they read that month.
- At the moment of a vote, the system records the paper's **recognition score**, meaning its citations plus its Bole votes, and grants the voter **Bole shares** equal to the reciprocal. Vote when the score is 8 and you receive 1/8 of a share.
- A share is worth the paper's **current** recognition score. If the score reaches 8,000 a year later, that 1/8 share is worth 8,000 × 1/8 = 1,000.
- A scholar's **Bole Index** is the total value of all their shares.

Put differently, the Bole Index records how many times over each paper's recognition has grown since you voted for it, summed across your votes. The earlier you spot work that later proves important, the higher your score. Piling onto an established paper earns almost nothing: vote when the score is already 8,000 and, even if it doubles, you gain 2.

$$
\text{Bole Index} \;=\; \sum_{\text{your votes}} \frac{\text{recognition now}}{\text{recognition when you voted}}
$$

| Recognition when you vote | Shares received | Recognition a year later | Value of the vote |
|---:|---:|---:|---:|
| 8 | 1/8 | 8,000 | **1,000** |
| 100 | 1/100 | 8,000 | 80 |
| 8,000 | 1/8,000 | 16,000 | 2 |

### Records no one can rewrite

We use blockchain to guarantee the authenticity of the Bole metric's records. Voting records are stored via IPFS on the servers of multiple universities and institutions and are periodically written to the Base blockchain. All of our code is open source on GitHub. **No administrator can modify the records.**

How each part works:

| Part | How it works | Can the operator fake it? |
|---|---|---|
| **Identity** | Scholars sign in with ORCID. A signing key is generated in the browser, and its hash is sent as the OpenID `nonce`, so it ends up inside the ORCID-signed `id_token`. Anyone can check with ORCID's public keys which ORCID iD owns which key. | No: it has no ORCID private key |
| **Papers** | Identified by arXiv ID (version stripped, existence checked on arXiv). Citation counts come from OpenAlex and Semantic Scholar; every snapshot is signed, timestamped and public. | Snapshots are open to public audit |
| **Votes** | Each vote is signed with the voter's own private key. | No: it holds no voter keys |
| **Storage** | Records are batched into IPFS and pinned by nodes at multiple universities and institutions. | One node going offline or deleting data changes nothing |
| **Anchoring** | Each batch's Merkle root is written to Base. The [anchor contract](contracts/contracts/BoleAnchor.sol) has no owner, no upgrade path and no function that alters or deletes a record. | Anchored records cannot be changed |
| **Recomputation** | All code is open source. Anyone can run `bole-verify` to rebuild every score from Base and IPFS alone. | Anyone can check the results |

```mermaid
flowchart LR
  B["Browser<br/>private key stays here"] -- "ORCID sign-in<br/>nonce = H(public key)" --> S["Sequencer<br/>rule checks"]
  B -- "signed vote" --> S
  O["OpenAlex / Semantic Scholar"] -- "signed citation snapshot" --> S
  S -- "batches" --> I["IPFS<br/>pinned by universities"]
  S -- "Merkle root + CID" --> C["Base<br/>BoleAnchor contract"]
  C --> V["bole-verify<br/>anyone can recompute every score"]
  I --> V
```

Swift horses will only become more common. We want the Boles to be seen and rewarded too.

---

## Quick start

Requires Node.js ≥ 22.18. The code runs TypeScript directly; there is no build step.

```bash
git clone https://github.com/anguoyuan/bole_index.git
cd bole_index
npm install

npm test          # protocol unit tests + contract tests
npm run e2e       # end to end: local chain → deploy → vote → anchor → independent verification → tamper detection

# Dev mode: simulated ORCID sign-in, no blockchain or IPFS needed
npm run build:web
DEV_MODE=1 node server/src/main.ts          # Windows: $env:DEV_MODE=1; node server/src/main.ts
# open http://localhost:8787
```

In dev mode, `curl -X POST localhost:8787/dev/anchor` packs a batch on demand.

## Verify independently

Anyone can rebuild the whole ledger without trusting the Bole server:

```bash
node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x<BoleAnchor address> --genesis genesis.json
```

Optional flags:

| Flag | What it does |
|---|---|
| `--orcid 0000-0002-1825-0097` | Show one scholar's votes in detail |
| `--compare https://<bole-site>` | Compare entry by entry with the leaderboard the server publishes |
| `--kubo http://127.0.0.1:5001 --pin` | Pin every batch to a local IPFS node |
| `--watch 600` | Re-verify every 600 seconds |
| `--json state.json` | Export the full computed state |

## Repository layout

```
packages/core/   Protocol core: canonical JSON, Ed25519, ORCID id_token verification, Merkle trees, rule engine
                 (the server, the browser and the verifier run the same code)
contracts/       BoleAnchor.sol: append-only anchor contract on Base (Hardhat)
server/          Sequencer: ORCID sign-in, vote intake, citation oracle, IPFS batches, anchoring
verifier/        bole-verify: independent verifier and IPFS pinner
web/             Web front end (plain TypeScript, bundled with esbuild)
scripts/e2e.ts   End-to-end test
docs/            Protocol spec (PROTOCOL.md) and deployment guide (DEPLOY.md)
```

## Get involved

- **Universities and research institutions**: run an IPFS node and a verifier to keep a full copy of the ledger, and become a publisher in the contract. One command, `docker compose --profile replica up -d`, starts both. See the [deployment guide](docs/DEPLOY.md).
- **Developers**: issues and pull requests are welcome. The rule engine in [`packages/core/src/ledger.ts`](packages/core/src/ledger.ts) is the definition of the Bole Index.
- **Known limitations**: citation counts depend on external sources; the sequencer can refuse a vote but cannot forge one; Sybil accounts and voting rings are a risk. All are discussed openly in [PROTOCOL.md §7](docs/PROTOCOL.md#7-已知局限与对策).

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

具体来说：

| 环节 | 做法 | 运营方能否作假 |
|---|---|---|
| **学者身份** | 用 ORCID 登录。浏览器本地生成签名密钥，把公钥的哈希作为 OpenID `nonce` 发出，它就会出现在 ORCID 签发的 `id_token` 里。任何人都能用 ORCID 的公钥验证哪把密钥属于哪个 ORCID iD。 | 不能，没有 ORCID 的私钥 |
| **论文** | 以 arXiv 编号认证（去掉版本号，并到 arXiv 核实论文存在）。引用数取自 OpenAlex 和 Semantic Scholar，每次快照都签名、记时间并公开。 | 引用快照可以被公开核查 |
| **投票** | 每张票由投票者本人的私钥签名。 | 不能，没有投票者的私钥 |
| **存储** | 记录按批打包存入 IPFS，由多所高校和机构的节点各自保存。 | 单个节点下线或删除数据都不影响 |
| **上链** | 每批的 Merkle 根写入 Base。[锚定合约](contracts/contracts/BoleAnchor.sol)没有管理员、不能升级，也没有修改或删除记录的函数。 | 已上链的记录改不了 |
| **可重算** | 全部代码开源。任何人运行 `bole-verify`，只凭 Base 链和 IPFS 就能重算每个人的伯乐指数。 | 结果可以被任何人复核 |

```mermaid
flowchart LR
  B["浏览器<br/>私钥只在这里"] -- "ORCID 登录<br/>nonce = H(公钥)" --> S["排序服务器<br/>规则检查"]
  B -- "签名投票" --> S
  O["OpenAlex / Semantic Scholar"] -- "签名引用快照" --> S
  S -- "按批打包" --> I["IPFS<br/>多所高校与机构 pin"]
  S -- "Merkle 根 + CID" --> C["Base<br/>BoleAnchor 合约"]
  C --> V["bole-verify<br/>任何人都能重算全部分数"]
  I --> V
```

千里马会越来越多。我们希望，伯乐也能被看见、被奖励。

### 快速开始

需要 Node.js ≥ 22.18。项目直接运行 TypeScript，没有编译步骤。

```bash
git clone https://github.com/anguoyuan/bole_index.git
cd bole_index
npm install

npm test          # 协议单元测试 + 合约测试
npm run e2e       # 端到端：本地链 → 部署 → 投票 → 上链 → 独立验证 → 篡改检测

# 开发模式：模拟 ORCID 登录，不需要区块链和 IPFS
npm run build:web
DEV_MODE=1 node server/src/main.ts          # Windows: $env:DEV_MODE=1; node server/src/main.ts
# 打开 http://localhost:8787
```

开发模式下，可以用 `curl -X POST localhost:8787/dev/anchor` 手动打包一个批次。

### 独立验证

任何人都可以不依赖本站，自己重算整个账本：

```bash
node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x<BoleAnchor 地址> --genesis genesis.json
```

可选参数：

| 参数 | 作用 |
|---|---|
| `--orcid 0000-0002-1825-0097` | 查看某位学者每一票的明细 |
| `--compare https://<伯乐指数站点>` | 与服务器公布的排行榜逐项比对 |
| `--kubo http://127.0.0.1:5001 --pin` | 把所有批次 pin 到本机 IPFS 节点 |
| `--watch 600` | 每 600 秒重新验证一次 |
| `--json state.json` | 导出完整的计算结果 |

### 项目结构

```
packages/core/   协议核心：规范化 JSON、Ed25519、ORCID id_token 验证、Merkle 树、规则引擎
                 （服务器、浏览器、验证器运行同一份代码）
contracts/       BoleAnchor.sol：Base 上只能追加的锚定合约（Hardhat）
server/          排序服务器：ORCID 登录、收票、引用 oracle、打包上传 IPFS、上链
verifier/        bole-verify：独立验证器 + IPFS pin 工具
web/             网页前端（原生 TypeScript，esbuild 打包）
scripts/e2e.ts   端到端测试
docs/            协议规范 PROTOCOL.md、部署指南 DEPLOY.md
```

### 加入我们

- **高校和研究机构**：运行一个 IPFS 节点和一个验证器，保存一份完整账本，并成为合约 publisher。一条命令 `docker compose --profile replica up -d` 就能同时启动，详见[部署指南](docs/DEPLOY.md)。
- **开发者**：欢迎提 Issue 和 PR。规则引擎在 [`packages/core/src/ledger.ts`](packages/core/src/ledger.ts)，它就是伯乐指数的定义。
- **已知局限**：引用数依赖外部数据源；排序服务器可以拒收但伪造不了票；存在女巫账号和互投小团体的风险。这些都在 [PROTOCOL.md §7](docs/PROTOCOL.md#7-已知局限与对策) 中公开讨论。

---

<div align="center">

[MIT License](LICENSE) · Code, rules and every vote are public · 代码、规则与全部投票记录公开

</div>

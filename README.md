# 伯乐指数 · Bole Index

> 它奖励这样的学者：善用有限的阅读时间，在一篇好工作出名之前就认出它。

- 每位学者每月有**两票**，投给当月读到的、自己最认可的两篇论文。
- 投票时记下论文的**承认度**（引用数 + 伯乐票数），投票者获得 `1 / 承认度` 份**伯乐股**。
- 每份伯乐股的价值等于论文**当前**的承认度。
- 一位学者所有伯乐股的价值之和，就是他的**伯乐指数**。

在承认度为 8 时投票，得到 1/8 股；一年后承认度涨到 8000，这一票就值 1000。在承认度 8000 时才投，即使它再翻一倍，也只值 2。

## 没有人能改记录，包括我们

| | 怎么做到的 |
|---|---|
| **学者身份** | 用 ORCID 登录。浏览器本地生成的签名公钥作为 OpenID `nonce` 写进 ORCID 签发的 `id_token`，任何人都能用 ORCID 的公钥验证"这把密钥属于这个 ORCID"，不需要相信本站。 |
| **论文** | 以 arXiv 编号认证（会去 arXiv 核实是否存在）。引用数取自 OpenAlex 和 Semantic Scholar，每次快照都签名、记时间并公开。 |
| **投票** | 每张票由投票者本人的私钥签名。服务器没有私钥，伪造不了任何人的票。 |
| **存储** | 记录按批打包存入 IPFS，由多所高校和机构的节点各自保存。 |
| **上链** | 每批的 Merkle 根定期写入 Base 区块链。[合约](contracts/contracts/BoleAnchor.sol)没有管理员，不能升级，也没有任何修改或删除记录的函数。 |
| **可重算** | 全部代码开源。任何人运行 `bole-verify`，都能只凭 Base 链和 IPFS 独立重算每个人的伯乐指数。 |

协议细节和已知局限（引用数 oracle、审查、女巫攻击）见 [docs/PROTOCOL.md](docs/PROTOCOL.md)。

## 仓库结构

```
packages/core/   协议核心：规范化 JSON、Ed25519、ORCID id_token 验证、Merkle 树、规则引擎 Ledger
                 （服务器、浏览器、验证器运行同一份代码）
contracts/       BoleAnchor.sol：Base 上只能追加的锚定合约（Hardhat）
server/          排序服务器：ORCID 登录、收票、引用 oracle、打包上传 IPFS、上链
verifier/        bole-verify：独立验证器 + IPFS pin 工具，供各机构和任何人使用
web/             网页前端（原生 TypeScript，esbuild 打包）
scripts/e2e.ts   端到端测试：本地链 → 部署 → 投票 → 上链 → 独立验证 → 篡改检测
```

## 本地运行

需要 Node.js ≥ 22.18（直接运行 TypeScript，不需要编译步骤）。

```bash
npm install
npm test                  # 协议单元测试 + 合约测试
npm run e2e               # 端到端测试

# 开发模式：模拟 ORCID 登录，不需要链和 IPFS
npm run build:web
DEV_MODE=1 node server/src/main.ts     # 打开 http://localhost:8787
```

Windows PowerShell：`$env:DEV_MODE=1; node server/src/main.ts`

开发模式下，可以用 `curl -X POST localhost:8787/dev/anchor` 手动打包一个批次。

## 部署

见 [docs/DEPLOY.md](docs/DEPLOY.md)：注册 ORCID 客户端 → 生成并公开创世文档 → 在 Base 上部署合约 → 排序机构运行服务器 → 各副本机构运行 IPFS 节点和验证器。

## 验证

```bash
node verifier/src/cli.ts \
  --rpc https://mainnet.base.org \
  --contract 0x<BoleAnchor 地址> \
  --genesis genesis.json \
  --orcid 0000-0002-1825-0097          # 可选：查看某位学者的明细
  --compare https://bole.example.edu   # 可选：与服务器公布的排行榜比对
  --kubo http://127.0.0.1:5001 --pin   # 可选：把所有批次 pin 到本机 IPFS
```

## 许可证

MIT

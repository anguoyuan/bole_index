# 伯乐指数协议 `bole/1`

本文档定义账本的数据格式和计分规则。权威实现是 [`packages/core/src/ledger.ts`](../packages/core/src/ledger.ts)：服务器、浏览器和独立验证器运行的是同一份代码。

## 1. 信任模型

| 内容 | 由谁保证 | 服务器能否伪造 |
|---|---|---|
| ORCID 身份 ↔ 签名密钥 | ORCID 签发的 `id_token`（RS256），nonce 承诺了公钥 | 不能（没有 ORCID 的私钥） |
| 投票 | 投票者本人的 Ed25519 签名 | 不能（没有投票者的私钥） |
| 记录的顺序、时间与完整性 | 每批的 Merkle 根写入 Base 合约 | 已上链的记录改不了 |
| 数据可用性 | 多所机构的 IPFS 节点各自 pin | 单个节点下线不影响 |
| 引用数 | Oracle 签名的快照，写明数据源和时间 | **可以说谎，但会被公开记录**（见 §7） |
| 是否收录某张票 | 排序服务器 | **可以拒收**（见 §7） |

## 2. 规范化 JSON

所有哈希和签名都基于规范化 JSON 计算：对象键按 UTF-16 码元排序、不含空白、省略 `undefined`、只允许安全整数（协议里没有浮点数）、字符串按 `JSON.stringify` 转义。

## 3. 记录类型

每条日志条目的格式：

```json
{ "seq": 17, "recordedAt": 1764000000000, "body": { ... }, "sig": "<hex>" }
```

`seq` 从 0 开始，连续不断。条目哈希 = `sha256(canonical(entry))`。

### 3.1 `bind`：把 ORCID 绑定到签名密钥

```json
{ "type": "bind", "protocol": "bole/1", "orcid": "0000-0002-1825-0097", "pub": "<32 字节 hex>", "idToken": "<JWT>" }
```

浏览器生成 Ed25519 密钥对，计算 `nonce = sha256("bole-bind-v1:" + pub)`，再以这个 nonce 发起 ORCID OpenID Connect 登录。ORCID 返回的 `id_token` 由 ORCID 签名，包含 `sub`（ORCID iD）和 `nonce`。

有效条件：
- `id_token` 的签名能用创世文档中固定的 ORCID JWKS 验证通过，`iss` 和 `aud` 都匹配，`exp` 以签发时刻为准评估。
- `sub == orcid`，并且 `nonce == sha256("bole-bind-v1:" + pub)`。
- `iat` 晚于该 ORCID 当前绑定的 `iat`，所以重放旧令牌无法回滚到旧密钥。
- 同一个令牌不能用两次；一把密钥只能属于一个 ORCID。

新的绑定会取代旧的绑定，之后只接受新密钥签名的票。已经记录的票仍然有效。

### 3.2 `paper`：引用快照（oracle 签名）

```json
{ "type": "paper", "protocol": "bole/1", "arxiv": "2401.01234", "title": "...", "citations": 12,
  "authorOrcids": ["..."], "source": "openalex+semanticscholar", "fetchedAt": 1764000000000, "oracle": "<pub>" }
```

`oracle` 必须列在创世文档的 `oracleKeys` 中，`sig` 是它对正文的签名。`fetchedAt` 不能早于该论文的上一个快照。arXiv 编号去掉版本号（2401.01234v2 → 2401.01234）。

### 3.3 `vote`：投票（投票者签名）

```json
{ "type": "vote", "protocol": "bole/1", "orcid": "...", "arxiv": "2401.01234", "ts": 1764000000000, "pub": "<pub>" }
```

`sig = Ed25519(sk, "bole/1\n" + canonical(body))`。

有效条件（按顺序检查）：
1. `pub` 是 `orcid` 当前绑定的密钥，签名有效。
2. 该学者没有投过这篇论文。
3. `ts` 所在的 UTC 自然月里，该学者的有效票数少于 `votesPerMonth`（2）。
4. 这篇论文已经有快照，且该学者不在快照的 `authorOrcids` 里。

## 4. 计分

- 论文的**承认度** `R = citations（最新快照）+ 有效伯乐票数`。
- 一张票记下投票前一刻的承认度 `R₀`，持有 `1 / max(1, R₀)` 份伯乐股。之所以取 `max(1, ·)`，是让零引用论文的第一位投票者拿 1 股而不是无穷多股。
- 这张票的价值 = `R_now / max(1, R₀)`。
- **伯乐指数** = 一位学者所有票的价值之和。

计分中唯一的浮点运算发生在最后一步，即把整数 `R` 相除。

## 5. 批次与锚定

排序服务器定期把未上链的条目打包成批：

```json
{ "protocol": "bole/1", "genesisHash": "...", "index": 3, "fromSeq": 120, "toSeq": 187,
  "root": "<Merkle 根>", "prevRoot": "<上一批的根>", "entries": [ ... ] }
```

- Merkle 树：叶子 = `sha256(0x00 ‖ entryHash)`，内部节点 = `sha256(0x01 ‖ 左 ‖ 右)`，落单的节点原样上提。
- 批次文档存入 IPFS（CIDv1），由所有参与机构 pin。
- `BoleAnchor.anchor(root, fromSeq, toSeq, cid)` 把根、序号范围、CID 和区块时间写上链。合约强制要求 `fromSeq` 紧接上一批，并在部署时固定 `genesisHash`。

**时间约束**：投票的 `ts` 由投票者自己填写。验证器要求它落在 `[上一批上链时间 − slack, 本批上链时间 + slack]` 之内，所以倒签时间（例如挤进上个月的额度）最多只能跨一个批次间隔。

## 6. 验证

`bole-verify` 依次执行：读合约里的全部批次 → 从 IPFS 取回文档 → 对照链上的根、范围和时间窗检查 → 用 `Ledger` 重放 → 输出分数。每一步只依赖公开数据：Base 链、IPFS，以及仓库里提交的创世文档。

## 7. 已知局限与对策

- **引用数 oracle**：协议本身无法证明引用数为真。对策：快照签名、记时间、写明来源，并永久公开，任何人都能对照 OpenAlex / Semantic Scholar 抽查。路线图：多家机构各自运行 oracle，取中位数。
- **审查**：排序服务器可以拒收某张票，但伪造不了票。对策：所有被拒的请求都会向投票者返回原因。路线图：允许投票者把签名票直接提交到合约事件，强制收录。
- **女巫攻击与互投小团体**：注册 ORCID 很容易，一群人也可以约好互投来抬高承认度。目前的约束有：每月 2 票、不能投自己署名的论文、所有投票公开可查。路线图：要求 ORCID 名下至少有一篇已发表的作品，并发布互投图谱分析。
- **ORCID 轮换签名密钥**：JWKS 固定在创世文档里。ORCID 增加新密钥后，需要通过开源仓库的公开提交来更新创世文档（并部署新的锚定合约，或在合约中追加 genesis 版本）。

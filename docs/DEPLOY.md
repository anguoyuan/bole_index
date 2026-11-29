# 部署指南

## 角色

- **排序机构**（一家）：运行投票服务器，负责接收签名票、写引用快照、打包批次、上传 IPFS、写入 Base。
- **副本机构**（多家高校和研究机构）：各自运行一个 IPFS 节点和一个验证器。验证器持续从链上重算整个账本，并 pin 每一个批次。它们同时也是合约里的 publisher，排序机构失联时可以接手锚定。

任何人（包括不参与的个人）都可以只运行验证器，自行核对结果。

## 0. 先在测试网上跑通

整个流程先用 `sandbox.orcid.org` 和 Base Sepolia（chain 84532）走一遍，再切换到 `orcid.org` 和 Base 主网。

## 1. 注册 ORCID 客户端

在 <https://orcid.org/developer-tools> 注册一个 Public API 客户端（测试时用 <https://sandbox.orcid.org/developer-tools>）。重定向 URI 填 `https://<你的域名>/auth/orcid/callback`。

## 2. 生成创世文档

```bash
ORCID_CLIENT_ID=APP-XXXX ORCID_ISSUER=https://orcid.org STARTS_AT=2027-01-01T00:00:00Z \
  npm run genesis -w @bole/server
```

这一步会：
- 生成 `data/oracle-key.json`。这是引用快照的签名私钥，**务必保密并做好备份**。
- 从 ORCID 拉取当前的 JWKS，连同 client id、oracle 公钥和规则参数一起写入 `data/genesis.json`。
- 打印 `GENESIS_HASH=0x…`。

把 `genesis.json` 复制到仓库根目录并**提交到 GitHub**。它就是账本的规则书，各家机构可以在部署前审阅 ORCID 的 JWKS 是否与 <https://orcid.org/oauth/jwks> 一致。

## 3. 部署锚定合约

```bash
cd contracts
DEPLOYER_PRIVATE_KEY=0x… GENESIS_HASH=0x… \
PUBLISHERS=0x<排序机构>,0x<大学A>,0x<大学B> \
  npx hardhat run scripts/deploy.js --network base
```

合约部署后就没有人能管理它：没有 owner，也不能升级。之后增减 publisher 需要现任 publisher 过半数同意（`propose` / `approve`），而且这种权限碰不到已有的记录。部署完成后，建议在 Basescan 上公开验证合约源码。

## 4. 排序机构

```bash
cp .env.example .env    # 填写 ORCID、CHAIN_*、ANCHOR_CONTRACT、PUBLISHER_PRIVATE_KEY、KUBO_URLS
cp data/genesis.json genesis.json
docker compose --profile sequencer up -d
```

- `PUBLISHER_PRIVATE_KEY` 对应的账户需要在 Base 上存一点 ETH。每批交易的手续费通常不到 0.01 美元。
- `KUBO_URLS` 除了本机节点，也可以填各副本机构的 Kubo RPC。这些 RPC 必须放在带认证的反向代理后面，凭据写成 `https://user:pass@host` 的形式。
- 服务器启动时会检查：合约里的 genesisHash 是否与本地一致、本账户是不是 publisher。任何一项不符就拒绝启动。

## 5. 副本机构

```bash
git clone https://github.com/anguoyuan/bole_index.git && cd bole_index
# genesis.json 已在仓库中
ANCHOR_CONTRACT=0x… CHAIN_RPC_URL=https://mainnet.base.org docker compose --profile replica up -d
```

验证器每 10 分钟从链上重放一次完整账本，并把所有批次 pin 到本机构的 IPFS 节点。一旦出现根不匹配、序号断档、签名无效或时间越界，日志会报错，进程以非零状态退出（`--watch` 模式下会持续告警）。

## 6. 人工核对

```bash
node verifier/src/cli.ts --rpc https://mainnet.base.org --contract 0x… \
  --genesis genesis.json --compare https://bole.example.edu --orcid 0000-0002-1825-0097
```

## 运维须知

- `data/log.jsonl` 是排序服务器的权威日志，每次写入都会 fsync。请定期备份；已上链的部分可以随时从 IPFS 完整恢复。
- 未上链的条目（最多一个批次间隔）只存在于排序服务器上。`BATCH_INTERVAL_MS` 越短，丢失窗口越小，但上链交易也越多。
- 运行在反向代理（Caddy、Nginx 等）后面时，把 `TRUSTED_PROXIES` 设为代理的层数（通常是 1）。服务器从 `X-Forwarded-For` 请求头的右数第 N 项读出用户的真实 IP，按每个用户分别限流。不设置时，所有请求的 IP 都是代理的地址，全体用户共用一份投票额度。设置后，服务器端口只能让代理访问，不能直接对外开放，否则任何人都能伪造这个请求头。

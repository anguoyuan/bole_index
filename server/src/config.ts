import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

if (existsSync('.env')) process.loadEnvFile('.env');

const env = (k: string, d?: string) => {
  const v = process.env[k];
  return v === undefined || v === '' ? d : v;
};

const dataDir = resolve(env('DATA_DIR', './data')!);

export const config = {
  port: Number(env('PORT', '8787')),
  publicUrl: env('PUBLIC_URL', `http://localhost:${env('PORT', '8787')}`)!.replace(/\/$/, ''),
  dataDir,
  /** Number of reverse proxies (e.g. Caddy, Nginx) in front of this server. 0 = clients connect directly. */
  trustedProxies: Math.max(0, Math.floor(Number(env('TRUSTED_PROXIES', '0')) || 0)),
  webDir: resolve(env('WEB_DIR', fileURLToPath(new URL('../../web/dist', import.meta.url)))!),

  /** Dev mode: a local stand-in for ORCID, offline-capable, no chain required. Never in production. */
  devMode: env('DEV_MODE', '0') === '1',

  /** Pilot mode: real ORCID login, but no chain anchoring or Kubo replication yet. Data is not tamper-evident. */
  unanchored: env('UNANCHORED', '0') === '1',

  genesisPath: resolve(env('GENESIS_PATH', `${dataDir}/genesis.json`)!),
  oracleKeyPath: resolve(env('ORACLE_KEY_PATH', `${dataDir}/oracle-key.json`)!),

  orcid: {
    clientId: env('ORCID_CLIENT_ID'),
    clientSecret: env('ORCID_CLIENT_SECRET'),
  },

  /** Comma list of citation sources: openalex, semanticscholar, offline. */
  citationSources: env('CITATION_SOURCES', 'openalex,semanticscholar')!.split(',').map((s) => s.trim()),
  openAlexMailto: env('OPENALEX_MAILTO'),
  semanticScholarKey: env('SEMANTIC_SCHOLAR_API_KEY'),
  paperRefreshMs: Number(env('PAPER_REFRESH_MS', String(24 * 3600_000))),

  /** Comma list of Kubo RPC endpoints (one per institution node). Empty → local-only store (dev). */
  kuboUrls: (env('KUBO_URLS', '') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  ipfsGateway: env('IPFS_GATEWAY', 'https://ipfs.io')!,

  chain: {
    rpcUrl: env('CHAIN_RPC_URL'),
    chainId: Number(env('CHAIN_ID', '8453')),
    contract: env('ANCHOR_CONTRACT') as `0x${string}` | undefined,
    publisherKey: env('PUBLISHER_PRIVATE_KEY') as `0x${string}` | undefined,
    explorer: env('CHAIN_EXPLORER', 'https://basescan.org'),
  },
  batchIntervalMs: Number(env('BATCH_INTERVAL_MS', String(3600_000))),
};

export type Config = typeof config;

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { exportJWK, generateKeyPair as joseKeyPair, importJWK, type JWK, type CryptoKey } from 'jose';
import { PROTOCOL, generateKeyPair, genesisHash, type Genesis, type KeyPair } from '@bole/core';
import type { Config } from './config.ts';

export const DEV_ISSUER = 'https://dev-orcid.invalid';
export const DEV_CLIENT = 'APP-DEV-LOCAL';

function writeJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

export function loadOrCreateOracleKey(path: string): KeyPair {
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8')) as KeyPair;
  const k = generateKeyPair();
  writeJson(path, k);
  return k;
}

/** Fetches ORCID's current signing keys, to be pinned into a production genesis. */
export async function fetchOrcidJwks(issuer: string) {
  const res = await fetch(`${issuer}/oauth/jwks`);
  if (!res.ok) throw new Error(`could not fetch ${issuer}/oauth/jwks: ${res.status}`);
  return (await res.json()) as { keys: JWK[] };
}

export function baseGenesis(over: Partial<Genesis> & Pick<Genesis, 'orcid' | 'oracleKeys'>): Genesis {
  return {
    protocol: PROTOCOL,
    name: '伯乐指数 Bole Index',
    startsAt: Date.UTC(2026, 0, 1),
    votesPerMonth: 2,
    timestampSlackMs: 15 * 60_000,
    ...over,
  };
}

export interface DevIssuer {
  privateKey: CryptoKey;
  kid: string;
}

/**
 * Loads the genesis document. In dev mode, creates one on first run together
 * with a local stand-in ORCID signing key, so the full flow works offline.
 */
export async function loadGenesis(cfg: Config): Promise<{ genesis: Genesis; hash: string; oracle: KeyPair; devIssuer?: DevIssuer }> {
  const oracle = loadOrCreateOracleKey(cfg.oracleKeyPath);
  let devIssuer: DevIssuer | undefined;

  if (cfg.devMode) {
    const keyPath = `${cfg.dataDir}/dev-orcid-key.json`;
    if (!existsSync(keyPath)) {
      const { privateKey, publicKey } = await joseKeyPair('RS256', { extractable: true });
      writeJson(keyPath, { private: await exportJWK(privateKey), public: await exportJWK(publicKey) });
    }
    const stored = JSON.parse(readFileSync(keyPath, 'utf8')) as { private: JWK; public: JWK };
    devIssuer = { privateKey: (await importJWK(stored.private, 'RS256')) as CryptoKey, kid: 'dev-1' };
    if (!existsSync(cfg.genesisPath)) {
      writeJson(
        cfg.genesisPath,
        baseGenesis({
          name: '伯乐指数 Bole Index (DEV — not a real ledger)',
          startsAt: 0,
          orcid: {
            issuer: DEV_ISSUER,
            clientId: DEV_CLIENT,
            jwks: { keys: [{ ...stored.public, kid: 'dev-1', alg: 'RS256', use: 'sig' }] },
          },
          oracleKeys: [oracle.publicKey],
        }),
      );
    }
  }

  if (!existsSync(cfg.genesisPath)) {
    throw new Error(`no genesis at ${cfg.genesisPath}. Run "npm run genesis -w @bole/server" or set DEV_MODE=1.`);
  }
  const genesis = JSON.parse(readFileSync(cfg.genesisPath, 'utf8')) as Genesis;
  if (!genesis.oracleKeys.includes(oracle.publicKey)) {
    throw new Error('the oracle key in ORACLE_KEY_PATH is not listed in genesis.oracleKeys');
  }
  if (!cfg.devMode && genesis.orcid.issuer === DEV_ISSUER) {
    throw new Error('refusing to run a dev genesis without DEV_MODE=1');
  }
  return { genesis, hash: genesisHash(genesis), oracle, devIssuer };
}

export { writeJson };

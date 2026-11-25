/**
 * Creates the production genesis document.
 *
 *   ORCID_CLIENT_ID=APP-XXXX [ORCID_ISSUER=https://orcid.org] npm run genesis -w @bole/server
 *
 * Writes data/genesis.json and data/oracle-key.json (keep the latter secret),
 * and prints the genesis hash to pass to the contract deployment. Commit
 * genesis.json to the public repository: it is the rulebook of the ledger.
 */
import { existsSync } from 'node:fs';
import { config } from './config.ts';
import { baseGenesis, fetchOrcidJwks, loadOrCreateOracleKey, writeJson } from './genesis.ts';
import { genesisHash } from '@bole/core';

const issuer = process.env.ORCID_ISSUER || 'https://orcid.org';
const clientId = config.orcid.clientId;
if (!clientId) throw new Error('set ORCID_CLIENT_ID');
if (existsSync(config.genesisPath) && process.argv[2] !== '--force') {
  throw new Error(`${config.genesisPath} already exists (pass --force to overwrite)`);
}

const oracle = loadOrCreateOracleKey(config.oracleKeyPath);
const jwks = await fetchOrcidJwks(issuer);
const startsAt = process.env.STARTS_AT ? Date.parse(process.env.STARTS_AT) : Date.now();
const genesis = baseGenesis({ startsAt, orcid: { issuer, clientId, jwks }, oracleKeys: [oracle.publicKey] });
writeJson(config.genesisPath, genesis);

console.log(`genesis written to ${config.genesisPath}`);
console.log(`oracle key:   ${config.oracleKeyPath} (secret!)`);
console.log(`GENESIS_HASH=0x${genesisHash(genesis)}`);

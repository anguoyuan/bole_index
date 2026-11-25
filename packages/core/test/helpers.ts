import { SignJWT, exportJWK, generateKeyPair as joseKeyPair } from 'jose';
import {
  PROTOCOL,
  bindingNonce,
  generateKeyPair,
  signBody,
  type BindBody,
  type Entry,
  type Genesis,
  type PaperBody,
  type VoteBody,
} from '../src/index.ts';

export const ISSUER = 'https://test-orcid.example';
export const CLIENT = 'APP-TEST';

export async function makeWorld() {
  const { privateKey, publicKey } = await joseKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  const oracle = generateKeyPair();
  const genesis: Genesis = {
    protocol: PROTOCOL,
    name: 'test',
    startsAt: 0,
    votesPerMonth: 2,
    orcid: { issuer: ISSUER, clientId: CLIENT, jwks: { keys: [jwk] } },
    oracleKeys: [oracle.publicKey],
    timestampSlackMs: 3_600_000,
  };
  let seq = 0;
  let clock = Date.UTC(2026, 0, 10);

  const idToken = (orcid: string, pub: string, iat: number, opts: { aud?: string; nonce?: string } = {}) =>
    new SignJWT({ nonce: opts.nonce ?? bindingNonce(pub) })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setIssuer(ISSUER)
      .setAudience(opts.aud ?? CLIENT)
      .setSubject(orcid)
      .setIssuedAt(iat)
      .setExpirationTime(iat + 600)
      .sign(privateKey);

  const entry = (body: Entry['body'], sig?: string): Entry => ({ seq: seq++, recordedAt: clock, body, sig });

  return {
    genesis,
    oracle,
    setClock: (t: number) => (clock = t),
    resetSeq: (n: number) => (seq = n),
    idToken,
    async bind(orcid: string, pub: string, iat = Math.floor(clock / 1000), opts = {}): Promise<Entry> {
      const body: BindBody = { type: 'bind', protocol: PROTOCOL, orcid, pub, idToken: await idToken(orcid, pub, iat, opts) };
      return entry(body);
    },
    paper(arxiv: string, citations: number, authorOrcids: string[] = [], fetchedAt = clock): Entry {
      const body: PaperBody = {
        type: 'paper',
        protocol: PROTOCOL,
        arxiv,
        title: `Paper ${arxiv}`,
        citations,
        authorOrcids,
        source: 'test',
        fetchedAt,
        oracle: oracle.publicKey,
      };
      return entry(body, signBody(body, oracle.secretKey));
    },
    vote(orcid: string, arxiv: string, key: { secretKey: string; publicKey: string }, ts = clock): Entry {
      const body: VoteBody = { type: 'vote', protocol: PROTOCOL, orcid, arxiv, ts, pub: key.publicKey };
      return entry(body, signBody(body, key.secretKey));
    },
  };
}

// Valid ORCID iDs (correct check digits).
export const ALICE = '0000-0002-1825-0097';
export const BOB = '0000-0002-1694-233X';
export const CAROL = '0000-0001-5109-3700';

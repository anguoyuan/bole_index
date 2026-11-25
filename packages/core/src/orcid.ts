import { createLocalJWKSet, decodeJwt, jwtVerify, type JSONWebKeySet } from 'jose';
import { sha256Hex } from './crypto.ts';

const ORCID_FORMAT = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

/** Validates format and the ISO 7064 MOD 11-2 check digit of an ORCID iD. */
export function isValidOrcid(id: unknown): id is string {
  if (typeof id !== 'string' || !ORCID_FORMAT.test(id)) return false;
  const digits = id.replace(/-/g, '');
  let total = 0;
  for (let i = 0; i < 15; i++) total = (total + Number(digits[i])) * 2;
  const result = (12 - (total % 11)) % 11;
  const check = result === 10 ? 'X' : String(result);
  return digits[15] === check;
}

/** Accepts "https://orcid.org/0000-...", "orcid.org/0000-..." or a bare iD. */
export function normalizeOrcid(input: string): string | null {
  const s = input.trim().replace(/^https?:\/\/(sandbox\.)?orcid\.org\//i, '').toUpperCase();
  return isValidOrcid(s) ? s : null;
}

/**
 * The OpenID Connect nonce that binds an ORCID login to a voting key.
 * The browser derives it from its own public key before redirecting to ORCID;
 * ORCID then signs it into the id_token together with the ORCID iD, so the
 * binding can be verified by anyone holding ORCID's public keys — without
 * trusting the Bole server.
 */
export function bindingNonce(publicKeyHex: string): string {
  return sha256Hex('bole-bind-v1:' + publicKeyHex);
}

export interface OrcidTrust {
  /** "https://orcid.org" in production, "https://sandbox.orcid.org" for testing. */
  issuer: string;
  /** The client id registered with ORCID; must match the token's `aud`. */
  clientId: string;
  /** ORCID's signing keys (https://orcid.org/oauth/jwks), pinned in the genesis document. */
  jwks: JSONWebKeySet;
}

export interface VerifiedBinding {
  orcid: string;
  nonce: string;
  /** Issued-at, seconds since epoch. Later bindings supersede earlier ones. */
  iat: number;
}

/**
 * Verifies an ORCID id_token as a historical record: signature, issuer and
 * audience are checked, and expiry is evaluated at the moment of issue so that
 * a binding made years ago still verifies today.
 */
export async function verifyIdToken(idToken: string, trust: OrcidTrust): Promise<VerifiedBinding> {
  const unverified = decodeJwt(idToken);
  if (typeof unverified.iat !== 'number') throw new Error('id_token has no iat');
  const { payload } = await jwtVerify(idToken, createLocalJWKSet(trust.jwks), {
    issuer: trust.issuer,
    audience: trust.clientId,
    algorithms: ['RS256'],
    currentDate: new Date(unverified.iat * 1000),
  });
  if (!isValidOrcid(payload.sub)) throw new Error(`id_token sub is not an ORCID iD: ${payload.sub}`);
  if (typeof payload.nonce !== 'string') throw new Error('id_token carries no nonce');
  return { orcid: payload.sub, nonce: payload.nonce, iat: payload.iat as number };
}

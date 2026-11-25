/**
 * Canonical JSON: the single byte representation that every signature and hash
 * in the protocol is computed over.
 *
 * Rules (a strict subset of RFC 8785 / JCS):
 *  - object keys sorted by UTF-16 code units, no whitespace;
 *  - keys whose value is `undefined` are omitted;
 *  - numbers must be safe integers (no floats anywhere in the protocol);
 *  - strings are escaped exactly as JSON.stringify does.
 */
export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

export function canonicalize(value: unknown): string {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new Error(`canonical JSON: only safe integers are allowed, got ${value}`);
      }
      return String(value);
    case 'string':
      return JSON.stringify(value);
    case 'object': {
      if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
      const obj = value as Record<string, unknown>;
      const keys = Object.keys(obj)
        .filter((k) => obj[k] !== undefined)
        .sort();
      return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalize(obj[k])).join(',') + '}';
    }
    default:
      throw new Error(`canonical JSON: unsupported type ${typeof value}`);
  }
}

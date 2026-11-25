import { sha256Hex } from '@bole/core';

/**
 * Publishes batch documents to IPFS. Each participating institution runs a
 * Kubo node; the server adds every batch to all configured nodes, and the
 * institutions' verifiers additionally pin every CID they see on-chain, so the
 * data survives any single server disappearing.
 */
export interface Ipfs {
  readonly kind: string;
  add(bytes: string): Promise<string>;
}

export class KuboIpfs implements Ipfs {
  readonly kind = 'kubo';
  private readonly urls: string[];
  constructor(urls: string[]) {
    this.urls = urls;
  }

  async add(bytes: string): Promise<string> {
    const results = await Promise.allSettled(this.urls.map((u) => this.addTo(u, bytes)));
    const cids = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    results.forEach((r, i) => {
      if (r.status === 'rejected') console.warn(`[ipfs] ${this.urls[i]} failed: ${r.reason}`);
    });
    if (cids.length === 0) throw new Error('no IPFS node accepted the batch');
    if (new Set(cids).size !== 1) throw new Error(`IPFS nodes disagree on CID: ${cids.join(', ')}`);
    return cids[0];
  }

  /**
   * Kubo's RPC API is an admin interface and must never be exposed openly.
   * Remote institution nodes are reached through an authenticating reverse
   * proxy; credentials can be given in the URL (https://user:pass@host).
   */
  private async addTo(url: string, bytes: string): Promise<string> {
    const u = new URL(url);
    const headers: Record<string, string> = {};
    if (u.username) {
      headers.authorization = 'Basic ' + Buffer.from(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`).toString('base64');
      u.username = '';
      u.password = '';
    }
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: 'application/json' }), 'batch.json');
    const res = await fetch(`${u.origin}${u.pathname.replace(/\/$/, '')}/api/v0/add?cid-version=1&pin=true`, {
      method: 'POST',
      headers,
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { Hash } = (await res.json()) as { Hash: string };
    return Hash;
  }
}

/** Dev only: content-addressed by sha256, kept in the server's data directory. */
export class LocalIpfs implements Ipfs {
  readonly kind = 'local';
  async add(bytes: string): Promise<string> {
    return 'local-' + sha256Hex(bytes);
  }
}

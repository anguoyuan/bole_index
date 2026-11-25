import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Entry } from '@bole/core';

/** Append-only JSON-lines file, fsync'd on every write. */
class JsonLines<T> {
  readonly items: T[] = [];
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
    if (existsSync(path)) {
      for (const line of readFileSync(path, 'utf8').split('\n')) {
        if (line.trim()) this.items.push(JSON.parse(line) as T);
      }
    }
  }

  append(item: T): void {
    const fd = openSync(this.path, 'a');
    try {
      writeSync(fd, JSON.stringify(item) + '\n');
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    this.items.push(item);
  }
}

export interface BatchRecord {
  index: number;
  fromSeq: number;
  toSeq: number;
  root: string;
  prevRoot: string;
  cid: string;
  /** null when running without a chain (dev). */
  txHash: string | null;
  anchoredAt: number;
}

export class Store {
  readonly log: JsonLines<Entry>;
  readonly batches: JsonLines<BatchRecord>;
  private readonly blobDir: string;

  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.blobDir = join(dataDir, 'ipfs');
    mkdirSync(this.blobDir, { recursive: true });
    this.log = new JsonLines<Entry>(join(dataDir, 'log.jsonl'));
    this.batches = new JsonLines<BatchRecord>(join(dataDir, 'batches.jsonl'));
  }

  /** Local copy of every batch document, served at /ipfs/<cid> as a fallback gateway. */
  saveBlob(cid: string, bytes: string): void {
    writeFileSync(join(this.blobDir, safe(cid)), bytes);
  }

  readBlob(cid: string): string | null {
    const p = join(this.blobDir, safe(cid));
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
  }
}

function safe(cid: string): string {
  if (!/^[A-Za-z0-9-]{8,128}$/.test(cid)) throw new Error('bad cid');
  return cid;
}

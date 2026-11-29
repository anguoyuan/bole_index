import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { HttpError } from './app.ts';

export type Handler = (req: IncomingMessage, res: ServerResponse, m: RegExpExecArray, url: URL) => unknown;

export class Router {
  private readonly routes: { method: string; re: RegExp; h: Handler }[] = [];

  on(method: string, path: string | RegExp, h: Handler): this {
    const re = typeof path === 'string' ? new RegExp(`^${path}$`) : path;
    this.routes.push({ method, re, h });
    return this;
  }

  async handle(req: IncomingMessage, res: ServerResponse, fallback: Handler): Promise<void> {
    const url = new URL(req.url ?? '/', 'http://localhost');
    try {
      for (const r of this.routes) {
        if (r.method !== req.method) continue;
        const m = r.re.exec(url.pathname);
        if (m) {
          await r.h(req, res, m, url);
          return;
        }
      }
      await fallback(req, res, /x/.exec('x')!, url);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      if (!res.headersSent) json(res, status, { error: (e as Error).message });
    }
  }
}

export function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

export function redirect(res: ServerResponse, location: string): void {
  res.writeHead(302, { location });
  res.end();
}

export function html(res: ServerResponse, body: string): void {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(body);
}

export async function readBody(req: IncomingMessage, limit = 64 * 1024): Promise<string> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > limit) throw new HttpError(413, 'request too large');
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function readJson<T>(req: IncomingMessage): Promise<T> {
  try {
    return JSON.parse(await readBody(req)) as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'invalid JSON');
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

export function serveStatic(root: string): Handler {
  return (req, res, _m, url) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(404, 'not found');
    let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (rel.includes('..')) throw new HttpError(400, 'bad path');
    let file = join(root, rel || 'index.html');
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
    if (!existsSync(file)) throw new HttpError(404, 'web UI not built: run "npm run build:web"');
    res.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
    });
    createReadStream(file).pipe(res);
  };
}

/** Tiny fixed-window limiter per client IP. */
/**
 * The client's IP address. With `trustedProxies` = 0 this is the TCP peer. Behind N reverse proxies, each proxy
 * appends the address it received the request from to X-Forwarded-For, so the real client is the N-th entry from
 * the right. Entries further left were written by the client itself and can be forged, so they are ignored.
 */
export function clientIp(req: IncomingMessage, trustedProxies: number): string {
  const peer = req.socket.remoteAddress ?? '?';
  if (trustedProxies <= 0) return peer;
  const header = req.headers['x-forwarded-for'];
  const list = (Array.isArray(header) ? header.join(',') : (header ?? ''))
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return list[list.length - trustedProxies] ?? list[0] ?? peer;
}

export function rateLimiter(perMinute: number, trustedProxies = 0) {
  const hits = new Map<string, { n: number; t: number }>();
  return (req: IncomingMessage) => {
    const ip = clientIp(req, trustedProxies);
    const now = Date.now();
    const h = hits.get(ip);
    if (!h || now - h.t > 60_000) hits.set(ip, { n: 1, t: now });
    else if (++h.n > perMinute) throw new HttpError(429, 'too many requests');
    if (hits.size > 10_000) hits.clear();
  };
}

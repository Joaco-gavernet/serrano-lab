import http from 'node:http';
import { readFile, mkdir, stat } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readdirSync } from 'node:fs';
import { products } from './lib/products.js';
import { quote } from './lib/checkout.js';
import { openStore } from './lib/orders.js';

const root = dirname(fileURLToPath(import.meta.url));
// Build the public list from the shipped files. Never resolve a request
// path on disk. Only the store's static formats are served.
const publicRoot = join(root, 'public');
const formats = new Map([
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.woff2', 'font/woff2'],
  ['.html', 'text/html; charset=utf-8'],
]);
const files = new Map();
for (const name of readdirSync(publicRoot, { recursive: true })) {
  const type = formats.get(extname(name));
  if (!type) continue;
  const filename = join(publicRoot, name);
  const key = name === 'index.html' ? '/' : '/' + name.replaceAll('\\', '/');
  files.set(key, { filename, type });
}
const errors = new Set([
  'INVALID_ORDER',
  'INVALID_ITEMS',
  'INVALID_DELIVERY',
  'INVALID_POSTAL_CODE',
  'INVALID_COUPON',
  'INVALID_SKU',
  'DUPLICATE_SKU',
  'UNKNOWN_SKU',
  'INVALID_QUANTITY',
  'OUT_OF_STOCK',
  'INVALID_EXPECTED_TOTAL',
  'PRICE_CHANGED',
  'INVALID_AMOUNT',
  'MINIMUM_SUBTOTAL',
  'INVALID_KEY',
  'IDEMPOTENCY_CONFLICT',
  'PAYMENT_DECLINED',
  'PAYMENT_TIMEOUT',
  'INVALID_PAYMENT',
]);
const fail = (code, message, status) => Object.assign(new Error(message), { code, status });

async function readJson(req) {
  if (!/^application\/json(?:\s*;|\s*$)/i.test(req.headers['content-type'] ?? '')) {
    throw fail('INVALID_CONTENT_TYPE', 'Usá el formato JSON para el pedido.', 415);
  }
  let size = 0;
  let tooLarge = false;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 32768) tooLarge = true;
    else chunks.push(chunk);
  }
  if (tooLarge) throw fail('BODY_TOO_LARGE', 'El pedido es demasiado grande.', 413);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw fail('INVALID_JSON', 'El JSON del pedido no es válido.', 400);
  }
}

export function createShop(filename) {
  const store = openStore(filename, products, quote);
  const server = http.createServer(async (req, res) => {
    const started = performance.now();
    const send = (status, value) => {
      if (req.method === 'POST') {
        console.log(
          JSON.stringify({
            event: 'shop_request',
            at: new Date().toISOString(),
            status,
            route: ['/api/orders', '/api/quote'].includes(req.url) ? req.url : 'other',
            code: value.code ?? 'OK',
            duration_ms: Math.round(performance.now() - started),
          }),
        );
      }
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      });
      res.end(JSON.stringify(value));
    };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && path === '/health') return send(200, { status: 'ok' });
      if (req.method === 'GET' && path === '/api/products') return send(200, store.catalog());
      if (req.method === 'POST' && path === '/api/quote') {
        const body = await readJson(req);
        return send(200, quote(store.catalog(), body));
      }
      if (req.method === 'POST' && path === '/api/orders')
        return send(200, store.place(req.headers['idempotency-key'], await readJson(req)));
      if (req.method === 'GET' && files.has(path)) {
        const { filename, type } = files.get(path);
        try {
          const { size, mtimeMs } = await stat(filename);
          const tag = 'W/"' + size + '-' + Math.trunc(mtimeMs) + '"';
          res.setHeader('etag', tag);
          res.setHeader(
            'cache-control',
            type === 'image/webp' || type === 'font/woff2' ? 'public, max-age=86400' : 'no-cache',
          );
          if (req.headers['if-none-match'] === tag) {
            res.writeHead(304);
            return res.end();
          }
          const data = await readFile(filename);
          res.writeHead(200, {
            'content-type': type,
            'content-length': data.length,
            'x-content-type-options': 'nosniff',
            'referrer-policy': 'no-referrer',
            'content-security-policy':
              "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
          });
          return res.end(data);
        } catch (cause) {
          if (cause.code !== 'ENOENT') throw cause;
        }
      }
      send(404, { code: 'NOT_FOUND', message: 'No se encontró el recurso.' });
    } catch (cause) {
      if (cause.status) send(cause.status, { code: cause.code, message: cause.message });
      else if (errors.has(cause.code)) {
        const status =
          cause.code === 'PAYMENT_TIMEOUT'
            ? 504
            : ['IDEMPOTENCY_CONFLICT', 'OUT_OF_STOCK', 'PRICE_CHANGED'].includes(cause.code)
              ? 409
              : 400;
        send(status, { code: cause.code, message: cause.message });
      } else send(500, { code: 'INTERNAL_ERROR', message: 'No se pudo completar la solicitud.' });
    }
  });
  server.on('close', () => store.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dataDir = join(root, 'data');
  await mkdir(dataDir, { recursive: true });
  const port = Number(process.env.PORT ?? 4184);
  const host = process.env.HOST ?? '127.0.0.1';
  createShop(join(dataDir, 'orders.sqlite')).listen(port, host, () => {
    console.log(JSON.stringify({ event: 'listening', host, port }));
  });
}

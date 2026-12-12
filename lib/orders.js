import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

function error(code, message) {
  return Object.assign(new Error(message), { code });
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  }
  return value;
}

// SKU order does not change what is being bought. Keep the original
// line order for validation and for the receipt returned on every retry.
function orderPayload(body) {
  if (!Array.isArray(body.items) || !body.items.every((item) => typeof item?.sku === 'string')) {
    return JSON.stringify(canonical(body));
  }
  const items = body.items.toSorted((a, b) => (a.sku < b.sku ? -1 : a.sku > b.sku ? 1 : 0));
  return JSON.stringify(canonical({ ...body, items }));
}

export function openStore(filename, products, quote) {
  const db = new DatabaseSync(filename);
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock (sku TEXT PRIMARY KEY, quantity INTEGER NOT NULL CHECK(quantity >= 0));
    CREATE TABLE IF NOT EXISTS orders (key TEXT PRIMARY KEY, payload TEXT NOT NULL, receipt TEXT NOT NULL);
  `);
  const seed = db.prepare('INSERT OR IGNORE INTO stock VALUES (?, ?)');
  for (const product of products) seed.run(product.sku, product.stock);
  const stock = db.prepare('SELECT quantity FROM stock WHERE sku = ?');
  const catalog = () => products.map((product) => ({ ...product, stock: stock.get(product.sku).quantity }));
  const find = db.prepare('SELECT payload, receipt FROM orders WHERE key = ?');
  const debit = db.prepare('UPDATE stock SET quantity = quantity - ? WHERE sku = ? AND quantity >= ?');
  const save = db.prepare('INSERT INTO orders VALUES (?, ?, ?)');

  return {
    catalog,
    place(key, body) {
      if (typeof key !== 'string' || !key.trim() || key.length > 200) {
        throw error('INVALID_KEY', 'La clave del pedido no es válida.');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw error('INVALID_ORDER', 'El pedido no es válido.');
      }
      const payload = orderPayload(body);
      db.exec('BEGIN IMMEDIATE');
      try {
        const previous = find.get(key);
        if (previous) {
          if (previous.payload !== payload)
            throw error('IDEMPOTENCY_CONFLICT', 'La clave ya se usó para otro pedido.');
          db.exec('COMMIT');
          return JSON.parse(previous.receipt);
        }
        const result = quote(catalog(), body);
        if (!Number.isSafeInteger(body.expectedTotal) || body.expectedTotal < 0) {
          throw error(
            'INVALID_EXPECTED_TOTAL',
            'El total esperado no es válido. Revisá el precio del pedido.',
          );
        }
        if (body.expectedTotal !== result.total) {
          throw error(
            'PRICE_CHANGED',
            'El precio cambió. Revisá el nuevo total antes de confirmar el pedido.',
          );
        }
        const payment = body.payment ?? 'approved';
        if (payment === 'declined') throw error('PAYMENT_DECLINED', 'El pago fue rechazado.');
        if (payment === 'timeout')
          throw error('PAYMENT_TIMEOUT', 'El pago tardó demasiado. Inténtalo de nuevo.');
        if (payment !== 'approved') throw error('INVALID_PAYMENT', 'El método de pago no es válido.');
        for (const item of result.items) {
          if (
            !Number.isSafeInteger(item.quantity) ||
            item.quantity <= 0 ||
            debit.run(item.quantity, item.sku, item.quantity).changes !== 1
          ) {
            throw error('OUT_OF_STOCK', 'No hay suficiente stock para completar el pedido.');
          }
        }
        const receipt = { id: randomUUID(), ...result, delivery: body.delivery };
        save.run(key, payload, JSON.stringify(receipt));
        db.exec('COMMIT');
        return receipt;
      } catch (cause) {
        db.exec('ROLLBACK');
        throw cause;
      }
    },
    close() {
      db.close();
    },
  };
}

const MAX_CHARACTERS = 4_096;
const MAX_LINES = 100;
const ORDER_LINE = /^([^\s,;]+)(?:[ \t]*[,;][ \t]*|[ \t]+)([^\s,;]+)$/u;

export function parseQuickOrder(text, products, cart = {}) {
  if (text.length > MAX_CHARACTERS) {
    return { items: [], errors: ['Pegá hasta 4.096 caracteres.'] };
  }

  const lines = text.split(/\r\n|\n|\r/u);
  if (lines.length > MAX_LINES) {
    return { items: [], errors: ['Pegá hasta 100 líneas.'] };
  }

  const catalog = new Map(products.map((product) => [product.sku.toLowerCase(), product]));
  const additions = new Map();
  const errors = [];

  for (const [index, input] of lines.entries()) {
    const line = input.trim();
    if (!line) continue;

    const match = ORDER_LINE.exec(line);
    const prefix = `Línea ${index + 1}:`;
    if (!match) {
      errors.push(`${prefix} Ingresá un SKU y una cantidad.`);
      continue;
    }

    const [, sku, value] = match;
    const product = catalog.get(sku.toLowerCase());
    if (!product) {
      errors.push(`${prefix} SKU desconocido.`);
      continue;
    }

    const quantity = Number(value);
    if (!/^\d+$/u.test(value) || !Number.isSafeInteger(quantity) || quantity < 1) {
      errors.push(`${prefix} Ingresá una cantidad entera mayor que cero.`);
      continue;
    }

    const added = additions.get(product.sku) ?? 0;
    const inCart = Object.hasOwn(cart, product.sku) ? cart[product.sku] : 0;
    if (quantity > product.stock - inCart - added) {
      errors.push(`${prefix} No hay stock suficiente para ${product.sku}.`);
      continue;
    }

    additions.set(product.sku, added + quantity);
  }

  if (errors.length) return { items: [], errors };
  if (!additions.size) return { items: [], errors: ['Pegá al menos una línea con SKU y cantidad.'] };
  return { items: Array.from(additions, ([sku, quantity]) => ({ sku, quantity })), errors };
}

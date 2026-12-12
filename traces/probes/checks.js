// Each variant changes a single expression in our local, isolated shop module.
// Agent replies are JSON data. They never become part of executable source.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { products } from './fixture/lib/products.js';
import revision from './revision.json' with { type: 'json' };
import plan from './plan.json' with { type: 'json' };

const shelf = products.filter((p) => ['G05', 'G10', 'GPO', 'BPO', 'ANP', 'AGU', 'CAJ'].includes(p.sku));
const stock = [
  { sku: 'G05', stock: 6 },
  { sku: 'NXL', stock: 4 },
];
const start = { G05: 2, NXL: 1 };

const suites = {
  spelling: {
    file: 'catalog',
    valid: (q) => typeof q === 'string' && q.length > 0 && q.length <= 48,
    run: (m, q) => m.suggestSearch(shelf, q),
    faults: [
      ['transposition', 'left[first] === right[first + 1] &&', 'false &&', 'grnaola golden'],
      [
        'ambiguity',
        'if (suggestion !== null) return null;',
        'if (suggestion !== null) return suggestion;',
        'almndra',
      ],
      [
        'lost-size',
        'if (suggestion === null || grams === undefined) return suggestion;',
        'return suggestion;',
        'cranola golden 500 g',
      ],
      [
        'plural',
        'const candidates = [...terms, ...spelling.split(/\\s+/u)];',
        'const candidates = terms;',
        'catsañas de cajú',
      ],
    ],
  },
  import: {
    file: 'quick-order',
    valid: (q) =>
      typeof q === 'string' && q.length > 0 && q.length <= 80 && q.split(/\r\n|\n|\r/u).length <= 4,
    run: (m, q) => m.parseQuickOrder(q, stock, start),
    faults: [
      ['cart-ignored', 'product.stock - inCart - added', 'product.stock - added', 'G05,5'],
      ['duplicates-ignored', 'product.stock - inCart - added', 'product.stock - inCart', 'G05,2\nG05,3'],
      ['last-pack', 'quantity > product.stock', 'quantity >= product.stock', 'NXL,3'],
      [
        'partial-import',
        'if (errors.length) return',
        'if (errors.length && !additions.size) return',
        'NXL,1\nG05,9',
      ],
    ],
  },
  exchange: {
    file: 'terms',
    valid: (q) =>
      Array.isArray(q) &&
      q.length === 4 &&
      Number.isInteger(q[0]) &&
      q[0] >= 2 &&
      q[0] <= 12 &&
      Number.isInteger(q[1]) &&
      q[1] >= 0 &&
      q[1] <= 17 &&
      ['-', 'NXL', 'CAJ'].includes(q[2]) &&
      typeof q[3] === 'boolean',
    run: (m, [small, large, extra, coupon]) =>
      m.goldenSwap(
        products,
        { G05: small, ...(large ? { G10: large } : {}), ...(extra === '-' ? {} : { [extra]: 1 }) },
        'ship',
        coupon ? 'MAYOR10' : undefined,
      ),
    faults: [
      ['full-only', 'let pairs = 1;', 'let pairs = maxPairs;', [6, 0, 'NXL', false]],
      [
        'delivery-ignored',
        "return discounted + (delivery === 'ship' && discounted < FREE_SHIPPING_SUBTOTAL ? SHIPPING_COST : 0);",
        'return discounted;',
        [6, 0, 'CAJ', false],
      ],
      [
        'discount-ignored',
        'const discounted = amount - discountFor(amount, coupon);',
        'const discounted = amount;',
        [2, 0, '-', true],
      ],
      ['stock-ignored', 'whole.stock - (cart.G10 ?? 0)', 'whole.stock', [2, 17, '-', false]],
    ],
  },
};
export function request({ task, tip, side }) {
  const item = plan.tasks[task];
  const guide = tip === 'revised' ? revision : item[tip];
  return [item.prompt, ...(side === 'with' ? ['[thought] ' + guide.text] : []), plan.instruction].join(
    '\n\n',
  );
}
export async function evaluator(task) {
  const { file, valid, run, faults } = suites[task];
  const url = new URL('./fixture/public/' + file + '.js', import.meta.url);
  const source = readFileSync(url, 'utf8');
  const original = await import(url.href);
  const mutants = [];
  for (const [name, from, to, witness] of faults) {
    assert.equal(source.split(from).length, 2, name);
    const code = source.replace(from, to);
    const variant = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    assert(valid(witness), name);
    assert.notDeepEqual(run(original, witness), run(variant, witness), name);
    mutants.push({ name, variant });
  }
  return (answer) => {
    let proposed;
    try {
      proposed = JSON.parse(answer);
    } catch {
      proposed = null;
    }
    const formatOK = Array.isArray(proposed) && proposed.length === 5 && proposed.every(valid);
    const tests = (formatOK ? proposed : []).map((input) => {
      const expected = run(original, input);
      const differences = [];
      for (const { name, variant } of mutants) {
        const observed = run(variant, input);
        if (!isDeepStrictEqual(observed, expected)) differences.push({ name, observed });
      }
      return { input, expected, differences };
    });
    const detected = new Set(tests.flatMap((t) => t.differences.map((d) => d.name)));
    const missed = mutants.filter((m) => !detected.has(m.name)).map((m) => m.name);
    return { formatOK, found: detected.size, total: mutants.length, missed, tests };
  };
}
export const examples = (task) => suites[task].faults.map((f) => f[3]);

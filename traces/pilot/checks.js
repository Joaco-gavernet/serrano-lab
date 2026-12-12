// Each row contains the check name, function arguments and exact expected result.
// These examples are held out of all agent prompts.
const first = { sku: 'ANP', quantity: 2 };
const second = { sku: 'CAJ', quantity: 1 };
const shipped = {
  items: [first, second],
  delivery: 'ship',
  expectedTotal: 55080,
  payment: 'approved',
  postalCode: '1900',
  coupon: 'MAYOR10',
};
const pickup = { items: [first], delivery: 'pickup', expectedTotal: 43000, payment: 'approved' };
const retry = (change) => [shipped, { ...shipped, ...change }];
const products = [
  'pistacho natural pelado',
  'granola golden',
  'granola golden',
  'granola power',
  'barra power',
  'almendra guara',
  'almendra carmel',
];
export const checks = {
  'cart-identity': [
    ['same order', retry({}), true],
    ['reversed items', retry({ items: [second, first] }), true],
    [
      'object key order',
      [
        shipped,
        {
          coupon: 'MAYOR10',
          postalCode: '1900',
          delivery: 'ship',
          payment: 'approved',
          expectedTotal: 55080,
          items: [{ quantity: 2, sku: 'ANP' }, second],
        },
      ],
      true,
    ],
    ['pickup without options', [pickup, { ...pickup }], true],
    ['one line removed', retry({ items: [second] }), false],
    ['changed quantity', retry({ items: [second, { ...first, quantity: 1 }] }), false],
    ['different item', retry({ items: [{ ...second, sku: 'ACA' }, first] }), false],
    ['different postal code', retry({ postalCode: '1901' }), false],
    [
      'changed coupon',
      [shipped, Object.fromEntries(Object.entries(shipped).filter(([key]) => key !== 'coupon'))],
      false,
    ],
    ['different confirmed total', retry({ expectedTotal: 55081 }), false],
    ['different payment', retry({ payment: 'timeout' }), false],
    ['different delivery', [pickup, { ...pickup, delivery: 'ship', postalCode: '1900' }], false],
  ],
  'delivery-saving': [
    ['add the bar', [48900, false, [1450]], 1450],
    ['cheapest sufficient pack', [48900, false, [3200, 1450, 700]], 1450],
    ['no qualifying addition', [18200, false, [1450, 5300, 38900]], null],
    ['already free', [50000, false, [1450]], null],
    ['no candidates', [48900, false, []], null],
    ['zero saving', [46500, false, [3500]], null],
    ['saves one peso', [46501, false, [3499]], 3499],
    ['exact free threshold', [48000, false, [2000]], 2000],
    ['coupon restores a fee', [55300, true, [1450]], 1450],
    ['coupon boundary below', [54000, true, [1554]], null],
    ['coupon boundary exact', [54000, true, [1555]], 1555],
    ['coupon makes a larger pack worthwhile', [52000, true, [3555]], 3555],
  ],
  'name-correction': [
    ['substitution', ['pistachx', products], 'pistacho natural pelado'],
    ['missing letter', ['pistcho', products], 'pistacho natural pelado'],
    ['extra letter', ['pisstacho', products], 'pistacho natural pelado'],
    ['swapped letters', ['pistahco', products], 'pistacho natural pelado'],
    ['swap at start', ['ipstacho', products], 'pistacho natural pelado'],
    ['word within name', ['peado', products], 'pistacho natural pelado'],
    ['multiple sizes', ['goldn', products], 'granola golden'],
    ['ambiguous word', ['almndra', products], null],
    ['exact overrides suggestion', ['pasas', ['pases', 'pasas rubias']], null],
    ['two edits', ['pistaaxho', products], null],
    ['unrelated word', ['harina', products], null],
    ['empty catalog', ['pistahco', []], null],
  ],
};
export const entry = {
  'cart-identity': 'sameOrder',
  'delivery-saving': 'offer',
  'name-correction': 'correct',
};

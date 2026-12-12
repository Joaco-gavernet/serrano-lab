// Original screen-print style illustrations for the different ingredients.
const inks = {
  almond: ['#edc28c', '#ac512c', '#74351e'],
  pistachio: ['#d8e2a7', '#97a237', '#405531'],
  cashew: ['#efd49e', '#fbe4ae', '#b47136'],
  walnut: ['#eebca1', '#b96235', '#663420'],
  tropical: ['#f7d591', '#e88738', '#ac4423'],
  power: ['#d9d8b3', '#9f5427', '#593518'],
  golden: ['#f6dda4', '#be783a', '#744026'],
  bar: ['#ecc2b5', '#a55334', '#622d22'],
  mix: ['#ded6af', '#a9712f', '#714134'],
  nuts: ['#c4d2b6', '#b96338', '#713c24'],
  raisin: ['#e4c2c9', '#633c55', '#462439'],
  sultana: ['#f2dd9a', '#d28c26', '#92512c'],
  fig: ['#f3c79a', '#d89851', '#89512c'],
  blackfig: ['#d9bccc', '#643756', '#412739'],
  plum: ['#c7c6d9', '#553453', '#321e3c'],
  date: ['#e3b7a0', '#98442b', '#5b2e1d'],
  tomato: ['#fac2a7', '#c74425', '#802723'],
  mushroom: ['#dbd4bb', '#b08966', '#65432c'],
};
function piece(type, x, y, rotate, scale) {
  const [, fill, ink] = inks[type];
  const shapes = {
    almond:
      '<path d="M-4-40C-40-9-25 40 0 40C29 39 33-8-4-40Z"/><path fill="none" d="M-5-23Q-17 3-9 24M1-31Q13-5 6 28M15-5L14 9M-1 1v16"/>',
    pistachio:
      '<path d="M-15-31Q15-52 23-12Q27 3 14 28Q-3 45-18 23Q-31-12-15-31Z"/><path fill="#c2c94c" d="M-7-28Q19-19 12 14Q4 42-8 17Q-21-11-7-28Z"/><path fill="none" d="M-15-13Q-13 16-2 27M0-22Q10-7 3 12"/><path fill="#85404a" d="M-22-7Q-28-39-2-36L8-32Q-12-19-22-7"/>',
    cashew:
      '<path d="M-28-22C-7-52 41-20 32 16C29 38 3 46-5 30C-13 14 10 12 4-1C-4-13-20 9-29-5Q-35-12-28-22Z"/><path fill="none" d="M-17-19Q12-33 20-4Q25 12 10 24"/>',
    walnut:
      '<path d="M0-27Q13-43 20-28Q35-31 31-15Q46-6 32 7Q37 24 22 24Q13 42 0 29Q-15 39-22 23Q-38 25-32 7Q-46-6-31-16Q-35-31-17-27Q-10-38 0-27Z"/><path fill="none" stroke-width="3" d="M1-26Q-6-6 0 28M-22-17Q-11-19-11-9L-22-4M-27 8Q-8 0-13 20M17-24Q7-17 12-10L24-15M25-1Q8-3 12 10L20 16M12 10L8 22"/>',
    mushroom:
      '<path d="M-10-1Q-1 5-16 33Q4 40 13 31L7-1Z" fill="#f5d7ab"/><path d="M-37 4C-31-46 31-45 37 4Q0 18-37 4Z"/><path fill="none" d="M-24-7Q-14-26 4-24M-6 17L-8 26"/>',
    fig: '<path d="M-4-36C-4-12-31-8-29 15C-24 44 28 38 29 13C28-8 5-17 5-36Z"/><path fill="#d06a51" d="M0-13C-49 38 50 39 0-13Z"/><path stroke="#ffdc95" stroke-width="4" d="M-10 11v1M3 17v1M1 3v1M11 10v1M-4 20v1"/>',
    tomato:
      '<path d="M-26-18Q-20-38-4-27Q17-36 26-15Q43 1 26 18Q11 40-9 27Q-31 29-30 6Q-41-8-26-18Z"/><path d="M0 0L-13-18M0 0L20-7M0 0L-10 18"/><path stroke="#f5be77" stroke-width="4" d="M-17-2l2 4M1-14l-1 3M11 11l2-4"/>',
  };
  const shape =
    shapes[type === 'blackfig' ? 'fig' : type] ??
    '<path d="M-14-28Q2-38 14-26L22-9Q16 34 0 33Q-23 36-21-6Z"/><path fill="none" d="M-10-21Q-19 3-9 15M2-15Q14-3 3 25M14-7L12 6"/>';
  return (
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    rotate +
    ') scale(' +
    scale +
    ')" fill="' +
    fill +
    '" stroke="' +
    ink +
    '" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.9">' +
    shape +
    '</g>'
  );
}

export function illustration(type) {
  const [paper] = inks[type];
  const blend = {
    mix: ['walnut', 'almond', 'raisin', 'cashew'],
    nuts: ['cashew', 'walnut', 'almond'],
    tropical: ['sultana', 'blackfig', 'fig', 'raisin'],
    golden: ['sultana', 'walnut', 'almond'],
    power: ['almond', 'raisin', 'cashew', 'pistachio'],
    bar: ['almond', 'raisin', 'cashew'],
  }[type];
  const spots = [
    [90, 104, -49, 1.05],
    [149, 72, 24, 1.12],
    [206, 105, 53, 0.96],
    [147, 133, -31, 1.06],
    [53, 57, 24, 0.49],
    [240, 57, -38, 0.53],
    [214, 160, 72, 0.42],
    [74, 161, 45, 0.4],
  ];
  let content;
  if (blend) {
    content =
      '<ellipse cx="150" cy="109" rx="97" ry="83" fill="#fff8e5" stroke="#553c26" stroke-width="2"/><ellipse cx="150" cy="106" rx="86" ry="72" fill="#805138"/>';
    for (let n = 0; n < 43; n++) {
      const r = Math.sqrt(42 - n) * 12,
        a = n * 2.4;
      content += piece(
        blend[n % blend.length],
        150 + r * Math.cos(a),
        106 + r * 0.81 * Math.sin(a),
        n * 131,
        0.46,
      );
    }
    if (type === 'bar')
      content =
        '<g transform="rotate(-25 150 105)"><rect x="48" y="66" rx="7" width="204" height="78" fill="#ac6430" stroke="#53341f" stroke-width="3"/>' +
        Array.from({ length: 24 }, (_, i) =>
          piece(blend[i % 3], 65 + (i % 8) * 24, 81 + Math.floor(i / 8) * 24, 137 * i, 0.38),
        ).join('') +
        '<path d="M104 62h88v86h-88z" fill="#fff6da" stroke="#53341f"/><text x="148" y="111" text-anchor="middle" font-size="18" font-family="Georgia" font-weight="bold" fill="#853927">Power</text></g>';
  } else content = spots.map((p) => piece(type, ...p)).join('');
  return (
    '<svg aria-hidden="true" viewBox="0 0 300 210" style="background:' +
    paper +
    '"><ellipse cx="150" cy="162" rx="100" ry="15" fill="#4c3016" opacity=".09"/>' +
    content +
    '</svg>'
  );
}

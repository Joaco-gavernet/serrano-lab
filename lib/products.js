// Prices, availability and unspecified bulk units are for the shop simulation.
const highlights = 'https://www.instagram.com/stories/highlights/17886646734683407/';
const post = (id) => 'https://www.instagram.com/serranomayorista/p/' + id + '/';
const almonds = 'https://www.instagram.com/serranomayorista/reel/Df0YmX2Kp4T/';
const dried = post('DefsfRAlDkn');
const nuts = 'Frutos secos',
  fruit = 'Desecados',
  mix = 'Mixes',
  own = 'Granolas y barras';

export const products = [
  ['PIS', 'Pistacho natural pelado', nuts, 'pistachio', 38900, 18, post('DdXZ3pgOExD')],
  ['ANP', 'Almendra Non Pareil', nuts, 'almond', 21500, 52, almonds],
  ['NXL', 'Nuez Chandler Mariposa XL', nuts, 'walnut', 19700, 22, highlights],
  ['CAJ', 'Castañas de cajú', nuts, 'cashew', 18200, 31, post('DgH-mhkByxs')],
  ['MTR', 'Mix Tropical', mix, 'tropical', 11300, 25, post('DdpcPEvEWil')],
  ['GPO', 'Granola Power', own, 'power', 7100, 32, post('DdsA_mNAQr1'), '500 g'],
  ['G05', 'Granola Golden', own, 'golden', 5300, 43, post('DdxKnp2jG2f'), '500 g'],
  ['BPO', 'Barra Power', own, 'bar', 1450, 100, post('Ddul4GYjeBG'), '50 g'],
  ['AGU', 'Almendra Guara', nuts, 'almond', 17600, 20, almonds],
  ['ACA', 'Almendra Carmel', nuts, 'almond', 18000, 2, almonds],
  ['ADA', 'Almendra con daño', nuts, 'almond', 12200, 0, almonds],
  ['NEL', 'Nuez Mariposa Extra Light', nuts, 'walnut', 20200, 17, post('DdckMVfjQN8')],
  ['MFS', 'Mix de Frutos Secos Serrano', mix, 'mix', 17500, 46, post('DdfJEBWCPxM')],
  ['MSP', 'Mix de Frutos Secos sin pasas', mix, 'nuts', 19900, 21, post('Ddm3YBoDSJ8')],
  ['G10', 'Granola Golden', own, 'golden', 10000, 17, post('DdxKnp2jG2f'), '1 kg'],
  ['PJU', 'Pasas Jumbo', fruit, 'raisin', 9300, 30, dried],
  ['PRU', 'Pasas rubias', fruit, 'sultana', 8900, 28, dried],
  ['HTU', 'Higos turcos', fruit, 'fig', 16400, 19, highlights],
  ['HNE', 'Higos negros', fruit, 'blackfig', 15400, 11, highlights],
  ['CBO', 'Ciruelas Bombón', fruit, 'plum', 12400, 27, highlights],
  ['CPR', 'Ciruelas Presidente', fruit, 'plum', 10500, 30, highlights],
  ['DAT', 'Dátiles', fruit, 'date', 14300, 16, highlights],
  ['TSE', 'Tomates secos', fruit, 'tomato', 13800, 40, dried],
  ['HSE', 'Hongos secos', fruit, 'mushroom', 36200, 14, dried],
].map(([sku, name, category, art, price, stock, source, unit = 'Granel · 1 kg']) => ({
  sku,
  name,
  category,
  art,
  price,
  stock,
  source,
  unit,
}));

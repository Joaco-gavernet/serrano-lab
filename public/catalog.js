function normalizeSearch(text) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}

export function selectProducts(
  products,
  { query = '', category = '', available = false, sort = 'default' } = {},
) {
  const words = normalizeSearch(query).trim().match(/\S+/g) ?? [];
  const selected = products.filter((product) => {
    if (category && product.category !== category) return false;
    if (available && !(product.stock > 0)) return false;
    if (!words.length) return true;

    const searchable = normalizeSearch(`${product.name} ${product.category}`);
    return words.every((word) => searchable.includes(word));
  });

  switch (sort) {
    case 'price-asc':
      return selected.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return selected.sort((a, b) => b.price - a.price);
    case 'name':
      return selected.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    default:
      return selected;
  }
}

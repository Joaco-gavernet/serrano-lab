export function offer(subtotal, coupon, prices) {
  const discounted = amount =>
    coupon ? amount - Math.floor(amount / 10) : amount;

  const goodsTotal = discounted(subtotal);
  if (goodsTotal >= 50000) return null;

  const currentTotal = goodsTotal + 3500;
  let cheapest = null;

  for (const price of prices) {
    const newTotal = discounted(subtotal + price);
    if (
      newTotal >= 50000 &&
      newTotal < currentTotal &&
      (cheapest === null || price < cheapest)
    ) {
      cheapest = price;
    }
  }

  return cheapest;
}

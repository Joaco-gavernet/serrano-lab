export function offer(subtotal, coupon, prices) {
  const freeDeliveryMinimum = 50000;
  const deliveryFee = 3500;
  const discounted = (amount) =>
    coupon ? amount - Math.floor(amount / 10) : amount;

  const currentGoodsTotal = discounted(subtotal);
  if (currentGoodsTotal >= freeDeliveryMinimum) {
    return null;
  }

  const currentTotal = currentGoodsTotal + deliveryFee;
  let cheapest = null;

  for (const price of prices) {
    const goodsTotal = discounted(subtotal + price);
    if (
      goodsTotal >= freeDeliveryMinimum &&
      goodsTotal < currentTotal &&
      (cheapest === null || price < cheapest)
    ) {
      cheapest = price;
    }
  }

  return cheapest;
}

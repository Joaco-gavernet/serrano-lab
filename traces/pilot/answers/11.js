export function offer(subtotal, coupon, prices) {
  const freeDeliveryMinimum = 50000;
  const deliveryFee = 3500;
  const afterDiscount = amount => amount - (coupon ? Math.floor(amount / 10) : 0);

  const currentGoodsTotal = afterDiscount(subtotal);
  if (currentGoodsTotal >= freeDeliveryMinimum) return null;

  const currentOrderTotal = currentGoodsTotal + deliveryFee;
  let cheapest = null;

  for (const price of prices) {
    const newGoodsTotal = afterDiscount(subtotal + price);
    if (
      newGoodsTotal >= freeDeliveryMinimum &&
      newGoodsTotal < currentOrderTotal &&
      (cheapest === null || price < cheapest)
    ) {
      cheapest = price;
    }
  }

  return cheapest;
}

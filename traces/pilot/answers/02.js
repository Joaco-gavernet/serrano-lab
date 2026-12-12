export function offer(subtotal, coupon, prices) {
  const discounted = amount => amount - (coupon ? Math.floor(amount / 10) : 0);
  const current = discounted(subtotal);

  if (current >= 50000) return null;

  const deliveryTotal = current + 3500;
  let cheapest = null;

  for (const price of prices) {
    const total = discounted(subtotal + price);
    if (total >= 50000 && total < deliveryTotal && (cheapest === null || price < cheapest)) {
      cheapest = price;
    }
  }

  return cheapest;
}

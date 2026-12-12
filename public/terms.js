export const MINIMUM_SUBTOTAL = 10000;
export const FREE_SHIPPING_SUBTOTAL = 50000;
export const SHIPPING_COST = 3500;
export const discountFor = (subtotal, coupon) => (coupon === 'MAYOR10' ? Math.floor(subtotal / 10) : 0);

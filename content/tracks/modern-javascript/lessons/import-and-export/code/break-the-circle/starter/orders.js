import { formatPrice } from "./prices.js";

export const CURRENCY = "€";
export const LOAF_CENTS = 350;

export function describeOrder(loaves) {
  return `${loaves} loaves: ${formatPrice(loaves * LOAF_CENTS)}`;
}

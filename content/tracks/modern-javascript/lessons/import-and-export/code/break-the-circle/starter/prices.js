import { CURRENCY } from "./orders.js";

export function formatPrice(cents) {
  return `${CURRENCY}${(cents / 100).toFixed(2)}`;
}

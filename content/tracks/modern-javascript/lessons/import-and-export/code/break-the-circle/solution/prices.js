import { CURRENCY } from "./settings.js";

export function formatPrice(cents) {
  return `${CURRENCY}${(cents / 100).toFixed(2)}`;
}

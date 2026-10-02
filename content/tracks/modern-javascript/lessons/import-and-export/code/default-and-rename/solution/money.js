export const label = "Price";

export default function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

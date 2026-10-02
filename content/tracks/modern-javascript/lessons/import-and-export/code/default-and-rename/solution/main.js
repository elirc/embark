import formatPrice, { label } from "./money.js";
import { label as itemLabel, name } from "./item.js";

console.log(`${itemLabel}: ${name}`);
console.log(`${label}: ${formatPrice(2499)}`);

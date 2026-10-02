// Two groups: the label between [ ] and the address between ( ).
const LINK = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
console.log("Map: [north path](https://example.com/north)".replace(LINK, "$1 -> $2"));
console.log("[bad](ftp://example.com/x)".replace(LINK, "$1 -> $2"));

// split keeps the separators when the pattern has a capture group.
const parts = "keep {this} safe, but {that} too".split(/(\{[^}]+\})/);
console.log(parts);

const shouted = parts
  .map((part, index) => (index % 2 === 1 ? part.slice(1, -1) : part.toUpperCase()))
  .join("");
console.log(shouted);

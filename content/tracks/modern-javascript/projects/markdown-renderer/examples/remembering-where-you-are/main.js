// A shopping note: "* " lines belong to the shop above them; lines between
// two "~~~" lines are a private note kept exactly as written.
const text = "Market\n* apples\n* cheese\n~~~\nbring  bags\n* not an item\n~~~\nBakery\n* bread";

const shops = [];
let current = null;

for (const line of text.split("\n")) {
  if (current?.type === "note") {
    if (line === "~~~") {
      current = null;
    } else {
      current.lines.push(line);
    }
    continue;
  }
  if (line === "~~~") {
    current = { type: "note", lines: [] };
    shops.push(current);
  } else if (line.startsWith("* ") && current?.type === "shop") {
    current.items.push(line.slice(2));
  } else {
    current = { type: "shop", name: line, items: [] };
    shops.push(current);
  }
}

console.log(JSON.stringify(shops));
console.log(shops[0] === shops.find((shop) => shop.name === "Market"));

// A packing note: "[x]" means packed, "[ ]" means not yet.
const note = "[x] Tent\n[ ] Stove\n\n[x]Lamp\n[ ]   Spare socks";

const ITEM = /^\[( |x)\]\s+(.+)$/;
const items = [];

for (const line of note.split(/\r?\n/)) {
  const match = line.match(ITEM);
  if (match === null) {
    console.log("skipped:", JSON.stringify(line));
    continue;
  }
  items.push({ packed: match[1] === "x", name: match[2].trim() });
}

console.log(items);
console.log("#".repeat(3).length, /^#{1,6}\s/.test("### Notes"), /^#{1,6}\s/.test("#notes"));

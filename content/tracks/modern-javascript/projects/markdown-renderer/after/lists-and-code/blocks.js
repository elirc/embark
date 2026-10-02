// blocks.js: splits Markdown text into blocks such as headings and paragraphs.

const HEADING = /^(#{1,6})\s+(.+)$/;
const LIST_ITEM = /^-\s+(.+)$/;
const FENCE = /^```/;

export function parseBlocks(source) {
  const blocks = [];
  let current = null;

  for (const line of source.split(/\r?\n/)) {
    if (current?.type === "code") {
      if (FENCE.test(line)) {
        current = null;
      } else {
        current.lines.push(line);
      }
      continue;
    }

    const heading = line.match(HEADING);
    const item = line.match(LIST_ITEM);

    if (FENCE.test(line)) {
      current = { type: "code", lines: [] };
      blocks.push(current);
    } else if (line.trim() === "") {
      current = null;
    } else if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
      current = null;
    } else if (item) {
      if (current?.type === "list") {
        current.items.push(item[1].trim());
      } else {
        current = { type: "list", items: [item[1].trim()] };
        blocks.push(current);
      }
    } else if (current?.type === "paragraph") {
      current.text = `${current.text} ${line.trim()}`;
    } else {
      current = { type: "paragraph", text: line.trim() };
      blocks.push(current);
    }
  }
  return blocks;
}

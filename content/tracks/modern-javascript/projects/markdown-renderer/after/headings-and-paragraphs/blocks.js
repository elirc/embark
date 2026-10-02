// blocks.js: splits Markdown text into blocks such as headings and paragraphs.

const HEADING = /^(#{1,6})\s+(.+)$/;

export function parseBlocks(source) {
  const blocks = [];
  let current = null;

  for (const line of source.split(/\r?\n/)) {
    const heading = line.match(HEADING);

    if (line.trim() === "") {
      current = null;
    } else if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
      current = null;
    } else if (current?.type === "paragraph") {
      current.text = `${current.text} ${line.trim()}`;
    } else {
      current = { type: "paragraph", text: line.trim() };
      blocks.push(current);
    }
  }
  return blocks;
}

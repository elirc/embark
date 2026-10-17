/** Small display helpers shared by the Studio and the practice bank. */

const pluralRules = new Intl.PluralRules("en-US");

/** "1 mode", "3 modes": the count with the right noun form. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count.toLocaleString("en-US")} ${pluralRules.select(count) === "one" ? singular : pluralForm}`;
}

/** Parse a local YYYY-MM-DD key as a local calendar date (never shifted by a UTC offset). */
function fromDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

// Fixed English names rather than Intl, so the server and every browser print the same text
// (ICU versions disagree on details such as "Sep" versus "Sept").
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Fri 16 Oct" from "2026-10-16"; anything unparseable is returned unchanged. */
export function formatDayKey(key: string): string {
  const date = fromDateKey(key);
  return date ? `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}` : key;
}

/** "12 Oct" from "2026-10-12". */
export function formatShortDayKey(key: string): string {
  const date = fromDateKey(key);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()]}` : key;
}

/** "Oct" from "2026-10-12". */
export function formatMonthKey(key: string): string {
  const date = fromDateKey(key);
  return date ? MONTHS[date.getMonth()]! : key;
}

/** Turn a tag slug such as "sliding-window" into "sliding window"; known acronyms stay upper case. */
const TAG_WORDS: Record<string, string> = {
  dom: "DOM",
  json: "JSON",
  url: "URL",
  urls: "URLs",
  api: "API",
  apis: "APIs",
  html: "HTML",
  css: "CSS",
  csv: "CSV",
  http: "HTTP",
  regexp: "RegExp",
  io: "I/O",
  id: "ID",
  ids: "IDs",
};
const TAG_LABELS: Record<string, string> = { "min-max": "min/max", "two-sum": "two-sum" };
export function tagLabel(tag: string): string {
  return (
    TAG_LABELS[tag] ??
    tag
      .split(/[-_]+/)
      .filter(Boolean)
      .map((word) => TAG_WORDS[word.toLowerCase()] ?? word)
      .join(" ")
  );
}

/**
 * hoist/card: render a plain object as a styled card (SPEC 4, string and object lessons).
 *
 * - The heading is `title` (or else `name`). `image` is shown when it is a `data:image/...` URL.
 * - Every other own property becomes a row: the key turned into words ("prepTime" -> "Prep
 *   time") and the value as text (arrays joined with ", ", booleans "yes"/"no", objects as JSON).
 * - dom mode: cards are appended to the page body. canvas mode: to the overlay above the canvas.
 *   console mode: the call is only recorded.
 * - `render` returns the card element (or null in console mode). `clear()` removes every card.
 * - The heading and values use `white-space: pre-wrap`, so leading spaces and line breaks in a
 *   value show on the card (trimming has a visible effect). The recorded call is unchanged.
 */
import { describeValue, helperEnv } from "./env";
import { recorder } from "./record";

export interface CardModel {
  title?: string;
  image?: string;
  fields: [label: string, text: string][];
}

export interface CardApi {
  render(data: Record<string, unknown>, options?: { accent?: string }): HTMLElement | null;
  clear(): void;
}

/** "prepTime" -> "Prep time", "total_cost" -> "Total cost". */
export function labelFor(key: string): string {
  const words = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function textFor(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.map((v) => textFor(v)).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

export function cardModel(data: unknown): CardModel {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new TypeError(
      `render(object) needs an object, like render({ title: "Pancakes", serves: 4 }). It got ${describeValue(data)}.`,
    );
  }
  const obj = data as Record<string, unknown>;
  const titleKey = "title" in obj ? "title" : "name" in obj ? "name" : undefined;
  const model: CardModel = { fields: [] };
  if (titleKey) model.title = textFor(obj[titleKey]);
  if (typeof obj.image === "string" && /^data:image\//i.test(obj.image)) model.image = obj.image;
  for (const [key, value] of Object.entries(obj)) {
    if (key === titleKey || key === "image") continue;
    model.fields.push([labelFor(key), textFor(value)]);
  }
  return model;
}

function container(doc: Document): HTMLElement {
  const env = helperEnv();
  if (env.mode === "canvas") {
    const overlay = doc.getElementById("hoist-overlay");
    if (overlay) return overlay;
  }
  return doc.body;
}

export function createCard(): CardApi {
  const rec = recorder("hoist/card");
  const cards: HTMLElement[] = [];

  return {
    render(data, options) {
      const model = cardModel(data);
      rec("render", options === undefined ? [data] : [data, options]);
      const doc = helperEnv().document;
      if (!doc) return null;
      const accent = typeof options?.accent === "string" ? options.accent : "#c88a00";
      const card = doc.createElement("article");
      card.className = "hoist-card";
      card.style.cssText = [
        "box-sizing:border-box",
        "max-width:320px",
        "margin:12px",
        "padding:14px 16px",
        "border-radius:8px",
        "background:#fffdf8",
        "color:#1d2433",
        "font:14px/1.45 system-ui, sans-serif",
        "box-shadow:0 1px 3px rgba(0,0,0,0.18)",
        `border-top:4px solid ${accent}`,
      ].join(";");
      if (model.image) {
        const img = doc.createElement("img");
        img.src = model.image;
        img.alt = model.title ?? "";
        img.style.cssText = "display:block;max-width:100%;border-radius:4px;margin-bottom:8px";
        card.appendChild(img);
      }
      if (model.title !== undefined) {
        const h = doc.createElement("h2");
        h.textContent = model.title;
        h.style.cssText = "margin:0 0 8px;font-size:18px;line-height:1.25;white-space:pre-wrap";
        card.appendChild(h);
      }
      if (model.fields.length > 0) {
        const dl = doc.createElement("dl");
        dl.style.cssText = "display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0";
        for (const [label, text] of model.fields) {
          const dt = doc.createElement("dt");
          dt.textContent = label;
          dt.style.cssText = "font-weight:600;color:#4a5468";
          const dd = doc.createElement("dd");
          dd.textContent = text;
          dd.style.cssText = "margin:0;overflow-wrap:anywhere;white-space:pre-wrap";
          dl.append(dt, dd);
        }
        card.appendChild(dl);
      }
      container(doc).appendChild(card);
      cards.push(card);
      return card;
    },
    clear() {
      rec("clear", []);
      for (const card of cards.splice(0)) card.remove();
    },
  };
}

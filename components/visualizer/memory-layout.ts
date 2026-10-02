/**
 * Deterministic layout for the memory view (SPEC 5.11): variables on the left, heap objects as
 * boxes in columns by distance from the variables, arrows for every reference. Two variables
 * that share an object get two arrows to one box. Pure, so it is unit-tested.
 */
import { formatValue, type HeapLookup } from "@/lib/tracer/replay";
import type { HeapObject, TraceValue } from "@/lib/tracer/types";

export const MEMORY = {
  pad: 8,
  varWidth: 132,
  rowHeight: 22,
  boxWidth: 184,
  headerHeight: 24,
  columnGap: 56,
  boxGap: 16,
  maxRows: 8,
  maxBoxes: 24,
} as const;

export interface MemoryVar {
  scope: string;
  name: string;
  value: TraceValue;
}

export interface VarSlot extends MemoryVar {
  x: number;
  y: number;
  /** Heap id this variable points at (drawn as an arrow). */
  target?: number;
}

export interface BoxRow {
  label: string;
  /** Value text; empty when the value is drawn as an arrow. */
  text: string;
  target?: number;
  y: number;
}

export interface MemoryBox {
  id: number;
  object: HeapObject;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  column: number;
  rows: BoxRow[];
  /** Changed at this step (pulse once). */
  mutated: boolean;
}

export interface MemoryArrow {
  key: string;
  /** Variable name or `#id` of the box holding the reference. */
  from: string;
  to: number;
  path: string;
}

export interface MemoryLayout {
  width: number;
  height: number;
  vars: VarSlot[];
  boxes: MemoryBox[];
  arrows: MemoryArrow[];
  /** Objects left out beyond MEMORY.maxBoxes. */
  hidden: number;
}

const drawable = (object: HeapObject | undefined): object is HeapObject =>
  !!object && object.type !== "function" && object.type !== "class";

export function boxTitle(object: HeapObject): string {
  switch (object.type) {
    case "array":
      return `array (${object.size ?? object.items?.length ?? 0})`;
    case "map":
      return `Map (${object.size ?? 0})`;
    case "set":
      return `Set (${object.size ?? 0})`;
    default:
      return object.className ?? "object";
  }
}

function rowsOf(object: HeapObject): { label: string; value: TraceValue }[] {
  if (object.type === "array")
    return (object.items ?? []).map((value, i) => ({ label: String(i), value }));
  if (object.type === "set") return (object.items ?? []).map((value) => ({ label: "•", value }));
  return (object.entries ?? []).map((e) => ({ label: e.key, value: e.value }));
}

function curve(x1: number, y1: number, x2: number, y2: number): string {
  const bend = Math.max(30, Math.abs(x2 - x1) / 2);
  const c1 = x1 + bend;
  const c2 = x2 >= x1 ? x2 - bend : x2 + bend;
  return `M ${x1} ${y1} C ${c1} ${y1}, ${c2} ${y2}, ${x2} ${y2}`;
}

export function layoutMemory(
  vars: readonly MemoryVar[],
  lookup: HeapLookup,
  step: number,
): MemoryLayout {
  const M = MEMORY;
  const roots = vars.filter((v) => v.value.type === "ref" && drawable(lookup(v.value.id)));

  // Breadth-first: each object's column is its distance from the variables.
  const order: { id: number; column: number }[] = [];
  const column = new Map<number, number>();
  let hidden = 0;
  const queue: { id: number; column: number }[] = roots.map((v) => ({
    id: (v.value as { id: number }).id,
    column: 0,
  }));
  for (let i = 0; i < queue.length; i++) {
    const { id, column: col } = queue[i]!;
    if (column.has(id)) continue;
    const object = lookup(id);
    if (!drawable(object)) continue;
    if (order.length >= M.maxBoxes) {
      hidden++;
      column.set(id, -1);
      continue;
    }
    column.set(id, col);
    order.push({ id, column: col });
    for (const row of rowsOf(object)) {
      if (row.value.type === "ref") queue.push({ id: row.value.id, column: col + 1 });
    }
  }

  const columnX = (col: number) =>
    M.pad + M.varWidth + M.columnGap + col * (M.boxWidth + M.columnGap);
  const heights = new Map<number, number>();
  const boxes: MemoryBox[] = [];
  const byId = new Map<number, MemoryBox>();
  for (const { id, column: col } of order) {
    const object = lookup(id)!;
    const all = rowsOf(object);
    const shown = all.slice(0, M.maxRows);
    const total =
      object.type === "array" || object.type === "set" ? (object.size ?? all.length) : all.length;
    const extra = total > shown.length || object.truncated ? 1 : 0;
    const y = heights.get(col) ?? M.pad;
    const height = M.headerHeight + Math.max(1, shown.length + extra) * M.rowHeight;
    const rows: BoxRow[] = shown.map((row, i) => {
      const target =
        row.value.type === "ref" && (column.get(row.value.id) ?? -1) >= 0
          ? row.value.id
          : undefined;
      return {
        label: row.label,
        text: target !== undefined ? "" : formatValue(row.value, lookup, 0),
        ...(target !== undefined ? { target } : {}),
        y: y + M.headerHeight + i * M.rowHeight,
      };
    });
    if (extra) {
      rows.push({
        label: "…",
        text: `${Math.max(0, total - shown.length)} more`,
        y: y + M.headerHeight + shown.length * M.rowHeight,
      });
    } else if (shown.length === 0) {
      rows.push({ label: "", text: "(empty)", y: y + M.headerHeight });
    }
    const box: MemoryBox = {
      id,
      object,
      title: boxTitle(object),
      x: columnX(col),
      y,
      width: M.boxWidth,
      height,
      column: col,
      rows,
      mutated: object.mutatedAtStep === step && object.createdAtStep < step,
    };
    heights.set(col, y + height + M.boxGap);
    boxes.push(box);
    byId.set(id, box);
  }

  const slots: VarSlot[] = roots.map((v, i) => {
    const id = (v.value as { id: number }).id;
    return {
      ...v,
      x: M.pad,
      y: M.pad + i * (M.rowHeight + 6),
      ...(byId.has(id) ? { target: id } : {}),
    };
  });

  const arrows: MemoryArrow[] = [];
  const enter = (target: MemoryBox, fromX: number) =>
    target.x >= fromX
      ? { x: target.x, y: target.y + M.headerHeight / 2 }
      : { x: target.x + target.width, y: target.y + M.headerHeight / 2 };
  for (const slot of slots) {
    if (slot.target === undefined) continue;
    const target = byId.get(slot.target)!;
    const x1 = slot.x + M.varWidth;
    const y1 = slot.y + M.rowHeight / 2;
    const end = enter(target, x1);
    arrows.push({
      key: `var-${slot.scope}-${slot.name}`,
      from: slot.name,
      to: slot.target,
      path: curve(x1, y1, end.x, end.y),
    });
  }
  for (const box of boxes) {
    for (const [i, row] of box.rows.entries()) {
      if (row.target === undefined) continue;
      const target = byId.get(row.target)!;
      const x1 = box.x + box.width;
      const y1 = row.y + M.rowHeight / 2;
      const end = enter(target, x1);
      arrows.push({
        key: `box-${box.id}-${i}`,
        from: `#${box.id}`,
        to: row.target,
        path: curve(x1, y1, end.x, end.y),
      });
    }
  }

  const columns = Math.max(0, ...boxes.map((b) => b.column + 1));
  const width =
    M.pad +
    M.varWidth +
    (columns > 0 ? M.columnGap + columns * (M.boxWidth + M.columnGap) : 0) +
    M.pad;
  const height = Math.max(
    M.pad * 2 + slots.length * (M.rowHeight + 6),
    ...[...heights.values()].map((h) => h + M.pad),
    60,
  );
  return { width, height, vars: slots, boxes, arrows, hidden };
}

/** The memory picture in words, for screen readers. */
export function describeMemory(layout: MemoryLayout, lookup: HeapLookup): string[] {
  const lines: string[] = [];
  const firstOwner = new Map<number, string>();
  for (const slot of layout.vars) {
    if (slot.target === undefined) continue;
    const object = lookup(slot.target)!;
    const owner = firstOwner.get(slot.target);
    if (owner) {
      lines.push(`${slot.name} points to the same ${boxTitle(object).split(" ")[0]} as ${owner}.`);
    } else {
      firstOwner.set(slot.target, slot.name);
      lines.push(
        `${slot.name} points to ${boxTitle(object)} #${slot.target}: ${formatValue({ type: "ref", id: slot.target }, lookup, 1)}.`,
      );
    }
  }
  for (const box of layout.boxes) {
    for (const row of box.rows) {
      if (row.target !== undefined)
        lines.push(
          `In ${box.title} #${box.id}, ${row.label} points to ${boxTitle(lookup(row.target)!)} #${row.target}.`,
        );
    }
    if (box.mutated) lines.push(`${box.title} #${box.id} changed at this step.`);
  }
  if (layout.hidden > 0) lines.push(`${layout.hidden} more objects are not drawn.`);
  return lines;
}

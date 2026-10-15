import { cases, type VariantSpec } from "./types";

type Entry<T> = [string, T];
type Solver<T> = (input: T, n: number) => unknown;
type Definition<T> = {
  id: string;
  statement: (n: number) => string;
  explanation: string;
  hint: string;
  reference: Solver<T>;
  alternative: Solver<T>;
  wrong: Solver<T>;
  referenceCode?: (n: number) => string;
  alternativeCode?: (n: number) => string;
  wrongCode?: (n: number) => string;
  inputs: (n: number) => Entry<T>[];
};

const definitions: Array<{ id: string; build: (n: number) => VariantSpec }> = [];
const standalone = (code: string) => code.replace(/__name\([A-Za-z_$][\w$]*,\s*"[^"]*"\);?/g, "");

/** Only the selected variant's seven or more inputs and expected values are built. */
function add<T>(definition: Definition<T>) {
  definitions.push({
    id: definition.id,
    build: (n) => ({
      parameter: "input",
      statement: definition.statement(n),
      explanation: definition.explanation,
      hint: definition.hint,
      body: standalone(
        definition.referenceCode?.(n) ??
          `return (${definition.reference.toString()})(input, ${n});`,
      ),
      alternative: standalone(
        definition.alternativeCode?.(n) ??
          `return (${definition.alternative.toString()})(input, ${n});`,
      ),
      wrong: standalone(
        definition.wrongCode?.(n) ?? `return (${definition.wrong.toString()})(input, ${n});`,
      ),
      tests: cases(definition.inputs(n), (input) => definition.alternative(input, n)),
    }),
  });
}

type StackEvent = { op: "push"; value: number } | { op: "pop" };
const push = (value: number): StackEvent => ({ op: "push", value });
const pop = (): StackEvent => ({ op: "pop" });
function stackInputs(n: number): Entry<StackEvent[]>[] {
  return [
    [
      "capacity boundary and a pop",
      [...Array.from({ length: n + 1 }, (_, i) => push(i + 1)), pop()],
    ],
    ["alternating work", [push(n), push(n + 1), pop(), push(n - 1), pop()]],
    ["overflow causes later underflow", [push(n), push(n + 1), pop(), pop()]],
    ["empty log", []],
    ["pop an empty stack", [pop(), push(n), pop(), pop()]],
    ["exact threshold", [push(n - 1), push(n), push(n + 1)]],
    ["repeated values", [push(n), push(n), pop(), push(n)]],
    [
      "overflow before later push",
      [...Array.from({ length: n }, () => push(n + 1)), push(n - 1), pop(), push(n)],
    ],
    ["all removals", [pop(), pop(), pop()]],
  ];
}

// Every stack task has a capacity of n pushes. A full stack ignores a push,
// while popping an empty stack is recorded as an underflow.
type StackStep = {
  depth: number;
  top: number | null;
  popped: number | null;
  underflow: boolean;
  values: number[];
};
function stackTrace(events: StackEvent[], n: number): StackStep[] {
  const stack: number[] = [];
  const steps: StackStep[] = [];
  for (const event of events) {
    let popped: number | null = null;
    let underflow = false;
    if (event.op === "push") {
      if (stack.length < n) stack.push(event.value);
    } else if (stack.length) popped = stack.pop()!;
    else underflow = true;
    steps.push({
      depth: stack.length,
      top: stack.at(-1) ?? null,
      popped,
      underflow,
      values: [...stack],
    });
  }
  return steps;
}
function stackTraceAlternate(events: StackEvent[], n: number): StackStep[] {
  return events.reduce<StackStep[]>((history, event) => {
    const prior = history.at(-1)?.values ?? [];
    const pushed = event.op === "push" && prior.length < n;
    const removed = event.op === "pop" && prior.length > 0;
    const values = pushed ? [...prior, event.value] : removed ? prior.slice(0, -1) : [...prior];
    history.push({
      depth: values.length,
      top: values.length ? values[values.length - 1]! : null,
      popped: removed ? prior[prior.length - 1]! : null,
      underflow: event.op === "pop" && !removed,
      values,
    });
    return history;
  }, []);
}

function stackTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (steps: StackStep[], n: number) => unknown,
  alternative: (steps: StackStep[], n: number) => unknown,
  wrong: (steps: StackStep[], n: number) => unknown,
) {
  add<StackEvent[]>({
    id,
    statement: (n) =>
      `Input is an array of {op:"push",value:number} and {op:"pop"} events. Simulate a stack of capacity ${n}: ignore pushes when full; a pop on an empty stack is an underflow. ${objective} Return the documented empty result for an empty log.`,
    explanation,
    hint: "Trace the stack after each event. A full-stack push changes nothing, and a pop removes the most recent accepted value.",
    reference: (input, n) => reference(stackTrace(input, n), n),
    alternative: (input, n) => alternative(stackTraceAlternate(input, n), n),
    wrong: (input, n) => wrong(stackTrace(input, n), n),
    referenceCode: (n) =>
      `const stackTrace = ${stackTrace.toString()}; return (${reference.toString()})(stackTrace(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const stackTraceAlternate = ${stackTraceAlternate.toString()}; return (${alternative.toString()})(stackTraceAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const stackTrace = ${stackTrace.toString()}; return (${wrong.toString()})(stackTrace(input, ${n}), ${n});`,
    inputs: stackInputs,
  });
}

stackTask(
  "stack-final-values",
  "Return the final stack from bottom to top; empty returns [].",
  "A bounded stack retains accepted pushes until matching pops remove them.",
  (s) => s.at(-1)?.values ?? [],
  (s) => (s.length ? s[s.length - 1]!.values.slice() : []),
  (s) => s.find((x) => x.depth > 0)?.values ?? [],
);
stackTask(
  "stack-pop-history",
  "Return successfully popped values in pop order; empty returns [].",
  "A pop history omits underflows and ignored pushes.",
  (s) => s.flatMap((x) => (x.popped === null ? [] : [x.popped])),
  (s) =>
    s.reduce<number[]>((a, x) => {
      if (x.popped !== null) a.push(x.popped);
      return a;
    }, []),
  (s) => s.flatMap((x) => (x.top === null ? [] : [x.top])),
);
stackTask(
  "stack-underflow-indexes",
  "Return zero-based event indexes where a pop underflows; empty returns [].",
  "Underflow happens only when a pop sees an empty stack.",
  (s) => s.flatMap((x, i) => (x.underflow ? [i] : [])),
  (s) =>
    s.reduce<number[]>((a, x, i) => {
      if (x.underflow) a.push(i);
      return a;
    }, []),
  (s) => s.flatMap((x, i) => (x.depth === 0 ? [i] : [])),
);
stackTask(
  "stack-depth-trace",
  "Return the stack depth after every event; empty returns [].",
  "A depth trace records every event; only accepted pushes and successful pops change it.",
  (s) => s.map((x) => x.depth),
  (s) => {
    const a: number[] = [];
    for (const x of s) a.push(x.values.length);
    return a;
  },
  (s) => s.map((_, i) => i + 1),
);
stackTask(
  "stack-top-trace",
  "Return the top value after every event, using null for an empty stack; empty returns [].",
  "The top is the most recent accepted value still present.",
  (s) => s.map((x) => x.top),
  (s) => {
    const a: (number | null)[] = [];
    for (const x of s) a.push(x.values.at(-1) ?? null);
    return a;
  },
  (s) => s.map((_, i) => (i ? s[i - 1]!.top : null)),
);
stackTask(
  "stack-maximum-depth",
  "Return the greatest depth ever reached, or 0 for empty input.",
  "Peak depth can occur before the final state.",
  (s) => Math.max(0, ...s.map((x) => x.depth)),
  (s) => s.reduce((best, x) => (x.values.length > best ? x.values.length : best), 0),
  (s) => s.at(-1)?.depth ?? 0,
);
stackTask(
  "stack-threshold-survivors",
  "Return how many final stack values are at least the capacity number; empty returns 0.",
  "Only values still on the stack count toward the threshold.",
  (s, n) => (s.at(-1)?.values ?? []).filter((x) => x >= n).length,
  (s, n) =>
    (s.length ? s[s.length - 1]!.values : []).reduce((count, x) => count + (x >= n ? 1 : 0), 0),
  (s, n) => s.flatMap((x) => (x.popped === null ? [] : [x.popped])).filter((x) => x >= n).length,
);
stackTask(
  "stack-first-full-event",
  "Return the first zero-based event index at which the stack reaches capacity, or -1; empty returns -1.",
  "The first full moment may be followed by pops.",
  (s, n) => s.findIndex((x) => x.depth === n),
  (s, n) => {
    for (let i = 0; i < s.length; i++) if (s[i]!.values.length === n) return i;
    return -1;
  },
  (s, n) => s.findIndex((x) => x.depth >= n - 1),
);
stackTask(
  "stack-accepted-pushes",
  "Return the number of accepted pushes, including values later popped; empty returns 0.",
  "Depth increases exactly when a push is accepted.",
  (s) => s.reduce((count, x, i) => count + (x.depth > (s[i - 1]?.depth ?? 0) ? 1 : 0), 0),
  (s) => {
    let prior = 0,
      count = 0;
    for (const x of s) {
      if (x.values.length > prior) count++;
      prior = x.values.length;
    }
    return count;
  },
  (s) => s.filter((x) => x.depth > 0).length,
);
stackTask(
  "stack-cumulative-depth",
  "Return the sum of stack depths after all events; empty returns 0.",
  "Area under the depth trace measures total occupied slots over time.",
  (s) => s.reduce((sum, x) => sum + x.depth, 0),
  (s) => s.map((x) => x.values.length).reduce((a, b) => a + b, 0),
  (s) => s.at(-1)?.depth ?? 0,
);

type QueueEvent = { op: "enqueue"; value: number } | { op: "dequeue" };
const enqueue = (value: number): QueueEvent => ({ op: "enqueue", value });
const dequeue = (): QueueEvent => ({ op: "dequeue" });
function queueInputs(n: number): Entry<QueueEvent[]>[] {
  return [
    [
      "full queue and service",
      [...Array.from({ length: n + 1 }, (_, i) => enqueue(i + n)), dequeue()],
    ],
    ["first in first out", [enqueue(n), enqueue(n + 1), dequeue(), enqueue(n - 1), dequeue()]],
    ["overflow causes empty service", [enqueue(n), enqueue(n + 1), dequeue(), dequeue()]],
    ["empty log", []],
    ["empty service", [dequeue(), enqueue(n), dequeue(), dequeue()]],
    ["boundary values", [enqueue(n - 1), enqueue(n), enqueue(n + 1)]],
    [
      "overflow then service",
      [...Array.from({ length: n }, () => enqueue(n + 1)), enqueue(n - 1), dequeue(), enqueue(n)],
    ],
    ["repeated arrivals", [enqueue(n), enqueue(n), dequeue(), enqueue(n)]],
    ["service only", [dequeue(), dequeue()]],
  ];
}
type QueueStep = {
  values: number[];
  served: number | null;
  rejected: number | null;
  empty: boolean;
};
function queueTrace(events: QueueEvent[], n: number): QueueStep[] {
  const queue: number[] = [];
  const trace: QueueStep[] = [];
  for (const event of events) {
    let served: number | null = null;
    let rejected: number | null = null;
    let empty = false;
    if (event.op === "enqueue") {
      if (queue.length < n) queue.push(event.value);
      else rejected = event.value;
    } else if (queue.length) served = queue.shift()!;
    else empty = true;
    trace.push({ values: [...queue], served, rejected, empty });
  }
  return trace;
}
function queueTraceAlternate(events: QueueEvent[], n: number): QueueStep[] {
  return events.reduce<QueueStep[]>((history, event) => {
    const before = history.at(-1)?.values ?? [];
    const accepted = event.op === "enqueue" && before.length < n;
    const served = event.op === "dequeue" && before.length > 0;
    const values = accepted
      ? before.concat(event.value)
      : served
        ? before.slice(1)
        : before.slice();
    history.push({
      values,
      served: served ? before[0]! : null,
      rejected: event.op === "enqueue" && !accepted ? event.value : null,
      empty: event.op === "dequeue" && !served,
    });
    return history;
  }, []);
}
function queueTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (steps: QueueStep[], n: number) => unknown,
  alternative: (steps: QueueStep[], n: number) => unknown,
  wrong: (steps: QueueStep[], n: number) => unknown,
) {
  add<QueueEvent[]>({
    id,
    statement: (n) =>
      `Input is an array of {op:"enqueue",value:number} and {op:"dequeue"} events. Simulate a FIFO queue with capacity ${n}; reject arrivals when full and record a dequeue from empty as empty service. ${objective}`,
    explanation,
    hint: "The oldest accepted arrival leaves first. An arrival rejected at capacity never joins a later service.",
    reference: (input, n) => reference(queueTrace(input, n), n),
    alternative: (input, n) => alternative(queueTraceAlternate(input, n), n),
    wrong: (input, n) => wrong(queueTrace(input, n), n),
    referenceCode: (n) =>
      `const queueTrace = ${queueTrace.toString()}; return (${reference.toString()})(queueTrace(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const queueTraceAlternate = ${queueTraceAlternate.toString()}; return (${alternative.toString()})(queueTraceAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const queueTrace = ${queueTrace.toString()}; return (${wrong.toString()})(queueTrace(input, ${n}), ${n});`,
    inputs: queueInputs,
  });
}

queueTask(
  "queue-final-line",
  "Return the final queue from front to back; empty returns [].",
  "Final order reflects FIFO service and rejected arrivals.",
  (s) => s.at(-1)?.values ?? [],
  (s) => (s.length ? s[s.length - 1]!.values.slice() : []),
  (s) => s.find((x) => x.values.length)?.values ?? [],
);
queueTask(
  "queue-service-history",
  "Return successfully served values in service order; empty returns [].",
  "Only successful dequeues enter the service history.",
  (s) => s.flatMap((x) => (x.served === null ? [] : [x.served])),
  (s) =>
    s.reduce<number[]>((a, x) => {
      if (x.served !== null) a.push(x.served);
      return a;
    }, []),
  (s) => s.flatMap((x) => (x.served === null ? [] : [x.served])).reverse(),
);
queueTask(
  "queue-rejected-arrivals",
  "Return rejected arrival values in event order; empty returns [].",
  "Capacity rejects arrivals before service frees space.",
  (s) => s.flatMap((x) => (x.rejected === null ? [] : [x.rejected])),
  (s) =>
    s.reduce<number[]>((a, x) => {
      if (x.rejected !== null) a.push(x.rejected);
      return a;
    }, []),
  (s) => s.flatMap((x) => (x.served === null ? [] : [x.served])),
);
queueTask(
  "queue-empty-service-count",
  "Count dequeues attempted while empty; empty returns 0.",
  "An unsuccessful service leaves the line unchanged.",
  (s) => s.filter((x) => x.empty).length,
  (s) => s.reduce((a, x) => a + Number(x.empty), 0),
  (s) => s.filter((x) => x.values.length === 0).length,
);
queueTask(
  "queue-front-trace",
  "Return the front value after each event, using null for an empty queue; empty returns [].",
  "The front is the oldest accepted value still waiting.",
  (s) => s.map((x) => x.values[0] ?? null),
  (s) => {
    const a: (number | null)[] = [];
    for (const x of s) a.push(x.values.length ? x.values[0]! : null);
    return a;
  },
  (s) => s.map((_, i) => (i ? (s[i - 1]!.values[0] ?? null) : null)),
);
queueTask(
  "queue-length-trace",
  "Return queue length after every event; empty returns [].",
  "Length rises on accepted arrivals and falls on successful service.",
  (s) => s.map((x) => x.values.length),
  (s) => {
    const a: number[] = [];
    for (const x of s) a.push(x.values.reduce((v) => v + 1, 0));
    return a;
  },
  (s) => s.map((_, i) => i + 1),
);
queueTask(
  "queue-peak-occupancy",
  "Return the greatest queue length ever reached; empty returns 0.",
  "Peak occupancy may precede the last event.",
  (s) => Math.max(0, ...s.map((x) => x.values.length)),
  (s) => s.reduce((m, x) => (x.values.length > m ? x.values.length : m), 0),
  (s) => s.at(-1)?.values.length ?? 0,
);
queueTask(
  "queue-first-full-event",
  "Return the first zero-based event index at capacity, or -1; empty returns -1.",
  "A full queue may later shrink after service.",
  (s, n) => s.findIndex((x) => x.values.length === n),
  (s, n) => {
    for (let i = 0; i < s.length; i++) if (s[i]!.values.length === n) return i;
    return -1;
  },
  (s, n) => s.findIndex((x) => x.values.length >= n - 1),
);
queueTask(
  "queue-waiting-sum",
  "Return the sum of values still waiting after all events; empty returns 0.",
  "Only accepted values not yet served contribute.",
  (s) => (s.at(-1)?.values ?? []).reduce((a, b) => a + b, 0),
  (s) => {
    let total = 0;
    for (const x of s.length ? s[s.length - 1]!.values : []) total += x;
    return total;
  },
  (s) => s.reduce((a, x) => a + (x.served ?? 0), 0),
);
queueTask(
  "queue-occupancy-area",
  "Return the sum of queue lengths after every event; empty returns 0.",
  "Occupancy area counts waiting positions over the event timeline.",
  (s) => s.reduce((a, x) => a + x.values.length, 0),
  (s) => s.map((x) => x.values.length).reduce((a, b) => a + b, 0),
  (s) => s.at(-1)?.values.length ?? 0,
);

type PriorityEvent = { op: "add"; value: number } | { op: "take" };
const addPriority = (value: number): PriorityEvent => ({ op: "add", value });
const takePriority = (): PriorityEvent => ({ op: "take" });
function priorityInputs(n: number): Entry<PriorityEvent[]>[] {
  return [
    [
      "capacity and extraction",
      [...Array.from({ length: n + 1 }, (_, i) => addPriority(n + 1 - i)), takePriority()],
    ],
    [
      "priority beats arrival order",
      [addPriority(n + 2), addPriority(n - 1), takePriority(), addPriority(n), takePriority()],
    ],
    [
      "overflow causes empty take",
      [addPriority(n), addPriority(n + 1), takePriority(), takePriority()],
    ],
    ["empty log", []],
    ["take from empty", [takePriority(), addPriority(n), takePriority(), takePriority()]],
    ["duplicate priorities", [addPriority(n), addPriority(n), takePriority(), addPriority(n)]],
    ["negative priority", [addPriority(n), addPriority(-n), takePriority()]],
    [
      "full before smaller arrival",
      [
        ...Array.from({ length: n }, () => addPriority(n + 1)),
        addPriority(-n),
        takePriority(),
        addPriority(n),
      ],
    ],
    ["only removals", [takePriority(), takePriority()]],
    [
      "two service cycles",
      [addPriority(n + 1), takePriority(), addPriority(n - 1), takePriority()],
    ],
    ["negative first", [addPriority(-n), takePriority()]],
  ];
}
type PriorityStep = {
  values: number[];
  taken: number | null;
  rejected: number | null;
  empty: boolean;
};
function priorityTrace(events: PriorityEvent[], n: number): PriorityStep[] {
  const values: number[] = [];
  const trace: PriorityStep[] = [];
  for (const event of events) {
    let taken: number | null = null,
      rejected: number | null = null,
      empty = false;
    if (event.op === "add") {
      if (values.length < n) values.push(event.value);
      else rejected = event.value;
    } else if (values.length) {
      let at = 0;
      for (let i = 1; i < values.length; i++) if (values[i]! < values[at]!) at = i;
      taken = values.splice(at, 1)[0]!;
    } else empty = true;
    trace.push({ values: [...values], taken, rejected, empty });
  }
  return trace;
}
function priorityTraceAlternate(events: PriorityEvent[], n: number): PriorityStep[] {
  return events.reduce<PriorityStep[]>((trace, event) => {
    const old = trace.at(-1)?.values ?? [];
    const accepted = event.op === "add" && old.length < n;
    const served = event.op === "take" && old.length > 0;
    const ordered = served ? old.slice().sort((a, b) => a - b) : [];
    const taken = served ? ordered[0]! : null;
    const values = accepted
      ? old.concat(event.value)
      : served
        ? [...old.slice(0, old.indexOf(taken!)), ...old.slice(old.indexOf(taken!) + 1)]
        : old.slice();
    trace.push({
      values,
      taken,
      rejected: event.op === "add" && !accepted ? event.value : null,
      empty: event.op === "take" && !served,
    });
    return trace;
  }, []);
}
function priorityTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (steps: PriorityStep[], n: number) => unknown,
  alternative: (steps: PriorityStep[], n: number) => unknown,
  wrong: (steps: PriorityStep[], n: number) => unknown,
) {
  add<PriorityEvent[]>({
    id,
    statement: (n) =>
      `Input is an array of {op:"add",value:number} and {op:"take"} events. A min-priority queue accepts at most ${n} values; full arrivals are rejected, take removes one smallest value, and empty takes do nothing. ${objective}`,
    explanation,
    hint: "A take chooses the smallest current value, even when a larger value arrived earlier. Keep duplicates distinct.",
    reference: (input, n) => reference(priorityTrace(input, n), n),
    alternative: (input, n) => alternative(priorityTraceAlternate(input, n), n),
    wrong: (input, n) => wrong(priorityTrace(input, n), n),
    referenceCode: (n) =>
      `const priorityTrace = ${priorityTrace.toString()}; return (${reference.toString()})(priorityTrace(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const priorityTraceAlternate = ${priorityTraceAlternate.toString()}; return (${alternative.toString()})(priorityTraceAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const priorityTrace = ${priorityTrace.toString()}; return (${wrong.toString()})(priorityTrace(input, ${n}), ${n});`,
    inputs: priorityInputs,
  });
}
priorityTask(
  "priority-take-history",
  "Return successful take values in take order; empty returns [].",
  "A min-priority queue serves by value, not arrival time.",
  (s) => s.flatMap((x) => (x.taken === null ? [] : [x.taken])),
  (s) =>
    s.reduce<number[]>((a, x) => {
      if (x.taken !== null) a.push(x.taken);
      return a;
    }, []),
  (s) => s.flatMap((x) => (x.taken === null ? [] : [x.taken])).reverse(),
);
priorityTask(
  "priority-rejected-values",
  "Return the values of rejected add events in event order; empty returns [].",
  "A full queue rejects even a new best priority.",
  (s) => s.flatMap((x) => (x.rejected === null ? [] : [x.rejected])),
  (s) =>
    s.reduce<number[]>((a, x) => {
      if (x.rejected !== null) a.push(x.rejected);
      return a;
    }, []),
  (s) => s.flatMap((x) => (x.taken === null ? [] : [x.taken])),
);
priorityTask(
  "priority-min-trace",
  "Return the minimum waiting value after each event, or null when empty; empty returns [].",
  "The minimum may change after both adds and takes.",
  (s) => s.map((x) => (x.values.length ? Math.min(...x.values) : null)),
  (s) =>
    s.map((x) => x.values.reduce<number | null>((m, v) => (m === null || v < m ? v : m), null)),
  (s) => s.map((_, i) => (i && s[i - 1]!.values.length ? Math.min(...s[i - 1]!.values) : null)),
);
priorityTask(
  "priority-max-trace",
  "Return the maximum waiting value after each event, or null when empty; empty returns [].",
  "A min take can leave the maximum untouched.",
  (s) => s.map((x) => (x.values.length ? Math.max(...x.values) : null)),
  (s) =>
    s.map((x) => x.values.reduce<number | null>((m, v) => (m === null || v > m ? v : m), null)),
  (s) => s.map((x) => (x.values.length ? Math.max(0, ...x.values) : null)),
);
priorityTask(
  "priority-final-sorted",
  "Return remaining values sorted ascending, preserving duplicates; empty returns [].",
  "Sorting the final multiset reveals which priorities survived.",
  (s) => (s.at(-1)?.values ?? []).slice().sort((a, b) => a - b),
  (s) => {
    const a = s.length ? s[s.length - 1]!.values.slice() : [];
    const out: number[] = [];
    while (a.length) {
      let i = 0;
      for (let j = 1; j < a.length; j++) if (a[j]! < a[i]!) i = j;
      out.push(a.splice(i, 1)[0]!);
    }
    return out;
  },
  (s) => s.flatMap((x) => (x.taken === null ? [] : [x.taken])),
);
priorityTask(
  "priority-empty-takes",
  "Count take events attempted while empty; empty returns 0.",
  "An empty take produces no value and leaves occupancy zero.",
  (s) => s.filter((x) => x.empty).length,
  (s) => s.reduce((a, x) => a + Number(x.empty), 0),
  (s) => s.filter((x) => x.values.length === 0).length,
);
priorityTask(
  "priority-first-full",
  "Return the first zero-based event index at full capacity, or -1; empty returns -1.",
  "The earliest full state can be followed by a take.",
  (s, n) => s.findIndex((x) => x.values.length === n),
  (s, n) => {
    for (let i = 0; i < s.length; i++) if (s[i]!.values.length === n) return i;
    return -1;
  },
  (s, n) => s.findIndex((x) => x.values.length >= n - 1),
);
priorityTask(
  "priority-final-sum",
  "Sum all values still waiting after the final event; empty returns 0.",
  "Rejected and taken values do not contribute to the final sum.",
  (s) => (s.at(-1)?.values ?? []).reduce((a, b) => a + b, 0),
  (s) => {
    let total = 0;
    for (const v of s.length ? s[s.length - 1]!.values : []) total += v;
    return total;
  },
  (s) => s.reduce((a, x) => a + (x.taken ?? 0), 0),
);
priorityTask(
  "priority-occupancy-area",
  "Sum queue sizes after every event; empty returns 0.",
  "Occupancy area accounts for all waiting values at each step.",
  (s) => s.reduce((a, x) => a + x.values.length, 0),
  (s) => s.map((x) => x.values.length).reduce((a, b) => a + b, 0),
  (s) => s.at(-1)?.values.length ?? 0,
);
priorityTask(
  "priority-taken-below-boundary",
  "Count taken values strictly below the capacity number; empty returns 0.",
  "Classify each successful take by its value and the variant boundary.",
  (s, n) => s.filter((x) => x.taken !== null && x.taken < n).length,
  (s, n) => s.reduce((a, x) => a + (x.taken !== null && x.taken < n ? 1 : 0), 0),
  (s, n) => s.filter((x) => x.taken !== null && x.taken <= n).length,
);

type WeightedGraph = { nodes: number; edges: [number, number, number][] };
function graphInputs(n: number): Entry<WeightedGraph>[] {
  return [
    [
      "exact cost boundary",
      {
        nodes: 4,
        edges: [
          [0, 1, n],
          [1, 3, 0],
          [0, 2, n + 1],
        ],
      },
    ],
    [
      "cheaper two-edge path",
      {
        nodes: 4,
        edges: [
          [0, 3, n],
          [0, 1, 1],
          [1, 3, 1],
          [1, 2, n + 1],
        ],
      },
    ],
    ["empty graph", { nodes: 0, edges: [] }],
    ["isolated source", { nodes: 3, edges: [[1, 2, n]] }],
    [
      "duplicate edges",
      {
        nodes: 3,
        edges: [
          [0, 1, n + 1],
          [0, 1, n],
          [1, 2, 0],
        ],
      },
    ],
    [
      "cycle and self loop",
      {
        nodes: 4,
        edges: [
          [0, 0, 0],
          [0, 1, n],
          [1, 2, 0],
          [2, 1, 0],
          [2, 3, n + 1],
        ],
      },
    ],
    [
      "zero cost links",
      {
        nodes: 4,
        edges: [
          [0, 1, 0],
          [1, 2, 0],
          [2, 3, n],
        ],
      },
    ],
    [
      "direction matters",
      {
        nodes: 4,
        edges: [
          [1, 0, n],
          [2, 1, n],
          [3, 2, n],
        ],
      },
    ],
  ];
}
function shortestPaths(graph: WeightedGraph, n: number): (number | null)[] {
  const distance = Array<number>(graph.nodes).fill(Infinity);
  if (graph.nodes) distance[0] = 0;
  for (let round = 1; round < graph.nodes; round++) {
    let changed = false;
    for (const [from, to, cost] of graph.edges) {
      if (cost <= n && distance[from]! + cost < distance[to]!) {
        distance[to] = distance[from]! + cost;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return distance.map((value) => (Number.isFinite(value) ? value : null));
}
function shortestPathsAlternate(graph: WeightedGraph, n: number): (number | null)[] {
  const dist: Array<number | null> = Array(graph.nodes).fill(null);
  const used = new Set<number>();
  if (graph.nodes) dist[0] = 0;
  while (used.size < graph.nodes) {
    let at = -1;
    for (let i = 0; i < graph.nodes; i++)
      if (!used.has(i) && dist[i] !== null && (at < 0 || dist[i]! < dist[at]!)) at = i;
    if (at < 0) break;
    used.add(at);
    for (const [from, to, cost] of graph.edges)
      if (from === at && cost <= n) {
        const candidate = dist[at]! + cost;
        if (dist[to] === null || candidate < dist[to]!) dist[to] = candidate;
      }
  }
  return dist;
}
function graphTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (distance: (number | null)[], n: number) => unknown,
  alternative: (distance: (number | null)[], n: number) => unknown,
) {
  add<WeightedGraph>({
    id,
    statement: (n) =>
      `Input is {nodes:number,edges:[from,to,cost][]}, with vertices 0 through nodes-1, nonnegative integer costs, and directed edges. Ignore each edge whose cost exceeds ${n}; compute shortest path costs from vertex 0. Unreachable distances are null and an empty graph has no source. ${objective}`,
    explanation,
    hint: "Filter individual edges by the cost limit before finding routes. A route may have multiple edges and total cost greater than the edge limit.",
    reference: (input, n) => reference(shortestPaths(input, n), n),
    alternative: (input, n) => alternative(shortestPathsAlternate(input, n), n),
    wrong: (input, n) => reference(shortestPaths(input, n - 1), n),
    referenceCode: (n) =>
      `const shortestPaths = ${shortestPaths.toString()}; return (${reference.toString()})(shortestPaths(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const shortestPathsAlternate = ${shortestPathsAlternate.toString()}; return (${alternative.toString()})(shortestPathsAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const shortestPaths = ${shortestPaths.toString()}; return (${reference.toString()})(shortestPaths(input, ${n - 1}), ${n});`,
    inputs: graphInputs,
  });
}
graphTask(
  "weighted-distances",
  "Return one shortest cost per vertex in vertex order; empty returns [].",
  "Bellman-Ford relaxation and Dijkstra traversal should agree for nonnegative edges.",
  (d) => d,
  (d) => d.slice(),
);
graphTask(
  "weighted-reachable-vertices",
  "Return reachable vertex indexes in ascending index order; empty returns [].",
  "Reachability follows only accepted directed edges.",
  (d) => d.flatMap((v, i) => (v === null ? [] : [i])),
  (d) => {
    const a: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] !== null) a.push(i);
    return a;
  },
);
graphTask(
  "weighted-reachable-count",
  "Count reachable vertices, including source 0 when present; empty returns 0.",
  "Every finite shortest cost identifies one reachable vertex.",
  (d) => d.filter((v) => v !== null).length,
  (d) => d.reduce<number>((a, v) => a + Number(v !== null), 0),
);
graphTask(
  "weighted-unreachable-vertices",
  "Return unreachable vertex indexes in ascending order; empty returns [].",
  "Disconnected or over-limit edges leave null distances.",
  (d) => d.flatMap((v, i) => (v === null ? [i] : [])),
  (d) => {
    const a: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] === null) a.push(i);
    return a;
  },
);
graphTask(
  "weighted-target-cost",
  "Return the shortest cost to the last vertex, or null for an empty or unreachable target.",
  "The target is the final vertex index, even when isolated.",
  (d) => d.at(-1) ?? null,
  (d) => (d.length ? d[d.length - 1] : null),
);
graphTask(
  "weighted-farthest-cost",
  "Return the greatest finite shortest cost, or null for an empty graph.",
  "The farthest reachable vertex is measured by its cheapest route.",
  (d) => (d.length ? Math.max(...d.filter((v): v is number => v !== null)) : null),
  (d) => {
    let best: number | null = null;
    for (const v of d) if (v !== null && (best === null || v > best)) best = v;
    return best;
  },
);
graphTask(
  "weighted-distance-total",
  "Sum finite shortest costs, including the source's zero; empty returns 0.",
  "The total ignores unreachable vertices.",
  (d) => d.reduce<number>((a, v) => a + (v ?? 0), 0),
  (d) => {
    let sum = 0;
    for (const v of d) if (v !== null) sum += v;
    return sum;
  },
);
graphTask(
  "weighted-within-budget",
  "Return vertex indexes whose shortest total cost is at most the edge limit; empty returns [].",
  "An allowed route can exceed the limit in total, so compare the final route cost separately.",
  (d, n) => d.flatMap((v, i) => (v !== null && v <= n ? [i] : [])),
  (d, n) => {
    const a: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] !== null && d[i]! <= n) a.push(i);
    return a;
  },
);
graphTask(
  "weighted-exact-budget",
  "Return vertex indexes whose shortest total cost equals the edge limit; empty returns [].",
  "Zero-cost edges can produce several vertices at the same cost.",
  (d, n) => d.flatMap((v, i) => (v === n ? [i] : [])),
  (d, n) => {
    const a: number[] = [];
    for (let i = 0; i < d.length; i++) if (d[i] === n) a.push(i);
    return a;
  },
);
graphTask(
  "weighted-route-order",
  "Return reachable vertex indexes ordered by shortest cost, then by vertex index; empty returns [].",
  "Route ranking needs deterministic ties when costs match.",
  (d) =>
    d
      .flatMap((v, i) => (v === null ? [] : [[i, v] as [number, number]]))
      .sort((a, b) => a[1] - b[1] || a[0] - b[0])
      .map((x) => x[0]),
  (d) => {
    const a = Array.from({ length: d.length }, (_, i) => i).filter((i) => d[i] !== null);
    a.sort((i, j) => d[i]! - d[j]! || i - j);
    return a;
  },
);

type ForestNode = { parent: number; value: number };
type Forest = ForestNode[];
function forestInputs(n: number): Entry<Forest>[] {
  return [
    [
      "exact-value chain",
      [
        { parent: -1, value: n - 1 },
        { parent: 0, value: n },
        { parent: 1, value: 0 },
        { parent: 0, value: n + 1 },
      ],
    ],
    [
      "branch order",
      [
        { parent: -1, value: n },
        { parent: 0, value: 1 },
        { parent: 0, value: 2 },
        { parent: 1, value: 3 },
      ],
    ],
    ["empty forest", []],
    [
      "excluded root prunes child",
      [
        { parent: -1, value: n + 1 },
        { parent: 0, value: 0 },
      ],
    ],
    [
      "two roots",
      [
        { parent: -1, value: n },
        { parent: -1, value: n - 1 },
        { parent: 1, value: 0 },
      ],
    ],
    [
      "negative values",
      [
        { parent: -1, value: -n },
        { parent: 0, value: n },
        { parent: 0, value: -1 },
      ],
    ],
    [
      "long exact chain",
      [
        { parent: -1, value: n - 1 },
        { parent: 0, value: n },
        { parent: 1, value: n },
        { parent: 2, value: n },
      ],
    ],
    [
      "sibling threshold",
      [
        { parent: -1, value: 0 },
        { parent: 0, value: n + 1 },
        { parent: 0, value: n },
        { parent: 0, value: n - 1 },
      ],
    ],
  ];
}
type ForestView = {
  kept: boolean[];
  roots: number[];
  leaves: number[];
  depth: (number | null)[];
  subtree: (number | null)[];
  path: (number | null)[];
  preorder: number[];
  postorder: number[];
};
function forestView(nodes: Forest, n: number): ForestView {
  const children = nodes.map(() => [] as number[]),
    roots: number[] = [];
  nodes.forEach((node, i) => {
    if (node.parent < 0) roots.push(i);
    else children[node.parent]!.push(i);
  });
  const kept = nodes.map(() => false),
    depth = nodes.map(() => null as number | null),
    subtree = nodes.map(() => null as number | null),
    path = nodes.map(() => null as number | null);
  const preorder: number[] = [],
    postorder: number[] = [],
    activeRoots: number[] = [];
  function visit(i: number, d: number, p: number): number {
    if (nodes[i]!.value > n) return 0;
    kept[i] = true;
    depth[i] = d;
    path[i] = p + nodes[i]!.value;
    preorder.push(i);
    let total = nodes[i]!.value;
    for (const child of children[i]!) total += visit(child, d + 1, path[i]!);
    subtree[i] = total;
    postorder.push(i);
    return total;
  }
  for (const root of roots)
    if (nodes[root]!.value <= n) {
      activeRoots.push(root);
      visit(root, 0, 0);
    }
  const leaves = preorder.filter((i) => !children[i]!.some((child) => kept[child]));
  return { kept, roots: activeRoots, leaves, depth, subtree, path, preorder, postorder };
}
function forestViewAlternate(nodes: Forest, n: number): ForestView {
  const kept = nodes.map(() => false),
    depth = nodes.map(() => null as number | null),
    path = nodes.map(() => null as number | null);
  const roots: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const parent = nodes[i]!.parent;
    kept[i] = nodes[i]!.value <= n && (parent < 0 || kept[parent]!);
    if (!kept[i]) continue;
    depth[i] = parent < 0 ? 0 : depth[parent]! + 1;
    path[i] = nodes[i]!.value + (parent < 0 ? 0 : path[parent]!);
    if (parent < 0) roots.push(i);
  }
  const children = nodes.map(() => [] as number[]);
  for (let i = 0; i < nodes.length; i++)
    if (kept[i] && nodes[i]!.parent >= 0) children[nodes[i]!.parent]!.push(i);
  const preorder: number[] = [],
    postorder: number[] = [];
  const pending = roots.slice().reverse();
  while (pending.length) {
    const i = pending.pop()!;
    preorder.push(i);
    for (let j = children[i]!.length - 1; j >= 0; j--) pending.push(children[i]![j]!);
  }
  const work = roots.map((i) => [i, false] as [number, boolean]).reverse();
  while (work.length) {
    const [i, done] = work.pop()!;
    if (done) {
      postorder.push(i);
      continue;
    }
    work.push([i, true]);
    for (let j = children[i]!.length - 1; j >= 0; j--) work.push([children[i]![j]!, false]);
  }
  const leaves = preorder.filter((i) => children[i]!.length === 0);
  const subtree = nodes.map((_, i) => {
    if (!kept[i]) return null;
    let total = 0;
    for (let j = 0; j < nodes.length; j++) {
      if (!kept[j]) continue;
      let at = j;
      while (at >= 0 && at !== i) at = nodes[at]!.parent;
      if (at === i) total += nodes[j]!.value;
    }
    return total;
  });
  return { kept, roots, leaves, depth, subtree, path, preorder, postorder };
}
function forestTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (view: ForestView, n: number) => unknown,
  alternative: (view: ForestView, n: number) => unknown,
) {
  add<Forest>({
    id,
    statement: (n) =>
      `Input is a forest array of {parent:number,value:number}. A root has parent -1; every other parent is an earlier index. Keep a node only when its value is at most ${n} and all ancestors are kept. Children follow input order. ${objective}`,
    explanation,
    hint: "A pruned parent removes its entire descendant branch. Traverse retained children in input order.",
    reference: (input, n) => reference(forestView(input, n), n),
    alternative: (input, n) => alternative(forestViewAlternate(input, n), n),
    wrong: (input, n) => reference(forestView(input, n - 1), n),
    referenceCode: (n) =>
      `const forestView = ${forestView.toString()}; return (${reference.toString()})(forestView(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const forestViewAlternate = ${forestViewAlternate.toString()}; return (${alternative.toString()})(forestViewAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const forestView = ${forestView.toString()}; return (${reference.toString()})(forestView(input, ${n - 1}), ${n});`,
    inputs: forestInputs,
  });
}
forestTask(
  "forest-kept-indexes",
  "Return retained node indexes in original input order; empty returns [].",
  "Filtering a forest also filters descendants of rejected nodes.",
  (v) => v.kept.flatMap((yes, i) => (yes ? [i] : [])),
  (v) => {
    const a: number[] = [];
    for (let i = 0; i < v.kept.length; i++) if (v.kept[i]) a.push(i);
    return a;
  },
);
forestTask(
  "forest-retained-roots",
  "Return retained root indexes in original order; empty returns [].",
  "Each root starts an independently pruned tree.",
  (v) => v.roots,
  (v) => v.roots.slice(),
);
forestTask(
  "forest-retained-leaves",
  "Return indexes of retained nodes with no retained children, in preorder; empty returns [].",
  "A parent may become a leaf when all its children are pruned.",
  (v) => v.leaves,
  (v) => v.preorder.filter((i) => v.leaves.includes(i)),
);
forestTask(
  "forest-depths",
  "Return each node's retained depth in input order, using null for pruned nodes; roots have depth zero; empty returns [].",
  "Depth increases by one along each retained parent link.",
  (v) => v.depth,
  (v) => v.depth.map((x) => x),
);
forestTask(
  "forest-path-totals",
  "Return root-to-node value sums in input order, using null for pruned nodes; empty returns [].",
  "Each retained path adds its node value to its parent's path sum.",
  (v) => v.path,
  (v) => v.path.slice(),
);
forestTask(
  "forest-subtree-totals",
  "Return each retained node's subtree value total in input order, null for pruned nodes; empty returns [].",
  "A subtree includes the node and all retained descendants.",
  (v) => v.subtree,
  (v) => v.subtree.slice(),
);
forestTask(
  "forest-preorder",
  "Return retained node indexes in root-first preorder; empty returns [].",
  "Preorder visits a parent before each child branch.",
  (v) => v.preorder,
  (v) => v.preorder.slice(),
);
forestTask(
  "forest-postorder",
  "Return retained node indexes in children-first postorder; empty returns [].",
  "Postorder finishes every retained child before its parent.",
  (v) => v.postorder,
  (v) => v.postorder.slice(),
);
forestTask(
  "forest-maximum-depth",
  "Return the greatest retained depth, or -1 when no node remains.",
  "The deepest branch may end before the final input record.",
  (v) => Math.max(-1, ...v.depth.filter((x): x is number => x !== null)),
  (v) => {
    let best = -1;
    for (const d of v.depth) if (d !== null && d > best) best = d;
    return best;
  },
);
forestTask(
  "forest-total-root-values",
  "Return the sum of values at retained roots; empty returns 0.",
  "Pruned roots and their descendants contribute nothing.",
  (v, _n) => v.roots.reduce((s, i) => s + v.path[i]!, 0),
  (v) => {
    let sum = 0;
    for (const i of v.roots) sum += v.path[i]!;
    return sum;
  },
);

type CsvField = { text: string; quoted: boolean; index: number };
function csvInputs(n: number): Entry<string>[] {
  return [
    ["quoted comma and exact length", `"${"x".repeat(n)}",a,"b,c"`],
    ["escaped quote", `"a""b",${"q".repeat(n)}`],
    ["empty text", ""],
    ["only boundary field", "x".repeat(n)],
    ["leading and trailing empty", `,${"y".repeat(n)},`],
    ["overlong field", `${"z".repeat(n + 1)},${"a".repeat(n)}`],
    ["all quoted", `"${"u".repeat(n)}","","v"`],
    ["mixed ordinary fields", `alpha,beta,${"r".repeat(n)},gamma`],
  ];
}
function parseCsv(text: string, n: number): CsvField[] {
  if (text === "") return [];
  const fields: CsvField[] = [];
  let value = "",
    quoted = false,
    inside = false,
    start = true,
    index = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (start && ch === '"') {
      quoted = true;
      inside = true;
      start = false;
      continue;
    }
    start = false;
    if (inside && ch === '"' && text[i + 1] === '"') {
      value += '"';
      i++;
      continue;
    }
    if (inside && ch === '"') {
      inside = false;
      continue;
    }
    if (!inside && ch === ",") {
      if (value.length <= n) fields.push({ text: value, quoted, index });
      index++;
      value = "";
      quoted = false;
      start = true;
      continue;
    }
    value += ch;
  }
  if (value.length <= n) fields.push({ text: value, quoted, index });
  return fields;
}
function parseCsvAlternate(text: string, n: number): CsvField[] {
  if (!text.length) return [];
  const fields: CsvField[] = [];
  let at = 0,
    index = 0;
  while (at <= text.length) {
    let value = "",
      quoted = false;
    if (text[at] === '"') {
      quoted = true;
      at++;
      while (at < text.length) {
        if (text[at] === '"' && text[at + 1] === '"') {
          value += '"';
          at += 2;
        } else if (text[at] === '"') {
          at++;
          break;
        } else value += text[at++]!;
      }
    } else while (at < text.length && text[at] !== ",") value += text[at++]!;
    if (value.length <= n) fields.push({ text: value, quoted, index });
    index++;
    if (at >= text.length) break;
    at++;
  }
  return fields;
}
function csvTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (fields: CsvField[], n: number) => unknown,
  alternative: (fields: CsvField[], n: number) => unknown,
) {
  add<string>({
    id,
    statement: (n) =>
      `Input is one ASCII CSV record with comma separators, optional double-quoted fields, and doubled quotes inside quoted fields. An empty input has no fields; commas can create empty fields. Parse the fields, then keep only decoded fields of length at most ${n} characters. Field indexes refer to positions before filtering. ${objective}`,
    explanation,
    hint: "Decode doubled quotes first, then compare the decoded field length to the inclusive limit. A comma inside quotes is data.",
    reference: (input, n) => reference(parseCsv(input, n), n),
    alternative: (input, n) => alternative(parseCsvAlternate(input, n), n),
    wrong: (input, n) => reference(parseCsv(input, n - 1), n),
    referenceCode: (n) =>
      `const parseCsv = ${parseCsv.toString()}; return (${reference.toString()})(parseCsv(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const parseCsvAlternate = ${parseCsvAlternate.toString()}; return (${alternative.toString()})(parseCsvAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const parseCsv = ${parseCsv.toString()}; return (${reference.toString()})(parseCsv(input, ${n - 1}), ${n});`,
    inputs: csvInputs,
  });
}
csvTask(
  "csv-decoded-fields",
  "Return decoded retained field strings in original order; empty returns [].",
  "Quote decoding occurs before field-length filtering.",
  (f) => f.map((x) => x.text),
  (f) => {
    const a: string[] = [];
    for (const x of f) a.push(x.text);
    return a;
  },
);
csvTask(
  "csv-original-indexes",
  "Return original indexes of retained fields; empty returns [].",
  "Dropped overlong fields do not renumber later fields.",
  (f) => f.map((x) => x.index),
  (f) => {
    const a: number[] = [];
    for (const x of f) a.push(x.index);
    return a;
  },
);
csvTask(
  "csv-retained-count",
  "Return the number of retained fields; empty returns 0.",
  "Quoted delimiters cannot create extra fields.",
  (f) => f.length,
  (f) => f.reduce((a) => a + 1, 0),
);
csvTask(
  "csv-quoted-fields",
  "Return decoded strings of retained fields that were quoted; empty returns [].",
  "Quoting status is separate from the decoded content.",
  (f) => f.filter((x) => x.quoted).map((x) => x.text),
  (f) => {
    const a: string[] = [];
    for (const x of f) if (x.quoted) a.push(x.text);
    return a;
  },
);
csvTask(
  "csv-unquoted-fields",
  "Return decoded strings of retained fields that were unquoted; empty returns [].",
  "An empty field created by a comma is unquoted unless written as double quotes.",
  (f) => f.filter((x) => !x.quoted).map((x) => x.text),
  (f) => {
    const a: string[] = [];
    for (const x of f) if (!x.quoted) a.push(x.text);
    return a;
  },
);
csvTask(
  "csv-field-lengths",
  "Return decoded lengths of retained fields; empty returns [].",
  "Escaped quotes count as one decoded character.",
  (f) => f.map((x) => x.text.length),
  (f) => {
    const a: number[] = [];
    for (const x of f) a.push(x.text.length);
    return a;
  },
);
csvTask(
  "csv-total-length",
  "Return the sum of decoded lengths of retained fields; empty returns 0.",
  "Separators and quote syntax do not count toward content length.",
  (f) => f.reduce((a, x) => a + x.text.length, 0),
  (f) => f.map((x) => x.text.length).reduce((a, b) => a + b, 0),
);
csvTask(
  "csv-first-retained",
  "Return the first retained decoded field, or null; empty returns null.",
  "The first raw field may be dropped by the length limit.",
  (f) => f[0]?.text ?? null,
  (f) => (f.length ? f.at(0)!.text : null),
);
csvTask(
  "csv-last-retained",
  "Return the last retained decoded field, or null; empty returns null.",
  "A trailing empty field is retained when a comma ends the record.",
  (f) => f.at(-1)?.text ?? null,
  (f) => (f.length ? f[f.length - 1]!.text : null),
);
csvTask(
  "csv-join-retained",
  "Join decoded retained fields with a vertical bar, or return an empty string when none remain.",
  "The join inserts separators only between retained fields.",
  (f) => f.map((x) => x.text).join("|"),
  (f) => {
    let out = "";
    for (let i = 0; i < f.length; i++) out += (i ? "|" : "") + f[i]!.text;
    return out;
  },
);

type Lexicon = { words: string[]; query: string };
function lexiconInputs(n: number): Entry<Lexicon>[] {
  return [
    [
      "exact length and duplicate",
      { words: ["a".repeat(n), "a".repeat(n), "ab", "b"], query: "a" },
    ],
    ["longer completions", { words: ["ab", "abc", "abd", "ax", "b".repeat(n)], query: "a" }],
    ["empty words", { words: [], query: "a" }],
    ["empty query", { words: ["", "a".repeat(n), "b"], query: "" }],
    [
      "reserved strings",
      { words: ["__proto__", "constructor", "toString", "a".repeat(n)], query: "_" },
    ],
    ["mixed casing", { words: ["A", "a", "Aa", "aa", "a".repeat(n)], query: "A" }],
    ["exact query", { words: ["x".repeat(n), "x".repeat(n), "xy"], query: "x".repeat(n) }],
    ["overlong decoy", { words: ["z".repeat(n + 1), "z".repeat(n), "za"], query: "z" }],
  ];
}
function retainedWords(input: Lexicon, n: number): string[] {
  return input.words.filter((word) => word.length <= n);
}
function retainedWordsAlternate(input: Lexicon, n: number): string[] {
  const out: string[] = [];
  for (const word of input.words) if (word.length <= n) out.push(word);
  return out;
}
function lexiconTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (words: string[], query: string, n: number) => unknown,
  alternative: (words: string[], query: string, n: number) => unknown,
) {
  add<Lexicon>({
    id,
    statement: (n) =>
      `Input is {words:string[],query:string} with ASCII strings. Keep dictionary entries of length at most ${n}; preserve duplicate entries unless the objective says distinct. Match strings case-sensitively. ${objective}`,
    explanation,
    hint: "Apply the inclusive word-length limit before the query. Duplicates can affect counts, while an empty query is a prefix and suffix of every word.",
    reference: (input, n) => reference(retainedWords(input, n), input.query, n),
    alternative: (input, n) => alternative(retainedWordsAlternate(input, n), input.query, n),
    wrong: (input, n) => reference(retainedWords(input, n - 1), input.query, n),
    referenceCode: (n) =>
      `const retainedWords = ${retainedWords.toString()}; return (${reference.toString()})(retainedWords(input, ${n}), input.query, ${n});`,
    alternativeCode: (n) =>
      `const retainedWordsAlternate = ${retainedWordsAlternate.toString()}; return (${alternative.toString()})(retainedWordsAlternate(input, ${n}), input.query, ${n});`,
    wrongCode: (n) =>
      `const retainedWords = ${retainedWords.toString()}; return (${reference.toString()})(retainedWords(input, ${n - 1}), input.query, ${n});`,
    inputs: lexiconInputs,
  });
}
lexiconTask(
  "lexicon-distinct-sorted",
  "Return distinct retained words in ascending lexicographic order; empty returns [].",
  "Sorting a set removes duplicate dictionary entries but preserves case differences.",
  (w) => [...new Set(w)].sort(),
  (w) => {
    const a: string[] = [];
    for (const x of w) if (!a.includes(x)) a.push(x);
    return a.sort();
  },
);
lexiconTask(
  "lexicon-prefix-completions",
  "Return retained words beginning with query, sorted lexicographically with duplicates; empty returns [].",
  "Prefix completion keeps duplicate dictionary entries.",
  (w, q) => w.filter((x) => x.startsWith(q)).sort(),
  (w, q) => {
    const a: string[] = [];
    for (const x of w) if (x.slice(0, q.length) === q) a.push(x);
    return a.sort();
  },
);
lexiconTask(
  "lexicon-prefix-count",
  "Count retained words beginning with query; empty returns 0.",
  "A word equal to the query is a valid completion.",
  (w, q) => w.filter((x) => x.startsWith(q)).length,
  (w, q) => {
    let total = 0;
    for (const x of w) if (x.slice(0, q.length) === q) total++;
    return total;
  },
);
lexiconTask(
  "lexicon-exact-count",
  "Count retained words exactly equal to query; empty returns 0.",
  "Exact membership counts duplicates as separate entries.",
  (w, q) => w.filter((x) => x === q).length,
  (w, q) => w.reduce((a, x) => a + Number(x === q), 0),
);
lexiconTask(
  "lexicon-shortest-completion",
  "Return the shortest retained word beginning with query, breaking length ties lexicographically; return null if none.",
  "The shortest completion can be the query itself.",
  (w, q) =>
    w.filter((x) => x.startsWith(q)).sort((a, b) => a.length - b.length || a.localeCompare(b))[0] ??
    null,
  (w, q) => {
    let best: string | null = null;
    for (const x of w)
      if (
        x.slice(0, q.length) === q &&
        (best === null || x.length < best.length || (x.length === best.length && x < best))
      )
        best = x;
    return best;
  },
);
lexiconTask(
  "lexicon-suffix-matches",
  "Return retained words ending with query, in original dictionary order; empty returns [].",
  "Suffix matching uses the whole query and remains case-sensitive.",
  (w, q) => w.filter((x) => x.endsWith(q)),
  (w, q) => {
    const a: string[] = [];
    for (const x of w) if (q === "" || x.slice(x.length - q.length) === q) a.push(x);
    return a;
  },
);
lexiconTask(
  "lexicon-first-letters",
  "Return distinct first characters of nonempty retained words in sorted order; empty returns [].",
  "Empty strings have no first character.",
  (w) => [...new Set(w.filter(Boolean).map((x) => x[0]!))].sort(),
  (w) => {
    const a: string[] = [];
    for (const x of w) if (x.length && !a.includes(x.charAt(0))) a.push(x.charAt(0));
    return a.sort();
  },
);
lexiconTask(
  "lexicon-longest-common-prefix",
  "Return the longest prefix shared by every retained word, or an empty string when none remain.",
  "The shared prefix stops at the first differing character or the shortest word's end.",
  (w) => {
    if (!w.length) return "";
    let p = w[0]!;
    for (const x of w) while (!x.startsWith(p)) p = p.slice(0, -1);
    return p;
  },
  (w) => {
    if (!w.length) return "";
    let i = 0;
    while (w.every((x) => i < x.length && x[i] === w[0]![i])) i++;
    return w[0]!.slice(0, i);
  },
);
lexiconTask(
  "lexicon-length-table",
  "Return [length,count] pairs for retained words, sorted by numeric length; empty returns [].",
  "The table counts duplicates and uses decoded JavaScript string lengths.",
  (w) =>
    [...new Set(w.map((x) => x.length))]
      .sort((a, b) => a - b)
      .map((len) => [len, w.filter((x) => x.length === len).length]),
  (w) => {
    const m = new Map<number, number>();
    for (const x of w) m.set(x.length, (m.get(x.length) ?? 0) + 1);
    return [...m].sort((a, b) => a[0] - b[0]);
  },
);
lexiconTask(
  "lexicon-query-occurrences",
  "Count retained words containing query anywhere, including empty-query matches; empty returns 0.",
  "Substring matching includes internal occurrences, not just prefixes.",
  (w, q) => w.filter((x) => x.includes(q)).length,
  (w, q) => {
    let count = 0;
    for (const x of w) if (x.indexOf(q) !== -1) count++;
    return count;
  },
);

type Purchase = { id: string; quantity: number };
type Price = { id: string; price: number };
type PriceJoinInput = { purchases: Purchase[]; prices: Price[] };
type Joined = { id: string; quantity: number; price: number; total: number; index: number };
type JoinView = { matched: Joined[]; missing: string[] };
function joinInputs(n: number): Entry<PriceJoinInput>[] {
  return [
    [
      "exact price cap",
      {
        purchases: [
          { id: "a", quantity: 2 },
          { id: "b", quantity: 1 },
        ],
        prices: [
          { id: "a", price: n },
          { id: "b", price: n + 1 },
        ],
      },
    ],
    [
      "latest eligible price",
      {
        purchases: [{ id: "x", quantity: 3 }],
        prices: [
          { id: "x", price: n - 1 },
          { id: "x", price: n },
          { id: "x", price: n + 1 },
        ],
      },
    ],
    ["empty tables", { purchases: [], prices: [] }],
    [
      "unmatched rows",
      { purchases: [{ id: "absent", quantity: 4 }], prices: [{ id: "else", price: n }] },
    ],
    [
      "reserved keys",
      {
        purchases: [
          { id: "__proto__", quantity: 2 },
          { id: "constructor", quantity: 1 },
        ],
        prices: [
          { id: "__proto__", price: n },
          { id: "constructor", price: n },
        ],
      },
    ],
    [
      "duplicate purchases",
      {
        purchases: [
          { id: "a", quantity: 1 },
          { id: "a", quantity: 3 },
        ],
        prices: [{ id: "a", price: n }],
      },
    ],
    [
      "zero quantity",
      {
        purchases: [
          { id: "a", quantity: 0 },
          { id: "b", quantity: 2 },
        ],
        prices: [
          { id: "a", price: n },
          { id: "b", price: n - 1 },
        ],
      },
    ],
    [
      "over cap revision",
      {
        purchases: [{ id: "a", quantity: 1 }],
        prices: [
          { id: "a", price: n },
          { id: "a", price: n + 1 },
        ],
      },
    ],
  ];
}
function joinPrices(input: PriceJoinInput, n: number): JoinView {
  const latest = new Map<string, number>();
  for (const row of input.prices) if (row.price <= n) latest.set(row.id, row.price);
  const matched: Joined[] = [],
    missing: string[] = [];
  input.purchases.forEach((row, index) => {
    const price = latest.get(row.id);
    if (price === undefined) missing.push(row.id);
    else
      matched.push({
        id: row.id,
        quantity: row.quantity,
        price,
        total: row.quantity * price,
        index,
      });
  });
  return { matched, missing };
}
function joinPricesAlternate(input: PriceJoinInput, n: number): JoinView {
  const matched: Joined[] = [],
    missing: string[] = [];
  for (let index = 0; index < input.purchases.length; index++) {
    const row = input.purchases[index]!;
    let found: Price | undefined;
    for (let i = input.prices.length - 1; i >= 0; i--)
      if (input.prices[i]!.id === row.id && input.prices[i]!.price <= n) {
        found = input.prices[i];
        break;
      }
    if (!found) missing.push(row.id);
    else
      matched.push({
        id: row.id,
        quantity: row.quantity,
        price: found.price,
        total: row.quantity * found.price,
        index,
      });
  }
  return { matched, missing };
}
function joinTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (view: JoinView, n: number) => unknown,
  alternative: (view: JoinView, n: number) => unknown,
) {
  add<PriceJoinInput>({
    id,
    statement: (n) =>
      `Input is {purchases:[{id,quantity}],prices:[{id,price}]}, with string IDs and nonnegative numeric quantities/prices. A price is eligible when at most ${n}. For each purchase, join the latest eligible price row with the same ID; duplicate purchases remain separate. ${objective}`,
    explanation,
    hint: "Track the latest eligible price for each ID, including IDs such as __proto__. A later over-cap price does not erase an earlier eligible one.",
    reference: (input, n) => reference(joinPrices(input, n), n),
    alternative: (input, n) => alternative(joinPricesAlternate(input, n), n),
    wrong: (input, n) => reference(joinPrices(input, n - 1), n),
    referenceCode: (n) =>
      `const joinPrices = ${joinPrices.toString()}; return (${reference.toString()})(joinPrices(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const joinPricesAlternate = ${joinPricesAlternate.toString()}; return (${alternative.toString()})(joinPricesAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const joinPrices = ${joinPrices.toString()}; return (${reference.toString()})(joinPrices(input, ${n - 1}), ${n});`,
    inputs: joinInputs,
  });
}
joinTask(
  "price-join-line-totals",
  "Return each matched purchase's quantity times price in purchase order; empty returns [].",
  "A line total uses the latest eligible price for that ID.",
  (v) => v.matched.map((x) => x.total),
  (v) => {
    const a: number[] = [];
    for (const x of v.matched) a.push(x.quantity * x.price);
    return a;
  },
);
joinTask(
  "price-join-grand-total",
  "Return the sum of all matched line totals; empty returns 0.",
  "Missing purchases do not contribute to the order total.",
  (v) => v.matched.reduce((a, x) => a + x.total, 0),
  (v) => v.matched.map((x) => x.quantity * x.price).reduce((a, b) => a + b, 0),
);
joinTask(
  "price-join-matched-ids",
  "Return IDs of matched purchases in original order, retaining duplicates; empty returns [].",
  "Every purchase row can independently match the same price.",
  (v) => v.matched.map((x) => x.id),
  (v) => {
    const a: string[] = [];
    for (const x of v.matched) a.push(x.id);
    return a;
  },
);
joinTask(
  "price-join-missing-ids",
  "Return IDs of unmatched purchases in original order, retaining duplicates; empty returns [].",
  "An ID is missing when no eligible price remains.",
  (v) => v.missing,
  (v) => v.missing.slice(),
);
joinTask(
  "price-join-match-count",
  "Return the number of matched purchase rows; empty returns 0.",
  "Duplicate purchase rows count separately.",
  (v) => v.matched.length,
  (v) => v.matched.reduce((a) => a + 1, 0),
);
joinTask(
  "price-join-purchase-indexes",
  "Return original indexes of matched purchase rows; empty returns [].",
  "Joining does not renumber purchases after misses.",
  (v) => v.matched.map((x) => x.index),
  (v) => {
    const a: number[] = [];
    for (const x of v.matched) a.push(x.index);
    return a;
  },
);
joinTask(
  "price-join-selected-prices",
  "Return selected price per matched purchase in purchase order; empty returns [].",
  "A later eligible revision wins over an earlier one.",
  (v) => v.matched.map((x) => x.price),
  (v) => {
    const a: number[] = [];
    for (const x of v.matched) a.push(x.price);
    return a;
  },
);
joinTask(
  "price-join-largest-line",
  "Return {id,total} for the largest matched line, breaking ties by first purchase; return null if none.",
  "Line ranking uses extended price, not unit price.",
  (v) =>
    v.matched.reduce<{ id: string; total: number } | null>(
      (best, x) => (best === null || x.total > best.total ? { id: x.id, total: x.total } : best),
      null,
    ),
  (v) => {
    let best: Joined | undefined;
    for (const x of v.matched) if (!best || x.total > best.total) best = x;
    return best ? { id: best.id, total: best.total } : null;
  },
);
joinTask(
  "price-join-id-totals",
  "Return an object mapping matched IDs to summed line totals; empty returns {}. Preserve reserved own keys.",
  "Grouping combines duplicate purchases without prototype-key loss.",
  (v) => {
    const m = new Map<string, number>();
    for (const x of v.matched) m.set(x.id, (m.get(x.id) ?? 0) + x.total);
    return Object.fromEntries(m);
  },
  (v) => {
    const pairs: [string, number][] = [];
    for (const x of v.matched) {
      const p = pairs.find(([id]) => id === x.id);
      if (p) p[1] += x.total;
      else pairs.push([x.id, x.total]);
    }
    return Object.fromEntries(pairs);
  },
);
joinTask(
  "price-join-ranked-ids",
  "Return IDs of matched purchases ranked by descending line total, breaking ties by original purchase index; empty returns [].",
  "Ranking keeps duplicate purchases as separate lines.",
  (v) =>
    v.matched
      .slice()
      .sort((a, b) => b.total - a.total || a.index - b.index)
      .map((x) => x.id),
  (v) => {
    const a = v.matched.map((x) => x);
    a.sort((x, y) => y.quantity * y.price - x.quantity * x.price || x.index - y.index);
    return a.map((x) => x.id);
  },
);

type StateEvent = { op: "add" | "set" | "multiply"; value: number };
type StateStep = { state: number; clipped: boolean };
function stateInputs(n: number): Entry<StateEvent[]>[] {
  return [
    ["exact positive boundary", [{ op: "add", value: n }]],
    [
      "clips beyond positive",
      [
        { op: "add", value: n + 2 },
        { op: "add", value: -1 },
      ],
    ],
    ["empty log", []],
    [
      "negative boundary",
      [
        { op: "set", value: -n },
        { op: "add", value: -1 },
      ],
    ],
    [
      "zero crossing",
      [
        { op: "add", value: n },
        { op: "set", value: 0 },
        { op: "add", value: -n },
        { op: "add", value: n + 1 },
      ],
    ],
    [
      "multiply after clipping",
      [
        { op: "add", value: n },
        { op: "multiply", value: 2 },
        { op: "multiply", value: -1 },
      ],
    ],
    [
      "separate positive runs",
      [
        { op: "set", value: 1 },
        { op: "set", value: 0 },
        { op: "set", value: 1 },
        { op: "set", value: 1 },
      ],
    ],
    [
      "repeat saturation",
      [
        { op: "set", value: n + 1 },
        { op: "set", value: -n - 1 },
        { op: "set", value: n },
      ],
    ],
  ];
}
function stateTrace(events: StateEvent[], n: number): StateStep[] {
  let state = 0;
  const out: StateStep[] = [];
  for (const event of events) {
    const raw =
      event.op === "add"
        ? state + event.value
        : event.op === "multiply"
          ? state * event.value
          : event.value;
    state = Math.max(-n, Math.min(n, raw));
    out.push({ state, clipped: raw !== state });
  }
  return out;
}
function stateTraceAlternate(events: StateEvent[], n: number): StateStep[] {
  return events.reduce<StateStep[]>((history, event) => {
    const before = history.at(-1)?.state ?? 0;
    let raw = event.value;
    if (event.op === "add") raw = before + event.value;
    if (event.op === "multiply") raw = before * event.value;
    const after = raw > n ? n : raw < -n ? -n : raw;
    history.push({ state: after, clipped: after !== raw });
    return history;
  }, []);
}
function stateTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (steps: StateStep[], n: number) => unknown,
  alternative: (steps: StateStep[], n: number) => unknown,
  wrong: (steps: StateStep[], n: number) => unknown,
) {
  add<StateEvent[]>({
    id,
    statement: (n) =>
      `Input is an event list of {op:"add"|"set"|"multiply",value:number}. Start at state 0. Apply each event, then clamp the result to the inclusive range [-${n},${n}]; a clip occurs only when the raw result lies outside that range. ${objective}`,
    explanation,
    hint: "Apply an event to the prior clamped state. Compare the raw result to the clamped result to detect a clip.",
    reference: (input, n) => reference(stateTrace(input, n), n),
    alternative: (input, n) => alternative(stateTraceAlternate(input, n), n),
    wrong: (input, n) => wrong(stateTrace(input, n), n),
    referenceCode: (n) =>
      `const stateTrace = ${stateTrace.toString()}; return (${reference.toString()})(stateTrace(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const stateTraceAlternate = ${stateTraceAlternate.toString()}; return (${alternative.toString()})(stateTraceAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const stateTrace = ${stateTrace.toString()}; return (${wrong.toString()})(stateTrace(input, ${n}), ${n});`,
    inputs: stateInputs,
  });
}
stateTask(
  "state-final-value",
  "Return the final clamped state, or 0 for an empty log.",
  "Later events start from the previously clamped value.",
  (s) => s.at(-1)?.state ?? 0,
  (s) => (s.length ? s[s.length - 1]!.state : 0),
  (s) => s[0]?.state ?? 0,
);
stateTask(
  "state-value-trace",
  "Return the clamped state after every event; empty returns [].",
  "The trace records the state after applying each operation.",
  (s) => s.map((x) => x.state),
  (s) => {
    const a: number[] = [];
    for (const x of s) a.push(x.state);
    return a;
  },
  (s) => s.map((_, i) => (i ? s[i - 1]!.state : 0)),
);
stateTask(
  "state-clipped-indexes",
  "Return zero-based indexes of events whose raw result was clipped; empty returns [].",
  "Landing exactly on a boundary is not a clip.",
  (s) => s.flatMap((x, i) => (x.clipped ? [i] : [])),
  (s) =>
    s.reduce<number[]>((a, x, i) => {
      if (x.clipped) a.push(i);
      return a;
    }, []),
  (s) => s.flatMap((x, i) => (Math.abs(x.state) > 0 ? [i] : [])),
);
stateTask(
  "state-clipped-count",
  "Count clipped events; empty returns 0.",
  "Repeated over-boundary operations can each clip independently.",
  (s) => s.filter((x) => x.clipped).length,
  (s) => s.reduce((a, x) => a + Number(x.clipped), 0),
  (s) => s.filter((x) => x.state !== 0).length,
);
stateTask(
  "state-positive-peak",
  "Return the greatest clamped state, including initial 0; empty returns 0.",
  "The peak can occur before the final state.",
  (s) => Math.max(0, ...s.map((x) => x.state)),
  (s) => s.reduce((a, x) => (x.state > a ? x.state : a), 0),
  (s) => s.at(-1)?.state ?? 0,
);
stateTask(
  "state-negative-trough",
  "Return the smallest clamped state, including initial 0; empty returns 0.",
  "A negative trough may disappear after a later set.",
  (s) => Math.min(0, ...s.map((x) => x.state)),
  (s) => s.reduce((a, x) => (x.state < a ? x.state : a), 0),
  (s) => s.at(-1)?.state ?? 0,
);
stateTask(
  "state-first-positive-saturation",
  "Return the first zero-based event index where the clamped state equals the positive limit, or -1; empty returns -1.",
  "Exact boundary values count as saturation even without clipping.",
  (s, n) => s.findIndex((x) => x.state === n),
  (s, n) => {
    for (let i = 0; i < s.length; i++) if (s[i]!.state === n) return i;
    return -1;
  },
  (s, n) => s.findIndex((x) => x.state > n),
);
stateTask(
  "state-zero-indexes",
  "Return zero-based event indexes where the clamped state is zero; empty returns [].",
  "Zero may be reached through add, set, or multiply.",
  (s) => s.flatMap((x, i) => (x.state === 0 ? [i] : [])),
  (s) =>
    s.reduce<number[]>((a, x, i) => {
      if (x.state === 0) a.push(i);
      return a;
    }, []),
  (s) => s.flatMap((x, i) => (x.state >= 0 ? [i] : [])),
);
stateTask(
  "state-positive-run",
  "Return the longest consecutive run of strictly positive post-event states; empty returns 0.",
  "Zero and negative states break a positive run.",
  (s) => {
    let best = 0,
      run = 0;
    for (const x of s) {
      run = x.state > 0 ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  },
  (s) =>
    s.reduce(
      (a, x) => {
        const run = x.state > 0 ? a.run + 1 : 0;
        return { run, best: Math.max(a.best, run) };
      },
      { run: 0, best: 0 },
    ).best,
  (s) => s.filter((x) => x.state > 0).length,
);
stateTask(
  "state-absolute-area",
  "Return the sum of absolute clamped state values after every event; empty returns 0.",
  "Absolute area ignores sign but counts each point in time.",
  (s) => s.reduce((a, x) => a + Math.abs(x.state), 0),
  (s) => s.map((x) => Math.abs(x.state)).reduce((a, b) => a + b, 0),
  (s) => Math.abs(s.at(-1)?.state ?? 0),
);

type WeightedInterval = [number, number, number];
type IntervalView = { points: number[]; counts: number[]; weights: number[] };
function intervalInputs(n: number): Entry<WeightedInterval[]>[] {
  return [
    [
      "two exact spans with a gap",
      [
        [0, n, 1],
        [n + 2, 2 * n + 2, 2],
      ],
    ],
    [
      "two overlapping exact spans",
      [
        [0, n, 1],
        [0, n, 2],
      ],
    ],
    ["empty timeline", []],
    [
      "short interval ignored",
      [
        [0, n - 1, 9],
        [2, 2 + n, 1],
      ],
    ],
    [
      "negative start",
      [
        [-n, 0, 3],
        [0, n, 4],
      ],
    ],
    [
      "adjacent half-open spans",
      [
        [0, n, 1],
        [n, 2 * n, 2],
      ],
    ],
    [
      "nested long span",
      [
        [0, n + 2, 1],
        [1, n + 1, 5],
      ],
    ],
    [
      "unsorted input",
      [
        [n + 3, 2 * n + 3, 2],
        [0, n, 1],
      ],
    ],
  ];
}
function intervalSweep(input: WeightedInterval[], n: number): IntervalView {
  const spans = input.filter(([start, end]) => end - start >= n);
  if (!spans.length) return { points: [], counts: [], weights: [] };
  const lo = Math.min(...spans.map((x) => x[0])),
    hi = Math.max(...spans.map((x) => x[1]));
  const changes = new Map<number, [number, number]>();
  for (const [start, end, weight] of spans) {
    const a = changes.get(start) ?? [0, 0];
    a[0]++;
    a[1] += weight;
    changes.set(start, a);
    const b = changes.get(end) ?? [0, 0];
    b[0]--;
    b[1] -= weight;
    changes.set(end, b);
  }
  const points: number[] = [],
    counts: number[] = [],
    weights: number[] = [];
  let count = 0,
    weight = 0;
  for (let tick = lo; tick < hi; tick++) {
    const delta = changes.get(tick);
    if (delta) {
      count += delta[0];
      weight += delta[1];
    }
    points.push(tick);
    counts.push(count);
    weights.push(weight);
  }
  return { points, counts, weights };
}
function intervalSweepAlternate(input: WeightedInterval[], n: number): IntervalView {
  const valid: WeightedInterval[] = [];
  for (const span of input) if (span[1] - span[0] >= n) valid.push(span);
  if (!valid.length) return { points: [], counts: [], weights: [] };
  let lo = Infinity,
    hi = -Infinity;
  for (const [start, end] of valid) {
    if (start < lo) lo = start;
    if (end > hi) hi = end;
  }
  const points: number[] = [],
    counts: number[] = [],
    weights: number[] = [];
  for (let tick = lo; tick < hi; tick++) {
    let count = 0,
      weight = 0;
    for (const [start, end, value] of valid)
      if (start <= tick && tick < end) {
        count++;
        weight += value;
      }
    points.push(tick);
    counts.push(count);
    weights.push(weight);
  }
  return { points, counts, weights };
}
function intervalTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (view: IntervalView, n: number) => unknown,
  alternative: (view: IntervalView, n: number) => unknown,
) {
  add<WeightedInterval[]>({
    id,
    statement: (n) =>
      `Input is [start,end,weight][] of integer half-open intervals [start,end), with start<end and positive integer weight. Keep only intervals whose duration is at least ${n}. At integer tick t, an interval is active when start<=t<end. ${objective}`,
    explanation,
    hint: "A duration exactly at the limit qualifies. At a shared endpoint, the ending interval is no longer active while the starting one is.",
    reference: (input, n) => reference(intervalSweep(input, n), n),
    alternative: (input, n) => alternative(intervalSweepAlternate(input, n), n),
    wrong: (input, n) => reference(intervalSweep(input, n + 1), n),
    referenceCode: (n) =>
      `const intervalSweep = ${intervalSweep.toString()}; return (${reference.toString()})(intervalSweep(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const intervalSweepAlternate = ${intervalSweepAlternate.toString()}; return (${alternative.toString()})(intervalSweepAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const intervalSweep = ${intervalSweep.toString()}; return (${reference.toString()})(intervalSweep(input, ${n + 1}), ${n});`,
    inputs: intervalInputs,
  });
}
intervalTask(
  "timeline-busy-ticks",
  "Return the number of integer ticks covered by at least one retained interval; empty returns 0.",
  "Half-open endpoints prevent adjacent spans from double-counting a tick.",
  (v) => v.counts.filter((x) => x > 0).length,
  (v) => v.counts.reduce((a, x) => a + Number(x > 0), 0),
);
intervalTask(
  "timeline-peak-concurrency",
  "Return the maximum count of simultaneously active retained intervals; empty returns 0.",
  "Concurrency counts intervals, not weights.",
  (v) => Math.max(0, ...v.counts),
  (v) => v.counts.reduce((a, x) => (x > a ? x : a), 0),
);
intervalTask(
  "timeline-peak-weight",
  "Return the maximum summed active weight at any integer tick; empty returns 0.",
  "Overlapping weights add together during shared ticks.",
  (v) => Math.max(0, ...v.weights),
  (v) => v.weights.reduce((a, x) => (x > a ? x : a), 0),
);
intervalTask(
  "timeline-weighted-area",
  "Return the sum of active weights across all integer ticks; empty returns 0.",
  "Weighted area counts each interval's weight for every active tick.",
  (v) => v.weights.reduce((a, x) => a + x, 0),
  (v) => {
    let sum = 0;
    for (const weight of v.weights) sum += weight;
    return sum;
  },
);
intervalTask(
  "timeline-first-busy",
  "Return the first covered integer tick, or null when no interval remains.",
  "A rejected early interval cannot determine the first busy tick.",
  (v) => v.points[v.counts.findIndex((x) => x > 0)] ?? null,
  (v) => {
    for (let i = 0; i < v.points.length; i++) if (v.counts[i]! > 0) return v.points[i];
    return null;
  },
);
intervalTask(
  "timeline-last-busy",
  "Return the last covered integer tick, or null when no interval remains.",
  "The end endpoint itself is not covered.",
  (v) => {
    for (let i = v.counts.length - 1; i >= 0; i--) if (v.counts[i]! > 0) return v.points[i];
    return null;
  },
  (v) => v.points.filter((_, i) => v.counts[i]! > 0).at(-1) ?? null,
);
intervalTask(
  "timeline-conflict-ticks",
  "Return ticks where at least two retained intervals overlap, in ascending order; empty returns [].",
  "A shared endpoint alone is not an overlap.",
  (v) => v.points.filter((_, i) => v.counts[i]! >= 2),
  (v) => {
    const a: number[] = [];
    for (let i = 0; i < v.points.length; i++) if (v.counts[i]! >= 2) a.push(v.points[i]!);
    return a;
  },
);
intervalTask(
  "timeline-busy-ranges",
  "Return maximal half-open busy ranges [start,end] in ascending order; empty returns [].",
  "Adjacent busy ticks form one continuous range even across interval boundaries.",
  (v) => {
    const a: number[][] = [];
    for (let i = 0; i < v.points.length; i++)
      if (v.counts[i]! > 0) {
        if (!i || v.counts[i - 1] === 0) a.push([v.points[i]!, v.points[i]! + 1]);
        else a.at(-1)![1] = v.points[i]! + 1;
      }
    return a;
  },
  (v) => {
    const a: number[][] = [];
    let start: number | null = null;
    for (let i = 0; i <= v.points.length; i++) {
      const busy = i < v.points.length && v.counts[i]! > 0;
      if (busy && start === null) start = v.points[i]!;
      if (!busy && start !== null) {
        a.push([start, v.points[i - 1]! + 1]);
        start = null;
      }
    }
    return a;
  },
);
intervalTask(
  "timeline-longest-busy-run",
  "Return the longest consecutive run of busy integer ticks; empty returns 0.",
  "An uncovered tick breaks a busy run.",
  (v) => {
    let best = 0,
      run = 0;
    for (const c of v.counts) {
      run = c ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  },
  (v) =>
    v.counts.reduce(
      (a, c) => {
        const run = c ? a.run + 1 : 0;
        return { run, best: Math.max(a.best, run) };
      },
      { run: 0, best: 0 },
    ).best,
);
intervalTask(
  "timeline-longest-idle-gap",
  "Return the longest uncovered run strictly between the first and last busy ticks; return 0 if fewer than two busy ticks.",
  "Leading and trailing idle space outside the retained timeline do not count.",
  (v) => {
    const first = v.counts.findIndex((x) => x > 0),
      last = v.counts.findLastIndex((x) => x > 0);
    let best = 0,
      run = 0;
    for (let i = first + 1; i < last; i++) {
      run = v.counts[i] === 0 ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  },
  (v) => {
    const busy = v.points.filter((_, i) => v.counts[i]! > 0);
    let best = 0;
    for (let i = 1; i < busy.length; i++) best = Math.max(best, busy[i]! - busy[i - 1]! - 1);
    return best;
  },
);

function denominationInputs(n: number): Entry<number[]>[] {
  return [
    ["unit and larger", [1, 2, 5]],
    ["exact denomination", [n, n + 1]],
    ["empty denominations", []],
    ["unreachable parity", [2, 4]],
    ["duplicate coin", [1, 1, 3]],
    ["one large coin", [n + 1]],
    ["greedy trap", [1, 3, 4]],
    ["different order", [5, 2, 1]],
  ];
}
add<number[]>({
  id: "dp-min-coins",
  statement: (n) =>
    `Input is positive integer coin denominations (duplicates may occur). With unlimited copies, return the minimum coins summing exactly to ${n}, or -1 if impossible.`,
  explanation:
    "An amount table records the best previous amount before each coin; breadth first search reaches amounts by coin count.",
  hint: "Deduplicate denominations, then build reachable amounts from zero. An unreachable target returns -1.",
  inputs: denominationInputs,
  reference: (input, n) => {
    const dp = Array(n + 1).fill(Infinity);
    dp[0] = 0;
    for (let amount = 1; amount <= n; amount++)
      for (const coin of new Set(input))
        if (coin <= amount) dp[amount] = Math.min(dp[amount], dp[amount - coin] + 1);
    return Number.isFinite(dp[n]) ? dp[n] : -1;
  },
  alternative: (input, n) => {
    const seen = new Set([0]);
    let frontier = [0],
      depth = 0;
    while (frontier.length) {
      if (frontier.includes(n)) return depth;
      const next: number[] = [];
      for (const sum of frontier)
        for (const coin of new Set(input)) {
          const to = sum + coin;
          if (to <= n && !seen.has(to)) {
            seen.add(to);
            next.push(to);
          }
        }
      frontier = next;
      depth++;
    }
    return -1;
  },
  wrong: (input, n) => {
    const dp = Array(n + 1).fill(Infinity);
    dp[0] = 0;
    for (let amount = 1; amount <= n; amount++)
      for (const coin of input)
        if (coin < amount) dp[amount] = Math.min(dp[amount], dp[amount - coin] + 1);
    return Number.isFinite(dp[n]) ? dp[n] : -1;
  },
});
add<number[]>({
  id: "dp-coin-combinations",
  statement: (n) =>
    `Input is positive integer coin denominations. Treat duplicate denomination entries as one coin type. Return the number of unordered unlimited-coin combinations summing exactly to ${n}; return 0 if impossible.`,
  explanation:
    "Process coin types outside the amount loop so order does not create extra combinations.",
  hint: "A combination uses a multiset of coin values; 1+2 and 2+1 are the same combination.",
  inputs: denominationInputs,
  reference: (input, n) => {
    const ways = Array(n + 1).fill(0);
    ways[0] = 1;
    for (const coin of new Set(input))
      for (let amount = coin; amount <= n; amount++) ways[amount] += ways[amount - coin];
    return ways[n];
  },
  alternative: (input, n) => {
    const coins = [...new Set(input)].sort((a, b) => a - b);
    const memo = new Map<string, number>();
    function count(i: number, left: number): number {
      if (left === 0) return 1;
      if (i === coins.length || left < 0) return 0;
      const key = i + ":" + left;
      if (memo.has(key)) return memo.get(key)!;
      let total = 0;
      for (let used = 0; used * coins[i]! <= left; used++)
        total += count(i + 1, left - used * coins[i]!);
      memo.set(key, total);
      return total;
    }
    return count(0, n);
  },
  wrong: (input, n) => {
    const ways = Array(n + 1).fill(0);
    ways[0] = 1;
    for (const coin of input)
      for (let amount = coin; amount <= n; amount++) ways[amount] += ways[amount - coin];
    return ways[n];
  },
});
add<number[]>({
  id: "dp-ordered-step-count",
  statement: (n) =>
    `Input is positive integer step lengths; duplicates are one step choice. Starting at 0, count ordered step sequences that land exactly on ${n}. Return 0 when no sequence exists.`,
  explanation: "Unlike unordered coin combinations, each order of steps is a different route.",
  hint: "At each position, sum the route counts from predecessor positions allowed by each distinct step.",
  inputs: denominationInputs,
  reference: (input, n) => {
    const steps = [...new Set(input)];
    const ways = Array(n + 1).fill(0);
    ways[0] = 1;
    for (let at = 1; at <= n; at++)
      for (const step of steps) if (step <= at) ways[at] += ways[at - step];
    return ways[n];
  },
  alternative: (input, n) => {
    const steps = [...new Set(input)];
    const memo = new Map<number, number>();
    function count(left: number): number {
      if (left === 0) return 1;
      if (left < 0) return 0;
      if (memo.has(left)) return memo.get(left)!;
      let total = 0;
      for (const step of steps) total += count(left - step);
      memo.set(left, total);
      return total;
    }
    return count(n);
  },
  wrong: (input, n) => {
    const ways = Array(n + 1).fill(0);
    ways[0] = 1;
    for (const step of input) for (let at = step; at <= n; at++) ways[at] += ways[at - step];
    return ways[n];
  },
});
function subsetInputs(n: number): Entry<number[]>[] {
  return [
    ["exact target", [n, 1, 2]],
    ["two-part target", [Math.floor(n / 2), n - Math.floor(n / 2), n + 1]],
    ["empty list", []],
    ["all too large", [n + 1, n + 2]],
    ["greedy trap", [n - 1, Math.ceil(n / 2), Math.floor(n / 2)]],
    ["duplicate items", [1, 1, n]],
    ["zeros", [0, n, 0]],
    ["small choices", [1, 2, 3, 4]],
    ["single exact item", [n]],
  ];
}
add<number[]>({
  id: "dp-subset-target",
  statement: (n) =>
    `Input is a list of at most 12 nonnegative integer item values, each usable at most once. Return whether some subset sums exactly to ${n}; an empty subset sums to 0.`,
  explanation:
    "A reachable-sums table distinguishes using an item once from reusing it indefinitely.",
  hint: "Update possible sums from the previous items before accepting the next item.",
  inputs: subsetInputs,
  reference: (input, n) => {
    let possible = new Set([0]);
    for (const value of input) {
      const next = new Set(possible);
      for (const sum of possible) if (sum + value <= n) next.add(sum + value);
      possible = next;
    }
    return possible.has(n);
  },
  alternative: (input, n) => {
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let sum = 0;
      for (let i = 0; i < input.length; i++) if (mask & (2 ** i)) sum += input[i]!;
      if (sum === n) return true;
    }
    return false;
  },
  wrong: (input, n) => {
    const possible = new Set([0]);
    for (const value of input.slice(1)) for (const sum of [...possible]) possible.add(sum + value);
    return possible.has(n);
  },
});
add<number[]>({
  id: "dp-best-subset-under",
  statement: (n) =>
    `Input is at most 12 nonnegative integer item values, each usable at most once. Return the greatest subset sum at most ${n}; empty input returns 0.`,
  explanation:
    "Considering all reachable sums avoids a greedy choice that blocks a better combination.",
  hint: "A zero-value item changes no sum, and a value over capacity cannot be selected.",
  inputs: subsetInputs,
  reference: (input, n) => {
    const possible = Array(n + 1).fill(false);
    possible[0] = true;
    for (const value of input)
      for (let sum = n; sum >= value; sum--) if (possible[sum - value]) possible[sum] = true;
    for (let sum = n; sum >= 0; sum--) if (possible[sum]) return sum;
    return 0;
  },
  alternative: (input, n) => {
    let best = 0;
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let sum = 0;
      for (let i = 0; i < input.length; i++) if (mask & (2 ** i)) sum += input[i]!;
      if (sum <= n && sum > best) best = sum;
    }
    return best;
  },
  wrong: (input, n) => {
    let best = 0;
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let sum = 0;
      for (let i = 0; i < input.length; i++) if (mask & (2 ** i)) sum += input[i]!;
      if (sum < n && sum > best) best = sum;
    }
    return best;
  },
});
type KnapsackItem = { weight: number; value: number };
function knapsackInputs(n: number): Entry<KnapsackItem[]>[] {
  return [
    [
      "exact capacity",
      [
        { weight: n, value: n + 3 },
        { weight: 1, value: 1 },
      ],
    ],
    [
      "greedy ratio trap",
      [
        { weight: Math.max(1, n - 1), value: 20 },
        { weight: n, value: 30 },
        { weight: 1, value: 1 },
      ],
    ],
    ["empty items", []],
    ["all too heavy", [{ weight: n + 1, value: 100 }]],
    [
      "zero-weight bonus",
      [
        { weight: 0, value: 4 },
        { weight: n, value: 2 },
      ],
    ],
    [
      "duplicate choices",
      [
        { weight: 1, value: 2 },
        { weight: 1, value: 2 },
        { weight: n, value: 1 },
      ],
    ],
    [
      "negative value ignored",
      [
        { weight: n, value: -5 },
        { weight: 1, value: 1 },
      ],
    ],
    [
      "mixed weights",
      [
        { weight: 2, value: 4 },
        { weight: 3, value: 5 },
        { weight: n, value: 6 },
      ],
    ],
  ];
}
add<KnapsackItem[]>({
  id: "dp-knapsack-value",
  statement: (n) =>
    `Input is at most 12 [{weight,value}] items with nonnegative integer weights and integer values. Each item is usable once. Return the maximum total value whose total weight is at most ${n}; choosing nothing gives 0.`,
  explanation:
    "A descending capacity update prevents reusing the same item; exhaustive subsets provide an independent check.",
  hint: "Zero-weight positive items can be selected once. Negative-value items may be ignored.",
  inputs: knapsackInputs,
  reference: (input, n) => {
    const best = Array(n + 1).fill(0);
    for (const item of input)
      for (let cap = n; cap >= item.weight; cap--)
        best[cap] = Math.max(best[cap], best[cap - item.weight] + item.value);
    return best[n];
  },
  alternative: (input, n) => {
    let best = 0;
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let weight = 0,
        value = 0;
      for (let i = 0; i < input.length; i++)
        if (mask & (2 ** i)) {
          weight += input[i]!.weight;
          value += input[i]!.value;
        }
      if (weight <= n && value > best) best = value;
    }
    return best;
  },
  wrong: (input, n) => {
    let best = 0;
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let weight = 0,
        value = 0;
      for (let i = 0; i < input.length; i++)
        if (mask & (2 ** i)) {
          weight += input[i]!.weight;
          value += input[i]!.value;
        }
      if (weight < n && value > best) best = value;
    }
    return best;
  },
});
function pathGridInputs(n: number): Entry<number[][]>[] {
  return [
    [
      "exact boundary route",
      [
        [1, n],
        [n + 1, 1],
      ],
    ],
    [
      "two equal routes",
      [
        [1, 1],
        [1, 1],
      ],
    ],
    ["empty grid", []],
    ["single allowed cell", [[n]]],
    ["single blocked cell", [[n + 1]]],
    ["narrow row", [[1, n, 1]]],
    ["narrow column", [[1], [n], [1]]],
    [
      "detour around expensive",
      [
        [1, n + 1, 1],
        [1, 1, 1],
        [n + 1, 1, 1],
      ],
    ],
  ];
}
add<number[][]>({
  id: "dp-grid-min-route",
  statement: (n) =>
    `Input is a rectangular grid of positive integer cell costs, possibly empty. Move only right or down from top-left to bottom-right. A cell is blocked if its cost exceeds ${n}; return the minimum sum of visited cell costs, or null when no route exists.`,
  explanation:
    "A grid DP combines best costs from above and left; recursive memoization explores the same DAG independently.",
  hint: "Check whether either endpoint is blocked. Add the destination cell cost once to the cheaper reachable predecessor.",
  inputs: pathGridInputs,
  reference: (input, n) => {
    if (!input.length || !input[0]?.length) return null;
    const rows = input.length,
      cols = input[0]!.length;
    const dp = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (input[r]![c]! > n) continue;
        if (!r && !c) dp[r]![c] = input[r]![c]!;
        else
          dp[r]![c] =
            input[r]![c]! + Math.min(r ? dp[r - 1]![c] : Infinity, c ? dp[r]![c - 1] : Infinity);
      }
    return Number.isFinite(dp[rows - 1]![cols - 1]) ? dp[rows - 1]![cols - 1] : null;
  },
  alternative: (input, n) => {
    if (!input.length || !input[0]?.length) return null;
    const memo = new Map<string, number>();
    function visit(r: number, c: number): number {
      if (r >= input.length || c >= input[0]!.length || input[r]![c]! > n) return Infinity;
      if (r === input.length - 1 && c === input[0]!.length - 1) return input[r]![c]!;
      const key = r + ":" + c;
      if (memo.has(key)) return memo.get(key)!;
      const total = input[r]![c]! + Math.min(visit(r + 1, c), visit(r, c + 1));
      memo.set(key, total);
      return total;
    }
    const cost = visit(0, 0);
    return Number.isFinite(cost) ? cost : null;
  },
  wrong: (input, n) => {
    if (!input.length || !input[0]?.length) return null;
    const memo = new Map<string, number>();
    function visit(r: number, c: number): number {
      if (r >= input.length || c >= input[0]!.length || input[r]![c]! >= n) return Infinity;
      if (r === input.length - 1 && c === input[0]!.length - 1) return input[r]![c]!;
      const key = r + ":" + c;
      if (memo.has(key)) return memo.get(key)!;
      const total = input[r]![c]! + Math.min(visit(r + 1, c), visit(r, c + 1));
      memo.set(key, total);
      return total;
    }
    const cost = visit(0, 0);
    return Number.isFinite(cost) ? cost : null;
  },
});
function lisInputs(n: number): Entry<number[]>[] {
  return [
    ["noncontiguous route", [0, 2 * n, n, 3 * n]],
    ["exact gap", [0, n, 2 * n]],
    ["empty sequence", []],
    ["descending", [3 * n, 2 * n, n, 0]],
    ["duplicates", [n, n, n]],
    ["negative start", [-n, 0, n]],
    ["small gap excluded", [0, n - 1, n, 2 * n]],
    ["late improvement", [0, 3 * n, n, 2 * n, 4 * n]],
  ];
}
add<number[]>({
  id: "dp-spaced-subsequence",
  statement: (n) =>
    `Input is a number array of at most 12 values. Return the length of the longest subsequence in original order where each selected value is at least ${n} greater than the preceding selected value. Empty input returns 0.`,
  explanation:
    "A subsequence may skip values; each endpoint stores its best valid predecessor length.",
  hint: "Compare every earlier selected candidate, not only adjacent input positions.",
  inputs: lisInputs,
  reference: (input, n) => {
    const dp = Array(input.length).fill(1);
    for (let i = 0; i < input.length; i++)
      for (let j = 0; j < i; j++)
        if (input[i]! - input[j]! >= n) dp[i] = Math.max(dp[i], dp[j] + 1);
    return Math.max(0, ...dp);
  },
  alternative: (input, n) => {
    let best = 0;
    for (let mask = 0; mask < 2 ** input.length; mask++) {
      let last: number | undefined,
        count = 0,
        valid = true;
      for (let i = 0; i < input.length; i++)
        if (mask & (2 ** i)) {
          if (last !== undefined && input[i]! - last < n) {
            valid = false;
            break;
          }
          last = input[i];
          count++;
        }
      if (valid && count > best) best = count;
    }
    return best;
  },
  wrong: (input, n) => {
    let best = 0,
      run = 0;
    for (let i = 0; i < input.length; i++) {
      run = i && input[i]! - input[i - 1]! >= n ? run + 1 : 1;
      best = Math.max(best, run);
    }
    return best;
  },
});
type StringPair = { left: string; right: string };
function stringPairInputs(n: number): Entry<StringPair>[] {
  return [
    ["exact prefix length", { left: "a".repeat(n + 1), right: "a".repeat(n + 1) }],
    ["skipped characters", { left: "axb", right: "ab" }],
    ["both empty", { left: "", right: "" }],
    ["one empty", { left: "abc", right: "" }],
    ["reverse order", { left: "abc", right: "cba" }],
    ["repeated letters", { left: "banana", right: "ananas" }],
    ["case sensitive", { left: "Aa", right: "aA" }],
    ["disjoint", { left: "xyz", right: "abc" }],
  ];
}
add<StringPair>({
  id: "dp-common-subsequence",
  statement: (n) =>
    `Input is {left,right} of ASCII strings. Consider only the first ${n} characters of each. Return the length of their longest common subsequence; characters need not be adjacent, and empty input yields 0.`,
  explanation:
    "A matching pair extends a common subsequence; otherwise the best result drops one last character.",
  hint: "A subsequence preserves order while allowing gaps. Apply the prefix limit before comparing.",
  inputs: stringPairInputs,
  reference: (input, n) => {
    const a = input.left.slice(0, n),
      b = input.right.slice(0, n);
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i]![j] =
          a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1] + 1 : Math.max(dp[i - 1]![j], dp[i]![j - 1]);
    return dp[a.length]![b.length];
  },
  alternative: (input, n) => {
    const a = input.left.substring(0, n),
      b = input.right.substring(0, n),
      memo = new Map<string, number>();
    function best(i: number, j: number): number {
      if (i === a.length || j === b.length) return 0;
      const key = i + ":" + j;
      if (memo.has(key)) return memo.get(key)!;
      const result =
        a[i] === b[j] ? 1 + best(i + 1, j + 1) : Math.max(best(i + 1, j), best(i, j + 1));
      memo.set(key, result);
      return result;
    }
    return best(0, 0);
  },
  wrong: (input, _n) => {
    const a = input.left,
      b = input.right,
      dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i]![j] =
          a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1] + 1 : Math.max(dp[i - 1]![j], dp[i]![j - 1]);
    return dp[a.length]![b.length];
  },
});
add<StringPair>({
  id: "dp-weighted-edit-distance",
  statement: (n) =>
    `Input is {left,right} of ASCII strings. Compute minimum edit cost to transform left into right: insertion costs ${n}, deletion costs ${n}, and substitution costs 1; matching characters cost 0. Empty strings are allowed.`,
  explanation:
    "At each pair of prefixes, choose the cheapest insertion, deletion, or substitution.",
  hint: "The empty-string base cases cost length times the insertion or deletion price.",
  inputs: stringPairInputs,
  reference: (input, n) => {
    const a = input.left,
      b = input.right;
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) dp[i]![0] = i * n;
    for (let j = 0; j <= b.length; j++) dp[0]![j] = j * n;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i]![j] = Math.min(
          dp[i - 1]![j] + n,
          dp[i]![j - 1] + n,
          dp[i - 1]![j - 1] + Number(a[i - 1] !== b[j - 1]),
        );
    return dp[a.length]![b.length];
  },
  alternative: (input, n) => {
    const a = input.left,
      b = input.right,
      memo = new Map<string, number>();
    function cost(i: number, j: number): number {
      if (i === a.length) return (b.length - j) * n;
      if (j === b.length) return (a.length - i) * n;
      const key = i + ":" + j;
      if (memo.has(key)) return memo.get(key)!;
      const result = Math.min(
        n + cost(i + 1, j),
        n + cost(i, j + 1),
        Number(a[i] !== b[j]) + cost(i + 1, j + 1),
      );
      memo.set(key, result);
      return result;
    }
    return cost(0, 0);
  },
  wrong: (input, n) => {
    const a = input.left,
      b = input.right;
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        dp[i]![j] = Math.min(
          dp[i - 1]![j] + n,
          dp[i]![j - 1] + n,
          dp[i - 1]![j - 1] + Number(a[i - 1] !== b[j - 1]),
        );
    return dp[a.length]![b.length];
  },
});

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type JsonEntry = {
  path: (string | number)[];
  depth: number;
  kind: "array" | "object" | "number" | "string" | "boolean" | "null";
  value: JsonValue;
};
function nestArray(value: JsonValue, depth: number): JsonValue {
  let result = value;
  for (let i = 0; i < depth; i++) result = [result];
  return result;
}
function nestObject(value: JsonValue, depth: number): JsonValue {
  let result = value;
  for (let i = 0; i < depth; i++) result = { child: result };
  return result;
}
function nestedInputs(n: number): Entry<JsonValue>[] {
  return [
    ["number at exact depth", nestArray(n, n)],
    ["string at exact depth", nestObject("x".repeat(n), n)],
    ["empty collection", []],
    ["null root", null],
    ["mixed branches", { a: [n, "word", null], b: { value: n + 1 }, empty: [] }],
    [
      "reserved object keys",
      Object.fromEntries([
        ["__proto__", n],
        ["constructor", [true, n]],
      ]) as JsonValue,
    ],
    [
      "integer-like object keys",
      Object.fromEntries([
        ["2", n],
        ["1", n],
        ["label", "ok"],
      ]) as JsonValue,
    ],
    ["array siblings", [nestArray(n, n - 1), nestArray(-n, n - 1), false]],
    ["nested empty collections", { left: nestArray([], n), right: nestObject({}, n) }],
  ];
}
function walkJson(input: JsonValue, n: number): JsonEntry[] {
  const out: JsonEntry[] = [];
  function visit(value: JsonValue, path: (string | number)[], depth: number) {
    if (depth > n) return;
    const kind = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    out.push({ path: [...path], depth, kind: kind as JsonEntry["kind"], value });
    if (Array.isArray(value)) value.forEach((child, i) => visit(child, [...path, i], depth + 1));
    else if (value !== null && typeof value === "object")
      for (const [key, child] of Object.entries(value)) visit(child, [...path, key], depth + 1);
  }
  visit(input, [], 0);
  return out;
}
function walkJsonAlternate(input: JsonValue, n: number): JsonEntry[] {
  const out: JsonEntry[] = [];
  const pending: [JsonValue, (string | number)[], number][] = [[input, [], 0]];
  while (pending.length) {
    const [value, path, depth] = pending.pop()!;
    if (depth > n) continue;
    const kind = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    out.push({ path, depth, kind: kind as JsonEntry["kind"], value });
    const children: [string | number, JsonValue][] = Array.isArray(value)
      ? value.map((child, i) => [i, child])
      : value !== null && typeof value === "object"
        ? Object.entries(value)
        : [];
    for (let i = children.length - 1; i >= 0; i--)
      pending.push([children[i]![1], path.concat(children[i]![0]), depth + 1]);
  }
  return out;
}
function nestedTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (entries: JsonEntry[], n: number) => unknown,
  alternative: (entries: JsonEntry[], n: number) => unknown,
) {
  add<JsonValue>({
    id,
    statement: (n) =>
      `Input is any JSON value. Visit the root at depth 0, then array elements by index and object own keys in Object.entries order, depth first. Integer-like keys visit before other string keys. Do not visit nodes deeper than ${n}; include nodes exactly at that depth. A path is an array of string keys or numeric indexes from the root. ${objective}`,
    explanation,
    hint: "The root always counts. Stop descending after the limit, and use own keys so __proto__ is not lost.",
    reference: (input, n) => reference(walkJson(input, n), n),
    alternative: (input, n) => alternative(walkJsonAlternate(input, n), n),
    wrong: (input, n) => reference(walkJson(input, n - 1), n),
    referenceCode: (n) =>
      `const walkJson = ${walkJson.toString()}; return (${reference.toString()})(walkJson(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const walkJsonAlternate = ${walkJsonAlternate.toString()}; return (${alternative.toString()})(walkJsonAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const walkJson = ${walkJson.toString()}; return (${reference.toString()})(walkJson(input, ${n - 1}), ${n});`,
    inputs: nestedInputs,
  });
}
nestedTask(
  "json-number-leaves",
  "Return numeric leaf values in visit order; empty collections yield [].",
  "A numeric value is a leaf even when it is the root.",
  (e) => e.filter((x) => x.kind === "number").map((x) => x.value),
  (e) => {
    const a: number[] = [];
    for (const x of e) if (x.kind === "number") a.push(x.value as number);
    return a;
  },
);
nestedTask(
  "json-string-leaves",
  "Return string leaf values in visit order; no strings yields [].",
  "Object keys are path components, not string leaf values.",
  (e) => e.filter((x) => x.kind === "string").map((x) => x.value),
  (e) => {
    const a: string[] = [];
    for (const x of e) if (x.kind === "string") a.push(x.value as string);
    return a;
  },
);
nestedTask(
  "json-number-paths",
  "Return paths to numeric leaves in visit order; none yields [].",
  "Array indexes stay numeric while object keys stay strings.",
  (e) => e.filter((x) => x.kind === "number").map((x) => x.path),
  (e) => {
    const a: (string | number)[][] = [];
    for (const x of e) if (x.kind === "number") a.push(x.path.slice());
    return a;
  },
);
nestedTask(
  "json-node-count",
  "Return the number of visited nodes, including containers and the root.",
  "A container at the depth limit counts even though its children do not.",
  (e) => e.length,
  (e) => e.reduce((a) => a + 1, 0),
);
nestedTask(
  "json-maximum-depth",
  "Return the deepest visited depth; every JSON input has a root at depth 0.",
  "The deepest visited node may be a container or primitive.",
  (e) => Math.max(...e.map((x) => x.depth)),
  (e) => e.reduce((m, x) => (x.depth > m ? x.depth : m), 0),
);
nestedTask(
  "json-number-total",
  "Return the sum of visited numeric leaves; no numbers yields 0.",
  "Booleans are not numbers for this task.",
  (e) => e.reduce((s, x) => s + (x.kind === "number" ? (x.value as number) : 0), 0),
  (e) =>
    e
      .filter((x) => x.kind === "number")
      .map((x) => x.value as number)
      .reduce((a, b) => a + b, 0),
);
nestedTask(
  "json-object-key-paths",
  "Return paths to visited object properties in visit order, including properties whose values are containers; none yields [].",
  "A property path ends in a string key, including reserved names.",
  (e) => e.filter((x) => typeof x.path.at(-1) === "string").map((x) => x.path),
  (e) => {
    const a: (string | number)[][] = [];
    for (const x of e) if (typeof x.path[x.path.length - 1] === "string") a.push(x.path.slice());
    return a;
  },
);
nestedTask(
  "json-array-lengths",
  "Return lengths of visited arrays in visit order; none yields [].",
  "An array at the depth limit contributes its length even when elements are not visited.",
  (e) => e.filter((x) => x.kind === "array").map((x) => (x.value as JsonValue[]).length),
  (e) => {
    const a: number[] = [];
    for (const x of e) if (Array.isArray(x.value)) a.push(x.value.length);
    return a;
  },
);
nestedTask(
  "json-limit-depth-paths",
  "Return paths of all nodes visited at exactly the depth limit; none yields [].",
  "The limit is inclusive, so boundary nodes remain observable.",
  (e, n) => e.filter((x) => x.depth === n).map((x) => x.path),
  (e, n) => {
    const a: (string | number)[][] = [];
    for (const x of e) if (x.path.length === n) a.push(x.path.slice());
    return a;
  },
);
nestedTask(
  "json-first-large-number",
  "Return the first visited numeric leaf at least the depth limit, or null when none qualifies.",
  "Compare numeric leaf values only after depth-limited traversal.",
  (e, n) => e.find((x) => x.kind === "number" && (x.value as number) >= n)?.value ?? null,
  (e, n) => {
    for (const x of e) if (typeof x.value === "number" && x.value >= n) return x.value;
    return null;
  },
);

type BracketView = {
  valid: boolean;
  error: number | null;
  maxDepth: number;
  depths: number[];
  pairs: [number, number][];
  complete: number[];
  remaining: string[];
};
function bracketInputs(n: number): Entry<string>[] {
  return [
    ["exact depth", "(".repeat(n) + ")".repeat(n)],
    ["one above depth", "[".repeat(n + 1) + "]".repeat(n + 1)],
    ["empty text", ""],
    ["unexpected close", ")[]"],
    ["mismatched type", "([)]"],
    ["unclosed opening", "{".repeat(n)],
    ["multiple groups", "{}[]()"],
    ["ordinary text", `a(${"[".repeat(n)}x${"]".repeat(n)})b`],
    ["mixed exact group", "[".repeat(n) + "]".repeat(n) + "{}"],
  ];
}
function bracketParse(text: string, n: number): BracketView {
  const opens = "([{",
    closes = ")]}",
    stack: [string, number][] = [];
  const pairs: [number, number][] = [],
    complete: number[] = [],
    depths: number[] = [];
  let error: number | null = null,
    maxDepth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    const opening = opens.indexOf(ch),
      closing = closes.indexOf(ch);
    if (opening >= 0) {
      if (stack.length === n) {
        error = i;
        break;
      }
      stack.push([ch, i]);
      maxDepth = Math.max(maxDepth, stack.length);
      depths.push(stack.length);
    } else if (closing >= 0) {
      if (!stack.length || opens.indexOf(stack.at(-1)![0]) !== closing) {
        error = i;
        break;
      }
      const start = stack.pop()![1];
      pairs.push([start, i]);
      depths.push(stack.length);
      if (!stack.length) complete.push(i);
    }
  }
  if (error === null && stack.length) error = text.length;
  return {
    valid: error === null,
    error,
    maxDepth,
    depths,
    pairs,
    complete,
    remaining: stack.map((x) => x[0]),
  };
}
function bracketParseAlternate(text: string, n: number): BracketView {
  const expected: string[] = [],
    positions: number[] = [],
    depths: number[] = [],
    pairs: [number, number][] = [],
    complete: number[] = [];
  let error: number | null = null,
    maxDepth = 0;
  const matching: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  for (let at = 0; at < text.length; at++) {
    const ch = text.charAt(at);
    if (Object.hasOwn(matching, ch)) {
      if (expected.length + 1 > n) {
        error = at;
        break;
      }
      expected.push(matching[ch]!);
      positions.push(at);
      if (expected.length > maxDepth) maxDepth = expected.length;
      depths.push(expected.length);
    } else if (ch === ")" || ch === "]" || ch === "}") {
      if (expected.at(-1) !== ch) {
        error = at;
        break;
      }
      expected.pop();
      const start = positions.pop()!;
      pairs.push([start, at]);
      depths.push(expected.length);
      if (expected.length === 0) complete.push(at);
    }
  }
  if (error === null && expected.length) error = text.length;
  const reverse: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  return {
    valid: error === null,
    error,
    maxDepth,
    depths,
    pairs,
    complete,
    remaining: expected.map((x) => reverse[x]!),
  };
}
function bracketTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (view: BracketView, n: number) => unknown,
  alternative: (view: BracketView, n: number) => unknown,
) {
  add<string>({
    id,
    statement: (n) =>
      `Input is ASCII text containing (), [], and {} brackets; ignore all other characters. Process brackets left to right with maximum allowed nesting depth ${n}. Stop at the first unexpected or mismatched close, or opening that would exceed the limit. If input ends with unmatched opens, the error index is text length. Indexes are zero-based positions in the original text. ${objective}`,
    explanation,
    hint: "Track opener types and their positions. A depth exactly at the limit is valid, and a closing bracket reduces depth only after matching.",
    reference: (input, n) => reference(bracketParse(input, n), n),
    alternative: (input, n) => alternative(bracketParseAlternate(input, n), n),
    wrong: (input, n) => reference(bracketParse(input, n - 1), n),
    referenceCode: (n) =>
      `const bracketParse = ${bracketParse.toString()}; return (${reference.toString()})(bracketParse(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const bracketParseAlternate = ${bracketParseAlternate.toString()}; return (${alternative.toString()})(bracketParseAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const bracketParse = ${bracketParse.toString()}; return (${reference.toString()})(bracketParse(input, ${n - 1}), ${n});`,
    inputs: bracketInputs,
  });
}
bracketTask(
  "bracket-sequence-valid",
  "Return true only if all brackets match, depth stays within limit, and no opener remains; empty text is valid.",
  "Balanced nesting requires matching types as well as equal counts.",
  (v) => v.valid,
  (v) => v.error === null,
);
bracketTask(
  "bracket-first-error",
  "Return the first error index, or null for a valid sequence.",
  "An unfinished opener is reported at the end of text.",
  (v) => v.error,
  (v) => (v.valid ? null : v.error),
);
bracketTask(
  "bracket-peak-depth",
  "Return the greatest successfully reached bracket depth before stopping; empty text returns 0.",
  "The opening that exceeds the limit is not accepted.",
  (v) => v.maxDepth,
  (v) => Math.max(0, ...v.depths),
);
bracketTask(
  "bracket-matched-pairs",
  "Return [openingIndex,closingIndex] pairs in the order they close, stopping at the first error; empty returns [].",
  "Nested pairs close in inner-to-outer order.",
  (v) => v.pairs,
  (v) => v.pairs.map((pair) => pair.slice()),
);
bracketTask(
  "bracket-depth-trace",
  "Return depth after each successfully processed bracket before stopping; ordinary text contributes no entry; empty returns [].",
  "A mismatched or over-depth bracket does not add to the trace.",
  (v) => v.depths,
  (v) => v.depths.slice(),
);
bracketTask(
  "bracket-complete-indexes",
  "Return closing indexes that finish a top-level group before any error; empty returns [].",
  "A group completes when the matching stack becomes empty.",
  (v) => v.complete,
  (v) => v.complete.slice(),
);
bracketTask(
  "bracket-remaining-openers",
  "Return unmatched opener characters from outermost to innermost when processing stops; empty returns [].",
  "The stack remains observable after an error.",
  (v) => v.remaining,
  (v) => v.remaining.slice(),
);
bracketTask(
  "bracket-matched-count",
  "Return the number of pairs closed before processing stops; empty returns 0.",
  "Partially processed input may contain valid pairs before an error.",
  (v) => v.pairs.length,
  (v) => v.pairs.reduce((a) => a + 1, 0),
);
bracketTask(
  "bracket-first-complete",
  "Return the first closing index of a completed top-level group, or null; empty returns null.",
  "A group can complete before a later error.",
  (v) => v.complete[0] ?? null,
  (v) => (v.complete.length ? v.complete.at(0) : null),
);
bracketTask(
  "bracket-top-level-spans",
  "Return [start,end) spans of completed top-level groups in completion order; empty returns [].",
  "The closing index is excluded from each span's end, so add one.",
  (v) => v.complete.map((end) => [v.pairs.find((pair) => pair[1] === end)![0], end + 1]),
  (v) => {
    const a: number[][] = [];
    for (const end of v.complete) {
      for (const [start, finish] of v.pairs)
        if (finish === end) {
          a.push([start, end + 1]);
          break;
        }
    }
    return a;
  },
);

function mazeInputs(n: number): Entry<number[][]>[] {
  return [
    [
      "exact-cell route",
      [
        [1, n],
        [n + 1, 1],
      ],
    ],
    [
      "disconnected exact cell",
      [
        [1, n + 1],
        [n + 1, n],
      ],
    ],
    ["empty grid", []],
    ["single allowed", [[n]]],
    ["single blocked", [[n + 1]]],
    [
      "open rectangle",
      [
        [1, 1, 1],
        [1, n, 1],
        [1, 1, 1],
      ],
    ],
    [
      "wall detour",
      [
        [1, n + 1, 1],
        [1, n, 1],
        [1, 1, 1],
      ],
    ],
    [
      "blocked source",
      [
        [n + 1, 1],
        [1, n],
      ],
    ],
  ];
}
function mazeDistances(grid: number[][], n: number): (number | null)[][] {
  if (!grid.length || !grid[0]?.length) return [];
  const rows = grid.length,
    cols = grid[0]!.length;
  const distance: (number | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null));
  if (grid[0]![0]! > n) return distance;
  distance[0]![0] = 0;
  const queue: [number, number][] = [[0, 0]];
  for (let head = 0; head < queue.length; head++) {
    const [r, c] = queue[head]!;
    for (const [dr, dc] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nr = r + dr,
        nc = c + dc;
      if (
        nr < 0 ||
        nr >= rows ||
        nc < 0 ||
        nc >= cols ||
        grid[nr]![nc]! > n ||
        distance[nr]![nc] !== null
      )
        continue;
      distance[nr]![nc] = distance[r]![c]! + 1;
      queue.push([nr, nc]);
    }
  }
  return distance;
}
function mazeDistancesAlternate(grid: number[][], n: number): (number | null)[][] {
  if (!grid.length || !grid[0]?.length) return [];
  const rows = grid.length,
    cols = grid[0]!.length;
  const d = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
  if (grid[0]![0]! <= n) d[0]![0] = 0;
  for (let round = 0; round < rows * cols; round++) {
    let changed = false;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        if (grid[r]![c]! > n) continue;
        const near = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ];
        for (const [rr, cc] of near)
          if (
            rr >= 0 &&
            rr < rows &&
            cc >= 0 &&
            cc < cols &&
            grid[rr]![cc]! <= n &&
            d[rr]![cc] + 1 < d[r]![c]
          ) {
            d[r]![c] = d[rr]![cc] + 1;
            changed = true;
          }
      }
    if (!changed) break;
  }
  return d.map((row) => row.map((value) => (Number.isFinite(value) ? value : null)));
}
function mazeTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (dist: (number | null)[][], grid: number[][], n: number) => unknown,
  alternative: (dist: (number | null)[][], grid: number[][], n: number) => unknown,
) {
  add<number[][]>({
    id,
    statement: (n) =>
      `Input is a rectangular grid of positive integer cell costs, possibly empty. A cell is passable when its cost is at most ${n}. Starting at top-left if passable, move up, down, left, or right with one step per move. Unreachable cells have null distance. ${objective}`,
    explanation,
    hint: "A breadth-first search reaches each passable cell in minimum steps. A blocked source leaves every distance null.",
    reference: (input, n) => reference(mazeDistances(input, n), input, n),
    alternative: (input, n) => alternative(mazeDistancesAlternate(input, n), input, n),
    wrong: (input, n) => reference(mazeDistances(input, n - 1), input, n),
    referenceCode: (n) =>
      `const mazeDistances = ${mazeDistances.toString()}; return (${reference.toString()})(mazeDistances(input, ${n}), input, ${n});`,
    alternativeCode: (n) =>
      `const mazeDistancesAlternate = ${mazeDistancesAlternate.toString()}; return (${alternative.toString()})(mazeDistancesAlternate(input, ${n}), input, ${n});`,
    wrongCode: (n) =>
      `const mazeDistances = ${mazeDistances.toString()}; return (${reference.toString()})(mazeDistances(input, ${n - 1}), input, ${n});`,
    inputs: mazeInputs,
  });
}
mazeTask(
  "maze-distance-grid",
  "Return the complete grid of shortest step counts, with null for blocked or unreachable cells; empty grid returns [].",
  "Every cell has a shortest hop distance from the source or null.",
  (d) => d,
  (d) => d.map((row) => row.slice()),
);
mazeTask(
  "maze-reachable-coordinates",
  "Return [row,column] for reachable cells in row-major order; empty returns [].",
  "Row-major output differs from search visitation order.",
  (d) => d.flatMap((row, r) => row.flatMap((value, c) => (value === null ? [] : [[r, c]]))),
  (d) => {
    const a: number[][] = [];
    for (let r = 0; r < d.length; r++)
      for (let c = 0; c < d[r]!.length; c++) if (d[r]![c] !== null) a.push([r, c]);
    return a;
  },
);
mazeTask(
  "maze-reachable-count",
  "Count reachable cells, including a passable source; empty returns 0.",
  "A passable but walled-off cell does not count.",
  (d) => d.flat().filter((x) => x !== null).length,
  (d) =>
    d.reduce<number>(
      (sum, row) => sum + row.reduce<number>((a, x) => a + Number(x !== null), 0),
      0,
    ),
);
mazeTask(
  "maze-unreachable-passable",
  "Return coordinates of passable cells unreachable from the source, row-major; empty returns [].",
  "Blocked cells are excluded from the unreachable-passable list.",
  (d, g, n) =>
    d.flatMap((row, r) =>
      row.flatMap((value, c) => (value === null && g[r]![c]! <= n ? [[r, c]] : [])),
    ),
  (d, g, n) => {
    const a: number[][] = [];
    for (let r = 0; r < g.length; r++)
      for (let c = 0; c < g[r]!.length; c++)
        if (g[r]![c]! <= n && d[r]![c] === null) a.push([r, c]);
    return a;
  },
);
mazeTask(
  "maze-target-steps",
  "Return shortest steps to bottom-right, or null for empty or unreachable target.",
  "A target may be passable yet unreachable behind walls.",
  (d) => d.at(-1)?.at(-1) ?? null,
  (d) => (d.length && d[0]!.length ? d[d.length - 1]![d[0]!.length - 1] : null),
);
mazeTask(
  "maze-farthest-steps",
  "Return the maximum finite shortest distance, or null if no cell is reachable.",
  "The farthest reachable cell may differ from bottom-right.",
  (d) => {
    const a = d.flat().filter((x): x is number => x !== null);
    return a.length ? Math.max(...a) : null;
  },
  (d) => {
    let best: number | null = null;
    for (const row of d)
      for (const x of row) if (x !== null && (best === null || x > best)) best = x;
    return best;
  },
);
mazeTask(
  "maze-distance-total",
  "Sum all finite shortest distances; empty or wholly unreachable returns 0.",
  "Each reachable cell contributes its minimum number of moves.",
  (d) => d.flat().reduce<number>((a, x) => a + (x ?? 0), 0),
  (d) => {
    let sum = 0;
    for (const row of d) for (const x of row) if (x !== null) sum += x;
    return sum;
  },
);
mazeTask(
  "maze-distance-layers",
  "Return arrays of row-major coordinates grouped by distance 0,1,...; empty or blocked source returns [].",
  "A breadth-first layer contains all cells with the same shortest distance.",
  (d) => {
    const a: number[][][] = [];
    d.forEach((row, r) =>
      row.forEach((x, c) => {
        if (x !== null) (a[x] ??= []).push([r, c]);
      }),
    );
    return a;
  },
  (d) => {
    const cells: [number, number, number][] = [];
    for (let r = 0; r < d.length; r++)
      for (let c = 0; c < d[r]!.length; c++) if (d[r]![c] !== null) cells.push([d[r]![c]!, r, c]);
    cells.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const a: number[][][] = [];
    for (const [level, r, c] of cells) (a[level] ??= []).push([r, c]);
    return a;
  },
);
mazeTask(
  "maze-right-edge-reachable",
  "Return row indexes whose rightmost cell is reachable, ascending; empty returns [].",
  "Only the last column of each row contributes.",
  (d) => d.flatMap((row, r) => (row.at(-1) !== null && row.length ? [r] : [])),
  (d) => {
    const a: number[] = [];
    for (let r = 0; r < d.length; r++)
      if (d[r]!.length && d[r]![d[r]!.length - 1] !== null) a.push(r);
    return a;
  },
);
mazeTask(
  "maze-boundary-reachable-count",
  "Count reachable cells on the outer border, counting corners once; empty returns 0.",
  "Every border coordinate contributes at most one cell.",
  (d) =>
    d.reduce(
      (a, row, r) =>
        a +
        row.filter(
          (x, c) =>
            x !== null && (r === 0 || r === d.length - 1 || c === 0 || c === row.length - 1),
        ).length,
      0,
    ),
  (d) => {
    let total = 0;
    for (let r = 0; r < d.length; r++)
      for (let c = 0; c < d[r]!.length; c++)
        if (
          d[r]![c] !== null &&
          (r === 0 || r === d.length - 1 || c === 0 || c === d[r]!.length - 1)
        )
          total++;
    return total;
  },
);

type Job = { id: string; release: number; deadline: number; duration: number };
type Scheduled = {
  id: string;
  index: number;
  start: number;
  finish: number;
  wait: number;
  duration: number;
};
type Rejected = { id: string; index: number; reason: "duration" | "deadline" };
type ScheduleView = {
  accepted: Scheduled[];
  rejected: Rejected[];
  idle: [number, number][];
  finalTime: number;
};
function jobInputs(n: number): Entry<Job[]>[] {
  return [
    ["exact duration with idle", [{ id: "a", release: 2, deadline: 2 + n, duration: n }]],
    [
      "two waiting jobs",
      [
        { id: "a", release: 0, deadline: n, duration: n },
        { id: "b", release: 0, deadline: 2 * n, duration: n },
      ],
    ],
    ["empty queue", []],
    ["overlong duration", [{ id: "too-long", release: 0, deadline: n + 2, duration: n + 1 }]],
    ["deadline rejection", [{ id: "late", release: 1, deadline: 1, duration: n }]],
    [
      "out of input order",
      [
        { id: "later", release: 3, deadline: 3 + n, duration: n },
        { id: "earlier", release: 0, deadline: n, duration: n },
      ],
    ],
    [
      "reserved IDs",
      [
        { id: "__proto__", release: 0, deadline: n, duration: n },
        { id: "constructor", release: 0, deadline: 2 * n, duration: n },
      ],
    ],
    [
      "skip then accept",
      [
        { id: "miss", release: 0, deadline: n - 1, duration: n },
        { id: "take", release: 1, deadline: 1 + n, duration: n },
      ],
    ],
  ];
}
function scheduleJobs(input: Job[], n: number): ScheduleView {
  const ordered = input
    .map((job, index) => ({ ...job, index }))
    .sort((a, b) => a.release - b.release || a.index - b.index);
  const accepted: Scheduled[] = [],
    rejected: Rejected[] = [],
    idle: [number, number][] = [];
  let clock = 0;
  for (const job of ordered) {
    if (job.duration > n) {
      rejected.push({ id: job.id, index: job.index, reason: "duration" });
      continue;
    }
    const start = Math.max(clock, job.release),
      finish = start + job.duration;
    if (finish > job.deadline) {
      rejected.push({ id: job.id, index: job.index, reason: "deadline" });
      continue;
    }
    if (start > clock) idle.push([clock, start]);
    accepted.push({
      id: job.id,
      index: job.index,
      start,
      finish,
      wait: start - job.release,
      duration: job.duration,
    });
    clock = finish;
  }
  return { accepted, rejected, idle, finalTime: clock };
}
function scheduleJobsAlternate(input: Job[], n: number): ScheduleView {
  const remaining = input.map((job, index) => ({ job, index }));
  const accepted: Scheduled[] = [],
    rejected: Rejected[] = [],
    idle: [number, number][] = [];
  let time = 0;
  while (remaining.length) {
    let next = 0;
    for (let i = 1; i < remaining.length; i++)
      if (
        remaining[i]!.job.release < remaining[next]!.job.release ||
        (remaining[i]!.job.release === remaining[next]!.job.release &&
          remaining[i]!.index < remaining[next]!.index)
      )
        next = i;
    const { job, index } = remaining.splice(next, 1)[0]!;
    if (job.duration > n) {
      rejected.push({ id: job.id, index, reason: "duration" });
      continue;
    }
    const start = time > job.release ? time : job.release;
    if (start + job.duration > job.deadline) {
      rejected.push({ id: job.id, index, reason: "deadline" });
      continue;
    }
    if (start > time) idle.push([time, start]);
    accepted.push({
      id: job.id,
      index,
      start,
      finish: start + job.duration,
      wait: start - job.release,
      duration: job.duration,
    });
    time = start + job.duration;
  }
  return { accepted, rejected, idle, finalTime: time };
}
function jobTask(
  id: string,
  objective: string,
  explanation: string,
  reference: (view: ScheduleView, n: number) => unknown,
  alternative: (view: ScheduleView, n: number) => unknown,
  wrong?: (view: ScheduleView, n: number) => unknown,
) {
  add<Job[]>({
    id,
    statement: (n) =>
      `Input is [{id,release,deadline,duration}] with string IDs, nonnegative integer times, and positive integer durations. Process jobs by ascending release, breaking ties by original index, on one machine starting at time 0. Reject a job if duration exceeds ${n}; otherwise start at max(machine time,release), and reject if finish would exceed deadline. Rejections do not move machine time. ${objective}`,
    explanation,
    hint: "Sort by release and retain original indexes for ties. Only an accepted job advances machine time; exact deadline finishes qualify.",
    reference: (input, n) => reference(scheduleJobs(input, n), n),
    alternative: (input, n) => alternative(scheduleJobsAlternate(input, n), n),
    wrong: (input, n) =>
      wrong ? wrong(scheduleJobs(input, n), n) : reference(scheduleJobs(input, n - 1), n),
    referenceCode: (n) =>
      `const scheduleJobs = ${scheduleJobs.toString()}; return (${reference.toString()})(scheduleJobs(input, ${n}), ${n});`,
    alternativeCode: (n) =>
      `const scheduleJobsAlternate = ${scheduleJobsAlternate.toString()}; return (${alternative.toString()})(scheduleJobsAlternate(input, ${n}), ${n});`,
    wrongCode: (n) =>
      `const scheduleJobs = ${scheduleJobs.toString()}; return (${(wrong ?? reference).toString()})(scheduleJobs(input, ${wrong ? n : n - 1}), ${n});`,
    inputs: jobInputs,
  });
}
jobTask(
  "schedule-accepted-ids",
  "Return accepted job IDs in processing order; empty returns [].",
  "Admitted jobs may appear in a different order than input.",
  (v) => v.accepted.map((x) => x.id),
  (v) => {
    const a: string[] = [];
    for (const x of v.accepted) a.push(x.id);
    return a;
  },
);
jobTask(
  "schedule-rejected-ids",
  "Return rejected job IDs in processing order; empty returns [].",
  "Duration and deadline rejections both appear.",
  (v) => v.rejected.map((x) => x.id),
  (v) => {
    const a: string[] = [];
    for (const x of v.rejected) a.push(x.id);
    return a;
  },
);
jobTask(
  "schedule-start-times",
  "Return start times of accepted jobs in processing order; empty returns [].",
  "A machine may wait for release or for earlier admitted work.",
  (v) => v.accepted.map((x) => x.start),
  (v) => {
    const a: number[] = [];
    for (const x of v.accepted) a.push(x.start);
    return a;
  },
);
jobTask(
  "schedule-finish-times",
  "Return finish times of accepted jobs in processing order; empty returns [].",
  "A finish exactly at the deadline is allowed.",
  (v) => v.accepted.map((x) => x.finish),
  (v) => {
    const a: number[] = [];
    for (const x of v.accepted) a.push(x.start + x.duration);
    return a;
  },
);
jobTask(
  "schedule-idle-spans",
  "Return positive-length machine idle intervals [start,end] before accepted jobs; empty returns [].",
  "Rejected jobs never create a service interval or advance time.",
  (v) => v.idle,
  (v) => v.idle.map((x) => x.slice()),
);
jobTask(
  "schedule-makespan",
  "Return the finish time of the last accepted job, or 0 when none are accepted.",
  "Makespan is based on admitted work, not the latest release.",
  (v) => v.finalTime,
  (v) => v.accepted.at(-1)?.finish ?? 0,
);
jobTask(
  "schedule-busy-time",
  "Sum durations of accepted jobs; empty returns 0.",
  "Busy time excludes idle gaps and rejected jobs.",
  (v) => v.accepted.reduce((s, x) => s + x.duration, 0),
  (v) => v.accepted.map((x) => x.finish - x.start).reduce((a, b) => a + b, 0),
);
jobTask(
  "schedule-maximum-wait",
  "Return the largest wait from release to start among accepted jobs, or 0 when none are accepted.",
  "A job can wait even though it met its deadline.",
  (v) => Math.max(0, ...v.accepted.map((x) => x.wait)),
  (v) => {
    let longest = 0;
    for (const x of v.accepted) if (x.wait > longest) longest = x.wait;
    return longest;
  },
);
jobTask(
  "schedule-first-accepted",
  "Return the ID of the first accepted job, or null when none are accepted.",
  "A rejected early job does not determine the first admitted ID.",
  (v) => v.accepted[0]?.id ?? null,
  (v) => (v.accepted.length ? v.accepted.at(0)!.id : null),
);
jobTask(
  "schedule-rejection-reasons",
  "Return [id,reason] pairs for rejected jobs in processing order; empty returns [].",
  "Check duration before deadline to choose the documented reason.",
  (v) => v.rejected.map((x) => [x.id, x.reason]),
  (v) => {
    const a: string[][] = [];
    for (const x of v.rejected) a.push([x.id, x.reason]);
    return a;
  },
);

export const wave4FamilyBuilders: Record<string, (n: number) => VariantSpec> = Object.fromEntries(
  definitions.map(({ id, build }) => [id, build]),
);

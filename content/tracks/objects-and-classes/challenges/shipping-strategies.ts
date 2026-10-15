import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// Leave everything below as it is.
// Two ready-made strategies. A strategy is an object with a name and a cost(order)
// method; an order is { weight } in kg and { subtotal } in cents.
const flat = { name: "flat", cost: () => 499 };
const byWeight = {
  name: "by weight",
  perKg: 120,
  cost(order) {
    return 199 + this.perKg * Math.ceil(order.weight);
  },
};

// The tests call planShipping. picks names the strategy to use for each quote.
function planShipping(order, picks) {
  const choices = {
    flat,
    weight: byWeight,
    free: freeOver(5000, byWeight),
    cheapest: cheapestOf([flat, byWeight, freeOver(5000, flat)]),
  };
  const shipping = new Shipping(flat);
  return picks.map((pick) => {
    shipping.use(choices[pick]);
    return shipping.quote(order);
  });
}
`;

export default defineChallenge({
  id: "shipping-strategies",
  track: "objects-and-classes",
  title: "Swap the shipping rule",
  difficulty: "medium",
  access: "pro",
  concepts: ["composition", "strategy-object", "delegation", "classes", "this"],
  statement: `A shop has several ways of pricing delivery, and it changes them for sales and holidays. Instead of a subclass for every rule, the checkout **has** a pricing rule that can be swapped at any time. An object that holds one interchangeable piece of behaviour like this is a **strategy object**.

A strategy is any object with a \`name\` and a \`cost(order)\` method that returns cents. An order looks like \`{ weight: 2.5, subtotal: 3200 }\` (kg and cents). The starter has two: \`flat\` (always 499) and \`byWeight\` (199 plus 120 per started kg).

Write three things:

1. **\`class Shipping\`.** \`new Shipping(strategy)\` stores a strategy; \`use(strategy)\` swaps it; \`quote(order)\` returns \`"<name>: <cost>"\`, asking the current strategy for both. Call \`cost\` **on the strategy**, so methods that use \`this\` still work.
2. **\`freeOver(limit, fallback)\`** returns a new strategy named \`"free over <limit>"\`: it costs \`0\` when the subtotal is at least \`limit\`, and otherwise whatever \`fallback\` costs.
3. **\`cheapestOf(strategies)\`** returns a new strategy named \`"cheapest"\` that costs the lowest of the given strategies' costs.

The starter includes \`planShipping(order, picks)\`, which quotes one order with a strategy per pick: \`"flat"\`, \`"weight"\`, \`"free"\` (free over 5000, otherwise by weight) or \`"cheapest"\` (of flat, by weight, and free over 5000 with a flat fallback). The tests call \`planShipping\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`planShipping({ weight: 2.5, subtotal: 3200 }, ["flat", "weight"])\` | \`["flat: 499", "by weight: 559"]\` |
| \`planShipping({ weight: 1, subtotal: 6000 }, ["free", "cheapest"])\` | \`["free over 5000: 0", "cheapest: 0"]\` |`,
  functionName: "planShipping",
  starter: `class Shipping {
  // 1. constructor(strategy) stores the strategy; use(strategy) swaps it.
  // 2. quote(order) returns "<name>: <cost>". Call cost as a method of the
  //    strategy: taking it off the object first would lose its this.
}

function freeOver(limit, fallback) {
  // 3. Return { name, cost(order) { ... } }: 0 at or above the limit,
  //    otherwise the fallback's cost.
}

function cheapestOf(strategies) {
  // 4. Return { name: "cheapest", cost(order) { ... } } using the lowest cost.
}

${DRIVER}`,
  visibleTests: [
    {
      args: [{ weight: 2.5, subtotal: 3200 }, ["flat", "weight"]],
      expected: ["flat: 499", "by weight: 559"],
    },
    {
      args: [{ weight: 1, subtotal: 6000 }, ["free", "cheapest"]],
      expected: ["free over 5000: 0", "cheapest: 0"],
    },
  ],
  hiddenTests: [
    { args: [{ weight: 1, subtotal: 100 }, []], expected: [], label: "no quotes asked for" },
    {
      args: [{ weight: 3, subtotal: 5000 }, ["free"]],
      expected: ["free over 5000: 0"],
      label: "a subtotal exactly at the limit ships free",
    },
    {
      args: [{ weight: 3, subtotal: 4999 }, ["free"]],
      expected: ["free over 5000: 559"],
      label: "one cent below the limit uses the fallback",
    },
    {
      args: [{ weight: 0.4, subtotal: 1000 }, ["cheapest", "weight", "flat"]],
      expected: ["cheapest: 319", "by weight: 319", "flat: 499"],
      label: "a light parcel: by weight is cheapest",
    },
    {
      args: [{ weight: 9.2, subtotal: 2000 }, ["cheapest", "weight"]],
      expected: ["cheapest: 499", "by weight: 1399"],
      label: "a heavy parcel: flat is cheapest",
    },
    {
      args: [{ weight: 2, subtotal: 100 }, ["weight", "flat", "weight"]],
      expected: ["by weight: 439", "flat: 499", "by weight: 439"],
      label: "swapping back and forth",
    },
  ],
  solution: `class Shipping {
  constructor(strategy) {
    this.strategy = strategy;
  }

  use(strategy) {
    this.strategy = strategy;
  }

  quote(order) {
    return \`\${this.strategy.name}: \${this.strategy.cost(order)}\`;
  }
}

function freeOver(limit, fallback) {
  return {
    name: \`free over \${limit}\`,
    cost(order) {
      return order.subtotal >= limit ? 0 : fallback.cost(order);
    },
  };
}

function cheapestOf(strategies) {
  return {
    name: "cheapest",
    cost(order) {
      return Math.min(...strategies.map((strategy) => strategy.cost(order)));
    },
  };
}

${DRIVER}`,
  explanation: `\`Shipping\` does not know how any price is worked out. It **delegates**: \`quote\` asks whichever strategy it holds right now. New rules need no change to \`Shipping\` at all, which is the point of composition over inheritance: a \`FlatShipping\`, \`WeightShipping\` and \`FreeOverShipping\` family of subclasses could not be swapped on a live checkout, and could not be combined.

\`freeOver\` and \`cheapestOf\` show the real power of the idea: they build **new strategies out of other strategies**. Each returns a small object whose \`cost\` method calls the strategies it was given, which it remembers through a closure.

The \`this\` detail matters. \`byWeight.cost\` reads \`this.perKg\`, so it must be called as \`strategy.cost(order)\`. Writing \`const cost = strategy.cost; cost(order)\` takes the function off its object, and \`this\` becomes \`undefined\`. The same applies inside \`freeOver\` and \`cheapestOf\`: they call \`fallback.cost(order)\` and \`strategy.cost(order)\`, never a loose copy.

\`order.subtotal >= limit\` uses \`>=\` because "free over 5000" in shop language includes exactly 5000; a hidden test sits on each side of that line.`,
  alternative: {
    code: `class Shipping {
  #strategy;

  constructor(strategy) {
    this.#strategy = strategy;
  }

  use(strategy) {
    this.#strategy = strategy;
    return this;
  }

  quote(order) {
    const { name } = this.#strategy;
    return \`\${name}: \${this.#strategy.cost(order)}\`;
  }
}

const freeOver = (limit, fallback) => ({
  name: \`free over \${limit}\`,
  cost: (order) => (order.subtotal >= limit ? 0 : fallback.cost(order)),
});

const cheapestOf = (strategies) => ({
  name: "cheapest",
  cost: (order) =>
    strategies.reduce((best, strategy) => Math.min(best, strategy.cost(order)), Infinity),
});

${DRIVER}`,
    note: "The strategy is kept private and use returns this so calls can be chained. The combined strategies are written with arrows: they never use this themselves, and they call the strategies they wrap as methods, so byWeight still gets its this.",
  },
});

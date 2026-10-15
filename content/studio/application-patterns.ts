import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "reducer-action-contract",
    bugDistractors: [
      "Every action must change state",
      "Deposit should subtract",
      "State should be numeric",
    ],
    title: "Reducer action contract",
    lesson: "modern-javascript/structuring-programs",
    summary: "Describe state changes with explicit actions.",
    mechanism:
      "A reducer takes the current state and an action, then returns the next state. The action type names the transition, while action data carries only what that transition needs.",
    limit:
      "Keep reducers deterministic and avoid hidden reads or side effects. Unknown actions should have a deliberate policy, such as returning the existing state or throwing during development.",
    analogy: [
      "A clerk processes a labeled form against the current ledger.",
      "Ledger = state",
      "Form = action",
      "The clerk cannot reproduce the result if the form silently depends on outside gossip.",
    ],
    code: "function reduce(state,action){if(action.type==='deposit')return {...state,cents:state.cents+action.cents};return state}\nconst first={cents:100};const next=reduce(first,{type:'deposit',cents:50});\nconsole.log(first.cents);console.log(next.cents);",
    output: "100\n150",
    steps: [
      "The deposit action carries fifty cents.",
      "The reducer returns a new state with 150 cents.",
      "The original state remains at 100 cents.",
    ],
    question: [
      "What belongs in a reducer action?",
      "A named transition and its required data",
      "A DOM element to mutate",
      "The complete browser history",
      "A timer callback for every action",
    ],
    bug: [
      "function reduce(state,action){if(action.type==='deposit')state.cents+=action.cents;return state}\nconst old={cents:100};reduce(old,{type:'deposit',cents:50});",
      "What state guarantee is broken?",
      "The reducer mutates the caller's original state",
      "Return a new state value for the changed branch.",
    ],
    compare: [
      "Direct mutation",
      "const state={cents:100};state.cents+=50;console.log(state.cents);",
      "Direct mutation loses the explicit action record and previous state snapshot.",
    ],
    build: [
      "Wallet reducer",
      "Add deposit and withdrawal actions to a cents-based wallet state.",
      "Preserve prior state objects",
      "Reject withdrawals that exceed the balance.",
    ],
  },
  {
    id: "command-result-design",
    bugDistractors: [
      "Round the amount first",
      "Failure should have ok true",
      "Balance should be text",
    ],
    title: "Command result design",
    lesson: "modern-javascript/structuring-programs",
    summary: "Return a clear success or failure result from a state change.",
    mechanism:
      "A command can return a structured result that says whether it applied and why it was rejected. Callers can display useful feedback without guessing from a partially changed state.",
    limit:
      "A command should leave state unchanged on rejection unless partial progress is an explicit contract. Use a consistent result shape so every caller can handle failure predictably.",
    analogy: [
      "A cashier either stamps a purchase complete or returns a reason it cannot proceed.",
      "Stamp = success result",
      "Reason = rejection result",
      "A rejected purchase should not secretly deduct part of the customer's money.",
    ],
    code: "function withdraw(balance,amount){return amount>balance?{ok:false,balance,reason:'insufficient'}:{ok:true,balance:balance-amount}}\nconsole.log(withdraw(10,12).reason);console.log(withdraw(10,4).balance);",
    output: "insufficient\n6",
    steps: [
      "Twelve exceeds ten and returns a rejection.",
      "Four is allowed and returns a six-unit balance.",
      "Rejected commands preserve the original balance.",
    ],
    question: [
      "What should a rejected command report?",
      "A clear failure result while preserving state",
      "A silently changed state",
      "Only a console print",
      "An unrelated successful result",
    ],
    bug: [
      "function withdraw(balance,amount){balance-=amount;if(balance<0)return {ok:false,balance};return {ok:true,balance}}\nconsole.log(withdraw(10,12));",
      "What is inconsistent about the rejection?",
      "It reports a negative balance after claiming the command failed",
      "Validate before applying the state transition.",
    ],
    compare: [
      "Ambiguous numeric return",
      "function withdraw(balance,amount){return amount>balance?balance:balance-amount}console.log(withdraw(10,12));",
      "The number alone does not distinguish a rejected request from a valid no-op.",
    ],
    build: [
      "Seat reservation command",
      "Return an explicit success or already-reserved result for a seat request.",
      "Keep reservations unchanged on rejection",
      "Include a human-readable reason for the rejected request.",
    ],
  },
  {
    id: "undo-history-snapshots",
    bugDistractors: [
      "Sort snapshots by text length",
      "Restore oldest edit",
      "pop changes saved text",
    ],
    title: "Undo with state snapshots",
    lesson: "modern-javascript/structuring-programs",
    summary: "Store prior states so an operation can be reversed.",
    mechanism:
      "Before applying a change, save an immutable snapshot of the current state. Undo pops the latest snapshot and restores it, giving a last-in-first-out history of prior application states.",
    limit:
      "Snapshots can consume memory for large states. Mutating a saved nested object after storage corrupts history, so use immutable updates or a suitable deep copy for mutable structures.",
    analogy: [
      "An editor keeps earlier drafts in a stack before each revision.",
      "Draft = snapshot",
      "Undo = restore latest draft",
      "A draft changed in place is no longer a reliable record of the past.",
    ],
    code: "let state={text:'A'};const past=[];function edit(text){past.push(state);state={...state,text}}function undo(){state=past.pop()??state}\nedit('AB');edit('ABC');undo();console.log(state.text);",
    output: "AB",
    steps: [
      "A is saved before AB, then AB before ABC.",
      "Undo pops AB and restores it.",
      "An empty history leaves the current state unchanged.",
    ],
    question: [
      "Which snapshot should one undo restore?",
      "The most recently saved prior state",
      "The oldest saved state",
      "A randomly selected state",
      "The next unsaved future state",
    ],
    bug: [
      "let state={text:'A'};const past=[];past.push(state);state.text='AB';console.log(past[0].text);",
      "Why did the saved state change?",
      "The snapshot and current state refer to the same object",
      "Create a new state on edit or copy the saved structure appropriately.",
    ],
    compare: [
      "Same-object mutation",
      "const state={text:'A'};const saved=state;state.text='AB';console.log(saved.text);",
      "An alias cannot serve as a stable snapshot after mutation.",
    ],
    build: [
      "Text editor undo",
      "Implement edit and undo for a small text document using state snapshots.",
      "Test multiple edits and an empty undo history",
      "Add redo with a separate future stack cleared by a new edit.",
    ],
  },
  {
    id: "domain-invariant-boundary",
    bugDistractors: [
      "Clamp only during display",
      "Positive quantities are invalid",
      "Subtract before checking",
    ],
    title: "Enforce a domain invariant",
    lesson: "debugging-and-testing/validation-and-defensive-code",
    summary: "Keep impossible states out of a domain object.",
    mechanism:
      "A domain invariant is a rule that must hold after every accepted operation. Put the check at the operation boundary so callers cannot accidentally create a negative stock count or another invalid state.",
    limit:
      "An invariant should reflect a real domain rule, not a UI convenience. Validate every route that changes the value; one checked function is insufficient if callers can mutate the object directly.",
    analogy: [
      "A warehouse gate refuses to release more boxes than are on hand.",
      "Gate = operation boundary",
      "Available boxes = invariant",
      "The rule fails if a side door lets someone change inventory without passing the gate.",
    ],
    code: "function take(stock,quantity){if(!Number.isInteger(quantity)||quantity<0||quantity>stock)throw Error('invalid quantity');return stock-quantity}\nconsole.log(take(5,2));\nconsole.log(take(5,0));",
    output: "3\n5",
    steps: [
      "Quantity must be a nonnegative integer no larger than stock.",
      "Taking two from five leaves three.",
      "Zero is valid but taking six must be rejected.",
    ],
    question: [
      "Where should the stock rule be checked?",
      "At every operation that can change stock",
      "Only when rendering the display",
      "Only after stock becomes negative",
      "Only in a console message",
    ],
    bug: [
      "function take(stock,quantity){return stock-quantity}\nconsole.log(take(5,6));",
      "What invariant can this break?",
      "Stock becomes negative after an excessive withdrawal",
      "Reject quantities outside the allowed range before computing the next stock.",
    ],
    compare: [
      "Display-only guard",
      "let stock=-1;console.log(Math.max(0,stock));",
      "Clamping display hides an invalid stored value rather than protecting the state transition.",
    ],
    build: [
      "Inventory gate",
      "Create add and take operations that preserve nonnegative integer stock.",
      "Reject invalid quantities without changing state",
      "Add a transfer between two items that preserves both invariants.",
    ],
  },
  {
    id: "single-source-of-truth",
    bugDistractors: [
      "Array length counts from zero",
      "push returns the item",
      "Sort before counting",
    ],
    title: "Single source of truth",
    lesson: "modern-javascript/structuring-programs",
    summary: "Derive related values from one canonical state.",
    mechanism:
      "When two stored fields describe the same fact, they can drift apart. Store the minimum canonical data and derive summaries, such as item count, whenever they are needed.",
    limit:
      "An expensive derived value may justify a cache, but then invalidation becomes part of the design. Avoid duplicating simple totals unless there is a measured reason and a reliable update path.",
    analogy: [
      "A roster is the source; the headcount is calculated from it.",
      "Roster = canonical state",
      "Headcount = derived value",
      "A printed headcount can go stale after the roster changes.",
    ],
    code: "const state={items:['pen','book']};const count=s=>s.items.length;\nconsole.log(count(state));state.items.push('cup');console.log(count(state));",
    output: "2\n3",
    steps: [
      "The list is canonical state.",
      "Count reflects the current list length.",
      "A separately stored count would need updating for every list edit.",
    ],
    question: [
      "What should be stored for a simple item count?",
      "The item list, with count derived from its length",
      "A separate count only",
      "Two independent counts",
      "A manually edited display string",
    ],
    bug: [
      "const state={items:['pen'],count:1};state.items.push('book');console.log(state.count);",
      "Why is the displayed count stale?",
      "The duplicate count field was not updated with the list",
      "Derive the count from the canonical item list.",
    ],
    compare: [
      "Duplicated count",
      "const state={items:['pen'],count:1};state.items.push('book');console.log(state.count);",
      "A second stored representation requires every writer to keep both values synchronized.",
    ],
    build: [
      "Cart summary",
      "Derive item count and subtotal from one cart item list.",
      "Update the list and recompute summaries",
      "Consider a cache only after measuring a real performance need.",
    ],
  },
  {
    id: "state-transition-table",
    bugDistractors: [
      "Draft can publish directly",
      "Published key is missing",
      "Uppercase next state",
    ],
    title: "State transition table",
    lesson: "modern-javascript/structuring-programs",
    summary: "Make allowed lifecycle moves explicit.",
    mechanism:
      "A transition table lists which next states are allowed from each current state. A single transition function consults the table, preventing scattered conditionals from disagreeing about the workflow.",
    limit:
      "Some transitions also require data-specific guards, such as payment received before shipping. The table defines structural possibilities; additional domain checks still belong at the transition boundary.",
    analogy: [
      "A board game rule sheet lists legal moves from each square.",
      "Current square = state",
      "Legal moves = transition entries",
      "A move may still require enough points or another condition.",
    ],
    code: "const allowed={draft:['review'],review:['draft','published'],published:[]};\nfunction move(state,next){if(!allowed[state]?.includes(next))throw Error('invalid move');return next}\nconsole.log(move('draft','review'));console.log(move('review','published'));",
    output: "review\npublished",
    steps: [
      "Draft can move to review.",
      "Review can move to published.",
      "Published has no outgoing move in this model.",
    ],
    question: [
      "What does the table make explicit?",
      "Allowed next states for each current state",
      "The exact time each move occurs",
      "All user interface colors",
      "An automatic network retry plan",
    ],
    bug: [
      "const allowed={draft:['review'],review:['published']};\nfunction move(state,next){return next}\nconsole.log(move('draft','published'));",
      "Why is an invalid move accepted?",
      "The function returns next without consulting allowed transitions",
      "Check the current state's allowed list before returning the next state.",
    ],
    compare: [
      "Unchecked state assignment",
      "let state='draft';state='published';console.log(state);",
      "A direct assignment can skip required lifecycle steps.",
    ],
    build: [
      "Publishing workflow",
      "Model draft, review, published, and archived transitions.",
      "Reject unsupported moves with a clear result",
      "Add a content-approved guard before publishing.",
    ],
  },
  {
    id: "event-log-replay",
    bugDistractors: [
      "reduce reorders events",
      "Start at first event amount",
      "Earned events subtract",
    ],
    title: "Replay an event log",
    lesson: "modern-javascript/structuring-programs",
    summary: "Reconstruct current state from ordered domain events.",
    mechanism:
      "An event log records facts that happened in sequence. Reducing those events from an initial state reconstructs the current state and gives a readable history of how that state was reached.",
    limit:
      "Order matters, and replay depends on stable event meanings. If event shape changes, version or migrate old records; a log is not automatically a safe source of truth without validation and persistence.",
    analogy: [
      "A scorekeeper recomputes the score from the recorded plays.",
      "Play record = event",
      "Score = reconstructed state",
      "An omitted or reordered play changes the result.",
    ],
    code: "const events=[{type:'added',n:5},{type:'spent',n:2},{type:'added',n:1}];\nconst balance=events.reduce((n,e)=>e.type==='added'?n+e.n:n-e.n,0);\nconsole.log(balance);",
    output: "4",
    steps: [
      "Start from a balance of zero.",
      "Apply plus five, minus two, then plus one.",
      "Validate event types before replaying untrusted records.",
    ],
    question: [
      "Why preserve event order?",
      "Later state depends on the sequence of recorded facts",
      "It makes Array.reduce asynchronous",
      "It always sorts numbers",
      "It removes the need for validation",
    ],
    bug: [
      "const events=[{type:'added',n:5},{type:'spent',n:2}];\nconst balance=events.reduce((n,e)=>n+e.n,0);console.log(balance);",
      "What event distinction is ignored?",
      "Spent events should subtract rather than add",
      "Handle each supported event type according to its domain meaning.",
    ],
    compare: [
      "Snapshot only",
      "const balance=4;console.log(balance);",
      "A snapshot gives the current value but does not explain the sequence of changes that produced it.",
    ],
    build: [
      "Points ledger replay",
      "Replay earned and redeemed point events into a balance.",
      "Reject unknown event types",
      "Add a snapshot after many events and replay only later events.",
    ],
  },
  {
    id: "policy-function-composition",
    bugDistractors: ["Adults always have tickets", "Compare ticket to a string", "Check age first"],
    title: "Compose domain policies",
    lesson: "modern-javascript/structuring-programs",
    summary: "Combine small decision rules into one explicit policy.",
    mechanism:
      "A domain policy can combine small predicates that each answer one question. Naming the pieces exposes why a decision passed or failed and lets related workflows reuse only the rules they actually share.",
    limit:
      "Rule order matters when checks have costs or side effects; keep pure predicates when possible. A generic all-rules helper should not erase which specific rule failed if callers need actionable feedback.",
    analogy: [
      "A venue checks ticket validity and age requirement before admitting a guest.",
      "Ticket check = one predicate",
      "Age check = another predicate",
      "A simple yes/no gate may be insufficient when the guest needs a reason for denial.",
    ],
    code: "const hasTicket=p=>p.ticket===true;const isAdult=p=>p.age>=18;\nconst canEnter=p=>hasTicket(p)&&isAdult(p);\nconsole.log(canEnter({ticket:true,age:20}));console.log(canEnter({ticket:true,age:17}));",
    output: "true\nfalse",
    steps: [
      "Ticket and age are separate requirements.",
      "Both must pass for admission.",
      "Return individual failure reasons when the interface needs them.",
    ],
    question: [
      "What does the composed policy require?",
      "Every required predicate to pass",
      "At least one predicate to pass",
      "Only the age rule",
      "Only a truthy person object",
    ],
    bug: [
      "const canEnter=p=>p.ticket===true||p.age>=18;\nconsole.log(canEnter({ticket:false,age:20}));",
      "What admission defect does OR create?",
      "An adult without a ticket is admitted",
      "Combine required conditions with AND and test each failing reason.",
    ],
    compare: [
      "Opaque inline decision",
      "const p={ticket:true,age:20};console.log(p.ticket===true&&p.age>=18);",
      "The inline expression works, but named rules make reuse and explanation clearer as policies grow.",
    ],
    build: [
      "Rental approval policy",
      "Compose license, age, and available-stock checks into an approval function.",
      "Test each failed rule independently",
      "Return a list of reasons instead of a bare boolean.",
    ],
  },
];

export const applicationPatterns = engineeringTrack("application-patterns", entries);

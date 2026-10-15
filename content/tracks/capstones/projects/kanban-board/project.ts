import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Capstone: every practice step is a milestone that states requirements and acceptance checks
 * (DECISIONS.md, "Milestone 11 — capstones"). The page (index.html) is given whole and locked;
 * main.js keeps its title, settings and SAMPLE_CARDS (lines 1-12) locked.
 *
 * The board's rules live in pure functions over the cards array (`addCard`, `moveCard`,
 * `isFull`, `deleteCard`, `renameCard`, `matchesFilter`, `parseCards`), which `call` checks
 * test with any cards they like; `dom`, `value` and `storage` checks replay clicks, key
 * presses, typing and form submits on the page.
 *
 * Storage: every check run starts with `kanban-cards` holding SAVED (below). Milestones 1-8
 * never read it, so they see SAMPLE_CARDS. From milestone 9 the board restores SAVED, so the
 * checks of milestones 9 and 10 work on: To do = card 7, Doing = card 2, Done = card 1.
 *
 * Milestone 10 (Undo) is also the immutability check: a `moveCard` or `renameCard` that
 * changes card objects in place changes the cards Undo keeps, so Undo cannot restore them.
 */
type Card = { id: number; title: string; column: "todo" | "doing" | "done" };
type PageEvent =
  | { type: "click" | "dblclick"; selector: string }
  | { type: "input"; selector: string; value: string }
  | { type: "submit"; selector: string }
  | { type: "keydown"; selector: string; key: string };

const SAMPLE: Card[] = [
  { id: 1, title: "Sketch the layout", column: "todo" },
  { id: 2, title: "Pick the colours", column: "todo" },
  { id: 3, title: "Write the card markup", column: "doing" },
  { id: 4, title: "Set up the project", column: "done" },
];
const [sketch, colours, markup, setup] = SAMPLE as [Card, Card, Card, Card];

const SAVED: Card[] = [
  { id: 1, title: "Sketch the layout", column: "done" },
  { id: 2, title: "Pick the colours", column: "doing" },
  { id: 7, title: "Write the launch notes", column: "todo" },
];

/** Doing is at the limit: cards 3, 5 and 6. */
const FULL: Card[] = [
  { id: 1, title: "Sketch the layout", column: "todo" },
  { id: 3, title: "Write the card markup", column: "doing" },
  { id: 5, title: "Choose a font", column: "doing" },
  { id: 6, title: "Draw the icons", column: "doing" },
  { id: 4, title: "Set up the project", column: "done" },
];

const WIP_MESSAGE = "Doing is full. Finish a card before you start another.";

/** The n-th card of a column, counting from 1. */
const card = (column: string, n: number) => `#${column} .card:nth-child(${n})`;
const click = (selector: string): PageEvent => ({ type: "click", selector });
const type = (selector: string, value: string): PageEvent => ({ type: "input", selector, value });
const press = (selector: string, key: string): PageEvent => ({ type: "keydown", selector, key });
const add = (title: string): PageEvent[] => [
  type("#new-title", title),
  { type: "submit", selector: "#add-form" },
];
const right = (column: string, n: number) => click(`${card(column, n)} .right`);
const left = (column: string, n: number) => click(`${card(column, n)} .left`);
const remove = (column: string, n: number) => click(`${card(column, n)} .delete`);
/** Double-click a card's title, type into the edit box, then press `key` in it. */
const edit = (column: string, n: number, text: string, key: string): PageEvent[] => [
  { type: "dblclick", selector: `${card(column, n)} .title` },
  type(`${card(column, n)} .edit`, text),
  press(`${card(column, n)} .edit`, key),
];
/** Two cards from To do into Doing: Doing is then full (cards 3, 1 and 2). */
const FILL_DOING = [right("todo", 1), right("todo", 1)];

const dom = (
  selector: string,
  assertion:
    | { text: string }
    | { class: string }
    | { exists: boolean }
    | { count: number }
    | { attribute: { name: string; value?: string } }
    | { prop: { name: string; equals: unknown } },
  message: string,
  events: PageEvent[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const value = (name: string, expected: unknown, message: string, events: PageEvent[] = []) => ({
  type: "value" as const,
  name,
  expected,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const stored = (
  expectation: { contains: unknown } | { equals: unknown },
  message: string,
  events: PageEvent[],
) => ({
  type: "storage" as const,
  key: "kanban-cards",
  json: true,
  ...expectation,
  events,
  message,
});

/** main.js lines 1-12 (title, settings, sample cards) and the whole page stay locked. */
const locked = [
  { file: "main.js", fromLine: 1, toLine: 12 },
  { file: "index.html", fromLine: 1, toLine: 60 },
];

export default defineProject({
  slug: "kanban-board",
  track: "capstones",
  title: "Kanban board",
  pitch:
    "Build a task board with three columns, To do, Doing and Done, from a list of requirements. Cards are added from a form, moved with buttons or the arrow keys, renamed in place, deleted, filtered by a search box and saved between visits. The Doing column has a work-in-progress limit and refuses a card when it is full, and an Undo button takes back your last change. You design the state, the pure functions that change it, and one render function that draws the whole board from it.",
  minutes: 225,
  access: "pro",
  kind: "capstone",
  concepts: [
    "render-from-state",
    "immutability",
    "pure-functions",
    "event-delegation",
    "keyboard-events",
    "forms",
    "local-storage",
    "json",
  ],
  prerequisites: [
    "functions/pure-functions",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/json",
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/forms-and-validation",
    "the-dom/bubbling-and-delegation",
    "the-dom/local-storage",
    "the-dom/rendering-from-state",
    "objects-and-classes/immutability",
    "modern-javascript/optional-chaining-and-nullish",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  storage: { "kanban-cards": JSON.stringify(SAVED) },
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "A capstone, and the task board you are about to build.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Try the finished board, and read the plan of ten milestones.",
      kind: "concept",
      body: mdx("steps/02-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "draw-the-board",
      title: "Milestone 1: Draw the board",
      summary: "Cards in three columns, with a count in each header, drawn from state.",
      kind: "practice",
      body: mdx("steps/03-draw-the-board.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "cards-in-columns",
          text: "Keep the cards in `state.cards`, starting from `SAMPLE_CARDS`, and write `render()`, which draws each card as an `li.card` with a `data-id` and a `.title` into its column's `.cards` list.",
          checks: [
            value(
              "state.cards.length",
              4,
              "`state.cards` should start with the four sample cards.",
            ),
            dom(
              "#todo .card",
              { count: 2 },
              "To do should show its two sample cards as `.card` items.",
            ),
            dom("#doing .card", { count: 1 }, "Doing should show its one sample card."),
            dom("#done .card", { count: 1 }, "Done should show its one sample card."),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Sketch the layout" },
              "Each card should show its title in an element with the class `title`, in the order of `state.cards`.",
            ),
            dom(
              card("todo", 2),
              { attribute: { name: "data-id", value: "2" } },
              "Each card should carry its id in a `data-id` attribute.",
            ),
          ],
          hints: [
            "Loop over `COLUMNS`. Each name is also the id of a column section on the page, and each section has one `.cards` list.",
            "[Rendering from state](/lessons/the-dom/rendering-from-state): empty each list, then create one element per card with [createElement](/reference/create-element). `filter` picks the cards of one column.",
            "Give drawing one card its own small function. You will add buttons and an edit box to it later, and `render()` stays short.",
          ],
        },
        {
          id: "column-counts",
          text: "Show how many cards each column holds in its `.count`; Doing also shows the limit, like `2 / 3`.",
          checks: [
            dom(
              "#todo .count",
              { text: "2" },
              "To do's count should show how many cards it holds.",
            ),
            dom(
              "#doing .count",
              { text: "1 / 3" },
              "Doing's count should show its cards and the limit, separated by ` / `.",
            ),
            dom("#done .count", { text: "1" }, "Done's count should show how many cards it holds."),
          ],
          hints: [
            "The count is part of drawing a column, so it belongs in the same loop as the cards.",
            "Numbers you show come from the [state](/reference/state), never from counting elements on the page. A [template literal](/reference/template-literal) builds the Doing text.",
            "Use `WIP_LIMIT` rather than 3, so the page follows the setting if it changes.",
          ],
        },
      ],
      filesAfter: files("after/draw-the-board"),
    },
    {
      id: "add-cards",
      title: "Milestone 2: Add cards",
      summary: "A form adds a card to To do; empty titles are refused with a message.",
      kind: "practice",
      body: mdx("steps/04-add-cards.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "add-card-helpers",
          text: "Write the pure functions `nextId(cards)` and `addCard(cards, title)`.",
          checks: [
            call(
              "nextId",
              [SAMPLE],
              5,
              "`nextId` should be one more than the highest id in the list.",
            ),
            call(
              "nextId",
              [
                [
                  { id: 7, title: "A", column: "todo" },
                  { id: 2, title: "B", column: "done" },
                ],
              ],
              8,
              "`nextId` should use the highest id, wherever it is in the list.",
            ),
            call("nextId", [[]], 1, "For an empty list, `nextId` should give 1."),
            call(
              "addCard",
              [SAMPLE, "  Buy paint  "],
              [...SAMPLE, { id: 5, title: "Buy paint", column: "todo" }],
              "`addCard` should return a new list with the new card at the end: the next id, the title without spaces at its ends, in To do.",
            ),
          ],
          hints: [
            "`nextId` is a question about the whole list; `addCard` builds on its answer.",
            "`reduce` can carry the highest id seen so far, and [spread syntax](/reference/spread-syntax) builds a new array with one more item. See [reduce](/lessons/arrays-and-objects/reduce).",
            "Keep both functions free of `state` and the page: they take the cards, they return new cards. That is what lets the checks call them with any list.",
          ],
        },
        {
          id: "add-form",
          text: "When `#add-form` is submitted, add a card with the typed title to To do and empty the box; an empty title shows `Type a title for the new card.` in `#message` instead.",
          checks: [
            dom(
              "#todo .card",
              { count: 3 },
              "Submitting the form should add a card to To do.",
              add("Buy paint"),
            ),
            dom(
              `${card("todo", 3)} .title`,
              { text: "Buy paint" },
              "The new card should show the typed title, at the bottom of To do.",
              add("Buy paint"),
            ),
            value(
              "state.cards.length",
              5,
              "The new card should be added to `state.cards`.",
              add("Buy paint"),
            ),
            dom(
              "#new-title",
              { prop: { name: "value", equals: "" } },
              "After adding, the title box should be empty again.",
              add("Buy paint"),
            ),
            dom("#todo .count", { text: "3" }, "To do's count should follow.", add("Buy paint")),
            dom(
              "#todo .card",
              { count: 2 },
              "A title of only spaces should not add a card.",
              add("   "),
            ),
            dom(
              "#message",
              { text: "Type a title for the new card." },
              "An empty title should show the message from the requirements in `#message`.",
              add("   "),
            ),
            dom("#message", { text: "" }, "A successful change should clear the message again.", [
              ...add("   "),
              ...add("Buy paint"),
            ]),
            dom(
              `${card("todo", 3)} .title`,
              { text: "<b>Bold</b>" },
              "A title should be shown exactly as typed, even when it looks like HTML.",
              add("<b>Bold</b>"),
            ),
            dom(
              "#todo .card b",
              { exists: false },
              "A typed title must never become part of the page's HTML.",
              add("<b>Bold</b>"),
            ),
          ],
          hints: [
            "One `submit` listener on the form. Read the box, decide (empty or not), change the state, render.",
            "[preventDefault](/reference/prevent-default) stops the form from reloading the frame. Showing user text with [textContent](/reference/text-content), never [innerHTML](/reference/inner-html), keeps it text. See [Forms and validation](/lessons/the-dom/forms-and-validation).",
            "Make the message part of the state, and let `render()` write it into `#message`. Then clearing it is just another change of state.",
          ],
        },
      ],
      filesAfter: files("after/add-cards"),
    },
    {
      id: "move-buttons",
      title: "Milestone 3: Move cards",
      summary: "Left and right buttons move a card between columns.",
      kind: "practice",
      body: mdx("steps/05-move-buttons.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "move-card",
          text: "Write the pure function `moveCard(cards, id, direction)`, where `direction` is -1 (left) or 1 (right).",
          checks: [
            call(
              "moveCard",
              [SAMPLE, 1, 1],
              [colours, markup, setup, { ...sketch, column: "doing" }],
              "Moving card 1 right should put a copy of it in Doing, at the end of the list.",
            ),
            call(
              "moveCard",
              [SAMPLE, 3, -1],
              [sketch, colours, setup, { ...markup, column: "todo" }],
              "Moving card 3 left should put it back in To do, at the end of the list.",
            ),
            call(
              "moveCard",
              [SAMPLE, 1, -1],
              SAMPLE,
              "A card in To do cannot move left: the cards should stay as they are.",
            ),
            call(
              "moveCard",
              [SAMPLE, 4, 1],
              SAMPLE,
              "A card in Done cannot move right: the cards should stay as they are.",
            ),
          ],
          hints: [
            "Find the card, work out its new column from its place in `COLUMNS`, then build the new list without it plus the moved copy.",
            "`indexOf` gives a column's position; an index outside the array gives `undefined`. [Spread syntax](/reference/spread-syntax) copies an object with one property changed. See [Immutability and copying](/lessons/objects-and-classes/immutability).",
            "Never change the card objects you are given: build new ones. A later milestone (Undo) depends on old lists staying exactly as they were.",
          ],
        },
        {
          id: "move-buttons",
          text: "Give every card a `.left` and a `.right` button (none where the card cannot go), and make them move the card, with one click listener for the whole board.",
          checks: [
            dom(
              "#todo .card .left",
              { exists: false },
              "Cards in To do should have no `.left` button.",
            ),
            dom(
              "#todo .card .right",
              { count: 2 },
              "Cards in To do should each have a `.right` button.",
            ),
            dom("#doing .card .left", { count: 1 }, "Cards in Doing should have a `.left` button."),
            dom(
              "#done .card .right",
              { exists: false },
              "Cards in Done should have no `.right` button.",
            ),
            dom(
              "#doing .card",
              { count: 2 },
              "Clicking a card's `.right` button should move it to the next column.",
              [right("todo", 1)],
            ),
            dom(
              `${card("doing", 2)} .title`,
              { text: "Sketch the layout" },
              "A moved card should appear at the bottom of its new column.",
              [right("todo", 1)],
            ),
            dom(
              `${card("todo", 3)} .title`,
              { text: "Write the card markup" },
              "Clicking `.left` should move a card back one column.",
              [left("doing", 1)],
            ),
            dom("#doing .count", { text: "2 / 3" }, "The counts should follow every move.", [
              right("todo", 1),
            ]),
          ],
          hints: [
            "The buttons are created by `render()` and replaced on every render, so listen on something that stays: the board.",
            "With [event delegation](/reference/event-delegation), `event.target.closest(...)` finds the button and its card; the card's `data-id` says which card. See [Bubbling and delegation](/lessons/the-dom/bubbling-and-delegation).",
            'Let the button\'s class say what it does, and let one function handle "move this card this way": the keyboard will need it too.',
          ],
        },
      ],
      filesAfter: files("after/move-buttons"),
    },
    {
      id: "wip-limit",
      title: "Milestone 4: A limit on Doing",
      summary: "Doing refuses a card when it is full, and says why.",
      kind: "practice",
      body: mdx("steps/06-wip-limit.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "is-full",
          text: "Write the pure function `isFull(cards, column)`: true when `column` is Doing and already holds `WIP_LIMIT` cards or more.",
          checks: [
            call("isFull", [SAMPLE, "doing"], false, "Doing with one card is not full."),
            call("isFull", [FULL, "doing"], true, "Doing with three cards is full."),
            call(
              "isFull",
              [
                [
                  { id: 1, title: "A", column: "todo" },
                  { id: 2, title: "B", column: "todo" },
                  { id: 3, title: "C", column: "todo" },
                  { id: 4, title: "D", column: "todo" },
                ],
                "todo",
              ],
              false,
              "Only Doing has a limit: To do is never full.",
            ),
          ],
          hints: [
            "Count the cards in the column, then compare with the limit, but only for Doing.",
            "`filter(...).length` counts the items that match. Join two conditions with `&&`. See [map, filter and find](/lessons/arrays-and-objects/map-filter-find).",
            "Return the [boolean](/reference/boolean) straight from the comparison; no `if` is needed.",
          ],
        },
        {
          id: "refuse-when-full",
          text: "Refuse a move into a full Doing: the card stays, and `#message` shows `Doing is full. Finish a card before you start another.` While Doing is full, its section has the class `full`.",
          checks: [
            dom(
              "#doing.full",
              { exists: false },
              "Doing should not be marked `full` with one card.",
            ),
            dom(
              "#doing",
              { class: "full" },
              "With three cards, the Doing section should have the class `full`.",
              FILL_DOING,
            ),
            dom(
              "#doing .count",
              { text: "3 / 3" },
              "The count should show Doing at its limit.",
              FILL_DOING,
            ),
            dom("#doing .card", { count: 3 }, "A fourth card should not get into a full Doing.", [
              ...FILL_DOING,
              left("done", 1),
            ]),
            dom("#done .card", { count: 1 }, "A refused card should stay where it was.", [
              ...FILL_DOING,
              left("done", 1),
            ]),
            dom(
              "#message",
              { text: WIP_MESSAGE },
              "A refused move should explain itself with the message from the requirements.",
              [...FILL_DOING, left("done", 1)],
            ),
            dom("#message", { text: "" }, "The next successful move should clear the message.", [
              ...FILL_DOING,
              left("done", 1),
              right("doing", 1),
            ]),
            dom(
              "#doing.full",
              { exists: false },
              "Moving a card out of a full Doing should remove the `full` mark.",
              [...FILL_DOING, right("doing", 1)],
            ),
          ],
          hints: [
            "Check before you move: work out where the card would go, and ask `isFull` about that column.",
            "`classList.toggle(name, condition)` sets or removes a class in one call. The message is [state](/reference/state), drawn by `render()`. See [Text, attributes and classes](/lessons/the-dom/text-attributes-classes).",
            "Keep the rule in one place: the function that handles every move should refuse, so buttons and keys (next milestones) cannot get round it.",
          ],
        },
      ],
      filesAfter: files("after/wip-limit"),
    },
    {
      id: "delete-cards",
      title: "Milestone 5: Delete cards",
      summary: "A delete button on every card.",
      kind: "practice",
      body: mdx("steps/07-delete-cards.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "delete-card",
          text: "Write the pure function `deleteCard(cards, id)`, and give every card a `.delete` button that removes it.",
          checks: [
            call(
              "deleteCard",
              [SAMPLE, 2],
              [sketch, markup, setup],
              "`deleteCard` should return a new list without that card.",
            ),
            call(
              "deleteCard",
              [SAMPLE, 99],
              SAMPLE,
              "Deleting an id that is not there should leave the cards as they are.",
            ),
            dom(".board .card .delete", { count: 4 }, "Every card should have a `.delete` button."),
            dom(
              "#todo .card",
              { count: 1 },
              "Clicking `.delete` should remove the card from the board.",
              [remove("todo", 1)],
            ),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Pick the colours" },
              "Only the clicked card should go.",
              [remove("todo", 1)],
            ),
            value("state.cards.length", 3, "The card should be gone from `state.cards` too.", [
              remove("todo", 1),
            ]),
            dom(
              "#doing.full",
              { exists: false },
              "Deleting a card from a full Doing should make room again.",
              [...FILL_DOING, remove("doing", 1)],
            ),
          ],
          hints: [
            "Deleting is the same pattern as moving: a pure function makes the new list, the click listener finds the card.",
            "`filter` keeps every item except the one you name. Your board's click listener already uses [event delegation](/reference/event-delegation), so it can handle one more button class.",
            "If you wrote one function per action (move, delete), the click listener only decides which one to call.",
          ],
        },
      ],
      filesAfter: files("after/delete-cards"),
    },
    {
      id: "keyboard",
      title: "Milestone 6: Keyboard control",
      summary: "Cards take focus; arrow keys move them and Delete removes them.",
      kind: "practice",
      body: mdx("steps/08-keyboard.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "card-keys",
          text: 'Make every card focusable with `tabindex="0"`. On a focused card, the left and right arrow keys move it (with the same limit) and the Delete key removes it.',
          checks: [
            dom(
              card("todo", 1),
              { attribute: { name: "tabindex", value: "0" } },
              'Every card should be reachable with Tab: give it `tabindex="0"`.',
            ),
            dom(
              `${card("doing", 2)} .title`,
              { text: "Sketch the layout" },
              "The right arrow on a card should move it to the next column.",
              [press(card("todo", 1), "ArrowRight")],
            ),
            dom(
              "#todo .card",
              { count: 3 },
              "The left arrow on a card should move it back one column.",
              [press(card("doing", 1), "ArrowLeft")],
            ),
            dom("#done .card", { count: 0 }, "The Delete key on a card should remove it.", [
              press(card("done", 1), "Delete"),
            ]),
            dom(
              "#message",
              { text: WIP_MESSAGE },
              "The arrow keys should respect the limit on Doing, just like the buttons.",
              [...FILL_DOING, press(card("done", 1), "ArrowLeft")],
            ),
            dom(".board .card", { count: 4 }, "Other keys should do nothing to a card.", [
              press(card("todo", 1), "x"),
            ]),
          ],
          hints: [
            "One more delegated listener on the board, this time for `keydown`. Only react when the key was pressed on a card itself.",
            '`event.key` names the key: `ArrowLeft`, `ArrowRight`, `Delete`. `event.target.matches(".card")` tells you the focused element is a card. See [Events and listeners](/lessons/the-dom/events).',
            "Call the same move and delete functions as the buttons. After a move, `render()` has replaced the card, so focus the new one with the same `data-id` to keep your place.",
          ],
        },
      ],
      filesAfter: files("after/keyboard"),
    },
    {
      id: "edit-titles",
      title: "Milestone 7: Edit titles in place",
      summary: "Double-click a title to edit it; Enter saves and Escape cancels.",
      kind: "practice",
      body: mdx("steps/09-edit-titles.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "rename-card",
          text: "Write the pure function `renameCard(cards, id, title)`.",
          checks: [
            call(
              "renameCard",
              [SAMPLE, 2, "  Choose the colours "],
              [sketch, { ...colours, title: "Choose the colours" }, markup, setup],
              "`renameCard` should return a new list with that card's title replaced (without spaces at its ends), every card in its place.",
            ),
            call(
              "renameCard",
              [SAMPLE, 99, "Nothing"],
              SAMPLE,
              "Renaming an id that is not there should leave the cards as they are.",
            ),
          ],
          hints: [
            "Every card stays in its place; only one changes. Which array method makes a new list of the same length?",
            "`map` returns a new array with one result per item; return a copy for the matching card and the card itself for the rest. See [Immutability and copying](/lessons/objects-and-classes/immutability).",
            "Trim inside `renameCard`, as `addCard` does, so every way into the cards cleans titles the same way.",
          ],
        },
        {
          id: "inline-edit",
          text: "Double-clicking a `.title` replaces it with an `input.edit` holding the title. Enter saves, Escape cancels, an empty title is refused with `A card needs a title.`, and keys typed in the box never move or delete the card.",
          checks: [
            dom(
              `${card("todo", 2)} .edit`,
              { prop: { name: "value", equals: "Pick the colours" } },
              "Double-clicking a title should show an `.edit` box holding the current title.",
              [{ type: "dblclick", selector: `${card("todo", 2)} .title` }],
            ),
            dom(
              `${card("todo", 2)} .title`,
              { text: "Choose the colours" },
              "Enter in the edit box should save the new title and show it as a title again.",
              edit("todo", 2, "Choose the colours", "Enter"),
            ),
            dom(
              ".board .edit",
              { exists: false },
              "After Enter, the edit box should be gone.",
              edit("todo", 2, "Choose the colours", "Enter"),
            ),
            dom(
              `${card("todo", 2)} .title`,
              { text: "Pick the colours" },
              "Escape should close the edit box and keep the old title.",
              edit("todo", 2, "Something else", "Escape"),
            ),
            dom(
              `${card("todo", 2)} .title`,
              { text: "Pick the colours" },
              "An empty title should not be saved.",
              edit("todo", 2, "   ", "Enter"),
            ),
            dom(
              "#message",
              { text: "A card needs a title." },
              "An empty title should show the message from the requirements.",
              edit("todo", 2, "   ", "Enter"),
            ),
            dom(
              "#todo .card",
              { count: 2 },
              "Arrow keys in the edit box should move the text cursor, not the card.",
              [
                { type: "dblclick", selector: `${card("todo", 2)} .title` },
                press(`${card("todo", 2)} .edit`, "ArrowRight"),
              ],
            ),
          ],
          hints: [
            "Which card is being edited is state too. `render()` draws an input instead of the title for that one card.",
            "Listen for `dblclick` on the board, as you listen for clicks. In your `keydown` listener, check for the edit box first. [Early return](/reference/early-return) keeps the two cases apart.",
            "When the edit box is drawn, give it focus so typing can start straight away. The checks do not need it, but people do.",
          ],
        },
      ],
      filesAfter: files("after/edit-titles"),
    },
    {
      id: "search",
      title: "Milestone 8: Search",
      summary: "A search box hides the cards that do not match.",
      kind: "practice",
      body: mdx("steps/10-search.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "matches-filter",
          text: "Write the pure function `matchesFilter(card, filter)`.",
          checks: [
            call(
              "matchesFilter",
              [colours, "COL"],
              true,
              "Matching should ignore capitals: `COL` matches `Pick the colours`.",
            ),
            call(
              "matchesFilter",
              [colours, "  colours "],
              true,
              "Spaces at the ends of the search text should be ignored.",
            ),
            call(
              "matchesFilter",
              [colours, "paint"],
              false,
              "`paint` is not in `Pick the colours`.",
            ),
            call("matchesFilter", [colours, ""], true, "An empty search should match every card."),
          ],
          hints: [
            "Bring both texts to the same case, then ask whether one contains the other.",
            "`toLowerCase`, `trim` and `includes` are [string](/reference/string) methods. Every string includes the empty string. See [Strings and template literals](/lessons/first-steps/strings).",
            "Keep the search text in the state exactly as typed and clean it inside `matchesFilter`, so the box never changes under the user's fingers.",
          ],
        },
        {
          id: "search-box",
          text: "Typing in `#search` stores the text in `state.filter` and shows only the matching cards. The counts still show every card in each column.",
          checks: [
            value(
              "state.filter",
              "colours",
              "Typing in the search box should store its text in `state.filter`.",
              [type("#search", "colours")],
            ),
            dom("#todo .card", { count: 1 }, "Only matching cards should be shown.", [
              type("#search", "colours"),
            ]),
            dom(
              "#doing .card",
              { count: 0 },
              "Cards that do not match should be hidden in every column.",
              [type("#search", "colours")],
            ),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Sketch the layout" },
              "The search should ignore capitals.",
              [type("#search", "SKETCH")],
            ),
            dom(
              "#todo .count",
              { text: "2" },
              "The counts should still show every card in the column, matching or not.",
              [type("#search", "colours")],
            ),
            dom(
              "#todo .card",
              { count: 2 },
              "Emptying the search box should show every card again.",
              [type("#search", "colours"), type("#search", "")],
            ),
          ],
          hints: [
            "The filter is state like everything else. The listener stores it and renders; `render()` decides which cards to draw.",
            "The `input` [event](/reference/event) fires on every change to the box. Count with the whole column, draw with the filtered cards. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "Hidden is not deleted: filtering only changes what `render()` draws, never `state.cards`.",
          ],
        },
      ],
      filesAfter: files("after/search"),
    },
    {
      id: "save-and-restore",
      title: "Milestone 9: Save and restore",
      summary: "The cards survive a reload; every change goes through one function.",
      kind: "practice",
      body: mdx("steps/11-save-and-restore.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "restore",
          text: "Write `parseCards(text)` and `loadCards()`, and start the board from the saved cards, or from `SAMPLE_CARDS` when nothing usable is saved.",
          checks: [
            call(
              "parseCards",
              ['[{"id":5,"title":"Water the plants","column":"todo"}]'],
              [{ id: 5, title: "Water the plants", column: "todo" }],
              "`parseCards` should turn saved JSON text back into the list of cards.",
            ),
            call(
              "parseCards",
              ["not json"],
              null,
              "Text that is not JSON should give `null`, not an error.",
            ),
            call(
              "parseCards",
              ['{"id":5}'],
              null,
              "JSON that is not a list should give `null` too.",
            ),
            call(
              "loadCards",
              [],
              SAVED,
              "`loadCards` should return the cards saved under `STORAGE_KEY`. The checks start with three cards saved.",
            ),
            value(
              "state.cards.length",
              3,
              "When cards are saved, the board should start from them instead of the samples.",
            ),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Write the launch notes" },
              "The saved cards should be drawn in their saved columns.",
            ),
            dom(
              `${card("done", 1)} .title`,
              { text: "Sketch the layout" },
              "Every saved card should be in its saved column.",
            ),
          ],
          hints: [
            "Split the job: reading text from storage, and turning text into cards. Only the second one can go wrong in interesting ways.",
            "[JSON](/reference/json) `JSON.parse` throws on bad text, so wrap it in [try...catch](/reference/try-catch). `Array.isArray` tells a list from other values. `??` picks the samples when the result is `null`. See [Saving data with localStorage](/lessons/the-dom/local-storage).",
            "Treat saved data as untrusted input: whatever is in storage, the board must start. Returning `null` for anything unusable keeps that decision in one place.",
          ],
        },
        {
          id: "save",
          text: "Save `state.cards` as JSON under `STORAGE_KEY` after every change, by routing every change through one function, `update(changes)`, the only place that saves and renders.",
          checks: [
            stored(
              { contains: { id: 8, title: "Buy paint", column: "todo" } },
              "Adding a card should save it, with the next id.",
              add("Buy paint"),
            ),
            stored(
              { contains: { id: 7, column: "doing" } },
              "Moving a card should save its new column.",
              [right("todo", 1)],
            ),
            stored(
              { contains: { id: 7, title: "Write the release notes" } },
              "Renaming a card should save the new title.",
              edit("todo", 1, "Write the release notes", "Enter"),
            ),
            stored(
              { equals: SAVED.filter((c) => c.id !== 7) },
              "Deleting a card should save the list without it, and only the cards: no message, filter or edit state.",
              [remove("todo", 1)],
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "update", kind: "function" },
              message: "Write one function, `update(changes)`, that every change goes through.",
            },
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "functionCall", name: "render", minCount: 3 },
              message:
                "Call `render()` in only two places: inside `update` and once when the page starts. The actions should call `update` instead.",
            },
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "functionCall", name: "saveCards", minCount: 2 },
              message: "Save in one place only: call `saveCards` from `update`, nowhere else.",
            },
          ],
          hints: [
            "Saving after every change means changing every action, unless every action already goes through one door. Build the door first.",
            "`update(changes)` can merge the changes into a new state with [spread syntax](/reference/spread-syntax), save the cards as [JSON](/reference/json) and render. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "Once every action calls `update`, the actions only describe what changes. Saving, drawing and, in the next milestone, history are handled once, in one place.",
          ],
        },
      ],
      filesAfter: files("after/save-and-restore"),
    },
    {
      id: "undo",
      title: "Milestone 10: Undo",
      summary: "Take back the last changes to the cards, one at a time.",
      kind: "practice",
      body: mdx("steps/12-undo.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "undo-button",
          text: "`#undo` restores the cards as they were before the last change, as many times as there are changes; with nothing left, `#message` shows `Nothing to undo.`",
          checks: [
            dom(
              `${card("todo", 1)} .title`,
              { text: "Write the launch notes" },
              "Undo after a move should put the card back where it was.",
              [right("todo", 1), click("#undo")],
            ),
            dom(
              "#doing .card",
              { count: 1 },
              "After Undo, the column the card had moved to should be as before.",
              [right("todo", 1), click("#undo")],
            ),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Write the launch notes" },
              "Undo after a rename should bring the old title back.",
              [...edit("todo", 1, "Write the release notes", "Enter"), click("#undo")],
            ),
            dom("#todo .card", { count: 1 }, "Undo after adding a card should remove it again.", [
              ...add("Buy paint"),
              click("#undo"),
            ]),
            dom(
              ".board .card",
              { count: 3 },
              "Two Undos should take back two changes, newest first.",
              [right("todo", 1), remove("done", 1), click("#undo"), click("#undo")],
            ),
            dom(
              `${card("todo", 1)} .title`,
              { text: "Write the launch notes" },
              "After two Undos, the first change should be taken back as well.",
              [right("todo", 1), remove("done", 1), click("#undo"), click("#undo")],
            ),
            stored({ equals: SAVED }, "Undo is a change too: the restored cards should be saved.", [
              right("todo", 1),
              click("#undo"),
            ]),
            dom(
              "#message",
              { text: "Nothing to undo." },
              "With no change to take back, Undo should say so.",
              [click("#undo")],
            ),
            dom(
              "#message",
              { text: "Nothing to undo." },
              "Searching changes no cards, so it should not count as something to undo.",
              [type("#search", "launch"), click("#undo")],
            ),
          ],
          hints: [
            "Keep a list of earlier versions of `state.cards`. Every change to the cards pushes the old version; Undo pops the newest one.",
            "This only works if no function ever changes a card or a list in place: an old version must stay exactly as it was. See [immutability](/reference/immutability) and [Immutability and copying](/lessons/objects-and-classes/immutability).",
            "Your `update` function already sees every change, so it is the one place that needs to remember the old cards. Take care that Undo itself is not remembered.",
          ],
        },
      ],
      filesAfter: files("after/undo"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A whole app from state, pure functions, one render and one update.",
      kind: "recap",
      body: mdx("steps/13-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your board further.",
      kind: "recap",
      body: mdx("steps/14-next-steps.mdx"),
    },
  ],
  extensions: [
    "Drag and drop: let cards be dragged between columns with the draggable attribute and the dragstart, dragover and drop events, using the same move rules as the buttons.",
    "Split main.js into modules: the pure card functions, storage and rendering, each in its own file, with main.js wiring them together.",
    "Add Redo, so a change you undid can be brought back until you make a new change.",
  ],
});

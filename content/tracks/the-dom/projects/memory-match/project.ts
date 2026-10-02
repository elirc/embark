import { defineProject, files, mdx } from "@/lib/content/define";

/** The title comments, the symbols and the delay (lines 1-6 of main.js) stay locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 6 }];

/**
 * `seed` fixes Math.random during checks. With seed 1 and the swap loop from the flashcard
 * quiz, `shuffle([...SYMBOLS, ...SYMBOLS])` deals (card 1 to card 16):
 *   🥕 🌽 🍋 🍄 / 🌽 🍇 🍎 🥝 / 🍋 🍄 🍒 🍒 / 🥕 🥝 🍎 🍇
 * so the pairs sit at cards 1+13, 2+5, 3+9, 4+10, 6+16, 7+15, 8+14 and 11+12, and cards 1
 * and 2 do not match. The second shuffle (Play again) starts with 🍄. `fakeClock` makes the
 * pause before two cards are compared and the seconds counter repeatable: time only passes in
 * `wait` events and while a check waits for a pending `setTimeout`.
 */
const SEED = 1;

const ANY_SYMBOL = "^(🍎|🍋|🍇|🍒|🥕|🌽|🍄|🥝)$";

type UserAction = { type: "click"; selector: string } | { type: "wait"; ms: number };

/** Card `n` of the grid, counting from 1. */
const card = (n: number) => `#grid .card:nth-child(${n})`;
const click = (selector: string): UserAction => ({ type: "click", selector });
const flip = (n: number): UserAction => click(card(n));
const wait = (ms: number): UserAction => ({ type: "wait", ms });

/** Try cards `a` and `b` as a pair, then wait for them to be compared. */
const tryPair = (a: number, b: number): UserAction[] => [flip(a), flip(b), wait(1000)];

/** One wrong pair, then all eight pairs: 9 moves. The clock runs from 0 to 8.8 s. */
const WIN: UserAction[] = [
  ...tryPair(1, 2),
  ...tryPair(1, 13),
  ...tryPair(2, 5),
  ...tryPair(3, 9),
  ...tryPair(4, 10),
  ...tryPair(6, 16),
  ...tryPair(7, 15),
  ...tryPair(8, 14),
  ...tryPair(11, 12),
];
const RESTART: UserAction[] = [...WIN, click("#restart")];

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion:
    | { text: string; textMatch?: "matches" }
    | { class: string }
    | { exists: boolean }
    | { count: number }
    | { attribute: { name: string; value?: string } },
  message: string,
  events: UserAction[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

export default defineProject({
  slug: "memory-match",
  track: "the-dom",
  title: "Memory match",
  pitch:
    "Build a complete card game: sixteen face-down cards hide eight pairs of garden symbols, and you turn over two at a time to find them all. The whole game lives in one state object, and a render function redraws the grid from it after every change. One click listener on the grid handles all sixteen cards, a short setTimeout pause lets you see a wrong pair before it turns back, and a move counter, a timer, a win message and a Play again button turn it into a game you will want to beat.",
  minutes: 180,
  access: "pro",
  concepts: [
    "render-from-state",
    "event-delegation",
    "data-attributes",
    "create-element",
    "set-timeout",
    "set-interval",
    "game-state",
  ],
  prerequisites: [
    "the-dom/selecting-elements",
    "the-dom/text-attributes-classes",
    "the-dom/creating-and-removing",
    "the-dom/events",
    "the-dom/bubbling-and-delegation",
    "the-dom/timers-and-animation",
    "the-dom/rendering-from-state",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/destructuring-and-spread",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  seed: SEED,
  fakeClock: true,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a memory card game for the browser.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "A grid drawn from state, delegation, a timed pause and a game loop.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Play the finished game before you build it.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "a-deck-of-pairs",
      title: "A deck of pairs",
      summary: "Double an array with spread, shuffle it and build one button per item.",
      kind: "concept",
      body: mdx("steps/04-a-deck-of-pairs.mdx"),
      example: { files: files("examples/a-deck-of-pairs"), mode: "dom" },
    },
    {
      id: "lay-out-the-cards",
      title: "Lay out the cards",
      summary: "Build the deck and draw sixteen cards, face up for now.",
      kind: "practice",
      body: mdx("steps/05-lay-out-the-cards.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "deal-the-cards",
          text: "Create `state` with a `deck` that holds every symbol of `SYMBOLS` twice. Write `render()`, which empties `#grid` and adds one `button` with the class `card` for each item of `state.deck`, showing its symbol. Call `render()` once at the bottom.",
          checks: [
            value(
              "state.deck.length",
              16,
              "`state.deck` should hold 16 cards: each of the 8 symbols twice.",
            ),
            dom(
              "#grid .card",
              { count: 16 },
              "The grid should hold one `.card` for every card in the deck.",
            ),
            dom(
              card(1),
              { text: ANY_SYMBOL, textMatch: "matches" },
              "Each card should show its symbol for now, so you can check the deck.",
            ),
            dom(
              card(16),
              { text: ANY_SYMBOL, textMatch: "matches" },
              "The last card should show a symbol too.",
            ),
          ],
          hints: [
            "Spread `SYMBOLS` into a new array twice to get the deck. In `render()`, loop over the deck and build one button per item.",
            "`[...a, ...b]` uses [spread syntax](/reference/spread-syntax) to join two arrays. [createElement](/reference/create-element) makes an element and `append` puts it on the page. See [Creating and removing elements](/lessons/the-dom/creating-and-removing).",
            'const grid = document.querySelector("#grid");\n\nconst state = {\n  deck: [...SYMBOLS, ..._______],\n};\n\nfunction render() {\n  grid.innerHTML = "";\n  state.deck.forEach((symbol) => {\n    const card = document.createElement("______");\n    card.type = "button";\n    card.className = "____";\n    card.textContent = ______;\n    grid.______(card);\n  });\n}\n\nrender();',
          ],
        },
        {
          id: "shuffle-the-deck",
          text: "Copy your `shuffle(list)` function from the flashcard quiz, with the same swap loop, and build the deck with `shuffle([...SYMBOLS, ...SYMBOLS])`.",
          checks: [
            value(
              "state.deck[0]",
              "🥕",
              "The deck should be shuffled with the swap loop. Hoist fixes the random numbers during checks, so the same card always comes first.",
            ),
            dom(
              card(1),
              { text: "🥕" },
              "The first card in the grid should be the first card of the shuffled deck.",
            ),
            dom(
              card(16),
              { text: "🍇" },
              "The grid should follow the shuffled deck from the first card to the last.",
            ),
          ],
          hints: [
            "Write `shuffle` above `state`, then wrap the doubled array in a call to it.",
            "The swap loop counts down from the last index to 1 and swaps each item with a random one at or before it, on a copy made with [spread syntax](/reference/spread-syntax). See the Shuffling a copy step of the flashcard quiz.",
            "function shuffle(list) {\n  const copy = [...list];\n  for (let i = copy.length - _; i > 0; i--) {\n    const j = Math.floor(Math.random() * (i + _));\n    [copy[i], copy[j]] = [copy[j], copy[i]];\n  }\n  return copy;\n}\n\nconst state = {\n  deck: _______([...SYMBOLS, ...SYMBOLS]),\n};",
          ],
        },
      ],
      filesAfter: files("after/lay-out-the-cards"),
    },
    {
      id: "one-listener-for-many",
      title: "One listener for many",
      summary: "Let the grid handle every card's clicks, and find the card with closest.",
      kind: "concept",
      body: mdx("steps/06-one-listener-for-many.mdx"),
      example: { files: files("examples/one-listener-for-many"), mode: "dom" },
    },
    {
      id: "turn-them-over",
      title: "Turn them over",
      summary: "Hide the symbols, then turn a card face up when it is clicked.",
      kind: "practice",
      body: mdx("steps/07-turn-them-over.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "face-down",
          text: "Add `flipped: []` to `state`. In `render()`, give a card the class `face-up` and show its symbol only when its index is in `state.flipped`. Every other card shows `?`.",
          checks: [
            value("state.flipped.length", 0, "`state.flipped` should start as an empty array."),
            dom(
              "#grid .face-up",
              { count: 0 },
              "When the game starts, every card should be face down.",
            ),
            dom(card(1), { text: "?" }, "A face-down card should show `?` instead of its symbol."),
            dom("#grid .card", { count: 16 }, "The grid should still hold all 16 cards."),
          ],
          hints: [
            "`forEach` can give you each item's index as a second parameter. Ask `state.flipped` whether it includes that index.",
            "`includes` tells you whether an [array](/reference/array) holds a value. Use it in an `if` to choose between the symbol with the class, and `?`. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'state.deck.forEach((symbol, index) => {\n  // ... create the button\n  if (state.flipped.________(index)) {\n    card.classList.add("_______");\n    card.textContent = ______;\n  } else {\n    card.textContent = "_";\n  }\n  grid.append(card);\n});',
          ],
        },
        {
          id: "click-to-flip",
          text: "Give each card a `data-index` attribute with its index in the deck. Add one `click` listener to `#grid` that finds the clicked card with `closest`, adds its index, as a number, to `state.flipped` and calls `render()`.",
          checks: [
            dom(
              card(3),
              { attribute: { name: "data-index", value: "2" } },
              "Each card should carry its index in the deck in a `data-index` attribute, counting from 0.",
            ),
            dom(card(3), { class: "face-up" }, "Clicking a card should turn it face up.", [
              flip(3),
            ]),
            dom(card(3), { text: "🍋" }, "A card turned face up should show its symbol.", [
              flip(3),
            ]),
            dom(
              "#grid .face-up",
              { count: 2 },
              "Clicking a second card should turn it face up too, while the first stays up.",
              [flip(3), flip(5)],
            ),
            {
              type: "structure" as const,
              rule: "lacks" as const,
              construct: { is: "methodCall" as const, name: "addEventListener" },
              within: "render",
              message:
                "Listen for clicks once, on `#grid`, outside `render()`, instead of giving every card its own listener.",
            },
          ],
          hints: [
            'Set `card.dataset.index` in `render()`. In the grid\'s listener, `event.target.closest(".card")` gives you the card, or `null` for a click between cards.',
            "With [event delegation](/reference/event-delegation), one listener on a parent hears the clicks on all of its children, even ones created later. A [data attribute](/reference/dataset) is always text, so turn it into a number with `Number(...)`. See [Bubbling and delegation](/lessons/the-dom/bubbling-and-delegation).",
            '// in render():\ncard.dataset.index = _____;\n\nfunction flipCard(index) {\n  state.flipped.push(_____);\n  render();\n}\n\ngrid.addEventListener("click", (event) => {\n  const card = event.target._______(".card");\n  if (card === ____) {\n    return;\n  }\n  flipCard(Number(card.dataset._____));\n});',
          ],
        },
      ],
      filesAfter: files("after/turn-them-over"),
    },
    {
      id: "a-pause-before-checking",
      title: "A pause before checking",
      summary: "Run code once, later, with setTimeout, and ignore clicks while you wait.",
      kind: "concept",
      body: mdx("steps/08-a-pause-before-checking.mdx"),
      example: { files: files("examples/a-pause-before-checking"), mode: "dom" },
    },
    {
      id: "compare-pairs",
      title: "Compare pairs",
      summary: "Two cards at a time: keep a pair, turn a wrong pair back.",
      kind: "practice",
      body: mdx("steps/09-compare-pairs.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "two-at-a-time",
          text: "In `flipCard`, ignore a click on a card that is already face up, and ignore every click while two cards are face up.",
          checks: [
            dom(
              `${card(3)}.face-up`,
              { exists: false },
              "While two cards are face up, clicking a third card should do nothing.",
              [flip(1), flip(2), flip(3)],
            ),
            dom(
              "#grid .face-up",
              { count: 2 },
              "Clicking the same card twice should count once, so another card can still be turned over.",
              [flip(1), flip(1), flip(13)],
            ),
          ],
          hints: [
            "Add two guards at the top of `flipCard`, before anything changes. Each one returns early.",
            "`state.flipped.length` tells you how many cards are up, and `includes` whether this one already is. An [early return](/reference/early-return) skips the rest of the function.",
            "function flipCard(index) {\n  if (state.flipped.______ === 2) {\n    return;\n  }\n  if (state.flipped.________(index)) {\n    return;\n  }\n  state.flipped.push(index);\n  render();\n}",
          ],
        },
        {
          id: "match-or-miss",
          text: "Add `matched: []` to `state`. When a second card turns over, call `checkPair` after `PAIR_DELAY` milliseconds with `setTimeout`. `checkPair` moves a pair into `state.matched`, empties `state.flipped` and calls `render()`. Matched cards stay face up with the class `matched`, and clicks on them are ignored.",
          checks: [
            value("state.matched.length", 0, "`state.matched` should start as an empty array."),
            dom(
              "#grid .face-up",
              { count: 0 },
              "Two different cards should turn face down again after the pause.",
              tryPair(1, 2),
            ),
            dom(
              card(1),
              { class: "matched" },
              "Two cards with the same symbol should stay face up with the class `matched`.",
              tryPair(1, 13),
            ),
            dom(
              card(13),
              { class: "matched" },
              "Both cards of a pair should get the class `matched`.",
              tryPair(1, 13),
            ),
            dom(
              card(3),
              { class: "face-up" },
              "Once a wrong pair has turned back, the next click should turn a card over again.",
              [...tryPair(1, 2), flip(3)],
            ),
            dom(
              card(2),
              { class: "face-up" },
              "Clicking a matched card should do nothing, so it cannot be paired again.",
              [...tryPair(1, 13), flip(1), flip(2), wait(1000)],
            ),
          ],
          hints: [
            "In `flipCard`, after pushing the index, check whether two cards are now up. If so, schedule `checkPair`. In `render()`, a card is face up when it is flipped or matched.",
            "`setTimeout(fn, ms)` runs a [callback](/reference/callback) once, `ms` milliseconds later. [Destructuring](/reference/destructuring) such as `const [first, second] = state.flipped;` takes the two indexes out. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "function checkPair() {\n  const [first, second] = state._______;\n  if (state.deck[first] === state.deck[______]) {\n    state.matched.push(first, second);\n  }\n  state.flipped = __;\n  render();\n}\n\n// in flipCard, after the push:\nif (state.flipped.length === _) {\n  __________(checkPair, PAIR_DELAY);\n}",
          ],
        },
      ],
      filesAfter: files("after/compare-pairs"),
    },
    {
      id: "counting-moves-and-seconds",
      title: "Counting moves and seconds",
      summary: "Count with state, and start a timer only once.",
      kind: "concept",
      body: mdx("steps/10-counting-moves-and-seconds.mdx"),
      example: { files: files("examples/counting-moves-and-seconds"), mode: "dom" },
    },
    {
      id: "moves-and-time",
      title: "Moves and time",
      summary: "Show how many pairs you tried and how long you have been playing.",
      kind: "practice",
      body: mdx("steps/11-moves-and-time.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "count-moves",
          text: "Add `moves: 0` to `state`. Count one move each time a second card turns over, and show the count in `#moves`, like `Moves: 3`.",
          checks: [
            value("state.moves", 0, "`state.moves` should start at 0."),
            dom(
              "#moves",
              { text: "Moves: 0" },
              "Before any card is turned, the moves line should show 0 moves, like `Moves: 3`.",
            ),
            dom(
              "#moves",
              { text: "Moves: 1" },
              "Turning over two cards should count as one move.",
              [flip(1), flip(2)],
            ),
            dom("#moves", { text: "Moves: 2" }, "Each pair you try should add one move.", [
              ...tryPair(1, 2),
              flip(1),
              flip(13),
            ]),
          ],
          hints: [
            "The place where you schedule `checkPair` is exactly where a move happens.",
            "A move is part of the [state](/reference/state): add 1 to `state.moves` there, and let `render()` show it. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "// in flipCard:\nif (state.flipped.length === 2) {\n  state.moves += _;\n  setTimeout(checkPair, PAIR_DELAY);\n}\n\n// in render():\nmovesText.textContent = `Moves: ${state._____}`;",
          ],
        },
        {
          id: "the-timer",
          text: "Add `seconds: 0` to `state` and show it in `#timer`, like `Time: 12 s`. The first time a card is turned over, start a `setInterval` that adds 1 to `state.seconds` every second and calls `render()`.",
          checks: [
            dom(
              "#timer",
              { text: "Time: 0 s" },
              "Before any card is turned, the timer should show `Time: 0 s`.",
            ),
            dom(
              "#timer",
              { text: "Time: 0 s" },
              "The timer should wait for the first card before it starts.",
              [wait(5000)],
            ),
            dom(
              "#timer",
              { text: "Time: 3 s" },
              "After the first card, the timer should count one second at a time.",
              [flip(1), wait(3000)],
            ),
            dom(
              "#timer",
              { text: "Time: 3 s" },
              "Turning more cards should not start a second timer.",
              [flip(1), flip(2), wait(3000)],
            ),
          ],
          hints: [
            "Keep the timer's id in `let timerId = null;`. In `flipCard`, start the interval only while `timerId` is still `null`.",
            "`setInterval` returns an id the first time, so after that `timerId` is no longer `null` and the guard skips it. The seconds are [state](/reference/state) too. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "let timerId = null;\n\nfunction tick() {\n  state.seconds += _;\n  render();\n}\n\n// in flipCard, after the guards:\nif (timerId === ____) {\n  timerId = ___________(tick, 1000);\n}",
          ],
        },
      ],
      filesAfter: files("after/moves-and-time"),
    },
    {
      id: "winning-and-starting-again",
      title: "Winning and starting again",
      summary: "Work out when the game is won, and reset the state for a new game.",
      kind: "concept",
      body: mdx("steps/12-winning-and-starting-again.mdx"),
      example: { files: files("examples/winning-and-starting-again"), mode: "dom" },
    },
    {
      id: "win-and-restart",
      title: "Win and play again",
      summary: "Stop the clock, show a win message and deal a new game.",
      kind: "practice",
      body: mdx("steps/13-win-and-restart.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "you-win",
          text: "When every card is matched, stop the timer with `clearInterval`. In `render()`, show `#win` only when every card is matched, and put a message in `#message`, like `You found all 8 pairs in 12 moves and 30 seconds.`",
          checks: [
            dom(
              "#win[hidden]",
              { exists: true },
              "While cards are still face down, the win message should stay hidden.",
            ),
            dom(
              "#win:not([hidden])",
              { exists: true },
              "When every pair is found, the win message should appear.",
              WIN,
            ),
            dom(
              "#message",
              { text: "You found all 8 pairs in 9 moves and 8 seconds." },
              "The win message should say how many pairs, moves and seconds it took, worded like the example in the task.",
              WIN,
            ),
            dom(
              "#timer",
              { text: "Time: 8 s" },
              "Once every pair is found, the timer should stop.",
              [...WIN, wait(5000)],
            ),
          ],
          hints: [
            "The game is won when `state.matched` holds as many indexes as the deck has cards. Check that in `checkPair`, right after a pair is added.",
            "`clearInterval(timerId)` stops the [interval](/reference/interval). In `render()`, the `hidden` property of `#win` can be set straight from a comparison. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "// in checkPair, before render():\nif (state.matched.length === state.deck.______) {\n  _____________(timerId);\n}\n\n// in render():\nwinPanel.hidden = state.matched.length < state.deck.length;\nmessage.textContent = `You found all ${SYMBOLS.______} pairs in ${state._____} moves and ${state._______} seconds.`;",
          ],
        },
        {
          id: "play-again",
          text: "Write `startGame()`, which deals a new shuffled deck, empties `flipped` and `matched`, sets `moves` and `seconds` back to 0, sets `timerId` back to `null` and calls `render()`. Call it whenever `#restart` is clicked.",
          checks: [
            dom(
              "#win[hidden]",
              { exists: true },
              "After Play again, the win message should be hidden.",
              RESTART,
            ),
            dom(
              "#grid .face-up",
              { count: 0 },
              "After Play again, every card should be face down.",
              RESTART,
            ),
            dom(
              "#moves",
              { text: "Moves: 0" },
              "After Play again, the moves should start from 0.",
              RESTART,
            ),
            dom(
              "#timer",
              { text: "Time: 0 s" },
              "After Play again, the timer should start from 0.",
              RESTART,
            ),
            dom(
              card(1),
              { text: "🍄" },
              "Play again should deal a new shuffled deck, so the cards sit in new places.",
              [...RESTART, flip(1)],
            ),
            dom(
              "#timer",
              { text: "Time: 2 s" },
              "After Play again, the timer should start again with the first card.",
              [...RESTART, flip(1), wait(2000)],
            ),
          ],
          hints: [
            "`startGame` gives every property of `state` its starting value again, then renders. Do not forget `timerId`, or the next game's first card will not start a timer.",
            "The old [interval](/reference/interval) was stopped when you won, so setting `timerId` back to `null` lets the first flip start a new one. See the Winning and starting again step.",
            'function startGame() {\n  state.deck = _______([...SYMBOLS, ...SYMBOLS]);\n  state.flipped = [];\n  state.matched = __;\n  state.moves = _;\n  state.seconds = _;\n  timerId = ____;\n  render();\n}\n\nrestartButton.addEventListener("_____", startGame);',
          ],
        },
      ],
      filesAfter: files("after/win-and-restart"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A whole game from state, render, delegation and two kinds of timer.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your game further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Save the best result, the fewest moves, with localStorage and show it above the grid.",
    "Add a size picker with 4, 6 and 8 pairs, and deal a deck of the chosen size with a slice of SYMBOLS.",
    "Let the keyboard play: number keys pick a card, and Escape turns a lone face-up card back over.",
  ],
});

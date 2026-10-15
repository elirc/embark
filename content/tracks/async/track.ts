import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "async",
  title: "Asynchronous JavaScript",
  order: 6,
  summary:
    "Understand the event loop, then load data with promises and async/await while handling failure well.",
  outcomes: [
    "Explain how the call stack, task queue and microtask queue decide what runs next",
    "Work with timers, callbacks and promises, and chain or catch their results",
    "Write async functions that fetch data and handle errors",
    "Combine promises and manage loading states, retries and cancellation",
  ],
  lessons: [
    "call-stack-and-event-loop",
    "timers-and-callbacks",
    "promises",
    "chaining-and-errors",
    "async-await",
    "fetching-data",
    "promise-combinators",
    "loading-retries-cancellation",
  ],
  projects: ["tide-table", "city-type-ahead", "live-bus-board"],
});

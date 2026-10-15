import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call hedgeRun. Leave everything below as it is.
// attempts describes each attempt in the order they start: it takes \`turns\`
// turns of the microtask queue, then fulfils with \`value\` or fails with \`error\`.
// Every turn it checks its signal and stops with an AbortError if it was aborted.
async function hedgeRun(attempts, delay, maxAttempts) {
  const log = [];
  let started = 0;
  const request = async (signal) => {
    started++;
    const n = started;
    const spec = attempts[n - 1];
    log.push(\`start \${n}\`);
    for (let turn = 0; turn < spec.turns; turn++) {
      await null;
      if (signal.aborted) {
        log.push(\`cancel \${n}\`);
        const error = new Error(\`Attempt \${n} was cancelled\`);
        error.name = "AbortError";
        throw error;
      }
    }
    if (spec.error !== undefined) {
      log.push(\`fail \${n}\`);
      throw new Error(spec.error);
    }
    log.push(\`done \${n}\`);
    return spec.value;
  };
  // A pretend timer: fulfils after that many turns of the microtask queue.
  const wait = async (turns) => {
    for (let turn = 0; turn < turns; turn++) {
      await null;
    }
  };
  let outcome;
  try {
    outcome = { value: await hedge(request, wait, delay, maxAttempts) };
  } catch (error) {
    outcome = { error: error.message };
  }
  for (let turn = 0; turn < 300; turn++) {
    await null; // let every attempt finish or stop
  }
  return { ...outcome, log };
}
`;

export default defineChallenge({
  id: "hedged-request",
  track: "async",
  title: "Hedge a slow request",
  difficulty: "hard",
  access: "pro",
  concepts: ["promises", "abort-controller", "cancellation", "retries", "timers", "closures"],
  statement: `Most requests to a server are quick, but now and then one gets stuck behind something slow. A **hedged request** deals with that: if the first attempt has not answered after a short delay, send a second, identical attempt, and use whichever answers first. Then cancel the loser.

Write \`hedge(request, wait, delay, maxAttempts)\` that returns a promise:

- \`request(signal)\` makes one attempt and returns a promise of the answer. Give each attempt its own \`AbortController\` and pass its \`signal\`; aborting it makes the attempt stop with an \`AbortError\`.
- \`wait(ms)\` returns a promise that fulfils after \`ms\`. Use it as your timer.

The rules:

1. Start attempt 1 straight away.
2. Whenever \`delay\` passes since the **latest** attempt started, with no winner yet, start another attempt, as long as fewer than \`maxAttempts\` have started.
3. When an attempt fails, start the next one straight away, if any are left. That counts as the latest start for rule 2.
4. The first attempt to **fulfil** wins: abort every other attempt and fulfil with its value. Ignore anything that happens after that.
5. When every allowed attempt has started and failed, reject with the error of the **last** one to fail.

The tests call \`hedgeRun(attempts, delay, maxAttempts)\`. It plays the server: \`attempts[0]\` describes the first attempt to start, \`attempts[1]\` the second, and so on. Each one is \`{ turns, value }\` or \`{ turns, error }\`: the attempt takes that many turns of the microtask queue, then fulfils or fails. Its \`wait\` counts the same turns instead of milliseconds, so \`delay\` is a number of turns too. It returns the value (or error message) and a \`log\` of every start, finish, failure and cancellation. Leave it as it is.

\`\`\`js
hedgeRun([{ turns: 50, value: "slow" }, { turns: 5, value: "fast" }], 10, 2);
// { value: "fast", log: ["start 1", "start 2", "done 2", "cancel 1"] }

hedgeRun([{ turns: 5, value: "quick" }], 10, 3);
// { value: "quick", log: ["start 1", "done 1"] }

hedgeRun([{ turns: 3, error: "e1" }, { turns: 4, error: "e2" }], 10, 2);
// { error: "e2", log: ["start 1", "fail 1", "start 2", "fail 2"] }
\`\`\``,
  functionName: "hedgeRun",
  starter: `function hedge(request, wait, delay, maxAttempts) {
  return new Promise((resolve, reject) => {
    // 1. Keep track of: the controllers of the attempts, how many have
    //    started, how many have failed, and whether the hedge is finished.
    // 2. startNext(): unless finished or out of attempts, make a controller,
    //    call request(controller.signal), and handle its outcome:
    //    - fulfilled first: finish, abort every other controller, resolve;
    //    - failed: count it; if every allowed attempt has failed, finish and
    //      reject with this error; otherwise start the next attempt now.
    // 3. Also in startNext: after wait(delay), start another attempt, but
    //    only if no newer attempt has started in the meantime.
    // 4. Call startNext() once to begin.
    request(new AbortController().signal).then(resolve, reject); // never hedges
  });
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { turns: 50, value: "slow" },
          { turns: 5, value: "fast" },
        ],
        10,
        2,
      ],
      expected: { value: "fast", log: ["start 1", "start 2", "done 2", "cancel 1"] },
    },
    {
      args: [[{ turns: 5, value: "quick" }], 10, 3],
      expected: { value: "quick", log: ["start 1", "done 1"] },
    },
    {
      args: [
        [
          { turns: 3, error: "e1" },
          { turns: 4, error: "e2" },
        ],
        10,
        2,
      ],
      expected: { error: "e2", log: ["start 1", "fail 1", "start 2", "fail 2"] },
    },
  ],
  hiddenTests: [
    {
      args: [[{ turns: 30, value: "only" }], 5, 1],
      expected: { value: "only", log: ["start 1", "done 1"] },
      label: "one attempt allowed: nothing to hedge",
    },
    {
      args: [
        [
          { turns: 20, error: "boom" },
          { turns: 20, value: "two" },
          { turns: 1, value: "three" },
        ],
        30,
        3,
      ],
      expected: { value: "two", log: ["start 1", "fail 1", "start 2", "done 2"] },
      label: "a failure restarts the delay",
    },
    {
      args: [
        [
          { turns: 30, error: "first broke" },
          { turns: 5, error: "second broke" },
        ],
        10,
        2,
      ],
      expected: {
        error: "first broke",
        log: ["start 1", "start 2", "fail 2", "fail 1"],
      },
      label: "rejects only when every attempt failed, with the last failure",
    },
    {
      args: [
        [
          { turns: 100, value: "x" },
          { turns: 100, value: "y" },
          { turns: 5, value: "z" },
        ],
        10,
        3,
      ],
      expected: {
        value: "z",
        log: ["start 1", "start 2", "start 3", "done 3", "cancel 1", "cancel 2"],
      },
      label: "the winner cancels every other attempt",
    },
    {
      args: [
        [
          { turns: 40, value: "one" },
          { turns: 40, value: "two" },
        ],
        25,
        2,
      ],
      expected: { value: "one", log: ["start 1", "start 2", "done 1", "cancel 2"] },
      label: "the first attempt can still win after a hedge was sent",
    },
    {
      args: [
        [
          { turns: 0, error: "refused" },
          { turns: 0, error: "refused again" },
          { turns: 6, value: "third time" },
        ],
        50,
        3,
      ],
      expected: {
        value: "third time",
        log: ["start 1", "fail 1", "start 2", "fail 2", "start 3", "done 3"],
      },
      label: "quick failures move straight on to the next attempt",
    },
    {
      args: [
        [
          { turns: 60, error: "late failure" },
          { turns: 8, value: "hedge wins" },
        ],
        10,
        2,
      ],
      expected: {
        value: "hedge wins",
        log: ["start 1", "start 2", "done 2", "cancel 1"],
      },
      label: "a loser that would have failed is cancelled instead",
    },
  ],
  solution: `function hedge(request, wait, delay, maxAttempts) {
  return new Promise((resolve, reject) => {
    const controllers = [];
    let started = 0;
    let failed = 0;
    let finished = false;

    function startNext() {
      if (finished || started === maxAttempts) {
        return;
      }
      const controller = new AbortController();
      controllers.push(controller);
      started++;
      const mine = started;

      request(controller.signal).then(
        (value) => {
          if (finished) {
            return;
          }
          finished = true;
          for (const other of controllers) {
            if (other !== controller) {
              other.abort();
            }
          }
          resolve(value);
        },
        (error) => {
          if (finished) {
            return;
          }
          failed++;
          if (failed === maxAttempts) {
            finished = true;
            reject(error);
          } else {
            startNext();
          }
        },
      );

      wait(delay).then(() => {
        if (started === mine) {
          startNext(); // nothing newer has started since this attempt
        }
      });
    }

    startNext();
  });
}

${DRIVER}`,
  explanation: `Everything here is driven by events: an attempt fulfils, an attempt fails, or a timer runs out. The solution keeps a little shared state in the closure of one \`new Promise\` and lets each event update it.

- **\`finished\`** makes rule 4 hold. After the first win (or the final failure), every later event returns early, including the \`AbortError\`s from the attempts it just cancelled. Without it, a cancelled loser would count as a failure.
- **One controller per attempt**, kept in \`controllers\`, so the winner can abort all the others and leave itself alone.
- **Timers that can be ignored.** \`wait\` cannot be cancelled, so each timer checks, when it runs out, whether it still matters: \`started === mine\` means no newer attempt has started since the one that set it. A failure that started an attempt early therefore makes the old timer harmless, which is how rule 3 "restarts" the delay. A version that forgets this check sends a hedge too early, and the second hidden test catches it.
- **Counting failures, not attempts.** Rejecting at the first failure would give up while other attempts are still running. Rejecting only when \`failed === maxAttempts\` waits for all of them, and the error passed to \`reject\` is naturally the last one.

Hedging trades a little extra load for much better slow cases: if 1 request in 100 is stuck, a hedge sent after a short delay rescues almost all of them while adding only a few extra requests. Large search engines use exactly this trick.`,
  alternative: {
    code: `async function hedge(request, wait, delay, maxAttempts) {
  const running = new Map(); // attempt number -> { controller, outcome }
  let started = 0;

  const start = () => {
    started++;
    const n = started;
    const controller = new AbortController();
    const outcome = request(controller.signal).then(
      (value) => ({ kind: "won", n, value }),
      (error) => ({ kind: "failed", n, error }),
    );
    running.set(n, { controller, outcome });
  };

  start();
  while (true) {
    const events = [...running.values()].map((attempt) => attempt.outcome);
    if (started < maxAttempts) {
      events.push(wait(delay).then(() => ({ kind: "timer" })));
    }
    const event = await Promise.race(events);
    if (event.kind === "won") {
      for (const [n, attempt] of running) {
        if (n !== event.n) {
          attempt.controller.abort();
        }
      }
      return event.value;
    }
    if (event.kind === "failed") {
      running.delete(event.n);
      if (started < maxAttempts) {
        start();
      } else if (running.size === 0) {
        throw event.error;
      }
    } else {
      start();
    }
  }
}

${DRIVER}`,
    note: "The same rules as a loop that waits for the next event: each pass races the running attempts against a fresh timer. Every pass begins right after a start or a failure, so a new timer naturally measures the delay from the latest start; timers from earlier passes are simply no longer listened to.",
  },
});

import { defineChallenge } from "@/lib/content/define";

const RULES = `// Ready-made rules. Leave them as they are.
const notEmpty = (name) => name.length > 0;
const shortEnough = (name) => name.length <= 12;
const noSpaces = (name) => !name.includes(" ");
// This rule reads the first character, so it fails on an empty name.
const firstIsLetter = (name) => "abcdefghijklmnopqrstuvwxyz".includes(name[0].toLowerCase());

// The tests call check. Leave it as it is.
function check(name, ruleSet) {
  if (ruleSet === "username") {
    return allOf(notEmpty, shortEnough, noSpaces)(name);
  }
  if (ruleSet === "handle") {
    return allOf(notEmpty, firstIsLetter)(name);
  }
  if (ruleSet === "short") {
    return allOf(shortEnough)(name);
  }
  return allOf()(name);
}
`;

export default defineChallenge({
  id: "all-rules",
  track: "functions",
  title: "Every rule must pass",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "higher-order-functions", "rest-parameters", "closures", "early-return"],
  statement: `A sign-up form checks a name against several small rules, each a function that returns \`true\` or \`false\`. Combining them by hand gets long, so write a helper that combines them for you.

Write \`allOf(...rules)\`. It returns a **new function** that takes a value and returns \`true\` only when **every** rule returns \`true\` for that value.

- Check the rules in order, and **stop at the first one that fails** without calling the rules after it. Later rules may rely on earlier ones having passed.
- With no rules at all, the value passes.

The starter has four rules and a function \`check(name, ruleSet)\` that combines some of them with your \`allOf\`. The tests call \`check\`.

| Call | Returns |
| --- | --- |
| \`check("ada_l", "username")\` | \`true\` |
| \`check("ada lovelace", "username")\` | \`false\` |
| \`check("ada", "handle")\` | \`true\` |`,
  functionName: "check",
  starter: `function allOf(...rules) {
  // 1. Return a new function that takes a value.
  // 2. Inside it, call each rule in turn; stop at the first that fails.
  // 3. If none failed, the value passes.
  return (value) => true;
}

${RULES}`,
  visibleTests: [
    { args: ["ada_l", "username"], expected: true },
    { args: ["ada lovelace", "username"], expected: false },
    { args: ["ada", "handle"], expected: true },
  ],
  hiddenTests: [
    { args: ["", "username"], expected: false, label: "an empty name" },
    {
      args: ["", "handle"],
      expected: false,
      label: "stops before a rule that cannot handle an empty name",
    },
    { args: ["7up", "handle"], expected: false, label: "the second rule fails" },
    { args: ["abcdefghijkl", "username"], expected: true, label: "exactly twelve characters" },
    { args: ["abcdefghijklm", "username"], expected: false, label: "one character too long" },
    { args: ["   ", "short"], expected: true, label: "a set with a single rule" },
    { args: ["anything at all", "none"], expected: true, label: "no rules at all" },
  ],
  solution: `function allOf(...rules) {
  return function (value) {
    for (let i = 0; i < rules.length; i++) {
      if (!rules[i](value)) {
        return false;
      }
    }
    return true;
  };
}

${RULES}`,
  explanation: `The rest parameter gathers the rules into one array, and the returned function closes over it, so the combined check can be built once and used many times.

\`return false\` inside the loop does two jobs: it gives the answer, and it stops the loop, so no later rule is called. That is what keeps \`firstIsLetter\` from reading \`name[0]\` of an empty name, which is \`undefined\`, and throwing a \`TypeError\`.

A loop that sets \`ok = false\` and carries on gets every answer right except that one: it still calls the rules after a failure. And starting from \`true\` and only ever switching to \`false\` is what makes an empty list of rules pass.`,
  alternative: {
    code: `function allOf(...rules) {
  return (value) => {
    let ok = true;
    for (let i = 0; i < rules.length; i++) {
      ok = ok && rules[i](value);
    }
    return ok;
  };
}

${RULES}`,
    note: "&& short-circuits: once ok is false, ok && rules[i](value) is false without calling the rule. The loop still runs to the end, but no rule after a failure is called. The early return says the same thing more directly.",
  },
});

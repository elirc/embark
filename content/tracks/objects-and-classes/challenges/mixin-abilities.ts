import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call buildBot. Leave everything below this line as it is.
const abilities = {
  walker: {
    move() {
      return \`\${this.name} walks\`;
    },
  },
  swimmer: {
    move() {
      return \`\${this.name} swims\`;
    },
    dive() {
      return \`\${this.name} dives\`;
    },
  },
  talker: {
    speak() {
      return \`\${this.name} says hello\`;
    },
  },
};

function buildBot(name, picks, calls) {
  const bot = {
    name,
    speak() {
      return \`\${this.name} beeps\`;
    },
  };
  const result = mix(bot, ...picks.map((pick) => abilities[pick]));
  return {
    same: result === bot,
    said: calls.map((method) =>
      typeof bot[method] === "function" ? bot[method]() : \`\${name} cannot \${method}\`,
    ),
  };
}
`;

export default defineChallenge({
  id: "mixin-abilities",
  track: "objects-and-classes",
  title: "Mix in abilities",
  difficulty: "medium",
  access: "pro",
  concepts: ["composition", "mixins", "this", "objects", "rest-parameters"],
  statement: `Instead of a tall family of classes (a \`WalkingTalkingSwimmingRobot\`...), you can **compose** an object from small behaviour objects. Copying a behaviour's methods onto an object is called a **mixin**.

Write \`mix(target, ...behaviours)\`. It copies every property of each behaviour onto \`target\`, and returns \`target\` itself (not a copy). Two rules decide who wins when names clash:

1. A name \`target\` **already had** before mixing is never replaced. The target's own version wins.
2. Between behaviours, the **later** one wins.

\`\`\`js
const bot = { name: "Ivy", speak() { return \`\${this.name} beeps\`; } };
mix(bot, abilities.walker, abilities.swimmer, abilities.talker);
bot.move();  // "Ivy swims": swimmer came after walker
bot.dive();  // "Ivy dives"
bot.speak(); // "Ivy beeps": the bot's own speak is kept
\`\`\`

The copied methods use \`this\`, and because they are called as \`bot.move()\`, \`this\` is the bot.

The starter includes three behaviours (\`abilities.walker\`, \`abilities.swimmer\`, \`abilities.talker\`) and \`buildBot(name, picks, calls)\`. It makes a bot with a name and its own \`speak\`, mixes in the behaviours named in \`picks\`, then calls each method in \`calls\` (or reports that the bot cannot). It returns \`same\` (did \`mix\` return the bot itself?) and \`said\`. The tests call \`buildBot\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`buildBot("Ivy", ["walker"], ["move", "dive"])\` | \`{ same: true, said: ["Ivy walks", "Ivy cannot dive"] }\` |
| \`buildBot("Ivy", ["talker"], ["speak"])\` | \`{ same: true, said: ["Ivy beeps"] }\` |`,
  functionName: "buildBot",
  starter: `function mix(target, ...behaviours) {
  return Object.assign(target, ...behaviours);
}
${DRIVER}`,
  visibleTests: [
    {
      args: ["Ivy", ["walker"], ["move", "dive"]],
      expected: { same: true, said: ["Ivy walks", "Ivy cannot dive"] },
    },
    {
      args: ["Ivy", ["talker"], ["speak"]],
      expected: { same: true, said: ["Ivy beeps"] },
    },
  ],
  hiddenTests: [
    {
      args: ["Oto", ["walker", "swimmer"], ["move", "dive"]],
      expected: { same: true, said: ["Oto swims", "Oto dives"] },
      label: "the later behaviour wins",
    },
    {
      args: ["Oto", ["swimmer", "walker"], ["move", "dive"]],
      expected: { same: true, said: ["Oto walks", "Oto dives"] },
      label: "the same behaviours in the other order",
    },
    {
      args: ["Pip", [], ["speak", "move"]],
      expected: { same: true, said: ["Pip beeps", "Pip cannot move"] },
      label: "no behaviours at all",
    },
    {
      args: ["Rue", ["talker", "walker", "swimmer"], ["speak", "move", "dive"]],
      expected: { same: true, said: ["Rue beeps", "Rue swims", "Rue dives"] },
      label: "all three behaviours",
    },
  ],
  solution: `function mix(target, ...behaviours) {
  const ownNames = Object.keys(target);
  for (const behaviour of behaviours) {
    for (const [name, value] of Object.entries(behaviour)) {
      if (!ownNames.includes(name)) {
        target[name] = value;
      }
    }
  }
  return target;
}
${DRIVER}`,
  explanation: `\`Object.assign(target, ...sources)\` copies every property of each source onto the target, later sources winning. That already gives rule 2, and it returns the target. But it also overwrites the target's own \`speak\`, which breaks rule 1.

The fix is to write down the target's names **before** copying anything: \`Object.keys(target)\` at the start. Checking \`name in target\` while copying would not work, because after \`walker\` is mixed in, the bot "already has" \`move\`, and \`swimmer\` could no longer replace it.

The copied functions are the very same functions the behaviour objects hold. That is fine because methods find their object through \`this\` at call time: \`bot.move()\` sets \`this\` to \`bot\`. One \`walker\` object can serve any number of bots.

Composing from small pieces like this lets you combine abilities freely, without deciding up front whether a swimming robot is a kind of walking robot.`,
  alternative: {
    code: `function mix(target, ...behaviours) {
  const own = { ...target };
  return Object.assign(target, ...behaviours, own);
}
${DRIVER}`,
    note: "Copy the target's own properties first, then let Object.assign apply them last, so they win over every behaviour. It is short, but it writes the target's own properties twice and relies on the reader spotting why `own` comes last; the loop says its rule out loud.",
  },
});

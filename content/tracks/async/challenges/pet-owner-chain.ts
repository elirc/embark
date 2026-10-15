import { defineChallenge } from "@/lib/content/define";

const SERVICE = `// A pretend clinic service. Leave everything below as it is.
const PETS = {
  0: { name: "Pip", ownerId: 20 },
  1: { name: "Rex", ownerId: 10 },
  2: { name: "Tofu", ownerId: 20 },
  3: { name: "Moss", ownerId: 99 },
};
const OWNERS = { 10: "Ada", 20: "Ravi" };

async function loadPet(id) {
  await null;
  if (PETS[id] === undefined) {
    throw new Error(\`No pet \${id}\`);
  }
  return { id, name: PETS[id].name, ownerId: PETS[id].ownerId };
}

async function loadOwner(id) {
  await null;
  if (OWNERS[id] === undefined) {
    throw new Error(\`No owner \${id}\`);
  }
  return { id, name: OWNERS[id] };
}
`;

export default defineChallenge({
  id: "pet-owner-chain",
  track: "async",
  title: "Who does the pet live with?",
  difficulty: "easy",
  access: "pro",
  concepts: ["promises", "promise-chain", "async-await", "scope", "error-handling"],
  statement: `A vet's clinic keeps pets and owners in two places. \`loadPet(id)\` returns a promise of a pet, such as \`{ id: 1, name: "Rex", ownerId: 10 }\`. \`loadOwner(id)\` returns a promise of an owner, such as \`{ id: 10, name: "Ada" }\`. Each rejects with an error such as \`"No pet 9"\` when the id is unknown.

Write \`petLabel(petId)\` so it returns a promise of a label that needs **both** results:

- \`"<pet name> lives with <owner name>"\` when both load;
- \`"Unknown: <error message>"\` when either load fails. The promise never rejects.

| Call | Fulfils with |
| --- | --- |
| \`petLabel(1)\` | \`"Rex lives with Ada"\` |
| \`petLabel(2)\` | \`"Tofu lives with Ravi"\` |
| \`petLabel(9)\` | \`"Unknown: No pet 9"\` |

The starter chains the two loads, but the last step cannot see the pet any more.`,
  functionName: "petLabel",
  starter: `function petLabel(petId) {
  // 1. Load the pet, then load its owner with pet.ownerId.
  // 2. Build the label. It needs the pet AND the owner, so keep the pet
  //    somewhere the last step can reach it.
  // 3. Turn any failure into "Unknown: <message>".
  return loadPet(petId)
    .then((pet) => loadOwner(pet.ownerId))
    .then((owner) => \`\${pet.name} lives with \${owner.name}\`);
}

${SERVICE}`,
  visibleTests: [
    { args: [1], expected: "Rex lives with Ada" },
    { args: [2], expected: "Tofu lives with Ravi" },
    { args: [9], expected: "Unknown: No pet 9" },
  ],
  hiddenTests: [
    { args: [0], expected: "Pip lives with Ravi", label: "pet id 0 is a real pet" },
    { args: [3], expected: "Unknown: No owner 99", label: "the pet loads but its owner does not" },
    { args: [-1], expected: "Unknown: No pet -1", label: "a negative id" },
    { args: [4], expected: "Unknown: No pet 4", label: "the next id after the last pet" },
    { args: [10], expected: "Unknown: No pet 10", label: "an owner's id is not a pet id" },
  ],
  solution: `async function petLabel(petId) {
  try {
    const pet = await loadPet(petId);
    const owner = await loadOwner(pet.ownerId);
    return \`\${pet.name} lives with \${owner.name}\`;
  } catch (error) {
    return \`Unknown: \${error.message}\`;
  }
}

${SERVICE}`,
  explanation: `In a flat \`.then\` chain, each callback only receives what the step before it returned. The first callback had \`pet\` as its parameter, but a parameter only exists inside its own function. The second callback is a different function, so \`pet\` is not defined there: the starter rejects with a **ReferenceError** whenever the pet loads, and it has no \`catch\` for the calls where it does not.

With \`async\` and \`await\`, every result is an ordinary \`const\` in one function body, so the last line can read both \`pet\` and \`owner\`. One \`try\`/\`catch\` covers both loads: if either promise rejects, \`await\` throws, and the \`catch\` builds the fallback label from the error's message.

Note that the second load needs the first one's answer (\`pet.ownerId\`), so these two cannot run at the same time. Waiting for one before the other is right here.

Pet \`0\` is a reminder not to test ids with truthiness: \`if (!petId)\` would turn a real pet away.`,
  alternative: {
    code: `function petLabel(petId) {
  return loadPet(petId)
    .then((pet) =>
      loadOwner(pet.ownerId).then((owner) => \`\${pet.name} lives with \${owner.name}\`),
    )
    .catch((error) => \`Unknown: \${error.message}\`);
}

${SERVICE}`,
    note: "Keep the chain, but nest the second then inside the first callback. The inner callback is a closure, so it can still see pet. One catch at the end handles a failure in either load.",
  },
});

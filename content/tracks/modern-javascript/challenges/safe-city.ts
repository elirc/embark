import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "safe-city",
  track: "modern-javascript",
  title: "A city that never crashes",
  difficulty: "easy",
  access: "pro",
  concepts: ["optional-chaining", "nullish-coalescing", "null", "undefined"],
  statement: `A sign-up form saves users in many shapes. Some users have a full address, some have none, and sometimes there is no user at all. Write \`safeCity(user)\` that returns the user's city, or \`"Unknown"\` when it is missing.

\`\`\`js
safeCity({ name: "Ama", address: { city: "Accra" } }); // "Accra"
safeCity({ name: "Bo" });                              // "Unknown"
safeCity(null);                                        // "Unknown"
\`\`\`

"Missing" means \`null\` or \`undefined\` somewhere along the way: the user, the \`address\` or the \`city\`. Any other value is a real answer and comes back as it is, even an empty string \`""\`.

The starter crashes with a TypeError when a user has no address. Two operators fix it in one line:

- **optional chaining** \`a?.b\` reads \`b\` only when \`a\` is not \`null\` or \`undefined\`; otherwise the whole chain gives \`undefined\` instead of throwing;
- **nullish coalescing** \`a ?? b\` gives \`b\` only when \`a\` is \`null\` or \`undefined\`.`,
  functionName: "safeCity",
  starter: `function safeCity(user) {
  return user.address.city || "Unknown";
}
`,
  visibleTests: [
    { args: [{ name: "Ama", address: { city: "Accra" } }], expected: "Accra" },
    { args: [{ name: "Bo" }], expected: "Unknown" },
    { args: [null], expected: "Unknown" },
  ],
  hiddenTests: [
    { args: [{ name: "Cy", address: null }], expected: "Unknown", label: "the address is null" },
    {
      args: [{ name: "Di", address: { street: "1 Hill Road" } }],
      expected: "Unknown",
      label: "an address without a city",
    },
    {
      args: [{ name: "Ed", address: { city: "" } }],
      expected: "",
      label: "an empty city is a real value",
    },
    {
      args: [{ name: "Fa", address: { city: "São Paulo", zip: "01000" } }],
      expected: "São Paulo",
      label: "other fields are ignored",
    },
  ],
  solution: `function safeCity(user) {
  return user?.address?.city ?? "Unknown";
}
`,
  explanation: `\`user?.address?.city\` walks the chain one step at a time. The moment a step is \`null\` or \`undefined\`, the chain stops and gives \`undefined\` instead of throwing. So a missing user and a missing address both end as \`undefined\`, exactly like a missing city.

\`?? "Unknown"\` then replaces only \`null\` and \`undefined\`. The starter's \`||\` replaces every **falsy** value, so an empty city \`""\` would wrongly become \`"Unknown"\`. Reach for \`??\` when you mean "missing", and keep \`||\` for when you really mean "any falsy value".`,
  alternative: {
    code: `function safeCity(user) {
  if (user === null || user === undefined) {
    return "Unknown";
  }
  const address = user.address;
  if (address === null || address === undefined) {
    return "Unknown";
  }
  if (address.city === null || address.city === undefined) {
    return "Unknown";
  }
  return address.city;
}
`,
    note: "The same checks written out by hand, one level at a time. This is what ?. and ?? do for you, and it shows why they were added to the language: three guards shrink to one short line.",
  },
});

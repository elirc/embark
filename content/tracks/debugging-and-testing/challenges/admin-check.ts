import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "admin-check",
  track: "debugging-and-testing",
  title: "Everyone is an admin",
  difficulty: "easy",
  access: "pro",
  concepts: ["debugging", "assignment", "strict-equality", "if-statement", "side-effect"],
  statement: `A blog decides who may delete a post. \`canDelete(user, post)\` should return:

- \`true\` for an \`"admin"\`, for any post;
- \`true\` for an \`"editor"\`, but only for their own posts (the post's \`author\` is the user's \`name\`);
- \`false\` for everyone else, including a role written with different capitals, such as \`"Admin"\`.

After a support ticket, someone noticed that **every** user can delete every post, and worse, every user's role shows as \`"admin"\` afterwards. Find the bug and fix it.

\`canDelete\` must not change \`user\` or \`post\`.

| Call | Returns |
| --- | --- |
| \`canDelete({ name: "Ana", role: "admin" }, { author: "Bo" })\` | \`true\` |
| \`canDelete({ name: "Bo", role: "editor" }, { author: "Bo" })\` | \`true\` |
| \`canDelete({ name: "Cy", role: "viewer" }, { author: "Cy" })\` | \`false\` |`,
  functionName: "canDelete",
  starter: `function canDelete(user, post) {
  // 1. Read each condition aloud. Does every one of them only compare?
  // 2. Every role ends up as "admin" afterwards. Which line could write to user.role?
  if (user.role = "admin") {
    return true;
  }
  if (user.role === "editor" && post.author === user.name) {
    return true;
  }
  return false;
}
`,
  visibleTests: [
    { args: [{ name: "Ana", role: "admin" }, { author: "Bo" }], expected: true },
    { args: [{ name: "Bo", role: "editor" }, { author: "Bo" }], expected: true },
    { args: [{ name: "Cy", role: "viewer" }, { author: "Cy" }], expected: false },
  ],
  hiddenTests: [
    { args: [{ name: "Bo", role: "editor" }, { author: "Ana" }], expected: false, label: "an editor and someone else's post" },
    { args: [{ name: "Di", role: "Admin" }, { author: "Bo" }], expected: false, label: "roles are case-sensitive" },
    { args: [{ name: "Ed" }, { author: "Ed" }], expected: false, label: "a user with no role" },
    { args: [{ name: "Fi", role: "" }, { author: "Fi" }], expected: false, label: "an empty role" },
    { args: [{ name: "Gus", role: "admin" }, { author: "Gus" }], expected: true, label: "an admin and their own post" },
  ],
  solution: `function canDelete(user, post) {
  if (user.role === "admin") {
    return true;
  }
  if (user.role === "editor" && post.author === user.name) {
    return true;
  }
  return false;
}
`,
  explanation: `\`=\` is **assignment** and \`===\` is **comparison**. \`if (user.role = "admin")\` does not ask a question: it stores \`"admin"\` in \`user.role\`, and the value of an assignment is the value assigned. \`"admin"\` is a non-empty string, which is truthy, so the condition is always true. Two symptoms, one cause: everyone may delete, and everyone's role is now \`"admin"\`.

This is a good example of reading the evidence. "Every role changed" is a **side effect**, and the only line that writes to \`user.role\` is the condition. Searching the code for the thing that changed often finds the bug faster than stepping through it.

Many teams turn on a linter rule that reports assignments inside conditions, so this mistake is caught before the code even runs.`,
  alternative: {
    code: `function canDelete(user, post) {
  const isAdmin = user.role === "admin";
  const isOwnEdit = user.role === "editor" && post.author === user.name;
  return isAdmin || isOwnEdit;
}
`,
    note: "Name each rule as a boolean and combine them. With no if statements there is no condition where an accidental = can hide, and the names read like the rules in the task.",
  },
});

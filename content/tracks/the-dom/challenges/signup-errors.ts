import { defineChallenge } from "@/lib/content/define";

const NAME = "Enter your name.";
const EMAIL = "Enter an email address like sam@example.com.";
const SHORT = "Use at least 8 characters.";
const DIGIT = "Include at least one digit.";
const MATCH = "The passwords do not match.";

export default defineChallenge({
  id: "signup-errors",
  track: "the-dom",
  title: "Check a sign-up form",
  difficulty: "medium",
  access: "pro",
  concepts: ["forms", "validation", "objects", "strings", "conditionals"],
  statement: `When a sign-up form is submitted, its code reads the four fields into an object and checks them before sending anything. Write \`validateSignup(form)\`. \`form\` has four strings: \`name\`, \`email\`, \`password\` and \`confirm\`.

Return an object with one entry for each field that has a problem, holding the message to show next to that field. Leave out fields that are fine; a valid form gives \`{}\`.

| Field | Problem | Message |
| --- | --- | --- |
| \`name\` | empty, or only spaces | \`"Enter your name."\` |
| \`email\` | not a valid address (see below) | \`"Enter an email address like sam@example.com."\` |
| \`password\` | fewer than 8 characters | \`"Use at least 8 characters."\` |
| \`password\` | 8 or more characters, but no digit \`0\` to \`9\` | \`"Include at least one digit."\` |
| \`confirm\` | not exactly the same as \`password\` | \`"The passwords do not match."\` |

Spaces at either end of the email do not count. After that, a valid email has no spaces, exactly one \`@\` with at least one character before it, and after the \`@\` a part with a \`.\` that is neither its first nor its last character.

\`\`\`js
validateSignup({ name: "Sam", email: "sam@example.com", password: "kettle42", confirm: "kettle42" });
// {}
validateSignup({ name: "", email: "", password: "", confirm: "" });
// { name: "Enter your name.", email: "Enter an email address like sam@example.com.", password: "Use at least 8 characters." }
\`\`\`

Notice the second example: the password and its confirmation are both empty, so they **do** match.`,
  functionName: "validateSignup",
  starter: `function validateSignup(form) {
  const errors = {};
  if (form.name === "") {
    errors.name = "Enter your name.";
  }
  if (form.password.length < 8) {
    errors.password = "Use at least 8 characters.";
  }
  // Still to check: the email, a digit in the password, and the confirmation.
  return errors;
}
`,
  visibleTests: [
    {
      args: [{ name: "Sam", email: "sam@example.com", password: "kettle42", confirm: "kettle42" }],
      expected: {},
    },
    {
      args: [{ name: "", email: "", password: "", confirm: "" }],
      expected: { name: NAME, email: EMAIL, password: SHORT },
    },
    {
      args: [
        { name: "Sam", email: "sam@example", password: "longpassword", confirm: "longpassword" },
      ],
      expected: { email: EMAIL, password: DIGIT },
    },
  ],
  hiddenTests: [
    {
      args: [
        { name: "   ", email: " sam@example.com ", password: "abcdefg1", confirm: "abcdefg1" },
      ],
      expected: { name: NAME },
      label: "a name of only spaces; spaces around the email; exactly 8 characters",
    },
    {
      args: [{ name: "Ana", email: "ana@@example.com", password: "abc12345", confirm: "abc12346" }],
      expected: { email: EMAIL, confirm: MATCH },
      label: "two @ signs and a confirmation one digit off",
    },
    {
      args: [{ name: "Ana", email: "@example.com", password: "2short", confirm: "2short" }],
      expected: { email: EMAIL, password: SHORT },
      label: "nothing before the @; short even with a digit",
    },
    {
      args: [{ name: "Li", email: "li@example.", password: "12345678", confirm: "12345678" }],
      expected: { email: EMAIL },
      label: "a dot at the very end",
    },
    {
      args: [{ name: "Li", email: "li@.org", password: "0000aaaa", confirm: "0000aaaa " }],
      expected: { email: EMAIL, confirm: MATCH },
      label: "a dot straight after the @; an extra space in the confirmation",
    },
    {
      args: [
        { name: "Jo", email: "jo smith@mail.co", password: "sunflower9", confirm: "sunflower9" },
      ],
      expected: { email: EMAIL },
      label: "a space inside the email",
    },
  ],
  solution: `function isEmail(text) {
  const email = text.trim();
  const at = email.indexOf("@");
  if (email.includes(" ") || at < 1 || at !== email.lastIndexOf("@")) {
    return false;
  }
  const domain = email.slice(at + 1);
  const dot = domain.indexOf(".");
  const lastDot = domain.lastIndexOf(".");
  return dot > 0 && lastDot < domain.length - 1;
}

function hasDigit(text) {
  for (const char of text) {
    if (char >= "0" && char <= "9") {
      return true;
    }
  }
  return false;
}

function validateSignup(form) {
  const errors = {};
  if (form.name.trim() === "") {
    errors.name = "Enter your name.";
  }
  if (!isEmail(form.email)) {
    errors.email = "Enter an email address like sam@example.com.";
  }
  if (form.password.length < 8) {
    errors.password = "Use at least 8 characters.";
  } else if (!hasDigit(form.password)) {
    errors.password = "Include at least one digit.";
  }
  if (form.confirm !== form.password) {
    errors.confirm = "The passwords do not match.";
  }
  return errors;
}
`,
  explanation: `Each rule is its own small check, and each failure adds one key to \`errors\`. Returning an object of messages, rather than \`true\` or \`false\`, gives the page everything it needs: show each message next to its field, and send the form only when \`Object.keys(errors).length === 0\`.

Some details worth noticing:

- \`form.name.trim() === ""\` catches a name of only spaces, which the starter misses.
- The two password rules use \`if ... else if\`, so a field never gets two messages: a short password is told about its length first.
- \`isEmail\` uses \`indexOf\` and \`lastIndexOf\` together: if the first and last \`@\` are in the same place, there is exactly one. \`at < 1\` also covers "no @ at all" (\`-1\`) and "nothing before it" (\`0\`).
- \`char >= "0" && char <= "9"\` compares characters by their order, so it is true only for the ten digits.
- \`confirm\` is compared exactly, spaces included, because a password with a space is a different password.

These checks are a first line of help for the user. A real site checks again on its server, because anyone can send data without using your form.`,
  alternative: {
    code: `const RULES = [
  ["name", (f) => f.name.trim() === "", "Enter your name."],
  [
    "email",
    (f) => {
      const email = f.email.trim();
      const [user, domain, extra] = email.split("@");
      if (email.includes(" ") || extra !== undefined || !user || !domain) {
        return true;
      }
      return domain.indexOf(".") < 1 || domain.endsWith(".");
    },
    "Enter an email address like sam@example.com.",
  ],
  ["password", (f) => f.password.length < 8, "Use at least 8 characters."],
  ["password", (f) => ![..."0123456789"].some((d) => f.password.includes(d)), "Include at least one digit."],
  ["confirm", (f) => f.confirm !== f.password, "The passwords do not match."],
];

function validateSignup(form) {
  const errors = {};
  for (const [field, fails, message] of RULES) {
    if (!(field in errors) && fails(form)) {
      errors[field] = message;
    }
  }
  return errors;
}
`,
    note: "Keep the rules as data: each entry names a field, a function that spots the problem and a message. The loop keeps only the first problem per field. Adding a rule is one more line in the list, which suits forms with many fields.",
  },
});

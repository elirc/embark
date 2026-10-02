// Password strength meter
// Lines 1 to 34 connect your functions to the page. They are locked.
const MIN_LENGTH = 8;
const DIGITS = "0123456789";
const CAPITALS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SYMBOLS = "!?@#$%&*+-=_.,:;";

const input = document.querySelector("#password");

// Ticks a rule on the page when met is true.
function mark(selector, met) {
  document.querySelector(selector).className = met ? "met" : "";
}

// Calls your functions with the password in the box and shows the answers.
function show() {
  const password = input.value;
  mark("#rule-length", hasMinLength(password));
  mark("#rule-digit", hasDigit(password));
  mark("#rule-upper", hasUpper(password));
  mark("#rule-symbol", hasSymbol(password));
  const points = score(password);
  document.querySelector("#meter").value = points;
  document.querySelector("#points").textContent = `Score: ${points} out of 4`;
  const word = label(points);
  document.querySelector("#verdict").textContent = word;
  document.querySelector("#verdict").className = `level-${word}`;
  document.querySelector("#tip").textContent = nextTip(password);
}

// Every time the password changes, show the answers again.
input.addEventListener("input", show);

// ---- Your functions go below this line. ----

// Each function below starts with a placeholder answer.
// Replace the placeholders with real rules, one step at a time.

function hasMinLength(password) {
  return password.length >= MIN_LENGTH;
}

function hasDigit(password) {
  for (let i = 0; i < password.length; i++) {
    if (DIGITS.includes(password[i])) {
      return true;
    }
  }
  return false;
}

function containsAny(password, characters) {
  for (let i = 0; i < password.length; i++) {
    if (characters.includes(password[i])) {
      return true;
    }
  }
  return false;
}

function hasUpper(password) {
  return containsAny(password, CAPITALS);
}

function hasSymbol(password) {
  return containsAny(password, SYMBOLS);
}

function hasBannedWord(password) {
  return password.toLowerCase().includes("password");
}

function score(password) {
  if (hasBannedWord(password)) {
    return 0;
  }
  let points = 0;
  if (hasMinLength(password)) {
    points++;
  }
  if (hasDigit(password)) {
    points++;
  }
  if (hasUpper(password)) {
    points++;
  }
  if (hasSymbol(password)) {
    points++;
  }
  return points;
}

function label(points) {
  if (points <= 1) {
    return "Weak";
  }
  if (points === 2) {
    return "Fair";
  }
  if (points === 3) {
    return "Good";
  }
  return "Strong";
}

function nextTip(password) {
  if (hasBannedWord(password)) {
    return "Leave out the word password.";
  }
  if (!hasMinLength(password)) {
    return "Use at least 8 characters.";
  }
  if (!hasDigit(password)) {
    return "Add a digit.";
  }
  if (!hasUpper(password)) {
    return "Add a capital letter.";
  }
  if (!hasSymbol(password)) {
    return "Add a symbol, such as # or %.";
  }
  return "All four rules are met.";
}

// Show the answers once for the starting password.
show();

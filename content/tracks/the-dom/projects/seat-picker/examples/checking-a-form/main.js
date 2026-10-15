const form = document.querySelector("#sign-up");
const whoInput = document.querySelector("#who");
const ageInput = document.querySelector("#age");
const problemLine = document.querySelector("#problem");
const welcome = document.querySelector("#welcome");

// Returns the first thing wrong with a sign-up, or "" when nothing is.
function signUpProblem(name, age) {
  if (name.trim() === "") {
    return "Please enter a name.";
  }
  if (Number(age) < 16) {
    return "You need to be 16 or older to join.";
  }
  return "";
}

form.addEventListener("submit", (event) => {
  event.preventDefault(); // keep the page instead of reloading it
  const problem = signUpProblem(whoInput.value, ageInput.value);
  problemLine.textContent = problem;
  if (problem !== "") {
    return;
  }
  welcome.textContent = `Welcome, ${whoInput.value.trim()}!`;
  form.reset();
});

console.log(JSON.stringify(signUpProblem("   ", "30")));
console.log(JSON.stringify(signUpProblem("Sam", "12")));
console.log(JSON.stringify(signUpProblem("Sam", "30")));

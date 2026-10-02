function debounce(fn, ms) {
  let timer = null;
  return (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      fn(value);
    }, ms);
  };
}

function searchFor(text) {
  console.log("Searching for", text);
}

const searchSoon = debounce(searchFor, 300);

// Three quick key presses: only the last one is searched.
searchSoon("p");
searchSoon("pa");
searchSoon("par");

// A pause, then one more key press: searched on its own.
setTimeout(() => {
  searchSoon("pari");
}, 500);

console.log("Four calls made, no searches yet.");

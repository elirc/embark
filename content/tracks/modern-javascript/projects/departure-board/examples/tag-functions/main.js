// A tag function receives the fixed pieces of the template and the values separately.
function show(strings, ...values) {
  console.log("strings:", strings);
  console.log("values:", values);
  return "anything the tag likes";
}

const item = "Kettle";
const price = 24;
console.log(show`The ${item} costs ${price} pounds.`);

// There is always one more string than values, so the pieces can be woven back together.
function shout(strings, ...values) {
  let result = strings[0];
  values.forEach((value, i) => {
    result += String(value).toUpperCase() + strings[i + 1];
  });
  return result;
}

console.log(shout`The ${item} costs ${price} pounds.`);

// A tag can also be called like any function, with an array of strings.
console.log(shout(["Hello, ", "!"], "sam"));

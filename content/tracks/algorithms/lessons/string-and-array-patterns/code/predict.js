const marks = Array.from({ length: 4 }, (_, i) => i * 3);
console.log(marks.join(" "));

const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const shift = 7 % days.length;
console.log(shift);
const cut = days.length - shift;
console.log([...days.slice(cut), ...days.slice(0, cut)].join(" "));

const prefix = [0];
for (const n of [4, 1, 3]) {
  prefix.push(prefix[prefix.length - 1] + n);
}
console.log(prefix.join(" "));

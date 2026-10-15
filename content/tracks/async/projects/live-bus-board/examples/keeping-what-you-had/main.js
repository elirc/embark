const lastTime = [
  { id: "red", name: "Red line", trains: 4 },
  { id: "blue", name: "Blue line", trains: 2 },
];

const old = lastTime.find((item) => item.id === "blue");
console.log("Found:", old);
console.log("Missing:", lastTime.find((item) => item.id === "green"));

const trains = old === undefined ? 0 : old.trains;
const shown = { id: "blue", name: "Blue line", trains, problem: "No answer." };
console.log("Shown now:", shown);
console.log("The old object is unchanged:", old);

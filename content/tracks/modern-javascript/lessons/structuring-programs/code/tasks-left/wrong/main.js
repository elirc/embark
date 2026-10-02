import { tasks, addTask, completeTask } from "./state.js";
import { formatTasks } from "./render.js";

function countLeft(list) {
  return list.filter((task) => !task.done).length;
}

function formatLeft(count) {
  return `${count} tasks left`;
}

addTask("Pack the tent");
addTask("Check the map");
addTask("Fill the bottles");
completeTask("Check the map");

console.log(formatTasks(tasks));
// Print how many tasks are left here.
const leftLine = formatLeft(countLeft(tasks));
console.log(leftLine);

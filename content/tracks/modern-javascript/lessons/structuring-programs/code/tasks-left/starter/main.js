import { tasks, addTask, completeTask } from "./state.js";
import { formatTasks } from "./render.js";

addTask("Pack the tent");
addTask("Check the map");
addTask("Fill the bottles");
completeTask("Check the map");

console.log(formatTasks(tasks));
// Print how many tasks are left here.

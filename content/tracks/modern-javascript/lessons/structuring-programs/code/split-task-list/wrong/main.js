// A tiny task list, all in one file. Split it into three modules.
import { tasks, addTask, completeTask } from "./state.js";
import { formatTasks } from "./render.js";

addTask("Water the plants");
addTask("Call the library");
completeTask("Water the plants");

const report = formatTasks(tasks);
console.log(report);

// A tiny task list, all in one file. Split it into three modules.
const tasks = [];

function addTask(title) {
  tasks.push({ title, done: false });
}

function completeTask(title) {
  const task = tasks.find((t) => t.title === title);
  if (task) {
    task.done = true;
  }
}

function formatTask(task) {
  return `${task.done ? "[x]" : "[ ]"} ${task.title}`;
}

function formatTasks(list) {
  return list.map(formatTask).join("\n");
}

addTask("Water the plants");
addTask("Call the library");
completeTask("Water the plants");

const report = formatTasks(tasks);
console.log(report);

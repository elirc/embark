// render.js: turns tasks into text.
function formatTask(task) {
  return `${task.done ? "[x]" : "[ ]"} ${task.title}`;
}

function formatTasks(list) {
  return list.map(formatTask).join("\n");
}

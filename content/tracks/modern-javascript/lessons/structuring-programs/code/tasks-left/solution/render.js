// render.js: turns tasks into text.
export function formatTasks(list) {
  return list.map((task) => `${task.done ? "[x]" : "[ ]"} ${task.title}`).join("\n");
}

export function formatLeft(count) {
  return `${count} tasks left`;
}

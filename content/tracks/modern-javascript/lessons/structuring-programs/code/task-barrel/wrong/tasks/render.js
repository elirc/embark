function formatTask(task) {
  return `${task.done ? "[x]" : "[ ]"} ${task.title}`;
}

export function formatTasks(list) {
  return list.map(formatTask).join("\n");
}

export function formatCount(list) {
  return `${list.length} tasks`;
}

// state.js: the tasks, in the order they were added.
export const tasks = [];

export function addTask(title) {
  tasks.push({ title, done: false });
}

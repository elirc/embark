// state.js: the tasks, and the functions that change them.
export const tasks = [];

export function addTask(title) {
  tasks.push({ title, done: false });
}

export function completeTask(title) {
  const task = tasks.find((t) => t.title === title);
  if (task) {
    task.done = true;
  }
}

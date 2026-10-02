export const tasks = [];

export function addTask(title) {
  tasks.push({ title, done: false });
}

// logic.js: calculations about tasks.
export function countLeft(list) {
  return list.filter((task) => !task.done).length;
}

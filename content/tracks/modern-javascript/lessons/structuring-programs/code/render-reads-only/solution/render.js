// render.js: shows the tasks in A to Z order.
export function formatByTitle(list) {
  const sorted = [...list].sort((a, b) => a.title.localeCompare(b.title));
  return sorted.map((task) => `- ${task.title}`).join("\n");
}

// Text someone typed, about to go into innerHTML.
const typed = 'Rock & roll <i>forever</i> "loud"';

// One pass: each character is looked up once, so nothing is escaped twice.
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const safe = typed.replace(/[&<>"']/g, (char) => ENTITIES[char]);
console.log(safe);

// Several passes in the wrong order: the & of each &lt; is escaped again.
const twice = typed.replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("&", "&amp;");
console.log(twice);

// Without the g flag, replace changes only the first match.
console.log("<b><i>".replace(/</, "&lt;"));

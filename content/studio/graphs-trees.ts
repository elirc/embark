import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "tree-preorder-traversal",
    bugDistractors: ["Sort children first", "Record leaves twice", "Exclude root from traversal"],
    title: "Tree preorder traversal",
    lesson: "algorithms/trees-and-graphs",
    summary: "Visit each parent before its children.",
    mechanism:
      "Preorder traversal processes a node before recursively visiting its children. This gives a natural outline order for nested menus and lets a parent decision control whether its descendants are explored.",
    limit:
      "A tree has one parent path to each child; a general graph can contain cycles and needs a visited set. Deep recursion can exceed the call stack, so iterative traversal may be needed for untrusted depth.",
    analogy: [
      "Read a chapter heading before the sections underneath it.",
      "Heading = parent node",
      "Sections = children",
      "A book outline is acyclic, unlike a graph of cross-references.",
    ],
    code: "const tree = { name: 'A', children: [{ name: 'B', children: [] }, { name: 'C', children: [] }] };\nconst out = [];\nfunction walk(node) { out.push(node.name); node.children.forEach(walk); }\nwalk(tree); console.log(out.join(','));",
    output: "A,B,C",
    steps: [
      "Record A before descending.",
      "Visit B then C in child-array order.",
      "Use a visited set if edges can point back to earlier nodes.",
    ],
    question: [
      "When is a node recorded in preorder?",
      "Before visiting its children",
      "After all descendants",
      "Only if it is a leaf",
      "After sorting every level",
    ],
    bug: [
      "const tree = {name:'A',children:[{name:'B',children:[]}]};\nconst out=[]; function walk(n){ n.children.forEach(walk); out.push(n.name); } walk(tree); console.log(out);",
      "What order does this code implement instead?",
      "It records children before their parent, which is postorder",
      "Move the record operation before visiting children for preorder.",
    ],
    compare: [
      "Postorder visit",
      "const n={name:'A',children:[{name:'B',children:[]}]};\nfunction visit(x){x.children.forEach(visit);console.log(x.name)} visit(n);",
      "Postorder is useful when a parent result depends on completed child results.",
    ],
    build: [
      "Menu outline printer",
      "Print a nested menu with each parent before its child pages.",
      "Preserve sibling order",
      "Add indentation proportional to depth.",
    ],
  },
  {
    id: "tree-postorder-aggregate",
    bugDistractors: [
      "Count parent twice",
      "Flatten children before summing",
      "Start reducer at one",
    ],
    title: "Postorder tree aggregation",
    lesson: "algorithms/trees-and-graphs",
    summary: "Compute child results before a parent total.",
    mechanism:
      "Postorder evaluation asks children for their results before combining them at the parent. A folder size, nested comment count, or expression-tree value follows this dependency order.",
    limit:
      "Define whether the node itself counts and what an empty child list contributes. A cyclic graph cannot be evaluated with naive tree recursion because calls would never finish.",
    analogy: [
      "A manager totals team reports only after every team member submits one.",
      "Member reports = child results",
      "Manager total = parent aggregate",
      "Circular reporting lines would make this procedure impossible without a separate rule.",
    ],
    code: "const root = { own: 2, children: [{ own: 3, children: [] }, { own: 4, children: [] }] };\nfunction total(node) { return node.own + node.children.reduce((sum, child) => sum + total(child), 0); }\nconsole.log(total(root));",
    output: "9",
    steps: [
      "Leaf totals are three and four.",
      "The root adds its own two to child totals.",
      "An empty children array contributes zero.",
    ],
    question: [
      "Why evaluate children before the parent?",
      "The parent total depends on each child total",
      "The root must be printed first",
      "Only leaves can contain values",
      "Sorting is required",
    ],
    bug: [
      "function total(node) { return node.own + node.children.length; }\nconsole.log(total({own:2,children:[{own:3,children:[]}]}));",
      "What information is lost?",
      "Child values and deeper descendants are never aggregated",
      "Recursively compute each child total before combining at the parent.",
    ],
    compare: [
      "Count immediate children",
      "const node={own:2,children:[{own:3,children:[]}]};\nconsole.log(node.own+node.children.length);",
      "Immediate-child count is a different measurement from the total of all nested values.",
    ],
    build: [
      "Folder size calculator",
      "Sum each folder's own bytes plus all descendant folders' bytes.",
      "Test a leaf and a nested folder",
      "Add a largest-subfolder report alongside the total.",
    ],
  },
  {
    id: "tree-height-recursion",
    bugDistractors: [
      "Leaves always have height zero",
      "Sibling order changes height",
      "Max must precede recursion",
    ],
    title: "Compute tree height",
    lesson: "algorithms/trees-and-graphs",
    summary: "Find the longest path from a node to a leaf.",
    mechanism:
      "Tree height is one plus the maximum child height when counting nodes along a path. The recursive base case gives a leaf height of one and lets each parent combine child answers.",
    limit:
      "State whether height counts nodes or edges; both conventions exist and differ by one. An empty tree needs its own convention, and very deep trees may require an explicit stack.",
    analogy: [
      "A building's height follows its tallest stack of floors, not the sum of all rooms.",
      "Floor = node",
      "Tallest branch = maximum child height",
      "A building analogy cannot define whether the ground level counts; the convention must be stated.",
    ],
    code: "function height(n) { return n ? 1 + Math.max(0, ...n.children.map(height)) : 0; }\nconst tree = { children: [{ children: [] }, { children: [{ children: [] }] }] };\nconsole.log(height(tree));",
    output: "3",
    steps: [
      "Leaves have height one.",
      "The deeper right branch has height two below the root.",
      "An empty tree has height zero in this node-count convention.",
    ],
    question: [
      "Why use maximum child height?",
      "Height follows the longest root-to-leaf path",
      "Height sums all nodes",
      "Height counts siblings only",
      "Height requires sorted child labels",
    ],
    bug: [
      "function height(n) { return 1 + n.children.reduce((sum,c) => sum + height(c), 0); }\nconsole.log(height({children:[{children:[]},{children:[]}]}));",
      "What quantity does this compute instead?",
      "It sums branch sizes rather than choosing the longest path",
      "Use the maximum child height when combining a parent's result.",
    ],
    compare: [
      "Node count",
      "function count(n){return 1+n.children.reduce((s,c)=>s+count(c),0)}\nconsole.log(count({children:[{children:[]},{children:[]}]}));",
      "Node count measures all nodes, while height measures only the longest branch.",
    ],
    build: [
      "Category depth meter",
      "Report the maximum nesting depth of a category tree.",
      "State whether the root counts as depth one",
      "Add a warning when nesting exceeds a chosen limit.",
    ],
  },
  {
    id: "lowest-common-ancestor",
    bugDistractors: [
      "Paths need equal lengths",
      "First shared value is deepest",
      "Sort paths alphabetically",
    ],
    title: "Lowest common ancestor in a tree",
    lesson: "algorithms/trees-and-graphs",
    summary: "Find the deepest node shared by two root paths.",
    mechanism:
      "In a rooted tree, each node has one path from the root. The lowest common ancestor is the last node shared by the two paths before they diverge.",
    limit:
      "Both targets must belong to the same tree for the result to be meaningful. A simple path-comparison approach uses extra memory; more specialized methods matter only for many queries or huge trees.",
    analogy: [
      "Two employees share a management chain until their reporting lines split.",
      "Management chain = root path",
      "Last shared manager = ancestor",
      "An organizational chart with multiple managers is a graph, not this simple tree model.",
    ],
    code: "const a = ['root', 'products', 'books'];\nconst b = ['root', 'products', 'games'];\nlet common = null;\nfor (let i = 0; i < Math.min(a.length, b.length) && a[i] === b[i]; i++) common = a[i];\nconsole.log(common);",
    output: "products",
    steps: [
      "Compare paths from the root.",
      "Root and products match; the next names differ.",
      "A missing path should be rejected before comparing.",
    ],
    question: [
      "What is the lowest common ancestor?",
      "The final shared node on both root paths",
      "Always the root",
      "The first leaf encountered",
      "The alphabetically earliest node",
    ],
    bug: [
      "const a=['root','products','books']; const b=['root','products','games'];\nconsole.log(a.find(x=>b.includes(x)));",
      "Why is root returned instead of products?",
      "find chooses the first shared node rather than the deepest shared prefix node",
      "Advance through matching path positions and retain the last shared node.",
    ],
    compare: [
      "First shared value",
      "const a=['root','products','books'],b=['root','products','games'];\nconsole.log(a.find(x=>b.includes(x)));",
      "Set membership alone loses path depth and chooses a shallow match.",
    ],
    build: [
      "Category ancestor finder",
      "Given two validated category paths, return their deepest common category.",
      "Compare matching prefixes",
      "Handle identical paths and paths with no shared root.",
    ],
  },
  {
    id: "graph-adjacency-list",
    bugDistractors: [
      "Use numeric node keys",
      "Map.get rejects empty arrays",
      "Store edge at destination only",
    ],
    title: "Represent graph neighbors",
    lesson: "algorithms/trees-and-graphs",
    summary: "Store outgoing edges beside each node.",
    mechanism:
      "An adjacency list maps each node to its direct neighbors. It is compact for sparse graphs and makes traversal straightforward because the next reachable nodes are available from the current key.",
    limit:
      "Decide whether edges are directed and whether absent nodes mean no neighbors or invalid data. For an undirected graph, add both directions; otherwise traversal may unexpectedly work only one way.",
    analogy: [
      "A station directory lists every station reachable in one ride.",
      "Station = node",
      "Listed connection = outgoing edge",
      "A one-way service cannot be treated as bidirectional without adding the reverse connection.",
    ],
    code: "const graph = new Map([['A', ['B', 'C']], ['B', ['C']], ['C', []]]);\nconsole.log(graph.get('A').join(','));\nconsole.log(graph.get('C').length);",
    output: "B,C\n0",
    steps: [
      "A has two outgoing neighbors.",
      "C has no outgoing neighbors.",
      "For undirected A-B, B must also list A.",
    ],
    question: [
      "What does graph.get('A') contain?",
      "A's direct outgoing neighbors",
      "Every node in the graph",
      "Only nodes that point into A",
      "A sorted shortest path",
    ],
    bug: [
      "const graph = new Map([['A',['B']],['B',[]]]);\nconsole.log(graph.get('B').includes('A'));",
      "Why can't B travel back to A?",
      "Only the A-to-B direction was recorded",
      "Add B-to-A as well when modeling an undirected edge.",
    ],
    compare: [
      "Flat edge list",
      "const edges=[['A','B'],['A','C'],['B','C']];\nconsole.log(edges.filter(([from])=>from==='A').map(([,to])=>to));",
      "An edge list is convenient for input, but neighbor queries must scan it unless it is indexed.",
    ],
    build: [
      "Transit neighbor map",
      "Build a station-to-neighbors Map from a list of directed routes.",
      "Include stations with zero outgoing routes",
      "Add a reverse-route option for undirected walking paths.",
    ],
  },
  {
    id: "depth-first-path-discovery",
    bugDistractors: [
      "Edges need weights",
      "Recursive function returns boolean",
      "A-to-B edge is missing",
    ],
    title: "Depth first path discovery",
    lesson: "algorithms/trees-and-graphs",
    summary: "Explore one branch and backtrack to find a route.",
    mechanism:
      "Depth first search can carry the current route through neighbors and return when it reaches a target. A visited set prevents cycling back through already explored nodes.",
    limit:
      "The first route discovered by depth first search is not necessarily the shortest in edge count. Neighbor order influences the returned path, so use breadth first search when shortest hops matter.",
    analogy: [
      "Explore one hallway to its end, then return to the last junction.",
      "Hallway = edge",
      "Junction record = visited set",
      "The first exit found may take more turns than another route.",
    ],
    code: "const g={A:['B','C'],B:['D'],C:[],D:[]};\nfunction find(n,target,seen=new Set()){if(n===target)return [n];seen.add(n);for(const next of g[n]){if(seen.has(next))continue;const tail=find(next,target,seen);if(tail)return [n,...tail]}return null}\nconsole.log(find('A','D').join('->'));",
    output: "A->B->D",
    steps: [
      "Start at A and visit B first.",
      "B reaches D, so unwind the route.",
      "A cycle needs seen checks before recursive calls.",
    ],
    question: [
      "What does a visited set prevent?",
      "Repeated exploration around graph cycles",
      "All possible routes",
      "Every recursive call",
      "The first path from being returned",
    ],
    bug: [
      "const g={A:['B'],B:['A']};\nfunction walk(n){for(const next of g[n])walk(next)}\n// walk('A') would recurse forever",
      "Why would walk('A') not terminate?",
      "The A-B cycle is revisited without remembering seen nodes",
      "Record visited nodes before following outgoing edges.",
    ],
    compare: [
      "Reachability only",
      "const g={A:['B'],B:[]};\nconsole.log(g.A.includes('B'));",
      "A direct-neighbor check cannot discover a path through several edges.",
    ],
    build: [
      "Dependency route explorer",
      "Find one route from a starting package to a nested dependency.",
      "Track visited packages to stop cycles",
      "Show a missing-target result distinctly from an empty route.",
    ],
  },
  {
    id: "topological-dependency-order",
    bugDistractors: [
      "Sort task names alphabetically",
      "Both tasks are already ready",
      "Treat dependencies as undirected",
    ],
    title: "Topological dependency order",
    lesson: "algorithms/trees-and-graphs",
    summary: "Schedule prerequisites before dependents.",
    mechanism:
      "A topological order places every prerequisite before any task that depends on it. Repeatedly choose a task whose remaining prerequisite count is zero, then remove its outgoing dependency effects.",
    limit:
      "A directed cycle has no valid topological order. Detect a cycle when fewer nodes are emitted than exist, and remember that multiple valid orders may exist for independent tasks.",
    analogy: [
      "A construction schedule lays a foundation before walls and a roof.",
      "Prerequisite = incoming edge",
      "Ready task = zero remaining prerequisites",
      "A requirement loop such as roof before foundation and foundation before roof cannot be scheduled.",
    ],
    code: "const tasks=['design','build','ship'];\nconst deps={design:[],build:['design'],ship:['build']};\nconst done=[]; while(done.length<tasks.length){const next=tasks.find(t=>!done.includes(t)&&deps[t].every(d=>done.includes(d)));if(!next)break;done.push(next)}\nconsole.log(done.join('->'));",
    output: "design->build->ship",
    steps: [
      "Design has no prerequisite and becomes ready.",
      "Build follows design; ship follows build.",
      "No ready task with work remaining indicates a cycle or missing dependency.",
    ],
    question: [
      "What makes a task ready?",
      "All its prerequisites have already been emitted",
      "Its name is shortest",
      "It has the most dependents",
      "It was listed first in source code",
    ],
    bug: [
      "const deps={A:['B'],B:['A']};\nconst ready=Object.keys(deps).filter(t=>deps[t].length===0);\nconsole.log(ready);",
      "What should an empty ready list signal here?",
      "The two tasks form a cycle with no valid starting task",
      "Report a cycle rather than claiming a completed schedule.",
    ],
    compare: [
      "Alphabetical order",
      "console.log(['ship','design','build'].sort().join('->'));",
      "Alphabetical sorting does not account for dependency edges.",
    ],
    build: [
      "Course prerequisite planner",
      "Order courses so every prerequisite appears first.",
      "Detect when no remaining course is ready",
      "Return one valid order for a plan with independent courses.",
    ],
  },
  {
    id: "weighted-shortest-path",
    bugDistractors: [
      "Direct edge must win",
      "More hops always cost more",
      "Cost equals node count",
    ],
    title: "Weighted shortest path",
    lesson: "algorithms/trees-and-graphs",
    summary: "Choose the cheapest route when edges have nonnegative costs.",
    mechanism:
      "For nonnegative edge weights, repeatedly expand the unsettled node with the smallest known cost and relax its outgoing edges. A longer hop count can still have a cheaper total weight.",
    limit:
      "This Dijkstra-style reasoning fails with negative edges because a settled distance might later improve. For large graphs use a priority queue rather than scanning every unsettled node.",
    analogy: [
      "Choose the cheapest travel bill, accounting for each leg's fare rather than counting rides.",
      "Leg fare = edge weight",
      "Current cheapest bill = tentative distance",
      "A rebate on a later leg would break the nonnegative-cost assumption.",
    ],
    code: "const routes={A:[['B',5],['C',1]],B:[],C:[['B',1]]};\nconst dist={A:0,B:Infinity,C:Infinity},used=new Set();\nfor(let i=0;i<3;i++){const n=Object.keys(dist).filter(x=>!used.has(x)).sort((a,b)=>dist[a]-dist[b])[0];used.add(n);for(const [to,cost] of routes[n])dist[to]=Math.min(dist[to],dist[n]+cost)}\nconsole.log(dist.B);",
    output: "2",
    steps: [
      "Direct A-to-B costs five.",
      "A-to-C-to-B costs one plus one, improving B to two.",
      "All edge costs must be nonnegative for settlement to be safe.",
    ],
    question: [
      "Why is B's cheapest cost two?",
      "The route through C costs one plus one",
      "The direct edge is always cheapest",
      "Two hops always beat one hop",
      "Distances count nodes, not weights",
    ],
    bug: [
      "const routes={A:[['B',5],['C',1]],C:[['B',1]]};\nconsole.log(routes.A.find(([to])=>to==='B')[1]);",
      "Why is five not the shortest cost?",
      "A cheaper indirect route through C exists",
      "Relax all reachable weighted edges instead of choosing only a direct edge.",
    ],
    compare: [
      "Hop counting",
      "const path=['A','C','B'];\nconsole.log(path.length-1);",
      "Hop count ignores individual edge costs and answers a different routing question.",
    ],
    build: [
      "Delivery cost router",
      "Find the cheapest route in a small map of nonnegative delivery costs.",
      "Relax an indirect path cheaper than a direct path",
      "Return an explicit unreachable result and record the chosen route.",
    ],
  },
];

export const graphsTrees = engineeringTrack("graphs-trees", entries);

import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "dp-state-definition",
    bugDistractors: [
      "Initial state has zero ways",
      "Start loop at step one",
      "Count moves instead of routes",
    ],
    title: "Define a dynamic programming state",
    lesson: "algorithms/problem-solving-method",
    summary: "Give every reusable subproblem one precise meaning.",
    mechanism:
      "A dynamic programming state is a compact description of a subproblem whose answer can be reused. For stair counting, ways[i] means the number of ways to reach step i, and the recurrence combines ways from prior reachable steps.",
    limit:
      "A state must include every fact that affects the future answer. If two situations with different remaining choices collapse into one state, caching their shared value produces wrong results.",
    analogy: [
      "A travel ledger records the number of routes to each station.",
      "Station = state",
      "Incoming routes = recurrence",
      "A station name alone is insufficient if ticket restrictions also affect onward travel.",
    ],
    code: "const ways=[1,1];\nfor(let i=2;i<=4;i++)ways[i]=ways[i-1]+ways[i-2];\nconsole.log(ways[4]);",
    output: "5",
    steps: [
      "ways[0] is one empty route; ways[1] is one single step.",
      "Each later step can be reached from one or two steps back.",
      "Specify what step zero means before writing the recurrence.",
    ],
    question: [
      "What does ways[i] represent?",
      "The number of ways to reach step i",
      "The step's printed label",
      "The number of loops already run",
      "The largest jump allowed by JavaScript",
    ],
    bug: [
      "const ways=[1,1];\nfor(let i=2;i<=4;i++)ways[i]=ways[i-1];\nconsole.log(ways[4]);",
      "What transition is omitted?",
      "Two-step arrivals from i minus two are missing",
      "Add both allowed predecessor states in the recurrence.",
    ],
    compare: [
      "Direct recursion",
      "function ways(n){return n<2?1:ways(n-1)+ways(n-2)}\nconsole.log(ways(4));",
      "Direct recursion repeats subproblems; a table computes each stair state once.",
    ],
    build: [
      "Step route planner",
      "Count ways to reach a step using one- or two-step moves.",
      "Write the meaning of each table cell",
      "Add a third allowed move and update base cases carefully.",
    ],
  },
  {
    id: "memoized-overlap",
    bugDistractors: [
      "Cache only final answer",
      "Map.has rejects numeric keys",
      "Bypass cache on second call",
    ],
    title: "Memoize overlapping subproblems",
    lesson: "algorithms/problem-solving-method",
    summary: "Cache repeated answers by a complete input key.",
    mechanism:
      "Memoization records a recursive result under the arguments that determine it. Later calls for the same subproblem reuse that result, avoiding repeated exploration of identical branches.",
    limit:
      "A cache key that leaves out relevant arguments can return an answer from a different situation. Memoization also uses memory, and cycles require a separate strategy rather than blindly recurring.",
    analogy: [
      "A clerk files an answer by the exact question asked.",
      "Question = cache key",
      "Filed answer = memoized result",
      "A folder labeled only by customer name can confuse two different questions.",
    ],
    code: "const cache=new Map();let calls=0;\nfunction fib(n){if(cache.has(n))return cache.get(n);calls++;const v=n<2?n:fib(n-1)+fib(n-2);cache.set(n,v);return v}\nconsole.log(fib(6));console.log(fib(6));console.log(calls);",
    output: "8\n8\n7",
    steps: [
      "Each n is computed at most once.",
      "The second fib(6) call reads the cached answer.",
      "Use all behavior-changing arguments in a multi-argument key.",
    ],
    question: [
      "When may a cached answer be reused?",
      "When the complete subproblem inputs match",
      "Whenever the function name matches",
      "Only after a timer fires",
      "For every recursion depth",
    ],
    bug: [
      "const cache=new Map();\nfunction add(a,b){if(cache.has(a))return cache.get(a);const v=a+b;cache.set(a,v);return v}\nconsole.log(add(2,3),add(2,9));",
      "Why is the second answer wrong?",
      "The key omits b even though b changes the result",
      "Key the cache by both arguments or use nested maps.",
    ],
    compare: [
      "Uncached recursion",
      "function fib(n){return n<2?n:fib(n-1)+fib(n-2)}\nconsole.log(fib(6));",
      "The direct version repeats answers for the same smaller n.",
    ],
    build: [
      "Memoized route counter",
      "Cache the count of paths through a grid by both row and column.",
      "Include both coordinates in every cache key",
      "Count how many distinct states were actually computed.",
    ],
  },
  {
    id: "bottom-up-tabulation",
    bugDistractors: [
      "Use multiplication",
      "Sort table before filling",
      "Base state zero should be one",
    ],
    title: "Bottom up tabulation",
    lesson: "algorithms/problem-solving-method",
    summary: "Fill answers in dependency order.",
    mechanism:
      "Tabulation starts from known base cases and computes larger states only after the states they depend on are available. This turns a recurrence into a predictable loop and avoids recursive call-stack growth.",
    limit:
      "Fill order must follow dependencies. An uninitialized predecessor can silently produce NaN, so write down the recurrence and base states before choosing loop bounds.",
    analogy: [
      "Build a staircase from the ground up, placing each step after its support exists.",
      "Ground = base case",
      "Higher step = later table state",
      "Starting halfway up leaves a step without support.",
    ],
    code: "const dp=[0,1];\nfor(let n=2;n<=5;n++)dp[n]=dp[n-1]+dp[n-2];\nconsole.log(dp.join(','));",
    output: "0,1,1,2,3,5",
    steps: [
      "Initialize states zero and one.",
      "Fill n from two through five.",
      "Reading dp[n-2] requires that earlier cell to exist.",
    ],
    question: [
      "Why fill from small n upward?",
      "Each new state depends on already computed smaller states",
      "Array indexes must always increase",
      "It sorts the answers",
      "It changes the recurrence automatically",
    ],
    bug: [
      "const dp=[0,1];\nfor(let n=3;n<=5;n++)dp[n]=dp[n-1]+dp[n-2];\nconsole.log(dp[5]);",
      "What happens when n starts at three?",
      "dp[2] is uninitialized, so the recurrence produces NaN",
      "Start at the first state after all initialized base cases.",
    ],
    compare: [
      "Top down memoization",
      "const memo=new Map([[0,0],[1,1]]);function fib(n){if(!memo.has(n))memo.set(n,fib(n-1)+fib(n-2));return memo.get(n)}console.log(fib(5));",
      "Top down computes reachable requested states on demand; bottom up follows a chosen table order.",
    ],
    build: [
      "Tabulated ticket totals",
      "Compute the number of ways to pay an amount with one and two unit tickets.",
      "Initialize the zero-amount base case",
      "Print the entire table to inspect every transition.",
    ],
  },
  {
    id: "space-optimized-recurrence",
    bugDistractors: [
      "Loop must move backward",
      "Prior values should be equal",
      "Final answer is always older",
    ],
    title: "Reduce recurrence storage",
    lesson: "algorithms/problem-solving-method",
    summary: "Keep only states that future steps need.",
    mechanism:
      "If each new answer depends only on the previous two values, a full table is unnecessary when only the final answer is required. Two variables can roll forward in the same dependency order.",
    limit:
      "Do not discard the table when callers need intermediate answers or reconstruction. Update variables together so the old two values are not overwritten before both are used.",
    analogy: [
      "A courier carries only the last two checkpoint notes needed for the next instruction.",
      "Notes = previous states",
      "New note = next state",
      "Discarding old notes fails if a later report needs the full route.",
    ],
    code: "let older=0,previous=1;\nfor(let n=2;n<=6;n++){const next=older+previous;older=previous;previous=next}\nconsole.log(previous);",
    output: "8",
    steps: [
      "Older and previous start as states zero and one.",
      "Compute next before shifting either variable.",
      "Keep a full table if every intermediate value is required.",
    ],
    question: [
      "When is rolling storage safe?",
      "When future transitions use only retained recent states",
      "Whenever a function is recursive",
      "When all past states must be printed",
      "When the recurrence has unknown dependencies",
    ],
    bug: [
      "let older=0,previous=1;\nfor(let n=2;n<=4;n++){older=previous;previous=older+previous}\nconsole.log(previous);",
      "What update-order error occurs?",
      "The old older value is lost before next is calculated",
      "Compute next from both old variables before shifting them.",
    ],
    compare: [
      "Full table",
      "const dp=[0,1];for(let n=2;n<=6;n++)dp[n]=dp[n-1]+dp[n-2];console.log(dp[6]);",
      "A table is useful when intermediate states need inspection or path reconstruction.",
    ],
    build: [
      "Rolling stair counter",
      "Convert a table-based stair counter to two rolling variables.",
      "Compare final values for several n",
      "Explain when a full table remains useful.",
    ],
  },
  {
    id: "grid-path-counting",
    bugDistractors: ["Start has zero routes", "Count left twice", "Include diagonal moves"],
    title: "Count grid paths",
    lesson: "algorithms/problem-solving-method",
    summary: "Combine paths arriving from above and left.",
    mechanism:
      "For a grid with only right and down moves, each open cell can be reached from the cell above or the cell to its left. Its path count is the sum of those two predecessor counts.",
    limit:
      "Blocked cells contribute zero and should not receive incoming paths. Set a precise starting-cell count of one, and handle blocked starts before filling the rest of the grid.",
    analogy: [
      "Two hallways feed a room, so all valid arrivals come through one entrance or the other.",
      "Room = grid cell",
      "Entrance counts = predecessor states",
      "A locked room cannot pass routes through it.",
    ],
    code: "const dp=Array.from({length:3},()=>Array(3).fill(0));dp[0][0]=1;\nfor(let r=0;r<3;r++)for(let c=0;c<3;c++){if(r===0&&c===0)continue;dp[r][c]=(r?dp[r-1][c]:0)+(c?dp[r][c-1]:0)}\nconsole.log(dp[2][2]);",
    output: "6",
    steps: [
      "The start has one empty path.",
      "Each cell combines top and left arrivals.",
      "A blocked cell must be set to zero before later cells use it.",
    ],
    question: [
      "Where can a right-and-down route enter a cell?",
      "From above or from the left",
      "From below or from the right",
      "From any cell in the grid",
      "Only from the diagonal",
    ],
    bug: [
      "const dp=[[1,1],[1,1]];\ndp[1][1]=dp[0][1];\nconsole.log(dp[1][1]);",
      "What route family is omitted?",
      "Routes arriving from the left are not counted",
      "Add both top and left predecessor counts for an open cell.",
    ],
    compare: [
      "Enumerate route strings",
      "const routes=['RRDD','RDRD','RDDR','DRRD','DRDR','DDRR'];console.log(routes.length);",
      "Enumeration can display small solutions, while counts scale without storing every route.",
    ],
    build: [
      "Blocked grid route counter",
      "Count paths through a small grid with a blocked center cell.",
      "Set blocked cells to zero",
      "Show a table for a grid with no blocks and one with a blocked start.",
    ],
  },
  {
    id: "coin-change-minimum",
    bugDistractors: ["Sort coins first", "Exclude coin one", "Round target amount"],
    title: "Minimum coin change",
    lesson: "algorithms/problem-solving-method",
    summary: "Choose the fewest coins for each amount.",
    mechanism:
      "Let dp[a] be the minimum number of coins needed for amount a. For every allowed coin not exceeding a, consider one coin plus the best answer for the remaining amount.",
    limit:
      "Use Infinity for unreachable amounts and zero coins for amount zero. A greedy choice of the largest coin is not always optimal for arbitrary denominations.",
    analogy: [
      "Pay a bill by asking which last coin leaves the cheapest smaller bill to solve.",
      "Bill amount = state",
      "Last coin = transition",
      "Taking the largest coin first can waste coins with unusual denominations.",
    ],
    code: "const coins=[1,3,4],dp=Array(7).fill(Infinity);dp[0]=0;\nfor(let a=1;a<=6;a++)for(const coin of coins)if(coin<=a)dp[a]=Math.min(dp[a],1+dp[a-coin]);\nconsole.log(dp[6]);",
    output: "2",
    steps: [
      "Amount zero needs no coins.",
      "Amount six uses two three-value coins.",
      "An unreachable amount remains Infinity if coin one is absent.",
    ],
    question: [
      "Why is greedy largest-first unsafe here?",
      "Four plus one plus one uses more coins than three plus three",
      "All coins have equal value",
      "Six cannot be paid",
      "Infinity is a valid coin",
    ],
    bug: [
      "const coins=[1,3,4];let left=6,count=0;for(const coin of [...coins].reverse())while(left>=coin){left-=coin;count++}console.log(count);",
      "Why does this report three instead of two?",
      "Largest-first chooses four and then two ones",
      "Compare all valid last-coin choices for each amount.",
    ],
    compare: [
      "Greedy count",
      "let amount=6,count=0;for(const coin of [4,3,1])while(amount>=coin){amount-=coin;count++}console.log(count);",
      "The greedy answer is three, while dynamic programming finds the two-coin optimum.",
    ],
    build: [
      "Custom coin cashier",
      "Return the minimum coin count for chosen denominations and amount.",
      "Represent unreachable amounts explicitly",
      "Reconstruct one optimal coin combination as an extension.",
    ],
  },
  {
    id: "longest-common-subsequence",
    bugDistractors: [
      "Strings need equal lengths",
      "Match at identical indexes",
      "Convert case first",
    ],
    title: "Longest common subsequence",
    lesson: "algorithms/problem-solving-method",
    summary: "Find the longest ordered, noncontiguous shared sequence.",
    mechanism:
      "For two prefixes, matching final characters extend the preceding prefix answer. When they differ, keep the larger answer obtained by dropping the final character from one prefix or the other.",
    limit:
      "A subsequence can skip characters; a substring cannot. The length table does not automatically show which sequence was chosen, so reconstruction needs a backward walk through decisions.",
    analogy: [
      "Compare two playlists for the longest set of songs appearing in the same order.",
      "Playlist prefixes = states",
      "Matching last song = extend",
      "Songs need not sit next to each other, unlike a continuous album segment.",
    ],
    code: "const a='ABC',b='AC';const dp=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));\nfor(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)dp[i][j]=a[i-1]===b[j-1]?1+dp[i-1][j-1]:Math.max(dp[i-1][j],dp[i][j-1]);\nconsole.log(dp[a.length][b.length]);",
    output: "2",
    steps: [
      "Empty prefixes share a sequence of length zero.",
      "A and C match in order despite B between them.",
      "A length alone does not identify the chosen characters.",
    ],
    question: [
      "Can an LCS skip characters?",
      "Yes, but it must preserve order",
      "No, every character must be adjacent",
      "Yes, and it may reverse order",
      "Only in the first string",
    ],
    bug: [
      "const a='ABC',b='AC';\nconsole.log(a.includes(b));",
      "Why is this not an LCS check?",
      "includes requires contiguous substring characters, so it misses A then C",
      "Use prefix states that allow dropping unmatched characters.",
    ],
    compare: [
      "Substring check",
      "console.log('ABC'.includes('AC'));",
      "The false substring result does not contradict a shared subsequence of length two.",
    ],
    build: [
      "Playlist overlap meter",
      "Compute the LCS length of two short song-code sequences.",
      "Initialize empty-prefix rows and columns",
      "Walk backward through the table to display one shared subsequence.",
    ],
  },
  {
    id: "knapsack-choice-state",
    bugDistractors: [
      "Weight two cannot fit capacity four",
      "Value equals weight",
      "Initialize with Infinity",
    ],
    title: "Zero-one knapsack choice",
    lesson: "algorithms/problem-solving-method",
    summary: "Decide whether to take each item once under a capacity.",
    mechanism:
      "A zero-one knapsack state includes the items considered and remaining capacity. For each item, compare skipping it with taking it once when its weight fits, then use the better value.",
    limit:
      "The once-only rule matters: a one-dimensional table must update capacities in descending order or the current item can be reused within the same iteration.",
    analogy: [
      "Pack a bag by deciding yes or no for each object while tracking space left.",
      "Object index = considered items",
      "Free space = capacity state",
      "One physical object cannot be packed twice merely because the arithmetic allows it.",
    ],
    code: "const items=[[2,3],[3,4]],dp=Array(6).fill(0);\nfor(const [weight,value] of items)for(let cap=5;cap>=weight;cap--)dp[cap]=Math.max(dp[cap],dp[cap-weight]+value);\nconsole.log(dp[5]);",
    output: "7",
    steps: [
      "The two items weigh two and three, fitting capacity five.",
      "Descending capacities prevent reusing one item in the same pass.",
      "Capacity zero starts with value zero.",
    ],
    question: [
      "Why iterate capacities downward?",
      "To avoid taking the current item more than once",
      "To sort items by value",
      "To make weight negative",
      "To skip all fitting items",
    ],
    bug: [
      "const dp=Array(5).fill(0);for(let cap=2;cap<5;cap++)dp[cap]=Math.max(dp[cap],dp[cap-2]+3);console.log(dp[4]);",
      "Why does one item produce value six?",
      "Ascending updates reuse the same item through a freshly updated state",
      "Iterate capacity downward for zero-one choices.",
    ],
    compare: [
      "Unbounded reuse",
      "const dp=Array(5).fill(0);for(let cap=2;cap<5;cap++)dp[cap]=Math.max(dp[cap],dp[cap-2]+3);console.log(dp[4]);",
      "Ascending capacity is appropriate only when repeated use of the same item is allowed.",
    ],
    build: [
      "Backpack value planner",
      "Choose a maximum-value subset of once-only items under a weight limit.",
      "Use descending capacity updates",
      "Record choices to display one optimal item set.",
    ],
  },
];

export const dynamicProgramming = engineeringTrack("dynamic-programming", entries);

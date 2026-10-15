/** One plausible mistake per exercise. The catalog's authored test suite proves each is rejected. */
const mistakes: Record<string, (n: number) => string> = {
  "median-offset": (n) =>
    `if(!input.length)return null;const a=[...input].sort((x,y)=>x-y);return a[Math.floor(a.length/2)]+${n};`,
  "range-width": (n) => `return input.length?(Math.max(0,...input)-Math.min(0,...input))*${n}:0;`,
  "count-distinct": () => "return new Set(input).size;",
  "parity-runs": (n) =>
    `const out=[];for(const raw of input){const v=raw+${n};if(!out.length||out.at(-1)[0]%2!==raw%2)out.push([]);out.at(-1).push(v);}return out;`,
  "dedupe-adjacent": (n) => `return [...new Set(input.map(v=>v*${n}))];`,
  "balanced-prefixes": () => "let sum=0;return input.flatMap((v,i)=>(sum+=v)===0?[i+1]:[]);",
  "pair-products": (n) => `return input.slice(1).map((v,i)=>input[i]*v+${n});`,
  "nearest-index": (n) =>
    `let best=-1;for(let i=0;i<input.length;i++)if(best<0||Math.abs(input[i]-${n})<=Math.abs(input[best]-${n}))best=i;return best;`,
  "partition-pivot": (n) =>
    `return [...input].sort((a,b)=>a<b?-1:a>b?1:0).filter(v=>v<${n}).concat(input.filter(v=>v>=${n}));`,
  "interleave-ends": (n) =>
    `const a=input.map(v=>v+${n}),out=[];while(a.length){out.push(a.pop());if(a.length)out.push(a.shift());}return out;`,
  "max-drawdown": () =>
    "let low=Infinity,best=0;for(const v of input){best=Math.max(best,v-low);low=Math.min(low,v);}return best;",
  "max-gain": () =>
    "let high=-Infinity,best=0;for(const v of input){best=Math.max(best,high-v);high=Math.max(high,v);}return best;",
  "count-inversions": (n) =>
    `let count=0;for(let i=0;i<input.length;i++)for(let j=i+1;j<input.length;j++)if(input[i]>=input[j])count++;return count*${n};`,
  "prefix-records": (n) => `let high=${n};return input.flatMap((v,i)=>v>=high?(high=v,[i]):[]);`,
  "alternating-sum": (n) => `return input.reduce((sum,v)=>sum+v,${n});`,
  "longest-constant-run": (n) =>
    `return input.length?Math.max(...[...new Set(input)].map(v=>input.filter(x=>x===v).length))*${n}:0;`,
  "distinct-pairs": (n) =>
    `let count=0;for(let i=0;i<input.length;i++)for(let j=i+1;j<input.length;j++)if(input[i]+input[j]===${n})count++;return count;`,
  "rank-values": (n) => `return input.map(v=>${n}+input.filter(x=>x<v).length);`,
  "weighted-index-sum": (n) => `return input.reduce((sum,v,i)=>sum+v*i+${n},0);`,
  "word-count": (n) => `return (input.match(/\\S+/g)||[]).filter(w=>w.length>${n}).length;`,
  initials: (n) =>
    `return (input.match(/\\S+/g)||[]).filter(w=>w.length>${n}).map(w=>w[0].toUpperCase()).join("");`,
  "reverse-words": (n) => `return (input.match(/\\S+/g)||[]).filter(w=>w.length>=${n}).join(" ");`,
  "unique-words": (n) =>
    `return [...new Set((input.match(/\\S+/g)||[]).filter(w=>w.length>=${n}))].join(" ");`,
  "word-frequencies": (n) =>
    `const out={};for(const w of input.match(/\\S+/g)||[])if(w.length>=${n})out[w]=(out[w]||0)+1;return out;`,
  "longest-word": (n) =>
    `return (input.match(/\\S+/g)||[]).reduce((best,w)=>w.length>=${n}&&w.length>=best.length?w:best,"");`,
  "count-digits": (n) =>
    `return [...input.slice(${n})].filter(c=>c>="0"&&c<="9"&&Number(c)>${n % 10}).length;`,
  "digit-sum": () => "return [...input].reduce((sum,c)=>sum+(c>='0'&&c<='9'?Number(c):0),0);",
  "mask-digits": (n) =>
    `return input.slice(0,${n})+[...input.slice(${n})].map(c=>c>="0"&&c<="9"&&Number(c)>${n % 10}?"#":c).join("");`,
  "palindrome-clean": (n) =>
    `const s=input.toLowerCase().replace(/[^a-z0-9]/g,"").slice(${n + 1});return s===s.split("").reverse().join("");`,
  "caesar-letters": (n) =>
    `return [...input].map(c=>c>="a"&&c<="z"?String.fromCharCode(97+(c.charCodeAt(0)-97+${(n % 26) + 1})%26):c).join("");`,
  "run-length-counts": (n) =>
    `const out=[];for(const c of input.slice(${n})){const last=out.at(-1);if(last&&last[0]===c)last[1]++;else out.push([c,0]);}return out;`,
  "every-nth-char": (n) => `return [...input].filter((_,i)=>(i+1)%${n + 1}===0).join("");`,
  "split-lines-numbered": (n) =>
    `return input.split(/\\r?\\n/).map(s=>s.trim()).filter(Boolean).map((s,i)=>String(i+${n}+1)+": "+s);`,
  "csv-fields": (n) => `return input.split(",").filter(s=>s.length>=${n});`,
  "query-pairs": (n) =>
    `const entries=[];for(const part of input.split("&")){const i=part.indexOf("="),key=i<0?part:part.slice(0,i);if(key.length>=${n}&&!entries.some(([k])=>k===key))entries.push([key,i<0?"":part.slice(i+1)]);}return Object.fromEntries(entries);`,
  "bracket-balanced": (n) =>
    `const s=input.slice(${n});return s.split("(").length===s.split(")").length&&s.split("[").length===s.split("]").length&&s.split("{").length===s.split("}").length;`,
  "first-repeated-char": (n) =>
    `const chars=[...input].slice(${n});return chars.find((c,i)=>chars.lastIndexOf(c)>i)??null;`,
  "character-histogram": (n) =>
    `const out={};for(const c of input.slice(${n}))if(c>="a"&&c<="z")out[c]=(out[c]||0)+1;return out;`,
  "common-prefix": (n) =>
    `const lines=input.split(/\\r?\\n/).slice(${n}).map(s=>s.trim()).filter(Boolean);return lines[0]||"";`,
  "sum-active": (n) => `return input.reduce((sum,r)=>sum+r.value+${n},0);`,
  "average-active": () =>
    `const a=input.filter(r=>r.active);return a.length?a.reduce((s,r)=>s+r.value,0)/a.length:null;`,
  "group-totals": () =>
    "const out={};for(const r of input)out[r.group]=(out[r.group]||0)+r.value;return out;",
  "group-counts": (n) =>
    `const out={};for(const r of input)if(r.value>=${n})out[r.group]=(out[r.group]||0)+1;return out;`,
  "best-by-group": () =>
    "const out={};for(const r of input)if(!out[r.group]||r.value>=out[r.group].value)out[r.group]=r;return Object.fromEntries(Object.entries(out).map(([g,r])=>[g,r.id]));",
  "active-ids": (n) => `return input.filter(r=>r.active&&r.value>=${n}).map(r=>r.id);`,
  "unique-record-ids": (n) =>
    `return input.filter((r,i)=>input.findIndex(x=>x.id===r.id)===i).map(r=>({...r,value:r.value+${n}}));`,
  "sort-record-flags": () =>
    "return [...input].sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id)).map(r=>r.id);",
  "group-averages": (n) =>
    `const out={};for(const g of new Set(input.map(r=>r.group)))out[g]=input.filter(r=>r.group===g).reduce((s,r)=>s+r.value+${n},0);return out;`,
  "record-rank": (n) =>
    `return input.map(r=>${n}+input.filter(x=>x.group===r.group&&x.value>r.value).length);`,
  "partition-records": (n) =>
    `return {below:input.filter(r=>r.value<${n}).map(r=>r.id),equal:input.filter(r=>r.value===${n}).map(r=>r.id),above:input.filter(r=>r.value>=${n}).map(r=>r.id)};`,
  "active-balance": (n) => `let balance=${n};return input.map(r=>balance+=r.value);`,
  "group-members": (n) =>
    `const out={};for(const r of input)if(r.value>${n})(out[r.group]??=[]).push(r.id);return out;`,
  "lookup-active": (n) =>
    `return Object.fromEntries(input.filter(r=>r.active&&r.value>${n}).map(r=>[r.id,r.value]));`,
  "interval-coverage": () => "return input.reduce((sum,[s,e])=>sum+e-s,0);",
  "max-overlap": () => "return input.length;",
  "point-in-intervals": (n) => `return input.flatMap(([s,e],i)=>s<=${n}&&${n}<=e?[i]:[]);`,
  "interval-gaps": (n) =>
    `const out=[];let end=0;for(const [s,e] of [...input].sort((a,b)=>a[0]-b[0])){if(s>end)out.push([end,s]);end=Math.max(end,e);}if(end<${n + 8})out.push([end,${n + 8}]);return out;`,
  "schedule-capacity": (n) => `return input.length<=${n};`,
  "earliest-finish": () => "return input.length;",
  "interval-intersections": (n) => `return input.map(([s,e])=>[Math.max(0,s),Math.min(${n},e)]);`,
  "matrix-transpose": (n) => `return input.map(row=>row.map(v=>v+${n}));`,
  "matrix-row-totals": (n) => `return input.map(row=>row.reduce((s,v)=>s+v,0)+${n}*row.length);`,
  "matrix-column-totals": (n) => `return input.map(row=>row.reduce((s,v)=>s+v,${n}));`,
  "matrix-rotate": (n) =>
    `return input.length?input[0].map((_,c)=>input.map(row=>row[c]+${n})):[];`,
  "matrix-main-diagonal": () => `return input.flatMap((row,r)=>r<row.length?[row[r]]:[]);`,
  "matrix-border-sum": (n) => `return input.flat().reduce((s,v)=>s+v,${n});`,
  "matrix-row-maxima": (n) => `return input.map(row=>Math.min(...row)+${n});`,
  "matrix-snake": (n) => `return input.flat().map(v=>v+${n});`,
  "matrix-threshold-counts": (n) => `return input.map(row=>row.filter(v=>v>=${n}).length);`,
  "matrix-prefix-grid": (n) => `return input.map(row=>row.map(v=>v+${n}));`,
  "graph-outdegrees": (n) => `return input.map(edges=>new Set(edges).size+${n});`,
  "graph-indegrees": (n) =>
    `const out=Array(input.length).fill(${n});for(const edges of input)for(const to of new Set(edges))out[to]++;return out;`,
  "graph-reverse": () =>
    `const out=Array.from({length:input.length},()=>[]);for(let from=0;from<input.length;from++)for(const to of input[from])out[to].push(from);return out;`,
  "graph-reachable": (n) => `return input.length?[${n}<input.length?${n}:${n}%input.length]:[];`,
  "graph-shortest-hops": (n) =>
    `return input.map((_,i)=>i===(${n}<input.length?${n}:${n}%input.length)?0:-1);`,
  "graph-self-loops": (n) => `return input.flatMap((edges,v)=>v>${n}&&edges.includes(v)?[v]:[]);`,
  "graph-sinks": (n) => `return input.flatMap((edges,v)=>v>${n}&&!edges.length?[v]:[]);`,
  "graph-two-step": (n) =>
    `return input.length?[...new Set(input[${n}<input.length?${n}:${n}%input.length])].sort((a,b)=>a-b):[];`,
  "graph-mutual-edges": (n) =>
    `return input.flatMap((edges,u)=>u<${n}?[]:edges.filter(v=>v>u).map(v=>[u,v]));`,
  "graph-edge-cut": (n) => `return input.map(edges=>edges.filter(to=>to>${n}));`,
};

export function wrongForFamily(id: string, n: number): string {
  const mistake = mistakes[id];
  if (!mistake) throw new Error(`Missing authored mistake for ${id}`);
  return mistake(n);
}

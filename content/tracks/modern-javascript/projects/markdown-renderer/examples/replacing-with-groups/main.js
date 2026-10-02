// $1, $2 and $3 stand for what each capture group matched.
console.log("2026-10-02".replace(/(\d{4})-(\d{2})-(\d{2})/, "$3/$2/$1"));

// Greedy .+ runs to the LAST star; lazy .+? stops at the first one it can.
const line = "~big~ and ~small~";
console.log(line.replace(/~(.+)~/g, "[$1]"));
console.log(line.replace(/~(.+?)~/g, "[$1]"));

// Special characters such as * need a backslash to be matched literally.
console.log("a*b*c".replace(/\*/g, "+"));

// \b is a word boundary: the edge between a word character and anything else.
console.log("cat category bobcat".replace(/\bcat\b/g, "CAT"));
console.log("_go_ but not snake_case_name".replace(/\b_(.+?)_\b/g, "<$1>"));

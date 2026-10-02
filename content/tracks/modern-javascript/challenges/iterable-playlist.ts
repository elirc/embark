import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call listTwice. Leave it as it is.
function listTwice(songs) {
  const playlist = new Playlist();
  for (const [title, seconds] of songs) {
    playlist.add(title, seconds);
  }
  const first = [...playlist];
  const second = [];
  for (const line of playlist) {
    second.push(line);
  }
  return { first, second };
}
`;

export default defineChallenge({
  id: "iterable-playlist",
  track: "modern-javascript",
  title: "A playlist you can loop over",
  difficulty: "medium",
  access: "pro",
  concepts: ["iterators", "symbol-iterator", "classes", "generators", "spread"],
  statement: `A music app has a \`Playlist\` class. You want to use it anywhere a list works: in \`for...of\`, with spread \`[...playlist]\`, with destructuring. For that, the class must follow the **iterable protocol**: it needs a method whose name is the symbol \`Symbol.iterator\`, and that method returns an **iterator**, an object with a \`next()\` method that gives \`{ value, done }\` objects.

Finish \`Playlist\` so that looping over it gives one line of text per song, in the order the songs were added:

\`\`\`js
const playlist = new Playlist();
playlist.add("Morning", 185);
playlist.add("Rain", 62);
[...playlist]; // ["Morning (3:05)", "Rain (1:02)"]
\`\`\`

Each line is the title, a space, then the length in brackets as minutes, a colon, and seconds padded to two digits.

A playlist must work **every** time you loop over it, not just the first. The starter includes \`listTwice(songs)\`, which builds a playlist from \`[title, seconds]\` pairs, spreads it once, loops over it a second time with \`for...of\`, and returns both results. The tests call \`listTwice\`. Leave it as it is.

\`\`\`js
listTwice([["Morning", 185], ["Rain", 62]]);
// { first: ["Morning (3:05)", "Rain (1:02)"], second: ["Morning (3:05)", "Rain (1:02)"] }
\`\`\``,
  functionName: "listTwice",
  starter: `class Playlist {
  constructor() {
    this.songs = [];
    this.index = 0;
  }

  add(title, seconds) {
    this.songs.push({ title, seconds });
  }

  [Symbol.iterator]() {
    return this;
  }

  next() {
    if (this.index >= this.songs.length) {
      return { value: undefined, done: true };
    }
    const song = this.songs[this.index];
    this.index += 1;
    const minutes = Math.floor(song.seconds / 60);
    const rest = String(song.seconds % 60).padStart(2, "0");
    return { value: \`\${song.title} (\${minutes}:\${rest})\`, done: false };
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          ["Morning", 185],
          ["Rain", 62],
        ],
      ],
      expected: {
        first: ["Morning (3:05)", "Rain (1:02)"],
        second: ["Morning (3:05)", "Rain (1:02)"],
      },
    },
    {
      args: [[["Short", 9]]],
      expected: { first: ["Short (0:09)"], second: ["Short (0:09)"] },
    },
  ],
  hiddenTests: [
    { args: [[]], expected: { first: [], second: [] }, label: "an empty playlist" },
    {
      args: [[["Long", 600]]],
      expected: { first: ["Long (10:00)"], second: ["Long (10:00)"] },
      label: "whole minutes",
    },
    {
      args: [
        [
          ["Echo", 60],
          ["Echo", 60],
        ],
      ],
      expected: { first: ["Echo (1:00)", "Echo (1:00)"], second: ["Echo (1:00)", "Echo (1:00)"] },
      label: "the same song twice",
    },
    {
      args: [
        [
          ["Dawn", 201],
          ["Noon", 59],
          ["Dusk", 3725],
        ],
      ],
      expected: {
        first: ["Dawn (3:21)", "Noon (0:59)", "Dusk (62:05)"],
        second: ["Dawn (3:21)", "Noon (0:59)", "Dusk (62:05)"],
      },
      label: "three songs, one over an hour",
    },
  ],
  solution: `class Playlist {
  constructor() {
    this.songs = [];
  }

  add(title, seconds) {
    this.songs.push({ title, seconds });
  }

  *[Symbol.iterator]() {
    for (const song of this.songs) {
      const minutes = Math.floor(song.seconds / 60);
      const rest = String(song.seconds % 60).padStart(2, "0");
      yield \`\${song.title} (\${minutes}:\${rest})\`;
    }
  }
}
${DRIVER}`,
  explanation: `\`for...of\` and spread both start by calling \`playlist[Symbol.iterator]()\` to get an iterator, then call its \`next()\` until \`done\` is \`true\`.

The starter returned **the playlist itself** as the iterator, and kept its position in \`this.index\`. The first spread moved \`index\` to the end. The second loop got the very same object back, still at the end, so it found nothing. A playlist and a trip through it are different things: the playlist should hand out a **fresh** iterator, with its own position, each time.

The solution writes the method as a generator method, \`*[Symbol.iterator]()\`. Every call to a generator function creates a new generator, and a generator **is** an iterator: it has \`next()\` and gives \`{ value, done }\` objects. So each loop gets its own position for free, and \`yield\` replaces all the bookkeeping. The square brackets around \`Symbol.iterator\` are how you name a method with a symbol.`,
  alternative: {
    code: `class Playlist {
  constructor() {
    this.songs = [];
  }

  add(title, seconds) {
    this.songs.push({ title, seconds });
  }

  [Symbol.iterator]() {
    const songs = this.songs;
    let index = 0;
    return {
      next() {
        if (index >= songs.length) {
          return { value: undefined, done: true };
        }
        const song = songs[index];
        index += 1;
        const minutes = Math.floor(song.seconds / 60);
        const rest = String(song.seconds % 60).padStart(2, "0");
        return { value: \`\${song.title} (\${minutes}:\${rest})\`, done: false };
      },
    };
  }
}
${DRIVER}`,
    note: "The protocol written by hand: each call to [Symbol.iterator]() returns a new object with its own index in a closure, so every loop starts at the first song. This is what a generator method builds for you.",
  },
});

// Playlist manager: the queue for a long train ride
// Each track is an object with a title, an artist and its length in seconds.
import { render } from "hoist/card";

const playlist = [
  { title: "Paper Lanterns", artist: "The Tidelines", seconds: 214 },
  { title: "Slow Orbit", artist: "Mira Vance", seconds: 187 },
  { title: "Copper Sky", artist: "The Tidelines", seconds: 242 },
  { title: "Night Ferry", artist: "Juno Park", seconds: 305 },
  { title: "Static Bloom", artist: "Mira Vance", seconds: 158 },
  { title: "Low Tide", artist: "Juno Park", seconds: 199 },
];

// Your functions go here.

// Changes to the queue go here.

// The card. Each row shows a question mark until your code works it out.
const trackCount = playlist.length;
const nowPlaying = playlist[0].title;
const upNext = playlist[1].title;
const totalTime = "?";
const longest = "?";
const queue = "?";

render({
  title: "Train ride mix",
  tracks: trackCount,
  nowPlaying: nowPlaying,
  upNext: upNext,
  totalTime: totalTime,
  longest: longest,
  queue: queue,
});

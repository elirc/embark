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
function removeTrack(list, title) {
  const index = list.findIndex((track) => track.title === title);
  if (index !== -1) {
    list.splice(index, 1);
  }
  return list;
}

function moveUp(list, index) {
  if (index > 0 && index < list.length) {
    [list[index - 1], list[index]] = [list[index], list[index - 1]];
  }
  return list;
}

function moveDown(list, index) {
  if (index >= 0 && index < list.length - 1) {
    [list[index], list[index + 1]] = [list[index + 1], list[index]];
  }
  return list;
}

function totalSeconds(list) {
  return list.reduce((sum, track) => sum + track.seconds, 0);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function longestTrack(list) {
  return list.reduce((best, track) => (track.seconds > best.seconds ? track : best));
}

function tracksBy(list, artist) {
  return list.filter((track) => track.artist === artist);
}

// Changes to the queue go here.
removeTrack(playlist, "Static Bloom");
playlist.push({ title: "Harbour Lights", artist: "Mira Vance", seconds: 231 });
moveUp(playlist, 3);
moveUp(playlist, 2);
moveDown(playlist, 3);
moveDown(playlist, 4);

// The card. Each row shows a question mark until your code works it out.
const trackCount = playlist.length;
const nowPlaying = playlist[0].title;
const upNext = playlist[1].title;
const totalTime = formatTime(totalSeconds(playlist));
const longestOne = longestTrack(playlist);
const longest = `${longestOne.title} (${formatTime(longestOne.seconds)})`;
const queue = playlist
  .map((track, i) => `${i + 1}. ${track.title} (${formatTime(track.seconds)})`)
  .join("\n");
const miraTracks = tracksBy(playlist, "Mira Vance");

render({
  title: "Train ride mix",
  tracks: trackCount,
  nowPlaying: nowPlaying,
  upNext: upNext,
  totalTime: totalTime,
  longest: longest,
  queue: queue,
  spotlight: miraTracks.map((track) => track.title),
  spotlightTime: formatTime(totalSeconds(miraTracks)),
});

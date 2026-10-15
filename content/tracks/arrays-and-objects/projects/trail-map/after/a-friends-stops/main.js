// Trail map: a day's walk in the hills, drawn from data.
// Each stop has a name, a position on the map (x, y), a kind and its altitude in metres.
import { penUp, penDown, goto, circle, color, width } from "hoist/pen";

const stops = [
  { name: "Car park", x: -170, y: -150, kind: "start", altitude: 120 },
  { name: "Old bridge", x: -120, y: -95, kind: "water", altitude: 180 },
  { name: "Pine wood", x: -60, y: -130, kind: "view", altitude: 260 },
  { name: "Grey Tor", x: -20, y: -40, kind: "peak", altitude: 540 },
  { name: "Spring", x: 50, y: -70, kind: "water", altitude: 410 },
  { name: "High ridge", x: 80, y: 40, kind: "peak", altitude: 610 },
  { name: "Lake hut", x: 140, y: 100, kind: "camp", altitude: 380 },
];

// The colour of each kind of stop on the map.
const kindColors = { start: "black", water: "dodgerblue", view: "orchid", peak: "sienna", camp: "seagreen" };

// A message from a friend who walked here last week.
const friendStops = '[{"name":"Lookout","x":100,"y":175,"kind":"view","altitude":520}]';

// Changes to the stops go here.
stops.push({ name: "Falls", x: 170, y: 165, kind: "water", altitude: 450 });
stops.splice(2, 1);
stops.push(...JSON.parse(friendStops));

// The map goes here.
color("saddlebrown");
width(3);
penUp();
goto(stops[0].x, stops[0].y);
penDown();
for (const stop of stops) {
  goto(stop.x, stop.y);
}

width(2);
for (const stop of stops) {
  penUp();
  goto(stop.x, stop.y);
  penDown();
  color(kindColors[stop.kind]);
  circle(6);
}

const waterStops = stops.filter((stop) => stop.kind === "water");
color("dodgerblue");
for (const stop of waterStops) {
  penUp();
  goto(stop.x, stop.y);
  penDown();
  circle(11);
}

const highest = stops.reduce((best, stop) => (stop.altitude > best.altitude ? stop : best));
color("gold");
width(3);
penUp();
goto(highest.x, highest.y);
penDown();
circle(15);

// The guide goes here.
const byHeight = [...stops].sort((a, b) => b.altitude - a.altitude);

for (const { name, altitude } of byHeight) {
  console.log(`${name}: ${altitude} m`);
}

const kindCounts = new Map();
for (const { kind } of stops) {
  kindCounts.set(kind, (kindCounts.get(kind) || 0) + 1);
}
for (const [kind, count] of kindCounts) {
  console.log(`${kind}: ${count}`);
}

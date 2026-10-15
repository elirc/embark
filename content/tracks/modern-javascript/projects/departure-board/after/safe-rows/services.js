// services.js: Millbrook station's timetable, as the railway sends it. Times are "HH:MM", 24-hour.
// Each service runs from its `first` train to its `last`, one train every `every` minutes.
// Some services have no platform yet, and only one has a note.
export const SERVICES = [
  { line: "R1", to: "Harbour Street", first: "07:00", last: "21:00", every: 40, platform: "1" },
  {
    line: "R2",
    to: "Castle Hill",
    first: "07:25",
    last: "19:25",
    every: 60,
    platform: "2",
    note: "Cash only <card readers down>",
  },
  { line: "R3", to: "Old Mill", first: "06:50", last: "22:40", every: 25, platform: "3" },
  { line: "R4", to: "Lake Shore", first: "09:10", last: "16:40", every: 90 },
];

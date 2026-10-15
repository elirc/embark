// Bike hire: 3 for every hour or part of an hour.
const stays = [45, 60, 61, 90, 100, 120];

for (const minutes of stays) {
  const hours = minutes / 60;
  console.log(
    `${minutes} min = ${hours.toFixed(2)} h:`,
    `round ${Math.round(hours)},`,
    `floor ${Math.floor(hours)},`,
    `ceil ${Math.ceil(hours)}`,
  );
}

// "Every hour or part of an hour" means: count every hour that has started.
function hireCost(minutes) {
  return Math.ceil(minutes / 60) * 3;
}

console.log("100 minutes cost", hireCost(100));

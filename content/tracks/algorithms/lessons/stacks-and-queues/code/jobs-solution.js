// Print jobs must come out in the order they were submitted.
const jobs = [];

function submit(name) {
  jobs.push(name);
}

function printAll() {
  const done = [];
  while (jobs.length > 0) {
    done.push(jobs.shift());
  }
  return done;
}

submit("report");
submit("photo");
submit("ticket");
console.log(printAll().join(", "));
submit("poster");
console.log(printAll().join(", "));

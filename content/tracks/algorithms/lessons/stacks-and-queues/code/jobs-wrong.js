// Print jobs must come out in the order they were submitted.
const jobs = [];

function submit(name) {
  jobs.push(name);
}

function printAll() {
  const done = [];
  for (const job of jobs) {
    done.push(job);
  }
  return done;
}

submit("report");
submit("photo");
submit("ticket");
console.log(printAll().join(", "));
submit("poster");
console.log(printAll().join(", "));

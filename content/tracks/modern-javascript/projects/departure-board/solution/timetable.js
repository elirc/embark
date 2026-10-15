// timetable.js: every service's departures, merged into one sequence in time order.
import { departures } from "./times.js";

export class Timetable {
  constructor(services) {
    this.services = services;
  }

  // Yields every departure of the day, earliest first. When two trains leave in the
  // same minute, the service listed first in `services` comes first.
  *[Symbol.iterator]() {
    const iterators = this.services.map((service) => departures(service));
    const heads = iterators.map((iterator) => iterator.next());
    while (heads.some((head) => !head.done)) {
      let earliest = -1;
      for (let i = 0; i < heads.length; i++) {
        if (heads[i].done) {
          continue;
        }
        if (earliest === -1 || heads[i].value.time < heads[earliest].value.time) {
          earliest = i;
        }
      }
      yield heads[earliest].value;
      heads[earliest] = iterators[earliest].next();
    }
  }
}

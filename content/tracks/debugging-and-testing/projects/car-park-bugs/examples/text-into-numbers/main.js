// Text from outside a program has to be turned into numbers first.
console.log(Number("42"), Number("4.5"), Number(""), Number("7 kg"));

// slice cuts at fixed positions, whatever the text holds.
const clock = "7:45";
console.log(clock.slice(0, 2), clock.slice(3, 5));

// split cuts wherever the separator is.
console.log(clock.split(":"));

// NaN spreads: every sum it touches becomes NaN too.
const minutes = Number(clock.slice(0, 2)) * 60;
console.log("minutes:", minutes, typeof minutes);
console.log("plus ten:", minutes + 10);

// NaN is the one value that is not equal to itself.
console.log(NaN === NaN, Number.isNaN(minutes));

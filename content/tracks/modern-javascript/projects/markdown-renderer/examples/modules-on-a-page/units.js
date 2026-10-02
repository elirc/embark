// units.js: small conversions that know nothing about the page.
export function toFahrenheit(celsius) {
  return (celsius * 9) / 5 + 32;
}

export function roundTo(value, places) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

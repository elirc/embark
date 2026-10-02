import { toCelsius } from "./temperature.js";

const fahrenheit = 68;
const celsius = toCelsius(fahrenheit);
console.log(`${fahrenheit}°F is ${celsius}°C`);

// Recipe card: Red lentil soup
// Turn the rough notes below into a tidy card.
import { render } from "hoist/card";

// The rough notes, exactly as they were typed. These lines are locked.
const rawTitle = "   red LENTIL soup   ";
const rawBowls = 3;
const rawMinutes = 75;
const rawPotGrams = 1450;
const rawCost = 7;
const rawIngredients = "INGREDIENTS: red lentils;onion;carrots;garlic;cumin;vegetable stock";
const rawTip = "ADD A SQUEEZE OF LEMON JUST BEFORE SERVING.";

// Your tidy versions. Each one starts as a copy of a rough note.
const plainTitle = rawTitle.trim().toLowerCase();
const title = plainTitle.slice(0, 1).toUpperCase() + plainTitle.slice(1);

const serves = `${rawBowls} bowls`;

const hours = Math.floor(rawMinutes / 60);
const minutes = rawMinutes % 60;
const time = `${hours} h ${minutes} min`;

const portion = `${Math.round(rawPotGrams / rawBowls)} g`;
const costPerBowl = (rawCost / rawBowls).toFixed(2);

const listStart = rawIngredients.indexOf(":") + 2;
const list = rawIngredients.slice(listStart);
const ingredients = list.replaceAll(";", ", ");

const plainTip = rawTip.toLowerCase();
const tip = plainTip.slice(0, 1).toUpperCase() + plainTip.slice(1);

// Show the card, then print the title between quotes so you can see every space.
// You do not need to change these lines.
render({
  title: title,
  serves: serves,
  time: time,
  portion: portion,
  costPerBowl: costPerBowl,
  ingredients: ingredients,
  tip: tip,
});
console.log(`Title: "${title}"`);

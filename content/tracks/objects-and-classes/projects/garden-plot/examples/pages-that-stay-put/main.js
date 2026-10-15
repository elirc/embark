const pot = { plant: "mint", height: 2 };

// Keeping the object itself: both names point at the same pot.
const kept = pot;
// Copying its values into a new, frozen object.
const page = Object.freeze({ plant: pot.plant, height: pot.height });

pot.height = 5;
console.log("kept:", kept.height, "page:", page.height);

try {
  page.height = 99;
} catch (error) {
  console.log(error.name, "-", error.message);
}
console.log("The page still says", page.height, "and is frozen:", Object.isFrozen(page));

import { BASE_URL } from "hoist/api";

async function citiesStartingWith(text) {
  const url = `${BASE_URL}/cities?q=${encodeURIComponent(text)}`;
  console.log("Asking:", url);
  const response = await fetch(url);
  return response.json();
}

async function main() {
  const names = await citiesStartingWith("b");
  console.log(names.length, "cities:", names.join(", "));

  const none = await citiesStartingWith("qq");
  console.log("Nothing found gives an empty list:", none);

  console.log("A space in a query becomes", encodeURIComponent("cape t"));
}

main();

const box = document.querySelector("#bars");
const temperatures = [12, 18, 9, 21, 15];
const PIXELS_PER_DEGREE = 8;

temperatures.forEach((degrees) => {
  const bar = document.createElement("div");
  bar.className = "bar";
  bar.style.height = `${degrees * PIXELS_PER_DEGREE}px`;
  bar.textContent = degrees;
  box.append(bar);
});

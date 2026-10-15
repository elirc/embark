// Map colouring: colour every region of a map so that no two neighbours share a colour.
// Cell (x, y) is column x from the left and row y from the top, both counted from 0.
import { size, setCell } from "hoist/grid";

const SEA = "~";
const SEA_COLOUR = "lightcyan";
const LAND_COLOUR = "silver"; // land that has no colour yet
const PALETTE = ["tomato", "gold", "mediumseagreen", "cornflowerblue"];
const DELAY = 60; // milliseconds between two animation frames

// The island of Wend. Each letter is one region; "~" is sea.
const WEND = [
  "~~~~~~~~~~~~~~~~~~~",
  "~~~~~AAAAAABB~~~~~~",
  "~~~CCAAAAABBBBBB~~~",
  "~~CCCCAAAABBBBBD~~~",
  "~CCEEEFFFFBBBBBDD~~",
  "~EEEEEFFFFBBGGGHDD~",
  "~EEEEFFFFIIGGGGHHH~",
  "~EEEEFIIIIIGGGGHHH~",
  "~EEEIIIIIIIGGGGHH~~",
  "~~EIIIIIIIIGGGGH~~~",
  "~~~~~IIIIIIGG~~~~~~",
  "~~~~~~~~~II~~~~~~~~",
  "~~~~~~~~~~~~~~~~~~~",
];

// ---- Your code goes below this line. ----

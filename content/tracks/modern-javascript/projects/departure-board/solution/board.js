// board.js: draws departures into the board's table.
import { formatClock, formatDue } from "./times.js";
import { html } from "./html.js";

function row(departure, now) {
  return html`<tr>
    <td class="time">${formatClock(departure.time)}</td>
    <td class="line">${departure.line}</td>
    <td class="to">${departure.to} <small class="note">${departure.note}</small></td>
    <td class="platform">${departure.platform}</td>
    <td class="due">${formatDue(departure.time - now)}</td>
  </tr>`;
}

export function renderBoard(table, departures, now) {
  if (departures.length === 0) {
    table.innerHTML = '<tr><td class="empty" colspan="5">No more trains today.</td></tr>';
    return;
  }
  table.innerHTML = departures.map((departure) => row(departure, now)).join("");
}

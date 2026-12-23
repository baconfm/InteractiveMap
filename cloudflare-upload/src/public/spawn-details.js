import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { RAMP_GRADIENT, spawnLimit } from "./spawn-heat.js";

const create = (tag, className, properties = {}) => Object.assign(document.createElement(tag), { className, ...properties });
const icon = (innerHTML) => create("span", "map-legend__icon", { innerHTML });
const PLURALS = { Wolf: "Wolves", Deer: "Deer" };
const plural = (name) => PLURALS[name] ?? `${name}s`;
const unitText = ({ name, count }) => (count ? `${count} ${count === 1 ? name : plural(name)}` : plural(name));

function roamingRow({ name, heat, isEven, unlock, timeText, max, afterNests }, nests, chosen) {
  const row = create("div", "spawn-row");
  const text = create("div", "");
  const scale = create("span", "spawn-row__scale");
  if (isEven) scale.textContent = "Same everywhere";
  else {
    const bar = create("i", "spawn-row__bar", { role: "img", ariaLabel: `${Math.round(heat * 10)} out of 10 on its scale from less to more likely` });
    bar.style.background = RAMP_GRADIENT;
    bar.style.setProperty("--heat", `${heat * 100}%`);
    scale.append(bar);
  }
  const facts = [unlock, timeText, spawnLimit(max), afterNests && `Only after you clear the nests: ${nests.join(", ")}.`];
  text.append(create("b", chosen.has(name) ? "is-chosen" : "", { textContent: name }), scale, create("small", "", { textContent: facts.filter(Boolean).join(" ") }));
  row.append(icon(renderDaysGoneMarkerIcon({ type: "spawn_area", spawn: name })), text);
  return row;
}

const SPOT_ICONS = { camps: { type: "ambush_camp" }, nests: { type: "loot_item", title: "Nest Residue" }, checkpoints: { type: "nero_checkpoint" } };

// Opens the pin itself, which has the conditions. A spot without a pin only gets a line of text.
function spotRow({ marker, source, title, units, maybe = [], nests, note, distance }, chosen, onOpen) {
  const row = marker ? create("button", "spawn-row spawn-row--spot", { type: "button" }) : create("div", "spawn-row");
  const text = create("div", "");
  const who = [
    (source === "encounters" || !marker) && units.length && `${units.map(unitText).join(", ")}.`,
    maybe.length && `Maybe ${new Intl.ListFormat("en", { type: "disjunction" }).format(maybe.map(plural))}.`,
    note,
  ].filter(Boolean).join(" ");
  const isChosen = units.some(({ name }) => chosen.has(name)) || maybe.some((name) => chosen.has(name));
  const away = `${Math.max(5, Math.round(distance / 5) * 5)} m away`;
  const where = nests > 1 ? `${nests} nests nearby, the closest about ${away}.` : `About ${away}.`;
  text.append(create("b", isChosen ? "is-chosen" : "", { textContent: title }), create("small", "", { textContent: [who, where, marker && "Tap for its conditions."].filter(Boolean).join(" ") }));
  row.append(icon(renderDaysGoneMarkerIcon(marker ?? SPOT_ICONS[source])), text);
  if (marker) row.addEventListener("click", () => onOpen(marker));
  return row;
}

// What can spawn at a spot of the heatmap: the set spots around it, and what roams there.
export function spawnRows({ spawns, spots, nests, chosen, onOpen }) {
  if (!spawns.length && !spots.length) return [create("p", "spawn-note", { textContent: "The game files have nothing that spawns here." })];
  const section = (title, rows) => (rows.length ? [create("h3", "spawn-section", { textContent: title }), ...rows] : []);
  return [
    ...section("Set spots nearby", spots.map((spot) => spotRow(spot, chosen, onOpen))),
    ...section("Can roam here", spawns.map((spawn) => roamingRow(spawn, nests, chosen))),
    create("p", "spawn-note", { textContent: `Possible spawns, not guaranteed ones.${spawns.length ? " Each bar compares this place with the rest of the map for that unit, from less to more likely." : ""}` }),
  ];
}

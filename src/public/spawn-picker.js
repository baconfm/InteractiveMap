import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { nearestPlace } from "../data/games/days-gone/places.js";
import { readSetting, writeSetting } from "./safe-storage.js";
import { EVEN_HEAT, MAYBE_SWATCH, RAMP_GRADIENT, SPAWN_SOURCES, SPOT_SWATCH, heatColor, isEven, spawnLimit } from "./spawn-heat.js";

const BEST_SPOTS = 6;
const STRENGTH_SETTING = "days-gone-heatmap-strength-v1";
const create = (tag, className, properties = {}) => Object.assign(document.createElement(tag), { className, ...properties });
const note = (textContent) => create("p", "focused-tool__note", { textContent });

function createCheckbox(text, checked, onChange) {
  const label = create("label", "spawn-check");
  const input = create("input", "", { type: "checkbox", checked });
  input.addEventListener("change", () => onChange(input.checked));
  label.append(input, create("span", "", { textContent: text }));
  return label;
}

// Lets the roads show through.
function createStrengthSlider(onStrength) {
  const label = create("label", "spawn-strength", { textContent: "Colour strength" });
  const input = create("input", "", { type: "range", min: "20", max: "100", step: "5" });
  const saved = Number(readSetting(STRENGTH_SETTING));
  input.value = String(saved >= 20 && saved <= 100 ? saved : 100);
  input.addEventListener("input", () => {
    writeSetting(STRENGTH_SETTING, input.value);
    onStrength(Number(input.value) / 100);
  });
  label.append(input);
  return { label, getStrength: () => Number(input.value) / 100 };
}

function swatches(entries) {
  const scale = create("p", "area-scale");
  scale.append(...entries.map(([color, text]) => {
    const item = create("span", "area-scale__item");
    const swatch = create("i", "area-scale__swatch");
    swatch.style.background = color;
    item.append(swatch, text);
    return item;
  }));
  return scale;
}

function gradient(from, to) {
  const bar = create("span", "spawn-scale__bar");
  bar.style.background = RAMP_GRADIENT;
  const ends = create("span", "spawn-scale__ends");
  ends.append(create("span", "", { textContent: from }), create("span", "", { textContent: to }));
  return [bar, ends];
}

// The best shaded cells, one per named place.
function bestPlaces(best) {
  const names = new Set();
  const places = [];
  for (const spot of best) {
    const name = nearestPlace(spot.position)?.name;
    if (!name || names.has(name)) continue;
    names.add(name);
    places.push({ ...spot, name });
    if (places.length === BEST_SPOTS) break;
  }
  return places;
}

// Picks what the heatmap shows: any mix of units, by day or night, from any of the sources.
export function createSpawnPicker({ initial, onSpawns, onSpot, onStrength }) {
  const root = create("section", "focused-tool", { hidden: true });
  const chosen = new Set();
  const sources = new Set(SPAWN_SOURCES.map(([id]) => id).filter((id) => !initial.without.includes(id)));
  const chips = new Map();
  let areas;
  let { night, together } = initial;

  const heading = create("div", "spawn-heading");
  const clear = create("button", "spawn-clear", { type: "button", textContent: "Clear" });
  clear.addEventListener("click", () => { chosen.clear(); render(); });
  heading.append(create("strong", "", { textContent: "What are you looking for?" }), clear);
  const units = create("div", "spawn-units");
  const mode = createCheckbox("Only where they can all meet", together, (checked) => { together = checked; render(); });
  const times = create("div", "map-legend__actions spawn-times");
  const buttons = [["By day", false], ["At night", true]].map(([textContent, value]) => {
    const button = create("button", "", { type: "button", textContent });
    button.addEventListener("click", () => { night = value; render(); });
    return [button, value];
  });
  times.append(...buttons.map(([button]) => button));
  const result = create("div", "focused-recipe__result");
  const strength = createStrengthSlider(onStrength);
  const counted = create("details", "spawn-sources", { open: sources.size < SPAWN_SOURCES.length });
  counted.append(create("summary", "", { textContent: "What counts" }), ...SPAWN_SOURCES.map(([id, text]) => createCheckbox(text, sources.has(id), (checked) => {
    if (checked) sources.add(id); else sources.delete(id);
    render();
  })));
  root.append(heading, times, units, mode, result, strength.label, counted);

  const isTogether = () => together && chosen.size > 1;
  const describe = (view) => {
    const time = night ? "at night" : "by day";
    if (!view.cells.length) return [note(isTogether() ? `There is no place where these can all appear ${time}.` : `Nothing to show ${time}.`)];
    if (chosen.size === 1) {
      const unit = areas.units.find(({ name }) => chosen.has(name));
      const even = view.hasRoaming && isEven(unit);
      const spots = [...(even ? [[heatColor(EVEN_HEAT), "Can roam here"]] : []), ...(view.hasSpots ? [[SPOT_SWATCH, "Around a set spot"]] : []), ...(view.hasMaybe ? [[MAYBE_SWATCH, "Maybe at a set spot"]] : [])];
      const meaning = even ? "The game has no favourite places for this unit." : "This compares places for this unit only, using the game's own preferences. It isn't a percentage.";
      const rules = view.hasRoaming ? [meaning, unit.unlock, unit.timeText, unit.place, spawnLimit(unit.max)].filter(Boolean) : unit.timeText && sources.has("roaming") ? [`Roaming ones: ${unit.timeText[0].toLowerCase()}${unit.timeText.slice(1)}`] : [];
      return [...(view.hasRoaming && !even ? gradient("Less likely", "More likely") : []), ...(spots.length ? [swatches(spots)] : []), ...rules.map(note)];
    }
    if (isTogether()) return [swatches([[heatColor(1), "All of them can appear here"]])];
    if (view.most === 1) return [swatches([[heatColor(1), "One of them can appear here"]])];
    return [...gradient("1 kind", `${view.most} kinds`), note("Brighter means more different units can appear there. It doesn't mean better odds.")];
  };
  const listBest = (view) => {
    const places = chosen.size === 1 || view.most === 1 ? [] : bestPlaces(view.best);
    if (!places.length) return [];
    return [create("h2", "", { textContent: isTogether() ? "Where they can all meet" : "Most different units" }), ...places.map(({ name, count, position }) => {
      const button = create("button", "focused-pin", { type: "button" });
      if (!isTogether()) button.append(create("b", "focused-spot__count", { textContent: `${count} kinds` }));
      button.append(create("span", "", { textContent: `Near ${name}` }));
      button.addEventListener("click", () => onSpot(position));
      return button;
    })];
  };
  function render() {
    chips.forEach((chip, name) => chip.setAttribute("aria-pressed", String(chosen.has(name))));
    clear.hidden = !chosen.size;
    mode.hidden = chosen.size < 2;
    buttons.forEach(([button, value]) => button.setAttribute("aria-pressed", String(value === night)));
    const view = areas.view({ chosen, night, sources, together: isTogether() });
    result.replaceChildren(...describe(view), ...listBest(view));
    onSpawns({ chosen, night, view });
  }
  return {
    root,
    setSpawns(nextAreas) {
      areas = nextAreas;
      const groups = [...new Set(areas.units.map(({ group }) => group))];
      units.replaceChildren(...groups.map((group) => {
        const box = create("div", "spawn-units__group", { role: "group", ariaLabel: group });
        box.append(create("h2", "", { textContent: group }), ...areas.units.filter((unit) => unit.group === group).map(({ name }) => {
          const chip = create("button", "spawn-unit", { type: "button" });
          chip.append(create("span", "map-legend__icon", { innerHTML: renderDaysGoneMarkerIcon({ type: "spawn_area", spawn: name }) }), name);
          chip.addEventListener("click", () => { if (chosen.has(name)) chosen.delete(name); else chosen.add(name); render(); });
          chips.set(name, chip);
          return chip;
        }));
        return box;
      }));
      initial.units.filter((name) => chips.has(name)).forEach((name) => chosen.add(name));
      root.hidden = false;
      onStrength(strength.getStrength());
      render();
    },
    getChoice: () => ({ chosen, night, sources, together: isTogether(), without: SPAWN_SOURCES.map(([id]) => id).filter((id) => !sources.has(id)) }),
  };
}

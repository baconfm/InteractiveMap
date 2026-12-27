import { DAYS_GONE_RECIPES } from "../data/games/days-gone/crafting-recipes.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { nearestPlace } from "../data/games/days-gone/places.js";
import { AREA_LEVELS } from "./area-layer.js";
import { createMissionPicker } from "./mission-picker.js";
import { createSpawnPicker } from "./spawn-picker.js";
import { bestSpots, recipeById, recipeText } from "./recipe-spots.js";

const create = (tag, className, properties = {}) => Object.assign(document.createElement(tag), { className, ...properties });

function createProgress({ found, word, onHideFound }) {
  const root = create("section", "focused-tool");
  const text = create("strong", "focused-progress__text");
  const bar = create("progress", "focused-progress__bar");
  bar.setAttribute("aria-label", `${word[0].toUpperCase()}${word.slice(1)} so far`);
  const hideLabel = create("label", "focused-progress__hide");
  const hide = create("input", "", { type: "checkbox" });
  hide.addEventListener("change", () => onHideFound(hide.checked));
  hideLabel.append(hide, `Hide the ones I've ${word}`);
  root.append(text, bar, hideLabel, create("small", "focused-tool__note", { textContent: "Saved in this browser only." }));
  return {
    root,
    update(markers) {
      const count = markers.filter(({ id }) => found.has(id)).length;
      text.textContent = `${count} of ${markers.length} ${word}`;
      bar.max = markers.length || 1;
      bar.value = count;
    },
  };
}

function createPinList({ found, foundWord, labelFor = ({ title }) => title, onSelect }) {
  const root = create("section", "focused-tool focused-pins");
  return {
    root,
    update(markers) {
      const byId = new Map(markers.map((marker) => [marker.id, marker]));
      // A cheese spot comes right after its horde.
      const ownerOf = (marker) => byId.get(marker.hordeId) ?? marker;
      const sorted = [...markers].sort((a, b) => ownerOf(a).region.localeCompare(ownerOf(b).region) || labelFor(ownerOf(a)).localeCompare(labelFor(ownerOf(b)))
        || (ownerOf(a) !== a) - (ownerOf(b) !== b) || labelFor(a).localeCompare(labelFor(b)));
      const totals = sorted.reduce((counts, marker) => counts.set(marker.region + labelFor(marker), (counts.get(marker.region + labelFor(marker)) ?? 0) + 1), new Map());
      const used = new Map();
      let region;
      root.replaceChildren(...sorted.flatMap((marker) => {
        const label = labelFor(marker);
        const key = marker.region + label;
        used.set(key, (used.get(key) ?? 0) + 1);
        const button = create("button", "focused-pin", { type: "button" });
        const icon = create("span", "map-legend__icon");
        icon.innerHTML = renderDaysGoneMarkerIcon(marker);
        // Pins that share a name get a number, so the list has no identical rows.
        button.append(icon, create("span", "", { textContent: totals.get(key) > 1 ? `${label} ${used.get(key)}` : label }));
        if (found?.has(marker.id)) button.append(create("b", "focused-pin__found", { textContent: "✓", ariaLabel: foundWord }));
        button.addEventListener("click", () => onSelect(marker));
        button.classList.toggle("focused-pin--child", ownerOf(marker) !== marker);
        if (region === ownerOf(marker).region) return [button];
        region = ownerOf(marker).region;
        return [create("h2", "", { textContent: region }), button];
      }));
    },
  };
}

// Picks the kind whose likely areas are shaded.
function createAreaPicker({ initialArea, onArea }) {
  const root = create("section", "focused-tool");
  const label = create("label", "focused-recipe", { textContent: "Where can I find it?" });
  const select = create("select", "focused-recipe__select");
  const result = create("div", "focused-recipe__result");
  label.append(select);
  root.append(label, result);
  root.hidden = true;
  const render = (areas) => {
    result.replaceChildren();
    const area = areas[select.value];
    if (!area) return;
    const scale = create("p", "area-scale");
    const used = new Set(area.cells.map(([, , level]) => level));
    scale.append(...AREA_LEVELS.filter(({ level }) => used.has(level)).map(({ label: text, color }) => {
      const item = create("span", "area-scale__item");
      const swatch = create("i", "area-scale__swatch");
      swatch.style.background = color;
      item.append(swatch, text);
      return item;
    }));
    result.append(scale, create("p", "focused-tool__note", { textContent: area.rules }), create("p", "focused-tool__note", { textContent: "Shaded areas are a likelihood, not exact spots." }));
  };
  return {
    root,
    setAreas(areas) {
      select.replaceChildren(new Option("Exact spots of every animal", ""), ...Object.keys(areas).sort().map((kind) => new Option(kind, kind)));
      select.addEventListener("change", () => { render(areas); onArea(select.value); });
      root.hidden = false;
      if (!areas[initialArea]) return;
      select.value = initialArea;
      render(areas);
      onArea(initialArea);
    },
    getArea: () => select.value,
  };
}

// Narrows the pins down to the ones with loot, and shows that loot at its own spots.
function createLootFilter({ initial, hasLoot, initialSpots, onChange, onSpots }) {
  const root = create("section", "focused-tool");
  const label = create("label", "focused-progress__hide");
  const checkbox = create("input", "", { type: "checkbox", checked: initial });
  const count = create("span", "map-legend__count");
  checkbox.addEventListener("change", () => onChange());
  label.append(checkbox, "Has loot", count);
  root.append(label, create("small", "focused-tool__note", { textContent: "Items or bodies you can search. These pins have a small gold box on their icon." }));
  const spots = create("input", "", { type: "checkbox", checked: initialSpots });
  if (onSpots) {
    const spotsLabel = create("label", "focused-progress__hide");
    spots.addEventListener("change", () => onSpots());
    spotsLabel.append(spots, "Show random encounter loot");
    root.append(spotsLabel, create("small", "focused-tool__note", { textContent: "Zoom in to see each item where it lies." }));
  }
  return {
    root,
    isOn: () => checkbox.checked,
    hasSpots: () => Boolean(onSpots) && spots.checked,
    showSpots() { spots.checked = true; onSpots(); },
    turnOff() { checkbox.checked = false; onChange(); },
    update(markers) { count.textContent = String(markers.filter(hasLoot).length); },
  };
}

// One checkbox per kind, such as one per animal.
function createKindFilter({ kindOf, startHidden = [], onKinds }) {
  const root = create("section", "focused-tool");
  const hidden = new Set(startHidden);
  let latest = [];
  return {
    root,
    // Shows the pins of one kind, or of every kind without one.
    showOnly(kind) {
      hidden.clear();
      if (kind) latest.map(kindOf).filter((name) => name !== kind).forEach((name) => hidden.add(name));
      this.update(latest);
      onKinds(new Set(hidden));
    },
    // Ticks one more kind.
    show(kind) {
      if (!hidden.delete(kind)) return;
      this.update(latest);
      onKinds(new Set(hidden));
    },
    update(markers) {
      latest = markers;
      const kinds = new Map();
      markers.forEach((marker) => kinds.set(kindOf(marker), [...(kinds.get(kindOf(marker)) ?? []), marker]));
      // One kind leaves nothing to choose.
      root.hidden = kinds.size < 2;
      const setAll = (shown) => { hidden.clear(); if (!shown) [...kinds.keys()].forEach((kind) => hidden.add(kind)); this.update(latest); onKinds(new Set(hidden)); };
      const actions = create("div", "map-legend__actions");
      actions.append(...[["Show all", true], ["Hide all", false]].map(([textContent, shown]) => {
        const button = create("button", "", { type: "button", textContent });
        button.addEventListener("click", () => setAll(shown));
        return button;
      }));
      root.replaceChildren(actions, ...[...kinds].sort(([, a], [, b]) => b.length - a.length).map(([kind, members]) => {
        const label = create("label", "map-legend__item");
        const checkbox = create("input", "", { type: "checkbox", checked: !hidden.has(kind) });
        checkbox.addEventListener("change", () => { if (checkbox.checked) hidden.delete(kind); else hidden.add(kind); onKinds(new Set(hidden)); });
        const icon = create("span", "map-legend__icon");
        // The row stands for the whole kind, so it leaves out the loot mark of a single encounter.
        icon.innerHTML = renderDaysGoneMarkerIcon(members[0].type === "random_encounter" ? { ...members[0], note: "" } : members[0]);
        label.append(checkbox, icon, create("span", "", { textContent: kind }), create("span", "map-legend__count", { textContent: String(members.length) }));
        return label;
      }));
    },
  };
}

function createRecipePicker({ initialRecipe, onRecipe, onSpot }) {
  const root = create("section", "focused-tool");
  const label = create("label", "focused-recipe", { textContent: "What do you want to craft?" });
  const select = create("select", "focused-recipe__select");
  select.append(new Option("Everything", ""), ...DAYS_GONE_RECIPES.map(({ id, name }) => new Option(name, id)));
  select.value = recipeById(initialRecipe) ? initialRecipe : "";
  label.append(select);
  const result = create("div", "focused-recipe__result");
  root.append(label, result);
  let markers = [];
  // The spot that is outlined on the map.
  let shownSpot;
  const render = () => {
    const recipe = recipeById(select.value);
    result.replaceChildren();
    if (!recipe) return;
    result.append(create("p", "focused-recipe__needs", { textContent: recipeText(recipe) }));
    const spots = bestSpots(recipe, markers);
    if (!spots.length) {
      result.append(create("p", "focused-tool__note", { textContent: "No single spot has every ingredient. Check the map for the closest ones." }));
      return;
    }
    result.append(create("h2", "", { textContent: "Best spots to gather everything" }), ...spots.flatMap((spot) => {
      const place = nearestPlace(spot.position);
      const isOnMap = spot.position === shownSpot;
      const button = create("button", "focused-pin", { type: "button" });
      button.append(create("b", "focused-spot__count", { textContent: `${spot.crafts} craft${spot.crafts === 1 ? "" : "s"}` }), create("span", "", { textContent: `${place ? `Near ${place.name}` : spot.region}, ${spot.pickups} pickups` }));
      button.setAttribute("aria-pressed", String(isOnMap));
      button.addEventListener("click", () => onSpot(isOnMap ? undefined : spot, recipe));
      return [button, ...(isOnMap ? [create("p", "focused-tool__note", { textContent: `In the circle: ${spot.contents}` })] : [])];
    }));
  };
  select.addEventListener("change", () => { render(); onRecipe(recipeById(select.value)); });
  return {
    root,
    update(nextMarkers) { markers = nextMarkers; render(); },
    getRecipe: () => recipeById(select.value),
    markSpot(spot) {
      if (shownSpot === spot?.position) return;
      const hadFocus = result.contains(document.activeElement);
      shownSpot = spot?.position;
      render();
      // The buttons are new, so the one that was used gets the keyboard focus back.
      if (hadFocus) result.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
    },
  };
}

// Things without a position, in lists that open.
function createTextList({ onSelect }) {
  const root = create("section", "focused-tool text-list", { hidden: true });
  const section = (title, rows) => {
    const details = create("details", "text-list__group");
    details.append(create("summary", "", { textContent: `${title} (${rows.length})` }), ...rows);
    return details;
  };
  return {
    root,
    setTexts({ missions, jobs, hordes }) {
      root.replaceChildren(
        create("h2", "", { textContent: "In the files, but without a spot" }),
        section("Missions", missions.map(({ title, detail, pin }) => {
          const row = create("div", "text-list__row");
          const open = create("button", "text-list__open", { type: "button", textContent: "Show what is left" });
          open.addEventListener("click", () => onSelect(pin));
          row.append(create("strong", "", { textContent: title }), create("small", "", { textContent: detail }), open);
          return row;
        })),
        section("Jobs", jobs.map(({ title, detail, objectives }) => {
          const row = create("div", "text-list__row");
          row.append(create("strong", "", { textContent: title }), create("small", "", { textContent: detail }), create("p", "", { textContent: objectives.join(" · ") }));
          return row;
        })),
        section("Hordes", hordes.map((title) => create("div", "text-list__row", { textContent: title }))),
      );
      root.hidden = false;
    },
  };
}

// What the colors in the map's own picture mean.
function createColorLegend(groups) {
  const root = create("details", "focused-tool color-legend", { open: true });
  root.append(create("summary", "", { textContent: "What the colors mean" }), ...groups.flatMap(({ title, rows }) => {
    const list = create("ul", `color-legend__rows${rows.length < 4 ? " color-legend__rows--single" : ""}`);
    list.append(...rows.map(([look, color, label]) => {
      const row = create("li", "");
      const swatch = create("span", `color-legend__swatch color-legend__swatch--${look}`);
      swatch.style.setProperty("--color", color);
      row.append(swatch, label);
      return row;
    }));
    return [create("h3", "color-legend__title", { textContent: title }), list];
  }));
  return { root };
}

// Builds the tools a focused map asks for, above its filters.
export function createFocusedTools({ map, root, found, initialRecipe, initialArea, initialSpawns, initialMissions, initialView, initialEnemies, initialLoot, initialLootSpots, onHideFound, onSelect, onKinds, onLootOnly, onLootSpots, onArea, onSpawns, onSpawnSpot, onStrength, onMissions, onRecipe, onSpot }) {
  const intro = map.intro && { root: create("p", "focused-tool__note", { textContent: map.intro }) };
  const colors = map.colors && createColorLegend(map.colors);
  const credit = map.credit && { root: create("p", "focused-tool__note focused-tool__credit", { textContent: map.credit.text }) };
  if (map.credit?.url) credit.root.append(" ", create("a", "", { textContent: map.credit.link, href: map.credit.url, target: "_blank", rel: "noopener noreferrer" }), ".");
  const progress = map.trackFound && createProgress({ found, word: map.foundWord ?? "found", onHideFound });
  const pins = map.pinList && createPinList({ found, foundWord: map.foundWord ?? "found", labelFor: map.pinLabel, onSelect });
  const recipes = map.recipes && createRecipePicker({ initialRecipe, onRecipe, onSpot });
  let listed = [];
  let locations = [];
  let hiddenKinds = new Set(map.hiddenKinds);
  const updatePins = () => pins?.update(listed.filter((marker) => !hiddenKinds.has(map.kindFilter?.(marker))));
  const kinds = map.kindFilter && createKindFilter({ kindOf: map.kindFilter, startHidden: map.hiddenKinds, onKinds: (hidden) => { hiddenKinds = hidden; updatePins(); onKinds(hidden); } });
  const updateKinds = () => kinds?.update(loot?.isOn() ? locations.filter(map.lootFilter) : locations);
  const loot = map.lootFilter && createLootFilter({ initial: initialLoot, hasLoot: map.lootFilter, initialSpots: initialLootSpots, onChange: () => { updateKinds(); onLootOnly(); }, onSpots: map.lootSpots && onLootSpots });
  const areas = map.areas && createAreaPicker({ initialArea, onArea: (kind) => { kinds?.showOnly(kind); onArea(kind); } });
  const spawns = map.heat && createSpawnPicker({ initial: initialSpawns, onSpawns, onSpot: onSpawnSpot, onStrength });
  const missions = map.missions && createMissionPicker({ initial: initialMissions, initialView, initialEnemies, onMissions });
  const texts = map.textList && createTextList({ onSelect: (id) => onSelect(listed.find((marker) => marker.id === id)) });
  const tools = [intro, colors, progress, recipes, areas, spawns, missions, loot, kinds, texts, pins, credit].filter(Boolean);
  root.replaceChildren(...tools.map((tool) => tool.root));
  root.hidden = !tools.length;
  return {
    update({ lootMarkers, locationMarkers }) {
      progress?.update([...locationMarkers, ...lootMarkers].filter(map.tracks ?? (() => true)));
      recipes?.update(lootMarkers);
      locations = locationMarkers;
      loot?.update(locationMarkers);
      updateKinds();
      missions?.setMarkers(locationMarkers);
      listed = [...locationMarkers, ...lootMarkers];
      updatePins();
    },
    getRecipe: () => recipes?.getRecipe(),
    markSpot: (spot) => recipes?.markSpot(spot),
    setAreas: (kinds) => areas?.setAreas(kinds),
    setSpawns: (nextAreas) => spawns?.setSpawns(nextAreas),
    isLootOnly: () => Boolean(loot?.isOn()),
    showWithoutLoot: () => loot?.turnOff(),
    hasLootSpots: () => Boolean(loot?.hasSpots()),
    showLootSpots: () => loot?.showSpots(),
    showKind: (kind) => kinds?.show(kind),
    getArea: () => areas?.getArea(),
    getSpawns: () => spawns?.getChoice(),
    missions,
    setTexts: (content) => texts?.setTexts(content),
  };
}

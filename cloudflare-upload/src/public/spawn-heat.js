// The heatmap of every unit. The game roams animals and Freakers through a grid of cells, and random encounters,
// hordes and animal spots add their own units around their pins.
// The game files give no odds. For one unit, the colours compare places by the weights that the files give them.
// For more units, they show how many of them are possible.
const RAMP = [[70, 28, 120], [150, 36, 115], [222, 72, 62], [250, 150, 32], [255, 232, 100]];
const SPOT_COLOR = [40, 200, 235];
const SMOOTHING = 6;
// For a unit that has no favourite places.
export const EVEN_HEAT = 0.55;
const AT_SPOT = -1;
const MAYBE_AT_SPOT = -2;
export const spawnLimit = (max) => (max === 1 ? "One at a time." : max && `Up to ${max} at once.`);

function rampColor(heat) {
  const position = Math.min(1, Math.max(0, heat)) * (RAMP.length - 1);
  const index = Math.min(RAMP.length - 2, Math.floor(position));
  return RAMP[index].map((value, channel) => Math.round(value + (RAMP[index + 1][channel] - value) * (position - index)));
}
const css = (color) => `rgb(${color.join(" ")})`;
export const heatColor = (heat) => css(rampColor(heat));
export const SPOT_SWATCH = css(SPOT_COLOR);
export const MAYBE_SWATCH = `rgb(${SPOT_COLOR.join(" ")} / 40%)`;
export const RAMP_GRADIENT = `linear-gradient(90deg, ${RAMP.map(css).join(", ")})`;

// Units that only come from set spots, not from the roaming spawns.
const SPOT_UNITS = [
  { name: "Crow", group: "Animals" },
  { name: "Crier", group: "Infected animals" },
  { name: "Horde", group: "Freakers" },
  { name: "Marauder", group: "Humans" },
  { name: "Ripper", group: "Humans" },
  { name: "Survivor", group: "Humans" },
];
export const SPAWN_SOURCES = [["roaming", "Roaming spawns"], ["encounters", "Random encounters"], ["hordes", "Hordes"], ["animals", "Animal spots"], ["camps", "Ambush camps"], ["nests", "Infestation nests"], ["checkpoints", "NERO checkpoints"]];
const SPOT_REACH = 75;

const withCounts = (units) => units.map(([name, count]) => ({ name, count }));

// The set spots that bring units with them, as { title, position, source, units: [{ name, count }], maybe, note, time, marker }.
// maybe: names of units that are possible there, but not certain. They only count when looking for that one unit.
// Spots from places have no pin of their own, so no marker.
export function spawnSpots({ encounters, unitsByPin, places, hordes, animals }) {
  return [
    ...places.map(({ x, y, units = [], ...place }) => ({ ...place, position: { x, y }, units: withCounts(units) })),
    ...encounters.flatMap((marker) => {
      if (!unitsByPin[marker.id]) return [];
      const { units = [], maybe = [], note } = unitsByPin[marker.id];
      return [{ marker, source: "encounters", title: marker.title, position: marker.position, units: withCounts(units), maybe, note }];
    }),
    ...hordes.flatMap((marker) => [["day", marker.position, "sleeps here by day"], ["night", marker.feeding, "eats here at night"], ["night", marker.water, "drinks here at night"]]
      .filter(([, position]) => position)
      .map(([time, position, does]) => ({ marker, source: "hordes", title: `${marker.title}, ${does}`, position, time, units: [{ name: "Horde" }] }))),
    // The flocks that circle above infestations are only scenery.
    ...animals.filter(({ title }) => title !== "Circling Crows").map((marker) => ({ marker, source: "animals", time: /Spawn conditions: daytime only/.test(marker.note) ? "day" : undefined, title: marker.title, position: marker.position, units: [{ name: marker.animal }] })),
  ];
}

// The nests of one infestation become one entry, at the closest nest.
function groupNests(spots) {
  const groups = new Map();
  spots.forEach((spot) => {
    const key = spot.source === "nests" ? spot.title : spot;
    const group = groups.get(key);
    if (!group) groups.set(key, { ...spot, nests: 1 });
    else Object.assign(group, { nests: group.nests + 1, maybe: [...new Set([...(group.maybe ?? []), ...(spot.maybe ?? [])])] });
  });
  return [...groups.values()];
}

// Whether every place is as good as the next for a roaming unit.
export const isEven = ({ weights }) => weights.length === 1;

// data: spawn-areas.json. Every cell is [column, row, letters, ...nests], with one letter per kind:
// "." never, or the place in the kind's weights ("a" is the first). A capital means only once the nests there are cleared.
// spots: from spawnSpots(). Each one counts for the cells around it.
export function createSpawnAreas(data, spots = []) {
  const { cellSize } = data;
  const readRoaming = (letters) => [...letters].flatMap((letter, index) => {
    if (letter === ".") return [];
    const kind = data.kinds[index];
    const lower = letter.toLowerCase();
    return [{ kind, heat: isEven(kind) ? EVEN_HEAT : kind.weights[lower.charCodeAt(0) - 97] / kind.weights.at(-1), afterNests: letter !== lower }];
  });
  const cells = new Map(data.cells.map(([column, row, letters, ...nests]) => [`${column},${row}`, { column, row, roaming: readRoaming(letters), nests: nests.map((index) => data.nests[index]), spots: [] }]));
  const middle = (index) => (index + 0.5) * cellSize;
  spots.forEach((spot) => {
    const column = Math.floor(spot.position.x / cellSize);
    const row = Math.floor(spot.position.y / cellSize);
    const steps = [-2, -1, 0, 1, 2];
    steps.forEach((right) => steps.forEach((down) => {
      const cell = { column: column + right, row: row + down };
      const distance = Math.hypot(middle(cell.column) - spot.position.x, middle(cell.row) - spot.position.y);
      if (distance > SPOT_REACH || cell.column < 0 || cell.row < 0) return;
      const key = `${cell.column},${cell.row}`;
      if (!cells.has(key)) cells.set(key, { ...cell, roaming: [], nests: [], spots: [] });
      cells.get(key).spots.push({ ...spot, distance });
    }));
  });
  const fromSpots = new Set(spots.flatMap(({ units }) => units.map(({ name }) => name)));
  const units = [...data.kinds, ...SPOT_UNITS.filter(({ name }) => fromSpots.has(name))];
  const isActive = (time, night) => !time || time === "any" || (time === "night") === night;
  // The units of a cell, each with the heat of the place for it, from 0 to 1. Units from set spots have AT_SPOT or MAYBE_AT_SPOT.
  const unitsAt = (cell, { night, sources, withMaybe }) => {
    const found = new Map();
    if (sources.has("roaming")) cell.roaming.forEach(({ kind, heat }) => { if (isActive(kind.time, night)) found.set(kind.name, heat); });
    const active = cell.spots.filter((spot) => sources.has(spot.source) && isActive(spot.time, night));
    const add = (name, value) => { if (!found.has(name)) found.set(name, value); };
    active.forEach((spot) => spot.units.forEach(({ name }) => add(name, AT_SPOT)));
    if (withMaybe) active.forEach((spot) => spot.maybe?.forEach((name) => add(name, MAYBE_AT_SPOT)));
    return found;
  };
  return {
    units,
    cellSize,
    spots,
    // chosen: the names of the units to look for, or none for every unit. together: only where all of them can appear.
    view({ chosen, together, ...filter }) {
      const results = [...cells.values()].flatMap((cell) => {
        const names = [...unitsAt(cell, { ...filter, withMaybe: chosen.size === 1 })].filter(([name]) => !chosen.size || chosen.has(name));
        return names.length && (!together || names.length === chosen.size) ? [{ cell, names }] : [];
      });
      const most = Math.max(1, ...results.map(({ names }) => names.length));
      const heatOf = (names) => {
        if (chosen.size === 1) return Math.max(0, names[0][1]);
        return most > 1 && !together ? (names.length - 1) / (most - 1) : 1;
      };
      return {
        most,
        // What the shaded cells are, for one unit.
        hasRoaming: results.some(({ names }) => names[0][1] >= 0),
        hasSpots: results.some(({ names }) => names[0][1] === AT_SPOT),
        hasMaybe: results.some(({ names }) => names[0][1] === MAYBE_AT_SPOT),
        // [column, row, heat, isSetSpot, isMaybe] for every shaded cell. Heat runs from 0 to 1.
        cells: results.map(({ cell, names }) => [cell.column, cell.row, heatOf(names), chosen.size === 1 && names[0][1] < 0, chosen.size === 1 && names[0][1] === MAYBE_AT_SPOT]),
        best: results
          .map(({ cell, names }) => ({ position: { x: middle(cell.column), y: middle(cell.row) }, count: names.length, suits: names.reduce((sum, [, heat]) => sum + Math.max(0, heat), 0) }))
          .sort((a, b) => b.count - a.count || b.suits - a.suits),
      };
    },
    // What can spawn at a position on the map: the roaming units, best suited first, and the set spots nearby.
    at({ x, y }) {
      const column = Math.floor(x / cellSize);
      const row = Math.floor(y / cellSize);
      const cell = cells.get(`${column},${row}`);
      const spawns = (cell?.roaming ?? []).map(({ kind, heat, afterNests }) => ({ ...kind, heat, afterNests, isEven: isEven(kind) }));
      return {
        column,
        row,
        position: { x: middle(column), y: middle(row) },
        nests: cell?.nests ?? [],
        spawns: spawns.sort((a, b) => b.heat - a.heat),
        spots: groupNests([...(cell?.spots ?? [])].sort((a, b) => a.distance - b.distance)),
      };
    },
  };
}

export function createSpawnHeatLayer(root, cellSize) {
  const canvas = Object.assign(document.createElement("canvas"), { className: "area-layer" });
  const chosen = Object.assign(document.createElement("div"), { className: "spawn-cell", hidden: true });
  root.append(canvas, chosen);
  let zoom = 1;
  let strength = 1;
  // Up close, the map itself matters more than the colours.
  const applyOpacity = () => { canvas.style.opacity = String(strength * Math.min(1, Math.max(0.6, 1.15 - zoom * 0.35))); };
  return {
    // Draws the grid small and lets the browser blend it on the way up, so the cells melt together.
    show(cells) {
      const columns = Math.max(0, ...cells.map(([column]) => column)) + 2;
      const rows = Math.max(0, ...cells.map(([, row]) => row)) + 2;
      const grid = Object.assign(document.createElement("canvas"), { width: columns, height: rows });
      const gridContext = grid.getContext("2d");
      const values = gridContext.createImageData(columns, rows);
      cells.forEach(([column, row, heat, isSetSpot, isMaybe]) => values.data.set([Math.round(heat * 255), isSetSpot ? 255 : 0, isMaybe ? 255 : 0, 255], (row * columns + column) * 4));
      gridContext.putImageData(values, 0, 0);
      canvas.width = columns * SMOOTHING;
      canvas.height = rows * SMOOTHING;
      canvas.style.width = `${columns * cellSize}px`;
      canvas.style.height = `${rows * cellSize}px`;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.imageSmoothingQuality = "high";
      context.drawImage(grid, 0, 0, canvas.width, canvas.height);
      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < image.data.length; index += 4) {
        const cover = image.data[index + 3];
        if (!cover) continue;
        const spot = image.data[index + 1] / 255;
        const maybe = image.data[index + 2] / 255;
        const color = rampColor(image.data[index] / 255).map((value, channel) => Math.round(value + (SPOT_COLOR[channel] - value) * spot));
        image.data.set([...color, Math.round(cover * (0.68 + 0.14 * spot) * (1 - 0.55 * maybe))], index);
      }
      context.putImageData(image, 0, 0);
    },
    // Outlines the cell whose details are open.
    choose(spot) {
      chosen.hidden = !spot;
      if (!spot) return;
      Object.assign(chosen.style, { left: `${spot.column * cellSize}px`, top: `${spot.row * cellSize}px`, width: `${cellSize}px`, height: `${cellSize}px` });
    },
    setZoom(nextZoom) {
      zoom = nextZoom;
      chosen.style.setProperty("--line", `${2.5 / zoom}px`);
      applyOpacity();
    },
    setStrength(nextStrength) {
      strength = nextStrength;
      applyOpacity();
    },
  };
}

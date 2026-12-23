import { PLACES } from "../data/games/days-gone/places.js";

// The zoom from which each level shows. Region names make room for the places inside them.
const LEVEL_ZOOM = [0, 0.2, 0.4, 0.75, 1.4];
const REGION_MAX_ZOOM = 0.7;
const FONT_SIZES = [17, 14, 12.5, 12, 11.5];
const LINE_HEIGHT = 1.2;
const KIND_SIZE = 10;
// Free space between two names, in screen pixels.
const GAP = 5;
// How far the middle of a pin or a group stays from a name, in screen pixels.
const PIN_REACH = 16;
const GROUP_REACH = 21;
// How far a name can move to a free spot. A region name only marks a rough area, so it can go further.
const SHIFT = { x: 36, y: 42 };
const REGION_SHIFT = { x: 120, y: 90 };
const SHIFT_STEP = 6;
const KIND_ENDING = / (NERO Checkpoint|Ambush Camp|Infestation|NERO Site)$/;

// Places to try for a name, nearest first: its shape and the shift from the place itself.
function spotsFor(level, shapes) {
  const { x: maxX, y: maxY } = level === 0 ? REGION_SHIFT : SHIFT;
  const spots = [];
  for (let x = -maxX; x <= maxX; x += SHIFT_STEP) for (let y = -maxY; y <= maxY; y += SHIFT_STEP) shapes.forEach((shape) => spots.push({ shape, x, y }));
  return spots.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
}

function createLabel(place, mapSize, measure) {
  const [, kind] = place.name.match(KIND_ENDING) ?? [];
  const name = place.name.replace(KIND_ENDING, "");
  const size = FONT_SIZES[place.level];
  const element = document.createElement("span");
  element.className = "place-name";
  element.dataset.level = place.level;
  element.hidden = true;
  element.style.left = `${(place.x / mapSize.width) * 100}%`;
  element.style.top = `${(place.y / mapSize.height) * 100}%`;
  element.style.fontSize = `${size}px`;
  element.append(name);
  if (kind) element.append(Object.assign(document.createElement("small"), { textContent: kind }));
  const isRegion = place.level === 0;
  const widthOf = (text) => measure(isRegion ? text.toUpperCase() : text, size) + text.length * size * (isRegion ? 0.12 : 0.01);
  const shapes = [{ width: Math.max(widthOf(name), kind ? measure(kind, KIND_SIZE) * 1.05 : 0), height: size * LINE_HEIGHT + (kind ? KIND_SIZE * LINE_HEIGHT : 0) }];
  // A region name of two words can also stand on two lines.
  if (isRegion && name.includes(" ")) shapes.push({ width: Math.max(...name.split(" ").map(widthOf)), height: size * LINE_HEIGHT * 2, stacked: true });
  const spots = spotsFor(place.level, shapes);
  return { place, element, spots, spot: spots[0] };
}

const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// Writes the names of places on the map. More of them show the further you zoom in, and none overlap.
export function createPlaceNames(layer, mapSize) {
  const context = document.createElement("canvas").getContext("2d");
  const { fontFamily } = getComputedStyle(document.body);
  const measure = (text, size) => { context.font = `700 ${size}px ${fontFamily}`; return context.measureText(text).width; };
  const labels = [...PLACES].sort((a, b) => a.level - b.level).map((place) => createLabel(place, mapSize, measure));
  layer.append(...labels.map(({ element }) => element));
  let shown = true;
  let chosen = null;
  let zoom = 0;
  let pins = [];

  const isWanted = ({ place }) => place === chosen
    || (shown && zoom >= LEVEL_ZOOM[place.level] && (place.level > 0 || zoom < REGION_MAX_ZOOM));
  const boxFor = ({ place }, { shape, x, y }) => {
    const left = place.x * zoom + x - shape.width / 2;
    const top = place.y * zoom + y - shape.height / 2;
    return { left: left - GAP, right: left + shape.width + GAP, top: top - GAP / 2, bottom: top + shape.height + GAP / 2 };
  };

  const isOnMap = ({ left, right, top, bottom }) => left >= 0 && top >= 0 && right <= mapSize.width * zoom && bottom <= mapSize.height * zoom;

  // Puts each name where it covers the fewest pins.
  function avoidPins() {
    const taken = [];
    labels.filter(isWanted).forEach((label) => {
      const x = label.place.x * zoom;
      const y = label.place.y * zoom;
      const { width, height } = label.spots[0].shape;
      const shift = label.place.level === 0 ? REGION_SHIFT : SHIFT;
      const reach = { x: width / 2 + GROUP_REACH + shift.x, y: height + GROUP_REACH + shift.y };
      const near = pins.map(({ position, type }) => ({ x: position.x * zoom, y: position.y * zoom, reach: type === "loot_cluster" ? GROUP_REACH : PIN_REACH }))
        .filter((pin) => Math.abs(pin.x - x) < reach.x && Math.abs(pin.y - y) < reach.y);
      let fewest = Infinity;
      for (const spot of label.spots) {
        const box = boxFor(label, spot);
        // The box has some space around the name already.
        const covered = near.filter((pin) => Math.hypot(Math.max(box.left + GAP - pin.x, 0, pin.x - box.right + GAP), Math.max(box.top + GAP - pin.y, 0, pin.y - box.bottom + GAP)) < pin.reach).length
          + (label.place.level === 0 && (taken.some((other) => overlaps(box, other)) || !isOnMap(box)) ? 10 : 0);
        if (covered >= fewest) continue;
        fewest = covered;
        label.spot = spot;
        if (!covered) break;
      }
      if (label.place.level === 0) taken.push(boxFor(label, label.spot));
      label.element.classList.toggle("is-stacked", Boolean(label.spot.shape.stacked));
      label.element.style.setProperty("--place-name-x", `${label.spot.x}px`);
      label.element.style.setProperty("--place-name-y", `${label.spot.y}px`);
    });
  }

  function render() {
    const taken = [];
    // The place that was searched for goes first, so that it always has room.
    [...labels].sort((a, b) => (b.place === chosen) - (a.place === chosen)).forEach((label) => {
      const box = boxFor(label, label.spot);
      const fits = isWanted(label) && !taken.some((other) => overlaps(box, other));
      if (fits) taken.push(box);
      if (label.element.hidden === fits) label.element.hidden = !fits;
    });
  }

  return {
    // nextPins is a new array whenever the drawn pins change.
    update(nextZoom, nextPins) {
      if (nextZoom === zoom && nextPins === pins) return;
      const before = labels.filter(isWanted).length;
      zoom = nextZoom;
      const regrouped = nextPins !== pins || labels.filter(isWanted).length !== before;
      pins = nextPins;
      layer.style.setProperty("--map-marker-scale", String(1 / zoom));
      if (regrouped) avoidPins();
      render();
    },
    setShown(nextShown) { shown = nextShown; avoidPins(); render(); },
    // Marks the place that was searched for, even while the names are off. Without a place, clears the mark.
    choose(place = null) {
      if (place === chosen) return;
      chosen = place;
      labels.forEach((label) => label.element.classList.toggle("is-chosen", label.place === chosen));
      avoidPins();
      render();
    },
  };
}

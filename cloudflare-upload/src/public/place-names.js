import { PLACES } from "../data/games/days-gone/places.js";

// The zoom from which each level shows. Region names make room for the places inside them.
const LEVEL_ZOOM = [0, 0.2, 0.4, 0.75, 1.4];
const REGION_MAX_ZOOM = 0.7;
const FONT_SIZES = [19, 14, 12.5, 12, 11.5];
const KIND_SIZE = 10;
// Free space around each name, in screen pixels.
const GAP = 5;
// About half the width of a pin, in screen pixels.
const PIN_REACH = 16;
const KIND_ENDING = / (NERO Checkpoint|Ambush Camp|Infestation|NERO Site)$/;

function createLabel(place, mapSize, measure) {
  const [, kind] = place.name.match(KIND_ENDING) ?? [];
  const name = place.name.replace(KIND_ENDING, "");
  const element = document.createElement("span");
  element.className = "place-name";
  element.dataset.level = place.level;
  element.hidden = true;
  element.style.left = `${(place.x / mapSize.width) * 100}%`;
  element.style.top = `${(place.y / mapSize.height) * 100}%`;
  element.style.fontSize = `${FONT_SIZES[place.level]}px`;
  element.append(name);
  if (kind) element.append(Object.assign(document.createElement("small"), { textContent: kind }));
  const spacing = place.level === 0 ? 1.35 : 1.08;
  const width = Math.max(measure(name, FONT_SIZES[place.level]) * spacing, kind ? measure(kind, KIND_SIZE) * 1.15 : 0);
  const height = FONT_SIZES[place.level] * 1.2 + (kind ? KIND_SIZE * 1.2 : 0);
  // On the place itself, then just below or above it, then a little further.
  const tops = [-height / 2, PIN_REACH + 2, -height - PIN_REACH - 2, PIN_REACH * 2, -height - PIN_REACH * 2];
  return { place, element, width, height, tops, top: tops[0] };
}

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

  // Puts each name where it covers the fewest pins.
  function avoidPins() {
    labels.forEach((label) => {
      const reach = label.width / 2 + PIN_REACH;
      const near = pins.map(({ position }) => ({ x: (position.x - label.place.x) * zoom, y: (position.y - label.place.y) * zoom }))
        .filter(({ x, y }) => Math.abs(x) < reach && Math.abs(y) < 80);
      const covered = label.tops.map((top) => near.filter(({ y }) => y > top - PIN_REACH && y < top + label.height + PIN_REACH).length);
      label.top = label.tops[covered.indexOf(Math.min(...covered))];
      label.element.style.setProperty("--place-name-top", `${label.top}px`);
    });
  }

  function render() {
    const taken = [];
    // The place that was searched for goes first, so that it always has room.
    [...labels].sort((a, b) => (b.place === chosen) - (a.place === chosen)).forEach((label) => {
      const x = label.place.x * zoom;
      const top = label.place.y * zoom + label.top;
      const box = { left: x - label.width / 2 - GAP, right: x + label.width / 2 + GAP, top: top - GAP / 2, bottom: top + label.height + GAP / 2 };
      const fits = isWanted(label) && !taken.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top);
      if (fits) taken.push(box);
      if (label.element.hidden === fits) label.element.hidden = !fits;
    });
  }

  return {
    // nextPins is a new array whenever the drawn pins change.
    update(nextZoom, nextPins) {
      if (nextZoom === zoom && nextPins === pins) return;
      const regrouped = nextPins !== pins;
      zoom = nextZoom;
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

import { MapMarkerLayer } from "../map/MapMarkerLayer.js";

// Lets some pins stand out while the rest fades: one item of an area summary, or the pickups of a crafting spot.
//   note      the element that says what is shown, with a button to go back
//   onClear   called when the reader closes that note
export function createPinFocus({ layers, mapSize, note, renderIcon, onMarkerClick, onClear }) {
  const ring = document.createElement("div");
  ring.className = "focus-ring";
  ring.hidden = true;
  const ringLayer = layers.register({ id: "focus-ring", zIndex: 1 });
  ringLayer.append(ring);
  // These pins never join a group. Only copies of one item on the same spot share a pin.
  const layer = new MapMarkerLayer(layers.register({ id: "focus-pins", zIndex: 6 }), mapSize, { renderIcon, onMarkerClick, combineMatchingBelowZoom: Infinity, combineMatchingRadius: 8 });
  layer.element.classList.add("focus-pins");
  const text = note.querySelector("span");
  note.querySelector("button").addEventListener("click", () => onClear());
  let current;

  return {
    // { key, kind, markers, text, detail, circle }. Without it, every pin looks the same again.
    set(next) {
      current = next && { ...next, ids: new Set(next.markers.map(({ id }) => id)) };
      ring.hidden = !current?.circle;
      // The circle already marks a crafting spot.
      layer.element.classList.toggle("has-rings", ring.hidden);
      if (!current?.circle) return;
      const { position, radius } = current.circle;
      Object.assign(ring.style, { left: `${position.x - radius}px`, top: `${position.y - radius}px`, width: `${radius * 2}px`, height: `${radius * 2}px` });
    },
    current: () => current,
    has: (marker) => Boolean(current) && (current.ids.has(marker.id) || marker.type === "loot_stack"),
    // Draws the chosen pins and returns the others.
    take(pins, dimmedLayer) {
      dimmedLayer.classList.toggle("is-dimmed", Boolean(current));
      layer.render(current ? pins.filter(({ id }) => current.ids.has(id)) : []);
      return current ? pins.filter(({ id }) => !current.ids.has(id)) : pins;
    },
    // fallback is the note to show when no pins stand out.
    showNote(fallback) {
      const shown = current ?? fallback;
      note.hidden = !shown;
      if (!shown) return;
      text.replaceChildren(shown.text, ...(shown.detail ? [Object.assign(document.createElement("small"), { textContent: shown.detail })] : []));
    },
    select: (id) => layer.select(id),
    setView(camera, viewport) {
      ringLayer.style.setProperty("--map-marker-scale", String(1 / camera.zoom));
      layer.setView(camera, viewport);
    },
  };
}

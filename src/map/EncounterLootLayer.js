import { MapMarkerLayer } from "./MapMarkerLayer.js";

// Below this zoom the box on the encounter's own icon is enough.
export const LOOT_SPOT_ZOOM = 2;
// Screen pixels: one item in a tray, its padding, items per row, and the room an encounter pin needs above and below its middle.
const ITEM = 24;
const PADDING = 8;
const PER_ROW = 4;
const PIN_WIDTH = 17;
const PIN_ABOVE = 25;
const PIN_BELOW = 20;

const kindsOf = (members) => [...members.reduce((kinds, marker) => kinds.set(marker.title, [...(kinds.get(marker.title) ?? []), marker]), new Map()).values()];

// Size and middle of a tray in screen pixels. A tray that would touch an encounter pin moves just below or above it.
function trayFor(members, zoom, pins) {
  const kinds = kindsOf(members);
  const width = Math.min(kinds.length, PER_ROW) * ITEM + PADDING;
  const height = Math.ceil(kinds.length / PER_ROW) * ITEM + PADDING;
  const average = (axis) => members.reduce((sum, { position }) => sum + position[axis], 0) / members.length * zoom;
  const x = average("x");
  let y = average("y");
  const pin = pins.find((position) => Math.abs(position.x * zoom - x) < width / 2 + PIN_WIDTH && y - height / 2 < position.y * zoom + PIN_BELOW && y + height / 2 > position.y * zoom - PIN_ABOVE);
  if (pin) y = y >= pin.y * zoom ? pin.y * zoom + PIN_BELOW + height / 2 : pin.y * zoom - PIN_ABOVE - height / 2;
  return { members, kinds, x, y, width, height };
}

const touch = (a, b) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2;

// Joins trays that touch until none do. Sorted by their left side, a tray only meets the ones right after it.
function joinTouching(trays, trayOf) {
  for (let joined = true; joined;) {
    joined = false;
    trays.sort((a, b) => a.x - a.width / 2 - (b.x - b.width / 2));
    const used = new Set();
    const next = [];
    trays.forEach((tray, index) => {
      if (used.has(index)) return;
      for (let other = index + 1; other < trays.length && trays[other].x - trays[other].width / 2 < tray.x + tray.width / 2; other += 1) {
        if (used.has(other) || !touch(tray, trays[other])) continue;
        used.add(other);
        joined = true;
        return next.push(trayOf([...tray.members, ...trays[other].members]));
      }
      next.push(tray);
    });
    trays = next;
  }
  return trays;
}

// The loot of random encounters. Items that would overlap share one tray, and trays stay clear of the encounter pins.
export class EncounterLootLayer extends MapMarkerLayer {
  constructor(element, mapSize, { getPins, ...options }) {
    super(element, mapSize, { ...options, clusterBelowZoom: Infinity });
    this.getPins = getPins;
  }

  displayMode(zoom) { return zoom < LOOT_SPOT_ZOOM ? "hidden" : "trays"; }

  displayMarkers(markers) {
    if (this.displayMode(this.zoom) === "hidden") return [];
    const pins = this.getPins().sort((a, b) => a.x - b.x);
    const xs = pins.map(({ x }) => x);
    const reach = 100 / this.zoom;
    const near = (members) => {
      const { x } = members[0].position;
      const start = xs.findIndex((value) => value > x - reach);
      const end = xs.findIndex((value) => value > x + reach);
      return start < 0 ? [] : pins.slice(start, end < 0 ? undefined : end);
    };
    const trayOf = (members) => trayFor(members, this.zoom, near(members));
    // The loot of one encounter comes together first. After that, trays of neighbours that still touch share one too.
    const byEncounter = new Map();
    markers.forEach((marker) => byEncounter.set(marker.encounters[0], [...(byEncounter.get(marker.encounters[0]) ?? []), marker]));
    const trays = [...byEncounter.values()].flatMap((members) => joinTouching(members.map((marker) => trayOf([marker])), trayOf));
    return joinTouching(trays, trayOf).map((tray) => this.markerFor(tray));
  }

  // A tray opens like a pin. With several items it lists them.
  markerFor({ members, kinds, x, y }) {
    const position = { x: x / this.zoom, y: y / this.zoom };
    if (members.length === 1) return { ...members[0], position, members, kinds };
    const xs = members.map((marker) => marker.position.x);
    const ys = members.map((marker) => marker.position.y);
    return {
      id: `encounter-loot-tray-${members.map(({ id }) => id).sort().join("-")}`,
      type: "loot_cluster",
      title: `${members.length} pickups here`,
      items: kinds.map((same) => ({ title: same[0].title, count: same.length })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)),
      encounters: [...new Set(members.map((marker) => marker.encounters[0]))],
      position,
      bounds: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) },
      clusterCount: members.length,
      members,
      kinds,
    };
  }

  select(markerId) {
    this.selectedId = markerId ?? null;
    this.element.querySelectorAll(".map-marker").forEach((element) => element.classList.toggle("map-marker--selected", this.isSelected(element.lootMembers, element.dataset.markerId)));
  }

  isSelected(members, id) { return this.selectedId !== null && (id === this.selectedId || members.some((member) => member.id === this.selectedId)); }

  createMarker(marker) {
    const element = super.createMarker(marker);
    element.lootMembers = marker.members;
    element.classList.add("map-marker--loot-tray");
    element.classList.toggle("map-marker--selected", this.isSelected(marker.members, marker.id));
    element.style.setProperty("--columns", String(Math.min(marker.kinds.length, PER_ROW)));
    element.title = marker.kinds.map((same) => (same.length > 1 ? `${same[0].title} ×${same.length}` : same[0].title)).join("\n");
    element.setAttribute("aria-label", `Loot: ${element.title.replaceAll("\n", ", ")}`);
    element.innerHTML = marker.kinds.map((same) => `<span class="loot-tray__item">${this.renderIcon(same[0])}${same.length > 1 ? `<b class="loot-stack-icon__count">${same.length}</b>` : ""}</span>`).join("");
    return element;
  }
}

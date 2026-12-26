import { craftableRecipesForItems } from "../data/games/days-gone/crafting-recipes.js";
import { hasLegendRow, herbFor, legendNameFor } from "../data/games/days-gone/loot-legend.js";
import { byMission } from "../data/games/days-gone/missions.js";
import { playerNote } from "../data/games/days-gone/loot-rules.js";

// Screen pixels drawn beyond the viewport, and how much of that must remain before redrawing.
const VIEW_BUFFER = 240;
const VIEW_MARGIN = 120;
// Regroup once the zoom has changed by about this share (0.15 is roughly 16%).
const RELAYOUT_ZOOM_STEP = 0.15;
// Screen pixels. Groups are wide when zoomed out and tighten until only pins that would overlap share one.
const WIDE_GROUP = { zoom: 0.2, size: 76 };
const TIGHT_GROUP = { zoom: 1.5, size: 44 };
// Two circles, or a circle and a loot pin, stay at least this far apart.
const GROUP_DISTANCE = 42;
// Pins closer than this in map units share one spot. No zoom pulls them apart.
const SAME_SPOT = 3;
// A camp, horde or other place this close to a circle or to another place joins it instead of covering it.
const PLACE_DISTANCE = 29;

// Loot, collectibles and random encounters form the groups. Places keep their own pin where there is room for it.
const isGroupable = (marker) => marker.inaccessible !== true && (hasLegendRow(marker) || marker.type === "random_encounter" || Boolean(marker.mission));

function groupSizeAt(zoom) {
  const share = Math.log(zoom / WIDE_GROUP.zoom) / Math.log(TIGHT_GROUP.zoom / WIDE_GROUP.zoom);
  return WIDE_GROUP.size + (TIGHT_GROUP.size - WIDE_GROUP.size) * Math.min(1, Math.max(0, share));
}

// Finds the group that a new one would overlap, without comparing every pair.
class GroupGrid {
  constructor(zoom) {
    this.reach = GROUP_DISTANCE / zoom;
    this.placeReach = PLACE_DISTANCE / zoom;
    this.cells = new Map();
  }
  add(group) {
    const key = this.key(group.x, group.y);
    if (!this.cells.has(key)) this.cells.set(key, []);
    this.cells.get(key).push(group);
  }
  key(x, y) { return `${Math.floor(x / this.reach)},${Math.floor(y / this.reach)}`; }
  overlapping({ x, y, place }) {
    let best;
    let bestDistance = Infinity;
    for (let row = -1; row <= 1; row += 1) for (let column = -1; column <= 1; column += 1) {
      for (const group of this.cells.get(this.key(x + column * this.reach, y + row * this.reach)) ?? []) {
        const distance = Math.hypot(group.x - x, group.y - y);
        if (distance < bestDistance && distance < (place || group.place ? this.placeReach : this.reach)) { best = group; bestDistance = distance; }
      }
    }
    return best;
  }
}

function groupOf(members) {
  const total = members.reduce((sum, { position }) => ({ x: sum.x + position.x, y: sum.y + position.y }), { x: 0, y: 0 });
  return { members, x: total.x / members.length, y: total.y / members.length };
}

export class MapMarkerLayer {
  constructor(element, mapSize, { renderIcon, onMarkerPointerDown, onMarkerClick, clusterBelowZoom, keepGroups = false, combineMatchingBelowZoom, combineMatchingRadius = 34 } = {}) {
    this.element = element;
    this.mapSize = mapSize;
    this.renderIcon = renderIcon;
    this.onMarkerPointerDown = onMarkerPointerDown;
    this.onMarkerClick = onMarkerClick;
    this.clusterBelowZoom = clusterBelowZoom;
    // Groups pins that would overlap at every zoom, for maps where several pins share one spot.
    this.keepGroups = keepGroups;
    this.combineMatchingBelowZoom = combineMatchingBelowZoom;
    this.combineMatchingRadius = combineMatchingRadius;
    this.zoom = 1;
    this.layoutZoom = 1;
    this.viewBounds = null;
    this.renderedBounds = null;
    this.laidOutMarkers = [];
    this.selectedId = null;
  }

  render(markers) {
    this.markers = markers;
    this.layoutZoom = this.zoom;
    this.laidOutMarkers = this.displayMarkers(markers);
    this.renderVisible();
  }

  // Draws the current layout near the screen without regrouping the markers.
  renderVisible() {
    this.renderedBounds = this.viewBounds;
    this.element.replaceChildren(...this.visibleMarkers(this.laidOutMarkers).map((marker) => this.createMarker(marker)));
  }

  setZoom(zoom) {
    const zoomChanged = Math.abs(zoom - this.zoom) > 0.001;
    if (!zoomChanged) return false;
    const previousZoom = this.zoom;
    this.zoom = zoom;
    this.element.style.setProperty("--map-marker-scale", String(1 / zoom));
    const shouldRelayout = Math.abs(Math.log(zoom / this.layoutZoom)) > RELAYOUT_ZOOM_STEP || this.displayMode(zoom) !== this.displayMode(previousZoom);
    if (!shouldRelayout || !this.markers?.length) return false;
    this.render(this.markers);
    return true;
  }

  isClustering(zoom) {
    return this.keepGroups || (Number.isFinite(this.clusterBelowZoom) && zoom < this.clusterBelowZoom);
  }

  isCombiningMatching(zoom) {
    return !this.isClustering(zoom)
      && Number.isFinite(this.combineMatchingBelowZoom)
      && zoom < this.combineMatchingBelowZoom;
  }

  displayMode(zoom) {
    if (this.isClustering(zoom)) return "area-clusters";
    if (this.isCombiningMatching(zoom)) return "matching-stacks";
    return "individual-markers";
  }

  setClusterBelowZoom(zoom) {
    this.clusterBelowZoom = zoom;
    if (this.markers) this.render(this.markers);
  }

  setView({ x, y, zoom }, { width, height }) {
    const boundsWithPadding = (pixels) => ({
      left: (-x - pixels) / zoom, right: (width - x + pixels) / zoom,
      top: (-y - pixels) / zoom, bottom: (height - y + pixels) / zoom,
    });
    this.viewBounds = boundsWithPadding(VIEW_BUFFER);
    if (this.setZoom(zoom) || !this.markers?.length) return;
    const needed = boundsWithPadding(VIEW_MARGIN);
    const drawn = this.renderedBounds;
    if (drawn && needed.left >= drawn.left && needed.right <= drawn.right && needed.top >= drawn.top && needed.bottom <= drawn.bottom) return;
    if (this.isClustering(this.zoom)) this.renderVisible();
    else this.render(this.markers);
  }

  displayMarkers(markers) {
    if (this.isClustering(this.zoom)) return this.groupMarkers(markers);
    const visible = this.visibleMarkers(markers);
    if (!this.isCombiningMatching(this.zoom)) return visible;
    const inaccessible = visible.filter((marker) => marker.inaccessible === true);
    return [...this.combineMatchingMarkers(visible.filter((marker) => marker.inaccessible !== true)), ...inaccessible];
  }

  visibleMarkers(markers) {
    if (!this.viewBounds) return markers;
    const { left, right, top, bottom } = this.viewBounds;
    return markers.filter(({ position }) => position.x >= left && position.x <= right && position.y >= top && position.y <= bottom);
  }

  // Every marker ends up in exactly one group, and each group sits at the middle of its own pins.
  // The selected pin stays out, so that it is always visible.
  groupMarkers(markers) {
    const cellSize = groupSizeAt(this.zoom) / this.zoom;
    const cells = new Map();
    const places = [];
    let selected;
    markers.forEach((marker) => {
      if (marker.id === this.selectedId) return selected = marker;
      if (!isGroupable(marker)) return places.push(marker);
      const key = `${Math.floor(marker.position.x / cellSize)},${Math.floor(marker.position.y / cellSize)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(marker);
    });
    let groups = [...cells.values()].map(groupOf);
    places.forEach((marker) => groups.push(Object.assign(groupOf([marker]), { place: true })));
    // Joins neighbours that would overlap. Joining moves the middle, so it repeats until nothing changes.
    for (let count = Infinity; groups.length < count;) {
      count = groups.length;
      const grid = new GroupGrid(this.zoom);
      groups.sort((a, b) => b.members.length - a.members.length).forEach((group) => {
        const near = grid.overlapping(group);
        if (near) near.joined.push(...group.members);
        else grid.add(Object.assign(group, { joined: [] }));
      });
      groups = groups.filter(({ joined }) => joined).map((group) => (group.joined.length ? groupOf([...group.members, ...group.joined]) : Object.assign(group, { joined: undefined })));
    }
    const drawn = groups.map((group) => (group.members.length === 1 ? group.members[0] : this.clusterFor(group)));
    return selected ? [...drawn, selected] : drawn;
  }

  // The first zoom from here on where the marker has its own pin instead of sitting in a group.
  zoomForOwnPin(target, zoom) {
    const { x, y } = target.position;
    const { zoom: currentZoom, selectedId } = this;
    this.selectedId = null;
    const reach = 400 / zoom;
    const near = (this.markers ?? []).filter(({ position }) => Math.abs(position.x - x) < reach && Math.abs(position.y - y) < reach);
    const standsAlone = (nextZoom) => { this.zoom = nextZoom; return this.groupMarkers(near).includes(target); };
    let next = zoom;
    // The drawn groups can be from a slightly lower zoom, so that one has to work too.
    while (next < this.clusterBelowZoom && !(standsAlone(next) && standsAlone(next * (1 - RELAYOUT_ZOOM_STEP)))) next *= 1.2;
    this.zoom = currentZoom;
    this.selectedId = selectedId;
    return next;
  }

  clusterFor({ members, x, y }) {
    const countNames = (entries, nameFor = legendNameFor) => Object.entries(entries.reduce((counts, marker) => {
      const name = nameFor(marker);
      counts[name] = (counts[name] ?? 0) + (Number(marker.quantity) || 1);
      return counts;
    }, {}))
      .sort(([firstTitle, firstCount], [secondTitle, secondCount]) => secondCount - firstCount || firstTitle.localeCompare(secondTitle))
      .map(([title, count]) => ({ title, count }));
    const pickups = members.filter(hasLegendRow);
    const randomEncounters = members.filter((marker) => marker.type === "random_encounter").length;
    const xs = members.map(({ position }) => position.x);
    const ys = members.map(({ position }) => position.y);
    const isSameItem = this.keepGroups && members.every((marker) => marker.title === members[0].title && hasLegendRow(marker) && !marker.change);
    return {
      id: `loot-cluster-${members.map((marker) => marker.id).sort().join("-")}`,
      title: `${members.length} pins here`,
      items: countNames(pickups),
      places: countNames(members.filter((marker) => !hasLegendRow(marker) && marker.type !== "random_encounter"), ({ type }) => type),
      craftable: craftableRecipesForItems(pickups.map((marker) => ({ title: herbFor(marker)?.kind.resource ?? marker.title, count: Number(marker.quantity) || 1 }))).map(({ name }) => name),
      randomEncounters,
      position: { x, y },
      bounds: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) },
      type: "loot_cluster",
      clusterCount: members.length,
      members,
      ...(isSameItem && { sameItem: members[0].title }),
      ...(members[0].mission && { missions: byMission(members) }),
      ...(members[0].art && { names: members.map(({ title }) => title) }),
      sameSpot: this.keepGroups && Math.max(...xs) - Math.min(...xs) < SAME_SPOT && Math.max(...ys) - Math.min(...ys) < SAME_SPOT,
    };
  }

  combineMatchingMarkers(markers) {
    const stacks = markers.filter((marker) => marker.type !== "loot_item");
    const radiusInMapUnits = this.combineMatchingRadius / this.zoom;
    this.nearbyGroups(markers.filter((marker) => marker.type === "loot_item"), radiusInMapUnits, (seed, candidate) => seed.title === candidate.title).forEach((members) => {
      const seed = members[0];
      if (members.length === 1) {
        stacks.push(seed);
        return;
      }

      const position = members.reduce((total, marker) => ({
        x: total.x + marker.position.x / members.length,
        y: total.y + marker.position.y / members.length,
      }), { x: 0, y: 0 });
      stacks.push({
        id: `loot-stack-${members.map((marker) => marker.id).sort().join("-")}`,
        title: seed.title,
        note: `${members.length} nearby ${seed.title} pickups`,
        position,
        type: "loot_stack",
        stackCount: members.length,
      });
    });

    return stacks;
  }

  nearbyGroups(markers, radius, matches) {
    const radiusSquared = radius * radius;
    const cellKey = (marker) => `${Math.floor(marker.position.x / radius)},${Math.floor(marker.position.y / radius)}`;
    const cells = new Map();
    markers.forEach((marker) => {
      const key = cellKey(marker);
      if (!cells.has(key)) cells.set(key, new Set());
      cells.get(key).add(marker);
    });
    const pending = new Set(markers);
    const remove = (marker) => {
      pending.delete(marker);
      cells.get(cellKey(marker))?.delete(marker);
    };
    const groups = [];
    while (pending.size) {
      const seed = pending.values().next().value;
      const members = [seed];
      const queue = [seed];
      remove(seed);
      while (queue.length) {
        const current = queue.shift();
        const x = Math.floor(current.position.x / radius);
        const y = Math.floor(current.position.y / radius);
        for (let row = y - 1; row <= y + 1; row += 1) for (let column = x - 1; column <= x + 1; column += 1) {
          for (const candidate of [...(cells.get(`${column},${row}`) ?? [])]) {
            const xDistance = candidate.position.x - current.position.x;
            const yDistance = candidate.position.y - current.position.y;
            if (!matches(seed, candidate) || xDistance * xDistance + yDistance * yDistance > radiusSquared) continue;
            remove(candidate);
            members.push(candidate);
            queue.push(candidate);
          }
        }
      }
      groups.push(members);
    }
    return groups;
  }

  select(markerId) {
    this.selectedId = markerId ?? null;
    this.element.querySelectorAll(".map-marker--selected").forEach((element) => element.classList.remove("map-marker--selected"));
    if (this.selectedId === null) return;
    // Takes a pin that was counted in a group back out of it.
    if (this.isClustering(this.zoom) && !this.laidOutMarkers.some(({ id }) => id === this.selectedId) && this.markers?.some(({ id }) => id === this.selectedId)) this.render(this.markers);
    this.element.querySelector(`[data-marker-id="${CSS.escape(this.selectedId)}"]`)?.classList.add("map-marker--selected");
  }

  createMarker(marker) {
    const element = document.createElement("span");
    element.className = "map-marker";
    if (marker.id === this.selectedId) element.classList.add("map-marker--selected");
    element.style.left = `${(marker.position.x / this.mapSize.width) * 100}%`;
    element.style.top = `${(marker.position.y / this.mapSize.height) * 100}%`;
    element.title = [
      marker.title,
      marker.grid && marker.grid !== "Manual" && `Grid ${marker.grid}`,
      marker.category !== "Manual placement" && marker.category,
      playerNote(marker),
    ].filter(Boolean).join("\n");
    element.setAttribute("aria-label", marker.title);
    element.dataset.markerId = marker.id;
    if (marker.type === "loot_cluster") element.classList.add(marker.sameItem ? "map-marker--stack" : "map-marker--cluster");
    if (marker.type === "loot_stack") element.classList.add("map-marker--stack");
    if (this.renderIcon) element.innerHTML = this.renderIcon(marker);
    if (this.onMarkerPointerDown) {
      element.classList.add("map-marker--editable");
      element.addEventListener("pointerdown", (event) => {
        element.setPointerCapture?.(event.pointerId);
        this.onMarkerPointerDown(marker, event);
      });
    }
    if (this.onMarkerClick) {
      element.classList.add("map-marker--interactive");
      element.tabIndex = 0;
      element.addEventListener("pointerdown", (event) => event.stopPropagation());
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        this.onMarkerClick(marker, event);
      });
      element.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        this.onMarkerClick(marker, event);
      });
    }
    return element;
  }
}

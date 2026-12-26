import { APP_CONFIG } from "./core/config.js";
import { daysGoneMap } from "./data/games/days-gone/map.js";
import { canonicalLootItemName, LOOT_ITEM_NAMES, renderLootItemIcon } from "./data/games/days-gone/loot-item-icons.js";
import { isOneTimeSpawn } from "./data/games/days-gone/loot-rules.js";
import { renderDaysGoneMarkerIcon } from "./data/games/days-gone/marker-icons.js";
import { regionForPosition } from "./data/games/days-gone/regions.js";
import { loadRouteQueue } from "./data/games/days-gone/route-objectives.js";
import { MapEngine } from "./map/MapEngine.js";
import { MapMarkerLayer } from "./map/MapMarkerLayer.js";
import { MapMarkerOverrides } from "./map/MapMarkerOverrides.js";
import { MapMarkerStore } from "./map/MapMarkerStore.js";
import { MapLineStore } from "./map/MapLineStore.js";
import { MapLineLayer } from "./map/MapLineLayer.js";
import { bindControls } from "./ui/Controls.js";
import { MarkerEditor } from "./ui/MarkerEditor.js";
import { MapLocationEditor } from "./ui/MapLocationEditor.js";
import { MapLineEditor } from "./ui/MapLineEditor.js";

const coordinateReadout = document.querySelector("#coordinate-readout");
const emptyState = document.querySelector("#map-empty-state");
const editorPanel = document.querySelector("#editor-panel");
const editorToggle = document.querySelector("#editor-toggle");
const lootEditorPanel = document.querySelector("#loot-editor-panel");
const lootEditorToggle = document.querySelector("#loot-editor-toggle");
const locationEditorPanel = document.querySelector("#location-editor-panel");
const locationEditorToggle = document.querySelector("#location-editor-toggle");
const lineEditorPanel = document.querySelector("#line-editor-panel");
const lineEditorToggle = document.querySelector("#line-editor-toggle");
const addHotbar = document.querySelector("#add-hotbar");
const saveMapButton = document.querySelector("#save-map");
const restoreMapButton = document.querySelector("#restore-map");
const restoreMapFile = document.querySelector("#restore-map-file");
const undoDeleteButton = document.querySelector("#undo-delete");
const publishMapButton = document.querySelector("#publish-map");
const newsEditorToggle = document.querySelector("#news-editor-toggle");
const newsEditorPanel = document.querySelector("#news-editor-panel");
const newsEditor = {
  close: document.querySelector("#news-editor-close"), title: document.querySelector("#news-editor-title"), date: document.querySelector("#news-editor-date"),
  body: document.querySelector("#news-editor-body"), status: document.querySelector("#news-editor-status"), publish: document.querySelector("#publish-news"),
  statusDate: document.querySelector("#region-status-date"), regionInputs: [...document.querySelectorAll("[data-region-status]")],
  regionStatus: document.querySelector("#region-status-editor-status"), publishRegions: document.querySelector("#publish-region-status"),
};
const saveState = document.querySelector("#save-state");
const lootOnlyToggle = document.querySelector("#loot-only-toggle");
const lootEditor = {
  item: document.querySelector("#loot-editor-item"),
  location: document.querySelector("#loot-editor-location"),
  x: document.querySelector("#loot-editor-x"),
  y: document.querySelector("#loot-editor-y"),
  quantity: document.querySelector("#loot-editor-quantity"),
  quantityValue: document.querySelector("#loot-editor-quantity-value"),
  notes: document.querySelector("#loot-editor-notes"),
  photos: document.querySelector("#loot-editor-photos"),
  upload: document.querySelector("#loot-editor-photo-upload"),
  region: document.querySelector("#loot-editor-region"),
  oneTime: document.querySelector("#loot-editor-one-time"),
  inaccessible: document.querySelector("#loot-editor-inaccessible"),
  save: document.querySelector("#save-loot-position"),
  reset: document.querySelector("#reset-loot-position"),
  export: document.querySelector("#export-loot-markers"),
  count: document.querySelector("#loot-marker-count"),
  type: document.querySelector("#manual-loot-type"),
  manualLocation: document.querySelector("#manual-loot-location"),
  place: document.querySelector("#place-manual-loot"),
  cancel: document.querySelector("#cancel-manual-loot"),
  delete: document.querySelector("#delete-loot-item"),
};
let markerEditor;
let mapLocationEditor;
let mapLineEditor;
let lootStore;
let selectedLootId;
let placingManualLoot = false;
let selectedToolboxToolId;
let showUnreviewed = localStorage.getItem("days-gone-show-unreviewed-v1") === "true";
let lootOnly = true;
const EDITOR_CLUSTER_SPLIT_ZOOM = 1;
const deletedRecords = [];
const engine = new MapEngine({
  viewport: document.querySelector("#map-viewport"),
  canvas: document.querySelector("#map-canvas"),
  map: daysGoneMap,
  cameraConfig: APP_CONFIG.camera,
  onPointerMove: ({ x, y }) => {
    coordinateReadout.value = `X ${Math.round(x)} · Y ${Math.round(y)}`;
  },
  onMapClick: (position) => {
    if (mapLineEditor?.place(position)) return;
    if (placingManualLoot) placeManualLoot(position);
    else if (!locationEditorPanel.hidden && mapLocationEditor?.place(position)) return;
    else if (!editorPanel.hidden) markerEditor?.place(position);
  },
  onBackgroundLoad: () => {
    emptyState.classList.add("is-hidden");
    document.querySelector("#map-status").textContent = "Background loaded";
  },
});

const markerStore = new MapMarkerStore("days-gone-route-markers-v1");
const mapLocationStore = new MapMarkerStore("days-gone-map-locations-v1");
const mapLineStore = new MapLineStore("days-gone-map-lines-v1");
daysGoneMap.coordinateMigrations?.forEach((migration) => {
  markerStore.migratePositions({ ...migration, toSize: daysGoneMap.size });
});
const markerLayer = new MapMarkerLayer(engine.layers.get("entities"), daysGoneMap.size, {
  renderIcon: renderDaysGoneMarkerIcon,
  onMarkerPointerDown: moveCollectibleMarker,
  clusterBelowZoom: EDITOR_CLUSTER_SPLIT_ZOOM,
});
const mapLocationLayer = new MapMarkerLayer(engine.layers.get("regions"), daysGoneMap.size, {
  renderIcon: renderDaysGoneMarkerIcon,
  onMarkerPointerDown: moveMapLocationMarker,
  clusterBelowZoom: EDITOR_CLUSTER_SPLIT_ZOOM,
});
const lootLayer = new MapMarkerLayer(engine.layers.get("annotations"), daysGoneMap.size, {
  renderIcon: renderDaysGoneMarkerIcon,
  onMarkerPointerDown: moveLootMarker,
  clusterBelowZoom: EDITOR_CLUSTER_SPLIT_ZOOM,
  combineMatchingBelowZoom: APP_CONFIG.camera.maxZoom,
  combineMatchingRadius: 34,
});
const mapLineLayer = new MapLineLayer(engine.layers.get("map-lines"), daysGoneMap.size, {
  onLineClick: (line) => { mapLineEditor?.select(line); toggleLineEditor(true); },
  onPointPointerDown: (line, index, event) => mapLineEditor?.movePoint(line, index, event),
});
engine.layers.setVisibility("entities", !lootOnly);
// Map locations are editing aids, so keep camps, checkpoints, and their
// fast-travel arrivals available while the editor is in its loot-only view.
engine.layers.setVisibility("regions", true);
engine.onCameraChange = (camera) => {
  const viewport = engine.getViewportSize();
  markerLayer.setView(camera, viewport);
  mapLocationLayer.setView(camera, viewport);
  lootLayer.setView(camera, viewport);
  placeLinkedSpot(camera);
};
markerStore.subscribe((markers) => markerLayer.render(markers));
markerStore.subscribe(() => markAutoSaved());
markerLayer.render(markerStore.getAll());
mapLocationStore.subscribe((markers) => mapLocationLayer.render(markers));
mapLocationStore.subscribe(() => markAutoSaved());
mapLocationLayer.render(mapLocationStore.getAll());
mapLineLayer.render(mapLineStore.getAll());
initializeLootMarkers();
lootEditor.type.replaceChildren(...LOOT_ITEM_NAMES.map((name) => new Option(name, name)));
const MAP_REGIONS = ["Cascades", "Belknap", "Lost Lake", "Iron Butte", "Crater Lake", "Highway 97"];
lootEditor.region.replaceChildren(...MAP_REGIONS.map((region) => new Option(region, region)));
document.querySelector("#marker-icon").replaceChildren(...[
  ["auto", "Automatic"], ["plant", "Plant"], ["mushroom", "Mushroom"], ["collectibles", "Collectible"],
  ["injector", "Injector"], ["horde", "Horde"], ["camp", "Camp"], ["ambush", "Ambush"],
  ["ipca", "IPCA"], ["infestation", "Infestation"], ["cairn", "Cairn"],
].map(([value, label]) => new Option(label, value)));
const TOOLBOX_GROUPS = ["All", "Loot", "Explosives", "Collectibles", "Melee", "Firearms"];
const COLLECTIBLE_TOOLS = new Set(["Collectible Plant", "Cedar Sapling", "Mushroom", "Cairn"]);
const MELEE_TOOLS = new Set(["2x4", "Hatchet", "Machete", "Pipe", "Baseball Bat", "Fire Axe", "Ripper Axe", "Superior Axe", "Sledgehammer", "Pickaxe"]);
const FIREARM_TOOLS = new Set([".22 Repeater", "M40", "SAF", "Sawed Off", "US556", "Growler Minigun"]);
const EXPLOSIVE_TOOLS = new Set(["Attractor", "Attractor Bomb", "Flashbang", "Grenade", "Molotov", "Pipe Bomb", "Prox Mine", "Prox Bomb", "Remote Bomb", "Smoke Bomb"]);
const TOOLBOX_ITEMS = LOOT_ITEM_NAMES.flatMap((title) => title === "Scrap"
  ? [
      { id: "scrap-respawnable", title, label: "Scrap", oneTimeSpawn: false },
      { id: "scrap-one-time", title, label: "Scrap 1×", oneTimeSpawn: true },
    ]
  : [{ id: title.toLocaleLowerCase().replaceAll(/[^a-z0-9]+/g, "-"), title, label: title, oneTimeSpawn: isOneTimeSpawn({ title }) }]);
let toolboxGroup = "All";
let toolboxQuery = "";
let toolboxSort = localStorage.getItem("days-gone-toolbox-sort-v1") ?? "count";

function toolboxGroupFor(item) {
  if (COLLECTIBLE_TOOLS.has(item)) return "Collectibles";
  if (MELEE_TOOLS.has(item)) return "Melee";
  if (FIREARM_TOOLS.has(item)) return "Firearms";
  if (EXPLOSIVE_TOOLS.has(item)) return "Explosives";
  return "Loot";
}

function toolboxItemCounts() {
  return lootStore?.getAll().reduce((counts, marker) => {
    const title = canonicalLootItemName(marker.title);
    counts.set(title, (counts.get(title) ?? 0) + (Number(marker.quantity) || 1));
    return counts;
  }, new Map()) ?? new Map();
}

function renderToolbox(focusSearch = false) {
  const search = document.createElement("input");
  search.className = "add-hotbar__search";
  search.type = "search";
  search.placeholder = "Search items…";
  search.value = toolboxQuery;
  search.addEventListener("input", () => {
    toolboxQuery = search.value;
    renderToolbox(true);
  });

  const filters = document.createElement("div");
  filters.className = "add-hotbar__filters";
  TOOLBOX_GROUPS.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "add-hotbar__filter";
    button.textContent = group;
    button.classList.toggle("is-active", group === toolboxGroup);
    button.addEventListener("click", () => {
      toolboxGroup = group;
      renderToolbox();
    });
    filters.append(button);
  });

  const grid = document.createElement("div");
  grid.className = "add-hotbar__grid";
  const counts = toolboxItemCounts();
  TOOLBOX_ITEMS.filter((tool) => {
    const matchesGroup = toolboxGroup === "All" || toolboxGroupFor(tool.title) === toolboxGroup;
    return matchesGroup && tool.label.toLocaleLowerCase().includes(toolboxQuery.trim().toLocaleLowerCase());
  }).sort((first, second) => toolboxSort === "count"
    ? (counts.get(second.title) ?? 0) - (counts.get(first.title) ?? 0) || first.label.localeCompare(second.label)
    : first.label.localeCompare(second.label)).forEach((tool) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "add-hotbar__slot";
    button.title = `Add ${tool.oneTimeSpawn ? "one-time " : "respawnable "}${tool.title}`;
    button.setAttribute("aria-label", `Add ${tool.oneTimeSpawn ? "one-time " : "respawnable "}${tool.title}`);
    button.dataset.tool = tool.id;
    button.innerHTML = `${renderLootItemIcon(tool.title)}<span>${tool.label}</span>`;
    button.addEventListener("click", () => {
      lootEditor.type.value = tool.title;
      selectedToolboxToolId = tool.id;
      startManualPlacement(tool.oneTimeSpawn);
    });
    grid.append(button);
  });

  const heading = document.createElement("div");
  heading.className = "add-hotbar__heading";
  const title = document.createElement("span");
  title.textContent = "Toolbox";
  const reviewToggle = document.createElement("button");
  reviewToggle.type = "button";
  reviewToggle.className = "add-hotbar__review";
  reviewToggle.textContent = showUnreviewed ? "Show all" : "Review only";
  reviewToggle.title = "Toggle unreviewed spreadsheet loot";
  reviewToggle.addEventListener("click", () => {
    showUnreviewed = !showUnreviewed;
    localStorage.setItem("days-gone-show-unreviewed-v1", String(showUnreviewed));
    renderLootMarkers();
    renderToolbox();
  });
  const sortToggle = document.createElement("button");
  sortToggle.type = "button";
  sortToggle.className = "add-hotbar__review";
  sortToggle.textContent = toolboxSort === "count" ? "Most spawns" : "A–Z";
  sortToggle.title = "Toggle toolbox sorting";
  sortToggle.addEventListener("click", () => {
    toolboxSort = toolboxSort === "count" ? "name" : "count";
    localStorage.setItem("days-gone-toolbox-sort-v1", toolboxSort);
    renderToolbox();
  });
  heading.append(title, reviewToggle, sortToggle);
  addHotbar.replaceChildren(heading, search, filters, grid);
  if (focusSearch) {
    search.focus();
    search.setSelectionRange(search.value.length, search.value.length);
  }
}

renderToolbox();

function moveCollectibleMarker(marker, event) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  if (marker.type === "loot_cluster" || marker.type === "loot_stack") {
    engine.camera.zoomAt(APP_CONFIG.camera.zoomStep, engine.toViewportPoint(event));
    engine.render();
    return;
  }

  const start = { x: event.clientX, y: event.clientY };
  let moved = false;
  const move = (moveEvent) => {
    moved ||= Math.abs(moveEvent.clientX - start.x) > 3 || Math.abs(moveEvent.clientY - start.y) > 3;
    if (!moved) return;
    const position = positionForMarkerDrag(marker, start, moveEvent);
    markerStore.update(marker.id, { position });
  };
  const finish = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    if (moved) document.querySelector("#map-status").textContent = `${marker.title} moved`;
    else {
      markerEditor?.edit(marker.id);
      toggleEditor(true);
    }
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish, { once: true });
}

function moveMapLocationMarker(marker, event) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  const startPosition = { x: event.clientX, y: event.clientY };
  let moved = false;
  const move = (moveEvent) => {
    if (Math.hypot(moveEvent.clientX - startPosition.x, moveEvent.clientY - startPosition.y) > 4) moved = true;
    if (moved) mapLocationStore.update(marker.id, { position: positionForMarkerDrag(marker, startPosition, moveEvent) });
  };
  const end = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    if (moved) {
      followRegion(mapLocationStore, marker);
      document.querySelector("#map-status").textContent = `${marker.title} moved`;
    } else {
      mapLocationEditor?.edit(marker);
      mapLocationLayer.select(marker.id);
      toggleLocationEditor(true);
    }
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end, { once: true });
}

// A pin that was dragged into another region gets that region. Otherwise it keeps the one it has.
function followRegion(store, { id, position: start }) {
  const { position } = store.getAll().find((marker) => marker.id === id);
  const region = regionForPosition(position);
  if (region !== regionForPosition(start)) store.update(id, { region });
}

// Moves the pin by the pointer's travel, so grabbing it off-centre does not make it jump.
function positionForMarkerDrag(marker, start, event) {
  const { zoom } = engine.camera.getState();
  return engine.coordinates.clamp({
    x: marker.position.x + (event.clientX - start.x) / zoom,
    y: marker.position.y + (event.clientY - start.y) / zoom,
  });
}

function moveLootMarker(marker, event) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  if (marker.type === "loot_cluster" || marker.type === "loot_stack") {
    engine.camera.zoomAt(APP_CONFIG.camera.zoomStep, engine.toViewportPoint(event));
    engine.render();
    return;
  }

  const start = { x: event.clientX, y: event.clientY };
  let moved = false;
  const move = (moveEvent) => {
    moved ||= Math.abs(moveEvent.clientX - start.x) > 3 || Math.abs(moveEvent.clientY - start.y) > 3;
    if (!moved) return;
    const position = positionForMarkerDrag(marker, start, moveEvent);
    lootStore.move(marker.id, position);
  };
  const finish = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", finish);
    if (moved) {
      followRegion(lootStore, marker);
      document.querySelector("#map-status").textContent = `${marker.title} moved`;
    } else selectLootMarker(marker.id);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", finish, { once: true });
}

// The version of published-map.json this editor started from. The server refuses a publish over a newer one.
let loadedVersion;

async function initializeLootMarkers() {
  try {
    const response = await fetch(new URL("../assets/games/days-gone/published-map.json", import.meta.url), { cache: "no-store" });
    if (!response.ok) throw new Error("Clean loot baseline could not be loaded.");
    const snapshot = await response.json();
    loadedVersion = snapshot.generatedAt;
    const history = await fetch(new URL("./data/games/days-gone/replaced-values.json", import.meta.url), { cache: "no-store" }).then((result) => result.json());
    const markers = (Array.isArray(snapshot.allLootMarkers)
      ? snapshot.allLootMarkers
      : snapshot.publishedLootMarkers)?.map((marker) => ({ ...marker, title: canonicalLootItemName(marker.title) }));
    if (!Array.isArray(markers)) throw new Error("Clean loot baseline is invalid.");
    // A browser without saved locations or lines starts from the copy on disk instead of empty.
    markerStore.seed(snapshot.routeMarkers);
    const fromDisk = mapLocationStore.syncWithDisk(snapshot.mapLocations, history.locations);
    mapLineStore.seed(snapshot.mapLines);
    mapLineLayer.render(mapLineStore.getAll());
    saveState.textContent = "Autosave on";
    lootStore = new MapMarkerOverrides("days-gone-loot-item-overrides-v2", markers, { replaced: history.loot, removed: history.removedLoot });
    lootStore.subscribe((markers, change) => {
      renderLootMarkers();
      if (change !== "move") renderToolbox();
      markAutoSaved();
      if (selectedLootId) {
        refreshLootEditor();
        lootLayer.select(selectedLootId);
      }
    });
    renderLootMarkers();
    renderToolbox();
    lootEditor.export.disabled = false;
    document.querySelector("#map-status").textContent = `Clean loot baseline loaded · ${markers.length} markers`;
    const news = [
      (fromDisk.added || fromDisk.updated) && `${fromDisk.added} new and ${fromDisk.updated} updated locations`,
      lootStore.updatedFromDisk && `${lootStore.updatedFromDisk} updated loot pins`,
    ].filter(Boolean);
    if (news.length) saveState.textContent = `From the project files: ${news.join(", ")}`;
  } catch (error) {
    lootEditor.count.value = "Loot data unavailable";
    document.querySelector("#map-status").textContent = "Clean loot baseline failed to load";
    console.error(error);
  }
}

function renderLootMarkers() {
  if (!lootStore) return;
  const allMarkers = lootStore.getAll();
  const visibleMarkers = showUnreviewed ? allMarkers : lootStore.getReviewed();
  lootLayer.render(visibleMarkers);
  lootEditor.count.value = showUnreviewed
    ? `${allMarkers.length} item markers`
    : `${visibleMarkers.length} reviewed of ${allMarkers.length}`;
  document.querySelector("#map-status").textContent = showUnreviewed ? "All loot shown" : "Review cleanup view";
}

function selectLootMarker(markerId) {
  selectedLootId = markerId;
  lootLayer.select(markerId);
  refreshLootEditor();
  toggleLootEditor(true);
}

function refreshLootEditor() {
  const marker = lootStore?.getAll().find((item) => item.id === selectedLootId);
  if (!marker) return;
  lootEditor.item.textContent = marker.title;
  lootEditor.location.textContent = `${marker.location} · ${marker.region} · Grid ${marker.grid}${marker.note ? ` · ${marker.note}` : ""}`;
  lootEditor.x.value = Math.round(marker.position.x);
  lootEditor.y.value = Math.round(marker.position.y);
  lootEditor.quantity.value = marker.quantity ?? 1;
  lootEditor.quantityValue.value = lootEditor.quantity.value;
  lootEditor.notes.value = marker.note ?? "";
  lootEditor.photos.value = (marker.photos ?? []).join("\n");
  lootEditor.region.value = MAP_REGIONS.includes(marker.region) ? marker.region : regionForPosition(marker.position);
  lootEditor.inaccessible.checked = marker.inaccessible === true;
  lootEditor.inaccessible.disabled = false;
  lootEditor.oneTime.checked = isOneTimeSpawn(marker);
  lootEditor.oneTime.disabled = false;
  lootEditor.notes.disabled = false;
  lootEditor.photos.disabled = false;
  lootEditor.upload.disabled = false;
  lootEditor.x.disabled = false;
  lootEditor.y.disabled = false;
  lootEditor.save.disabled = false;
  lootEditor.reset.disabled = false;
  lootEditor.delete.disabled = false;
}

function clearLootEditor() {
  selectedLootId = undefined;
  lootLayer.select(null);
  lootEditor.item.textContent = "Select a loot item";
  lootEditor.location.textContent = "Click a colored loot marker to inspect it. Drag it to refine its position.";
  lootEditor.x.value = "";
  lootEditor.y.value = "";
  lootEditor.quantity.value = 1;
  lootEditor.quantityValue.value = 1;
  lootEditor.notes.value = "";
  lootEditor.photos.value = "";
  lootEditor.region.value = "Cascades";
  lootEditor.inaccessible.checked = false;
  lootEditor.inaccessible.disabled = true;
  lootEditor.oneTime.checked = false;
  lootEditor.oneTime.disabled = true;
  lootEditor.notes.disabled = true;
  lootEditor.photos.disabled = true;
  lootEditor.upload.disabled = true;
  lootEditor.x.disabled = true;
  lootEditor.y.disabled = true;
  lootEditor.save.disabled = true;
  lootEditor.reset.disabled = true;
  lootEditor.delete.disabled = true;
}

function toggleLootEditor(open) {
  lootEditorPanel.hidden = !open;
  lootEditorToggle.setAttribute("aria-expanded", String(open));
  lootEditorToggle.classList.toggle("is-active", open);
  if (!open && placingManualLoot) setManualPlacement(false);
}

function parsePhotoLinks(value) {
  return [...new Set(value.split(/\r?\n/)
    .map((link) => link.trim())
    .filter(Boolean)
    .filter((link) => {
      try {
        const url = new URL(link, window.location.href);
        return url.protocol === "https:" || url.protocol === "http:";
      } catch {
        return false;
      }
    }))];
}

function setManualPlacement(active) {
  placingManualLoot = active;
  lootEditor.place.disabled = active;
  lootEditor.cancel.disabled = !active;
  lootEditor.inaccessible.disabled = !active && !selectedLootId;
  lootEditor.oneTime.disabled = !active && !selectedLootId;
  addHotbar.querySelectorAll(".add-hotbar__slot").forEach((button) => {
    button.classList.toggle("is-active", active && button.dataset.tool === selectedToolboxToolId);
  });
  document.querySelector("#map-status").textContent = active ? "Click the map to place the new loot item" : "Loot editor ready";
}

// A new item starts from a blank form, never from the item that was selected before it.
function startManualPlacement(oneTimeSpawn) {
  if (selectedLootId) clearLootEditor();
  lootEditor.oneTime.checked = oneTimeSpawn;
  setManualPlacement(true);
}

function manualMarkerType(title) {
  if (title === "Cairn") return "collectible_cairn";
  if (title === "Collectible Plant" || title === "Cedar Sapling") return "collectible_plant";
  if (title === "Mushroom") return "collectible_mushroom";
  return "loot_item";
}

function placeManualLoot(position) {
  if (!lootStore) return;
  const title = lootEditor.type.value;
  const location = lootEditor.manualLocation.value.trim() || "Manual placement";
  const marker = {
    id: `manual-loot-${Date.now()}`,
    type: manualMarkerType(title),
    title,
    location,
    region: regionForPosition(position),
    grid: "Manual",
    category: "Manual placement",
    note: lootEditor.notes.value.trim(),
    quantity: Number(lootEditor.quantity.value),
    inaccessible: lootEditor.inaccessible.checked,
    oneTimeSpawn: lootEditor.oneTime.checked,
    position,
  };
  lootStore.add(marker);
  setManualPlacement(false);
  selectLootMarker(marker.id);
}

lootEditorToggle.addEventListener("click", () => toggleLootEditor(lootEditorPanel.hidden));
document.querySelector("#loot-editor-close").addEventListener("click", () => toggleLootEditor(false));
lootEditor.place.addEventListener("click", () => {
  if (selectedLootId) selectedToolboxToolId = undefined;
  startManualPlacement(selectedLootId ? isOneTimeSpawn({ title: lootEditor.type.value }) : lootEditor.oneTime.checked);
});
lootEditor.cancel.addEventListener("click", () => setManualPlacement(false));
lootEditor.save.addEventListener("click", () => {
  if (!lootStore || !selectedLootId) return;
  lootStore.update(selectedLootId, {
    position: engine.coordinates.clamp({ x: Number(lootEditor.x.value), y: Number(lootEditor.y.value) }),
    quantity: Number(lootEditor.quantity.value),
    inaccessible: lootEditor.inaccessible.checked,
    oneTimeSpawn: lootEditor.oneTime.checked,
    note: lootEditor.notes.value.trim(),
    photos: parsePhotoLinks(lootEditor.photos.value),
    region: lootEditor.region.value,
  });
});

// Links can open the editor in a second tab. Each tab holds the records in memory and saves all of them at once,
// so a tab takes over what another one saved. Otherwise its next edit would erase that.
const editorStores = [
  [markerStore, () => { markerStore.markers = markerStore.read(); }],
  [mapLocationStore, () => { mapLocationStore.markers = mapLocationStore.read(); }],
  [mapLineStore, () => { mapLineStore.lines = JSON.parse(localStorage.getItem(mapLineStore.storageKey) ?? "[]"); }],
];
window.addEventListener("storage", ({ key }) => {
  for (const [store, readSaved] of editorStores) {
    if (key !== store.storageKey) continue;
    readSaved();
    store.hasSavedData = true;
    store.listeners.forEach((listener) => listener(store.getAll()));
    if (store === mapLineStore) mapLineLayer.render(mapLineStore.getAll());
  }
  if (!lootStore || ![lootStore.storageKey, `${lootStore.storageKey}:manual`, `${lootStore.storageKey}:bases`].includes(key)) return;
  lootStore.manualMarkers = lootStore.readManual();
  lootStore.overrides = lootStore.read();
  lootStore.bases = lootStore.readBases();
  lootStore.listeners.forEach((listener) => listener(lootStore.getAll(), "other tab"));
});

// editor-local.html?x=…&y=…&z=… opens the map at that spot. The crosshair is not a record, so nothing saves or publishes it.
let linkedSpot;
function placeLinkedSpot({ x, y, zoom }) {
  if (!linkedSpot) return;
  const { offsetLeft, offsetTop } = engine.viewport;
  linkedSpot.element.style.transform = `translate(${offsetLeft + x + linkedSpot.x * zoom}px, ${offsetTop + y + linkedSpot.y * zoom}px)`;
}
function openLinkedSpot() {
  const params = new URLSearchParams(window.location.search);
  const [x, y] = ["x", "y"].map((name) => Number.parseFloat(params.get(name)));
  const { width, height } = daysGoneMap.size;
  if (!(x >= 0 && x <= width && y >= 0 && y <= height)) return;
  const element = document.querySelector("#linked-spot");
  linkedSpot = { x, y, element };
  document.querySelector("#linked-spot-text").textContent = `Link: X ${x} · Y ${y}`;
  document.querySelector("#linked-spot-close").addEventListener("click", () => { element.hidden = true; });
  element.hidden = false;
  const zoom = Number.parseFloat(params.get("z"));
  engine.centerOn({ x, y }, zoom > 0 ? zoom : 4, { animate: false });
}

function markAutoSaved() {
  saveState.textContent = "Autosaved";
}

function saveMapBackup() {
  const backup = { ...getMapSnapshot(), diskLocations: mapLocationStore.readDiskCopy() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "days-gone-map-save.json" });
  link.click();
  URL.revokeObjectURL(url);
  saveState.textContent = "Backup saved";
}

function getMapSnapshot() {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    routeMarkers: markerStore.getAll(),
    mapLocations: mapLocationStore.getAll(),
    mapLines: mapLineStore.getAll(),
    publishedLootMarkers: lootStore?.getReviewed() ?? [],
    lootMarkers: lootStore?.getReviewed() ?? [],
    allLootMarkers: lootStore?.getAll() ?? [],
  };
}

function backupProblem(backup) {
  const lists = ["allLootMarkers", "mapLocations", "routeMarkers", "mapLines"];
  if (!backup || lists.some((name) => !Array.isArray(backup[name]))) return "This is not a file made by Save map.";
  if (!backup.allLootMarkers.length) return "This backup has no loot in it.";
  const isPoint = (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y);
  const hasId = (record) => typeof record?.id === "string" && record.id;
  const markers = [...backup.allLootMarkers, ...backup.mapLocations, ...backup.routeMarkers];
  if (markers.some((marker) => !hasId(marker) || !isPoint(marker.position))
    || backup.mapLines.some((line) => !hasId(line) || !Array.isArray(line.points) || !line.points.every(isPoint))) return "This backup has damaged records.";
  return "";
}

async function restoreMapBackup(file) {
  let backup;
  try { backup = JSON.parse(await file.text()); } catch { backup = null; }
  const problem = backupProblem(backup);
  if (problem) return void window.alert(`${problem} Nothing was changed.`);
  const current = getMapSnapshot();
  const summary = (map) => `${map.allLootMarkers.length} loot, ${map.mapLocations.length} locations, ${map.mapLines.length} lines, ${map.routeMarkers.length} route pins`;
  if (!window.confirm(`Replace the map in this editor with the backup?\n\nNow: ${summary(current)}\nBackup: ${summary(backup)}\n\nThe current map is downloaded first.`)) return;
  saveMapBackup();
  const lootKey = lootStore.storageKey;
  const keys = [lootKey, `${lootKey}:manual`, `${lootKey}:bases`, mapLocationStore.storageKey, markerStore.storageKey, mapLineStore.storageKey];
  const previous = keys.map((key) => [key, localStorage.getItem(key)]);
  try {
    lootStore.replaceAll(backup.allLootMarkers);
    localStorage.setItem(mapLocationStore.storageKey, JSON.stringify(backup.mapLocations));
    // After the reload, the backup gets the pins that were added to the project files since it was saved.
    if (Array.isArray(backup.diskLocations)) mapLocationStore.rememberDisk(backup.diskLocations);
    else mapLocationStore.forgetDisk();
    localStorage.setItem(markerStore.storageKey, JSON.stringify(backup.routeMarkers));
    localStorage.setItem(mapLineStore.storageKey, JSON.stringify(backup.mapLines));
    window.alert("Backup restored. The editor will reload.");
  } catch (error) {
    keys.forEach((key) => localStorage.removeItem(key));
    previous.forEach(([key, value]) => { if (value !== null) localStorage.setItem(key, value); });
    window.alert(`The backup could not be restored, so your map was left as it was. ${error.message}`);
  }
  window.location.reload();
}

restoreMapButton.addEventListener("click", () => {
  if (lootStore) restoreMapFile.click();
  else document.querySelector("#map-status").textContent = "Wait for the map data to load first";
});
restoreMapFile.addEventListener("change", async () => {
  const [file] = restoreMapFile.files;
  if (file) await restoreMapBackup(file);
  restoreMapFile.value = "";
});

function rememberDeleted(title, restore) {
  deletedRecords.push({ title, restore });
  undoDeleteButton.disabled = false;
  document.querySelector("#map-status").textContent = `${title} deleted`;
}
undoDeleteButton.addEventListener("click", () => {
  const deleted = deletedRecords.pop();
  undoDeleteButton.disabled = !deletedRecords.length;
  if (!deleted) return;
  deleted.restore();
  document.querySelector("#map-status").textContent = `${deleted.title} restored`;
});

saveMapButton.addEventListener("click", saveMapBackup);
newsEditor.date.value = new Date().toISOString().slice(0, 10);
newsEditor.statusDate.value = newsEditor.date.value;
fetch("news/project-status.json", { cache: "no-store" }).then((response) => response.json()).then(({ date, regions }) => {
  newsEditor.statusDate.value = date;
  newsEditor.regionInputs.forEach((input) => { input.value = regions[input.dataset.regionStatus] ?? ""; });
});
const toggleNewsEditor = (open) => {
  newsEditorPanel.hidden = !open;
  newsEditorToggle.setAttribute("aria-expanded", String(open));
  if (open) newsEditor.title.focus();
};
newsEditorToggle.addEventListener("click", () => toggleNewsEditor(newsEditorPanel.hidden));
newsEditor.close.addEventListener("click", () => toggleNewsEditor(false));
newsEditor.publish.addEventListener("click", async () => {
  const title = newsEditor.title.value.trim();
  const body = newsEditor.body.value.trim();
  if (!title || !body || !newsEditor.date.value) return void (newsEditor.status.textContent = "Add a title, date, and post before publishing.");
  newsEditor.publish.disabled = true;
  newsEditor.status.textContent = "Publishing to GitHub…";
  try {
    const response = await fetch("/api/publish-news", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, body, date: newsEditor.date.value }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not publish news.");
    newsEditor.status.textContent = "Published.";
    newsEditor.title.value = "";
    newsEditor.body.value = "";
  } catch (error) {
    newsEditor.status.textContent = error.message;
  } finally {
    newsEditor.publish.disabled = false;
  }
});
newsEditor.publishRegions.addEventListener("click", async () => {
  const regions = Object.fromEntries(newsEditor.regionInputs.map((input) => [input.dataset.regionStatus, input.value.trim()]));
  if (!newsEditor.statusDate.value || Object.values(regions).some((value) => !value)) return void (newsEditor.regionStatus.textContent = "Add a date and every region status.");
  newsEditor.publishRegions.disabled = true;
  newsEditor.regionStatus.textContent = "Publishing to GitHub…";
  try {
    const response = await fetch("/api/publish-region-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: newsEditor.statusDate.value, regions }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not publish statuses.");
    newsEditor.regionStatus.textContent = "Published.";
  } catch (error) {
    newsEditor.regionStatus.textContent = error.message;
  } finally {
    newsEditor.publishRegions.disabled = false;
  }
});
publishMapButton.addEventListener("click", async () => {
  if (!lootStore) return;
  publishMapButton.disabled = true;
  saveState.textContent = "Publishing to GitHub…";
  try {
    const snapshot = getMapSnapshot();
    const body = JSON.stringify({ ...snapshot, loadedVersion });
    const send = (path) => fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body });
    let response = await send("/api/publish");
    let result = await response.json();
    if (response.status === 409 && result.removals) {
      if (!window.confirm(`${result.error}\n\nPublish anyway? Choose Cancel if you did not delete these yourself.`)) {
        throw new Error("Publish cancelled. Nothing was changed.");
      }
      response = await send("/api/publish?allow-removals=1");
      result = await response.json();
    }
    if (!response.ok) throw new Error(result.error || "Publish failed.");
    loadedVersion = result.version;
    mapLocationStore.rememberDisk(snapshot.mapLocations);
    lootStore.markPublished(snapshot.publishedLootMarkers);
    saveState.textContent = `Published ${result.markerCount} markers`;
  } catch (error) {
    saveState.textContent = error.message;
  } finally {
    publishMapButton.disabled = false;
  }
});
lootOnlyToggle.addEventListener("click", () => {
  lootOnly = !lootOnly;
  engine.layers.setVisibility("entities", !lootOnly);
  lootOnlyToggle.setAttribute("aria-pressed", String(lootOnly));
  lootOnlyToggle.classList.toggle("is-active", lootOnly);
  document.querySelector("#map-status").textContent = lootOnly ? "Loot only view" : "All map markers shown";
});
lootEditor.quantity.addEventListener("input", () => {
  lootEditor.quantityValue.value = lootEditor.quantity.value;
});
lootEditor.type.addEventListener("change", () => {
  if (!selectedLootId) {
    selectedToolboxToolId = undefined;
    lootEditor.oneTime.checked = isOneTimeSpawn({ title: lootEditor.type.value });
  }
});
lootEditor.reset.addEventListener("click", () => lootStore?.reset(selectedLootId));
lootEditor.delete.addEventListener("click", () => {
  if (!lootStore || !selectedLootId) return;
  const { title } = lootStore.getAll().find((marker) => marker.id === selectedLootId) ?? { title: "Loot item" };
  const id = selectedLootId;
  clearLootEditor();
  rememberDeleted(title, lootStore.remove(id));
});
lootEditor.export.addEventListener("click", () => {
  if (!lootStore) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lootStore.getAll(), null, 2)], { type: "application/json" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "days-gone-loot-item-markers.json" });
  link.click();
  URL.revokeObjectURL(url);
});

const routeQueue = await loadRouteQueue();

markerEditor = new MarkerEditor({
  engine,
  store: markerStore,
  routeStops: routeQueue,
  elements: {
    stopSelect: document.querySelector("#route-stop-select"),
    search: document.querySelector("#route-stop-search"),
    title: document.querySelector("#marker-title"),
    type: document.querySelector("#marker-type"),
    icon: document.querySelector("#marker-icon"),
    note: document.querySelector("#marker-note"),
    status: document.querySelector("#placement-status"),
    save: document.querySelector("#save-marker"),
    cancel: document.querySelector("#cancel-marker"),
    export: document.querySelector("#export-markers"),
    count: document.querySelector("#marker-count"),
  },
});

mapLocationEditor = new MapLocationEditor({
  store: mapLocationStore,
  regionForPosition,
  onDelete: (title, records) => rememberDeleted(title, () => records.forEach((record) => mapLocationStore.add(record))),
  elements: {
    type: document.querySelector("#map-location-type"),
    title: document.querySelector("#map-location-title"),
    note: document.querySelector("#map-location-note"),
    photos: document.querySelector("#map-location-photos"),
    arrival: document.querySelector("#map-location-arrival"),
    cheese: document.querySelector("#map-location-cheese"),
    horde: document.querySelector("#map-location-horde"),
    testedOn: document.querySelector("#map-location-tested-on"),
    place: document.querySelector("#place-map-location"),
    cancel: document.querySelector("#cancel-map-location"),
    save: document.querySelector("#save-map-location"),
    delete: document.querySelector("#delete-map-location"),
    status: document.querySelector("#map-location-status"),
    count: document.querySelector("#map-location-count"),
  },
});

function bindImageUpload(input, photos, setStatus) {
  input.addEventListener("change", async () => {
    const [file] = input.files;
  if (!file) return;
    setStatus("Uploading image…");
  try {
    const response = await fetch("/api/upload-location-image", {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not upload image.");
    photos.value = [photos.value.trim(), result.url].filter(Boolean).join("\n");
      setStatus("Image added. Save, then publish the map.");
  } catch (error) {
      setStatus(error.message);
  } finally {
      input.value = "";
  }
  });
}

const locationPhotoUpload = document.querySelector("#map-location-photo-upload");
bindImageUpload(locationPhotoUpload, document.querySelector("#map-location-photos"), (message) => {
  document.querySelector("#map-location-status").textContent = message;
});
const lootPhotoUpload = document.querySelector("#loot-editor-photo-file");
lootEditor.upload.addEventListener("click", () => lootPhotoUpload.click());
bindImageUpload(lootPhotoUpload, lootEditor.photos, (message) => {
  document.querySelector("#map-status").textContent = message;
});

mapLineEditor = new MapLineEditor({ store: mapLineStore, layer: mapLineLayer, onDelete: (line) => rememberDeleted(line.title || "Line", () => mapLineStore.add(line)), elements: {
  type: document.querySelector("#map-line-type"), title: document.querySelector("#map-line-title"),
  start: document.querySelector("#start-map-line"), finish: document.querySelector("#finish-map-line"),
  cancel: document.querySelector("#cancel-map-line"), delete: document.querySelector("#delete-map-line"), status: document.querySelector("#map-line-status"),
}, positionForEvent: (event) => engine.coordinates.clamp(engine.coordinates.screenToMap(engine.toViewportPoint(event), engine.camera.getState())) });

function toggleEditor(open) {
  editorPanel.hidden = !open;
  editorToggle.setAttribute("aria-expanded", String(open));
  editorToggle.classList.toggle("is-active", open);
  editorToggle.textContent = open ? "Close editor" : "Place route stops";
}

editorToggle.addEventListener("click", () => toggleEditor(editorPanel.hidden));
document.querySelector("#editor-close").addEventListener("click", () => toggleEditor(false));

function toggleLocationEditor(open) {
  locationEditorPanel.hidden = !open;
  locationEditorToggle.setAttribute("aria-expanded", String(open));
  locationEditorToggle.classList.toggle("is-active", open);
  locationEditorToggle.textContent = open ? "Close locations" : "Map locations";
  if (!open) mapLocationEditor.reset();
}

locationEditorToggle.addEventListener("click", () => toggleLocationEditor(locationEditorPanel.hidden));
document.querySelector("#location-editor-close").addEventListener("click", () => toggleLocationEditor(false));

function toggleLineEditor(open) {
  lineEditorPanel.hidden = !open;
  lineEditorToggle.setAttribute("aria-expanded", String(open));
  lineEditorToggle.classList.toggle("is-active", open);
  lineEditorToggle.textContent = open ? "Close drawing" : "Draw map lines";
  if (!open) mapLineEditor.reset();
}
lineEditorToggle.addEventListener("click", () => toggleLineEditor(lineEditorPanel.hidden));
document.querySelector("#line-editor-close").addEventListener("click", () => toggleLineEditor(false));

bindControls(engine);
engine.mount();
openLinkedSpot();

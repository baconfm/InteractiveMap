import { readSetting, writeSetting } from "./safe-storage.js";
import { APP_CONFIG } from "../core/config.js";
import { daysGoneMap } from "../data/games/days-gone/map.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { RANDOM_ENCOUNTER_KINDS, randomEncounterKind } from "../data/games/days-gone/random-encounters.js";
import { MapEngine } from "../map/MapEngine.js";
import { MapMarkerLayer } from "../map/MapMarkerLayer.js";
import { bindControls } from "../ui/Controls.js";
import { createLootLegend } from "./LootLegend.js";
import { createMarkerDetails } from "./MarkerDetails.js";
import { loadPublishedMap } from "./published-markers.js";

const assetUrl = (path) => new URL(`../../${path}`, import.meta.url).href;
const tileTemplateUrl = (template) => assetUrl(template.replace("{x}", "tile-column-placeholder").replace("{y}", "tile-row-placeholder"))
  .replace("tile-column-placeholder", "{x}").replace("tile-row-placeholder", "{y}");

// Share of the maximum zoom where area clusters open into item pins.
const DEFAULT_SPLIT_PERCENT = 0.5;

const LOCATION_FILTERS = [
  ["camp", "Camps"],
  ["ambush_camp", "Ambush camps"],
  ["nero_checkpoint", "NERO checkpoints"],
  ["frog_jump", "Frog jumps"],
];

function configuredMap() {
  return {
    ...daysGoneMap,
    background: { ...daysGoneMap.background, image: assetUrl(daysGoneMap.background.image) },
    tiles: daysGoneMap.tiles && { ...daysGoneMap.tiles, template: tileTemplateUrl(daysGoneMap.tiles.template) },
  };
}

function sharedMapState() {
  const params = new URLSearchParams(window.location.search);
  return {
    x: Number(params.get("x")), y: Number(params.get("y")), z: Number(params.get("z")),
    hasView: params.has("x") && params.has("y") && params.has("z"),
    titles: params.has("selection") ? params.getAll("item") : undefined,
    spawn: params.get("spawn") || "all",
  };
}

function applySharedView(engine, state) {
  if (!state.hasView || ![state.x, state.y, state.z].every(Number.isFinite)) return;
  const { width, height } = engine.getViewportSize();
  const zoom = Math.min(APP_CONFIG.camera.maxZoom, Math.max(engine.camera.minZoom, state.z));
  engine.camera.zoom = zoom;
  engine.camera.x = width / 2 - state.x * zoom;
  engine.camera.y = height / 2 - state.y * zoom;
  engine.render();
}

export function initMapApplication({ onReady, onMapClick, showLocations = false, showRandomEncounters = false } = {}) {
  const map = configuredMap();
  const status = document.querySelector("#map-status");
  const readout = document.querySelector("#coordinate-readout");
  const emptyState = document.querySelector("#map-empty-state");
  const clusterSettingsToggle = document.querySelector("#cluster-settings-toggle");
  const clusterSettings = document.querySelector("#cluster-settings");
  const clusterZoomInput = document.querySelector("#cluster-zoom");
  const clusterZoomValue = document.querySelector("#cluster-zoom-value");
  const share = document.querySelector("#share-map");
  const mobileFiltersToggle = document.querySelector("#mobile-filters-toggle");
  const mobileMenuToggle = document.querySelector("#mobile-menu-toggle");
  const topBarLinks = document.querySelector("#top-bar-links");
  const mapLegend = document.querySelector(".map-legend");
  const filterTextSize = document.querySelector("#filter-text-size");
  const filterTextSizeValue = document.querySelector("#filter-text-size-value");
  const applyFilterTextSize = () => {
    mapLegend.style.setProperty("--filter-text-scale", Number(filterTextSize.value) / 100);
    filterTextSizeValue.textContent = `${filterTextSize.value}%`;
  };
  if (filterTextSize) {
    const savedSize = Number(readSetting("days-gone-filter-text-size-v1"));
    filterTextSize.value = String(savedSize >= 80 && savedSize <= 250 ? savedSize : 100);
    applyFilterTextSize();
    filterTextSize.addEventListener("input", () => {
      applyFilterTextSize();
      writeSetting("days-gone-filter-text-size-v1", filterTextSize.value);
    });
  }
  const randomEncountersToggle = document.querySelector("#random-encounters-toggle");
  const randomEncountersFilter = document.querySelector("#map-legend-location-filters");
  const randomEncountersIcon = document.querySelector("#random-encounters-icon");
  const randomEncountersCount = document.querySelector("#random-encounters-count");
  const randomEncounterKindsRoot = document.querySelector("#random-encounter-kind-filters");
  const sharedState = sharedMapState();
  const isMobile = window.matchMedia("(max-width: 640px)").matches;
  const savedSplit = Number.parseFloat(readSetting("days-gone-public-cluster-split-percent-v3"));
  const splitPercent = Number.isFinite(savedSplit) && savedSplit >= 0.15 && savedSplit <= 1 ? savedSplit : DEFAULT_SPLIT_PERCENT;
  let mapClickHandler = onMapClick;
  let loadFailed = false;
  let publishedMarkers = [];
  let locationMarkers = [];
  let visibleLootMarkers = [];
  const hiddenLocationTypes = new Set();
  let visibleEncounterKinds = new Set(RANDOM_ENCOUNTER_KINDS.map(([kind]) => kind));
  mobileFiltersToggle?.addEventListener("click", () => {
    const open = !mapLegend.classList.contains("is-mobile-open");
    mapLegend.classList.toggle("is-mobile-open", open);
    mobileFiltersToggle.setAttribute("aria-expanded", String(open));
  });
  mobileMenuToggle?.addEventListener("click", () => {
    const open = !topBarLinks.classList.contains("is-open");
    topBarLinks.classList.toggle("is-open", open);
    mobileMenuToggle.setAttribute("aria-expanded", String(open));
  });

  const engine = new MapEngine({
    viewport: document.querySelector("#map-viewport"),
    canvas: document.querySelector("#map-canvas"),
    map,
    cameraConfig: APP_CONFIG.camera,
    onPointerMove: ({ x, y }) => { readout.value = `X ${Math.round(x)} · Y ${Math.round(y)}`; },
    onMapClick: (position) => mapClickHandler?.(position),
    onBackgroundLoad: () => { if (!loadFailed) emptyState.classList.add("is-hidden"); },
  });
  if (isMobile) engine.onPointerMove = undefined;

  const lootLayer = new MapMarkerLayer(engine.layers.get("annotations"), map.size, {
    renderIcon: renderDaysGoneMarkerIcon,
    clusterBelowZoom: APP_CONFIG.camera.maxZoom * splitPercent,
    clusterRadius: isMobile ? 46 : 38,
    combineMatchingBelowZoom: APP_CONFIG.camera.maxZoom,
    combineMatchingRadius: 42,
  });
  const details = createMarkerDetails({ layer: lootLayer });
  lootLayer.onMarkerClick = (marker) => details.show(marker);
  const locationLayer = new MapMarkerLayer(engine.layers.get("regions"), map.size, {
    renderIcon: renderDaysGoneMarkerIcon,
    onMarkerClick: (marker) => details.show(marker),
  });
  const overlayLayer = new MapMarkerLayer(engine.layers.get("entities"), map.size, { renderIcon: renderDaysGoneMarkerIcon });
  const legend = createLootLegend({
    onChange: (visibleMarkers, { total, spawnFilter }) => {
      visibleLootMarkers = visibleMarkers;
      renderLootMarkers();
      const filterLabel = spawnFilter === "all" ? "all spawn types" : spawnFilter;
      status.textContent = `Published map - ${visibleMarkers.length} of ${total} ${filterLabel} markers shown`;
    },
  });
  const activeRandomEncounters = () => showRandomEncounters && randomEncountersToggle?.checked
    ? locationMarkers.filter((marker) => marker.type === "random_encounter" && visibleEncounterKinds.has(randomEncounterKind(marker)))
    : [];
  const renderLootMarkers = () => lootLayer.render([...visibleLootMarkers, ...activeRandomEncounters()]);
  const renderLocationMarkers = () => locationLayer.render(showLocations
    ? locationMarkers.filter((marker) => marker.type !== "fast_travel_arrival" && !(showRandomEncounters && marker.type === "random_encounter") && !hiddenLocationTypes.has(marker.type))
    : []);
  const setOverviewMode = (zoom) => {
    const active = zoom <= APP_CONFIG.camera.minZoom * 1.5;
    if (lootLayer.clusterSingletons === active) return;
    lootLayer.clusterSingletons = active;
    lootLayer.clusterRadius = active ? (isMobile ? 20 : 16) : (isMobile ? 46 : 38);
    renderLootMarkers();
  };
  randomEncountersToggle?.addEventListener("change", () => {
    renderLootMarkers();
  });

  const locationFiltersRoot = document.createElement("div");
  randomEncounterKindsRoot?.after(locationFiltersRoot);
  const renderLocationFilters = () => {
    locationFiltersRoot.replaceChildren(...LOCATION_FILTERS.flatMap(([type, label]) => {
      const count = locationMarkers.filter((marker) => marker.type === type).length;
      if (!showLocations || !count) return [];
      const item = document.createElement("label");
      item.className = "map-legend__item";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.checked = !hiddenLocationTypes.has(type);
      checkbox.addEventListener("change", () => { checkbox.checked ? hiddenLocationTypes.delete(type) : hiddenLocationTypes.add(type); renderLocationMarkers(); });
      const icon = document.createElement("span"); icon.className = "map-legend__icon"; icon.innerHTML = renderDaysGoneMarkerIcon({ type, title: label });
      const text = document.createElement("span"); text.textContent = label;
      const badge = document.createElement("span"); badge.className = "map-legend__count"; badge.textContent = String(count);
      item.append(checkbox, icon, text, badge);
      return [item];
    }));
  };

  const renderRandomEncounterFilters = (randomEncounters) => {
    if (!randomEncounterKindsRoot) return;
    randomEncounterKindsRoot.replaceChildren(...RANDOM_ENCOUNTER_KINDS.map(([kind, label]) => {
      const count = randomEncounters.filter((marker) => randomEncounterKind(marker) === kind).length;
      const item = document.createElement("label");
      item.className = "map-legend__item map-legend__item--subfilter";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.checked = visibleEncounterKinds.has(kind);
      checkbox.addEventListener("change", () => { checkbox.checked ? visibleEncounterKinds.add(kind) : visibleEncounterKinds.delete(kind); renderLootMarkers(); });
      const icon = document.createElement("span"); icon.className = "map-legend__icon"; icon.innerHTML = renderDaysGoneMarkerIcon({ type: "random_encounter", title: label });
      const text = document.createElement("span"); text.textContent = label;
      const badge = document.createElement("span"); badge.className = "map-legend__count"; badge.textContent = String(count);
      item.append(checkbox, icon, text, badge);
      return item;
    }));
  };

  clusterZoomInput.value = String(Math.round(splitPercent * 100));
  clusterZoomValue.textContent = `${clusterZoomInput.value}%`;
  clusterSettingsToggle?.addEventListener("click", () => {
    const open = clusterSettings.hidden;
    clusterSettings.hidden = !open;
    clusterSettingsToggle.setAttribute("aria-expanded", String(open));
  });
  clusterZoomInput?.addEventListener("input", () => {
    const percent = Number(clusterZoomInput.value) / 100;
    clusterZoomValue.textContent = `${clusterZoomInput.value}%`;
    writeSetting("days-gone-public-cluster-split-percent-v3", String(percent));
    lootLayer.setClusterBelowZoom(APP_CONFIG.camera.maxZoom * percent);
  });
  engine.onCameraChange = (camera) => {
    locationLayer.setZoom(camera.zoom);
    overlayLayer.setZoom(camera.zoom);
    lootLayer.setView(camera, engine.getViewportSize());
    setOverviewMode(camera.zoom);
  };
  bindControls(engine);
  engine.mount();
  applySharedView(engine, sharedState);

  share?.addEventListener("click", async () => {
    const { width, height } = engine.getViewportSize();
    const { x, y, zoom } = engine.camera.getState();
    const filters = legend.getState();
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("x", String(Math.round((width / 2 - x) / zoom)));
    url.searchParams.set("y", String(Math.round((height / 2 - y) / zoom)));
    url.searchParams.set("z", String(Number(zoom.toFixed(3))));
    if (filters.hasCustomSelection) {
      url.searchParams.set("selection", "custom");
      filters.titles.forEach((title) => url.searchParams.append("item", title));
    }
    if (filters.spawn !== "all") url.searchParams.set("spawn", filters.spawn);
    try {
      await navigator.clipboard.writeText(url.href);
      share.textContent = "Link copied";
      window.setTimeout(() => { share.textContent = "Share view"; }, 1800);
    } catch {
      window.prompt("Copy this map link:", url.href);
    }
  });

  loadPublishedMap().then(({ lootMarkers, locationMarkers: nextLocationMarkers }) => {
    publishedMarkers = lootMarkers;
    locationMarkers = nextLocationMarkers;
    legend.setMarkers(lootMarkers);
    legend.setState(sharedState);
    const randomEncounters = locationMarkers.filter((marker) => marker.type === "random_encounter");
    if (randomEncountersFilter) randomEncountersFilter.hidden = !showRandomEncounters || !randomEncounters.length;
    if (randomEncountersIcon && randomEncounters[0]) randomEncountersIcon.innerHTML = renderDaysGoneMarkerIcon(randomEncounters[0]);
    if (randomEncountersCount) randomEncountersCount.textContent = String(randomEncounters.length);
    renderRandomEncounterFilters(randomEncounters);
    renderLocationFilters();
    renderLocationMarkers();
    status.textContent = `Published map · ${lootMarkers.length} reviewed loot markers`;
    onReady?.({ engine, map, markers: lootMarkers, locationMarkers, lootLayer, locationLayer, overlayLayer, details, setMapClickHandler });
  }).catch((error) => {
    console.warn(error);
    loadFailed = true;
    status.textContent = "Map data couldn't load";
    emptyState.querySelector(".map-empty-state__eyebrow").textContent = "Map data couldn't load";
    emptyState.querySelector("p").textContent = "Refresh the page, or tell us on Discord.";
    emptyState.classList.remove("is-hidden");
  });

  function setMapClickHandler(handler) { mapClickHandler = handler; }
  return { engine, map, getMarkers: () => publishedMarkers, lootLayer, locationLayer, overlayLayer, details, setMapClickHandler };
}

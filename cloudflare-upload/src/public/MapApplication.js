import { readSetting, writeSetting } from "./safe-storage.js";
import { APP_CONFIG } from "../core/config.js";
import { daysGoneMap } from "../data/games/days-gone/map.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { RANDOM_ENCOUNTER_KINDS, STARTING_ENCOUNTER_KINDS, randomEncounterKind } from "../data/games/days-gone/random-encounters.js";
import { FOCUSED_MAPS, FULL_MAP, focusedMapFor, resourceIdFor } from "../data/games/days-gone/focused-maps.js";
import { LOOT_LEGEND_GROUPS, hasLegendRow, legendNameFor } from "../data/games/days-gone/loot-legend.js";
import { matchesSearch } from "../core/search-text.js";
import { MapEngine } from "../map/MapEngine.js";
import { EncounterLootLayer, LOOT_SPOT_ZOOM } from "../map/EncounterLootLayer.js";
import { MapMarkerLayer } from "../map/MapMarkerLayer.js";
import { bindControls } from "../ui/Controls.js";
import { createLegendDropdown, createLootLegend, createMapLink } from "./LootLegend.js";
import { createFocusedTools } from "./FocusedTools.js";
import { createFoundPins } from "./found-pins.js";
import { createMapSwitcher } from "./MapSwitcher.js";
import { createMarkerDetails } from "./MarkerDetails.js";
import { createLoadingNote } from "./loading-note.js";
import { nearestPlace } from "../data/games/days-gone/places.js";
import { createSpawnAreas, createSpawnHeatLayer, spawnSpots } from "./spawn-heat.js";
import { createAreaLayer } from "./area-layer.js";
import { createPlaceNames } from "./place-names.js";
import { createPlaceSearch } from "./place-search.js";
import { createPictureMapSwitch, drawShapes, pictureMapUrl } from "./picture-maps.js";
import { loadAreas, loadEncounterUnits, loadOptionalLayer, loadPublishedMap, loadUnitSpots } from "./published-markers.js";
import { OPTIONAL_LAYERS } from "../data/games/days-gone/optional-layers.js";
import { recipeResources } from "./recipe-spots.js";
import { createPinFocus } from "./pin-focus.js";
import { CONTAINER_GROUPS } from "../data/games/days-gone/containers.js";
import { DAYS_GONE_RECIPES } from "../data/games/days-gone/crafting-recipes.js";
import { drawRoute } from "./mission-route.js";
import { changeBadge } from "../data/games/days-gone/mission-changes.js";

const assetUrl = (path) => new URL(`../../${path}`, import.meta.url).href;
const tileTemplateUrl = (template) => assetUrl(template.replace("{x}", "tile-column-placeholder").replace("{y}", "tile-row-placeholder"))
  .replace("tile-column-placeholder", "{x}").replace("tile-row-placeholder", "{y}");

// Share of the maximum zoom where area clusters open into item pins.
const DEFAULT_SPLIT_PERCENT = 0.5;

const PLACE_NAMES_SETTING = "days-gone-place-names-v1";

// Type, label and the focused map with only those pins.
const LOCATION_FILTERS = [
  ["camp", "Camps"],
  ["ambush_camp", "Ambush camps"],
  ["nero_checkpoint", "NERO checkpoints"],
  ["frog_jump", "Frog jumps", "frog-jumps"],
  ["horde", "Hordes", "hordes"],
  ["horde_cheese", "Cheese spots", "hordes"],
];
const ENCOUNTERS_LABEL = "Random Encounters";

// The den is the horde's pin. Its feeding and water spots only show while that horde is selected.
function hordeSpots(horde) {
  // The other spots of a cut mission, or what is left of a cut region.
  if (horde.art) return horde.spots.slice(horde.type === "cut_mission" ? 1 : 0).map(({ label, position }, index) => ({ ...horde, id: `${horde.id}-spot-${index}`, type: "cut_spot", art: "Old spot", title: label, position, horde }));
  return [["horde_feeding", horde.feeding, "It eats here at night."], ["horde_water", horde.water, "It drinks here at night."]]
    .filter(([, position]) => position)
    .map(([type, position, note]) => ({ id: `${horde.id}-${type}`, type, title: horde.title, note, position, horde }));
}

function boundsOf(markers) {
  const xs = markers.map(({ position }) => position.x);
  const ys = markers.map(({ position }) => position.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

function configuredMap(map) {
  return {
    ...map,
    background: { ...map.background, image: assetUrl(map.background.image) },
    tiles: map.tiles && { ...map.tiles, template: tileTemplateUrl(map.tiles.template) },
  };
}

function sharedMapState() {
  const params = new URLSearchParams(window.location.search);
  return {
    x: Number(params.get("x")), y: Number(params.get("y")), z: Number(params.get("z")),
    hasView: params.has("x") && params.has("y") && params.has("z"),
    titles: params.has("selection") ? params.getAll("item") : undefined,
    except: params.get("selection") === "except",
    spawn: params.get("spawn") || "all",
    container: params.get("in"),
    layers: params.getAll("layer"),
    pin: params.get("pin"),
    types: params.getAll("show"),
    find: params.get("find"),
    recipe: params.get("recipe"),
    area: params.get("area"),
    spawns: { units: params.getAll("unit"), night: params.get("time") !== "day", together: params.has("together"), without: params.getAll("without") },
    missions: sharedMissions(params),
    view: params.get("view"),
    enemies: params.has("enemies"),
    loot: params.has("loot"),
    lootSpots: params.get("loot-spots") !== "0",
    spot: /^\d+,\d+$/.test(params.get("spot") ?? "") ? params.get("spot").split(",").map(Number) : undefined,
  };
}

// "missions" lists the shown missions of the mission loot map, "without-missions" the hidden ones.
function sharedMissions(params) {
  const except = !params.has("missions");
  const list = params.get(except ? "without-missions" : "missions");
  return list === null ? undefined : { ids: list.split("."), except };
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

async function copyLink(button, url) {
  const label = button.textContent;
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = "Link copied";
    window.setTimeout(() => { button.textContent = label; }, 1800);
  } catch {
    window.prompt("Copy this map link:", url);
  }
}

export function initMapApplication({ onReady, onMapClick, showLocations = false, showRandomEncounters = false, showOptionalLayers = false } = {}) {
  const focusedMap = focusedMapFor(document.body.dataset.map);
  const map = configuredMap(focusedMap?.picture ?? daysGoneMap);
  createMapSwitcher(focusedMap ?? FULL_MAP);
  const hasLootRows = !focusedMap?.pinList && !focusedMap?.kindFilter && !focusedMap?.heat && !focusedMap?.missions;
  const found = createFoundPins();
  // Only pins of a map that tracks them can be ticked, such as collectibles and hordes. The full map shows the same ticks.
  const trackingMapFor = (marker) => (marker.horde ? undefined : FOCUSED_MAPS.find((entry) => entry.trackFound && (!focusedMap || entry === focusedMap) && (entry.tracks ?? entry.matches)(marker)));
  const isFound = (marker) => found.has(marker.id) && Boolean(trackingMapFor(marker));
  const foundWordFor = (marker) => trackingMapFor(marker)?.foundWord ?? "found";
  const renderIcon = (marker) => (isFound(marker)
    ? `<span class="found-pin-icon">${renderDaysGoneMarkerIcon(marker)}<b class="found-pin-icon__badge" aria-label="${foundWordFor(marker)}">✓</b></span>`
    : marker.change && tools.missions && tools.missions.getView() !== "now" ? `<span class="change-icon">${renderDaysGoneMarkerIcon(marker)}${changeBadge(marker)}</span>`
    : renderDaysGoneMarkerIcon(marker));
  const status = document.querySelector("#map-status");
  const readout = document.querySelector("#coordinate-readout");
  const loadingNote = createLoadingNote();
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
  const phoneLayout = window.matchMedia("(max-width: 640px)");
  const isMobile = phoneLayout.matches;
  const savedSplit = Number.parseFloat(readSetting("days-gone-public-cluster-split-percent-v3"));
  const splitPercent = Number.isFinite(savedSplit) && savedSplit >= 0.15 && savedSplit <= 1 ? savedSplit : DEFAULT_SPLIT_PERCENT;
  let mapClickHandler = onMapClick;
  let hideFound = false;
  let publishedMarkers = [];
  let locationMarkers = [];
  // The loot of random encounters, on the map that shows it at its own spots.
  let encounterLoot = [];
  let visibleLootMarkers = [];
  // The full map starts with loot. Links can switch on more.
  const startsOff = focusedMap ? { types: [], sections: [] } : FULL_MAP.startsOff;
  const isTypeOff = (type) => startsOff.types.includes(type) && !sharedState.types.includes(type);
  const hiddenLocationTypes = new Set(LOCATION_FILTERS.map(([type]) => type).filter(isTypeOff));
  if (randomEncountersToggle) randomEncountersToggle.checked = !isTypeOff("random_encounter");
  let hiddenKinds = new Set(focusedMap?.hiddenKinds);
  let selectedHorde = null;
  let dataLoaded = false;
  // Pins that come straight from the game files. They share the filter rows of the published pins.
  const extraLayers = showOptionalLayers ? OPTIONAL_LAYERS.filter(({ id, merged, onDemand }) => merged && (focusedMap ? focusedMap.extraLayers?.includes(id) : !onDemand)) : [];
  const waitingLayers = new Set(showOptionalLayers && !focusedMap ? OPTIONAL_LAYERS.filter(({ onDemand }) => onDemand) : []);
  const ownLayers = showOptionalLayers && !focusedMap ? OPTIONAL_LAYERS.filter(({ merged }) => !merged).map((layer) => ({ layer, markers: [], checkbox: document.createElement("input") })) : [];
  // The pin of a link whose kind is off. It shows alone.
  let linkedHiddenPin;
  let visibleEncounterKinds = new Set(focusedMap ? RANDOM_ENCOUNTER_KINDS.map(([kind]) => kind) : STARTING_ENCOUNTER_KINDS);
  const setFiltersOpen = (open) => {
    mapLegend.classList.toggle("is-mobile-open", open);
    mobileFiltersToggle?.setAttribute("aria-expanded", String(open));
    if (open && phoneLayout.matches) details.hide();
  };
  mobileFiltersToggle?.addEventListener("click", () => setFiltersOpen(!mapLegend.classList.contains("is-mobile-open")));
  const legendToggle = document.querySelector("#legend-toggle");
  const updateLegendToggle = () => { legendToggle.textContent = phoneLayout.matches ? "Show map" : mapLegend.classList.contains("is-collapsed") ? "Show" : "Hide"; };
  updateLegendToggle();
  phoneLayout.addEventListener("change", updateLegendToggle);
  legendToggle.addEventListener("click", () => { if (phoneLayout.matches) setFiltersOpen(false); });
  mobileMenuToggle?.addEventListener("click", () => {
    const open = !topBarLinks.classList.contains("is-open");
    topBarLinks.classList.toggle("is-open", open);
    mobileMenuToggle.setAttribute("aria-expanded", String(open));
  });

  const engine = new MapEngine({
    viewport: document.querySelector("#map-viewport"),
    canvas: document.querySelector("#map-canvas"),
    map,
    // These are small pictures, so zooming in further would only show blur.
    cameraConfig: focusedMap?.picture ? { ...APP_CONFIG.camera, maxZoom: focusedMap.splitZoom } : APP_CONFIG.camera,
    onPointerMove: ({ x, y }) => { readout.value = `X ${Math.round(x)} · Y ${Math.round(y)}`; },
    onMapClick: (position) => {
      if (mapClickHandler) return mapClickHandler(position);
      if (spawnAreas && !(phoneLayout.matches && mapLegend.classList.contains("is-mobile-open"))) return showSpawnSpot(position);
      details.hide();
      setFiltersOpen(false);
    },
  });
  if (isMobile) engine.onPointerMove = undefined;

  const placeNames = createPlaceNames(engine.layers.register({ id: "place-names", zIndex: 5 }), map.size);
  const placeNamesToggle = document.querySelector("#place-names-toggle");
  placeNamesToggle.checked = readSetting(PLACE_NAMES_SETTING) !== "off";
  placeNames.setShown(placeNamesToggle.checked && !focusedMap?.picture);
  placeNamesToggle.addEventListener("change", () => {
    placeNames.choose();
    placeNames.setShown(placeNamesToggle.checked);
    writeSetting(PLACE_NAMES_SETTING, placeNamesToggle.checked ? "on" : "off");
  });
  createPlaceSearch({
    onSelect: (place) => {
      setFiltersOpen(false);
      details.hide();
      placeNames.choose(place);
      engine.centerOn(place, place.level === 0 ? 0.4 : Math.max(engine.camera.zoom, 1.5), { insets: coveredArea() });
    },
    onClear: () => placeNames.choose(),
  });

  const lootLayer = new MapMarkerLayer(engine.layers.get("annotations"), map.size, {
    renderIcon,
    clusterBelowZoom: focusedMap?.splitZoom ?? APP_CONFIG.camera.maxZoom * splitPercent,
    keepGroups: Boolean(focusedMap?.missions),
    combineMatchingBelowZoom: APP_CONFIG.camera.maxZoom,
    combineMatchingRadius: 42,
  });
  const encounterLootLayer = focusedMap?.lootSpots && new EncounterLootLayer(engine.layers.register({ id: "encounter-loot", zIndex: 4 }), map.size, {
    renderIcon,
    getPins: () => lootLayer.laidOutMarkers.map(({ position }) => position),
    onMarkerClick: (marker) => details.show(marker),
  });
  const pinFocus = createPinFocus({
    layers: engine.layers,
    mapSize: map.size,
    note: document.querySelector("#map-focus-note"),
    renderIcon,
    onMarkerClick: (marker) => details.show(marker),
    onClear: () => {
      if (!pinFocus.current()) return legend.clearSearch();
      if (pinFocus.current().kind === "area") details.hide();
      else setFocus();
    },
  });
  const setFocus = (next) => {
    if (!next && !pinFocus.current()) return;
    pinFocus.set(next);
    if (next?.kind !== "spot") tools.markSpot();
    renderPins();
    details.refresh();
  };
  // The pins that one entry of an area summary stands for.
  const highlightFor = (cluster, kind, name, text) => {
    const key = `${cluster.id} ${kind} ${name}`;
    const recipe = kind === "recipe" && DAYS_GONE_RECIPES.find((entry) => entry.name === name);
    const resources = recipe && recipeResources(recipe);
    const fits = {
      item: (marker) => hasLegendRow(marker) && legendNameFor(marker) === name,
      type: (marker) => marker.type === name,
      recipe: (marker) => resources.has(resourceIdFor(marker)),
    }[kind];
    const isOn = () => pinFocus.current()?.key === key;
    return {
      isOn,
      toggle: () => {
        if (isOn()) return setFocus();
        const markers = cluster.members.filter(fits);
        setFocus({ key, kind: "area", markers, text: recipe ? `Ingredients for ${name}` : text });
        engine.fitBounds(boundsOf(markers), { insets: clearArea(), maxZoom: Math.max(engine.camera.zoom, 1.5) });
      },
    };
  };
  // The part of the map that open panels cover, so that pins land beside them.
  const coveredArea = () => {
    const panel = document.querySelector("#marker-details").getBoundingClientRect();
    if (phoneLayout.matches) return { bottom: panel.height };
    const { right } = engine.viewport.getBoundingClientRect();
    return { left: panel.width ? panel.right : 0, right: right - mapLegend.getBoundingClientRect().left };
  };
  // Also keeps a group of pins clear of the zoom buttons on phones.
  const clearArea = () => (phoneLayout.matches ? { ...coveredArea(), right: 56 } : coveredArea());
  // A cheese spot and its horde lead to each other.
  const hordeOf = ({ hordeId }) => hordeId && locationMarkers.find(({ id }) => id === hordeId);
  const cheeseSpotsOf = ({ id, type }) => (type === "horde" ? locationMarkers.filter(({ hordeId }) => hordeId === id) : []);
  const lootSpotsOf = ({ id, type }) => (type === "random_encounter" ? encounterLoot.filter(({ encounters }) => encounters.includes(id)) : []);
  // Zooms in on the loot of an encounter.
  const showLootSpots = (spots) => {
    if (!tools.hasLootSpots()) tools.showLootSpots();
    engine.fitBounds(boundsOf(spots), { insets: clearArea(), maxZoom: Math.max(engine.camera.zoom, 5) });
  };
  const openEncounterOf = async ({ encounters }) => {
    await loadWaitingLayers();
    const encounter = locationMarkers.find(({ id }) => encounters.includes(id));
    if (encounter) openPin(encounter);
  };
  // Close enough for the pin to stand on its own, without zooming out.
  const zoomForPin = (marker) => lootLayer.zoomForOwnPin(marker, Math.max(engine.camera.zoom, marker.viewZoom ?? focusedMap?.pinZoom ?? 1.5));
  const pinLink = (marker) => {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    if (marker.type === "spawn_area") url.searchParams.set("spot", `${marker.position.x},${marker.position.y}`);
    else url.searchParams.set("pin", marker.id);
    return url.href;
  };
  const zoomToCluster = ({ bounds }) => {
    details.hide();
    const zoom = engine.camera.zoom;
    engine.fitBounds(bounds, { insets: coveredArea(), maxZoom: Math.max(zoom * 1.8, lootLayer.clusterBelowZoom * 1.05) });
  };
  const toggleFound = (marker) => {
    found.toggle(marker.id);
    legend.refresh();
    renderPins();
    updateFocusedTools();
    details.refresh();
  };
  const detailActions = (marker) => {
    if (marker.encounters) return [
      ...(marker.type === "loot_cluster" && marker.encounters.length > 1
        ? marker.encounters.map((id) => locationMarkers.find((pin) => pin.id === id)).filter(Boolean).map((pin) => ({ label: `Show ${pin.title}`, onClick: () => openPin(pin) }))
        : [{ label: "Show the encounter", onClick: () => openEncounterOf(marker) }]),
      ...(marker.type === "loot_cluster" ? [] : [{ label: "Copy link", onClick: (button) => copyLink(button, pinLink(marker)) }]),
    ];
    if (marker.type === "loot_cluster") return marker.sameSpot ? [] : [{ label: "Zoom in here", primary: true, onClick: () => zoomToCluster(marker) }];
    if (marker.type === "loot_stack" || marker.horde) return [];
    const foundWord = foundWordFor(marker);
    const isOnlyMission = marker.mission && tools.missions?.isOnly(marker.mission.id);
    return [
      ...(marker.mission && tools.missions ? [{ label: isOnlyMission ? "Show the rest again" : marker.mission.kind === "Open world" ? "Only these pins" : "Only this mission", primary: !isOnlyMission, onClick: () => (isOnlyMission ? tools.missions.showRest() : tools.missions.only(marker.mission.id)) }] : []),
      ...(trackingMapFor(marker) ? [{ label: isFound(marker) ? `✓ ${foundWord[0].toUpperCase()}${foundWord.slice(1)}` : `Mark as ${foundWord}`, primary: !isFound(marker), pressed: isFound(marker), onClick: () => toggleFound(marker) }] : []),
      ...(lootSpotsOf(marker).length ? [{ label: "Show its loot", primary: true, onClick: () => showLootSpots(lootSpotsOf(marker)) }] : []),
      ...(hordeOf(marker) ? [{ label: "Show the horde", onClick: () => openPin(hordeOf(marker)) }] : []),
      ...cheeseSpotsOf(marker).map((spot, _, spots) => ({ label: spots.length > 1 ? `Cheese spot: ${spot.title}` : "Show the cheese spot", onClick: () => openPin(spot) })),
      ...(marker.loot ? [{ label: `See its ${marker.loot.count === 1 ? "item" : `${marker.loot.count} items`}`, primary: true, onClick: () => { window.location.href = new URL(`../mission-loot/?missions=${marker.loot.group}`, window.location.href).href; } }] : []),
      ...(marker.alsoOn ? [{ label: `Show on the ${focusedMapFor(marker.alsoOn).label}`, onClick: () => { window.location.href = pictureMapUrl(marker.alsoOn, marker.id); } }] : []),
      ...(marker.replacedBy ? [{ label: "Show what is here now", onClick: () => { window.location.href = new URL(`../../readonly/?pin=${marker.replacedBy}`, window.location.href).href; } }] : []),
      ...(marker.today ? [{ label: "Show on today's map", onClick: () => { window.location.href = new URL(`../../readonly/?x=${marker.today.x}&y=${marker.today.y}&z=1.5`, window.location.href).href; } }] : []),
      { label: "Copy link", onClick: (button) => copyLink(button, pinLink(marker)) },
    ];
  };
  // On phones the details cover the lower part of the map. Moves the map if they cover the chosen pin.
  const keepPinVisible = ({ position }) => {
    if (!phoneLayout.matches) return;
    setFiltersOpen(false);
    const { bottom } = coveredArea();
    const y = position.y * engine.camera.zoom + engine.camera.y;
    const lowest = engine.getViewportSize().height - bottom - 40;
    if (y > lowest) { engine.camera.panBy(0, lowest - y); engine.render(); }
  };
  const selectHorde = (marker) => {
    const horde = marker?.type === "horde" || (marker?.spots && !marker.horde) ? marker : marker?.horde ?? null;
    if (horde === selectedHorde) return;
    selectedHorde = horde;
    renderHordeSpots();
  };
  const details = createMarkerDetails({
    layer: { select: (id) => { lootLayer.select(id); encounterLootLayer?.select(id); pinFocus.select(id); } },
    getHighlight: highlightFor,
    renderIcon,
    getActions: detailActions,
    getHordeOf: hordeOf,
    onSelect: (marker) => {
      selectHorde(marker);
      // The highlight belongs to the open area summary. One of its own pins can be open too.
      if (pinFocus.current()?.kind === "area" && !(marker && (pinFocus.has(marker) || pinFocus.current().key.startsWith(marker.id)))) setFocus();
      if (focusedMap?.missions) drawRoute(engine.layers.get("routes"), map.size, marker);
      spawnLayer?.choose(marker);
      if (marker) keepPinVisible(marker);
    },
  });
  const showPin = (marker, { animate = true } = {}) => {
    setFiltersOpen(false);
    details.show(marker);
    const spots = marker.type === "horde" || (marker.spots && !marker.horde) ? hordeSpots(marker) : [];
    if (spots.length) engine.fitBounds(boundsOf([marker, ...spots]), { insets: clearArea(), maxZoom: zoomForPin(marker), animate });
    else engine.centerOn(marker.position, zoomForPin(marker), { insets: coveredArea(), animate });
  };
  const tools = createFocusedTools({
    map: focusedMap ?? FULL_MAP,
    root: document.querySelector("#focused-tools"),
    found,
    initialRecipe: sharedState.recipe,
    initialArea: sharedState.area,
    initialSpawns: sharedState.spawns,
    initialMissions: sharedState.missions,
    initialView: sharedState.view,
    initialEnemies: sharedState.enemies,
    initialLoot: sharedState.loot,
    initialLootSpots: sharedState.lootSpots,
    onHideFound: (hide) => { hideFound = hide; renderPins(); },
    onSelect: (marker) => showPin(marker),
    onKinds: (hidden) => { hiddenKinds = hidden; details.hide(); renderPins(); },
    onLootOnly: () => { details.hide(); renderPins(); },
    onLootSpots: () => {
      if (details.current()?.encounters) details.hide();
      renderEncounterLoot();
    },
    onArea: (kind) => { const area = areas?.animals[kind]; areaLayer.show(area?.cells, areas?.cellSize); },
    onSpawns: ({ chosen, night, view }) => {
      spawnLayer.show(view.cells);
      const names = chosen.size > 3 ? `${chosen.size} units` : [...chosen].join(" + ") || "Every unit";
      status.textContent = `${names}, ${night ? "at night" : "by day"}`;
      renderPins();
      if (details.current()?.type === "spawn_area") showSpawnSpot(details.current().position);
    },
    onSpawnSpot: (position) => showSpawnSpot(position, { center: true }),
    onStrength: (strength) => spawnLayer.setStrength(strength),
    onMissions: ({ focus }) => {
      details.hide();
      renderPins();
      if (!focus) return;
      mapLegend.scrollTop = 0;
      setFiltersOpen(false);
      engine.fitBounds(boundsOf(locationMarkers.filter((marker) => marker.mission.id === focus && isPinShown(marker))), { insets: clearArea(), maxZoom: 4 });
    },
    onRecipe: (recipe) => applyRecipe(recipe),
    onSpot: (spot, recipe) => {
      details.hide();
      if (!spot) return setFocus();
      const { position, radius, crafts, markers, contents } = spot;
      setFiltersOpen(false);
      setFocus({ key: "spot", kind: "spot", markers, circle: { position, radius }, text: `${recipe.name}: ${crafts} craft${crafts === 1 ? "" : "s"} in this circle`, detail: contents });
      tools.markSpot(spot);
      engine.fitBounds({ left: position.x - radius, right: position.x + radius, top: position.y - radius, bottom: position.y + radius }, { insets: coveredArea() });
    },
  });
  const areaLayer = createAreaLayer(engine.layers.get("routes"));
  let areas;
  const showAreas = async () => {
    try {
      areas = await loadAreas(focusedMap.areas);
      tools.setAreas(areas.animals);
    } catch (error) { console.warn(error); }
  };
  // The spawn heatmap. Its pins would cover the colours from afar, so they show up close.
  const SPAWN_PIN_ZOOM = 0.7;
  let spawnAreas;
  let spawnLayer;
  let spotsByPin = new Map();
  let spawnPinsShown = false;
  const isSpawnPinShown = (marker) => {
    if (!spawnAreas || !spawnPinsShown) return false;
    const { chosen, sources } = tools.getSpawns();
    return (spotsByPin.get(marker.id) ?? []).some(({ source, units, maybe = [] }) => sources.has(source) && (!chosen.size || [...units.map(({ name }) => name), ...maybe].some((name) => chosen.has(name))));
  };
  const showSpawnSpot = (position, { center = false } = {}) => {
    const spot = spawnAreas.at(position);
    const place = nearestPlace(spot.position);
    if (center) setFiltersOpen(false);
    details.show({ ...spot, id: `spawn-${spot.column}-${spot.row}`, type: "spawn_area", title: place ? `Near ${place.name}` : "Wilderness", chosen: tools.getSpawns().chosen, onOpen: (marker) => showPin(marker) });
    if (center) engine.centerOn(spot.position, Math.max(engine.camera.zoom, 0.8), { insets: coveredArea() });
  };
  const showSpawnHeat = async () => {
    try {
      const [data, unitsByPin, places, encounters, animals] = await Promise.all([loadAreas(focusedMap.heat), loadEncounterUnits(), loadUnitSpots(), loadOptionalLayer("encounters"), loadOptionalLayer("animals")]);
      loadingNote.hide();
      const ofType = (type) => locationMarkers.filter((marker) => marker.type === type);
      const spots = spawnSpots({ encounters: [...ofType("random_encounter"), ...encounters], unitsByPin, places, hordes: ofType("horde"), animals });
      locationMarkers = [...locationMarkers, ...encounters, ...animals];
      spots.filter(({ marker }) => marker).forEach((spot) => spotsByPin.set(spot.marker.id, [...(spotsByPin.get(spot.marker.id) ?? []), spot]));
      const areas = createSpawnAreas(data, spots);
      spawnLayer = createSpawnHeatLayer(engine.layers.get("routes"), areas.cellSize);
      spawnLayer.setZoom(engine.camera.zoom);
      spawnPinsShown = engine.camera.zoom >= SPAWN_PIN_ZOOM;
      spawnAreas = areas;
      tools.setSpawns(areas);
      if (sharedState.spot) showSpawnSpot({ x: sharedState.spot[0], y: sharedState.spot[1] }, { center: !sharedState.hasView });
      const linkedPin = sharedState.pin && locationMarkers.find(({ id }) => id === sharedState.pin);
      if (linkedPin) showPin(linkedPin, { animate: false });
    } catch (error) {
      console.warn(error);
      loadingNote.fail("The heatmap couldn't load.", () => { loadingNote.hide(); showSpawnHeat(); });
    }
  };
  const updateFocusedTools = () => tools.update({ lootMarkers: publishedMarkers, locationMarkers });
  // Shows only the ingredients of the recipe, or every ingredient without one.
  const applyRecipe = (recipe, { keepDetails = false } = {}) => {
    if (!keepDetails) details.hide();
    setFocus();
    if (!recipe) return legend.setState();
    const resources = recipeResources(recipe);
    legend.setState({ titles: [...new Set(publishedMarkers.filter((marker) => resources.has(resourceIdFor(marker))).map(legendNameFor))], spawn: legend.getState().spawn, container: legend.getState().container });
  };
  lootLayer.onMarkerClick = (marker) => details.show(marker);
  // The feeding and water spots of the selected horde.
  const locationLayer = new MapMarkerLayer(engine.layers.get("regions"), map.size, {
    renderIcon,
    onMarkerClick: (marker) => details.show(marker),
  });
  const overlayLayer = new MapMarkerLayer(engine.layers.get("entities"), map.size, { renderIcon: renderDaysGoneMarkerIcon });
  const legend = createLootLegend({
    showSpawnFilter: !focusedMap || Boolean(focusedMap.spawnFilter),
    showItems: hasLootRows,
    isFound: focusedMap?.trackFound && isFound,
    startHidden: LOOT_LEGEND_GROUPS.filter(({ section }) => startsOff.sections.includes(section)).flatMap(({ items }) => items),
    sectionMaps: focusedMap ? {} : { Collectibles: focusedMapFor("collectibles"), Herbs: focusedMapFor("herbs") },
    countOther: (term) => (focusedMap ? 0 : countLocationMatches(term)),
    onSearch: (term) => {
      searchTerm = focusedMap ? "" : term;
      renderRandomEncounterFilters();
      renderLocationFilters();
    },
    onOnlyMatches: (term) => showOnlyLocations(term),
    onMatchesShown: async () => {
      setFiltersOpen(false);
      details.hide();
      await locationsReady;
      if (legend.onlyShows() && shownPins.length) engine.fitBounds(boundsOf(shownPins), { insets: clearArea(), maxZoom: Math.max(engine.camera.zoom, 1.5) });
    },
    onShowAll: (shown) => {
      if (shown) loadWaitingLayers();
      LOCATION_FILTERS.forEach(([type]) => { if (shown) hiddenLocationTypes.delete(type); else hiddenLocationTypes.add(type); });
      visibleEncounterKinds = new Set(shown ? RANDOM_ENCOUNTER_KINDS.map(([kind]) => kind) : []);
      if (randomEncountersToggle) randomEncountersToggle.checked = shown;
      if (!shown) {
        ownLayers.forEach(({ checkbox }) => { checkbox.checked = false; });
        linkedHiddenPin = undefined;
      }
      renderRandomEncounterFilters();
      renderLocationFilters();
      renderHordeSpots();
    },
    onChange: (visibleMarkers) => {
      visibleLootMarkers = visibleMarkers;
      renderPins();
    },
  });
  // The rows for places and encounters follow the search like the loot rows do.
  let searchTerm = "";
  let locationsBefore;
  let locationsReady;
  let shownPins = [];
  const fitsLabel = (label, term = searchTerm) => !term || matchesSearch(label, term);
  const encounterKindsFor = (term) => RANDOM_ENCOUNTER_KINDS.filter(([, label]) => fitsLabel(ENCOUNTERS_LABEL, term) || fitsLabel(label, term)).map(([kind]) => kind);
  const countWaiting = () => [...waitingLayers].reduce((sum, { count }) => sum + count, 0);
  const countLocationMatches = (term) => {
    const types = new Set(LOCATION_FILTERS.filter(([, label]) => fitsLabel(label, term)).map(([type]) => type));
    const kinds = new Set(encounterKindsFor(term));
    // The kinds of encounters that haven't loaded yet are unknown until then.
    if (kinds.size) loadWaitingLayers();
    const inLayers = ownLayers.filter(({ layer }) => fitsLabel(layer.label, term)).reduce((sum, { layer, markers }) => sum + (markers.length || layer.count), 0);
    return inLayers + locationMarkers.filter((marker) => types.has(marker.type) || (marker.type === "random_encounter" && kinds.has(randomEncounterKind(marker)))).length;
  };
  // With a term, only the places and encounters that fit it. Without one, those from before.
  const showOnlyLocations = (term) => {
    if (focusedMap || (!term && !locationsBefore)) return;
    locationsBefore ??= { types: [...hiddenLocationTypes], kinds: visibleEncounterKinds, encounters: randomEncountersToggle.checked, layers: ownLayers.filter(({ checkbox }) => checkbox.checked), pin: linkedHiddenPin };
    const kinds = term ? encounterKindsFor(term) : [];
    hiddenLocationTypes.clear();
    (term ? LOCATION_FILTERS.filter(([, label]) => !fitsLabel(label, term)).map(([type]) => type) : locationsBefore.types).forEach((type) => hiddenLocationTypes.add(type));
    visibleEncounterKinds = term ? new Set(kinds) : locationsBefore.kinds;
    randomEncountersToggle.checked = term ? kinds.length > 0 : locationsBefore.encounters;
    ownLayers.forEach((own) => { own.checkbox.checked = term ? fitsLabel(own.layer.label, term) : locationsBefore.layers.includes(own); });
    linkedHiddenPin = term ? undefined : locationsBefore.pin;
    locationsReady = Promise.all([randomEncountersToggle.checked && loadWaitingLayers(), ...ownLayers.filter(({ checkbox }) => checkbox.checked).map((own) => own.load())]);
    if (!term) locationsBefore = undefined;
    renderRandomEncounterFilters();
    renderLocationFilters();
    renderHordeSpots();
  };
  const updatePlaceNames = () => placeNames.update(engine.camera.zoom, lootLayer.laidOutMarkers);
  const isEncounterShown = (marker) => showRandomEncounters && randomEncountersToggle?.checked && visibleEncounterKinds.has(randomEncounterKind(marker));
  const isKindShown = (marker) => !hiddenKinds.has(focusedMap?.kindFilter?.(marker));
  const isLootShown = (marker) => !tools.isLootOnly() || focusedMap.lootFilter(marker);
  const isPinShown = (marker) => {
    if (focusedMap?.heat) return isSpawnPinShown(marker);
    if (focusedMap?.missions) return tools.missions.isShown(marker);
    if (hideFound && isFound(marker)) return false;
    if (marker.type === "random_encounter") return isEncounterShown(marker) && isKindShown(marker) && isLootShown(marker);
    if (hasLegendRow(marker)) return true;
    return marker.type !== "fast_travel_arrival" && !hiddenLocationTypes.has(marker.type) && isKindShown(marker);
  };
  // Loot shows together with its encounter.
  const renderEncounterLoot = () => {
    if (!encounterLootLayer) return;
    const shown = new Set(shownPins.map(({ id }) => id));
    encounterLootLayer.render(tools.hasLootSpots() ? encounterLoot.filter(({ encounters }) => encounters.some((id) => shown.has(id))) : []);
  };
  const renderPins = () => {
    const ownPins = ownLayers.filter(({ checkbox }) => checkbox.checked).flatMap(({ markers }) => markers);
    const pins = [
      ...visibleLootMarkers.filter(isPinShown),
      ...(showLocations || showRandomEncounters ? locationMarkers.filter((marker) => (showLocations || marker.type === "random_encounter") && isPinShown(marker)) : []),
      ...ownPins,
    ];
    // Extra pins count towards the total. A linked pin of a published kind is in it already.
    let ownCount = ownPins.length;
    if (linkedHiddenPin && !pins.some(({ id }) => id === linkedHiddenPin.id)) {
      pins.push(linkedHiddenPin);
      if (![...publishedMarkers, ...locationMarkers].some(({ id }) => id === linkedHiddenPin.id)) ownCount += 1;
    }
    shownPins = pins;
    lootLayer.render(pinFocus.take(pins, lootLayer.element));
    renderEncounterLoot();
    updatePlaceNames();
    const onlyShows = legend.onlyShows();
    pinFocus.showNote(onlyShows ? { text: `Only “${onlyShows}”: ${pins.length.toLocaleString("en")} pin${pins.length === 1 ? "" : "s"}` } : undefined);
    if (!dataLoaded || focusedMap?.heat) return;
    const total = publishedMarkers.length + locationMarkers.filter((marker) => marker.type !== "fast_travel_arrival" && (!focusedMap?.missions || tools.missions.isVisible(marker))).length + ownCount + countWaiting();
    const { spawn, container } = legend.getState();
    const count = (number) => number.toLocaleString("en");
    // These two filters are about loot, so their count leaves out places and encounters.
    const lootOnly = [spawn !== "all" && `${spawn} only`, CONTAINER_GROUPS.find(([group]) => group === container)?.[1].replace(/^(?!NERO)./, (letter) => letter.toLowerCase())].filter(Boolean);
    if (lootOnly.length) status.textContent = `${count(visibleLootMarkers.length)} of ${count(publishedMarkers.length)} loot pins shown, ${lootOnly.join(", ")}`;
    else status.textContent = pins.length === total ? `${count(total)} pins` : `${count(pins.length)} of ${count(total)} pins shown`;
  };
  const renderHordeSpots = () => locationLayer.render(selectedHorde && (!hiddenLocationTypes.has("horde") || selectedHorde === linkedHiddenPin) ? hordeSpots(selectedHorde) : []);
  randomEncountersToggle?.addEventListener("change", () => {
    // Ticking the row after Hide all brings the kinds back that are on at the start.
    if (randomEncountersToggle.checked && !visibleEncounterKinds.size) {
      visibleEncounterKinds = new Set(STARTING_ENCOUNTER_KINDS);
      renderRandomEncounterFilters();
    }
    if (randomEncountersToggle.checked) loadWaitingLayers();
    renderPins();
  });

  let encountersDropdown;
  if (randomEncounterKindsRoot && randomEncountersToggle) {
    const row = randomEncountersToggle.closest("label");
    if (!focusedMap) row.querySelector("#random-encounters-icon + span").append(" ", createMapLink(focusedMapFor("random-encounters")));
    const position = document.createComment("");
    row.before(position);
    encountersDropdown = createLegendDropdown({ label: row, list: randomEncounterKindsRoot, name: ENCOUNTERS_LABEL, onToggle: (open) => { if (open) loadWaitingLayers(); } });
    position.replaceWith(encountersDropdown);
  }
  const locationFiltersRoot = document.createElement("div");
  const locationLayersRoot = document.createElement("div");
  randomEncounterKindsRoot?.after(locationFiltersRoot, locationLayersRoot);
  const renderLocationFilters = () => {
    locationFiltersRoot.replaceChildren(...LOCATION_FILTERS.flatMap(([type, label, mapId]) => {
      const count = locationMarkers.filter((marker) => marker.type === type).length;
      if (!showLocations || !count || !fitsLabel(label)) return [];
      const item = document.createElement("label");
      item.className = "map-legend__item";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.checked = !hiddenLocationTypes.has(type);
      checkbox.addEventListener("change", () => { checkbox.checked ? hiddenLocationTypes.delete(type) : hiddenLocationTypes.add(type); renderPins(); renderHordeSpots(); });
      const icon = document.createElement("span"); icon.className = "map-legend__icon"; icon.innerHTML = renderDaysGoneMarkerIcon({ type, title: label });
      const text = document.createElement("span"); text.textContent = label;
      if (mapId && !focusedMap) text.append(" ", createMapLink(focusedMapFor(mapId)));
      const badge = document.createElement("span"); badge.className = "map-legend__count"; badge.textContent = String(count);
      item.append(checkbox, icon, text, badge);
      return [item];
    }));
    ownLayers.forEach(({ layer, row }) => { if (row) row.hidden = !fitsLabel(layer.label); });
    const hasRows = locationFiltersRoot.children.length > 0 || ownLayers.some(({ row }) => row && !row.hidden) || !encountersDropdown?.hidden;
    if (!focusedMap) document.querySelector("#map-locations-heading").hidden = !hasRows;
  };

  // Adds the pins of the extra layers to the published ones.
  const loadExtraPins = async () => {
    let pins;
    try {
      pins = (await Promise.all(extraLayers.map(({ file }) => loadOptionalLayer(file)))).flat().filter((marker) => !focusedMap || focusedMap.matches(marker));
    } catch (error) {
      console.warn(error);
      loadingNote.fail("Some pins couldn't load.", () => { loadingNote.hide(); loadExtraPins(); });
      return;
    }
    if (!pins.length) return openHiddenPin();
    const loot = pins.filter(hasLegendRow);
    publishedMarkers = [...publishedMarkers, ...loot];
    locationMarkers = [...locationMarkers, ...pins.filter((marker) => !hasLegendRow(marker))];
    renderRandomEncounterFilters();
    renderLocationFilters();
    legend.addMarkers(loot);
    updateFocusedTools();
    if (tools.getRecipe() && !sharedState.titles) applyRecipe(tools.getRecipe(), { keepDetails: true });
    const linkedPin = sharedState.pin && pins.find(({ id }) => id === sharedState.pin);
    if (linkedPin) openLinkedPin(linkedPin);
    if (encounterLootLayer) await loadEncounterLoot();
    if (!linkedPin) openHiddenPin();
  };
  // Loads after the pins, so that they never wait for it.
  const loadEncounterLoot = async () => {
    try {
      encounterLoot = await loadOptionalLayer(focusedMap.lootSpots);
    } catch (error) { return console.warn(error); }
    renderEncounterLoot();
    details.refresh();
    const linked = encounterLoot.find(({ id }) => id === sharedState.pin);
    if (!linked) return;
    const encounter = locationMarkers.find(({ id }) => linked.encounters.includes(id));
    if (encounter && !isKindShown(encounter)) tools.showKind(focusedMap.kindFilter(encounter));
    if (!tools.hasLootSpots()) tools.showLootSpots();
    details.show(linked);
    engine.centerOn(linked.position, Math.max(engine.camera.zoom, LOOT_SPOT_ZOOM * 2), { insets: coveredArea(), animate: false });
  };
  // Shows a pin, also when its kind is off.
  const openPin = (pin, options) => {
    if (!shownPins.some(({ id }) => id === pin.id)) {
      linkedHiddenPin = pin;
      renderPins();
    }
    showPin(pin, options);
  };
  const openLinkedPin = (pin) => {
    if (!isKindShown(pin)) tools.showKind(focusedMap.kindFilter(pin));
    if (!isLootShown(pin)) tools.showWithoutLoot();
    return (focusedMap ? showPin : openPin)(pin, { animate: false });
  };
  // Layers that the full map only needs once their pins are ticked, searched for or linked to.
  let waitingLoad;
  const loadWaitingLayers = () => {
    if (!waitingLayers.size) return waitingLoad;
    waitingLoad ??= (async () => {
      const layers = [...waitingLayers];
      try {
        const pins = (await Promise.all(layers.map(({ file }) => loadOptionalLayer(file)))).flat();
        layers.forEach((layer) => waitingLayers.delete(layer));
        locationMarkers = [...locationMarkers, ...pins];
        renderRandomEncounterFilters();
        legend.refresh();
        renderPins();
      } catch (error) {
        console.warn(error);
        waitingLoad = undefined;
        loadingNote.fail("The random encounters couldn't load.", () => { loadingNote.hide(); loadWaitingLayers(); });
      }
    })();
    return waitingLoad;
  };
  // Layers that don't belong in another row get their own on the full map.
  const createOwnLayerRow = (own) => {
    const { layer, checkbox } = own;
    const item = document.createElement("label");
    item.className = "map-legend__item";
    checkbox.type = "checkbox";
    checkbox.dataset.optionalLayer = layer.id;
    own.row = item;
    own.load = async () => {
      try {
        if (checkbox.checked && !own.markers.length) own.markers = await loadOptionalLayer(layer.file);
      } catch (error) {
        console.warn(error);
        checkbox.checked = false;
        status.textContent = `${layer.label} couldn't load. Try again.`;
        return;
      }
      renderPins();
    };
    checkbox.addEventListener("change", own.load);
    const icon = document.createElement("span"); icon.className = "map-legend__icon"; icon.innerHTML = renderDaysGoneMarkerIcon(layer.icon);
    const text = document.createElement("span"); text.textContent = layer.label;
    if (layer.id === "animals") text.append(" ", createMapLink(focusedMapFor("animals")));
    item.append(checkbox, icon, text);
    locationLayersRoot.append(item);
    if (!sharedState.layers.includes(layer.id)) return;
    checkbox.checked = true;
    own.load();
  };
  // A link to a pin of a layer that is off still opens it, and shows that pin alone.
  const openHiddenPin = async () => {
    if (!showOptionalLayers || !sharedState.pin || focusedMap?.heat || details.current()?.id === sharedState.pin || [...publishedMarkers, ...locationMarkers].some(({ id }) => id === sharedState.pin)) return;
    const layers = await Promise.all(OPTIONAL_LAYERS.filter((layer) => !layer.merged || waitingLayers.has(layer)).map(({ file }) => loadOptionalLayer(file).catch(() => [])));
    linkedHiddenPin = layers.flat().find(({ id }) => id === sharedState.pin);
    if (!linkedHiddenPin) return;
    if (linkedHiddenPin.type === "random_encounter") await loadWaitingLayers();
    renderPins();
    showPin(linkedHiddenPin, { animate: false });
  };

  const renderRandomEncounterFilters = () => {
    if (!randomEncounterKindsRoot) return;
    if (randomEncountersCount) randomEncountersCount.textContent = String(locationMarkers.filter((marker) => marker.type === "random_encounter").length + countWaiting());
    const shownKinds = encounterKindsFor(searchTerm);
    if (!focusedMap && encountersDropdown) {
      encountersDropdown.hidden = !shownKinds.length;
      if (searchTerm && shownKinds.length < RANDOM_ENCOUNTER_KINDS.length) encountersDropdown.setOpen(true);
    }
    randomEncounterKindsRoot.replaceChildren(...RANDOM_ENCOUNTER_KINDS.flatMap(([kind, label]) => {
      const countKind = (markers) => markers.filter((marker) => marker.type === "random_encounter" && randomEncounterKind(marker) === kind).length;
      const count = countKind(locationMarkers);
      if (!count || !shownKinds.includes(kind)) return [];
      const item = document.createElement("label");
      item.className = "map-legend__item map-legend__item--subfilter";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox"; checkbox.checked = visibleEncounterKinds.has(kind);
      checkbox.addEventListener("change", () => { checkbox.checked ? visibleEncounterKinds.add(kind) : visibleEncounterKinds.delete(kind); renderPins(); });
      const icon = document.createElement("span"); icon.className = "map-legend__icon"; icon.innerHTML = renderDaysGoneMarkerIcon({ type: "random_encounter", title: label });
      const text = document.createElement("span"); text.textContent = label;
      const badge = document.createElement("span"); badge.className = "map-legend__count"; badge.textContent = String(count);
      item.append(checkbox, icon, text, badge);
      return [item];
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
    updatePlaceNames();
  });
  // Opens the pin, the pins or the tools this link or map is about.
  const openStartView = () => {
    const pins = [...publishedMarkers, ...locationMarkers];
    const pin = sharedState.pin && pins.find(({ id }) => id === sharedState.pin);
    if (pin?.mission && tools.missions && !isPinShown(pin)) {
      tools.missions.show(pin);
      renderPins();
    }
    if (pin) return openLinkedPin(pin);
    if (sharedState.hasView) return;
    if ((focusedMap?.recipes && !sharedState.recipe) || (focusedMap?.heat && !sharedState.spawns.units.length && !sharedState.spot)) setFiltersOpen(true);
    const shown = focusedMap?.missions ? pins.filter(isPinShown) : pins;
    if (!(focusedMap?.pinList || focusedMap?.kindFilter || focusedMap?.missions) || !shown.length) return;
    engine.fitBounds(boundsOf(shown), { insets: clearArea(), maxZoom: 1.2, animate: false });
  };
  if (focusedMap) {
    document.querySelector("#map-legend-eyebrow").hidden = true;
    document.querySelector("#map-legend-title").textContent = focusedMap.label;
    if (focusedMap.picture) document.querySelector(".map-controls").before(createPictureMapSwitch(focusedMap));
    if (focusedMap.picture) ["#map-legend-search", ".map-legend__names", ".map-hud"].forEach((selector) => { document.querySelector(selector).hidden = true; });
    if (!hasLootRows) Object.assign(document.querySelector("#legend-search-input"), { placeholder: "Search places…", ariaLabel: "Search places" });
    document.querySelector(".map-legend > .map-legend__actions").hidden = !hasLootRows;
    if (mobileFiltersToggle) mobileFiltersToggle.textContent = focusedMap.pinList ? "List" : focusedMap.recipes ? "Recipes" : focusedMap.heat ? "Choose" : focusedMap.missions ? "Missions" : "Filters";
    if (focusedMap.splitZoom || focusedMap.heat) [clusterZoomInput, document.querySelector('label[for="cluster-zoom"]')].forEach((element) => { element.hidden = true; });
  }
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (details.isOpen()) details.hide();
    else setFiltersOpen(false);
  });
  // Arrow keys and plus or minus move the map while it has focus.
  engine.viewport.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const pan = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }[event.key];
    if (pan) { engine.stopAnimation(); engine.camera.panBy(...pan); engine.requestRender(); }
    else if (event.key === "+" || event.key === "=") engine.zoomIn();
    else if (event.key === "-") engine.zoomOut();
    else return;
    event.preventDefault();
  });
  engine.onCameraChange = (camera) => {
    locationLayer.setZoom(camera.zoom);
    overlayLayer.setZoom(camera.zoom);
    pinFocus.setView(camera, engine.getViewportSize());
    if (focusedMap?.missions) engine.layers.get("routes").style.setProperty("--route-scale", String(1 / camera.zoom));
    spawnLayer?.setZoom(camera.zoom);
    if (spawnAreas && spawnPinsShown !== camera.zoom >= SPAWN_PIN_ZOOM) {
      spawnPinsShown = !spawnPinsShown;
      renderPins();
    }
    lootLayer.setView(camera, engine.getViewportSize());
    encounterLootLayer?.setView(camera, engine.getViewportSize());
    updatePlaceNames();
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
    const search = legend.onlyShows();
    if (search) url.searchParams.set("find", search);
    if (filters.hasCustomSelection && !search) {
      url.searchParams.set("selection", filters.except ? "except" : "custom");
      filters.titles.forEach((title) => url.searchParams.append("item", title));
    }
    const recipe = tools.getRecipe();
    if (recipe) url.searchParams.set("recipe", recipe.id);
    if (tools.getArea()) url.searchParams.set("area", tools.getArea());
    const spawns = tools.getSpawns();
    if (spawns) {
      spawns.chosen.forEach((name) => url.searchParams.append("unit", name));
      if (!spawns.night) url.searchParams.set("time", "day");
      if (spawns.together) url.searchParams.set("together", "1");
      spawns.without.forEach((source) => url.searchParams.append("without", source));
    }
    const missions = tools.missions?.getChoice();
    if (missions) url.searchParams.set(missions.except ? "without-missions" : "missions", missions.ids.join("."));
    if (tools.missions && tools.missions.getView() !== "now") url.searchParams.set("view", tools.missions.getView());
    if (tools.missions?.hasEnemies()) url.searchParams.set("enemies", "1");
    if (tools.isLootOnly()) url.searchParams.set("loot", "1");
    if (encounterLootLayer && !tools.hasLootSpots()) url.searchParams.set("loot-spots", "0");
    if (!focusedMap && !search) {
      if (randomEncountersToggle.checked) url.searchParams.append("show", "random_encounter");
      LOCATION_FILTERS.filter(([type]) => !hiddenLocationTypes.has(type)).forEach(([type]) => url.searchParams.append("show", type));
    }
    if (!search) ownLayers.filter(({ checkbox }) => checkbox.checked).forEach(({ layer }) => url.searchParams.append("layer", layer.id));
    if (filters.spawn !== "all") url.searchParams.set("spawn", filters.spawn);
    if (filters.container !== "any") url.searchParams.set("in", filters.container);
    await copyLink(share, url.href);
  });

  const showPublishedMap = ({ lootMarkers, locationMarkers: nextLocationMarkers, changeTexts }) => {
    publishedMarkers = lootMarkers;
    locationMarkers = nextLocationMarkers;
    legend.setMarkers(lootMarkers);
    legend.setState(sharedState);
    updateFocusedTools();
    if (changeTexts) tools.missions?.setTexts(changeTexts);
    if (focusedMap?.areas) showAreas();
    if (focusedMap?.picture) loadAreas(focusedMap.layer).then((data) => {
      if (data.texts) tools.setTexts(data.texts);
      if (data.shapes) drawShapes(engine.layers.get("routes"), map.size, data.shapes);
    }).catch((error) => console.warn(error));
    if (tools.getRecipe() && !sharedState.titles) applyRecipe(tools.getRecipe());
    const randomEncounters = locationMarkers.filter((marker) => marker.type === "random_encounter");
    const hasEncounters = showRandomEncounters && !focusedMap?.kindFilter && !focusedMap?.heat && !focusedMap?.missions && randomEncounters.length > 0;
    const hasLocations = hasEncounters || (!focusedMap && locationMarkers.length > 0);
    if (randomEncountersFilter) randomEncountersFilter.hidden = !hasLocations;
    document.querySelector("#map-locations-heading").hidden = !hasLocations;
    randomEncountersToggle?.closest(".map-legend__dropdown")?.toggleAttribute("hidden", !hasEncounters);
    if (randomEncountersIcon && randomEncounters[0]) randomEncountersIcon.innerHTML = renderDaysGoneMarkerIcon({ ...randomEncounters[0], note: "" });
    renderRandomEncounterFilters();
    renderLocationFilters();
    ownLayers.forEach(createOwnLayerRow);
    dataLoaded = true;
    if (randomEncountersToggle?.checked) loadWaitingLayers();
    if (sharedState.find && !focusedMap?.picture) legend.showOnly(sharedState.find);
    renderPins();
    openStartView();
    loadingNote.hide();
    loadExtraPins();
    if (focusedMap?.heat) showSpawnHeat();
    onReady?.({ engine, map, markers: lootMarkers, locationMarkers, lootLayer, locationLayer, overlayLayer, details, setMapClickHandler });
  };
  const load = async () => {
    loadingNote.loading(load);
    status.textContent = "Loading published map";
    try {
      const publishedMap = await loadPublishedMap({ focusedMap });
      // A second try can overtake a slow first one.
      if (!dataLoaded) showPublishedMap(publishedMap);
    } catch (error) {
      console.warn(error);
      if (dataLoaded) return;
      status.textContent = "Map data couldn't load";
      loadingNote.fail("The pins couldn't load.", load);
    }
  };
  load();

  function setMapClickHandler(handler) { mapClickHandler = handler; }
  return { engine, map, getMarkers: () => publishedMarkers, lootLayer, locationLayer, overlayLayer, details, setMapClickHandler };
}

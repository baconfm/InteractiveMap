import { readSetting, writeSetting } from "./safe-storage.js";
import { PUBLISHED_MAP_DATA_URL } from "../data/games/days-gone/published-map-source.js";
import { canonicalLootItemName } from "../data/games/days-gone/loot-item-icons.js";

const assetUrl = (path) => new URL(`../../${path}`, import.meta.url).href;

export function dedupeMarkers(markers) {
  const markerIds = new Set();
  return markers.filter((marker) => {
    if (!marker?.id || markerIds.has(marker.id)) return false;
    markerIds.add(marker.id);
    return true;
  });
}

// A focused map has its own small data file. Without one, its pins are picked from the full map.
export async function loadPublishedMap({ focusedMap } = {}) {
  if (focusedMap?.missions) return { lootMarkers: [], ...(await loadMissionPins(focusedMap.layer)) };
  if (focusedMap?.layer) return { lootMarkers: [], locationMarkers: await loadLayerFile(focusedMap.layer) };
  let lootMarkers;
  let locationMarkers = [];
  if (PUBLISHED_MAP_DATA_URL) {
    const response = await fetch(PUBLISHED_MAP_DATA_URL);
    if (!response.ok) throw new Error("No published snapshot found.");
    const snapshot = await response.json();
    lootMarkers = snapshot.publishedLootMarkers;
    locationMarkers = snapshot.mapLocations ?? [];
  } else {
    const manifestResponse = await fetch(assetUrl("assets/games/days-gone/regions/manifest.json"), { cache: "no-store" });
    if (manifestResponse.ok) {
      const manifest = await manifestResponse.json();
      const version = String(manifest.generatedAt ?? manifest.version ?? "");
      const focusedSource = focusedMap && manifest.maps?.find(({ id }) => id === focusedMap.id);
      const sources = focusedSource ? [{ ...focusedSource, label: focusedMap.label }] : manifest.regions;
      const cachedVersion = readSetting("days-gone-map-data-version");
      const snapshots = await Promise.all(sources.map(async (region) => {
        const url = new URL(assetUrl(region.path));
        if (version && version !== cachedVersion) url.searchParams.set("v", version);
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Could not load ${region.label}.`);
        return response.json();
      }));
      if (version) writeSetting("days-gone-map-data-version", version);
      lootMarkers = snapshots.flatMap((snapshot) => snapshot.markers ?? []);
      locationMarkers = snapshots.flatMap((snapshot) => snapshot.locations ?? []);
    } else {
      const response = await fetch(assetUrl("assets/games/days-gone/published-map.json"));
      if (!response.ok) throw new Error("No published snapshot found.");
      const snapshot = await response.json();
      lootMarkers = snapshot.publishedLootMarkers;
      locationMarkers = snapshot.mapLocations ?? [];
    }
  }
  if (!Array.isArray(lootMarkers) || !Array.isArray(locationMarkers)) throw new Error("Published map data is invalid.");
  if (focusedMap) {
    lootMarkers = lootMarkers.filter(focusedMap.matches);
    locationMarkers = locationMarkers.filter(focusedMap.matches);
  }
  const normalizedLootMarkers = lootMarkers.map((marker) => ({ ...marker, title: canonicalLootItemName(marker.title) }));
  return { lootMarkers: dedupeMarkers(normalizedLootMarkers), locationMarkers: dedupeMarkers(locationMarkers) };
}

const layerFiles = new Map();

async function fetchLayerFile(name) {
  const response = await fetch(assetUrl(`assets/games/days-gone/optional-layers/${name}.json`), { cache: "no-cache" });
  if (!response.ok) throw new Error(`Could not load the ${name} layer.`);
  const { markers, missions } = await response.json();
  if (!missions) return dedupeMarkers(markers);
  // Mission loot names its mission by id. Each pin gets the mission itself, with its place in the list.
  const missionsById = new Map(missions.map((mission, order) => [mission.id, { ...mission, order }]));
  return dedupeMarkers(markers).map((marker) => ({ ...marker, mission: missionsById.get(marker.mission), oneTimeSpawn: false }));
}

// Layers that share a file download it once. A failed download can be tried again.
function loadLayerFile(name) {
  if (!layerFiles.has(name)) layerFiles.set(name, fetchLayerFile(name).catch((error) => { layerFiles.delete(name); throw error; }));
  return layerFiles.get(name);
}

// Mission loot, plus the enemies and what changed since launch. Without that second file the loot still shows.
async function loadMissionPins(name) {
  const [loot, changes] = await Promise.all([loadLayerFile(name), loadAreas("mission-changes").catch((error) => { console.warn(error); })]);
  if (!changes) return { locationMarkers: loot };
  const missions = new Map(loot.map(({ mission }) => [mission.id, mission]));
  // Missions without loot come right after another one, or open the list. The rest closes it.
  changes.missions.forEach(({ after, first, ...mission }, index) => missions.set(mission.id, { ...mission, order: after ? missions.get(after).order + 0.01 : first ? -1 : 1000 + index }));
  const added = new Set(changes.added);
  return {
    locationMarkers: dedupeMarkers([
      ...loot.map((marker) => (added.has(marker.id) ? { ...marker, change: "added" } : marker)),
      ...changes.markers.map((marker) => ({ ...marker, mission: missions.get(marker.mission), oneTimeSpawn: false })),
    ]),
    changeTexts: changes.texts,
  };
}

// Likelihood areas for a focused map, by kind.
export async function loadAreas(name) {
  const response = await fetch(assetUrl(`assets/games/days-gone/optional-layers/${name}.json`), { cache: "no-cache" });
  if (!response.ok) throw new Error(`Could not load ${name}.`);
  return response.json();
}

// The units that random encounters bring, by pin id: { id: { units: [[unit, most at once or null], ...], maybe, note } }.
export async function loadEncounterUnits() {
  return (await loadAreas("encounter-units")).pins;
}

// The units at ambush camps, infestation nests and NERO checkpoints, as entries for spawnSpots().
export async function loadUnitSpots() {
  return (await loadAreas("unit-spots")).spots;
}

// Collectibles other than herbs can be picked up once.
const isNamedCollectible = ({ type }) => type.startsWith("collectible_") && !["collectible_plant", "collectible_mushroom"].includes(type);

// Pins from the game files, marked so that the code can tell them from the published ones.
export async function loadOptionalLayer(file) {
  return (await loadLayerFile(file)).map((marker) => ({ ...marker, optional: true, ...(isNamedCollectible(marker) && { oneTimeSpawn: true }) }));
}

export async function loadPublishedMarkers() {
  return (await loadPublishedMap()).lootMarkers;
}

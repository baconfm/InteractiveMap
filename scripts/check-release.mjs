// Read-only release check: node scripts/check-release.mjs
// Compares cloudflare-upload/ with the source, validates the map data and warns before size limits are reached.
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LOOT_LEGEND_GROUPS, hasLegendRow, legendNameFor } from "../src/data/games/days-gone/loot-legend.js";
import { daysGoneMap } from "../src/data/games/days-gone/map.js";
import { FOCUSED_MAPS } from "../src/data/games/days-gone/focused-maps.js";
import { OPTIONAL_LAYERS } from "../src/data/games/days-gone/optional-layers.js";
import { focusedMapData, focusedMapPage, startPage } from "./build-focused-maps.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundleRoot = join(projectRoot, "cloudflare-upload");
const dataRoot = "assets/games/days-gone";
// These differ on purpose, or are not part of the public map.
const IGNORED = new Set(["README.md", "src/main.js"]);
const MEBIBYTE = 1024 * 1024;
const MAX_FILE_BYTES = 25 * MEBIBYTE; // Cloudflare static asset limit.
const MAX_FILES = 20_000; // Cloudflare free plan limit.
const MAX_STORAGE_CHARACTERS = 5 * MEBIBYTE; // Browser localStorage limit, used by the editor.
const MAX_PUBLISH_CHARACTERS = 15_000_000; // Limit in local-map-server.mjs.

const errors = [];
const warnings = [];
const listFiles = async (root) => (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath ?? entry.path, entry.name)).replaceAll("\\", "/"));
const read = (path) => readFile(path).catch(() => undefined);
const readJson = async (path) => JSON.parse(await readFile(join(projectRoot, path), "utf8"));

const bundleFiles = await listFiles(bundleRoot);
let largest = { size: 0 };
for (const file of bundleFiles) {
  const { size } = await stat(join(bundleRoot, file));
  if (size > largest.size) largest = { file, size };
  if (IGNORED.has(file)) continue;
  const source = await read(join(projectRoot, file));
  if (source && !source.equals(await readFile(join(bundleRoot, file)))) errors.push(`${file} differs from cloudflare-upload/${file}`);
}
const bundled = new Set(bundleFiles);
for (const file of (await listFiles(join(projectRoot, "src"))).map((name) => `src/${name}`)) {
  if (!IGNORED.has(file) && !bundled.has(file)) errors.push(`${file} is missing from cloudflare-upload/`);
}

const snapshot = await readJson(`${dataRoot}/published-map.json`);
const loot = snapshot.publishedLootMarkers;
const records = [...loot, ...snapshot.mapLocations];
const manifest = await readJson(`${dataRoot}/regions/manifest.json`);
const regions = await Promise.all(manifest.regions.map(({ path }) => readJson(path)));
const byId = (list) => JSON.stringify(list.map((record) => [record.id, record]).sort(([a], [b]) => (a < b ? -1 : 1)));
if (byId(loot) !== byId(regions.flatMap(({ markers }) => markers))) errors.push("The region files don't match the loot in published-map.json");
if (byId(snapshot.mapLocations) !== byId(regions.flatMap(({ locations }) => locations))) errors.push("The region files don't match the locations in published-map.json");

const readText = async (path) => String(await read(join(projectRoot, path)) ?? "").replaceAll("\r\n", "\n");
const template = await readText("readonly/index.html");
for (const map of FOCUSED_MAPS) {
  const entry = manifest.maps?.find(({ id }) => id === map.id);
  const data = entry && JSON.parse(await readText(entry.path) || "{}");
  const expected = focusedMapData(map, loot, snapshot.mapLocations);
  if (map.layer) { if (data?.markers?.length !== entry?.locationCount) errors.push(`The ${map.label} map's pin count is out of date. Run scripts/build-focused-maps.mjs`); }
  else if (byId(data?.markers ?? []) !== byId(expected.markers) || byId(data?.locations ?? []) !== byId(expected.locations)) errors.push(`The ${map.label} map's pins are out of date. Run scripts/build-focused-maps.mjs`);
  if (await readText(`${map.path}index.html`) !== focusedMapPage(template, map)) errors.push(`${map.path}index.html is out of date. Run scripts/build-focused-maps.mjs`);
  if (!bundled.has(`${map.path}index.html`)) errors.push(`${map.path}index.html is missing from cloudflare-upload/`);
}
for (const { id, file, count } of OPTIONAL_LAYERS.filter((layer) => layer.count !== undefined)) {
  const { markers } = await readJson(`${dataRoot}/optional-layers/${file}.json`);
  if (markers.length !== count) errors.push(`The ${id} layer has ${markers.length} pins, but optional-layers.js says ${count}`);
}
const startHtml = await readText("index.html");
if (startPage(startHtml) !== startHtml) errors.push("The cards on the start page are out of date. Run scripts/build-focused-maps.mjs");

const hordeIds = new Set(snapshot.mapLocations.filter(({ type }) => type === "horde").map(({ id }) => id));
for (const { id, title, hordeId } of snapshot.mapLocations.filter(({ type }) => type === "horde_cheese")) {
  if (!hordeIds.has(hordeId)) errors.push(`The cheese spot ${title} (${id}) has no horde. Pick one in the editor`);
}

const { width, height } = daysGoneMap.size;
const ids = new Set();
for (const record of records) {
  if (!record.id || ids.has(record.id)) errors.push(`Missing or repeated ID: ${record.id ?? record.title}`);
  ids.add(record.id);
  const { x, y } = record.position ?? {};
  if (!(x >= 0 && x <= width && y >= 0 && y <= height)) errors.push(`${record.title} (${record.id}) is outside the map`);
  for (const photo of record.photos ?? []) {
    if (photo.startsWith("/") && !bundled.has(photo.slice(1))) errors.push(`${record.title} (${record.id}) uses a missing photo: ${photo}`);
  }
}

const groupedNames = new Set(LOOT_LEGEND_GROUPS.flatMap(({ items }) => items));
const ungrouped = [...new Set(loot.filter(hasLegendRow).map(legendNameFor))].filter((name) => !groupedNames.has(name));
if (ungrouped.length) warnings.push(`Shown under Miscellaneous, add to loot-legend.js: ${ungrouped.join(", ")}`);
const spots = new Map();
loot.forEach((marker) => {
  const key = `${marker.title} at X ${Math.round(marker.position?.x)}, Y ${Math.round(marker.position?.y)}`;
  spots.set(key, (spots.get(key) ?? 0) + 1);
});
[...spots].filter(([, count]) => count > 1).forEach(([spot, count]) => warnings.push(`${count} pins on the same spot: ${spot}`));

const percent = (value, limit) => Math.round(value / limit * 100);
const lootCharacters = JSON.stringify(loot).length;
const sizes = [
  [`Largest site file (${largest.file})`, percent(largest.size, MAX_FILE_BYTES)],
  [`Site files (${bundleFiles.length})`, percent(bundleFiles.length, MAX_FILES)],
  ["Editor storage if every pin had been edited", percent(lootCharacters, MAX_STORAGE_CHARACTERS)],
  ["Publish request", percent(JSON.stringify(snapshot).length, MAX_PUBLISH_CHARACTERS)],
];
sizes.filter(([, used]) => used >= 70).forEach(([name, used]) => warnings.push(`${name} is at ${used}% of its limit`));

console.log(`${loot.length} loot pins, ${snapshot.mapLocations.length} locations, data built ${manifest.generatedAt}`);
sizes.forEach(([name, used]) => console.log(`  ${name}: ${used}% of the limit`));
warnings.forEach((message) => console.log(`WARNING  ${message}`));
errors.forEach((message) => console.log(`ERROR    ${message}`));
console.log(errors.length ? `Not ready: ${errors.length} problem(s).` : "Ready to release.");
process.exitCode = errors.length ? 1 : 0;

// Builds the data file and the page of every focused map, and the cards on the start page.
// The regional build runs the data part, so publishing from the editor keeps the focused maps current.
import { readFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FOCUSED_MAPS, FULL_MAP, MAP_GROUPS } from "../src/data/games/days-gone/focused-maps.js";
import { OPTIONAL_LAYERS } from "../src/data/games/days-gone/optional-layers.js";
import { renderDaysGoneMarkerIcon } from "../src/data/games/days-gone/marker-icons.js";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = (id) => `assets/games/days-gone/regions/maps/${id}.json`;
const SITE = "https://interactivemap.baconfmspeedruns.workers.dev/";
const escapeHtml = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export function focusedMapData(map, markers, locations) {
  return { version: 1, map: map.id, markers: markers.filter(map.matches), locations: locations.filter(map.matches) };
}

// Writes the data files and returns their entries for the manifest.
export async function buildFocusedMapData(markers, locations) {
  await mkdir(resolve(projectRoot, "assets/games/days-gone/regions/maps"), { recursive: true });
  return Promise.all(FOCUSED_MAPS.map(async (map) => {
    if (map.layer) {
      const path = `assets/games/days-gone/optional-layers/${map.layer}.json`;
      const { markers: pins } = JSON.parse(await readFile(resolve(projectRoot, path), "utf8"));
      return { id: map.id, path, markerCount: 0, locationCount: pins.length };
    }
    const data = focusedMapData(map, markers, locations);
    await writeFile(resolve(projectRoot, dataPath(map.id)), `${JSON.stringify(data)}\n`);
    return { id: map.id, path: dataPath(map.id), markerCount: data.markers.length, locationCount: data.locations.length };
  }));
}

function replaceOnce(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`readonly/index.html no longer contains ${pattern}`);
  return html.replace(pattern, () => replacement);
}

// Each page is readonly/index.html with its own title, description and links.
export function focusedMapPage(template, map) {
  const url = `${SITE}${map.path}`;
  const title = escapeHtml(map.title);
  const description = escapeHtml(map.description);
  return [
    [/<html lang="en">/, `<html lang="en">\n  <!-- Built from readonly/index.html by scripts/build-focused-maps.mjs. Edit that page instead. -->`],
    [/<meta name="description"[^>]*>/, `<meta name="description" content="${description}" />`],
    [/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`],
    [/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />`],
    [/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${description}" />`],
    [/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`],
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/\n\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, ""],
    [/<body>/, `<body data-map="${map.id}">`],
  ].reduce((html, [pattern, replacement]) => replaceOnce(html, pattern, replacement), template)
    .replaceAll('="../', '="../../');
}

const cardIcon = (map) => `<span class="map-card__icon">${renderDaysGoneMarkerIcon(map.icon).replaceAll('src="/', 'src="')}</span>`;
// The page adds the published pins to this number, so the card shows as many pins as the map.
const cardCount = (map) => map.countText ? `<span class="map-card__count">${escapeHtml(map.countText)}</span>` : `<span class="map-card__count" data-map-count data-extra-pins="${extraPinCount(map)}"></span>`;

function extraPinCount(map) {
  return OPTIONAL_LAYERS.filter(({ id, merged }) => merged && (map === FULL_MAP || map.extraLayers?.includes(id)))
    .flatMap(({ file }) => JSON.parse(readFileSync(resolve(projectRoot, `assets/games/days-gone/optional-layers/${file}.json`), "utf8")).markers)
    .filter((marker) => map === FULL_MAP || map.matches(marker)).length;
}

// The full map leads the page, then the Hide & Deek game. The focused maps are small links below them, and the maps with their own picture close the page.
export function startPage(html) {
  const card = (map) => `            <a class="map-card" href="${map.path}" data-map-card="${map.id}">
              ${cardIcon(map)}
              <span class="map-card__text"><strong>${escapeHtml(map.label)}</strong><small>${escapeHtml(map.tagline)}</small></span>
              ${cardCount(map)}
            </a>`;
  const pictureCards = FOCUSED_MAPS.filter(({ picture }) => picture).map((map) => `          <a class="full-map-card beta-map-card beta-map-card--${map.id}" href="${map.path}" data-map-card="${map.id}">
            <span class="full-map-card__text"><strong>${escapeHtml(map.label)}</strong><span>${escapeHtml(map.tagline)}</span>${cardCount(map)}</span>
            <span class="full-map-card__button">Open</span>
          </a>`).join("\n");
  const groups = MAP_GROUPS.map(([id, label]) => `          <section class="map-cards__group">
            <h2 class="map-cards__heading">${escapeHtml(label)}</h2>
${FOCUSED_MAPS.filter(({ group }) => group === id).map(card).join("\n")}
          </section>`).join("\n");
  return replaceOnce(html, /<!-- maps:start -->[\s\S]*<!-- maps:end -->/, `<!-- maps:start -->
        <a class="full-map-card" href="${FULL_MAP.path}" data-map-card="${FULL_MAP.id}">
          <span class="full-map-card__text"><strong>${escapeHtml(FULL_MAP.label)}</strong><span>${escapeHtml(FULL_MAP.tagline)}</span>${cardCount(FULL_MAP)}</span>
          <span class="full-map-card__button">Open the map</span>
        </a>
        <a class="full-map-card beta-map-card game-card" href="hide-deek/">
          <span class="full-map-card__text"><strong>Hide &amp; Deek</strong><span>See a place from the game, then find it on the map.</span><span class="map-card__count">Best of ten or endless</span></span>
          <span class="full-map-card__button">Play</span>
        </a>
        <div class="map-cards">
${groups}
        </div>
        <div class="picture-cards">
${pictureCards}
        </div>
        <!-- maps:end -->`);
}

// Git can check files out with Windows line endings. The built pages always use plain ones.
const readPage = async (path) => (await readFile(resolve(projectRoot, path), "utf8")).replaceAll("\r\n", "\n");

export async function buildFocusedMapPages() {
  const template = await readPage("readonly/index.html");
  for (const map of FOCUSED_MAPS) {
    await mkdir(resolve(projectRoot, map.path), { recursive: true });
    await writeFile(resolve(projectRoot, map.path, "index.html"), focusedMapPage(template, map));
  }
  const startPath = resolve(projectRoot, "index.html");
  await writeFile(startPath, startPage(await readPage("index.html")));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const readJson = async (path) => JSON.parse(await readFile(resolve(projectRoot, path), "utf8"));
  const snapshot = await readJson("assets/games/days-gone/published-map.json");
  const manifestPath = "assets/games/days-gone/regions/manifest.json";
  const manifest = await readJson(manifestPath);
  const maps = await buildFocusedMapData(snapshot.publishedLootMarkers, snapshot.mapLocations ?? []);
  await writeFile(resolve(projectRoot, manifestPath), `${JSON.stringify({ ...manifest, maps }, null, 2)}\n`);
  await buildFocusedMapPages();
  maps.forEach(({ id, markerCount, locationCount }) => console.log(`${id}: ${markerCount + locationCount} pins`));
}

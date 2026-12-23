import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const newsPath = join(projectRoot, "news/posts.json");
const regionStatusPath = join(projectRoot, "news/project-status.json");
const locationPhotosPath = join(projectRoot, "assets/photos");
const speedrunSourcePath = "C:\\Users\\Bacon\\Documents\\Codex\\PlatinumRouter-main\\PlatinumRouter-main\\data\\days-gone";
const speedrunOverridesPath = join(projectRoot, "assets/games/days-gone/speedrun-route-overrides.json");
const regionNames = ["Cascades", "Belknap", "Lost Lake", "Iron Butte", "Crater Lake", "Highway 97"];
const dedupeMarkers = (markers) => {
  const markerIds = new Set();
  return markers.filter((marker) => {
    if (!marker?.id || markerIds.has(marker.id)) return false;
    markerIds.add(marker.id);
    return true;
  });
};
const port = Number(process.env.PORT) || 8173;
const contentTypes = {
  ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
  ".svg": "image/svg+xml", ".webp": "image/webp",
};

function send(response, status, body, type = "application/json; charset=utf-8") {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(body);
}

function run(command, args) {
  return execFileSync(command, args, { cwd: projectRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

async function syncNews() {
  await rm(join(projectRoot, "cloudflare-upload/news"), { recursive: true, force: true });
  await cp(join(projectRoot, "news"), join(projectRoot, "cloudflare-upload/news"), { recursive: true });
}

async function uploadLocationImage(request, response) {
  const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[request.headers["content-type"]?.split(";", 1)[0]];
  if (!extension) return send(response, 415, JSON.stringify({ error: "Use a PNG, JPG, or WebP image." }));
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8_000_000) return send(response, 413, JSON.stringify({ error: "Image must be 8 MB or smaller." }));
    chunks.push(chunk);
  }
  try {
    await mkdir(locationPhotosPath, { recursive: true });
    const filename = `hide-deek-${Date.now()}.${extension}`;
    await writeFile(join(locationPhotosPath, filename), Buffer.concat(chunks));
    send(response, 200, JSON.stringify({ url: `/assets/photos/${filename}` }));
  } catch (error) {
    send(response, 500, JSON.stringify({ error: error.message || "Could not save image." }));
  }
}

// Lists what a publish would delete, so an editor that lost its data cannot wipe the map unnoticed.
async function largeRemovals(dataPath, snapshot) {
  let current;
  try {
    current = JSON.parse(await readFile(dataPath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw new Error("The current map file could not be read, so nothing was published.");
  }
  const lists = [["loot items", "allLootMarkers"], ["locations", "mapLocations"], ["lines", "mapLines"], ["route pins", "routeMarkers"]];
  return lists.flatMap(([label, name]) => {
    const before = Array.isArray(current[name]) ? current[name] : [];
    const kept = new Set(snapshot[name].map((record) => record?.id));
    const removed = before.filter((record) => !kept.has(record.id)).length;
    const isLarge = removed > 0 && (removed === before.length || removed > Math.max(5, before.length * 0.05));
    return isLarge ? [`${removed} of ${before.length} ${label}`] : [];
  });
}

const readVersion = async (dataPath) => JSON.parse(await readFile(dataPath, "utf8").catch(() => "{}")).generatedAt;

async function publish(request, response, allowRemovals) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 15_000_000) return send(response, 413, JSON.stringify({ error: "Map data is too large to publish." }));
  }
  try {
    const { loadedVersion, ...snapshot } = JSON.parse(raw);
    if (["publishedLootMarkers", "allLootMarkers", "mapLocations", "mapLines", "routeMarkers"].some((name) => !Array.isArray(snapshot[name]))) {
      throw new Error("The editor did not provide valid map data.");
    }
    const publishedLootMarkers = dedupeMarkers(snapshot.publishedLootMarkers);
    const cleanedSnapshot = {
      ...snapshot,
      publishedLootMarkers,
      allLootMarkers: publishedLootMarkers,
      lootMarkers: publishedLootMarkers,
    };
    const dataPath = join(projectRoot, "assets/games/days-gone/published-map.json");
    const currentVersion = await readVersion(dataPath);
    if (currentVersion && loadedVersion !== currentVersion) return send(response, 409, JSON.stringify({ error: "The map files changed after this editor was opened. Reload the page, then publish again. Nothing was published." }));
    const removals = allowRemovals ? [] : await largeRemovals(dataPath, cleanedSnapshot);
    if (removals.length) return send(response, 409, JSON.stringify({ error: `This publish would delete ${removals.join(", ")}. Nothing was published.`, removals }));
    await mkdir(dirname(dataPath), { recursive: true });
    await writeFile(dataPath, `${JSON.stringify(cleanedSnapshot, null, 2)}\n`);
    run(process.execPath, ["scripts/sync-cloudflare-published-map.mjs"]);
    run("git", ["add", "assets/games/days-gone/published-map.json", "assets/games/days-gone/regions", "assets/photos", "cloudflare-upload/assets/games/days-gone/published-map.json", "cloudflare-upload/assets/games/days-gone/regions", "cloudflare-upload/assets/photos"]);
    try {
      run("git", ["diff", "--cached", "--quiet"]);
    } catch (error) {
      if (error.status !== 1) throw error;
      run("git", ["commit", "-m", "Update Days Gone regional map data"]);
      run("git", ["push", "origin", "main"]);
    }
    send(response, 200, JSON.stringify({ markerCount: publishedLootMarkers.length, version: await readVersion(dataPath) }));
  } catch (error) {
    send(response, 500, JSON.stringify({ error: error.stderr?.trim() || error.message || "Could not publish map data." }));
  }
}

async function publishNews(request, response) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 10_000) return send(response, 413, JSON.stringify({ error: "News post is too large." }));
  }
  try {
    const { date, title, body } = JSON.parse(raw);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof title !== "string" || typeof body !== "string" || !title.trim() || !body.trim()) throw new Error("Enter a title, date, and post.");
    if (new Date(`${date}T12:00:00`).toISOString().slice(0, 10) !== date) throw new Error("Enter a valid date.");
    const posts = JSON.parse(await readFile(newsPath, "utf8"));
    posts.unshift({ date, title: title.trim().slice(0, 120), body: body.trim().slice(0, 2000).split(/\r?\n\s*\r?\n/).map((paragraph) => paragraph.trim()).filter(Boolean) });
    await writeFile(newsPath, `${JSON.stringify(posts, null, 2)}\n`);
    await syncNews();
    run("git", ["add", "news", "cloudflare-upload/news"]);
    try {
      run("git", ["diff", "--cached", "--quiet"]);
    } catch (error) {
      if (error.status !== 1) throw error;
      run("git", ["commit", "-m", "Publish news post"]);
      run("git", ["push", "origin", "main"]);
    }
    send(response, 200, JSON.stringify({ postCount: posts.length }));
  } catch (error) {
    send(response, 400, JSON.stringify({ error: error.stderr?.trim() || error.message || "Could not publish news." }));
  }
}

async function publishRegionStatus(request, response) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 5_000) return send(response, 413, JSON.stringify({ error: "Region statuses are too large." }));
  }
  try {
    const { date, regions } = JSON.parse(raw);
    if (new Date(`${date}T12:00:00`).toISOString().slice(0, 10) !== date || !regions || regionNames.some((region) => typeof regions[region] !== "string" || !regions[region].trim())) throw new Error("Enter a valid date and every region status.");
    await writeFile(regionStatusPath, `${JSON.stringify({ date, regions: Object.fromEntries(regionNames.map((region) => [region, regions[region].trim().slice(0, 30)])) }, null, 2)}\n`);
    await syncNews();
    run("git", ["add", "news", "cloudflare-upload/news"]);
    try {
      run("git", ["diff", "--cached", "--quiet"]);
    } catch (error) {
      if (error.status !== 1) throw error;
      run("git", ["commit", "-m", "Update region statuses"]);
      run("git", ["push", "origin", "main"]);
    }
    send(response, 200, JSON.stringify({ updated: true }));
  } catch (error) {
    send(response, 400, JSON.stringify({ error: error.stderr?.trim() || error.message || "Could not publish statuses." }));
  }
}

async function speedrunRoute(request, response) {
  const routePath = join(speedrunSourcePath, "routes/all-storylines");
  try {
    if (request.method === "GET") {
      const names = ["meta.json", "counters.json", "phases.json", "quotas.json", "completion-titles.json"];
      const [meta, ...routeFiles] = await Promise.all([
        readFile(join(speedrunSourcePath, names[0]), "utf8"),
        ...names.slice(1).map((name) => readFile(join(routePath, name), "utf8")),
        readFile(join(routePath, "default-splits.json"), "utf8"),
        readFile(speedrunOverridesPath, "utf8").catch(() => "{}"),
      ]);
      const [counters, phases, quotas, completionTitles, defaultSplits, overrides] = routeFiles.map(JSON.parse);
      return send(response, 200, JSON.stringify({ meta: JSON.parse(meta), counters, phases, quotas, completionTitles, defaultSplits, overrides }));
    }
    let raw = "";
    for await (const chunk of request) { raw += chunk; if (raw.length > 500_000) return send(response, 413, JSON.stringify({ error: "Route override is too large." })); }
    const overrides = JSON.parse(raw);
    if (overrides.routeId !== "all-storylines" || !Array.isArray(overrides.order) || typeof overrides.coordinates !== "object" || (overrides.customMissions !== undefined && !Array.isArray(overrides.customMissions))) throw new Error("Invalid All Storylines route override.");
    if ((overrides.customMissions || []).some((mission) => !mission || typeof mission.id !== "string" || typeof mission.label !== "string" || typeof mission.type !== "string" || typeof mission.region !== "string")) throw new Error("Invalid custom mission.");
    await mkdir(dirname(speedrunOverridesPath), { recursive: true });
    await writeFile(speedrunOverridesPath, `${JSON.stringify(overrides, null, 2)}\n`);
    send(response, 200, JSON.stringify({ saved: true }));
  } catch (error) { send(response, 400, JSON.stringify({ error: error.message || "Could not load speedrun route." })); }
}

createServer(async (request, response) => {
  // Only the editor on this computer may talk to this server.
  const { host, origin } = request.headers;
  if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(host) || (origin && origin !== `http://${host}`)) {
    return send(response, 403, "Forbidden", "text/plain; charset=utf-8");
  }
  const url = new URL(request.url, `http://${host}`);
  if (request.method === "POST" && url.pathname === "/api/publish") return publish(request, response, url.searchParams.get("allow-removals") === "1");
  if (request.method === "POST" && url.pathname === "/api/upload-location-image") return uploadLocationImage(request, response);
  if (request.method === "POST" && url.pathname === "/api/publish-news") return publishNews(request, response);
  if (request.method === "POST" && url.pathname === "/api/publish-region-status") return publishRegionStatus(request, response);
  if (url.pathname === "/api/speedrun-route" && (request.method === "GET" || request.method === "POST")) return speedrunRoute(request, response);
  if (request.method !== "GET" && request.method !== "HEAD") return send(response, 405, "Method not allowed", "text/plain; charset=utf-8");
  let relativePath;
  try {
    relativePath = url.pathname === "/" ? "editor-local.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "").replace(/\/$/, "/index.html");
  } catch {
    return send(response, 400, "Bad request", "text/plain; charset=utf-8");
  }
  const filePath = resolve(projectRoot, normalize(relativePath));
  if (!filePath.startsWith(projectRoot)) return send(response, 403, "Forbidden", "text/plain; charset=utf-8");
  try {
    const file = await readFile(filePath);
    send(response, 200, request.method === "HEAD" ? "" : file, contentTypes[extname(filePath).toLowerCase()] ?? "application/octet-stream");
  } catch {
    send(response, 404, "Not found", "text/plain; charset=utf-8");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Days Gone editor: http://localhost:${port}/editor-local.html`);
});

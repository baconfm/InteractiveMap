import { APP_CONFIG } from "./core/config.js";
import { hideDeekRounds } from "./data/games/days-gone/hide-deek-rounds.js";
import { daysGoneMap } from "./data/games/days-gone/map.js";
import { MapEngine } from "./map/MapEngine.js";
import { MapMarkerLayer } from "./map/MapMarkerLayer.js";
import { bindControls } from "./ui/Controls.js";

const assetUrl = (path) => new URL(`../${path}`, import.meta.url).href;
const tileTemplateUrl = (template) => assetUrl(template.replace("{x}", "tile-column-placeholder").replace("{y}", "tile-row-placeholder"))
  .replace("tile-column-placeholder", "{x}").replace("tile-row-placeholder", "{y}");
const map = { ...daysGoneMap, background: { ...daysGoneMap.background, image: assetUrl(daysGoneMap.background.image) }, tiles: { ...daysGoneMap.tiles, template: tileTemplateUrl(daysGoneMap.tiles.template) } };
const intro = document.querySelector("#hide-deek-intro");
const media = document.querySelector("#hide-deek-media");
const thinking = document.querySelector("#hide-deek-thinking");
const goButton = document.querySelector("#hide-deek-go");
const mapShell = document.querySelector("#map-shell");
const roundTimer = document.querySelector("#hide-deek-round-timer");
const gameTitle = document.querySelector("#hide-deek-game-title");
const gameMessage = document.querySelector("#hide-deek-game-message");
const nextButton = document.querySelector("#hide-deek-next");
const roundLabel = document.querySelector("#hide-deek-round-label");
const panelLabel = document.querySelector("#hide-deek-panel-label");
const modeButton = document.querySelector("#hide-deek-mode");
const start = document.querySelector("#hide-deek-start");
const startMessage = document.querySelector("#hide-deek-start-message");
const startButtons = [...start.querySelectorAll("button")];
const final = document.querySelector("#hide-deek-final");
const finalScore = document.querySelector("#hide-deek-final-score");
const finalRounds = document.querySelector("#hide-deek-final-rounds");
const MATCH_ROUNDS = 10;
const MIN_PLACE_DISTANCE = 100;
let candidates = [];
// A best-of-ten game: { rounds, spares, results }. Null in endless mode.
let match = null;
let round;
let thinkingInterval;
let roundInterval;

const engine = new MapEngine({ viewport: document.querySelector("#map-viewport"), canvas: document.querySelector("#map-canvas"), map, cameraConfig: APP_CONFIG.camera, onMapClick: guess });
const resultLayer = new MapMarkerLayer(engine.layers.get("annotations"), map.size, { renderIcon: (marker) => `<span class="hide-deek-pin hide-deek-pin--${marker.kind}">${marker.kind === "guess" ? "●" : "✓"}</span>` });

function formatTime(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

function youtubeEmbedUrl(value) {
  try {
    const url = new URL(value);
    const isYouTube = /(^|\.)youtube\.com$/.test(url.hostname) || url.hostname === "youtu.be";
    if (!isYouTube) return null;
    const videoId = url.hostname === "youtu.be"
      ? url.pathname.slice(1)
      : url.pathname.split("/").filter(Boolean).at(-1) || url.searchParams.get("v");
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1&rel=0&modestbranding=1` : null;
  } catch {
    return null;
  }
}

function renderRoundMedia(value) {
  const embedUrl = youtubeEmbedUrl(value);
  if (embedUrl) {
    const player = document.createElement("iframe");
    player.src = embedUrl;
    player.title = "Mystery Days Gone location video";
    player.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    player.allowFullscreen = true;
    media.replaceChildren(player);
    return;
  }

  const image = document.createElement("img");
  image.src = value;
  image.alt = "Mystery Days Gone map location";
  image.onerror = () => {
    if (round?.phase !== "thinking" || media.firstChild !== image) return;
    if (match?.spares.length) {
      match.rounds[match.results.length] = match.spares.shift();
      beginThinking();
      return;
    }
    thinking.textContent = "This round media could not be loaded. Start another round.";
  };
  media.replaceChildren(image);
}

function renderResultLine(from, to) {
  const namespace = "http://www.w3.org/2000/svg";
  const overlay = document.createElementNS(namespace, "svg");
  overlay.classList.add("hide-deek-result-line");
  overlay.setAttribute("viewBox", `0 0 ${map.size.width} ${map.size.height}`);
  overlay.setAttribute("preserveAspectRatio", "none");
  const gradient = document.createElementNS(namespace, "linearGradient");
  gradient.id = "hide-deek-result-gradient";
  gradient.setAttribute("gradientUnits", "userSpaceOnUse");
  gradient.setAttribute("x1", String(from.x));
  gradient.setAttribute("y1", String(from.y));
  gradient.setAttribute("x2", String(to.x));
  gradient.setAttribute("y2", String(to.y));
  [["0%", "#e3b746"], ["45%", "#e3b746"], ["55%", "#78ba73"], ["100%", "#78ba73"]].forEach(([offset, color]) => {
    const stop = document.createElementNS(namespace, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    gradient.append(stop);
  });
  const definitions = document.createElementNS(namespace, "defs");
  definitions.append(gradient);
  overlay.append(definitions);
  [
    { stroke: "#182018", width: "15" },
    { stroke: "url(#hide-deek-result-gradient)", width: "9" },
  ].forEach(({ stroke, width }) => {
    const line = document.createElementNS(namespace, "line");
    line.setAttribute("x1", String(from.x));
    line.setAttribute("y1", String(from.y));
    line.setAttribute("x2", String(to.x));
    line.setAttribute("y2", String(to.y));
    line.setAttribute("stroke", stroke);
    line.setAttribute("stroke-width", width);
    line.setAttribute("stroke-linecap", "round");
    overlay.append(line);
  });
  resultLayer.element.append(overlay);
}

async function loadCandidates() {
  const manifestResponse = await fetch(assetUrl("assets/games/days-gone/regions/manifest.json"), { cache: "no-store" });
  if (!manifestResponse.ok) throw new Error("No map regions have been published yet.");
  const manifest = await manifestResponse.json();
  const snapshots = await Promise.all(manifest.regions.map(async (region) => (await fetch(assetUrl(region.path), { cache: "no-store" })).json()));
  const seenVideos = new Set();
  candidates = [...snapshots.flatMap((snapshot) => [...(snapshot.markers ?? []), ...(snapshot.locations ?? [])]), ...hideDeekRounds]
    .flatMap((marker) => (marker.photos ?? []).map((image) => ({ marker, image })))
    .filter((candidate) => {
      const embedUrl = youtubeEmbedUrl(candidate.image);
      if (!embedUrl || seenVideos.has(embedUrl)) return !embedUrl;
      seenVideos.add(embedUrl);
      return true;
    });
  if (!candidates.length) throw new Error("No marker photos have been published yet.");
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

// Ten different places: never the same marker twice, and far apart while there are enough places.
function pickMatch() {
  const unique = [...new Map(shuffled(candidates).map((candidate) => [candidate.marker.id, candidate])).values()];
  const picked = [];
  const near = [];
  unique.forEach((candidate) => {
    const { x, y } = candidate.marker.position;
    const isFar = picked.every(({ marker }) => Math.hypot(marker.position.x - x, marker.position.y - y) >= MIN_PLACE_DISTANCE);
    (isFar ? picked : near).push(candidate);
  });
  const ordered = [...picked, ...near];
  return { rounds: ordered.slice(0, MATCH_ROUNDS), spares: ordered.slice(MATCH_ROUNDS), results: [] };
}

const formatPoints = (points) => points.toLocaleString("en-US");
const matchTotal = () => match.results.reduce((total, result) => total + result.score, 0);

function startMatch() {
  match = pickMatch();
  beginThinking();
}

function startEndless() {
  match = null;
  beginThinking();
}

function showStart() {
  clearInterval(thinkingInterval);
  clearInterval(roundInterval);
  round = null;
  match = null;
  // Stops a clue video that is still playing.
  media.replaceChildren();
  intro.hidden = true;
  mapShell.hidden = true;
  final.hidden = true;
  start.hidden = false;
  start.querySelector("h1").focus();
}

function showFinal() {
  mapShell.hidden = true;
  final.hidden = false;
  finalScore.textContent = `${formatPoints(matchTotal())} / ${formatPoints(match.rounds.length * 1000)} points`;
  finalRounds.replaceChildren(...match.results.map((result, index) => {
    const row = document.createElement("li");
    [`Round ${index + 1}`, `${formatPoints(result.distance)} units away`, formatPoints(result.score)].forEach((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      row.append(cell);
    });
    return row;
  }));
  final.querySelector("h1").focus();
}

function showNext() {
  if (match && match.results.length >= match.rounds.length) showFinal();
  else beginThinking();
}

function beginThinking() {
  clearInterval(thinkingInterval);
  clearInterval(roundInterval);
  resultLayer.render([]);
  const candidate = match ? match.rounds[match.results.length] : candidates[Math.floor(Math.random() * candidates.length)];
  const progress = match ? `Best of ten · Round ${match.results.length + 1} of ${match.rounds.length}` : "";
  roundLabel.textContent = match ? `${progress} · ${formatPoints(matchTotal())} points` : "Round starts now";
  if (candidate.marker.version) roundLabel.textContent += ` · Version ${candidate.marker.version} only`;
  panelLabel.textContent = progress || "Hide & Deek";
  modeButton.textContent = match ? "Quit best of ten" : "Choose another mode";
  gameTitle.textContent = "Find the photo location";
  gameMessage.textContent = "Click the map to lock in your guess.";
  nextButton.textContent = "Next round";
  start.hidden = true;
  final.hidden = true;
  round = { ...candidate, phase: "thinking", thinkingEndsAt: Date.now() + 60_000 };
  renderRoundMedia(round.image);
  intro.hidden = false;
  mapShell.hidden = true;
  nextButton.hidden = true;
  const tick = () => {
    const remaining = (round.thinkingEndsAt - Date.now()) / 1000;
    thinking.textContent = `Think time: ${formatTime(remaining)}`;
    if (remaining <= 0) revealMap();
  };
  tick();
  thinkingInterval = setInterval(tick, 250);
}

function revealMap() {
  if (!round || round.phase !== "thinking") return;
  clearInterval(thinkingInterval);
  round = { ...round, phase: "guessing", guessEndsAt: Date.now() + 300_000 };
  intro.hidden = true;
  mapShell.hidden = false;
  window.requestAnimationFrame(() => {
    engine.mount();
  });
  const tick = () => {
    const elapsed = Math.max(0, (Date.now() - (round.guessEndsAt - 300_000)) / 1000);
    roundTimer.textContent = elapsed < 300 ? formatTime(300 - elapsed) : "5:00+";
    if (elapsed >= 300) gameMessage.textContent = "Time bonus is gone. Guess for accuracy points.";
  };
  tick();
  roundInterval = setInterval(tick, 250);
}

function guess(position) {
  if (round?.phase !== "guessing") return;
  clearInterval(roundInterval);
  const elapsed = Math.max(0, (Date.now() - (round.guessEndsAt - 300_000)) / 1000);
  const distance = Math.round(Math.hypot(position.x - round.marker.position.x, position.y - round.marker.position.y));
  // Full accuracy within 10 units, then a steep drop. Speed only pays off for a close guess.
  const closeness = Math.exp(-Math.max(0, distance - 10) / 250);
  const accuracy = Math.round(700 * closeness);
  const speed = Math.round(300 * closeness * Math.max(0, 1 - elapsed / 300));
  const score = accuracy + speed;
  round = { ...round, phase: "answered" };
  resultLayer.render([{ id: "guess", title: "Your guess", position, kind: "guess" }, { id: "answer", title: "Correct location", position: round.marker.position, kind: "answer" }]);
  renderResultLine(position, round.marker.position);
  gameTitle.textContent = `${score} / 1000 points`;
  gameMessage.textContent = `${distance} map units away · ${accuracy} accuracy + ${speed} speed. Green is correct; gold is your guess.`;
  if (round.marker.version) gameMessage.textContent += ` ${round.marker.title}, only in version ${round.marker.version}.`;
  if (match) {
    match.results.push({ distance, score });
    gameMessage.textContent += ` Total: ${formatPoints(matchTotal())} of ${formatPoints(match.rounds.length * 1000)}.`;
    if (match.results.length >= match.rounds.length) nextButton.textContent = "See final score";
  }
  nextButton.hidden = false;
}

goButton.addEventListener("click", revealMap);
nextButton.addEventListener("click", showNext);
modeButton.addEventListener("click", showStart);
document.querySelector("#hide-deek-start-ten").addEventListener("click", startMatch);
document.querySelector("#hide-deek-start-endless").addEventListener("click", startEndless);
document.querySelector("#hide-deek-again").addEventListener("click", startMatch);
document.querySelector("#hide-deek-final-mode").addEventListener("click", showStart);
try {
  await loadCandidates();
  startButtons.forEach((button) => { button.disabled = false; });
} catch (error) {
  startMessage.textContent = error.message;
}
bindControls(engine);

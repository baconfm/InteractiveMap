import { bodyGives, bodyOdds, containerText } from "../data/games/days-gone/containers.js";
import { readSetting, writeSetting } from "./safe-storage.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { HOOD_ODDS, hoodText, isCarHood } from "../data/games/days-gone/car-hoods.js";
import { isNewGamePlusOnly, isOneTimeSpawn, playerNote } from "../data/games/days-gone/loot-rules.js";
import { hasLegendRow, herbFor, legendGroupFor, legendNameFor } from "../data/games/days-gone/loot-legend.js";
import { betaRows } from "./beta-details.js";
import { missionLines, missionSections } from "./mission-details.js";
import { spawnRows } from "./spawn-details.js";
import { missionKind } from "../data/games/days-gone/missions.js";
import { hordeHistory } from "../data/games/days-gone/horde-history.js";
import { nearestPlace } from "../data/games/days-gone/places.js";

function isYouTubeUrl(value) {
  try {
    const url = new URL(value);
    return url.hostname === "youtu.be" || url.hostname.endsWith("youtube.com");
  } catch {
    return false;
  }
}

// Says where the pin is when nothing else does. Camps and checkpoints already carry the name of their place.
function nearHint(marker, note) {
  if (["camp", "ambush_camp", "nero_checkpoint", "horde_cheese"].includes(marker.type) || (note && marker.type !== "random_encounter")) return "";
  const place = nearestPlace(marker.position);
  return place ? `Near ${place.name}.` : "";
}

export function createMarkerDetails({ layer, renderIcon = renderDaysGoneMarkerIcon, getActions, getHordeOf, getHighlight, onSelect }) {
  const panel = document.querySelector("#marker-details");
  const close = document.querySelector("#marker-details-close");
  const icon = document.querySelector("#marker-details-icon");
  const type = document.querySelector("#marker-details-type");
  const title = document.querySelector("#marker-details-title");
  const description = document.querySelector("#marker-details-description");
  const photos = document.querySelector("#marker-details-photos");
  const actions = document.querySelector("#marker-details-actions");
  let current = null;
  // The buttons in the item lists, with what they highlight.
  let highlightButtons = [];
  const listSettings = document.createElement("details");
  listSettings.className = "marker-details__settings";
  listSettings.innerHTML = `<summary>⚙ Item list settings</summary><label>Item text size <output>100%</output><input type="range" min="80" max="250" step="10" value="100" /></label>`;
  const listSize = listSettings.querySelector("input");
  const savedSize = Number(readSetting("days-gone-summary-text-size-v1"));
  listSize.value = String(savedSize >= 80 && savedSize <= 250 ? savedSize : 100);
  const applyListSize = () => {
    panel.style.setProperty("--summary-text-scale", Number(listSize.value) / 100);
    listSettings.querySelector("output").textContent = `${listSize.value}%`;
  };
  applyListSize();
  listSize.addEventListener("input", () => {
    applyListSize();
    writeSetting("days-gone-summary-text-size-v1", listSize.value);
  });
  const locationLabels = {
    camp: "Camp",
    ambush_camp: "Ambush camp",
    nero_checkpoint: "NERO checkpoint",
    frog_jump: "Frog Jump",
    animal_spawn: "Animal spawn",
    gun_locker: "Weapon storage",
    horde: "Horde",
    horde_cheese: "Cheese spot",
    horde_feeding: "Horde feeding spot",
    horde_water: "Horde water spot",
    random_encounter: "Random encounter",
    spawn_area: "What can spawn here",
  };

  const hide = () => { panel.hidden = true; current = null; layer.select(null); onSelect?.(null); };
  close?.addEventListener("click", hide);

  const summarySection = (label, entries, className = "") => {
    const section = document.createElement("section");
    const heading = document.createElement("span");
    heading.textContent = label;
    const list = document.createElement("div");
    list.className = "marker-details__chips";
    if (className) list.classList.add(className);
    list.replaceChildren(...entries.map((entry) => {
      if (!entry.highlight) return Object.assign(document.createElement("span"), { textContent: entry.text ?? entry });
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: entry.text });
      button.addEventListener("click", () => entry.highlight.toggle());
      highlightButtons.push({ button, highlight: entry.highlight });
      return button;
    }));
    section.append(heading, list);
    return section;
  };

  // An entry of an area summary. Choosing it shows where those pins are.
  const chip = (kind, name, text) => ({ text, highlight: !current.encounters && getHighlight?.(current, kind, name, text) });
  const markHighlights = () => highlightButtons.forEach(({ button, highlight }) => button.setAttribute("aria-pressed", String(highlight.isOn())));

  const renderActions = () => {
    if (!actions || !current) return;
    const buttons = getActions?.(current) ?? [];
    actions.hidden = !buttons.length;
    actions.replaceChildren(...buttons.map(({ label, primary, pressed, onClick }) => {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: label });
      button.classList.toggle("is-primary", Boolean(primary));
      if (pressed !== undefined) button.setAttribute("aria-pressed", String(pressed));
      button.addEventListener("click", () => onClick(button));
      return button;
    }));
  };

  return {
    show(marker) {
      current = marker;
      const herb = herbFor(marker);
      const kind = herb?.kind.label ?? legendNameFor(marker);
      const place = ["Manual placement", "Game data"].includes(marker.location) ? "" : marker.location;
      const isLoot = marker.type === "loot_stack" || hasLegendRow(marker);
      // Named collectibles show their kind. Everything else shows its filter group.
      const label = kind !== marker.title ? kind : isLoot ? legendGroupFor(marker).label : "";
      const spawnLabel = marker.art ? marker.label : marker.mission ? missionKind(marker.mission) : marker.encounters ? "Random encounter loot" : locationLabels[marker.type] ?? (isNewGamePlusOnly(marker) ? "New Game+ only"
        : marker.outOfBounds ? "Out of bounds"
        : marker.inaccessible === true ? "Inaccessible loot · see access notes"
        : marker.sameSpot ? "All at this spot"
        : marker.type === "loot_cluster" ? "Area summary"
        : marker.type === "loot_stack" ? "Nearby matching pickups"
          : isOneTimeSpawn(marker) ? "One-time spawn" : "Respawnable item");
      icon.innerHTML = renderIcon(marker);
      type.textContent = !marker.mission && !marker.art && !marker.encounters && label && label !== marker.title ? `${label} · ${spawnLabel}` : spawnLabel;
      title.textContent = herb?.name ?? marker.title;
      description.replaceChildren();
      highlightButtons = [];
      if (marker.about) description.append(...betaRows(marker));
      else if (marker.type === "spawn_area") description.append(...spawnRows(marker));
      else if (marker.type === "loot_cluster") {
        if (!marker.encounters) description.append(listSettings);
        if (marker.missions) description.append(...missionSections(marker.missions, summarySection));
        else if (marker.items.length) description.append(summarySection(marker.encounters ? "Loot" : "Nearby loot", marker.items.map(({ title: itemTitle, count }) => chip("item", itemTitle, `${itemTitle} ×${count}`))));
        if (!marker.missions && marker.craftable?.length) description.append(summarySection("Craftable here", marker.craftable.map((name) => chip("recipe", name, name))));
        if (marker.randomEncounters) description.append(summarySection("Random encounters", [chip("type", "random_encounter", `Random encounter ×${marker.randomEncounters}`)], "marker-details__chips--encounters"));
        if (marker.names?.length) description.append(summarySection("Pins here", marker.names));
        else if (marker.places?.length) description.append(summarySection("Places", marker.places.map(({ title: type, count }) => chip("type", type, `${locationLabels[type] ?? type} ×${count}`))));
      } else if (isCarHood(marker)) {
        const text = document.createElement("section");
        text.textContent = [hoodText(marker), playerNote(marker)].filter(Boolean).join("\n");
        description.append(summarySection("One of these", HOOD_ODDS), text);
      } else if (marker.mission) description.append(...missionLines(marker, nearHint(marker, "")));
      else {
        const note = herb ? playerNote(marker).replace(/^Species:.*$/im, "").trim() : playerNote(marker);
        description.textContent = [place ? `${place[0].toUpperCase()}${place.slice(1)}.` : nearHint(marker, note), containerText(marker, note), note].filter(Boolean).join("\n") || (marker.grid !== "Manual" && marker.grid) || "";
        const always = bodyGives(marker);
        const odds = bodyOdds(marker);
        if (always.length) description.append(summarySection("Always holds", always));
        if (odds.length) description.append(summarySection(odds.length === 1 ? "Gives" : always.length ? "And one of these" : "Holds one of these", odds));
        const horde = getHordeOf?.(marker);
        if (horde) description.prepend(Object.assign(document.createElement("strong"), { className: "cheese-spot__horde", textContent: `For the ${horde.title}` }));
        if (marker.testedOn) description.append(Object.assign(document.createElement("small"), { className: "cheese-spot__tested", textContent: `Tested on ${marker.testedOn}` }));
        const history = hordeHistory(marker);
        if (history) description.append(Object.assign(document.createElement("em"), { className: "horde-history", textContent: history }));
      }
      if (marker.encounters) description.append(Object.assign(document.createElement("section"), { textContent: "Only there while the encounter is." }));
      const attachments = Array.isArray(marker.photos) ? marker.photos : [];
      photos.replaceChildren(...attachments.map((url, index) => {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        if (isYouTubeUrl(url)) {
          link.className = "marker-details__video-link";
          link.textContent = "Video";
          link.title = `Open ${marker.title} location video ${index + 1}`;
          return link;
        }
        link.title = `Open photo ${index + 1}`;
        const image = document.createElement("img");
        image.src = url;
        image.alt = `${marker.title} location photo ${index + 1}`;
        image.loading = "lazy";
        link.append(image);
        return link;
      }));
      photos.hidden = attachments.length === 0;
      renderActions();
      markHighlights();
      panel.hidden = false;
      panel.scrollTop = 0;
      layer.select(marker.id);
      onSelect?.(marker);
    },
    // Redraws the icon and buttons after the open pin changes.
    refresh() {
      if (!current) return;
      icon.innerHTML = renderIcon(current);
      renderActions();
      markHighlights();
    },
    isOpen: () => !panel.hidden,
    current: () => current,
    hide,
  };
}

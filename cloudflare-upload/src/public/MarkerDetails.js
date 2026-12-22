import { readSetting, writeSetting } from "./safe-storage.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { isNewGamePlusOnly, isOneTimeSpawn, playerNote } from "../data/games/days-gone/loot-rules.js";
import { LOOT_LEGEND_GROUPS } from "../data/games/days-gone/loot-legend.js";

function isYouTubeUrl(value) {
  try {
    const url = new URL(value);
    return url.hostname === "youtu.be" || url.hostname.endsWith("youtube.com");
  } catch {
    return false;
  }
}

export function createMarkerDetails({ layer }) {
  const panel = document.querySelector("#marker-details");
  const close = document.querySelector("#marker-details-close");
  const icon = document.querySelector("#marker-details-icon");
  const type = document.querySelector("#marker-details-type");
  const title = document.querySelector("#marker-details-title");
  const description = document.querySelector("#marker-details-description");
  const photos = document.querySelector("#marker-details-photos");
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
    random_encounter: "Random encounter",
  };

  close?.addEventListener("click", () => { panel.hidden = true; layer.select(null); });

  const summarySection = (label, entries, className = "") => {
    const section = document.createElement("section");
    const heading = document.createElement("span");
    heading.textContent = label;
    const list = document.createElement("div");
    list.className = "marker-details__chips";
    if (className) list.classList.add(className);
    list.replaceChildren(...entries.map((entry) => Object.assign(document.createElement("span"), { textContent: entry })));
    section.append(heading, list);
    return section;
  };

  return {
    show(marker) {
      const group = LOOT_LEGEND_GROUPS.find((entry) => entry.items.includes(marker.title));
      const spawnLabel = locationLabels[marker.type] ?? (isNewGamePlusOnly(marker) ? "New Game+ only"
        : marker.inaccessible === true ? "Inaccessible loot · see access notes"
        : marker.type === "loot_cluster" ? "Area summary"
        : marker.type === "loot_stack" ? "Nearby matching pickups"
          : isOneTimeSpawn(marker) ? "One-time spawn" : "Respawnable item");
      icon.innerHTML = renderDaysGoneMarkerIcon(marker);
      type.textContent = group ? `${group.label} · ${spawnLabel}` : spawnLabel;
      title.textContent = marker.title;
      description.replaceChildren();
      if (marker.type === "loot_cluster") {
        description.append(listSettings);
        description.append(summarySection("Nearby loot", marker.items.map(({ title: itemTitle, count }) => `${itemTitle} ×${count}`)));
        if (marker.craftable?.length) description.append(summarySection("Craftable here", marker.craftable));
        if (marker.randomEncounters) description.append(summarySection("Random encounters", [`Random encounter ×${marker.randomEncounters}`], "marker-details__chips--encounters"));
      } else {
        description.textContent = playerNote(marker) || (marker.grid !== "Manual" && marker.grid) || "No additional location notes yet.";
      }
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
      panel.hidden = false;
      layer.select(marker.id);
    },
    hide() { panel.hidden = true; layer.select(null); },
  };
}

import { FOCUSED_MAPS, FULL_MAP } from "../data/games/days-gone/focused-maps.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";

const siteUrl = (path) => new URL(`../../${path}`, import.meta.url).href;

// Fills the menu beside the title that moves between the full map and the focused maps.
export function createMapSwitcher(current) {
  const switcher = document.querySelector("#map-switcher");
  if (!switcher) return;
  switcher.querySelector("summary").textContent = current.label;
  switcher.querySelector("nav").replaceChildren(...[...FOCUSED_MAPS, FULL_MAP].map((map) => {
    const link = document.createElement("a");
    link.href = siteUrl(map.path);
    if (map.id === current.id) link.setAttribute("aria-current", "page");
    const icon = document.createElement("span");
    icon.className = "map-legend__icon";
    icon.innerHTML = renderDaysGoneMarkerIcon(map.icon);
    const text = document.createElement("span");
    text.append(Object.assign(document.createElement("strong"), { textContent: map.label }), Object.assign(document.createElement("small"), { textContent: map.tagline }));
    link.append(icon, text);
    return link;
  }));
  document.addEventListener("pointerdown", (event) => { if (!switcher.contains(event.target)) switcher.open = false; });
}

import { FOCUSED_MAPS } from "../data/games/days-gone/focused-maps.js";

// The maps with their own picture, such as the beta map and the dev map, link to each other.
export function pictureMapUrl(id, pin) {
  const url = new URL(`../${id}/`, window.location.href);
  if (pin) url.searchParams.set("pin", pin);
  return url.href;
}

export function createPictureMapSwitch(shown) {
  const nav = Object.assign(document.createElement("nav"), { className: "picture-switch", ariaLabel: "Old maps" });
  nav.append(...FOCUSED_MAPS.filter(({ picture }) => picture).map((map) => {
    const link = Object.assign(document.createElement("a"), { textContent: map.label, href: pictureMapUrl(map.id) });
    if (map === shown) link.setAttribute("aria-current", "page");
    return link;
  }));
  return nav;
}

// The outlines of the cut regions and the roads that are still in the files.
export function drawShapes(root, { width, height }, { regions, roads }) {
  root.innerHTML = `<svg class="picture-shapes" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">${regions.map(({ area, border }) => `<path class="picture-shapes__area" d="${area}"/><path class="picture-shapes__border" d="${border}"/>`).join("")}<g class="picture-shapes__roads">${roads.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</g></svg>`;
}

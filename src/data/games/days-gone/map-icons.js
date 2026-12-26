import { MAP_ICON_ART } from "./map-icon-art.js";

const HALO_WIDTH = 2.2;
const cache = new Map();

// A white copy with wider strokes behind the drawing keeps the icon readable on any part of the map, without a CSS filter per pin.
function halo(body) {
  return body
    .replace(/ (?:fill|stroke)-opacity="[^"]*"/g, "")
    .replace(/ (fill|stroke)="(?!none)[^"]*"/g, ' $1="#fff"')
    .replace(/stroke-width="([\d.]+)"/g, (_, width) => `stroke-width="${Number(width) + HALO_WIDTH}"`);
}

/** Turns an SVG body into an image, so each pin costs the page one element and the browser reuses the picture. */
export function svgImage(key, body, viewBox) {
  let html = cache.get(key);
  if (!html) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" stroke-linejoin="round" stroke-linecap="round">${halo(body)}${body}</svg>`;
    html = `<img class="map-icon" src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="" aria-hidden="true" draggable="false">`;
    cache.set(key, html);
  }
  return html;
}

export function mapIcon(name) {
  const body = MAP_ICON_ART[name];
  return body ? svgImage(name, body, "-1.5 -1.5 35 35") : undefined;
}

const RED_MARK = '<path d="M21.5 1h7l-1.4 13h-4.2Z" fill="#e0261b" stroke="#fff" stroke-width="1.6"/><circle cx="25" cy="18.8" r="2.7" fill="#e0261b" stroke="#fff" stroke-width="1.6"/>';

/** An item that is armed instead of loot: its own drawing with a red exclamation mark. */
export function activeTrapIcon(itemName) {
  const body = MAP_ICON_ART[itemName];
  return body ? svgImage(`Active trap: ${itemName}`, `<g transform="translate(-1.5 7.5) scale(.78)">${body}</g>${RED_MARK}`, "-1.5 -1.5 35 35") : undefined;
}

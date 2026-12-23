// Drawings for the Herbology species, on a 28 x 28 grid. map-icons.js adds the light outline.
import { svgImage } from "./map-icons.js";

const INK = "#182018";
const LINE = `stroke="${INK}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"`;
const CREAM = "#f4e8cf";
const LEAF = "#d6efb8";
const BERRY_LEAF = "#a9d48f";

const shape = (d, fill) => `<path d="${d}" fill="${fill}" ${LINE}/>`;
const line = (d, color = INK, width = 1) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${LINE}/>`;
const dots = (points, r, fill) => points.map(([x, y]) => dot(x, y, r, fill)).join("");
const stem = (top = 14, bottom = 23) => line(`M14 ${bottom}V${top}`, "#2f5a2c", 1.8);
const petals = (count, distance, rx, ry, fill, x = 14, y = 11) => Array.from({ length: count }, (_, index) =>
  `<ellipse cx="${x}" cy="${y - distance}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width=".9" transform="rotate(${index * 360 / count} ${x} ${y})"/>`).join("");
const leftLeaf = shape("M14 22c-4 0-5-2.5-5-4.5 3 0 5 1.5 5 4.5Z", LEAF);
const rightLeaf = shape("M14 22c4 0 5-2 5-4-3 0-5 1-5 4Z", LEAF);
const stalk = shape("M12 14h4l.7 8.5h-5.4Z", CREAM);
const topLeaves = shape("M13 12C8 13 6 10 6 7.5c4-.5 7 1 7 4.5Z", BERRY_LEAF) + shape("M15 12c5 1 7-2 7-4.5-4-.5-7 1-7 4.5Z", BERRY_LEAF);
const branch = line("M7 21C11 18 17 14 21 7", "#5b3b22", 2);

const DRAWINGS = {
  plant: {
    Agoseris: stem() + petals(12, 3.9, 1.2, 2.8, "#f5a62e") + dot(14, 11, 1.8, "#c9661a") + leftLeaf,
    Arrowhead: stem(14, 24) + shape("M14 5C17.5 8.5 19.5 12 20.5 19 17.5 18 15.5 16 14 14 12.5 16 10.5 18 7.5 19 8.5 12 10.5 8.5 14 5Z", LEAF) + line("M14 7.5V14"),
    Beargrass: stem() + line("M14 23C12 19 10 18 7.5 17.5M14 23C16 19 18 18 20.5 17.5", "#2f5a2c", 1.6) + shape("M14 4.5C16.5 7 18 10 18 12.5 18 15 16.2 16 14 16 11.8 16 10 15 10 12.5 10 10 11.5 7 14 4.5Z", "#fffbe6") + line("M12.3 10h.01M15.7 10h.01M14 7.8h.01M11.8 13h.01M14 12h.01M16.2 13h.01", INK, 1.4),
    Bistort: stem() + shape("M14 5C16 5 17 6.5 17 10.5 17 14.5 16 16 14 16 12 16 11 14.5 11 10.5 11 6.5 12 5 14 5Z", "#f29bbd") + line("M11.5 8.5 16.5 7.5M11.2 11 16.8 10M11.5 13.5 16.6 12.5") + leftLeaf + rightLeaf,
    Bitterroot: petals(8, 4.5, 2, 3.8, "#f7a8c9", 14, 13) + dot(14, 13, 2.2, "#fff3b0") + line("M14 21.5V24", "#2f5a2c", 1.8),
    "Blue Camas": stem() + petals(6, 4, 1.7, 3.6, "#4d7fe0", 14, 11.5) + dot(14, 11.5, 1.7, "#f6e27a"),
    Bulrush: stem(5) + shape("M12.2 8.5C12.2 7 15.8 7 15.8 8.5V15C15.8 16.5 12.2 16.5 12.2 15Z", "#7a4a26") + line("M13.5 23C10.5 20 9 16 8.5 11M14.5 23C17.5 20 19 16 19.5 11", "#2f5a2c", 1.8),
    Coltsfoot: stem() + petals(16, 4.2, 0.9, 2.5, "#ffd93b") + dot(14, 11, 2.8, "#f0a81e") + line("M12 18.5h4M12 21h4", "#8a4a22", 1.4),
    "Indian Pipe": line("M12.5 23V12C12.5 9 14 7.5 16 7.5", INK, 4.2) + line("M12.5 23V12C12.5 9 14 7.5 16 7.5", "#f7f5f2", 2.2) + shape("M15 6C18 5 20.5 7 20.5 12L18.5 11 17 12.5 15.5 11Z", "#f7f5f2") + line("M12.5 16 10 14.5M12.5 19.5 15 18"),
    Lavender: stem(12) + [15, 12.3, 9.6].flatMap((y) => [12.1, 15.9].map((x) => `<ellipse cx="${x}" cy="${y}" rx="2.1" ry="1.6" fill="#8d62c9" stroke="${INK}" stroke-width=".8"/>`)).join("") + `<ellipse cx="14" cy="6.6" rx="1.7" ry="2" fill="#a97be0" stroke="${INK}" stroke-width=".8"/>` + leftLeaf,
    Mayweed: stem() + petals(9, 4.1, 1.5, 2.7, "#fff") + dot(14, 11, 2.4, "#f3c332") + rightLeaf,
    "Mountain Sorrel": stem(8) + shape("M14 19C9 20.5 6.5 18 7 14.5 10 13 13 15 14 19Z", LEAF) + shape("M14 19C19 20.5 21.5 18 21 14.5 18 13 15 15 14 19Z", LEAF) + dots([[14, 6], [11.8, 8.5], [16.2, 8.5], [14, 10.8]], 1.5, "#d8574a"),
    Silverweed: line("M14 24V6", "#2f5a2c", 1.8) + [9, 13.5, 18].map((y) => shape(`M14 ${y + 2}C11 ${y + 2} 8.5 ${y} 8 ${y - 2.5} 11 ${y - 2.5} 13.5 ${y - 1} 14 ${y + 2}Z`, "#e4ece8") + shape(`M14 ${y + 2}C17 ${y + 2} 19.5 ${y} 20 ${y - 2.5} 17 ${y - 2.5} 14.5 ${y - 1} 14 ${y + 2}Z`, "#e4ece8")).join(""),
    Stonecrop: petals(8, 5.2, 2.4, 3.6, "#cfe8a0", 14, 14) + petals(5, 2.4, 1.9, 2.4, "#f5df6b", 14, 14) + dot(14, 14, 1.2, "#e8a13a"),
    "Water Hemlock": stem(15) + line("M14 16 8 10M14 16 11 8M14 16V7M14 16 17 8M14 16 20 10", "#2f5a2c", 1.4) + dots([[7.5, 10.5], [20.5, 10.5], [10.7, 7.8], [17.3, 7.8], [14, 6.5]], 2, "#fff") + leftLeaf,
    "Wild Bergamot": stem() + petals(7, 4.2, 1.1, 3.4, "#d07be0") + dot(14, 11, 2.2, "#7d3d94") + leftLeaf + rightLeaf,
    "Wood Lily": stem() + shape("M14 16C9 15 7.5 11 7.5 6.5 9.5 7 11 8 11.8 9.5 12.2 7.5 13 6 14 5 15 6 15.8 7.5 16.2 9.5 17 8 18.5 7 20.5 6.5 20.5 11 19 15 14 16Z", "#f0642c") + line("M14 14V9.5M12 13 11 10.5M16 13 17 10.5") + rightLeaf,
  },
  mushroom: {
    "Golden Chanterelle": shape("M7 9C9 7.5 11 9.5 14 9.5 17 9.5 19 7.5 21 9 20.5 13 16.5 14 16 18L16.5 22H11.5L12 18C11.5 14 7.5 13 7 9Z", "#f5b631") + line("M10.5 11.5 13 17M14 11.5V17M17.5 11.5 15 17", INK, 0.9),
    "Horn Of Plenty": shape("M6.5 8.5C9 6 19 6 21.5 8.5 19 11 17 14 16 22.5H12.5C12 15 9.5 11 6.5 8.5Z", "#4b4348") + shape("M6.5 8.5C9 6 19 6 21.5 8.5 18 11 10 11 6.5 8.5Z", "#1f1a1d") + line("M12.5 13 13.7 20M16 13 15 20", "#8d8288", 1),
    "Ink Cap": shape("M12.8 16H15.2L15.6 23H12.4Z", CREAM) + shape("M9 17C9 10 11 6 14 6 17 6 19 10 19 17 18 16 17.3 16 16.5 17 15.7 16 14.8 16 14 17 13.2 16 12.3 16 11.5 17 10.7 16 10 16 9 17Z", "#e9e3d6") + `<path d="M9 17C9.1 15.6 9.2 14.3 9.4 13.2H18.6C18.8 14.3 18.9 15.6 19 17 18 16 17.3 16 16.5 17 15.7 16 14.8 16 14 17 13.2 16 12.3 16 11.5 17 10.7 16 10 16 9 17Z" fill="#3a3335"/>`,
    "King Bolete": shape("M11.5 14H16.5C16.8 17 18.5 18.5 18.5 20.5 18.5 22.5 16.5 23 14 23 11.5 23 9.5 22.5 9.5 20.5 9.5 18.5 11.2 17 11.5 14Z", CREAM) + shape("M6 14C6 9 9.5 6 14 6 18.5 6 22 9 22 14 19 15.5 9 15.5 6 14Z", "#8a4a22"),
    "Larch Bolete": stalk + shape("M7 14.5C7 9.5 10 7 14 7 18 7 21 9.5 21 14.5 18 16 10 16 7 14.5Z", "#efa53a") + line("M10 11.5C10.7 10 12 9.2 13.5 9", "#fff", 1.6) + line("M12 17.5h4", INK, 1.2),
    "Mica Cap": shape("M9.5 16H11.5V22.5H9.5ZM16.5 16H18.5V22.5H16.5Z", CREAM) + shape("M6.5 17C6.5 13.5 8 11.5 10.5 11.5 13 11.5 14.5 13.5 14.5 17Z", "#c98a3d") + shape("M13.5 17C13.5 13.5 15 11.5 17.5 11.5 20 11.5 21.5 13.5 21.5 17Z", "#c98a3d") + shape("M13 13H15V22.5H13Z", CREAM) + shape("M9.5 13.5C9.5 9 11 6 14 6 17 6 18.5 9 18.5 13.5Z", "#dba04c") + line("M12.5 11h.01M14 8.5h.01M15.7 11h.01", "#fff6dc", 1.4),
    "Scaly Hedgehog": stalk + shape("M6 13C7 8.5 10 7 14 7 18 7 21 8.5 22 13L20.5 15.5 19 13.5 17.5 16 16 13.5 14 16 12 13.5 10.5 16 9 13.5 7.5 15.5Z", "#a8743f") + line("M10 11 11.2 9.5 12.4 11M14.5 9.8 15.7 8.3 16.9 9.8M15.5 12.3 16.7 10.8 17.9 12.3"),
  },
  berry: {
    Bearberry: topLeaves + dots([[10.5, 17], [17.5, 17]], 3.5, "#e03b44") + line("M9.5 15.8h.01M16.5 15.8h.01", "#fff", 1.8),
    "Black Currant": stem(6, 16) + shape("M14 8C15 5 18 4 21 5 20 8 17 9.5 14 8Z", BERRY_LEAF) + dots([[11, 12], [17, 13], [12.5, 17], [16.2, 18.3], [13.5, 21.8]], 2.8, "#2c2440") + line("M10.2 11.1h.01M16.2 12.1h.01M11.7 16.1h.01M15.4 17.4h.01M12.7 20.9h.01", "#cfc6ea", 1.4),
    "Bristly Manzanita": branch + shape("M12 17C8 17 6 15 6 12 10 12 12 14 12 17Z", BERRY_LEAF) + shape("M17.5 12C14.5 11 13.5 8 14.5 5.5 17.5 6.5 18.5 9 17.5 12Z", BERRY_LEAF) + dots([[14.5, 19.5], [19, 18], [20.5, 13.5]], 2.5, "#a83a2b"),
    Bunchberry: petals(4, 5.5, 3, 4, BERRY_LEAF, 14, 14) + dots([[14, 11.3], [11.5, 14], [16.5, 14], [12.6, 16.8], [15.5, 16.8]], 2, "#ea3a34"),
    Cloudberry: shape("M6 17C8 16 10 17 14 17 18 17 20 16 22 17 20.5 20 18 21 14 21 10 21 7.5 20 6 17Z", BERRY_LEAF) + dots([[14, 8.5], [10.8, 11], [17.2, 11], [14, 12.5], [11.5, 15], [16.5, 15]], 2.5, "#f29b2e"),
    Crowberry: line("M14 23V5", "#5b3b22", 1.8) + [8, 12, 16, 20].map((y) => line(`M14 ${y} 9 ${y - 2.5}M14 ${y} 19 ${y - 2.5}`, INK, 3) + line(`M14 ${y} 9 ${y - 2.5}M14 ${y} 19 ${y - 2.5}`, BERRY_LEAF, 1.5)).join("") + dots([[11.5, 13], [16.8, 14.5], [13, 18.5]], 2.6, "#26222e") + line("M10.7 12.2h.01M16 13.7h.01M12.2 17.7h.01", "#cfc6ea", 1.3),
    "Desert Hackberry": branch + shape("M12 17C8 17 6 15 6 12 10 12 12 14 12 17Z", BERRY_LEAF) + shape("M17.5 12C14.5 11 13.5 8 14.5 5.5 17.5 6.5 18.5 9 17.5 12Z", BERRY_LEAF) + dot(16, 18.5, 2.8, "#ef7a2a") + dot(20.3, 13.5, 2.5, "#ef7a2a"),
    "Golden Currant": line("M7 7C12 5.5 17 6 21 8", "#5b3b22", 2) + line("M10 7V12M14 6.5V15M18 7.2V12") + dots([[10, 14], [18, 14], [14, 17.5]], 3, "#f7c52d") + line("M10 17v1.5M18 17v1.5M14 20.5V22", "#5b3b22", 1.4),
    "Salmon Berry": topLeaves + dots([[11, 13.5], [14, 13], [17, 13.5], [12.3, 16.5], [15.7, 16.5], [14, 19.5]], 2.3, "#f5766a"),
  },
};

export function herbIcon({ kind, name }) {
  const drawing = DRAWINGS[kind.id]?.[name];
  if (!drawing) return undefined;
  return svgImage(`herb ${name}`, drawing, "3.5 3 21 22");
}

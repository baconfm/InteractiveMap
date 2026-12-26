// Which region a spot belongs to. The game splits its world into square tiles and stores each tile under one region.
// Every letter is one tile, from west to east. Dots are outside the game's regions.
const REGIONS = { B: "Belknap", C: "Cascades", H: "Highway 97", I: "Iron Butte", K: "Crater Lake", L: "Lost Lake" };
const FIRST_ROW = 2;
const FIRST_COLUMN = 6;
const TILES = [
  ".BBBBBBB.......",
  ".BBBBBBBCCCCCCC",
  ".BBBBBBBCCCCCCC",
  ".BBBBBBBCCCCC..",
  ".BBBBBBBCCCCC..",
  ".BBBBBBBCCCCC..",
  "IIIIIIBBCCCCC..",
  "IIIIIILLCCCCLL.",
  "IIIIIILLLLLLLLL",
  "IIIIIILLLLLLLLL",
  "IIIIIILLLLLLLLL",
  "IIIIIILLLLLLLLL",
  "IIIIIILLLLLLL..",
  ".KKKKKKKLLLLL..",
  ".KKKKKKKKHHHH..",
  ".KKKKKKKKHHHHH.",
  ".KKKKKKKKHHHHH.",
  ".KKKKKKKKHHHHH.",
  ".KKKKKKKKHHHH..",
  ".KKKKKKKKHHHH..",
  "......HHHHHHH..",
  "......HHHHHHH..",
  ".......HHHHHH..",
  ".......HHHH....",
];
// Tile size and the corner of tile 0-0, in map units.
const TILE_SIZE = 260.0779;
const ORIGIN = { x: -1285.3323, y: -377.0262 };

const tiles = TILES.flatMap((row, rowIndex) => [...row].flatMap((letter, columnIndex) => (REGIONS[letter] ? [{
  region: REGIONS[letter],
  x: ORIGIN.x + (FIRST_COLUMN + columnIndex) * TILE_SIZE,
  y: ORIGIN.y + (FIRST_ROW + rowIndex) * TILE_SIZE,
}] : [])));

const gap = (value, start) => Math.max(start - value, 0, value - start - TILE_SIZE);

// A spot outside the regions gets the nearest one.
export function regionForPosition({ x, y }) {
  const distance = (tile) => Math.hypot(gap(x, tile.x), gap(y, tile.y));
  return tiles.reduce((best, tile) => (distance(tile) < distance(best) ? tile : best)).region;
}

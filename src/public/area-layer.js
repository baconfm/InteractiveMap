// Shades the parts of the map where something is likely, under the pins. Levels run from 1 (can appear) to 3 (most likely).
const LEVEL_COLORS = { 1: [70, 110, 255, 110], 2: [255, 165, 30, 150], 3: [230, 30, 30, 170] };
export const AREA_LEVELS = [[1, "Can appear"], [2, "More likely"], [3, "Most likely"]].map(([level, label]) => ({ level, label, color: `rgb(${LEVEL_COLORS[level].slice(0, 3).join(" ")})` }));

export function createAreaLayer(root) {
  return {
    // cells: [column, row, level]. Without cells, the shading goes away.
    show(cells = [], cellSize = 1) {
      root.replaceChildren();
      if (!cells.length) return;
      const width = Math.max(...cells.map(([column]) => column)) + 2;
      const height = Math.max(...cells.map(([, row]) => row)) + 2;
      const canvas = Object.assign(document.createElement("canvas"), { width, height, className: "area-layer" });
      const context = canvas.getContext("2d");
      const image = context.createImageData(width, height);
      cells.forEach(([column, row, level]) => image.data.set(LEVEL_COLORS[level], (row * width + column) * 4));
      context.putImageData(image, 0, 0);
      canvas.style.width = `${width * cellSize}px`;
      canvas.style.height = `${height * cellSize}px`;
      root.append(canvas);
    },
  };
}

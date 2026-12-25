// The old paper map from the game files, as the background of the beta map. One pixel of the original picture is 5 map units.
export const oldPaperMap = {
  id: "days-gone-old-map",
  name: "Old Days Gone map",
  size: { width: 3870, height: 5030 },
  background: {
    image: "assets/games/days-gone/map/old-paper-map.webp",
    alt: "An early Days Gone world map",
  },
  regions: [],
};

// The developers' own planning map. It has the scale of today's map, but starts 58.3 further west and 126.2 further north and reaches further east and south.
export const developerMap = {
  id: "days-gone-developer-map",
  name: "Days Gone developer map",
  size: { width: 5411, height: 6928 },
  background: {
    image: "assets/games/days-gone/map/developer-map.webp",
    alt: "A Days Gone map the developers used for planning",
  },
  regions: [],
};

export const daysGoneMap = {
  id: "days-gone",
  name: "Days Gone",
  size: { width: 4269, height: 6289 },
  background: {
    image: "assets/games/days-gone/map/days-gone-world-map-overview.webp",
    alt: "Days Gone world map",
  },
  tiles: {
    template: "assets/games/days-gone/map/tiles-retina/{x}-{y}.webp",
    logicalTileSize: 512,
    columns: 9,
    rows: 13,
    minZoom: 0.42,
  },
  coordinateMigrations: [
    {
      id: "days-gone-xl-map-v1",
      fromSize: { width: 1859, height: 2452 },
    },
  ],
  regions: [],
};

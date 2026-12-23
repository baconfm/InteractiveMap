import { DAYS_GONE_RECIPES, resourceIdForName } from "./crafting-recipes.js";
import { herbFor } from "./loot-legend.js";
import { nearestPlace } from "./places.js";
import { isRescue, randomEncounterLabel } from "./random-encounters.js";

export function resourceIdFor(marker) {
  if (marker.type !== "loot_item" && !marker.type?.startsWith("collectible_")) return undefined;
  return resourceIdForName(herbFor(marker)?.kind.resource ?? marker.title);
}

const CRAFTING_RESOURCES = new Set(DAYS_GONE_RECIPES.flatMap(({ ingredients, alternatives }) => [
  ...ingredients.map(([id]) => id),
  ...alternatives.flatMap(([, options]) => options.map(([id]) => id)),
]));
const COLLECTIBLE_TYPES = new Set(["collectible_historical", "collectible_nero_intel", "collectible_character", "collectible_tourism", "collectible_sermon", "collectible_speech", "collectible_injector", "collectible_ipca", "collectible_cairn"]);
const isHerbOrSapling = (marker) => ["collectible_plant", "collectible_mushroom"].includes(marker.type) || marker.title === "Cedar Sapling";

// The full map is at readonly/. Every other map is a view of the same pins with its own page and data file.
// Run scripts/build-focused-maps.mjs after changing this list.
//   group           the list on the start page that the map belongs to
//   matches         picks the pins, for the data file and the extra layers
//   extraLayers     layers of pins from the game files to merge in, by id from optional-layers.js
//   pinList         lists every pin in the panel, for maps with few pins
//   pinLabel        the name of a pin in that list. The default is its title.
//   layer           shows an optional layer's file instead of published pins
//   kindFilter      returns the kind of a pin. Each kind gets one checkbox.
//   areas           a file with likelihood areas per kind, for the kind picker
//   heat            a file with the areas of roaming spawns, for a heatmap of every unit
//   countText       the text on the start page card, for maps without pins
//   intro           a short text above the tools
//   trackFound      lets people tick pins off. Only for things that never respawn.
//   foundWord       the word for a ticked pin. The default is "found".
//   recipes         shows the recipe picker
//   spawnFilter     shows the respawnable and one-time buttons
//   splitZoom       zoom where groups open into pins. Without it, the map uses the reader's own setting.
export const FULL_MAP = { id: "full", label: "Full map", tagline: "Every pin and every filter.", path: "readonly/", icon: { type: "loot_item", title: "Scrap" } };

// The lists on the start page, in order.
export const MAP_GROUPS = [["loot", "Loot and places"], ["spawns", "Enemies, animals and people"]];

export const FOCUSED_MAPS = [
  {
    id: "collectibles",
    group: "loot",
    label: "Collectibles",
    tagline: "Tick off what you've found and see what's left.",
    title: "Days Gone Collectibles Map",
    description: "Every Days Gone collectible on one map: historical markers, NERO Intel, injectors, IPCA Tech, characters, tourism, sermons and cairns. Tick them off as you go.",
    icon: { type: "collectible_injector", title: "NERO Injector" },
    matches: (marker) => COLLECTIBLE_TYPES.has(marker.type),
    trackFound: true,
    splitZoom: 6,
  },
  {
    id: "hordes",
    group: "spawns",
    label: "Hordes",
    tagline: "How big they are, and where they sleep, eat and drink.",
    title: "Days Gone Horde Map",
    description: "40 Days Gone hordes with their size, spawn conditions, daytime den, and night feeding and water spots. Tick them off as you kill them.",
    icon: { type: "horde", title: "Horde" },
    matches: (marker) => marker.type === "horde",
    trackFound: true,
    foundWord: "killed",
    pinList: true,
    splitZoom: 6,
  },
  {
    id: "survivors",
    group: "spawns",
    label: "Survivors",
    tagline: "Everyone you can rescue, and when they can show up.",
    title: "Days Gone Survivors Map",
    description: "Where to find survivors and hostages in Days Gone: held hostage, trapped in a car or house, or attacked on the road, with the spawn conditions known for each spot.",
    icon: { type: "random_encounter", title: "Survivor" },
    matches: isRescue,
    extraLayers: ["encounters"],
    kindFilter: randomEncounterLabel,
    pinList: true,
    pinLabel: (marker) => { const place = nearestPlace(marker.position); return place ? `Near ${place.name}` : marker.title; },
    splitZoom: 6,
  },
  {
    id: "random-encounters",
    group: "spawns",
    label: "Random encounters",
    tagline: "Ambushes, traps and rescues, and when they can happen.",
    title: "Days Gone Random Encounters Map",
    description: "Days Gone random encounters by type: ambushes, snipers, bear traps, snares, freakers in cars, survivors and hostages, with the spawn conditions known for each spot.",
    icon: { type: "random_encounter", title: "Exploding Car Ambush" },
    matches: (marker) => marker.type === "random_encounter",
    extraLayers: ["encounters"],
    kindFilter: randomEncounterLabel,
    intro: "Spots where an encounter can happen. Not every spot is active each time you pass.",
    splitZoom: 6,
  },
  {
    id: "frog-jumps",
    group: "loot",
    label: "Frog jumps",
    tagline: "Every frog jump marked so far.",
    title: "Days Gone Frog Jumps Map",
    description: "Every known Days Gone frog jump location on one map.",
    icon: { type: "frog_jump", title: "Frog jump" },
    matches: (marker) => marker.type === "frog_jump",
    pinList: true,
    splitZoom: 6,
  },
  {
    id: "crafting",
    group: "loot",
    label: "Crafting",
    tagline: "Pick a recipe and see the best places to gather for it.",
    title: "Days Gone Crafting Materials Map",
    description: "Pick a Days Gone recipe, such as a Molotov or Pipe Bomb, and see where its ingredients are and the best spots to gather them all.",
    icon: { type: "loot_item", title: "Molotov" },
    matches: (marker) => CRAFTING_RESOURCES.has(resourceIdFor(marker)),
    extraLayers: ["loot", "plants", "saplings"],
    recipes: true,
    spawnFilter: true,
  },
  {
    id: "herbs",
    group: "loot",
    label: "Herbs",
    tagline: "Plants, mushrooms and berries, sorted by species.",
    title: "Days Gone Herbs Map",
    description: "Days Gone plants, mushrooms, berries and cedar saplings by species.",
    icon: { type: "collectible_plant", title: "Plant", kindIcon: true },
    matches: isHerbOrSapling,
    extraLayers: ["plants", "saplings"],
    splitZoom: 6,
  },
  {
    id: "growler-miniguns",
    group: "loot",
    label: "Growler miniguns",
    tagline: "Every pickup spot for the New Game+ minigun.",
    title: "Days Gone Growler Minigun Map",
    description: "Where to find the Growler minigun in Days Gone New Game+: every pickup spot from the game files.",
    icon: { type: "loot_item", title: "Growler Minigun" },
    matches: (marker) => marker.title === "Growler Minigun",
    intro: "New Game+ only. Spots come from the game files, listed by the nearest horde.",
    pinList: true,
    pinLabel: (marker) => { const horde = /^Nearest horde: (.+?)( Horde)?\.$/m.exec(marker.note)?.[1]; return horde ? `Near ${horde}` : marker.title; },
    splitZoom: 6,
  },
  {
    id: "animals",
    group: "spawns",
    label: "Animals",
    tagline: "Exact spots, and where each animal roams.",
    title: "Days Gone Animals Map",
    description: "Where to find animals in Days Gone: likely areas for deer, wolves, bears, cougars and Runners, and exact spots for crows, Criers, deer crossings and hunts, with their spawn conditions.",
    icon: { type: "animal_spawn", animal: "Deer" },
    matches: (marker) => marker.type === "animal_spawn",
    layer: "animals",
    kindFilter: (marker) => marker.animal,
    areas: "animal-areas",
    intro: "Pins are exact spots. Pick an animal to shade the areas where it can roam.",
    splitZoom: 6,
  },
  {
    id: "spawn-heatmap",
    group: "spawns",
    label: "Spawn heatmap",
    tagline: "Pick any units and see where they can appear, or meet.",
    title: "Days Gone Spawn Heatmap",
    description: "A heatmap of the units in Days Gone: pick any mix of animals, Freakers, Marauders and Rippers to see where they can appear or meet, and tap a spot to see everything that can spawn there.",
    icon: { type: "spawn_area" },
    matches: (marker) => ["random_encounter", "horde"].includes(marker.type),
    heat: "spawn-areas",
    countText: "18 units",
    intro: "Where units can appear, roaming or at set spots. None of them are guaranteed. Tap or click the map to see what can spawn there, and zoom in to see the pins.",
    splitZoom: 1.2,
  },
].map((map) => ({ ...map, path: `maps/${map.id}/` }));

export const focusedMapFor = (id) => FOCUSED_MAPS.find((map) => map.id === id);

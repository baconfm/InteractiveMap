import { CAR_HOOD } from "./car-hoods.js";

// Named collectibles share one legend row per kind instead of one row per title.
const COLLECTIBLE_KINDS = {
  collectible_historical: "Historical Markers",
  collectible_nero_intel: "NERO Intel",
  collectible_character: "Characters",
  collectible_tourism: "Tourism",
  collectible_sermon: "RIP Sermons",
  collectible_speech: "Speeches on the Mount",
  collectible_injector: "NERO Injectors",
  collectible_ipca: "IPCA Tech",
};

// Herb kinds follow the game's own Herbology descriptions. Shrubs described by their berries are berries.
export const HERB_KINDS = [
  { id: "plant", label: "Plants", unknown: "Unknown plant", resource: "Collectible Plant", species: ["Agoseris", "Arrowhead", "Beargrass", "Bistort", "Bitterroot", "Blue Camas", "Bulrush", "Coltsfoot", "Indian Pipe", "Lavender", "Mayweed", "Mountain Sorrel", "Silverweed", "Stonecrop", "Water Hemlock", "Wild Bergamot", "Wood Lily"] },
  { id: "mushroom", label: "Mushrooms", unknown: "Unknown mushroom", resource: "Mushroom", species: ["Golden Chanterelle", "Horn Of Plenty", "Ink Cap", "King Bolete", "Larch Bolete", "Mica Cap", "Scaly Hedgehog"] },
  { id: "berry", label: "Berries", resource: "Berry", species: ["Bearberry", "Black Currant", "Bristly Manzanita", "Bunchberry", "Cloudberry", "Crowberry", "Desert Hackberry", "Golden Currant", "Salmon Berry"] },
];
const unknownNames = (kind) => (kind.unknown ? [kind.unknown] : []);
const HERBS_BY_NAME = new Map(HERB_KINDS.flatMap((kind) => [...kind.species, ...unknownNames(kind)].map((name) => [name.toLowerCase(), { kind, name }])));

// The species comes from a "Species: ..." note line, or from the title in the optional layer.
export function herbFor(marker) {
  if (!["collectible_plant", "collectible_mushroom"].includes(marker.type) || marker.title === "Cedar Sapling") return undefined;
  const species = /^Species:\s*(.+?)\.?\s*$/im.exec(marker.note ?? "")?.[1] ?? marker.title;
  return HERBS_BY_NAME.get(String(species).toLowerCase())
    ?? HERBS_BY_NAME.get(marker.type === "collectible_mushroom" ? "unknown mushroom" : "unknown plant");
}

export function legendNameFor(marker) {
  return COLLECTIBLE_KINDS[marker.type] ?? herbFor(marker)?.name ?? marker.title;
}

// Links shared before herbs were split by species used these two names.
export function currentLegendNames(name) {
  if (name === "Collectible Plant") return HERB_KINDS.filter(({ id }) => id !== "mushroom").flatMap((kind) => [...kind.species, ...unknownNames(kind)]);
  if (name === "Mushroom") return [...HERB_KINDS[1].species, HERB_KINDS[1].unknown];
  return [name];
}

// Each group is one drop-down in the filters, under its section heading. A group with a single item is a plain row.
export const LOOT_LEGEND_GROUPS = [
  { id: "healing", section: "Supplies", label: "Healing & stamina", items: ["Bandage", "Health Cocktail", "Medkit", "Stamina Cocktail"] },
  { id: "ammo-fuel", section: "Supplies", label: "Ammo & fuel", items: ["Ammo Tin", "Gas Can"] },
  { id: "suppressors", section: "Supplies", label: "Suppressors", items: ["Suppressor", "Primary Suppressor", "Sidearm Suppressor", "Special Suppressor"] },
  { id: "car-hoods", section: "Supplies", label: CAR_HOOD, items: [CAR_HOOD] },
  { id: "parts", section: "Crafting materials", label: "Hardware & parts", items: ["Scrap", "2x4", "Airbag", "Nails", "Pipe", "Saw Blade", "Spark Igniter"] },
  { id: "chemicals", section: "Crafting materials", label: "Chemicals", items: ["Kerosene", "Gun Powder", "Nest Residue", "Poison", "Polystyrene", "Sterilizer"] },
  { id: "household", section: "Crafting materials", label: "Household items", items: ["Bottle", "Alarm Clock", "Can", "Growler", "Rag"] },
  { id: "melee", section: "Weapons", label: "Melee weapons", items: ["Baseball Bat", "Fire Axe", "Hatchet", "Liston Knife", "Machete", "Pickaxe", "Ripper Axe", "Ripper Blade", "Sledgehammer", "Superior Axe", "Superior Mace"] },
  { id: "firearms", section: "Weapons", label: "Firearms", items: ["US556", ".22 Repeater", "Crowdbreaker", "Growler Minigun", "M40", "SAF", "SAP9", "Sawed Off"] },
  { id: "explosives", section: "Weapons", label: "Fire & explosives", items: ["Molotov", "Grenade", "Pipe Bomb"] },
  { id: "traps", section: "Weapons", label: "Mines & traps", items: ["Prox Mine", "Bear Trap", "IED Trap", "Prox Bomb", "Remote Bomb"] },
  { id: "distractions", section: "Weapons", label: "Distractions", items: ["Attractor", "Attractor Bomb", "Car Alarm", "Flashbang", "Smoke Bomb"] },
  ...HERB_KINDS.map((kind) => ({ id: kind.id, section: "Herbs", label: kind.label, items: [...kind.species, ...unknownNames(kind)] })),
  { id: "saplings", section: "Herbs", label: "Cedar Sapling", items: ["Cedar Sapling"] },
  { id: "landmarks", section: "Collectibles", label: "Places & landmarks", items: ["Cairn", "Historical Markers", "Tourism"] },
  { id: "nero", section: "Collectibles", label: "NERO & IPCA", items: ["NERO Injectors", "IPCA Tech", "NERO Intel"] },
  { id: "stories", section: "Collectibles", label: "Characters & speeches", items: ["Characters", "RIP Sermons", "Speeches on the Mount"] },
  { id: "misc", section: "Other", label: "Miscellaneous", items: ["Searchable Body", "Dog Toy", "NERO Fuse", "Random", "Frontier Motel Safe Combination"] },
];
const GROUPS_BY_NAME = new Map(LOOT_LEGEND_GROUPS.flatMap((group) => group.items.map((name) => [name, group])));

// Item names that are not listed above still get a row, under Miscellaneous.
export function legendGroupFor(marker) {
  return GROUPS_BY_NAME.get(legendNameFor(marker)) ?? LOOT_LEGEND_GROUPS.at(-1);
}

// Loot and collectibles follow the item checkboxes. Camps, checkpoints and encounters have their own.
export const hasLegendRow = (marker) => marker.type === "loot_item" || Boolean(marker.type?.startsWith("collectible_"));

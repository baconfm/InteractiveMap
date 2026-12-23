import { mapIcon } from "./map-icons.js";

export const LOOT_ITEM_NAMES = [
  "2x4", ".22 Repeater", "Airbag", "Alarm Clock", "Ammo Tin", "Attractor", "Attractor Bomb", "Bandage",
  "Baseball Bat", "Bear Trap", "Bottle", "Can", "Car Alarm", "Cairn", "Cedar Sapling", "Collectible Plant",
  "Dog Toy", "Flashbang", "Fire Axe", "Gas Can", "Grenade", "Growler", "Growler Minigun", "Gun Powder",
  "Health Cocktail", "Hatchet", "IED Trap", "Kerosene", "Liston Knife", "Machete", "M40", "Medkit", "Molotov",
  "Mushroom", "Nest Residue", "Nails", "NERO Fuse", "Pipe", "Pipe Bomb", "Poison", "Polystyrene", "Prox Mine",
  "Prox Bomb", "Rag", "Random", "Remote Bomb", "Ripper Axe", "SAF", "SAP9", "Saw Blade", "Searchable Body",
  "Sawed Off", "Scrap", "Pickaxe", "Sledgehammer", "Smoke Bomb", "Spark Igniter", "Stamina Cocktail", "Sterilizer",
  "Suppressor", "Primary Suppressor", "Sidearm Suppressor", "Special Suppressor", "Superior Axe", "Superior Mace",
  "US556", "Frontier Motel Safe Combination",
];

export function canonicalLootItemName(itemName) {
  return itemName === "Beer Bottle" ? "Bottle" : itemName;
}

export function renderLootItemIcon(itemName, quantity = 1) {
  const name = canonicalLootItemName(itemName);
  const icon = mapIcon(name) ?? mapIcon("Random");
  if (name === "Bottle" && Number(quantity) > 1) {
    return `<span class="loot-item-icon">${icon}<b class="loot-item-icon__count">${Number(quantity)}</b></span>`;
  }
  return icon;
}

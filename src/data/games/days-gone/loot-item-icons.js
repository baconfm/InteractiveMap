import { activeTrapIcon, mapIcon } from "./map-icons.js";

export const LOOT_ITEM_NAMES = [
  "2x4", ".22 Repeater", "Airbag", "Alarm Clock", "Ammo Tin", "Attractor", "Attractor Bomb", "Bandage",
  "Baseball Bat", "Bear Trap", "Bottle", "Can", "Car Alarm", "Car Hood", "Cairn", "Cedar Sapling", "Collectible Plant",
  "Dog Toy", "Flashbang", "Fire Axe", "Gas Can", "Grenade", "Growler", "Growler Minigun", "Gun Powder",
  "Health Cocktail", "Hatchet", "IED Trap", "Kerosene", "Liston Knife", "Machete", "M40", "Medkit", "Molotov",
  "Mushroom", "Nest Residue", "Nails", "NERO Fuse", "Pipe", "Pipe Bomb", "Poison", "Polystyrene", "Prox Mine",
  "Prox Bomb", "Rag", "Random", "Remote Bomb", "Ripper Axe", "Ripper Blade", "SAF", "SAP9", "Saw Blade", "Searchable Body",
  "Sawed Off", "Scrap", "Pickaxe", "Sledgehammer", "Smoke Bomb", "Spark Igniter", "Stamina Cocktail", "Sterilizer",
  "Suppressor", "Primary Suppressor", "Sidearm Suppressor", "Special Suppressor", "Superior Axe", "Superior Mace",
  "US556", "Frontier Motel Safe Combination",
];

// Mission items that look like another item, or that share a drawing.
const SHARED_ICONS = {
  "9mm": "SAP9", "SSR": "US556", "M7": "US556", "C8 Rifle": "US556", "SWAT 10": "US556", "M14": "M40", "MWS": "M40",
  "MG45": "Machine gun", "MG 55": "Machine gun", "IDF PUP": "US556", "Lil' Stubby": "Sawed Off", "SMP9": "SAP9", "Badlands Big Game": "M40", "RSF60": "Machine gun", "Submachine Gun Ammo": "Ammo Tin",
  "Boozer's Shotgun": "Shotgun", "Combat Shotgun": "Shotgun", "Crowdbreaker": "Shotgun", "Eliminator": "SAP9",
  "Superior Baseball Bat": "Baseball Bat", "Lawn Mower Machete": "Machete", "Small Pickaxe": "Pickaxe", "Fence Post": "2x4",
  "Bayonet Blade": "Liston Knife", "Bayonet Tube": "Pipe", "Oil Can Suppressor": "Sidearm Suppressor", "Oil Filter Suppressor": "Sidearm Suppressor", "Tactical 9": "SAP9", "Lever-Action Rifle": ".22 Repeater", "2x4 Axe": "Fire Axe", "Focus Cocktail": "Stamina Cocktail", "Napalm Molotov": "Molotov",
  "Dynamite Crate": "Dynamite", "Detonation Cords": "Detonation cord", "Whiskey": "Bottle", "Weaver's Polystyrene Cups": "Polystyrene",
  "Bag of Yeast": "Gun Powder", "Bag of Silicate": "Gun Powder", "Test Kit": "Lab flask", "Microcentrifuge": "Lab flask",
  "Safe Combination": "Frontier Motel Safe Combination", "Camp Pioneer Keys": "Keys", "Lucky Lad's Mine Keys": "Keys",
  "Mission Radio": "Radio", "Weaver's MP3 Player": "Music player", "Drug Cooler": "Cooler", "Box of Dog Treats": "Dog Toy", "Fuel Pump": "Scrap",
  "Searchable Car Hood": "Car", "Searchable Car Trunk": "Car", "Searchable SUV Hood": "Car", "Searchable SUV Trunk": "Car",
  "Searchable Cabinet": "Loot place", "Searchable Burned Mini Fridge": "Loot place", "Unnamed pickup": "Other",
};

// Items that are set to go off. They look like the item they are, with the red warning of an active trap.
const ARMED_ITEMS = { "Armed Prox Mine": "Prox Mine" };

export function canonicalLootItemName(itemName) {
  return itemName === "Beer Bottle" ? "Bottle" : itemName;
}

export function renderLootItemIcon(itemName, quantity = 1) {
  const name = canonicalLootItemName(itemName);
  const icon = activeTrapIcon(ARMED_ITEMS[name]) ?? mapIcon(name) ?? mapIcon(SHARED_ICONS[name]) ?? mapIcon("Random");
  if (name === "Bottle" && Number(quantity) > 1) {
    return `<span class="loot-item-icon">${icon}<b class="loot-item-icon__count">${Number(quantity)}</b></span>`;
  }
  return icon;
}

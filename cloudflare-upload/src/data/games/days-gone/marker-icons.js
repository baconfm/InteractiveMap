import { activeTrapIcon, mapIcon } from "./map-icons.js";
import { canonicalLootItemName, renderLootItemIcon } from "./loot-item-icons.js";
import { herbIcon } from "./herb-icons.js";
import { herbFor } from "./loot-legend.js";
import { isOneTimeSpawn } from "./loot-rules.js";
import { hasEncounterLoot, randomEncounterKind } from "./random-encounters.js";

const TYPE_ICONS = {
  collectible_historical: "Historical Markers",
  collectible_nero_intel: "NERO Intel",
  collectible_character: "Characters",
  collectible_tourism: "Tourism",
  collectible_sermon: "RIP Sermons",
  collectible_speech: "Speeches on the Mount",
  collectible_injector: "NERO Injectors",
  collectible_ipca: "IPCA Tech",
  collectible_cairn: "Cairn",
  camp: "Camps",
  ambush_camp: "Ambush camps",
  nero_checkpoint: "NERO checkpoints",
  frog_jump: "Frog jump",
  fast_travel_arrival: "Fast travel",
  horde: "Hordes",
  horde_feeding: "Horde feeding",
  horde_water: "Horde water",
  loot_location: "Loot place",
  mission_loot: "Mission loot",
  gun_locker: "Gun locker",
};

// The choices in the editor's icon list, and the names iconName() finds in a marker's text.
const NAMED_ICONS = {
  collectibles: "Loot place",
  injector: "NERO Injectors",
  cairn: "Cairn",
  horde: "Hordes",
  camp: "Camps",
  ambush: "Ambush camps",
  ipca: "IPCA Tech",
  infestation: "Infestation",
};

const UNIT_ICONS = { Horde: "Hordes", Marauder: "Marauders" };

const ENCOUNTER_ICONS = {
  survivor: "Survivor",
  "survivor-car": "Survivor in a car",
  "survivor-house": "Survivor in a house",
  "survivor-road": "Survivor on the road",
  hostage: "Hostage",
  sniper: "Sniper",
  "exploding-car": "Exploding car ambush",
  motorcycle: "Motorcycle ambush",
  building: "Building ambush",
  "play-dead": "Play-dead ambush",
  ied: "IED ambush",
  "bear-trap": "Bear trap ambush",
  snare: "Snare trap",
  clothesline: "Traps",
  trap: "Traps",
  "freaker-car": "Freaker in a car",
  marauders: "Marauders",
  patrol: "Marauder patrol",
  hunting: "Hunting party",
  grab: "Grab ambush",
  "newt-loot": "Newt",
  freakers: "Swarmer",
  "camp-attack": "Camp under attack",
  supplies: "Loot place",
  deer: "Deer",
  crash: "Crash scene",
  other: "Other",
};

// A small gold box in the corner of encounters that have loot.
const LOOT_BADGE = '<b class="encounter-loot-icon__badge" role="img" aria-label="Has loot"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1.5h10v3H1z M1.7 5.5h3.1v1.7h2.4V5.5h3.1v5H1.7z"/></svg></b>';

function encounterIcon(marker) {
  const kind = randomEncounterKind(marker);
  const icon = kind === "active-trap" ? activeTrapIcon(marker.trap ?? "Remote Bomb") : mapIcon(ENCOUNTER_ICONS[kind] ?? "Other");
  return hasEncounterLoot(marker) ? `<span class="encounter-loot-icon">${icon}${LOOT_BADGE}</span>` : icon;
}

function iconName(marker) {
  const text = `${marker.type} ${marker.title} ${marker.note}`.toLocaleLowerCase();
  if (marker.type === "trophy") return "trophy";
  if (text.includes("ipca")) return "ipca";
  if (text.includes("horde")) return "horde";
  if (text.includes("infestation") || text.includes("nest")) return "infestation";
  if (text.includes("ambush")) return "ambush";
  if (text.includes("camp")) return "camp";
  if (text.includes("cairn")) return "cairn";
  if (text.includes("nero") || text.includes("injector")) return "injector";
  return "collectibles";
}

function isPlantMarker(marker) {
  const text = `${marker.type} ${marker.title} ${marker.note}`.toLocaleLowerCase();
  return marker.type === "collectible_plant" || /\bplant\b|lavender|herb|berry|scaly hedgehog/.test(text);
}

function plantIcon() {
  return mapIcon("Collectible Plant");
}

function mushroomIcon() {
  return mapIcon("Mushroom");
}

function berryIcon() {
  return mapIcon("Berry");
}

function withOneTimeSpawnBadge(marker, icon) {
  if (!isOneTimeSpawn(marker)) return icon;
  return `<span class="one-time-spawn-icon">${icon}<b class="one-time-spawn-icon__badge">1×</b></span>`;
}

export function renderDaysGoneMarkerIcon(marker) {
  // Pins of the beta map name their drawing.
  if (marker.art) return mapIcon(marker.art);
  if (marker.drawing) return mapIcon(marker.drawing) ?? mapIcon("Other");
  // Its title and note can be about anything, so they must not pick the icon.
  if (marker.type === "horde_cheese") return mapIcon("Cheese spot");
  if (marker.type === "out_of_bounds") return mapIcon("Out of bounds");
  if (marker.outOfBounds) {
    return `<span class="inaccessible-loot-icon">${renderDaysGoneMarkerIcon({ ...marker, outOfBounds: false })}<b class="inaccessible-loot-icon__badge" aria-label="Out of bounds">!</b></span>`;
  }
  if (marker.inaccessible === true) {
    return `<span class="inaccessible-loot-icon">${renderDaysGoneMarkerIcon({ ...marker, inaccessible: false })}<b class="inaccessible-loot-icon__badge" aria-label="Inaccessible loot">!</b></span>`;
  }
  const title = canonicalLootItemName(marker.title);
  const iconTitle = marker.icon === "suppressor-scrap" || (title === "Suppressor" && isOneTimeSpawn(marker)) ? "Suppressor / Scrap" : title;
  if (marker.type === "random_encounter") return encounterIcon(marker);
  if (marker.type === "spawn_area") return mapIcon(UNIT_ICONS[marker.spawn] ?? marker.spawn) ?? mapIcon("Spawn heatmap");
  if (marker.type === "animal_spawn") return mapIcon(marker.animal) ?? mapIcon("Deer");
  if (marker.sameItem) return `<span class="loot-stack-icon">${renderLootItemIcon(marker.sameItem)}<b class="loot-stack-icon__count">${marker.clusterCount}</b></span>`;
  if (marker.type === "loot_cluster") {
    return `<span class="loot-stack-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="#f0be5d" stroke="#182018" stroke-width="2.5"/><text x="16" y="16" fill="#182018" font-family="Arial,sans-serif" font-size="${marker.clusterCount > 999 ? 9.5 : marker.clusterCount > 99 ? 11.5 : 14}" font-weight="800" text-anchor="middle" dominant-baseline="central">${marker.clusterCount}</text></svg></span>`;
  }
  if (marker.type === "loot_stack") {
    const hasBuiltInCount = title === "Bottle";
    const countBadge = hasBuiltInCount ? "" : `<b class="loot-stack-icon__count">${marker.stackCount}</b>`;
    return withOneTimeSpawnBadge(marker, `<span class="loot-stack-icon">${renderLootItemIcon(iconTitle, marker.stackCount)}${countBadge}</span>`);
  }
  if (title === "Cedar Sapling") return withOneTimeSpawnBadge(marker, renderLootItemIcon(iconTitle, marker.quantity));
  if (marker.icon === "mushroom") return mushroomIcon();
  if (marker.icon === "plant") return plantIcon();
  const herb = marker.icon ? undefined : herbFor(marker);
  const speciesIcon = herb && !marker.kindIcon && herbIcon(herb);
  if (speciesIcon) return speciesIcon;
  if (herb?.kind.id === "berry") return berryIcon();
  if (herb?.kind.id === "mushroom") return mushroomIcon();
  if (!marker.icon && marker.type === "collectible_mushroom") return mushroomIcon();
  if (!marker.icon && marker.type === "collectible_plant") return plantIcon();
  if (!marker.icon && (/mushroom/i.test(`${marker.type} ${marker.title} ${marker.note}`))) return mushroomIcon();
  if (!marker.icon && isPlantMarker(marker)) return plantIcon();
  if (marker.type === "loot_item") {
    return withOneTimeSpawnBadge(marker, renderLootItemIcon(iconTitle, marker.quantity));
  }
  if (TYPE_ICONS[marker.type]) return mapIcon(TYPE_ICONS[marker.type]);
  const name = marker.icon && marker.icon !== "auto" ? marker.icon : iconName(marker);
  if (name === "trophy") {
    return '<img src="assets/games/days-gone/map/days-gone-chain-skull.png" alt="" />';
  }
  return mapIcon(NAMED_ICONS[name]) ?? mapIcon("Loot place");
}

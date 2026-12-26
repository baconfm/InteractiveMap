import { legendNameFor } from "./loot-legend.js";

// Mission loot from the game files. optional-layers/mission-loot.json holds the missions in story order and their pins.
//   status  "confirmed" for real missions and jobs. "unused" and "unclear" scenes start off and have their own groups.
export const isRealMission = ({ status }) => status === "confirmed";

// Names players use for an item, so that the search finds it by them.
const OTHER_NAMES = { Eliminator: "Desert Eagle" };
export const searchNames = (title) => `${title} ${OTHER_NAMES[title] ?? ""}`;

export const missionKind = ({ kind, camp }) => (kind === "Unused" ? "Not used in the game" : kind === "Unclear" ? "Mission unclear" : camp ? `Job for ${camp}` : kind);

// When the mission's items are there, one sentence per rule.
export function missionRules({ availability, unlocksAfter, lockedBetween }) {
  return [
    availability,
    unlocksAfter && `Unlocks after ${unlocksAfter.map((name) => `"${name}"`).join(" and ")}.`,
    lockedBetween && `Not available between "${lockedBetween[0]}" and "${lockedBetween[1]}".`,
  ].filter(Boolean);
}

// How many of each item there are, most first.
export function countItems(markers) {
  const counts = new Map();
  markers.forEach((marker) => counts.set(legendNameFor(marker), (counts.get(legendNameFor(marker)) ?? 0) + (Number(marker.quantity) || 1)));
  return [...counts].map(([title, count]) => ({ title, count })).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title));
}

// The missions of these pins in story order, each with its pins.
export function byMission(markers) {
  const missions = new Map();
  markers.forEach((marker) => {
    if (!missions.has(marker.mission.id)) missions.set(marker.mission.id, { mission: marker.mission, markers: [] });
    missions.get(marker.mission.id).markers.push(marker);
  });
  return [...missions.values()].sort((a, b) => a.mission.order - b.mission.order);
}

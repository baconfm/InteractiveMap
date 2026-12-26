import { changeLines } from "../data/games/days-gone/mission-changes.js";
import { countItems, missionRules } from "../data/games/days-gone/missions.js";

// A group over more missions than this only lists their names. Zooming in shows what is there.
const LISTED_MISSIONS = 4;

const amount = ({ title, count }) => `${title} ×${count}`;

// The mission a pin belongs to, and when the pin is there.
export function missionLines(marker, near) {
  const { mission, quantity, note } = marker;
  const name = Object.assign(document.createElement("strong"), { className: "mission-name", textContent: mission.name });
  const amountHere = quantity > 1 && (marker.type === "mission_enemy" ? `Up to ${quantity} here.` : `There are ${quantity} here.`);
  const rules = [...changeLines(marker), amountHere, near, note, ...missionRules(mission)].filter(Boolean);
  return [name, document.createTextNode(rules.join("\n"))];
}

// What a group of pins holds, one section per mission.
export function missionSections(missions, summarySection) {
  if (missions.length > LISTED_MISSIONS) return [summarySection("Missions here", missions.map(({ mission, markers }) => amount({ title: mission.name, count: markers.length })))];
  return missions.map(({ mission, markers }) => summarySection(mission.name, countItems(markers).map(amount), "marker-details__chips--mission"));
}

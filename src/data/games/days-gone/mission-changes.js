// The mission loot map can show the game as it is now, as it was at launch, or only what changed in between.
// optional-layers/mission-changes.json holds the enemies, everything that changed after patch 1.00, and changes without a spot.
//   change  "removed", "added", "changed" or "moved" since patch 1.00. Pins without one were always the same.
export const MISSION_VIEWS = [
  ["now", "Now"],
  ["launch", "At launch"],
  ["changes", "Changes"],
];

const CHANGES = {
  removed: { sign: "−", text: "Only in patch 1.00. Removed later." },
  added: { sign: "+", text: "Added after patch 1.00." },
  changed: { sign: "≠", text: "Changed after patch 1.00." },
  moved: { sign: "≠", text: "Moved after patch 1.00." },
};

export const isEnemy = ({ type }) => type === "mission_enemy";

// "Now" is about what missions bring today, so other changes only show in the two views of the past. An enemy that changed is still there today.
export function isInView({ type, change, mission }, view) {
  if (view === "changes") return Boolean(change);
  if (view === "launch") return change !== "added";
  const isThereNow = !change || change === "added" || (isEnemy({ type }) && change !== "removed");
  return isThereNow && type !== "mission_change" && mission.kind !== "Open world";
}

export const changeBadge = ({ change }) => (CHANGES[change] ? `<b class="change-badge change-badge--${change}" aria-label="${CHANGES[change].text}">${CHANGES[change].sign}</b>` : "");

// What happened to a pin since launch, one sentence per line.
export function changeLines(marker) {
  const { change, then, now, rounds, stretch } = marker;
  return [
    CHANGES[change]?.text,
    then && `At launch: ${then}.`,
    now && `Now: ${now}.`,
    rounds && `${rounds} rounds.`,
    stretch && `Part of the mission: ${stretch}.`,
  ].filter(Boolean);
}

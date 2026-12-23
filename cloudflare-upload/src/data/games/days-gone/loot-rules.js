const DEFAULT_ONE_TIME_SPAWN_ITEMS = new Set([
  "Ammo Tin",
]);
const NEW_GAME_PLUS_ONLY_ITEMS = new Set([
  "Growler Minigun",
]);

const PLACEHOLDER_NOTE = "Added manually";

// Lines that say what is not known. They help whoever checks the pins, not players.
const EMPTY_LINE = /^Spawn conditions: (none confirmed for this spot|unknown)\.$/;
const UNCERTAIN_SENTENCES = /\s*(Not confirmed in the game yet\.|Whether they stop once the nest is burned is not confirmed\.|Inferred from a Mobile Medical Site Order placed here\.)/g;
const POSSIBLE_CONDITIONS = "Also listed, may not apply:";

// Turns "Spawn conditions: before clearing X; after clearing Y." into one sentence:
// "Can spawn after clearing Y and before clearing X." Lines it can't read stay as written.
function spawnSentence(line) {
  const [, list, rest = ""] = line.match(/^Spawn conditions: (.+?)\.( Never during a story mission\.)?$/) ?? [];
  if (!list) return line;
  const milestones = { after: [], before: [] };
  const states = [];
  let unidentified = "";
  for (const condition of list.split("; ")) {
    const milestone = condition.match(/^(after|before) /)?.[1];
    if (milestone) milestones[milestone].push(condition);
    else if (/^between \d/.test(condition)) states.push(condition);
    else if (condition === "on foot, off the bike") states.push("while you are on foot");
    else if (condition === "riding the bike") states.push("while you are riding the bike");
    else if (condition === "one unidentified requirement") unidentified = " There is one more requirement that is not known.";
    else return line;
  }
  const steps = [...milestones.after, ...milestones.before];
  if (steps.length + states.length === 0) return line;
  const story = steps.length > 2 ? `${steps.slice(0, -1).join(", ")} and ${steps.at(-1)}` : steps.join(" and ");
  return `Can spawn ${[story, ...states].filter(Boolean).join(", ")}.${unidentified}${rest}`;
}

// The note as players see it. The full text stays in the data and the editor.
export function playerNote(marker) {
  const note = String(marker.note ?? "").trim();
  // The editor used to fill empty notes with this placeholder.
  if (note === PLACEHOLDER_NOTE) return "";
  const lines = note.replace(UNCERTAIN_SENTENCES, "").split("\n").filter((line) => !EMPTY_LINE.test(line));
  const hasConditions = lines.some((line) => line.startsWith("Spawn conditions:"));
  return lines.map((line) => line.replace(POSSIBLE_CONDITIONS, hasConditions ? "May also depend on:" : "May depend on:")).map(spawnSentence).join("\n").trim();
}

export function isOneTimeSpawn(marker) {
  if (typeof marker.oneTimeSpawn === "boolean") return marker.oneTimeSpawn;
  return DEFAULT_ONE_TIME_SPAWN_ITEMS.has(marker.title);
}

export function isNewGamePlusOnly(marker) {
  return marker.newGamePlusOnly === true || NEW_GAME_PLUS_ONLY_ITEMS.has(marker.title);
}

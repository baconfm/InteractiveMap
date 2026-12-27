// Each kind is one filter row with its own icon. An encounter belongs to the first kind whose words are in its title.
const KINDS = [
  { id: "survivor-car", label: "Survivor trapped in a car", words: ["trapped in a car"] },
  { id: "survivor-house", label: "Survivor trapped in a house", words: ["trapped in a house"] },
  { id: "survivor-road", label: "Survivors attacked on the road", words: ["attacked on the road"] },
  { id: "survivor", label: "Survivor", words: ["survivor"] },
  { id: "hostage", label: "Hostage", words: ["hostage"] },
  { id: "sniper", label: "Sniper Ambush", words: ["sniper"] },
  { id: "exploding-car", label: "Exploding Car Ambush", words: ["exploding car", "car ambush"] },
  { id: "motorcycle", label: "Motorcycle Ambush", words: ["motorcycle ambush"] },
  { id: "building", label: "Building Ambush", words: ["building ambush"] },
  { id: "play-dead", label: "Play-dead Ambush", words: ["play-dead"] },
  { id: "ied", label: "IED Ambush", words: ["ied ambush"] },
  { id: "remote-bombs", label: "Remote Bombs", words: ["remote bomb"] },
  { id: "bear-trap", label: "Bear Trap", words: ["bear trap"] },
  { id: "snare", label: "Snare Trap", words: ["snare"] },
  { id: "clothesline", label: "Clothesline Trap", words: ["clothesline"] },
  { id: "trap", label: "Other traps", words: ["trap"] },
  { id: "freaker-car", label: "Freaker in a Car", words: ["freaker in a car"] },
  { id: "crash", label: "Crash scene", words: ["crash scene"] },
  { id: "patrol", label: "Marauder patrol or looters", words: ["patrol", "looters", "scrappers"] },
  { id: "hunting", label: "Hunting party", words: ["hunting party"] },
  { id: "grab", label: "Grab ambush", words: ["grab ambush"] },
  { id: "newt-loot", label: "Newt hiding at loot", words: ["newt hiding", "hidden newt"] },
  { id: "freakers", label: "Freaker group", words: ["swarmers", "newts", "feeding at a nest", "freak show", "freaker group", "rager"] },
  { id: "camp-attack", label: "Camp under attack", words: ["camp under attack"] },
  { id: "supplies", label: "Supplies when you run low", words: ["supplies when"] },
  { id: "deer", label: "Deer crossing the road", words: ["deer crossing"] },
  { id: "marauders", label: "Marauders & Freaks", words: ["marauder", "freak"] },
];
const RESCUES = new Set(["survivor-car", "survivor-house", "survivor-road", "survivor", "hostage"]);
// Off until the reader ticks them, because there are many and they matter little.
const STARTS_HIDDEN = new Set(["deer"]);
const OTHER = { id: "other", label: "Other" };

export const RANDOM_ENCOUNTER_KINDS = [...KINDS, OTHER].map(({ id, label }) => [id, label]);
export const STARTING_ENCOUNTER_KINDS = RANDOM_ENCOUNTER_KINDS.map(([kind]) => kind).filter((kind) => !STARTS_HIDDEN.has(kind));
export const HIDDEN_ENCOUNTER_LABELS = RANDOM_ENCOUNTER_KINDS.filter(([kind]) => STARTS_HIDDEN.has(kind)).map(([, label]) => label);

function kindFor(marker) {
  const title = String(marker.title ?? "").toLocaleLowerCase();
  return KINDS.find(({ words }) => words.some((word) => title.includes(word))) ?? OTHER;
}

// The note of an encounter lists its loot on a line like "Loot here: medkit, scrap. 2 searchable bodies."
const LOOT_LINE = /^(Loot here:|\d+ searchable bod(y|ies)\b)/m;
export const hasEncounterLoot = (marker) => marker.type === "random_encounter" && LOOT_LINE.test(marker.note ?? "");
export const randomEncounterKind = (marker) => kindFor(marker).id;
export const isRescue = (marker) => marker.type === "random_encounter" && RESCUES.has(kindFor(marker).id);
export const randomEncounterLabel = (marker) => kindFor(marker).label;

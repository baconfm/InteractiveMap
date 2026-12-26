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
  { id: "active-trap", label: "Active trap", words: ["active trap"] },
  { id: "bear-trap", label: "Bear Trap", words: ["bear trap"] },
  { id: "snare", label: "Snare Trap", words: ["snare"] },
  { id: "clothesline", label: "Clothesline Trap", words: ["clothesline"] },
  { id: "trap", label: "Other traps", words: ["trap"] },
  { id: "freaker-car", label: "Freaker in a Car", words: ["freaker in a car"] },
  { id: "crash", label: "Crash scene", words: ["crash scene"] },
  { id: "marauders", label: "Marauders & Freaks", words: ["marauder", "freak"] },
];
const RESCUES = new Set(["survivor-car", "survivor-house", "survivor-road", "survivor", "hostage"]);
const OTHER = { id: "other", label: "Other" };

export const RANDOM_ENCOUNTER_KINDS = [...KINDS, OTHER].map(({ id, label }) => [id, label]);

function kindFor(marker) {
  const title = String(marker.title ?? "").toLocaleLowerCase();
  return KINDS.find(({ words }) => words.some((word) => title.includes(word))) ?? OTHER;
}

export const randomEncounterKind = (marker) => kindFor(marker).id;
export const isRescue = (marker) => marker.type === "random_encounter" && RESCUES.has(kindFor(marker).id);
export const randomEncounterLabel = (marker) => kindFor(marker).label;

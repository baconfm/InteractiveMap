export const RANDOM_ENCOUNTER_KINDS = [
  ["survivor", "Survivor"],
  ["hostage", "Hostage"],
  ["sniper", "Sniper Ambush"],
  ["exploding-car", "Exploding Car Ambush"],
  ["trap", "Traps"],
  ["marauders", "Marauders & Freaks"],
  ["other", "Other"],
];

export function randomEncounterKind(marker) {
  const title = String(marker.title ?? "").toLocaleLowerCase();
  if (title.includes("survivor")) return "survivor";
  if (title.includes("hostage")) return "hostage";
  if (title.includes("sniper")) return "sniper";
  if (title.includes("exploding car") || title.includes("car ambush")) return "exploding-car";
  if (title.includes("trap") || title.includes("snare") || title.includes("clothesline")) return "trap";
  if (title.includes("marauder") || title.includes("freak")) return "marauders";
  return "other";
}

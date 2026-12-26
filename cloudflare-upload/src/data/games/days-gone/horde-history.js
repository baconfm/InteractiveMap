// How a Horde was in the first release (patch 1.00), as one line of flavor text. From the game files.
const SIZE_IN_1_00 = {
  "Lobert Draw Ridge Horde": 400,
  ...Object.fromEntries([
    "Beaver Marsh Rest Stop", "Mt. Scott Ski Resort", "Sagebrush Point", "Beasley Lake", "Solomon Hill", "Cascade Lakes Rail Line",
    "Chemult Station", "Groose Gardens", "Juniper Ridge", "Rum Rye Gulch", "Friendship Ridge",
  ].map((name) => [`${name} Horde`, 200])),
};

export function hordeHistory({ type, title }) {
  if (type !== "horde") return "";
  if (title === "Rimview Ranch Horde") return "In the original 1.00 release of Days Gone, you could fight this horde before clearing the two infestations.";
  return SIZE_IN_1_00[title] ? `In the original 1.00 release of Days Gone, this horde was ${SIZE_IN_1_00[title]} Freakers strong.` : "";
}

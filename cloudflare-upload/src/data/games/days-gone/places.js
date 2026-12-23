// Named places, from the game's own place names and map markers.
//   level        0 regions, 1 camps and big towns, 2 checkpoints, ambush camps and main landmarks, 3 smaller places, 4 minor ones
//   aliases      other names that the search finds
//   approximate  the position is a rough one, so "Near ..." hints skip it
export const PLACES = [
  { name: "Cascades", kind: "region", level: 0, x: 3100, y: 1250, aliases: ["Cascade Wilderness"] },
  { name: "Belknap", kind: "region", level: 0, x: 1560, y: 1071, aliases: ["Belknap Wilderness"] },
  { name: "Crater Lake", kind: "region", level: 0, x: 1250, y: 4560 },
  { name: "Iron Butte", kind: "region", level: 0, x: 1259, y: 2512 },
  { name: "Lost Lake", kind: "region", level: 0, x: 2700, y: 3060 },
  { name: "Highway 97", kind: "region", level: 0, x: 3067, y: 4960 },
  { name: "Copeland's Camp", kind: "camp", level: 1, x: 2650, y: 1902, aliases: ["Peaceful Lake", "Peaceful Lake Camp"] },
  { name: "Hot Springs Camp", kind: "camp", level: 1, x: 1140, y: 1186, aliases: ["Tucker's Camp", "Salome Hot Springs"] },
  { name: "Lost Lake Camp", kind: "camp", level: 1, x: 2845, y: 2831, aliases: ["Iron Mike's Camp", "Lost Lake Resort"] },
  { name: "Diamond Lake Camp", kind: "camp", level: 1, x: 1102, y: 4133, aliases: ["Diamond Lake"] },
  { name: "Wizard Island Camp", kind: "camp", level: 1, x: 1630, y: 4650, aliases: ["Wizard Island"] },
  { name: "Iron Mike's Farm", kind: "camp", level: 3, x: 3706, y: 2473 },
  { name: "O'Leary Mountain", kind: "safehouse", level: 2, x: 2875, y: 1362, aliases: ["O'Leary", "O'Leary Safehouse"] },
  { name: "Bear Creek Hot Springs Ambush Camp", kind: "ambush_camp", level: 2, x: 1376, y: 564 },
  { name: "Belknap Caves Ambush Camp", kind: "ambush_camp", level: 2, x: 2213, y: 1323 },
  { name: "Black Crater Ambush Camp", kind: "ambush_camp", level: 2, x: 751, y: 1593 },
  { name: "West Cascades Ambush Camp", kind: "ambush_camp", level: 2, x: 2490, y: 1283 },
  { name: "Jefferson Rail Tunnel Ambush Camp", kind: "ambush_camp", level: 2, x: 2986, y: 640 },
  { name: "Horse Creek Ambush Camp", kind: "ambush_camp", level: 2, x: 3445, y: 1687 },
  { name: "Cascade Lakes Railway Ambush Camp", kind: "ambush_camp", level: 2, x: 2260, y: 3956 },
  { name: "Spruce Lake Ambush Camp", kind: "ambush_camp", level: 2, x: 925, y: 5256 },
  { name: "Aspen Butte Ambush Camp", kind: "ambush_camp", level: 2, x: 2734, y: 4629 },
  { name: "Bare Bay Ambush Camp", kind: "ambush_camp", level: 2, x: 2997, y: 5734 },
  { name: "Redwood RV Park Ambush Camp", kind: "ambush_camp", level: 2, x: 1048, y: 3115 },
  { name: "Wagon Road Ambush Camp", kind: "ambush_camp", level: 2, x: 1804, y: 1880 },
  { name: "Berley Lake Ambush Camp", kind: "ambush_camp", level: 2, x: 2427, y: 3377 },
  { name: "Deerborn Ambush Camp", kind: "ambush_camp", level: 2, x: 3617, y: 3037 },
  { name: "Pillette Bridge NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2194, y: 5640 },
  { name: "Chemult Community College NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2891, y: 5042 },
  { name: "Old Pioneer Cemetery NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 3867, y: 724 },
  { name: "Marion Forks Tunnel NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2329, y: 792 },
  { name: "Little Bear Lake NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2483, y: 1642 },
  { name: "Iron Butte Pass NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 1384, y: 1706 },
  { name: "Rogue Tunnel NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 1671, y: 2870 },
  { name: "Santiam Tunnel NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2733, y: 3647 },
  { name: "Volcanic Legacy Scenic Byway NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2431, y: 4269 },
  { name: "Old Sawmill NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 3124, y: 3320 },
  { name: "Spruce Lake NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 937, y: 5256 },
  { name: "Horse Lake NERO Checkpoint", kind: "nero_checkpoint", level: 2, x: 2795, y: 968 },
  { name: "Berley Lake Infestation", kind: "infestation", level: 3, x: 2775, y: 3529 },
  { name: "Cascade Lakes Rail Line Infestation", kind: "infestation", level: 3, x: 3022, y: 4429 },
  { name: "Chemult College Infestation", kind: "infestation", level: 3, x: 2874, y: 5163 },
  { name: "Crazy Willie's Infestation", kind: "infestation", level: 3, x: 2019, y: 1559 },
  { name: "High Desert Logging Co. Infestation", kind: "infestation", level: 3, x: 3205, y: 1574 },
  { name: "Marion Forks Infestation", kind: "infestation", level: 3, x: 2066, y: 691 },
  { name: "Patjens Lakes Infestation", kind: "infestation", level: 3, x: 936, y: 714 },
  { name: "Pioneer Cemetery Infestation", kind: "infestation", level: 3, x: 3575, y: 722 },
  { name: "Rimview Ranch Infestation", kind: "infestation", level: 3, x: 2556, y: 4404 },
  { name: "Rogue Camp Infestation", kind: "infestation", level: 3, x: 2036, y: 2928 },
  { name: "Sherman's Camp Infestation", kind: "infestation", level: 3, x: 3401, y: 2527 },
  { name: "Tumblebug River Infestation", kind: "infestation", level: 3, x: 2326, y: 4181 },
  { name: "Northwest Belknap NERO Site", kind: "nero_site", level: 3, x: 830, y: 933 },
  { name: "West Belknap NERO Site", kind: "nero_site", level: 3, x: 736, y: 1117 },
  { name: "White King Mine NERO Site", kind: "nero_site", level: 3, x: 2531, y: 658 },
  { name: "Grotto Caves NERO Site", kind: "nero_site", level: 3, x: 3511, y: 644 },
  { name: "Rail Bridge NERO Site", kind: "nero_site", level: 3, x: 3418, y: 1559 },
  { name: "Buck Meadow Bridge NERO Site", kind: "nero_site", level: 3, x: 2861, y: 2137 },
  { name: "Lost Cabin Mine NERO Site", kind: "nero_site", level: 3, x: 880, y: 3905 },
  { name: "Dog Prairie NERO Site", kind: "nero_site", level: 3, x: 694, y: 4195 },
  { name: "Phantom Ship NERO Site", kind: "nero_site", level: 3, x: 2108, y: 4920 },
  { name: "Dead Coyote NERO Site", kind: "nero_site", level: 3, x: 870, y: 5091 },
  { name: "South Crater Lake NERO Site", kind: "nero_site", level: 3, x: 1532, y: 5176 },
  { name: "Ice Wind Cave NERO Site", kind: "nero_site", level: 3, x: 2648, y: 4724 },
  { name: "North Highway 97 NERO Site", kind: "nero_site", level: 3, x: 3083, y: 4626 },
  { name: "Parker Meadow NERO Site", kind: "nero_site", level: 3, x: 3131, y: 5464 },
  { name: "South Highway 97 NERO Site", kind: "nero_site", level: 3, x: 2478, y: 5933 },
  { name: "South Iron Butte NERO Site", kind: "nero_site", level: 3, x: 1130, y: 3162 },
  { name: "East Lost Lake NERO Site", kind: "nero_site", level: 3, x: 3827, y: 2131 },
  { name: "Scout Lake NERO Site", kind: "nero_site", level: 3, x: 3513, y: 3278 },
  { name: "Marion Forks", kind: "town", level: 1, x: 1956, y: 685 },
  { name: "Sherman's Camp", kind: "town", level: 1, x: 3459, y: 2527 },
  { name: "Rogue Camp", kind: "town", level: 1, x: 2060, y: 2960 },
  { name: "Westfir", kind: "town", level: 2, x: 2242, y: 2736 },
  { name: "Mazama Village", kind: "town", level: 1, x: 850, y: 4976 },
  { name: "Diamond Lake Village", kind: "town", level: 2, x: 1309, y: 4062 },
  { name: "Chemult", kind: "town", level: 1, x: 3183, y: 4736 },
  { name: "Chemult Community College", kind: "town", level: 1, x: 2757, y: 5118 },
  { name: "Crazy Willie's", kind: "landmark", level: 2, x: 1965, y: 1574 },
  { name: "Salome Hot Springs", kind: "landmark", level: 3, x: 1066, y: 1137 },
  { name: "Bear Creek Hot Springs", kind: "landmark", level: 3, x: 1441, y: 650 },
  { name: "Belknap Radio Tower", kind: "landmark", level: 3, x: 879, y: 668 },
  { name: "Belknap Forest Service Watch Tower", kind: "landmark", level: 3, x: 1751, y: 1356 },
  { name: "Belknap Caves", kind: "cave", level: 3, x: 1998, y: 1274 },
  { name: "Belknap Crater", kind: "nature", level: 2, x: 2093, y: 1082, approximate: true },
  { name: "Lava Arch", kind: "cave", level: 3, x: 1734, y: 1141 },
  { name: "Three Fingered Jack Viewpoint", kind: "viewpoint", level: 3, x: 1480, y: 876 },
  { name: "Patjens Lakes", kind: "lake", level: 2, x: 1014, y: 871 },
  { name: "Shadow Lake", kind: "lake", level: 3, x: 2219, y: 462 },
  { name: "Twin Craters", kind: "nature", level: 3, x: 2200, y: 1906, approximate: true },
  { name: "Cascade Radio Tower", kind: "landmark", level: 3, x: 2446, y: 1280 },
  { name: "Caldera Hydro Dam", kind: "landmark", level: 2, x: 3311, y: 1154 },
  { name: "Old Pioneer Cemetery", kind: "landmark", level: 2, x: 3640, y: 736 },
  { name: "Grotto Caves", kind: "cave", level: 3, x: 3587, y: 624 },
  { name: "The White King Mine", kind: "cave", level: 3, x: 2566, y: 638 },
  { name: "Horse Lake", kind: "lake", level: 3, x: 2806, y: 836 },
  { name: "Little Bear Lake", kind: "lake", level: 3, x: 2441, y: 1586, approximate: true },
  { name: "Peaceful Lake", kind: "lake", level: 3, x: 2623, y: 1956 },
  { name: "Proxy Falls", kind: "waterfall", level: 3, x: 3319, y: 1973, approximate: true },
  { name: "Cascade Highway", kind: "road", level: 4, x: 3432, y: 1452, approximate: true },
  { name: "Old Sawmill", kind: "landmark", level: 1, x: 3166, y: 3215 },
  { name: "Opal Creek Falls", kind: "waterfall", level: 3, x: 3317, y: 3244 },
  { name: "Camp Pioneer", kind: "landmark", level: 2, x: 2063, y: 2585 },
  { name: "Lucky Lad Mine", kind: "cave", level: 2, x: 3555, y: 2876 },
  { name: "Metolius Lava Cave", kind: "cave", level: 3, x: 2777, y: 2444 },
  { name: "Berley Lake", kind: "lake", level: 2, x: 2614, y: 3473 },
  { name: "River Flow Farms", kind: "farm", level: 3, x: 3836, y: 2137, approximate: true },
  { name: "Wapinitia Road", kind: "road", level: 4, x: 2277, y: 2853, approximate: true },
  { name: "Sundew Transportation Complex", kind: "landmark", level: 2, x: 1545, y: 2455 },
  { name: "Iron Butte Ranch & Golf Course", kind: "landmark", level: 1, x: 907, y: 2783 },
  { name: "Snowbrush Ranch", kind: "farm", level: 3, x: 1696, y: 2609 },
  { name: "Waldo Lake Hydro Dam", kind: "landmark", level: 3, x: 1010, y: 3020 },
  { name: "Waldo Lake", kind: "lake", level: 2, x: 907, y: 3085 },
  { name: "Cloverdale Research Facility", kind: "landmark", level: 1, x: 1485, y: 3068 },
  { name: "Cone Peak", kind: "nature", level: 3, x: 1646, y: 2306, approximate: true },
  { name: "Lost Cabin Mine", kind: "cave", level: 2, x: 858, y: 3992 },
  { name: "Wizard Island", kind: "nature", level: 2, x: 1716, y: 4709 },
  { name: "Crater Lake Visitor's Center", kind: "landmark", level: 2, x: 2251, y: 5162 },
  { name: "Booker-Hicks Logging Camp", kind: "landmark", level: 2, x: 1970, y: 3798 },
  { name: "Phantom Ship", kind: "nature", level: 3, x: 2120, y: 4950 },
  { name: "Rocky Point Cavern", kind: "cave", level: 3, x: 1468, y: 3828 },
  { name: "Rimview Ranch", kind: "farm", level: 2, x: 2566, y: 4448, approximate: true },
  { name: "Mt. Bailey", kind: "nature", level: 2, x: 925, y: 4031, approximate: true },
  { name: "McLeod Ridge", kind: "nature", level: 3, x: 1606, y: 3796, approximate: true },
  { name: "Tumblebug River", kind: "river", level: 3, x: 2326, y: 4181, approximate: true },
  { name: "Mt. Scott Ski Resort", kind: "landmark", level: 1, x: 3134, y: 4156 },
  { name: "Chemult Station", kind: "landmark", level: 2, x: 3235, y: 4871, approximate: true },
  { name: "Beaver Marsh Rest Stop", kind: "landmark", level: 3, x: 2698, y: 4109, approximate: true },
  { name: "Beasley Lake", kind: "lake", level: 3, x: 3536, y: 4299, approximate: true },
  { name: "Sagebrush Point", kind: "nature", level: 4, x: 3285, y: 4176, approximate: true },
  { name: "Groose Gardens", kind: "landmark", level: 3, x: 3087, y: 5205, approximate: true },
  { name: "Friendship Ridge", kind: "nature", level: 4, x: 2834, y: 5613, approximate: true },
  { name: "Lobert Draw Ridge", kind: "nature", level: 4, x: 2377, y: 5996, approximate: true },
  { name: "Rum Rye Gulch", kind: "nature", level: 4, x: 2626, y: 5358, approximate: true },
  { name: "Juniper Ridge", kind: "nature", level: 4, x: 2447, y: 5366, approximate: true },
  { name: "Solomon Hill", kind: "nature", level: 4, x: 3098, y: 4351, approximate: true },
  { name: "Parker Meadow", kind: "nature", level: 4, x: 3123, y: 5480 },
];

// How far "Near ..." reaches, in map units.
const NEAR_DISTANCE = 250;
// Nests and NERO sites are less known than the town or lake beside them, so they count as further away.
const LESS_KNOWN = { infestation: 1.5, nero_site: 1.5 };
const NEAR_PLACES = PLACES.filter(({ kind, approximate }) => !approximate && !["region", "road"].includes(kind));

export function nearestPlace({ x, y }) {
  let nearest;
  let shortest = NEAR_DISTANCE;
  NEAR_PLACES.forEach((place) => {
    const distance = Math.hypot(place.x - x, place.y - y) * (LESS_KNOWN[place.kind] ?? 1);
    if (distance < shortest) { nearest = place; shortest = distance; }
  });
  return nearest;
}

const plain = (text) => text.toLocaleLowerCase("en").replace(/[^a-z0-9]+/g, " ").replace(/ s\b/g, "s").trim();

// The best matches first: names that start with the text, then names with a word that does, then the rest.
export function findPlaces(text, limit = 6) {
  const term = plain(text);
  if (term.length < 2) return [];
  const rank = (name) => {
    const words = plain(name);
    if (words.startsWith(term)) return 0;
    if (words.includes(` ${term}`)) return 1;
    return words.includes(term) ? 2 : Infinity;
  };
  return PLACES.map((place) => ({ place, score: Math.min(rank(place.name), ...(place.aliases ?? []).map(rank)) }))
    .filter(({ score }) => score < Infinity)
    .sort((a, b) => a.score - b.score || a.place.level - b.place.level || a.place.name.localeCompare(b.place.name))
    .slice(0, limit)
    .map(({ place }) => place);
}

// Where a loot pin's item lies, when that is not in the open. From the game's map files.
//   container  a key of CONTAINERS. Everything except bodies always gives the item placed in it.
//   body       whose body it is, a key of BODY_ODDS
//   gives      what a body always holds, on top of the roll
export const CONTAINERS = {
  car_trunk: { group: "trunk", text: "In a car's trunk." },
  suv_trunk: { group: "trunk", text: "In an SUV's trunk." },
  body: { group: "body", text: "On a body you can search." },
  nero_crate: { group: "nero", text: "In a NERO med crate." },
  nero_box: { group: "nero", text: "In a NERO box." },
  ambulance: { group: "ambulance", text: "In an ambulance." },
  rescue: { group: "ambulance", text: "In a rescue vehicle." },
  box: { group: "other", text: "In a box." },
  cabinet: { group: "other", text: "In a cabinet." },
  fridge: { group: "other", text: "In a mini fridge." },
  safe: { group: "other", text: "In a safe." },
  display_case: { group: "other", text: "In a display case." },
};

export const CONTAINER_GROUPS = [
  ["trunk", "Car trunks"],
  ["body", "Bodies"],
  ["nero", "NERO crates"],
  ["ambulance", "Ambulances"],
  ["other", "Boxes and more"],
];

export const containerGroup = (marker) => CONTAINERS[marker.container]?.group;

// The game picks one entry, then gives one item from it. Without a result it gives scrap.
const BODY_ODDS = {
  marauder: ["Scrap, Rag or Bottle: 80%", "Medkit or Nails: 20%"],
  militia: ["Rag, Bottle or Scrap: 60%", "Scrap: 40%"],
  survivor: ["Can: 60%", "Rag or Bandage: 40%"],
  nero: ["Scrap ×1 to 3"],
  swarmer: ["Freaker ear"],
  newt: ["Newt ear"],
};

export const bodyOdds = (marker) => BODY_ODDS[marker.body] ?? [];

const counted = (names) => [...new Set(names)].map((name) => {
  const count = names.filter((entry) => entry === name).length;
  return count > 1 ? `${name} ×${count}` : name;
});

export const bodyGives = (marker) => counted(marker.gives ?? []);

// The line above the pin's own note. Notes that already name the trunk stay as they are.
export function containerText(marker, note = "") {
  const text = CONTAINERS[marker.container]?.text;
  if (!text || /\btrunk\b/i.test(note)) return "";
  if (marker.body) return BODY_ODDS[marker.body]?.length > 1 ? `${text} You get scrap instead of an item you have no recipe for yet.` : text;
  return `${text} Always this item.`;
}

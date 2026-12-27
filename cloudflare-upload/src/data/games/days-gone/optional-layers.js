// Pins that come from the game files instead of the editor. They stay out of the published snapshot and the editor.
//   file    the file under assets/games/days-gone/optional-layers/
//   merged  adds the pins to the filter rows of the published ones. The others get a row of their own on the full map, off by default.
//   onDemand the full map only loads the file once its pins are needed.
//   count   how many pins the file has, for totals before it is loaded
export const OPTIONAL_LAYERS = [
  { id: "loot", file: "loot", merged: true },
  { id: "plants", file: "plants", merged: true },
  { id: "saplings", file: "saplings", merged: true },
  { id: "encounters", file: "encounters", merged: true, onDemand: true, count: 830 },
  { id: "animals", file: "animals", count: 200, label: "Animals", icon: { type: "animal_spawn", animal: "Deer" } },
  // Each item names the encounter pins it belongs to in "encounters".
  { id: "encounter-loot", file: "encounter-loot", count: 770, label: "Random encounter loot", icon: { type: "random_encounter", title: "Supplies when you run low", note: "Loot here:" } },
  { id: "gun-lockers", file: "gun-lockers", count: 28, label: "Gun lockers", icon: { type: "gun_locker" } },
  { id: "out-of-bounds", file: "out-of-bounds", count: 24, label: "Out of bounds", icon: { type: "out_of_bounds" } },
];

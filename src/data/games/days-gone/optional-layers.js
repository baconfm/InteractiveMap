// Pins that come from the game files instead of the editor. They stay out of the published snapshot and the editor.
//   file    the file under assets/games/days-gone/optional-layers/
//   merged  adds the pins to the filter rows of the published ones. The others get a row of their own on the full map, off by default.
export const OPTIONAL_LAYERS = [
  { id: "loot", file: "loot", merged: true },
  { id: "plants", file: "plants", merged: true },
  { id: "saplings", file: "saplings", merged: true },
  { id: "encounters", file: "encounters", merged: true },
  { id: "animals", file: "animals", label: "Animals", icon: { type: "animal_spawn", animal: "Deer" } },
  { id: "out-of-bounds", file: "out-of-bounds", label: "Out of bounds", icon: { type: "out_of_bounds" } },
];

// Pins that come from the game files instead of the editor. They stay out of the published snapshot and the editor.
//   file    the file under assets/games/days-gone/optional-layers/
//   merged  adds the pins to the filter rows of the published ones
export const OPTIONAL_LAYERS = [
  { id: "loot", file: "loot", merged: true },
  { id: "plants", file: "plants", merged: true },
  { id: "saplings", file: "saplings", merged: true },
  { id: "encounters", file: "encounters", merged: true },
  { id: "animals", file: "animals", label: "Animals", icon: { type: "animal_spawn", animal: "Deer" } },
];

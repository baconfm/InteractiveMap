// A searchable car hood ignores the item placed in it. The game rolls 0 to 10 when the hood opens: one number gives a
// suppressor, the other ten give 3 to 5 scrap. Hoods without that roll keep the name of what they give.
//   vehicle  "car", "suv" or "pickup". All three have the same odds.
export const CAR_HOOD = "Car Hood";
export const isCarHood = (marker) => marker.title === CAR_HOOD;

// Choosing one of these in the filters also shows the hoods. Suppressors are left out: their filters only show sure ones.
export const HOOD_ITEMS = ["Scrap"];
// The name of the filter row.
export const HOOD_FILTER_LABEL = `${CAR_HOOD} — 9% suppressor chance`;

export const HOOD_ODDS = ["Scrap ×3 to 5: 91%", "Suppressor ×1: 9%"];
const VEHICLES = { car: "a car", suv: "an SUV", pickup: "a pickup truck" };
export const hoodText = ({ vehicle }) => `Under the hood of ${VEHICLES[vehicle] ?? VEHICLES.car}. The game picks one of the two when you open it.\nThe chances come from the game files: 10 in 11 for scrap, 1 in 11 for a suppressor.`;

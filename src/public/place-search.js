import { findPlaces } from "../data/games/days-gone/places.js";

const KIND_LABELS = {
  region: "Region", camp: "Camp", safehouse: "Safehouse", ambush_camp: "Ambush camp", nero_checkpoint: "NERO checkpoint", infestation: "Infestation",
  nero_site: "NERO site", town: "Town", landmark: "Landmark", lake: "Lake", nature: "Landmark", cave: "Cave or mine", waterfall: "Waterfall",
  farm: "Farm", road: "Road", river: "River", viewpoint: "Viewpoint",
};

// Lists matching places below the search field. Choosing one, or pressing Enter for the first, moves the map there.
export function createPlaceSearch({ onSelect, onClear }) {
  const input = document.querySelector("#legend-search-input");
  const results = document.querySelector("#place-results");
  const select = (place) => {
    results.hidden = true;
    onSelect(place);
  };
  const render = () => {
    const places = findPlaces(input.value);
    results.replaceChildren(...places.map((place) => {
      const button = Object.assign(document.createElement("button"), { type: "button", textContent: place.name });
      button.append(Object.assign(document.createElement("small"), { textContent: KIND_LABELS[place.kind] }));
      button.addEventListener("click", () => select(place));
      return button;
    }));
    results.hidden = !places.length;
  };
  input.addEventListener("input", () => { render(); if (!input.value) onClear(); });
  input.addEventListener("focus", render);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const [place] = findPlaces(input.value, 1);
    if (place) select(place);
  });
}

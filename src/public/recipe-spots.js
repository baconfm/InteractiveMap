import { DAYS_GONE_RECIPES, resourceNameForId } from "../data/games/days-gone/crafting-recipes.js";
import { resourceIdFor } from "../data/games/days-gone/focused-maps.js";
import { isOneTimeSpawn } from "../data/games/days-gone/loot-rules.js";

// Map units around a pickup that count as one gathering spot.
const SPOT_RADIUS = 130;
const MAX_SPOTS = 3;

// Each requirement lists the resources that can fill it, such as an alarm clock or a car alarm.
function requirementsFor(recipe) {
  return [
    ...recipe.ingredients.map(([id, amount]) => ({ ids: [id], amount })),
    ...recipe.alternatives.map(([, options]) => ({ ids: options.map(([id]) => id), amount: options[0][1] })),
  ];
}

export const recipeById = (id) => DAYS_GONE_RECIPES.find((recipe) => recipe.id === id);
export const recipeResources = (recipe) => new Set(requirementsFor(recipe).flatMap(({ ids }) => ids));
export const recipeText = (recipe) => requirementsFor(recipe)
  .map(({ ids, amount }) => `${amount > 1 ? `${amount} ` : ""}${ids.map(resourceNameForId).join(" or ")}`).join(" + ");

// Finds the places where one stop gives the most crafts. One-time and inaccessible pickups don't count.
export function bestSpots(recipe, markers) {
  const requirements = requirementsFor(recipe);
  const usable = markers
    .filter((marker) => !marker.optional && marker.inaccessible !== true && !isOneTimeSpawn(marker))
    .map((marker) => ({ marker, slot: requirements.findIndex(({ ids }) => ids.includes(resourceIdFor(marker))) }))
    .filter(({ slot }) => slot >= 0);
  const bySlot = requirements.map((_, slot) => usable.filter((entry) => entry.slot === slot));
  const rarest = bySlot.reduce((best, entries) => (entries.length < best.length ? entries : best));
  const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
  const candidates = rarest.map(({ marker }) => {
    const nearby = usable.filter((entry) => distance(entry.marker.position, marker.position) <= SPOT_RADIUS);
    const counts = requirements.map((_, slot) => nearby.filter((entry) => entry.slot === slot).reduce((sum, entry) => sum + (Number(entry.marker.quantity) || 1), 0));
    return { position: marker.position, region: marker.region, crafts: Math.min(...requirements.map(({ amount }, slot) => Math.floor(counts[slot] / amount))), pickups: nearby.length, markers: nearby.map((entry) => entry.marker), contents: requirements.map(({ ids }, slot) => `${ids.map(resourceNameForId).join(" or ")} ×${counts[slot]}`).join(", "), radius: SPOT_RADIUS };
  }).filter(({ crafts }) => crafts > 0).sort((a, b) => b.crafts - a.crafts || b.pickups - a.pickups);
  return candidates.reduce((spots, spot) => (
    spots.length < MAX_SPOTS && spots.every(({ position }) => distance(position, spot.position) > SPOT_RADIUS * 2) ? [...spots, spot] : spots
  ), []);
}

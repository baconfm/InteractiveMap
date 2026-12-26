const LOCATION_TYPES = [
  ["camp", "Camp"],
  ["ambush_camp", "Ambush camp"],
  ["nero_checkpoint", "NERO checkpoint"],
  ["frog_jump", "Frog Jump"],
  ["horde", "Horde"],
  ["horde_cheese", "Cheese spot"],
  ["encounter:sniper", "Sniper"],
  ["encounter:survivor", "Survivor"],
  ["encounter:clothesline", "Clothesline Trap"],
  ["encounter:marauders-freaks", "Marauders and Freaks"],
  ["encounter:snare", "Snare Trap"],
  ["encounter:other", "Other"],
];

const FAST_TRAVEL_TYPES = new Set(["camp", "ambush_camp", "nero_checkpoint"]);

function locationOption(marker) {
  if (marker.type !== "random_encounter") return marker.type;
  const title = (marker.title ?? "").toLowerCase();
  if (title.includes("sniper")) return "encounter:sniper";
  if (title.includes("survivor")) return "encounter:survivor";
  if (title.includes("clothesline")) return "encounter:clothesline";
  if (title.includes("marauder") && title.includes("freak")) return "encounter:marauders-freaks";
  if (title.includes("snare")) return "encounter:snare";
  return "encounter:other";
}

const isHorde = ({ type }) => type === "horde";

function storedLocationType(value) {
  return value.startsWith("encounter:") ? "random_encounter" : value;
}

export class MapLocationEditor {
  constructor({ store, elements, regionForPosition, onDelete }) {
    this.onDelete = onDelete;
    this.store = store;
    this.elements = elements;
    this.regionForPosition = regionForPosition;
    this.stage = null;
    this.pendingParent = null;
    this.selectedId = null;
    this.elements.type.replaceChildren(...LOCATION_TYPES.map(([value, label]) => new Option(label, value)));
    this.bindEvents();
    this.updateCount();
    this.store.subscribe(() => this.updateCount());
  }

  bindEvents() {
    this.elements.type.addEventListener("change", () => {
      this.showTypeFields();
      const value = this.elements.type.value;
      if (value.startsWith("encounter:")) {
        this.elements.title.value = value === "encounter:other"
          ? "Random Encounter"
          : LOCATION_TYPES.find(([type]) => type === value)[1];
      }
    });
    this.elements.place.addEventListener("click", () => this.begin());
    this.elements.cancel.addEventListener("click", () => this.reset());
    this.elements.save.addEventListener("click", () => this.save());
    this.elements.delete.addEventListener("click", () => this.delete());
  }

  // Only places you can travel to get an arrival point. Only a cheese spot belongs to a horde.
  showTypeFields() {
    this.elements.cheese.hidden = this.elements.type.value !== "horde_cheese";
    this.elements.arrival.closest("label").hidden = !FAST_TRAVEL_TYPES.has(this.elements.type.value);
    const chosen = this.elements.horde.value;
    const hordes = this.store.getAll().filter(isHorde).sort((a, b) => a.title.localeCompare(b.title));
    this.elements.horde.replaceChildren(new Option("The nearest one", ""), ...hordes.map(({ id, title }) => new Option(title, id)));
    this.elements.horde.value = hordes.some(({ id }) => id === chosen) ? chosen : "";
  }

  cheeseFields(position) {
    if (this.elements.type.value !== "horde_cheese") return {};
    const distance = (marker) => Math.hypot(marker.position.x - position.x, marker.position.y - position.y);
    const nearest = this.store.getAll().filter(isHorde).sort((a, b) => distance(a) - distance(b))[0];
    return { hordeId: this.elements.horde.value || nearest?.id, testedOn: this.elements.testedOn.value.trim() };
  }

  begin() {
    const title = this.elements.title.value.trim();
    if (!title) {
      this.elements.status.textContent = "Give this location a name first.";
      return;
    }
    this.stage = "location";
    this.pendingParent = null;
    this.clearSelection();
    this.elements.place.disabled = true;
    this.elements.cancel.disabled = false;
    this.elements.status.textContent = `Click the map to place ${title}.`;
  }

  place(position) {
    if (!this.stage) return false;
    if (this.stage === "location") {
      const title = this.elements.title.value.trim();
      const type = storedLocationType(this.elements.type.value);
      const parent = this.store.add({
        id: `map-location-${Date.now()}`,
        title,
        type,
        note: this.elements.note.value.trim(),
        photos: this.elements.photos.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
        position,
        region: this.regionForPosition(position),
        ...this.cheeseFields(position),
      });
      if (!FAST_TRAVEL_TYPES.has(type) || !this.elements.arrival.checked) {
        this.reset();
        const horde = this.store.getAll().find(({ id }) => id === parent.hordeId);
        if (horde) this.elements.status.textContent = `${title} placed for the ${horde.title}. Click the pin to change that.`;
        return true;
      }
      this.pendingParent = parent;
      this.stage = "arrival";
      this.elements.status.textContent = `Click the map to place the fast-travel arrival for ${title}.`;
      return true;
    }
    this.store.add({
      id: `fast-travel-arrival-${Date.now()}`,
      parentId: this.pendingParent.id,
      title: `${this.pendingParent.title} arrival`,
      type: "fast_travel_arrival",
      note: `Fast travel arrival for ${this.pendingParent.title}.`,
      position,
      region: this.regionForPosition(position),
    });
    this.reset();
    return true;
  }

  reset() {
    this.stage = null;
    this.pendingParent = null;
    this.clearSelection();
    this.elements.horde.value = "";
    this.showTypeFields();
    this.elements.place.disabled = false;
    this.elements.cancel.disabled = true;
    this.elements.status.textContent = "Choose a location type, then place its map pin.";
  }

  edit(marker) {
    this.stage = null;
    this.pendingParent = null;
    this.selectedId = marker.id;
    const isArrival = marker.type === "fast_travel_arrival";
    this.elements.title.value = marker.title;
    this.elements.note.value = marker.note ?? "";
    this.elements.photos.value = (marker.photos ?? []).join("\n");
    this.elements.type.value = isArrival ? "" : locationOption(marker);
    this.elements.type.disabled = isArrival;
    this.showTypeFields();
    this.elements.horde.value = marker.hordeId ?? "";
    if (marker.type === "horde_cheese") this.elements.testedOn.value = marker.testedOn ?? "";
    this.elements.arrival.checked = !isArrival && this.store.getAll().some((item) => item.parentId === marker.id);
    this.elements.arrival.disabled = true;
    this.elements.place.disabled = false;
    this.elements.cancel.disabled = true;
    this.elements.save.disabled = false;
    this.elements.delete.disabled = false;
    this.elements.status.textContent = isArrival
      ? "Editing fast-travel arrival. Drag the pin to move it."
      : "Editing location. Drag the pin to move it.";
  }

  save() {
    const marker = this.store.getAll().find((item) => item.id === this.selectedId);
    const title = this.elements.title.value.trim();
    if (!marker || !title) {
      this.elements.status.textContent = "Select a pin and give it a name before saving.";
      return;
    }
    const patch = {
      title,
      note: this.elements.note.value.trim(),
      photos: this.elements.photos.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean),
    };
    if (marker.type !== "fast_travel_arrival") {
      patch.type = storedLocationType(this.elements.type.value);
      Object.assign(patch, marker.hordeId && { hordeId: undefined, testedOn: undefined }, this.cheeseFields(marker.position));
    }
    this.store.update(marker.id, patch);
    if (marker.type !== "fast_travel_arrival") {
      this.store.getAll()
        .filter((item) => item.parentId === marker.id)
        .forEach((arrival) => this.store.update(arrival.id, {
          title: `${title} arrival`,
          note: `Fast travel arrival for ${title}.`,
        }));
    }
    this.elements.status.textContent = `${title} saved.`;
  }

  delete() {
    const marker = this.store.getAll().find((item) => item.id === this.selectedId);
    if (!marker) return;
    const linkedArrivals = this.store.getAll().filter((item) => item.parentId === marker.id);
    linkedArrivals.forEach((arrival) => this.store.remove(arrival.id));
    this.store.remove(marker.id);
    this.onDelete?.(marker.title, [marker, ...linkedArrivals]);
    this.reset();
  }

  clearSelection() {
    this.selectedId = null;
    this.elements.type.disabled = false;
    this.elements.arrival.disabled = false;
    this.elements.save.disabled = true;
    this.elements.delete.disabled = true;
  }

  updateCount() {
    this.elements.count.value = this.store.getAll().filter((marker) => marker.type !== "fast_travel_arrival").length;
  }
}

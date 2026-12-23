// The editor keeps its locations in the browser, so pins added to the project files later would stay unseen,
// and the next publish would delete them. This brings those pins and changes into the browser's copy.
const MADE_IN_EDITOR = /^(map-location|fast-travel-arrival)-\d+$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (records) => new Map(records.map((record) => [record.id, record]));

// replaced: values that changes in the project files replaced, from replaced-values.json. They tell an old copy from
// an edit when this browser has no earlier disk copy to compare with.
const isReplaced = (replaced, id, key, value) => Boolean(replaced?.[id]?.[key]?.some((old) => same(old, value)));

// saved: the browser's copy. disk: published-map.json now. base: the disk copy this browser saw last, if any.
export function mergeDiskUpdates({ saved, disk, base, replaced }) {
  const savedById = byId(saved);
  const baseById = base && byId(base);
  // Without a base, a missing pin that was made in this editor was deleted here on purpose.
  const isNew = ({ id }) => !savedById.has(id) && (baseById ? !baseById.has(id) : !MADE_IN_EDITOR.test(id));
  const added = disk.filter(isNew);
  const diskById = byId(disk);
  let updated = 0;
  const markers = saved.map((marker) => {
    const current = diskById.get(marker.id);
    if (!current) return marker;
    const before = baseById?.get(marker.id);
    // The editor's own edits win. Without a base, only text added after the editor's own note counts as a change.
    const changes = Object.entries(current).filter(([key, value]) => {
      if (same(value, marker[key])) return false;
      if (baseById) return before !== undefined && !same(value, before[key]) && same(marker[key], before[key]);
      if (isReplaced(replaced, marker.id, key, marker[key])) return true;
      return key === "note" && typeof value === "string" && value.startsWith((marker.note ?? "").trimEnd());
    });
    if (!changes.length) return marker;
    updated += 1;
    return { ...marker, ...Object.fromEntries(changes) };
  });
  return { markers: [...markers, ...added], added: added.length, updated };
}

// Loot: the browser stores whole pins it added (manual) and changed fields (overrides) on top of the disk copy.
// This keeps only what differs because of an edit made here, so later changes in the project files show up.
//   bases  the disk record each unpublished edit was made on, by id
export function mergeLootUpdates({ manual, overrides, bases, disk, replaced, removed = [] }) {
  const diskById = byId(disk);
  const removedIds = new Set(removed);
  const manualById = byId(manual);
  const next = { manual: [], overrides: {}, bases: {}, updated: 0 };
  for (const id of new Set([...manualById.keys(), ...Object.keys(overrides)])) {
    const current = diskById.get(id);
    const own = manualById.get(id);
    const patch = overrides[id];
    const base = bases[id];
    if (!current) {
      // Pins that are not on disk are unpublished, unless they were on disk before and the files dropped them.
      if (own && !patch?.hidden && !base && !removedIds.has(id)) {
        next.manual.push(own);
        if (patch) next.overrides[id] = patch;
      } else if (own && !patch?.hidden) next.updated += 1;
      continue;
    }
    if (patch?.hidden) {
      next.overrides[id] = patch;
      next.bases[id] = base ?? current;
      continue;
    }
    const local = { ...own, ...patch };
    const edits = Object.entries(local).filter(([key, value]) => {
      if (key === "id" || same(value, current[key])) return false;
      return base ? !same(value, base[key]) : !isReplaced(replaced, id, key, value);
    });
    if (Object.entries(local).some(([key, value]) => !same(value, current[key]) && !edits.some(([name]) => name === key))) next.updated += 1;
    if (!edits.length) continue;
    next.overrides[id] = Object.fromEntries(edits);
    next.bases[id] = current;
  }
  return next;
}

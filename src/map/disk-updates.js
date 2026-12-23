// The editor keeps its locations in the browser, so pins added to the project files later would stay unseen,
// and the next publish would delete them. This brings those pins and changes into the browser's copy.
const MADE_IN_EDITOR = /^(map-location|fast-travel-arrival)-\d+$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const byId = (records) => new Map(records.map((record) => [record.id, record]));

// saved: the browser's copy. disk: published-map.json now. base: the disk copy this browser saw last, if any.
export function mergeDiskUpdates({ saved, disk, base }) {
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
      return key === "note" && typeof value === "string" && value.startsWith((marker.note ?? "").trimEnd());
    });
    if (!changes.length) return marker;
    updated += 1;
    return { ...marker, ...Object.fromEntries(changes) };
  });
  return { markers: [...markers, ...added], added: added.length, updated };
}

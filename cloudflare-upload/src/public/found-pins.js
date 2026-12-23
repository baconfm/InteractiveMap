import { readSetting, writeSetting } from "./safe-storage.js";

const STORAGE_KEY = "days-gone-found-pins-v1";

// Remembers the pins a reader ticked off, by ID, in this browser only.
export function createFoundPins() {
  const read = () => {
    try {
      const saved = JSON.parse(readSetting(STORAGE_KEY) ?? "[]");
      return new Set(Array.isArray(saved) ? saved : []);
    } catch { return new Set(); }
  };
  let ids = read();
  return {
    has: (id) => ids.has(id),
    toggle(id) {
      // Reads again first, so a second open tab doesn't lose its ticks.
      ids = read();
      if (!ids.delete(id)) ids.add(id);
      writeSetting(STORAGE_KEY, JSON.stringify([...ids]));
    },
  };
}

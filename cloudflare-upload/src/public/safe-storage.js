// Browsers that block site data throw on any localStorage access. Saved settings are optional.
export function readSetting(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writeSetting(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Not saved, but the map still works. */ }
}

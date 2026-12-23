import { mergeLootUpdates } from "./disk-updates.js";

export class MapMarkerOverrides {
  constructor(storageKey, markers, history = {}) {
    this.storageKey = storageKey;
    this.baseMarkers = markers;
    this.manualMarkers = this.readManual();
    this.overrides = this.read();
    this.bases = this.readBases();
    this.updatedFromDisk = this.syncWithDisk(history);
    this.listeners = new Set();
  }

  // Brings in changes made in the project files. Returns how many pins changed. Edits made here win.
  syncWithDisk({ replaced, removed }) {
    const next = mergeLootUpdates({ manual: this.manualMarkers, overrides: this.overrides, bases: this.bases, disk: this.baseMarkers, replaced, removed });
    if (next.updated) {
      const before = JSON.stringify({ manual: this.manualMarkers, overrides: this.overrides });
      // Only a spare copy, so a full browser storage must not stop the editor.
      try { localStorage.setItem(`${this.storageKey}:before-update`, before); } catch { /* No room. */ }
    }
    this.manualMarkers = next.manual;
    this.overrides = next.overrides;
    this.bases = next.bases;
    this.persist();
    return next.updated;
  }

  readBases() {
    try {
      return JSON.parse(localStorage.getItem(`${this.storageKey}:bases`) ?? "{}") ?? {};
    } catch { return {}; }
  }

  // Remembers what the pin looked like on disk before its first edit here.
  rememberBase(id) {
    const current = !this.bases[id] && this.baseMarkers.find((marker) => marker.id === id);
    if (current) this.bases[id] = current;
  }

  persist() {
    localStorage.setItem(`${this.storageKey}:manual`, JSON.stringify(this.manualMarkers));
    localStorage.setItem(this.storageKey, JSON.stringify(this.overrides));
    localStorage.setItem(`${this.storageKey}:bases`, JSON.stringify(this.bases));
  }

  // After a publish, the disk has the edits, so only those made while it was running are still stored here.
  markPublished(markers) {
    this.baseMarkers = markers;
    this.syncWithDisk({});
  }

  read() {
    try {
      return JSON.parse(localStorage.getItem(this.storageKey) ?? "{}") ?? {};
    } catch { return {}; }
  }

  readManual() {
    try {
      const markers = JSON.parse(localStorage.getItem(`${this.storageKey}:manual`) ?? "[]");
      return Array.isArray(markers) ? markers : [];
    } catch { return []; }
  }

  uniqueMarkers(markers) {
    const markerIds = new Set();
    return [...markers].reverse().filter((marker) => {
      if (!marker?.id || markerIds.has(marker.id)) return false;
      markerIds.add(marker.id);
      return true;
    }).reverse();
  }

  getAll() {
    return this.uniqueMarkers([...this.baseMarkers, ...this.manualMarkers])
      .map((marker) => ({ ...marker, ...this.overrides[marker.id] }))
      .filter((marker) => !marker.hidden);
  }

  getReviewed() {
    return this.getAll();
  }

  add(marker) {
    this.manualMarkers = [...this.manualMarkers, marker];
    localStorage.setItem(`${this.storageKey}:manual`, JSON.stringify(this.manualMarkers));
    this.listeners.forEach((listener) => listener(this.getAll(), "add"));
  }

  move(id, position) {
    this.rememberBase(id);
    this.overrides[id] = { ...this.overrides[id], position };
    this.persist();
    this.listeners.forEach((listener) => listener(this.getAll(), "move"));
  }

  update(id, patch) {
    this.rememberBase(id);
    this.overrides[id] = { ...this.overrides[id], ...patch };
    this.persist();
    this.listeners.forEach((listener) => listener(this.getAll(), "update"));
  }

  reset(id) {
    delete this.overrides[id];
    localStorage.setItem(this.storageKey, JSON.stringify(this.overrides));
    this.listeners.forEach((listener) => listener(this.getAll(), "reset"));
  }

  // Makes the stored records match a backup, relative to the records on disk.
  replaceAll(markers) {
    const base = new Map(this.uniqueMarkers(this.baseMarkers).map((marker) => [marker.id, JSON.stringify(marker)]));
    const kept = new Set(markers.map((marker) => marker.id));
    this.manualMarkers = markers.filter((marker) => base.get(marker.id) !== JSON.stringify(marker));
    this.overrides = Object.fromEntries([...base.keys()].filter((id) => !kept.has(id)).map((id) => [id, { hidden: true }]));
    // A restored backup is a choice made here, so its older values must stay after the reload.
    const restored = new Set([...this.manualMarkers.map((marker) => marker.id), ...Object.keys(this.overrides)]);
    this.bases = Object.fromEntries(this.baseMarkers.filter((marker) => restored.has(marker.id)).map((marker) => [marker.id, marker]));
    this.persist();
  }

  // Returns a function that puts the record back.
  remove(id) {
    this.rememberBase(id);
    const removedMarker = this.manualMarkers.find((marker) => marker.id === id);
    const removedOverride = this.overrides[id];
    const isManual = Boolean(removedMarker);
    if (isManual) {
      this.manualMarkers = this.manualMarkers.filter((marker) => marker.id !== id);
      localStorage.setItem(`${this.storageKey}:manual`, JSON.stringify(this.manualMarkers));
      delete this.overrides[id];
      // Once published, a manual record is on disk too and would come straight back.
      if (this.baseMarkers.some((marker) => marker.id === id)) this.overrides[id] = { hidden: true };
    } else {
      this.overrides[id] = { ...this.overrides[id], hidden: true };
    }
    localStorage.setItem(this.storageKey, JSON.stringify(this.overrides));
    this.listeners.forEach((listener) => listener(this.getAll(), "remove"));
    return () => {
      if (removedMarker) {
        this.manualMarkers = [...this.manualMarkers, removedMarker];
        localStorage.setItem(`${this.storageKey}:manual`, JSON.stringify(this.manualMarkers));
      }
      if (removedOverride) this.overrides[id] = removedOverride;
      else delete this.overrides[id];
      localStorage.setItem(this.storageKey, JSON.stringify(this.overrides));
      this.listeners.forEach((listener) => listener(this.getAll(), "add"));
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

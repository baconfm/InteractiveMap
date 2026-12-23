import { mergeDiskUpdates } from "./disk-updates.js";

export class MapMarkerStore {
  constructor(storageKey) {
    this.storageKey = storageKey;
    this.hasSavedData = localStorage.getItem(storageKey) !== null;
    this.markers = this.read();
    this.listeners = new Set();
  }

  read() {
    try {
      const markers = JSON.parse(localStorage.getItem(this.storageKey) ?? "[]");
      return Array.isArray(markers) ? markers : [];
    } catch { return []; }
  }

  // Shows the records saved on disk when this browser has never stored its own.
  seed(markers) {
    if (this.hasSavedData || !Array.isArray(markers)) return;
    this.markers = [...markers];
    this.listeners.forEach((listener) => listener(this.getAll()));
  }

  // Brings in pins and changes that were made in the project files. Returns how many.
  syncWithDisk(disk, replaced) {
    if (!Array.isArray(disk)) return { added: 0, updated: 0 };
    this.seed(disk);
    let result = { added: 0, updated: 0 };
    if (this.hasSavedData) {
      const { markers, added, updated } = mergeDiskUpdates({ saved: this.markers, disk, base: this.readDiskCopy(), replaced });
      result = { added, updated };
      if (added || updated) {
        localStorage.setItem(`${this.storageKey}:before-update`, JSON.stringify(this.markers));
        this.markers = markers;
        this.persist();
      }
    }
    this.rememberDisk(disk);
    return result;
  }

  readDiskCopy() {
    try {
      const markers = JSON.parse(localStorage.getItem(`${this.storageKey}:disk`));
      return Array.isArray(markers) ? markers : undefined;
    } catch { return undefined; }
  }

  rememberDisk(disk) { localStorage.setItem(`${this.storageKey}:disk`, JSON.stringify(disk)); }

  forgetDisk() { localStorage.removeItem(`${this.storageKey}:disk`); }

  getAll() { return [...this.markers]; }

  migratePositions({ id, fromSize, toSize }) {
    const migrationKey = `${this.storageKey}:migration:${id}`;
    if (localStorage.getItem(migrationKey)) return;

    this.markers = this.markers.map((marker) => ({
      ...marker,
      position: {
        x: marker.position.x * (toSize.width / fromSize.width),
        y: marker.position.y * (toSize.height / fromSize.height),
      },
    }));

    localStorage.setItem(this.storageKey, JSON.stringify(this.markers));
    localStorage.setItem(migrationKey, "complete");
  }

  add(marker) {
    this.markers = [...this.markers, marker];
    this.persist();
    return marker;
  }

  update(id, patch) {
    this.markers = this.markers.map((marker) => marker.id === id ? { ...marker, ...patch } : marker);
    this.persist();
  }

  remove(id) {
    this.markers = this.markers.filter((marker) => marker.id !== id);
    this.persist();
  }

  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }

  persist() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.markers));
    this.listeners.forEach((listener) => listener(this.getAll()));
  }
}

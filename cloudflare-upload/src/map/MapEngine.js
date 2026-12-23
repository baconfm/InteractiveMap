import { MapCamera } from "./MapCamera.js";
import { MapCoordinates } from "./MapCoordinates.js";
import { MapLayers } from "./MapLayers.js";
import { MapRenderer } from "./MapRenderer.js";
import { MapTileRenderer } from "./MapTileRenderer.js";

// Screen pixels that a press can wander before it counts as a drag.
const MOUSE_DRAG_DISTANCE = 3;
const TOUCH_DRAG_DISTANCE = 8;

export class MapEngine {
  constructor({ viewport, canvas, map, cameraConfig, onPointerMove, onMapClick, onBackgroundLoad, onCameraChange }) {
    this.viewport = viewport;
    this.map = map;
    this.renderer = new MapRenderer(canvas, map);
    this.tileRenderer = map.tiles ? new MapTileRenderer(canvas, map.tiles, map.size) : null;
    this.coordinates = new MapCoordinates(map.size);
    this.layers = new MapLayers(canvas);
    this.cameraConfig = cameraConfig;
    this.camera = new MapCamera(cameraConfig);
    this.onPointerMove = onPointerMove;
    this.onMapClick = onMapClick;
    this.onBackgroundLoad = onBackgroundLoad;
    this.onCameraChange = onCameraChange;
    this.dragStart = null;
    this.dragged = false;
    this.renderFrame = null;
    this.activePointers = new Map();
    this.pinchState = null;
    this.layers.register({ id: "routes", zIndex: 0 });
    this.layers.register({ id: "map-lines", zIndex: 1 });
    this.layers.register({ id: "regions", zIndex: 2 });
    this.layers.register({ id: "entities", zIndex: 3 });
    this.layers.register({ id: "annotations", zIndex: 4 });
    this.bindEvents();
  }

  mount() {
    this.resetView();
    this.loadBackground();
  }

  getViewportSize() { return { width: this.viewport.clientWidth, height: this.viewport.clientHeight }; }

  resetView() {
    this.stopAnimation();
    this.camera.reset(this.getViewportSize(), this.map.size);
    this.render();
  }

  // Moves the camera so the position sits in the middle of the area left free by the insets.
  centerOn(position, zoom, { insets = {}, animate = true } = {}) {
    const { width, height } = this.getViewportSize();
    const { left = 0, right = 0, top = 0, bottom = 0 } = insets;
    const middle = { x: (left + width - right) / 2, y: (top + height - bottom) / 2 };
    const start = this.camera.getState();
    const startPosition = this.coordinates.screenToMap(middle, start);
    const targetZoom = Math.min(this.camera.maxZoom, Math.max(this.camera.minZoom, zoom));
    const apply = (progress) => {
      const nextZoom = start.zoom * (targetZoom / start.zoom) ** progress;
      // Keeps the pan speed steady on screen while the zoom changes.
      const share = targetZoom === start.zoom ? progress : (1 / start.zoom - 1 / nextZoom) / (1 / start.zoom - 1 / targetZoom);
      this.camera.zoom = nextZoom;
      this.camera.x = middle.x - (startPosition.x + (position.x - startPosition.x) * share) * nextZoom;
      this.camera.y = middle.y - (startPosition.y + (position.y - startPosition.y) * share) * nextZoom;
      this.render();
    };
    this.stopAnimation();
    if (!animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return apply(1);
    const startTime = performance.now();
    const step = (time) => {
      const elapsed = Math.min(1, Math.max(0, (time - startTime) / 350));
      this.animationFrame = elapsed < 1 ? window.requestAnimationFrame(step) : null;
      apply(1 - (1 - elapsed) ** 3);
    };
    this.animationFrame = window.requestAnimationFrame(step);
  }

  fitBounds({ left, top, right, bottom }, { insets = {}, maxZoom = this.camera.maxZoom, animate } = {}) {
    const { width, height } = this.getViewportSize();
    const freeWidth = Math.max(80, width - (insets.left ?? 0) - (insets.right ?? 0) - 120);
    const freeHeight = Math.max(80, height - (insets.top ?? 0) - (insets.bottom ?? 0) - 120);
    const zoom = Math.min(maxZoom, freeWidth / Math.max(1, right - left), freeHeight / Math.max(1, bottom - top));
    this.centerOn({ x: (left + right) / 2, y: (top + bottom) / 2 }, zoom, { insets, animate });
  }

  stopAnimation() {
    if (this.animationFrame) window.cancelAnimationFrame(this.animationFrame);
    this.animationFrame = null;
  }

  zoomIn() { this.zoomBy(this.cameraConfig.zoomStep); }
  zoomOut() { this.zoomBy(1 / this.cameraConfig.zoomStep); }

  zoomBy(factor) {
    this.stopAnimation();
    const viewport = this.getViewportSize();
    this.camera.zoomAt(factor, { x: viewport.width / 2, y: viewport.height / 2 });
    this.render();
  }

  render() {
    const cameraState = this.camera.getState();
    this.renderer.setCamera(cameraState);
    const tilesActive = this.tileRenderer?.render(cameraState, this.getViewportSize()) ?? false;
    this.renderer.setTileMode(tilesActive);
    this.onCameraChange?.(cameraState);
  }

  requestRender() {
    if (this.renderFrame) return;
    this.renderFrame = window.requestAnimationFrame(() => {
      this.renderFrame = null;
      this.render();
    });
  }

  async loadBackground() {
    if (!this.map.background.image) return;
    const image = new Image();
    image.onload = () => {
      this.renderer.setBackground(this.map.background.image);
      this.onBackgroundLoad?.();
    };
    image.src = this.map.background.image;
  }

  bindEvents() {
    this.viewport.addEventListener("wheel", (event) => {
      event.preventDefault();
      this.stopAnimation();
      const point = this.toViewportPoint(event);
      this.camera.zoomAt(Math.exp(-event.deltaY * this.cameraConfig.wheelSensitivity), point);
      this.requestRender();
    }, { passive: false });
    // Sees presses on pins too, because those stop the event before it bubbles up to the viewport.
    this.viewport.addEventListener("pointerdown", (event) => {
      this.stopAnimation();
      const marker = event.target.closest?.(".map-marker");
      const editable = marker?.classList.contains("map-marker--editable");
      if (event.pointerType === "mouse" && (event.button !== 0 || editable)) return;
      // A first finger means that no other finger is down, even if the browser never reported one lifting.
      if (event.isPrimary) { this.activePointers.clear(); this.pinchState = null; }
      this.dragged = false;
      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.activePointers.size === 2) {
        this.dragStart = null;
        this.dragged = true;
        this.capturePointers();
        this.startPinch();
      } else if (this.activePointers.size === 1 && !editable) {
        this.dragStart = { x: event.clientX, y: event.clientY, moved: false, onMarker: Boolean(marker) };
        // A press on a pin stays with the pin until it moves, so that a tap still opens it.
        if (!marker) this.capturePointers();
        this.viewport.classList.add("is-dragging");
      }
    }, { capture: true });
    this.viewport.addEventListener("pointermove", (event) => {
      if (this.activePointers.has(event.pointerId)) this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.activePointers.size >= 2) {
        this.updatePinch();
        return;
      }
      const point = this.toViewportPoint(event);
      this.onPointerMove?.(this.coordinates.clamp(this.coordinates.screenToMap(point, this.camera.getState())));
      if (!this.dragStart || !this.activePointers.has(event.pointerId)) return;
      const deltaX = event.clientX - this.dragStart.x;
      const deltaY = event.clientY - this.dragStart.y;
      if (!this.dragStart.moved) {
        if (Math.hypot(deltaX, deltaY) <= (event.pointerType === "touch" ? TOUCH_DRAG_DISTANCE : MOUSE_DRAG_DISTANCE)) return;
        this.dragStart.moved = true;
        this.dragged = true;
        this.capturePointers();
      }
      this.camera.panBy(deltaX, deltaY);
      Object.assign(this.dragStart, { x: event.clientX, y: event.clientY });
      this.requestRender();
    });
    // Listens on the window, because a finger can lift over a panel after its pin was redrawn.
    const endDrag = (event) => {
      if (!this.activePointers.delete(event.pointerId)) return;
      this.pinchState = null;
      if (this.activePointers.size) {
        const [{ x, y }] = this.activePointers.values();
        this.dragStart = this.activePointers.size === 1 ? { x, y, moved: true } : null;
        return;
      }
      const drag = this.dragStart;
      this.dragStart = null;
      this.viewport.classList.remove("is-dragging");
      if (event.type === "pointerup" && drag && !drag.moved && !drag.onMarker) {
        const point = this.toViewportPoint(event);
        this.onMapClick?.(this.coordinates.clamp(this.coordinates.screenToMap(point, this.camera.getState())));
      }
    };
    window.addEventListener("pointerup", endDrag, { capture: true });
    window.addEventListener("pointercancel", endDrag, { capture: true });
    // Dragging or pinching from a pin must not open it.
    this.viewport.addEventListener("click", (event) => {
      if (!this.dragged || !event.target.closest?.(".map-marker")) return;
      event.stopPropagation();
      this.dragged = false;
    }, { capture: true });
    this.viewport.addEventListener("dblclick", (event) => {
      this.camera.zoomAt(this.cameraConfig.zoomStep, this.toViewportPoint(event));
      this.render();
    });
    // Keep the same zoom and centre when the window is resized or a phone is rotated.
    let size = this.getViewportSize();
    window.addEventListener("resize", () => {
      const next = this.getViewportSize();
      this.camera.panBy((next.width - size.width) / 2, (next.height - size.height) / 2);
      size = next;
      this.render();
    });
  }

  // Keeps the fingers with the map while the pins under them are redrawn.
  capturePointers() {
    this.activePointers.forEach((_, pointerId) => {
      try { this.viewport.setPointerCapture(pointerId); } catch { /* The finger is already gone. */ }
    });
  }

  startPinch() {
    const [first, second] = this.activePointers.values();
    this.pinchState = {
      distance: Math.hypot(second.x - first.x, second.y - first.y),
      midpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    };
    this.viewport.classList.add("is-dragging");
  }

  updatePinch() {
    const [first, second] = this.activePointers.values();
    if (!this.pinchState) this.startPinch();
    const distance = Math.hypot(second.x - first.x, second.y - first.y);
    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    const anchor = this.toViewportPoint({ clientX: midpoint.x, clientY: midpoint.y });
    this.camera.panBy(midpoint.x - this.pinchState.midpoint.x, midpoint.y - this.pinchState.midpoint.y);
    if (this.pinchState.distance > 0) this.camera.zoomAt(distance / this.pinchState.distance, anchor);
    this.pinchState = { distance, midpoint };
    this.requestRender();
  }

  toViewportPoint(event) {
    const bounds = this.viewport.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }
}

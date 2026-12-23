import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { isOneTimeSpawn } from "../data/games/days-gone/loot-rules.js";
import { HERB_KINDS, LOOT_LEGEND_GROUPS, currentLegendNames, hasLegendRow, legendGroupFor, legendNameFor } from "../data/games/days-gone/loot-legend.js";

// Puts an arrow button beside a filter row that opens and closes the list below it.
export function createLegendDropdown({ label, list, name, open = false, onToggle }) {
  const arrow = document.createElement("button");
  arrow.type = "button";
  arrow.className = "map-legend__arrow";
  arrow.setAttribute("aria-controls", list.id);
  arrow.setAttribute("aria-label", `${name} list`);
  const setOpen = (nextOpen) => { list.hidden = !nextOpen; arrow.setAttribute("aria-expanded", String(nextOpen)); };
  list.classList.add("map-legend__sublist");
  setOpen(open);
  arrow.addEventListener("click", () => { setOpen(list.hidden); onToggle?.(!list.hidden); });
  const header = document.createElement("div");
  header.className = "map-legend__dropdown";
  header.append(label, arrow);
  return header;
}

export function createLootLegend({ onChange, showSpawnFilter = true, showItems = true, isFound, onShowAll }) {
  const itemsRoot = document.querySelector("#map-legend-items");
  const toggle = document.querySelector("#legend-toggle");
  const showAll = document.querySelector("#legend-show-all");
  const hideAll = document.querySelector("#legend-hide-all");
  const actions = document.querySelector(".map-legend__actions");
  const search = document.querySelector("#map-legend-search");
  const locationFilters = document.querySelector("#map-legend-location-filters");
  const searchInput = document.querySelector("#legend-search-input");
  let markers = [];
  // Either everything except these names, or only these names. New names follow the same rule.
  let selection = { only: false, names: new Set() };
  let spawnFilter = "all";
  let searchTerm = "";
  const openGroups = new Set();

  const allNames = () => [...new Set(markers.map(legendNameFor))];
  const isShown = (name) => selection.names.has(name) === selection.only;
  const setShown = (name, shown) => { if (shown === selection.only) selection.names.add(name); else selection.names.delete(name); };

  function matchesSpawnFilter(marker) {
    if (spawnFilter === "all") return true;
    if (spawnFilter === "inaccessible") return marker.inaccessible === true;
    if (marker.inaccessible === true) return false;
    return isOneTimeSpawn(marker) === (spawnFilter === "one-time");
  }

  function filteredMarkers() {
    return markers.filter((marker) => isShown(legendNameFor(marker)) && matchesSpawnFilter(marker));
  }

  function notify() { onChange(filteredMarkers()); }

  function createItem({ name, iconMarker, countText, checked, onToggle }) {
    const label = document.createElement("label");
    label.className = "map-legend__item";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = checked;
    checkbox.addEventListener("change", () => { onToggle(checkbox.checked); notify(); });
    const icon = document.createElement("span");
    icon.className = "map-legend__icon";
    icon.innerHTML = renderDaysGoneMarkerIcon(iconMarker);
    const text = document.createElement("span"); text.textContent = name;
    const count = document.createElement("span"); count.className = "map-legend__count"; count.textContent = countText;
    label.append(checkbox, icon, text, count);
    return { label, checkbox };
  }

  const countText = ({ total, found }) => (isFound ? `${found}/${total}` : String(total));

  function countItems() {
    const groups = new Map(LOOT_LEGEND_GROUPS.map((group) => [group, new Map()]));
    markers.forEach((marker) => {
      const items = groups.get(legendGroupFor(marker));
      const name = legendNameFor(marker);
      if (!items.has(name)) items.set(name, { name, marker: { ...marker, quantity: 1, oneTimeSpawn: false, inaccessible: false }, total: 0, found: 0 });
      items.get(name).total += 1;
      if (isFound?.(marker)) items.get(name).found += 1;
    });
    return groups;
  }

  function createGroup(group, items) {
    const herbKind = HERB_KINDS.find(({ id }) => id === group.id);
    const groupMatches = `${group.section} ${group.label}`.toLocaleLowerCase().includes(searchTerm);
    const entries = [...items.values()]
      .filter(({ name }) => groupMatches || name.toLocaleLowerCase().includes(searchTerm))
      .sort((a, b) => (a.name === herbKind?.unknown) - (b.name === herbKind?.unknown) || a.name.localeCompare(b.name));
    if (!entries.length) return [];
    const rows = entries.map((entry) => createItem({
      name: entry.name, iconMarker: entry.marker, countText: countText(entry), checked: isShown(entry.name),
      onToggle: (checked) => { setShown(entry.name, checked); updateGroup(); },
    }));
    if (group.items.length === 1) return rows.map(({ label }) => label);

    const parent = createItem({
      name: group.label,
      iconMarker: herbKind ? { type: "collectible_plant", title: herbKind.species[0], kindIcon: true } : (items.get(group.items[0]) ?? entries[0]).marker,
      countText: countText(entries.reduce((sum, entry) => ({ total: sum.total + entry.total, found: sum.found + entry.found }), { total: 0, found: 0 })),
      checked: true,
      onToggle: (checked) => {
        entries.forEach(({ name }) => setShown(name, checked));
        rows.forEach(({ checkbox }) => { checkbox.checked = checked; });
      },
    });
    function updateGroup() {
      const shown = entries.filter(({ name }) => isShown(name)).length;
      parent.checkbox.checked = shown === entries.length;
      parent.checkbox.indeterminate = shown > 0 && shown < entries.length;
    }
    updateGroup();
    const list = document.createElement("div");
    list.id = `legend-group-${group.id}`;
    rows.forEach(({ label }) => { label.classList.add("map-legend__item--subfilter"); list.append(label); });
    const header = createLegendDropdown({
      label: parent.label, list, name: group.label,
      open: openGroups.has(group.id) || Boolean(searchTerm && !groupMatches),
      onToggle: (open) => { if (open) openGroups.add(group.id); else openGroups.delete(group.id); },
    });
    return [header, list];
  }

  function render() {
    const groups = countItems();
    const spawnControls = document.createElement("section");
    spawnControls.className = "map-legend__spawn-filter";
    spawnControls.innerHTML = "<h2>Spawn type</h2>";
    [["all", "All items"], ["respawnable", "Respawnable"], ["one-time", "One-time only"], ["inaccessible", "Inaccessible loot"]].forEach(([value, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "map-legend__spawn-button";
      button.textContent = label;
      button.setAttribute("aria-pressed", String(spawnFilter === value));
      button.addEventListener("click", () => { spawnFilter = value; render(); notify(); });
      spawnControls.append(button);
    });
    const sections = !showItems ? [] : [...new Set(LOOT_LEGEND_GROUPS.map(({ section }) => section))].flatMap((name) => {
      const rows = LOOT_LEGEND_GROUPS.filter((group) => group.section === name).flatMap((group) => createGroup(group, groups.get(group)));
      if (!rows.length) return [];
      const section = document.createElement("section");
      section.className = "map-legend__group";
      const heading = document.createElement("h2");
      heading.textContent = name;
      section.append(heading, ...rows);
      return [section];
    });
    // Rows that outlive the redraw keep the keyboard focus.
    const focused = itemsRoot.contains(document.activeElement) ? document.activeElement : undefined;
    itemsRoot.replaceChildren(...(showSpawnFilter ? [spawnControls] : []), ...sections, ...(locationFilters ? [locationFilters] : []));
    if (focused?.isConnected) focused.focus({ preventScroll: true });
  }

  toggle?.addEventListener("click", () => {
    // On phones the panel covers the map, so MapApplication closes it instead.
    if (window.matchMedia("(max-width: 640px)").matches) return;
    const collapse = !itemsRoot.hidden;
    itemsRoot.hidden = collapse;
    search.hidden = collapse;
    actions.hidden = collapse;
    toggle.setAttribute("aria-expanded", String(!collapse));
    toggle.textContent = collapse ? "Show" : "Hide";
  });
  const setAllShown = (shown) => {
    selection = { only: !shown, names: new Set() };
    onShowAll?.(shown);
    render();
    notify();
  };
  showAll?.addEventListener("click", () => setAllShown(true));
  hideAll?.addEventListener("click", () => setAllShown(false));
  searchInput?.addEventListener("input", () => { searchTerm = searchInput.value.trim().toLocaleLowerCase(); render(); });

  return {
    setMarkers(nextMarkers) { markers = nextMarkers; selection = { only: false, names: new Set() }; render(); notify(); },
    setState({ titles, except = false, spawn } = {}) {
      selection = { only: Array.isArray(titles) && !except, names: new Set((titles ?? []).flatMap(currentLegendNames)) };
      spawnFilter = ["all", "respawnable", "one-time", "inaccessible"].includes(spawn) ? spawn : "all";
      render();
      notify();
    },
    // Keeps the current selection. Names that appear for the first time follow it.
    addMarkers(nextMarkers) {
      markers = [...markers, ...nextMarkers];
      render();
      notify();
    },
    refresh: render,
    isVisible(marker) { return !hasLegendRow(marker) || isShown(legendNameFor(marker)); },
    // Lists the shown or the hidden names, whichever is shorter, to keep shared links short.
    getState() {
      const names = allNames();
      const shown = names.filter(isShown);
      const hidden = names.filter((name) => !isShown(name));
      const except = hidden.length < shown.length;
      return { titles: except ? hidden : shown, except, spawn: spawnFilter, hasCustomSelection: hidden.length > 0 };
    },
  };
}

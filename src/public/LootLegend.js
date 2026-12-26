import { matchesSearch, searchTerm as toSearchTerm } from "../core/search-text.js";
import { renderDaysGoneMarkerIcon } from "../data/games/days-gone/marker-icons.js";
import { isOneTimeSpawn } from "../data/games/days-gone/loot-rules.js";
import { CAR_HOOD, HOOD_FILTER_LABEL, HOOD_ITEMS } from "../data/games/days-gone/car-hoods.js";
import { CONTAINER_GROUPS, containerGroup } from "../data/games/days-gone/containers.js";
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
  return Object.assign(header, { setOpen });
}

// A small link beside a filter name to the map with only those pins.
export function createMapLink({ label, path }) {
  return Object.assign(document.createElement("a"), { className: "map-legend__own-map", href: new URL(`../../${path}`, import.meta.url).href, textContent: "own map", title: `Open the ${label} map` });
}

//   startHidden      names that are off until the reader ticks them
//   sectionMaps      the focused map of a filter section, by section name
//   countOther       how many pins outside the loot rows fit a search term
//   onSearch         gets the search term whenever it changes
//   onOnlyMatches    gets the term while only its matches show, or undefined when the other filters are back
//   onMatchesShown   called after the button showed the matches
export function createLootLegend({ onChange, showSpawnFilter = true, showItems = true, isFound, onShowAll, startHidden = [], sectionMaps = {}, countOther = () => 0, onSearch, onOnlyMatches, onMatchesShown }) {
  const itemsRoot = document.querySelector("#map-legend-items");
  const toggle = document.querySelector("#legend-toggle");
  const showAll = document.querySelector("#legend-show-all");
  const hideAll = document.querySelector("#legend-hide-all");
  const locationFilters = document.querySelector("#map-legend-location-filters");
  const searchInput = document.querySelector("#legend-search-input");
  let markers = [];
  // Either everything except these names, or only these names. New names follow the same rule.
  const startSelection = () => ({ only: false, names: new Set(startHidden) });
  let selection = startSelection();
  // The filters to go back to, while only the search matches show.
  let filtersBefore;
  let hasMatches = false;
  let spawnFilter = "all";
  // Only pins in this kind of container, or "any".
  let foundIn = "any";
  let searchTerm = "";
  const openGroups = new Set();

  const allNames = () => [...new Set(markers.map(legendNameFor))];
  const isShown = (name) => selection.names.has(name) === selection.only;
  const setShown = (name, shown) => { if (shown === selection.only) selection.names.add(name); else selection.names.delete(name); };
  // Car hoods follow scrap: turning it on shows the hoods, turning it off hides them.
  // Once the player has ticked or unticked the hoods themselves, scrap leaves them alone until all filters are reset.
  let hoodsSetByHand = false;
  const toggleShown = (name, shown) => {
    setShown(name, shown);
    if (name === CAR_HOOD) hoodsSetByHand = true;
    else if (HOOD_ITEMS.includes(name) && !hoodsSetByHand) setShown(CAR_HOOD, shown);
  };
  const hoodsLeftOut = () => !isShown(CAR_HOOD) && HOOD_ITEMS.some(isShown);
  const fitsSearch = (name) => (name === CAR_HOOD ? [HOOD_FILTER_LABEL, ...HOOD_ITEMS] : [name]).some((text) => matchesSearch(text, searchTerm));
  const fitsGroup = (group) => matchesSearch(`${group.section} ${group.label}`, searchTerm);
  // A search for suppressors also lists the hoods, but only shows the sure ones until the reader ticks them.
  const isSureMatch = (name) => (name === CAR_HOOD ? [CAR_HOOD, ...HOOD_ITEMS].some((text) => matchesSearch(text, searchTerm)) : fitsSearch(name));
  const matchingNames = () => (searchTerm && showItems
    ? [...new Map(markers.map((marker) => [legendNameFor(marker), legendGroupFor(marker)]))].filter(([name, group]) => fitsGroup(group) || isSureMatch(name)).map(([name]) => name)
    : []);
  let hoodCheckbox;

  const matchesButton = Object.assign(document.createElement("button"), { type: "button", className: "map-legend__matches", hidden: true });
  searchInput?.closest("label").after(matchesButton);
  function updateMatchesButton() {
    const names = new Set(matchingNames());
    const count = markers.filter((marker) => (names.has(legendNameFor(marker)) || marker.gives?.some((name) => names.has(name))) && matchesSpawnFilter(marker)).length + (searchTerm ? countOther(searchTerm) : 0);
    matchesButton.hidden = !filtersBefore && !count;
    matchesButton.setAttribute("aria-pressed", String(Boolean(filtersBefore)));
    matchesButton.textContent = filtersBefore ? "Back to my filters" : `Show matches only (${count.toLocaleString("en")})`;
  }
  // Follows the search while it changes. A search without matches, such as a place, leaves the reader's own filters on.
  function followSearch() {
    if (!filtersBefore) return;
    const names = matchingNames();
    hasMatches = names.length > 0 || Boolean(searchTerm && countOther(searchTerm));
    selection = hasMatches ? { only: true, names: new Set(names) } : filtersBefore.selection;
    onOnlyMatches?.(hasMatches ? searchTerm : undefined);
  }
  function endOnlyMatches() {
    if (!filtersBefore) return;
    ({ selection, spawnFilter, foundIn, hoodsSetByHand } = filtersBefore);
    filtersBefore = undefined;
    onOnlyMatches?.(undefined);
  }
  function setOnlyMatches(on) {
    if (on) filtersBefore ??= { selection, spawnFilter, foundIn, hoodsSetByHand };
    else endOnlyMatches();
    followSearch();
    render();
    notify();
    if (on) onMatchesShown?.();
  }
  matchesButton.addEventListener("click", () => {
    if (filtersBefore) return clearSearch();
    searchInput.blur();
    setOnlyMatches(true);
  });
  function clearSearch() {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input"));
  }

  function matchesSpawnFilter(marker) {
    if (foundIn !== "any" && containerGroup(marker) !== foundIn) return false;
    if (spawnFilter === "all") return true;
    if (spawnFilter === "inaccessible") return marker.inaccessible === true;
    if (marker.inaccessible === true) return false;
    return isOneTimeSpawn(marker) === (spawnFilter === "one-time");
  }

  // Among a few chosen items, bodies that always hold one of them show too.
  const isPicked = (marker) => isShown(legendNameFor(marker)) || Boolean(selection.only && marker.gives?.some((name) => selection.names.has(name)));

  function filteredMarkers() {
    return markers.filter((marker) => isPicked(marker) && matchesSpawnFilter(marker));
  }

  function notify() {
    if (hoodCheckbox) hoodCheckbox.checked = isShown(CAR_HOOD);
    onChange(filteredMarkers());
  }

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
    const groupMatches = fitsGroup(group);
    const entries = [...items.values()]
      .filter(({ name }) => groupMatches || fitsSearch(name))
      .sort((a, b) => (a.name === herbKind?.unknown) - (b.name === herbKind?.unknown) || a.name.localeCompare(b.name));
    if (!entries.length) return [];
    const rows = entries.map((entry) => createItem({
      name: entry.name === CAR_HOOD ? HOOD_FILTER_LABEL : entry.name, iconMarker: entry.marker, countText: countText(entry), checked: isShown(entry.name),
      onToggle: (checked) => { toggleShown(entry.name, checked); if (group.items.length > 1) updateGroup(); },
    }));
    if (group.items.includes(CAR_HOOD)) hoodCheckbox = rows[0].checkbox;
    if (group.items.length === 1) return rows.map(({ label }) => label);

    const parent = createItem({
      name: group.label,
      iconMarker: herbKind ? { type: "collectible_plant", title: herbKind.species[0], kindIcon: true } : (items.get(group.items[0]) ?? entries[0]).marker,
      countText: countText(entries.reduce((sum, entry) => ({ total: sum.total + entry.total, found: sum.found + entry.found }), { total: 0, found: 0 })),
      checked: true,
      onToggle: (checked) => {
        entries.forEach(({ name }) => toggleShown(name, checked));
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
    updateMatchesButton();
    const groups = countItems();
    const createChoices = (heading, choices, current, choose) => {
      const section = document.createElement("section");
      section.className = "map-legend__spawn-filter";
      section.append(Object.assign(document.createElement("h2"), { textContent: heading }), ...choices.map(([value, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "map-legend__spawn-button";
        button.textContent = label;
        button.setAttribute("aria-pressed", String(current === value));
        button.addEventListener("click", () => {
          choose(value);
          render();
          notify();
          // The buttons are new, so the one that was used gets the keyboard focus back.
          [...itemsRoot.querySelectorAll(".map-legend__spawn-button")].find((entry) => entry.textContent === label)?.focus({ preventScroll: true });
        });
        return button;
      }));
      return section;
    };
    const spawnControls = createChoices("Spawn type", [["all", "All items"], ["respawnable", "Respawnable"], ["one-time", "One-time only"], ["inaccessible", "Inaccessible loot"]], spawnFilter, (value) => { spawnFilter = value; });
    const containers = CONTAINER_GROUPS.filter(([group]) => markers.some((marker) => containerGroup(marker) === group));
    const containerControls = createChoices("Found in", [["any", "Anywhere"], ...containers], foundIn, (value) => { foundIn = value; });
    const sections = !showItems ? [] : [...new Set(LOOT_LEGEND_GROUPS.map(({ section }) => section))].flatMap((name) => {
      const rows = LOOT_LEGEND_GROUPS.filter((group) => group.section === name).flatMap((group) => createGroup(group, groups.get(group)));
      if (!rows.length) return [];
      const section = document.createElement("section");
      section.className = "map-legend__group";
      const heading = document.createElement("h2");
      heading.textContent = name;
      if (sectionMaps[name]) heading.append(" ", createMapLink(sectionMaps[name]));
      section.append(heading, ...rows);
      return [section];
    });
    // Rows that outlive the redraw keep the keyboard focus.
    const focused = itemsRoot.contains(document.activeElement) ? document.activeElement : undefined;
    itemsRoot.replaceChildren(...(showSpawnFilter ? [spawnControls, ...(containers.length ? [containerControls] : [])] : []), ...sections, ...(locationFilters ? [locationFilters] : []));
    if (focused?.isConnected) focused.focus({ preventScroll: true });
  }

  toggle?.addEventListener("click", () => {
    // On phones the panel covers the map, so MapApplication closes it instead.
    if (window.matchMedia("(max-width: 640px)").matches) return;
    const collapse = document.querySelector("#map-legend").classList.toggle("is-collapsed");
    toggle.setAttribute("aria-expanded", String(!collapse));
    toggle.textContent = collapse ? "Show" : "Hide";
  });
  const setAllShown = (shown) => {
    endOnlyMatches();
    selection = { only: !shown, names: new Set() };
    hoodsSetByHand = false;
    onShowAll?.(shown);
    render();
    notify();
  };
  showAll?.addEventListener("click", () => setAllShown(true));
  hideAll?.addEventListener("click", () => setAllShown(false));
  searchInput?.addEventListener("input", () => {
    searchTerm = toSearchTerm(searchInput.value);
    onSearch?.(searchTerm);
    if (!filtersBefore) return render();
    if (!searchTerm) return setOnlyMatches(false);
    followSearch();
    render();
    notify();
  });
  // Enter opens the first place. Without places it shows the matching pins.
  searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !matchesButton.hidden && !filtersBefore && document.querySelector("#place-results").hidden) matchesButton.click();
  });

  return {
    setMarkers(nextMarkers) { markers = nextMarkers; selection = startSelection(); hoodsSetByHand = false; render(); notify(); },
    setState({ titles, except = false, spawn, container } = {}) {
      endOnlyMatches();
      selection = titles ? { only: !except, names: new Set(titles.flatMap(currentLegendNames)) } : startSelection();
      if (selection.only && HOOD_ITEMS.some((name) => selection.names.has(name))) selection.names.add(CAR_HOOD);
      hoodsSetByHand = hoodsLeftOut();
      spawnFilter = ["all", "respawnable", "one-time", "inaccessible"].includes(spawn) ? spawn : "all";
      foundIn = CONTAINER_GROUPS.some(([group]) => group === container) ? container : "any";
      render();
      notify();
    },
    // Keeps the current selection. Names that appear for the first time follow it.
    addMarkers(nextMarkers) {
      markers = [...markers, ...nextMarkers];
      followSearch();
      render();
      notify();
    },
    refresh: render,
    // Searches for the text and shows only what fits it.
    showOnly(text) {
      searchInput.value = text;
      searchTerm = toSearchTerm(text);
      onSearch?.(searchTerm);
      setOnlyMatches(true);
    },
    // The search text while only its matches show.
    onlyShows: () => (filtersBefore && hasMatches ? searchInput.value.trim() : ""),
    clearSearch,
    isVisible(marker) { return !hasLegendRow(marker) || isPicked(marker); },
    // Lists the shown or the hidden names, whichever is shorter, to keep shared links short.
    getState() {
      const names = allNames();
      const shown = names.filter(isShown);
      const hidden = names.filter((name) => !isShown(name));
      // A list of shown names can't say that the hoods were unticked, because scrap brings them back.
      const except = hidden.length < shown.length || (names.includes(CAR_HOOD) && hoodsLeftOut());
      return { titles: except ? hidden : shown, except, spawn: spawnFilter, container: foundIn, hasCustomSelection: hidden.length !== names.filter((name) => startHidden.includes(name)).length || hidden.some((name) => !startHidden.includes(name)) };
    },
  };
}

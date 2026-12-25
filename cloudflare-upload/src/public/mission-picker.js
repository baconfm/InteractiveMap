import { matchesSearch, searchTerm as toSearchTerm } from "../core/search-text.js";
import { byMission, countItems, isRealMission, missionKind, missionRules } from "../data/games/days-gone/missions.js";
import { createLegendDropdown } from "./LootLegend.js";

const GROUPS = [
  ["Main mission", "Main missions"],
  ["Story job", "Story jobs"],
  ["Camp job", "Camp jobs"],
  ["Ambush camp", "Ambush camps"],
  ["Unused", "Not used in the game"],
  ["Unclear", "Mission unclear"],
];
const create = (tag, className, properties = {}) => Object.assign(document.createElement(tag), { className, ...properties });

// One checkbox per mission, grouped by kind. Scenes that aren't tied to a real mission start off.
//   initial  { ids, except }: only these missions, or every mission except these. Undefined for the default.
export function createMissionPicker({ initial, onMissions }) {
  const root = create("section", "focused-tool mission-picker");
  const summary = create("div", "mission-summary", { hidden: true });
  const search = create("input", "mission-picker__search", { type: "search", placeholder: "Find a mission or an item…", ariaLabel: "Find a mission or an item", autocomplete: "off" });
  const actions = create("div", "map-legend__actions mission-picker__actions");
  const list = create("div", "map-legend__group");
  const nothing = create("p", "focused-tool__note", { textContent: "No mission or item with that name.", hidden: true });
  root.append(summary, search, actions, list, nothing);
  const openGroups = new Set();
  let entries = [];
  let shown = new Set();
  // The missions that were on before one of them was singled out.
  let before;

  const apply = (focus) => { render(); onMissions({ focus }); };
  const choose = (ids) => { before = undefined; shown = new Set(ids); apply(); };
  const toggle = (ids, on) => { before = undefined; ids.forEach((id) => { if (on) shown.add(id); else shown.delete(id); }); apply(); };
  const only = (id) => { before ??= shown; shown = new Set([id]); apply(id); summary.scrollIntoView({ block: "nearest" }); };
  const showRest = () => { const ids = before; before = undefined; shown = ids; apply(); };

  actions.append(...[["All missions", () => entries.filter(({ mission }) => isRealMission(mission)).map(({ mission }) => mission.id)], ["None", () => []]].map(([textContent, ids]) => {
    const button = create("button", "", { type: "button", textContent });
    button.addEventListener("click", () => choose(ids()));
    return button;
  }));
  search.addEventListener("input", () => render());

  function createCheckbox({ name, detail, count, checked, onToggle }) {
    const label = create("label", "map-legend__item mission-row__label");
    const input = create("input", "", { type: "checkbox", checked });
    input.addEventListener("change", () => onToggle(input.checked));
    const text = create("span", "", { textContent: name });
    if (detail) text.append(create("small", "", { textContent: detail }));
    label.append(input, text, create("span", "map-legend__count", { textContent: String(count) }));
    return { label, input };
  }

  function createRow({ mission, markers, matching }) {
    const row = create("div", "mission-row");
    const { label } = createCheckbox({
      name: mission.name,
      detail: matching.length ? matching.map(({ title, count }) => `${title} ×${count}`).join(", ") : mission.camp,
      count: markers.length,
      checked: shown.has(mission.id),
      onToggle: (on) => toggle([mission.id], on),
    });
    const isOnly = Boolean(before) && shown.has(mission.id);
    const button = create("button", "mission-row__only", { type: "button", textContent: "Only", title: isOnly ? "Show the rest again" : `Show only ${mission.name}` });
    button.setAttribute("aria-pressed", String(isOnly));
    button.setAttribute("aria-label", `Only ${mission.name}`);
    button.dataset.only = mission.id;
    button.addEventListener("click", () => { if (isOnly) showRest(); else only(mission.id); });
    row.append(label, button);
    return row;
  }

  function createGroup([kind, name], term) {
    const members = entries.filter(({ mission }) => mission.kind === kind).map((entry) => ({
      ...entry,
      matching: term && !matchesSearch(`${entry.mission.name} ${entry.mission.camp ?? ""}`, term) ? countItems(entry.markers).filter(({ title }) => matchesSearch(title, term)) : [],
    })).filter(({ mission, matching }) => !term || matching.length || matchesSearch(`${mission.name} ${mission.camp ?? ""}`, term));
    if (!members.length) return [];
    const ids = members.map(({ mission }) => mission.id);
    const on = ids.filter((id) => shown.has(id)).length;
    const { label, input } = createCheckbox({ name, count: members.reduce((sum, { markers }) => sum + markers.length, 0), checked: on === ids.length, onToggle: (checked) => toggle(ids, checked) });
    input.indeterminate = on > 0 && on < ids.length;
    const rows = create("div", "", { id: `mission-group-${kind.toLowerCase().replaceAll(" ", "-")}` });
    rows.append(...members.map(createRow));
    const open = Boolean(term) || openGroups.has(kind);
    return [createLegendDropdown({ label, list: rows, name, open, onToggle: (next) => { if (next) openGroups.add(kind); else openGroups.delete(kind); } }), rows];
  }

  function renderSummary() {
    const entry = before && entries.find(({ mission }) => shown.has(mission.id));
    summary.hidden = !entry;
    if (!entry) return summary.replaceChildren();
    const back = create("button", "spawn-clear", { type: "button", textContent: "Show the rest again" });
    back.addEventListener("click", showRest);
    summary.replaceChildren(
      create("strong", "", { textContent: entry.mission.name }),
      create("p", "focused-tool__note", { textContent: [missionKind(entry.mission), ...missionRules(entry.mission)].join("\n") }),
      create("p", "mission-summary__items", { textContent: countItems(entry.markers).map(({ title, count }) => `${title} ×${count}`).join(", ") }),
      back,
    );
  }

  function render() {
    const focused = root.contains(document.activeElement) ? document.activeElement : undefined;
    const position = focused && [...list.querySelectorAll("input, button")].indexOf(focused);
    const term = toSearchTerm(search.value);
    list.replaceChildren(...GROUPS.flatMap((group) => createGroup(group, term)));
    nothing.hidden = !entries.length || Boolean(list.children.length);
    // The rows are new elements, so the keyboard focus moves to the one in the same place.
    if (position >= 0) list.querySelectorAll("input, button")[position]?.focus({ preventScroll: true });
    renderSummary();
  }

  return {
    root,
    setMarkers(markers) {
      if (entries.length || !markers.length) return;
      entries = byMission(markers);
      const ids = entries.map(({ mission }) => mission.id);
      shown = new Set(initial ? ids.filter((id) => initial.ids.includes(id) !== initial.except) : entries.filter(({ mission }) => isRealMission(mission)).map(({ mission }) => mission.id));
      render();
    },
    isShown: (id) => shown.has(id),
    // Turns one more mission on, for a link to one of its pins.
    show(id) { shown.add(id); render(); },
    only,
    isOnly: (id) => Boolean(before) && shown.has(id),
    showRest,
    // What the share link has to say, as short as possible. Undefined for the default.
    getChoice() {
      if (entries.every(({ mission }) => shown.has(mission.id) === isRealMission(mission))) return undefined;
      const off = entries.map(({ mission }) => mission.id).filter((id) => !shown.has(id));
      return off.length < shown.size ? { ids: off, except: true } : { ids: [...shown], except: false };
    },
  };
}

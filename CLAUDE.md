# Days Gone Interactive Map — Claude handoff

This repository contains Bacon FM's [public loot map](https://interactivemap.baconfmspeedruns.workers.dev/readonly/) and the **local editor** used to maintain it. They share the renderer, icons and game rules. They load different data. Start with the page where the user saw the problem.

**Open the existing InteractiveMap folder for editor work.** A Git clone can run the public map but omits the private editor entry points. Even a complete copy of the folder will not bring over unsaved browser data. Before switching browsers or machines, follow [Moving the editor](#moving-the-editor).

[Public map](#public-map) · [Local editor](#local-editor) · [Shared rules](#shared-map-and-item-rules) · [Publishing](#publishing) · [Speedrun Mode](#speedrun-mode-and-platinumrouter) · [Verification](#verification)

## First session

1. Run `git status --short` in the repository root. Preserve existing edits, staged files, untracked photos and local backups. Read [AGENTS.md](AGENTS.md) for the working rules. Use [TERRA_GUIDE.md](TERRA_GUIDE.md) §3 as a file index and read relevant sections as needed. Its suggested improvements are optional.
2. Use native HTML, CSS and JavaScript modules. The local server uses Node built-ins. This checkout was checked with Node 24.19.0. There is no root package manifest, install step, frontend build or standard test runner.
3. Reuse an existing project server if one is running. Otherwise start it from the root in PowerShell and leave the terminal open while testing.

```powershell
node scripts/local-map-server.mjs
```

| What to open | Local URL | Start reading here |
| --- | --- | --- |
| Public map | [Viewer](http://localhost:8173/readonly/index.html) | [readonly/index.html](readonly/index.html) → [src/public-map.js](src/public-map.js) → [MapApplication.js](src/public/MapApplication.js) |
| Local editor | [Editor](http://localhost:8173/editor-local.html) | `editor-local.html` → `src/main.js` → [local-map-server.mjs](scripts/local-map-server.mjs) |
| Static deployment copy | [Bundle preview](http://localhost:8173/cloudflare-upload/readonly/index.html) | [wrangler.jsonc](wrangler.jsonc) points at `cloudflare-upload/` |
| Hide & Deek | [Game](http://localhost:8173/hide-deek/index.html) | [src/hide-deek.js](src/hide-deek.js) |
| Resource planner | [Planner](http://localhost:8173/WIP/interactivewip.html) | [src/wip-map.js](src/wip-map.js) |
| Speedrun Mode | [Mission editor](http://localhost:8173/WIP/speedrun.html) | [src/speedrun-mode.js](src/speedrun-mode.js) |

The Node server binds to `127.0.0.1` on port 8173 unless `PORT` overrides it. On this server `/` opens the editor and `/readonly/` returns 404. Use explicit filenames. The public site's [index.html](index.html) is the start page with one card per map. The Node server serves `index.html` for a path that ends in `/`, except `/` itself. The optional `start-local-map-editor.bat` starts Node and opens the editor. `start-local-map.bat` opens the start page. It runs [serve-local-map.py](scripts/serve-local-map.py) on `localhost:8000`, which only serves static files and stops browsers from saving them. Do not use a plain `python -m http.server`: browsers then mix saved scripts from an older version with the new ones, and the map stays on "Loading published map". Uploads and Speedrun Mode require Node.

For a 403, check that the Host is `localhost:<port>` or `127.0.0.1:<port>`. If the browser sends an Origin, it must match the HTTP hostname and port exactly. Do not mix the two addresses. Malformed percent escapes in static paths return 400.

Reload after editing a browser module or CSS. Restart the Node process after editing the server. A preview under `/cloudflare-upload/` can still load root-relative `/assets/` from source. To check a self-contained bundle, serve that directory as the site root.

## Moving the editor

**Protect the original browser profile first.** Opening the same folder in another coding tool is fine. The editor's saved work belongs to the browser profile and exact origin (scheme, hostname and port). `localhost:8173`, `127.0.0.1:8173` and `localhost:8000` each have separate storage. Another browser, private window or automated preview may look empty.

1. In the original browser, use the usual editor URL. Wait for the loot baseline to load and check the item count. Save pending form changes and finish any line in progress. Click **Save map** to download `days-gone-map-save.json`. Store a dated copy outside the deployment directory.
2. Check the downloaded file against the disk snapshot. It should include the expected loot, locations, lines and generic route markers. Keep the actual files under `assets/photos/` too. A JSON export contains links to media. Back up any Speedrun draft separately using **Advanced route options → Change preview**.
3. For a fresh checkout, transfer the private files separately and preserve the matching exclusions in the new checkout's `.git/info/exclude`. A clone omits these local exclusions too. Do not copy the whole Git directory over a new checkout.
4. Keep the original browser data until the working map has been verified. **Restore backup** loads a **Save map** file into the current browser, after downloading the current map. Copying a JSON download over the disk snapshot alone cannot restore the location, line and route stores. If recovery is needed, first compare the old profile, exported arrays and disk snapshot by ID. Preserve both versions before any authorized restore.

| Local-only path in this checkout | Purpose |
| --- | --- |
| `editor-local.html`, `src/main.js` | Editor shell, actions, store wiring, backup and publish controls |
| `start-local-map-editor.bat`, `publish-days-gone-map-data.bat` | Windows launch and snapshot-copy helpers |
| `.local-backups/` | Historical copies. Check their contents and age before relying on them. |

These paths can be absent from Git status, ordinary searches and a remote repository. Check them directly.

```powershell
Get-Item -LiteralPath editor-local.html, src/main.js
git check-ignore -v editor-local.html src/main.js start-local-map-editor.bat publish-days-gone-map-data.bat .local-backups/
```

## Public map

### From data to pins

1. [published-markers.js](src/public/published-markers.js) reads [published-map-source.js](src/data/games/days-gone/published-map-source.js). A configured `PUBLISHED_MAP_DATA_URL` supplies a single snapshot. With the current empty setting, the loader requests [regions/manifest.json](assets/games/days-gone/regions/manifest.json) and fetches the listed regions in parallel. Each supplies `markers` and `locations`.
2. A non-OK manifest response selects the fallback `assets/games/days-gone/published-map.json` using `publishedLootMarkers` and `mapLocations`. A failed region request after a valid manifest fails the load. If “Loading the map…” becomes “Map data couldn't load”, inspect the console, manifest and individual region requests. A late background image must leave the error visible.
3. The loader normalizes loot names and keeps the first record with each valid ID separately for loot and locations. [LootLegend.js](src/public/LootLegend.js) groups loot and sends the selected records to `MapApplication.js`. The public entry enables random encounters, camps, ambush camps, NERO checkpoints, frog jumps and hordes, each with a filter. On the Full Loot Map these and the collectibles start off, set by `startsOff` in `FULL_MAP`. A link to such a pin shows that pin alone. Fast-travel arrivals, route markers and drawn lines do not appear on the public page.
4. [MapMarkerLayer.js](src/map/MapMarkerLayer.js) builds the display markers. Below the split threshold every pin is drawn alone or counted in exactly one group. Groups start from a screen-sized grid that tightens while zooming in, join until none overlap, and sit at the middle of their pins. Camps, hordes and other places keep their own pin unless they would cover a group. Above the split threshold, nearby `loot_item` records with matching titles can still stack until maximum zoom. [MarkerDetails.js](src/public/MarkerDetails.js) renders the selected pin or area summary.

The browser fetches the manifest with `cache: "no-store"`. A changed version adds `?v=` to region requests. [safe-storage.js](src/public/safe-storage.js) wraps `days-gone-map-data-version` and the three preferences below. With site storage blocked, reads return `null` and writes are skipped. The viewer should remain usable. Editor autosave contains user work and needs separate handling.

### Start page and focused maps

- [focused-maps.js](src/data/games/days-gone/focused-maps.js) defines every focused map: Collectibles, Hordes, Survivors, Random encounters, Frog jumps, Crafting, Herbs, Growler miniguns, Mission loot, Animals, the Spawn heatmap, the Beta map and the Dev map. Each is a filtered view of the same pins at `maps/<id>/`. `matches` decides which pins belong. A pin is edited once, in the editor, and changes on every map after a publish.
- [build-focused-maps.mjs](scripts/build-focused-maps.mjs) writes `maps/<id>/index.html` from `readonly/index.html`, the cards in `index.html`, and `assets/games/days-gone/regions/maps/<id>.json`. **Never edit the pages under `maps/` by hand.** Run the script after changing `focused-maps.js` or `readonly/index.html`. The regional build also writes the data files, and full sync runs both parts. The data sits under `regions/` because **Publish to GitHub** stages that folder.
- A focused page loads only its own data file. If the manifest has no `maps` entry for it, the loader picks its pins from the region files.
- [FocusedTools.js](src/public/FocusedTools.js) draws the pin list, recipe picker and found counter. [recipe-spots.js](src/public/recipe-spots.js) finds the best gathering spots within 130 map units and skips one-time and inaccessible loot.
- **Mark as found** exists only for pins of a map with `trackFound`, for things that never respawn. The Full Loot Map shows the same ticks and button for those pins. `foundWord` changes the word, so the Hordes map says **Mark as killed**. The IDs are kept in this browser under `days-gone-found-pins-v1`. Keep pin IDs stable or people lose their ticks. Do not add it to loot.
- The Animals map shows the optional `animals` layer file, set by `layer` in `focused-maps.js`. Those pins are not in the snapshot or the editor. Its `areas` file holds a likelihood grid per animal, which [area-layer.js](src/public/area-layer.js) shades under the pins. The levels compare places for one animal, not animals with each other. `?area=Wolf` opens one of them.
- [loading-note.js](src/public/loading-note.js) shows "Loading pins…" over the map on phones only. A failed or very slow download shows a message with **Try again** on every screen size. A small script in `readonly/index.html` does the same when the scripts themselves can't start.
- The Mission loot map shows `optional-layers/mission-loot.json`, which holds the missions in story order and their pins. The order of jobs is partly an estimate. [missions.js](src/data/games/days-gone/missions.js) has the texts and [mission-picker.js](src/public/mission-picker.js) the checkboxes. Missions with status `unused` or `unclear` start off. The file is not in `OPTIONAL_LAYERS`, so the Full Loot Map does not show it. `?missions=<id>.<id>` shows only those missions and `?without-missions=` hides them. Several items can share one spot, so its groups never split into overlapping pins. `nameIsMine` marks items whose name is not in the game files.
- Its switch **Now / At launch / Changes** compares the map with patch 1.00. The launch pins, the enemies and the text-only changes are in `optional-layers/mission-changes.json`, and [mission-changes.js](src/data/games/days-gone/mission-changes.js) decides which view shows a pin and writes its lines. **Show enemies** is off by default and covers 115 missions and jobs. A mission without loot has `after` in that file, the mission it follows in the story. Enemies that start switched off in the files, with nothing found that switches them on, say so in their note. [mission-route.js](src/public/mission-route.js) draws the patrol route of the open pin. Links carry `view=launch` or `view=changes` and `enemies=1`. All of it comes from the game files.
- The Beta map and the Dev map have their own `picture` (map.js) instead of today's map, and link to each other ([picture-maps.js](src/public/picture-maps.js)). The Beta map shows `optional-layers/beta-map.json` on the old paper map, 5 map units per pixel of the original picture. Its mission positions are estimates. The Dev map shows `optional-layers/dev-map.json` on the developers' grid map, which has the scale of today's map but starts 58.3 further west and 126.2 further north. `today` holds a mission's spot on today's map. The 30 `cut_event` pins are random encounters the game lists but can't spawn, because their scene is missing. `shapes` holds the region outlines, which are an estimate, and the Pinnacles roads. `proven` is what the game files show and `guess` is a guess, and [beta-details.js](src/public/beta-details.js) keeps them apart. The full sync does not copy `assets/games/days-gone/map/`, so copy those pictures to `cloudflare-upload/` by hand if they change.
- `?pin=<id>` opens one pin and `?recipe=<id>` opens a recipe. Focused maps with a `splitZoom` ignore **Split item pins at**.
- To add a map, add an entry to `FOCUSED_MAPS`, run the script and add its address to `sitemap.xml`.

### Collectibles and extra pins

- Named collectibles are loot records with a `collectible_*` type. `legendNameFor()` in [loot-legend.js](src/data/games/days-gone/loot-legend.js) gives each kind one legend row and one cluster chip. Shared links use that row name.
- `LOOT_LEGEND_GROUPS` in [loot-legend.js](src/data/games/days-gone/loot-legend.js) defines the filter sections and their drop-downs. Each item name belongs to one group. An unlisted name shows under **Miscellaneous**. The first item supplies the group icon. A group with a single item is a plain row.
- [LootLegend.js](src/public/LootLegend.js) keeps the selection as "everything except these names" or "only these names". Shared links use the shorter form: `selection=except&item=...` or `selection=custom&item=...`. **Hide all** and **Show all** also cover the Map locations rows.
- Herbs are grouped as plants, mushrooms and berries by `HERB_KINDS` in [loot-legend.js](src/data/games/days-gone/loot-legend.js), following the game's Herbology text. `herbFor()` reads the species from a `Species: ...` note line, or from the title in the optional layer; anything else becomes "Unknown plant" or "Unknown mushroom". The species name is the legend row, cluster chip and shared-link name. Older links with `Collectible Plant` or `Mushroom` still work. Species badges are drawn in [herb-icons.js](src/data/games/days-gone/herb-icons.js). A species without a drawing falls back to the plant, mushroom or berry badge.
- **Location names** are text on the map, drawn by [place-names.js](src/public/place-names.js) from [places.js](src/data/games/days-gone/places.js), which comes from the game's own names and markers. A name shows from the zoom of its `level`, moves a little to cover fewer pins (region names further, and on two lines if that fits better), and gives way to a more important name that it would overlap. **Show location names** is on by default and stored in `days-gone-place-names-v1`. **Hide all** leaves the names alone. [place-search.js](src/public/place-search.js) lists matching places below the search field on every map. Place and item search share [search-text.js](src/core/search-text.js), which ignores apostrophes, spaces, hyphens and accents. Pins without a location note, and random encounters, get a "Near ..." line in the details from `nearestPlace()`; it is worked out in the browser and is not in the data.
- **Extra pins** come from the game files and are listed in [optional-layers.js](src/data/games/days-gone/optional-layers.js). Files with `onDemand: true` load on the Full Loot Map only once their pins are ticked, searched for or linked to; update their `count` when the file changes. Other files with `merged: true` load after the published map and join the filter rows, counts and clusters without any label, because Olev does not want visitors to see which pins are unconfirmed. In code they carry `optional: true`. A focused map lists the files it uses in `extraLayers`. **Animals**, **Random encounter loot**, **Gun lockers** and **Out of bounds** have no `merged` flag, so each has its own row on the Full Loot Map, which starts off. A `?pin=` link to one of those pins opens it anyway. **Out of bounds** holds items outside the playable area, marked `outOfBounds: true`. The files stay out of the snapshot and the editor. Extra loot carries `oneTimeSpawn: true` when the pickup sits inside a searchable container (car hood, trunk, ambulance, box, safe) in the game files, or is an Ammo Tin; loose pickups respawn. The files have no respawn flag, so this rule comes from Olev's own markings, which match it on almost every pin. `playerNote()` in [loot-rules.js](src/data/games/days-gone/loot-rules.js) hides note lines that only say something is unknown; the data keeps them.
- Encounter pins carry their spawn conditions in `note`. "Spawn conditions" comes from the marker's active `UseConditions` list. "Also listed, may not apply" comes from older condition-object fields; night sightings of survivors contradict those. After an ambush camp is cleared, its condition still passes on a 10% roll each time the game checks it. Keep the two lines separate and mark unmatched pins as unknown. `playerNote()` shows them as "Can spawn after … and before …" and "May also depend on: …". The time limit is left out where Olev saw the encounter at night.
- The first line of an encounter's `note` says who is there and how many, as set in the event's scene ("4 Marauders: 1 sniper and 3 others."). Kinds without a set number in the files, such as camp attacks and scrappers, have none. Loot sits on its own line: "Loot here: medkit, scrap ×2. 2 searchable bodies." `hasEncounterLoot()` in [random-encounters.js](src/data/games/days-gone/random-encounters.js) reads that line for the box mark on the icon and the **Has loot** filter (`lootFilter`, shared as `?loot=1`), so keep the wording.
- `optional-layers/encounter-loot.json` holds that loot with each item at its own position in the event's scene, and `encounters` names the pins it belongs to, nearest first. The Random encounters map draws it from zoom 2 with [EncounterLootLayer.js](src/map/EncounterLootLayer.js) (`lootSpots`): items that would overlap share a tray, and trays keep clear of the encounter pins. **Show random encounter loot** is on by default, and `?loot-spots=0` turns it off. The Full Loot Map has the same items as a row of its own, off by default. When an encounter's loot changes, change both its note and this file. Loot that only exists during a random event belongs here and not in `loot.json`, such as the Remote Bombs of the two Lost Lake events.
- Full sync copies the optional layer files to `cloudflare-upload/`. The regional build leaves them alone, and the publish actions do not stage them.

### Which list or control does the user mean?

| User-visible control | Owner and behavior |
| --- | --- |
| **Filters → gear → Item text size** | `readonly/index.html`, `MapApplication.js` and `--filter-text-scale` in [styles.css](styles.css). Scales names in filter rows. Panel width, headings, counts, search and buttons stay fixed. Stored in `days-gone-filter-text-size-v1`. |
| **Gold cluster → Area summary → Item list settings** | `MarkerDetails.js` and `--summary-text-scale`. Scales Nearby loot, Craftable here and Random encounters chips. The panel scrolls. Stored in `days-gone-summary-text-size-v1`. |
| **Split item pins at** | `MapApplication.js` stores a fraction in `days-gone-public-cluster-split-percent-v3`. The saved value is used as is. The default is 50%. |

Both text sliders run from 80% to 250% in 10% steps, default to 100% and are independent of map zoom. For a phone report, establish whether the user tapped **Filters** or a **gold cluster**. Mobile layout starts at 640 CSS pixels and below. There the filters and details open as panels from the bottom. Public-only layout rules are scoped to `.map-app--public`, because the editor and Hide & Deek share styles.css.

- Search narrows the rows in the legend, places and encounters included. **Show matches only** below it shows just the pins of those rows and follows the search. Clearing the search, **Back to my filters** or the note on the map brings the earlier filters back. Checkboxes determine visible loot.
- [pin-focus.js](src/public/pin-focus.js) lets some pins stand out while the rest fades: the pins of one entry in an area summary, or the pickups of a recommended crafting spot with a circle around it. **Hide all** clears loot selections while random encounters have their own master checkbox and subfilters.
- **Share view** stores the center and zoom as `x`, `y`, `z`, optionally `selection=custom` and repeated `item` parameters, plus a non-default `spawn`. An empty custom selection hides all loot. `show` lists kinds that start off but are on, such as `show=horde`. `find` holds the search while only its matches show. Encounter kinds and size preferences stay out of the link.
- A legend count and the “nearby pickups” heading count records. Area item chips and toolbox totals sum units. Two Scrap records with quantities 2 and 3 mean two pickup locations and five Scrap. Encounter records are counted separately and cannot supply ingredients.
- [Hide & Deek](hide-deek/index.html) reads marker and location media from the regional files. A missing photo or broken YouTube link can affect both the details panel and the game.

## Local editor

### What the editor actually loads

`initializeLootMarkers()` in `src/main.js` fetches `assets/games/days-gone/published-map.json`, preferring `allLootMarkers` and falling back to `publishedLootMarkers`. [MapMarkerOverrides.js](src/map/MapMarkerOverrides.js) combines that baseline with manual items, keeps the last record for a duplicate ID, applies overrides by ID and filters hidden records.

On every load, `mergeLootUpdates()` in [disk-updates.js](src/map/disk-updates.js) reduces that stored data to the edits made in this editor and not yet published. Each edited pin keeps the disk record that it was edited from (`:bases`). A field that still has its old disk value takes the new one from the project files, and an edit made here wins. Copies stored before 2026-12-23 have no such record, so [replaced-values.json](src/data/games/days-gone/replaced-values.json) lists the values that changes in the project files replaced between the 2026-09-27 publish and that date. It needs no further upkeep.

**Locations, route markers and lines come from browser storage once it holds a saved copy.** If a storage key is absent, `seed()` shows the disk copy until the first edit saves it. For route markers and lines, an older saved copy still wins over newer disk data.

Locations are merged on every load by [disk-updates.js](src/map/disk-updates.js). It compares the browser's copy with the disk copy that this browser saw last, adds pins that are new in the project files, and applies changed fields that the editor has not touched. The editor's own edits and deletions win. On the first run there is no last-seen copy, so a missing pin whose ID came from this editor counts as deleted, and only values listed in `replaced-values.json` or text appended to a note count as a change. The editor shows how many locations it took over. Give pins added to the files an ID that does not start with `map-location-`.

`POST /api/publish` returns 409 before writing if `published-map.json` has another `generatedAt` than the one the editor loaded (`loadedVersion`), so an editor window that was opened before a change cannot undo it. Reloading the page fixes that. It also returns 409 if a list would lose all its records, or more than 5 records and 5%. The editor then asks for confirmation.

| Browser storage key | Contents |
| --- | --- |
| `days-gone-loot-item-overrides-v2` | Object keyed by loot ID, including position changes and hidden flags |
| `days-gone-loot-item-overrides-v2:manual` | Array of manually added loot |
| `days-gone-loot-item-overrides-v2:bases`, `days-gone-loot-item-overrides-v2:before-update` | The disk record behind each unpublished edit, and the stored loot as it was before the latest merge |
| `days-gone-map-locations-v1` | Locations, encounters and linked fast-travel arrivals |
| `days-gone-map-locations-v1:disk`, `days-gone-map-locations-v1:before-update` | The disk copy this browser saw last, and the locations as they were before the latest merge |
| `days-gone-route-markers-v1` | Generic route markers from **Place route stops** |
| `days-gone-route-markers-v1:migration:days-gone-xl-map-v1` | Records whether the old coordinate conversion has run. Preserve this alongside migrated markers to avoid rescaling them. |
| `days-gone-map-lines-v1` | Saved line records with ordered points |
| `days-gone-show-unreviewed-v1`, `days-gone-toolbox-sort-v1` | Toolbox display preferences |

### Common edits

- **Links.** `editor-local.html?x=…&y=…&z=…` opens the editor at that spot (`z` is the zoom, 4 if left out) with a crosshair that is never saved or published. Open editor tabs take over each other's saved changes.
- **Loot.** Choose a toolbox item or use **Edit loot → Place new item**, then click the map. A new manual item is stored immediately. Select an individual pin to edit it. Dragging writes position changes as you move. **Save position** applies coordinates, quantity, region, spawn/access flags, notes and photo links. Save form changes before changing selection or dragging. **Reset item** removes the patch. Deleting a baseline record hides it, while deleting a manual item removes its manual record and patch, and hides any published copy. **Undo delete** covers loot, locations and lines until the page reloads.
- **Locations.** [MapLocationEditor.js](src/ui/MapLocationEditor.js) owns type choices and **Save changes**. With linked arrival checked, the first click saves the parent, the second creates a `fast_travel_arrival` with `parentId`. Canceling the second step leaves the parent. Deleting the parent also removes linked arrivals. The UI location count omits arrivals, while the JSON includes them.
- **Lines.** [MapLineEditor.js](src/ui/MapLineEditor.js) handles passable routes, barriers and boundaries. Use **Place points**, click at least twice, then **Connect points**. Select a line and drag its handles to reshape it. [MapLineStore.js](src/map/MapLineStore.js) persists the records and [MapLineLayer.js](src/map/MapLineLayer.js) draws them.
- **Generic route pins.** [MarkerEditor.js](src/ui/MarkerEditor.js) uses [route-objectives.js](src/data/games/days-gone/route-objectives.js). It tries an optional `assets/games/days-gone/route-data/platinum-router-default-splits.json`, then falls back to [route-stops.js](src/data/games/days-gone/route-stops.js). That fallback is expected here. **Loot only** hides the generic route layer while leaving map locations visible. **Save marker** writes to [MapMarkerStore.js](src/map/MapMarkerStore.js).
- **Media.** Use one URL per line. **Upload image** calls `POST /api/upload-location-image`, which immediately writes a JPEG, PNG or WebP of up to 8,000,000 bytes under `assets/photos/`. Save the marker to associate the returned URL. Check untracked photos before publishing. Some uploads can be unrelated to the current edit.

If clicks go to the wrong tool, inspect `onMapClick` in `src/main.js`. An active line draft takes priority, followed by manual loot, active location placement and the open route editor.

### Saves and backups

| Action | Result |
| --- | --- |
| Autosave | Writes the current browser stores when the relevant store changes. Pending form text and unfinished lines can still be lost. |
| **Save map** | Downloads a version 2 `days-gone-map-save.json` via `getMapSnapshot()`. Includes `savedAt`, `routeMarkers`, `mapLocations`, `mapLines`, `publishedLootMarkers`, `lootMarkers` and `allLootMarkers`, plus `diskLocations` for the location merge. |
| **Export JSON** in a tool | Downloads just loot (`days-gone-loot-item-markers.json`) or just generic route pins (`days-gone-route-markers.json`). |
| **Save route changes** in Speedrun Mode | Writes `assets/games/days-gone/speedrun-route-overrides.json` through the local server. This file is separate from the map download. |
| **Publish to GitHub** | Sends the current map snapshot to the server and can commit and push. See [Publishing](#publishing). |

`getReviewed()` currently returns `getAll()`. The review toggle does not create a curated subset. The three loot arrays are alternate representations of the same records. **Do not concatenate them.**

At commit `1f062c1` the local disk snapshot held **4,210 loot records, 63 locations (48 encounters and 5 arrivals included), 23 lines and 0 generic route markers**. These are comparison values for that revision. Recheck after new work. This PowerShell command prints counts without loading the entire snapshot into chat. To check a backup, replace the path with the downloaded file.

```powershell
Get-Content -Raw -Encoding UTF8 -LiteralPath 'assets/games/days-gone/published-map.json' |
  ConvertFrom-Json |
  Select-Object version, savedAt,
    @{Name='Loot'; Expression={$_.allLootMarkers.Count}},
    @{Name='Published'; Expression={$_.publishedLootMarkers.Count}},
    @{Name='Locations'; Expression={$_.mapLocations.Count}},
    @{Name='Lines'; Expression={$_.mapLines.Count}},
    @{Name='RoutePins'; Expression={$_.routeMarkers.Count}}
```

## Shared map and item rules

### Coordinates and rendering

- [map.js](src/data/games/days-gone/map.js) defines a **4269 × 6289** logical map. [MapEngine.js](src/map/MapEngine.js) handles wheel, pointer, pinch, viewport events and render scheduling. [MapCamera.js](src/map/MapCamera.js) handles anchored zoom and pan. [config.js](src/core/config.js) sets zoom limits of 0.15 and 12.
- For placement, convert the event to a viewport point, use [MapCoordinates.js](src/map/MapCoordinates.js) to convert to map space, then clamp. `positionForMarkerDrag()` accounts for visual offsets. Never persist cluster spacing, temporary centroids, synthetic cluster IDs or screen pixels as pickup data.
- [MapRenderer.js](src/map/MapRenderer.js) transforms the canvas. [MapTileRenderer.js](src/map/MapTileRenderer.js) uses the overview below zoom 0.42 and loads visible 512-unit WebP tiles with a buffer above it. The tile grid is 9 × 13. Keep literal `{x}` and `{y}` in the URL template. Check nested page paths when changing assets.
- [MapLayers.js](src/map/MapLayers.js) manages layers registered by the engine. Their order is `routes`, `map-lines`, `regions`, `entities`, `annotations`. Inspect the caller to see which layer owns a marker. The editor uses a fixed cluster split zoom of 1, independent of the public slider.
- Window resize pans by half the viewport size change to preserve the centered map point and zoom. At widths of 641px and up, the zoom controls and hint sit left of the legend via CSS sibling selectors. Preserve their order in the HTML.
- Keep expensive work out of pointer and camera events. Preserve the `change !== "move"` guard around `renderToolbox()`. Check both pages when touching gesture handling, marker offsets, tile loading or shared CSS.

### Adding or changing an item

1. Start with [loot-item-icons.js](src/data/games/days-gone/loot-item-icons.js). `ITEM_BADGES` supplies `LOOT_ITEM_NAMES` to the editor. Check [marker-icons.js](src/data/games/days-gone/marker-icons.js) for rendering and badges, [overlay-icons.js](src/data/games/days-gone/overlay-icons.js) and `assets/icons/` for artwork. Preserve original drawings and avoid embedding large raster images into SVGs.
2. Check [loot-legend.js](src/data/games/days-gone/loot-legend.js) for the public category and `toolboxGroupFor()` and `manualMarkerType()` in `src/main.js` for editor placement. The two sets of groups differ. New crafting resources also need the correct aliases in [crafting-recipes.js](src/data/games/days-gone/crafting-recipes.js).
3. Keep IDs stable. Preserve `type`, `title`, `position`, `region`, `quantity`, `note`, `photos`, `grid`, `location`, `category`, flags and unknown metadata. Use `canonicalLootItemName()` so Beer Bottle and Bottle count together. Prefer the saved region. The editor and the regional builder take the region of a new pin from [regions.js](src/data/games/days-gone/regions.js), which holds the game's own tile grid. Dragging a pin across a border in the editor changes its region.
4. [loot-rules.js](src/data/games/days-gone/loot-rules.js) uses an explicit boolean `oneTimeSpawn` before title defaults. Ammo Tin defaults to one-time. The 1× badge describes respawn behavior, independent of quantity. A one-time generic Suppressor uses the split Suppressor / Scrap icon for an uncertain car drop. Keep one record and the original title. Primary, Sidearm and Special Suppressor are distinct items. The game files name every pickup tagged `Item.CraftComponent.Filter.Oil` a Sidearm Suppressor, so use plain Suppressor only when the type is not known. A **Car Hood** pin is a searchable hood with a roll: 3 to 5 scrap, or a suppressor 1 time in 11 ([car-hoods.js](src/data/games/days-gone/car-hoods.js)). `vehicle` is `car`, `suv` or `pickup`. Turning on Scrap in the filters turns the hoods on too, unless the visitor ticked or unticked **Car Hood** themselves. The suppressor filters leave them out, because Olev wants only sure suppressors there. Recipes with scrap show the hoods, but "Craftable here" does not count them. Of the 346 hoods in the open world, 327 roll. The other 19 keep the name of what they give: 6 suppressors and 1 scrap have `Random` off in the map file, 10 belong to cars with an alarm (`BP_VehicleSedan_Civilian_Alarm` sets `IsForCarAlarm`) and give a Car Alarm once a recipe with it is unlocked, and 2 are empty. **Containers:** `container` says where the item lies when that is not in the open: car and SUV trunks, bodies, NERO med crates and boxes, ambulances, rescue vehicles, boxes, cabinets, fridges, a safe and a display case ([containers.js](src/data/games/days-gone/containers.js)). The pin keeps the name of its item, because everything except bodies always gives the item placed in it. The details panel adds the container line, and the **Found in** filter narrows the loot to one group of containers (`in` in shared links). A **Searchable Body** pin has `body` (whose body, which sets the roll) and optional `gives` (what it always holds on top of the roll). Ticking only Medkit also shows the bodies that always hold one. A body with IPCA Tech keeps its IPCA pin. Six trunks in the open world are empty and have no pin.
5. `inaccessible: true` puts a red **!** on the original pickup. Never infer it from prose. **All items** includes flagged records. **Inaccessible loot** isolates them. **Respawnable** and **One-time only** exclude them. They bypass clusters and stacks, keeping them out of cluster crafting totals. Growler Minigun is New Game+ only and distinct from the Growler crafting material.

Hordes are map locations with `type: "horde"`. The pin is the daytime den. Optional `feeding` and `water` positions on the same record are drawn only while that horde is selected. Size and spawn conditions are in the note. [horde-history.js](src/data/games/days-gone/horde-history.js) adds one line about patch 1.00 to some hordes. It is flavor text and changes no counts.

Cheese spots, places to fight a horde safely or easily, are map locations with `type: "horde_cheese"`. Add them in the editor under **Map locations → Cheese spot**. `hordeId` is the ID of their horde and `testedOn` the game version they were tested on. They show on the Hordes map and, off at first, on the Full Loot Map. Their filter rows only appear once there is a spot. They can't be marked as killed.

Keep encounters as `type: "random_encounter"`. Their titles determine the category. Editor options include Sniper, Survivor, Clothesline Trap, Marauders and Freaks, Snare Trap and Other. The [public classifier](src/data/games/days-gone/random-encounters.js) gives each kind of ambush and trap its own filter row and icon. It checks the kinds in order, so put a more specific one first. For example, `2 Survivors` maps to Survivor. The Random encounters map has every kind; Survivors is the short list of survivors and hostages. Deer crossings start off (`STARTS_HIDDEN`). The game files have 969 trigger spots for random events. The 10 that only blow tumbleweeds have no pin. Preserve existing titles. `frog_jump` is a separate location type.

## Publishing

**For a code change**, compare each affected public file with its counterpart under `cloudflare-upload/` before editing. Update both copies, including any new imported modules. Preserve unrelated differences. Keep private editor files and WIP pages out of the public site. The bundle is the static asset directory in [wrangler.jsonc](wrangler.jsonc). Editing it does not deploy anything.

**For a data change**, check which copy the reader uses. When the editor is current but the viewer looks old, compare the affected ID in the editor export, disk snapshot, regional file and deployment copy. Check the manifest timestamp. Replacing only the snapshot can leave the public map unchanged.

| Operation | Files affected |
| --- | --- |
| [Regional build](scripts/build-regional-published-map.mjs) | Rewrites the source snapshot, six region files and manifest. Prefers `allLootMarkers`, deduplicates by ID and normally respects saved regions. Use `--reclassify-regions` only for an intentional reassignment. |
| [Full sync](scripts/sync-cloudflare-published-map.mjs) | Runs the build, replaces deployment `src/`, `readonly/`, `maps/` and `news/`, writes the start page, and copies selected pages, styles, data, icons and photos. It can overwrite deployment-only edits and copies even the ignored editor module to tracked `cloudflare-upload/src/main.js`. |
| Local `publish-days-gone-map-data.bat` | Overwrites both snapshot files. Leaves regional files and Git alone. |

Full sync leaves map tiles, `_headers`, `robots.txt`, Hide & Deek HTML and WIP pages alone. It leaves stale photos and icons in place. Check those paths explicitly when relevant.

### Before an authorized publication

1. Verify the browser profile and compare a fresh backup against the known data. Check counts, IDs, edited fields and photos. Stop if expected locations or lines are missing.
2. Inspect `git branch --show-current`, `git status --short` and `git diff --cached --stat`. **All three publish actions can commit everything already staged** on the current branch and then run `git push origin main`. Confirm that branch, staged files and intended destination agree.
3. **Publish to GitHub** sends the snapshot to `POST /api/publish`. The server deduplicates `publishedLootMarkers`, uses that list for all three loot arrays, writes the snapshot and runs full sync. It stages both snapshots, both region directories and **both entire photo directories**, including unrelated new photos. Other changes copied by sync can remain unstaged.
4. News and region status have separate actions. `/api/publish-news` updates `news/posts.json`. `/api/publish-region-status` updates `news/project-status.json`. Each replaces the deployment news directory and stages both news trees.
5. After a failure, inspect `git status --short`, `git diff --cached --stat` and `git log -1 --oneline` before retrying. Files may already have changed or a commit may have succeeded. Check the deployed page separately after an authorized release.

Never use publishing, a regional rebuild or full sync as a test. Keep commits, pushes and deployment within the user's explicit scope.

## Speedrun Mode and PlatinumRouter

[Speedrun Mode](WIP/speedrun.html) is a separate local mission editor. It uses [speedrun-mode.js](src/speedrun-mode.js) and `GET /api/speedrun-route`. If loading fails, check `speedrunSourcePath` in the Node server. It points outside this repository to PlatinumRouter's `data/days-gone` directory. The server reads `meta.json` there and `counters.json`, `phases.json`, `quotas.json`, `completion-titles.json` and `default-splits.json` under `routes/all-storylines/`.

- Preserve the **240 source stops**. Count both `ocrGoals` and automatic advances in `auto`. Totals are 144 story missions, 34 camp jobs, 12 NERO checkpoints, 14 ambush camps, 12 infestation zones and 40 hordes. Keep the Router data read-only. Never rewrite the Platinum + 100% route for map work.
- Store map edits by stable split ID in [speedrun-route-overrides.json](assets/games/days-gone/speedrun-route-overrides.json). `order` controls sequence. **Insert after selected** adds to `customMissions` without advancing counters. `coordinates` stores objective positions and `vectors` stores incoming travel waypoints by destination ID.
- Use **Mark start**, **Mark end** and **Add key point** for the selected mission. Its `transitions` entry holds `start`, `end` and ordered `keyPoints`. With both ends set, **Show loot in mission area** uses the mission bounds plus 450 map units. Selecting loot adds its label, position and `lootId` once per mission.
- Set **Teleport to next mission** on the departing mission. For a jump from mission 5 to 6, mark 5's end and 6's start at O'Leary Mountain safehouse. Enable teleport on 5 to replace the driving connector with a purple dashed line. Check the landing after reordering.
- Browser draft `days-gone-speedrun-all-storylines-autosave-v1` overlays disk values. **Save route changes** posts only the overrides to the local server and clears the draft on success. **Reset unsaved edits** discards the browser draft. Back it up first.

The [resource planner](WIP/interactivewip.html) is another WIP page. [PlannerPanel.js](src/wip/PlannerPanel.js) and [ResourcePlanner.js](src/planner/ResourcePlanner.js) use the full published dataset. Suggestions use straight-line distances and can include inaccessible loot. Check this caller when changing shared loot rules.

## Verification

Before a release, run `node scripts/check-release.mjs`. It only reads. It compares `cloudflare-upload/` with the source, checks the map data and photos, lists ungrouped item names and pins on the same spot, and warns when a size reaches 70% of its limit. It exits 1 when something must be fixed.

Run focused checks from the root. Substitute every changed JavaScript file, including its deployment copy. Check `src/main.js` directly for local editor changes because Git skips it.

```powershell
node --check src/public/MapApplication.js
node --check cloudflare-upload/src/public/MapApplication.js
git diff --no-index -- src/public/MapApplication.js cloudflare-upload/src/public/MapApplication.js
git diff --check
git status --short
```

The comparison exits 1 when files differ. Review those differences. Check untracked imports separately. For UI work, reproduce the change on the actual page.

- **Viewer** — Select a cluster and a single pin. Check filters, spawn flags, encounters and a shared view with no items selected. Test the two text sliders independently at 100% and 250% and reload. Check that blocked storage still allows the viewer to load.
- **Camera** — Pan and zoom on the viewer and editor. Resize and rotate while focused on a landmark. Check mobile pinch where available. At 844 × 390 the header can clip and expanded filter settings can crowd out item rows. Collapse the gear panel to reach the list.
- **Editor** — Use a disposable browser profile for writes. Move a test pickup, change its quantity and flags, save, reload and compare the exported record by ID. Test linked arrivals or lines when affected. Keep test data out of the user's profile and skip publishing.
- **Handoff** — Report the changed files, behavior checked, any untested device or workflow and any remaining issue. Keep existing work intact.

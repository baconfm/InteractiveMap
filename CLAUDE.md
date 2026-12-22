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

The Node server binds to `127.0.0.1` on port 8173 unless `PORT` overrides it. On this server `/` opens the editor and `/readonly/` returns 404. Use explicit filenames. The public site's [index.html](index.html) redirects to `readonly/`. The optional `start-local-map-editor.bat` starts Node and opens the editor. `start-local-map.bat` uses Python on port 8000 and only serves static files. Uploads and Speedrun Mode require Node.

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
3. The loader normalizes loot names and keeps the first record with each valid ID separately for loot and locations. [LootLegend.js](src/public/LootLegend.js) groups loot and sends the selected records to `MapApplication.js`. The public entry enables random encounters, camps, ambush camps, NERO checkpoints and frog jumps, each with a filter. Fast-travel arrivals, route markers and drawn lines do not appear on the public page.
4. [MapMarkerLayer.js](src/map/MapMarkerLayer.js) builds the display markers. At overview zoom it groups by a fixed 740-unit grid and ignores saved regions. Closer in, nearby pickups form area clusters. Above the split threshold, nearby `loot_item` records with matching titles can still stack until maximum zoom. [MarkerDetails.js](src/public/MarkerDetails.js) renders the selected pin or area summary.

The browser fetches the manifest with `cache: "no-store"`. A changed version adds `?v=` to region requests. [safe-storage.js](src/public/safe-storage.js) wraps `days-gone-map-data-version` and the three preferences below. With site storage blocked, reads return `null` and writes are skipped. The viewer should remain usable. Editor autosave contains user work and needs separate handling.

### Which list or control does the user mean?

| User-visible control | Owner and behavior |
| --- | --- |
| **Filters → gear → Item text size** | `readonly/index.html`, `MapApplication.js` and `--filter-text-scale` in [styles.css](styles.css). Scales names in filter rows. Panel width, headings, counts, search and buttons stay fixed. Stored in `days-gone-filter-text-size-v1`. |
| **Gold cluster → Area summary → Item list settings** | `MarkerDetails.js` and `--summary-text-scale`. Scales Nearby loot, Craftable here and Random encounters chips. The panel scrolls. Stored in `days-gone-summary-text-size-v1`. |
| **Split item pins at** | `MapApplication.js` stores a fraction in `days-gone-public-cluster-split-percent-v3`. The saved value is used as is. The default is 50%. |

Both text sliders run from 80% to 250% in 10% steps, default to 100% and are independent of map zoom. For a phone report, establish whether the user tapped **Filters** or a **gold cluster**. Mobile layout starts at 640 CSS pixels and below.

- Search narrows the rows in the legend. Checkboxes determine visible loot. **Hide all** clears loot selections while random encounters have their own master checkbox and subfilters.
- **Share view** stores the center and zoom as `x`, `y`, `z`, optionally `selection=custom` and repeated `item` parameters, plus a non-default `spawn`. An empty custom selection hides all loot. Search text, encounter choices and size preferences stay out of the link.
- A legend count and the “nearby pickups” heading count records. Area item chips and toolbox totals sum units. Two Scrap records with quantities 2 and 3 mean two pickup locations and five Scrap. Encounter records are counted separately and cannot supply ingredients.
- [Hide & Deek](hide-deek/index.html) reads marker and location media from the regional files. A missing photo or broken YouTube link can affect both the details panel and the game.

## Local editor

### What the editor actually loads

`initializeLootMarkers()` in `src/main.js` fetches `assets/games/days-gone/published-map.json`, preferring `allLootMarkers` and falling back to `publishedLootMarkers`. [MapMarkerOverrides.js](src/map/MapMarkerOverrides.js) combines that baseline with manual items, keeps the last record for a duplicate ID, applies overrides by ID and filters hidden records. A manual item or an old patch can therefore mask a disk edit.

**Locations, route markers and lines come from browser storage once it holds a saved copy.** If a storage key is absent, `seed()` shows the disk copy until the first edit saves it. An older saved copy still wins over newer disk data. `POST /api/publish` returns 409 before writing if a list would lose all its records, or more than 5 records and 5%. The editor then asks for confirmation.

| Browser storage key | Contents |
| --- | --- |
| `days-gone-loot-item-overrides-v2` | Object keyed by loot ID, including position changes and hidden flags |
| `days-gone-loot-item-overrides-v2:manual` | Array of manually added loot |
| `days-gone-map-locations-v1` | Locations, encounters and linked fast-travel arrivals |
| `days-gone-route-markers-v1` | Generic route markers from **Place route stops** |
| `days-gone-route-markers-v1:migration:days-gone-xl-map-v1` | Records whether the old coordinate conversion has run. Preserve this alongside migrated markers to avoid rescaling them. |
| `days-gone-map-lines-v1` | Saved line records with ordered points |
| `days-gone-show-unreviewed-v1`, `days-gone-toolbox-sort-v1` | Toolbox display preferences |

### Common edits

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
| **Save map** | Downloads a version 2 `days-gone-map-save.json` via `getMapSnapshot()`. Includes `savedAt`, `routeMarkers`, `mapLocations`, `mapLines`, `publishedLootMarkers`, `lootMarkers` and `allLootMarkers`. |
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
3. Keep IDs stable. Preserve `type`, `title`, `position`, `region`, `quantity`, `note`, `photos`, `grid`, `location`, `category`, flags and unknown metadata. Use `canonicalLootItemName()` so Beer Bottle and Bottle count together. Prefer the saved region. Both the editor and regional builder have coordinate fallback logic.
4. [loot-rules.js](src/data/games/days-gone/loot-rules.js) uses an explicit boolean `oneTimeSpawn` before title defaults. Ammo Tin defaults to one-time. The 1× badge describes respawn behavior, independent of quantity. A one-time generic Suppressor uses the split Suppressor / Scrap icon for an uncertain car drop. Keep one record and the original title. Primary, Sidearm and Special Suppressor are distinct items.
5. `inaccessible: true` puts a red **!** on the original pickup. Never infer it from prose. **All items** includes flagged records. **Inaccessible loot** isolates them. **Respawnable** and **One-time only** exclude them. They bypass clusters and stacks, keeping them out of cluster crafting totals. Growler Minigun is New Game+ only and distinct from the Growler crafting material.

Keep encounters as `type: "random_encounter"`. Their titles determine the category. Editor options include Sniper, Survivor, Clothesline Trap, Marauders and Freaks, Snare Trap and Other. The [public classifier](src/data/games/days-gone/random-encounters.js) has Survivor, Hostage, Sniper Ambush, Exploding Car Ambush, Traps, Marauders & Freaks and Other. For example, `2 Survivors` maps to Survivor and `Snare Trap` maps to Traps. Preserve existing titles. `frog_jump` is a separate location type.

## Publishing

**For a code change**, compare each affected public file with its counterpart under `cloudflare-upload/` before editing. Update both copies, including any new imported modules. Preserve unrelated differences. Keep private editor files and WIP pages out of the public site. The bundle is the static asset directory in [wrangler.jsonc](wrangler.jsonc). Editing it does not deploy anything.

**For a data change**, check which copy the reader uses. When the editor is current but the viewer looks old, compare the affected ID in the editor export, disk snapshot, regional file and deployment copy. Check the manifest timestamp. Replacing only the snapshot can leave the public map unchanged.

| Operation | Files affected |
| --- | --- |
| [Regional build](scripts/build-regional-published-map.mjs) | Rewrites the source snapshot, six region files and manifest. Prefers `allLootMarkers`, deduplicates by ID and normally respects saved regions. Use `--reclassify-regions` only for an intentional reassignment. |
| [Full sync](scripts/sync-cloudflare-published-map.mjs) | Runs the build, replaces deployment `src/`, `readonly/` and `news/`, and copies selected pages, styles, data, icons and photos. It can overwrite deployment-only edits and copies even the ignored editor module to tracked `cloudflare-upload/src/main.js`. |
| Local `publish-days-gone-map-data.bat` | Overwrites both snapshot files. Leaves regional files and Git alone. |

Full sync leaves the root redirect, map tiles, `_headers`, `robots.txt`, Hide & Deek HTML and WIP pages alone. It leaves stale photos and icons in place. Check those paths explicitly when relevant.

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

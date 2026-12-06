# Snowfall Games

A Christmas-themed browser game for the team: walk around a snowy pixel-art **VinUni campus** and enter buildings to play minigames.

Built with **Phaser 3 + TypeScript + Vite**. Maps are **Tiled** JSON.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Controls: arrow keys / WASD (or hold a tap/click) to walk, `Shift` to run, `M` to toggle the minimap, `E` / Space / Enter at a door to go in or to talk to an NPC, `F` at a building's door (the red doormat) to walk through to the other side, `Esc` to leave a minigame.

## What's in it

| Status | Piece |
| --- | --- |
| Playable | VinUni campus hub: real layout, path-only walking, every building with its name, Christmas tree, frozen fountain, minimap |
| Playable | **Bench Press with Jimmy** (talk to Jimmy outside the K Building): 10 reps, stop the sweeping pointer in Bad / Normal / Good / Excellent (0 / 30 / 60 / 100 pts, Excellent streak combo up to x3), 3 fails and you're out. Catch the falling matcha KitKat to widen Excellent; a chocolate one removes it. Local PR |
| Coming soon | Sled Race (lakeside hill), Present Stacking (A Building, the library). Their doors show a "coming soon" note |
| Later | Shared leaderboard (best scores are in `localStorage` for now, see `src/scenes/keys.ts`) |

## Layout

```
src/
  main.ts                    game config (960x540, pixelArt, arcade physics)
  scenes/BootScene.ts        loads the campus map, generates the pixel art
  scenes/HubScene.ts         VinUni campus: map, buildings, landmarks, player, doors (zoom 2x)
  scenes/HudScene.ts         screen-space overlay: snowfall, prompts, toasts, minimap
  scenes/BenchPressScene.ts  bench press minigame (gym, lifter, timing bar, KitKats, results)
  story/jimmy.ts             Jimmy's dialogue and reactions (placeholder, edit for the story)
  audio/sfx.ts               synthesized Christmas sound effects (Web Audio, no files)
  objects/Player.ts          4-direction movement, keyboard + tap-to-walk, Shift to run
  gfx/campusTiles.ts         ground tiles (snow lawn, paving, roads, plaza, ice, track) + trees
  gfx/buildings.ts           every VinUni building drawn in code (I tower, E, C, D, F, A, G, B, H, K, J, M, P, U, T, Q/R/S)
  gfx/campusProps.ts         gate arch, Apollo fountain, colonnades, Christmas tree, snowmen, signs
  gfx/sprites.ts             player, snowflake
  gfx/jimmy.ts               Jimmy NPC sprite (idle + flex) and dialogue portrait
public/assets/fonts/              Pixelify Sans (body) + Press Start 2P (titles), SIL OFL, loaded before the game starts
public/assets/maps/campus.json    Tiled map (ground, decor, blocked, objects layers)
scripts/gen-campus-map.mjs        generates campus.json from the real campus layout
scripts/data/vinuni-osm.json      OpenStreetMap extract of the campus (roads, paths, buildings, lakes)
```

### The campus map

The layout comes from OpenStreetMap (roads, footpaths, lakes, stadium and buildings A to J), rotated 32 degrees so the main gate is at the bottom and the gate, fountain, plaza and I tower line up vertically like the aerial photo. One tile is about 5 m. M, P, U, T and Q/R/S are not on OpenStreetMap yet, so they are placed by hand from VinUni's expansion render (`NEW_BUILDINGS` in the generator).

- You can only walk on roads, footpaths and the plaza. Lawns, buildings, the frozen lake and the woods outside the campus are blocked.
- Walk up to any building's door to see its name and what it is for.
- `npm run gen:map` rebuilds `campus.json`. It also checks that every door is reachable from the gate and carves a path if one is cut off.

### Editing the map

`campus.json` is a normal Tiled map, but it is generated: tweak `scripts/gen-campus-map.mjs` and run `npm run gen:map`. If you edit it in Tiled by hand, stop running the script or it will overwrite your edits.

Rules the code relies on:
- The hidden `blocked` layer holds the collision tiles (custom property `collides: true`).
- The `objects` layer has a `spawn` point, `building` rectangles (property `key` picks the art in `gfx/buildings.ts`), landmark points (`gate`, `fountain`, `giant-tree`, ...), `info` rectangles at building doors (`title`, `info`) and `portal` rectangles with `scene` (Phaser scene key), `title`, `ready` (bool).

To add a minigame: create a scene in `src/scenes/`, register it in `src/main.ts`, then set its `ready` flag to `true` where the generator creates its portal (`MINIGAMES` for building doors, or the stadium / sled-hill portals).

### Replacing the placeholder art

All art is generated at runtime in `src/gfx/` so the repo has no binary assets yet. To use real art, drop a 256x96 PNG (16x6 tiles of 16x16, same order as `T` in `campusTiles.ts`) at `public/assets/tiles/campus-tiles.png`, load it in `BootScene.preload` with key `campus-tiles`, and remove the `generateCampusTiles` call. Buildings can be swapped one by one the same way (texture per building key). Same idea for the player spritesheet (9 frames of 16x16: down, up, side x idle/stepA/stepB).

## Deploy

Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`. One-time setup: repo **Settings > Pages > Source: GitHub Actions**. Pages on a private repo needs GitHub Pro/Team (free with the GitHub Student Developer Pack); otherwise make the repo public.

## Credits

Campus layout: map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, available under the Open Database License (ODbL).

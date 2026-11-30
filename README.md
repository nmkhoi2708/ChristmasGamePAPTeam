# Snowfall Games

A Christmas-themed browser game for the team: walk around a snowy pixel-art village and enter buildings to play minigames.

Built with **Phaser 3 + TypeScript + Vite**. Maps are **Tiled** JSON.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Controls: arrow keys / WASD (or hold a tap/click) to walk, `E` / Space / Enter at a door to go in, `Esc` to leave a minigame.

## What's in it

| Status | Piece |
| --- | --- |
| Playable | Village hub: snowy map, collisions, giant plaza tree, snowfall, door prompts |
| Playable | **Snowball Toss**: 30 s round, 3 lanes of moving targets (far = 3 pts, near = 1 pt), local best score |
| Coming soon | Sled Race, Present Stacking (their doors show a "coming soon" note) |
| Later | Shared leaderboard (best scores are in `localStorage` for now, see `src/scenes/keys.ts`) |

## Layout

```
src/
  main.ts                    game config (960x540, pixelArt, arcade physics)
  scenes/BootScene.ts        loads the Tiled map, generates placeholder art
  scenes/HubScene.ts         village: map, player, portals (zoom 3x)
  scenes/HudScene.ts         screen-space overlay: snowfall, prompts, toasts
  scenes/SnowballTossScene.ts
  objects/Player.ts          4-direction movement, keyboard + tap-to-walk
  gfx/                       placeholder pixel art drawn in code (tileset, player, props)
public/assets/maps/village.json   Tiled map (ground, decor, objects layers)
scripts/gen-village-map.mjs       generates village.json
```

### Editing the map

`village.json` is a normal Tiled map. Two options:

1. Tweak `scripts/gen-village-map.mjs` and run `npm run gen:map`.
2. Open the JSON in Tiled and edit by hand. Once you do this, stop running the script or it will overwrite your edits.

Rules the code relies on:
- Tiles with the custom property `collides: true` block the player.
- The `objects` layer has a `spawn` point, a `giant-tree` point, and `portal` rectangles with properties `scene` (Phaser scene key), `title`, `ready` (bool).

To add a minigame: create a scene in `src/scenes/`, register it in `src/main.ts`, then point a portal's `scene` at its key and set `ready: true`.

### Replacing the placeholder art

All art is generated at runtime in `src/gfx/` so the repo has no binary assets yet. To use real art, drop a 160x16 PNG (10 tiles of 16x16, same order as in `tileset.ts`) at `public/assets/tiles/village-tiles.png`, load it in `BootScene.preload` with key `village-tiles`, and remove the `generateTileset` call. Same idea for the player spritesheet (9 frames of 16x16: down, up, side x idle/stepA/stepB).

## Deploy

Every push to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`. One-time setup: repo **Settings > Pages > Source: GitHub Actions**. Pages on a private repo needs GitHub Pro/Team (free with the GitHub Student Developer Pack); otherwise make the repo public.

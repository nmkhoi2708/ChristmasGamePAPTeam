# Snowfall Games

A Christmas browser game made by the team as a thank-you to **Zeref**. You play as Zeref on a snowy pixel-art **VinUni campus** on Christmas Eve: talk to 14 teammates, play their minigames, deliver the items they hand you, and collect polaroids on the Memory Board.

Built with **Phaser 3 + TypeScript + Vite**. Everything runs in the browser, no server or account needed.

## Install and play (5 minutes)

### 1. What you need

- **Node.js 22 LTS** (anything from 20.19 or 22.12 up works). Get it from [nodejs.org](https://nodejs.org). Check with `node -v`.
- **Git**, or just download the code as a ZIP from GitHub (green **Code** button > **Download ZIP**).
- A desktop browser (Chrome, Edge or Firefox). Keyboard + mouse is the best way to play.
- Access to this repo. It is private, so ask Khoi to add your GitHub account as a collaborator first.

### 2. Get the code

```bash
git clone https://github.com/nmkhoi2708/christmasgamepapteam.git
cd christmasgamepapteam
git checkout main        # the game lives on main
```

### 3. Install and start

```bash
npm install              # first time only, takes a minute
npm run dev
```

Open the link it prints (usually **http://localhost:5173**) and the game starts on campus. Stop the server with `Ctrl+C`.

To update later: `git pull`, then `npm install` again if `package.json` changed.

### Play without installing

If GitHub Pages is switched on for the repo, the latest `main` is live at `https://nmkhoi2708.github.io/christmasgamepapteam/` (see [Deploy](#deploy)).

## How to play

You start at the main gate as Zeref. Each teammate stands somewhere on campus with a white dot on the minimap. Walk up to them, talk, and accept their "tutor session" (their minigame).

- **Clear level 1** of a game (reach its second rank) and that teammate hands you an item to deliver to someone else. The quest log (`Q`) says who is waiting for what.
- **Delivering** an item unlocks the receiver's **level 2**, a harder version of their game.
- **Good scores** earn a Memory Pack: tear it open for a polaroid, then see your collection on the **Memory Board** next to the giant Christmas tree.
- There is more hidden around campus (secret spots, presents, side quests). Explore.

There is no timer on the campus and nothing is strictly locked behind order: roam freely.

### Controls

| Key | On campus | In a minigame |
| --- | --- | --- |
| Arrow keys / WASD | Walk | Usually move or aim (each game shows its own help) |
| Hold mouse / finger | Walk toward the pointer | Most games are played with the mouse |
| `Shift` | Run | |
| `E` / `Space` / `Enter` | Talk to a teammate, go through a door, next line of dialogue | |
| `1` / `2` / `3` | Pick a choice in a dialogue (e.g. replay level 1, extra options) | |
| `F` | At a building's red doormat: walk through to the other side | |
| `M` | Show / hide the minimap | |
| `Q` | Quest log (`Tab` switches tabs) | |
| `Esc` | Close a dialogue or the quest log | Leave the minigame |

### Who's where

| Teammate | Where | Minigame |
| --- | --- | --- |
| Chau | Main gate | **Christmas Postcards**: pin where each postcard came from on the world map |
| Jimmy | K Building (gym) | **Bench Press**: stop the sliding pointer in the Excellent zone for 10 reps |
| Huy | Lakeside | **Six Seven**: alternate 6 and 7 as fast as you can for 10 s |
| Chinh | A Building (library) | **Bird Photo**: snap the birds flying past the I Building, the Santa Robin is worth most |
| Duy | Stadium entrance | **Snowman Dash**: 3-lane run, dodge obstacles, graded A to F |
| Chi Anh | T Building (dorm) | **Gift Drop**: cut the ropes so the present lands, 3 snowflakes per room |
| Duy (D) | D Building | **Doodle Noel**: draw the symbol over a snowman's head to pop it |
| Nam | I Building main door | **Aura Farm**: click the aura orbs, avoid the red "yap" bubbles |
| Long | Christmas stage, north of the fountain | **Hype Night**: 3-lane rhythm game (arrows or A/S/D) |
| Kiet | Riverside | **Lost & Found**: find his lost things around campus (no timer); level 2 packs his backpack |
| Bach | F Building | **Block Exam**: memorise a blueprint, then rebuild it from blocks |
| Quan | S block (Q/R/S) | **Snow Forecast**: fit a trend line to snow data and predict Christmas Eve |
| Khoi | P Building | **Feast Fall**: move the plate to catch the good food, dodge the bad |
| Hieu | J Building (dorm) | **Mirror Check**: copy Hieu's gym poses |

### Saving and starting over

Progress saves automatically in your browser (`localStorage`), so it stays on that browser and that computer only. Clearing site data, a private window or a different browser starts fresh. To reset on purpose, open the Memory Board and press **Reset progress** (or `R`), then click again to confirm.

### Troubleshooting

- **`npm` or `node` not found**: install Node.js, then open a new terminal.
- **`npm install` fails or Vite complains about the Node version**: your Node is too old, install the current LTS.
- **Only an old village map / missing teammates**: you're on an old branch. Run `git checkout main && git pull`.
- **Port 5173 is busy**: Vite picks the next free port; use the link it prints.
- **Black screen**: open the browser console (`F12`) and send the red error to the team.
- **On a phone**: it runs, but turn the phone sideways. Keyboard + mouse is the intended setup.

## For developers

```bash
npm run dev       # dev server with hot reload, http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
npm run gen:map   # regenerate public/assets/maps/campus.json from scripts/gen-campus-map.mjs
```

Other checks: `node scripts/solve-ropes.mjs` (every Gift Drop room is 3-flake winnable, add `hard` for level 2) and `node scripts/sim-forecast.mjs` (Snow Forecast bot).

All art and sound are generated in code at runtime (`src/gfx/`, `src/audio/sfx.ts`), so the repo has almost no binary assets.

### Layout

```
src/
  main.ts            game config (960x540, pixel art, arcade physics) and the scene list
  scenes/            HubScene (campus), HudScene (overlay: dialogue, minimap, quest log), one scene per minigame,
                     MemoryBoard/PackOpen (polaroids), TutorQuiz, LastClass, Dinner, Finale; keys.ts = save keys
  story/             every character's lines, one file per character (zeref.ts = main story)
  game/              game logic without rendering: levels, deliveries (zerefLore), polaroids, quests, puzzles
  gfx/               all pixel art drawn in code: chibi characters, buildings, tiles, props
  objects/Player.ts  movement: keyboard + tap-to-walk, Shift to run
  audio/sfx.ts       synthesized sound effects (Web Audio)
public/assets/fonts/            Pixelify Sans + Press Start 2P (SIL OFL)
public/assets/maps/campus.json  generated Tiled map
scripts/                        map generators and level solvers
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

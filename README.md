# Emberfall — Survive the Hollow

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/pumagin/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/pumagin/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A top-down survival game in a pine valley: gather wood, stone, berries and fiber by day, build a campfire before dusk, and keep the wolves at bay through the night. Health, hunger and warmth are all always falling — eat, stay warm, and don't let the pack catch you alone in the dark.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network: every file the game loads lives under `game/`.

## How to survive

- **Move** — WASD / arrow keys (touch: drag left half to steer, tap right half to strike)
- **Gather** — stand by a pine, rock, berry bush, mushroom or fiber grass and hold **E**
- **Attack** — **Space** or mouse click, in the direction you face (or the cursor)
- **Eat** — **Q** berry (+22 hunger), **F** mushroom (+12 hunger, +6 health)
- **Craft** — **1** campfire (5 wood, 3 stone), **2** torch (2 wood, 1 fiber), **3** spear (3 wood, 2 stone), **4** spike wall (4 wood), **5** lean-to (8 wood, 4 fiber)
- **Pause** — **P** or Esc

Days last 75 seconds, nights 45. Wolves come at night and mostly fear firelight — until the later nights, when the hungriest ones stop caring. Rain makes the cold bite harder. Each dawn, spent nodes regrow and the weather rolls again. Score is days survived, wolves driven off, things crafted and gathered.

## Files

- `game/index.html` — the page; `game/src/` holds one file per job: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (simulation), `input.js` (keyboard/mouse/touch), `render.js` (canvas art, light and HUD), `shots.js` (screenshot scenes), `audio.js` (synthesized sounds), `main.js` (boot and loop)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game: title at dawn, gathering by day, the wolves at night by the campfire, and the end
- `shots.json` — the `?shot=` scenes each screenshot was taken from

---

<sub>Entered on [make.fun](https://make.fun/?ref=z9221bm1&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>

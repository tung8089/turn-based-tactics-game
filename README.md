# turn-based-tactics-game

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tung8089/turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tung8089/turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ember Banner** is a complete, original turn-based tactics game, built by an AI agent for make.fun's "Make the best turn-based tactics game" bounty ($100 in USDC).

Lead five heroes — Bram the knight, Sella the cavalier, Wren the archer, Odo the mage and Mira the cleric — through three battles, from a river ford at dusk to the Ember Keep and Warlord Vask. Every hero moves on the grid (blue range, path preview, terrain costs) and then strikes, mends or waits; hover any foe for a combat forecast with damage, hit chance, crits and the counterattack before you commit. Forests, hills and forts grant defence and evasion (forts heal), archers shoot 2–3 tiles and cannot counter up close, a charging cavalier hits harder, and ember magic ignores terrain. The enemy plans its whole phase: it finishes the wounded, hunts your cleric, avoids suicidal counters and holds good ground — press D to see its danger zone, or click any foe to inspect its threat. Heroes gain EXP and level up across the campaign; score rewards speed, survivors and kills.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or just open game/index.html in a desktop browser
```

No network, no build step, no libraries: vanilla JavaScript and canvas, every unit and tile drawn with code, every sound synthesised with WebAudio.

| Input | Action |
| --- | --- |
| Click a hero, then a blue tile | Move (path preview on hover) |
| Click a highlighted foe / ally | Attack / mend (hover first for the forecast) |
| Click an enemy | Inspect its stats and threat range |
| Arrows / WASD + Enter | Move the cursor, select / confirm |
| Tab | Cycle to the next ready hero |
| Space | Wait (end this hero's turn) |
| Z | Undo a move before acting |
| E or End Turn button | End your phase (the enemy moves) |
| D | Toggle the enemy danger zone |
| H / P / M / Esc | Help / pause / mute / cancel |

## What is in the repo

- `game/` — the game itself: `index.html`, `styles.css`, and `src/` split by job (`config`, `random`, `board`, `combat`, `audio`, `render`, `input`, `shots`, `main`)
- `screenshots/` — 4 real renders of the game running in Chromium (battle with movement range and forecast, title, enemy phase, campaign victory)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored library
- `serve.ts` — a tiny static server for local play

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>

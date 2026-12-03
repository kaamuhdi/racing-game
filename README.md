# Senja Rush — Balap Senja Nusantara

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kaamuhdi/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kaamuhdi/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete top-down 2D arcade racing game for make.fun's
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)
bounty. Three laps around a sunset coastal circuit — **Sirkuit Pantai Senja** —
against three AI rivals, with nitro, boost pads, drift, checkpoints and a
finish that means something.

## Play

Serve `game/` and open it in desktop Chrome — no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

- **Gas:** `↑` / `W` · **Rem:** `↓` / `S` · **Belok:** `←` `→` / `A` `D`
- **Nitro:** `Space` · **Reset ke trek:** `R` · **Jeda:** `Esc` / `P`
- Mouse: pick a car and click **MULAI BALAPAN**.

## The race

- 3 laps, 4 cars (you + 3 AI drivers with different pace, lines and aggression)
- Checkpoints in every sector — cutting the track never counts a lap
- Nitro pickups and boost pads on the straights; drift leaves tyre marks and smoke
- Lap counter, position, speedometer, lap times, best lap and a live minimap
- Countdown start, results screen with total time and best lap

## Files

- `game/index.html` — the page; `game/src/` — one job per file: `config.js`
  (constants), `track.js` (the circuit), `car.js` (the four cars), `physics.js`
  (arcade driving), `ai.js` (rivals + autopilot), `race.js` (laps, positions),
  `render.js` (world, HUD, menus), `audio.js` (synthesised WebAudio sound),
  `input.js` (keyboard + mouse), `engine.js` (world + fixed step), `shots.js`
  (deterministic screenshot scenes), `main.js` (boot + game loop)
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `shots.json` — the four screenshot scenes (`?shot=start|race|nitro|finish`)

All art and sound are procedural — drawn and synthesised by the game's own
code. No external assets, no network requests, no copied game.

## License

MIT — see `LICENSE`.

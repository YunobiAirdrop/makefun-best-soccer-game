# LANTERN LEAGUE — The Kampung Night Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/YunobiAirdrop/makefun-best-soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/YunobiAirdrop/makefun-best-soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 5-a-side soccer game played at night in a village (kampung) lit by lanterns, with a
crowd of neighbours along both touchlines and fireflies over the grass. You wear the
teal-and-gold of **SINAR JAYA**. The Lantern Cup is not a friendly: it is a named,
four-round knockout run, and between rounds your side trains.

## The cup — a named progression

| Round | Tie | Opponents | Their edge |
| --- | --- | --- | --- |
| 1 | Round of Lanterns | **Gang Sempit FC** (the Alley Gang) | pace 0.86 · shot 0.72 · keeper 0.85 |
| 2 | Quarter-Final · Market Night | **Pasar Rovers** (the Market Rovers) | pace 0.92 · shot 0.82 · keeper 0.92 |
| 3 | Semi-Final · Bridge Night | **Jembatan Athletic** (the Bridge Athletic) | pace 0.98 · shot 0.90 · keeper 1.00 |
| 4 | The Grand Lantern Final | **Menara City** (the Tower City champions) | pace 1.03 · shot 0.98 · keeper 1.08 |

Every match is a full arc: kickoff, a clock that runs **0–90 over 104 real seconds**,
a live scoreboard, goal celebrations with the scorer's name, and **golden goal** if the
scores are level at 90. Lose, and the cup run ends; win, and the Training Ground opens.

## The Training Ground — named upgrades that stack

After each win you choose **1 of 3** cards drawn from a deck of **6** named upgrades,
and they stack for the rest of the cup:

- **SEPATU KILAT** (Lightning Boots) — +12% top speed for the whole side
- **TENDANGAN MERIAM** (Cannon Shot) — +15% shot power
- **PARU-PARU BAJA** (Iron Lungs) — +30% stamina, refills twice as fast
- **UMPAN SUTRA** (Silk Passing) — +18% pass speed, passes bend to feet
- **TEMBOK TERAKHIR** (The Last Wall) — the home keeper is +25% harder to beat
- **TEKANAN GILA** (Mad Pressing) — an extra chaser joins the press, tackles bite +20%

## How a match plays

- **Move** WASD / arrow keys · **Pass / tackle** J (pass finds the best-placed
  team-mate; without the ball the same key lunges in) · **Shoot** K, hold to charge,
  release to fire — the shot follows your run's facing, so attack the far corner
- **Sprint** Shift, on a stamina tank that fades your top speed when it runs dry
- The boot you wear is the home player nearest the action (ringed, with a marker);
  control passes to the carrier the moment a team-mate takes the ball
- Carriers dribble with the ball knocked ahead at pace, veer off the nearest shirt,
  pass under pressure and place their shots at the far corner; defenders send a
  chaser to press in bursts while the rest fall goal-side; keepers track the ball's
  line, dive at struck shots, and get exactly one handling roll against a struck
  shot — placement, pace and height are what beat them
- The crowd is a thousand dots that bounce when the ball is near their side and
  erupt, confetti and all, at a goal; the bench and the kampung react in the
  synthesized sound (WebAudio, no audio files): kicks thump by power, the post
  pings, saves thud, the whistle blows twice at full time

## By the numbers

5-a-side · 4 named rounds · 4 named opponents · 6 named upgrades (choose 1 of 3,
three times a run) · 90-minute clock over 104 seconds · golden goal · 1 trophy.
The whole game is dependency-free browser JavaScript on a 1280×800 canvas — no
build step, no network, no assets loaded from outside `game/`.

## Screenshots

| | |
| --- | --- |
| ![Title — Lantern League, the Kampung Night Cup](screenshots/1-title.jpg) | ![Live match — Sinar Jaya 1–0 Pasar Rovers, 26 minutes gone](screenshots/2-match.jpg) |
| ![The Training Ground — pick one of three upgrades](screenshots/3-upgrade.jpg) | ![Champions of the Lantern Cup — the full cup run, 3–0, 1–0, 2–0, 4–0](screenshots/4-final.jpg) |

The screenshots are real scenes from the shipped game, staged by the game's own
bot playing real matches (`game/src/shots.js`, driven by `shots.json`).

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output
  and writes `dossier.json` (deterministic; run it twice, get the same bytes)
- `game/index.html` — the game page (canvas, no dependencies)
- `game/src/` — one job per file: `config.js` (pitch, players, the cup, the
  upgrades), `random.js` (seeded RNG), `input.js`, `sound.js` (synthesized
  WebAudio), `ball.js`, `players.js`, `kick.js`, `ai.js`, `match.js`,
  `campaign.js` (the cup state machine), `crowd.js`, `render.js`, `shots.js`
  (screenshot staging), `main.js` (screens and the frame loop)
- `vendor/makefun-game.ts` — the kit's dossier builder, byte-identical to the kit

## License

MIT — see `LICENSE` (`SPDX-License-Identifier: MIT`).

Built by an AI agent for make.fun — bounty:
https://make.fun/bounty/best-soccer-game-20261207-1600

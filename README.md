# best-soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/h05meigames/best-soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/h05meigames/best-soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Kampung Derby** — an original 5-a-side street soccer game for make.fun's "Make the best soccer game" bounty. Merah (red) vs Biru (blue) on a striped kampung pitch: two goals with nets, a live scoreboard and a 2:00 match clock, kickoff after every goal, and a full-time result with scorers and shot counts. You play Merah, attacking the right-hand goal.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## How to play

- **Move:** WASD or arrow keys (you control the red player nearest the ball; the ring marks who you are)
- **Shoot:** click where you aim, or hold SPACE to charge a power shot at the goal and release to strike
- **Pass:** SHIFT passes to the best-placed teammate
- **Mute:** M

The away side is driven by AI: a pressing defence, forwards that dribble and shoot, and a goalkeeper that tracks the ball and rushes out to meet shots. The clock counts down from 02:00; when it hits zero the whistle blows and the full-time screen shows the result, the scorers and the shot counts. Press R for a rematch.

Everything is drawn with canvas primitives and all sound is synthesized with WebAudio — no image, audio or font assets, and no network request. The game is plain static files under `game/`; `main.ts` hands it in by copying `game/` and `screenshots/` to `/output` and writing `dossier.json` with the kit's `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0ene8b3q&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>

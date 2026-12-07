# Ember Strikers

A two-minute cup tie: **Ember Foxes vs Harbor Blues**, a complete 5-a-side
soccer game that runs from static files in any desktop browser — no build
step, no network requests, no libraries.

## How to play

Open `game/index.html` from a static server (for example
`python3 -m http.server` inside `game/`) and play in desktop Chrome.

- **WASD / arrow keys** — move the highlighted player (control switches
  automatically to the Fox nearest the ball)
- **Shift** — sprint (drains stamina, shown under your player)
- **Space** — shoot; hold to charge for power, release to strike
- **X or mouse click** — pass to a team-mate (click to aim the pass)
- **P** — pause, **R** — restart, **M** — mute

## What is in the game

- A marked pitch with two goals, two five-player teams and a ball with real
  flight: passes travel, shots rise, the ball bounces off the posts
- Teammates who hold formation and make runs; opponents who press, tackle
  and shoot; goalkeepers who guard the line and dive at shots
- Passing, pressing, shooting and stamina that reward shaping a move
  instead of chasing the ball
- A scoreboard and a two-minute clock; throw-ins, corners and goal kicks;
  a full-time whistle and a result screen
- A crowd that roars when the ball crosses the line, with synthesized
  whistle, kick and cheer sounds (WebAudio, no audio files)

## Layout

- `game/index.html` — the page; `game/src/` holds one file per job:
  `config.js` (tuning and teams), `input.js` (keyboard and mouse),
  `physics.js` (movement and ball flight), `ai.js` (team-mates, opponents,
  goalkeepers), `world.js` (match state, clock, goals, restarts),
  `render.js` (pitch, crowd, players, scoreboard) and `main.js` (loop).
  `shots.js` poses deterministic moments for the screenshots.
- `screenshots/` — four renders of the game itself.
- `main.ts` — hands the game in: it copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

Built for the make.fun best-soccer-game bounty. Original art, sounds and
names throughout.

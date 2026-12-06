# PAC-MAN — standalone browser port

A dependency-free browser version of the Pac-Man sidebar plugin.

## Run

```bash
python3 -m http.server 8767
```

Open <http://127.0.0.1:8767/>.

## Controls

- Arrow keys / WASD, or the on-screen D-pad
- Swipe the maze on touch screens
- `P` pause / resume
- `M` mute / unmute
- `Enter` start / resume

## Notes

The 28×31 maze, ghost targeting, frightened mode, scoring and synthesized
arcade audio are adapted from `@local/dsh-pacman/client.js`. The DSH/React shell
is replaced with ordinary DOM and Canvas so this version runs as a standalone
static page.

High score is stored in `localStorage` under `pacman.highscore.v1`.

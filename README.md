# Pac-Man

## Play in the browser

https://pal520061-byte.github.io/pacman/

## Install

From GitHub (web profile):

```bash
dsh plugin --profile web add github:pal520061-byte/pacman
```

On Desktop, install it from **Plugins → Add plugin** (the desktop profile is managed by the app).

Adds a **Pac-Man** entry to the left sidebar. Selecting it opens an arcade game
panel in the central column.

## Play

Press **Enter** or choose **Start game**. Eat every dot in the maze to clear the
level; four ghosts chase you. Eating a flashing power pellet turns the ghosts
blue for a few seconds, and touching them then sends them back to the ghost
house for 200, 400, 800 or 1600 points.

- **Arrow keys** or **WASD** steer. **P** pauses and resumes.
- Three lives per game; an extra life arrives at 10,000 points.
- Clearing a level starts the next, faster one.
- Leaving the panel pauses the game, as does losing window focus or handing
  focus to a DSH panel or dialog; the board is kept until you restart or
  reload the page.
- **High score** is stored in this browser's `localStorage` under
  `dsh.pacman.highscore.v1` for this DSH web address. It is not part of a
  session, not written to the session log, and not synced to another browser or
  device.
- **Sound** is synthesized in this browser with the Web Audio API. It is on by
  default; there are no audio files and no network request. The speaker button
  in the game header mutes or unmutes it, and the choice is stored under
  `dsh.pacman.sound.v1` in this browser. If the browser cannot play audio, the
  button is hidden and the game runs silently.

## Implementation

The bundle has no Host-side behavior: `index.js` only keeps the Loader row
active. `client.js` registers the sidebar glyph in `sidebar.panellist` and the
game page in `main` under the `pacman` key, then owns the canvas game loop,
keyboard handling, Web Audio sound effects, and theme-aware chrome. The maze is
a fixed 28×31 tile map with a tunnel, a ghost house, 240 dots, and 4 power
pellets.

/**
 * Client half of the Pac-Man bundle: the left-sidebar entry and the arcade
 * panel it opens in the central column.
 *
 * The sidebar owns the navigation button and its accessible name. This module
 * registers the glyph in `sidebar.panellist` (whose id is also the `main` key)
 * and the game page in `main`. The game is rendered on a canvas with a fixed
 * 28x31 tile maze; the high score is one number in this browser's
 * localStorage, not session data.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-pacman',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const NS = 'pacman'
    const PANEL_ID = 'pacman'
    const STORAGE_KEY = 'dsh.pacman.highscore.v1'

    const COLS = 28
    const ROWS = 31
    const TILE = 16
    const VIEW_W = COLS * TILE
    const VIEW_H = ROWS * TILE

    const MAZE = [
      '############################',
      '#............##............#',
      '#.####.#####.##.#####.####.#',
      '#o####.#####.##.#####.####o#',
      '#.####.#####.##.#####.####.#',
      '#..........................#',
      '#.####.##.########.##.####.#',
      '#.####.##.########.##.####.#',
      '#......##....##....##......#',
      '######.##### ## #####.######',
      '     #.##### ## #####.#     ',
      '     #.##          ##.#     ',
      '     #.## ###--### ##.#     ',
      '######.## #      # ##.######',
      '      .   #      #   .      ',
      '######.## #      # ##.######',
      '     #.## ######## ##.#     ',
      '     #.##          ##.#     ',
      '     #.## ######## ##.#     ',
      '######.## ######## ##.######',
      '#............##............#',
      '#.####.#####.##.#####.####.#',
      '#.####.#####.##.#####.####.#',
      '#o..##.......  .......##..o#',
      '###.##.##.########.##.##.###',
      '###.##.##.########.##.##.###',
      '#......##....##....##......#',
      '#.##########.##.##########.#',
      '#.##########.##.##########.#',
      '#..........................#',
      '############################',
    ]

    const en = {
      'panel': 'Pac-Man',
      'title': 'Pac-Man',
      'subtitle': 'Arrow keys or WASD to steer. Eat every dot; power pellets turn the ghosts blue.',
      'hint': 'Arrow keys or WASD move · P pauses · Enter starts',
      'pressStart': 'Press Enter to start',
      'start': 'Start game',
      'pause': 'Pause',
      'resume': 'Resume',
      'mute': 'Mute sound',
      'unmute': 'Unmute sound',
      'restart': 'Restart',
      'playAgain': 'Play again',
      'score': 'Score',
      'high': 'High score',
      'level': 'Level',
      'lives': 'Lives',
      'livesCount': 'Lives left: {count}',
      'ready': 'Ready!',
      'paused': 'Paused',
      'pausedHint': 'Press P or Resume to continue',
      'gameOver': 'Game over',
      'finalScore': 'Final score: {score}',
      'levelClear': 'Level {level} cleared',
      'newHigh': 'New high score!',
      'boardLabel': 'Pac-Man maze',
    }
    const zh = {
      'panel': '吃豆人',
      'title': '吃豆人',
      'subtitle': '用方向键或 WASD 移动。吃完所有豆子；能量豆会让幽灵变蓝。',
      'hint': '方向键或 WASD 移动 · P 暂停 · Enter 开始',
      'pressStart': '按 Enter 开始',
      'start': '开始游戏',
      'pause': '暂停',
      'resume': '继续',
      'mute': '关闭声音',
      'unmute': '开启声音',
      'restart': '重新开始',
      'playAgain': '再玩一次',
      'score': '得分',
      'high': '最高分',
      'level': '关卡',
      'lives': '生命',
      'livesCount': '剩余生命：{count}',
      'ready': '准备！',
      'paused': '已暂停',
      'pausedHint': '按 P 或“继续”恢复',
      'gameOver': '游戏结束',
      'finalScore': '最终得分：{score}',
      'levelClear': '第 {level} 关通过',
      'newHigh': '新最高分！',
      'boardLabel': '吃豆人迷宫',
    }

    // Prefix every selector; chrome colors use theme tokens so light and dark
    // themes both stay legible. The game screen itself is fixed arcade artwork.
    const STYLES = [
      '.dsh-pacman-page{display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;',
      'background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.5}',
      '.dsh-pacman-page:focus{outline:none}',
      '.dsh-pacman-scroll{flex:1;min-width:0;min-height:0;overflow:auto;scrollbar-gutter:stable;',
      '--dsh-scrollbar-width:9px;--dsh-scrollbar-thumb-border:2px}',
      '.dsh-pacman-stage{display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;',
      'min-height:100%;padding:24px 16px 30px}',
      "[data-platform='darwin'] .dsh-pacman-stage{padding-top:calc(24px + var(--dsh-frame-top-clearance, 0px))}",
      '.dsh-pacman-column{display:flex;flex-direction:column;gap:12px;width:min(100%,540px);',
      'width:min(100%,540px,max(300px,calc((100vh - 280px) * 0.902)))}',
      '.dsh-pacman-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}',
      '.dsh-pacman-titles{min-width:0}',
      '.dsh-pacman-title{margin:0;font-size:20px;line-height:28px;font-weight:500}',
      '.dsh-pacman-subtitle{margin:2px 0 0;color:var(--dsw-alias-label-secondary);font-size:13px}',
      '.dsh-pacman-actions{display:flex;flex:none;gap:8px;padding-top:2px}',
      '.dsh-pacman-action{display:inline-flex;align-items:center;justify-content:center;height:28px;padding:0 10px;',
      'border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;',
      'color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;white-space:nowrap}',
      '@media (hover:hover){.dsh-pacman-action:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);',
      'color:var(--dsw-alias-label-primary)}}',
      '.dsh-pacman-action:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}',
      '.dsh-pacman-action:disabled{opacity:.45;cursor:not-allowed}',
      '.dsh-pacman-sound{width:28px;padding:0;flex:none}',
      '.dsh-pacman-hud{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;',
      'gap:8px 18px;padding:0 2px;font-variant-numeric:tabular-nums}',
      '.dsh-pacman-stat{display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.dsh-pacman-stat-label{font-size:10px;line-height:14px;letter-spacing:.12em;text-transform:uppercase;',
      'color:var(--dsw-alias-label-secondary)}',
      '.dsh-pacman-stat-value{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:17px;',
      'line-height:20px;letter-spacing:.03em}',
      '.dsh-pacman-lives{display:flex;align-items:center;gap:4px;height:20px}',
      '.dsh-pacman-record{display:inline-flex;align-items:center;gap:6px;font-size:12px;line-height:16px;',
      'color:var(--dsw-alias-label-primary)}',
      '.dsh-pacman-record::before{content:"";width:6px;height:6px;border-radius:50%;flex:none;',
      'background:var(--dsw-alias-state-success-primary)}',
      '.dsh-pacman-screen{position:relative;overflow:hidden;border:1px solid var(--dsw-alias-border-l2);border-radius:14px;',
      'background:#050813;box-shadow:0 16px 40px -28px rgba(0,0,0,.8)}',
      '.dsh-pacman-canvas{display:block;width:100%;height:auto}',
      '.dsh-pacman-overlay{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;',
      'justify-content:center;gap:12px;padding:18px;text-align:center;pointer-events:none;color:#f4f7ff}',
      ".dsh-pacman-overlay[data-dim='true']{background:rgba(4,7,22,.76)}",
      '.dsh-pacman-overlay-title{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;',
      'font-size:22px;line-height:28px;letter-spacing:.2em;text-transform:uppercase;color:#ffd83d;',
      'text-shadow:0 0 18px rgba(255,216,61,.4)}',
      '.dsh-pacman-overlay-text{margin:0;max-width:300px;font-size:13px;line-height:1.6;color:#c9d4ff}',
      '.dsh-pacman-overlay-score{margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;',
      'font-size:15px;color:#ffffff}',
      '.dsh-pacman-start{pointer-events:auto;height:34px;padding:0 18px;border:1px solid #3b6bff;border-radius:10px;',
      'background:#1f3fa6;color:#ffffff;font:inherit;font-size:13px;cursor:pointer}',
      '@media (hover:hover){.dsh-pacman-start:hover{background:#2a50c4}}',
      '.dsh-pacman-start:focus-visible{outline:2px solid #ffd83d;outline-offset:2px}',
      '.dsh-pacman-hint{margin:0;text-align:center;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
      '@media (max-width:640px){.dsh-pacman-head{flex-direction:column;gap:10px}.dsh-pacman-actions{padding-top:0}',
      '.dsh-pacman-stat-value{font-size:15px}}',
    ].join('')

    const DIRS = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    }
    const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' }

    function wrapX(x) {
      return ((x % COLS) + COLS) % COLS
    }

    /** Read the stored high score; 0 when storage is unavailable. */
    function readHighScore() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return 0
        const stored = Number(window.localStorage.getItem(STORAGE_KEY))
        return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0
      } catch (_error) {
        return 0
      }
    }

    /** Store the high score, ignoring a browser that refuses storage. */
    function writeHighScore(value) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return
        window.localStorage.setItem(STORAGE_KEY, String(Math.floor(value)))
      } catch (_error) {
        // A private-mode browser may reject writes; the game still runs.
      }
    }

    const SOUND_KEY = 'dsh.pacman.sound.v1'

    /** Stored sound preference; defaults to on. */
    function readSoundEnabled() {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return true
        return window.localStorage.getItem(SOUND_KEY) !== 'off'
      } catch (_error) {
        return true
      }
    }

    function writeSoundEnabled(enabled) {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return
        window.localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off')
      } catch (_error) {
        // Storage may be unavailable; sound still works for this page.
      }
    }

    /**
     * Tiny Web Audio arcade synth. The AudioContext is created on the first
     * user gesture so browsers allow playback, and the mute preference is kept
     * in this browser.
     */
    function createSound() {
      const supported = typeof window !== 'undefined'
        && (typeof window.AudioContext === 'function' || typeof window.webkitAudioContext === 'function')
      let context = null
      let master = null
      let enabled = readSoundEnabled()
      let disposed = false
      let waka = 0

      function unlock() {
        if (disposed || !enabled || !supported) return
        if (!context) {
          const Ctor = window.AudioContext || window.webkitAudioContext
          try {
            context = new Ctor()
            master = context.createGain()
            master.gain.value = 0.18
            master.connect(context.destination)
          } catch (_error) {
            context = null
            master = null
            return
          }
        }
        if (context.state === 'suspended') {
          const resumed = context.resume()
          if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {})
        }
        if (master) master.gain.value = enabled ? 0.18 : 0
      }

      function tone(from, to, duration, type, gain, delay) {
        if (!context || !master) return
        const start = context.currentTime + (delay || 0)
        const osc = context.createOscillator()
        const envelope = context.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(Math.max(1, from), start)
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration)
        envelope.gain.setValueAtTime(0.0001, start)
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.008)
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
        osc.connect(envelope)
        envelope.connect(master)
        osc.start(start)
        osc.stop(start + duration + 0.03)
      }

      function play(name) {
        if (disposed || !enabled || !context || !master) return
        switch (name) {
          case 'dot':
            waka = 1 - waka
            tone(waka ? 660 : 520, waka ? 520 : 660, 0.055, 'square', 0.28, 0)
            break
          case 'pellet':
            tone(520, 780, 0.09, 'triangle', 0.5, 0)
            tone(780, 1040, 0.12, 'triangle', 0.45, 0.1)
            break
          case 'ghost':
            tone(400, 800, 0.12, 'square', 0.4, 0)
            tone(800, 1200, 0.12, 'square', 0.35, 0.12)
            break
          case 'death':
            tone(700, 120, 0.9, 'sawtooth', 0.35, 0)
            break
          case 'level':
            tone(523, 523, 0.12, 'triangle', 0.4, 0)
            tone(659, 659, 0.12, 'triangle', 0.4, 0.11)
            tone(784, 784, 0.12, 'triangle', 0.4, 0.22)
            tone(1046, 1046, 0.2, 'triangle', 0.4, 0.33)
            break
          case 'start':
            tone(440, 440, 0.08, 'square', 0.35, 0)
            tone(880, 880, 0.12, 'square', 0.35, 0.1)
            break
          case 'extra':
            tone(880, 1320, 0.12, 'triangle', 0.45, 0)
            tone(1320, 1320, 0.2, 'triangle', 0.4, 0.14)
            break
          case 'gameover':
            tone(440, 440, 0.18, 'sawtooth', 0.3, 0)
            tone(330, 330, 0.18, 'sawtooth', 0.3, 0.16)
            tone(220, 220, 0.18, 'sawtooth', 0.3, 0.32)
            tone(165, 165, 0.24, 'sawtooth', 0.3, 0.48)
            break
          default:
            break
        }
      }

      function setEnabled(value) {
        if (disposed) return
        enabled = !!value
        writeSoundEnabled(enabled)
        if (enabled) unlock()
        if (context && master) {
          const now = context.currentTime
          try {
            if (typeof master.gain.cancelScheduledValues === 'function') {
              master.gain.cancelScheduledValues(now)
            }
            if (typeof master.gain.setTargetAtTime === 'function') {
              master.gain.setTargetAtTime(enabled ? 0.18 : 0, now, 0.015)
            } else {
              master.gain.value = enabled ? 0.18 : 0
            }
          } catch (_error) {
            master.gain.value = enabled ? 0.18 : 0
          }
        }
      }

      /** Stop every scheduled cue and release the audio device for now. */
      function release() {
        try {
          if (context) context.close()
        } catch (_error) {
          // Already closed.
        }
        context = null
        master = null
      }

      function dispose() {
        disposed = true
        release()
      }

      return {
        play,
        unlock,
        setEnabled,
        isEnabled: () => enabled,
        supported,
        release,
        dispose,
      }
    }

    /**
     * One playable board. `update` advances the simulation, `draw` paints the
     * canvas, and the remaining methods are the panel's controls. A single
     * instance lives for the plugin's lifetime, so leaving the panel pauses
     * rather than restarts the round.
     */
    function createGame() {
      const MODES = [
        ['scatter', 5],
        ['chase', 20],
        ['scatter', 5],
        ['chase', Infinity],
      ]
      const SCATTER = {
        blinky: { x: 26, y: 1 },
        pinky: { x: 1, y: 1 },
        inky: { x: 26, y: 29 },
        clyde: { x: 1, y: 29 },
      }
      const COLORS = {
        bg: '#050813',
        wallFill: '#0a1130',
        wallEdge: '#3b6bff',
        wallGlow: 'rgba(59,107,255,.22)',
        door: '#ff9bd2',
        dot: '#f3d7a8',
        pellet: '#ffd166',
        pac: '#ffd83d',
        pacEye: '#1e2440',
        frightened: '#2b3cff',
        frightenedFlash: '#f4f7ff',
        ghostEyes: '#f4f7ff',
        ghostPupil: '#16204a',
      }

      const S = {
        status: 'idle',
        resumeStatus: 'playing',
        timer: 0,
        elapsed: 0,
        deathT: 0,
        score: 0,
        highScore: readHighScore(),
        newHigh: false,
        lives: 3,
        level: 1,
        extraAwarded: false,
        dots: [],
        pellets: 0,
        pacman: null,
        ghosts: [],
        frightened: 0,
        ghostCombo: 0,
        modeIndex: 0,
        modeTimer: 0,
        houseDist: null,
        wallCache: null,
        wallCacheScale: 0,
        lastSave: 0,
        sounds: [],
      }

      function emit(name) {
        S.sounds.push(name)
      }

      function canMove(x, y, dir, doorAllowed) {
        const vector = DIRS[dir]
        if (!vector) return false
        const nextY = y + vector.y
        if (nextY < 0 || nextY >= ROWS) return false
        const cell = S.dots[nextY][wrapX(x + vector.x)]
        if (cell === '#') return false
        if (cell === '-' && !doorAllowed) return false
        return true
      }

      function actorPos(actor) {
        const vector = DIRS[actor.dir]
        return {
          x: (actor.tileX + 0.5 + vector.x * actor.progress) * TILE,
          y: (actor.tileY + 0.5 + vector.y * actor.progress) * TILE,
        }
      }

      function makeActor(x, y, dir) {
        return { tileX: x, tileY: y, dir, nextDir: dir, progress: 0, moving: true, speed: 0 }
      }

      function pacSpeed() {
        return 7.1
      }

      function ghostSpeed(ghost) {
        if (ghost.state === 'eaten') return 13
        if (ghost.state === 'frightened') return 4.4
        if (ghost.state === 'leaving') return 6.2
        if (ghost.state === 'house') return 0
        return Math.min(8.6, 6.3 + (S.level - 1) * 0.16)
      }

      function resetDots() {
        S.dots = MAZE.map(row => row.split(''))
        S.pellets = 0
        for (const row of S.dots) {
          for (const cell of row) {
            if (cell === '.' || cell === 'o') S.pellets += 1
          }
        }
      }

      /** Shortest-path distance from every walkable tile to the ghost house. */
      function buildHouseDistance() {
        const dist = Array.from({ length: ROWS }, () => new Array(COLS).fill(-1))
        const queue = [{ x: 13, y: 14 }]
        dist[14][13] = 0
        for (let index = 0; index < queue.length; index += 1) {
          const { x, y } = queue[index]
          for (const name of ['up', 'left', 'down', 'right']) {
            const vector = DIRS[name]
            const nextX = wrapX(x + vector.x)
            const nextY = y + vector.y
            if (nextY < 0 || nextY >= ROWS) continue
            if (MAZE[nextY][nextX] === '#') continue
            if (dist[nextY][nextX] !== -1) continue
            dist[nextY][nextX] = dist[y][x] + 1
            queue.push({ x: nextX, y: nextY })
          }
        }
        return dist
      }

      function makeGhosts() {
        return [
          Object.assign(makeActor(13, 11, 'left'), {
            id: 'blinky', color: '#ff4d5e', state: 'chase', releaseTimer: 0, phase: 0,
          }),
          Object.assign(makeActor(13, 14, 'up'), {
            id: 'pinky', color: '#ff9bd2', state: 'house', releaseTimer: 1.6, phase: 1, moving: false,
          }),
          Object.assign(makeActor(12, 14, 'up'), {
            id: 'inky', color: '#39d6ff', state: 'house', releaseTimer: 4.5, phase: 2, moving: false,
          }),
          Object.assign(makeActor(15, 14, 'up'), {
            id: 'clyde', color: '#ffb14a', state: 'house', releaseTimer: 8, phase: 3, moving: false,
          }),
        ]
      }

      function placeActors() {
        S.pacman = makeActor(13, 23, 'left')
        S.pacman.speed = pacSpeed()
        S.ghosts = makeGhosts()
        for (const ghost of S.ghosts) ghost.speed = ghostSpeed(ghost)
      }

      function resetMode() {
        S.modeIndex = 0
        S.modeTimer = MODES[0][1]
        S.frightened = 0
        S.ghostCombo = 0
      }

      function initBoard() {
        resetDots()
        placeActors()
        resetMode()
      }

      function addScore(points) {
        S.score += points
        if (S.score > S.highScore) {
          S.highScore = S.score
          S.newHigh = true
          if (S.elapsed - S.lastSave > 1) {
            S.lastSave = S.elapsed
            writeHighScore(S.highScore)
          }
        }
        if (!S.extraAwarded && S.score >= 10000) {
          S.extraAwarded = true
          S.lives += 1
          emit('extra')
        }
      }

      function eatAt(x, y) {
        const cell = S.dots[y][x]
        if (cell === '.') {
          S.dots[y][x] = ' '
          S.pellets -= 1
          addScore(10)
          emit('dot')
        } else if (cell === 'o') {
          S.dots[y][x] = ' '
          S.pellets -= 1
          addScore(50)
          emit('pellet')
          frighten()
        }
      }

      function frighten() {
        S.frightened = Math.max(3, 8 - (S.level - 1) * 0.7)
        S.ghostCombo = 0
        for (const ghost of S.ghosts) {
          if (ghost.state === 'chase' || ghost.state === 'frightened') {
            ghost.state = 'frightened'
            reverseActor(ghost, false)
          }
        }
      }

      /** Flip an actor in place, including mid-tile, without leaving the maze. */
      function reverseActor(actor, doorAllowed) {
        const back = OPPOSITE[actor.dir]
        if (actor.moving && actor.progress > 1e-6) {
          const vector = DIRS[actor.dir]
          actor.tileX = wrapX(actor.tileX + vector.x)
          actor.tileY += vector.y
          actor.progress = 1 - actor.progress
          actor.dir = back
          actor.nextDir = back
          actor.moving = true
          return
        }
        if (canMove(actor.tileX, actor.tileY, back, doorAllowed)) {
          actor.dir = back
          actor.nextDir = back
          actor.moving = true
        }
      }

      function onPacArrive(actor) {
        eatAt(actor.tileX, actor.tileY)
        if (actor.nextDir && canMove(actor.tileX, actor.tileY, actor.nextDir, false)) {
          actor.dir = actor.nextDir
        }
        actor.moving = canMove(actor.tileX, actor.tileY, actor.dir, false)
        actor.progress = 0
      }

      function chooseLeavingDir(ghost) {
        let dir
        if (ghost.tileX !== 13) {
          dir = ghost.tileX < 13 ? 'right' : 'left'
        } else if (ghost.tileY > 11) {
          dir = 'up'
        } else {
          ghost.state = 'chase'
          chooseGhostDir(ghost, false)
          return
        }
        ghost.dir = dir
        ghost.nextDir = dir
        ghost.moving = canMove(ghost.tileX, ghost.tileY, dir, true)
      }

      function chooseEatenDir(ghost) {
        let best = Infinity
        let choice = ghost.dir
        for (const name of ['up', 'left', 'down', 'right']) {
          if (!canMove(ghost.tileX, ghost.tileY, name, true)) continue
          const vector = DIRS[name]
          const x = wrapX(ghost.tileX + vector.x)
          const y = ghost.tileY + vector.y
          const row = S.houseDist[y]
          const value = row ? row[x] : -1
          if (value >= 0 && value < best) {
            best = value
            choice = name
          }
        }
        ghost.dir = choice
        ghost.nextDir = choice
        ghost.moving = true
      }

      function ghostTarget(ghost) {
        const pacman = S.pacman
        const vector = DIRS[pacman.dir]
        if (MODES[S.modeIndex][0] === 'scatter') return SCATTER[ghost.id]
        if (ghost.id === 'blinky') return { x: pacman.tileX, y: pacman.tileY }
        if (ghost.id === 'pinky') {
          return { x: pacman.tileX + vector.x * 4, y: pacman.tileY + vector.y * 4 }
        }
        if (ghost.id === 'inky') {
          const blinky = S.ghosts[0]
          const ax = pacman.tileX + vector.x * 2
          const ay = pacman.tileY + vector.y * 2
          return { x: ax * 2 - blinky.tileX, y: ay * 2 - blinky.tileY }
        }
        const distance = Math.hypot(pacman.tileX - ghost.tileX, pacman.tileY - ghost.tileY)
        return distance > 8
          ? { x: pacman.tileX, y: pacman.tileY }
          : { x: 1, y: 29 }
      }

      function squaredDistance(x, y, target) {
        let dx = Math.abs(x - target.x)
        if (dx > COLS / 2) dx = COLS - dx
        const dy = y - target.y
        return dx * dx + dy * dy
      }

      function chooseGhostDir(ghost, random) {
        const back = OPPOSITE[ghost.dir]
        const options = []
        for (const name of ['up', 'left', 'down', 'right']) {
          if (name === back) continue
          if (!canMove(ghost.tileX, ghost.tileY, name, false)) continue
          options.push(name)
        }
        if (options.length === 0 && canMove(ghost.tileX, ghost.tileY, back, false)) {
          options.push(back)
        }
        if (options.length === 0) {
          ghost.moving = false
          return
        }
        let choice = options[0]
        if (random) {
          choice = options[Math.floor(Math.random() * options.length)]
        } else {
          const target = ghostTarget(ghost)
          let best = Infinity
          for (const name of options) {
            const vector = DIRS[name]
            const value = squaredDistance(ghost.tileX + vector.x, ghost.tileY + vector.y, target)
            if (value < best) {
              best = value
              choice = name
            }
          }
        }
        ghost.dir = choice
        ghost.nextDir = choice
        ghost.moving = true
      }

      function onGhostArrive(ghost) {
        if (ghost.state === 'house') {
          ghost.moving = false
          return
        }
        if (ghost.state === 'leaving') {
          if (ghost.tileY <= 11) {
            ghost.state = 'chase'
            chooseGhostDir(ghost, false)
            return
          }
          chooseLeavingDir(ghost)
          return
        }
        if (ghost.state === 'eaten') {
          if (ghost.tileX === 13 && ghost.tileY === 14) {
            ghost.state = 'house'
            ghost.releaseTimer = 0.9
            ghost.moving = false
            ghost.dir = 'up'
            ghost.nextDir = 'up'
            return
          }
          chooseEatenDir(ghost)
          return
        }
        chooseGhostDir(ghost, ghost.state === 'frightened')
      }

      function advance(actor, dt, onArrive, doorAllowed) {
        let remaining = actor.speed * dt
        let guard = 0
        while (remaining > 1e-9 && guard < 64) {
          guard += 1
          if (!actor.moving) {
            if (actor.nextDir && canMove(actor.tileX, actor.tileY, actor.nextDir, doorAllowed)) {
              actor.dir = actor.nextDir
              actor.moving = true
            } else if (canMove(actor.tileX, actor.tileY, actor.dir, doorAllowed)) {
              actor.moving = true
            } else {
              break
            }
          }
          const step = Math.min(remaining, 1 - actor.progress)
          actor.progress += step
          remaining -= step
          if (actor.progress >= 1 - 1e-9) {
            const vector = DIRS[actor.dir]
            actor.tileX = wrapX(actor.tileX + vector.x)
            actor.tileY += vector.y
            actor.progress = 0
            actor.moving = false
            onArrive(actor)
          }
        }
      }

      function die() {
        S.status = 'dying'
        S.deathT = 0
        S.frightened = 0
        S.ghostCombo = 0
        emit('death')
        writeHighScore(S.highScore)
      }

      function afterDeath() {
        S.lives -= 1
        if (S.lives <= 0) {
          S.status = 'gameOver'
          S.lives = 0
          emit('gameover')
          writeHighScore(S.highScore)
          return
        }
        placeActors()
        resetMode()
        S.status = 'ready'
        S.timer = 1.2
      }

      function checkCollisions() {
        const pacmanPos = actorPos(S.pacman)
        for (const ghost of S.ghosts) {
          if (ghost.state === 'eaten' || ghost.state === 'house') continue
          const ghostPos = actorPos(ghost)
          let dx = pacmanPos.x - ghostPos.x
          if (dx > VIEW_W / 2) dx -= VIEW_W
          else if (dx < -VIEW_W / 2) dx += VIEW_W
          const dy = pacmanPos.y - ghostPos.y
          if (dx * dx + dy * dy > (TILE * 0.62) * (TILE * 0.62)) continue
          if (ghost.state === 'frightened') {
            addScore(200 * Math.pow(2, S.ghostCombo))
            S.ghostCombo = Math.min(S.ghostCombo + 1, 3)
            ghost.state = 'eaten'
            ghost.moving = true
            emit('ghost')
            continue
          }
          if (ghost.state === 'chase' || ghost.state === 'leaving') {
            die()
            return
          }
        }
      }

      function updateMode(dt) {
        const mode = MODES[S.modeIndex]
        if (!Number.isFinite(mode[1])) return
        S.modeTimer -= dt
        if (S.modeTimer > 0) return
        S.modeIndex = Math.min(S.modeIndex + 1, MODES.length - 1)
        S.modeTimer = MODES[S.modeIndex][1]
        for (const ghost of S.ghosts) {
          if (ghost.state === 'chase' || ghost.state === 'frightened') {
            reverseActor(ghost, false)
          }
        }
      }

      function update(dt) {
        if (S.status === 'idle' || S.status === 'paused' || S.status === 'gameOver') return
        const step = Math.min(Math.max(dt, 0), 0.05)
        S.elapsed += step
        if (S.status === 'dying') {
          S.deathT += step
          if (S.deathT >= 1.5) afterDeath()
          return
        }
        if (S.status === 'levelClear') {
          S.timer -= step
          if (S.timer <= 0) {
            S.level += 1
            initBoard()
            S.status = 'ready'
            S.timer = 1.2
          }
          return
        }
        if (S.status === 'ready') {
          S.timer -= step
          if (S.timer <= 0) S.status = 'playing'
          return
        }
        if (S.status !== 'playing') return

        updateMode(step)

        if (S.frightened > 0) {
          S.frightened -= step
          if (S.frightened <= 0) {
            S.frightened = 0
            for (const ghost of S.ghosts) {
              if (ghost.state === 'frightened') ghost.state = 'chase'
            }
          }
        }

        for (const ghost of S.ghosts) {
          if (ghost.state === 'house') {
            ghost.releaseTimer -= step
            if (ghost.releaseTimer <= 0) {
              ghost.state = 'leaving'
              ghost.moving = false
            }
          }
        }

        S.pacman.speed = pacSpeed()
        for (const ghost of S.ghosts) ghost.speed = ghostSpeed(ghost)

        advance(S.pacman, step, onPacArrive, false)
        for (const ghost of S.ghosts) {
          if (ghost.state === 'house') continue
          if (ghost.state === 'leaving' && !ghost.moving) chooseLeavingDir(ghost)
          advance(ghost, step, onGhostArrive, ghost.state === 'eaten' || ghost.state === 'leaving')
        }

        checkCollisions()
        if (S.pellets <= 0 && S.status === 'playing') {
          S.status = 'levelClear'
          S.timer = 1.8
          S.frightened = 0
          emit('level')
          writeHighScore(S.highScore)
        }
      }

      function setDirection(dir) {
        const pacman = S.pacman
        if (!pacman || !DIRS[dir]) return
        pacman.nextDir = dir
        if (S.status !== 'playing' && S.status !== 'ready') return
        if (dir === OPPOSITE[pacman.dir] && pacman.moving && pacman.progress > 1e-6) {
          const vector = DIRS[pacman.dir]
          pacman.tileX = wrapX(pacman.tileX + vector.x)
          pacman.tileY += vector.y
          pacman.progress = 1 - pacman.progress
          pacman.dir = dir
          pacman.nextDir = dir
          pacman.moving = true
          return
        }
        if (pacman.progress < 1e-6 && canMove(pacman.tileX, pacman.tileY, dir, false)) {
          pacman.dir = dir
          pacman.nextDir = dir
          pacman.moving = true
        }
      }

      function start() {
        S.score = 0
        S.lives = 3
        S.level = 1
        S.extraAwarded = false
        S.newHigh = false
        S.deathT = 0
        initBoard()
        S.status = 'ready'
        S.timer = 1.2
        emit('start')
      }

      function restart() {
        start()
      }

      function pause() {
        if (S.status === 'playing' || S.status === 'ready') {
          S.resumeStatus = S.status
          S.status = 'paused'
          writeHighScore(S.highScore)
        }
      }

      function flush() {
        writeHighScore(S.highScore)
      }

      function resume() {
        if (S.status !== 'paused') return
        S.status = S.resumeStatus === 'ready' ? 'ready' : 'playing'
      }

      function togglePause() {
        if (S.status === 'paused') resume()
        else pause()
      }

      function startOrResume() {
        if (S.status === 'idle' || S.status === 'gameOver') start()
        else if (S.status === 'paused') resume()
      }

      function drainSounds() {
        const events = S.sounds
        S.sounds = []
        return events
      }

      function snapshot() {
        return {
          status: S.status,
          score: S.score,
          high: S.highScore,
          lives: S.lives,
          level: S.level,
          newHigh: S.newHigh,
          power: S.frightened > 0,
        }
      }

      // ---- drawing ----

      function isWallForDraw(x, y) {
        if (y < 0 || y >= ROWS) return false
        return MAZE[y][wrapX(x)] === '#'
      }

      function paintWalls(ctx) {
        const inset = 1.5
        for (let y = 0; y < ROWS; y += 1) {
          for (let x = 0; x < COLS; x += 1) {
            if (MAZE[y][x] !== '#') continue
            ctx.fillStyle = COLORS.wallFill
            ctx.fillRect(x * TILE, y * TILE, TILE, TILE)
          }
        }
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        const strokeEdges = () => {
          ctx.beginPath()
          for (let y = 0; y < ROWS; y += 1) {
            for (let x = 0; x < COLS; x += 1) {
              if (MAZE[y][x] !== '#') continue
              const left = x * TILE
              const top = y * TILE
              const right = left + TILE
              const bottom = top + TILE
              if (!isWallForDraw(x, y - 1)) {
                ctx.moveTo(left + inset, top + inset)
                ctx.lineTo(right - inset, top + inset)
              }
              if (!isWallForDraw(x, y + 1)) {
                ctx.moveTo(left + inset, bottom - inset)
                ctx.lineTo(right - inset, bottom - inset)
              }
              if (!isWallForDraw(x - 1, y)) {
                ctx.moveTo(left + inset, top + inset)
                ctx.lineTo(left + inset, bottom - inset)
              }
              if (!isWallForDraw(x + 1, y)) {
                ctx.moveTo(right - inset, top + inset)
                ctx.lineTo(right - inset, bottom - inset)
              }
            }
          }
          ctx.stroke()
        }
        ctx.strokeStyle = COLORS.wallGlow
        ctx.lineWidth = 6
        strokeEdges()
        ctx.strokeStyle = COLORS.wallEdge
        ctx.lineWidth = 2.1
        strokeEdges()
        ctx.strokeStyle = COLORS.door
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(13 * TILE + 3, 12.5 * TILE)
        ctx.lineTo(15 * TILE - 3, 12.5 * TILE)
        ctx.stroke()
      }

      function ensureWallCache(scale) {
        if (typeof document === 'undefined') return
        if (S.wallCache && Math.abs(S.wallCacheScale - scale) < 1e-3) return
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(VIEW_W * scale))
        canvas.height = Math.max(1, Math.round(VIEW_H * scale))
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
        paintWalls(ctx)
        S.wallCache = canvas
        S.wallCacheScale = scale
      }

      function drawDots(ctx) {
        for (let y = 0; y < ROWS; y += 1) {
          for (let x = 0; x < COLS; x += 1) {
            const cell = S.dots[y][x]
            if (cell === '.') {
              ctx.beginPath()
              ctx.arc((x + 0.5) * TILE, (y + 0.5) * TILE, 1.6, 0, Math.PI * 2)
              ctx.fillStyle = COLORS.dot
              ctx.fill()
            } else if (cell === 'o') {
              const cx = (x + 0.5) * TILE
              const cy = (y + 0.5) * TILE
              const pulse = 0.78 + 0.22 * Math.sin(S.elapsed * 6 + (x + y) * 0.6)
              ctx.beginPath()
              ctx.arc(cx, cy, 7.2 * pulse, 0, Math.PI * 2)
              ctx.fillStyle = 'rgba(255,209,102,.18)'
              ctx.fill()
              ctx.beginPath()
              ctx.arc(cx, cy, 3.9 * pulse, 0, Math.PI * 2)
              ctx.fillStyle = COLORS.pellet
              ctx.fill()
            }
          }
        }
      }

      function drawWrapped(ctx, x, paint) {
        paint(x)
        if (x < TILE * 1.5) paint(x + VIEW_W)
        else if (x > VIEW_W - TILE * 1.5) paint(x - VIEW_W)
      }

      function drawGhostBody(ctx, x, y, radius, color) {
        ctx.beginPath()
        ctx.arc(x, y - TILE * 0.06, radius, Math.PI, 0)
        ctx.lineTo(x + radius, y + TILE * 0.38)
        ctx.lineTo(x + radius * 0.66, y + TILE * 0.2)
        ctx.lineTo(x + radius * 0.33, y + TILE * 0.38)
        ctx.lineTo(x, y + TILE * 0.2)
        ctx.lineTo(x - radius * 0.33, y + TILE * 0.38)
        ctx.lineTo(x - radius * 0.66, y + TILE * 0.2)
        ctx.lineTo(x - radius, y + TILE * 0.38)
        ctx.closePath()
        ctx.fillStyle = color
        ctx.fill()
      }

      function drawEyes(ctx, ghost, x, y) {
        const vector = DIRS[ghost.dir]
        for (const side of [-1, 1]) {
          const cx = x + side * 3.1
          const cy = y - 2
          ctx.beginPath()
          ctx.arc(cx, cy, 2.4, 0, Math.PI * 2)
          ctx.fillStyle = COLORS.ghostEyes
          ctx.fill()
          ctx.beginPath()
          ctx.arc(cx + vector.x * 0.9, cy + vector.y * 0.9, 1.2, 0, Math.PI * 2)
          ctx.fillStyle = COLORS.ghostPupil
          ctx.fill()
        }
      }

      function drawFrightenedFace(ctx, x, y) {
        ctx.fillStyle = COLORS.ghostEyes
        for (const side of [-1, 1]) {
          ctx.beginPath()
          ctx.arc(x + side * 2.6, y - 2, 1.3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.strokeStyle = COLORS.ghostEyes
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(x - 4, y + 2.4)
        ctx.lineTo(x - 2, y + 3.8)
        ctx.lineTo(x, y + 2.4)
        ctx.lineTo(x + 2, y + 3.8)
        ctx.lineTo(x + 4, y + 2.4)
        ctx.stroke()
      }

      function drawGhosts(ctx) {
        for (const ghost of S.ghosts) {
          const position = actorPos(ghost)
          const bob = ghost.state === 'house' ? Math.sin(S.elapsed * 4 + ghost.phase) * 1.5 : 0
          const paint = (x) => {
            const y = position.y + bob
            if (ghost.state === 'eaten') {
              drawEyes(ctx, ghost, x, y)
              return
            }
            const frightened = ghost.state === 'frightened'
            const flashing = frightened && S.frightened < 2.2 && Math.floor(S.elapsed * 8) % 2 === 0
            drawGhostBody(ctx, x, y, TILE * 0.44, frightened
              ? (flashing ? COLORS.frightenedFlash : COLORS.frightened)
              : ghost.color)
            if (frightened) drawFrightenedFace(ctx, x, y)
            else drawEyes(ctx, ghost, x, y)
          }
          drawWrapped(ctx, position.x, paint)
        }
      }

      function drawPacman(ctx) {
        const pacman = S.pacman
        if (!pacman) return
        const position = actorPos(pacman)
        const vector = DIRS[pacman.dir]
        const angle = Math.atan2(vector.y, vector.x)
        let mouth = 0.12 + 0.4 * Math.abs(Math.sin(S.elapsed * 9))
        let alpha = 1
        if (S.status === 'dying') {
          const progress = Math.min(1, S.deathT / 1.3)
          mouth = 0.12 + progress * (Math.PI - 0.12)
          if (progress > 0.9) alpha = Math.max(0, 1 - (progress - 0.9) / 0.1)
        }
        const radius = TILE * 0.46
        const paint = (x) => {
          ctx.save()
          ctx.globalAlpha = alpha
          ctx.translate(x, position.y)
          ctx.rotate(angle)
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.arc(0, 0, radius, mouth, Math.PI * 2 - mouth)
          ctx.closePath()
          ctx.fillStyle = COLORS.pac
          ctx.fill()
          ctx.beginPath()
          ctx.arc(radius * 0.16, -radius * 0.55, radius * 0.16, 0, Math.PI * 2)
          ctx.fillStyle = COLORS.pacEye
          ctx.fill()
          ctx.restore()
        }
        drawWrapped(ctx, position.x, paint)
      }

      function draw(ctx, scale) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
        ctx.clearRect(0, 0, VIEW_W, VIEW_H)
        ctx.fillStyle = COLORS.bg
        ctx.fillRect(0, 0, VIEW_W, VIEW_H)
        ensureWallCache(scale)
        if (S.wallCache) ctx.drawImage(S.wallCache, 0, 0, VIEW_W, VIEW_H)
        else paintWalls(ctx)
        drawDots(ctx)
        drawGhosts(ctx)
        drawPacman(ctx)
      }

      S.houseDist = buildHouseDistance()
      initBoard()

      const api = {
        update, draw, start, restart, pause, resume, togglePause, startOrResume,
        setDirection, snapshot, flush, drainSounds,
      }
      if (typeof globalThis !== 'undefined' && globalThis.__DSH_PACMAN_TEST__) {
        api.__state = S
      }
      return api
    }

    /** Filled arcade glyph for the HUD's remaining lives. */
    function PacGlyph({ size }) {
      const edge = typeof size === 'number' ? size : 14
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 36 36',
        'aria-hidden': 'true', focusable: 'false', style: { display: 'block' },
      },
      h('path', {
        d: 'M18 18L28 13.5A11 11 0 1 1 28 22.5L18 18Z',
        fill: '#ffd83d',
        stroke: 'currentColor',
        strokeWidth: 1.2,
        strokeLinejoin: 'round',
      }),
      h('circle', { cx: 21.4, cy: 13.4, r: 1.6, fill: 'currentColor' }))
    }

    /**
     * The sidebar's decorative glyph: a Pac-Man outline stroked in the host's
     * inherited color so it matches the remaining navigation glyphs.
     */
    function PacmanNavIcon({ size }) {
      const edge = typeof size === 'number' ? size : 18
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 36 36', fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': 'true', focusable: 'false', style: { display: 'block' },
      },
      h('path', {
        d: 'M18 18L28 13.5A11 11 0 1 1 28 22.5L18 18Z',
        stroke: 'currentColor',
        strokeWidth: 2.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }),
      h('circle', { cx: 21.8, cy: 13.2, r: 1.6, fill: 'currentColor' }))
    }

    /** Speaker glyph for the sound toggle. */
    function SoundIcon({ muted }) {
      return h('svg', {
        width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        'aria-hidden': 'true', focusable: 'false', style: { display: 'block' },
      },
      h('path', {
        d: 'M2.5 6.2h2.1L8 3.6v8.8L4.6 9.8H2.5V6.2Z',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinejoin: 'round',
      }),
      muted
        ? h('path', {
          d: 'M10.6 6.1l3.1 3.8M13.7 6.1l-3.1 3.8',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
        })
        : h('g', { stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' },
          h('path', { d: 'M10.4 6.1a2.9 2.9 0 0 1 0 3.8' }),
          h('path', { d: 'M12.2 4.5a5.2 5.2 0 0 1 0 7' })))
    }

    function formatScore(value) {
      return String(Math.max(0, Math.floor(value))).padStart(6, '0')
    }

    function sameHud(a, b) {
      return a.status === b.status && a.score === b.score && a.high === b.high
        && a.lives === b.lives && a.level === b.level && a.newHigh === b.newHigh
        && a.power === b.power
    }

    /** The central-column game panel. */
    function PacmanPage({ t, game, sound }) {
      const pageRef = useRef(null)
      const canvasRef = useRef(null)
      const scaleRef = useRef(1)
      const [hud, setHud] = useState(() => game.snapshot())
      const [muted, setMuted] = useState(() => (sound ? !sound.isEnabled() : true))

      useEffect(() => {
        const node = pageRef.current
        if (node && typeof node.focus === 'function') node.focus({ preventScroll: true })
      }, [])

      useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return undefined
        const ctx = canvas.getContext('2d')
        if (!ctx) return undefined
        let frameId = 0
        let stopped = false
        let last = performance.now()

        const resize = () => {
          const cssWidth = canvas.clientWidth || VIEW_W
          const dpr = Math.min(typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1, 2.5)
          const width = Math.max(1, Math.round(cssWidth * dpr))
          const height = Math.max(1, Math.round(width * (VIEW_H / VIEW_W)))
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width
            canvas.height = height
          }
          scaleRef.current = width / VIEW_W
        }
        resize()
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
        if (observer) observer.observe(canvas)

        const frame = (now) => {
          if (stopped) return
          const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
          last = now
          game.update(dt)
          if (sound) {
            try {
              for (const event of game.drainSounds()) sound.play(event)
            } catch (_error) {
              // Audio must never stop the game loop.
            }
          }
          game.draw(ctx, scaleRef.current)
          const next = game.snapshot()
          setHud(previous => (sameHud(previous, next) ? previous : next))
          frameId = requestAnimationFrame(frame)
        }
        frameId = requestAnimationFrame(frame)
        return () => {
          stopped = true
          cancelAnimationFrame(frameId)
          if (observer) observer.disconnect()
          game.pause()
          game.drainSounds()
          if (sound) sound.release()
        }
      }, [game])

      useEffect(() => {
        const onKey = (event) => {
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
          const target = event.target
          const root = pageRef.current
          const inside = !!(root && target && typeof target.nodeType === 'number' && root.contains(target))
          const onDocument = !target || target === document.body || target === document.documentElement
          // Leave host controls (sidebar rows, menus, dialogs) their own arrow keys.
          if (!inside && !onDocument) return
          if (target && (target.isContentEditable
            || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
            return
          }
          if (sound) sound.unlock()
          const key = event.key
          const direction = {
            ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
            w: 'up', s: 'down', a: 'left', d: 'right',
            W: 'up', S: 'down', A: 'left', D: 'right',
          }[key]
          if (direction) {
            event.preventDefault()
            game.setDirection(direction)
            return
          }
          if (key === 'p' || key === 'P') {
            event.preventDefault()
            game.togglePause()
            return
          }
          if (key === 'Enter') {
            // Leave native button activation alone when a control has focus.
            if (target && target.closest && target.closest('button, a, [role="button"]')) return
            event.preventDefault()
            game.startOrResume()
          }
        }
        const onWindowBlur = () => {
          game.pause()
          if (sound) sound.release()
        }
        const onVisibility = () => {
          if (document.visibilityState === 'hidden') {
            game.pause()
            if (sound) sound.release()
          }
        }
        const onPageHide = () => game.flush()
        window.addEventListener('keydown', onKey)
        window.addEventListener('blur', onWindowBlur)
        window.addEventListener('pagehide', onPageHide)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          window.removeEventListener('keydown', onKey)
          window.removeEventListener('blur', onWindowBlur)
          window.removeEventListener('pagehide', onPageHide)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [game])

      const press = (action) => () => {
        if (sound) sound.unlock()
        action()
      }

      const toggleSound = () => {
        const next = !muted
        setMuted(next)
        if (sound) sound.setEnabled(!next)
      }

      const status = hud.status
      const paused = status === 'paused'
      const canPause = status === 'playing' || status === 'ready' || paused

      const stat = (label, value) => h('div', { className: 'dsh-pacman-stat' },
        h('span', { className: 'dsh-pacman-stat-label' }, label),
        h('span', { className: 'dsh-pacman-stat-value' }, value))

      let overlay = null
      if (status === 'idle') {
        overlay = h('div', {
          className: 'dsh-pacman-overlay', 'data-dim': 'true',
        },
        h('p', { className: 'dsh-pacman-overlay-title', role: 'status', 'aria-live': 'polite' }, t('title')),
        h('p', { className: 'dsh-pacman-overlay-text' }, t('pressStart')),
        h('button', {
          type: 'button', className: 'dsh-pacman-start', onClick: press(() => game.startOrResume()),
        }, t('start')))
      } else if (status === 'ready') {
        overlay = h('div', {
          className: 'dsh-pacman-overlay', 'data-dim': 'false',
        }, h('p', { className: 'dsh-pacman-overlay-title', role: 'status', 'aria-live': 'polite' }, t('ready')))
      } else if (status === 'paused') {
        overlay = h('div', {
          className: 'dsh-pacman-overlay', 'data-dim': 'true',
        },
        h('p', { className: 'dsh-pacman-overlay-title', role: 'status', 'aria-live': 'polite' }, t('paused')),
        h('p', { className: 'dsh-pacman-overlay-text' }, t('pausedHint')),
        h('button', {
          type: 'button', className: 'dsh-pacman-start', onClick: press(() => game.togglePause()),
        }, t('resume')))
      } else if (status === 'gameOver') {
        overlay = h('div', {
          className: 'dsh-pacman-overlay', 'data-dim': 'true',
        },
        h('p', { className: 'dsh-pacman-overlay-title', role: 'status', 'aria-live': 'polite' }, t('gameOver')),
        h('p', { className: 'dsh-pacman-overlay-score', role: 'status', 'aria-live': 'polite' },
          t('finalScore', { score: formatScore(hud.score) })),
        hud.newHigh ? h('p', { className: 'dsh-pacman-overlay-text' }, t('newHigh')) : null,
        h('button', {
          type: 'button', className: 'dsh-pacman-start', onClick: press(() => game.startOrResume()),
        }, t('playAgain')))
      } else if (status === 'levelClear') {
        overlay = h('div', {
          className: 'dsh-pacman-overlay', 'data-dim': 'false',
        }, h('p', { className: 'dsh-pacman-overlay-title', role: 'status', 'aria-live': 'polite' }, t('levelClear', { level: hud.level })))
      }

      return h('section', {
        ref: pageRef,
        tabIndex: -1,
        className: 'dsh-pacman-page',
        'aria-label': t('title'),
        'data-testid': 'pacman-page',
        onBlur: (event) => {
          const next = event.relatedTarget
          if (!next) return
          if (pageRef.current && pageRef.current.contains(next)) return
          game.pause()
          if (sound) sound.release()
        },
        onPointerDown: (event) => {
          const element = event.target
          if (element && element.closest
            && element.closest('button, a, input, textarea, select, [role="button"]')) return
          if (sound) sound.unlock()
          const node = pageRef.current
          if (node && document.activeElement !== node) node.focus({ preventScroll: true })
        },
      },
      h('style', null, STYLES),
      h('div', { className: 'dsh-pacman-scroll' },
        h('div', { className: 'dsh-pacman-stage' },
          h('div', { className: 'dsh-pacman-column' },
            h('header', { className: 'dsh-pacman-head' },
              h('div', { className: 'dsh-pacman-titles' },
                h('h1', { className: 'dsh-pacman-title' }, t('title')),
                h('p', { className: 'dsh-pacman-subtitle' }, t('subtitle'))),
              h('div', { className: 'dsh-pacman-actions' },
                sound && sound.supported ? h('button', {
                  type: 'button',
                  className: 'dsh-pacman-action dsh-pacman-sound',
                  onClick: toggleSound,
                  'aria-label': muted ? t('unmute') : t('mute'),
                  title: muted ? t('unmute') : t('mute'),
                }, h(SoundIcon, { muted })) : null,
                h('button', {
                  type: 'button',
                  className: 'dsh-pacman-action',
                  onClick: press(() => game.togglePause()),
                  disabled: !canPause,
                }, paused ? t('resume') : t('pause')),
                h('button', {
                  type: 'button',
                  className: 'dsh-pacman-action',
                  onClick: press(() => game.restart()),
                }, t('restart')))),
            h('div', { className: 'dsh-pacman-hud' },
              stat(t('score'), formatScore(hud.score)),
              stat(t('high'), formatScore(hud.high)),
              stat(t('level'), String(hud.level)),
              h('div', { className: 'dsh-pacman-stat' },
                h('span', { className: 'dsh-pacman-stat-label' }, t('lives')),
                h('span', {
                  className: 'dsh-pacman-lives',
                  role: 'img',
                  'aria-label': t('livesCount', { count: hud.lives }),
                }, Array.from({ length: Math.min(5, Math.max(0, hud.lives)) }, (_unused, index) => (
                  h(PacGlyph, { key: index, size: 14 })
                )))),
              hud.newHigh ? h('span', { className: 'dsh-pacman-record' }, t('newHigh')) : null),
            h('div', { className: 'dsh-pacman-screen' },
              h('canvas', {
                ref: canvasRef,
                width: VIEW_W,
                height: VIEW_H,
                className: 'dsh-pacman-canvas',
                role: 'img',
                'aria-label': t('boardLabel'),
              }),
              overlay),
            h('p', { className: 'dsh-pacman-hint' }, t('hint'))))))
    }

    /**
     * Register the dictionaries, the central panel, and its sidebar entry.
     * @param ctx - Client context carrying the slot and locale services.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'dsh-pacman: dictionaries')
      const t = ctx.locale.bind(NS)
      const game = createGame()
      const sound = createSound()
      ctx.effect(() => () => sound.dispose(), 'dsh-pacman: audio')

      function PacmanPanel(props) {
        return h(PacmanPage, { t: props && props.t ? props.t : t, game, sound })
      }

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, PacmanPanel))

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 25,
        locale: NS,
        label: () => t('panel'),
      }, PacmanNavIcon))
    }

    const plugin = { name: 'dsh-pacman', inject: ['slots', 'locale'], apply }
    if (typeof globalThis !== 'undefined' && globalThis.__DSH_PACMAN_TEST__) {
      globalThis.__DSH_PACMAN_TEST__.createGame = createGame
      globalThis.__DSH_PACMAN_TEST__.MAZE = MAZE
      globalThis.__DSH_PACMAN_TEST__.DIRS = DIRS
      globalThis.__DSH_PACMAN_TEST__.TILE = TILE
      globalThis.__DSH_PACMAN_TEST__.COLS = COLS
      globalThis.__DSH_PACMAN_TEST__.ROWS = ROWS
      globalThis.__DSH_PACMAN_TEST__.createSound = createSound
      globalThis.__DSH_PACMAN_TEST__.SOUND_KEY = SOUND_KEY
    }
    return plugin
  },
})

/* Standalone browser port of the Pac-Man sidebar plugin.
 * The board, movement, ghost AI, sound synth and canvas painting are adapted
 * from @local/dsh-pacman/client.js; the DSH/React shell is replaced by DOM UI. */
(function () {
  'use strict';

  const COLS = 28;
  const ROWS = 31;
  const TILE = 16;
  const VIEW_W = COLS * TILE;
  const VIEW_H = ROWS * TILE;
  const STORAGE_KEY = 'pacman.highscore.v1';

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


  // -----------------------------------------------------------------------
  // Standalone UI
  // -----------------------------------------------------------------------
  const game = createGame();
  const sound = createSound();

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayText = document.getElementById('overlay-text');
  const overlayAction = document.getElementById('overlay-action');
  const scoreEl = document.getElementById('score');
  const highEl = document.getElementById('high');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const muteButton = document.getElementById('mute');
  const pauseButton = document.getElementById('pause');
  const restartButton = document.getElementById('restart');
  const statusEl = document.getElementById('status');
  const boardWrap = document.querySelector('.board-wrap');

  let dpr = 1;
  let last = 0;
  let uiTimer = 0;
  let swipe = null;

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW_W * dpr);
    canvas.height = Math.round(VIEW_H * dpr);
    game.draw(ctx, dpr);
  }

  function drawLives(count) {
    livesEl.innerHTML = '';
    const max = Math.min(5, Math.max(0, count));
    for (let i = 0; i < max; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'life';
      livesEl.appendChild(dot);
    }
    if (count > 5) livesEl.appendChild(document.createTextNode('+' + (count - 5)));
  }

  function syncSoundButton() {
    const on = sound.isEnabled();
    muteButton.textContent = on ? 'SOUND ON' : 'MUTED';
    muteButton.setAttribute('aria-pressed', String(!on));
    muteButton.title = on ? 'Mute sound' : 'Unmute sound';
  }

  function setOverlay(status, snap) {
    overlay.className = 'overlay';
    overlayAction.hidden = true;
    overlayTitle.textContent = '';
    overlayText.textContent = '';
    if (status === 'idle') {
      overlay.classList.add('show');
      overlayTitle.textContent = 'PAC-MAN';
      overlayText.textContent = 'Eat every dot. Dodge four ghosts. Power pellets turn the tables.';
      overlayAction.hidden = false;
      overlayAction.textContent = 'START GAME';
      overlayAction.dataset.action = 'start';
      statusEl.textContent = 'PRESS ENTER / TAP START';
    } else if (status === 'ready') {
      overlay.classList.add('show', 'ready');
      overlayTitle.textContent = 'READY!';
      overlayText.textContent = 'Level ' + snap.level;
      statusEl.textContent = 'GET READY';
    } else if (status === 'paused') {
      overlay.classList.add('show');
      overlayTitle.textContent = 'PAUSED';
      overlayText.textContent = 'Score ' + snap.score;
      overlayAction.hidden = false;
      overlayAction.textContent = 'RESUME';
      overlayAction.dataset.action = 'resume';
      statusEl.textContent = 'PAUSED';
    } else if (status === 'gameOver') {
      overlay.classList.add('show');
      overlayTitle.textContent = 'GAME OVER';
      overlayText.textContent = 'Final score ' + snap.score + (snap.newHigh ? '  ·  NEW HIGH SCORE' : '');
      overlayAction.hidden = false;
      overlayAction.textContent = 'PLAY AGAIN';
      overlayAction.dataset.action = 'start';
      statusEl.textContent = 'GAME OVER';
    } else if (status === 'levelClear') {
      overlay.classList.add('show', 'ready');
      overlayTitle.textContent = 'LEVEL CLEAR';
      overlayText.textContent = 'Level ' + snap.level + ' cleared';
      statusEl.textContent = 'NEXT LEVEL';
    } else if (status === 'dying') {
      overlay.classList.add('show', 'fade');
      statusEl.textContent = 'OUCH';
    } else {
      statusEl.textContent = snap.power ? 'POWER PELLET ACTIVE' : 'CHOMP';
    }
  }

  function updateUi() {
    const snap = game.snapshot();
    scoreEl.textContent = String(snap.score).padStart(6, '0');
    highEl.textContent = String(snap.high).padStart(6, '0');
    levelEl.textContent = String(snap.level).padStart(2, '0');
    drawLives(snap.lives);
    pauseButton.textContent = snap.status === 'paused' ? 'RESUME' : 'PAUSE';
    setOverlay(snap.status, snap);
  }

  function startOrResume() {
    sound.unlock();
    if (game.snapshot().status === 'idle' || game.snapshot().status === 'gameOver') game.start();
    else if (game.snapshot().status === 'paused') game.resume();
    updateUi();
  }

  function handleAction(action) {
    if (action === 'start') { sound.unlock(); game.start(); }
    else if (action === 'resume') { sound.unlock(); game.resume(); }
    updateUi();
  }

  overlayAction.addEventListener('click', () => handleAction(overlayAction.dataset.action));

  muteButton.addEventListener('click', () => {
    sound.setEnabled(!sound.isEnabled());
    if (sound.isEnabled()) sound.unlock();
    syncSoundButton();
  });

  pauseButton.addEventListener('click', () => {
    game.togglePause();
    updateUi();
  });

  restartButton.addEventListener('click', () => {
    sound.unlock();
    game.restart();
    updateUi();
  });

  document.addEventListener('keydown', (event) => {
    const key = (event.key || '').toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'enter'].includes(key)) event.preventDefault();
    if (key === 'arrowup' || key === 'w') game.setDirection('up');
    else if (key === 'arrowdown' || key === 's') game.setDirection('down');
    else if (key === 'arrowleft' || key === 'a') game.setDirection('left');
    else if (key === 'arrowright' || key === 'd') game.setDirection('right');
    else if (key === 'p' || key === 'escape') { game.togglePause(); updateUi(); }
    else if (key === 'm') { sound.setEnabled(!sound.isEnabled()); if (sound.isEnabled()) sound.unlock(); syncSoundButton(); }
    else if (key === 'enter' || key === ' ') {
      const status = game.snapshot().status;
      if (status === 'idle' || status === 'gameOver') { startOrResume(); }
      else if (status === 'paused') { game.resume(); updateUi(); }
    }
    if (['arrowup','w','arrowdown','s','arrowleft','a','arrowright','d','enter',' '].includes(key)) {
      sound.unlock();
      updateUi();
    }
  }, { passive: false });

  document.querySelectorAll('[data-dir]').forEach((button) => {
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      sound.unlock();
      game.setDirection(button.dataset.dir);
      button.classList.add('pressed');
    });
    const release = () => button.classList.remove('pressed');
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('pointerleave', release);
  });

  canvas.addEventListener('pointerdown', (event) => {
    sound.unlock();
    swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!swipe || swipe.id !== event.pointerId) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) game.setDirection(dx > 0 ? 'right' : 'left');
    else game.setDirection(dy > 0 ? 'down' : 'up');
    updateUi();
  });
  canvas.addEventListener('pointercancel', () => { swipe = null; });

  window.addEventListener('resize', resize);
  window.addEventListener('blur', () => { game.pause(); updateUi(); });

  resize();
  syncSoundButton();
  updateUi();

  function frame(now) {
    requestAnimationFrame(frame);
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    game.draw(ctx, dpr);
    for (const cue of game.drainSounds()) sound.play(cue);
    uiTimer += dt;
    if (uiTimer >= 0.1) {
      uiTimer = 0;
      updateUi();
    }
  }
  requestAnimationFrame(frame);
})();

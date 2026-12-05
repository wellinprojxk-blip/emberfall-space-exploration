// Rules and state: the ship's fuel and hull, the nova clock, scanning, docking, contracts,
// asteroid impacts, solar flares, the Jump Gate, and the win and loss endings. Drawing lives
// in render.js; this file never touches the canvas.
import { ASTEROID_FIELDS, CONTRACTS, GATE, GATE_REQUIRED, ICE_WORLDS, MAP, NOVA_SECONDS, SHIP, makeWorlds } from './worlds.js';

/** A small deterministic generator, so a seed always builds the same rock field. */
function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh mission. */
export function createGame(seed = 7) {
  const state = {
    seed,
    time: 0,
    timeLeft: NOVA_SECONDS,
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    data: 0,
    credits: 0,
    crews: 0,
    relics: 0,
    charted: 0,
    streak: 0,
    bestStreak: 0,
    worlds: makeWorlds(),
    contracts: CONTRACTS.map((c) => ({ ...c, taken: false, done: false })),
    ship: {
      x: 700,
      y: 520,
      vx: 0,
      vy: 0,
      angle: -2.2,
      thrusting: false,
      boosting: false,
    },
    trail: [],
    scanning: null,
    card: null,
    log: [],
    asteroids: [],
    flare: { next: 0, activeUntil: 0, warned: false, active: false, flashUntil: 0, hit: false },
    shortcut: false,
    fuelEmpty: 0,
    gateNotice: 0,
    invulnerable: 0,
    shake: 0,
    toast: null,
    screen: 'play',
    result: null,
    reason: '',
  };
  buildAsteroids(state);
  addLog(state, 'Mission start — the star at the reach centre is failing.', 'info', 0);
  addLog(state, 'Chart 8 worlds, then reach the Jump Gate before the nova.', 'info', 0);
  return state;
}

/** Rebuild the mission in place (a restart keeps the same seed and rock field). */
export function resetGame(state) {
  const seed = state.seed;
  const fresh = createGame(seed);
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh);
  return state;
}

function buildAsteroids(state) {
  const random = createRandom(state.seed * 7919 + 13);
  const rocks = [];
  for (const field of ASTEROID_FIELDS) {
    for (let i = 0; i < field.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * field.spread;
      const radius = 4 + random() * field.size;
      rocks.push({
        x: Math.min(MAP.right - 10, Math.max(MAP.left + 10, field.x + Math.cos(angle) * distance)),
        y: Math.min(MAP.bottom - 10, Math.max(MAP.top + 10, field.y + Math.sin(angle) * distance)),
        vx: (random() - 0.5) * 9,
        vy: (random() - 0.5) * 9,
        r: radius,
        angle: random() * Math.PI * 2,
        spin: (random() - 0.5) * 0.5,
        sides: 5 + Math.floor(random() * 4),
        jag: 0.7 + random() * 0.45,
      });
    }
  }
  state.asteroids = rocks;
}

/** Milliseconds-as-mm:ss from a mission time in seconds. */
export function clockText(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Add a timestamped line to the mission log (newest first, the panel keeps nine). */
export function addLog(state, text, tone = 'info', at = state.time) {
  state.log.unshift({ t: at, text, tone });
  if (state.log.length > 9) state.log.length = 9;
}

/** A short-lived banner near the top of the map. */
export function toast(state, text, seconds = 3) {
  state.toast = { text, until: state.time + seconds, born: state.time };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The closest world to the ship, with its distance. */
export function nearestWorld(state, filter = () => true) {
  let best = null;
  let bestDist = Infinity;
  for (const world of state.worlds) {
    if (!filter(world)) continue;
    const d = distance(world, state.ship);
    if (d < bestDist) {
      best = world;
      bestDist = d;
    }
  }
  return best === null ? null : { world: best, distance: bestDist };
}

/** Within scan range, whatever it is. */
function inScanRange(state, world) {
  return world !== null && distance(world, state.ship) < world.radius + 78;
}

/** Within docking range. */
export function inDockRange(state, world) {
  return world !== null && distance(world, state.ship) < world.radius + 62;
}

/** The world the SCAN button would chart, or null. */
export function scanTarget(state) {
  const near = nearestWorld(state, (w) => !w.charted);
  return near !== null && inScanRange(state, near.world) ? near.world : null;
}

/** The world the DOCK button would enter, or null: Meridian or a stranded crew's world. */
export function dockTarget(state) {
  const near = nearestWorld(state, (w) => w.station || (w.crew && !w.crewRescued));
  return near !== null && inDockRange(state, near.world) ? near.world : null;
}

/** Begin a scan sweep on the nearest uncharted world in range. */
export function tryScan(state) {
  if (state.screen !== 'play') return;
  if (state.scanning !== null) {
    state.scanning = null;
    toast(state, 'Scan cancelled.');
    return;
  }
  const target = scanTarget(state);
  if (target === null) {
    toast(state, 'No uncharted world in range. Fly closer.');
    return;
  }
  state.scanning = { id: target.id, progress: 0 };
  toast(state, `Scanning ${target.name}…`, 2);
}

/** Dock with Meridian station or take a stranded crew aboard. */
export function tryDock(state) {
  if (state.screen !== 'play') return;
  const target = dockTarget(state);
  if (target === null) {
    toast(state, 'No dock in range. Reach Meridian or a crew world.');
    return;
  }
  if (target.station) {
    const fuelGain = Math.min(SHIP.stationFuel, 100 - state.fuel);
    const hullGain = Math.min(SHIP.stationHull, 100 - state.hull);
    state.fuel = Math.min(100, state.fuel + SHIP.stationFuel);
    state.hull = Math.min(100, state.hull + SHIP.stationHull);
    state.fuelEmpty = 0;
    addLog(state, `Docked at Meridian — fuel +${Math.round(fuelGain)}, hull +${Math.round(hullGain)}.`, 'fuel');
    toast(state, 'Docked at Meridian. Fuel and hull restored.');
    return;
  }
  if (!target.charted) {
    toast(state, `${target.name} is uncharted. Scan it with E, then dock.`);
    return;
  }
  target.crewRescued = true;
  state.crews += 1;
  state.credits += 75;
  bumpStreak(state);
  addLog(state, `Crew rescued — ${target.crew} is aboard. +75c`, 'crew');
  toast(state, `${target.crew} rescued! +75 credits`);
  const hidden = state.worlds.find((w) => w.relic && !w.relicTaken && !w.revealed);
  if (hidden !== undefined) {
    hidden.revealed = true;
    addLog(state, `Relic signal — ${hidden.name} holds the ${hidden.relic}.`, 'relic');
  } else {
    addLog(state, 'No further relic signals on the crew nets.', 'info');
  }
  checkContracts(state);
}

/** Take a contract from the board. */
export function takeContract(state, index) {
  const contract = state.contracts[index];
  if (contract === undefined || contract.taken || contract.done) return;
  contract.taken = true;
  addLog(state, `Contract accepted — ${contract.name}: ${contract.line.toLowerCase()}, +${contract.reward}c.`, 'contract');
  toast(state, `Contract accepted: ${contract.name}`);
  checkContracts(state);
}

/** How far a contract has got, in its own count. */
export function contractProgress(state, contract) {
  if (contract.metric === 'ice') return state.worlds.filter((w) => ICE_WORLDS.includes(w.id) && w.charted).length;
  if (contract.metric === 'relics') return state.relics;
  return state.crews;
}

function checkContracts(state) {
  for (const contract of state.contracts) {
    if (!contract.taken || contract.done) continue;
    if (contractProgress(state, contract) >= contract.target) {
      contract.done = true;
      state.credits += contract.reward;
      addLog(state, `Contract complete — ${contract.name} +${contract.reward}c.`, 'contract');
      toast(state, `Contract complete: ${contract.name} +${contract.reward}c`);
    }
  }
}

function bumpStreak(state) {
  state.streak += 1;
  if (state.streak > state.bestStreak) state.bestStreak = state.streak;
}

export function chartWorld(state, world) {
  world.charted = true;
  world.scan = 1;
  world.revealed = false;
  world.relicTaken = world.relicTaken || !world.relic;
  state.charted += 1;
  state.data += 1;
  bumpStreak(state);
  state.card = { id: world.id, until: state.time + 8, born: state.time };
  addLog(state, `Charted ${world.name} — ${world.flavor}`, 'scan');
  if (world.relic) {
    world.relicTaken = true;
    state.relics += 1;
    state.data += 1;
    state.credits += 60;
    bumpStreak(state);
    addLog(state, `Relic recovered — ${world.relic}. +60c, +1 data.`, 'relic');
    toast(state, `Relic recovered: ${world.relic}`);
  }
  if (world.refuel) {
    const gain = Math.min(SHIP.refuel, 100 - state.fuel);
    state.fuel = Math.min(100, state.fuel + SHIP.refuel);
    state.fuelEmpty = 0;
    const source = world.type === 'gas' ? 'cloud tops' : 'meltwater';
    addLog(state, `Refuelled +${Math.round(gain)} — ${source} pumped aboard. Fuel is life.`, 'fuel');
    toast(state, `Refuelled +${Math.round(gain)} fuel`);
  }
  if (state.relics >= 3 && !state.shortcut) {
    state.shortcut = true;
    addLog(state, 'Shortcut lane open — a glowing path now runs to the Jump Gate.', 'relic');
    toast(state, 'Shortcut lane to the Jump Gate is open!', 5);
  }
  checkContracts(state);
}

/** Whether the ship is sheltered from a flare: tucked beside a world or docking. */
function isSheltered(state) {
  for (const world of state.worlds) {
    if (distance(world, state.ship) < world.radius + 58) return true;
  }
  return false;
}

function damageShip(state, amount, text) {
  state.hull = Math.max(0, state.hull - amount);
  state.streak = 0;
  state.shake = 1;
  addLog(state, text, 'hazard');
  if (state.hull <= 0) endGame(state, false, 'The Kestrel broke apart. Hull gone.');
}

function endGame(state, win, reason) {
  if (state.screen === 'end') return;
  state.screen = 'end';
  state.result = win ? 'escaped' : 'lost';
  state.reason = reason;
  state.card = null;
  state.scanning = null;
}

/** Final score from everything the survey brought home. */
export function scoreOf(state) {
  return Math.round(
    state.charted * 40 +
      state.data * 15 +
      state.crews * 90 +
      state.relics * 120 +
      state.credits * 0.5 +
      state.bestStreak * 10,
  );
}

const FLARES = [28, 68, 108, 148, 188, 228];

/**
 * Advance the mission by `dt` seconds. `control` carries `turn` (-1, 0, 1), `forward`,
 * `back`, `boost` and the mouse (`down`, `x`, `y`). Everything else is the mission's own clock.
 */
export function updateGame(state, dt, control) {
  if (state.screen !== 'play') return;
  state.time += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);
  state.shake = Math.max(0, state.shake - dt * 3);
  state.invulnerable = Math.max(0, state.invulnerable - dt);

  if (state.timeLeft <= 0) {
    endGame(state, false, 'The star went nova. The reach is gone.');
    return;
  }

  updateShip(state, dt, control);
  updateScan(state, dt);
  updateAsteroids(state, dt);
  updateFlares(state, dt);
  updateContractsTick(state);

  if (state.fuel <= 0) {
    state.fuelEmpty += dt;
    if (state.fuelEmpty > 12 && state.screen === 'play') {
      endGame(state, false, 'Fuel gone. The Kestrel drifts into the dark.');
    }
  }

  if (state.gateNotice > 0) state.gateNotice -= dt;
  if (distance(state.ship, GATE) < GATE.r + 22 && state.screen === 'play') {
    if (state.charted >= GATE_REQUIRED) {
      endGame(state, true, 'The Kestrel clears the Jump Gate with the reach on fire behind it.');
    } else if (state.gateNotice <= 0) {
      state.gateNotice = 3;
      toast(state, `Jump Gate locked — chart ${GATE_REQUIRED} worlds first (${state.charted}/${GATE_REQUIRED}).`, 3);
      addLog(state, `Jump Gate refuses entry — ${state.charted}/${GATE_REQUIRED} worlds charted.`, 'hazard');
    }
  }
}

function updateShip(state, dt, control) {
  const ship = state.ship;
  const canThrust = state.fuel > 0;
  let forward = control.forward && canThrust;
  let boost = control.boost && forward;
  let turn = control.turn;

  if (control.mouse.down && canThrust) {
    const dx = control.mouse.x - ship.x;
    const dy = control.mouse.y - ship.y;
    if (Math.hypot(dx, dy) > 12) {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
      forward = true;
      boost = control.boost;
    }
  } else if (turn !== 0) {
    ship.angle += turn * SHIP.turn * dt;
  }

  if (control.back && canThrust && !forward) {
    ship.vx -= Math.cos(ship.angle) * 70 * dt;
    ship.vy -= Math.sin(ship.angle) * 70 * dt;
  }

  if (forward) {
    const force = boost ? SHIP.boostAccel : SHIP.accel;
    ship.vx += Math.cos(ship.angle) * force * dt;
    ship.vy += Math.sin(ship.angle) * force * dt;
    state.fuel = Math.max(0, state.fuel - (boost ? SHIP.fuelBoost : SHIP.fuelThrust) * dt);
  }
  ship.thrusting = forward;
  ship.boosting = boost;

  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = boost ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }
  const drag = 1 - Math.min(0.5, SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The ship slides along invisible edges rather than leaving the chart.
  if (ship.x < MAP.left + 16) {
    ship.x = MAP.left + 16;
    ship.vx = Math.abs(ship.vx) * 0.3;
  }
  if (ship.x > MAP.right - 16) {
    ship.x = MAP.right - 16;
    ship.vx = -Math.abs(ship.vx) * 0.3;
  }
  if (ship.y < MAP.top + 16) {
    ship.y = MAP.top + 16;
    ship.vy = Math.abs(ship.vy) * 0.3;
  }
  if (ship.y > MAP.bottom - 16) {
    ship.y = MAP.bottom - 16;
    ship.vy = -Math.abs(ship.vy) * 0.3;
  }

  state.trail.unshift({ x: ship.x - Math.cos(ship.angle) * 12, y: ship.y - Math.sin(ship.angle) * 12, age: 0 });
  if (state.trail.length > 26) state.trail.length = 26;
  for (const point of state.trail) point.age += dt;
}

function updateScan(state, dt) {
  if (state.scanning === null) {
    for (const world of state.worlds) world.scan = world.charted ? 1 : Math.max(0, world.scan - dt);
    return;
  }
  const world = state.worlds.find((w) => w.id === state.scanning.id);
  if (world === undefined || world.charted) {
    state.scanning = null;
    return;
  }
  const distanceToWorld = distance(world, state.ship);
  if (distanceToWorld > world.radius + 125) {
    state.scanning = null;
    toast(state, 'Scan lost — the Kestrel drifted out of range.');
    return;
  }
  state.scanning.progress += dt / 1.5;
  world.scan = Math.min(1, state.scanning.progress);
  if (state.scanning.progress >= 1) {
    state.scanning = null;
    chartWorld(state, world);
  }
}

function updateAsteroids(state, dt) {
  const ship = state.ship;
  for (const rock of state.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < MAP.left + rock.r) {
      rock.x = MAP.left + rock.r;
      rock.vx = Math.abs(rock.vx);
    }
    if (rock.x > MAP.right - rock.r) {
      rock.x = MAP.right - rock.r;
      rock.vx = -Math.abs(rock.vx);
    }
    if (rock.y < MAP.top + rock.r) {
      rock.y = MAP.top + rock.r;
      rock.vy = Math.abs(rock.vy);
    }
    if (rock.y > MAP.bottom - rock.r) {
      rock.y = MAP.bottom - rock.r;
      rock.vy = -Math.abs(rock.vy);
    }
    if (state.invulnerable <= 0 && distance(rock, ship) < rock.r + SHIP.radius) {
      const nx = (ship.x - rock.x) / (distance(rock, ship) || 1);
      const ny = (ship.y - rock.y) / (distance(rock, ship) || 1);
      ship.vx = nx * 120;
      ship.vy = ny * 120;
      state.invulnerable = 1.2;
      damageShip(state, 12, 'Asteroid impact — hull -12.');
    }
  }
}

function updateFlares(state, dt) {
  const flare = state.flare;
  if (flare.next >= FLARES.length) return;
  const at = FLARES[flare.next];
  if (!flare.warned && state.time >= at - 5) {
    flare.warned = true;
    flare.flashUntil = state.time + 2;
    addLog(state, 'Solar flare in 5 seconds — shelter behind a world.', 'hazard');
    toast(state, 'SOLAR FLARE IN 5s — get behind a world!', 4);
  }
  if (!flare.active && state.time >= at) {
    flare.active = true;
    flare.activeUntil = at + 2.6;
    flare.hit = false;
    addLog(state, 'Solar flare — the star lashes the open reach.', 'hazard');
    state.shake = 0.7;
    if (!isSheltered(state)) {
      flare.hit = true;
      damageShip(state, 16, 'Caught in the open — hull -16.');
    } else {
      addLog(state, 'Sheltered — the flare washes past the hull.', 'info');
    }
  }
  if (flare.active && state.time >= flare.activeUntil) {
    flare.active = false;
    flare.next += 1;
    flare.warned = false;
  }
}

function updateContractsTick(state) {
  checkContracts(state);
}

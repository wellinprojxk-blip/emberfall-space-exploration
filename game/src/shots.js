// The four deterministic screenshot scenes behind ?shot=cover|play|scan|end. Each builds a
// real game state and charts real worlds, then hands the scene to the renderer; no simulation
// depends on wall-clock time, so the same frame is painted every run.
import { chartWorld, createGame, takeContract } from './game.js';

function world(state, id) {
  const found = state.worlds.find((w) => w.id === id);
  if (found === undefined) throw new Error(`shot: no world ${id}`);
  return found;
}

function chart(state, id, at) {
  state.time = at;
  chartWorld(state, world(state, id));
}

function setShip(state, x, y, angle, thrusting, boosting) {
  state.ship.x = x;
  state.ship.y = y;
  state.ship.angle = angle;
  state.ship.thrusting = thrusting;
  state.ship.boosting = boosting;
  state.ship.vx = Math.cos(angle) * (boosting ? 210 : 120);
  state.ship.vy = Math.sin(angle) * (boosting ? 210 : 120);
  state.trail = [];
  for (let i = 0; i < 18; i += 1) {
    state.trail.push({
      x: x - Math.cos(angle) * (12 + i * 5),
      y: y - Math.sin(angle) * (12 + i * 5),
      age: i * 0.025,
    });
  }
}

function setLog(state, entries) {
  state.log = entries.map(([t, text, tone]) => ({ t, text, tone }));
}

/** A full play screen: six worlds charted, a rescue, two relics, mid-flight beside the star. */
function coverScene() {
  const state = createGame(11);
  chart(state, 'ember', 8);
  chart(state, 'thalassa', 16);
  chart(state, 'zephyr', 31);
  chart(state, 'glacier', 44);
  chart(state, 'vesper', 58);
  chart(state, 'meridian', 70);

  // The reef team is already aboard and their tip has been logged.
  world(state, 'thalassa').crewRescued = true;
  state.crews = 1;
  world(state, 'halcyon').revealed = true;
  state.time = 93;
  state.timeLeft = 147;
  state.fuel = 74;
  state.hull = 88;
  state.credits = 355;
  state.data = 8;
  state.charted = 6;
  state.relics = 2;
  state.bestStreak = 6;
  state.card = null;
  state.scanning = null;
  state.flare.next = 1;
  setShip(state, 768, 472, 0.36, true, false);

  takeContract(state, 0);
  takeContract(state, 2);
  state.contracts[0].taken = true;
  state.contracts[2].taken = true;
  state.toast = { text: 'SOLAR FLARE IN 5s — get behind a world!', born: 91, until: 95 };

  setLog(state, [
    [91, 'Solar flare in 5 seconds — shelter behind a world.', 'hazard'],
    [86, 'Charted Meridian — the last station still has dock lights burning.', 'scan'],
    [78, 'Refuelled +38 — cloud tops pumped aboard. Fuel is life.', 'fuel'],
    [71, 'Relic recovered — Vesper Lens. +60c, +1 data.', 'relic'],
    [64, 'Crew rescued — Thalassa reef team is aboard. +75c', 'crew'],
    [58, 'Relic signal — Halcyon holds the Halcyon Bloom.', 'relic'],
    [44, 'Charted Glacier — meltwater tanks topped off. +38 fuel.', 'fuel'],
    [32, 'Asteroid impact — hull -12. The field is thick here.', 'hazard'],
    [16, 'Charted Thalassa — a turquoise sea and one dry reef.', 'scan'],
  ]);
  return { state, screen: 'play' };
}

/** Boosting past an asteroid field with the survey ring halfway round Vesper. */
function playScene() {
  const state = createGame(7);
  chart(state, 'ember', 9);
  chart(state, 'thalassa', 18);
  chart(state, 'zephyr', 27);
  chart(state, 'glacier', 37);

  state.time = 42;
  state.timeLeft = 198;
  state.fuel = 57;
  state.hull = 92;
  state.credits = 60;
  state.data = 5;
  state.relics = 1;
  state.bestStreak = 4;
  state.card = null;
  state.scanning = { id: 'vesper', progress: 0.56 };
  world(state, 'vesper').scan = 0.56;
  world(state, 'vesper').revealed = true;
  setShip(state, 812, 452, 0.18, true, true);
  state.flare.next = 2;
  takeContract(state, 0);
  state.toast = { text: 'SCAN LOCK — HOLD THE RING ON VESPER', born: 41.6, until: 45.5 };

  setLog(state, [
    [41, 'Scanning Vesper — survey ring sweeping the ice.', 'scan'],
    [36, 'Asteroid field ahead — ease off the boost.', 'info'],
    [28, 'Charted Glacier — clean meltwater tanks found.', 'scan'],
    [19, 'Refuelled +38 at Zephyr — fuel is life out here.', 'fuel'],
    [9, 'Relic recovered — Ember Shard. +60c, +1 data.', 'relic'],
  ]);
  return { state, screen: 'play' };
}

/** The instant a world is charted: sweep ring, world card and the log line landing. */
function scanScene() {
  const state = createGame(3);
  chart(state, 'ember', 10);
  chart(state, 'zephyr', 21);
  chart(state, 'glacier', 33);
  chart(state, 'meridian', 42);

  state.time = 54;
  state.timeLeft = 186;
  chart(state, 'thalassa', 53.2);
  world(state, 'thalassa').scan = 1;
  state.card = { id: 'thalassa', born: 53.2, until: 61 };
  state.fuel = 68;
  state.hull = 97;
  state.credits = 240;
  state.data = 6;
  state.relics = 1;
  state.charted = 5;
  state.bestStreak = 5;
  state.scanning = null;
  state.toast = { text: 'World charted: Thalassa · +1 data', born: 53.3, until: 57 };
  setShip(state, 530, 342, -0.9, true, false);
  state.flare.next = 2;
  takeContract(state, 1);
  takeContract(state, 0);
  state.toast = { text: 'WORLD CHARTED · THALASSA · +1 DATA', born: 53.3, until: 57.5 };

  setLog(state, [
    [53.2, 'Charted Thalassa — endless turquoise sea and one dry reef.', 'scan'],
    [53, 'Scan sweep complete — +1 data. The reef team is down there.', 'scan'],
    [42, 'Charted Meridian — dock lights still burn at the station.', 'scan'],
    [33, 'Refuelled +38 — Glacier meltwater pumped aboard.', 'fuel'],
    [21, 'Charted Zephyr — band on band of amber cloud.', 'scan'],
    [10, 'Charted Ember — a cracked lava world, still 900°C.', 'scan'],
  ]);
  return { state, screen: 'play' };
}

/** A won mission: nine worlds charted, two crews home, three relics aboard. */
function endScene() {
  const state = createGame(11);
  chart(state, 'ember', 20);
  chart(state, 'thalassa', 33);
  chart(state, 'zephyr', 47);
  chart(state, 'glacier', 62);
  chart(state, 'vesper', 80);
  chart(state, 'meridian', 95);
  chart(state, 'hollow', 112);
  chart(state, 'halcyon', 130);
  chart(state, 'sirocco', 150);

  world(state, 'thalassa').crewRescued = true;
  world(state, 'hollow').crewRescued = true;
  state.crews = 2;
  state.charted = 9;
  state.relics = 3;
  state.data = 12;
  state.credits = 730;
  state.bestStreak = 9;
  state.time = 193;
  state.timeLeft = 47;
  state.fuel = 41;
  state.hull = 76;
  state.card = null;
  state.scanning = null;
  state.screen = 'end';
  state.result = 'escaped';
  state.reason = 'The Kestrel clears the Jump Gate with the reach on fire behind it.';
  state.contracts[0].done = true;
  state.contracts[2].done = true;
  setShip(state, 972, 656, 0.9, false, false);
  return { state, screen: 'end' };
}

/** Build the named scene; an unknown name falls back to the cover. */
export function stageShot(name) {
  if (name === 'play') return playScene();
  if (name === 'scan') return scanScene();
  if (name === 'end') return endScene();
  return coverScene();
}

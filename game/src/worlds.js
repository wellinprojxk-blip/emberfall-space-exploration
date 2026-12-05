// The reach: twelve worlds, the crews stranded on them, the relics hidden among them, the
// asteroid fields between them and the Jump Gate at its edge. Nothing here runs; it is data
// plus the one helper that builds a fresh, mutable copy of every world for a game.

/** The fixed logical screen the game is composed for, scaled to the window by the renderer. */
export const SCREEN = { width: 1280, height: 800 };

/** The playfield inside the panels, and the dying star at its centre. */
export const MAP = {
  left: 232,
  right: 1048,
  top: 126,
  bottom: 774,
  starX: 640,
  starY: 445,
  starR: 78,
};

/** Where the Jump Gate waits, far from the star. */
export const GATE = { x: 990, y: 688, r: 30 };

/** The mission clock, in seconds. */
export const NOVA_SECONDS = 240;

/** How many worlds must be charted before the Jump Gate will open. */
export const GATE_REQUIRED = 8;

/** What the ship and its systems start with. */
export const SHIP = {
  startFuel: 100,
  startHull: 100,
  turn: 2.7,
  accel: 150,
  boostAccel: 285,
  drag: 0.12,
  maxSpeed: 185,
  boostMaxSpeed: 290,
  radius: 11,
  scanRange: 100,
  dockRange: 92,
  fuelThrust: 1.05,
  fuelBoost: 2.6,
  refuel: 38,
  stationFuel: 30,
  stationHull: 20,
};

/** The three jobs on the contracts board. */
export const CONTRACTS = [
  {
    id: 'ice',
    name: 'Ice Worlds',
    line: 'Chart 3 frozen worlds',
    reward: 150,
    target: 3,
    metric: 'ice',
  },
  {
    id: 'relics',
    name: 'Relic Hunt',
    line: 'Recover 2 relics',
    reward: 120,
    target: 2,
    metric: 'relics',
  },
  {
    id: 'crews',
    name: 'Rescue Run',
    line: 'Bring 2 crews home',
    reward: 130,
    target: 2,
    metric: 'crews',
  },
];

/**
 * The twelve worlds. `type` picks the surface painting, `kind` the rules: gas giants and ice
 * worlds refuel the ship when charted, the station refuels and repairs when docked, and a
 * crew or relic flag makes the world the home of one of the mission's beads.
 */
export const WORLD_DEFS = [
  {
    id: 'ember',
    name: 'Ember',
    type: 'lava',
    radius: 34,
    x: 410,
    y: 500,
    color: '#ff6b35',
    accent: '#ffd166',
    flavor: 'A cracked lava world. The survey net still reads 900°C in the rifts.',
    relic: 'Ember Shard',
    relicLine: 'A shard of the old beacon, still warm to the touch.',
  },
  {
    id: 'zephyr',
    name: 'Zephyr',
    type: 'gas',
    radius: 52,
    x: 838,
    y: 300,
    color: '#e8a44c',
    accent: '#ffe0a3',
    flavor: 'Band on band of amber cloud. The intakes drink deep of its helium.',
    refuel: true,
  },
  {
    id: 'thalassa',
    name: 'Thalassa',
    type: 'ocean',
    radius: 36,
    x: 585,
    y: 252,
    color: '#2f9ec4',
    accent: '#8fe6e0',
    flavor: 'Endless turquoise sea. A research team is stranded on its one dry reef.',
    crew: 'Thalassa reef team',
  },
  {
    id: 'vesper',
    name: 'Vesper',
    type: 'ringed',
    radius: 36,
    x: 905,
    y: 470,
    color: '#b48ad6',
    accent: '#e6c9ff',
    flavor: 'A violet world inside bright rings. Old survey markers orbit the ice.',
    relic: 'Vesper Lens',
    relicLine: 'A ring-glass lens that still focuses the dying starlight.',
  },
  {
    id: 'sirocco',
    name: 'Sirocco',
    type: 'desert',
    radius: 32,
    x: 500,
    y: 600,
    color: '#d9a05b',
    accent: '#f2d7a8',
    flavor: 'Dust oceans and dead canyons. A drilling crew shelters in the lee.',
    crew: 'Sirocco drill crew',
  },
  {
    id: 'glacier',
    name: 'Glacier',
    type: 'ice',
    radius: 34,
    x: 392,
    y: 378,
    color: '#8fd8e8',
    accent: '#e8fbff',
    flavor: 'A frozen shell over a dark ocean. The meltwater tanks are pristine.',
    refuel: true,
  },
  {
    id: 'meridian',
    name: 'Meridian',
    type: 'station',
    radius: 24,
    x: 640,
    y: 600,
    color: '#7fe7d7',
    accent: '#f4e9d8',
    flavor: 'The last station on this side of the reach. Its dock lights still burn.',
    station: true,
  },
  {
    id: 'hollow',
    name: 'Hollow',
    type: 'barren',
    radius: 30,
    x: 700,
    y: 262,
    color: '#8b8d99',
    accent: '#c8c9d4',
    flavor: 'A dead moon with a dead beacon. Someone left their distress call on.',
    crew: 'Hollow beacon crew',
  },
  {
    id: 'halcyon',
    name: 'Halcyon',
    type: 'crystal',
    radius: 30,
    x: 775,
    y: 648,
    color: '#4fd6c2',
    accent: '#c7fff4',
    flavor: 'Crystal ridges hum in the solar wind. Something old sleeps underneath.',
    relic: 'Halcyon Bloom',
    relicLine: 'A crystal flower grown around a pre-reach navigation core.',
  },
  {
    id: 'moraine',
    name: 'Moraine',
    type: 'ice',
    radius: 32,
    x: 440,
    y: 285,
    color: '#9fc6e8',
    accent: '#eaf7ff',
    flavor: 'Ridges of blue ice grind against each other. Clean water, plenty of it.',
    refuel: true,
  },
  {
    id: 'talos',
    name: 'Talos',
    type: 'iron',
    radius: 34,
    x: 600,
    y: 692,
    color: '#b07a5a',
    accent: '#e6b98f',
    flavor: 'A rusted iron world of broken rails, the bones of a mining age.',
    relic: 'Talos Core',
    relicLine: 'A fist-sized iron core that still turns against the star.',
  },
  {
    id: 'nivalis',
    name: 'Nivalis',
    type: 'ice',
    radius: 28,
    x: 930,
    y: 600,
    color: '#a9d7ee',
    accent: '#ffffff',
    flavor: 'A small white world at the edge of the light. Its ice is pure.',
    relic: 'Nivalis Archive',
    relicLine: 'A frozen archive of the first survey, its pages still readable.',
    refuel: true,
  },
];

/** Drifting rock clusters: a centre, a spread and how many stones fill it. */
export const ASTEROID_FIELDS = [
  { x: 302, y: 548, spread: 58, count: 14, size: 13 },
  { x: 876, y: 178, spread: 72, count: 16, size: 12 },
  { x: 822, y: 558, spread: 52, count: 13, size: 11 },
  { x: 292, y: 236, spread: 46, count: 10, size: 10 },
];

/** A deep, mutable copy of a world for a game in progress. */
export function makeWorlds() {
  return WORLD_DEFS.map((def) => ({
    ...def,
    charted: false,
    revealed: false,
    crewRescued: false,
    relicTaken: false,
    scan: 0,
  }));
}

/** The ice worlds a contract can count. */
export const ICE_WORLDS = WORLD_DEFS.filter((def) => def.type === 'ice').map((def) => def.id);

/** Every relic world, in the order a stranded crew would hear of them. */
export const RELIC_WORLDS = WORLD_DEFS.filter((def) => def.relic).map((def) => def.id);

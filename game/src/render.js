// Drawing only: state and screen in, pixels out. A fixed 1280x800 composition scaled to the
// window: slim title banner, big HUD, the chart with its twelve worlds and dying star, the
// contracts board, mission log, sector map and the SCAN and DOCK controls.
import { GATE, GATE_REQUIRED, MAP, NOVA_SECONDS, SCREEN } from './worlds.js';
import { clockText, contractProgress, dockTarget, scanTarget } from './game.js';

export const LAYOUT = {
  bannerH: 46,
  hudTop: 46,
  hudH: 58,
  objectiveY: 112,
  contracts: { x: 12, y: 136, w: 216, h: 300 },
  log: { x: 1052, y: 136, w: 216, h: 450 },
  minimap: { x: 12, y: 598, w: 216, h: 168 },
  scan: { x: 1052, y: 598, w: 216, h: 76 },
  dock: { x: 1052, y: 682, w: 216, h: 76 },
  footerH: 26,
};

const C = {
  bg: '#08071a',
  deep: '#0b0a22',
  panel: 'rgba(17,14,40,0.94)',
  panelSolid: '#110e28',
  edge: 'rgba(104,92,168,0.4)',
  edgeBright: 'rgba(79,214,194,0.65)',
  teal: '#4fd6c2',
  tealDim: '#2b8d84',
  ember: '#ff7a3c',
  emberHot: '#ffb35c',
  red: '#ff5b4a',
  gold: '#ffc857',
  cream: '#f6e7d2',
  muted: '#9f95bd',
  dim: '#6d6488',
  cyan: '#8fe6f0',
  green: '#7ee0a0',
};

const TYPE_LABEL = {
  lava: 'LAVA',
  gas: 'GAS GIANT',
  ocean: 'OCEAN',
  ringed: 'RINGED',
  desert: 'DESERT',
  ice: 'ICE',
  station: 'STATION',
  barren: 'BARREN',
  crystal: 'CRYSTAL',
  iron: 'IRON',
};

const TONE_COLOR = {
  info: C.muted,
  scan: C.teal,
  relic: C.gold,
  crew: C.cyan,
  hazard: C.red,
  fuel: C.green,
  contract: C.gold,
};

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"Consolas", "SF Mono", monospace';

function hash(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function rounded(context, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + w - radius, y);
  context.quadraticCurveTo(x + w, y, x + w, y + radius);
  context.lineTo(x + w, y + h - radius);
  context.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  context.lineTo(x + radius, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

function clipText(context, value, maxWidth) {
  let out = String(value);
  if (context.measureText(out).width <= maxWidth) return out;
  while (out.length > 1 && context.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

function wrap(context, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`;
    if (context.measureText(next).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Deterministic background stars and nebula hints, computed once. */
const STARS = (() => {
  const list = [];
  for (let i = 0; i < 190; i += 1) {
    list.push({
      x: hash(i, 1) * SCREEN.width,
      y: hash(i, 2) * SCREEN.height,
      r: 0.4 + hash(i, 3) * 1.4,
      a: 0.18 + hash(i, 4) * 0.6,
      phase: hash(i, 5) * 6.28,
      speed: 0.4 + hash(i, 6) * 1.3,
    });
  }
  return list;
})();

const NEBULAE = [
  { x: 330, y: 190, r: 280, color: 'rgba(76, 42, 128, 0.20)' },
  { x: 960, y: 300, r: 320, color: 'rgba(24, 82, 112, 0.18)' },
  { x: 760, y: 720, r: 300, color: 'rgba(120, 48, 74, 0.14)' },
  { x: 420, y: 660, r: 250, color: 'rgba(40, 58, 130, 0.16)' },
];

/**
 * Cover-only background density: two distant planets with dashed survey rings, a loose
 * rock belt and two faint wisps. They are decoration, not worlds — never scanned, never
 * on the minimap, never labelled (a dashed empty ring and a small dim disc read as
 * background), and their bounds join the label guard so no world name can land on one.
 */
const COVER_DECOR = {
  planets: [
    { x: 556, y: 172, r: 14, color: '#4d7484', accent: '#a9d3dd' },
    { x: 792, y: 398, r: 16, color: '#6c5a92', accent: '#c9b6e8' },
  ],
  wisps: [
    { x: 852, y: 352, rx: 170, ry: 64, rot: -0.42, rgb: '79,214,194', alpha: 0.09 },
    { x: 300, y: 420, rx: 140, ry: 70, rot: 0.35, rgb: '150,86,190', alpha: 0.12 },
  ],
  belt: (() => {
    const rocks = [];
    for (let i = 0; i < 17; i += 1) {
      const t = i / 16;
      rocks.push({
        x: 246 + t * 116 + (hash(i, 61) - 0.5) * 30,
        y: 344 + Math.sin(t * 2.4) * 40 + (hash(i, 62) - 0.5) * 62,
        r: 2.6 + hash(i, 63) * 5.4,
        angle: hash(i, 64) * 6.28,
        sides: 5 + Math.floor(hash(i, 65) * 4),
      });
    }
    return rocks;
  })(),
};

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fontCache = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / SCREEN.width, height / SCREEN.height);
    view.x = (width - SCREEN.width * view.scale) / 2;
    view.y = (height - SCREEN.height * view.scale) / 2;
  }

  function font(size, weight = 400, mono = false) {
    const key = `${weight}:${size}:${mono ? 1 : 0}`;
    if (!fontCache.has(key)) fontCache.set(key, `${weight} ${size}px ${mono ? MONO : FONT}`);
    return fontCache.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = 400, baseline = 'middle', mono = false) {
    context.font = font(size, weight, mono);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function labelPlate(x, y, w, h, radius = 5, fill = 'rgba(8,7,24,0.72)', stroke = null) {
    rounded(context, x, y, w, h, radius);
    context.fillStyle = fill;
    context.fill();
    if (stroke !== null) {
      context.strokeStyle = stroke;
      context.lineWidth = 1;
      context.stroke();
    }
  }

  function panelHeader(box, title, accent = C.teal) {
    text(title, box.x + 12, box.y + 17, 10.5, accent, 'left', 700);
    context.strokeStyle = 'rgba(104,92,168,0.35)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(box.x + 10, box.y + 29);
    context.lineTo(box.x + box.w - 10, box.y + 29);
    context.stroke();
  }

  function panelBox(box) {
    rounded(context, box.x, box.y, box.w, box.h, 8);
    context.fillStyle = C.panel;
    context.fill();
    context.strokeStyle = C.edge;
    context.lineWidth = 1;
    context.stroke();
  }

  // ---------------------------------------------------------------- background

  function drawBackground(time) {
    context.fillStyle = C.bg;
    context.fillRect(0, 0, SCREEN.width, SCREEN.height);
    for (const nebula of NEBULAE) {
      const gradient = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = gradient;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of STARS) {
      const twinkle = 0.65 + 0.35 * Math.sin(time * star.speed + star.phase);
      context.globalAlpha = star.a * twinkle;
      context.fillStyle = '#dfe8ff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- the dying star

  function starPressure(state) {
    return 1 - state.timeLeft / NOVA_SECONDS;
  }

  function drawStar(state, time, opts = {}) {
    const pressure = starPressure(state);
    const flare = state.flare;
    const warning = flare.flashUntil > state.time;
    // The star breathes on top of the reddening, so the timer is readable without
    // colour: a slow, shallow swell above two minutes and a fast, deep beat under
    // one, quickening again under thirty seconds.
    const left = state.timeLeft;
    const rate = left > 120 ? 0.8 : left > 60 ? 1.8 : left > 30 ? 3.6 : 5.4;
    // Deeper than v2: the swell is the warning you can read across the room.
    const depth = (left > 120 ? 0.09 : left > 60 ? 0.13 : left > 30 ? 0.18 : 0.23) * (opts.pulseBoost ?? 1);
    const pulse = 1 + depth * Math.sin(time * rate) + (warning ? 0.09 * Math.abs(Math.sin(time * 10)) : 0);
    const radius = MAP.starR * (opts.scale ?? 1) * pulse;
    const x = MAP.starX;
    const y = MAP.starY;

    // Wide corona.
    const corona = context.createRadialGradient(x, y, radius * 0.4, x, y, radius * 3.2);
    const heat = 0.16 + pressure * 0.16 + (warning ? 0.1 : 0);
    corona.addColorStop(0, `rgba(255, 140, 60, ${heat})`);
    corona.addColorStop(0.42, `rgba(255, 80, 40, ${heat * 0.45})`);
    corona.addColorStop(1, 'rgba(255, 60, 30, 0)');
    context.fillStyle = corona;
    context.fillRect(x - radius * 3.2, y - radius * 3.2, radius * 6.4, radius * 6.4);

    // Slow corona spokes that lengthen as the star dies.
    context.save();
    context.translate(x, y);
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2 + time * 0.05;
      const length = radius * (1.5 + pressure * 0.9 + 0.15 * Math.sin(time * 1.4 + i));
      context.strokeStyle = `rgba(255, ${110 + Math.round(60 * (1 - pressure))}, 60, ${0.05 + pressure * 0.06})`;
      context.lineWidth = 2.4;
      context.beginPath();
      context.moveTo(Math.cos(angle) * radius * 0.9, Math.sin(angle) * radius * 0.9);
      context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
      context.stroke();
    }
    context.restore();

    const hot = pressure > 0.72 || state.timeLeft < 60;
    const core = context.createRadialGradient(x - radius * 0.25, y - radius * 0.25, radius * 0.05, x, y, radius);
    core.addColorStop(0, '#fff8e8');
    core.addColorStop(0.3, hot ? '#ffd08a' : '#ffe0a8');
    core.addColorStop(0.68, hot ? '#ff6a3a' : '#ff9a4c');
    core.addColorStop(1, hot ? '#a01f1c' : '#b8391f');
    context.fillStyle = core;
    // The limb is never a perfect circle: the same swell that grows the disc ripples
    // its edge, so the pulse reads as a shape, not merely a size.
    const wobble = depth * 0.55;
    context.beginPath();
    for (let i = 0; i <= 72; i += 1) {
      const angle = (i / 72) * Math.PI * 2;
      const edge = radius * (1 + wobble * (Math.sin(angle * 3 + time * 1.1) * 0.6 + Math.sin(angle * 5 - time * 0.7) * 0.4));
      const px = x + Math.cos(angle) * edge;
      const py = y + Math.sin(angle) * edge;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();

    // Granulation and darkening spots, soft-edged so they read as a surface at any star size.
    const spotColor = hot ? '150, 32, 22' : '170, 60, 26';
    for (let i = 0; i < 14; i += 1) {
      const angle = hash(i, 21) * Math.PI * 2 + time * 0.04;
      const distance = hash(i, 22) * radius * 0.72;
      const spot = radius * (0.06 + hash(i, 23) * 0.11);
      const sx = x + Math.cos(angle) * distance;
      const sy = y + Math.sin(angle) * distance;
      const alpha = 0.14 + hash(i, 24) * 0.14;
      const grain = context.createRadialGradient(sx, sy, 0, sx, sy, spot);
      grain.addColorStop(0, `rgba(${spotColor}, ${alpha})`);
      grain.addColorStop(0.55, `rgba(${spotColor}, ${alpha * 0.5})`);
      grain.addColorStop(1, `rgba(${spotColor}, 0)`);
      context.fillStyle = grain;
      context.beginPath();
      context.arc(sx, sy, spot, 0, Math.PI * 2);
      context.fill();
    }

    context.strokeStyle = hot ? 'rgba(255, 90, 60, 0.8)' : 'rgba(255, 150, 80, 0.55)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y, radius + 3, 0, Math.PI * 2);
    context.stroke();

    if (opts.label !== false) {
      labelPlate(x - 74, y + radius + 10, 148, 20, 5);
      text('EMBER-9 · DYING STAR', x, y + radius + 21, 9, hot ? C.red : C.emberHot, 'center', 700);
      // The caption's plate and the drawn radius, in map pixels: planet labels step
      // aside for both so a name never sits on the star's face.
      return { caption: { x: x - 74, y: y + radius + 10, w: 148, h: 20 }, r: radius };
    }
    return { caption: null, r: radius };
  }

  function drawFlare(state, time) {
    const flare = state.flare;
    if (!flare.active) return;
    const age = state.time - (flare.activeUntil - 2.6);
    const progress = Math.max(0, Math.min(1, age / 2.6));
    const radius = 80 + progress * 620;
    context.save();
    context.globalAlpha = (1 - progress) * 0.9;
    context.strokeStyle = '#ff8a4c';
    context.lineWidth = 7 * (1 - progress) + 1;
    context.beginPath();
    context.arc(MAP.starX, MAP.starY, radius, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = 'rgba(255, 60, 40, 0.7)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(MAP.starX, MAP.starY, radius - 18, 0, Math.PI * 2);
    context.stroke();
    context.restore();

    const tint = context.createRadialGradient(MAP.starX, MAP.starY, 100, MAP.starX, MAP.starY, 760);
    tint.addColorStop(0, 'rgba(255, 90, 40, 0)');
    tint.addColorStop(0.65, `rgba(255, 70, 30, ${0.10 * (1 - progress)})`);
    tint.addColorStop(1, `rgba(255, 50, 20, ${0.22 * (1 - progress)})`);
    context.fillStyle = tint;
    context.fillRect(0, 0, SCREEN.width, SCREEN.height);

    if (Math.sin(time * 14) > 0) {
      text('SOLAR FLARE', MAP.starX, MAP.starY - MAP.starR - 30, 12, C.red, 'center', 800);
    }
  }

  // ---------------------------------------------------------------- the gate

  function drawGate(state, time, opts = {}) {
    const open = state.charted >= GATE_REQUIRED;
    const x = GATE.x;
    const y = GATE.y;
    const glow = context.createRadialGradient(x, y, 2, x, y, 62);
    glow.addColorStop(0, open ? 'rgba(79,214,194,0.34)' : 'rgba(150,140,190,0.18)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.fillRect(x - 62, y - 62, 124, 124);

    context.save();
    context.translate(x, y);
    for (let i = 0; i < 3; i += 1) {
      context.rotate(time * (0.25 + i * 0.12) * (i % 2 === 0 ? 1 : -1));
      context.strokeStyle = open ? `rgba(79,214,194,${0.8 - i * 0.18})` : `rgba(160,150,200,${0.5 - i * 0.12})`;
      context.lineWidth = 2.4 - i * 0.4;
      context.beginPath();
      context.arc(0, 0, GATE.r - i * 5, 0.2, 2.5);
      context.stroke();
    }
    context.restore();

    context.strokeStyle = open ? C.teal : '#8f86ab';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, GATE.r, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = open ? 'rgba(79,214,194,0.16)' : 'rgba(120,112,160,0.12)';
    context.beginPath();
    context.arc(x, y, GATE.r - 4, 0, Math.PI * 2);
    context.fill();

    for (let i = 0; i < 5; i += 1) {
      const angle = time * 0.8 + (i / 5) * Math.PI * 2;
      context.fillStyle = open ? C.teal : '#b5acd0';
      context.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + i);
      context.beginPath();
      context.arc(x + Math.cos(angle) * (GATE.r + 7), y + Math.sin(angle) * (GATE.r + 7), 2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    if (opts.label === false) return;
    labelPlate(x - 74, y + GATE.r + 10, 148, 31, 5);
    text('JUMP GATE', x, y + GATE.r + 21, 10.5, open ? C.teal : '#c3bad9', 'center', 800);
    text(open ? 'OPEN — FLY IN' : `LOCKED · ${state.charted}/${GATE_REQUIRED} CHARTED`, x, y + GATE.r + 33, 8, open ? C.teal : C.muted, 'center', 600);
  }

  function drawShortcut(state, time) {
    if (!state.shortcut) return;
    context.save();
    // From the star's east shoulder, over Vesper's rings, then down the clear right edge to
    // the gate: the route passes no world label.
    const route = () => {
      context.beginPath();
      context.moveTo(718, 410);
      context.bezierCurveTo(830, 386, 952, 402, 1016, 482);
      context.bezierCurveTo(1028, 556, 1022, 632, GATE.x - 4, GATE.y - 8);
    };
    context.strokeStyle = 'rgba(79,214,194,0.14)';
    context.lineWidth = 16;
    context.lineCap = 'round';
    route();
    context.stroke();
    context.strokeStyle = 'rgba(255,200,87,0.72)';
    context.lineWidth = 2.2;
    context.setLineDash([12, 12]);
    context.lineDashOffset = -time * 42;
    route();
    context.stroke();
    context.setLineDash([]);
    context.restore();
  }

  // ---------------------------------------------------------------- worlds

  function planetGradient(world, radius) {
    const gradient = context.createRadialGradient(-radius * 0.32, -radius * 0.36, radius * 0.08, 0, 0, radius * 1.05);
    gradient.addColorStop(0, world.accent);
    gradient.addColorStop(0.55, world.color);
    gradient.addColorStop(1, '#171029');
    return gradient;
  }

  function drawSurface(world, radius) {
    context.save();
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = planetGradient(world, radius);
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fill();

    const detail = (saltA, saltB) => hash(world.x, saltA) * radius * saltB;

    if (world.type === 'gas') {
      for (let i = 0; i < 7; i += 1) {
        const bandY = -radius + ((i + 0.5) / 7) * radius * 2;
        context.fillStyle = i % 2 === 0 ? `${world.accent}55` : 'rgba(120,58,26,0.24)';
        context.beginPath();
        context.ellipse(0, bandY, radius * 1.1, radius * (0.06 + 0.05 * hash(i, 31)), 0, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = 'rgba(170,70,34,0.65)';
      context.beginPath();
      context.ellipse(radius * 0.28, radius * 0.2, radius * 0.24, radius * 0.12, -0.3, 0, Math.PI * 2);
      context.fill();
    } else if (world.type === 'lava') {
      context.fillStyle = 'rgba(28,8,12,0.55)';
      for (let i = 0; i < 7; i += 1) {
        context.beginPath();
        context.arc(detail(i, 1.2) - radius * 0.5, detail(i + 20, 1.3) - radius * 0.5, radius * 0.12, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = world.accent;
      context.lineWidth = 1.8;
      for (let i = 0; i < 6; i += 1) {
        context.beginPath();
        context.moveTo(detail(i + 40, 1.5) - radius * 0.7, detail(i + 50, 1.5) - radius * 0.7);
        context.lineTo(detail(i + 60, 1.5) - radius * 0.3, detail(i + 70, 1.5) - radius * 0.3);
        context.stroke();
      }
    } else if (world.type === 'ocean') {
      context.fillStyle = 'rgba(10,40,80,0.35)';
      for (let i = 0; i < 4; i += 1) {
        context.beginPath();
        context.ellipse(detail(i, 1.1) - radius * 0.5, detail(i + 9, 1.1) - radius * 0.5, radius * 0.32, radius * 0.12, hash(i, 33) * 3, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = 'rgba(230,240,190,0.75)';
      context.beginPath();
      context.arc(radius * 0.2, -radius * 0.1, radius * 0.09, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(230,240,190,0.5)';
      context.beginPath();
      context.arc(radius * 0.34, radius * 0.08, radius * 0.05, 0, Math.PI * 2);
      context.fill();
    } else if (world.type === 'desert') {
      context.fillStyle = 'rgba(120,68,28,0.32)';
      for (let i = 0; i < 8; i += 1) {
        const cx = detail(i, 1.3) - radius * 0.5;
        const cy = detail(i + 30, 1.3) - radius * 0.5;
        context.beginPath();
        context.arc(cx, cy, radius * 0.08, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(255,230,190,0.35)';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(cx, cy, radius * 0.09, Math.PI * 0.9, Math.PI * 1.9);
        context.stroke();
      }
    } else if (world.type === 'ice') {
      context.strokeStyle = 'rgba(255,255,255,0.65)';
      context.lineWidth = 1.5;
      for (let i = 0; i < 6; i += 1) {
        context.beginPath();
        context.moveTo(detail(i, 1.6) - radius * 0.8, detail(i + 12, 1.6) - radius * 0.8);
        context.lineTo(detail(i + 24, 1.2) - radius * 0.4, detail(i + 36, 1.2) - radius * 0.4);
        context.stroke();
      }
      context.fillStyle = 'rgba(90,160,210,0.35)';
      context.beginPath();
      context.ellipse(radius * 0.1, radius * 0.25, radius * 0.4, radius * 0.16, 0.4, 0, Math.PI * 2);
      context.fill();
    } else if (world.type === 'barren') {
      for (let i = 0; i < 11; i += 1) {
        const cx = detail(i, 1.4) - radius * 0.6;
        const cy = detail(i + 17, 1.4) - radius * 0.6;
        context.fillStyle = 'rgba(30,28,42,0.4)';
        context.beginPath();
        context.arc(cx, cy, radius * (0.05 + hash(i, 41) * 0.09), 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(210,208,225,0.22)';
        context.lineWidth = 1;
        context.beginPath();
        context.arc(cx, cy, radius * 0.1, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (world.type === 'crystal') {
      for (let i = 0; i < 7; i += 1) {
        const angle = hash(i, 51) * Math.PI * 2;
        const cx = Math.cos(angle) * radius * 0.35;
        const cy = Math.sin(angle) * radius * 0.35;
        context.fillStyle = `rgba(199,255,244,${0.18 + hash(i, 52) * 0.3})`;
        context.beginPath();
        context.moveTo(cx, cy - radius * 0.26);
        context.lineTo(cx + radius * 0.2, cy + radius * 0.16);
        context.lineTo(cx - radius * 0.18, cy + radius * 0.2);
        context.closePath();
        context.fill();
      }
    } else if (world.type === 'iron') {
      context.strokeStyle = 'rgba(60,30,22,0.5)';
      context.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        context.beginPath();
        context.ellipse(0, -radius + (i + 0.5) * radius * 0.42, radius, radius * 0.06, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = 'rgba(255,220,180,0.3)';
      for (let i = 0; i < 9; i += 1) {
        context.beginPath();
        context.arc(detail(i, 1.5) - radius * 0.6, detail(i + 11, 1.5) - radius * 0.6, 1.4, 0, Math.PI * 2);
        context.fill();
      }
    } else if (world.type === 'ringed') {
      for (let i = 0; i < 5; i += 1) {
        context.fillStyle = i % 2 === 0 ? 'rgba(255,240,210,0.16)' : 'rgba(80,40,120,0.24)';
        context.beginPath();
        context.ellipse(0, -radius * 0.5 + i * radius * 0.22, radius * 1.05, radius * 0.1, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else if (world.type === 'station') {
      context.fillStyle = 'rgba(16,18,34,0.9)';
      context.beginPath();
      context.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = world.color;
      context.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const angle = (i / 3) * Math.PI * 2;
        context.beginPath();
        context.moveTo(Math.cos(angle) * radius * 0.2, Math.sin(angle) * radius * 0.2);
        context.lineTo(Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8);
        context.stroke();
      }
      context.fillStyle = '#f4e9d8';
      context.beginPath();
      context.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
      context.fill();
    }

    // Terminator shadow: light from the upper left, dark on the lower right.
    const shade = context.createLinearGradient(-radius, -radius, radius, radius);
    shade.addColorStop(0, 'rgba(255,255,255,0.06)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(4,3,14,0.62)');
    context.fillStyle = shade;
    context.fillRect(-radius, -radius, radius * 2, radius * 2);
    context.restore();
  }

  function drawRings(world, radius, front, time) {
    if (world.type !== 'ringed') return;
    context.save();
    context.translate(world.x, world.y);
    context.rotate(-0.32);
    if (front) {
      context.beginPath();
      context.rect(-radius * 2.2, 0, radius * 4.4, radius * 1.2);
      context.clip();
    } else {
      context.beginPath();
      context.rect(-radius * 2.2, -radius * 1.2, radius * 4.4, radius * 1.2);
      context.clip();
    }
    for (let i = 0; i < 4; i += 1) {
      context.strokeStyle = i % 2 === 0 ? 'rgba(230,201,255,0.5)' : 'rgba(170,130,210,0.32)';
      context.lineWidth = 2.4 - i * 0.3;
      context.beginPath();
      context.ellipse(0, 0, radius * (1.55 + i * 0.18), radius * (0.44 + i * 0.05), 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
  }

  function drawScanRing(world, time) {
    const r = world.radius + 12;
    const scanning = world.scan > 0 && world.scan < 1;
    if (world.charted) {
      context.strokeStyle = 'rgba(79,214,194,0.28)';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(world.x, world.y, r, 0, Math.PI * 2);
      context.stroke();
      return;
    }
    context.save();
    context.strokeStyle = scanning ? 'rgba(79,214,194,0.85)' : 'rgba(159,149,189,0.5)';
    context.lineWidth = scanning ? 2 : 1.3;
    context.setLineDash(scanning ? [] : [4, 6]);
    context.lineDashOffset = -time * 14;
    context.beginPath();
    context.arc(world.x, world.y, r, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    if (world.scan > 0) {
      context.strokeStyle = C.teal;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(world.x, world.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.scan);
      context.stroke();
      const angle = -Math.PI / 2 + Math.PI * 2 * world.scan;
      context.fillStyle = '#d8fff8';
      context.beginPath();
      context.arc(world.x + Math.cos(angle) * r, world.y + Math.sin(angle) * r, 3, 0, Math.PI * 2);
      context.fill();
      const sweep = time * 5;
      context.strokeStyle = 'rgba(79,214,194,0.28)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(world.x, world.y);
      context.lineTo(world.x + Math.cos(sweep) * r, world.y + Math.sin(sweep) * r);
      context.stroke();
    }
    context.restore();
  }

  function drawWorld(world, time, state) {
    drawRings(world, world.radius, false, time);
    drawScanRing(world, time);
    context.save();
    context.translate(world.x, world.y);
    if (world.charted) {
      const glowColor = world.relic && !world.relicTaken ? 'rgba(255,200,87,0.16)' : 'rgba(79,214,194,0.10)';
      const halo = context.createRadialGradient(0, 0, world.radius * 0.7, 0, 0, world.radius * 2.1);
      halo.addColorStop(0, glowColor);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = halo;
      context.fillRect(-world.radius * 2.2, -world.radius * 2.2, world.radius * 4.4, world.radius * 4.4);
    }
    drawSurface(world, world.radius);
    context.restore();
    drawRings(world, world.radius, true, time);

    // Badges: a teal check when charted, a gold diamond for a known relic, a cyan dot for a crew.
    if (world.charted) {
      const bx = world.x + world.radius * 0.72;
      const by = world.y - world.radius * 0.78;
      context.fillStyle = C.teal;
      context.beginPath();
      context.arc(bx, by, 8, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#062a27';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(bx - 3.5, by);
      context.lineTo(bx - 1, by + 3);
      context.lineTo(bx + 4, by - 3.5);
      context.stroke();
    }
    if (state.card !== null && state.card.id === world.id) {
      const age = state.time - state.card.born;
      if (age >= 0 && age < 1.6) {
        const spread = world.radius + 14 + age * 46;
        context.strokeStyle = `rgba(79,214,194,${0.75 * (1 - age / 1.6)})`;
        context.lineWidth = 2.4 * (1 - age / 1.6) + 0.4;
        context.beginPath();
        context.arc(world.x, world.y, spread, 0, Math.PI * 2);
        context.stroke();
      }
    }
    if (world.revealed && !world.relicTaken) {
      const bx = world.x - world.radius * 0.8;
      const by = world.y - world.radius * 0.8;
      const pulse = 0.7 + 0.3 * Math.sin(time * 4 + world.x);
      context.fillStyle = C.gold;
      context.globalAlpha = pulse;
      context.beginPath();
      context.moveTo(bx, by - 6);
      context.lineTo(bx + 6, by);
      context.lineTo(bx, by + 6);
      context.lineTo(bx - 6, by);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    }
    if (world.crew && !world.crewRescued) {
      const bx = world.x + world.radius * 0.95;
      const by = world.y + world.radius * 0.35;
      context.fillStyle = C.cyan;
      context.globalAlpha = 0.65 + 0.35 * Math.sin(time * 4);
      context.beginPath();
      context.arc(bx, by, 5.5, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      text('!', bx, by + 0.5, 8, '#06303a', 'center', 800);
    }

    // The label is placed after every body is drawn, so it can step aside for the
    // ship or an earlier label instead of being covered by them (drawPlanetLabels).
    return {
      world,
      status: world.charted
        ? `CHARTED · ${TYPE_LABEL[world.type]}`
        : world.scan > 0 && world.scan < 1
          ? 'Survey in progress'
          : 'Unscanned world',
    };
  }

  // ---------------------------------------------------------------- labels

  const PLATE_H = 34;
  const SCAN_H = 23;

  function labelSize(label) {
    context.font = font(13.6, 700);
    const nameWidth = context.measureText(label.world.name).width;
    context.font = font(9.4, 600);
    const statusWidth = context.measureText(label.status).width;
    return {
      width: Math.max(nameWidth, statusWidth) + 20,
      height: PLATE_H + (label.world.scan > 0 && label.world.scan < 1 ? SCAN_H : 0),
    };
  }

  function overlapsRect(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function overlapsCircle(rect, circle) {
    const cx = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));
    return Math.hypot(cx - circle.x, cy - circle.y) < circle.r;
  }

  /** The nearest open quadrant for a name: below the world first, then above, right
   *  and left, clamped inside the chart. A plate never covers the ship, a planet, a
   *  panel or a label already placed; when every quadrant is crowded the least-bad
   *  one is used. `world` is the planet in screen pixels. */
  function placeLabel(label, size, world, planets, placed, avoid, ship, bounds) {
    const { width: w, height: h } = size;
    const gap = 8;
    const candidates = [
      { x: world.x - w / 2, y: world.y + world.r + gap },
      { x: world.x - w / 2, y: world.y - world.r - gap - h },
      { x: world.x + world.r + gap + 3, y: world.y - h / 2 },
      { x: world.x - world.r - gap - 3 - w, y: world.y - h / 2 },
    ];
    let fallback = null;
    for (const candidate of candidates) {
      const rect = {
        x: Math.max(bounds.left + 6, Math.min(bounds.right - 6 - w, candidate.x)),
        y: Math.max(bounds.top, Math.min(bounds.bottom - h, candidate.y)),
        w,
        h,
      };
      const clash =
        placed.some((other) => overlapsRect(rect, other)) ||
        avoid.some((other) => overlapsRect(rect, other)) ||
        overlapsCircle(rect, ship) ||
        planets.some((planet) => overlapsCircle(rect, planet));
      if (!clash) return rect;
      if (fallback === null) fallback = rect;
    }
    return fallback;
  }

  function drawPlanetLabels(labels, state, opts = {}) {
    const zoom = opts.zoom ?? 1;
    const cx = opts.cx ?? SCREEN.width / 2;
    const cy = opts.cy ?? SCREEN.height / 2;
    const toScreen = (point, radius = 0) => ({
      x: cx + (point.x - cx) * zoom,
      y: cy + (point.y - cy) * zoom,
      r: radius * zoom,
    });
    const bounds = opts.labelBounds ?? {
      left: MAP.left,
      right: MAP.right,
      top: MAP.top,
      bottom: MAP.bottom,
    };
    const avoid = opts.labelAvoid ?? [];
    const ship = toScreen(state.ship, 17 * (opts.shipScale ?? 1.18));
    const placed = [];
    for (const label of labels) {
      if (label === undefined) continue;
      const size = labelSize(label);
      const world = toScreen(label.world, label.world.radius);
      const planets = labels
        .filter((other) => other !== undefined && other.world !== label.world)
        .map((other) => toScreen(other.world, other.world.radius * 0.94));
      // The dying star is a body too: no name plate may sit on its face.
      if (opts.star !== undefined) planets.push(opts.star);
      const plate = placeLabel(label, size, world, planets, placed, avoid, ship, bounds);
      placed.push(plate);
      (window.__debugRects ??= []).push({ name: label.world.name, ...plate });
      labelPlate(plate.x, plate.y, plate.w, PLATE_H, 5);
      const center = plate.x + plate.w / 2;
      text(label.world.name, center, plate.y + 11.5, 13.6, C.cream, 'center', 700);
      text(label.status, center, plate.y + 24, 9.4, label.world.charted ? C.teal : C.muted, 'center', 600);
      if (size.height > PLATE_H) {
        const percent = Math.round(label.world.scan * 100);
        labelPlate(center - 48, plate.y + PLATE_H + 1, 96, 18, 4, 'rgba(6,20,24,0.92)', 'rgba(79,214,194,0.5)');
        text(`SCANNING ${percent}%`, center, plate.y + PLATE_H + 10, 9, C.teal, 'center', 700);
      }
    }
  }

  function drawCard(state, time) {
    if (state.card === null) return null;
    if (state.time > state.card.until) return null;
    const world = state.worlds.find((w) => w.id === state.card.id);
    if (world === undefined) return null;
    const width = 252;
    const x = MAP.left + 18;
    // Below the toast strip: the charted banner and the card never stack.
    const y = MAP.top + 44;

    context.font = font(11.2);
    const flavor = wrap(context, world.flavor, width - 24);
    // Header + name + rule + flavour lines + its own footer row, with air between
    // them so the footer can never touch the last flavour line.
    const height = 66 + flavor.length * 15 + 13;

    context.save();
    context.shadowColor = 'rgba(0,0,0,0.55)';
    context.shadowBlur = 18;
    rounded(context, x, y, width, height, 7);
    // Solid, not translucent: a rock, a ring or a label behind the card can never
    // show through its text:
    context.fillStyle = '#0d1722';
    context.fill();
    context.restore();
    rounded(context, x, y, width, height, 7);
    context.strokeStyle = C.edgeBright;
    context.lineWidth = 1.3;
    context.stroke();

    context.fillStyle = C.teal;
    context.fillRect(x, y + 8, 3, 17);
    text('WORLD CHARTED', x + 12, y + 16, 9.4, C.teal, 'left', 800);
    text(world.name, x + 12, y + 36, 17, C.cream, 'left', 700);
    text(TYPE_LABEL[world.type], x + width - 12, y + 36, 9.4, C.gold, 'right', 700);
    context.strokeStyle = 'rgba(79,214,194,0.25)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x + 12, y + 46);
    context.lineTo(x + width - 12, y + 46);
    context.stroke();
    flavor.forEach((line, index) => text(line, x + 12, y + 60 + index * 15, 11.2, C.cream, 'left', 400));
    text('+1 DATA · MISSION LOG UPDATED', x + 12, y + height - 10, 9, C.muted, 'left', 700);
    return { x, y, w: width, h: height };
  }

  // ---------------------------------------------------------------- ship and rocks

  function drawTrail(state, time, intensity = 1) {
    const ship = state.ship;
    if (!ship.thrusting || state.trail.length < 2) return;
    context.save();
    context.lineCap = 'round';
    for (let i = 1; i < state.trail.length; i += 1) {
      const a = state.trail[i - 1];
      const b = state.trail[i];
      const fade = 1 - i / state.trail.length;
      context.strokeStyle = `rgba(${ship.boosting ? '120, 220, 255' : '255, 150, 70'}, ${fade * 0.4 * intensity})`;
      context.lineWidth = fade * (ship.boosting ? 6 : 4) * Math.min(intensity, 1.4);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    context.restore();
  }

  function drawShip(state, time, scale = 1.18) {
    const ship = state.ship;
    context.save();
    context.translate(ship.x, ship.y);
    context.rotate(ship.angle);
    context.scale(scale, scale);

    if (ship.thrusting) {
      const flicker = 0.75 + 0.25 * Math.sin(time * 40);
      const length = (ship.boosting ? 30 : 19) * flicker;
      const flame = context.createLinearGradient(-8, 0, -8 - length, 0);
      flame.addColorStop(0, '#fff4d0');
      flame.addColorStop(0.4, ship.boosting ? '#8fe6f0' : '#ffb35c');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-8, -4);
      context.lineTo(-8, 4);
      context.lineTo(-8 - length, 0);
      context.closePath();
      context.fill();
    }

    context.shadowColor = ship.boosting ? 'rgba(143,230,240,0.8)' : 'rgba(255,150,80,0.5)';
    context.shadowBlur = 12;
    const body = context.createLinearGradient(-10, -8, 13, 8);
    body.addColorStop(0, '#f6e7d2');
    body.addColorStop(0.55, '#cbb9e6');
    body.addColorStop(1, '#7fe7d7');
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(15, 0);
    context.lineTo(-8, -8);
    context.lineTo(-4, 0);
    context.lineTo(-8, 8);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;

    context.fillStyle = '#2a2347';
    context.beginPath();
    context.moveTo(3, 0);
    context.lineTo(-1, -2.6);
    context.lineTo(-1, 2.6);
    context.closePath();
    context.fill();
    context.fillStyle = C.teal;
    context.beginPath();
    context.arc(4, 0, 1.7, 0, Math.PI * 2);
    context.fill();
    context.restore();

    if (state.invulnerable > 0) {
      context.strokeStyle = `rgba(255,90,74,${0.25 + 0.35 * Math.sin(time * 18)})`;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(ship.x, ship.y, 19, 0, Math.PI * 2);
      context.stroke();
    }
    if (state.fuel <= 0) {
      text('NO FUEL — DRIFTING', ship.x, ship.y - 26, 9, C.red, 'center', 800);
    }
  }

  function drawAsteroid(rock, alpha = 1) {
    context.save();
    context.globalAlpha = alpha;
    context.translate(rock.x, rock.y);
    context.rotate(rock.angle);
    context.beginPath();
    for (let i = 0; i < rock.sides; i += 1) {
      const angle = (i / rock.sides) * Math.PI * 2;
      const r = rock.r * (0.78 + 0.35 * hash(i + rock.r, rock.x));
      if (i === 0) context.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
      else context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    context.closePath();
    context.fillStyle = '#4a4558';
    context.fill();
    context.strokeStyle = '#7b748c';
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = 'rgba(190,185,205,0.28)';
    context.beginPath();
    context.arc(-rock.r * 0.25, -rock.r * 0.3, rock.r * 0.32, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---------------------------------------------------------------- cover density

  function drawWisp(wisp) {
    context.save();
    context.translate(wisp.x, wisp.y);
    context.rotate(wisp.rot);
    context.scale(1, wisp.ry / wisp.rx);
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, wisp.rx);
    gradient.addColorStop(0, `rgba(${wisp.rgb},${wisp.alpha})`);
    gradient.addColorStop(0.45, `rgba(${wisp.rgb},${wisp.alpha * 0.5})`);
    gradient.addColorStop(1, `rgba(${wisp.rgb},0)`);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(0, 0, wisp.rx, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawDistantPlanet(planet) {
    const { x, y, r } = planet;
    // Dashed survey ring, the same language the unfiled worlds use: a body on the chart
    // but not one of the twelve.
    context.save();
    context.strokeStyle = 'rgba(159,149,189,0.34)';
    context.lineWidth = 1;
    context.setLineDash([3, 5]);
    context.beginPath();
    context.arc(x, y, r + 7, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    context.restore();

    const surface = context.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    surface.addColorStop(0, planet.accent);
    surface.addColorStop(0.55, planet.color);
    surface.addColorStop(1, '#151129');
    context.fillStyle = surface;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
    const shade = context.createLinearGradient(x - r, y - r, x + r, y + r);
    shade.addColorStop(0, 'rgba(255,255,255,0.05)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(4,3,14,0.6)');
    context.save();
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = shade;
    context.fillRect(x - r, y - r, r * 2, r * 2);
    context.restore();
  }

  /** Draw the cover's decorative bodies under the star and the twelve worlds. */
  function drawCoverDecor() {
    for (const wisp of COVER_DECOR.wisps) drawWisp(wisp);
    for (const planet of COVER_DECOR.planets) drawDistantPlanet(planet);
    for (const rock of COVER_DECOR.belt) drawAsteroid(rock, 0.62);
  }

  // ---------------------------------------------------------------- HUD

  function bar(x, y, w, h, value, color, dim) {
    rounded(context, x, y, w, h, h / 2);
    context.fillStyle = 'rgba(255,255,255,0.08)';
    context.fill();
    if (value > 0) {
      rounded(context, x, y, Math.max(h, w * (value / 100)), h, h / 2);
      const gradient = context.createLinearGradient(x, y, x + w, y);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, dim);
      context.fillStyle = gradient;
      context.fill();
    }
  }

  function drawBanner(state) {
    context.fillStyle = 'rgba(12, 10, 32, 0.97)';
    context.fillRect(0, 0, SCREEN.width, LAYOUT.bannerH);
    context.strokeStyle = 'rgba(255, 122, 60, 0.4)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, LAYOUT.bannerH - 0.5);
    context.lineTo(SCREEN.width, LAYOUT.bannerH - 0.5);
    context.stroke();

    text('EMBERFALL', 18, 23, 24, C.emberHot, 'left', 800);
    text('Chart the Dying Reach Before the Star Goes Nova', 168, 24, 12, C.muted, 'left', 500);
    text('SURVEY SHIP KESTREL', 1258, 18, 10.5, C.teal, 'right', 700);
    text('SECTOR EMBER-9 · DEEP REACH', 1258, 33, 9, C.dim, 'right', 600);
  }

  function drawHud(state, time, compact = false) {
    context.fillStyle = 'rgba(16, 13, 40, 0.97)';
    context.fillRect(0, LAYOUT.hudTop, SCREEN.width, LAYOUT.hudH);
    context.strokeStyle = 'rgba(104,92,168,0.28)';
    context.beginPath();
    context.moveTo(0, LAYOUT.hudTop + LAYOUT.hudH - 0.5);
    context.lineTo(SCREEN.width, LAYOUT.hudTop + LAYOUT.hudH - 0.5);
    context.stroke();

    const lowFuel = state.fuel <= 25;
    const lowHull = state.hull <= 30;
    text('FUEL', 18, 62, 9.6, lowFuel ? C.red : C.muted, 'left', 700);
    text(String(Math.ceil(state.fuel)), 158, 61, 14, lowFuel ? C.red : C.green, 'right', 800);
    bar(18, 70, 140, 9, state.fuel, lowFuel ? '#ff5b4a' : '#4fd6c2', lowFuel ? '#a01f1c' : '#1f7a6e');

    text('HULL', 180, 62, 9.6, lowHull ? C.red : C.muted, 'left', 700);
    text(String(Math.ceil(state.hull)), 320, 61, 14, lowHull ? C.red : C.emberHot, 'right', 800);
    bar(180, 70, 140, 9, state.hull, lowHull ? '#ff5b4a' : '#ff8a4c', lowHull ? '#a01f1c' : '#a83a1c');

    const stats = [
      { x: 344, label: 'DATA', value: String(state.data), color: C.teal },
      { x: 412, label: 'RELICS', value: `${state.relics}/5`, color: C.gold },
      { x: 496, label: 'CREW', value: `${state.crews}/3`, color: C.cyan },
      { x: 574, label: 'CREDITS', value: String(state.credits), color: C.cream },
      { x: 664, label: 'CHARTED', value: `${state.charted}/12`, color: C.teal },
    ];
    for (const stat of stats) {
      text(stat.label, stat.x, 62, 9.2, C.dim, 'left', 700);
      text(stat.value, stat.x, 80, 18, stat.color, 'left', 800);
    }

    context.strokeStyle = 'rgba(104,92,168,0.3)';
    context.beginPath();
    context.moveTo(790, 54);
    context.lineTo(790, 96);
    context.stroke();
    text('MISSION CLOCK', 808, 59, 9, C.dim, 'left', 700);
    text('NOVA', 808, 80, 11, C.red, 'left', 800);
    const urgent = state.timeLeft <= 60;
    const pulse = urgent ? 1 + 0.04 * Math.sin(time * 9) : 1;
    context.save();
    context.translate(1236, 80);
    context.scale(pulse, pulse);
    // The clock is the one number on the screen that must never be missed.
    text(clockText(state.timeLeft), 0, 0, 41, urgent ? C.red : C.cream, 'right', 800, 'middle', true);
    context.restore();
    if (urgent) {
      text('STAR CRITICAL', 1236, 56, 9, C.ember, 'right', 700);
    } else {
      text('TIME TO NOVA', 1236, 56, 9, C.dim, 'right', 700);
    }

    if (!compact) {
      text(
        'Chart 12 worlds · rescue 3 crews · recover 5 relics · reach the Jump Gate before the nova.',
        SCREEN.width / 2,
        LAYOUT.objectiveY,
        12,
        C.muted,
        'center',
        500,
      );
    }
  }

  // ---------------------------------------------------------------- panels

  function drawContracts(state, time) {
    const box = LAYOUT.contracts;
    panelBox(box);
    panelHeader(box, 'CONTRACTS');
    text('CLICK TO TAKE', box.x + box.w - 10, box.y + 17, 7.6, C.dim, 'right', 600);
    const rowH = 68;
    state.contracts.forEach((contract, index) => {
      const y = box.y + 36 + index * (rowH + 4);
      const active = contract.taken && !contract.done;
      const done = contract.done;
      rounded(context, box.x + 8, y, box.w - 16, rowH, 5);
      context.fillStyle = done ? 'rgba(79,214,194,0.10)' : active ? 'rgba(255,200,87,0.07)' : 'rgba(255,255,255,0.035)';
      context.fill();
      if (active || done) {
        context.strokeStyle = done ? 'rgba(79,214,194,0.5)' : 'rgba(255,200,87,0.35)';
        context.lineWidth = 1;
        context.stroke();
      }
      text(contract.name, box.x + 16, y + 16, 13, done ? C.teal : C.cream, 'left', 700);
      text(`+${contract.reward}c`, box.x + box.w - 16, y + 16, 11.4, C.gold, 'right', 700);
      text(contract.line, box.x + 16, y + 31, 10, C.muted, 'left', 500);
      if (done) {
        text('COMPLETE', box.x + box.w - 16, y + 31, 8.8, C.teal, 'right', 800);
      } else if (active) {
        const progress = Math.min(contract.target, contractProgress(state, contract));
        text(`IN PROGRESS ${progress}/${contract.target}`, box.x + 16, y + 50, 9.4, C.gold, 'left', 700);
        const barW = box.w - 40;
        rounded(context, box.x + 16, y + 57, barW, 4, 2);
        context.fillStyle = 'rgba(255,255,255,0.09)';
        context.fill();
        rounded(context, box.x + 16, y + 57, Math.max(2, barW * (progress / contract.target)), 4, 2);
        context.fillStyle = C.gold;
        context.fill();
      } else {
        text('click to take', box.x + 16, y + 50, 9, C.dim, 'left', 500);
      }
    });
    text('Fuel is life. Ice and gas worlds refuel when charted.', box.x + 10, box.y + box.h - 14, 8.8, C.dim, 'left', 500);
  }

  function drawLog(state) {
    const box = LAYOUT.log;
    panelBox(box);
    panelHeader(box, 'MISSION LOG');
    text('WHAT WAS FOUND', box.x + box.w - 10, box.y + 17, 7.6, C.dim, 'right', 600);
    let y = box.y + 38;
    const bottom = box.y + box.h - 10;
    context.font = font(11);
    for (const entry of state.log) {
      const lines = wrap(context, entry.text, box.w - 46);
      const height = 21 + lines.length * 13.4;
      if (y + height > bottom) break;
      context.fillStyle = TONE_COLOR[entry.tone] ?? C.muted;
      context.fillRect(box.x + 10, y + 2, 2.4, 11);
      text(clockText(entry.t), box.x + 18, y + 7, 9, C.dim, 'left', 600, 'middle', true);
      lines.forEach((line, i) => {
        text(line, box.x + 18, y + 22 + i * 13.4, 11, i === 0 ? C.cream : C.muted, 'left', i === 0 ? 500 : 400);
      });
      y += height + 5;
    }
  }

  function drawMinimap(state, time) {
    const box = LAYOUT.minimap;
    panelBox(box);
    panelHeader(box, 'SECTOR MAP');
    text('THE REACH', box.x + box.w - 10, box.y + 17, 7.6, C.dim, 'right', 600);
    const inner = { x: box.x + 14, y: box.y + 36, w: box.w - 28, h: box.h - 52 };
    rounded(context, inner.x, inner.y, inner.w, inner.h, 4);
    context.fillStyle = 'rgba(6,5,20,0.75)';
    context.fill();
    context.strokeStyle = 'rgba(79,214,194,0.16)';
    context.lineWidth = 1;
    context.stroke();

    const mapX = (x) => inner.x + ((x - MAP.left) / (MAP.right - MAP.left)) * inner.w;
    const mapY = (y) => inner.y + ((y - MAP.top) / (MAP.bottom - MAP.top)) * inner.h;

    if (state.shortcut) {
      context.strokeStyle = 'rgba(255,200,87,0.35)';
      context.setLineDash([3, 3]);
      context.beginPath();
      context.moveTo(mapX(718), mapY(410));
      context.bezierCurveTo(mapX(830), mapY(386), mapX(952), mapY(402), mapX(1016), mapY(482));
      context.bezierCurveTo(mapX(1028), mapY(556), mapX(1022), mapY(632), mapX(GATE.x), mapY(GATE.y));
      context.stroke();
      context.setLineDash([]);
    }

    // The star.
    const starGlow = context.createRadialGradient(mapX(MAP.starX), mapY(MAP.starY), 1, mapX(MAP.starX), mapY(MAP.starY), 10);
    starGlow.addColorStop(0, 'rgba(255, 170, 90, 0.9)');
    starGlow.addColorStop(1, 'rgba(255, 90, 40, 0)');
    context.fillStyle = starGlow;
    context.fillRect(mapX(MAP.starX) - 10, mapY(MAP.starY) - 10, 20, 20);
    context.fillStyle = C.ember;
    context.beginPath();
    context.arc(mapX(MAP.starX), mapY(MAP.starY), 3, 0, Math.PI * 2);
    context.fill();

    for (const world of state.worlds) {
      const x = mapX(world.x);
      const y = mapY(world.y);
      context.fillStyle = world.charted ? C.teal : world.revealed ? C.gold : '#5c5478';
      context.beginPath();
      context.arc(x, y, world.charted ? 2.4 : 1.8, 0, Math.PI * 2);
      context.fill();
      if (world.revealed && !world.relicTaken) {
        context.strokeStyle = C.gold;
        context.lineWidth = 1;
        context.beginPath();
        context.arc(x, y, 4, 0, Math.PI * 2);
        context.stroke();
      }
    }

    // Gate marker.
    const gx = mapX(GATE.x);
    const gy = mapY(GATE.y);
    context.strokeStyle = state.charted >= GATE_REQUIRED ? C.teal : '#8f86ab';
    context.lineWidth = 1.2;
    context.strokeRect(gx - 2.6, gy - 2.6, 5.2, 5.2);

    // Ship.
    const sx = mapX(state.ship.x);
    const sy = mapY(state.ship.y);
    context.save();
    context.translate(sx, sy);
    context.rotate(state.ship.angle);
    context.fillStyle = C.cream;
    context.beginPath();
    context.moveTo(5, 0);
    context.lineTo(-3.4, -3);
    context.lineTo(-3.4, 3);
    context.closePath();
    context.fill();
    context.restore();
    if (Math.sin(time * 5) > 0) {
      context.strokeStyle = 'rgba(246,231,210,0.35)';
      context.lineWidth = 1;
      context.beginPath();
      context.arc(sx, sy, 5.5, 0, Math.PI * 2);
      context.stroke();
    }

    text('ORANGE STAR · TEAL CHARTED · GOLD RELIC', box.x + box.w / 2, box.y + box.h - 8, 7.4, C.dim, 'center', 600);
  }

  function drawButtons(state, time) {
    const scan = LAYOUT.scan;
    const dock = LAYOUT.dock;
    const scanHere = scanTarget(state);
    const scanNear = state.scanning === null ? null : state.worlds.find((w) => w.id === state.scanning.id);
    const nearestUncharted = state.worlds
      .filter((w) => !w.charted)
      .sort((a, b) => Math.hypot(a.x - state.ship.x, a.y - state.ship.y) - Math.hypot(b.x - state.ship.x, b.y - state.ship.y))[0];

    rounded(context, scan.x, scan.y, scan.w, scan.h, 7);
    context.fillStyle = scanHere === null && scanNear === null ? 'rgba(30,26,52,0.9)' : 'rgba(20,54,54,0.92)';
    context.fill();
    context.strokeStyle = scanHere === null && scanNear === null ? 'rgba(104,92,168,0.35)' : 'rgba(79,214,194,0.75)';
    context.lineWidth = 1.3;
    context.stroke();
    text('SCAN', scan.x + 14, scan.y + 18, 9.6, scanHere === null && scanNear === null ? C.dim : C.teal, 'left', 800);
    const scanName = scanNear !== null ? scanNear.name : scanHere !== null ? scanHere.name : nearestUncharted !== undefined ? nearestUncharted.name : 'all worlds charted';
    text(scanName, scan.x + 14, scan.y + 39, 15.5, scanHere === null && scanNear === null ? C.muted : C.cream, 'left', 700);
    const scanLine = scanNear !== null ? `SCANNING ${Math.round(scanNear.scan * 100)}%` : scanHere !== null ? 'In range · press E' : 'Fly closer to scan';
    text(scanLine, scan.x + 14, scan.y + 58, 9.2, scanHere === null && scanNear === null ? C.dim : C.teal, 'left', 600);
    roundKey(scan.x + scan.w - 42, scan.y + 10, 'E');

    const dockHere = dockTarget(state);
    rounded(context, dock.x, dock.y, dock.w, dock.h, 7);
    context.fillStyle = dockHere === null ? 'rgba(30,26,52,0.9)' : 'rgba(58,42,20,0.92)';
    context.fill();
    context.strokeStyle = dockHere === null ? 'rgba(104,92,168,0.35)' : 'rgba(255,200,87,0.75)';
    context.lineWidth = 1.3;
    context.stroke();
    text('DOCK', dock.x + 14, dock.y + 18, 9.6, dockHere === null ? C.dim : C.gold, 'left', 800);
    text(dockHere !== null ? dockHere.name : 'No dock in range', dock.x + 14, dock.y + 39, 15.5, dockHere === null ? C.muted : C.cream, 'left', 700);
    text(dockHere !== null ? (dockHere.station ? 'Refuel + repair' : 'Take the crew aboard') : 'Meridian · crew worlds', dock.x + 14, dock.y + 58, 9.2, dockHere === null ? C.dim : C.gold, 'left', 600);
    roundKey(dock.x + dock.w - 58, dock.y + 10, 'SPACE');
  }

  function roundKey(x, y, label) {
    const width = label.length > 2 ? 44 : 22;
    rounded(context, x, y, width, 17, 4);
    context.fillStyle = 'rgba(246,231,210,0.9)';
    context.fill();
    text(label, x + width / 2, y + 9, 8.4, '#161230', 'center', 800);
  }

  function drawFooter() {
    context.fillStyle = 'rgba(12, 10, 32, 0.98)';
    context.fillRect(0, SCREEN.height - LAYOUT.footerH, SCREEN.width, LAYOUT.footerH);
    context.strokeStyle = 'rgba(104,92,168,0.28)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, SCREEN.height - LAYOUT.footerH + 0.5);
    context.lineTo(SCREEN.width, SCREEN.height - LAYOUT.footerH + 0.5);
    context.stroke();
    text('WASD thrust · SHIFT boost · E scan · SPACE dock · Click autopilot', SCREEN.width / 2, SCREEN.height - 13, 11.6, '#b9aecd', 'center', 500);
    text('R restart', SCREEN.width - 16, SCREEN.height - 13, 9.4, C.dim, 'right', 500);
  }

  function drawToast(state, time) {
    if (state.toast === null || state.time > state.toast.until) return;
    const age = state.time - state.toast.born;
    context.font = font(12.4, 700);
    const width = Math.min(660, Math.max(280, context.measureText(state.toast.text).width + 170));
    const x = SCREEN.width / 2 - width / 2;
    const y = 124 + (age < 0.2 ? (0.2 - age) * 30 : 0);
    context.save();
    context.globalAlpha = Math.min(1, (state.toast.until - state.time) / 0.5);
    rounded(context, x, y, width, 28, 6);
    context.fillStyle = 'rgba(24, 18, 48, 0.96)';
    context.fill();
    context.strokeStyle = 'rgba(255, 122, 60, 0.55)';
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = C.ember;
    context.beginPath();
    context.arc(x + 15, y + 14, 3.4, 0, Math.PI * 2);
    context.fill();
    text(state.toast.text, x + 27, y + 14.5, 12.4, C.cream, 'left', 600);
    context.restore();
  }

  // ---------------------------------------------------------------- end screen

  function drawEnd(state, time) {
    context.fillStyle = 'rgba(6, 4, 18, 0.84)';
    context.fillRect(0, 0, SCREEN.width, SCREEN.height);
    const panel = { x: 244, y: 88, w: 792, h: 624 };
    context.save();
    context.shadowColor = 'rgba(0,0,0,0.6)';
    context.shadowBlur = 30;
    rounded(context, panel.x, panel.y, panel.w, panel.h, 10);
    context.fillStyle = 'rgba(16, 13, 38, 0.98)';
    context.fill();
    context.restore();
    rounded(context, panel.x, panel.y, panel.w, panel.h, 10);
    context.strokeStyle = state.result === 'escaped' ? 'rgba(79,214,194,0.6)' : 'rgba(255,91,74,0.55)';
    context.lineWidth = 1.5;
    context.stroke();

    const win = state.result === 'escaped';
    text(win ? 'NOVA ESCAPED' : 'LOST TO THE NOVA', SCREEN.width / 2, panel.y + 58, 38, win ? C.teal : C.red, 'center', 800);
    text(state.reason, SCREEN.width / 2, panel.y + 88, 12, C.muted, 'center', 500);

    text('FINAL SCORE', SCREEN.width / 2, panel.y + 124, 9.6, C.dim, 'center', 700);
    text(String(scoreValue(state)), SCREEN.width / 2, panel.y + 158, 44, C.gold, 'center', 800, 'middle', true);

    const stats = [
      ['WORLDS CHARTED', `${state.charted}/12`, C.teal],
      ['CREWS RESCUED', `${state.crews}/3`, C.cyan],
      ['RELICS RECOVERED', `${state.relics}/5`, C.gold],
      ['CREDITS EARNED', String(state.credits), C.cream],
      ['BEST STREAK', String(state.bestStreak), C.emberHot],
      ['DATA LOGGED', String(state.data), C.teal],
    ];
    const gridY = panel.y + 198;
    stats.forEach(([label, value, color], index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = panel.x + 70 + col * 228;
      const y = gridY + row * 52;
      text(label, x, y, 9.4, C.dim, 'left', 700);
      text(value, x, y + 20, 22, color, 'left', 800);
    });

    context.strokeStyle = 'rgba(104,92,168,0.35)';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(panel.x + 40, panel.y + 310);
    context.lineTo(panel.x + panel.w - 40, panel.y + 310);
    context.stroke();
    text('SECTOR RECAP — THE TWELVE WORLDS', panel.x + 44, panel.y + 330, 10, C.muted, 'left', 700);
    text(win ? 'ALL SURVEY DATA ABOARD' : 'SURVEY DATA LOST OR INCOMPLETE', panel.x + panel.w - 44, panel.y + 330, 8.6, C.dim, 'right', 600);

    state.worlds.forEach((world, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = panel.x + 46 + col * 376;
      const y = panel.y + 352 + row * 27;
      context.fillStyle = C[ { lava: 'ember', gas: 'emberHot', ocean: 'cyan', ringed: 'gold', desert: 'emberHot', ice: 'cyan', station: 'teal', barren: 'muted', crystal: 'teal', iron: 'ember', }[world.type] ] ?? C.muted;
      context.beginPath();
      context.arc(x + 4, y, 4, 0, Math.PI * 2);
      context.fill();
      text(world.name, x + 16, y, 11.8, world.charted ? C.cream : C.muted, 'left', world.charted ? 700 : 500);
      text(TYPE_LABEL[world.type], x + 126, y, 9.2, C.dim, 'left', 600);
      text(world.charted ? 'CHARTED' : 'UNCHARTED', x + 340, y, 8.8, world.charted ? C.teal : C.dim, 'right', 700);
    });

    text('Press R to fly again', SCREEN.width / 2, panel.y + panel.h - 22, 12, C.muted, 'center', 600);
  }

  function scoreValue(state) {
    return Math.round(
      state.charted * 40 +
        state.data * 15 +
        state.crews * 90 +
        state.relics * 120 +
        state.credits * 0.5 +
        state.bestStreak * 10,
    );
  }

  // ---------------------------------------------------------------- the map

  /** The chart itself. The cover passes a camera and size multipliers so the star, worlds
   *  and ship fill the frame; every other screen draws it as-is. */
  function drawMap(state, time, opts = {}) {
    const zoom = opts.zoom ?? 1;
    const cx = opts.cx ?? SCREEN.width / 2;
    const cy = opts.cy ?? SCREEN.height / 2;
    context.save();
    if (zoom !== 1) {
      context.translate(cx, cy);
      context.scale(zoom, zoom);
      context.translate(-cx, -cy);
    }
    const planetScale = opts.planetScale ?? 1;
    if (opts.decor) drawCoverDecor();
    drawShortcut(state, time);
    drawFlare(state, time);
    const star = drawStar(state, time, { scale: opts.starScale ?? 1, label: opts.starLabel !== false });
    const starLabel = star.caption;
    drawGate(state, time, { label: opts.gateLabel !== false });
    const labels = [];
    for (const world of state.worlds) {
      labels.push(drawWorld(planetScale === 1 ? world : { ...world, radius: world.radius * planetScale }, time, state));
    }
    for (const rock of state.asteroids) drawAsteroid(rock);
    drawTrail(state, time, opts.trailIntensity ?? 1);
    drawShip(state, time, opts.shipScale ?? 1.18);
    const cardRect = drawCard(state, time);
    context.restore();

    // Labels go in screen space, after the camera: their place is chosen against the
    // ship, the planets, the panels and the other labels, all in the same pixels.
    // The star's own caption counts as a panel here, so a planet label never sits on it.
    const avoid = [...(opts.labelAvoid ?? [])];
    if (starLabel !== null) {
      avoid.push({
        x: cx + (starLabel.x - cx) * zoom,
        y: cy + (starLabel.y - cy) * zoom,
        w: starLabel.w * zoom,
        h: starLabel.h * zoom,
      });
    }
    // The charted card is opaque and sits above the map: a world label must never be
    // placed on it, so its rectangle joins the guard too.
    if (cardRect !== null) {
      avoid.push({
        x: cx + (cardRect.x - cx) * zoom,
        y: cy + (cardRect.y - cy) * zoom,
        w: cardRect.w * zoom,
        h: cardRect.h * zoom,
      });
    }
    window.__debugLabels = labels.map((l) => l && l.world.name);
    const starCircle = {
      x: cx + (MAP.starX - cx) * zoom,
      y: cy + (MAP.starY - cy) * zoom,
      r: star.r * zoom,
    };
    drawPlanetLabels(labels, state, { ...opts, labelAvoid: avoid, star: starCircle });
    window.__debugDrawn = labels.length;
    window.__debugAlpha = context.globalAlpha;
  }

  // ---------------------------------------------------------------- nova vignette

  /** A dark ember vignette that creeps in from the screen edges as the clock falls
   *  under a minute, deeper under thirty seconds: a second warning beside the pulse
   *  and the red timer, so the tension does not rest on colour alone. */
  function drawNovaVignette(state, time = 0, floor = 0) {
    const left = state.timeLeft;
    if (left >= 60 && floor <= 0) return;
    const raw =
      left <= 30
        ? 0.58 + 0.42 * (1 - Math.max(0, left) / 30)
        : left < 60
          ? 0.36 + 0.26 * (1 - (left - 30) / 30)
          : 0;
    // It breathes with the star: the closing dark deepens and eases, so even the
    // vignette carries the pulse rather than sitting still.
    const urgency = Math.max(floor, raw) * (0.94 + 0.06 * Math.sin(time * 2.4));
    const gradient = context.createRadialGradient(
      SCREEN.width / 2,
      SCREEN.height / 2,
      SCREEN.height * 0.28,
      SCREEN.width / 2,
      SCREEN.height / 2,
      SCREEN.height * 0.82,
    );
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(0.6, `rgba(46, 8, 6, ${0.14 * urgency})`);
    gradient.addColorStop(1, `rgba(40, 6, 4, ${0.72 * urgency})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, SCREEN.width, SCREEN.height);

    const ember = context.createRadialGradient(
      SCREEN.width / 2,
      SCREEN.height / 2,
      SCREEN.height * 0.42,
      SCREEN.width / 2,
      SCREEN.height / 2,
      SCREEN.height * 0.8,
    );
    ember.addColorStop(0, 'rgba(255, 70, 30, 0)');
    ember.addColorStop(1, `rgba(255, 64, 30, ${0.2 * urgency})`);
    context.fillStyle = ember;
    context.fillRect(0, 0, SCREEN.width, SCREEN.height);
  }

  // ---------------------------------------------------------------- cover

  /** The cover is the game in action: the chart at camera scale, one slim contracts strip and
   *  a three-line log in a corner, so the world owns the frame instead of the interface. */
  function drawCoverContracts(state) {
    const chips = [];
    context.font = font(9.2, 700);
    for (const contract of state.contracts) {
      if (!contract.taken) continue;
      const name = contract.name.toUpperCase();
      const value = `${Math.min(contract.target, contractProgress(state, contract))}/${contract.target}`;
      chips.push({ name, value, done: contract.done, width: context.measureText(name).width + 6 + context.measureText(value).width });
    }
    const content = chips.reduce((sum, chip) => sum + chip.width + 22, 0);
    const box = { x: 14, y: 108, w: 92 + content + 4, h: 28 };
    rounded(context, box.x, box.y, box.w, box.h, 6);
    context.fillStyle = 'rgba(11,9,28,0.86)';
    context.fill();
    context.strokeStyle = C.edge;
    context.lineWidth = 1;
    context.stroke();
    text('CONTRACTS', box.x + 12, box.y + 15, 8.2, C.gold, 'left', 800);
    let x = box.x + 92;
    for (const chip of chips) {
      text(chip.name, x, box.y + 15, 9.2, C.cream, 'left', 700);
      x += context.measureText(chip.name).width + 6;
      text(chip.value, x, box.y + 15, 9.2, chip.done ? C.teal : C.gold, 'left', 700);
      x += context.measureText(chip.value).width + 22;
    }
  }

  function drawCoverLog(state) {
    const box = { x: 14, y: 682, w: 344, h: 86 };
    rounded(context, box.x, box.y, box.w, box.h, 7);
    context.fillStyle = 'rgba(11,9,28,0.86)';
    context.fill();
    context.strokeStyle = C.edge;
    context.lineWidth = 1;
    context.stroke();
    text('MISSION LOG', box.x + 12, box.y + 15, 8.2, C.teal, 'left', 800);
    let y = box.y + 36;
    for (const entry of state.log.slice(0, 3)) {
      context.fillStyle = TONE_COLOR[entry.tone] ?? C.muted;
      context.fillRect(box.x + 12, y - 4, 2, 9);
      text(clockText(entry.t), box.x + 20, y, 8.4, C.dim, 'left', 600, 'middle', true);
      context.font = font(10.2);
      text(clipText(context, entry.text, box.w - 62), box.x + 54, y, 10.2, C.cream, 'left', 500);
      y += 18;
    }
  }

  function drawCover(state, time) {
    const zoom = 1.15;
    const cx = 632;
    const cy = 445;
    const toScreen = (x, y) => ({ x: cx + (x - cx) * zoom, y: cy + (y - cy) * zoom });
    const decorAvoid = COVER_DECOR.planets.map((planet) => {
      const center = toScreen(planet.x, planet.y);
      const r = (planet.r + 10) * zoom;
      return { x: center.x - r, y: center.y - r, w: r * 2, h: r * 2 };
    });
    drawMap(state, time, {
      zoom,
      cx,
      cy,
      planetScale: 1.24,
      starScale: 1.5,
      pulseBoost: 1.55,
      decor: true,
      starLabel: false,
      gateLabel: false,
      shipScale: 2,
      trailIntensity: 2.2,
      labelBounds: { left: 6, right: SCREEN.width - 6, top: 100, bottom: SCREEN.height - 30 },
      labelAvoid: [
        { x: 12, y: 106, w: 370, h: 31 },
        { x: 12, y: 680, w: 348, h: 90 },
        ...decorAvoid,
      ],
    });
    drawNovaVignette(state, time, 0.24);
    drawBanner(state);
    drawHud(state, time, true);
    drawCoverContracts(state);
    drawCoverLog(state);
    drawFooter();
  }

  // ---------------------------------------------------------------- frame

  function draw(state, screen, time = 0) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#05040f';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawBackground(time);

    if (screen === 'cover') {
      drawCover(state, time);
      return;
    }

    drawMap(state, time);
    drawNovaVignette(state);

    drawBanner(state);
    drawHud(state, time);
    drawContracts(state, time);
    drawLog(state);
    drawMinimap(state, time);
    drawButtons(state, time);
    drawToast(state, time);
    drawFooter();

    if (screen === 'end') drawEnd(state, time);
  }

  function toWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  /** Which interactive thing is at a logical point, if any. */
  function hitTest(x, y, state) {
    const box = LAYOUT.contracts;
    for (let index = 0; index < state.contracts.length; index += 1) {
      const ry = box.y + 36 + index * 72;
      if (x >= box.x + 8 && x <= box.x + box.w - 8 && y >= ry && y <= ry + 68) return { type: 'contract', index };
    }
    const scan = LAYOUT.scan;
    if (x >= scan.x && x <= scan.x + scan.w && y >= scan.y && y <= scan.y + scan.h) return { type: 'scan' };
    const dock = LAYOUT.dock;
    if (x >= dock.x && x <= dock.x + dock.w && y >= dock.y && y <= dock.y + dock.h) return { type: 'dock' };
    return null;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, resize, toWorld, hitTest };
}

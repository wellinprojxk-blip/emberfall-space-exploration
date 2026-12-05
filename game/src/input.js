// Keyboard and mouse, in the game's own logical coordinates. The module reads events; main.js
// asks it each frame for held keys, presses that happened since the last frame, and clicks.
export function createInput(canvas, toWorld) {
  const held = new Set();
  const pressed = new Set();
  const clicks = [];
  const pointer = { x: 0, y: 0, down: false, inside: false };

  const THRUST_KEYS = new Set(['KeyW', 'ArrowUp']);
  const BACK_KEYS = new Set(['KeyS', 'ArrowDown']);
  const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
  const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (['Space', 'KeyE', 'KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
      }
      return;
    }
    held.add(event.code);
    pressed.add(event.code);
    if (['Space', 'KeyE', 'KeyW', 'ArrowUp', 'KeyS', 'ArrowDown', 'KeyA', 'ArrowLeft', 'KeyD', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  window.addEventListener('blur', () => {
    held.clear();
    pointer.down = false;
  });

  function move(event) {
    const point = toWorld(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
  }

  window.addEventListener('mousemove', move);

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    move(event);
    pointer.down = true;
    clicks.push({ x: pointer.x, y: pointer.y });
  });

  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) pointer.down = false;
  });

  canvas.addEventListener('mouseleave', () => {
    pointer.inside = false;
    pointer.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** One frame's control snapshot for the ship. */
    control() {
      let turn = 0;
      if ([...LEFT_KEYS].some((key) => held.has(key))) turn -= 1;
      if ([...RIGHT_KEYS].some((key) => held.has(key))) turn += 1;
      const forward = [...THRUST_KEYS].some((key) => held.has(key));
      const back = [...BACK_KEYS].some((key) => held.has(key));
      const boost = held.has('ShiftLeft') || held.has('ShiftRight');
      return {
        turn,
        forward,
        back,
        boost,
        mouse: { down: pointer.down && pointer.inside, x: pointer.x, y: pointer.y },
      };
    },
    /** Whether a key was pressed since the last frame. */
    pressed(code) {
      return pressed.has(code);
    },
    /** The clicks made since the last frame, then forget them. */
    takeClicks() {
      const out = clicks.slice();
      clicks.length = 0;
      return out;
    },
    /** Call once at the end of a frame. */
    endFrame() {
      pressed.clear();
    },
    pointer,
  };
}

// Ember Circuit — keyboard input.
// One job: track which driving keys are held, and expose one-shot
// presses (Enter to start, R to restart, M to mute) to the game loop.

const KEYS = {
  up: false,
  down: false,
  left: false,
  right: false,
  enter: false,
  restart: false,
};

const KEY_MAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'enter',
  NumpadEnter: 'enter',
  KeyR: 'restart',
};

const pressedOnce = new Set();

window.addEventListener('keydown', (event) => {
  const name = KEY_MAP[event.code];
  if (!name) return;
  event.preventDefault();
  if (!KEYS[name]) pressedOnce.add(name);
  KEYS[name] = true;
});

window.addEventListener('keyup', (event) => {
  const name = KEY_MAP[event.code];
  if (!name) return;
  KEYS[name] = false;
});

// True once for the first frame the key is seen down, then consumed.
function wasPressed(name) {
  if (pressedOnce.has(name)) {
    pressedOnce.delete(name);
    return true;
  }
  return false;
}

// Clear any queued presses (used when a shot setup takes over).
function clearPresses() {
  pressedOnce.clear();
}

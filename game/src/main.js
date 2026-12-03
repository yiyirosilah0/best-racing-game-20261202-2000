// Ember Circuit — the game loop.
// One job: own the race state (menu, countdown, racing, finished),
// step the cars, keep the positions, drive the camera, and paint each
// frame. Everything visible comes from render.js; every rule about
// laps, timing and finishing lives here.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  state: 'menu',
  cars: [],
  raceTime: 0,
  countdownLeft: 0,
  countdownStep: 0,
  position: 1,
  camera: { x: 0, y: 0 },
  shot: null,
  frozen: false,
  lastStamp: 0,
};

function resetRace() {
  game.cars = DRIVERS.map((driver, i) => makeCar(driver, i));
  game.raceTime = 0;
  game.countdownLeft = 0;
  game.countdownStep = 0;
  game.position = 1;
  game.state = 'menu';
  game.shot = null;
  game.frozen = false;
  game.cars.forEach((car) => {
    car.lapStartTime = 0;
  });
  updatePositions(game);
  snapCamera();
}

function startRace() {
  game.state = 'countdown';
  game.countdownLeft = 3 * RACE.countdownStepMs;
  game.countdownStep = 0;
  game.raceTime = 0;
  game.cars.forEach((car) => {
    car.lapStartTime = 0;
    car.speed = 0;
  });
  clearPresses();
}

// Rank the cars by progress (finished cars by their finish time first).
function updatePositions(g) {
  const order = [...g.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  g.position = order.indexOf(g.cars[0]) + 1;
}

function snapCamera() {
  const player = game.cars[0];
  game.camera.x = player.x - VIEW.width / 2;
  game.camera.y = player.y - VIEW.height / 2;
}

function step(dt) {
  // A frozen shot never advances: the frame stays exactly as set up.
  if (game.frozen) return;
  if (game.state === 'countdown') {
    game.countdownLeft -= dt * 1000;
    const stepIndex = 3 - Math.ceil(game.countdownLeft / RACE.countdownStepMs);
    game.countdownStep = Math.max(0, Math.min(3, stepIndex));
    if (game.countdownLeft <= 0) {
      game.state = 'racing';
      game.raceTime = 0;
      game.cars.forEach((car) => {
        car.lapStartTime = 0;
      });
    }
    return;
  }
  if (game.state !== 'racing') return;

  game.raceTime += dt * 1000;
  const player = game.cars[0];

  // Player input.
  const throttle = (KEYS.up ? 1 : 0) + (KEYS.down ? -1 : 0);
  const steer = (KEYS.left ? -1 : 0) + (KEYS.right ? 1 : 0);
  stepCarPhysics(player, throttle, steer, dt);

  // Rivals drive themselves.
  for (let i = 1; i < game.cars.length; i++) {
    stepCarAI(game.cars[i], dt);
  }
  separateCars(game.cars);

  // Laps, timing and finishing.
  for (const car of game.cars) {
    stepCarProgress(car, game.raceTime);
    if (!car.finished && car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = game.raceTime;
    }
  }
  updatePositions(game);

  // The race ends when the player crosses the line.
  if (player.finished) {
    game.state = 'finished';
  }

  // Smooth camera follow with a little lookahead.
  const look = 90;
  const tx = player.x + Math.cos(player.heading) * look - VIEW.width / 2;
  const ty = player.y + Math.sin(player.heading) * look - VIEW.height / 2;
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 4);
}

function render() {
  ctx.save();
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (game.state === 'menu') {
    // Menu over a slow pan of the circuit.
    const t = performance.now() / 1000;
    game.camera.x = WORLD.width / 2 - VIEW.width / 2 + Math.cos(t * 0.08) * 500;
    game.camera.y = WORLD.height / 2 - VIEW.height / 2 + Math.sin(t * 0.06) * 300;
  }
  ctx.translate(-Math.round(game.camera.x), -Math.round(game.camera.y));
  drawGrass(ctx, game.camera);
  drawTrack(ctx);
  drawDecorations(ctx);
  for (const car of game.cars) drawCar(ctx, car);
  ctx.restore();

  if (game.state !== 'menu') drawHUD(ctx, game);
  if (game.state === 'menu') drawMenu(ctx);
  if (game.state === 'countdown') drawCountdown(ctx, game.countdownStep);
  if (game.state === 'finished') drawResults(ctx, game);
}

function frame(stamp) {
  const dt = Math.min(0.05, (stamp - game.lastStamp) / 1000 || 0.016);
  game.lastStamp = stamp;
  if (game.state === 'menu' && (wasPressed('enter') || mouseClicked)) {
    mouseClicked = false;
    startRace();
  }
  if (wasPressed('restart') && game.state !== 'menu') {
    resetRace();
  }
  step(dt);
  render();
  requestAnimationFrame(frame);
}

let mouseClicked = false;
canvas.addEventListener('mousedown', () => {
  mouseClicked = true;
});

// Boot: build the grid, honour a ?shot= setup, and run.
resetRace();
const params = new URLSearchParams(window.location.search);
applyShot(game, params.get('shot'));
if (game.shot) snapCamera();
requestAnimationFrame((stamp) => {
  game.lastStamp = stamp;
  requestAnimationFrame(frame);
});

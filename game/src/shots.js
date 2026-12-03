// Ember Circuit — screenshot setups.
// One job: put the race into a fixed, readable state for each named
// screenshot, so the shots are reproducible. A shot never needs input:
// the game renders its state the moment the page loads with ?shot=<name>.

// Place a car at a distance along the loop from the start line, on a
// chosen side of the road, already moving at a chosen speed.
function placeCarAt(car, metresFromLine, lateral, speedKmh, lap) {
  const distance = metresFromLine;
  const samples = Math.round(distance / TRACK.sampleStep);
  const index = samples % TRACK_COUNT;
  const spot = pointOnTrack(index, lateral);
  car.x = spot.x;
  car.y = spot.y;
  car.heading = spot.heading;
  car.speed = speedKmh / SPEED_SCALE;
  car.sampleIndex = index;
  car.lap = lap;
  car.lapDist = (index * TRACK.sampleStep + TRACK_LENGTH) % TRACK_LENGTH;
  car.totalProgress = (lap - 1) * TRACK_LENGTH + car.lapDist;
  car.lapStartTime = 0;
  car.nextCheckpoint = index >= CHECKPOINTS[0] ? 1 : 0;
  if (index >= CHECKPOINTS[1]) car.nextCheckpoint = 2;
  if (index >= CHECKPOINTS[2]) car.nextCheckpoint = 0;
}

// The four shots, in the order they ship in screenshots/.
const SHOTS = {
  // The grid, on the finish line, countdown on "3".
  start(game) {
    game.state = 'countdown';
    game.countdownLeft = 3 * RACE.countdownStepMs;
    game.raceTime = 0;
    game.cars.forEach((car, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const behind = 90 + row * 70;
      const index = (TRACK_COUNT - Math.round(behind / TRACK.sampleStep) + TRACK_COUNT) % TRACK_COUNT;
      const spot = pointOnTrack(index, col === 0 ? -34 : 34);
      car.x = spot.x;
      car.y = spot.y;
      car.heading = spot.heading;
      car.speed = 0;
      car.sampleIndex = index;
      car.lap = 1;
      car.lapDist = 0;
      car.totalProgress = 0;
      car.nextCheckpoint = 0;
      car.lapStartTime = 0;
    });
  },
  // Mid-race: lap 2, player chasing through a fast corner at speed.
  play(game) {
    game.state = 'racing';
    game.raceTime = 74200;
    const mid = Math.floor(TRACK_COUNT * 0.42);
    placeCarAt(game.cars[1], mid * TRACK.sampleStep, -20, 188, 2);
    placeCarAt(game.cars[0], (mid - 26) * TRACK.sampleStep, 26, 176, 2);
    placeCarAt(game.cars[2], (mid - 70) * TRACK.sampleStep, -30, 171, 2);
    placeCarAt(game.cars[3], (mid + 40) * TRACK.sampleStep, 18, 179, 2);
    game.cars.forEach((car) => {
      car.lapStartTime = 45200;
      car.bestLap = 61200 + (car.isPlayer ? 2400 : 0);
      car.lastLapTime = 61800;
    });
    game.cars[0].bestLap = 60900;
  },
  // Final lap: the player leads, diving for the finish line.
  final(game) {
    game.state = 'racing';
    game.raceTime = 148300;
    const nearLine = TRACK_LENGTH - 620;
    placeCarAt(game.cars[0], nearLine, -14, 203, 3);
    placeCarAt(game.cars[2], nearLine - 260, 30, 196, 3);
    placeCarAt(game.cars[1], nearLine - 480, -28, 191, 3);
    placeCarAt(game.cars[3], nearLine - 700, 22, 188, 3);
    game.cars.forEach((car) => {
      car.lapStartTime = 102400;
      car.bestLap = 58400;
      car.lastLapTime = 59100;
    });
    game.cars[0].bestLap = 57800;
  },
  // The race is done: the results board over the parked cars.
  end(game) {
    game.state = 'finished';
    game.raceTime = 184900;
    const times = [184900, 187400, 189100, 193600];
    game.cars.forEach((car, i) => {
      const behind = 60 + i * 70;
      const index = (TRACK_COUNT - Math.round(behind / TRACK.sampleStep) + TRACK_COUNT) % TRACK_COUNT;
      const spot = pointOnTrack(index, i % 2 === 0 ? -30 : 30);
      car.x = spot.x;
      car.y = spot.y;
      car.heading = spot.heading;
      car.speed = 0;
      car.sampleIndex = index;
      car.lap = 4;
      car.lapDist = 0;
      car.totalProgress = 3 * TRACK_LENGTH;
      car.finished = true;
      car.finishTime = times[i];
      car.bestLap = 57400 + i * 900;
      car.lastLapTime = 58100 + i * 700;
    });
  },
};

// Apply a named shot, if the page was opened with ?shot=<name>. A shot
// freezes the race so the frame stays exactly as set up: no physics,
// no clock, no drifting cars.
function applyShot(game, name) {
  if (name && SHOTS[name]) {
    SHOTS[name](game);
    game.shot = name;
    game.frozen = true;
    updatePositions(game);
  }
}

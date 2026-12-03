// Ember Circuit — cars.
// One job: the car state, the arcade driving physics, the rival AI that
// follows the centreline, and car-to-car nudges. No drawing here —
// render.js owns every pixel.

// A fresh car on the grid, just behind the start/finish line.
function makeCar(driver, gridSlot) {
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2;
  const behind = 90 + row * 70;
  const index = (TRACK_COUNT - Math.round(behind / TRACK.sampleStep) + TRACK_COUNT) % TRACK_COUNT;
  const lateral = col === 0 ? -34 : 34;
  const spot = pointOnTrack(index, lateral);
  return {
    name: driver.name,
    color: driver.color,
    dark: driver.dark,
    isPlayer: driver.isPlayer,
    x: spot.x,
    y: spot.y,
    heading: spot.heading,
    speed: 0,
    steer: 0,
    sampleIndex: index,
    lap: 1,
    lapDist: 0,
    progress: 0,
    totalProgress: 0,
    nextCheckpoint: 0,
    finished: false,
    finishTime: null,
    bestLap: null,
    lapStartTime: 0,
    lastLapTime: null,
    offTrack: false,
    aiOffset: (driver.isPlayer ? 0 : (gridSlot - 1.5) * 14),
    aiSkill: driver.isPlayer ? 1 : 0.9 + (gridSlot % 3) * 0.04,
    dust: 0,
  };
}

// One physics step for a car driven by raw inputs (-1..1 throttle/steer).
function stepCarPhysics(car, throttle, steer, dt) {
  const near = nearestSampleIndex(car.x, car.y);
  const onAsphalt = near.dist <= TRACK.halfWidth;
  const offRoad = near.dist > TRACK.halfWidth + 10;
  car.offTrack = offRoad;

  // Top speed and grip fall off the asphalt.
  const top = offRoad ? CAR.topSpeed * TRACK.offTrackSlowdown : CAR.topSpeed;
  const grip = offRoad ? CAR.offTrackGrip : CAR.grip;

  if (throttle > 0) {
    car.speed += CAR.accel * throttle * dt;
  } else if (throttle < 0) {
    if (car.speed > 30) {
      car.speed -= CAR.brake * dt;
    } else {
      car.speed += CAR.accel * 0.45 * throttle * dt;
    }
  }
  // Drag and the off-track bog-down.
  car.speed -= car.speed * CAR.drag * dt;
  if (offRoad && car.speed > 0) car.speed -= 260 * dt;
  if (car.speed > top) car.speed = top;
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;

  // Steering bites harder the faster the car goes, up to a point.
  const steerAuthority = Math.min(1, Math.abs(car.speed) / 200);
  const turnRate = steer * grip * steerAuthority * (car.speed >= 0 ? 1 : -1);
  car.heading += turnRate * dt;
  car.steer = steer;

  car.x += Math.cos(car.heading) * car.speed * dt;
  car.y += Math.sin(car.heading) * car.speed * dt;

  // The wall: push the car back inside the barrier and bleed speed.
  const after = nearestSampleIndex(car.x, car.y);
  const limit = TRACK.halfWidth + TRACK.wallMargin;
  if (after.dist > limit) {
    const s = TRACK_SAMPLES[after.index];
    const dx = car.x - s.x;
    const dy = car.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    car.x = s.x + (dx / d) * limit;
    car.y = s.y + (dy / d) * limit;
    car.speed *= 0.55;
  }

  // Dust puffs when sliding off the asphalt.
  if (offRoad && Math.abs(car.speed) > 120) {
    car.dust = Math.min(1, car.dust + dt * 3);
  } else {
    car.dust = Math.max(0, car.dust - dt * 2);
  }
}

// Rival AI: steer toward a point ahead on the centreline, brake for
// corners, hold a personal racing line.
function stepCarAI(car, dt) {
  const lookAhead = 26 + Math.abs(car.speed) * 0.055;
  const ahead = Math.round(lookAhead / TRACK.sampleStep);
  const target = pointOnTrack(car.sampleIndex + ahead, car.aiOffset);
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake when the road ahead bends sharply.
  let corner = 0;
  for (let k = 0; k < 8; k++) {
    corner = Math.max(corner, TRACK_SAMPLES[(car.sampleIndex + ahead + k * 6) % TRACK_COUNT].curve);
  }
  const cornerSpeed = 620 - Math.min(1, corner * 2.2) * 330;
  const throttle = car.speed < cornerSpeed * car.aiSkill ? 1 : 0.25;
  stepCarPhysics(car, throttle, steer, dt);
}

// Advance a car's lap/progress bookkeeping after it moves. Progress only
// counts while the car is near the asphalt, so cutting the infield
// gains nothing; a lap only counts after all checkpoints in order, and
// only after a full loop's distance has been driven from the grid.
function stepCarProgress(car, raceTime) {
  const near = nearestSampleIndex(car.x, car.y);
  const nearTrack = near.dist <= TRACK.halfWidth + 80;
  if (!nearTrack) return;

  let delta = near.index - car.sampleIndex;
  if (delta > TRACK_COUNT / 2) delta -= TRACK_COUNT;
  if (delta < -TRACK_COUNT / 2) delta += TRACK_COUNT;
  // A single frame can only move a car so far; clamp teleport jumps.
  delta = Math.max(-40, Math.min(40, delta));
  car.sampleIndex = ((near.index % TRACK_COUNT) + TRACK_COUNT) % TRACK_COUNT;
  car.progress = car.sampleIndex / TRACK_COUNT;

  // Distance driven inside this lap, from the grid, never below zero.
  car.lapDist = Math.max(0, car.lapDist + delta * TRACK.sampleStep);

  // Checkpoint gate for lap counting.
  const cp = CHECKPOINTS[car.nextCheckpoint];
  const crossed = car.sampleIndex >= cp &&
    (car.sampleIndex - cp) < TRACK_COUNT / 4;
  if (crossed) {
    car.nextCheckpoint = (car.nextCheckpoint + 1) % CHECKPOINTS.length;
  }

  // Crossed the line with every checkpoint done and a full loop driven.
  // The upper bound stops one crossing from ever counting twice.
  if (car.nextCheckpoint === 0 && car.lapDist >= TRACK_LENGTH * 0.95 &&
      car.lapDist < TRACK_LENGTH * 1.5 && car.sampleIndex < 80) {
    const lapTime = raceTime - car.lapStartTime;
    car.lastLapTime = lapTime;
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapDist -= TRACK_LENGTH;
    car.lapStartTime = raceTime;
  }
  car.totalProgress = (car.lap - 1) * TRACK_LENGTH + car.lapDist;
}

// Gentle circle push-apart so cars cannot drive through each other.
function separateCars(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        a.speed *= 0.985;
        b.speed *= 0.985;
      }
    }
  }
}

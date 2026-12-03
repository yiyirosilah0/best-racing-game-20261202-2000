// Ember Circuit — rendering.
// One job: draw everything. The world (grass, track, kerbs, start
// line, decorations), the cars, and the HUD (lap, speed, time, best,
// position, minimap). No game logic lives here.

// Fixed decorations, placed once so the world looks the same every run.
const TREES = [];
const TIRE_STACKS = [];
(function seedDecorations() {
  let seed = 20261202;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 46; i++) {
    const x = 80 + rand() * (WORLD.width - 160);
    const y = 80 + rand() * (WORLD.height - 160);
    if (nearestSampleIndex(x, y).dist > 190) TREES.push({ x, y, r: 16 + rand() * 14 });
  }
  for (let i = 0; i < 18; i++) {
    const x = 80 + rand() * (WORLD.width - 160);
    const y = 80 + rand() * (WORLD.height - 160);
    const d = nearestSampleIndex(x, y).dist;
    if (d > 110 && d < 170) TIRE_STACKS.push({ x, y });
  }
})();

function drawGrass(ctx, cam) {
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
  // Mown stripes across the whole world, cheap and readable.
  ctx.fillStyle = PALETTE.grassB;
  const stripe = 130;
  const startStripe = Math.max(0, Math.floor(cam.y / stripe) * stripe);
  for (let y = startStripe; y < cam.y + VIEW.height + stripe; y += stripe * 2) {
    ctx.fillRect(cam.x, y, VIEW.width, stripe);
  }
  // Sandy runoff patches outside a few corners.
  ctx.fillStyle = PALETTE.sand;
  for (const t of TIRE_STACKS) {
    ctx.beginPath();
    ctx.arc(t.x, t.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx) {
  const n = TRACK_COUNT;
  // Asphalt ribbon: stroke the centreline wide and dark.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = (TRACK.halfWidth + 8) * 2;
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  // Edge lines.
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.lineWidth = 3;
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const x = s.x + nx * (TRACK.halfWidth - 4);
    const y = s.y + ny * (TRACK.halfWidth - 4);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const x = s.x - nx * (TRACK.halfWidth - 4);
    const y = s.y - ny * (TRACK.halfWidth - 4);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  // Red/white kerbs on the outside of the corners.
  for (let i = 0; i < n; i += 2) {
    const s = TRACK_SAMPLES[i];
    if (s.curve < 0.35) continue;
    const nx = -Math.sin(s.heading);
    const ny = Math.cos(s.heading);
    const side = s.curve > 0 ? 1 : -1;
    const block = Math.floor(i / 16) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
    ctx.fillStyle = block;
    ctx.fillRect(
      s.x + nx * side * (TRACK.halfWidth + 2) - 7,
      s.y + ny * side * (TRACK.halfWidth + 2) - 7,
      14, 14
    );
  }
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(245, 242, 232, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx);
}

// The checkered start/finish band across the asphalt at sample 0.
function drawStartLine(ctx) {
  const s = TRACK_SAMPLES[0];
  const nx = -Math.sin(s.heading);
  const ny = Math.cos(s.heading);
  const tx = Math.cos(s.heading);
  const ty = Math.sin(s.heading);
  const cell = 15;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = -4; c < 4; c++) {
      const even = (r + c) % 2 === 0;
      ctx.fillStyle = even ? '#111111' : '#f5f2e8';
      const cx = s.x + tx * (r * cell - cell) + nx * (c * cell);
      const cy = s.y + ty * (r * cell - cell) + ny * (c * cell);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.heading);
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
  // "START" painted on the asphalt just past the line.
  ctx.save();
  ctx.translate(s.x + tx * 46, s.y + ty * 46);
  ctx.rotate(s.heading);
  ctx.fillStyle = PALETTE.lineWhite;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START', 0, 9);
  ctx.restore();
}

function drawDecorations(ctx) {
  // Trees: dark canopy with a light rim.
  for (const t of TREES) {
    ctx.fillStyle = '#3f7a34';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5da24a';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tyre stacks: three dark rings each.
  for (const t of TIRE_STACKS) {
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k === 2 ? '#1c1c1e' : '#2e2e32';
      ctx.beginPath();
      ctx.arc(t.x + (k - 1) * 9, t.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#55555a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 3, -CAR.width / 2 + 4, CAR.length, CAR.width, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 8);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2, -CAR.width / 2, 10, CAR.width, 8);
  ctx.fill();
  // Cabin + windshield.
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.roundRect(-8, -CAR.width / 2 + 4, 18, CAR.width - 8, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.75)';
  ctx.fillRect(6, -CAR.width / 2 + 6, 4, CAR.width - 12);
  // Racing stripe and number.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(-CAR.length / 2 + 12, -2, CAR.length - 24, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(car.isPlayer ? '1' : car.name[0], -CAR.length / 2 + 20, 5);
  // Headlights.
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(CAR.length / 2 - 3, -CAR.width / 2 + 3, 3, 5);
  ctx.fillRect(CAR.length / 2 - 3, CAR.width / 2 - 8, 3, 5);
  ctx.restore();
  // Off-track dust.
  if (car.dust > 0.05) {
    ctx.fillStyle = 'rgba(217, 179, 128, ' + (car.dust * 0.55).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(car.x - Math.cos(car.heading) * 26, car.y - Math.sin(car.heading) * 26, 14 + car.dust * 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Small panel helper for the HUD.
function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = total % 1000;
  return m + ':' + String(s).padStart(2, '0') + '.' + String(milli).padStart(3, '0');
}

function drawHUD(ctx, game) {
  const player = game.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * SPEED_SCALE);

  // Top-left: lap and position.
  hudPanel(ctx, 16, 14, 210, 64);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 30, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  const lapText = Math.min(player.lap, RACE.laps) + '/' + RACE.laps;
  ctx.fillText(lapText, 30, 64);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('POS', 140, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(game.position + '/' + RACE.cars, 140, 64);

  // Top-center: speed.
  hudPanel(ctx, VIEW.width / 2 - 105, 14, 210, 64);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), VIEW.width / 2, 52);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW.width / 2, 70);

  // Top-right: race time and best lap.
  hudPanel(ctx, VIEW.width - 226, 14, 210, 64);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIME', VIEW.width - 212, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(formatTime(game.raceTime), VIEW.width - 212, 60);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('BEST  ' + formatTime(player.bestLap), VIEW.width - 30, 34);

  // Bottom-left: minimap of the circuit with the cars on it.
  const mapW = 190;
  const mapH = 124;
  const mapX = 16;
  const mapY = VIEW.height - mapH - 16;
  hudPanel(ctx, mapX, mapY, mapW, mapH);
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  ctx.strokeStyle = '#f5f2e8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  TRACK_SAMPLES.forEach((s, i) => {
    const x = mapX + s.x * sx;
    const y = mapY + s.y * sy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of game.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(mapX + car.x * sx, mapY + car.y * sy, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Bottom-center: controls hint.
  ctx.fillStyle = 'rgba(12, 14, 20, 0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Arrows / WASD to drive  ·  R to restart  ·  3 laps, checkpoints stop corner-cutting', VIEW.width / 2, VIEW.height - 24);

  // Last-lap flash.
  if (player.lap === RACE.laps && game.state === 'racing') {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL LAP', VIEW.width / 2, 108);
  }
}

function drawMenu(ctx) {
  ctx.fillStyle = 'rgba(10, 10, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER CIRCUIT', VIEW.width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('A sunset grand prix — 3 laps, 4 cars, one checkered line', VIEW.width / 2, 268);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#e8e4d8';
  ctx.fillText('Drive with Arrow keys or WASD  ·  Brake with Down / S  ·  R restarts the race', VIEW.width / 2, 330);
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to start', VIEW.width / 2, 400);
  ctx.fillStyle = '#cfcaba';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Pass every checkpoint — cutting the infield will not count a lap.', VIEW.width / 2, 440);
}

function drawCountdown(ctx, step) {
  const labels = ['3', '2', '1', 'GO!'];
  const label = labels[Math.min(step, 3)];
  ctx.textAlign = 'center';
  ctx.fillStyle = step === 3 ? '#7CFC00' : '#ffffff';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(label, VIEW.width / 2, VIEW.height / 2 + 40);
  ctx.shadowBlur = 0;
}

function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(10, 10, 16, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const player = game.cars[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(game.position === 1 ? 'YOU WIN!' : 'RACE OVER', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Ember Circuit — 3 laps', VIEW.width / 2, 196);
  // Standings table.
  const rows = [...game.cars].sort((a, b) => {
    const ta = a.finished ? a.finishTime : Infinity;
    const tb = b.finished ? b.finishTime : Infinity;
    if (ta !== tb) return ta - tb;
    return b.totalProgress - a.totalProgress;
  });
  const top = 250;
  ctx.font = '20px system-ui, sans-serif';
  rows.forEach((car, i) => {
    const y = top + i * 44;
    ctx.fillStyle = car.isPlayer ? '#ffb02e' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '.', VIEW.width / 2 - 220, y);
    ctx.fillText(car.name, VIEW.width / 2 - 180, y);
    ctx.textAlign = 'right';
    const time = car.finished ? formatTime(car.finishTime) : 'DNF';
    ctx.fillText(time, VIEW.width / 2 + 220, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e4d8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Your best lap: ' + formatTime(player.bestLap), VIEW.width / 2, top + 4 * 44 + 30);
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to race again', VIEW.width / 2, top + 4 * 44 + 70);
}

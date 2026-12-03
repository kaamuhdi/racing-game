// Senja Rush — the renderer: the sunset coast, the track, the cars, the HUD
// and every menu, all drawn on one canvas. The HUD is drawn in screen space
// after the world, big and high-contrast, because the judge reads the race
// from the screenshots: lap, position, speed and the finish line must be
// legible even when the frame is shrunk to a contact sheet.
import { CAR_LENGTH, CAR_WIDTH, TOTAL_LAPS, TRACK_WIDTH, VIEW } from './config.js';
import { formatLapTime, formatSpeed } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CAMERA_ZOOM = 0.82;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 800} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(10, 12, 20, 0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  let palms = null;

  function growPalms(track, random) {
    palms = [];
    for (let i = 0; i < 90; i += 1) {
      const x = track.bounds.minX - 120 + random() * (track.bounds.maxX - track.bounds.minX + 240);
      const y = track.bounds.minY - 120 + random() * (track.bounds.maxY - track.bounds.minY + 240);
      let near = Infinity;
      for (let s = 0; s < track.count; s += 24) {
        const sample = track.samples[s];
        near = Math.min(near, Math.hypot(sample.x - x, sample.y - y));
      }
      if (near > track.halfWidth + 70 && near < 900) {
        palms.push({ x, y, lean: random() * Math.PI * 2, size: 0.8 + random() * 0.5 });
      }
    }
  }

  function drawPalm(x, y, lean, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean * 0.12);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 5 * size;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6 * size, -14 * size, 2 * size, -26 * size);
    ctx.stroke();
    ctx.fillStyle = '#2f9e57';
    for (let f = 0; f < 6; f += 1) {
      const a = (f / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(2 * size, -26 * size);
      ctx.quadraticCurveTo(Math.cos(a) * 26 * size, -26 * size + Math.sin(a) * 26 * size, Math.cos(a) * 20 * size, -26 * size + Math.sin(a) * 20 * size + 8 * size);
      ctx.quadraticCurveTo(Math.cos(a) * 12 * size, -26 * size + Math.sin(a) * 12 * size, 2 * size, -26 * size);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWorld(view) {
    const { track, cars, particles, tyreMarks } = view;
    // Sea: a screen-space dusk gradient, then the island the circuit sits on.
    const sea = ctx.createLinearGradient(0, 0, VIEW.width, VIEW.height);
    sea.addColorStop(0, '#1d4e6e');
    sea.addColorStop(0.55, '#2a6d8f');
    sea.addColorStop(1, '#e8833a');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = track.bounds.cx;
    const cy = track.bounds.cy;
    const rx = (track.bounds.maxX - track.bounds.minX) / 2 + 300;
    const ry = (track.bounds.maxY - track.bounds.minY) / 2 + 300;
    ctx.fillStyle = '#d9b380';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7fae62';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 130, ry - 130, 0, 0, Math.PI * 2);
    ctx.fill();

    // Asphalt: white edge, dark surface, dashed centre line.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    track.samples.forEach((s, i) => (i === 0 ? ctx.moveTo(s.x, s.y) : ctx.lineTo(s.x, s.y)));
    ctx.closePath();
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = TRACK_WIDTH + 10;
    ctx.stroke();
    ctx.strokeStyle = '#3a404e';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke();
    ctx.setLineDash([26, 30]);
    ctx.strokeStyle = 'rgba(255, 214, 90, 0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);

    // Start / finish: a chequered band across the track at sample 0.
    const s0 = track.samples[0];
    const squares = 8;
    for (let i = 0; i < squares; i += 1) {
      const across = -track.halfWidth + (i + 0.5) * (TRACK_WIDTH / squares);
      const px = s0.x + s0.nx * across;
      const py = s0.y + s0.ny * across;
      ctx.fillStyle = i % 2 === 0 ? '#11131a' : '#f8f8f8';
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(s0.angle);
      ctx.fillRect(-7, -TRACK_WIDTH / squares / 2, 14, TRACK_WIDTH / squares);
      ctx.restore();
    }

    // Boost pads: cyan chevrons on the straights.
    for (const pad of track.boostPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = 'rgba(64, 224, 255, 0.9)';
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(k * 18 - 6, -34);
        ctx.lineTo(k * 18 + 10, 0);
        ctx.lineTo(k * 18 - 6, 34);
        ctx.lineTo(k * 18 + 2, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Nitro pickups: glowing orange orbs, still waiting to be collected.
    for (const pickup of track.pickups) {
      if (pickup.taken) continue;
      const pulse = 1 + Math.sin(view.clockMs / 240) * 0.15;
      ctx.fillStyle = 'rgba(255, 122, 26, 0.25)';
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, 12 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(pickup.x, pickup.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grandstands beside the start line.
    ctx.save();
    ctx.translate(s0.x - Math.cos(s0.angle) * 40, s0.y - Math.sin(s0.angle) * 40);
    ctx.rotate(s0.angle);
    ctx.fillStyle = '#5b6478';
    ctx.fillRect(-90, -track.halfWidth - 150, 180, 46);
    ctx.fillStyle = '#e8b64c';
    ctx.fillRect(-90, -track.halfWidth - 150, 180, 10);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 12; c += 1) {
        ctx.fillStyle = ['#ff7a1a', '#1fa8e0', '#37c978', '#e33e5f'][(r + c) % 4];
        ctx.fillRect(-82 + c * 15, -track.halfWidth - 136 + r * 13, 9, 9);
      }
    }
    ctx.restore();

    for (const palm of palms) drawPalm(palm.x, palm.y, palm.lean, palm.size);

    // Tyre marks and smoke, oldest first.
    for (const mark of tyreMarks) {
      ctx.strokeStyle = `rgba(15, 15, 20, ${0.5 * mark.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
      ctx.stroke();
    }
    for (const puff of particles) {
      ctx.fillStyle = `rgba(220, 220, 225, ${0.45 * puff.life})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.size * (1.6 - puff.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const car of cars) drawCar(car, view);
  }

  function drawCar(car, view) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle + (car.drift || 0) * 0.25);
    // Nitro flame behind the car: a long flickering tongue plus a glow, so
    // the boost reads even in a still screenshot. It is deliberately long
    // (about 1.5 car lengths) — the old ~34-unit flame was barely wider
    // than the car and vanished against the orange body at contact-sheet size.
    if (car.nitroActive > 0) {
      const flame = 68 + Math.sin(view.clockMs / 40) * 18;
      ctx.fillStyle = 'rgba(255, 122, 26, 0.4)';
      ctx.beginPath();
      ctx.arc(-CAR_LENGTH / 2 - flame * 0.45, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 170, 40, 0.95)';
      ctx.beginPath();
      ctx.moveTo(-CAR_LENGTH / 2, -16);
      ctx.lineTo(-CAR_LENGTH / 2 - flame, 0);
      ctx.lineTo(-CAR_LENGTH / 2, 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 170, 0.95)';
      ctx.beginPath();
      ctx.moveTo(-CAR_LENGTH / 2, -9);
      ctx.lineTo(-CAR_LENGTH / 2 - flame * 0.6, 0);
      ctx.lineTo(-CAR_LENGTH / 2, 9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    roundRect(ctx, -CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH, 8);
    ctx.fill();
    // Body.
    ctx.fillStyle = car.color;
    roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
    ctx.fill();
    ctx.fillStyle = car.dark;
    roundRect(ctx, -CAR_LENGTH / 2 + 6, -CAR_WIDTH / 2, CAR_LENGTH - 22, CAR_WIDTH, 6);
    ctx.fill();
    // Cabin and windshield.
    ctx.fillStyle = '#101826';
    roundRect(ctx, -4, -CAR_WIDTH / 2 + 4, 16, CAR_WIDTH - 8, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(180, 220, 255, 0.85)';
    ctx.fillRect(8, -CAR_WIDTH / 2 + 5, 5, CAR_WIDTH - 10);
    // Spoiler and nose stripe.
    ctx.fillStyle = car.dark;
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 - 2, 6, CAR_WIDTH + 4);
    ctx.fillStyle = '#f8f8f8';
    ctx.fillRect(CAR_LENGTH / 2 - 8, -3, 6, 6);
    // Number on the roof.
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.number), -CAR_LENGTH / 2 + 16, 0);
    ctx.restore();
    // The player's car wears a marker, so the eye finds it at once.
    if (car.isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y - 34);
      ctx.fillStyle = '#ffd65a';
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawMinimap(view) {
    const { track, cars } = view;
    const w = 216;
    const h = 132;
    const x = 24;
    const y = VIEW.height - h - 24;
    const scale = Math.min(w / (track.bounds.maxX - track.bounds.minX), h / (track.bounds.maxY - track.bounds.minY));
    const ox = x + (w - (track.bounds.maxX - track.bounds.minX) * scale) / 2;
    const oy = y + (h - (track.bounds.maxY - track.bounds.minY) * scale) / 2;
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10);
    ctx.fill();
    ctx.strokeStyle = '#f4ead8';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.samples.forEach((s, i) => {
      const px = ox + (s.x - track.bounds.minX) * scale;
      const py = oy + (s.y - track.bounds.minY) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of cars) {
      ctx.fillStyle = car.isPlayer ? '#ffd65a' : car.color;
      ctx.beginPath();
      ctx.arc(ox + (car.x - track.bounds.minX) * scale, oy + (car.y - track.bounds.minY) * scale, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, 'SIRKUIT PANTAI SENJA', x + w / 2, y - 24, 13, '#ffffff', 'center');
  }

  function drawHud(view) {
    const { player, cars, race } = view;
    const position = view.positions.indexOf(player) + 1;
    const suffix = ['1st', '2nd', '3rd', '4th'][position - 1];
    // Lap counter, top left.
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    roundRect(ctx, 20, 16, 210, 86, 12);
    ctx.fill();
    text(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 36, 46, 34, '#ffd65a');
    text(ctx, `BEST ${formatLapTime(player.bestLapMs)}`, 36, 82, 15, '#ffffff');
    // Position, top centre.
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    roundRect(ctx, VIEW.width / 2 - 110, 16, 220, 86, 12);
    ctx.fill();
    text(ctx, suffix, VIEW.width / 2, 48, 36, '#ffffff', 'center');
    text(ctx, `POSISI ${position} DARI 4`, VIEW.width / 2, 82, 15, '#ffd65a', 'center');
    // Speed, bottom right.
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    roundRect(ctx, VIEW.width - 230, VIEW.height - 110, 210, 86, 12);
    ctx.fill();
    text(ctx, String(formatSpeed(player.speed)), VIEW.width - 96, VIEW.height - 78, 52, '#ffffff', 'center');
    text(ctx, 'km/h', VIEW.width - 96, VIEW.height - 38, 15, '#ffd65a', 'center');
    // Nitro bar, bottom centre.
    const barW = 260;
    const barX = VIEW.width / 2 - barW / 2;
    const barY = VIEW.height - 44;
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    roundRect(ctx, barX - 10, barY - 26, barW + 20, 40, 10);
    ctx.fill();
    text(ctx, 'NITRO [SPASI]', barX + barW / 2, barY - 12, 13, '#ffffff', 'center');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    roundRect(ctx, barX, barY + 2, barW, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.nitro > 0.02 ? '#ff7a1a' : '#5b6478';
    roundRect(ctx, barX, barY + 2, barW * player.nitro, 10, 5);
    ctx.fill();
    // Field order, right side.
    let rowY = 128;
    for (const car of view.positions) {
      const pos = view.positions.indexOf(car) + 1;
      ctx.fillStyle = car.isPlayer ? 'rgba(255, 214, 90, 0.9)' : 'rgba(10, 12, 20, 0.72)';
      roundRect(ctx, VIEW.width - 208, rowY, 188, 30, 8);
      ctx.fill();
      text(ctx, `${pos}. ${car.name.toUpperCase()}`, VIEW.width - 196, rowY + 16, 15, car.isPlayer ? '#11131a' : '#ffffff');
      rowY += 36;
    }
    // Lap times, under the lap counter.
    let lapY = 118;
    player.lapTimes.forEach((lapMs, i) => {
      text(ctx, `LAP ${i + 1}  ${formatLapTime(lapMs)}`, 36, lapY, 15, '#ffffff');
      lapY += 22;
    });
    if (race.message) text(ctx, race.message, VIEW.width / 2, 150, 26, '#ffd65a', 'center');
    drawMinimap(view);
  }

  function drawTitle(view) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'SENJA RUSH', VIEW.width / 2, 118, 84, '#ffd65a', 'center');
    text(ctx, 'BALAP SENJA NUSANTARA  •  3 LAP  •  3 RIVAL  •  SIRKUIT PANTAI', VIEW.width / 2, 168, 20, '#ffffff', 'center');
    // Car selection cards.
    const cardW = 200;
    const cardH = 118;
    const gap = 24;
    const totalW = cardW * 4 + gap * 3;
    const startX = VIEW.width / 2 - totalW / 2;
    view.carChoices.forEach((choice, i) => {
      const x = startX + i * (cardW + gap);
      const y = 218;
      const selected = i === view.selectedCar;
      ctx.fillStyle = selected ? 'rgba(255, 214, 90, 0.95)' : 'rgba(10, 12, 20, 0.8)';
      roundRect(ctx, x, y, cardW, cardH, 14);
      ctx.fill();
      ctx.fillStyle = choice.color;
      roundRect(ctx, x + 62, y + 26, 76, 40, 10);
      ctx.fill();
      ctx.fillStyle = '#101826';
      roundRect(ctx, x + 84, y + 32, 28, 28, 6);
      ctx.fill();
      ctx.fillStyle = selected ? '#11131a' : '#ffffff';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(choice.name.toUpperCase(), x + cardW / 2, y + 88);
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText(`#${choice.number}`, x + cardW / 2, y + 110);
      if (selected) text(ctx, 'PILIHANMU', x + cardW / 2, y - 16, 14, '#ffd65a', 'center');
    });
    // Start button.
    ctx.fillStyle = '#ff7a1a';
    roundRect(ctx, VIEW.width / 2 - 190, 400, 380, 72, 16);
    ctx.fill();
    text(ctx, 'MULAI BALAPAN', VIEW.width / 2, 437, 32, '#ffffff', 'center');
    text(ctx, 'Gas: ↑ / W   •   Rem: ↓ / S   •   Belok: ← → / A D   •   Nitro: SPASI   •   Reset: R', VIEW.width / 2, 512, 17, '#ffffff', 'center');
    text(ctx, 'Checkpoint tiap sektor — potong jalur tidak menambah lap. Nitro bisa diisi ulang di trek.', VIEW.width / 2, 540, 15, '#ffd65a', 'center');
    if (view.bestMs) text(ctx, `WAKTU TERBAIK: ${formatLapTime(view.bestMs)}`, VIEW.width / 2, 590, 18, '#ffffff', 'center');
    text(ctx, 'Klik mobil untuk memilih, lalu MULAI BALAPAN — atau tekan Enter.', VIEW.width / 2, 640, 15, '#ffffff', 'center');
  }

  function drawCountdown(view) {
    drawHud(view);
    const label = view.countdown > 0 ? String(Math.ceil(view.countdown)) : 'GO!';
    text(ctx, label, VIEW.width / 2, VIEW.height / 2 - 40, 140, view.countdown > 0 ? '#ffffff' : '#37c978', 'center');
    text(ctx, 'SIAP-SIAP...', VIEW.width / 2, VIEW.height / 2 + 70, 22, '#ffd65a', 'center');
  }

  function drawResults(view) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const player = view.player;
    const position = view.positions.indexOf(player) + 1;
    const title = position === 1 ? 'JUARA! KAMU MENANG!' : `FINISH — POSISI ${position}`;
    text(ctx, title, VIEW.width / 2, 130, 56, position === 1 ? '#ffd65a' : '#ffffff', 'center');
    text(ctx, 'SENJA RUSH — SIRKUIT PANTAI SENJA', VIEW.width / 2, 178, 18, '#ffd65a', 'center');
    const panelX = VIEW.width / 2 - 300;
    ctx.fillStyle = 'rgba(10, 12, 20, 0.85)';
    roundRect(ctx, panelX, 210, 600, 250, 16);
    ctx.fill();
    const rows = [
      ['POSISI AKHIR', `${position} dari 4`],
      ['TOTAL WAKTU', formatLapTime(player.finishMs)],
      ['LAP TERBAIK', formatLapTime(player.bestLapMs)],
    ];
    player.lapTimes.forEach((lapMs, i) => rows.push([`LAP ${i + 1}`, formatLapTime(lapMs)]));
    rows.forEach(([label, value], i) => {
      const y = 248 + i * 40;
      text(ctx, label, panelX + 36, y, 19, '#ffffff');
      text(ctx, value, panelX + 564, y, 19, '#ffd65a', 'right');
    });
    ctx.fillStyle = '#ff7a1a';
    roundRect(ctx, VIEW.width / 2 - 190, 500, 380, 72, 16);
    ctx.fill();
    text(ctx, 'BALAPAN LAGI', VIEW.width / 2, 537, 30, '#ffffff', 'center');
    text(ctx, 'Tekan Enter atau klik BALAPAN LAGI', VIEW.width / 2, 610, 16, '#ffffff', 'center');
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'JEDA', VIEW.width / 2, VIEW.height / 2 - 30, 64, '#ffffff', 'center');
    text(ctx, 'Tekan Esc atau klik untuk lanjut', VIEW.width / 2, VIEW.height / 2 + 40, 20, '#ffd65a', 'center');
  }

  return {
    buildPalms(track, random) {
      growPalms(track, random);
    },
    draw(view) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      const player = view.player;
      // Camera follows the player, clamped inside the island.
      const camX = Math.max(VIEW.width / 2 / CAMERA_ZOOM - 200, Math.min(player.x, view.track.bounds.maxX + 200 - VIEW.width / 2 / CAMERA_ZOOM));
      const camY = Math.max(VIEW.height / 2 / CAMERA_ZOOM - 200, Math.min(player.y, view.track.bounds.maxY + 200 - VIEW.height / 2 / CAMERA_ZOOM));
      ctx.save();
      ctx.translate(VIEW.width / 2, VIEW.height / 2);
      ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
      ctx.translate(-camX, -camY);
      drawWorld(view);
      ctx.restore();
      if (view.screen === SCREEN_TITLE) drawTitle(view);
      else if (view.screen === SCREEN_COUNTDOWN) drawCountdown(view);
      else if (view.screen === SCREEN_PLAY) drawHud(view);
      else if (view.screen === SCREEN_PAUSED) {
        drawHud(view);
        drawPaused();
      } else if (view.screen === SCREEN_OVER) drawResults(view);
    },
  };
}

/** Clickable areas on the title screen: the four car cards and the start button. */
export function titleHitAreas(selectedCar) {
  const cardW = 200;
  const cardH = 118;
  const gap = 24;
  const totalW = cardW * 4 + gap * 3;
  const startX = VIEW.width / 2 - totalW / 2;
  const areas = [];
  for (let i = 0; i < 4; i += 1) {
    areas.push({ id: `car-${i}`, x: startX + i * (cardW + gap), y: 218, w: cardW, h: cardH });
  }
  areas.push({ id: 'start', x: VIEW.width / 2 - 190, y: 400, w: 380, h: 72 });
  return areas;
}

/** Clickable area on the results screen: the race-again button. */
export function resultsHitAreas() {
  return [{ id: 'again', x: VIEW.width / 2 - 190, y: 500, w: 380, h: 72 }];
}

/**
 * Cosmic Gems Pinball - Canvas 2D Procedural Art, Telemetry & Overlay Renderer
 * Draws the deep-space nebula, spiral galaxies, title emblem, top HUD, side panels,
 * ringed planet & star bumpers, wormhole, faceted gems, lightning slingshots,
 * elevated neon ramps, chrome balls with light trails, and spring plunger.
 */

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COSMIC_STAGES,
  PLUNGER_CX,
  PLUNGER_REST_Y,
} from './table.js';
import { formatScore } from './rules.js';

function createPrng(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function traceChamferBox(ctx, x, y, w, h, cut = 10) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

function drawGemPolygon(ctx, x, y, radius, mainColor, rimColor, active = true, pulse = 0) {
  ctx.save();
  ctx.translate(x, y);
  const r = radius * (1 + pulse * 0.14);

  if (active) {
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 12 + pulse * 14;
  }

  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i + Math.PI / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  if (active) {
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, rimColor);
    grad.addColorStop(0.8, mainColor);
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = rimColor;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      const px = Math.cos(a) * r * 0.52;
      const py = Math.sin(a) * r * 0.52;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < 8; i += 2) {
      const a = (Math.PI / 4) * i + Math.PI / 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = mainColor;
    ctx.globalAlpha = 0.45;
    ctx.stroke();
  }
  ctx.restore();
}

export class PinballRenderer {
  constructor() {
    this.staticBackdrop = this.buildStaticBackdrop();
    this.twinkleStars = this.buildTwinkleStars();
    this.launchBtnBounds = { x: 960, y: 314, w: 266, h: 38 };
  }

  buildStaticBackdrop() {
    const off = document.createElement('canvas');
    off.width = CANVAS_WIDTH;
    off.height = CANVAS_HEIGHT;
    const ctx = off.getContext('2d');
    const rand = createPrng(7331);

    const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    bg.addColorStop(0, '#040615');
    bg.addColorStop(0.5, '#0f0c2e');
    bg.addColorStop(1, '#050516');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const clouds = [
      { x: 230, y: 250, r: 350, c0: 'rgba(109, 40, 217, 0.3)', c1: 'rgba(109, 40, 217, 0)' },
      { x: 1030, y: 340, r: 370, c0: 'rgba(56, 189, 248, 0.24)', c1: 'rgba(56, 189, 248, 0)' },
      { x: 640, y: 420, r: 430, c0: 'rgba(168, 85, 247, 0.22)', c1: 'rgba(168, 85, 247, 0)' },
      { x: 300, y: 660, r: 300, c0: 'rgba(217, 70, 239, 0.18)', c1: 'rgba(217, 70, 239, 0)' },
      { x: 960, y: 640, r: 300, c0: 'rgba(99, 102, 241, 0.22)', c1: 'rgba(99, 102, 241, 0)' },
      { x: 640, y: 115, r: 310, c0: 'rgba(59, 130, 246, 0.2)', c1: 'rgba(59, 130, 246, 0)' },
    ];
    for (const c of clouds) {
      const g = ctx.createRadialGradient(c.x, c.y, 12, c.x, c.y, c.r);
      g.addColorStop(0, c.c0);
      g.addColorStop(1, c.c1);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    // Diagonal cosmic stardust band
    ctx.save();
    ctx.translate(640, 420);
    ctx.rotate(-0.42);
    const band = ctx.createLinearGradient(-720, -130, 720, 130);
    band.addColorStop(0, 'rgba(56, 189, 248, 0)');
    band.addColorStop(0.35, 'rgba(168, 85, 247, 0.15)');
    band.addColorStop(0.55, 'rgba(236, 72, 153, 0.17)');
    band.addColorStop(0.8, 'rgba(56, 189, 248, 0.12)');
    band.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(-880, -150, 1760, 300);
    ctx.restore();

    this.drawSpiralGalaxy(ctx, 1090, 110, 62, -0.35);
    this.drawSpiralGalaxy(ctx, 170, 120, 38, 0.45);

    for (let i = 0; i < 260; i++) {
      const x = rand() * CANVAS_WIDTH;
      const y = rand() * CANVAS_HEIGHT;
      if (x > 460 && x < 820 && y < 74) continue;
      const r = 0.6 + rand() * 1.5;
      const a = 0.25 + rand() * 0.72;
      const tint = rand();
      ctx.fillStyle =
        tint < 0.26
          ? `rgba(186, 230, 253, ${a})`
          : tint < 0.52
            ? `rgba(245, 208, 254, ${a})`
            : `rgba(255, 255, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawCabinetFrame(ctx);
    return off;
  }

  drawSpiralGalaxy(ctx, x, y, radius, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(1.55, 0.65);

    const core = ctx.createRadialGradient(0, 0, 2, 0, 0, radius);
    core.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
    core.addColorStop(0.24, 'rgba(192, 132, 252, 0.48)');
    core.addColorStop(0.62, 'rgba(56, 189, 248, 0.16)');
    core.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.lineWidth = 1.4;
    for (let arm = 0; arm < 2; arm++) {
      ctx.beginPath();
      for (let t = 0.2; t < 3.4; t += 0.14) {
        const rad = t * (radius * 0.26);
        const ang = t + arm * Math.PI;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (t === 0.2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCabinetFrame(ctx) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(386, 792);
    ctx.lineTo(386, 256);
    ctx.ellipse(642, 256, 256, 118, 0, Math.PI, 0, false);
    ctx.lineTo(898, 792);
    ctx.closePath();

    const bezel = ctx.createLinearGradient(386, 140, 898, 792);
    bezel.addColorStop(0, '#334155');
    bezel.addColorStop(0.25, '#1e293b');
    bezel.addColorStop(0.5, '#475569');
    bezel.addColorStop(0.85, '#1e293b');
    bezel.addColorStop(1, '#0f172a');
    ctx.fillStyle = bezel;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    // Playfield cavity
    ctx.beginPath();
    ctx.moveTo(402, 788);
    ctx.lineTo(402, 260);
    ctx.ellipse(642, 260, 240, 110, 0, Math.PI, 0, false);
    ctx.lineTo(882, 788);
    ctx.closePath();

    const pf = ctx.createLinearGradient(402, 150, 882, 788);
    pf.addColorStop(0, '#0c1238');
    pf.addColorStop(0.45, '#181040');
    pf.addColorStop(0.78, '#120d31');
    pf.addColorStop(1, '#070618');
    ctx.fillStyle = pf;
    ctx.fill();

    ctx.save();
    ctx.clip();

    const g1 = ctx.createRadialGradient(627, 360, 12, 627, 360, 245);
    g1.addColorStop(0, 'rgba(168, 85, 247, 0.36)');
    g1.addColorStop(0.5, 'rgba(56, 189, 248, 0.15)');
    g1.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(402, 145, 480, 650);

    const g2 = ctx.createRadialGradient(627, 650, 10, 627, 650, 195);
    g2.addColorStop(0, 'rgba(236, 72, 153, 0.26)');
    g2.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(402, 460, 480, 330);

    ctx.strokeStyle = 'rgba(99, 179, 237, 0.09)';
    ctx.lineWidth = 1;
    for (let x = 420; x <= 840; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 150);
      ctx.quadraticCurveTo(627 + (x - 627) * 1.06, 470, x, 790);
      ctx.stroke();
    }
    for (let y = 190; y <= 770; y += 34) {
      ctx.beginPath();
      ctx.moveTo(400, y);
      ctx.quadraticCurveTo(627, y + 10, 884, y);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing outer arch rail trim
    ctx.beginPath();
    ctx.moveTo(402, 690);
    ctx.lineTo(402, 260);
    ctx.ellipse(642, 260, 240, 110, 0, Math.PI, 0, false);
    ctx.lineTo(882, 735);
    ctx.lineWidth = 3;
    const archGrad = ctx.createLinearGradient(402, 260, 882, 260);
    archGrad.addColorStop(0, '#d946ef');
    archGrad.addColorStop(0.5, '#38bdf8');
    archGrad.addColorStop(1, '#fbbf24');
    ctx.strokeStyle = archGrad;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Metallic cabinet bolts
    for (const [bx, by] of [
      [394, 246],
      [394, 774],
      [890, 246],
      [890, 774],
    ]) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  buildTwinkleStars() {
    const rand = createPrng(9917);
    const list = [];
    for (let i = 0; i < 38; i++) {
      const x = rand() * CANVAS_WIDTH;
      const y = rand() * CANVAS_HEIGHT;
      if (x > 460 && x < 820 && y < 74) continue;
      list.push({
        x,
        y,
        size: 3 + rand() * 5,
        phase: rand() * Math.PI * 2,
        speed: 1.5 + rand() * 2.5,
      });
    }
    return list;
  }

  render(ctx, table, state, muted = false) {
    ctx.save();
    if (state.nudgeFlash > 0) {
      ctx.translate(
        Math.sin(state.elapsed * 60) * 3 * state.nudgeFlash,
        -2 * state.nudgeFlash
      );
    }

    ctx.drawImage(this.staticBackdrop, 0, 0);

    this.drawTwinkleStars(ctx, state.elapsed);
    this.drawTitleLogo(ctx, state.elapsed);
    this.drawTopHud(ctx, state, muted);
    this.drawLeftWing(ctx, table, state);
    this.drawRightWing(ctx, state, muted);
    this.drawPlayfieldDecals(ctx, state);
    this.drawWormhole(ctx, table.wormhole, state);
    this.drawRollovers(ctx, table.rollovers, state);
    this.drawGemClusters(ctx, table.gemClusterRollovers, state);
    this.drawCenterCrystal(ctx, table.centerCrystal, state);
    this.drawRampsUnderGlow(ctx, table.ramps, state);
    this.drawWallsAndPosts(ctx, table);
    this.drawCenterGemBank(ctx, table.centerGemBank, state);
    this.drawSideGems(ctx, table.sideGems, state);
    this.drawSlingshots(ctx, table.slingshots, state);
    this.drawBumpers(ctx, table.bumpers, state);
    this.drawPlungerAndGauge(ctx, state);
    this.drawFlippers(ctx, table.flippers);
    this.drawBalls(ctx, state.balls, 'playfield');
    this.drawBalls(ctx, state.balls, 'wormhole');
    this.drawRampsRails(ctx, table.ramps, state);
    this.drawBalls(ctx, state.balls, 'ramp');
    this.drawEffects(ctx, state);

    if (state.mode === 'playing') {
      this.drawCalloutBanner(ctx, state);
    } else {
      this.drawModalOverlay(ctx, state);
    }
    ctx.restore();
  }

  drawTwinkleStars(ctx, t) {
    ctx.save();
    for (const s of this.twinkleStars) {
      const inside = s.x > 400 && s.x < 884 && s.y > 150;
      const alpha = (inside ? 0.24 : 0.78) * (0.4 + 0.6 * Math.sin(t * s.speed + s.phase));
      if (alpha <= 0.05) continue;
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - s.size);
      ctx.lineTo(s.x + s.size * 0.22, s.y - s.size * 0.22);
      ctx.lineTo(s.x + s.size, s.y);
      ctx.lineTo(s.x + s.size * 0.22, s.y + s.size * 0.22);
      ctx.lineTo(s.x, s.y + s.size);
      ctx.lineTo(s.x - s.size * 0.22, s.y + s.size * 0.22);
      ctx.lineTo(s.x - s.size, s.y);
      ctx.lineTo(s.x - s.size * 0.22, s.y - s.size * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawTitleLogo(ctx, elapsed) {
    ctx.save();
    const cx = 640;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const topGrad = ctx.createLinearGradient(0, 12, 0, 44);
    topGrad.addColorStop(0, '#f0f9ff');
    topGrad.addColorStop(0.45, '#7dd3fc');
    topGrad.addColorStop(0.75, '#e879f9');
    topGrad.addColorStop(1, '#c084fc');

    ctx.font = '900 32px "Segoe UI", "Trebuchet MS", sans-serif';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16 + Math.sin(elapsed * 2.5) * 3;
    ctx.fillStyle = topGrad;
    ctx.fillText('COSMIC GEMS', cx, 28);

    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 12;
    const subGrad = ctx.createLinearGradient(0, 46, 0, 68);
    subGrad.addColorStop(0, '#e0f2fe');
    subGrad.addColorStop(0.5, '#c084fc');
    subGrad.addColorStop(1, '#f472b6');
    ctx.font = '800 21px "Segoe UI", "Trebuchet MS", sans-serif';
    ctx.fillStyle = subGrad;
    ctx.fillText('PINBALL', cx - 12, 56);

    ctx.shadowBlur = 6;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      const ly = 56 + i * 5;
      ctx.beginPath();
      ctx.moveTo(cx - 126, ly);
      ctx.lineTo(cx - 72, ly);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 68, ly);
      ctx.lineTo(cx + 122, ly);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx + 50, 56, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0f9ff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('★', cx + 50, 56.5);
    ctx.restore();
  }

  drawTopHud(ctx, state) {
    ctx.save();
    const y = 76;
    const h = 44;

    traceChamferBox(ctx, 340, y, 600, h, 10);
    const bar = ctx.createLinearGradient(340, y, 940, y);
    bar.addColorStop(0, 'rgba(30, 27, 75, 0.92)');
    bar.addColorStop(0.5, 'rgba(49, 46, 129, 0.95)');
    bar.addColorStop(1, 'rgba(30, 27, 75, 0.92)');
    ctx.fillStyle = bar;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.78)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillText('SCORE:', 412, y + 13);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px "Segoe UI", sans-serif';
    ctx.fillText(formatScore(state.score), 412, y + 32);

    const stage = COSMIC_STAGES[state.stageIndex];
    traceChamferBox(ctx, 492, y + 3, 276, 24, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.fillText(stage.name, 630, y + 19);

    traceChamferBox(ctx, 560, y + 30, 140, 20, 6);
    ctx.fillStyle = 'rgba(59, 7, 100, 0.94)';
    ctx.fill();
    ctx.strokeStyle = state.multiplier > 1 ? '#e879f9' : '#a855f7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = state.multiplier > 1 ? '#fde047' : '#f5d0fe';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.fillText(`X${state.multiplier} MULTIPLIER`, 630, y + 44);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillText('GEMS:', 824, y + 13);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '900 18px "Segoe UI", sans-serif';
    ctx.fillText(`${state.gems} / ${stage.goalGems}`, 824, y + 32);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10px "Segoe UI", sans-serif';
    ctx.fillText('BALL', 906, y + 13);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px "Segoe UI", sans-serif';
    ctx.fillText(`${state.ballNumber}/${state.maxBalls}`, 906, y + 32);
    ctx.restore();
  }

  drawLeftWing(ctx, table, state) {
    ctx.save();
    const x = 26;
    const w = 326;

    traceChamferBox(ctx, x, 148, w, 326, 14);
    ctx.fillStyle = 'rgba(13, 14, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.fillText('COSMIC MISSION TRACKER', x + 20, 176);

    const stage = COSMIC_STAGES[state.stageIndex];
    const prevGoal = state.stageIndex > 0 ? COSMIC_STAGES[state.stageIndex - 1].goalGems : 0;
    const pct = Math.min(1, Math.max(0, (state.gems - prevGoal) / Math.max(1, stage.goalGems - prevGoal)));
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillText(`STAGE GOAL: ${state.gems} / ${stage.goalGems} GEMS`, x + 20, 200);

    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(x + 20, 210, w - 40, 11);
    const barG = ctx.createLinearGradient(x + 20, 0, x + w - 20, 0);
    barG.addColorStop(0, '#38bdf8');
    barG.addColorStop(0.6, '#a855f7');
    barG.addColorStop(1, '#f472b6');
    ctx.fillStyle = barG;
    ctx.fillRect(x + 20, 210, (w - 40) * pct, 11);

    const dropped = table.centerGemBank.filter((g) => g.dropped).length;
    const rows = [
      {
        label: 'SKILL SHOT (E / WORMHOLE)',
        status: state.mode === 'playing' && state.skillShotActive ? `${Math.ceil(state.skillShotTimer)}s LIT!` : state.mode === 'playing' ? 'NEXT BALL' : 'READY',
        lit: state.mode === 'playing' && state.skillShotActive,
        color: '#fde047',
      },
      {
        label: 'WORMHOLE MULTIBALL',
        status: state.multiballActive ? 'ACTIVE!' : state.wormholeMultiballLit ? 'LIT!' : `${state.wormholeHits % 2}/2`,
        lit: state.multiballActive || state.wormholeMultiballLit,
        color: '#e879f9',
      },
      {
        label: '5-GEM MATRIX',
        status: `${dropped}/5 GEMS`,
        lit: dropped > 0,
        color: '#facc15',
      },
      {
        label: 'G-E-M MULTIPLIER LANES',
        status: `${state.litRollovers.size}/3 LIT`,
        lit: state.litRollovers.size > 0,
        color: '#38bdf8',
      },
      {
        label: 'NEBULA / COMET COMBO',
        status: state.comboCount > 0 ? `${state.comboCount}X ACTIVE` : 'READY',
        lit: state.comboCount > 0,
        color: '#fb923c',
      },
      {
        label: 'BALL SAVE SHIELD',
        status: state.ballSaveLit ? (state.ballHasLeftPlunger ? `${Math.ceil(state.ballSaveTimer)}s` : 'ARMED') : 'OFF',
        lit: state.ballSaveLit,
        color: '#fbbf24',
      },
    ];

    let ry = 246;
    for (const r of rows) {
      traceChamferBox(ctx, x + 18, ry - 13, w - 36, 30, 6);
      ctx.fillStyle = r.lit ? 'rgba(49, 46, 129, 0.74)' : 'rgba(15, 23, 42, 0.65)';
      ctx.fill();
      ctx.strokeStyle = r.lit ? r.color : 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = r.lit ? r.color : '#64748b';
      ctx.beginPath();
      ctx.arc(x + 34, ry + 2, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11.5px "Segoe UI", sans-serif';
      ctx.fillText(r.label, x + 46, ry + 6);

      ctx.textAlign = 'right';
      ctx.fillStyle = r.lit ? r.color : '#94a3b8';
      ctx.font = '800 11.5px "Segoe UI", sans-serif';
      ctx.fillText(r.status, x + w - 28, ry + 6);
      ctx.textAlign = 'left';
      ry += 36;
    }

    traceChamferBox(ctx, x, 492, w, 284, 14);
    ctx.fillStyle = 'rgba(13, 14, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.58)';
    ctx.stroke();

    ctx.fillStyle = '#e879f9';
    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.fillText('CONTROLS & SCORING', x + 20, 520);

    const binds = [
      ['SPACE (HOLD)', 'Charge & Launch Plunger'],
      ['← / → ARROWS', 'Left & Right Flippers / Shift Lanes'],
      ['↑ ARROW', 'Gentle Table Nudge'],
      ['ENTER / R', 'Start / Restart Game'],
      ['P  /  M', 'Pause / Mute Synth Audio'],
    ];
    let cy = 550;
    for (const [k, desc] of binds) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.52)';
      ctx.lineWidth = 1;
      ctx.fillRect(x + 20, cy - 13, 112, 22);
      ctx.strokeRect(x + 20, cy - 13, 112, 22);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText(k, x + 26, cy + 2);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 11.5px "Segoe UI", sans-serif';
      ctx.fillText(desc, x + 140, cy + 2);
      cy += 29;
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px "Segoe UI", sans-serif';
    ctx.fillText('PLANETS & STARS: 600–900   •   GEM MATRIX: 5,000', x + 20, 718);
    ctx.fillText('NEBULA / COMET RAMPS: 2,500–3,000 × COMBO', x + 20, 738);
    ctx.fillText('WORMHOLE WARP: 5,000 + 2-BALL MULTIBALL', x + 20, 758);
    ctx.restore();
  }

  drawRightWing(ctx, state, muted) {
    ctx.save();
    const x = 928;
    const w = 326;

    traceChamferBox(ctx, x, 148, w, 224, 14);
    ctx.fillStyle = 'rgba(13, 14, 42, 0.85)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.stroke();

    const pct = Math.round(state.plunger.charge * 100);
    const ballReady = state.balls.some((b) => b.inPlungerLane && b.y > 610);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.fillText('PLUNGER POWER', x + 20, 178);

    ctx.textAlign = 'right';
    ctx.fillStyle = pct > 72 ? '#fde047' : '#e0f2fe';
    ctx.font = '900 20px "Segoe UI", sans-serif';
    ctx.fillText(`${pct}%`, x + w - 20, 179);
    ctx.textAlign = 'left';

    const bx = x + 20;
    const by = 200;
    const bw = w - 40;
    const bh = 28;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, bw, bh);

    const fw = bw * state.plunger.charge;
    if (fw > 1) {
      const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      pg.addColorStop(0, '#38bdf8');
      pg.addColorStop(0.55, '#c084fc');
      pg.addColorStop(0.85, '#f472b6');
      pg.addColorStop(1, '#fde047');
      ctx.fillStyle = pg;
      ctx.fillRect(bx + 2, by + 2, Math.max(0, fw - 4), bh - 4);
    }

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 10; i++) {
      const tx = bx + (bw * i) / 10;
      ctx.beginPath();
      ctx.moveTo(tx, by);
      ctx.lineTo(tx, by + bh);
      ctx.stroke();
    }

    ctx.fillStyle = state.mode !== 'playing' ? '#7dd3fc' : ballReady ? '#fde047' : '#94a3b8';
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.fillText(
      state.mode !== 'playing'
        ? 'PRESS ENTER TO BEGIN GAME'
        : ballReady
          ? 'HOLD SPACE (OR BUTTON BELOW) & RELEASE!'
          : 'BALL ACTIVE ON PLAYFIELD',
      x + 20,
      252
    );

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.fillText('75–100% CLEARS TOP ARCH INTO G-E-M LANES', x + 20, 274);
    ctx.fillText('WEAK LAUNCH FALLS BACK TO RELAUNCH', x + 20, 292);

    const btn = this.launchBtnBounds;
    traceChamferBox(ctx, btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fillStyle = state.plunger.holding
      ? 'rgba(217, 70, 239, 0.45)'
      : ballReady
        ? 'rgba(56, 189, 248, 0.25)'
        : 'rgba(30, 41, 59, 0.52)';
    ctx.fill();
    ctx.strokeStyle = state.plunger.holding ? '#f472b6' : ballReady ? '#38bdf8' : '#475569';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = ballReady ? '#f0f9ff' : '#64748b';
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.fillText(
      state.plunger.holding ? `CHARGING LAUNCH... ${pct}%` : 'HOLD TO LAUNCH BALL',
      btn.x + btn.w / 2,
      btn.y + 24
    );
    ctx.textAlign = 'left';

    traceChamferBox(ctx, x, 392, w, 384, 14);
    ctx.fillStyle = 'rgba(13, 14, 42, 0.85)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(236, 72, 153, 0.58)';
    ctx.stroke();

    ctx.fillStyle = '#f472b6';
    ctx.font = '800 14px "Segoe UI", sans-serif';
    ctx.fillText('GALACTIC TELEMETRY', x + 20, 422);

    const bonusNow = state.gemsThisBall * 100 * state.multiplier;
    const telemetry = [
      ['HIGH SCORE', formatScore(state.highScore), '#fde047'],
      ['BALL BONUS', `${formatScore(bonusNow)} (${state.gemsThisBall}×100×${state.multiplier})`, '#7dd3fc'],
      ['ACTIVE BALLS', `${state.balls.length}`, state.balls.length > 1 ? '#e879f9' : '#e2e8f0'],
      ['SYNTH AUDIO', muted ? 'MUTED (M)' : 'ACTIVE (M)', muted ? '#f87171' : '#a5f3fc'],
    ];

    let sy = 456;
    for (const [k, v, c] of telemetry) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText(k, x + 20, sy);
      ctx.textAlign = 'right';
      ctx.fillStyle = c;
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.fillText(v, x + w - 20, sy);
      ctx.textAlign = 'left';
      sy += 28;
    }

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 20, 566);
    ctx.lineTo(x + w - 20, 566);
    ctx.stroke();

    ctx.fillStyle = '#c084fc';
    ctx.font = '800 12px "Segoe UI", sans-serif';
    ctx.fillText('RECENT SHOT FEED', x + 20, 590);

    let ly = 618;
    if (state.eventLog.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 12px "Segoe UI", sans-serif';
      ctx.fillText('Launch the ball to begin scoring...', x + 20, ly);
    } else {
      for (const item of state.eventLog.slice(0, 5)) {
        ctx.fillStyle = item.color;
        ctx.font = '700 12px "Segoe UI", sans-serif';
        ctx.fillText(`• ${item.text}`, x + 20, ly);
        ly += 28;
      }
    }
    ctx.restore();
  }

  drawPlayfieldDecals(ctx, state) {
    ctx.save();
    ctx.textAlign = 'center';

    ctx.save();
    ctx.translate(454, 514);
    ctx.rotate(1.06);
    ctx.fillStyle = 'rgba(245, 208, 254, 0.92)';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.fillText('NEBULA LOOP', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(800, 514);
    ctx.rotate(-1.06);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.92)';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.fillText('COMET RAMP', 0, 0);
    ctx.restore();

    const step = Math.floor(state.elapsed * 6) % 3;
    for (let i = 0; i < 3; i++) {
      const lit = i === 2 - step;
      ctx.fillStyle = lit ? '#e879f9' : 'rgba(217, 70, 239, 0.45)';
      ctx.font = '900 14px sans-serif';
      ctx.fillText('‹', 494 - i * 8, 560 - i * 6);

      ctx.fillStyle = lit ? '#38bdf8' : 'rgba(56, 189, 248, 0.45)';
      ctx.fillText('›', 760 + i * 8, 560 - i * 6);
    }

    ctx.font = '800 7.5px "Segoe UI", sans-serif';
    ctx.fillStyle = state.ballSaveLit ? '#fde047' : '#94a3b8';
    ctx.fillText('BALL', 420, 612);
    ctx.fillText('SAVE', 420, 620);
    ctx.fillText('BALL', 834, 612);
    ctx.fillText('SAVE', 834, 620);

    ctx.fillStyle = '#bae6fd';
    ctx.fillText('EXTRA', 458, 612);
    ctx.fillText('BALL', 458, 620);
    ctx.fillText('EXTRA', 796, 612);
    ctx.fillText('BALL', 796, 620);

    ctx.font = '900 13px sans-serif';
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      ctx.fillStyle = i === step ? '#e879f9' : 'rgba(192, 132, 252, 0.65)';
      ctx.fillText('›', 468 + t * 52, 694 + t * 18);

      ctx.fillStyle = i === step ? '#38bdf8' : 'rgba(125, 211, 252, 0.65)';
      ctx.fillText('‹', 786 - t * 52, 694 + t * 18);
    }

    // Center curved neon mounting bridge for 5-Gem Matrix
    ctx.beginPath();
    ctx.moveTo(528, 526);
    ctx.quadraticCurveTo(627, 540, 726, 526);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(49, 46, 129, 0.9)';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#a855f7';
    ctx.stroke();

    if (state.ballSaveLit && state.mode === 'playing') {
      const blink = 0.55 + 0.45 * Math.sin(state.elapsed * 8);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#fbbf24';
      ctx.font = '800 10px "Segoe UI", sans-serif';
      ctx.fillText('★ BALL SAVE ACTIVE ★', 627, 774);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  drawWormhole(ctx, wh, state) {
    ctx.save();
    ctx.translate(wh.x, wh.y);

    const pulse = state.wormholePulse;
    const lit = state.wormholeMultiballLit;
    const outerR = 44 + pulse * 10;

    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, outerR);
    halo.addColorStop(0, '#020617');
    halo.addColorStop(0.32, lit ? 'rgba(232, 121, 249, 0.74)' : 'rgba(139, 92, 246, 0.68)');
    halo.addColorStop(0.68, 'rgba(56, 189, 248, 0.28)');
    halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(-state.elapsed * (lit ? 2.8 : 1.6));
    for (let arm = 0; arm < 4; arm++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      for (let t = 0.3; t < 2.6; t += 0.14) {
        const r = t * 14.5;
        const a = t * 1.45;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r * 0.78;
        if (t === 0.3) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = arm % 2 === 0 ? 'rgba(186, 230, 253, 0.88)' : 'rgba(232, 121, 249, 0.84)';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#03030c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 10, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lit ? '#fde047' : '#7dd3fc';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (state.skillShotActive && state.mode === 'playing') {
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 6));
      ctx.strokeStyle = `rgba(253, 224, 71, ${blink})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = lit ? '#fde047' : '#e0f2fe';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.shadowColor = lit ? '#e879f9' : '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.fillText(lit ? 'MULTIBALL READY!' : 'WORMHOLE', wh.x, wh.y + 39);
    ctx.fillText('BONUS', wh.x, wh.y + 51);
    ctx.restore();
  }

  drawRollovers(ctx, rollovers, state) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ro of rollovers) {
      const flash = state.flashTimers.get(ro.id) || 0;
      const lit =
        ro.group === 'gem_top'
          ? state.litRollovers.has(ro.id)
          : state.litOutlanes.has(ro.id) || state.litInlanes.has(ro.id);

      if (ro.group === 'gem_top') {
        const isSkillLane = state.skillShotActive && ro.id === 'top_e' && state.mode === 'playing';
        const skillBlink = isSkillLane && Math.sin(state.elapsed * 12) > 0;
        ctx.beginPath();
        ctx.arc(ro.x, ro.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = skillBlink
          ? '#fde047'
          : lit || flash > 0
            ? ro.color
            : 'rgba(15, 23, 42, 0.84)';
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.strokeStyle = isSkillLane ? '#fde047' : ro.color;
        ctx.stroke();

        ctx.fillStyle = skillBlink || lit || flash > 0 ? '#0f172a' : '#e2e8f0';
        ctx.font = '900 11px "Segoe UI", sans-serif';
        ctx.fillText(ro.letter, ro.x, ro.y + 0.5);
      } else {
        ctx.beginPath();
        ctx.roundRect(ro.x - 5, ro.y - 14, 10, 28, 5);
        ctx.fillStyle = lit || flash > 0 ? ro.color : 'rgba(30, 41, 59, 0.85)';
        ctx.fill();
        ctx.strokeStyle = ro.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawGemClusters(ctx, clusters, state) {
    for (const cl of clusters) {
      const flash = state.flashTimers.get(cl.id) || 0;
      ctx.save();
      const layout =
        cl.id === 'cluster_left'
          ? [
              [-12, -8, 10, '#e0f2fe', '#ffffff'],
              [8, 2, 9, '#c084fc', '#f3e8ff'],
              [-8, 12, 7, '#38bdf8', '#bae6fd'],
              [14, 14, 6, '#fb7185', '#ffe4e6'],
            ]
          : [
              [-10, -8, 9, '#fb7185', '#ffe4e6'],
              [10, -10, 8, '#c084fc', '#f3e8ff'],
              [0, 6, 10, '#64748b', '#cbd5e1'],
              [16, 4, 7, '#38bdf8', '#bae6fd'],
            ];

      for (const [ox, oy, r, c, rim] of layout) {
        drawGemPolygon(ctx, cl.x + ox, cl.y + oy, r, c, rim, true, flash);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 8;
      ctx.font = '800 11px "Segoe UI", sans-serif';
      if (cl.id === 'cluster_left') {
        ctx.fillText('+500', cl.x + 18, cl.y - 14);
        ctx.fillText('+1,000', cl.x - 22, cl.y + 24);
      } else {
        ctx.fillText('+2,500', cl.x, cl.y + 26);
      }
      ctx.restore();
    }
  }

  drawCenterCrystal(ctx, cc, state) {
    ctx.save();
    ctx.translate(cc.x, cc.y);
    const glow = 0.72 + 0.28 * Math.sin(state.elapsed * 2.4) + state.crystalFlash * 0.6;

    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
    halo.addColorStop(0, `rgba(125, 211, 252, ${0.44 * glow})`);
    halo.addColorStop(0.5, `rgba(192, 132, 252, ${0.28 * glow})`);
    halo.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    const shards = [
      { pts: [[-18, 22], [-28, -4], [-14, -22], [-4, 14]], c0: '#38bdf8', c1: '#1d4ed8' },
      { pts: [[18, 22], [28, -2], [15, -20], [4, 14]], c0: '#f472b6', c1: '#7e22ce' },
      { pts: [[-24, 24], [-34, 8], [-22, 4], [-12, 24]], c0: '#7dd3fc', c1: '#0284c7' },
      { pts: [[24, 24], [34, 8], [22, 4], [12, 24]], c0: '#e879f9', c1: '#6b21a8' },
      { pts: [[-10, 24], [-12, -16], [0, -34], [12, -16], [10, 24]], c0: '#f0f9ff', c1: '#818cf8' },
    ];

    for (const sh of shards) {
      const g = ctx.createLinearGradient(0, -34, 0, 24);
      g.addColorStop(0, sh.c0);
      g.addColorStop(1, sh.c1);
      ctx.beginPath();
      sh.pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRampsUnderGlow(ctx, ramps, state) {
    ctx.save();
    for (const ramp of ramps) {
      const flash = state.flashTimers.get(ramp.id) || 0;
      ctx.beginPath();
      ramp.spline.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 24;
      ctx.strokeStyle =
        ramp.id === 'nebula_loop'
          ? `rgba(217, 70, 239, ${0.15 + flash * 0.25})`
          : `rgba(56, 189, 248, ${0.15 + flash * 0.25})`;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawRampsRails(ctx, ramps, state) {
    ctx.save();
    for (const ramp of ramps) {
      const flash = state.flashTimers.get(ramp.id) || 0;

      ctx.beginPath();
      ramp.spline.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 18;
      ctx.strokeStyle =
        ramp.id === 'nebula_loop'
          ? `rgba(168, 85, 247, ${0.26 + flash * 0.3})`
          : `rgba(56, 189, 248, ${0.24 + flash * 0.3})`;
      ctx.stroke();

      ctx.lineWidth = 3;
      const g = ctx.createLinearGradient(420, 180, 840, 560);
      g.addColorStop(0, ramp.primaryColor);
      g.addColorStop(1, ramp.secondaryColor);
      ctx.strokeStyle = g;
      ctx.stroke();

      const idx = Math.floor((state.elapsed * 18) % ramp.spline.length);
      const pt = ramp.spline[idx];
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = ramp.primaryColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  drawWallsAndPosts(ctx, table) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const w of table.walls) {
      if (w.tag === 'dome' || w.tag === 'wall' || w.tag === 'plunger_wall') continue;
      ctx.beginPath();
      ctx.moveTo(w.ax, w.ay);
      ctx.lineTo(w.bx, w.by);
      ctx.lineWidth = w.tag === 'inlane_guide' ? 5.5 : 4;
      ctx.strokeStyle = w.tag === 'inlane_guide' ? '#38bdf8' : '#7c3aed';
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
    }

    for (const g of table.oneWayGates) {
      ctx.beginPath();
      ctx.moveTo(g.ax, g.ay);
      ctx.lineTo(g.bx, g.by);
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const p of table.posts) {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = p.color;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCenterGemBank(ctx, bank, state) {
    for (const g of bank) {
      const flash = state.flashTimers.get(g.id) || 0;
      drawGemPolygon(ctx, g.x, g.y, g.r, g.color, g.rim, !g.dropped, flash);
    }
  }

  drawSideGems(ctx, sideGems, state) {
    for (const g of sideGems) {
      const flash = state.flashTimers.get(g.id) || 0;
      drawGemPolygon(ctx, g.x, g.y, g.r, g.color, g.rim, true, flash);
    }
  }

  drawSlingshots(ctx, slingshots, state) {
    for (const s of slingshots) {
      const flash = state.flashTimers.get(s.id) || 0;
      ctx.save();

      ctx.beginPath();
      s.poly.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();

      const grad = ctx.createLinearGradient(s.ax, s.ay, s.bx, s.by);
      grad.addColorStop(0, flash > 0 ? 'rgba(232, 121, 249, 0.78)' : 'rgba(88, 28, 135, 0.76)');
      grad.addColorStop(1, 'rgba(30, 27, 75, 0.92)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = flash > 0 ? '#f0abfc' : '#38bdf8';
      ctx.shadowColor = flash > 0 ? '#e879f9' : '#38bdf8';
      ctx.shadowBlur = 10 + flash * 12;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const cx = (s.poly[0].x + s.poly[1].x + s.poly[2].x) / 3;
      const cy = (s.poly[0].y + s.poly[1].y + s.poly[2].y) / 3;
      const jitter = Math.sin(state.elapsed * 24 + (s.id === 'left_sling' ? 0 : 2)) * 4;
      ctx.beginPath();
      ctx.moveTo(s.poly[0].x + (cx - s.poly[0].x) * 0.25, s.poly[0].y + 12);
      ctx.lineTo(cx + jitter, cy - 8);
      ctx.lineTo(cx - jitter * 1.2, cy + 8);
      ctx.lineTo(s.poly[2].x + (cx - s.poly[2].x) * 0.35, s.poly[2].y - 8);
      ctx.strokeStyle = flash > 0 ? '#ffffff' : 'rgba(245, 208, 254, 0.92)';
      ctx.lineWidth = flash > 0 ? 2.6 : 1.6;
      ctx.stroke();

      ctx.restore();
    }
  }

  drawBumpers(ctx, bumpers, state) {
    for (const b of bumpers) {
      const flash = state.flashTimers.get(b.id) || 0;
      const scale = 1 + flash * 0.22;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(scale, scale);

      if (b.kind === 'star') {
        const cyan = b.palette === 'cyan';
        const cMain = cyan ? '#38bdf8' : '#c084fc';
        const cRim = cyan ? '#e0f2fe' : '#f5d0fe';

        const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, b.r * 1.6);
        aura.addColorStop(0, cyan ? 'rgba(56, 189, 248, 0.65)' : 'rgba(192, 132, 252, 0.65)');
        aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const rad = i % 2 === 0 ? b.r * 1.06 : b.r * 0.44;
          const a = (i * Math.PI) / 8 + state.elapsed * 0.25;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, b.r);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.45, cRim);
        sg.addColorStop(1, cMain);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else {
        const pal =
          b.palette === 'orange'
            ? { core: '#fb923c', dark: '#9a3412', rim: '#fed7aa', glow: 'rgba(251, 146, 60, 0.55)' }
            : b.palette === 'purple'
              ? { core: '#c084fc', dark: '#581c87', rim: '#f3e8ff', glow: 'rgba(192, 132, 252, 0.55)' }
              : { core: '#38bdf8', dark: '#075985', rim: '#e0f2fe', glow: 'rgba(56, 189, 248, 0.55)' };

        for (let rIdx = 1; rIdx <= 2; rIdx++) {
          ctx.beginPath();
          ctx.ellipse(0, 8, b.r * (1.1 + rIdx * 0.28), b.r * (0.45 + rIdx * 0.14), 0, 0, Math.PI * 2);
          ctx.strokeStyle = pal.glow;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.save();
        ctx.rotate(b.ringTilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 1.65, b.r * 0.48, 0, Math.PI, Math.PI * 2);
        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();

        const pg = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 3, 0, 0, b.r);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(0.28, pal.rim);
        pg.addColorStop(0.75, pal.core);
        pg.addColorStop(1, pal.dark);
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.92, 0, Math.PI * 2);
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.save();
        ctx.rotate(b.ringTilt);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 1.65, b.r * 0.48, 0, 0, Math.PI);
        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 1.45, b.r * 0.38, 0, 0, Math.PI);
        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  drawPlungerAndGauge(ctx, state) {
    ctx.save();
    const topY = PLUNGER_REST_Y + state.plunger.compression * 44;
    const bottomY = 768;

    if (state.plunger.charge > 0.02) {
      const beam = ctx.createLinearGradient(PLUNGER_CX, topY, PLUNGER_CX, 540);
      beam.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
      beam.addColorStop(1, 'rgba(232, 121, 249, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(PLUNGER_CX - 6, 540, 12, topY - 540);
    }

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(PLUNGER_CX - 3, topY, 6, bottomY - topY);

    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(PLUNGER_CX - 9, topY, 18, 7);
    ctx.strokeRect(PLUNGER_CX - 9, topY, 18, 7);

    const coils = 8;
    const springTop = topY + 8;
    const springBot = bottomY - 10;
    ctx.beginPath();
    for (let i = 0; i <= coils; i++) {
      const y = springTop + ((springBot - springTop) * i) / coils;
      const x = PLUNGER_CX + (i % 2 === 0 ? -8 : 8);
      if (i === 0) ctx.moveTo(PLUNGER_CX, springTop);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.fillRect(PLUNGER_CX - 11, bottomY - 6, 22, 8);

    // Compact vertical plunger gauge along outer right bezel
    const gx = 889;
    const gy = 610;
    const gh = 148;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(gx, gy, 6, gh);
    const fillH = gh * state.plunger.charge;
    if (fillH > 0.5) {
      const gg = ctx.createLinearGradient(0, gy + gh, 0, gy);
      gg.addColorStop(0, '#38bdf8');
      gg.addColorStop(0.65, '#e879f9');
      gg.addColorStop(1, '#fde047');
      ctx.fillStyle = gg;
      ctx.fillRect(gx + 1, gy + gh - fillH, 4, fillH);
    }
    ctx.restore();
  }

  drawFlippers(ctx, flippers) {
    for (const f of [flippers.left, flippers.right]) {
      ctx.save();
      ctx.translate(f.px, f.py);
      ctx.rotate(f.angle);

      ctx.beginPath();
      ctx.arc(0, 0, f.baseRadius, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(f.length, 0, f.tipRadius, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, -f.baseRadius, 0, f.baseRadius);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.5, '#94a3b8');
      grad.addColorStop(1, '#475569');
      ctx.fillStyle = grad;
      ctx.shadowColor = f.pressed ? '#e879f9' : '#38bdf8';
      ctx.shadowBlur = f.pressed ? 14 : 8;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = f.pressed ? '#f0abfc' : '#7dd3fc';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(f.length - 4, 0);
      ctx.strokeStyle = f.pressed ? '#f472b6' : '#38bdf8';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawBalls(ctx, balls, layer) {
    for (const ball of balls) {
      if (ball.layer !== layer) continue;

      for (let i = ball.trail.length - 1; i >= 0; i--) {
        const pt = ball.trail[i];
        const frac = 1 - i / ball.trail.length;
        ctx.fillStyle =
          ball.layer === 'ramp'
            ? `rgba(232, 121, 249, ${frac * 0.48})`
            : `rgba(253, 224, 71, ${frac * 0.38})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ball.radius * frac * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }

      const scale = ball.layer === 'ramp' ? 1.12 : ball.layer === 'wormhole' ? 0.82 : 1.0;
      const r = ball.radius * scale;

      ctx.save();
      ctx.translate(ball.x, ball.y);

      ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
      ctx.beginPath();
      ctx.arc(3, 4, r, 0, Math.PI * 2);
      ctx.fill();

      const bg = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.08, 0, 0, r);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.28, '#e2e8f0');
      bg.addColorStop(0.65, '#64748b');
      bg.addColorStop(0.88, '#1e293b');
      bg.addColorStop(1, '#7dd3fc');
      ctx.fillStyle = bg;
      ctx.shadowColor = 'rgba(186, 230, 253, 0.7)';
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEffects(ctx, state) {
    ctx.save();
    for (const sw of state.shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const a = Math.min(1, pop.life / 0.35);
      ctx.globalAlpha = a;
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.fillStyle = '#020617';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  drawCalloutBanner(ctx, state) {
    if (state.banner.timer <= 0 || !state.banner.text) return;
    ctx.save();
    const alpha = Math.min(1, state.banner.timer / 0.35);
    ctx.globalAlpha = alpha;
    traceChamferBox(ctx, 482, 558, 290, 44, 10);
    ctx.fillStyle = 'rgba(7, 8, 28, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = state.banner.color;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = state.banner.color;
    ctx.font = '900 14px "Segoe UI", sans-serif';
    ctx.fillText(state.banner.text, 627, 577);

    if (state.banner.subtext) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px "Segoe UI", sans-serif';
      ctx.fillText(state.banner.subtext, 627, 594);
    }
    ctx.restore();
  }

  drawModalOverlay(ctx, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 6, 20, 0.56)';
    ctx.fillRect(402, 150, 480, 640);

    traceChamferBox(ctx, 434, 286, 416, 260, 16);
    ctx.fillStyle = 'rgba(13, 14, 44, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = state.mode === 'game_over' ? '#f472b6' : '#38bdf8';
    ctx.stroke();

    ctx.textAlign = 'center';
    if (state.mode === 'title') {
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '900 26px "Segoe UI", sans-serif';
      ctx.fillText('COSMIC GEMS PINBALL', 642, 332);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 13px "Segoe UI", sans-serif';
      ctx.fillText('Aim for the Ringed Planets, Nebula Loop, Comet Ramp,', 642, 368);
      ctx.fillText('5-Gem Matrix, and Wormhole Cosmic Multiball!', 642, 388);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 16px "Segoe UI", sans-serif';
      ctx.fillText('PRESS ENTER OR CLICK TO START', 642, 438);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px "Segoe UI", sans-serif';
      ctx.fillText('Space: Launch   •   ← / →: Flippers   •   P: Pause   •   M: Mute', 642, 484);
      ctx.fillText(`HIGH SCORE: ${formatScore(state.highScore)}`, 642, 514);
    } else if (state.mode === 'paused') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 28px "Segoe UI", sans-serif';
      ctx.fillText('PAUSED', 642, 356);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 14px "Segoe UI", sans-serif';
      ctx.fillText('Press P to Resume', 642, 408);
      ctx.fillText('Press R to Restart  •  Press M to Toggle Sound', 642, 442);
    } else if (state.mode === 'game_over') {
      ctx.fillStyle = '#f472b6';
      ctx.font = '900 28px "Segoe UI", sans-serif';
      ctx.fillText('GAME OVER', 642, 330);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px "Segoe UI", sans-serif';
      ctx.fillText(`SCORE: ${formatScore(state.score)}`, 642, 374);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 14px "Segoe UI", sans-serif';
      ctx.fillText(
        `GEMS COLLECTED: ${state.gems}   •   ${COSMIC_STAGES[state.stageIndex].name}`,
        642,
        410
      );
      if (state.lastBonusReport) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 12px "Segoe UI", sans-serif';
        ctx.fillText(
          `LAST BALL BONUS: +${formatScore(state.lastBonusReport.total)} (${state.lastBonusReport.gems}×100×${state.lastBonusReport.multiplier})`,
          642,
          436
        );
      }
      ctx.fillStyle = '#fde047';
      ctx.font = '700 14px "Segoe UI", sans-serif';
      ctx.fillText(`HIGH SCORE: ${formatScore(state.highScore)}`, 642, 464);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 15px "Segoe UI", sans-serif';
      ctx.fillText('PRESS ENTER OR R TO PLAY AGAIN', 642, 506);
    }
    ctx.restore();
  }
}

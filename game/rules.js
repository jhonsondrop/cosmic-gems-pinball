/**
 * Cosmic Gems Pinball - Rules, Progression, Scoring & Effects
 * Manages 3-ball arcade flow, 5 cosmic stages, G-E-M lane multipliers,
 * Skill Shot, 5-Gem Matrix, Wormhole Multiball, Ball Save, Bonus Tally, and FX.
 */

import { BALL_RADIUS, COSMIC_STAGES, PLUNGER_CX, PLUNGER_REST_Y } from './table.js';
import { createPinball } from './physics.js';

export function formatScore(val) {
  return Math.floor(val).toLocaleString('en-US');
}

export function createSessionState(table) {
  let storedHigh = 25000;
  try {
    const raw = window.localStorage?.getItem('cosmic_gems_high_score');
    if (raw) storedHigh = Math.max(25000, parseInt(raw, 10) || 25000);
  } catch {
    // Ignore storage errors in sandboxed contexts
  }

  const state = {
    mode: 'title', // 'title' | 'playing' | 'paused' | 'game_over'
    score: 0,
    highScore: storedHigh,
    ballNumber: 1,
    maxBalls: 3,
    gems: 0,
    gemsThisBall: 0,
    stageIndex: 0,
    multiplier: 1,
    comboCount: 0,
    comboTimer: 0,
    lastRampId: null,
    skillShotTimer: 0,
    skillShotActive: false,
    ballSaveTimer: 12,
    ballSaveLit: true,
    ballHasLeftPlunger: false,
    wormholeHits: 0,
    wormholeMultiballLit: false,
    multiballActive: false,
    extraBallAwarded: false,
    gemBankResetTimer: 0,
    balls: [],
    plunger: {
      holding: false,
      charge: 0,
      compression: 0,
      lastPercent: 0,
    },
    litRollovers: new Set(),
    litOutlanes: new Set(),
    litInlanes: new Set(),
    flashTimers: new Map(),
    crystalFlash: 0,
    wormholePulse: 0,
    nudgeFlash: 0,
    banner: {
      text: '',
      subtext: '',
      color: '#38bdf8',
      timer: 0,
    },
    popups: [],
    particles: [],
    shockwaves: [],
    eventLog: [],
    lastBonusReport: null,
    elapsed: 0,
  };

  resetTargets(table, state);
  return state;
}

export function resetTargets(table, state) {
  for (const gem of table.centerGemBank) {
    gem.dropped = false;
  }
  state.litRollovers.clear();
  state.litOutlanes.clear();
  state.litInlanes.clear();
  state.flashTimers.clear();
  state.gemBankResetTimer = 0;
}

export function startNewSession(table, state) {
  state.mode = 'playing';
  state.score = 0;
  state.ballNumber = 1;
  state.maxBalls = 3;
  state.gems = 0;
  state.gemsThisBall = 0;
  state.stageIndex = 0;
  state.multiplier = 1;
  state.comboCount = 0;
  state.comboTimer = 0;
  state.lastRampId = null;
  state.wormholeHits = 0;
  state.wormholeMultiballLit = false;
  state.multiballActive = false;
  state.extraBallAwarded = false;
  state.lastBonusReport = null;
  state.popups = [];
  state.particles = [];
  state.shockwaves = [];
  state.eventLog = [];
  resetTargets(table, state);
  serveBall(state, 'HOLD SPACE TO LAUNCH!');
}

export function serveBall(state, bannerTitle = 'READY FOR LAUNCH') {
  state.balls = [createPinball(PLUNGER_CX, PLUNGER_REST_Y - BALL_RADIUS - 2, 0, 0)];
  state.plunger.holding = false;
  state.plunger.charge = 0;
  state.plunger.compression = 0;
  state.ballHasLeftPlunger = false;
  state.ballSaveTimer = 12;
  state.ballSaveLit = true;
  state.skillShotActive = true;
  state.skillShotTimer = 6.0;
  state.gemsThisBall = 0;
  state.comboCount = 0;
  state.comboTimer = 0;
  showCallout(state, bannerTitle, `BALL ${state.ballNumber} / ${state.maxBalls} • AIM FOR SKILL SHOT`, '#38bdf8', 2.4);
}

/**
 * Shifts lit G-E-M top rollover lamps left or right when flippers fire.
 */
export function rotateTopLanes(state, dir) {
  const keys = ['top_g', 'top_e', 'top_m'];
  const bits = keys.map((k) => state.litRollovers.has(k));
  if (!bits.some(Boolean) || bits.every(Boolean)) return;
  const rotated = dir < 0 ? [bits[1], bits[2], bits[0]] : [bits[2], bits[0], bits[1]];
  keys.forEach((k, idx) => {
    if (rotated[idx]) state.litRollovers.add(k);
    else state.litRollovers.delete(k);
  });
}

export function showCallout(state, text, subtext = '', color = '#38bdf8', duration = 2.0) {
  state.banner.text = text;
  state.banner.subtext = subtext;
  state.banner.color = color;
  state.banner.timer = duration;
}

function addScore(state, basePoints, x, y, label = '', color = '#fde047') {
  const gained = Math.round(basePoints * state.multiplier);
  state.score += gained;
  if (state.score > state.highScore) {
    state.highScore = state.score;
    try {
      window.localStorage?.setItem('cosmic_gems_high_score', String(state.highScore));
    } catch {
      // Ignore storage error
    }
  }
  const clampedX = Math.min(792, Math.max(462, x));
  let spawnY = Math.max(208, y);
  for (const existing of state.popups) {
    if (Math.abs(existing.x - clampedX) < 105 && Math.abs(existing.y - spawnY) < 18) {
      spawnY = existing.y + 18;
    }
  }
  const text = label ? `${label} +${formatScore(gained)}` : `+${formatScore(gained)}`;
  state.popups.push({
    x: clampedX,
    y: spawnY,
    vy: -42,
    text,
    color,
    life: 1.05,
    maxLife: 1.05,
  });
  if (label) {
    state.eventLog.unshift({ text: `${label} (+${formatScore(gained)})`, color });
    if (state.eventLog.length > 5) state.eventLog.pop();
  }
  return gained;
}

function addGems(state, amount, audio) {
  state.gems += amount;
  state.gemsThisBall += amount;
  const stage = COSMIC_STAGES[state.stageIndex];
  if (state.stageIndex < COSMIC_STAGES.length - 1 && state.gems >= stage.goalGems) {
    state.stageIndex += 1;
    const next = COSMIC_STAGES[state.stageIndex];
    state.crystalFlash = 1.0;
    audio.playStageUp();
    showCallout(state, next.name, 'STAGE CLEARED! +5,000', '#c084fc', 2.8);
    addScore(state, 5000, 627, 460, 'STAGE UP', '#e879f9');
  }
}

export function spawnParticles(state, x, y, color, count = 12, ringRadius = 0) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = 70 + Math.random() * 190;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      color,
      size: 2 + Math.random() * 2.5,
      life: 0.42 + Math.random() * 0.25,
      maxLife: 0.65,
    });
  }
  if (ringRadius > 0) {
    state.shockwaves.push({
      x,
      y,
      r: 12,
      maxR: ringRadius,
      color,
      life: 0.36,
      maxLife: 0.36,
    });
  }
}

/**
 * Processes gameplay events emitted by the physics engine.
 */
export function processPhysicsEvents(table, state, events, audio) {
  for (const ev of events) {
    switch (ev.type) {
      case 'bumper': {
        const b = ev.bumper;
        const idx = table.bumpers.indexOf(b);
        state.flashTimers.set(b.id, 0.28);
        const burstColor =
          b.palette === 'orange'
            ? '#fb923c'
            : b.palette === 'purple'
              ? '#c084fc'
              : b.palette === 'violet'
                ? '#e879f9'
                : '#38bdf8';
        spawnParticles(state, b.x, b.y, burstColor, 14, 58);
        addScore(state, b.points, b.x, b.y - 22, b.label, burstColor);
        addGems(state, b.gems, audio);
        audio.playBumper(b.kind, idx);
        break;
      }

      case 'slingshot': {
        const s = ev.sling;
        state.flashTimers.set(s.id, 0.24);
        spawnParticles(state, ev.x, ev.y, '#e879f9', 10, 34);
        addScore(state, s.points, ev.x, ev.y - 16, 'LIGHTNING KICK', '#e879f9');
        audio.playSlingshot();
        break;
      }

      case 'center_gem': {
        const g = ev.gem;
        const idx = table.centerGemBank.indexOf(g);
        g.dropped = true;
        state.flashTimers.set(g.id, 0.45);
        spawnParticles(state, g.x, g.y, g.color, 15, 42);
        addScore(state, g.points, g.x, g.y - 20, g.name, g.color);
        addGems(state, 2, audio);
        audio.playGemHit(idx);

        if (table.centerGemBank.every((item) => item.dropped)) {
          state.wormholeMultiballLit = true;
          state.ballSaveTimer = Math.max(state.ballSaveTimer, 10);
          state.ballSaveLit = true;
          state.crystalFlash = 1.0;
          state.gemBankResetTimer = 0.9;
          addScore(state, 5000, 627, 490, 'GEM MATRIX CLEAR!', '#fde047');
          showCallout(state, 'GEM MATRIX COMPLETE!', 'WORMHOLE MULTIBALL LIT!', '#fde047', 2.6);
          audio.playStageUp();
        }
        break;
      }

      case 'side_gem': {
        const sg = ev.gem;
        state.flashTimers.set(sg.id, 0.35);
        spawnParticles(state, sg.x, sg.y, sg.color, 12, 36);
        addScore(state, sg.points, sg.x, sg.y - 18, sg.name, sg.color);
        addGems(state, 2, audio);
        audio.playGemHit(3);
        break;
      }

      case 'gem_cluster': {
        const c = ev.cluster;
        state.flashTimers.set(c.id, 0.35);
        spawnParticles(state, c.x, c.y, '#c084fc', 12, 44);
        addScore(state, c.points, c.x, c.y - 18, 'GEM CLUSTER', '#a855f7');
        addGems(state, c.gems, audio);
        audio.playGemHit(4);
        break;
      }

      case 'rollover': {
        const ro = ev.rollover;
        state.flashTimers.set(ro.id, 0.35);
        audio.playRollover();

        if (ro.group === 'gem_top') {
          state.litRollovers.add(ro.id);
          if (state.skillShotActive && ro.id === 'top_e') {
            state.skillShotActive = false;
            state.skillShotTimer = 0;
            addScore(state, 3000, ro.x, ro.y - 24, 'SKILL SHOT!', '#fde047');
            showCallout(state, 'SKILL SHOT!', 'CENTER LANE PRECISION +3,000', '#fde047', 2.2);
            audio.playStageUp();
          } else {
            addScore(state, ro.points, ro.x, ro.y - 16, `LANE ${ro.letter}`, ro.color);
          }
          addGems(state, 1, audio);
          if (['top_g', 'top_e', 'top_m'].every((k) => state.litRollovers.has(k))) {
            state.litRollovers.clear();
            state.multiplier = Math.min(5, state.multiplier + 1);
            addScore(state, 2000, 627, 200, `X${state.multiplier} MULTIPLIER!`, '#38bdf8');
            showCallout(state, `X${state.multiplier} MULTIPLIER!`, 'G-E-M LANES COMPLETE', '#38bdf8', 2.1);
            audio.playStageUp();
          }
        } else if (ro.letter === 'BALL SAVE') {
          state.litOutlanes.add(ro.id);
          addScore(state, ro.points, ro.x, ro.y - 16, 'OUTLANE', '#fbbf24');
          if (state.litOutlanes.has('outlane_left') && state.litOutlanes.has('outlane_right')) {
            state.litOutlanes.clear();
            state.ballSaveTimer = Math.max(state.ballSaveTimer, 12);
            state.ballSaveLit = true;
            showCallout(state, 'BALL SAVE RE-LIT!', '12 SECONDS PROTECTION', '#fbbf24', 2.0);
            audio.playBallSave();
          }
        } else if (ro.letter === 'EXTRA BALL') {
          state.litInlanes.add(ro.id);
          addScore(state, ro.points, ro.x, ro.y - 16, 'INLANE', '#38bdf8');
          if (
            !state.extraBallAwarded &&
            state.litInlanes.has('inlane_left') &&
            state.litInlanes.has('inlane_right')
          ) {
            state.litInlanes.clear();
            state.extraBallAwarded = true;
            state.maxBalls += 1;
            showCallout(state, 'EXTRA BALL AWARDED!', `BALL LIMIT NOW ${state.maxBalls}`, '#38bdf8', 2.4);
            audio.playStageUp();
          }
        }
        break;
      }

      case 'ramp_enter': {
        const r = ev.ramp;
        state.flashTimers.set(r.id, 1.0);
        spawnParticles(state, r.entryX, r.entryY, r.primaryColor, 14, 46);
        audio.playRamp();
        break;
      }

      case 'ramp_complete': {
        const r = ev.ramp;
        state.comboTimer = 8.0;
        const crossover = state.lastRampId && state.lastRampId !== r.id;
        state.comboCount = crossover ? Math.min(4, state.comboCount + 1) : 1;
        state.lastRampId = r.id;
        const comboFactor = state.comboCount > 1 ? state.comboCount : 1;
        const pts = r.points * comboFactor;
        const tag = state.comboCount > 1 ? `${r.name} ${state.comboCount}X COMBO!` : `${r.name}!`;
        addScore(state, pts, r.entryX, r.entryY - 40, tag, r.primaryColor);
        addGems(state, r.gems, audio);
        state.crystalFlash = 0.85;
        showCallout(state, tag, `+${formatScore(pts * state.multiplier)}`, r.primaryColor, 1.8);
        break;
      }

      case 'wormhole_enter': {
        state.wormholePulse = 1.0;
        state.wormholeHits += 1;
        spawnParticles(state, table.wormhole.x, table.wormhole.y, '#c084fc', 24, 72);
        audio.playWormhole();
        break;
      }

      case 'wormhole_eject': {
        const wh = table.wormhole;
        spawnParticles(state, wh.x, wh.y, '#38bdf8', 18, 65);
        addGems(state, wh.gems, audio);

        if (state.skillShotActive) {
          state.skillShotActive = false;
          state.skillShotTimer = 0;
          addScore(state, 3000, wh.x, wh.y - 36, 'WORMHOLE SKILL SHOT!', '#fde047');
        }

        const startMultiball =
          (state.wormholeMultiballLit || state.wormholeHits % 2 === 0) &&
          state.balls.length < 2;

        if (startMultiball) {
          state.wormholeMultiballLit = false;
          state.multiballActive = true;
          state.ballSaveTimer = Math.max(state.ballSaveTimer, 10);
          state.ballSaveLit = true;
          state.crystalFlash = 1.0;
          const extra = createPinball(wh.x - 14, wh.y + 18, -140, 290);
          extra.hitCooldowns.set('wormhole', 1.2);
          state.balls.push(extra);
          addScore(state, 10000, wh.x, wh.y - 26, 'COSMIC MULTIBALL!', '#e879f9');
          showCallout(state, 'COSMIC MULTIBALL!', '2 BALLS IN PLAY!', '#e879f9', 2.8);
          audio.playMultiball();
        } else {
          state.wormholeMultiballLit = true;
          addScore(state, wh.points, wh.x, wh.y - 24, 'WORMHOLE BONUS', '#38bdf8');
          showCallout(state, 'WORMHOLE BONUS!', 'NEXT WARP = MULTIBALL!', '#38bdf8', 2.1);
        }
        break;
      }

      case 'flipper_hit': {
        state.crystalFlash = Math.max(state.crystalFlash, 0.25);
        break;
      }

      case 'drain': {
        const idx = state.balls.indexOf(ev.ball);
        if (idx !== -1) state.balls.splice(idx, 1);

        if (state.balls.length > 0) {
          state.multiballActive = state.balls.length > 1;
          audio.playRollover();
          break;
        }
        state.multiballActive = false;

        if (state.ballSaveLit && state.ballSaveTimer > 0 && state.ballHasLeftPlunger) {
          state.ballSaveLit = false;
          state.ballSaveTimer = 0;
          state.crystalFlash = 1.0;
          const saved = createPinball(PLUNGER_CX, PLUNGER_REST_Y - BALL_RADIUS - 2, 0, -860);
          state.balls = [saved];
          state.ballHasLeftPlunger = true;
          showCallout(state, 'BALL SAVED!', 'COSMIC RESCUE LAUNCH!', '#fbbf24', 2.3);
          audio.playBallSave();
          break;
        }

        audio.playDrain();
        const endBonus = state.gemsThisBall * 100 * state.multiplier;
        state.score += endBonus;
        if (state.score > state.highScore) {
          state.highScore = state.score;
          try {
            window.localStorage?.setItem('cosmic_gems_high_score', String(state.highScore));
          } catch {
            // Ignore storage error
          }
        }
        state.lastBonusReport = {
          gems: state.gemsThisBall,
          multiplier: state.multiplier,
          total: endBonus,
        };

        if (state.ballNumber < state.maxBalls) {
          state.ballNumber += 1;
          state.multiplier = 1;
          serveBall(state, `BONUS +${formatScore(endBonus)} • BALL ${state.ballNumber}`);
        } else {
          state.mode = 'game_over';
          state.balls = [];
          showCallout(state, 'GAME OVER', `FINAL SCORE: ${formatScore(state.score)}`, '#f472b6', 5.0);
        }
        break;
      }
    }
  }
}

/**
 * Advances timers, plunger compression, gem bank reset, and visual FX pools.
 */
export function tickSessionTimers(table, state, dt) {
  state.elapsed += dt;

  if (!state.ballHasLeftPlunger && state.balls.some((b) => !b.inPlungerLane)) {
    state.ballHasLeftPlunger = true;
  }

  if (state.mode === 'playing' && state.ballHasLeftPlunger) {
    if (state.ballSaveTimer > 0) {
      state.ballSaveTimer = Math.max(0, state.ballSaveTimer - dt);
      if (state.ballSaveTimer <= 0) state.ballSaveLit = false;
    }
    if (state.skillShotTimer > 0) {
      state.skillShotTimer = Math.max(0, state.skillShotTimer - dt);
      if (state.skillShotTimer <= 0) state.skillShotActive = false;
    }
  }

  if (state.gemBankResetTimer > 0) {
    state.gemBankResetTimer -= dt;
    if (state.gemBankResetTimer <= 0) {
      state.gemBankResetTimer = 0;
      for (const item of table.centerGemBank) item.dropped = false;
    }
  }

  if (state.mode === 'playing') {
    const readyInLane = state.balls.some((b) => b.inPlungerLane && b.y > 610);
    if (state.plunger.holding && readyInLane) {
      state.plunger.charge = Math.min(1, state.plunger.charge + dt * 1.15);
      state.plunger.compression = state.plunger.charge;
      state.plunger.lastPercent = Math.round(state.plunger.charge * 100);
    } else {
      state.plunger.compression = Math.max(0, state.plunger.compression - dt * 9.0);
      if (!state.plunger.holding) state.plunger.charge = 0;
    }
  }

  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer <= 0) {
      state.comboCount = 0;
      state.lastRampId = null;
    }
  }

  for (const [k, remaining] of state.flashTimers.entries()) {
    if (remaining - dt <= 0) state.flashTimers.delete(k);
    else state.flashTimers.set(k, remaining - dt);
  }
  state.crystalFlash = Math.max(0, state.crystalFlash - dt * 1.8);
  state.wormholePulse = Math.max(0, state.wormholePulse - dt * 1.5);
  state.nudgeFlash = Math.max(0, state.nudgeFlash - dt * 3.0);
  if (state.banner.timer > 0) state.banner.timer = Math.max(0, state.banner.timer - dt);

  for (let i = state.popups.length - 1; i >= 0; i--) {
    const p = state.popups[i];
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.popups.splice(i, 1);
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - 2.2 * dt;
    pt.vy *= 1 - 2.2 * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      state.shockwaves.splice(i, 1);
      continue;
    }
    const progress = 1 - sw.life / sw.maxLife;
    sw.r = 12 + (sw.maxR - 12) * progress;
  }
}

/**
 * Cosmic Gems Pinball - Sub-Stepped 2D Pinball Physics Engine
 * Handles ball kinematics, tapered flipper contacts, bumper/slingshot impulses,
 * one-way launch gate, elevated ramp splines, wormhole capture, and multiball impacts.
 */

import {
  BALL_RADIUS,
  DRAIN_Y,
  GRAVITY,
  MAX_BALL_SPEED,
  PLUNGER_CX,
  PLUNGER_LEFT,
  PLUNGER_REST_Y,
} from './table.js';

function clampValue(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

function closestSegmentPoint(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { x: ax, y: ay, t: 0 };
  const t = clampValue(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/**
 * Creates a ball entity with trail and per-feature hit cooldown tracking.
 */
export function createPinball(x = PLUNGER_CX, y = PLUNGER_REST_Y - BALL_RADIUS - 2, vx = 0, vy = 0) {
  return {
    id: Math.random().toString(36).slice(2, 9),
    x,
    y,
    vx,
    vy,
    radius: BALL_RADIUS,
    layer: 'playfield', // 'playfield' | 'ramp' | 'wormhole'
    rampRef: null,
    rampDist: 0,
    warpTimer: 0,
    trail: [],
    hitCooldowns: new Map(),
    stuckTimer: 0,
    inPlungerLane: x > PLUNGER_LEFT,
  };
}

function sampleSpline(points, dist) {
  let rem = dist;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (rem <= len || i === points.length - 2) {
      const f = len > 1e-5 ? clampValue(rem / len, 0, 1) : 1;
      return {
        x: a.x + dx * f,
        y: a.y + dy * f,
        tx: len > 1e-5 ? dx / len : 0,
        ty: len > 1e-5 ? dy / len : 1,
        done: i === points.length - 2 && rem >= len,
      };
    }
    rem -= len;
  }
  const end = points[points.length - 1];
  return { x: end.x, y: end.y, tx: 0, ty: 1, done: true };
}

function stepFlippers(flippers, leftDown, rightDown, dt) {
  const riseRate = 21.0;
  const dropRate = 13.8;

  const advance = (flipper, active) => {
    flipper.pressed = active;
    flipper.prevAngle = flipper.angle;
    const goal = active ? flipper.activeAngle : flipper.restAngle;
    const delta = goal - flipper.angle;
    const maxStep = (active ? riseRate : dropRate) * dt;
    flipper.angle = Math.abs(delta) <= maxStep ? goal : flipper.angle + Math.sign(delta) * maxStep;
    flipper.angularVelocity = dt > 1e-6 ? (flipper.angle - flipper.prevAngle) / dt : 0;
  };

  advance(flippers.left, leftDown);
  advance(flippers.right, rightDown);
}

function resolveSegmentHit(ball, seg, isOneWay = false) {
  const hit = closestSegmentPoint(ball.x, ball.y, seg.ax, seg.ay, seg.bx, seg.by);
  const dx = ball.x - hit.x;
  const dy = ball.y - hit.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= ball.radius || dist < 1e-6) return false;

  const nx = dx / dist;
  const ny = dy / dist;

  if (isOneWay) {
    const onPlungerSide = (ball.x - seg.ax) * seg.allowDirX + (ball.y - seg.ay) * seg.allowDirY <= 0;
    const headingIntoPlayfield = ball.vx * seg.allowDirX + ball.vy * seg.allowDirY > 0;
    if (onPlungerSide || headingIntoPlayfield) return false;
  }

  ball.x += nx * (ball.radius - dist);
  ball.y += ny * (ball.radius - dist);

  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const bounce = seg.restitution ?? 0.44;
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;

    // Gentle wall roll damping
    const tx = -ny;
    const ty = nx;
    const vt = ball.vx * tx + ball.vy * ty;
    ball.vx -= vt * 0.003 * tx;
    ball.vy -= vt * 0.003 * ty;
    return true;
  }
  return false;
}

function resolveFlipperHit(ball, flipper) {
  const tipX = flipper.px + Math.cos(flipper.angle) * flipper.length;
  const tipY = flipper.py + Math.sin(flipper.angle) * flipper.length;
  const hit = closestSegmentPoint(ball.x, ball.y, flipper.px, flipper.py, tipX, tipY);
  const radiusAtHit = flipper.baseRadius + (flipper.tipRadius - flipper.baseRadius) * hit.t;
  const minDist = ball.radius + radiusAtHit;

  const dx = ball.x - hit.x;
  const dy = ball.y - hit.y;
  const dist = Math.hypot(dx, dy);
  if (dist >= minDist || dist < 1e-6) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  ball.x += nx * (minDist - dist);
  ball.y += ny * (minDist - dist);

  const rx = hit.x - flipper.px;
  const ry = hit.y - flipper.py;
  const surfVx = -flipper.angularVelocity * ry;
  const surfVy = flipper.angularVelocity * rx;

  const relVx = ball.vx - surfVx;
  const relVy = ball.vy - surfVy;
  const relVn = relVx * nx + relVy * ny;

  if (relVn < 0) {
    const snapping = Math.abs(flipper.angularVelocity) > 2;
    const bounce = snapping ? 0.64 : 0.34;
    ball.vx -= (1 + bounce) * relVn * nx;
    ball.vy -= (1 + bounce) * relVn * ny;

    if (snapping) {
      const leverage = 0.46 + 0.54 * hit.t;
      ball.vx += surfVx * 0.34 * leverage;
      ball.vy += surfVy * 0.34 * leverage;
    }
    return true;
  }
  return false;
}

/**
 * Advances all balls and flippers through 8 substeps and pushes physics events.
 */
export function advancePhysics(table, balls, plunger, inputs, dt, events) {
  const substeps = 8;
  const subDt = dt / substeps;

  for (const ball of balls) {
    for (const [k, remaining] of ball.hitCooldowns.entries()) {
      if (remaining - dt <= 0) ball.hitCooldowns.delete(k);
      else ball.hitCooldowns.set(k, remaining - dt);
    }
    ball.trail.unshift({ x: ball.x, y: ball.y, layer: ball.layer });
    if (ball.trail.length > 16) ball.trail.pop();
  }

  for (let s = 0; s < substeps; s++) {
    stepFlippers(table.flippers, inputs.leftFlipper, inputs.rightFlipper, subDt);

    for (const ball of balls) {
      if (ball.layer === 'ramp') {
        ball.rampDist += ball.rampRef.speed * subDt;
        const pos = sampleSpline(ball.rampRef.spline, ball.rampDist);
        ball.x = pos.x;
        ball.y = pos.y;
        ball.vx = pos.tx * ball.rampRef.speed;
        ball.vy = pos.ty * ball.rampRef.speed;
        if (pos.done) {
          ball.layer = 'playfield';
          ball.vx = ball.rampRef.exitVx;
          ball.vy = ball.rampRef.exitVy;
          events.push({ type: 'ramp_complete', ramp: ball.rampRef, ball });
          ball.rampRef = null;
        }
        continue;
      }

      if (ball.layer === 'wormhole') {
        ball.warpTimer -= subDt;
        const p = 1 - clampValue(ball.warpTimer / 0.48, 0, 1);
        const ang = p * Math.PI * 4.5;
        const rad = (1 - p) * 14;
        ball.x = table.wormhole.x + Math.cos(ang) * rad;
        ball.y = table.wormhole.y + Math.sin(ang) * rad;
        if (ball.warpTimer <= 0) {
          ball.layer = 'playfield';
          const ejectAng = Math.PI * 0.5 + (Math.random() - 0.5) * 0.7;
          const ejectSpd = 365 + Math.random() * 85;
          ball.x = table.wormhole.x;
          ball.y = table.wormhole.y + 16;
          ball.vx = Math.cos(ejectAng) * ejectSpd;
          ball.vy = Math.sin(ejectAng) * ejectSpd;
          ball.hitCooldowns.set('wormhole', 0.9);
          events.push({ type: 'wormhole_eject', ball });
        }
        continue;
      }

      // Gravity and subtle air damping
      ball.vy += GRAVITY * subDt;
      ball.vx *= 1 - 0.025 * subDt;
      ball.vy *= 1 - 0.025 * subDt;

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Plunger seat resting & spring pull
      ball.inPlungerLane = ball.x > PLUNGER_LEFT + 2 && ball.y > 280;
      const springTopY = PLUNGER_REST_Y + plunger.compression * 44;
      if (ball.inPlungerLane && ball.y + ball.radius >= springTopY) {
        ball.y = springTopY - ball.radius;
        if (ball.vy > 0) ball.vy = -ball.vy * 0.16;
        ball.vx *= 0.9;
      }

      for (const wall of table.walls) {
        resolveSegmentHit(ball, wall, false);
      }

      for (const gate of table.oneWayGates) {
        resolveSegmentHit(ball, gate, true);
      }

      for (const post of table.posts) {
        const dx = ball.x - post.x;
        const dy = ball.y - post.y;
        const minDist = ball.radius + post.r;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x += nx * (minDist - dist);
          ball.y += ny * (minDist - dist);
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            ball.vx -= 1.54 * vn * nx;
            ball.vy -= 1.54 * vn * ny;
          }
        }
      }

      for (const sling of table.slingshots) {
        const hit = closestSegmentPoint(ball.x, ball.y, sling.ax, sling.ay, sling.bx, sling.by);
        const dx = ball.x - hit.x;
        const dy = ball.y - hit.y;
        const dist = Math.hypot(dx, dy);
        if (dist < ball.radius && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x += nx * (ball.radius - dist);
          ball.y += ny * (ball.radius - dist);
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            const innerFace = nx * sling.nx + ny * sling.ny > 0.3;
            if (innerFace && !ball.hitCooldowns.has(sling.id)) {
              ball.vx = sling.nx * sling.kickSpeed + (Math.random() - 0.5) * 32;
              ball.vy = sling.ny * sling.kickSpeed;
              ball.hitCooldowns.set(sling.id, 0.08);
              events.push({ type: 'slingshot', sling, x: hit.x, y: hit.y, ball });
            } else {
              ball.vx -= 1.45 * vn * nx;
              ball.vy -= 1.45 * vn * ny;
            }
          }
        }
      }

      for (const bumper of table.bumpers) {
        const dx = ball.x - bumper.x;
        const dy = ball.y - bumper.y;
        const minDist = ball.radius + bumper.r;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x += nx * (minDist - dist);
          ball.y += ny * (minDist - dist);
          if (!ball.hitCooldowns.has(bumper.id)) {
            ball.vx = nx * bumper.kickSpeed + (Math.random() - 0.5) * 28;
            ball.vy = ny * bumper.kickSpeed + (Math.random() - 0.5) * 20;
            ball.hitCooldowns.set(bumper.id, 0.07);
            events.push({ type: 'bumper', bumper, ball });
          } else {
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn < 0) {
              ball.vx -= 1.7 * vn * nx;
              ball.vy -= 1.7 * vn * ny;
            }
          }
        }
      }

      for (const gem of table.centerGemBank) {
        if (gem.dropped) continue;
        const dx = ball.x - gem.x;
        const dy = ball.y - gem.y;
        const minDist = ball.radius + gem.r;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x += nx * (minDist - dist);
          ball.y += ny * (minDist - dist);
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            ball.vx -= 1.65 * vn * nx;
            ball.vy -= 1.65 * vn * ny;
          }
          if (!ball.hitCooldowns.has(gem.id)) {
            ball.hitCooldowns.set(gem.id, 0.14);
            events.push({ type: 'center_gem', gem, ball });
          }
        }
      }

      for (const sGem of table.sideGems) {
        const dx = ball.x - sGem.x;
        const dy = ball.y - sGem.y;
        const minDist = ball.radius + sGem.r;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist > 1e-6) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x += nx * (minDist - dist);
          ball.y += ny * (minDist - dist);
          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            ball.vx -= 1.72 * vn * nx;
            ball.vy -= 1.72 * vn * ny;
          }
          if (!ball.hitCooldowns.has(sGem.id)) {
            ball.hitCooldowns.set(sGem.id, 0.35);
            events.push({ type: 'side_gem', gem: sGem, ball });
          }
        }
      }

      if (resolveFlipperHit(ball, table.flippers.left)) {
        if (!ball.hitCooldowns.has('flipper_left') && table.flippers.left.angularVelocity < -1) {
          ball.hitCooldowns.set('flipper_left', 0.08);
          events.push({ type: 'flipper_hit', side: 'left', ball });
        }
      }
      if (resolveFlipperHit(ball, table.flippers.right)) {
        if (!ball.hitCooldowns.has('flipper_right') && table.flippers.right.angularVelocity > 1) {
          ball.hitCooldowns.set('flipper_right', 0.08);
          events.push({ type: 'flipper_hit', side: 'right', ball });
        }
      }

      // Wormhole vortex capture
      if (!ball.hitCooldowns.has('wormhole')) {
        if (Math.hypot(ball.x - table.wormhole.x, ball.y - table.wormhole.y) < table.wormhole.r - 3) {
          ball.layer = 'wormhole';
          ball.warpTimer = 0.48;
          ball.vx = 0;
          ball.vy = 0;
          events.push({ type: 'wormhole_enter', ball });
          continue;
        }
      }

      // Elevated ramp captures (Nebula Loop & Comet Ramp)
      for (const ramp of table.ramps) {
        if (ball.hitCooldowns.has(ramp.id)) continue;
        if (
          Math.hypot(ball.x - ramp.entryX, ball.y - ramp.entryY) < ramp.entryRadius &&
          ball.vy < ramp.minVy
        ) {
          ball.layer = 'ramp';
          ball.rampRef = ramp;
          ball.rampDist = 0;
          ball.hitCooldowns.set(ramp.id, 1.1);
          events.push({ type: 'ramp_enter', ramp, ball });
          break;
        }
      }
      if (ball.layer !== 'playfield') continue;

      for (const ro of table.rollovers) {
        if (ball.hitCooldowns.has(ro.id)) continue;
        if (Math.hypot(ball.x - ro.x, ball.y - ro.y) < ro.r + ball.radius * 0.4) {
          ball.hitCooldowns.set(ro.id, 0.45);
          events.push({ type: 'rollover', rollover: ro, ball });
        }
      }

      for (const cluster of table.gemClusterRollovers) {
        if (ball.hitCooldowns.has(cluster.id)) continue;
        if (Math.hypot(ball.x - cluster.x, ball.y - cluster.y) < cluster.r) {
          ball.hitCooldowns.set(cluster.id, 0.55);
          events.push({ type: 'gem_cluster', cluster, ball });
        }
      }

      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > MAX_BALL_SPEED) {
        const scale = MAX_BALL_SPEED / speed;
        ball.vx *= scale;
        ball.vy *= scale;
      }
    }

    // Ball-to-ball collisions during multiball
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.layer !== 'playfield') continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.layer !== 'playfield') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const dist = Math.hypot(dx, dy);
        if (dist < minDist && dist > 1e-5) {
          const nx = dx / dist;
          const ny = dy / dist;
          const push = (minDist - dist) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) {
            const imp = -0.92 * vn;
            a.vx -= imp * nx;
            a.vy -= imp * ny;
            b.vx += imp * nx;
            b.vy += imp * ny;
          }
        }
      }
    }
  }

  // Drain & anti-stall post-checks
  for (let i = balls.length - 1; i >= 0; i--) {
    const ball = balls[i];
    if (ball.layer === 'playfield' && ball.y > DRAIN_Y) {
      events.push({ type: 'drain', ballIndex: i, ball });
      continue;
    }

    if (ball.layer === 'playfield' && !ball.inPlungerLane) {
      const spd = Math.hypot(ball.vx, ball.vy);
      const holdingFlipper = inputs.leftFlipper || inputs.rightFlipper;
      const cradling = holdingFlipper && ball.y > 685 && ball.x > 525 && ball.x < 730;
      if (spd < 10 && !cradling) {
        ball.stuckTimer += dt;
        if (ball.stuckTimer > 1.8) {
          ball.vx += (Math.random() - 0.5) * 140;
          ball.vy -= 120;
          ball.stuckTimer = 0;
        }
      } else {
        ball.stuckTimer = 0;
      }
    }
  }
}

/**
 * Fires the plunger spring into any ball resting in the launch lane.
 * Weak launches (< ~65% power) stay in the lane and fall back so they can be relaunched.
 */
export function launchFromPlunger(balls, charge) {
  let launched = false;
  for (const ball of balls) {
    if (ball.layer === 'playfield' && ball.inPlungerLane && ball.y > 615) {
      const power = clampValue(charge, 0.08, 1);
      // 0.08 -> -275 px/s (weak launch, rises ~70px & drops back)
      // 0.45 -> -534 px/s (medium-weak launch, drops back into lane)
      // 0.72..1.0 -> -723..-920 px/s (clears top arch cleanly into G-E-M lanes)
      ball.vy = -(220 + power * 700);
      ball.vx = 0;
      launched = true;
    }
  }
  return launched;
}

/**
 * Applies a subtle table nudge impulse to live playfield balls.
 */
export function applyTableNudge(balls, dirX, dirY) {
  for (const ball of balls) {
    if (ball.layer === 'playfield' && !ball.inPlungerLane) {
      ball.vx += dirX * 95;
      ball.vy += dirY * 65;
    }
  }
}

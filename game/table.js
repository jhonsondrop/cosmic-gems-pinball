/**
 * Cosmic Gems Pinball - Table Geometry, Layout & Constants
 * Defines physical playfield boundaries, bumpers, targets, elevated ramp splines,
 * one-way launch gate, slingshots, rollover lanes, and flippers.
 */

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

export const PLAYFIELD_LEFT = 402;
export const PLAYFIELD_RIGHT = 852;
export const PLAYFIELD_CX = 627;
export const PLUNGER_LEFT = 852;
export const PLUNGER_RIGHT = 882;
export const PLUNGER_CX = 867;
export const PLUNGER_REST_Y = 674;
export const DRAIN_Y = 776;

export const BALL_RADIUS = 9.5;
export const GRAVITY = 540;
export const MAX_BALL_SPEED = 1480;

export const COSMIC_STAGES = [
  { id: 1, name: 'STAGE 01: NEBULA DRIFT', goalGems: 35 },
  { id: 2, name: 'STAGE 02: STARLIGHT FORGE', goalGems: 75 },
  { id: 3, name: 'STAGE 03: PULSAR CORE', goalGems: 125 },
  { id: 4, name: 'STAGE 04: COSMIC NEBULA', goalGems: 200 },
  { id: 5, name: 'STAGE 05: SUPERNOVA CROWN', goalGems: 300 },
];

/**
 * Generates line segments approximating an elliptical arc for wall collisions.
 */
function buildArcSegments(cx, cy, rx, ry, startAngle, endAngle, steps, restitution = 0.42, tag = 'wall') {
  const segments = [];
  for (let i = 0; i < steps; i++) {
    const t0 = startAngle + ((endAngle - startAngle) * i) / steps;
    const t1 = startAngle + ((endAngle - startAngle) * (i + 1)) / steps;
    segments.push({
      ax: cx + Math.cos(t0) * rx,
      ay: cy + Math.sin(t0) * ry,
      bx: cx + Math.cos(t1) * rx,
      by: cy + Math.sin(t1) * ry,
      restitution,
      tag,
    });
  }
  return segments;
}

/**
 * Samples a cubic Bezier curve into evenly spaced 2D points for elevated ramp tracks.
 */
function sampleCubicCurve(p0, p1, p2, p3, steps = 20) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const u2 = u * u;
    const t2 = t * t;
    points.push({
      x: u2 * u * p0.x + 3 * u2 * t * p1.x + 3 * u * t2 * p2.x + t2 * t * p3.x,
      y: u2 * u * p0.y + 3 * u2 * t * p1.y + 3 * u * t2 * p2.y + t2 * t * p3.y,
    });
  }
  return points;
}

/**
 * Builds the complete Cosmic Gems pinball table layout.
 */
export function createPinballTable() {
  // Smooth outer top dome from plunger wall (882, 260) over apex (642, 150) to left wall (402, 260)
  const topDome = buildArcSegments(642, 260, 240, 110, 0, -Math.PI, 44, 0.34, 'dome');

  const walls = [
    ...topDome,
    // Left outer wall
    { ax: 402, ay: 260, bx: 402, by: 690, restitution: 0.44, tag: 'wall' },
    // Plunger outer wall & floor
    { ax: 882, ay: 260, bx: 882, by: 735, restitution: 0.32, tag: 'plunger_wall' },
    { ax: 852, ay: 735, bx: 882, by: 735, restitution: 0.2, tag: 'plunger_floor' },
    // Plunger / playfield divider (open above y = 296 for launch arch)
    { ax: 852, ay: 296, bx: 852, by: 735, restitution: 0.44, tag: 'divider' },
    // Drain aprons guiding lost balls to drain slot
    { ax: 402, ay: 690, bx: 556, by: 784, restitution: 0.3, tag: 'apron' },
    { ax: 852, ay: 690, bx: 698, by: 784, restitution: 0.3, tag: 'apron' },

    // Left outlane/inlane divider and tangent rail feeding left flipper
    { ax: 438, ay: 604, bx: 438, by: 682, restitution: 0.42, tag: 'lane_wall' },
    { ax: 438, ay: 682, bx: 552.1, by: 712.9, restitution: 0.22, tag: 'inlane_guide' },
    // Right outlane/inlane divider and tangent rail feeding right flipper
    { ax: 816, ay: 604, bx: 816, by: 682, restitution: 0.42, tag: 'lane_wall' },
    { ax: 816, ay: 682, bx: 701.9, by: 712.9, restitution: 0.22, tag: 'inlane_guide' },

    // Left slingshot passive outer & bottom walls
    { ax: 478, ay: 574, bx: 478, by: 642, restitution: 0.45, tag: 'sling_side' },
    { ax: 478, ay: 642, bx: 530, by: 666, restitution: 0.45, tag: 'sling_bottom' },
    // Right slingshot passive outer & bottom walls
    { ax: 776, ay: 574, bx: 776, by: 642, restitution: 0.45, tag: 'sling_side' },
    { ax: 776, ay: 642, bx: 724, by: 666, restitution: 0.45, tag: 'sling_bottom' },

    // Nebula Loop & Comet Ramp funnel walls
    { ax: 486, ay: 514, bx: 474, by: 444, restitution: 0.52, tag: 'ramp_guide' },
    { ax: 768, ay: 514, bx: 780, by: 444, restitution: 0.52, tag: 'ramp_guide' },

    // Top G-E-M rollover dividers
    { ax: 603, ay: 186, bx: 603, by: 214, restitution: 0.4, tag: 'rollover_fin' },
    { ax: 651, ay: 186, bx: 651, by: 214, restitution: 0.4, tag: 'rollover_fin' },
  ];

  // One-way gate at top of plunger divider: lets leftward launches enter playfield, blocks return
  const oneWayGates = [
    {
      ax: 852,
      ay: 205,
      bx: 852,
      by: 296,
      allowDirX: -1,
      allowDirY: 0,
      restitution: 0.54,
    },
  ];

  // Rounded rubber posts preventing sharp-corner snags
  const posts = [
    { x: 852, y: 296, r: 6, color: '#38bdf8' },
    { x: 438, y: 604, r: 6, color: '#a855f7' },
    { x: 816, y: 604, r: 6, color: '#a855f7' },
    { x: 478, y: 574, r: 6, color: '#38bdf8' },
    { x: 776, y: 574, r: 6, color: '#38bdf8' },
    { x: 478, y: 642, r: 5, color: '#38bdf8' },
    { x: 776, y: 642, r: 5, color: '#38bdf8' },
    { x: 530, y: 666, r: 6, color: '#d946ef' },
    { x: 724, y: 666, r: 6, color: '#d946ef' },
    { x: 486, y: 514, r: 9, color: '#a855f7' },
    { x: 768, y: 514, r: 9, color: '#38bdf8' },
    { x: 474, y: 444, r: 6, color: '#d946ef' },
    { x: 780, y: 444, r: 6, color: '#38bdf8' },
    { x: 603, y: 186, r: 4, color: '#38bdf8' },
    { x: 603, y: 214, r: 4, color: '#38bdf8' },
    { x: 651, y: 186, r: 4, color: '#38bdf8' },
    { x: 651, y: 214, r: 4, color: '#38bdf8' },
    { x: 528, y: 526, r: 9, color: '#d946ef' },
    { x: 726, y: 526, r: 9, color: '#38bdf8' },
  ];

  const slingshots = [
    {
      id: 'left_sling',
      ax: 478,
      ay: 574,
      bx: 530,
      by: 666,
      nx: 0.871,
      ny: -0.492,
      kickSpeed: 565,
      points: 350,
      poly: [
        { x: 478, y: 574 },
        { x: 478, y: 642 },
        { x: 530, y: 666 },
      ],
    },
    {
      id: 'right_sling',
      ax: 776,
      ay: 574,
      bx: 724,
      by: 666,
      nx: -0.871,
      ny: -0.492,
      kickSpeed: 565,
      points: 350,
      poly: [
        { x: 776, y: 574 },
        { x: 776, y: 642 },
        { x: 724, y: 666 },
      ],
    },
  ];

  // 2 Crystal Star Bumpers + 3 Ringed Planet Pop Bumpers
  const bumpers = [
    {
      id: 'star_left',
      kind: 'star',
      x: 496,
      y: 268,
      r: 20,
      kickSpeed: 535,
      points: 600,
      gems: 1,
      palette: 'cyan',
      ringTilt: 0,
      label: 'ICE STAR',
    },
    {
      id: 'star_right',
      kind: 'star',
      x: 758,
      y: 268,
      r: 20,
      kickSpeed: 535,
      points: 600,
      gems: 1,
      palette: 'violet',
      ringTilt: 0,
      label: 'NOVA STAR',
    },
    {
      id: 'planet_orange',
      kind: 'planet',
      x: 540,
      y: 344,
      r: 23,
      kickSpeed: 580,
      points: 750,
      gems: 1,
      palette: 'orange',
      ringTilt: -0.22,
      label: 'SOLARIS',
    },
    {
      id: 'planet_purple',
      kind: 'planet',
      x: 714,
      y: 344,
      r: 23,
      kickSpeed: 580,
      points: 750,
      gems: 1,
      palette: 'purple',
      ringTilt: 0.22,
      label: 'NEBULA',
    },
    {
      id: 'planet_blue',
      kind: 'planet',
      x: 627,
      y: 396,
      r: 24,
      kickSpeed: 605,
      points: 900,
      gems: 2,
      palette: 'blue',
      ringTilt: -0.14,
      label: 'AZURE',
    },
  ];

  const wormhole = {
    x: 627,
    y: 268,
    r: 23,
    points: 5000,
    gems: 5,
  };

  // Center 5-Gem Drop Target Bank
  const centerGemBank = [
    { id: 'bank_blue', x: 561, y: 520, r: 10.5, color: '#38bdf8', rim: '#bae6fd', name: 'BLUE GEM', points: 1000, dropped: false },
    { id: 'bank_purple', x: 594, y: 525, r: 10.5, color: '#c084fc', rim: '#f3e8ff', name: 'AMETHYST', points: 1000, dropped: false },
    { id: 'bank_yellow', x: 627, y: 527, r: 10.5, color: '#facc15', rim: '#fef08a', name: 'SOLAR GEM', points: 1200, dropped: false },
    { id: 'bank_red', x: 660, y: 525, r: 10.5, color: '#fb7185', rim: '#ffe4e6', name: 'RUBY GEM', points: 1000, dropped: false },
    { id: 'bank_diamond', x: 693, y: 520, r: 10.5, color: '#e0f2fe', rim: '#ffffff', name: 'STAR DIAMOND', points: 1500, dropped: false },
  ];

  const sideGems = [
    { id: 'side_blue', x: 432, y: 332, r: 11, color: '#38bdf8', rim: '#bae6fd', name: 'SAPPHIRE', points: 800 },
    { id: 'side_pink', x: 816, y: 318, r: 11, color: '#f472b6', rim: '#fbcfe8', name: 'ROSE QUARTZ', points: 800 },
    { id: 'side_yellow', x: 822, y: 368, r: 11, color: '#facc15', rim: '#fef08a', name: 'CITRINE', points: 800 },
  ];

  const gemClusterRollovers = [
    {
      id: 'cluster_left',
      x: 524,
      y: 446,
      r: 22,
      points: 1000,
      gems: 2,
    },
    {
      id: 'cluster_right',
      x: 730,
      y: 446,
      r: 22,
      points: 2500,
      gems: 3,
    },
  ];

  const rollovers = [
    { id: 'top_g', group: 'gem_top', letter: 'G', x: 579, y: 200, r: 14, points: 500, color: '#38bdf8' },
    { id: 'top_e', group: 'gem_top', letter: 'E', x: 627, y: 200, r: 14, points: 500, color: '#c084fc' },
    { id: 'top_m', group: 'gem_top', letter: 'M', x: 675, y: 200, r: 14, points: 500, color: '#f472b6' },
    { id: 'outlane_left', group: 'lower_lane', letter: 'BALL SAVE', x: 420, y: 642, r: 14, points: 600, color: '#fbbf24' },
    { id: 'inlane_left', group: 'lower_lane', letter: 'EXTRA BALL', x: 458, y: 642, r: 14, points: 750, color: '#38bdf8' },
    { id: 'inlane_right', group: 'lower_lane', letter: 'EXTRA BALL', x: 796, y: 642, r: 14, points: 750, color: '#38bdf8' },
    { id: 'outlane_right', group: 'lower_lane', letter: 'BALL SAVE', x: 834, y: 642, r: 14, points: 600, color: '#fbbf24' },
  ];

  // Elevated Neon Ramp Tracks feeding directly back onto the inlane rails
  const nebulaSpline = [
    ...sampleCubicCurve({ x: 438, y: 436 }, { x: 414, y: 312 }, { x: 428, y: 184 }, { x: 518, y: 180 }, 18),
    ...sampleCubicCurve({ x: 518, y: 180 }, { x: 576, y: 182 }, { x: 556, y: 280 }, { x: 460, y: 336 }, 16).slice(1),
    ...sampleCubicCurve({ x: 460, y: 336 }, { x: 420, y: 382 }, { x: 452, y: 510 }, { x: 458, y: 610 }, 16).slice(1),
  ];

  const cometSpline = [
    ...sampleCubicCurve({ x: 816, y: 436 }, { x: 840, y: 312 }, { x: 826, y: 184 }, { x: 736, y: 180 }, 18),
    ...sampleCubicCurve({ x: 736, y: 180 }, { x: 678, y: 182 }, { x: 698, y: 280 }, { x: 794, y: 336 }, 16).slice(1),
    ...sampleCubicCurve({ x: 794, y: 336 }, { x: 834, y: 382 }, { x: 802, y: 510 }, { x: 796, y: 610 }, 16).slice(1),
  ];

  const ramps = [
    {
      id: 'nebula_loop',
      name: 'NEBULA LOOP',
      entryX: 438,
      entryY: 436,
      entryRadius: 26,
      minVy: -155,
      points: 2500,
      gems: 4,
      speed: 630,
      exitVx: 0,
      exitVy: 220,
      spline: nebulaSpline,
      primaryColor: '#d946ef',
      secondaryColor: '#38bdf8',
    },
    {
      id: 'comet_ramp',
      name: 'COMET RAMP',
      entryX: 816,
      entryY: 436,
      entryRadius: 26,
      minVy: -155,
      points: 3000,
      gems: 5,
      speed: 655,
      exitVx: 0,
      exitVy: 220,
      spline: cometSpline,
      primaryColor: '#fbbf24',
      secondaryColor: '#38bdf8',
    },
  ];

  const flippers = {
    left: {
      side: 'left',
      px: 548,
      py: 722,
      length: 64,
      baseRadius: 10,
      tipRadius: 6,
      restAngle: 0.42,
      activeAngle: -0.54,
      angle: 0.42,
      prevAngle: 0.42,
      angularVelocity: 0,
      pressed: false,
    },
    right: {
      side: 'right',
      px: 706,
      py: 722,
      length: 64,
      baseRadius: 10,
      tipRadius: 6,
      restAngle: Math.PI - 0.42,
      activeAngle: Math.PI + 0.54,
      angle: Math.PI - 0.42,
      prevAngle: Math.PI - 0.42,
      angularVelocity: 0,
      pressed: false,
    },
  };

  const centerCrystal = {
    x: 627,
    y: 650,
    radius: 46,
  };

  return {
    walls,
    oneWayGates,
    posts,
    slingshots,
    bumpers,
    wormhole,
    centerGemBank,
    sideGems,
    gemClusterRollovers,
    rollovers,
    ramps,
    flippers,
    centerCrystal,
  };
}

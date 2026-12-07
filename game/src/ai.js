// ai.js — the brains of the nine players you do not control. Teammates hold
// a shifting formation and make runs; opponents press, mark and shoot; the
// goalkeepers guard their line and dive at shots.

import { PITCH, GOAL, TUNE, TEAMS } from './config.js';
import { clamp, dist, norm } from './physics.js';

function goalX(team) {
  return team.attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
}
function ownGoalX(team) {
  return team.attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
}
function formationSpot(p, ball, team) {
  // A slot shifts toward the ball and up the pitch when its team attacks.
  const attackShift = team.attack * 0.10 * (ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2);
  const fx = clamp(p.slot.x + attackShift, 0.03, 0.97);
  const fy = p.slot.y + (ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h * 0.10;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + clamp(fy, 0.05, 0.95) * PITCH.h,
  };
}

function moveToward(p, tx, ty, speed, dt) {
  const d = norm(tx - p.x, ty - p.y);
  const distance = dist(p, { x: tx, y: ty });
  const s = Math.min(speed, distance * 4);
  return { vx: d.x * s, vy: d.y * s };
}

// Decide what an AI player with the ball does this frame. Returns an action:
// {type:'dribble', vx, vy} | {type:'pass', target} | {type:'shoot'}.
export function decideWithBall(p, mates, foes, ball, rng) {
  const gx = goalX(p.team);
  const gy = PITCH.y + PITCH.h / 2;
  const toGoal = dist(p, { x: gx, y: gy });
  const nearestFoe = foes.reduce((best, f) => Math.min(best, dist(p, f)), Infinity);
  // Shoot when close to goal with a lane, more likely the closer we are.
  if (toGoal < TUNE.aiShootRange) {
    const chance = (1 - toGoal / TUNE.aiShootRange) * 0.55 + 0.05;
    if (rng() < chance) return { type: 'shoot' };
  }
  // Pass when pressed, or when a mate is clearly better placed.
  if (nearestFoe < TUNE.aiPassPressure) {
    let best = null, bestScore = -Infinity;
    for (const m of mates) {
      if (m === p || m.role === 'GK') continue;
      const forward = (m.x - p.x) * p.team.attack;
      const foeNear = foes.reduce((b, f) => Math.min(b, dist(m, f)), Infinity);
      const score = forward * 0.7 + foeNear * 1.4 + (m.role === 'FW' ? 60 : 0);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best && rng() < 0.8) return { type: 'pass', target: best };
  }
  // Otherwise dribble toward the goal, bending away from the nearest foe.
  let dx = (gx - p.x) * 0.9, dy = (gy - p.y) * 0.55;
  const foe = foes.reduce((b, f) => (dist(p, f) < dist(p, b) ? f : b), foes[0]);
  if (foe && dist(p, foe) < 120) {
    const away = norm(p.x - foe.x, p.y - foe.y);
    dx += away.x * 160; dy += away.y * 160;
  }
  const n = norm(dx, dy);
  return { type: 'dribble', vx: n.x * TUNE.walkSpeed, vy: n.y * TUNE.walkSpeed };
}

// One AI step for a player without the ball. Returns desired velocity.
export function decideOffBall(p, mates, foes, ball, controlled, rng) {
  const team = p.team;
  const ourBall = ball.owner && ball.owner.team === team;
  const ballLoose = !ball.owner;
  if (p.role === 'GK') {
    // Guard the line: stand between the ball and the goal centre, a step out.
    const gx = ownGoalX(team);
    const gy = PITCH.y + PITCH.h / 2;
    const px = gx + (team.attack === 1 ? 26 : -26); // a step inside from the line
    const ty = clamp(gy + (ball.y - gy) * 0.3, gy - GOAL.half - 30, gy + GOAL.half + 30);
    // Dive at a fast ball heading for the goal.
    const ballToGoal = team.attack === 1
      ? (ball.vx < -260 && ball.x < PITCH.x + 260)
      : (ball.vx > 260 && ball.x > PITCH.x + PITCH.w - 260);
    if (ballToGoal && Math.abs(ball.y - gy) < GOAL.half + 40) {
      return { vx: clamp((ball.x - p.x) * 6, -TUNE.gkDiveSpeed, TUNE.gkDiveSpeed), vy: clamp((ball.y - p.y) * 6, -TUNE.gkDiveSpeed, TUNE.gkDiveSpeed) };
    }
    return moveToward(p, px, ty, TUNE.walkSpeed * 0.9, 0);
  }
  if (ourBall) {
    // Support: hold formation, but the striker pushes up and the midfielder
    // drifts into space ahead of the ball.
    const spot = formationSpot(p, ball, team);
    if (p.role === 'FW') spot.x += team.attack * 70;
    if (p.role === 'MF') spot.x += team.attack * 40;
    return moveToward(p, spot.x, spot.y, TUNE.walkSpeed * 0.85, 0);
  }
  if (ballLoose) {
    // Chase a loose ball, unless a mate is clearly closer.
    const matesCloser = mates.some((m) => m !== p && m.role !== 'GK' && dist(m, ball) < dist(p, ball) - 24);
    if (!matesCloser) return moveToward(p, ball.x, ball.y, TUNE.walkSpeed, 0);
    const spot = formationSpot(p, ball, team);
    return moveToward(p, spot.x, spot.y, TUNE.walkSpeed * 0.8, 0);
  }
  // Defending: the nearest outfield player presses the carrier, the next
  // one cuts the passing lane, the rest fall back goalside.
  const carrier = ball.owner;
  const pressers = mates.filter((m) => m.role !== 'GK')
    .sort((a, b) => dist(a, carrier) - dist(b, carrier));
  if (pressers[0] === p) {
    return moveToward(p, carrier.x, carrier.y, TUNE.walkSpeed * 1.02, 0);
  }
  if (pressers[1] === p) {
    // Stand between the carrier and the most dangerous mate.
    const danger = mates.filter((m) => m.role === 'FW')[0];
    const mx = carrier.x + (danger ? (danger.x - carrier.x) * 0.4 : 0);
    const my = carrier.y + (danger ? (danger.y - carrier.y) * 0.4 : 0);
    return moveToward(p, mx, my, TUNE.walkSpeed, 0);
  }
  const spot = formationSpot(p, ball, team);
  spot.x -= team.attack * 50; // drop goalside
  return moveToward(p, spot.x, spot.y, TUNE.walkSpeed * 0.85, 0);
}

// Pick the best pass target for a human pass toward a point or direction:
// the mate nearest the click, weighted toward mates ahead of the ball.
export function pickPassTarget(from, mates, point) {
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    if (m === from || m.role === 'GK') continue;
    const d = dist(m, point);
    const forward = (m.x - from.x) * from.team.attack;
    const score = -d + forward * 0.8;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

export { TEAMS };

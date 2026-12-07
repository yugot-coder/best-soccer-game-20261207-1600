// physics.js — movement, ball flight and collisions. Pure functions over
// plain objects, so the match logic in world.js stays readable.

import { PITCH, GOAL, TUNE } from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function len(x, y) { return Math.hypot(x, y); }
export function norm(x, y) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

// Move a player toward a desired velocity with acceleration and friction.
export function stepPlayer(p, vx, vy, dt) {
  p.vx += vx * TUNE.accel * dt;
  p.vy += vy * TUNE.accel * dt;
  const damp = Math.exp(-TUNE.friction * dt);
  p.vx *= damp; p.vy *= damp;
  const speed = len(p.vx, p.vy);
  const max = p.sprinting ? TUNE.sprintSpeed : TUNE.walkSpeed;
  if (speed > max) { p.vx *= max / speed; p.vy *= max / speed; }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  // Players stay inside the pitch, plus a little room behind the goals.
  p.x = clamp(p.x, PITCH.x - GOAL.depth, PITCH.x + PITCH.w + GOAL.depth);
  p.y = clamp(p.y, PITCH.y, PITCH.y + PITCH.h);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.face = Math.atan2(p.vy, p.vx);
}

// Roll the ball, bounce it off the pitch walls and the posts, and let a
// shot in the air fall back to the ground. Returns 'goal-home' when the
// ball crosses the left goal line inside the mouth, 'goal-away' for the
// right one, 'out-left' / 'out-right' / 'out-top' / 'out-bottom' when it
// leaves the pitch anywhere else, and null while play continues.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-TUNE.ballFriction * dt);
  ball.vx *= damp; ball.vy *= damp;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= TUNE.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -140) { ball.vz = -ball.vz * 0.42; }
      else ball.vz = 0;
    }
  }
  const cy = PITCH.y + PITCH.h / 2;
  const top = PITCH.y, bottom = PITCH.y + PITCH.h;
  const left = PITCH.x, right = PITCH.x + PITCH.w;
  // Goal mouths: the ball may cross the line there.
  const inMouth = Math.abs(ball.y - cy) < GOAL.half - 2;
  if (ball.x < left - GOAL.depth) {
    if (inMouth && ball.z < 26) return 'goal-home';
    ball.x = left - GOAL.depth; ball.vx = Math.abs(ball.vx) * TUNE.ballBounce;
    return 'out-left';
  }
  if (ball.x > right + GOAL.depth) {
    if (inMouth && ball.z < 26) return 'goal-away';
    ball.x = right + GOAL.depth; ball.vx = -Math.abs(ball.vx) * TUNE.ballBounce;
    return 'out-right';
  }
  if (ball.y < top) {
    // A shot over the bar still counts as a goal if it was inside the mouth.
    if (ball.x < left && inMouth && ball.z < 26) return 'goal-home';
    if (ball.x > right && inMouth && ball.z < 26) return 'goal-away';
    ball.y = top; ball.vy = Math.abs(ball.vy) * TUNE.ballBounce;
    return 'out-top';
  }
  if (ball.y > bottom) {
    ball.y = bottom; ball.vy = -Math.abs(ball.vy) * TUNE.ballBounce;
    return 'out-bottom';
  }
  // Goal posts: the ball bounces off the two posts of each goal.
  for (const gx of [left, right]) {
    for (const py of [cy - GOAL.half, cy + GOAL.half]) {
      const dx = ball.x - gx, dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      const min = TUNE.ballRadius + 4;
      if (d < min && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny;
          ball.vx *= 0.85; ball.vy *= 0.85;
        }
        ball.x = gx + nx * min; ball.y = py + ny * min;
      }
    }
  }
  return null;
}

// Keep two players from overlapping: push them apart along their centres.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = TUNE.playerRadius * 2 - 2;
      if (d < min && d > 0.01) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// A free ball close to a player's feet is picked up into a dribble.
export function tryPickup(ball, player) {
  if (ball.owner || ball.z > 14) return false;
  if (dist(ball, player) < TUNE.playerRadius + TUNE.ballRadius + 6) {
    ball.owner = player;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    return true;
  }
  return false;
}

// The dribbled ball rides just ahead of its owner, in facing direction.
export function carryBall(ball, owner) {
  ball.x = owner.x + Math.cos(owner.face) * TUNE.dribbleOffset;
  ball.y = owner.y + Math.sin(owner.face) * TUNE.dribbleOffset;
  ball.z = 0;
}

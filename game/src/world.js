// world.js — the match itself: state machine, clock, goals, restarts,
// stamina and tackles. It owns the players, the ball and the score.

import { PITCH, GOAL, TEAMS, FORMATION, TUNE, MATCH_SECONDS, GOAL_CELEBRATE_MS, KICKOFF_MS, makeRng } from './config.js';
import { clamp, dist, norm, stepPlayer, stepBall, separatePlayers, tryPickup, carryBall } from './physics.js';
import { decideWithBall, decideOffBall, pickPassTarget } from './ai.js';
import { playKick, playWhistle, playCheer, playBounce } from './audio.js';

export function createPlayer(team, slot, index) {
  return {
    team, role: slot.role, slot, index,
    x: 0, y: 0, vx: 0, vy: 0, face: team.attack === 1 ? 0 : Math.PI,
    stamina: TUNE.staminaMax, sprinting: false,
    tackleAt: -10, staggerUntil: 0, number: index + 1,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed || 20261207);
  const world = {
    rng,
    state: 'title', // title | kickoff | play | goal | fulltime | paused
    prevState: 'play',
    stateMs: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    scorer: null,
    message: '',
    messageMs: 0,
    crowd: 0, // 0 calm .. 1 roaring
    crowdTarget: 0.12,
    players: [],
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null },
    controlled: null,
    charge: 0, // shot charge, 0..1
    charging: false,
    time: 0,
    shotCount: 0,
    passCount: 0,
  };
  for (const team of [TEAMS.home, TEAMS.away]) {
    FORMATION.forEach((slot, i) => world.players.push(createPlayer(team, slot, i)));
  }
  resetPositions(world, 'home');
  world.controlled = world.players.find((p) => p.team === TEAMS.home && p.role === 'MF');
  return world;
}

// Put every player on its formation spot, facing its attack, ball at centre.
export function resetPositions(world, kickoffTeamId) {
  const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
  for (const p of world.players) {
    const attack = p.team.attack;
    const fx = p.team.id === kickoffTeamId ? p.slot.x : 1 - p.slot.x;
    const fy = p.slot.y;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + fy * PITCH.h;
    // Mirror the kickoff team's striker to the centre spot.
    if (p.team.id === kickoffTeamId && p.role === 'FW') { p.x = cx - attack * 26; p.y = cy; }
    if (p.team.id !== kickoffTeamId && p.role === 'FW') { p.x = cx - attack * 60; p.y = cy + 40; }
    p.vx = 0; p.vy = 0;
    p.face = attack === 1 ? 0 : Math.PI;
    p.stamina = TUNE.staminaMax;
  }
  world.ball.x = cx; world.ball.y = cy; world.ball.z = 0;
  world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.owner = null;
  world.ball.lastTouch = null;
  world.charge = 0; world.charging = false;
}

export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.clock = MATCH_SECONDS;
  world.crowd = 0.2; world.crowdTarget = 0.15;
  resetPositions(world, 'home');
  world.controlled = world.players.find((p) => p.team === TEAMS.home && p.role === 'MF');
  world.state = 'kickoff';
  world.stateMs = 0;
  world.message = 'KICK OFF';
  world.messageMs = KICKOFF_MS;
  playWhistle(false);
}

function setState(world, state) {
  world.state = state;
  world.stateMs = 0;
}

function awardGoal(world, scoringTeamId) {
  const scoring = scoringTeamId === 'home' ? TEAMS.home : TEAMS.away;
  world.score[scoringTeamId] += 1;
  world.scorer = scoring;
  world.message = 'GOAL!';
  world.messageMs = GOAL_CELEBRATE_MS;
  world.crowd = 1; world.crowdTarget = 0.55;
  playCheer();
  playWhistle(false);
  setState(world, 'goal');
}

function restartAfterGoal(world) {
  const conceding = world.scorer.id === 'home' ? 'away' : 'home';
  resetPositions(world, conceding);
  world.controlled = world.players.find((p) => p.team === TEAMS.home && p.role === 'MF');
  setState(world, 'kickoff');
  world.message = 'KICK OFF';
  world.messageMs = KICKOFF_MS;
}

// The ball left the pitch without a goal: put it back with a restart.
function handleOutOfBounds(world, where) {
  const ball = world.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const last = ball.lastTouch;
  const lastTeam = last ? last.team : TEAMS.home;
  // Goal kick / corner: behind the goal line. Throw-in: off the side.
  if (where === 'out-left' || where === 'out-right') {
    const isLeft = where === 'out-left';
    const attackTeam = isLeft ? TEAMS.away : TEAMS.home;
    const defending = isLeft ? TEAMS.home : TEAMS.away;
    const crossedForGoalKick = lastTeam === attackTeam;
    if (crossedForGoalKick) {
      // Goal kick: ball with the defending goalkeeper.
      const gk = world.players.find((p) => p.team === defending && p.role === 'GK');
      ball.owner = gk;
      ball.x = gk.x; ball.y = gk.y;
      world.message = 'GOAL KICK';
    } else {
      // Corner: ball placed near the corner, attacking striker takes it.
      const fw = world.players.find((p) => p.team === attackTeam && p.role === 'FW');
      ball.x = isLeft ? PITCH.x + 30 : PITCH.x + PITCH.w - 30;
      ball.y = cy + (ball.y > cy ? 150 : -150);
      ball.owner = fw;
      fw.x = ball.x; fw.y = ball.y;
      world.message = 'CORNER';
    }
  } else {
    // Throw-in: nearest outfield player of the team that did not touch it last.
    const throwTeam = lastTeam === TEAMS.home ? TEAMS.away : TEAMS.home;
    const taker = world.players
      .filter((p) => p.team === throwTeam && p.role !== 'GK')
      .sort((a, b) => dist(a, ball) - dist(b, ball))[0];
    ball.x = clamp(ball.x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
    ball.y = where === 'out-top' ? PITCH.y + 4 : PITCH.y + PITCH.h - 4;
    ball.owner = taker;
    taker.x = ball.x; taker.y = ball.y;
    world.message = 'THROW-IN';
  }
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  world.messageMs = 1200;
  world.ball.lastTouch = ball.owner;
}

export function shootBall(world, player, power) {
  const ball = world.ball;
  const targetX = player.team.attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  // Aim at the far post from the keeper, with a little error.
  const aimY = cy + (world.rng() < 0.5 ? -1 : 1) * (GOAL.half - 18) * (0.5 + world.rng() * 0.5);
  const d = norm(targetX - ball.x, aimY - ball.y);
  const speed = TUNE.shootSpeed * (0.55 + 0.6 * power);
  ball.owner = null;
  ball.vx = d.x * speed; ball.vy = d.y * speed;
  ball.vz = TUNE.shotRise * (0.4 + 0.8 * power);
  ball.lastTouch = player;
  world.shotCount += 1;
  playKick(power);
}

export function passBall(world, player, target, point) {
  const ball = world.ball;
  let tx, ty;
  if (target) {
    tx = target.x + target.vx * TUNE.passLead;
    ty = target.y + target.vy * TUNE.passLead;
  } else if (point) {
    tx = point.x; ty = point.y;
  } else {
    tx = player.x + Math.cos(player.face) * 220;
    ty = player.y + Math.sin(player.face) * 220;
  }
  const d = norm(tx - ball.x, ty - ball.y);
  const distance = dist(ball, { x: tx, y: ty });
  const speed = clamp(TUNE.passSpeed * (0.7 + distance / 700), 380, 720);
  ball.owner = null;
  ball.vx = d.x * speed; ball.vy = d.y * speed;
  ball.vz = 0; ball.z = 0;
  ball.lastTouch = player;
  world.passCount += 1;
  playKick(0.35);
}

// A tackle: the defender lunges at the carrier; on success the ball pops loose.
function tryTackle(world, defender, carrier, dt) {
  if (world.time - defender.tackleAt < TUNE.tackleCooldown) return;
  if (dist(defender, carrier) > TUNE.tackleRange + 6) return;
  defender.tackleAt = world.time;
  if (world.rng() < TUNE.tackleWin) {
    const ball = world.ball;
    ball.owner = null;
    const d = norm(ball.x - defender.x, ball.y - defender.y);
    // Pop the ball clear, and stagger the tackled player so they cannot
    // instantly pick it back up again.
    ball.vx = d.x * 480 + defender.vx * 0.5;
    ball.vy = d.y * 480 + defender.vy * 0.5;
    ball.lastTouch = defender;
    carrier.staggerUntil = world.time + 0.5;
    playKick(0.3);
  }
}

// Auto-switch control to the home player best placed to win the ball.
function updateControlled(world) {
  const ball = world.ball;
  const home = world.players.filter((p) => p.team === TEAMS.home && p.role !== 'GK');
  if (ball.owner && ball.owner.team === TEAMS.home) {
    world.controlled = ball.owner;
    return;
  }
  let best = home[0], bestD = Infinity;
  for (const p of home) {
    const d = dist(p, ball) + (p === world.controlled ? -30 : 0);
    if (d < bestD) { bestD = d; best = p; }
  }
  world.controlled = best;
}

export function updateWorld(world, input, dt) {
  world.time += dt;
  world.stateMs += dt * 1000;
  world.crowd += (world.crowdTarget - world.crowd) * dt * 0.8;
  if (world.messageMs > 0) world.messageMs -= dt * 1000;

  if (world.state === 'title' || world.state === 'fulltime') return;
  if (world.state === 'kickoff') {
    if (world.stateMs >= KICKOFF_MS) setState(world, 'play');
    return;
  }
  if (world.state === 'goal') {
    // Players jog back while the crowd celebrates; the ball stays put.
    if (world.stateMs >= GOAL_CELEBRATE_MS) restartAfterGoal(world);
    return;
  }
  if (world.state !== 'play') return;

  // The clock runs; at zero the whistle blows for full time.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    world.ball.owner = null;
    world.message = ''; // the full-time screen says it, no banner on top
    world.messageMs = 0;
    world.crowdTarget = 0.5;
    playWhistle(true);
    setState(world, 'fulltime');
    return;
  }

  const ball = world.ball;
  const home = world.players.filter((p) => p.team === TEAMS.home);
  const away = world.players.filter((p) => p.team === TEAMS.away);
  updateControlled(world);

  // --- the controlled player: keyboard + mouse ---
  const ctrl = world.controlled;
  const mv = input.moveVector();
  ctrl.sprinting = input.isSprinting() && ctrl.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  if (ctrl.sprinting) ctrl.stamina = Math.max(0, ctrl.stamina - TUNE.sprintDrain * dt);
  else ctrl.stamina = Math.min(TUNE.staminaMax, ctrl.stamina + TUNE.staminaRegen * dt);
  stepPlayer(ctrl, mv.x * TUNE.walkSpeed, mv.y * TUNE.walkSpeed, dt);

  const click = input.consumeClick();
  if (ball.owner === ctrl) {
    if (input.isShooting()) {
      world.charging = true;
      world.charge = Math.min(1, world.charge + dt * 1.4);
    } else if (world.charging) {
      shootBall(world, ctrl, world.charge);
      world.charging = false; world.charge = 0;
    }
    if (input.isPassing()) {
      const mates = home.filter((p) => p !== ctrl);
      const target = pickPassTarget(ctrl, mates, { x: ctrl.x + Math.cos(ctrl.face) * 260, y: ctrl.y + Math.sin(ctrl.face) * 260 });
      passBall(world, ctrl, target, null);
    }
    if (click) {
      const mates = home.filter((p) => p !== ctrl);
      const target = pickPassTarget(ctrl, mates, click);
      passBall(world, ctrl, target, click);
    }
  } else {
    world.charging = false; world.charge = 0;
    // Defending: sprint into the carrier to tackle.
    if (ball.owner && ball.owner.team === TEAMS.away) {
      tryTackle(world, ctrl, ball.owner, dt);
    }
  }

  // --- AI players ---
  for (const p of world.players) {
    if (p === ctrl) continue;
    const mates = p.team === TEAMS.home ? home : away;
    const foes = p.team === TEAMS.home ? away : home;
    if (ball.owner === p) {
      const action = decideWithBall(p, mates, foes, ball, world.rng);
      if (action.type === 'shoot') shootBall(world, p, 0.45 + world.rng() * 0.4);
      else if (action.type === 'pass') passBall(world, p, action.target, null);
      else {
        p.sprinting = false;
        stepPlayer(p, action.vx, action.vy, dt);
      }
    } else {
      const v = decideOffBall(p, mates, foes, ball, ctrl, world.rng);
      p.sprinting = false;
      stepPlayer(p, v.vx, v.vy, dt);
      if (ball.owner && ball.owner.team !== p.team) tryTackle(world, p, ball.owner, dt);
    }
  }

  // --- the ball ---
  if (ball.owner) {
    carryBall(ball, ball.owner);
  } else {
    const prevVz = ball.vz;
    const result = stepBall(ball, dt);
    if (prevVz < -200 && ball.z === 0) playBounce();
    if (result === 'goal-home' || result === 'goal-away') {
      awardGoal(world, result === 'goal-home' ? 'away' : 'home');
      return;
    }
    if (result && result.startsWith('out-')) {
      handleOutOfBounds(world, result);
      return;
    }
    // Someone picks the loose ball up (a staggered player cannot).
    for (const p of world.players) {
      if (p.staggerUntil && world.time < p.staggerUntil) continue;
      if (tryPickup(ball, p)) break;
    }
  }
  separatePlayers(world.players);
}

export function matchMinute(world) {
  const elapsed = MATCH_SECONDS - world.clock;
  return Math.floor(elapsed / 60) + ':' + String(Math.floor(elapsed % 60)).padStart(2, '0');
}

export function clockText(world) {
  const c = Math.max(0, world.clock);
  return Math.floor(c / 60) + ':' + String(Math.floor(c % 60)).padStart(2, '0');
}

export function winnerText(world) {
  if (world.score.home > world.score.away) return 'Ember Foxes win!';
  if (world.score.away > world.score.home) return 'Harbor Blues win!';
  return 'It ends level — a fair draw.';
}

// shots.js — staged moments for the maker's screenshots. Each stage sets
// the real world to a deterministic state (seeded) and freezes the match,
// so the screenshot is a true render of the game's own code: the title
// screen, open play with a pass travelling, a goal celebration, and the
// full-time result. Nothing here edits the game; it only poses it.

import { PITCH, GOAL, TEAMS } from './config.js';
import { resetPositions } from './world.js';

function place(world, fn) {
  for (const p of world.players) fn(p);
}

export function stageShot(world, shot, seed) {
  const rng = world.rng;
  if (shot === 'start') {
    world.state = 'title';
    resetPositions(world, 'home');
    return true;
  }
  if (shot === 'play') {
    world.state = 'play';
    world.score = { home: 1, away: 0 };
    world.clock = 67; // 1:07 left, late in the match
    world.crowdTarget = 0.45;
    world.crowd = 0.45;
    resetPositions(world, 'home');
    // Open play: the home midfielder has the ball on the run, the striker
    // is making a run behind the defence, the away back line is stretched.
    const mf = world.players.find((p) => p.team === TEAMS.home && p.role === 'MF');
    const fw = world.players.find((p) => p.team === TEAMS.home && p.role === 'FW');
    const df = world.players.find((p) => p.team === TEAMS.away && p.role === 'DF');
    mf.x = PITCH.x + PITCH.w * 0.52; mf.y = PITCH.y + PITCH.h * 0.42;
    mf.face = 0.15;
    fw.x = PITCH.x + PITCH.w * 0.80; fw.y = PITCH.y + PITCH.h * 0.30;
    fw.face = 0;
    df.x = PITCH.x + PITCH.w * 0.72; df.y = PITCH.y + PITCH.h * 0.62;
    world.ball.owner = mf;
    world.ball.x = mf.x + 20; world.ball.y = mf.y + 3;
    world.controlled = mf;
    world.message = '';
    world.messageMs = 0;
    return true;
  }
  if (shot === 'goal') {
    world.state = 'goal';
    world.score = { home: 2, away: 1 };
    world.clock = 34;
    world.scorer = TEAMS.home;
    world.message = 'GOAL!';
    world.messageMs = 60000; // frozen banner for the shot
    world.crowd = 1; world.crowdTarget = 0.9;
    resetPositions(world, 'home');
    // The scorer wheels away in front of the home end, arms out; the
    // keeper is beaten on the ground; the ball is in the net.
    const fw = world.players.find((p) => p.team === TEAMS.home && p.role === 'FW');
    const gk = world.players.find((p) => p.team === TEAMS.away && p.role === 'GK');
    const mf = world.players.find((p) => p.team === TEAMS.home && p.role === 'MF');
    fw.x = PITCH.x + PITCH.w * 0.78; fw.y = PITCH.y + PITCH.h * 0.5; fw.face = 0;
    mf.x = PITCH.x + PITCH.w * 0.62; mf.y = PITCH.y + PITCH.h * 0.62; mf.face = -0.4;
    gk.x = PITCH.x + PITCH.w - 40; gk.y = PITCH.y + PITCH.h * 0.5 + 60; gk.face = Math.PI;
    world.ball.owner = null;
    world.ball.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    world.ball.y = PITCH.y + PITCH.h / 2 - 20;
    world.ball.z = 0;
    world.controlled = fw;
    return true;
  }
  if (shot === 'end') {
    world.state = 'fulltime';
    world.score = { home: 2, away: 1 };
    world.clock = 0;
    world.message = '';
    world.messageMs = 0;
    world.shotCount = 9;
    world.passCount = 23;
    world.crowdTarget = 0.5;
    world.crowd = 0.5;
    resetPositions(world, 'home');
    return true;
  }
  return false;
}

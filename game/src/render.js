// render.js — everything the eye sees: the stands and crowd, the pitch with
// its markings, the goals, the players, the ball and the scoreboard. All
// drawing is canvas 2D, no images, so the game needs no asset files.

import { VIEW_W, VIEW_H, PITCH, GOAL, TEAMS, TUNE } from './config.js';
import { clockText, winnerText } from './world.js';

let crowdDots = null;

function buildCrowd(rng) {
  crowdDots = [];
  const palette = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c', '#8ecae6', '#ffb703', '#e07a5f'];
  for (let i = 0; i < TUNE.crowdCount; i++) {
    const top = rng() < 0.5;
    crowdDots.push({
      x: 30 + rng() * (VIEW_W - 60),
      y: top ? 14 + rng() * 62 : VIEW_H - 76 + rng() * 62,
      r: 3 + rng() * 3.5,
      color: palette[Math.floor(rng() * palette.length)],
      phase: rng() * Math.PI * 2,
      speed: 2 + rng() * 3,
    });
  }
}

export function drawWorld(ctx, world) {
  if (!crowdDots) buildCrowd(world.rng);
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawHud(ctx, world);
  drawOverlays(ctx, world);
}

function drawStands(ctx, world) {
  // Night-match backdrop: dark stands above and below the pitch.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#101c2e');
  g.addColorStop(0.5, '#0a1420');
  g.addColorStop(1, '#101c2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlight glow.
  ctx.fillStyle = 'rgba(255,244,200,0.05)';
  ctx.beginPath(); ctx.ellipse(240, 40, 320, 60, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1040, 40, 320, 60, 0, 0, Math.PI * 2); ctx.fill();
  // The crowd: dots that bob, and jump when the crowd roars.
  const t = world.time;
  const excitement = world.crowd;
  for (const d of crowdDots) {
    const jump = Math.abs(Math.sin(t * d.speed * (1 + excitement * 2) + d.phase)) * (2 + excitement * 14);
    ctx.fillStyle = d.color;
    ctx.globalAlpha = 0.55 + excitement * 0.45;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Hoardings between the stands and the pitch, with the tie's name along
  // the bottom stand where it cannot collide with the scoreboard.
  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, PITCH.y - 14, VIEW_W, 6);
  ctx.fillRect(0, PITCH.y + PITCH.h + 8, VIEW_W, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER STRIKERS  •  MAKE.FUN CUP  •  HARBOR BLUES', VIEW_W / 2, VIEW_H - 8);
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mown stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + h / 2 - 150, 150, 300);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + h / 2 - 92, 62, 184);
    ctx.beginPath(); ctx.arc(bx + dir * 104, y + h / 2, 3, 0, Math.PI * 2); ctx.fill();
    // The D: the part of the circle around the penalty spot that lies
    // outside the penalty box.
    ctx.beginPath();
    ctx.arc(bx + dir * 104, y + h / 2, 62, side === 0 ? -0.72 : Math.PI - 0.72, side === 0 ? 0.72 : Math.PI + 0.72);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [[x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2); ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(side === 0 ? gx - GOAL.depth : gx, cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (GOAL.depth / 4) * i, cy - GOAL.half);
      ctx.lineTo(gx + dir * (GOAL.depth / 4) * i, cy + GOAL.half);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.half); ctx.lineTo(gx, cy + GOAL.half);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, cy - GOAL.half, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, cy + GOAL.half, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayers(ctx, world) {
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = p.team;
    const isControlled = world.controlled === p && world.state === 'play';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 10, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Control ring under the player you drive.
    if (isControlled) {
      ctx.strokeStyle = '#ffe66d';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, TUNE.playerRadius + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y - TUNE.playerRadius - 12);
      ctx.lineTo(p.x + 8, p.y - TUNE.playerRadius - 12);
      ctx.lineTo(p.x, p.y - TUNE.playerRadius - 3);
      ctx.closePath(); ctx.fill();
    }
    // Body: kit circle with trim ring and shirt number.
    ctx.fillStyle = team.kit;
    ctx.beginPath(); ctx.arc(p.x, p.y, TUNE.playerRadius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, TUNE.playerRadius - 1, 0, Math.PI * 2); ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.face) * 6, p.y + Math.sin(p.face) * 6);
    ctx.lineTo(p.x + Math.cos(p.face) * (TUNE.playerRadius + 3), p.y + Math.sin(p.face) * (TUNE.playerRadius + 3));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // Stamina bar under the controlled player.
    if (isControlled) {
      const bw = 40;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2, p.y + TUNE.playerRadius + 8, bw, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC66' : '#ffb703';
      ctx.fillRect(p.x - bw / 2, p.y + TUNE.playerRadius + 8, bw * (p.stamina / 100), 5);
    }
    // Shot charge bar above the controlled player.
    if (isControlled && world.charging) {
      const bw = 44;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(p.x - bw / 2, p.y - TUNE.playerRadius - 26, bw, 6);
      ctx.fillStyle = world.charge > 0.7 ? '#ef476f' : '#ffe66d';
      ctx.fillRect(p.x - bw / 2, p.y - TUNE.playerRadius - 26, bw * world.charge, 6);
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  // Shadow on the ground, shrinking as the ball rises.
  const shrink = Math.max(0.35, 1 - b.z / 260);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, TUNE.ballRadius * shrink + 2, 4 * shrink + 1, 0, 0, Math.PI * 2); ctx.fill();
  const by = b.y - b.z * 0.55;
  // A pass that travels leaves a faint trail.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 260 && !b.owner) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 34, by - (b.vy / speed) * 34);
    ctx.lineTo(b.x, by);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, by, TUNE.ballRadius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, by, TUNE.ballRadius - 1, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath(); ctx.arc(b.x - 2, by - 1, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3.5, by + 3, 1.8, 0, Math.PI * 2); ctx.fill();
}

function drawHud(ctx, world) {
  // Scoreboard: names, score, clock — always on screen.
  const bw = 460, bh = 54, bx = (VIEW_W - bw) / 2, by = 8;
  ctx.fillStyle = 'rgba(6,18,32,0.88)';
  roundRect(ctx, bx, by, bw, bh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, by, bw, bh, 10); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('EMBER FOXES', bx + 138, by + bh / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score.home}  –  ${world.score.away}`, VIEW_W / 2, by + bh / 2 + 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = TEAMS.away.kit;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('HARBOR BLUES', bx + bw - 138, by + bh / 2);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.state === 'fulltime' ? 'FT' : clockText(world), VIEW_W / 2, by + bh - 2);
  // Small clock label under the board.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(world.state === 'fulltime' ? 'FULL TIME' : '2:00 MATCH  •  FIRST TO THE WHISTLE', VIEW_W / 2, by + bh + 16);
}

function drawOverlays(ctx, world) {
  // Centre banner for goals, kick-off and restarts.
  if (world.messageMs > 0 && world.message) {
    const alpha = Math.min(1, world.messageMs / 400);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const big = world.message === 'GOAL!';
    ctx.font = big ? '900 84px system-ui, sans-serif' : '900 44px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    const my = big ? VIEW_H / 2 - 40 : VIEW_H / 2 - 120;
    ctx.strokeText(world.message, VIEW_W / 2, my);
    ctx.fillStyle = big ? '#ffe66d' : '#ffffff';
    ctx.fillText(world.message, VIEW_W / 2, my);
    if (big && world.scorer) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.strokeText(`${world.scorer.name} take the lead`, VIEW_W / 2, my + 62);
      ctx.fillText(`${world.scorer.name} take the lead`, VIEW_W / 2, my + 62);
    }
    ctx.globalAlpha = 1;
  }
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'fulltime') drawFullTime(ctx, world);
  if (world.state === 'paused') {
    dim(ctx);
    bannerText(ctx, 'PAUSED', 'Press P to resume');
  }
}

function drawTitle(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe66d';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillText('EMBER STRIKERS', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Harbor Blues  •  a two-minute cup tie', VIEW_W / 2, 248);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows — move     SHIFT — sprint     SPACE — shoot (hold to charge)', VIEW_W / 2, 320);
  ctx.fillText('X or CLICK — pass to a team-mate     P — pause     R — restart     M — mute', VIEW_W / 2, 348);
  ctx.fillStyle = '#7CFC66';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.75 + 0.25 * Math.sin(world.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to kick off', VIEW_W / 2, 420);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Outwit the Harbor Blues: pass into space, press high, and shoot when the keeper is off his line.', VIEW_W / 2, 480);
}

function drawFullTime(ctx, world) {
  dim(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe66d';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`Ember Foxes ${world.score.home} – ${world.score.away} Harbor Blues`, VIEW_W / 2, 268);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#7CFC66';
  ctx.fillText(winnerText(world), VIEW_W / 2, 312);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Shots ${world.shotCount}   •   Passes ${world.passCount}`, VIEW_W / 2, 360);
  ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(4,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function bannerText(ctx, title, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 30);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

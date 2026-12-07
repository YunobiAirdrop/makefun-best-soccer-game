// Everything the eye sees: the lantern-lit ground with its striped pitch and marked
// areas, the two stands of supporters, the players in readable kits with the ball riding
// at their feet or rising off a boot, the hanging scoreboard with its clock, and the
// screens around the matches — the title, the cup's fixture board, the training ground,
// the full-time result and the champions' night. Clickable cards record their rectangles
// in `hot` as they are drawn, so input hit-tests exactly what was painted.

import { CUP_ROUNDS, HOME_TEAM, HUD_HEIGHT, PITCH, PLAYER, STAGE } from './config.js';
import { SCREEN_CHAMPION, SCREEN_FIXTURE, SCREEN_KNOCKED_OUT, SCREEN_TITLE, SCREEN_UPGRADE } from './campaign.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, matchMinutes } from './match.js';

const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';
const FONT_BODY = 'system-ui, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    hot: { upgrade: [], primary: null },
    draw(view) {
      const { screen } = view;
      ctx.clearRect(0, 0, STAGE.width, STAGE.height);
      if (screen === SCREEN_TITLE) drawTitle(ctx, view, renderer);
      else if (screen === SCREEN_FIXTURE) drawFixture(ctx, view, renderer);
      else if (screen === SCREEN_UPGRADE) drawUpgrade(ctx, view, renderer);
      else if (screen === SCREEN_KNOCKED_OUT) drawEndScreen(ctx, view, renderer, false);
      else if (screen === SCREEN_CHAMPION) drawEndScreen(ctx, view, renderer, true);
      else drawMatch(ctx, view, renderer);
    },
  };
  return renderer;
}

/* ---------- the ground ---------- */

function drawGround(ctx, view) {
  // Night sky around the ground, then the stands, then the pitch itself.
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  drawCrowd(ctx, view);
  drawPitch(ctx);
  drawLanterns(ctx, view.time);
}

function drawCrowd(ctx, view) {
  const { crowd, time } = view;
  ctx.fillStyle = '#101d2e';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, PITCH.y - HUD_HEIGHT);
  ctx.fillRect(0, PITCH.y + PITCH.height, STAGE.width, STAGE.height - (PITCH.y + PITCH.height));
  for (const dot of crowd.dots) {
    const bounce = Math.max(0, Math.sin(time * (2 + crowd.excitement * 5) + dot.phase)) * (1.5 + crowd.excitement * 5);
    ctx.fillStyle = dot.colour;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Fireflies over the grass.
  for (const fly of crowd.fireflies) {
    const glow = 0.35 + 0.3 * Math.sin(time * 1.7 + fly.phase);
    ctx.fillStyle = `rgba(255, 226, 130, ${glow.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fly.x, fly.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Mown stripes, alternating down the length of the ground.
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1d5c33' : '#185030';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // The worn earth around the grass.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 10;
  ctx.strokeRect(x - 5, y - 5, width + 10, height + 10);

  ctx.strokeStyle = 'rgba(245, 248, 240, 0.92)';
  ctx.fillStyle = 'rgba(245, 248, 240, 0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  line(ctx, x + width / 2, y, x + width / 2, y + height);
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, PITCH.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  dot(ctx, x + width / 2, y + height / 2, 4);
  // Boxes, spots and corner arcs at both ends.
  for (const flip of [0, 1]) {
    const gx = flip === 0 ? x : x + width;
    const inward = flip === 0 ? 1 : -1;
    ctx.strokeRect(
      Math.min(gx, gx + inward * PITCH.boxDepth),
      y + (height - PITCH.boxWidth) / 2,
      PITCH.boxDepth,
      PITCH.boxWidth,
    );
    ctx.strokeRect(
      Math.min(gx, gx + inward * 52),
      y + (height - 190) / 2,
      52,
      190,
    );
    dot(ctx, gx + inward * PITCH.spotDistance, y + height / 2, 4);
    ctx.beginPath();
    ctx.arc(gx, flip === 0 ? y : y, 16, 0, Math.PI * 2);
    ctx.stroke();
    drawGoal(ctx, gx, flip === 0);
  }
}

function drawGoal(ctx, goalX, leftEnd) {
  const midY = PITCH.y + PITCH.height / 2;
  const top = midY - PITCH.goalWidth / 2;
  const depth = PITCH.goalDepth;
  const backX = leftEnd ? goalX - depth : goalX + depth;
  // Net: a pale box with a mesh.
  ctx.fillStyle = 'rgba(230, 238, 245, 0.16)';
  ctx.fillRect(Math.min(goalX, backX), top, depth, PITCH.goalWidth);
  ctx.strokeStyle = 'rgba(230, 238, 245, 0.4)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const mx = goalX + (backX - goalX) * (i / 5);
    line(ctx, mx, top, mx, top + PITCH.goalWidth);
  }
  for (let i = 1; i < 6; i += 1) {
    const my = top + (PITCH.goalWidth / 6) * i;
    line(ctx, Math.min(goalX, backX), my, Math.max(goalX, backX), my);
  }
  // Posts: two bright uprights the ball can ping.
  ctx.fillStyle = '#f7f9f5';
  ctx.beginPath();
  ctx.arc(goalX, top, 5, 0, Math.PI * 2);
  ctx.arc(goalX, top + PITCH.goalWidth, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawLanterns(ctx, time) {
  const posts = [
    { x: PITCH.x - 34, y: PITCH.y - 26 },
    { x: PITCH.x + PITCH.width + 34, y: PITCH.y - 26 },
    { x: PITCH.x - 34, y: PITCH.y + PITCH.height + 26 },
    { x: PITCH.x + PITCH.width + 34, y: PITCH.y + PITCH.height + 26 },
  ];
  for (const post of posts) {
    const flicker = 0.85 + 0.15 * Math.sin(time * 7 + post.x);
    const glow = ctx.createRadialGradient(post.x, post.y, 4, post.x, post.y, 130);
    glow.addColorStop(0, `rgba(255, 190, 84, ${(0.34 * flicker).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(255, 190, 84, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(post.x - 130, post.y - 130, 260, 260);
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(post.x - 3, post.y, 6, 34);
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(post.x, post.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe6ae';
    ctx.beginPath();
    ctx.arc(post.x, post.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Strings of small lights along the top touchline.
  ctx.fillStyle = 'rgba(255, 214, 130, 0.85)';
  for (let i = 0; i <= 24; i += 1) {
    const lx = PITCH.x + (PITCH.width / 24) * i;
    const ly = PITCH.y - 16 + Math.sin((i / 24) * Math.PI * 4) * 3;
    ctx.beginPath();
    ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------- the match ---------- */

function drawMatch(ctx, view, renderer) {
  const { match, crowd } = view;
  drawGround(ctx, view);
  // Confetti over the grass.
  for (const bit of crowd.confetti) {
    ctx.save();
    ctx.translate(bit.x, bit.y);
    ctx.rotate(bit.rot);
    ctx.fillStyle = bit.colour;
    ctx.fillRect(-3.4, -2, 6.8, 4);
    ctx.restore();
  }
  const all = [...match.home, ...match.away];
  // Shadows first, then bodies sorted by height on the ground so lower boots overlap upper.
  for (const player of all) drawShadow(ctx, player.x, player.y + PLAYER.radius * 0.8, PLAYER.radius);
  drawShadow(ctx, match.ball.x, match.ball.y + 6, 9 - Math.min(4, match.ball.z * 0.03));
  const sorted = all.slice().sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, match, view);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, view);
  if (match.phase === PHASE_GOAL) drawGoalBanner(ctx, view);
  if (match.phase === PHASE_KICKOFF) drawCentredPanel(ctx, view, 'KICK OFF', `${match.round.fixture} — ${match.round.round}`, 'First to the ball, first to the lanterns.');
  if (match.phase === PHASE_FULLTIME) drawFullTime(ctx, view, renderer);
}

function drawShadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, player, match, view) {
  const def = player.side === 0 ? HOME_TEAM : match.round.opponent;
  const isKeeper = player.role === 'keeper';
  const shirt = isKeeper ? '#e9b949' : def.shirt;
  const bob = Math.sin(player.runPhase) * (Math.hypot(player.vx, player.vy) > 20 ? 1.6 : 0.4);
  const diveShift = player.dive > 0 ? player.diveDir * 10 : 0;
  const cx = player.x;
  const cy = player.y + bob * 0.3 + diveShift * 0.4;

  if (match.controlled === player) {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, player.y + PLAYER.radius * 0.85, PLAYER.radius + 7, (PLAYER.radius + 7) * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - PLAYER.radius - 16);
    ctx.lineTo(cx + 6, cy - PLAYER.radius - 16);
    ctx.lineTo(cx, cy - PLAYER.radius - 8);
    ctx.closePath();
    ctx.fill();
  }

  // Legs: two boots alternating with the run.
  ctx.fillStyle = def.shorts;
  const stride = Math.sin(player.runPhase) * 6;
  ctx.beginPath();
  ctx.arc(cx + player.faceY * stride - player.faceX * 4, cy + 10, 5, 0, Math.PI * 2);
  ctx.arc(cx - player.faceY * stride - player.faceX * 4, cy + 12, 5, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(cx, cy, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(cx - PLAYER.radius, cy - 2, PLAYER.radius * 2, 4);
  // Head.
  ctx.fillStyle = HOME_TEAM.skin[player.index % HOME_TEAM.skin.length];
  ctx.beginPath();
  ctx.arc(cx + player.faceX * 4, cy - 4 + bob * 0.2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#191410';
  ctx.beginPath();
  ctx.arc(cx + player.faceX * 4, cy - 8 + bob * 0.2, 6.4, Math.PI, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `bold 11px ${FONT_BODY}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), cx, cy + 9);

  // The human's charge and stamina ride under his boot.
  if (match.controlled === player) {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(cx - w / 2, player.y + PLAYER.radius + 8, w, 5);
    ctx.fillStyle = player.stamina > 26 ? '#57d977' : '#ff7a59';
    ctx.fillRect(cx - w / 2, player.y + PLAYER.radius + 8, (w * player.stamina) / 100, 5);
    if (match.charge > 0.02) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cx - w / 2, player.y + PLAYER.radius + 16, w, 5);
      ctx.fillStyle = '#ffd34d';
      ctx.fillRect(cx - w / 2, player.y + PLAYER.radius + 16, w * match.charge, 5);
    }
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const r = 10 + ball.z * 0.012;
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#f7f5ee';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#20242c';
  for (let i = 0; i < 5; i += 1) {
    const angle = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(angle) * r * 0.58, by + Math.sin(angle) * r * 0.58, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, view) {
  const { match, campaign } = view;
  ctx.fillStyle = '#0d1a29';
  ctx.fillRect(0, 0, STAGE.width, HUD_HEIGHT);
  ctx.fillStyle = '#12253a';
  ctx.fillRect(0, HUD_HEIGHT - 4, STAGE.width, 4);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb84d';
  ctx.font = `bold 17px ${FONT_DISPLAY}`;
  ctx.fillText('LANTERN LEAGUE', 22, 27);
  ctx.fillStyle = '#c8d6e2';
  ctx.font = `13px ${FONT_BODY}`;
  ctx.fillText(`${match.round.round} · ${match.round.fixture}`, 22, 48);

  // The hanging board at the centre: shirts, score, clock.
  const cx = STAGE.width / 2;
  ctx.fillStyle = '#081018';
  roundRect(ctx, cx - 210, 8, 420, 48, 8);
  ctx.fill();
  ctx.strokeStyle = '#33506e';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 210, 8, 420, 48, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `bold 21px ${FONT_BODY}`;
  ctx.fillStyle = HOME_TEAM.shirt;
  ctx.fillText(HOME_TEAM.short, cx - 128, 41);
  ctx.fillStyle = match.round.opponent.shirt;
  ctx.fillText(match.round.opponent.short, cx + 128, 41);
  ctx.fillStyle = '#f5f8f0';
  ctx.font = `bold 27px ${FONT_BODY}`;
  ctx.fillText(`${match.score[0]} — ${match.score[1]}`, cx, 42);
  const minute = Math.floor(matchMinutes(match));
  ctx.font = `bold 15px ${FONT_BODY}`;
  ctx.fillStyle = match.goldenGoal ? '#ff7a59' : '#ffd34d';
  ctx.fillText(match.goldenGoal ? 'GOLDEN GOAL' : `${minute}'`, cx + 178, 41);

  // The cup's four lanterns on the right: lit gold for rounds won, dim for rounds to come.
  for (let i = 0; i < CUP_ROUNDS.length; i += 1) {
    const lx = STAGE.width - 168 + i * 38;
    const lit = i < campaign.results.filter((r) => r.won).length;
    const current = i === campaign.roundIndex;
    ctx.fillStyle = lit ? '#ffb84d' : current ? '#7a5a26' : '#26313d';
    ctx.beginPath();
    ctx.arc(lx, 32, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lit ? '#ffe6ae' : '#3c4a58';
    ctx.beginPath();
    ctx.arc(lx, 32, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8fa6ba';
  ctx.font = `12px ${FONT_BODY}`;
  ctx.fillText('THE LANTERN CUP', STAGE.width - 22, 56);
}

function drawGoalBanner(ctx, view) {
  const { match } = view;
  const scorer = match.lastScorer === 0 ? HOME_TEAM.name : match.round.opponent.name;
  ctx.fillStyle = 'rgba(6, 12, 18, 0.45)';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, STAGE.height - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold 92px ${FONT_DISPLAY}`;
  ctx.fillText('GOAL!', STAGE.width / 2, 400);
  ctx.fillStyle = '#f5f8f0';
  ctx.font = `bold 26px ${FONT_BODY}`;
  ctx.fillText(`${scorer}  ·  ${match.score[0]} — ${match.score[1]}`, STAGE.width / 2, 448);
}

function drawCentredPanel(ctx, view, title, line1, line2) {
  ctx.fillStyle = 'rgba(6, 12, 18, 0.5)';
  roundRect(ctx, STAGE.width / 2 - 300, 330, 600, 130, 12);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold 44px ${FONT_DISPLAY}`;
  ctx.fillText(title, STAGE.width / 2, 386);
  ctx.fillStyle = '#f5f8f0';
  ctx.font = `17px ${FONT_BODY}`;
  ctx.fillText(line1, STAGE.width / 2, 416);
  ctx.fillStyle = '#a9bfd2';
  ctx.font = `14px ${FONT_BODY}`;
  ctx.fillText(line2, STAGE.width / 2, 440);
}

function drawFullTime(ctx, view, renderer) {
  const { match } = view;
  const won = match.result === 'win';
  drawCentredPanel(
    ctx,
    view,
    'FULL TIME',
    `${HOME_TEAM.name} ${match.score[0]} — ${match.score[1]} ${match.round.opponent.name}`,
    won ? 'The lantern is yours. Click or press Space.' : 'The night ends here. Click or press Space.',
  );
  renderer.hot.primary = { x: 0, y: 0, w: STAGE.width, h: STAGE.height };
}

/* ---------- the screens around the matches ---------- */

function drawTitle(ctx, view, renderer) {
  drawGround(ctx, view);
  drawDemoSides(ctx, view);
  ctx.fillStyle = 'rgba(5, 10, 16, 0.55)';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, STAGE.height - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = `bold 84px ${FONT_DISPLAY}`;
  ctx.fillText('LANTERN LEAGUE', STAGE.width / 2, 300);
  ctx.fillStyle = '#f5f8f0';
  ctx.font = `bold 25px ${FONT_BODY}`;
  ctx.fillText('THE KAMPUNG NIGHT CUP', STAGE.width / 2, 344);
  ctx.fillStyle = '#c8d6e2';
  ctx.font = `17px ${FONT_BODY}`;
  ctx.fillText('5-a-side under the lanterns · 4 named rounds · 6 training upgrades · 1 trophy', STAGE.width / 2, 384);
  ctx.fillText('Beat Gang Sempit, Pasar Rovers, Jembatan Athletic and the champions Menara City.', STAGE.width / 2, 412);
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold 20px ${FONT_BODY}`;
  const pulse = 0.75 + 0.25 * Math.sin(view.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('CLICK OR PRESS SPACE TO LIGHT THE FIRST LANTERN', STAGE.width / 2, 486);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#8fa6ba';
  ctx.font = `14px ${FONT_BODY}`;
  ctx.fillText('Move WASD / arrows · Pass J · Shoot K (hold to charge) · Sprint Shift · Tackle J without the ball', STAGE.width / 2, 540);
  renderer.hot.primary = { x: 0, y: 0, w: STAGE.width, h: STAGE.height };
}

/** The two sides in formation on the title screen, standing under the lights. */
function drawDemoSides(ctx, view) {
  if (!view.demoMatch) return;
  const match = view.demoMatch;
  for (const player of [...match.home, ...match.away]) {
    drawShadow(ctx, player.x, player.y + PLAYER.radius * 0.8, PLAYER.radius);
    drawPlayer(ctx, player, match, view);
  }
  drawBall(ctx, match.ball);
}

function drawFixture(ctx, view, renderer) {
  const { campaign } = view;
  drawGround(ctx, view);
  ctx.fillStyle = 'rgba(5, 10, 16, 0.72)';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, STAGE.height - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = `bold 40px ${FONT_DISPLAY}`;
  ctx.fillText('THE LANTERN CUP — FIXTURES', STAGE.width / 2, 150);
  ctx.fillStyle = '#c8d6e2';
  ctx.font = `15px ${FONT_BODY}`;
  ctx.fillText('Four nights, four named opponents. Win and the training ground opens; lose and the lanterns go out.', STAGE.width / 2, 178);

  CUP_ROUNDS.forEach((round, i) => {
    const y = 214 + i * 108;
    const result = campaign.results[i];
    const isNext = i === campaign.roundIndex && !result;
    ctx.fillStyle = isNext ? 'rgba(255, 184, 77, 0.14)' : 'rgba(16, 29, 46, 0.85)';
    roundRect(ctx, 240, y, 800, 88, 10);
    ctx.fill();
    ctx.strokeStyle = isNext ? '#ffb84d' : '#2c435f';
    ctx.lineWidth = isNext ? 3 : 1.5;
    roundRect(ctx, 240, y, 800, 88, 10);
    ctx.stroke();
    // The round's lantern.
    ctx.fillStyle = result ? (result.won ? '#ffb84d' : '#4a2c26') : isNext ? '#7a5a26' : '#26313d';
    ctx.beginPath();
    ctx.arc(292, y + 44, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = result && result.won ? '#ffe6ae' : '#54687c';
    ctx.beginPath();
    ctx.arc(292, y + 44, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa6ba';
    ctx.font = `bold 13px ${FONT_BODY}`;
    ctx.fillText(round.round, 330, y + 26);
    ctx.fillStyle = '#f5f8f0';
    ctx.font = `bold 22px ${FONT_BODY}`;
    ctx.fillText(`SINAR JAYA vs ${round.opponent.name}`, 330, y + 54);
    ctx.fillStyle = '#a9bfd2';
    ctx.font = `13.5px ${FONT_BODY}`;
    ctx.fillText(round.note, 330, y + 76);
    ctx.textAlign = 'right';
    ctx.font = `bold 20px ${FONT_BODY}`;
    if (result) {
      ctx.fillStyle = result.won ? '#57d977' : '#ff7a59';
      ctx.fillText(`${result.home} — ${result.away} ${result.won ? 'WON' : 'LOST'}`, 1010, y + 52);
    } else {
      ctx.fillStyle = isNext ? '#ffd34d' : '#54687c';
      ctx.fillText(round.fixture.toUpperCase(), 1010, y + 52);
    }
    ctx.textAlign = 'center';
  });

  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold 19px ${FONT_BODY}`;
  ctx.fillText('CLICK OR PRESS SPACE TO PLAY THE NEXT ROUND', STAGE.width / 2, 690);
  renderer.hot.primary = { x: 0, y: 0, w: STAGE.width, h: STAGE.height };
}

function drawUpgrade(ctx, view, renderer) {
  const { campaign } = view;
  drawGround(ctx, view);
  ctx.fillStyle = 'rgba(5, 10, 16, 0.74)';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, STAGE.height - HUD_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = `bold 40px ${FONT_DISPLAY}`;
  ctx.fillText('THE TRAINING GROUND', STAGE.width / 2, 168);
  ctx.fillStyle = '#f5f8f0';
  ctx.font = `17px ${FONT_BODY}`;
  const last = campaign.results[campaign.results.length - 1];
  ctx.fillText(`Won ${last.home} — ${last.away} against ${last.opponent}. The side may take one lesson into the next round:`, STAGE.width / 2, 202);
  renderer.hot.upgrade = [];
  campaign.offers.forEach((upgrade, i) => {
    const x = 150 + i * 340;
    const y = 250;
    const hover = view.pointer.x >= x && view.pointer.x <= x + 310 && view.pointer.y >= y && view.pointer.y <= y + 250;
    ctx.fillStyle = hover ? 'rgba(255, 184, 77, 0.18)' : 'rgba(16, 29, 46, 0.9)';
    roundRect(ctx, x, y, 310, 250, 12);
    ctx.fill();
    ctx.strokeStyle = hover ? '#ffd34d' : '#33506e';
    ctx.lineWidth = hover ? 3 : 2;
    roundRect(ctx, x, y, 310, 250, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(x + 155, y + 62, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2a16';
    ctx.font = `bold 24px ${FONT_BODY}`;
    ctx.fillText(String(i + 1), x + 155, y + 70);
    ctx.fillStyle = '#f5f8f0';
    ctx.font = `bold 21px ${FONT_BODY}`;
    wrapText(ctx, upgrade.name, x + 155, y + 122, 270, 24);
    ctx.fillStyle = '#c8d6e2';
    ctx.font = `15px ${FONT_BODY}`;
    wrapText(ctx, upgrade.text, x + 155, y + 168, 262, 21);
    renderer.hot.upgrade.push({ x, y, w: 310, h: 250, upgrade });
  });
  ctx.fillStyle = '#8fa6ba';
  ctx.font = `14px ${FONT_BODY}`;
  ctx.fillText('Click a card — upgrades stack for the rest of the cup.', STAGE.width / 2, 560);
}

function drawEndScreen(ctx, view, renderer, champion) {
  const { campaign } = view;
  drawGround(ctx, view);
  ctx.fillStyle = 'rgba(5, 10, 16, 0.72)';
  ctx.fillRect(0, HUD_HEIGHT, STAGE.width, STAGE.height - HUD_HEIGHT);
  ctx.textAlign = 'center';
  if (champion) {
    drawTrophy(ctx, STAGE.width / 2, 226);
    ctx.fillStyle = '#ffd34d';
    ctx.font = `bold 52px ${FONT_DISPLAY}`;
    ctx.fillText('CHAMPIONS OF THE LANTERN CUP', STAGE.width / 2, 356);
    ctx.fillStyle = '#f5f8f0';
    ctx.font = `18px ${FONT_BODY}`;
    ctx.fillText('Sinar Jaya lift the trophy under a hundred lanterns. The kampung dances until dawn.', STAGE.width / 2, 392);
  } else {
    ctx.fillStyle = '#8fa6ba';
    ctx.font = `bold 52px ${FONT_DISPLAY}`;
    ctx.fillText('THE LANTERNS GO OUT', STAGE.width / 2, 300);
    const last = campaign.results[campaign.results.length - 1];
    ctx.fillStyle = '#f5f8f0';
    ctx.font = `18px ${FONT_BODY}`;
    ctx.fillText(`Beaten ${last.home} — ${last.away} by ${last.opponent} in the ${last.round.toLowerCase()}. The cup road ends here — this time.`, STAGE.width / 2, 344);
  }
  ctx.font = `16px ${FONT_BODY}`;
  campaign.results.forEach((result, i) => {
    ctx.fillStyle = result.won ? '#57d977' : '#ff7a59';
    const line = `${result.round}: SINAR JAYA ${result.home} — ${result.away} ${result.opponent} (${result.won ? 'won' : 'lost'})`;
    ctx.fillText(line, STAGE.width / 2, 448 + i * 28);
  });
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold 19px ${FONT_BODY}`;
  ctx.fillText('CLICK OR PRESS SPACE TO PLAY THE CUP AGAIN', STAGE.width / 2, 448 + campaign.results.length * 28 + 44);
  renderer.hot.primary = { x: 0, y: 0, w: STAGE.width, h: STAGE.height };
}

function drawTrophy(ctx, cx, cy) {
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 58);
  ctx.lineTo(cx + 52, cy - 58);
  ctx.lineTo(cx + 44, cy + 6);
  ctx.quadraticCurveTo(cx, cy + 34, cx - 44, cy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx - 66, cy - 34, 20, Math.PI * 0.6, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 66, cy - 34, 20, Math.PI * 1.3, Math.PI * 0.4, true);
  ctx.stroke();
  ctx.fillRect(cx - 9, cy + 22, 18, 26);
  ctx.fillRect(cx - 34, cy + 48, 68, 10);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(cx, cy - 30, 13, 0, Math.PI * 2);
  ctx.fill();
}

/* ---------- small helpers ---------- */

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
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

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const trial = current === '' ? word : `${current} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && current !== '') {
      lines.push(current);
      current = word;
    } else current = trial;
  }
  if (current !== '') lines.push(current);
  lines.forEach((textLine, i) => ctx.fillText(textLine, cx, y + i * lineHeight));
  return lines.length;
}

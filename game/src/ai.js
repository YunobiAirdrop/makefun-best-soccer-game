// The brains for every boot the human is not wearing: carriers who dribble, pass under
// pressure and shoot in range; team-mates who hold a shape shifted toward the ball and
// make one supporting run; defenders who send the round's number of chasers to press and
// keep the rest goal-side; and keepers who track the ball, dive at shots and punt clear.

import { PITCH, PLAYER } from './config.js';
import { movePlayer } from './players.js';
import { attackGoalMouth, bestPassTarget, clearBall, passBall, shootBall } from './kick.js';

/** How a side's AI is tuned: the cup round for the visitors, the training modifiers at home. */
export function sideBrain(side, match) {
  if (side === 1) {
    const round = match.round;
    return { speed: round.ai, press: round.press, shot: round.shot, keeper: round.keeper, tackle: 1 };
  }
  const m = match.modifiers;
  return { speed: 1, press: 1 + m.press, shot: 0.82, keeper: m.keeper, tackle: m.tackle };
}

/** Steer one AI player for a step. `match` carries ball, teams, owner and the callbacks. */
export function steerPlayer(player, match, dt) {
  if (player.role === 'keeper') {
    steerKeeper(player, match, dt);
    return;
  }
  const ball = match.ball;
  const brain = sideBrain(player.side, match);
  const owner = match.owner;
  const mates = player.side === 0 ? match.home : match.away;
  const foes = player.side === 0 ? match.away : match.home;
  const modifiers = player.side === 0 ? match.modifiers : match.awayModifiers;

  if (owner === player) {
    carryBall(player, match, brain, mates, foes, modifiers, dt);
    return;
  }

  const ourBall = owner !== null && owner.side === player.side;
  if (ourBall) supportRun(player, match, brain, dt);
  else defendShape(player, match, brain, mates, dt);
}

/** The carrier: run at the goal, bend away from the nearest shirt, and choose the moment. */
function carryBall(player, match, brain, mates, foes, modifiers, dt) {
  const ball = match.ball;
  const goal = attackGoalMouth(player.side);
  let nearestFoe = null;
  let nearestFoeDist = Infinity;
  for (const foe of foes) {
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < nearestFoeDist) {
      nearestFoeDist = d;
      nearestFoe = foe;
    }
  }
  const goalDist = Math.hypot(goal.x - player.x, goal.y - player.y);

  player.think = (player.think ?? 0) - dt;
  if (player.think <= 0) {
    player.think = 0.22;
    const underPressure = nearestFoeDist < 105;
    if (goalDist < 345 && match.random.chance(0.5 + brain.shot * 0.35)) {
      const power = shootBall(player, ball, goal.x, goal.y, brain.shot, modifiers, match.random, true);
      match.owner = null; // the ball is away; the dribble glue must not call it back
      match.callbacks.onKick('shoot', power, player);
      return;
    }
    if (underPressure || match.random.chance(0.25)) {
      const target = bestPassTarget(player, mates, foes, ball);
      if (target !== null) {
        const power = passBall(player, ball, target, modifiers, match.random);
        match.owner = null;
        match.callbacks.onKick('pass', power, player);
        return;
      }
    }
  }

  // Dribble: at the goal, veering away from the nearest defender and off the touchlines.
  let tx = goal.x;
  let ty = goal.y + Math.sin(match.time * 0.7 + player.id) * 60;
  if (nearestFoe !== null && nearestFoeDist < 130) {
    ty += (player.y - nearestFoe.y) * 1.6;
    tx += (player.x - nearestFoe.x) * 0.4;
  }
  const midY = PITCH.y + PITCH.height / 2;
  if (player.y < PITCH.y + 60) ty = Math.max(ty, midY - 80);
  if (player.y > PITCH.y + PITCH.height - 60) ty = Math.min(ty, midY + 80);
  const sprint = goalDist > 260 && nearestFoeDist > 90;
  // The carrier's half-step: a dribbler who is simply slower than his chaser never
  // reaches shooting range, and the whole match starves — so the ball carrier gets
  // a small edge, the way arcade football always quietly gives him one.
  movePlayer(player, tx, ty, PLAYER.walkSpeed * brain.speed * modifiers.speed * 1.07, sprint, dt, modifiers);
}

/** Without the ball but with it: hold the shape, shifted up toward the ball, one run in behind. */
function supportRun(player, match, brain, dt) {
  const ball = match.ball;
  const modifiers = player.side === 0 ? match.modifiers : match.awayModifiers;
  const shiftX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.34;
  const shiftY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.22;
  let tx = player.home.x + shiftX;
  let ty = player.home.y + shiftY;
  if (player.role === 'striker') {
    const goal = attackGoalMouth(player.side);
    tx = player.x + (goal.x - player.x) * 0.25;
    ty = ball.y + (player.id % 2 === 0 ? 120 : -120);
  }
  movePlayer(player, tx, ty, PLAYER.walkSpeed * brain.speed * modifiers.speed * 0.94, false, dt, modifiers);
}

/** Defending: the round's chasers hunt the carrier; everyone else falls goal-side of their home. */
function defendShape(player, match, brain, mates, dt) {
  const ball = match.ball;
  const modifiers = player.side === 0 ? match.modifiers : match.awayModifiers;
  const chasers = mates
    .filter((mate) => mate.role !== 'keeper')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))
    .slice(0, brain.press);
  if (chasers.includes(player)) {
    const lead = 0.12;
    // Pressing is a burst, not a marathon: the chaser sprints only inside a window
    // around the ball. An unlimited sprint (342) always runs down a dribbling
    // carrier (233) from any distance, and whole matches died in midfield with
    // zero shots on goal.
    const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
    const pressingBurst = dist > 70 && dist < 280;
    movePlayer(player, ball.x + ball.vx * lead, ball.y + ball.vy * lead, PLAYER.walkSpeed * brain.speed * modifiers.speed, pressingBurst, dt, modifiers);
    return;
  }
  const ownGoalX = player.side === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const tx = player.home.x + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.2 + (ownGoalX - player.home.x) * 0.08;
  const ty = player.home.y + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.3;
  movePlayer(player, tx, ty, PLAYER.walkSpeed * brain.speed * modifiers.speed * 0.92, false, dt, modifiers);
}

/** The keeper: guard the mouth, follow the ball's line, dive at a struck shot, punt a caught one. */
function steerKeeper(player, match, dt) {
  const ball = match.ball;
  const brain = sideBrain(player.side, match);
  const modifiers = player.side === 0 ? match.modifiers : match.awayModifiers;
  const goalX = player.side === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const inward = player.side === 0 ? 1 : -1;
  const midY = PITCH.y + PITCH.height / 2;
  const mouthHalf = PITCH.goalWidth / 2;

  if (match.owner === player) {
    player.holdTime = (player.holdTime ?? 0) + dt;
    movePlayer(player, goalX + inward * 16, midY, 120, false, dt, modifiers);
    if (player.holdTime > 0.8) {
      player.holdTime = 0;
      clearBall(player, ball, modifiers, match.random);
      match.owner = null;
      match.callbacks.onKick('clear', 0.8, player);
    }
    return;
  }
  player.holdTime = 0;

  // Track the ball's line, but not perfectly: a keeper who mirrors the ball's height
  // exactly swallows every shot ever hit at him, and nobody scores at all.
  const ballDist = Math.abs(ball.x - goalX);
  const follow = ballDist < 420 ? 0.72 : 0.5;
  const targetY = midY + (ball.y - midY) * follow;
  const clampedY = Math.max(midY - mouthHalf - 6, Math.min(midY + mouthHalf + 6, targetY));
  const speed = (ballDist < 300 ? 262 : 200) * brain.keeper;
  // Sprint only for a genuine stretch: sprinting drains the tank even for a two-step
  // shuffle, and a keeper who sprints all match is a statue by the second half.
  const mustStretch = ballDist < 300 && Math.abs(clampedY - player.y) > 55;
  movePlayer(player, goalX + inward * 16, clampedY, speed, mustStretch, dt, modifiers);

  // A struck shot on its way in: throw the body at its line.
  const comingIn = (player.side === 0 && ball.vx < -260) || (player.side === 1 && ball.vx > 260);
  if (comingIn && ballDist < 210 && player.dive <= 0) {
    const flightTime = ballDist / Math.max(120, Math.abs(ball.vx));
    const meetY = ball.y + ball.vy * Math.min(flightTime, 0.5);
    if (Math.abs(meetY - player.y) > 26) {
      player.dive = 0.42;
      player.diveDir = meetY > player.y ? 1 : -1;
      player.y += player.diveDir * Math.min(50, Math.abs(meetY - player.y)) * brain.keeper * 0.8;
    }
  }
}

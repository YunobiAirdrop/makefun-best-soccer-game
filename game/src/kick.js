// What a boot does to the ball: dribble it, pass it, shoot it, clear it. A kick is a
// direction, a speed and a lift; a hard shot rises (lift grows with power), a pass stays
// low and bends a little toward the receiver's feet, and a dribble is a small knock ahead
// in the direction the carrier is already running.

import { BALL, PITCH, PLAYER } from './config.js';
import { kickBall } from './ball.js';

/** The goal line a side attacks: home (side 0) shoots right, visitors shoot left. */
export function attackGoalX(side) {
  return side === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

/** The goal line a side defends. */
export function defendGoalX(side) {
  return side === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

/** The middle of the mouth a side attacks. */
export function attackGoalMouth(side) {
  return { x: attackGoalX(side), y: PITCH.y + PITCH.height / 2 };
}

/** The best-placed teammate to receive: forward of the ball and clear of opponents. */
export function bestPassTarget(player, mates, foes, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === player || mate.role === 'keeper') continue;
    const forward = (mate.x - ball.x) * (player.side === 0 ? 1 : -1);
    let nearestFoe = Infinity;
    for (const foe of foes) {
      nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - mate.x, foe.y - mate.y));
    }
    const distance = Math.hypot(mate.x - ball.x, mate.y - ball.y);
    const score = forward * 1.4 + nearestFoe * 1.1 - distance * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pass to a teammate, leading him a little and bending the ball toward his feet. */
export function passBall(player, ball, target, modifiers, random) {
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const distance = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = Math.min(PLAYER.passSpeed * modifiers.pass, 380 + distance * 1.5);
  kickBall(ball, tx, ty, speed, 0, player);
  return speed / PLAYER.passSpeed;
}

/**
 * Shoot at the goal the player attacks. `skill` (0..1.15) narrows the spread; the farther
 * out, the more power and the more the ball rises. A placed shot (the AI's) is aimed at
 * the far corner from the shooter's side — centre-aimed shots were being swallowed by
 * the keeper's tracking every single time, and nobody in the cup could score.
 */
export function shootBall(player, ball, goalX, goalY, skill, modifiers, random, placed = false) {
  const distance = Math.hypot(goalX - ball.x, goalY - ball.y);
  const spread = (1.05 - Math.min(skill, 1.05)) * 120 + 14;
  let aimY = goalY + random.range(-spread, spread) * (distance / 420);
  if (placed) {
    const farSide = ball.y <= goalY ? 1 : -1;
    const placement = farSide * (20 + (1.05 - Math.min(skill, 1.05)) * 22 + random.range(0, 18));
    aimY = goalY + placement + random.range(-spread, spread) * 0.3 * (distance / 420);
  }
  const power = Math.min(
    PLAYER.shotMaxPower * modifiers.shot,
    Math.max(PLAYER.shotMinPower, distance * 2.7),
  );
  const lift = power * 0.3;
  kickBall(ball, goalX, aimY, power, lift, player);
  return power / PLAYER.shotMaxPower;
}

/** A keeper's punt or a defender's clearance: long, high, toward the far wing. */
export function clearBall(player, ball, modifiers, random) {
  const forwardX = player.side === 0 ? ball.x + 520 : ball.x - 520;
  const wingY = ball.y < 420 ? random.range(520, 640) : random.range(160, 300);
  kickBall(ball, forwardX, wingY, 860 * modifiers.shot, 300, player);
}

/** The soft knock ahead that keeps the ball at a dribbling player's feet. */
export function dribbleKnock(player, ball) {
  const speed = Math.hypot(player.vx, player.vy);
  const ahead = 22 + speed * 0.05;
  kickBall(
    ball,
    player.x + player.faceX * ahead,
    player.y + player.faceY * ahead,
    Math.max(speed * 1.12, 130),
    0,
    player,
  );
}

export function ballIsLoose(ball) {
  return Math.hypot(ball.vx, ball.vy) > 430 || ball.z > 30;
}

export { BALL };

// The ball: a position, a velocity, and a height above the turf. On the ground it rolls and
// sheds speed; struck hard it rises (height grows, the drawn ball lifts off its shadow),
// hangs, and falls back under gravity. It bounces off the touchlines and the goal posts,
// and crosses the goal line only inside the mouth — match.js decides what that means.

import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the turf, in pixels of lift
    vz: 0,
    spin: 0, // the pattern's roll, for the renderer
    lastTouch: null, // the player who kicked it last
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = null;
}

/** Strike the ball toward a point with a speed and a lift; the boot that struck it is remembered. */
export function kickBall(ball, towardX, towardY, speed, lift, by) {
  const dx = towardX - ball.x;
  const dy = towardY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  const capped = Math.min(speed, BALL.maxSpeed);
  ball.vx = (dx / length) * capped;
  ball.vy = (dy / length) * capped;
  ball.vz = lift;
  ball.lastTouch = by;
  ball.deflected = false; // a fresh strike earns the keeper a fresh handling roll
}

/** Advance the ball one step. Returns 'goal-left' | 'goal-right' | 'post' | null for match.js. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: a lifted ball flies, then gravity brings it down to a small bounce.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.liftGravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 130 ? -ball.vz * 0.35 : 0;
    }
  }

  // Rolling resistance is lighter while the ball is in the air.
  const damp = Math.exp(-BALL.rollDamp * (ball.z > 2 ? 0.25 : 1) * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.06;

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const mouthBottom = mouthTop + PITCH.goalWidth;

  // Touchlines: always a bounce.
  if (ball.y < top + BALL.radius) {
    ball.y = top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * BALL.bounce;
  } else if (ball.y > bottom - BALL.radius) {
    ball.y = bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * BALL.bounce;
  }

  // Goal lines: inside the mouth the ball is through; at the posts it pings; else it bounces.
  let event = null;
  if (ball.x < left + BALL.radius) {
    if (ball.y > mouthTop && ball.y < mouthBottom) {
      if (ball.x < left - PITCH.goalDepth + BALL.radius) {
        ball.x = left - PITCH.goalDepth + BALL.radius;
        ball.vx = 0;
        ball.vy *= 0.4;
        return 'goal-left';
      }
    } else if (nearPost(ball, left, mouthTop) || nearPost(ball, left, mouthBottom)) {
      bounceOffPost(ball, left, ball.y < PITCH.y + PITCH.height / 2 ? mouthTop : mouthBottom);
      event = 'post';
    } else {
      ball.x = left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
  } else if (ball.x > right - BALL.radius) {
    if (ball.y > mouthTop && ball.y < mouthBottom) {
      if (ball.x > right + PITCH.goalDepth - BALL.radius) {
        ball.x = right + PITCH.goalDepth - BALL.radius;
        ball.vx = 0;
        ball.vy *= 0.4;
        return 'goal-right';
      }
    } else if (nearPost(ball, right, mouthTop) || nearPost(ball, right, mouthBottom)) {
      bounceOffPost(ball, right, ball.y < PITCH.y + PITCH.height / 2 ? mouthTop : mouthBottom);
      event = 'post';
    } else {
      ball.x = right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
  }
  return event;
}

function nearPost(ball, x, y) {
  return Math.hypot(ball.x - x, ball.y - y) < BALL.radius + 5;
}

function bounceOffPost(ball, x, y) {
  const dx = ball.x - x;
  const dy = ball.y - y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = dx / length;
  const ny = dy / length;
  const dot = ball.vx * nx + ball.vy * ny;
  ball.vx = (ball.vx - 2 * dot * nx) * BALL.bounce;
  ball.vy = (ball.vy - 2 * dot * ny) * BALL.bounce;
  ball.x = x + nx * (BALL.radius + 6);
  ball.y = y + ny * (BALL.radius + 6);
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

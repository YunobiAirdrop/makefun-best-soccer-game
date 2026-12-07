// The night around the pitch: two banks of supporters drawn as a field of coloured dots
// that sway, lean toward the ball and leap when it crosses the line; lanterns strung over
// the ground; fireflies drifting; and confetti when a goal goes in. Excitement is a number
// the match feeds — a shot raises it, a goal empties it into the air.

import { HUD_HEIGHT, PITCH, STAGE } from './config.js';

const CONFETTI_COLOURS = ['#ffd34d', '#12b5a5', '#ff7a59', '#f2e3c6', '#7a4fd0', '#e8e4da'];

export function createCrowd(random) {
  const dots = [];
  // The top stand fills the band between the HUD and the pitch; the bottom stand mirrors it.
  for (let i = 0; i < 340; i += 1) {
    const top = i < 170;
    dots.push({
      x: random.range(30, STAGE.width - 30),
      y: top ? random.range(HUD_HEIGHT + 8, PITCH.y - 10) : random.range(PITCH.y + PITCH.height + 10, STAGE.height - 34),
      colour: CONFETTI_COLOURS[random.int(0, CONFETTI_COLOURS.length - 1)],
      phase: random.range(0, Math.PI * 2),
      size: random.range(2.2, 4.2),
    });
  }
  const fireflies = [];
  for (let i = 0; i < 42; i += 1) {
    fireflies.push({
      x: random.range(PITCH.x - 60, PITCH.x + PITCH.width + 60),
      y: random.range(PITCH.y - 40, PITCH.y + PITCH.height + 40),
      phase: random.range(0, Math.PI * 2),
      drift: random.range(4, 14),
    });
  }
  return {
    dots,
    fireflies,
    confetti: [],
    excitement: 0.25,
    random,
    /** The crowd rises as the ball nears a goal and settles as it leaves. */
    watch(ball) {
      const nearGoal = Math.min(Math.abs(ball.x - PITCH.x), Math.abs(ball.x - (PITCH.x + PITCH.width)));
      const target = nearGoal < 240 ? 0.85 : 0.25;
      this.excitement += (target - this.excitement) * 0.02;
    },
    /** A goal: the whole ground jumps and the confetti comes down. */
    celebrate() {
      this.excitement = 1.6;
      for (let i = 0; i < 130; i += 1) {
        this.confetti.push({
          x: this.random.range(PITCH.x, PITCH.x + PITCH.width),
          y: this.random.range(PITCH.y - 30, PITCH.y + 120),
          vx: this.random.range(-30, 30),
          vy: this.random.range(30, 130),
          rot: this.random.range(0, Math.PI),
          vr: this.random.range(-4, 4),
          colour: CONFETTI_COLOURS[this.random.int(0, CONFETTI_COLOURS.length - 1)],
          life: this.random.range(1.6, 3.2),
        });
      }
    },
    step(dt, time) {
      this.excitement = Math.max(0.18, this.excitement - dt * 0.12);
      for (const fly of this.fireflies) {
        fly.x += Math.sin(time * 0.4 + fly.phase) * fly.drift * dt;
        fly.y += Math.cos(time * 0.31 + fly.phase * 1.7) * fly.drift * dt * 0.6;
      }
      this.confetti = this.confetti.filter((bit) => {
        bit.life -= dt;
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.vy += 26 * dt;
        bit.rot += bit.vr * dt;
        return bit.life > 0 && bit.y < STAGE.height;
      });
    },
  };
}

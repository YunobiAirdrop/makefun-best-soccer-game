// The twenty boots on the pitch are ten players: five a side, each with a home in the
// formation, a role, a shirt number and a stamina tank. A player is steered either by the
// human (the highlighted one), by the team AI, or by the keeper logic; this file only owns
// what a player is and how a body moves, collides and tires.

import { FORMATION, PITCH, PLAYER } from './config.js';

let nextId = 1;

/**
 * Build one side. `side` is 0 for the home side (attacking right) and 1 for the visitors
 * (attacking left); formation fractions mirror for the visitors.
 */
export function createTeam(definition, side) {
  return FORMATION.map((spot, index) => {
    const fx = side === 0 ? spot.x : 1 - spot.x;
    const fy = side === 0 ? spot.y : 1 - spot.y;
    return {
      id: nextId++,
      side,
      index,
      role: spot.role,
      number: index === 0 ? 1 : index * 2 + 1,
      name: definition.short,
      home: { x: PITCH.x + fx * PITCH.width, y: PITCH.y + fy * PITCH.height },
      x: PITCH.x + fx * PITCH.width,
      y: PITCH.y + fy * PITCH.height,
      vx: 0,
      vy: 0,
      faceX: side === 0 ? 1 : -1,
      faceY: 0,
      stamina: PLAYER.staminaMax,
      sprinting: false,
      tackleCooldown: 0,
      dive: 0, // keeper only: seconds left in a dive, and diveDir its way
      diveDir: 0,
      runPhase: Math.random() * Math.PI * 2,
    };
  });
}

export function resetTeamToFormation(team) {
  for (const player of team) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + 30);
    player.dive = 0;
    player.tackleCooldown = 0;
  }
}

/**
 * Move a player toward a target at up to `speed`, with the shared acceleration curve.
 * Sprinting drains the tank; an empty tank fades the top speed toward a walk.
 */
export function movePlayer(player, targetX, targetY, speed, sprint, dt, modifiers) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  let top = speed;
  if (sprint && player.stamina > 1) {
    top = PLAYER.sprintSpeed * modifiers.speed;
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaSprintDrain * dt);
    player.sprinting = true;
  } else {
    player.stamina = Math.min(PLAYER.staminaMax * modifiers.stamina, player.stamina + PLAYER.staminaRegen * modifiers.regen * dt);
    player.sprinting = false;
  }
  if (player.stamina < PLAYER.tiredBelow) {
    const fade = 0.7 + 0.3 * (player.stamina / PLAYER.tiredBelow);
    top *= fade;
  }
  const wanted = distance > 4 ? Math.min(top, (distance / Math.max(dt, 0.001)) * 0.9) : 0;
  const ux = distance > 0.01 ? dx / distance : 0;
  const uy = distance > 0.01 ? dy / distance : 0;
  const accel = PLAYER.accel * dt;
  player.vx += clamp(ux * wanted - player.vx, -accel, accel);
  player.vy += clamp(uy * wanted - player.vy, -accel, accel);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const speedNow = Math.hypot(player.vx, player.vy);
  if (speedNow > 12) {
    player.faceX = player.vx / speedNow;
    player.faceY = player.vy / speedNow;
    player.runPhase += speedNow * dt * 0.055;
  }
  // Bodies stay on the ground they play on, keepers allowed a step into their net.
  const margin = player.role === 'keeper' ? -PITCH.goalDepth + 6 : PLAYER.radius;
  player.x = clamp(player.x, PITCH.x + margin, PITCH.x + PITCH.width - margin);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
  if (player.dive > 0) player.dive -= dt;
}

/** Two bodies cannot share a patch of turf: push overlapping players gently apart. */
export function separatePlayers(players, dt) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (distance > 0.01 && distance < min) {
        const push = ((min - distance) / 2) * Math.min(1, dt * 14);
        const ux = dx / distance;
        const uy = dy / distance;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

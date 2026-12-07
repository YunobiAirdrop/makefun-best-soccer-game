// A match: two five-a-side teams, one ball, a clock that runs 0 to 90 over MATCH_SECONDS,
// and a result. This file owns the state machine (kickoff, play, goal celebration, full
// time), possession and tackling, keeper saves, and the human's boots — movement, a pass
// that finds a team-mate, a shot that charges while the key is held, and a lunge that
// doubles as the tackle. Golden goal settles a level game: at 90 the next goal wins.

import { CUP_ROUNDS, MATCH_SECONDS, PITCH, PLAYER, freshModifiers } from './config.js';
import { createBall, placeBall, stepBall, ballSpeed, kickBall } from './ball.js';
import { createTeam, movePlayer, resetTeamToFormation, separatePlayers } from './players.js';
import { steerPlayer } from './ai.js';
import { bestPassTarget, passBall, shootBall, dribbleKnock, attackGoalMouth } from './kick.js';
import { ACTION_PASS } from './input.js';

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

export function createMatch(roundIndex, modifiers, random, callbacks) {
  const round = CUP_ROUNDS[roundIndex];
  const homeDef = { name: 'SINAR JAYA', short: 'SIN' };
  const match = {
    round,
    roundIndex,
    modifiers,
    awayModifiers: freshModifiers(),
    random,
    callbacks,
    ball: createBall(),
    home: createTeam(homeDef, 0),
    away: createTeam(round.opponent, 1),
    owner: null,
    score: [0, 0],
    scorers: [],
    time: 0,
    phase: PHASE_KICKOFF,
    phaseTime: 1.1,
    goldenGoal: false,
    controlled: null,
    charge: 0,
    wasCharging: false,
    result: null,
    lastScorer: null,
  };
  resetKickoff(match, 1); // the visitors kick off the cup's first match... home ball, in fact:
  match.owner = null;
  return match;
}

/** Everybody back to formation, ball on the centre spot, a short pause, then play. */
export function resetKickoff(match, concedingSide) {
  resetTeamToFormation(match.home);
  resetTeamToFormation(match.away);
  placeBall(match.ball, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  match.owner = null;
  match.phase = PHASE_KICKOFF;
  match.phaseTime = 1.1;
  // The side that conceded restarts: give their midfielder first touch at the whistle.
  const team = concedingSide === 0 ? match.home : match.away;
  match.kickoffTaker = team[3];
}

export function matchMinutes(match) {
  return Math.min(99, (match.time / MATCH_SECONDS) * 90);
}

export function isFinished(match) {
  return match.phase === PHASE_FULLTIME;
}

/**
 * Advance the match one step. `human` is { direction, sprint, actions, charging } from the
 * input, applied to whichever home player is controlled this step.
 */
export function stepMatch(match, dt, human) {
  match.phaseTime -= dt;
  if (match.phase === PHASE_KICKOFF) {
    idleBodies(match, dt);
    if (match.phaseTime <= 0) {
      match.phase = PHASE_PLAY;
      match.callbacks.onWhistle(false);
      if (match.kickoffTaker) {
        match.owner = match.kickoffTaker;
        match.kickoffTaker = null;
      }
    }
    return;
  }
  if (match.phase === PHASE_GOAL) {
    idleBodies(match, dt);
    if (match.phaseTime <= 0) {
      if (match.goldenGoal || match.time >= MATCH_SECONDS) finishMatch(match);
      else resetKickoff(match, match.lastScorer === 0 ? 1 : 0);
    }
    return;
  }
  if (match.phase === PHASE_FULLTIME) {
    idleBodies(match, dt);
    return;
  }

  match.time += dt;
  if (match.time >= MATCH_SECONDS && !match.goldenGoal) {
    if (match.score[0] !== match.score[1]) {
      finishMatch(match);
      return;
    }
    match.goldenGoal = true;
    match.callbacks.onGoldenGoal();
  }

  pickControlled(match);
  steerHuman(match, human, dt);
  for (const player of [...match.home, ...match.away]) {
    if (player !== match.controlled) steerPlayer(player, match, dt);
  }
  separatePlayers([...match.home, ...match.away], dt);
  resolveBall(match, dt);
}

/** During pauses the players drift back toward their homes and the ball sits still. */
function idleBodies(match, dt) {
  for (const player of [...match.home, ...match.away]) {
    movePlayer(player, player.home.x, player.home.y, 130, false, dt, match.modifiers);
  }
}

function finishMatch(match) {
  match.phase = PHASE_FULLTIME;
  match.result = match.score[0] > match.score[1] ? 'win' : 'loss';
  match.callbacks.onWhistle(true);
}

/** The human wears the home boot nearest the action; the owner wears it while he has it. */
function pickControlled(match) {
  const ball = match.ball;
  if (match.owner !== null && match.owner.side === 0 && match.owner.role !== 'keeper') {
    match.controlled = match.owner;
    return;
  }
  let best = null;
  let bestDist = Infinity;
  for (const player of match.home) {
    if (player.role === 'keeper') continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  // Switch only for a clearly better boot, so the highlight does not flicker.
  if (match.controlled === null || match.controlled.role === 'keeper') {
    match.controlled = best;
    return;
  }
  const current = Math.hypot(match.controlled.x - ball.x, match.controlled.y - ball.y);
  if (best !== match.controlled && bestDist < current * 0.55) match.controlled = best;
}

function steerHuman(match, human, dt) {
  const player = match.controlled;
  if (player === null) return;
  const ball = match.ball;
  const dir = human.direction;
  if (dir.x !== 0 || dir.y !== 0) {
    const carrierEdge = match.owner === player ? 1.07 : 1; // the same half-step the AI carrier gets
    movePlayer(player, player.x + dir.x * 160, player.y + dir.y * 160, PLAYER.walkSpeed * match.modifiers.speed * carrierEdge, human.sprint, dt, match.modifiers);
  } else {
    movePlayer(player, player.x, player.y, 0, false, dt, match.modifiers);
  }

  if (match.owner === player) {
    // A charged shot: power grows while the key is held, and fires when it is let go.
    if (human.charging) {
      match.charge = Math.min(1, match.charge + dt * 1.5);
      match.wasCharging = true;
    } else if (match.wasCharging) {
      const goal = attackGoalMouth(0);
      const aimY = goal.y + player.faceY * 45;
      const power = shootBall(player, ball, goal.x, aimY, 0.55 + match.charge * 0.55, { ...match.modifiers, shot: match.modifiers.shot * (0.55 + match.charge * 0.75) }, match.random);
      match.callbacks.onKick('shoot', power, player);
      match.owner = null;
      match.charge = 0;
      match.wasCharging = false;
    }
    if (human.actions & ACTION_PASS) {
      const target = bestPassTarget(player, match.home, match.away, ball);
      if (target !== null) {
        const power = passBall(player, ball, target, match.modifiers, match.random);
        match.callbacks.onKick('pass', power, player);
        match.owner = null;
      }
    }
  } else if (human.actions & ACTION_PASS) {
    tryTackle(match, player, match.away);
  }
}

/** A lunge at the carrier: in range and off cooldown, the ball pops loose toward our boot. */
function tryTackle(match, tackler, foes) {
  const carrier = match.owner;
  if (carrier === null || carrier.side === tackler.side) return;
  if (tackler.tackleCooldown > 0) return;
  const range = PLAYER.tackleRange * (tackler.side === 0 ? match.modifiers.tackle : 1);
  const d = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
  if (d > range + PLAYER.radius) return;
  tackler.tackleCooldown = PLAYER.tackleCooldown;
  if (match.random.chance(0.72)) {
    kickBall(match.ball, tackler.x + tackler.faceX * 30, tackler.y + tackler.faceY * 30, 260, 0, tackler);
    match.owner = null;
    match.callbacks.onKick('tackle', 0.4, tackler);
  }
}

/** Possession, dribble glue, tackles by contact, keeper saves, and the goal itself. */
function resolveBall(match, dt) {
  const ball = match.ball;
  const all = [...match.home, ...match.away];

  if (match.owner !== null) {
    const owner = match.owner;
    match.ownerTime = (match.ownerTime ?? 0) + dt;
    // Contact tackles: a defender's boot in the carrier's space can pop the ball loose,
    // but a carrier who has just taken the ball gets a beat to shield it first.
    for (const foe of owner.side === 0 ? match.away : match.home) {
      if (foe.role === 'keeper' || foe.tackleCooldown > 0) continue;
      const d = Math.hypot(foe.x - owner.x, foe.y - owner.y);
      if (d < PLAYER.radius * 1.7 && match.ownerTime > 0.7 && match.random.chance(dt * 0.35)) {
        foe.tackleCooldown = PLAYER.tackleCooldown;
        kickBall(ball, foe.x + foe.faceX * 26, foe.y + foe.faceY * 26, 300, 0, foe);
        match.owner = null;
        match.callbacks.onKick('tackle', 0.45, foe);
        break;
      }
    }
    if (match.owner !== null) {
      // The dribble: at pace the ball is knocked ahead and runs; slower, it rides at the feet.
      const speed = Math.hypot(owner.vx, owner.vy);
      if (speed > 250) {
        dribbleKnock(owner, ball);
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        const stray = Math.hypot(ball.x - owner.x, ball.y - owner.y);
        if (stray > 44) {
          ball.x = owner.x + owner.faceX * (PLAYER.radius + 6);
          ball.y = owner.y + owner.faceY * (PLAYER.radius + 6);
        }
      } else {
        ball.x = owner.x + owner.faceX * (PLAYER.radius + 6);
        ball.y = owner.y + owner.faceY * (PLAYER.radius + 6);
        ball.vx = owner.vx;
        ball.vy = owner.vy;
      }
      return;
    }
  }

  const event = stepBall(ball, dt);
  if (event === 'post') match.callbacks.onPost();
  if (event === 'goal-left' || event === 'goal-right') {
    const scoringSide = event === 'goal-right' ? 0 : 1;
    match.score[scoringSide] += 1;
    match.lastScorer = scoringSide;
    match.scorers.push({ side: scoringSide, minute: Math.floor(matchMinutes(match)), scorer: ball.lastTouch });
    match.owner = null;
    match.phase = PHASE_GOAL;
    match.phaseTime = 2.4;
    match.callbacks.onGoal(scoringSide, ball.lastTouch);
    return;
  }

  // A free ball: the nearest boot in reach takes it — up to a height a boot or a
  // stretched hand can honestly reach.
  if (ball.z < 40) {
    let taker = null;
    let takerDist = Infinity;
    for (const player of all) {
      const reach = PLAYER.radius + (player.role === 'keeper' ? 6 : 12) + (player.dive > 0 ? 18 : 0);
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < reach && d < takerDist) {
        taker = player;
        takerDist = d;
      }
    }
    if (taker !== null) {
      const speed = ballSpeed(ball);
      if (taker.role === 'keeper' && speed > 240 && !ball.deflected) {
        // A struck shot gets ONE handling roll, not a geometric certainty either way:
        // pure reach geometry made keepers save everything or nothing depending on
        // unrelated thresholds. Placement, pace and height beat the keeper; his skill
        // (the round's, or the training modifiers at home) and a short distance save.
        const keeperSkill = taker.side === 1 ? match.round.keeper : match.modifiers.keeper;
        const placement = Math.abs(ball.y - taker.y);
        const saveChance = Math.min(0.93, Math.max(0.1,
          0.42 + keeperSkill * 0.38 - placement / 210 - Math.max(0, speed - 500) / 1500 - Math.max(0, ball.z - 16) / 85));
        if (match.random.chance(saveChance)) {
          if (speed > 430 && match.random.chance(0.45)) {
            // Too hot to hold: strong hands turn it away toward the corner, far
            // enough that the rebound is a clearance, not a tap-in.
            const intoField = taker.side === 0 ? 170 : -170;
            const awayY = ball.y < taker.y ? -1 : 1;
            kickBall(ball, ball.x + intoField, ball.y + awayY * 230, 560, 150, taker);
            match.callbacks.onSave(taker);
            return;
          }
          match.owner = taker;
          match.ownerTime = 0;
          ball.vx = taker.vx;
          ball.vy = taker.vy;
        } else {
          // A fingertip, not a catch: the ball bends a little and slows, but it is
          // still live — it can creep in, ping the post, or drop for a scramble.
          ball.deflected = true;
          ball.vy += (ball.y < taker.y ? -1 : 1) * match.random.range(40, 110);
          ball.vx *= 0.86;
          match.callbacks.onSave(taker);
        }
        return;
      }
      if (taker.role !== 'keeper' && ball.z >= 24) return; // a rising ball is nobody's to control yet
      if (speed < 470 || taker.role === 'keeper') {
        match.owner = taker;
        match.ownerTime = 0;
        ball.vx = taker.vx;
        ball.vy = taker.vy;
      }
    }
  }
}

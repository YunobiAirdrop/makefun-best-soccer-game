// The staged scenes behind ?shot=title|match|upgrade|final. Every scene is the game's own
// code running: a bot wears the human's boots (it runs at the ball, charges its shots and
// tackles with the pass button, exactly as the input allows) and the real match engine
// plays the night forward, so the frame is a moment a real game reaches.

import { STEP, freshModifiers } from './config.js';
import { createRandom } from './random.js';
import { createMatch, stepMatch, PHASE_FULLTIME, PHASE_PLAY } from './match.js';
import { createCampaign, recordResult, takeUpgrade, SCREEN_CHAMPION, SCREEN_FIXTURE, SCREEN_TITLE, SCREEN_UPGRADE } from './campaign.js';
import { createCrowd } from './crowd.js';
import { attackGoalMouth } from './kick.js';
import { ACTION_PASS } from './input.js';

const QUIET = { onKick() {}, onGoal() {}, onSave() {}, onPost() {}, onWhistle() {}, onGoldenGoal() {} };

/**
 * A decent footballer wearing the human's boots: it carries like the AI does (at the
 * goal, veering off the nearest shirt, passing before the pressure lands, charging a
 * shot in range), and without the ball it chases only when it is the closest boot —
 * otherwise it holds its place in the shape instead of dragging the defence apart.
 */
function createBot() {
  let charging = false;
  let chargeTime = 0;
  let think = 0;
  let decidedPass = false;
  return function botHuman(match) {
    const idle = { direction: { x: 0, y: 0 }, sprint: false, actions: 0, charging: false };
    const me = match.controlled;
    if (me === null || match.phase !== PHASE_PLAY) return idle;
    const ball = match.ball;
    const goal = attackGoalMouth(0);
    if (match.owner === me) {
      const goalDist = Math.hypot(goal.x - me.x, goal.y - me.y);
      let nearestFoe = null;
      let nearestFoeDist = Infinity;
      for (const foe of match.away) {
        const d = Math.hypot(foe.x - me.x, foe.y - me.y);
        if (d < nearestFoeDist) {
          nearestFoeDist = d;
          nearestFoe = foe;
        }
      }
      // Decide like the AI does: on a think tick, not every step — otherwise the bot
      // panics and passes the moment any shirt drifts near, and the attack dies.
      think -= STEP;
      if (think <= 0) {
        think = 0.22;
        decidedPass = goalDist >= 340 && nearestFoeDist < 100 && match.random.chance(0.55);
      }
      let actions = 0;
      let isCharging = false;
      if (goalDist < 360) {
        decidedPass = false;
        if (!charging) {
          charging = true;
          chargeTime = 0;
        }
        chargeTime += STEP;
        isCharging = chargeTime < 0.3;
        if (!isCharging) charging = false;
      } else if (decidedPass) {
        actions = ACTION_PASS;
        decidedPass = false;
      }
      let tx = goal.x;
      // On the final approach, run at the far corner: the human shot follows the
      // runner's facing, and centre-aimed shots are a keeper's breakfast.
      let ty = goalDist < 380 ? goal.y + (me.y <= goal.y ? 58 : -58) : goal.y + Math.sin(match.time * 1.3) * 60;
      if (nearestFoe !== null && nearestFoeDist < 130) {
        ty += (me.y - nearestFoe.y) * 1.7;
        tx += (me.x - nearestFoe.x) * 0.4;
      }
      const dx = tx - me.x;
      const dy = ty - me.y;
      const length = Math.hypot(dx, dy) || 1;
      return { direction: { x: dx / length, y: dy / length }, sprint: nearestFoeDist > 110, actions, charging: isCharging };
    }
    // Not carrying: chase only if I am the home boot nearest the ball; else hold shape.
    let iAmNearest = true;
    const myDist = Math.hypot(ball.x - me.x, ball.y - me.y);
    for (const mate of match.home) {
      if (mate !== me && mate.role !== 'keeper' && Math.hypot(ball.x - mate.x, ball.y - mate.y) < myDist) iAmNearest = false;
    }
    const carrier = match.owner;
    if (!iAmNearest && carrier !== null && carrier.side === 1) {
      const dx = me.home.x - me.x;
      const dy = me.home.y - me.y;
      const dist = Math.hypot(dx, dy) || 1;
      return { direction: { x: dx / dist, y: dy / dist }, sprint: false, actions: 0, charging: false };
    }
    const dx = ball.x - me.x;
    const dy = ball.y - me.y;
    const dist = Math.hypot(dx, dy) || 1;
    const actions = carrier !== null && carrier.side === 1 && dist < 60 ? ACTION_PASS : 0;
    return { direction: { x: dx / dist, y: dy / dist }, sprint: dist > 150, actions, charging: false };
  };
}

/** Play one whole match with the bot at the human's boots; returns the finished match. */
export function playBotMatch(roundIndex, modifiers, seed) {
  const random = createRandom(seed);
  const match = createMatch(roundIndex, modifiers, random, QUIET);
  const bot = createBot();
  const limit = 320 / STEP; // play time plus a goal celebration and kickoff per goal, golden goal included
  for (let i = 0; i < limit; i += 1) {
    stepMatch(match, STEP, bot(match));
    if (match.phase === PHASE_FULLTIME) break;
  }
  return match;
}

/** Set the named scene up and return everything the renderer needs for it. */
export function stageScene(name, seed) {
  const random = createRandom(seed);
  const crowd = createCrowd(random);
  const campaign = createCampaign(random);

  if (name === 'match') {
    const match = createMatch(1, freshModifiers(), random, QUIET);
    const bot = createBot();
    // Play the quarter-final forward until the game is alive and the ball is up the field.
    for (let i = 0; i < 34 / STEP; i += 1) stepMatch(match, STEP, bot(match));
    for (let i = 0; i < 8 / STEP && match.ball.x < 760; i += 1) stepMatch(match, STEP, bot(match));
    crowd.watch(match.ball);
    crowd.step(0.5, 3.2);
    return { screen: 'match', campaign, match, crowd };
  }

  if (name === 'upgrade') {
    // Win the opening round with the bot (a fresh seed until the night goes our way),
    // then stand at the training ground with the three offers on the table.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const match = playBotMatch(0, campaign.modifiers, seed + attempt * 77);
      if (match.result === 'win') {
        campaign.screen = recordResult(campaign, match);
        break;
      }
    }
    if (campaign.screen !== SCREEN_UPGRADE) {
      // The bot had an off night in every replay: show the fixture board instead.
      campaign.screen = SCREEN_FIXTURE;
      return { screen: SCREEN_FIXTURE, campaign, match: null, crowd };
    }
    return { screen: SCREEN_UPGRADE, campaign, match: null, crowd };
  }

  if (name === 'final') {
    // The whole cup, played by the bot: four real matches, kept only if the cup is won.
    for (let attempt = 0; attempt < 12 && campaign.screen !== SCREEN_CHAMPION; attempt += 1) {
      const fresh = createCampaign(random);
      let won = true;
      for (let round = 0; round < 4; round += 1) {
        const match = playBotMatch(round, fresh.modifiers, seed + attempt * 131 + round * 17);
        const next = recordResult(fresh, match);
        if (match.result !== 'win') {
          won = false;
          break;
        }
        if (round < 3 && fresh.offers.length > 0) {
          takeUpgrade(fresh, fresh.offers[attempt % fresh.offers.length]);
        }
      }
      if (won) {
        campaign.results = fresh.results;
        campaign.takenUpgrades = fresh.takenUpgrades;
        campaign.roundIndex = fresh.roundIndex;
        campaign.screen = SCREEN_CHAMPION;
      }
    }
    if (campaign.screen !== SCREEN_CHAMPION) campaign.screen = SCREEN_FIXTURE;
    return { screen: campaign.screen, campaign, match: null, crowd };
  }

  // title: the two sides in formation under the lights.
  const demo = createMatch(0, freshModifiers(), random, QUIET);
  return { screen: SCREEN_TITLE, campaign, match: null, crowd, demoMatch: demo };
}

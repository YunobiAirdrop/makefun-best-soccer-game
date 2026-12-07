// Boot and the one loop. The campaign moves between its screens (title, fixtures, a match,
// the training ground, the end of the road, the champions' night); inside a match the
// simulation advances in fixed 1/120 s steps while the renderer paints every frame.
//
// ?seed=N fixes the night's randomness. ?shot=title|match|upgrade|final (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { STEP, freshModifiers } from './config.js';
import { createRandom } from './random.js';
import { createInput, ACTION_CONFIRM } from './input.js';
import { createSound } from './sound.js';
import { createCrowd } from './crowd.js';
import { createRenderer } from './render.js';
import {
  createCampaign, recordResult, restartCampaign, takeUpgrade,
  SCREEN_CHAMPION, SCREEN_FIXTURE, SCREEN_KNOCKED_OUT, SCREEN_MATCH, SCREEN_TITLE, SCREEN_UPGRADE,
} from './campaign.js';
import { createMatch, stepMatch, isFinished } from './match.js';
import { stageScene } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const sound = createSound();

function announce(message) {
  if (status) status.textContent = message;
}

if (shot) {
  const view = stageScene(shot, seed);
  let painted = 0;
  const paint = () => {
    renderer.draw({ ...view, time: 3.2, pointer: { x: -1, y: -1 } });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  const random = createRandom(seed);
  const input = createInput(canvas);
  const crowd = createCrowd(random);
  const campaign = createCampaign(random);
  const demoMatch = createMatch(0, freshModifiers(), random, quietCallbacks());
  let match = null;
  let time = 0;
  let accumulator = 0;
  let last = performance.now();
  let fullTimeHandled = false;

  canvas.addEventListener('pointermove', (event) => input.trackPointer(event));
  canvas.addEventListener('pointerdown', () => sound.unlock());
  window.addEventListener('keydown', () => sound.unlock());

  function quietCallbacks() {
    return { onKick() {}, onGoal() {}, onSave() {}, onPost() {}, onWhistle() {}, onGoldenGoal() {} };
  }

  function matchCallbacks() {
    return {
      onKick(kind, power) {
        sound.kick(power);
      },
      onGoal(side) {
        crowd.celebrate();
        sound.cheer(true);
        announce(side === 0 ? 'Goal for Sinar Jaya!' : `Goal for ${match.round.opponent.name}.`);
      },
      onSave() {
        sound.kick(0.85);
        crowd.excitement = Math.min(1.2, crowd.excitement + 0.3);
      },
      onPost() {
        sound.post();
      },
      onWhistle(long) {
        sound.whistle(long);
      },
      onGoldenGoal() {
        sound.cheer(false);
        announce('Golden goal: the next goal wins the night.');
      },
    };
  }

  function startMatch() {
    match = createMatch(campaign.roundIndex, campaign.modifiers, random, matchCallbacks());
    fullTimeHandled = false;
    campaign.screen = SCREEN_MATCH;
    announce(`Kick off: Sinar Jaya against ${match.round.opponent.name}, ${match.round.round}.`);
  }

  function confirm() {
    sound.click();
    if (campaign.screen === SCREEN_TITLE) campaign.screen = SCREEN_FIXTURE;
    else if (campaign.screen === SCREEN_FIXTURE) startMatch();
    else if (campaign.screen === SCREEN_MATCH && match !== null && isFinished(match) && !fullTimeHandled) {
      fullTimeHandled = true;
      campaign.screen = recordResult(campaign, match);
      match = null;
    } else if (campaign.screen === SCREEN_KNOCKED_OUT || campaign.screen === SCREEN_CHAMPION) {
      restartCampaign(campaign);
      campaign.screen = SCREEN_TITLE;
    }
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    for (const click of clicks) {
      if (campaign.screen === SCREEN_UPGRADE) {
        for (const rect of renderer.hot.upgrade) {
          if (click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h) {
            takeUpgrade(campaign, rect.upgrade);
            campaign.screen = SCREEN_FIXTURE;
            sound.click();
            announce(`Upgrade taken: ${rect.upgrade.name}. Next round.`);
            return;
          }
        }
      } else {
        confirm();
        return;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += elapsed;
    accumulator += elapsed;

    handleClicks();
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (campaign.screen !== SCREEN_MATCH) confirm();
      else if (match !== null && isFinished(match)) confirm();
    }

    if (campaign.screen === SCREEN_MATCH && match !== null) {
      const human = {
        direction: input.direction(),
        sprint: input.sprinting(),
        actions,
        charging: input.charging(),
      };
      let firstStep = true;
      while (accumulator >= STEP) {
        stepMatch(match, STEP, firstStep ? human : { ...human, actions: 0 });
        firstStep = false;
        accumulator -= STEP;
      }
      crowd.watch(match.ball);
    } else {
      accumulator = 0;
    }
    crowd.step(elapsed, time);

    renderer.draw({
      screen: campaign.screen,
      campaign,
      match: campaign.screen === SCREEN_MATCH ? match : null,
      demoMatch: campaign.screen === SCREEN_TITLE ? demoMatch : null,
      crowd,
      time,
      pointer: input.pointer,
    });
  }

  announce('Lantern League. Click or press Space to begin the cup.');
  requestAnimationFrame(frame);
}

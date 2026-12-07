// The Lantern Cup as a campaign: four named rounds, a result kept for each, a training
// ground visit after every win (pick one of three offered upgrades; they stack), and a
// trophy at the end. This file is the state the screens read — fixtures, results, the
// offers on the table — and the rules for moving through the night.

import { CUP_ROUNDS, UPGRADES, freshModifiers } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIXTURE = 'fixture';
export const SCREEN_MATCH = 'match';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_KNOCKED_OUT = 'knocked-out';
export const SCREEN_CHAMPION = 'champion';

export function createCampaign(random) {
  return {
    screen: SCREEN_TITLE,
    roundIndex: 0,
    modifiers: freshModifiers(),
    takenUpgrades: [],
    results: [], // { round, opponent, home, away, won } per finished match
    offers: [], // the three upgrades on the table at the training ground
    random,
  };
}

/** Record a finished match; returns the screen the night moves to. */
export function recordResult(campaign, match) {
  const won = match.result === 'win';
  campaign.results.push({
    round: CUP_ROUNDS[campaign.roundIndex].round,
    opponent: CUP_ROUNDS[campaign.roundIndex].opponent.name,
    home: match.score[0],
    away: match.score[1],
    won,
  });
  if (!won) return SCREEN_KNOCKED_OUT;
  if (campaign.roundIndex >= CUP_ROUNDS.length - 1) return SCREEN_CHAMPION;
  campaign.offers = drawOffers(campaign);
  return SCREEN_UPGRADE;
}

/** Three upgrades the side has not taken yet, drawn for the training ground. */
function drawOffers(campaign) {
  const pool = UPGRADES.filter((u) => !campaign.takenUpgrades.includes(u.id));
  const offers = [];
  const copy = pool.slice();
  while (offers.length < 3 && copy.length > 0) {
    const index = Math.floor(campaign.random.next() * copy.length);
    offers.push(copy.splice(index, 1)[0]);
  }
  return offers;
}

/** Take an offered upgrade: its numbers join the run, and the next round begins. */
export function takeUpgrade(campaign, upgrade) {
  upgrade.apply(campaign.modifiers);
  campaign.takenUpgrades.push(upgrade.id);
  campaign.roundIndex += 1;
  campaign.offers = [];
}

/** Start the whole night over: a fresh side, the first lantern lit again. */
export function restartCampaign(campaign) {
  campaign.roundIndex = 0;
  campaign.modifiers = freshModifiers();
  campaign.takenUpgrades = [];
  campaign.results = [];
  campaign.offers = [];
}

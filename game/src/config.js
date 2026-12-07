// LANTERN LEAGUE — the Kampung Night Cup. Every number that shapes the game lives here:
// the ground, the clock, the four named rounds of the cup, the four named opponents and the
// six training-ground upgrades a winning side picks between matches.

/** The logical size of the whole stage; the canvas scales it to the window. */
export const STAGE = { width: 1280, height: 800 };

/** The scoreboard band across the top; the pitch and stands fill the rest. */
export const HUD_HEIGHT = 64;

/** The pitch itself, inside the stands: touchlines, goal lines and the two goal mouths. */
export const PITCH = {
  x: 90,
  y: 120,
  width: 1100,
  height: 600,
  goalWidth: 168, // the mouth, along the goal line
  goalDepth: 26, // how far the net reaches behind the line
  boxDepth: 150, // penalty box depth
  boxWidth: 380, // penalty box width
  spotDistance: 104, // penalty spot, out from the goal line
  centreRadius: 84,
};

/** One match: the clock runs 0 to 90 match-minutes over this many real seconds. */
export const MATCH_SECONDS = 104;
export const MATCH_MINUTES = 90;

/** Physics and feel, per second unless a name says otherwise. */
export const BALL = {
  radius: 10,
  friction: 0.62, // velocity kept per second is this ^ dt... see ball.js (exponential damp)
  rollDamp: 1.35,
  bounce: 0.58, // fraction of speed kept off a post or a boot's block
  maxSpeed: 1180,
  liftGravity: 1150, // a rising shot falls back at this rate; at 1500 every shot landed at the keeper's feet
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 218,
  sprintSpeed: 342,
  accel: 1500,
  staminaMax: 100,
  staminaSprintDrain: 11, // per second while sprinting; at 21 the whole pitch was exhausted by half time and every game collapsed into a goal flood
  staminaRegen: 15, // per second while not sprinting
  tiredBelow: 26, // under this, top speed fades toward walk
  kickReach: 30, // how far from the ball a boot still connects
  dribblePush: 300, // the little knock ahead when running onto the ball
  passSpeed: 640,
  shotMinPower: 600,
  shotMaxPower: 1240,
  tackleRange: 34,
  tackleCooldown: 0.9,
};

/** The player's own club: Sinar Jaya, teal shirts under the lanterns, gold trim. */
export const HOME_TEAM = {
  name: 'SINAR JAYA',
  short: 'SIN',
  shirt: '#12b5a5',
  trim: '#ffd34d',
  shorts: '#0b3b4a',
  skin: ['#8a5a33', '#6f4525', '#a06a3a', '#7c4f2c', '#96603a'],
};

/**
 * The Lantern Cup's four rounds, in order, each with its named opponent and the difficulty
 * the night brings: every round the other side runs a little faster, presses a little
 * harder and shoots a little truer. `ai` scales their speed, `press` how many chase the
 * ball, `shot` their finishing, `keeper` their goalkeeper's reach.
 */
export const CUP_ROUNDS = [
  {
    round: 'ROUND OF LANTERNS',
    fixture: 'Opening Night',
    opponent: { name: 'GANG SEMPIT FC', short: 'GAN', shirt: '#b0483e', trim: '#f2e3c6', shorts: '#3a2320' },
    ai: 0.86, press: 1, shot: 0.72, keeper: 0.85,
    note: 'The alley boys from the narrow lane. Quick feet, loose shape.',
  },
  {
    round: 'QUARTER-FINAL',
    fixture: 'Market Night',
    opponent: { name: 'PASAR ROVERS', short: 'PAS', shirt: '#7a4fd0', trim: '#ffe9a8', shorts: '#241a3e' },
    ai: 0.92, press: 1, shot: 0.82, keeper: 0.92,
    note: 'Stallholders who play between the fruit carts. Slippery on the turn.',
  },
  {
    round: 'SEMI-FINAL',
    fixture: 'The Bridge Derby',
    opponent: { name: 'JEMBATAN ATHLETIC', short: 'JEM', shirt: '#2f6fd0', trim: '#d8ecff', shorts: '#12283f' },
    ai: 0.98, press: 1, shot: 0.9, keeper: 1.0,
    note: 'From across the river bridge. They press in twos and shoot early.',
  },
  {
    round: 'THE GRAND LANTERN FINAL',
    fixture: 'The Night of 100 Lanterns',
    opponent: { name: 'MENARA CITY', short: 'MEN', shirt: '#e8e4da', trim: '#c8102e', shorts: '#20242c' },
    ai: 1.03, press: 1, shot: 0.98, keeper: 1.08,
    note: 'The tower club, champions three years running. Beat them and the cup is yours.',
  },
];

/**
 * The training ground between matches: after a win the side picks one of three offered
 * from these six. Each is a real, visible change to the numbers above, and they stack
 * across the cup run.
 */
export const UPGRADES = [
  { id: 'boots', name: 'SEPATU KILAT', text: 'Lightning boots: +12% top speed for the whole side.', apply: (m) => { m.speed *= 1.12; } },
  { id: 'cannon', name: 'TENDANGAN MERIAM', text: 'Cannon shot: +20% shooting power, shots rise harder.', apply: (m) => { m.shot *= 1.2; } },
  { id: 'lungs', name: 'PARU-PARU BAJA', text: 'Iron lungs: +30% stamina and it refills twice as fast.', apply: (m) => { m.stamina *= 1.3; m.regen *= 2; } },
  { id: 'silk', name: 'UMPAN SUTRA', text: 'Silk passing: +18% pass speed, passes bend to feet.', apply: (m) => { m.pass *= 1.18; } },
  { id: 'wall', name: 'TEMBOK TERAKHIR', text: 'The last wall: your keeper dives 25% farther and faster.', apply: (m) => { m.keeper *= 1.25; } },
  { id: 'press', name: 'TEKANAN GILA', text: 'Mad pressing: two chasers hunt the ball, tackles reach farther.', apply: (m) => { m.press += 1; m.tackle *= 1.25; } },
];

/** The multipliers a cup run carries; a fresh run starts at 1 (press counts chasers). */
export function freshModifiers() {
  return { speed: 1, shot: 1, stamina: 1, regen: 1, pass: 1, keeper: 1, press: 0, tackle: 1 };
}

/** Formation for five-a-side: keeper, two defenders, one midfielder, one striker, as fractions of the pitch. */
export const FORMATION = [
  { role: 'keeper', x: 0.045, y: 0.5 },
  { role: 'defender', x: 0.24, y: 0.28 },
  { role: 'defender', x: 0.24, y: 0.72 },
  { role: 'midfield', x: 0.46, y: 0.5 },
  { role: 'striker', x: 0.66, y: 0.5 },
];

export const BEST_KEY = 'lantern-league-cups-won';
export const STEP = 1 / 120; // the simulation step; two per 60 fps frame

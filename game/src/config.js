// SPELLBLADE tuning: every number, colour and layout constant in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many letters sit on the rack at once. */
export const RACK_SIZE = 7;

/** Player health at the start of a run. */
export const PLAYER_MAX_HP = 100;

/** Rounds in one run; rounds 5 and 10 are bosses. */
export const MAX_ROUND = 10;
export const BOSS_ROUNDS = [5, 10];

/** Seconds a monster waits between attacks: base minus one per round, never below this. */
export const COUNTDOWN_BASE = 16;
export const COUNTDOWN_MIN = 9;
export const COUNTDOWN_BOSS = 12;

/** Monster hit points: base plus this per round; bosses multiply the total. */
export const MONSTER_HP_BASE = 42;
export const MONSTER_HP_PER_ROUND = 26;
export const MONSTER_HP_BOSS_MULT = 1.8;

/** Damage a monster's attack deals: base plus this per round; bosses add a flat bonus. */
export const MONSTER_HIT_BASE = 6;
export const MONSTER_HIT_PER_ROUND = 2;
export const MONSTER_HIT_BOSS_BONUS = 8;

/** Damage of a cast word: each letter is worth this, plus its letter value below. */
export const DAMAGE_PER_LETTER = 4;
/** Combo multiplier: each valid word in a row adds this much, capped at COMBO_MULT_MAX. */
export const COMBO_STEP = 0.25;
export const COMBO_MULT_MAX = 3;

/** Rewards: coins and healing when a monster falls. */
export const KILL_COINS_BASE = 4;
export const KILL_COINS_PER_ROUND = 2;
export const KILL_HEAL = 12;
export const KILL_SCORE_PER_ROUND = 100;

/** Shop prices, in coins. */
export const SHOP_REROLL_COST = 3;
export const SHOP_HEAL_COST = 5;
export const SHOP_HEAL_AMOUNT = 30;

/** Scrabble-style letter values: rare letters hit harder, so they are the sword's edge. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/**
 * The letter bag the rack draws from: how many of each letter a full bag holds.
 * Common letters (E, A, I, O) show up often; Q, Z, J and X are rare treasures.
 */
export const LETTER_BAG = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
  N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

/** One monster per round: name, colours, size and which body shape it wears. */
export const MONSTERS = [
  { name: 'Snotling', body: '#7ac74f', belly: '#b8e39a', horn: 'nub', size: 1.0 },
  { name: 'Ember Imp', body: '#f08a3c', belly: '#ffc46b', horn: 'horn', size: 1.0 },
  { name: 'Frost Wisp', body: '#6fc3e8', belly: '#cdeffb', horn: 'none', size: 0.95 },
  { name: 'Stone Golem', body: '#8d99a8', belly: '#c3ccd6', horn: 'rock', size: 1.1 },
  { name: 'Troll King', body: '#9b6dd6', belly: '#cdb2f0', horn: 'crown', size: 1.35, boss: true },
  { name: 'Shadow Bat', body: '#5a6bb0', belly: '#93a3d8', horn: 'wing', size: 1.0 },
  { name: 'Thorn Vine', body: '#4f9e57', belly: '#9ed6a4', horn: 'leaf', size: 1.05 },
  { name: 'Lava Hound', body: '#e5534b', belly: '#ffb199', horn: 'horn', size: 1.1 },
  { name: 'Storm Djinn', body: '#e8c93c', belly: '#f7e98a', horn: 'bolt', size: 1.1 },
  { name: 'Dragon Lord', body: '#c93b4e', belly: '#ff9a7a', horn: 'crown', size: 1.5, boss: true },
];

/** Rack tile geometry, shared by the renderer and the click handler. */
export const RACK = { x: 290, y: 592, tile: 76, gap: 12 };

/** Where the spelled word and its damage preview are drawn. */
export const WORD_LINE = { x: 640, y: 500 };

/** Where the monster stands. */
export const MONSTER_POS = { x: 640, y: 285 };

export const PALETTE = {
  backdrop: '#14101f',
  panel: '#221b33',
  panelEdge: '#3d3157',
  text: '#f4eefc',
  muted: '#a99ec2',
  gold: '#f2c94c',
  coin: '#ffd94d',
  hpGood: '#58d68d',
  hpLow: '#e5534b',
  monsterHp: '#e5534b',
  timer: '#f2a541',
  tile: '#2e2547',
  tileEdge: '#5b4a86',
  tileUsed: '#1a1428',
  tileHot: '#f2c94c',
  wordGood: '#8dff9e',
  wordBad: '#ff7a6b',
  button: '#3a2d5c',
  buttonEdge: '#6b57a3',
  accent: '#8b5cf6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'spellblade.best';

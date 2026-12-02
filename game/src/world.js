// SPELLBLADE rules: the whole game state and every rule that changes it.
// A word is a sword: its damage grows with its length, with the rarity of its
// letters, and with the combo of valid words in a row. The monster fights back
// on a countdown, so every word is a race against its next attack.

import {
  BOSS_ROUNDS, COMBO_MULT_MAX, COMBO_STEP, COUNTDOWN_BASE, COUNTDOWN_BOSS,
  COUNTDOWN_MIN, DAMAGE_PER_LETTER, KILL_COINS_BASE, KILL_COINS_PER_ROUND,
  KILL_HEAL, KILL_SCORE_PER_ROUND, LETTER_BAG, LETTER_VALUES, MAX_ROUND,
  MONSTER_HIT_BASE, MONSTER_HIT_BOSS_BONUS, MONSTER_HIT_PER_ROUND,
  MONSTER_HP_BASE, MONSTER_HP_BOSS_MULT, MONSTER_HP_PER_ROUND, MONSTERS,
  PLAYER_MAX_HP, RACK_SIZE, SHOP_HEAL_AMOUNT, SHOP_HEAL_COST, SHOP_REROLL_COST,
} from './config.js';
import { shuffle } from './random.js';
import { WORDS_1 } from './words1.js';
import { WORDS_2 } from './words2.js';
import { WORDS_3 } from './words3.js';

/** Every word the game accepts, merged from the three lists the session wrote. */
export const WORD_SET = new Set([...WORDS_1, ...WORDS_2, ...WORDS_3]);
export const WORD_COUNT = WORD_SET.size;

/** Is `word` (lowercase) a word the game accepts? */
export function isWord(word) {
  return word.length >= 3 && WORD_SET.has(word);
}

/** The point value of one letter, by its rarity. */
export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

/** The combo multiplier for a streak of `streak` valid words in a row. */
export function comboMultiplier(streak) {
  return Math.min(1 + COMBO_STEP * streak, COMBO_MULT_MAX);
}

/** Damage of `word` at the current combo streak, before rounding. */
export function wordDamage(word, streak) {
  const letters = [...word.toUpperCase()];
  const base = letters.length * DAMAGE_PER_LETTER
    + letters.reduce((sum, letter) => sum + letterValue(letter), 0);
  return Math.max(1, Math.round(base * comboMultiplier(streak)));
}

/** The monster of a round: name, colours, size, hit points and attack. */
export function monsterForRound(round) {
  const def = MONSTERS[(round - 1) % MONSTERS.length];
  const boss = BOSS_ROUNDS.includes(round);
  const hp = Math.round((MONSTER_HP_BASE + MONSTER_HP_PER_ROUND * (round - 1))
    * (boss ? MONSTER_HP_BOSS_MULT : 1));
  const hit = MONSTER_HIT_BASE + MONSTER_HIT_PER_ROUND * (round - 1)
    + (boss ? MONSTER_HIT_BOSS_BONUS : 0);
  const countdown = boss ? COUNTDOWN_BOSS : Math.max(COUNTDOWN_BASE - round, COUNTDOWN_MIN);
  return { ...def, boss, hp, maxHp: hp, hit, countdown, maxCountdown: countdown };
}

/** One rack tile: its letter and whether it is already spent in the current word. */
function makeTile(letter) {
  return { letter, used: false };
}

/** Draw one letter from the bag, weighted by how common it is. */
function drawLetter(random, bag) {
  return bag[Math.floor(random() * bag.length)];
}

/** The full weighted bag as a flat array of letters. */
function buildBag() {
  const bag = [];
  for (const [letter, count] of Object.entries(LETTER_BAG)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  return bag;
}

/**
 * Find a word the current rack can spell, longest first; null when none exists.
 * The staged screenshots and the self-test steer with this; a real player never sees it.
 */
export function findWordInRack(rack) {
  const letters = rack.map((tile) => tile.letter);
  const counts = {};
  for (const letter of letters) counts[letter] = (counts[letter] ?? 0) + 1;
  const canSpell = (word) => {
    const need = {};
    for (const letter of word.toUpperCase()) {
      need[letter] = (need[letter] ?? 0) + 1;
      if (need[letter] > (counts[letter] ?? 0)) return false;
    }
    return true;
  };
  let best = null;
  for (const word of WORD_SET) {
    if (word.length < 3 || word.length > rack.length) continue;
    if (best !== null && word.length <= best.length) continue;
    if (canSpell(word)) best = word;
  }
  return best;
}

/** A fresh run state, before the first round starts. */
export function createWorld(random) {
  const bag = buildBag();
  const state = {
    random,
    bag,
    screen: 'title',
    round: 1,
    score: 0,
    coins: 0,
    combo: 0,
    bestCombo: 0,
    wordsCast: 0,
    wordsMissed: 0,
    playerHp: PLAYER_MAX_HP,
    playerMaxHp: PLAYER_MAX_HP,
    monster: monsterForRound(1),
    rack: [],
    picked: [],
    message: '',
    messageKind: '',
    messageTime: 0,
    floaters: [],
    particles: [],
    shake: 0,
    flash: 0,
    time: 0,
  };
  dealRack(state);
  return state;
}

/** Deal a fresh rack of seven letters. */
export function dealRack(state) {
  state.rack = [];
  for (let i = 0; i < RACK_SIZE; i += 1) state.rack.push(makeTile(drawLetter(state.random, state.bag)));
  state.picked = [];
}

/** Replace every tile spent in the last word with a fresh letter. */
function refillRack(state) {
  for (const tile of state.rack) {
    if (tile.used) {
      tile.letter = drawLetter(state.random, state.bag);
      tile.used = false;
    }
  }
  state.picked = [];
}

/** Start a new run from round 1. */
export function resetRun(state) {
  state.round = 1;
  state.score = 0;
  state.coins = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.wordsCast = 0;
  state.wordsMissed = 0;
  state.playerHp = state.playerMaxHp;
  state.monster = monsterForRound(1);
  state.floaters = [];
  state.particles = [];
  state.message = '';
  state.messageKind = '';
  state.shake = 0;
  state.flash = 0;
  dealRack(state);
  state.screen = 'play';
}

/** Begin a round: a new monster, a fresh countdown and a fresh rack. */
export function startRound(state, round) {
  state.round = round;
  state.monster = monsterForRound(round);
  state.floaters = [];
  state.particles = [];
  state.message = '';
  state.messageKind = '';
  dealRack(state);
  state.screen = 'play';
}

/** The word the player has spelled so far, in rack order. */
export function currentWord(state) {
  return state.picked.map((index) => state.rack[index].letter).join('');
}

/** The damage the current word would deal, or 0 when it is not a word yet. */
export function currentDamage(state) {
  const word = currentWord(state);
  if (word.length < 3 || !isWord(word.toLowerCase())) return 0;
  return wordDamage(word, state.combo);
}

/** Pick a tile by index; a picked tile is spent for this word only. */
export function pickTile(state, index) {
  const tile = state.rack[index];
  if (!tile || tile.used) return false;
  tile.used = true;
  state.picked.push(index);
  return true;
}

/** Pick the first unused tile holding `letter` (keyboard play). */
export function pickLetter(state, letter) {
  const upper = letter.toUpperCase();
  for (let i = 0; i < state.rack.length; i += 1) {
    if (!state.rack[i].used && state.rack[i].letter === upper) return pickTile(state, i);
  }
  return false;
}

/** Unpick the last letter of the current word. */
export function unpickLast(state) {
  const index = state.picked.pop();
  if (index === undefined) return false;
  state.rack[index].used = false;
  return true;
}

/** Clear the whole current word, freeing its tiles. */
export function clearPicked(state) {
  for (const index of state.picked) state.rack[index].used = false;
  state.picked = [];
}

function say(state, text, kind) {
  state.message = text;
  state.messageKind = kind;
  state.messageTime = 0;
}

function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const speed = 60 + state.random() * 220;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.5 + state.random() * 0.4,
      age: 0,
      color,
      size: 3 + state.random() * 5,
    });
  }
}

/**
 * Cast the current word as an attack. Returns what happened: 'empty' (nothing
 * spelled), 'miss' (not a word: combo resets), 'hit' (damage dealt) or 'kill'
 * (the monster fell; the screen moves to the shop, or to victory on round 10).
 */
export function castWord(state) {
  const word = currentWord(state);
  if (word.length === 0) return { kind: 'empty', word: '' };
  const lower = word.toLowerCase();
  if (word.length < 3 || !isWord(lower)) {
    state.wordsMissed += 1;
    state.combo = 0;
    state.shake = 10;
    say(state, `"${word}" is not a word — combo lost!`, 'bad');
    clearPicked(state);
    return { kind: 'miss', word };
  }
  const damage = wordDamage(word, state.combo);
  state.monster.hp -= damage;
  state.score += damage;
  state.wordsCast += 1;
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.flash = 1;
  state.shake = 6;
  state.floaters.push({
    x: 640, y: 210, text: `-${damage}`, life: 1.1, age: 0, color: '#ffd94d', size: 54,
  });
  burst(state, 640, 285, '#ffd94d', 18);
  refillRack(state);
  if (state.monster.hp <= 0) {
    state.monster.hp = 0;
    const coins = KILL_COINS_BASE + KILL_COINS_PER_ROUND * state.round;
    const bonus = KILL_SCORE_PER_ROUND * state.round;
    state.coins += coins;
    state.score += bonus;
    state.playerHp = Math.min(state.playerMaxHp, state.playerHp + KILL_HEAL);
    say(state, `${state.monster.name} slain! +${coins} coins, +${bonus} score, +${KILL_HEAL} HP`, 'good');
    if (state.round >= MAX_ROUND) {
      state.screen = 'victory';
      return { kind: 'victory', word, damage };
    }
    state.screen = 'shop';
    return { kind: 'kill', word, damage };
  }
  say(state, `"${word}" hits for ${damage}! Combo x${comboMultiplier(state.combo).toFixed(2)}`, 'good');
  return { kind: 'hit', word, damage };
}

/** The monster's countdown runs out: it attacks, and the rack is reshuffled. */
export function monsterAttack(state) {
  const hit = state.monster.hit;
  state.playerHp -= hit;
  state.combo = 0;
  state.shake = 12;
  state.monster.countdown = state.monster.maxCountdown;
  dealRack(state);
  say(state, `${state.monster.name} strikes for ${hit}! Your rack scatters.`, 'bad');
  burst(state, 640, 560, '#e5534b', 14);
  if (state.playerHp <= 0) {
    state.playerHp = 0;
    state.screen = 'over';
    return { kind: 'over', damage: hit };
  }
  return { kind: 'attack', damage: hit };
}

/** Buy in the between-rounds shop: 'reroll' (fresh rack) or 'heal' (+30 HP). */
export function shopBuy(state, kind) {
  if (kind === 'reroll') {
    if (state.coins < SHOP_REROLL_COST) return false;
    state.coins -= SHOP_REROLL_COST;
    dealRack(state);
    say(state, 'Rack rerolled!', 'good');
    return true;
  }
  if (kind === 'heal') {
    if (state.coins < SHOP_HEAL_COST || state.playerHp >= state.playerMaxHp) return false;
    state.coins -= SHOP_HEAL_COST;
    state.playerHp = Math.min(state.playerMaxHp, state.playerHp + SHOP_HEAL_AMOUNT);
    say(state, `+${SHOP_HEAL_AMOUNT} HP restored!`, 'good');
    return true;
  }
  return false;
}

/** Advance the world by `dt` seconds; returns 'attack' when the monster struck. */
export function stepWorld(state, dt) {
  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.5);
  if (state.messageTime < 3) state.messageTime += dt;
  for (const floater of state.floaters) floater.age += dt;
  state.floaters = state.floaters.filter((f) => f.age < f.life);
  for (const p of state.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.age < p.life);
  if (state.screen !== 'play') return null;
  state.monster.countdown -= dt;
  if (state.monster.countdown <= 0) return monsterAttack(state);
  return null;
}

/** A snapshot of the run for the end screens. */
export function runStats(state) {
  return {
    score: state.score,
    coins: state.coins,
    round: state.round,
    wordsCast: state.wordsCast,
    wordsMissed: state.wordsMissed,
    bestCombo: state.bestCombo,
  };
}

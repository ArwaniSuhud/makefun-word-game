// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, shop,
// game over and victory.
//
// ?seed=N fixes the racks and the monsters. ?shot=cover|howto|cast|victory (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1&seed=7 runs the invariant checks
// and writes SELFTEST OK (or the first failure) on the screen and to window.__selftest.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  WORD_COUNT, WORD_SET, castWord, comboMultiplier, createWorld, currentDamage,
  dealRack, findWordInRack, isWord, monsterForRound, pickLetter, resetRun,
  shopBuy, startRound, stepWorld, wordDamage,
} from './world.js';
import { createInput, sfxMonsterHit } from './input.js';
import { createRenderer, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { muteAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// A debug hook for automated play-testing only: ?debug=1 exposes the world and
// the word helpers on the window, so a test can read the rack and drive the game.
if (params.get('debug') === '1') {
  window.__spellblade = { world, findWordInRack, isWord, wordDamage };
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Spell the rack's best word and cast it, dealing fresh racks until one can spell. */
function castBestWord(state) {
  for (let tries = 0; tries < 50; tries += 1) {
    const word = findWordInRack(state.rack);
    if (word !== null) {
      for (const letter of word.toUpperCase()) pickLetter(state, letter);
      return castWord(state);
    }
    dealRack(state);
  }
  return null;
}

/** Three rack letters that spell no word, for the invalid-word check. */
function findNonWordTriple(state) {
  const letters = state.rack.map((tile) => tile.letter);
  for (let i = 0; i < letters.length; i += 1) {
    for (let j = 0; j < letters.length; j += 1) {
      if (j === i) continue;
      for (let k = 0; k < letters.length; k += 1) {
        if (k === i || k === j) continue;
        const word = (letters[i] + letters[j] + letters[k]).toLowerCase();
        if (!isWord(word)) return [i, j, k];
      }
    }
  }
  return null;
}

/**
 * The invariant checks: each returns true when it holds. They run on fresh
 * worlds, so the self-test never depends on the frame it was opened in.
 */
function runSelftest() {
  const checks = [
    ['word list holds at least 800 words', () => WORD_COUNT >= 800],
    ['every word is 3-7 lowercase letters', () => {
      for (const word of WORD_SET) {
        if (word.length < 3 || word.length > 7 || /[^a-z]/.test(word)) return false;
      }
      return true;
    }],
    ['a fresh rack holds 7 single letters', () => {
      const w = createWorld(createRandom(7));
      return w.rack.length === 7 && w.rack.every((t) => /^[A-Z]$/.test(t.letter));
    }],
    ['dragon, sword, magic, blade and quiz are words', () => ['dragon', 'sword', 'magic', 'blade', 'quiz'].every(isWord)],
    ['zxqj, ab and the empty word are not words', () => !isWord('zxqj') && !isWord('ab') && !isWord('')],
    ['a rare-letter word outdamages a plain one', () => wordDamage('quiz', 0) > wordDamage('cat', 0)],
    ['the combo multiplier grows and caps at 3x', () => comboMultiplier(4) > comboMultiplier(0) && comboMultiplier(100) <= 3],
    ['casting a valid word hurts the monster and scores', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      const hp = w.monster.hp;
      const result = castBestWord(w);
      return result !== null && result.kind === 'hit' && w.monster.hp < hp && w.score > 0 && w.wordsCast === 1;
    }],
    ['casting a valid word refills the rack to 7 tiles', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      castBestWord(w);
      return w.rack.length === 7;
    }],
    ['the damage preview matches the word damage', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      const word = findWordInRack(w.rack);
      if (word === null) return false;
      for (const letter of word.toUpperCase()) pickLetter(w, letter);
      return currentDamage(w) === wordDamage(word, w.combo);
    }],
    ['casting a non-word is a miss and resets the combo', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      w.combo = 2;
      const triple = findNonWordTriple(w);
      if (triple === null) return false;
      for (const index of triple) {
        w.rack[index].used = true;
        w.picked.push(index);
      }
      const result = castWord(w);
      return result.kind === 'miss' && w.combo === 0 && w.wordsMissed === 1;
    }],
    ['a monster attack hurts the player when the countdown ends', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      const hp = w.playerHp;
      w.monster.countdown = 0.01;
      stepWorld(w, 0.02);
      return w.playerHp < hp && w.screen === 'play';
    }],
    ['killing a monster opens the shop and pays coins', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      w.monster.hp = 1;
      const result = castBestWord(w);
      return result !== null && result.kind === 'kill' && w.screen === 'shop' && w.coins > 0;
    }],
    ['the shop sells a reroll and the next round starts', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      w.monster.hp = 1;
      castBestWord(w);
      const coins = w.coins;
      if (!shopBuy(w, 'reroll')) return false;
      if (w.coins !== coins - 3) return false;
      startRound(w, 2);
      return w.round === 2 && w.screen === 'play' && w.monster.hp === w.monster.maxHp;
    }],
    ['the run ends when the player hits 0 HP', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      w.playerHp = 1;
      w.monster.hit = 50;
      w.monster.countdown = 0.01;
      stepWorld(w, 0.02);
      return w.screen === 'over' && w.playerHp === 0;
    }],
    ['killing the round-10 boss wins the run', () => {
      const w = createWorld(createRandom(7));
      resetRun(w);
      startRound(w, 10);
      w.monster.hp = 1;
      const result = castBestWord(w);
      return result !== null && result.kind === 'victory' && w.screen === 'victory';
    }],
    ['the same seed deals the same rack twice', () => {
      const a = createWorld(createRandom(7));
      const b = createWorld(createRandom(7));
      return a.rack.map((t) => t.letter).join('') === b.rack.map((t) => t.letter).join('');
    }],
    ['round 5 and 10 are bosses with more HP', () => {
      const boss = monsterForRound(5);
      const plain = monsterForRound(4);
      return boss.boss === true && boss.hp > plain.hp && monsterForRound(10).boss === true;
    }],
  ];
  const failures = [];
  for (const [name, check] of checks) {
    try {
      if (!check()) failures.push(name);
    } catch (err) {
      failures.push(`${name} (threw ${err.message})`);
    }
  }
  return { passed: checks.length - failures.length, total: checks.length, failures };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSelftestMode() {
  muteAudio();
  const result = runSelftest();
  const ok = result.failures.length === 0;
  const line = ok
    ? `SELFTEST OK (${result.passed}/${result.total} checks)`
    : `SELFTEST FAIL (${result.passed}/${result.total}): ${result.failures[0]}`;
  document.title = line;
  status.textContent = line;
  window.__selftest = ok ? 'OK' : `FAIL: ${result.failures.join('; ')}`;
  console.log(line);
  if (!ok) console.log('SELFTEST failures:', result.failures);
  renderer.draw(world, SCREEN_TITLE, 0);
  renderer.drawBanner([line], ok ? '#8dff9e' : '#ff7a6b');
  window.__shotReady = true;
}

function runGame() {
  const input = createInput(canvas, world, (message) => {
    status.textContent = message;
  });
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      const event = stepWorld(world, STEP);
      if (event !== null && event.kind === 'attack') sfxMonsterHit();
      if (event !== null && event.kind === 'over') {
        if (world.score > best) {
          best = world.score;
          saveBest(best);
        }
        status.textContent = `Game over. Score ${world.score}. Best ${best}.`;
      }
      if (world.screen === 'victory' && world.score > best) {
        best = world.score;
        saveBest(best);
      }
      accumulator -= STEP;
    }
    renderer.draw(world, world.screen, best);
  }

  // Leaving the tab stops the clock: the loop's MAX_FRAME cap drops the stall.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) last = performance.now();
  });

  status.textContent = 'SPELLBLADE. Press Space or click to start.';
  requestAnimationFrame(frame);
}

if (selftest) runSelftestMode();
else if (shot) runShot(shot);
else runGame();

// The screenshot scenes behind ?shot=cover|howto|cast|victory. Each one plays the
// real rules forward from a fresh world, steered by a tiny autopilot that finds a
// word the rack can spell and casts it, so the frame is what a short game really
// looks like and the same seed always gives the same frame.

import {
  castWord, dealRack, findWordInRack, pickLetter, resetRun, startRound,
} from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY } from './render.js';

/** Deal fresh racks until this one can spell a word (at most 50 tries). */
function rackWithWord(state) {
  for (let tries = 0; tries < 50; tries += 1) {
    const word = findWordInRack(state.rack);
    if (word !== null) return word;
    dealRack(state);
  }
  return null;
}

/** Spell `word` from the rack (picking its tiles in order), without casting. */
function spellWord(state, word) {
  for (const letter of word.toUpperCase()) pickLetter(state, letter);
}

/** Spell the rack's best word and cast it; returns the cast result. */
function castBestWord(state) {
  const word = rackWithWord(state);
  if (word === null) return null;
  spellWord(state, word);
  return castWord(state);
}

/**
 * Set `state` to the named scene (cover, howto, cast or victory; any other name
 * is the title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  if (name === 'howto') {
    state.time = 2;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'cast') {
    resetRun(state);
    state.combo = 2;
    castBestWord(state);
    // Spell a second word right after the hit, so the frame shows the word,
    // its damage preview and the raised combo at once.
    const word = rackWithWord(state);
    if (word !== null) spellWord(state, word);
    state.time = 2;
    return { screen: SCREEN_PLAY, best: 1250 };
  }
  if (name === 'victory') {
    resetRun(state);
    // Play all ten rounds for real, one killing word per monster, so the
    // victory screen carries a run the rules actually produced.
    for (let round = 1; round <= 10; round += 1) {
      if (round > 1) startRound(state, round);
      state.monster.hp = 1;
      const result = castBestWord(state);
      if (result === null || (result.kind !== 'kill' && result.kind !== 'victory')) break;
      if (state.screen === 'victory') break;
      // The shop between rounds: buy nothing, march on to the next monster.
      startRound(state, round + 1);
    }
    state.time = 2;
    return { screen: SCREEN_VICTORY, best: 4800 };
  }
  // Cover: a fight in progress — one word already cast, a second being spelled,
  // the monster's countdown already ticking down.
  resetRun(state);
  castBestWord(state);
  const word = rackWithWord(state);
  if (word !== null) spellWord(state, word);
  state.monster.countdown = 8.3;
  state.time = 2;
  return { screen: SCREEN_PLAY, best: 1250 };
}

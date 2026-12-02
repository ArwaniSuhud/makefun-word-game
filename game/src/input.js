// SPELLBLADE input: keyboard letters and mouse clicks, both spelling the same
// way. Clicks land on rack tiles and on buttons; keys spell, cast and undo.

import { FIELD, RACK } from './config.js';
import {
  castWord, clearPicked, monsterForRound, pickLetter, pickTile, resetRun,
  shopBuy, startRound, unpickLast,
} from './world.js';
import { hitAreas } from './render.js';
import {
  sfxCast, sfxCoin, sfxKill, sfxMiss, sfxMonsterHit, sfxPick, sfxUnpick, sfxVictory,
} from './audio.js';

/** Convert a mouse event's client point into the 1280x720 logical field. */
function toLogical(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const offsetX = (rect.width - FIELD.width * scale) / 2;
  const offsetY = (rect.height - FIELD.height) / 2;
  return {
    x: (event.clientX - rect.left - offsetX) / scale,
    y: (event.clientY - rect.top - offsetY) / scale,
  };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

/** The rack tile under a logical point, or -1. */
function tileAt(point) {
  if (point.y < RACK.y - 12 || point.y > RACK.y + RACK.tile) return -1;
  for (let i = 0; i < 7; i += 1) {
    const x = RACK.x + i * (RACK.tile + RACK.gap);
    if (point.x >= x && point.x <= x + RACK.tile) return i;
  }
  return -1;
}

/**
 * Wire the canvas and the keyboard to `state`. `announce` is called with a short
 * line for the screen-reader status element whenever the screen changes.
 */
export function createInput(canvas, state, announce) {
  function startRun() {
    resetRun(state);
    sfxCast();
    announce('Playing. Spell a word from your rack to attack.');
  }

  function cast() {
    const result = castWord(state);
    if (result.kind === 'miss') sfxMiss();
    else if (result.kind === 'hit') sfxCast();
    else if (result.kind === 'kill') sfxKill();
    else if (result.kind === 'victory') sfxVictory();
    if (result.kind === 'kill' || result.kind === 'victory') {
      announce(result.kind === 'victory'
        ? `Victory! Final score ${state.score}.`
        : `Round ${state.round} cleared. Shop, then the next round.`);
    }
    return result;
  }

  function nextRound() {
    startRound(state, state.round + 1);
    const monster = monsterForRound(state.round);
    sfxCast();
    announce(`Round ${state.round}: ${monster.name}. ${monster.hp} hit points.`);
  }

  function buy(kind) {
    if (shopBuy(state, kind)) sfxCoin();
  }

  function onKey(event) {
    const key = event.key;
    if (key === ' ' || key === 'Backspace') event.preventDefault();
    const screen = state.screen;
    if (screen === 'title') {
      if (key === ' ' || key === 'Enter') startRun();
      return;
    }
    if (screen === 'over' || screen === 'victory') {
      if (key === 'r' || key === 'R' || key === 'Enter' || key === ' ') startRun();
      return;
    }
    if (screen === 'shop') {
      if (key === '1') buy('reroll');
      else if (key === '2') buy('heal');
      else if (key === 'Enter' || key === ' ') nextRound();
      return;
    }
    // Playing.
    if (/^[a-zA-Z]$/.test(key)) {
      if (pickLetter(state, key)) sfxPick();
    } else if (key === 'Enter') {
      cast();
    } else if (key === 'Backspace') {
      if (unpickLast(state)) sfxUnpick();
    } else if (key === 'Escape') {
      if (state.picked.length > 0) {
        clearPicked(state);
        sfxUnpick();
      }
    }
  }

  function onClick(event) {
    const point = toLogical(canvas, event);
    const screen = state.screen;
    if (screen === 'play') {
      const tile = tileAt(point);
      if (tile === -1) return;
      const pickedIndex = state.picked.indexOf(tile);
      if (pickedIndex !== -1 && pickedIndex === state.picked.length - 1) {
        unpickLast(state);
        sfxUnpick();
      } else if (pickedIndex === -1) {
        if (pickTile(state, tile)) sfxPick();
      }
      return;
    }
    for (const area of hitAreas(screen)) {
      if (!inside(point, area)) continue;
      if (area.id === 'start' || area.id === 'restart') startRun();
      else if (area.id === 'reroll') buy('reroll');
      else if (area.id === 'heal') buy('heal');
      else if (area.id === 'next') nextRound();
      return;
    }
  }

  window.addEventListener('keydown', onKey);
  canvas.addEventListener('click', onClick);

  return {
    /** Detach the listeners (used by the self-test, which drives the world directly). */
    detach() {
      window.removeEventListener('keydown', onKey);
      canvas.removeEventListener('click', onClick);
    },
  };
}

/** Exposed for the self-test and the staged shots: the monster-attack sound. */
export { sfxMonsterHit };

// SPELLBLADE renderer: every pixel of the game, drawn on one canvas.
// The playfield is a fixed 1280x720 logical area, scaled to the window.
// Screens: title (with the how-to-play panel), play, shop, over, victory.

import {
  FIELD, FONT, MONSTER_POS, PALETTE, RACK, WORD_LINE,
} from './config.js';
import { comboMultiplier, currentDamage, currentWord, runStats } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_OVER = 'over';
export const SCREEN_VICTORY = 'victory';

/** The clickable buttons on each screen, in logical coordinates. */
export const BUTTONS = {
  start: { x: 490, y: 606, w: 300, h: 62 },
  reroll: { x: 330, y: 380, w: 280, h: 64 },
  heal: { x: 670, y: 380, w: 280, h: 64 },
  next: { x: 490, y: 500, w: 300, h: 62 },
  restart: { x: 490, y: 540, w: 300, h: 62 },
};

/** Button rectangles for the screen the game is on now. */
export function hitAreas(screen) {
  if (screen === SCREEN_TITLE) return [{ id: 'start', ...BUTTONS.start }];
  if (screen === SCREEN_SHOP) {
    return [
      { id: 'reroll', ...BUTTONS.reroll },
      { id: 'heal', ...BUTTONS.heal },
      { id: 'next', ...BUTTONS.next },
    ];
  }
  if (screen === SCREEN_OVER || screen === SCREEN_VICTORY) {
    return [{ id: 'restart', ...BUTTONS.restart }];
  }
  return [];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawButton(ctx, rect, label, sub, enabled = true) {
  ctx.fillStyle = enabled ? PALETTE.button : '#241d38';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.strokeStyle = enabled ? PALETTE.buttonEdge : '#3a2d5c';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 10 : 0), 24,
    enabled ? PALETTE.text : PALETTE.muted);
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 18, 15, PALETTE.muted);
}

/** One monster, drawn from its definition: body, belly, horns, eyes, mouth, arms. */
function drawMonster(ctx, def, x, y, t, flash) {
  const s = def.size;
  const bob = Math.sin(t * 2) * 4;
  const cy = y + bob;
  ctx.save();
  ctx.translate(x, cy);

  // Horns, crown, wings or leaves, by kind.
  ctx.fillStyle = def.body;
  if (def.horn === 'horn') {
    ctx.beginPath();
    ctx.moveTo(-58 * s, -58 * s);
    ctx.lineTo(-78 * s, -108 * s);
    ctx.lineTo(-34 * s, -76 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(58 * s, -58 * s);
    ctx.lineTo(78 * s, -108 * s);
    ctx.lineTo(34 * s, -76 * s);
    ctx.closePath();
    ctx.fill();
  } else if (def.horn === 'nub') {
    ctx.beginPath();
    ctx.arc(-52 * s, -72 * s, 14 * s, 0, Math.PI * 2);
    ctx.arc(52 * s, -72 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.horn === 'rock') {
    ctx.beginPath();
    ctx.moveTo(-70 * s, -40 * s);
    ctx.lineTo(-96 * s, -78 * s);
    ctx.lineTo(-46 * s, -70 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(70 * s, -40 * s);
    ctx.lineTo(96 * s, -78 * s);
    ctx.lineTo(46 * s, -70 * s);
    ctx.closePath();
    ctx.fill();
  } else if (def.horn === 'wing') {
    ctx.fillStyle = '#3d4a86';
    ctx.beginPath();
    ctx.moveTo(-88 * s, -10 * s);
    ctx.quadraticCurveTo(-150 * s, -70 * s, -128 * s, 10 * s);
    ctx.quadraticCurveTo(-110 * s, -20 * s, -88 * s, 30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(88 * s, -10 * s);
    ctx.quadraticCurveTo(150 * s, -70 * s, 128 * s, 10 * s);
    ctx.quadraticCurveTo(110 * s, -20 * s, 88 * s, 30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.body;
  } else if (def.horn === 'leaf') {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.ellipse(0, -92 * s, 12 * s, 26 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.body;
  } else if (def.horn === 'bolt') {
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.moveTo(8 * s, -128 * s);
    ctx.lineTo(-12 * s, -92 * s);
    ctx.lineTo(2 * s, -92 * s);
    ctx.lineTo(-8 * s, -62 * s);
    ctx.lineTo(16 * s, -96 * s);
    ctx.lineTo(2 * s, -96 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.body;
  } else if (def.horn === 'crown') {
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.moveTo(-52 * s, -72 * s);
    ctx.lineTo(-52 * s, -104 * s);
    ctx.lineTo(-26 * s, -82 * s);
    ctx.lineTo(0, -112 * s);
    ctx.lineTo(26 * s, -82 * s);
    ctx.lineTo(52 * s, -104 * s);
    ctx.lineTo(52 * s, -72 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.body;
  }

  // Arms.
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.ellipse(-98 * s, 6 * s, 16 * s, 34 * s, 0.5, 0, Math.PI * 2);
  ctx.ellipse(98 * s, 6 * s, 16 * s, 34 * s, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Body and belly.
  ctx.beginPath();
  ctx.ellipse(0, 0, 98 * s, 86 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.belly;
  ctx.beginPath();
  ctx.ellipse(0, 28 * s, 58 * s, 46 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Feet.
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.ellipse(-44 * s, 82 * s, 26 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(44 * s, 82 * s, 26 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes, with angry brows.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * 36 * s, -22 * s, 17 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1428';
    ctx.beginPath();
    ctx.arc(side * 36 * s + side * 4 * s, -20 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1428';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(side * 52 * s, -48 * s);
    ctx.lineTo(side * 20 * s, -38 * s);
    ctx.stroke();
  }

  // Mouth with teeth.
  ctx.fillStyle = '#2a1420';
  ctx.beginPath();
  ctx.ellipse(0, 22 * s, 34 * s, 16 * s, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const dx of [-20, 0, 20]) {
    ctx.beginPath();
    ctx.moveTo((dx - 7) * s, 22 * s);
    ctx.lineTo(dx * s, 34 * s);
    ctx.lineTo((dx + 7) * s, 22 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Hit flash: a white wash that fades as flash falls to zero.
  if (flash > 0) {
    ctx.globalAlpha = flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 98 * s, 86 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - FIELD.width * scale) / 2,
      (canvas.height - FIELD.height * scale) / 2);
  }

  function backdrop(t) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint floating runes: slow drifting dots that give the dark room depth.
    ctx.fillStyle = '#2a2140';
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173 + t * 6) % FIELD.width;
      const y = (i * 97) % FIELD.height;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function topBar(state, best) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 58);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 58);
    ctx.lineTo(FIELD.width, 58);
    ctx.stroke();
    text(ctx, `ROUND ${state.round}/${10}`, 24, 30, 22, PALETTE.text, 'bold', 'left');
    text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 210, 30, 22, PALETTE.text, 'bold', 'left');
    text(ctx, `COINS ${state.coins}`, 420, 30, 22, PALETTE.coin, 'bold', 'left');
    if (state.combo >= 2) {
      text(ctx, `COMBO x${comboMultiplier(state.combo).toFixed(2)}`, 640, 30, 24, PALETTE.gold);
    }
    text(ctx, `BEST ${best.toLocaleString('en-US')}`, 1060, 30, 20, PALETTE.muted, 'bold', 'right');
    text(ctx, 'HP', 1090, 30, 20, PALETTE.text, 'bold', 'left');
    const frac = state.playerHp / state.playerMaxHp;
    bar(ctx, 1130, 18, 120, 22, frac, frac > 0.35 ? PALETTE.hpGood : PALETTE.hpLow, '#332a4d');
    text(ctx, `${state.playerHp}`, 1190, 30, 14, '#ffffff');
  }

  function monsterPanel(state, t) {
    const m = state.monster;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    text(ctx, (m.boss ? 'BOSS — ' : '') + m.name.toUpperCase(), 640, 92, 30,
      m.boss ? '#ff8fa3' : PALETTE.text);
    bar(ctx, 430, 112, 420, 20, m.hp / m.maxHp, PALETTE.monsterHp, '#332a4d');
    text(ctx, `${Math.max(0, Math.ceil(m.hp))} / ${m.maxHp}`, 640, 126, 15, PALETTE.muted);
    drawMonster(ctx, m, MONSTER_POS.x + shakeX, MONSTER_POS.y, t, state.flash);
    // Countdown: a draining bar and the seconds left, red and pulsing under 5.
    const frac = Math.max(0, m.countdown / m.maxCountdown);
    const urgent = m.countdown <= 5;
    const pulse = urgent ? 0.7 + 0.3 * Math.sin(t * 8) : 1;
    ctx.globalAlpha = pulse;
    bar(ctx, 490, 392, 300, 16, frac, urgent ? '#e5534b' : PALETTE.timer, '#332a4d');
    ctx.globalAlpha = 1;
    text(ctx, `ATTACKS IN ${Math.max(0, m.countdown).toFixed(1)}s`, 640, 424, 22,
      urgent ? '#ff7a6b' : PALETTE.timer);
  }

  function wordLine(state) {
    const word = currentWord(state);
    const damage = currentDamage(state);
    if (word.length > 0) {
      text(ctx, word.split('').join(' '), WORD_LINE.x, WORD_LINE.y, 52, PALETTE.text);
      if (damage > 0) {
        text(ctx, `${damage} DAMAGE — press ENTER to cast`, WORD_LINE.x, WORD_LINE.y + 42, 20, PALETTE.wordGood);
      } else if (word.length >= 3) {
        text(ctx, 'not a word — try another spelling', WORD_LINE.x, WORD_LINE.y + 42, 20, PALETTE.wordBad);
      } else {
        text(ctx, 'keep spelling — words are 3 letters or more', WORD_LINE.x, WORD_LINE.y + 42, 18, PALETTE.muted);
      }
    } else {
      text(ctx, 'Spell a word from your rack to attack!', WORD_LINE.x, WORD_LINE.y, 26, PALETTE.muted);
    }
    if (state.message && state.messageTime < 3) {
      const alpha = state.messageTime > 2.4 ? Math.max(0, (3 - state.messageTime) / 0.6) : 1;
      ctx.globalAlpha = alpha;
      text(ctx, state.message, 640, 458, 22,
        state.messageKind === 'bad' ? PALETTE.wordBad : PALETTE.wordGood);
      ctx.globalAlpha = 1;
    }
  }

  function rack(state) {
    for (let i = 0; i < state.rack.length; i += 1) {
      const tile = state.rack[i];
      const x = RACK.x + i * (RACK.tile + RACK.gap);
      const y = tile.used ? RACK.y - 10 : RACK.y;
      ctx.fillStyle = tile.used ? '#4a3410' : PALETTE.tile;
      roundRect(ctx, x, y, RACK.tile, RACK.tile, 10);
      ctx.fill();
      ctx.strokeStyle = tile.used ? PALETTE.tileHot : PALETTE.tileEdge;
      ctx.lineWidth = tile.used ? 3 : 2;
      ctx.stroke();
      text(ctx, tile.letter, x + RACK.tile / 2, y + RACK.tile / 2 - 4, 40,
        tile.used ? PALETTE.tileHot : PALETTE.text);
      text(ctx, String(letterValueOf(tile.letter)), x + RACK.tile - 12, y + RACK.tile - 12, 14, PALETTE.muted);
    }
    text(ctx, 'Click tiles or type letters  •  ENTER casts  •  BACKSPACE undoes  •  ESC clears',
      640, 700, 16, PALETTE.muted);
  }

  function letterValueOf(letter) {
    // Small helper kept beside the rack: the value printed on each tile's corner.
    const values = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10 };
    return values[letter] ?? 1;
  }

  function floatersAndParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      const rise = f.age * 60;
      ctx.globalAlpha = Math.max(0, 1 - f.age / f.life);
      text(ctx, f.text, f.x, f.y - rise, f.size, f.color);
    }
    ctx.globalAlpha = 1;
  }

  function howToPanel() {
    const x = 220;
    const y = 236;
    const w = 840;
    const h = 330;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', 640, y + 32, 26, PALETTE.gold);
    const lines = [
      ['THE TWIST — ', 'Your words ARE your sword. Longer words hit harder,'],
      ['', 'and rare letters (Q, Z, X, J, K) deal bonus damage.'],
      ['', 'Chain valid words in a row to raise your combo multiplier.'],
      ['SPELL — ', 'Click tiles or type letters. ENTER casts the word,'],
      ['', 'BACKSPACE undoes a letter, ESC clears the word.'],
      ['SURVIVE — ', 'The monster attacks when its countdown ends: it hurts'],
      ['', 'you and scatters your rack. Kill it first to earn coins.'],
      ['WIN — ', 'Clear all 10 rounds. Bosses wait on rounds 5 and 10.'],
      ['', 'Spend coins between rounds: reroll your rack or heal.'],
    ];
    let ly = y + 66;
    for (const [head, body] of lines) {
      if (head) text(ctx, head + body, 640, ly, 19, PALETTE.text, 'bold');
      else text(ctx, body, 640, ly, 19, PALETTE.muted, 'normal');
      ly += 26;
    }
  }

  function drawTitle(state, best) {
    text(ctx, 'SPELLBLADE', 640, 120, 92, PALETTE.gold);
    text(ctx, 'Spell words. Slay monsters. Mind the countdown.', 640, 178, 26, PALETTE.text);
    text(ctx, 'A word-battler: every word you spell is an attack.', 640, 210, 18, PALETTE.muted);
    howToPanel();
    drawButton(ctx, BUTTONS.start, 'START THE HUNT', 'SPACE or click');
    if (best > 0) text(ctx, `Best score: ${best.toLocaleString('en-US')}`, 640, 692, 18, PALETTE.muted);
  }

  function drawShop(state) {
    const next = state.round + 1;
    text(ctx, 'ROUND CLEARED!', 640, 130, 56, PALETTE.gold);
    text(ctx, state.message || `${state.monster.name} is slain.`, 640, 180, 22, PALETTE.wordGood);
    text(ctx, `Coins: ${state.coins}   •   HP ${state.playerHp}/${state.playerMaxHp}   •   Score ${state.score.toLocaleString('en-US')}`,
      640, 220, 20, PALETTE.text);
    text(ctx, `Next: Round ${next} — face a fresh monster. Spend coins first, or march on.`,
      640, 256, 19, PALETTE.muted);
    const rerollOk = state.coins >= 3;
    const healOk = state.coins >= 5 && state.playerHp < state.playerMaxHp;
    drawButton(ctx, BUTTONS.reroll, 'REROLL RACK', '3 coins — fresh letters', rerollOk);
    drawButton(ctx, BUTTONS.heal, 'HEAL +30 HP', '5 coins — patch yourself up', healOk);
    drawButton(ctx, BUTTONS.next, 'NEXT ROUND', 'ENTER or click');
  }

  function drawOver(state, best) {
    const stats = runStats(state);
    text(ctx, 'GAME OVER', 640, 130, 64, '#ff7a6b');
    text(ctx, 'The monster got the last word.', 640, 184, 22, PALETTE.muted);
    text(ctx, `SCORE  ${stats.score.toLocaleString('en-US')}`, 640, 260, 34, PALETTE.text);
    text(ctx, `Best  ${Math.max(best, stats.score).toLocaleString('en-US')}`, 640, 306, 20, PALETTE.muted);
    text(ctx, `Reached round ${stats.round}  •  ${stats.wordsCast} words cast  •  ${stats.wordsMissed} misses  •  best combo x${comboMultiplier(stats.bestCombo).toFixed(2)}`,
      640, 352, 20, PALETTE.text);
    text(ctx, 'Tip: long words with rare letters (Q, Z, X) hit hardest — and keep the combo alive.',
      640, 392, 18, PALETTE.muted);
    drawButton(ctx, BUTTONS.restart, 'PLAY AGAIN', 'R or click');
  }

  function drawVictory(state, best) {
    const stats = runStats(state);
    text(ctx, 'VICTORY!', 640, 130, 72, PALETTE.gold);
    text(ctx, 'The Dragon Lord is slain. All 10 rounds cleared!', 640, 190, 24, PALETTE.text);
    text(ctx, `FINAL SCORE  ${stats.score.toLocaleString('en-US')}`, 640, 264, 36, PALETTE.gold);
    text(ctx, `Best  ${Math.max(best, stats.score).toLocaleString('en-US')}`, 640, 312, 20, PALETTE.muted);
    text(ctx, `${stats.wordsCast} words cast  •  ${stats.wordsMissed} misses  •  best combo x${comboMultiplier(stats.bestCombo).toFixed(2)}  •  ${stats.coins} coins left`,
      640, 356, 20, PALETTE.text);
    text(ctx, 'You spelled your way through every monster. The blade rests — for now.',
      640, 396, 18, PALETTE.muted);
    drawButton(ctx, BUTTONS.restart, 'PLAY AGAIN', 'R or click');
  }

  function draw(state, screen, best) {
    fit();
    const t = state.time;
    backdrop(t);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN_SHOP) {
      topBar(state, best);
      drawShop(state);
      return;
    }
    if (screen === SCREEN_OVER) {
      topBar(state, best);
      drawOver(state, best);
      return;
    }
    if (screen === SCREEN_VICTORY) {
      topBar(state, best);
      drawVictory(state, best);
      return;
    }
    topBar(state, best);
    monsterPanel(state, t);
    wordLine(state);
    rack(state);
    floatersAndParticles(state);
  }

  /** A centred banner over whatever is drawn (self-test result, shot notes). */
  function drawBanner(lines, color) {
    const w = 760;
    const h = 40 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(20, 16, 31, 0.92)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();
    lines.forEach((line, i) => {
      text(ctx, line, FIELD.width / 2, y + 34 + i * 30, 22, color);
    });
  }

  return { draw, drawBanner, canvas };
}

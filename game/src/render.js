// Everything the player sees, painted on one canvas: the title screen with the rules and
// the twist, the board in play with its feedback, and the end of a round. The playfield is
// a fixed 1280x720 logical area scaled to the window.
import { FIELD, FONT, GRID, HINT_COST, PALETTE, WORD_MIN } from './config.js';
import { cellCol, cellRow } from './grid.js';
import { currentPreview, currentWord, levelTarget, linkLetter } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { x: 648, y: 168, w: 536, h: 500 };
const BUTTONS = {
  submit: { x: 648, y: 388, w: 170, h: 52 },
  clear: { x: 834, y: 388, w: 160, h: 52 },
  hint: { x: 1010, y: 388, w: 174, h: 52 },
};
const SHUFFLE = { x: 648, y: 452, w: 536, h: 30 };

export function buttonAt(x, y) {
  for (const [name, b] of Object.entries(BUTTONS)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return name;
  }
  if (x >= SHUFFLE.x && x <= SHUFFLE.x + SHUFFLE.w && y >= SHUFFLE.y && y <= SHUFFLE.y + SHUFFLE.h) return 'shuffle';
  return null;
}

export function tileAt(x, y) {
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const tx = GRID.x + col * (GRID.tile + GRID.gap);
      const ty = GRID.y + row * (GRID.tile + GRID.gap);
      if (x >= tx && x <= tx + GRID.tile && y >= ty && y <= ty + GRID.tile) {
        return row * GRID.cols + col;
      }
    }
  }
  return null;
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

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(trial).width > maxWidth && line !== '') {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line !== '') ctx.fillText(line, x, cy);
  return cy;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.round(FIELD.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(FIELD.height * scale * (window.devicePixelRatio || 1));
    canvas.style.width = `${Math.round(FIELD.width * scale)}px`;
    canvas.style.height = `${Math.round(FIELD.height * scale)}px`;
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawBackdrop() {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, FIELD.width, 118);
  }

  function drawTopBar(state, best) {
    text(ctx, 'LETTERLINK', 48, 52, 34, PALETTE.gold, 'left', 800);
    text(ctx, 'the word-chain grid game', 268, 52, 19, PALETTE.muted, 'left', 500);
    text(ctx, `SCORE  ${state.score}`, 560, 52, 26, PALETTE.text, 'left', 800);
    text(ctx, `TARGET  ${levelTarget(state)}`, 800, 52, 22, state.score >= levelTarget(state) ? PALETTE.good : PALETTE.muted, 'left', 700);
    text(ctx, `LEVEL ${state.level}`, 1010, 52, 22, PALETTE.accent, 'left', 700);
    text(ctx, `BEST ${Math.max(best, state.score)}`, 1140, 52, 22, PALETTE.muted, 'left', 700);
    // Timer bar.
    const total = 90;
    const frac = Math.max(0, state.timeLeft / total);
    ctx.fillStyle = '#10131a';
    roundRect(ctx, 48, 78, 1184, 18, 9);
    ctx.fill();
    ctx.fillStyle = state.timeLeft < 15 ? PALETTE.bad : PALETTE.accent;
    if (frac > 0) {
      roundRect(ctx, 48, 78, 1184 * frac, 18, 9);
      ctx.fill();
    }
    text(ctx, `${Math.ceil(state.timeLeft)}s`, 1232, 94, 18, PALETTE.text, 'right', 700);
    if (state.chain > 1) {
      text(ctx, `CHAIN x${state.chain}`, 48, 140, 24, PALETTE.chain, 'left', 800);
    }
    // Feedback line under the top bar, centred over the board's right half.
    if (state.feedback !== 'none' && state.feedbackText !== '') {
      const color = state.feedback === 'good' ? PALETTE.good : PALETTE.bad;
      text(ctx, state.feedbackText, 900, 140, 20, color, 'center', 700);
    }
  }

  function drawTile(state, index, shakeX) {
    const col = cellCol(index);
    const row = cellRow(index);
    const x = GRID.x + col * (GRID.tile + GRID.gap) + shakeX;
    const y = GRID.y + row * (GRID.tile + GRID.gap);
    const letter = state.cells[index];
    const selectedAt = state.path.indexOf(index);
    const isLink = linkLetter(state) !== null && letter === linkLetter(state) && state.path.length === 0;
    const inHint = state.hintPath !== null && state.hintPath.includes(index);
    ctx.fillStyle = selectedAt >= 0 ? PALETTE.tilePick : inHint ? '#3a2f4d' : PALETTE.tile;
    roundRect(ctx, x, y, GRID.tile, GRID.tile, 14);
    ctx.fill();
    ctx.lineWidth = selectedAt >= 0 ? 4 : isLink ? 3 : 2;
    ctx.strokeStyle = selectedAt >= 0 ? PALETTE.tilePickEdge : isLink ? PALETTE.linkEdge : inHint ? PALETTE.chain : PALETTE.tileEdge;
    ctx.stroke();
    text(ctx, letter, x + GRID.tile / 2, y + GRID.tile / 2 + 22, 52, selectedAt >= 0 ? '#241d05' : PALETTE.text, 'center', 800);
    if (selectedAt >= 0) {
      text(ctx, String(selectedAt + 1), x + GRID.tile - 14, y + 24, 16, '#7a5b00', 'right', 700);
    }
  }

  function drawBoard(state) {
    const shaking = state.elapsed < state.shakeUntil;
    const shakeX = shaking ? Math.sin(state.elapsed * 55) * 7 : 0;
    // Selection path lines, drawn under the tiles.
    if (state.path.length > 1) {
      ctx.strokeStyle = PALETTE.tilePick;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      state.path.forEach((index, i) => {
        const px = GRID.x + cellCol(index) * (GRID.tile + GRID.gap) + GRID.tile / 2 + shakeX;
        const py = GRID.y + cellRow(index) * (GRID.tile + GRID.gap) + GRID.tile / 2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    for (let i = 0; i < state.cells.length; i += 1) drawTile(state, i, shakeX);
    // Floating score popups.
    for (const f of state.floats) {
      const age = state.elapsed - f.born;
      const alpha = Math.max(0, 1 - age / f.life);
      ctx.globalAlpha = alpha;
      text(ctx, f.text, f.x, f.y - age * 46, 30, f.color, 'center', 800);
      ctx.globalAlpha = 1;
    }
    if (state.elapsed < state.levelFlashUntil) {
      text(ctx, `LEVEL ${state.level}!`, GRID.x + 250, GRID.y - 16, 34, PALETTE.good, 'center', 800);
    }
  }

  function drawSidePanel(state) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const link = linkLetter(state);
    text(ctx, link === null ? 'FIRST WORD — any letters' : `CHAIN: next word starts with`, PANEL.x + 24, PANEL.y + 38, 18, PALETTE.muted, 'left', 700);
    if (link !== null) {
      ctx.fillStyle = PALETTE.link;
      roundRect(ctx, PANEL.x + 24, PANEL.y + 52, 44, 44, 10);
      ctx.fill();
      text(ctx, link, PANEL.x + 46, PANEL.y + 86, 30, '#241505', 'center', 800);
      text(ctx, 'is your link letter — it glows on the board.', PANEL.x + 82, PANEL.y + 82, 17, PALETTE.text, 'left', 500);
    }
    const word = currentWord(state);
    const preview = currentPreview(state);
    text(ctx, 'YOUR WORD', PANEL.x + 24, PANEL.y + 138, 16, PALETTE.muted, 'left', 700);
    text(ctx, word === '' ? '—' : word, PANEL.x + 24, PANEL.y + 178, 40, word === '' ? PALETTE.dim : PALETTE.text, 'left', 800);
    const previewText = word.length < WORD_MIN ? `${word.length}/${WORD_MIN} letters` : preview > 0 ? `worth ${preview} pts — press Enter` : 'not a word — try another path';
    text(ctx, previewText, PANEL.x + 24, PANEL.y + 206, 17, preview > 0 ? PALETTE.good : PALETTE.muted, 'left', 500);
    // Buttons.
    const buttons = [
      ['submit', 'SUBMIT ↵', PALETTE.good, '#0d2b16'],
      ['clear', 'CLEAR', PALETTE.panelEdge, PALETTE.text],
      ['hint', `HINT −${HINT_COST}`, PALETTE.chain, '#241a33'],
    ];
    for (const [name, label, bg, fg] of buttons) {
      const b = BUTTONS[name];
      ctx.fillStyle = bg;
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fill();
      text(ctx, label, b.x + b.w / 2, b.y + 34, 19, fg, 'center', 800);
    }
    // Reshuffle strip: a fresh board when no word can continue the chain.
    ctx.fillStyle = '#1b2233';
    roundRect(ctx, SHUFFLE.x, SHUFFLE.y, SHUFFLE.w, SHUFFLE.h, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, 'Stuck?  ↻ Reshuffle the board  (S) — resets the chain', SHUFFLE.x + SHUFFLE.w / 2, SHUFFLE.y + 21, 16, PALETTE.muted, 'center', 600);
    // Words found so far.
    text(ctx, `WORDS FOUND  (${state.words.length})`, PANEL.x + 24, PANEL.y + 340, 16, PALETTE.muted, 'left', 700);
    const recent = state.words.slice(-6);
    recent.forEach((w, i) => {
      text(ctx, w, PANEL.x + 24 + (i % 3) * 172, PANEL.y + 370 + Math.floor(i / 3) * 30, 19, PALETTE.text, 'left', 600);
    });
    if (state.words.length === 0) text(ctx, 'Spell your first word on the grid.', PANEL.x + 24, PANEL.y + 370, 17, PALETTE.dim, 'left', 500);
    // Level progress.
    const target = levelTarget(state);
    const frac = Math.min(1, state.score / target);
    text(ctx, `LEVEL ${state.level} PROGRESS`, PANEL.x + 24, PANEL.y + 424, 16, PALETTE.muted, 'left', 700);
    ctx.fillStyle = '#10131a';
    roundRect(ctx, PANEL.x + 24, PANEL.y + 434, PANEL.w - 48, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    if (frac > 0) {
      roundRect(ctx, PANEL.x + 24, PANEL.y + 434, (PANEL.w - 48) * frac, 12, 6);
      ctx.fill();
    }
    text(ctx, `${state.score} / ${target} pts to level ${state.level + 1}`, PANEL.x + 24, PANEL.y + 470, 15, PALETTE.muted, 'left', 500);
  }

  function drawTitle(state, best) {
    drawBackdrop();
    text(ctx, 'LETTERLINK', FIELD.width / 2, 128, 84, PALETTE.gold, 'center', 800);
    text(ctx, 'the word-chain grid game', FIELD.width / 2, 172, 26, PALETTE.muted, 'center', 500);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 240, 210, 800, 300, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, 'HOW TO PLAY', 280, 252, 22, PALETTE.accent, 'left', 800);
    const lines = [
      'Drag across touching tiles (or type) to spell a word of 3+ letters.',
      'Valid words burst their tiles — fresh letters drop in from above.',
      'THE TWIST: every word after the first must START with the last',
      'letter of the previous word. Keep the chain alive and the',
      'multiplier grows: x1, x1.5, x2 … up to x4. Break it and it resets.',
      'No word twice in a round. Stuck? Reshuffle (S) for a fresh board.',
      '90 seconds a round. Reach the target to level up and earn +20s.',
    ];
    lines.forEach((line, i) => {
      const accent = line.startsWith('THE TWIST');
      text(ctx, line, 280, 292 + i * 32, 20, accent ? PALETTE.link : PALETTE.text, 'left', accent ? 800 : 500);
    });
    text(ctx, 'Click or press SPACE to play  •  Enter submits  •  H costs 15 pts for a hint', FIELD.width / 2, 556, 20, PALETTE.muted, 'center', 600);
    if (best > 0) text(ctx, `Best score: ${best}`, FIELD.width / 2, 596, 22, PALETTE.gold, 'center', 700);
    // A decorative row of tiles spelling the twist, under the panel.
    const sample = ['L', 'I', 'N', 'K'];
    sample.forEach((letter, i) => {
      const x = FIELD.width / 2 - 2 * 84 + i * 84;
      const y = 622;
      ctx.fillStyle = i === 0 ? PALETTE.link : PALETTE.tile;
      roundRect(ctx, x, y, 72, 72, 12);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = i === 0 ? PALETTE.linkEdge : PALETTE.tileEdge;
      ctx.stroke();
      text(ctx, letter, x + 36, y + 50, 40, i === 0 ? '#241505' : PALETTE.text, 'center', 800);
    });
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(ctx, 'PAUSED', FIELD.width / 2, 340, 64, PALETTE.text, 'center', 800);
    text(ctx, 'Press P or click to keep playing', FIELD.width / 2, 392, 22, PALETTE.muted, 'center', 500);
  }

  function drawOver(state, best) {
    drawBackdrop();
    drawTopBar(state, best);
    drawBoard(state);
    drawSidePanel(state);
    ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 340, 150, 600, 420, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const won = state.score >= levelTarget(state) || state.cleared;
    text(ctx, won ? 'TARGET CLEARED!' : "TIME'S UP!", FIELD.width / 2, 224, 52, won ? PALETTE.good : PALETTE.gold, 'center', 800);
    text(ctx, `Score  ${state.score}    •    Best  ${Math.max(best, state.score)}`, FIELD.width / 2, 282, 26, PALETTE.text, 'center', 700);
    text(ctx, `Level reached: ${state.level}      Words found: ${state.words.length}`, FIELD.width / 2, 330, 22, PALETTE.muted, 'center', 600);
    text(ctx, `Longest word: ${state.longest === '' ? '—' : state.longest}      Best chain: x${state.bestChain}`, FIELD.width / 2, 366, 22, PALETTE.muted, 'center', 600);
    if (state.words.length > 0) {
      const shown = state.words.slice(-8).join('  •  ');
      wrapText(ctx, shown, 400, 420, 480, 19, PALETTE.text, 26);
    }
    text(ctx, 'Press R or click to play again', FIELD.width / 2, 522, 22, PALETTE.accent, 'center', 700);
  }

  function draw(state, screen, best) {
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    if (screen === SCREEN_OVER) {
      drawOver(state, best);
      return;
    }
    drawBackdrop();
    drawTopBar(state, best);
    drawBoard(state);
    drawSidePanel(state);
    text(ctx, 'Drag across touching tiles, or type the letters. Enter submits, Backspace undoes, Esc clears.', GRID.x, 700, 16, PALETTE.dim, 'left', 500);
    if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, fit };
}

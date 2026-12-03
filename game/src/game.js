// The game itself: one round of LETTERLINK. The player spells words on a 5x5 letter grid;
// every word after the first must start with the last letter of the previous word — the
// link letter. Valid words burst their tiles, fresh letters drop in, and the chain
// multiplier grows with each word in a row. A round lasts 90 seconds; reaching the level
// target adds bonus time and raises the bar.
import {
  GRID, LEVEL_BONUS_SECONDS, LEVEL_TARGETS, ROUND_SECONDS, WORD_MIN, HINT_COST,
} from './config.js';
import { areAdjacent, createGrid, findWordPath, pathWord, refillGrid } from './grid.js';
import { isWord, previewScore } from './words.js';

export const FEEDBACK = {
  NONE: 'none',
  GOOD: 'good',
  BAD: 'bad',
  LINK: 'link',
  SHORT: 'short',
};

/** A fresh round, ready to play. */
export function createGame(random) {
  return {
    random,
    cells: createGrid(random),
    score: 0,
    level: 1,
    chain: 0,
    bestChain: 0,
    /** True while the next word may start with any letter (round start, after a reshuffle). */
    freeStart: true,
    timeLeft: ROUND_SECONDS,
    over: false,
    cleared: false,
    path: [],
    words: [],
    longest: '',
    feedback: FEEDBACK.NONE,
    feedbackText: '',
    feedbackUntil: 0,
    elapsed: 0,
    hintPath: null,
    hintUntil: 0,
    floats: [],
    shakeUntil: 0,
    levelFlashUntil: 0,
  };
}

/** The letter the next word must start with, or null when any letter may start it. */
export function linkLetter(state) {
  if (state.freeStart || state.words.length === 0) return null;
  const last = state.words[state.words.length - 1];
  return last[last.length - 1];
}

/** The score target for the current level. */
export function levelTarget(state) {
  return LEVEL_TARGETS[Math.min(state.level - 1, LEVEL_TARGETS.length - 1)];
}

/** The word the player has selected so far. */
export function currentWord(state) {
  return pathWord(state.cells, state.path);
}

/** Points the current selection would earn if submitted now. */
export function currentPreview(state) {
  const word = currentWord(state);
  if (word.length < WORD_MIN || !isWord(word)) return 0;
  return previewScore(word, state.chain + 1);
}

/** Add a cell to the selection: it must touch the last selected cell and not repeat. */
export function selectCell(state, index) {
  if (state.over) return false;
  if (state.path.length > 0) {
    const last = state.path[state.path.length - 1];
    if (index === last) {
      state.path.pop();
      return true;
    }
    if (state.path.includes(index)) return false;
    if (!areAdjacent(last, index)) return false;
  }
  state.path.push(index);
  return true;
}

/** Type a letter: pick an adjacent tile carrying it (the first word may start anywhere). */
export function typeLetter(state, letter) {
  if (state.over) return false;
  const upper = letter.toUpperCase();
  if (state.path.length === 0) {
    const link = linkLetter(state);
    const candidates = [];
    state.cells.forEach((cell, index) => {
      if (cell === upper && (link === null || cell === link)) candidates.push(index);
    });
    if (candidates.length === 0) return false;
    return selectCell(state, candidates[Math.floor(state.random() * candidates.length)]);
  }
  const last = state.path[state.path.length - 1];
  const col = last % GRID.cols;
  const row = Math.floor(last / GRID.cols);
  const candidates = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dc === 0 && dr === 0) continue;
      const c = col + dc;
      const r = row + dr;
      if (c < 0 || c >= GRID.cols || r < 0 || r >= GRID.rows) continue;
      const index = r * GRID.cols + c;
      if (!state.path.includes(index) && state.cells[index] === upper) candidates.push(index);
    }
  }
  if (candidates.length === 0) return false;
  return selectCell(state, candidates[Math.floor(state.random() * candidates.length)]);
}

export function clearSelection(state) {
  state.path = [];
  state.feedback = FEEDBACK.NONE;
  state.feedbackText = '';
}

/** Show a feedback message for a few seconds. */
function flash(state, kind, text, seconds = 2.2) {
  state.feedback = kind;
  state.feedbackText = text;
  state.feedbackUntil = state.elapsed + seconds;
}

function addFloat(state, text, x, y, color) {
  state.floats.push({ text, x, y, color, born: state.elapsed, life: 1.1 });
}

/** Submit the current selection as a word. Returns true when it scored. */
export function submitWord(state) {
  if (state.over || state.path.length === 0) return false;
  const word = currentWord(state);
  const link = linkLetter(state);
  if (word.length < WORD_MIN) {
    flash(state, FEEDBACK.SHORT, `Too short — words need at least ${WORD_MIN} letters.`);
    state.shakeUntil = state.elapsed + 0.35;
    state.chain = 0;
    state.path = [];
    return false;
  }
  if (link !== null && word[0] !== link) {
    flash(state, FEEDBACK.LINK, `The chain starts with ${link} — your word must begin there.`);
    state.shakeUntil = state.elapsed + 0.35;
    state.chain = 0;
    state.path = [];
    return false;
  }
  if (!isWord(word)) {
    flash(state, FEEDBACK.BAD, `"${word}" is not in the word list. Chain broken.`);
    state.shakeUntil = state.elapsed + 0.35;
    state.chain = 0;
    state.path = [];
    return false;
  }
  if (state.words.includes(word)) {
    flash(state, FEEDBACK.BAD, `"${word}" was already used — find a fresh word. Chain broken.`);
    state.shakeUntil = state.elapsed + 0.35;
    state.chain = 0;
    state.path = [];
    return false;
  }
  const points = previewScore(word, state.chain + 1);
  const used = [...state.path];
  state.chain += 1;
  state.freeStart = false;
  state.bestChain = Math.max(state.bestChain, state.chain);
  state.score += points;
  state.words.push(word);
  if (word.length > state.longest.length) state.longest = word;
  const mid = used[Math.floor(used.length / 2)];
  addFloat(state, `+${points}`, GRID.x + (mid % GRID.cols) * (GRID.tile + GRID.gap) + GRID.tile / 2,
    GRID.y + Math.floor(mid / GRID.cols) * (GRID.tile + GRID.gap), '#5fd68a');
  flash(state, FEEDBACK.GOOD, state.chain > 1 ? `${word} — chain x${state.chain}! +${points}` : `${word} +${points}`);
  state.cells = refillGrid(state.cells, used, state.random, word[word.length - 1]);
  state.path = [];
  state.hintPath = null;
  if (state.score >= levelTarget(state) && state.level < LEVEL_TARGETS.length) {
    state.level += 1;
    state.timeLeft += LEVEL_BONUS_SECONDS;
    state.levelFlashUntil = state.elapsed + 1.6;
    flash(state, FEEDBACK.GOOD, `Level ${state.level}! +${LEVEL_BONUS_SECONDS}s — target now ${levelTarget(state)}.`, 2.6);
  } else if (state.score >= levelTarget(state) && state.level >= LEVEL_TARGETS.length) {
    state.cleared = true;
  }
  return true;
}

/** Spend points to highlight one valid word on the board for a few seconds. */
export function useHint(state) {
  if (state.over) return false;
  if (state.score < HINT_COST) {
    flash(state, FEEDBACK.SHORT, `A hint costs ${HINT_COST} points — you have ${state.score}.`);
    return false;
  }
  const path = findWordPath(state.cells, state.random, linkLetter(state), new Set(state.words));
  if (!path) {
    flash(state, FEEDBACK.BAD, 'No word found on this board — try another look.');
    return false;
  }
  state.score -= HINT_COST;
  state.hintPath = path;
  state.hintUntil = state.elapsed + 4;
  flash(state, FEEDBACK.GOOD, `Hint: ${pathWord(state.cells, path)} (-${HINT_COST} pts)`, 3.5);
  return true;
}

/**
 * Deal a fresh board when the player is stuck: no word on the board can continue the
 * chain. It costs the chain (back to x1) but keeps the score and the clock.
 */
export function reshuffle(state) {
  if (state.over) return false;
  state.cells = createGrid(state.random);
  state.path = [];
  state.hintPath = null;
  state.chain = 0;
  state.freeStart = true;
  flash(state, FEEDBACK.GOOD, 'Board reshuffled — fresh letters, chain reset.', 2.6);
  return true;
}

/** Advance the clock and the little animations; ends the round when time runs out. */
export function tick(state, dt) {
  state.elapsed += dt;
  if (!state.over) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.over = true;
      state.path = [];
      state.hintPath = null;
    }
  }
  state.floats = state.floats.filter((f) => state.elapsed - f.born < f.life);
  if (state.feedback !== FEEDBACK.NONE && state.elapsed > state.feedbackUntil) {
    state.feedback = FEEDBACK.NONE;
    state.feedbackText = '';
  }
  if (state.hintPath !== null && state.elapsed > state.hintUntil) state.hintPath = null;
}

/** Start a fresh round on the same random stream. */
export function resetGame(state) {
  const fresh = createGame(state.random);
  Object.assign(state, fresh);
}

// The letter grid: a 5x5 board of tiles, built so words are always findable. A fresh board
// scatters the letters of a few real dictionary words across it, then fills the rest with
// weighted random letters. After a word is cleared, the tiles above fall and fresh letters
// drop in from the top.
import { GRID, LETTER_WEIGHTS, SEEDED_WORDS } from './config.js';
import { WORDS, isPrefix, isWord } from './words.js';
import { pickWeighted } from './random.js';

export function cellIndex(col, row) {
  return row * GRID.cols + col;
}

export function cellCol(index) {
  return index % GRID.cols;
}

export function cellRow(index) {
  return Math.floor(index / GRID.cols);
}

/** True when two cells touch, including diagonally. */
export function areAdjacent(a, b) {
  const dc = Math.abs(cellCol(a) - cellCol(b));
  const dr = Math.abs(cellRow(a) - cellRow(b));
  return dc <= 1 && dr <= 1 && !(dc === 0 && dr === 0);
}

function shuffle(random, items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** A fresh board: scatter SEEDED_WORDS dictionary words, fill the rest with random letters. */
export function createGrid(random) {
  const cells = new Array(GRID.cols * GRID.rows).fill(null);
  const slots = shuffle(random, [...cells.keys()]);
  const picked = new Set();
  let placed = 0;
  while (placed < SEEDED_WORDS && picked.size < WORDS.length) {
    const word = WORDS[Math.floor(random() * WORDS.length)];
    if (picked.has(word) || word.length > 7) continue;
    picked.add(word);
    placed += 1;
    for (const letter of word) {
      if (slots.length === 0) break;
      cells[slots.pop()] = letter;
    }
  }
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i] === null) cells[i] = pickWeighted(random, LETTER_WEIGHTS);
  }
  return cells;
}

/** The word spelled by a path of cell indexes, in order. */
export function pathWord(cells, path) {
  return path.map((index) => cells[index]).join('');
}

/**
 * Find one valid word on the board (depth-first, adjacency, prefix-pruned). When
 * `startLetter` is given, the word must begin with it — the chain rule. Words in
 * `exclude` (already used this round) are skipped, so the same word cannot be farmed.
 * Returns the path of cell indexes, or null when no word can be found.
 */
export function findWordPath(cells, random, startLetter = null, exclude = null) {
  const starts = shuffle(random, [...cells.keys()]);
  for (const start of starts) {
    if (startLetter !== null && cells[start] !== startLetter) continue;
    const found = searchFrom(cells, start, [start], cells[start], exclude);
    if (found) return found;
  }
  return null;
}

function searchFrom(cells, index, path, text, exclude) {
  if (text.length >= 3 && isWord(text) && !(exclude && exclude.has(text))) return [...path];
  if (text.length >= 7) return null;
  if (!isPrefix(text)) return null;
  const neighbours = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dc === 0 && dr === 0) continue;
      const col = cellCol(index) + dc;
      const row = cellRow(index) + dr;
      if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) continue;
      const next = cellIndex(col, row);
      if (!path.includes(next)) neighbours.push(next);
    }
  }
  for (const next of neighbours) {
    const found = searchFrom(cells, next, [...path, next], text + cells[next], exclude);
    if (found) return found;
  }
  return null;
}

/**
 * Clear the used cells, let the letters above fall, and drop fresh letters in from the top.
 * When `linkLetter` is given, at least two of the fresh letters are that letter, so the
 * chain can always continue.
 */
export function refillGrid(cells, used, random, linkLetter = null) {
  const next = [...cells];
  for (const index of used) next[index] = null;
  for (let col = 0; col < GRID.cols; col += 1) {
    let write = GRID.rows - 1;
    for (let row = GRID.rows - 1; row >= 0; row -= 1) {
      const index = cellIndex(col, row);
      if (next[index] !== null) {
        if (write !== row) {
          next[cellIndex(col, write)] = next[index];
          next[index] = null;
        }
        write -= 1;
      }
    }
    const fresh = [];
    for (let row = write; row >= 0; row -= 1) {
      const letter = pickWeighted(random, LETTER_WEIGHTS);
      next[cellIndex(col, row)] = letter;
      fresh.push(cellIndex(col, row));
    }
    if (linkLetter !== null && fresh.length > 0) {
      const spots = shuffle(random, [...fresh]).slice(0, Math.min(2, fresh.length));
      for (const spot of spots) next[spot] = linkLetter;
    }
  }
  return next;
}

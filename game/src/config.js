// Every tuning number and colour for LETTERLINK in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The letter grid: 5 columns by 5 rows of tiles. */
export const GRID = { cols: 5, rows: 5, x: 96, y: 168, tile: 92, gap: 10 };

/** Seconds in one round, and the score that clears each level (level n needs TARGET[n-1]). */
export const ROUND_SECONDS = 90;
export const LEVEL_TARGETS = [150, 320, 550, 850, 1200];
/** Bonus seconds granted when a level target is reached mid-round. */
export const LEVEL_BONUS_SECONDS = 20;
/** Points a hint costs (it highlights one valid word on the board). */
export const HINT_COST = 15;

/** Minimum letters in a word, and the longest word the grid can hold. */
export const WORD_MIN = 3;

/** Scrabble-style letter points. */
export const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** Length bonus multiplier by word length (index = length, capped at the last entry). */
export const LENGTH_BONUS = [1, 1, 1, 1, 1.5, 2, 2.5, 3];

/** How often each letter shows up when a tile is drawn at random (weights, not percents). */
export const LETTER_WEIGHTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4, M: 2,
  N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1, Y: 2, Z: 1,
};

/** How many dictionary words are scattered onto a fresh grid, so words are always findable. */
export const SEEDED_WORDS = 5;

export const PALETTE = {
  backdrop: '#141821',
  sky: '#1a2030',
  panel: '#232a3a',
  panelEdge: '#39445c',
  text: '#f2f4f8',
  muted: '#9aa5bb',
  dim: '#6b768c',
  tile: '#2b3347',
  tileEdge: '#4a5878',
  tilePick: '#f2c94c',
  tilePickEdge: '#ffd94d',
  link: '#ffb454',
  linkEdge: '#ff9d2e',
  good: '#5fd68a',
  bad: '#e5534b',
  accent: '#4fc3f7',
  gold: '#f2c94c',
  chain: '#c792ea',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterlink.best';

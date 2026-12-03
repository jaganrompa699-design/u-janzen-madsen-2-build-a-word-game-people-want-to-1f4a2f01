// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh board, steered by a simple autopilot that finds a real word on the board and
// submits it, so the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { findWordPath } from './grid.js';
import { linkLetter, reshuffle, resetGame, selectCell, submitWord, tick } from './game.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_WORDS = 6;
const END_WORDS = 9;
const SECONDS_PER_WORD = 2.5;

/** Play one word with the autopilot: find a fresh word, select its tiles, submit it. */
function playOneWord(state) {
  const link = linkLetter(state);
  let path = findWordPath(state.cells, state.random, link, new Set(state.words));
  if (!path) {
    // No word can continue the chain on this board: reshuffle and try once more.
    reshuffle(state);
    path = findWordPath(state.cells, state.random, null, new Set(state.words));
  }
  if (!path) return false;
  for (const index of path) selectCell(state, index);
  return submitWord(state);
}

/** Advance the round by `seconds` in small steps, playing a word every few seconds. */
function autoplay(state, words) {
  let played = 0;
  let sinceWord = 0;
  while (!state.over && played < words) {
    tick(state, 0.25);
    sinceWord += 0.25;
    if (sinceWord >= SECONDS_PER_WORD) {
      sinceWord = 0;
      if (playOneWord(state)) played += 1;
      else break;
    }
  }
}

/**
 * Set `state` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, state) {
  resetGame(state);
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    autoplay(state, PLAY_WORDS);
    return { screen: SCREEN_PLAY, best: state.score };
  }
  autoplay(state, END_WORDS);
  while (!state.over) tick(state, 0.5);
  return { screen: SCREEN_OVER, best: state.score };
}

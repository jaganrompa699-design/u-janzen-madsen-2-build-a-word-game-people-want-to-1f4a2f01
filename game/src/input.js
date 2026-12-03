// Input: mouse drag across tiles (or click tile by tile), keyboard typing, and the action
// keys. Pointer positions are mapped from the canvas back to the 1280x720 logical area.
// A tiny WebAudio blip marks picks and submits; it needs no audio file.
import { FIELD } from './config.js';
import { buttonAt, tileAt } from './render.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_SUBMIT = 8;
export const ACTION_BACKSPACE = 16;
export const ACTION_CLEAR = 32;
export const ACTION_HINT = 64;
export const ACTION_SHUFFLE = 128;

export function createInput(canvas, hooks) {
  let actions = 0;
  let dragging = false;
  let audio = null;

  function beep(freq, seconds = 0.06, type = 'sine', gain = 0.05) {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') void audio.resume();
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.value = gain;
      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + seconds);
    } catch {
      // No audio device: the game plays silent.
    }
  }

  function logical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function pickAt(point) {
    const index = tileAt(point.x, point.y);
    if (index === null) return;
    if (hooks.pick(index)) beep(520 + hooks.pickCount() * 60, 0.05);
  }

  canvas.addEventListener('pointerdown', (event) => {
    const point = logical(event);
    const button = buttonAt(point.x, point.y);
    if (button === 'submit') {
      actions |= ACTION_SUBMIT;
      return;
    }
    if (button === 'clear') {
      actions |= ACTION_CLEAR;
      return;
    }
    if (button === 'hint') {
      actions |= ACTION_HINT;
      return;
    }
    if (button === 'shuffle') {
      actions |= ACTION_SHUFFLE;
      return;
    }
    dragging = true;
    canvas.setPointerCapture(event.pointerId);
    pickAt(point);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    pickAt(logical(event));
  });

  function endDrag(submit) {
    if (!dragging) return;
    dragging = false;
    // A lone tap only selects its tile; a real drag of 3+ letters submits on release.
    if (submit && hooks.pathLength() >= 3) actions |= ACTION_SUBMIT;
  }
  canvas.addEventListener('pointerup', () => endDrag(true));
  canvas.addEventListener('pointercancel', () => endDrag(false));

  canvas.addEventListener('click', () => {
    actions |= ACTION_CONFIRM;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ' || key === 'Enter') {
      event.preventDefault();
      actions |= key === ' ' ? ACTION_CONFIRM : ACTION_SUBMIT;
    } else if (key === 'Escape' || key === 'p' || key === 'P') {
      actions |= key === 'Escape' ? ACTION_CLEAR : ACTION_PAUSE;
    } else if (key === 'Backspace') {
      event.preventDefault();
      actions |= ACTION_BACKSPACE;
    } else if (key === 'r' || key === 'R') {
      actions |= ACTION_RESTART;
    } else if (key === 'h' || key === 'H') {
      actions |= ACTION_HINT;
    } else if (key === 's' || key === 'S') {
      actions |= ACTION_SHUFFLE;
    } else if (/^[a-zA-Z]$/.test(key)) {
      hooks.type(key);
      beep(480, 0.04);
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    good() {
      beep(660, 0.09, 'sine', 0.06);
      setTimeout(() => beep(880, 0.12, 'sine', 0.06), 90);
    },
    bad() {
      beep(180, 0.15, 'sawtooth', 0.04);
    },
  };
}

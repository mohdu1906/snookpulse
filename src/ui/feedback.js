// Toasts and haptics. Installed into `effects` at boot so logic modules can trigger them.

import { ctx, effects } from '../state/store.js';
import { haptic } from '../platform/native.js';

let timer = null;

export function toast(text, bad = false) {
  ctx.ui.toast = { text, bad: !!bad, id: Date.now() };
  clearTimeout(timer);
  timer = setTimeout(() => {
    ctx.ui.toast = null;
    document.getElementById('toast')?.remove();
  }, 2200);
}

export function installEffects() {
  effects.toast = toast;
  effects.haptic = haptic;
}

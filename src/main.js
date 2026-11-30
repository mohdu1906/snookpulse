// SnookPulse entry point.
import './styles/index.css';
import { loadAll } from './state/store.js';
import { installEffects } from './ui/feedback.js';
import { mount, render } from './ui/render.js';
import { bindEvents, handleBack } from './ui/events.js';
import { initNative } from './platform/native.js';

installEffects();
loadAll();

const root = document.getElementById('app');
mount(root);
bindEvents(root);
render();

initNative({ onBack: handleBack });

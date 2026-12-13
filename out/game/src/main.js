// Main game loop - entry point
import { FIELD, STEP, SCREEN, SAVE_KEY, PALETTE } from './config.js';
import { createInput } from './input.js';
import { createWorld, EVENT_CAUGHT } from './world.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_SHOP, SCREEN_LOG, SCREEN_SETTINGS } from './render.js';
import { stageShot, getShotFromURL, getSeedFromURL } from './shots.js';

/** Max frame time to catch up (prevents spiral of death on slow frames) */
const MAX_FRAME = 0.25;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

// Parse URL params for screenshot mode
const shotName = getShotFromURL();
const urlSeed = getSeedFromURL();
const seed = urlSeed ?? Math.floor(Math.random() * 4294967296);

const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(localStorage.getItem('hook-and-line.best') || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem('hook-and-line.best', String(value));
  } catch {}
}

function announce(message) {
  statusEl.textContent = message;
}

function runShot(name) {
  const shotState = stageShot(name, world);
  let painted = 0;
  
  function paint() {
    renderer.draw(shotState.state, name === 'start' ? SCREEN_TITLE : SCREEN_PLAY, shotState.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let menuIndex = 0;
  const menuOptions = {
    [SCREEN_PAUSED]: ['resume', 'shop', 'log', 'settings', 'quit'],
    [SCREEN_SHOP]: [],
    [SCREEN_LOG]: [],
    [SCREEN_SETTINGS]: [],
  };

  function startGame() {
    world.reset(seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Click and drag to cast!');
  }

  function endGame() {
    screen = SCREEN_TITLE;
    announce('Game over. Click to start again.');
  }

  function handlePauseMenu() {
    if (input.isDown(4)) { // PAUSE
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        menuIndex = 0;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      } else if (screen === SCREEN_SHOP || screen === SCREEN_LOG || screen === SCREEN_SETTINGS) {
        screen = SCREEN_PAUSED;
        menuIndex = 0;
      }
    }
  }

  function handleMenuNavigation() {
    const options = menuOptions[screen] || [];
    if (options.length === 0) return;
    
    if (input.keysJustPressed.has('ArrowUp') || input.keysJustPressed.has('KeyW')) {
      menuIndex = (menuIndex - 1 + options.length) % options.length;
    }
    if (input.keysJustPressed.has('ArrowDown') || input.keysJustPressed.has('KeyS')) {
      menuIndex = (menuIndex + 1) % options.length;
    }
    if (input.isDown(16) || input.isDown(32)) { // CONFIRM or BACK
      const action = options[menuIndex];
      if (action === 'resume') {
        screen = SCREEN_PLAY;
        announce('Resumed.');
      } else if (action === 'shop') {
        screen = SCREEN_SHOP;
      } else if (action === 'log') {
        screen = SCREEN_LOG;
      } else if (action === 'settings') {
        screen = SCREEN_SETTINGS;
      } else if (action === 'quit') {
        screen = SCREEN_TITLE;
      }
    }
    if (input.isDown(32)) { // BACK
      if (screen !== SCREEN_PAUSED) {
        screen = SCREEN_PAUSED;
        menuIndex = 0;
      } else {
        screen = SCREEN_PLAY;
      }
    }
  }

  function handleShopInput() {
    const saveData = world.saveData();
    const items = [
      { id: 'drag', max: 5 },
      { id: 'speed', max: 5 },
      { id: 'capacity', max: 4 },
      { id: 'lure_basic', max: 1 },
      { id: 'lure_adv', max: 1 },
      { id: 'lure_pro', max: 1 },
    ];
    
    if (input.keysJustPressed.has('ArrowUp') || input.keysJustPressed.has('KeyW')) {
      menuIndex = (menuIndex - 1 + items.length) % items.length;
    }
    if (input.keysJustPressed.has('ArrowDown') || input.keysJustPressed.has('KeyS')) {
      menuIndex = (menuIndex + 1) % items.length;
    }
    if (input.isDown(16)) { // CONFIRM
      const item = items[menuIndex];
      const current = item.id.startsWith('lure_') ? (saveData.lures[item.id] ? 1 : 0) : saveData.upgrades[item.id];
      if (current < item.max) {
        const baseCost = item.id === 'drag' ? 30 : (item.id === 'speed' ? 25 : (item.id === 'capacity' ? 20 : (item.id === 'lure_basic' ? 40 : (item.id === 'lure_adv' ? 80 : 150))));
        const scale = item.id === 'drag' ? 1.8 : (item.id === 'speed' ? 1.7 : (item.id === 'capacity' ? 1.6 : 1));
        const cost = Math.floor(baseCost * Math.pow(scale, current));
        if (saveData.money >= cost) {
          world.addMoney(-cost);
          if (item.id.startsWith('lure_')) {
            saveData.lures[item.id] = true;
            saveData.activeLure = item.id;
          } else {
            saveData.upgrades[item.id]++;
          }
          announce(`${item.id} upgraded!`);
        } else {
          announce('Not enough money!');
        }
      }
    }
  }

  function handleSettingsInput() {
    const settings = ['sound', 'particles', 'screenShake'];
    if (input.keysJustPressed.has('ArrowUp') || input.keysJustPressed.has('KeyW')) {
      menuIndex = (menuIndex - 1 + settings.length) % settings.length;
    }
    if (input.keysJustPressed.has('ArrowDown') || input.keysJustPressed.has('KeyS')) {
      menuIndex = (menuIndex + 1) % settings.length;
    }
    if (input.isDown(16)) { // CONFIRM
      const key = settings[menuIndex];
      if (key === 'screenShake' && menuIndex === 2 && input.keysJustPressed.has('ArrowRight')) {
        // Reset progress (simplified)
        if (confirm('Reset ALL progress? This cannot be undone!')) {
          localStorage.removeItem(SAVE_KEY);
          localStorage.removeItem('hook-and-line.best');
          location.reload();
        }
      } else {
        const saveData = world.saveData();
        saveData.settings[key] = !saveData.settings[key];
        announce(`${key}: ${saveData.settings[key] ? 'ON' : 'OFF'}`);
      }
    }
  }

  function handleActions() {
    if (screen === SCREEN_TITLE) {
      if (input.isDown(16) || input.isPointerJustDown()) {
        startGame();
      }
      return;
    }
    
    if (screen === SCREEN_PAUSED) {
      handleMenuNavigation();
      return;
    }
    
    if (screen === SCREEN_SHOP) {
      handleShopInput();
      return;
    }
    
    if (screen === SCREEN_SETTINGS) {
      handleSettingsInput();
      return;
    }
    
    if (screen === SCREEN_LOG) {
      if (input.isDown(32)) { // BACK
        screen = SCREEN_PAUSED;
        menuIndex = 0;
      }
      return;
    }
    
    // SCREEN_PLAY - handled by world.step via input
  }

  function frame(now) {
    requestAnimationFrame(frame);
    
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    
    input.update();
    handlePauseMenu();
    handleActions();
    
    if (screen === SCREEN_PLAY) {
      const state = world.step(dt, input);
      
      // Check for caught fish (for XP/level announcements)
      // The world handles this internally
    }
    
    renderer.draw(world.getState(), screen, best);
  }

  announce('Hook & Line - Click and drag to cast!');
  requestAnimationFrame(frame);
}

if (shotName) {
  runShot(shotName);
} else {
  runGame();
}
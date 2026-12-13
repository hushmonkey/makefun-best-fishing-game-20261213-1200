// Input handling - keyboard, mouse, touch
import { INPUT_ACTION } from './config.js';

export function createInput(canvas) {
  const state = {
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseJustDown: false,
    mouseJustUp: false,
    keys: new Set(),
    keysJustPressed: new Set(),
    keysJustReleased: new Set(),
    touchX: 0,
    touchY: 0,
    touchActive: false,
    touchJustStart: false,
    touchJustEnd: false,
  };

  function getCanvasPos(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  // Mouse
  canvas.addEventListener('mousemove', (e) => {
    const pos = getCanvasPos(e.clientX, e.clientY);
    state.mouseX = pos.x;
    state.mouseY = pos.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      state.mouseDown = true;
      state.mouseJustDown = true;
    }
  });

  canvas.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      state.mouseDown = false;
      state.mouseJustUp = true;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Touch
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (e.touches.length > 0) {
      const pos = getCanvasPos(e.touches[0].clientX, e.touches[0].clientY);
      state.touchX = pos.x;
      state.touchY = pos.y;
      state.touchActive = true;
      state.touchJustStart = true;
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length > 0) {
      const pos = getCanvasPos(e.touches[0].clientX, e.touches[0].clientY);
      state.touchX = pos.x;
      state.touchY = pos.y;
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    state.touchActive = false;
    state.touchJustEnd = true;
  }, { passive: false });

  // Keyboard
  window.addEventListener('keydown', (e) => {
    const key = e.code;
    if (!state.keys.has(key)) {
      state.keysJustPressed.add(key);
    }
    state.keys.add(key);
  });

  window.addEventListener('keyup', (e) => {
    const key = e.code;
    state.keys.delete(key);
    state.keysJustReleased.add(key);
  });

  // Prevent default for game keys
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyP', 'Escape'].includes(e.code)) {
      e.preventDefault();
    }
  });

  return {
    update() {
      state.mouseJustDown = false;
      state.mouseJustUp = false;
      state.keysJustPressed.clear();
      state.keysJustReleased.clear();
      state.touchJustStart = false;
      state.touchJustEnd = false;
    },

    isDown(action) {
      switch (action) {
        case INPUT_ACTION.CAST:
        case INPUT_ACTION.REEL:
          return state.mouseDown || state.touchActive;
        case INPUT_ACTION.PAUSE:
          return state.keysJustPressed.has('Escape') || state.keysJustPressed.has('KeyP');
        case INPUT_ACTION.MENU:
          return state.keysJustPressed.has('KeyM') || state.keysJustPressed.has('Tab');
        case INPUT_ACTION.CONFIRM:
          return state.keysJustPressed.has('Space') || state.keysJustPressed.has('Enter') || state.mouseJustDown || state.touchJustStart;
        case INPUT_ACTION.BACK:
          return state.keysJustPressed.has('Escape') || state.keysJustPressed.has('Backspace');
        default:
          return false;
      }
    },

    getMousePos() {
      return { x: state.mouseX, y: state.mouseY };
    },

    getTouchPos() {
      return { x: state.touchX, y: state.touchY };
    },

    isPointerDown() {
      return state.mouseDown || state.touchActive;
    },

    isPointerJustDown() {
      return state.mouseJustDown || state.touchJustStart;
    },

    isPointerJustUp() {
      return state.mouseJustUp || state.touchJustEnd;
    },
  };
}
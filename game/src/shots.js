// Screenshot staging for make.fun dossier

// Shot names expected by the kit
export const SHOT_NAMES = ['start', 'play', 'end'];

// These match the shot names used in main.js
export function stageShot(name, world) {
  // The world state already has everything needed for screenshots
  // Just return the state and let the renderer handle it
  return {
    screen: name,
    best: 0, // Not used in this game
    state: world.getState ? world.getState() : world,
  };
}

// Helper to trigger screenshot mode from URL params
// ?shot=start|play|end&seed=N
export function getShotFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

export function getSeedFromURL() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '', 10);
  return Number.isInteger(seed) ? seed : null;
}
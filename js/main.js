/* ============================================================================
   MARIMBA INCLINOMETER — Application Initialization & Entry Point
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  function createEngine(menuCanvas, gameplayCanvas, getUi) {
    return new MI.GameEngine(menuCanvas, gameplayCanvas, {
      onHudUpdate: (snapshot) => {
        const ui = getUi();
        if (ui) ui.onHudUpdate(snapshot);
      },
      onStateChange: (next, prev, payload) => {
        const ui = getUi();
        if (ui) ui.handleStateChange(next, prev, payload);
      },
      onEscapeKey: () => {
        const ui = getUi();
        if (ui) ui.handleEscapeKey();
      }
    });
  }

  function initApp() {
    const menuCanvas = document.getElementById('game-canvas');
    const gameplayCanvas = document.getElementById('gameplay-canvas');
    if (!menuCanvas || !gameplayCanvas) return null;

    let ui = null;
    const engine = createEngine(menuCanvas, gameplayCanvas, () => ui);
    const menuScene = new MI.MenuScene(engine);

    engine.init();
    ui = new MI.UIController(engine, menuScene);

    // Expose clean public interface for diagnostics or future phases
    MI.app = {
      STATES: MI.STATES,
      engine,
      ui,
      menuScene,
      getState: () => engine.getState(),
      destroy: () => engine.destroy()
    };

    return MI.app;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window);

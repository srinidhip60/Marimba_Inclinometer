/* ============================================================================
   MARIMBA INCLINOMETER — Application Bootstrap
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  function boot() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    let ui = null;

    const engine = new MI.GameEngine(canvas, {
      onHudUpdate: (data) => ui && ui.onHudUpdate(data),
      onPause: () => ui && ui.onPause(),
      onResume: () => ui && ui.onResume(),
      onVictory: (res) => ui && ui.onVictory(res),
      onDefeat: (res) => ui && ui.onDefeat(res)
    });

    const menuScene = new MI.MenuScene(engine);
    ui = new MI.UIController(engine, menuScene);

    engine.startLoop();
    ui.showScreen('menu');

    // Expose controller for clean debugging
    MI.app = { engine, ui, menuScene };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);

/* ============================================================================
   MARIMBA INCLINOMETER — Main Menu Ambient Chime & Parallax Helper
   Adds subtle interactive pointer glow and gentle preview marimba chimes.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  class MenuScene {
    constructor(engine) {
      this.engine = engine;
      this.active = true;
      this.noteCursor = 0;
      this.scaleFreqs = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    }

    setActive(isActive) {
      this.active = Boolean(isActive);
    }

    playHoverNote() {
      const f = this.scaleFreqs[this.noteCursor % this.scaleFreqs.length];
      this.noteCursor += 1;
      if (MI.audio.unlocked && MI.audio.sfxEnabled) {
        MI.audio.playBar(f, 0.22);
      }
    }

    triggerEmblemChime() {
      MI.audio.unlock();
      if (!MI.audio.sfxEnabled) return;
      [261.63, 329.63, 392.0, 523.25].forEach((f, idx) => {
        setTimeout(() => MI.audio.playBar(f, 0.42, { perfect: idx === 3 }), idx * 75);
      });
      const r = this.engine && (this.engine.menuRenderer || this.engine.renderer);
      if (this.engine && this.engine.particles && r) {
        this.engine.particles.spawnRipple(
          r.pivotX,
          r.pivotY,
          MI.CONSTANTS.COLORS.tealBright,
          190,
          2.2
        );
      }
    }
  }

  MI.MenuScene = MenuScene;
})(window);

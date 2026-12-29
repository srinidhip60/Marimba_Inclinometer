/* ============================================================================
   MARIMBA INCLINOMETER — Unified Keyboard, Mouse & Touch Input Controller
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas;
      this.keys = { left: false, right: false };
      this.touch = { left: false, right: false };
      this.pointerActive = false;
      this.pointerId = null;
      this.pointerStartX = 0;
      this.pointerStartAngle = 0;
      this.pointerAngleDelta = 0;
      this.strikeQueued = false;
      this.settings = Object.assign({}, MI.CONSTANTS.DEFAULT_SETTINGS);
      this.callbacks = {};

      this._onKeyDown = this._onKeyDown.bind(this);
      this._onKeyUp = this._onKeyUp.bind(this);
      this._onPointerDown = this._onPointerDown.bind(this);
      this._onPointerMove = this._onPointerMove.bind(this);
      this._onPointerUp = this._onPointerUp.bind(this);
    }

    attach(callbacks = {}) {
      this.callbacks = callbacks;
      global.addEventListener('keydown', this._onKeyDown, { passive: false });
      global.addEventListener('keyup', this._onKeyUp);
      if (this.canvas) {
        this.canvas.addEventListener('pointerdown', this._onPointerDown);
        global.addEventListener('pointermove', this._onPointerMove);
        global.addEventListener('pointerup', this._onPointerUp);
        global.addEventListener('pointercancel', this._onPointerUp);
      }
    }

    detach() {
      global.removeEventListener('keydown', this._onKeyDown);
      global.removeEventListener('keyup', this._onKeyUp);
      if (this.canvas) {
        this.canvas.removeEventListener('pointerdown', this._onPointerDown);
        global.removeEventListener('pointermove', this._onPointerMove);
        global.removeEventListener('pointerup', this._onPointerUp);
        global.removeEventListener('pointercancel', this._onPointerUp);
      }
    }

    updateSettings(settings) {
      this.settings = Object.assign({}, this.settings, settings);
    }

    reset() {
      this.keys.left = false;
      this.keys.right = false;
      this.touch.left = false;
      this.touch.right = false;
      this.pointerActive = false;
      this.pointerId = null;
      this.strikeQueued = false;
    }

    setTouchTilt(dir, active) {
      if (dir === 'left' || dir === 'right') {
        this.touch[dir] = Boolean(active);
      }
    }

    triggerStrike() {
      this.strikeQueued = true;
    }

    consumeStrike() {
      if (!this.strikeQueued) return false;
      this.strikeQueued = false;
      return true;
    }

    getTiltDirection() {
      const mode = this.settings.controlMode;
      let dir = 0;
      if (mode !== 'pointer') {
        if (this.keys.left || this.touch.left) dir -= 1;
        if (this.keys.right || this.touch.right) dir += 1;
      } else {
        if (this.touch.left) dir -= 1;
        if (this.touch.right) dir += 1;
      }
      if (this.settings.invertTilt) dir *= -1;
      return dir;
    }

    getPointerTargetAngle(maxTiltDeg) {
      if (!this.pointerActive || this.settings.controlMode === 'keyboard') return null;
      const sens = this.settings.tiltSensitivity || 1;
      const sign = this.settings.invertTilt ? -1 : 1;
      const angle = this.pointerStartAngle + this.pointerAngleDelta * sens * sign;
      return Math.max(-maxTiltDeg, Math.min(maxTiltDeg, angle));
    }

    _onKeyDown(e) {
      if (e.repeat && (e.code === 'Space' || e.code === 'KeyP' || e.code === 'Escape' || e.code === 'KeyR')) {
        return;
      }

      const active = this.callbacks.isPlaying && this.callbacks.isPlaying();

      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          if (active) e.preventDefault();
          this.keys.left = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          if (active) e.preventDefault();
          this.keys.right = true;
          break;
        case 'Space':
        case 'ArrowUp':
        case 'KeyW':
          if (active) {
            e.preventDefault();
            this.strikeQueued = true;
          }
          break;
        case 'KeyP':
        case 'Escape':
          if (e.code === 'Escape' && this.callbacks.onEscape) {
            e.preventDefault();
            this.callbacks.onEscape();
          } else if (this.callbacks.onPauseToggle) {
            e.preventDefault();
            this.callbacks.onPauseToggle();
          }
          break;
        case 'KeyR':
          if (this.callbacks.canRestart && this.callbacks.canRestart()) {
            e.preventDefault();
            if (this.callbacks.onRestart) this.callbacks.onRestart();
          } else if (active && this.callbacks.onRestart) {
            e.preventDefault();
            this.callbacks.onRestart();
          }
          break;
        default:
          break;
      }
    }

    _onKeyUp(e) {
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.keys.left = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.keys.right = false;
          break;
        default:
          break;
      }
    }

    _onPointerDown(e) {
      if (!this.callbacks.isPlaying || !this.callbacks.isPlaying()) return;
      if (this.settings.controlMode === 'keyboard') return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      this.pointerActive = true;
      this.pointerId = e.pointerId;
      this.pointerStartX = e.clientX;
      this.pointerStartAngle = this.callbacks.getCurrentTiltDeg
        ? this.callbacks.getCurrentTiltDeg()
        : 0;
      this.pointerAngleDelta = 0;
      this.pointerDownTime = performance.now();
      this.pointerMoved = false;
    }

    _onPointerMove(e) {
      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      const dx = e.clientX - this.pointerStartX;
      if (Math.abs(dx) > 6) this.pointerMoved = true;
      // Full drag of 260px spans ~26 degrees
      this.pointerAngleDelta = (dx / 260) * 26;
    }

    _onPointerUp(e) {
      if (!this.pointerActive || e.pointerId !== this.pointerId) return;
      const elapsed = performance.now() - (this.pointerDownTime || 0);
      // Quick tap without dragging doubles as a Strike / Hop gesture
      if (!this.pointerMoved && elapsed < 260 && this.callbacks.isPlaying && this.callbacks.isPlaying()) {
        this.strikeQueued = true;
      }
      this.pointerActive = false;
      this.pointerId = null;
      this.pointerAngleDelta = 0;
    }
  }

  MI.InputManager = InputManager;
})(window);

/* ============================================================================
   MARIMBA INCLINOMETER — Main Simulation Loop & Level State Machine
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const C = MI.CONSTANTS;

  class GameEngine {
    constructor(menuCanvas, gameplayCanvas, callbacks = {}) {
      this.menuCanvas = menuCanvas;
      this.canvas = gameplayCanvas || menuCanvas;
      this.menuRenderer = menuCanvas ? new MI.GameRenderer(menuCanvas) : null;
      this.renderer = new MI.GameRenderer(this.canvas, {
        logicalWidth: C.LOGICAL_WIDTH,
        logicalHeight: C.LOGICAL_HEIGHT
      });
      this.particles = new MI.ParticleSystem();
      this.input = new MI.InputManager(this.canvas);
      this.callbacks = callbacks;

      this.settings = MI.storage.getSettings();
      this.input.updateSettings(this.settings);
      MI.audio.setVolume(this.settings.masterVolume);
      MI.audio.setSfxEnabled(this.settings.sfxEnabled);

      this.rafId = null;
      this.lastTime = 0;

      this.state = {
        mode: 'menu', // 'menu' | 'playing' | 'paused' | 'victory' | 'defeat'
        level: MI.LEVELS[0],
        bars: [],
        ball: MI.entities.createBall(0),
        elapsed: 0,
        userTiltDeg: 0,
        swayDeg: 0,
        tiltDeg: 0,
        tiltRad: 0,
        tiltVelDeg: 0,
        tiltAngularVel: 0,
        pendulumRad: 0,
        pendulumVel: 0,
        bubblePos: 0,
        stepIndex: 0,
        targetBarIndex: -1,
        nextBarIndex: -1,
        targetTimer: 0,
        holdTime: 0,
        holdProgress: 0,
        angleGate: null,
        gem: null,
        score: 0,
        combo: 0,
        maxCombo: 0,
        perfectCount: 0,
        resonance: C.MAX_RESONANCE,
        shake: 0,
        mutedCooldown: 0,
        lastHudPush: 0
      };

      this._initAmbientMenuState();
      this._bindResize();
      this.input.attach({
        isPlaying: () => this.state.mode === 'playing',
        getCurrentTiltDeg: () => this.state.userTiltDeg,
        onPauseToggle: () => {
          if (this.state.mode === 'playing') this.pause();
          else if (this.state.mode === 'paused') this.resume();
        },
        onRestart: () => {
          if (this.state.mode === 'playing' || this.state.mode === 'paused') {
            this.startLevel(this.state.level.id);
          }
        }
      });

      this._loop = this._loop.bind(this);
    }

    _initAmbientMenuState() {
      const showcaseLevel = MI.LEVELS[0];
      this.state.level = showcaseLevel;
      this.state.bars = MI.entities.buildBars(showcaseLevel);
      this.state.ball = MI.entities.createBall(0);
      this.state.targetBarIndex = 3;
      this.state.nextBarIndex = 5;
      this.state.targetTimer = showcaseLevel.targetDuration;
    }

    _bindResize() {
      this._onResize = () => {
        this.renderer.resize();
        if (this.menuRenderer) this.menuRenderer.resize();
      };
      global.addEventListener('resize', this._onResize);
      this._onResize();
    }

    startLoop() {
      if (this.rafId !== null) return;
      this.lastTime = performance.now();
      this.rafId = global.requestAnimationFrame(this._loop);
    }

    applySettings(newSettings) {
      this.settings = Object.assign({}, this.settings, newSettings);
      this.input.updateSettings(this.settings);
      MI.audio.setVolume(this.settings.masterVolume);
      MI.audio.setSfxEnabled(this.settings.sfxEnabled);
    }

    startLevel(levelId) {
      const level = MI.LEVELS.find((l) => l.id === levelId) || MI.LEVELS[0];
      MI.audio.unlock();
      this.input.reset();
      this.particles.clearTransient();

      this.state.mode = 'playing';
      this.state.level = level;
      this.state.bars = MI.entities.buildBars(level);

      const firstTargetIdx = level.sequence[0];
      const startBar = this.state.bars[Math.min(this.state.bars.length - 1, Math.floor(this.state.bars.length / 2))];
      this.state.ball = MI.entities.createBall(startBar.x);
      this.state.elapsed = 0;
      this.state.userTiltDeg = 0;
      this.state.tiltDeg = 0;
      this.state.tiltRad = 0;
      this.state.tiltVelDeg = 0;
      this.state.swayDeg = 0;
      this.state.pendulumRad = 0;
      this.state.pendulumVel = 0;
      this.state.bubblePos = 0;
      this.state.stepIndex = 0;
      this.state.score = 0;
      this.state.combo = 0;
      this.state.maxCombo = 0;
      this.state.perfectCount = 0;
      this.state.resonance = C.MAX_RESONANCE;
      this.state.shake = 0;
      this.state.holdTime = 0;
      this.state.holdProgress = 0;
      this.state.mutedCooldown = 0;

      this._setupStepTarget(0);

      // Gentle welcome chime
      const firstBar = this.state.bars[firstTargetIdx];
      if (firstBar) {
        this._pulseBarVisual(firstBar, 0.45);
      }

      this._pushHud(true);
    }

    _setupStepTarget(stepIndex) {
      const level = this.state.level;
      this.state.stepIndex = stepIndex;
      this.state.targetBarIndex = level.sequence[stepIndex];
      this.state.nextBarIndex = stepIndex + 1 < level.sequence.length ? level.sequence[stepIndex + 1] : -1;
      this.state.targetTimer = level.targetDuration;
      this.state.holdTime = 0;
      this.state.holdProgress = 0;
      this.state.angleGate = MI.entities.createAngleGate(level, this.state.targetBarIndex, stepIndex);
      this.state.gem = MI.entities.createFloatingGem(this.state.bars, this.state.targetBarIndex, stepIndex);
    }

    pause() {
      if (this.state.mode !== 'playing') return;
      this.state.mode = 'paused';
      this.input.reset();
      if (this.callbacks.onPause) this.callbacks.onPause();
    }

    resume() {
      if (this.state.mode !== 'paused') return;
      this.state.mode = 'playing';
      this.lastTime = performance.now();
      if (this.callbacks.onResume) this.callbacks.onResume();
    }

    returnToMenu() {
      this.state.mode = 'menu';
      this.input.reset();
      this.particles.clearTransient();
      this._initAmbientMenuState();
    }

    _loop(now) {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(C.MAX_DT, Math.max(0.001, rawDt));

      if (this.state.mode === 'menu') {
        this._updateMenuDemo(dt);
        if (this.menuRenderer) {
          this.menuRenderer.render(this.state, this.particles, this.settings);
        } else {
          this.renderer.render(this.state, this.particles, this.settings);
        }
      } else if (this.state.mode === 'playing') {
        this._updatePlaying(dt);
        this.renderer.render(this.state, this.particles, this.settings);
      } else {
        // Keep ambient sparkles & particles breathing softly during pause/results
        this.particles.update(dt * 0.5, this.settings.reducedMotion);
        this.state.elapsed += dt;
        this.renderer.render(this.state, this.particles, this.settings);
      }

      this.rafId = global.requestAnimationFrame(this._loop);
    }

    _updateMenuDemo(dt) {
      const st = this.state;
      st.elapsed += dt;

      // Graceful hypnotic pendulum motion behind the main menu
      const amp = this.settings.reducedMotion ? 3.5 : 8.5;
      st.tiltDeg = Math.sin(st.elapsed * 0.65) * amp;
      st.tiltRad = (st.tiltDeg * Math.PI) / 180;
      st.pendulumRad = -st.tiltRad * 1.15 + Math.sin(st.elapsed * 1.3) * 0.04;
      st.bubblePos = Math.sin(st.elapsed * 0.65) * 0.38;

      const ball = st.ball;
      ball.x = Math.sin(st.elapsed * 0.65 - 0.5) * 235;
      ball.y = Math.abs(Math.sin(st.elapsed * 1.9)) * 46;
      ball.rotation += dt * 1.8 * Math.cos(st.elapsed * 0.65 - 0.5);
      ball.trail.push({ x: ball.x, y: ball.y + ball.radius });
      if (ball.trail.length > 16) ball.trail.shift();

      // Periodically illuminate bars in the background
      const hoverBar = MI.entities.getBarAtX(st.bars, ball.x);
      if (hoverBar && Math.abs(ball.y) < 6 && st.elapsed - hoverBar.lastHitTime > 0.6) {
        hoverBar.lastHitTime = st.elapsed;
        this._pulseBarVisual(hoverBar, 0.72);
        const activeRenderer = this.menuRenderer || this.renderer;
        const pos = activeRenderer.beamToScreen(hoverBar.x, 0, st.tiltRad);
        this.particles.spawnRipple(pos.x, pos.y, C.COLORS.tealBright, 78, 1.6);
      }

      this._decayBars(dt);
      this.particles.update(dt, this.settings.reducedMotion);
    }

    _updatePlaying(dt) {
      const st = this.state;
      const level = st.level;
      st.elapsed += dt;
      st.shake = Math.max(0, st.shake - dt * 2.8);
      st.mutedCooldown = Math.max(0, st.mutedCooldown - dt);

      // Update tilt physics
      MI.physics.stepTilt(st, this.input, level, dt);

      // Consume manual strike / hop input
      const strikePressed = this.input.consumeStrike();
      const targetBar = st.bars[st.targetBarIndex];
      const currentBar = MI.entities.getBarAtX(st.bars, st.ball.x);

      if (strikePressed) {
        if (targetBar && currentBar && currentBar.index === targetBar.index && st.ball.y < 42) {
          // Crisp manual strike right on the target bar!
          this._scoreTargetHit(targetBar, true);
          st.ball.vy = C.JUMP_VELOCITY * 0.78;
          st.ball.grounded = false;
          st.ball.squash = 0.24;
        } else if (st.ball.grounded || st.ball.y < 24) {
          // Regular precision hop to clear muted bars or grab tuning gems
          st.ball.vy = C.JUMP_VELOCITY;
          st.ball.grounded = false;
          st.ball.squash = 0.2;
          if (currentBar && !currentBar.muted) {
            MI.audio.playBar(currentBar.freq, 0.42);
            this._pulseBarVisual(currentBar, 0.52);
          }
        }
      }

      // Step ball rolling/bouncing physics
      const events = MI.physics.stepBall(st.ball, st, dt);

      // Handle wall slam
      if (events.wallHit) {
        MI.audio.playWallBounce(events.wallSpeed / 500);
        if (events.wallSpeed > C.WALL_SLAM_SPEED) {
          this._damageResonance(C.WALL_SLAM_PENALTY, false);
          st.shake = Math.max(st.shake, 0.45);
          const pos = this.renderer.beamToScreen(st.ball.x, st.ball.y + 18, st.tiltRad);
          this.particles.spawnSparks(pos.x, pos.y, C.COLORS.goldBright, 8, 120);
        }
      }

      // Detect bar impact sound & muted hazard
      const contactBar = MI.entities.getBarAtX(st.bars, st.ball.x);
      if (events.barImpact && contactBar) {
        if (contactBar.muted) {
          this._hitMutedBar(contactBar);
        } else if (targetBar && contactBar.index === targetBar.index) {
          this._scoreTargetHit(targetBar, events.impactSpeed > 240);
        } else {
          MI.audio.playBar(contactBar.freq, Math.min(0.65, events.impactSpeed / 520));
          this._pulseBarVisual(contactBar, 0.42);
          const pos = this.renderer.beamToScreen(contactBar.x, 12, st.tiltRad);
          this.particles.spawnRipple(pos.x, pos.y, 'rgba(231, 194, 104, 0.55)', 62, 1.8);
        }
      }

      // Continuous grounded check on muted bar
      if (st.ball.grounded && contactBar && contactBar.muted && st.mutedCooldown <= 0) {
        this._hitMutedBar(contactBar);
      }

      // Auto-strike charge while poised smoothly on the active target bar
      if (targetBar && contactBar && contactBar.index === targetBar.index && st.ball.y < 28) {
        st.holdTime += dt;
        st.holdProgress = Math.min(1, st.holdTime / C.AUTO_STRIKE_HOLD);
        if (st.holdTime >= C.AUTO_STRIKE_HOLD) {
          this._scoreTargetHit(targetBar, false);
          st.ball.vy = Math.max(st.ball.vy, C.AUTO_HOP_VELOCITY);
          st.ball.grounded = false;
        }
      } else {
        st.holdTime = Math.max(0, st.holdTime - dt * 1.8);
        st.holdProgress = Math.min(1, st.holdTime / C.AUTO_STRIKE_HOLD);
      }

      // Check floating golden tuning gem collection
      if (st.gem && !st.gem.collected) {
        const dx = st.ball.x - st.gem.x;
        const dy = st.ball.y + st.ball.radius - st.gem.y;
        if (dx * dx + dy * dy <= (st.ball.radius + st.gem.radius + 8) ** 2) {
          st.gem.collected = true;
          const gemPts = Math.round(C.GEM_BONUS * this._comboMultiplier());
          st.score += gemPts;
          st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + 4);
          MI.audio.playGem();
          const gp = this.renderer.beamToScreen(st.gem.x, st.gem.y, st.tiltRad);
          this.particles.spawnSparks(gp.x, gp.y, C.COLORS.goldBright, 16, 180);
          this.particles.spawnPopup(gp.x, gp.y - 12, `GEM +${gemPts}`, C.COLORS.goldBright, 15);
        }
      }

      // Check active Angle Gate hold bonus
      if (st.angleGate && !st.angleGate.completed) {
        const inBand = st.tiltDeg >= st.angleGate.minDeg && st.tiltDeg <= st.angleGate.maxDeg;
        if (inBand) {
          st.angleGate.holdTime += dt;
          if (st.angleGate.holdTime >= st.angleGate.requiredHold) {
            st.angleGate.completed = true;
            const bonus = Math.round(C.ANGLE_GATE_BONUS * this._comboMultiplier());
            st.score += bonus;
            st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + 6);
            MI.audio.playGem();
            const pp = this.renderer.beamToScreen(0, 120, st.tiltRad);
            this.particles.spawnPopup(pp.x, pp.y, `CALIBRATED +${bonus}`, C.COLORS.tealBright, 17);
            this.particles.spawnRipple(this.renderer.pivotX, this.renderer.pivotY + 120 * this.renderer.scale, C.COLORS.tealBright, 120, 2.4);
          }
        } else {
          st.angleGate.holdTime = Math.max(0, st.angleGate.holdTime - dt * 0.5);
        }
      }

      // Target bar harmonic countdown
      st.targetTimer -= dt;
      if (st.targetTimer <= 0) {
        this._handleMiss(targetBar);
      }

      this._decayBars(dt);
      this.particles.update(dt, this.settings.reducedMotion);
      this._pushHud(false);
    }

    _comboMultiplier() {
      return Math.min(C.MAX_COMBO_MULT, 1 + this.state.combo * C.COMBO_STEP);
    }

    _pulseBarVisual(bar, strength = 1) {
      bar.glow = Math.max(bar.glow, strength);
      bar.depress = Math.max(bar.depress, strength);
      bar.vibrate = Math.max(bar.vibrate, strength);
    }

    _decayBars(dt) {
      for (let i = 0; i < this.state.bars.length; i++) {
        const b = this.state.bars[i];
        b.glow = Math.max(0, b.glow - dt * 1.9);
        b.depress = Math.max(0, b.depress - dt * 4.5);
        b.vibrate = Math.max(0, b.vibrate - dt * 2.6);
      }
    }

    _scoreTargetHit(bar, isPerfect) {
      const st = this.state;
      st.combo += 1;
      st.maxCombo = Math.max(st.maxCombo, st.combo);
      if (isPerfect) st.perfectCount += 1;

      const base = isPerfect ? C.PERFECT_BONUS : C.GOOD_BONUS;
      const pts = Math.round(base * this._comboMultiplier());
      st.score += pts;
      st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + (isPerfect ? C.PERFECT_HEAL : C.GOOD_HEAL));

      MI.audio.playBar(bar.freq, isPerfect ? 0.96 : 0.78, { perfect: isPerfect });
      this._pulseBarVisual(bar, isPerfect ? 1.0 : 0.8);

      const pos = this.renderer.beamToScreen(bar.x, 18, st.tiltRad);
      this.particles.spawnRipple(
        pos.x,
        pos.y,
        isPerfect ? C.COLORS.goldBright : C.COLORS.tealBright,
        isPerfect ? 132 : 98,
        isPerfect ? 3.0 : 2.2
      );
      this.particles.spawnSparks(
        pos.x,
        pos.y,
        isPerfect ? C.COLORS.goldBright : C.COLORS.tealBright,
        isPerfect ? 20 : 12,
        isPerfect ? 220 : 155
      );
      this.particles.spawnPopup(
        pos.x,
        pos.y - 26,
        isPerfect ? `PERFECT +${pts}` : `+${pts}`,
        isPerfect ? C.COLORS.goldBright : C.COLORS.tealBright,
        isPerfect ? 18 : 15
      );

      // Advance melody phrase or complete level
      const nextStep = st.stepIndex + 1;
      if (nextStep >= st.level.sequence.length) {
        this._finishVictory();
      } else {
        this._setupStepTarget(nextStep);
      }
      this._pushHud(true);
    }

    _hitMutedBar(bar) {
      const st = this.state;
      st.mutedCooldown = 0.75;
      st.shake = 0.85;
      this._pulseBarVisual(bar, 0.9);
      MI.audio.playBar(bar.freq, 0.8, { muted: true });
      const pos = this.renderer.beamToScreen(bar.x, 16, st.tiltRad);
      this.particles.spawnPopup(pos.x, pos.y - 22, 'MUTED!', C.COLORS.danger, 16);
      this.particles.spawnSparks(pos.x, pos.y, C.COLORS.danger, 10, 140);
      this._damageResonance(C.MUTED_BAR_PENALTY, true);
    }

    _handleMiss(bar) {
      const st = this.state;
      MI.audio.playMiss();
      st.shake = 0.5;
      if (bar) {
        const pos = this.renderer.beamToScreen(bar.x, 20, st.tiltRad);
        this.particles.spawnPopup(pos.x, pos.y - 24, 'MISSED', C.COLORS.danger, 15);
      }
      this._damageResonance(C.MISS_PENALTY, true);
      if (st.mode !== 'playing') return;

      const nextStep = st.stepIndex + 1;
      if (nextStep >= st.level.sequence.length) {
        this._finishVictory();
      } else {
        this._setupStepTarget(nextStep);
      }
      this._pushHud(true);
    }

    _damageResonance(amount, breakCombo) {
      const st = this.state;
      if (breakCombo) st.combo = 0;
      st.resonance = Math.max(0, st.resonance - amount);
      if (st.resonance <= 0) {
        this._finishDefeat();
      }
      this._pushHud(true);
    }

    _finishVictory() {
      const st = this.state;
      // Add resonance integrity bonus
      const integrityBonus = Math.round(st.resonance * 4);
      st.score += integrityBonus;

      const [t1, t2, t3] = st.level.starThresholds;
      const stars = st.score >= t3 ? 3 : st.score >= t2 ? 2 : st.score >= t1 ? 1 : 1;

      st.mode = 'victory';
      this.input.reset();
      MI.audio.playVictory();
      const saved = MI.storage.saveLevelResult(st.level.id, st.score, stars, st.maxCombo);

      // Celebratory gold ripple burst
      this.particles.spawnRipple(this.renderer.pivotX, this.renderer.pivotY, C.COLORS.goldBright, 260, 3.2);
      this.particles.spawnSparks(this.renderer.pivotX, this.renderer.pivotY - 20, C.COLORS.goldBright, 30, 260);
      this.particles.spawnSparks(this.renderer.pivotX, this.renderer.pivotY - 20, C.COLORS.tealBright, 24, 240);

      if (this.callbacks.onVictory) {
        this.callbacks.onVictory({
          level: st.level,
          score: st.score,
          bestScore: saved.bestScore,
          stars,
          maxCombo: st.maxCombo,
          perfectCount: st.perfectCount,
          integrityBonus
        });
      }
    }

    _finishDefeat() {
      const st = this.state;
      st.mode = 'defeat';
      this.input.reset();
      MI.audio.playDefeat();
      if (this.callbacks.onDefeat) {
        this.callbacks.onDefeat({
          level: st.level,
          score: st.score,
          stepIndex: st.stepIndex,
          totalSteps: st.level.sequence.length
        });
      }
    }

    _pushHud(force) {
      if (!this.callbacks.onHudUpdate) return;
      const now = performance.now();
      if (!force && now - this.state.lastHudPush < 70) return;
      this.state.lastHudPush = now;

      const st = this.state;
      const targetBar = st.bars[st.targetBarIndex];
      this.callbacks.onHudUpdate({
        levelId: st.level.id,
        levelTitle: st.level.title,
        score: st.score,
        combo: st.combo,
        mult: this._comboMultiplier(),
        resonance: st.resonance,
        tiltDeg: st.tiltDeg,
        targetNote: targetBar ? targetBar.label : '--',
        progressText: `${Math.min(st.stepIndex + 1, st.level.sequence.length)}/${st.level.sequence.length}`
      });
    }
  }

  MI.GameEngine = GameEngine;
})(window);

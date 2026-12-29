/* ============================================================================
   MARIMBA INCLINOMETER — Main Simulation Engine & State Orchestrator
   Drives MENU, LEVEL_SELECT, GAMEPLAY, PAUSED, VICTORY and GAME_OVER cleanly.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const C = MI.CONSTANTS;
  const STATES = MI.STATES;

  // ---------------- Reusable Pure Helpers ----------------
  function findLevelById(levelId) {
    return MI.LEVELS.find((l) => l.id === Number(levelId)) || MI.LEVELS[0];
  }

  function computeComboMultiplier(combo) {
    return Math.min(C.MAX_COMBO_MULT, 1 + Math.max(0, combo) * C.COMBO_STEP);
  }

  function computeStarRating(score, thresholds) {
    const [t1, t2, t3] = thresholds || [0, 0, 0];
    if (score >= t3) return 3;
    if (score >= t2) return 2;
    if (score >= t1) return 1;
    return 1;
  }

  function createInitialState(initialLevel) {
    return {
      mode: STATES.MENU,
      level: initialLevel,
      bars: [],
      rails: [],
      railsById: {},
      nodes: [],
      nodeReport: { hasConflicts: false, conflicts: [], collisions: [] },
      dragNode: null, // { node, originRailId, originT, originX, originY, hoverRailId, hoverT, valid, reason }
      activeRailIndex: 0,
      stability: { balancePct: 100, stable: true, overloaded: false, caution: false, overloadedRails: [], rails: [] },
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
      moves: 0,
      combo: 0,
      maxCombo: 0,
      perfectCount: 0,
      resonance: C.MAX_RESONANCE,
      shake: 0,
      stagePulse: 0,
      mutedCooldown: 0,
      lastHudPush: 0,
      lastResult: null
    };
  }

  function resetKinematics(state) {
    state.elapsed = 0;
    state.userTiltDeg = 0;
    state.tiltDeg = 0;
    state.tiltRad = 0;
    state.tiltVelDeg = 0;
    state.tiltAngularVel = 0;
    state.swayDeg = 0;
    state.pendulumRad = 0;
    state.pendulumVel = 0;
    state.bubblePos = 0;
    state.shake = 0;
    state.stagePulse = 0;
    state.holdTime = 0;
    state.holdProgress = 0;
    state.mutedCooldown = 0;
  }

  // ---------------- Game Engine ----------------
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
      this.dampener = MI.AcousticDampener ? new MI.AcousticDampener() : null;
      this.input = new MI.InputManager(this.canvas);
      this.fsm = new MI.StateMachine(STATES.MENU);
      this.callbacks = callbacks;

      this.settings = MI.storage.getSettings();
      this.rafId = null;
      this.lastTime = 0;
      this.initialized = false;
      this.state = createInitialState(MI.LEVELS[0]);

      this._loop = this._loop.bind(this);
      this._onResize = this._onResize.bind(this);
      this._onVisibilityChange = this._onVisibilityChange.bind(this);
      this._onCanvasPointerDown = this._onCanvasPointerDown.bind(this);
      this._onCanvasPointerMove = this._onCanvasPointerMove.bind(this);
      this._onCanvasPointerUp = this._onCanvasPointerUp.bind(this);
    }

    init() {
      if (this.initialized) return this;
      this.initialized = true;

      this.applySettings(this.settings);
      this._registerStateHooks();
      this._initAmbientMenuState();
      this._bindSystemEvents();
      this._bindInputCallbacks();
      this.startLoop();

      return this;
    }

    _registerStateHooks() {
      // Entering MENU or LEVEL_SELECT keeps the ambient showcase lively
      this.fsm.onEnter(STATES.MENU, (prev) => {
        this.state.mode = STATES.MENU;
        this.input.reset();
        if (prev !== STATES.LEVEL_SELECT) {
          this.particles.clearTransient();
          this._initAmbientMenuState();
        }
      });

      this.fsm.onEnter(STATES.LEVEL_SELECT, (prev) => {
        this.state.mode = STATES.LEVEL_SELECT;
        this.input.reset();
        if (prev !== STATES.MENU) {
          this.particles.clearTransient();
          this._initAmbientMenuState();
        }
      });

      this.fsm.onEnter(STATES.GAMEPLAY, () => {
        this.state.mode = STATES.GAMEPLAY;
        this.lastTime = performance.now();
        this._pushHud(true);
      });

      this.fsm.onEnter(STATES.PAUSED, () => {
        this.state.mode = STATES.PAUSED;
        this.input.reset();
      });

      this.fsm.onEnter(STATES.VICTORY, () => {
        this.state.mode = STATES.VICTORY;
        this.input.reset();
      });

      this.fsm.onEnter(STATES.GAME_OVER, () => {
        this.state.mode = STATES.GAME_OVER;
        this.input.reset();
      });

      this.fsm.subscribe((next, prev, payload) => {
        if (this.callbacks.onStateChange) {
          this.callbacks.onStateChange(next, prev, payload);
        }
      });
    }

    _bindSystemEvents() {
      global.addEventListener('resize', this._onResize);
      if (global.document) {
        global.document.addEventListener('visibilitychange', this._onVisibilityChange);
      }
      if (this.canvas && typeof this.canvas.addEventListener === 'function') {
        this.canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
        global.addEventListener('pointermove', this._onCanvasPointerMove);
        global.addEventListener('pointerup', this._onCanvasPointerUp);
        global.addEventListener('pointercancel', this._onCanvasPointerUp);
      }
      this._onResize();
    }

    _bindInputCallbacks() {
      this.input.attach({
        isPlaying: () => this.fsm.is(STATES.GAMEPLAY),
        getCurrentTiltDeg: () => this.state.userTiltDeg,
        canRestart: () => (
          this.fsm.is(STATES.GAMEPLAY) ||
          this.fsm.is(STATES.PAUSED) ||
          this.fsm.is(STATES.VICTORY) ||
          this.fsm.is(STATES.GAME_OVER)
        ),
        onEscape: () => {
          if (this.callbacks.onEscapeKey) this.callbacks.onEscapeKey();
        },
        onPauseToggle: () => this.togglePause(),
        onRestart: () => this.restartLevel()
      });
    }

    _onResize() {
      this.renderer.resize();
      if (this.menuRenderer) this.menuRenderer.resize();
    }

    _onVisibilityChange() {
      if (global.document && global.document.hidden && this.fsm.is(STATES.GAMEPLAY)) {
        this.pauseGame('visibility');
      }
    }

    destroy() {
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.input.detach();
      global.removeEventListener('resize', this._onResize);
      if (this.canvas && typeof this.canvas.removeEventListener === 'function') {
        this.canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
        global.removeEventListener('pointermove', this._onCanvasPointerMove);
        global.removeEventListener('pointerup', this._onCanvasPointerUp);
        global.removeEventListener('pointercancel', this._onCanvasPointerUp);
      }
      if (global.document) {
        global.document.removeEventListener('visibilitychange', this._onVisibilityChange);
      }
      this.initialized = false;
    }

    // ---------------- Interactive Node Drag & Drop ----------------
    _clientToLogical(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const lw = C.LOGICAL_WIDTH || 1280;
      const lh = C.LOGICAL_HEIGHT || 720;
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * lw,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * lh
      };
    }

    _validateNodeMove(node, originRailId, targetRailId) {
      const st = this.state;
      const originRail = st.railsById[originRailId];
      const targetRail = st.railsById[targetRailId];
      if (!targetRail) return { valid: false, reason: 'UNKNOWN_RAIL', message: 'Invalid rail.' };

      // Allow staying on the origin rail or moving to a directly connected rail
      const isConnected =
        targetRailId === originRailId ||
        (originRail && (originRail.prevId === targetRailId || originRail.nextId === targetRailId));
      if (!isConnected) {
        return { valid: false, reason: 'NOT_CONNECTED', message: `Move to a connected rail of ${originRailId}.` };
      }

      // Check existing charge-conflict rule
      if (MI.nodes) {
        const chargeCheck = MI.nodes.validateRailAssignment(node, targetRailId, st.nodes, st.railsById);
        if (!chargeCheck.valid) return chargeCheck;
      }

      // Check rail-capacity rule (max 2 nodes per rail or overloaded stability check)
      if (targetRailId !== originRailId) {
        const countOnTarget = st.nodes.filter((n) => n.id !== node.id && n.railId === targetRailId).length;
        if (countOnTarget >= 2) {
          return { valid: false, reason: 'RAIL_CAPACITY_FULL', message: `${targetRailId} is at capacity.` };
        }
        if (st.stability && Array.isArray(st.stability.rails)) {
          const metric = st.stability.rails.find((m) => m.id === targetRailId);
          if (metric && metric.overloaded) {
            return { valid: false, reason: 'RAIL_OVERLOADED', message: `${targetRailId} is overloaded.` };
          }
        }
      }

      return { valid: true, reason: 'OK', railId: targetRailId };
    }

    _onCanvasPointerDown(e) {
      if (!this.fsm.is(STATES.GAMEPLAY) || !MI.nodes || !this.state.nodes.length) return;
      const pt = this._clientToLogical(e.clientX, e.clientY);
      let picked = null;
      let bestDist = 28;

      for (let i = 0; i < this.state.nodes.length; i++) {
        const n = this.state.nodes[i];
        const d = Math.hypot(pt.x - n.x, pt.y - n.y);
        if (d < bestDist) {
          bestDist = d;
          picked = n;
        }
      }

      if (!picked) return;
      e.stopPropagation();
      this.input.pointerActive = false; // Prevent beam tilt drag while dragging a node
      this.state.dragNode = {
        node: picked,
        originRailId: picked.railId,
        originT: picked.t,
        originX: picked.x,
        originY: picked.y,
        targetX: pt.x,
        targetY: pt.y,
        hoverRailId: picked.railId,
        hoverT: picked.t,
        valid: true,
        message: ''
      };
    }

    _onCanvasPointerMove(e) {
      const drag = this.state.dragNode;
      if (!drag || !this.fsm.is(STATES.GAMEPLAY)) return;
      const pt = this._clientToLogical(e.clientX, e.clientY);
      drag.targetX = pt.x;
      drag.targetY = pt.y;

      // Find nearest rail to highlight
      let nearest = null;
      let bestDist = Infinity;
      let bestT = 0.5;
      for (let i = 0; i < this.state.rails.length; i++) {
        const proj = MI.rails.projectPointToRail(this.state.rails[i], pt.x, pt.y);
        if (proj.distance < bestDist) {
          bestDist = proj.distance;
          nearest = this.state.rails[i];
          bestT = proj.t;
        }
      }

      if (nearest) {
        drag.hoverRailId = nearest.id;
        drag.hoverT = bestT;
        const check = this._validateNodeMove(drag.node, drag.originRailId, nearest.id);
        drag.valid = check.valid;
        drag.message = check.message || '';
      }
    }

    _onCanvasPointerUp() {
      const drag = this.state.dragNode;
      if (!drag) return;
      const node = drag.node;
      const check = this._validateNodeMove(node, drag.originRailId, drag.hoverRailId);

      if (check.valid && MI.nodes) {
        MI.nodes.assignNodeToRail(node, drag.hoverRailId, this.state.nodes, this.state.railsById, drag.hoverT);
        if (drag.hoverRailId !== drag.originRailId) this.state.moves += 1;
        if (typeof MI.audio.playNodePlace === 'function') MI.audio.playNodePlace();
        else MI.audio.playGem();
        this.particles.spawnRipple(node.x, node.y, node.color, 64, 2.0);
        this.particles.spawnSparks(node.x, node.y, node.color, 12, 130);
        this.particles.spawnPopup(node.x, node.y - 20, `${node.id} → ${drag.hoverRailId}`, node.color, 12);
      } else {
        // Reject invalid move and snap smoothly back to origin rail
        MI.nodes.assignNodeToRail(node, drag.originRailId, this.state.nodes, this.state.railsById, drag.originT);
        if (typeof MI.audio.playWarning === 'function') MI.audio.playWarning();
        else MI.audio.playMiss();
        this.state.shake = Math.max(this.state.shake, 0.35);
        this.particles.spawnRipple(drag.originX, drag.originY, C.COLORS.danger, 58, 2.0);
        this.particles.spawnSparks(drag.originX, drag.originY, C.COLORS.danger, 8, 120);
        this.particles.spawnPopup(drag.originX, drag.originY - 22, check.message || 'INVALID MOVE', C.COLORS.danger, 12);
      }

      this.state.dragNode = null;
      if (MI.nodes) {
        this.state.nodeReport = MI.nodes.detectCollisionsAndConflicts(this.state.nodes, this.state.railsById);
      }
      this._pushHud(true);
    }

    getState() {
      return this.fsm.getState();
    }

    onStateChange(listener) {
      return this.fsm.subscribe(listener);
    }

    applySettings(newSettings) {
      this.settings = Object.assign({}, this.settings, newSettings);
      this.input.updateSettings(this.settings);
      MI.audio.setVolume(this.settings.masterVolume);
      if (typeof MI.audio.setMusicVolume === 'function') {
        MI.audio.setMusicVolume(this.settings.musicVolume !== undefined ? this.settings.musicVolume : 0.45);
      }
      MI.audio.setSfxEnabled(this.settings.sfxEnabled);
    }

    // ---------------- Public State Transition API ----------------
    goToMenu(reason = 'menu') {
      return this.fsm.transition(STATES.MENU, { reason });
    }

    goToLevelSelect(reason = 'level_select') {
      return this.fsm.transition(STATES.LEVEL_SELECT, { reason });
    }

    startLevel(levelId, reason = 'start') {
      const level = findLevelById(levelId);
      MI.audio.unlock();
      this._prepareLevelSession(level);
      return this.fsm.transition(STATES.GAMEPLAY, { reason, levelId: level.id, fresh: true });
    }

    restartLevel() {
      if (!this.state.level) return false;
      return this.startLevel(this.state.level.id, 'restart');
    }

    pauseGame(reason = 'user') {
      if (!this.fsm.is(STATES.GAMEPLAY)) return false;
      return this.fsm.transition(STATES.PAUSED, { reason });
    }

    resumeGame(reason = 'resume') {
      if (!this.fsm.is(STATES.PAUSED)) return false;
      return this.fsm.transition(STATES.GAMEPLAY, { reason, fresh: false });
    }

    togglePause() {
      if (this.fsm.is(STATES.GAMEPLAY)) return this.pauseGame('toggle');
      if (this.fsm.is(STATES.PAUSED)) return this.resumeGame('toggle');
      return false;
    }

    // Backward-compatible aliases used by existing Phase 1/2 hooks
    pause() { return this.pauseGame('user'); }
    resume() { return this.resumeGame('resume'); }
    returnToMenu() { return this.goToMenu('menu'); }

    // ---------------- Session Setup Helpers ----------------
    _initAmbientMenuState() {
      const showcaseLevel = MI.LEVELS[0];
      this.state.level = showcaseLevel;
      this.state.bars = MI.entities.buildBars(showcaseLevel);
      this.state.rails = MI.rails ? MI.rails.buildLevelRails(showcaseLevel) : [];
      this.state.railsById = MI.rails ? MI.rails.indexRailsById(this.state.rails) : {};
      this.state.nodes = MI.nodes ? MI.nodes.buildLevelNodes(showcaseLevel, this.state.rails) : [];
      this.state.nodeReport = MI.nodes
        ? MI.nodes.detectCollisionsAndConflicts(this.state.nodes, this.state.railsById)
        : { hasConflicts: false, conflicts: [], collisions: [] };
      this.state.activeRailIndex = 0;
      this.state.ball = MI.entities.createBall(0);
      this.state.targetBarIndex = 3;
      this.state.nextBarIndex = 5;
      this.state.targetTimer = showcaseLevel.targetDuration;
      this.state.angleGate = null;
      this.state.gem = null;
      resetKinematics(this.state);
    }

    _prepareLevelSession(level) {
      this.input.reset();
      this.particles.clearTransient();

      const st = this.state;
      st.level = level;
      st.bars = MI.entities.buildBars(level);
      st.rails = MI.rails ? MI.rails.buildLevelRails(level) : [];
      st.railsById = MI.rails ? MI.rails.indexRailsById(st.rails) : {};
      st.nodes = MI.nodes ? MI.nodes.buildLevelNodes(level, st.rails) : [];
      st.nodeReport = MI.nodes
        ? MI.nodes.detectCollisionsAndConflicts(st.nodes, st.railsById)
        : { hasConflicts: false, conflicts: [], collisions: [] };
      st.activeRailIndex = 0;
      const startBar = st.bars[Math.min(st.bars.length - 1, Math.floor(st.bars.length / 2))];
      st.ball = MI.entities.createBall(startBar.x);
      st.score = 0;
      st.moves = 0;
      st.combo = 0;
      st.maxCombo = 0;
      st.perfectCount = 0;
      st.resonance = C.MAX_RESONANCE;
      st.lastResult = null;
      if (this.dampener) {
        this.dampener.windowHalfWidth = level.dampenerWindow || 0.2;
        this.dampener.reset(level.dampenerBpm || (84 + level.id * 4));
      }
      resetKinematics(st);

      this._setupStepTarget(0);
      const firstBar = st.bars[level.sequence[0]];
      if (firstBar) this._pulseBarVisual(firstBar, 0.45);
    }

    _setupStepTarget(stepIndex) {
      const st = this.state;
      const level = st.level;
      st.stepIndex = stepIndex;
      st.activeRailIndex = st.rails.length > 0
        ? Math.min(st.rails.length - 1, Math.floor((stepIndex / Math.max(1, level.sequence.length)) * st.rails.length))
        : 0;
      st.targetBarIndex = level.sequence[stepIndex];
      st.nextBarIndex = stepIndex + 1 < level.sequence.length ? level.sequence[stepIndex + 1] : -1;
      st.targetTimer = level.targetDuration;
      st.holdTime = 0;
      st.holdProgress = 0;
      st.angleGate = MI.entities.createAngleGate(level, st.targetBarIndex, stepIndex);
      st.gem = MI.entities.createFloatingGem(st.bars, st.targetBarIndex, stepIndex);
    }

    // ---------------- Animation Loop ----------------
    startLoop() {
      if (this.rafId !== null) return;
      this.lastTime = performance.now();
      this.rafId = global.requestAnimationFrame(this._loop);
    }

    _loop(now) {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(C.MAX_DT, Math.max(0.001, rawDt));
      const mode = this.fsm.getState();

      if (mode === STATES.MENU || mode === STATES.LEVEL_SELECT) {
        this._updateMenuDemo(dt);
        this._renderFrame(this.menuRenderer || this.renderer);
      } else if (mode === STATES.GAMEPLAY) {
        this._updateGameplay(dt);
        this._renderFrame(this.renderer);
      } else {
        // PAUSED, VICTORY, GAME_OVER: keep visual stage alive without advancing simulation
        this.particles.update(dt * 0.45, this.settings.reducedMotion);
        this.state.elapsed += dt;
        this._renderFrame(this.renderer);
      }

      this.rafId = global.requestAnimationFrame(this._loop);
    }

    _renderFrame(targetRenderer) {
      targetRenderer.render(this.state, this.particles, this.settings);
    }

    // ---------------- Ambient Menu Simulation ----------------
    _updateMenuDemo(dt) {
      const st = this.state;
      st.elapsed += dt;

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

      const hoverBar = MI.entities.getBarAtX(st.bars, ball.x);
      if (hoverBar && Math.abs(ball.y) < 6 && st.elapsed - hoverBar.lastHitTime > 0.6) {
        hoverBar.lastHitTime = st.elapsed;
        this._pulseBarVisual(hoverBar, 0.72);
        const activeRenderer = this.menuRenderer || this.renderer;
        const pos = activeRenderer.beamToScreen(hoverBar.x, 0, st.tiltRad);
        this.particles.spawnRipple(pos.x, pos.y, C.COLORS.tealBright, 78, 1.6);
      }

      this._decayBars(dt);
      this.state.stagePulse = Math.max(0, this.state.stagePulse - dt * 1.4);
      this.particles.update(dt, this.settings.reducedMotion);
    }

    // ---------------- Active Gameplay Simulation ----------------
    _updateGameplay(dt) {
      const st = this.state;
      st.elapsed += dt;
      st.shake = Math.max(0, st.shake - dt * 2.8);
      st.stagePulse = Math.max(0, st.stagePulse - dt * 1.6);
      st.mutedCooldown = Math.max(0, st.mutedCooldown - dt);

      if (this.dampener) {
        this.dampener.update(dt);
        const tiltDir = this.input.getTiltDirection();
        const open = this.dampener.isWindowOpen();
        if (tiltDir !== 0) {
          this.dampener.recordAttempt(open);
        }
        // Apply inclinometer adjustment only during valid off-beat timing windows
        if (open || tiltDir === 0) {
          MI.physics.stepTilt(st, this.input, st.level, dt);
        } else {
          // Gently dampen tilt when player pushes outside the rhythm window
          MI.physics.stepTilt(st, this.input, st.level, dt * 0.18);
        }
        st.dampener = this.dampener;
      } else {
        MI.physics.stepTilt(st, this.input, st.level, dt);
      }
      if (MI.stability) {
        st.stability = MI.stability.evaluateNetwork(
          st.rails,
          st.tiltDeg,
          st.level.maxTiltDeg,
          st.level,
          st.ball.x
        );
      }
      if (MI.nodes) {
        if (st.dragNode) {
          const d = st.dragNode;
          d.node.x += (d.targetX - d.node.x) * Math.min(1, dt * 18);
          d.node.y += (d.targetY - d.node.y) * Math.min(1, dt * 18);
        }
        st.nodeReport = MI.nodes.detectCollisionsAndConflicts(st.nodes, st.railsById);
      }

      const targetBar = st.bars[st.targetBarIndex];
      const currentBar = MI.entities.getBarAtX(st.bars, st.ball.x);

      if (this.input.consumeStrike()) {
        this._handleStrikeAction(targetBar, currentBar);
      }

      const events = MI.physics.stepBall(st.ball, st, dt);
      this._handleWallEvents(events);
      this._handleBarCollisions(events, targetBar);
      this._handleAutoStrike(dt, targetBar);
      this._handleGemCollection();
      this._handleAngleGate(dt);

      st.targetTimer -= dt;
      if (st.targetTimer <= 0 && this.fsm.is(STATES.GAMEPLAY)) {
        this._handleMiss(targetBar);
      }

      this._decayBars(dt);
      this.particles.update(dt, this.settings.reducedMotion);
      this._pushHud(false);
    }

    _handleStrikeAction(targetBar, currentBar) {
      const st = this.state;
      if (targetBar && currentBar && currentBar.index === targetBar.index && st.ball.y < 42) {
        this._scoreTargetHit(targetBar, true);
        st.ball.vy = C.JUMP_VELOCITY * 0.78;
        st.ball.grounded = false;
        st.ball.squash = 0.24;
      } else if (st.ball.grounded || st.ball.y < 24) {
        st.ball.vy = C.JUMP_VELOCITY;
        st.ball.grounded = false;
        st.ball.squash = 0.2;
        if (currentBar && !currentBar.muted) {
          MI.audio.playBar(currentBar.freq, 0.42);
          this._pulseBarVisual(currentBar, 0.52);
        }
      }
    }

    _handleWallEvents(events) {
      if (!events.wallHit) return;
      MI.audio.playWallBounce(events.wallSpeed / 500);
      if (events.wallSpeed > C.WALL_SLAM_SPEED) {
        this._damageResonance(C.WALL_SLAM_PENALTY, false);
        this.state.shake = Math.max(this.state.shake, 0.45);
        const pos = this.renderer.beamToScreen(this.state.ball.x, this.state.ball.y + 18, this.state.tiltRad);
        this.particles.spawnSparks(pos.x, pos.y, C.COLORS.goldBright, 8, 120);
      }
    }

    _handleBarCollisions(events, targetBar) {
      const st = this.state;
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

      if (st.ball.grounded && contactBar && contactBar.muted && st.mutedCooldown <= 0) {
        this._hitMutedBar(contactBar);
      }
    }

    _handleAutoStrike(dt, targetBar) {
      const st = this.state;
      const contactBar = MI.entities.getBarAtX(st.bars, st.ball.x);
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
    }

    _handleGemCollection() {
      const st = this.state;
      if (!st.gem || st.gem.collected) return;
      const dx = st.ball.x - st.gem.x;
      const dy = st.ball.y + st.ball.radius - st.gem.y;
      if (dx * dx + dy * dy > (st.ball.radius + st.gem.radius + 8) ** 2) return;

      st.gem.collected = true;
      const gemPts = Math.round(C.GEM_BONUS * computeComboMultiplier(st.combo));
      st.score += gemPts;
      st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + 4);
      MI.audio.playGem();

      const gp = this.renderer.beamToScreen(st.gem.x, st.gem.y, st.tiltRad);
      this.particles.spawnSparks(gp.x, gp.y, C.COLORS.goldBright, 16, 180);
      this.particles.spawnPopup(gp.x, gp.y - 12, `GEM +${gemPts}`, C.COLORS.goldBright, 15);
    }

    _handleAngleGate(dt) {
      const st = this.state;
      const gate = st.angleGate;
      if (!gate || gate.completed) return;

      const inBand = st.tiltDeg >= gate.minDeg && st.tiltDeg <= gate.maxDeg;
      if (!inBand) {
        gate.holdTime = Math.max(0, gate.holdTime - dt * 0.5);
        return;
      }

      gate.holdTime += dt;
      if (gate.holdTime >= gate.requiredHold) {
        gate.completed = true;
        const bonus = Math.round(C.ANGLE_GATE_BONUS * computeComboMultiplier(st.combo));
        st.score += bonus;
        st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + 6);
        MI.audio.playGem();

        const pp = this.renderer.beamToScreen(0, 120, st.tiltRad);
        this.particles.spawnPopup(pp.x, pp.y, `CALIBRATED +${bonus}`, C.COLORS.tealBright, 17);
        this.particles.spawnRipple(
          this.renderer.pivotX,
          this.renderer.pivotY + 120 * this.renderer.scale,
          C.COLORS.tealBright,
          120,
          2.4
        );
      }
    }

    // ---------------- Scoring, Hazards & Phrase Outcomes ----------------
    _pulseBarVisual(bar, strength = 1) {
      bar.glow = Math.max(bar.glow, strength);
      bar.depress = Math.max(bar.depress, strength);
      bar.vibrate = Math.max(bar.vibrate, strength);
      this.state.stagePulse = Math.min(1, Math.max(this.state.stagePulse, strength * 0.65));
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
      const pts = Math.round(base * computeComboMultiplier(st.combo));
      st.score += pts;
      st.resonance = Math.min(C.MAX_RESONANCE, st.resonance + (isPerfect ? C.PERFECT_HEAL : C.GOOD_HEAL));

      MI.audio.playBar(bar.freq, isPerfect ? 0.96 : 0.78, { perfect: isPerfect });
      this._pulseBarVisual(bar, isPerfect ? 1.0 : 0.8);

      const pos = this.renderer.beamToScreen(bar.x, 18, st.tiltRad);
      const color = isPerfect ? C.COLORS.goldBright : C.COLORS.tealBright;
      this.particles.spawnRipple(pos.x, pos.y, color, isPerfect ? 132 : 98, isPerfect ? 3.0 : 2.2);
      this.particles.spawnSparks(pos.x, pos.y, color, isPerfect ? 20 : 12, isPerfect ? 220 : 155);
      this.particles.spawnPopup(
        pos.x,
        pos.y - 26,
        isPerfect ? `PERFECT +${pts}` : `+${pts}`,
        color,
        isPerfect ? 18 : 15
      );

      this._advancePhraseOrFinish();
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
      if (!this.fsm.is(STATES.GAMEPLAY)) return;
      this._advancePhraseOrFinish();
    }

    _advancePhraseOrFinish() {
      const st = this.state;
      const nextStep = st.stepIndex + 1;
      if (nextStep >= st.level.sequence.length) {
        // Prevent completion while the rail network is unstable, overloaded, or has node conflicts
        const hasNodeConflict = Boolean(st.nodeReport && st.nodeReport.hasConflicts);
        if (hasNodeConflict || (st.stability && !st.stability.stable)) {
          const msg = hasNodeConflict
            ? 'NODE CONFLICT! RESOLVE TO FINISH'
            : st.stability.overloaded
            ? 'OVERLOAD! STABILIZE TO FINISH'
            : 'UNSTABLE! LEVEL TO FINISH';
          this.particles.spawnPopup(this.renderer.pivotX, this.renderer.pivotY - 70, msg, C.COLORS.danger, 16);
          st.shake = Math.max(st.shake, 0.35);
          st.targetTimer = Math.max(st.targetTimer, 2.2);
          MI.audio.playMiss();
          this._pushHud(true);
          return;
        }
        this._finishVictory();
      } else {
        this._setupStepTarget(nextStep);
        this._pushHud(true);
      }
    }

    _damageResonance(amount, breakCombo) {
      const st = this.state;
      if (breakCombo) st.combo = 0;
      st.resonance = Math.max(0, st.resonance - amount);
      if (st.resonance <= 0) {
        this._finishGameOver();
      } else {
        this._pushHud(true);
      }
    }

    _finishVictory() {
      const st = this.state;
      const integrityBonus = Math.round(st.resonance * 4);
      const rhythmPct = this.dampener ? this.dampener.getAccuracyPct() : 100;
      const balancePct = st.stability ? st.stability.balancePct : 100;
      const rhythmBonus = Math.round(rhythmPct * 2.5);
      const stabilityBonus = Math.round(balancePct * 2);
      const moveBonus = Math.max(0, 300 - (st.moves || 0) * 18);
      st.score += integrityBonus + rhythmBonus + stabilityBonus + moveBonus;

      const stars = computeStarRating(st.score, st.level.starThresholds);
      const achievements = [];
      if (stars === 3) achievements.push('Virtuoso');
      if (rhythmPct >= 85) achievements.push('Off-Beat Master');
      if (balancePct >= 80) achievements.push('Steady Hand');
      if (st.level.id === 5) achievements.push('Grand Finale');

      const saved = MI.storage.saveLevelResult(st.level.id, st.score, stars, st.maxCombo);
      const result = {
        level: st.level,
        score: st.score,
        bestScore: saved.bestScore,
        stars,
        maxCombo: st.maxCombo,
        perfectCount: st.perfectCount,
        integrityBonus,
        rhythmPct,
        balancePct,
        moves: st.moves || 0,
        achievements
      };
      st.lastResult = result;
      st.stagePulse = 1;

      MI.audio.playVictory();
      this.particles.spawnRipple(this.renderer.pivotX, this.renderer.pivotY, C.COLORS.goldBright, 260, 3.2);
      this.particles.spawnSparks(this.renderer.pivotX, this.renderer.pivotY - 20, C.COLORS.goldBright, 30, 260);
      this.particles.spawnSparks(this.renderer.pivotX, this.renderer.pivotY - 20, C.COLORS.tealBright, 24, 240);

      // Grand Finale multi-ring firework animation on Level 5 completion
      if (st.level.id === 5) {
        const offsets = [-220, 0, 220];
        offsets.forEach((ox, idx) => {
          const cx = this.renderer.pivotX + ox;
          const cy = this.renderer.pivotY - 40 - (idx === 1 ? 50 : 0);
          this.particles.spawnRipple(cx, cy, idx % 2 === 0 ? C.COLORS.tealBright : C.COLORS.goldBright, 300, 3.6);
          this.particles.spawnSparks(cx, cy, idx % 2 === 0 ? C.COLORS.goldBright : C.COLORS.tealBright, 36, 310);
        });
        this.particles.spawnPopup(this.renderer.pivotX, this.renderer.pivotY - 110, 'GRAND FINALE COMPLETE!', C.COLORS.goldBright, 22);
      }

      this.fsm.transition(STATES.VICTORY, { reason: 'phrase_complete', result });
    }

    _finishGameOver() {
      const st = this.state;
      const result = {
        level: st.level,
        score: st.score,
        stepIndex: st.stepIndex,
        totalSteps: st.level.sequence.length
      };
      st.lastResult = result;

      MI.audio.playDefeat();
      this.fsm.transition(STATES.GAME_OVER, { reason: 'resonance_depleted', result });
    }

    // ---------------- HUD Snapshot ----------------
    snapshotHud() {
      const st = this.state;
      const targetBar = st.bars[st.targetBarIndex];
      return {
        levelId: st.level.id,
        levelTitle: st.level.title,
        score: st.score,
        combo: st.combo,
        mult: computeComboMultiplier(st.combo),
        resonance: st.resonance,
        tiltDeg: st.tiltDeg,
        moves: st.moves || 0,
        nodeCount: Array.isArray(st.nodes) ? st.nodes.length : 0,
        rhythmPct: this.dampener ? this.dampener.getAccuracyPct() : 100,
        rhythmOpen: this.dampener ? this.dampener.isWindowOpen() : true,
        balancePct: st.stability ? st.stability.balancePct : 100,
        stable: st.stability ? st.stability.stable : true,
        overloaded: st.stability ? st.stability.overloaded : false,
        overloadedRails: st.stability ? st.stability.overloadedRails : [],
        nodeConflict: st.nodeReport ? st.nodeReport.hasConflicts : false,
        nodeConflictText: (st.nodeReport && st.nodeReport.conflicts && st.nodeReport.conflicts[0])
          ? st.nodeReport.conflicts[0].message
          : '',
        targetNote: targetBar ? targetBar.label : '--',
        progressText: `${Math.min(st.stepIndex + 1, st.level.sequence.length)}/${st.level.sequence.length}`
      };
    }

    _pushHud(force) {
      if (!this.callbacks.onHudUpdate) return;
      const now = performance.now();
      if (!force && now - this.state.lastHudPush < 70) return;
      this.state.lastHudPush = now;
      this.callbacks.onHudUpdate(this.snapshotHud());
    }
  }

  MI.GameEngine = GameEngine;
})(window);

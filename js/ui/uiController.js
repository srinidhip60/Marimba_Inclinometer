/* ============================================================================
   MARIMBA INCLINOMETER — UI Controller (State-Driven, Reusable Helpers)
   Subscribes to MI.STATES: MENU, LEVEL_SELECT, GAMEPLAY, PAUSED, VICTORY, GAME_OVER
   HOW TO PLAY and SETTINGS act as non-destructive modal overlays.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const STATES = MI.STATES;

  // ---------------- Reusable View Helpers ----------------
  function renderStarSvg(filled, large = false) {
    return `
      <svg class="star ${filled ? 'is-filled' : ''} ${large ? 'star--lg' : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.4l2.92 5.91 6.53.95-4.73 4.6 1.12 6.5L12 17.29l-5.84 3.07 1.12-6.5-4.73-4.6 6.53-.95L12 2.4z"/>
      </svg>
    `;
  }

  function renderStarRow(count, large = false) {
    return [1, 2, 3].map((n) => renderStarSvg(count >= n, large)).join('');
  }

  function formatAngleDeg(deg) {
    const sign = deg > 0.04 ? '+' : '';
    return `${sign}${deg.toFixed(1)}°`;
  }

  function getMuteIconSvg(enabled) {
    return enabled
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  }

  function buildLevelCardMarkup(level, progress, unlocked = true) {
    const mutedBadge = level.mutedBars.length ? `<span>${level.mutedBars.length} muted</span>` : '';
    const swayBadge = level.swayAmp > 0 ? '<span>Tide Sway</span>' : '';
    const statusLabel = !unlocked
      ? 'LOCKED'
      : progress.bestScore > 0
      ? progress.bestScore.toLocaleString()
      : 'PLAY';
    return `
      <button type="button" class="level-card ${progress.completed ? 'is-completed' : ''} ${!unlocked ? 'is-locked' : ''}" data-level-id="${level.id}" ${!unlocked ? 'disabled aria-disabled="true"' : ''}>
        <div class="level-card__top">
          <span class="level-card__num">STAGE ${String(level.id).padStart(2, '0')}</span>
          <span class="pill ${level.id === 5 ? 'pill--gold' : ''}">${!unlocked ? 'Locked' : level.difficulty}</span>
        </div>
        <div class="level-card__title">${level.title}</div>
        <div class="level-card__meta">
          <span>${level.subtitle}</span>
          <span>${level.sequence.length} notes</span>
          <span>±${level.maxTiltDeg}°</span>
          ${mutedBadge}
          ${swayBadge}
        </div>
        <p class="level-card__desc">${level.description}</p>
        <div class="level-card__bottom">
          <div class="stars" aria-label="${progress.stars} of 3 stars">${renderStarRow(progress.stars)}</div>
          <span>${statusLabel}</span>
        </div>
      </button>
    `;
  }

  function bindHoldControl(button, onPress, onRelease) {
    if (!button) return;
    const press = (e) => {
      e.preventDefault();
      button.classList.add('is-pressed');
      onPress();
    };
    const release = () => {
      button.classList.remove('is-pressed');
      onRelease();
    };
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  }

  // ---------------- UI Controller ----------------
  class UIController {
    constructor(engine, menuScene) {
      this.engine = engine;
      this.menuScene = menuScene;
      this.activeOverlay = null; // null | 'howto' | 'settings'
      this.activeResultLevelId = 1;
      this.toastTimer = null;

      this._cacheElements();
      this._bindEvents();
      this._syncSettingsUI();
      this.refreshMenuStats();
      this.renderLevelSelect();
      this.syncToState(engine.getState());
    }

    _cacheElements() {
      this.screens = {
        menu: document.getElementById('screen-menu'),
        levels: document.getElementById('screen-levels'),
        howto: document.getElementById('screen-howto'),
        settings: document.getElementById('screen-settings'),
        pause: document.getElementById('screen-pause'),
        victory: document.getElementById('screen-victory'),
        defeat: document.getElementById('screen-defeat')
      };

      this.gameScreen = document.getElementById('screen-game');
      this.toast = document.getElementById('toast');

      // Menu summary
      this.menuStarsText = document.getElementById('menu-stars-text');
      this.menuCompletedText = document.getElementById('menu-completed-text');
      this.btnPlay = document.getElementById('btn-play');
      this.btnPlayLabel = document.getElementById('btn-play-label');

      // Level select
      this.levelGrid = document.getElementById('level-grid');
      this.levelsSummaryPill = document.getElementById('levels-summary-pill');

      // HUD
      this.hudLevelNum = document.getElementById('hud-level-num');
      this.hudLevelTitle = document.getElementById('hud-level-title');
      this.hudScore = document.getElementById('hud-score');
      this.hudCombo = document.getElementById('hud-combo');
      this.hudTarget = document.getElementById('hud-target');
      this.hudAngle = document.getElementById('hud-angle');
      this.hudBalance = document.getElementById('hud-balance');
      this.hudBalanceState = document.getElementById('hud-balance-state');
      this.hudNodes = document.getElementById('hud-nodes');
      this.hudMoves = document.getElementById('hud-moves');
      this.hudRhythm = document.getElementById('hud-rhythm');
      this.hudRhythmState = document.getElementById('hud-rhythm-state');
      this.overloadBanner = document.getElementById('overload-banner');
      this.overloadBannerText = document.getElementById('overload-banner-text');
      this.hudProgress = document.getElementById('hud-progress');
      this.hudResonanceFill = document.getElementById('hud-resonance-fill');
      this.hudResonanceText = document.getElementById('hud-resonance-text');

      // Audio quick mute buttons
      this.btnQuickMute = document.getElementById('btn-quick-mute');
      this.btnHudMute = document.getElementById('btn-hud-mute');

      // Settings controls
      this.settingVolume = document.getElementById('setting-volume');
      this.settingVolumeVal = document.getElementById('setting-volume-val');
      this.settingMusic = document.getElementById('setting-music');
      this.settingMusicVal = document.getElementById('setting-music-val');
      this.settingSfx = document.getElementById('setting-sfx');
      this.settingSens = document.getElementById('setting-sensitivity');
      this.settingSensVal = document.getElementById('setting-sensitivity-val');
      this.settingInvert = document.getElementById('setting-invert');
      this.settingNoteNames = document.getElementById('setting-notes');
      this.settingTrajectory = document.getElementById('setting-trajectory');
      this.settingReducedMotion = document.getElementById('setting-reduced-motion');
      this.controlModeBtns = document.querySelectorAll('[data-control-mode]');

      // Victory & game over
      this.victoryTitle = document.getElementById('victory-title');
      this.victorySubtitle = document.getElementById('victory-subtitle');
      this.victoryStars = document.getElementById('victory-stars');
      this.victoryScore = document.getElementById('victory-score');
      this.victoryBest = document.getElementById('victory-best');
      this.victoryCombo = document.getElementById('victory-combo');
      this.btnNextLevel = document.getElementById('btn-next-level');

      this.defeatSubtitle = document.getElementById('defeat-subtitle');
      this.defeatScore = document.getElementById('defeat-score');
      this.defeatProgress = document.getElementById('defeat-progress');
    }

    _bindEvents() {
      this._bindMenuEvents();
      this._bindGameplayHudEvents();
      this._bindOverlayEvents();
      this._bindSettingsEvents();
      this._bindTouchControls();
    }

    _bindMenuEvents() {
      this.btnPlay.addEventListener('click', () => {
        MI.audio.playUiClick(true);
        const summary = MI.storage.getSummary(MI.LEVELS.length);
        this.engine.startLevel(summary.nextLevelId, 'menu_play');
      });

      document.getElementById('btn-level-select').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.engine.goToLevelSelect('menu_level_select');
      });

      document.getElementById('btn-how-to-play').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.openOverlay('howto');
      });

      document.getElementById('btn-settings').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.openOverlay('settings');
      });

      const emblem = document.getElementById('menu-emblem');
      if (emblem) {
        emblem.addEventListener('click', () => this.menuScene.triggerEmblemChime());
      }

      document.querySelectorAll('.menu-nav .btn').forEach((btn) => {
        btn.addEventListener('pointerenter', () => this.menuScene.playHoverNote());
      });

      document.getElementById('btn-howto-play-now').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.closeOverlay();
        const summary = MI.storage.getSummary(MI.LEVELS.length);
        this.engine.startLevel(summary.nextLevelId, 'howto_play');
      });
    }

    _bindGameplayHudEvents() {
      // Quick mute buttons (menu & HUD)
      [this.btnQuickMute, this.btnHudMute].forEach((btn) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
          const next = !MI.storage.getSettings().sfxEnabled;
          const updated = MI.storage.updateSetting('sfxEnabled', next);
          this.engine.applySettings(updated);
          this._syncSettingsUI();
          this.showToast(next ? 'Audio Enabled' : 'Audio Muted');
          if (next) MI.audio.playUiClick(true);
        });
      });

      document.getElementById('btn-hud-pause').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.pauseGame('hud_pause');
      });

      document.getElementById('btn-hud-restart').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.restartLevel();
      });

      document.getElementById('btn-hud-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.closeOverlay();
        this.engine.goToMenu('hud_menu');
      });
    }

    _bindOverlayEvents() {
      // Back / close buttons work for both LEVEL_SELECT state and modal overlays
      document.querySelectorAll('[data-close-to-menu]').forEach((btn) => {
        btn.addEventListener('click', () => {
          MI.audio.playUiClick(false);
          if (this.activeOverlay) {
            this.closeOverlay();
          } else if (this.engine.getState() === STATES.LEVEL_SELECT) {
            this.engine.goToMenu('close_level_select');
          } else {
            this.engine.goToMenu('close_button');
          }
        });
      });

      // PAUSED overlay controls
      document.getElementById('btn-resume').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.engine.resumeGame('pause_resume');
      });

      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.restartLevel();
      });

      document.getElementById('btn-pause-settings').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.openOverlay('settings');
      });

      document.getElementById('btn-pause-levels').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.closeOverlay();
        this.engine.goToLevelSelect('pause_levels');
      });

      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.closeOverlay();
        this.engine.goToMenu('pause_menu');
      });

      // VICTORY overlay controls
      this.btnNextLevel.addEventListener('click', () => {
        MI.audio.playUiClick(true);
        const nextId = this.activeResultLevelId < MI.LEVELS.length ? this.activeResultLevelId + 1 : 1;
        this.engine.startLevel(nextId, 'next_stage');
      });

      document.getElementById('btn-victory-replay').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.startLevel(this.activeResultLevelId, 'replay');
      });

      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.goToMenu('victory_menu');
      });

      // GAME_OVER overlay controls
      document.getElementById('btn-defeat-retry').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.engine.startLevel(this.activeResultLevelId, 'retry');
      });

      document.getElementById('btn-defeat-levels').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.goToLevelSelect('gameover_levels');
      });
    }

    _bindSettingsEvents() {
      const updateAndApply = (key, value) => {
        const updated = MI.storage.updateSetting(key, value);
        this.engine.applySettings(updated);
        return updated;
      };

      this.settingVolume.addEventListener('input', () => {
        updateAndApply('masterVolume', Number(this.settingVolume.value) / 100);
        this.settingVolumeVal.textContent = `${this.settingVolume.value}%`;
      });

      this.settingVolume.addEventListener('change', () => {
        MI.audio.playBar(523.25, 0.5);
      });

      if (this.settingMusic) {
        this.settingMusic.addEventListener('input', () => {
          updateAndApply('musicVolume', Number(this.settingMusic.value) / 100);
          this.settingMusicVal.textContent = `${this.settingMusic.value}%`;
        });
      }

      this.settingSfx.addEventListener('change', () => {
        const updated = updateAndApply('sfxEnabled', this.settingSfx.checked);
        this._updateMuteIcons(updated.sfxEnabled);
        if (updated.sfxEnabled) MI.audio.playUiClick(true);
      });

      this.settingSens.addEventListener('input', () => {
        const val = Number(this.settingSens.value) / 100;
        updateAndApply('tiltSensitivity', val);
        this.settingSensVal.textContent = `${val.toFixed(2)}×`;
      });

      this.settingInvert.addEventListener('change', () => {
        updateAndApply('invertTilt', this.settingInvert.checked);
      });

      this.settingNoteNames.addEventListener('change', () => {
        updateAndApply('showNoteNames', this.settingNoteNames.checked);
      });

      this.settingTrajectory.addEventListener('change', () => {
        updateAndApply('showTrajectory', this.settingTrajectory.checked);
      });

      this.settingReducedMotion.addEventListener('change', () => {
        updateAndApply('reducedMotion', this.settingReducedMotion.checked);
      });

      this.controlModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          MI.audio.playUiClick(false);
          const mode = btn.dataset.controlMode;
          updateAndApply('controlMode', mode);
          this._syncControlModeButtons(mode);
        });
      });

      document.getElementById('btn-reset-progress').addEventListener('click', () => {
        MI.storage.resetProgress();
        this.refreshMenuStats();
        this.renderLevelSelect();
        this.showToast('Progress Reset');
        MI.audio.playUiClick(false);
      });
    }

    _bindTouchControls() {
      bindHoldControl(
        document.getElementById('btn-tilt-left'),
        () => this.engine.input.setTouchTilt('left', true),
        () => this.engine.input.setTouchTilt('left', false)
      );
      bindHoldControl(
        document.getElementById('btn-tilt-right'),
        () => this.engine.input.setTouchTilt('right', true),
        () => this.engine.input.setTouchTilt('right', false)
      );
      bindHoldControl(
        document.getElementById('btn-strike'),
        () => this.engine.input.triggerStrike(),
        () => {}
      );
    }

    // ---------------- State & Overlay Synchronization ----------------
    handleStateChange(nextState, prevState, payload = {}) {
      // Clear any modal overlay when transitioning between primary game states
      this.activeOverlay = null;

      if (nextState === STATES.MENU) {
        this.refreshMenuStats();
      } else if (nextState === STATES.LEVEL_SELECT) {
        this.renderLevelSelect();
      } else if (nextState === STATES.VICTORY && payload.result) {
        this._populateVictory(payload.result);
      } else if (nextState === STATES.GAME_OVER && payload.result) {
        this._populateGameOver(payload.result);
      }

      this.syncToState(nextState);
    }

    handleEscapeKey() {
      // Priority 1: close How To Play or Settings modal overlay
      if (this.activeOverlay) {
        this.closeOverlay();
        return;
      }
      const state = this.engine.getState();
      if (state === STATES.GAMEPLAY || state === STATES.PAUSED) {
        this.engine.togglePause();
      } else if (state === STATES.LEVEL_SELECT) {
        this.engine.goToMenu('escape_key');
      }
    }

    openOverlay(name) {
      if (name !== 'howto' && name !== 'settings') return;
      this.activeOverlay = name;
      this.syncToState(this.engine.getState());
    }

    closeOverlay() {
      if (!this.activeOverlay) return;
      this.activeOverlay = null;
      this.syncToState(this.engine.getState());
    }

    syncToState(state) {
      const overlay = this.activeOverlay;
      const inGameFamily =
        state === STATES.GAMEPLAY ||
        state === STATES.PAUSED ||
        state === STATES.VICTORY ||
        state === STATES.GAME_OVER;

      // Primary screen visibility mirrors the exact canonical state
      const visibility = {
        menu: state === STATES.MENU && !overlay,
        levels: state === STATES.LEVEL_SELECT && !overlay,
        howto: overlay === 'howto',
        settings: overlay === 'settings',
        pause: state === STATES.PAUSED && !overlay,
        victory: state === STATES.VICTORY && !overlay,
        defeat: state === STATES.GAME_OVER && !overlay
      };

      Object.entries(this.screens).forEach(([key, el]) => {
        if (el) el.classList.toggle('is-active', Boolean(visibility[key]));
      });

      if (this.gameScreen) {
        this.gameScreen.classList.toggle('is-active', inGameFamily);
      }

      this.menuScene.setActive(state === STATES.MENU && !overlay);
    }

    // ---------------- View Population Helpers ----------------
    _syncSettingsUI() {
      const s = MI.storage.getSettings();
      const volPct = Math.round(s.masterVolume * 100);
      this.settingVolume.value = String(volPct);
      this.settingVolumeVal.textContent = `${volPct}%`;
      if (this.settingMusic) {
        const musPct = Math.round((s.musicVolume !== undefined ? s.musicVolume : 0.45) * 100);
        this.settingMusic.value = String(musPct);
        this.settingMusicVal.textContent = `${musPct}%`;
      }
      this.settingSfx.checked = Boolean(s.sfxEnabled);

      const sensPct = Math.round(s.tiltSensitivity * 100);
      this.settingSens.value = String(sensPct);
      this.settingSensVal.textContent = `${s.tiltSensitivity.toFixed(2)}×`;

      this.settingInvert.checked = Boolean(s.invertTilt);
      this.settingNoteNames.checked = Boolean(s.showNoteNames);
      this.settingTrajectory.checked = Boolean(s.showTrajectory);
      this.settingReducedMotion.checked = Boolean(s.reducedMotion);
      this._syncControlModeButtons(s.controlMode);
      this._updateMuteIcons(s.sfxEnabled);
    }

    _syncControlModeButtons(mode) {
      this.controlModeBtns.forEach((btn) => {
        btn.classList.toggle('is-selected', btn.dataset.controlMode === mode);
      });
    }

    _updateMuteIcons(enabled) {
      const icon = getMuteIconSvg(enabled);
      [this.btnQuickMute, this.btnHudMute].forEach((btn) => {
        if (!btn) return;
        btn.innerHTML = icon;
        btn.setAttribute('aria-label', enabled ? 'Mute audio' : 'Unmute audio');
        btn.title = enabled ? 'Mute audio' : 'Unmute audio';
      });
    }

    refreshMenuStats() {
      const summary = MI.storage.getSummary(MI.LEVELS.length);
      this.menuStarsText.textContent = `${summary.totalStars} / ${summary.maxStars}`;
      this.menuCompletedText.textContent = `${summary.completedCount}/${summary.totalLevels}`;
      if (this.btnPlayLabel) {
        this.btnPlayLabel.textContent = summary.completedCount > 0 && summary.completedCount < summary.totalLevels
          ? `Play Stage ${summary.nextLevelId}`
          : 'Play';
      }
    }

    renderLevelSelect() {
      const campaignLevels = MI.LEVELS.slice(0, 5);
      const summary = MI.storage.getSummary(campaignLevels.length);
      if (this.levelsSummaryPill) {
        this.levelsSummaryPill.textContent = `${summary.totalStars} / ${summary.maxStars} Stars`;
      }

      this.levelGrid.innerHTML = campaignLevels
        .map((level) => buildLevelCardMarkup(
          level,
          MI.storage.getLevelProgress(level.id),
          MI.storage.isLevelUnlocked(level.id)
        ))
        .join('');

      this.levelGrid.querySelectorAll('.level-card:not(.is-locked)').forEach((card) => {
        card.addEventListener('click', () => {
          MI.audio.playUiClick(true);
          this.engine.startLevel(Number(card.dataset.levelId), 'level_select_card');
        });
      });
    }

    onHudUpdate(data) {
      this.hudLevelNum.textContent = `STAGE ${String(data.levelId).padStart(2, '0')}`;
      this.hudLevelTitle.textContent = data.levelTitle;
      this.hudScore.textContent = data.score.toLocaleString();
      this.hudCombo.textContent = data.combo > 0 ? `${data.combo} · ${data.mult.toFixed(1)}×` : '0 · 1.0×';
      this.hudTarget.textContent = data.targetNote;
      if (this.hudAngle && typeof data.tiltDeg === 'number') {
        this.hudAngle.textContent = formatAngleDeg(data.tiltDeg);
      }
      if (this.hudNodes && typeof data.nodeCount === 'number') {
        this.hudNodes.textContent = String(data.nodeCount);
      }
      if (this.hudMoves && typeof data.moves === 'number') {
        this.hudMoves.textContent = `Moves ${data.moves}`;
      }
      if (this.hudRhythm && typeof data.rhythmPct === 'number') {
        this.hudRhythm.textContent = `${data.rhythmPct}%`;
        if (this.hudRhythmState) {
          this.hudRhythmState.textContent = data.rhythmOpen ? 'Open' : 'Locked';
        }
      }
      if (this.hudBalance && typeof data.balancePct === 'number') {
        this.hudBalance.textContent = `${data.balancePct}%`;
        this.hudBalance.classList.remove('hud-card__value--teal', 'hud-card__value--warn', 'hud-card__value--danger');
        if (data.overloaded || !data.stable) {
          this.hudBalance.classList.add('hud-card__value--danger');
          if (this.hudBalanceState) this.hudBalanceState.textContent = data.overloaded ? 'Overload' : 'Unstable';
        } else if (data.balancePct < 75) {
          this.hudBalance.classList.add('hud-card__value--warn');
          if (this.hudBalanceState) this.hudBalanceState.textContent = 'Caution';
        } else {
          this.hudBalance.classList.add('hud-card__value--teal');
          if (this.hudBalanceState) this.hudBalanceState.textContent = 'Stable';
        }
      }
      if (this.overloadBanner) {
        const showAlert = Boolean(data.overloaded || data.stable === false || data.nodeConflict);
        this.overloadBanner.classList.toggle('is-visible', showAlert);
        if (showAlert && this.overloadBannerText) {
          if (data.nodeConflict) {
            this.overloadBannerText.textContent = data.nodeConflictText || 'CHARGE CONFLICT DETECTED ON RAIL';
          } else {
            const list = Array.isArray(data.overloadedRails) && data.overloadedRails.length
              ? ` (${data.overloadedRails.join(', ')})`
              : '';
            this.overloadBannerText.textContent = data.overloaded
              ? `RAIL OVERLOAD${list} — LEVEL INCLINOMETER`
              : 'NETWORK UNSTABLE — STABILIZE TO COMPLETE';
          }
        }
      }
      this.hudProgress.textContent = `Note ${data.progressText}`;

      const pct = Math.max(0, Math.min(100, Math.round(data.resonance)));
      this.hudResonanceFill.style.width = `${pct}%`;
      this.hudResonanceFill.classList.toggle('is-low', pct < 32);
      this.hudResonanceText.textContent = `${pct}%`;
    }

    _populateVictory(res) {
      this.activeResultLevelId = res.level.id;
      this.victoryTitle.textContent = res.level.title;
      const achText = Array.isArray(res.achievements) && res.achievements.length
        ? ` · ${res.achievements.join(', ')}`
        : '';
      this.victorySubtitle.textContent = `Rhythm ${res.rhythmPct ?? 100}% · Balance ${res.balancePct ?? 100}% · Moves ${res.moves ?? 0}${achText}`;
      this.victoryStars.innerHTML = renderStarRow(res.stars, true);
      this.victoryScore.textContent = res.score.toLocaleString();
      this.victoryBest.textContent = res.bestScore.toLocaleString();
      this.victoryCombo.textContent = `${res.maxCombo}×`;
      this.btnNextLevel.textContent = res.level.id < MI.LEVELS.length ? 'Next Stage' : 'Play Encore';
      this.refreshMenuStats();
      this.renderLevelSelect();
    }

    _populateGameOver(res) {
      this.activeResultLevelId = res.level.id;
      this.defeatSubtitle.textContent = `Resonance faded on Stage ${res.level.id} (${res.level.title}). Steady the inclinometer and try again.`;
      this.defeatScore.textContent = res.score.toLocaleString();
      this.defeatProgress.textContent = `${res.stepIndex}/${res.totalSteps}`;
    }

    showToast(message) {
      if (!this.toast) return;
      this.toast.textContent = message;
      this.toast.classList.add('is-visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => this.toast.classList.remove('is-visible'), 2100);
    }
  }

  MI.UIController = UIController;
})(window);

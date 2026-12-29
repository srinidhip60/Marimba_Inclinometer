/* ============================================================================
   MARIMBA INCLINOMETER — UI Controller & Screen Navigation
   Manages Main Menu, Level Select, How To Play, Settings, HUD, Pause & Results.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  const STAR_SVG = (filled, large = false) => `
    <svg class="star ${filled ? 'is-filled' : ''} ${large ? 'star--lg' : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.4l2.92 5.91 6.53.95-4.73 4.6 1.12 6.5L12 17.29l-5.84 3.07 1.12-6.5-4.73-4.6 6.53-.95L12 2.4z"/>
    </svg>
  `;

  class UIController {
    constructor(engine, menuScene) {
      this.engine = engine;
      this.menuScene = menuScene;
      this.currentScreen = 'menu';
      this.lastModalReturn = 'menu';
      this.toastTimer = null;
      this.activeResultLevelId = 1;

      this._cacheElements();
      this._bindEvents();
      this._syncSettingsUI();
      this.refreshMenuStats();
      this.renderLevelSelect();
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

      // Level select grid
      this.levelGrid = document.getElementById('level-grid');
      this.levelsSummaryPill = document.getElementById('levels-summary-pill');

      // HUD
      this.hudLevelNum = document.getElementById('hud-level-num');
      this.hudLevelTitle = document.getElementById('hud-level-title');
      this.hudScore = document.getElementById('hud-score');
      this.hudCombo = document.getElementById('hud-combo');
      this.hudTarget = document.getElementById('hud-target');
      this.hudAngle = document.getElementById('hud-angle');
      this.hudProgress = document.getElementById('hud-progress');
      this.hudResonanceFill = document.getElementById('hud-resonance-fill');
      this.hudResonanceText = document.getElementById('hud-resonance-text');

      // Audio quick mute icon
      this.btnQuickMute = document.getElementById('btn-quick-mute');
      this.btnHudMute = document.getElementById('btn-hud-mute');

      // Settings controls
      this.settingVolume = document.getElementById('setting-volume');
      this.settingVolumeVal = document.getElementById('setting-volume-val');
      this.settingSfx = document.getElementById('setting-sfx');
      this.settingSens = document.getElementById('setting-sensitivity');
      this.settingSensVal = document.getElementById('setting-sensitivity-val');
      this.settingInvert = document.getElementById('setting-invert');
      this.settingNoteNames = document.getElementById('setting-notes');
      this.settingTrajectory = document.getElementById('setting-trajectory');
      this.settingReducedMotion = document.getElementById('setting-reduced-motion');
      this.controlModeBtns = document.querySelectorAll('[data-control-mode]');

      // Victory & defeat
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
      // Main Menu primary buttons
      this.btnPlay.addEventListener('click', () => {
        MI.audio.playUiClick(true);
        const summary = MI.storage.getSummary(MI.LEVELS.length);
        this.launchLevel(summary.nextLevelId);
      });

      document.getElementById('btn-level-select').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.renderLevelSelect();
        this.showScreen('levels');
      });

      document.getElementById('btn-how-to-play').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.showScreen('howto');
      });

      document.getElementById('btn-settings').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.lastModalReturn = 'menu';
        this.showScreen('settings');
      });

      // Emblem chime Easter egg
      const emblem = document.getElementById('menu-emblem');
      if (emblem) {
        emblem.addEventListener('click', () => this.menuScene.triggerEmblemChime());
      }

      // Hover sound cues on main menu navigation buttons
      document.querySelectorAll('.menu-nav .btn').forEach((btn) => {
        btn.addEventListener('pointerenter', () => this.menuScene.playHoverNote());
      });

      // Back / close buttons
      document.querySelectorAll('[data-close-to-menu]').forEach((btn) => {
        btn.addEventListener('click', () => {
          MI.audio.playUiClick(false);
          if (this.currentScreen === 'settings' && this.lastModalReturn === 'pause') {
            this.showScreen('pause');
          } else {
            this.showScreen('menu');
          }
        });
      });

      document.getElementById('btn-howto-play-now').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        const summary = MI.storage.getSummary(MI.LEVELS.length);
        this.launchLevel(summary.nextLevelId);
      });

      // Quick mute toggles (menu & HUD)
      [this.btnQuickMute, this.btnHudMute].forEach((btn) => {
        if (!btn) return;
        btn.addEventListener('click', () => {
          const settings = MI.storage.getSettings();
          const next = !settings.sfxEnabled;
          const updated = MI.storage.updateSetting('sfxEnabled', next);
          this.engine.applySettings(updated);
          this._syncSettingsUI();
          this.showToast(next ? 'Audio Enabled' : 'Audio Muted');
          if (next) MI.audio.playUiClick(true);
        });
      });

      // HUD buttons
      document.getElementById('btn-hud-pause').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.pause();
      });

      document.getElementById('btn-hud-restart').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.launchLevel(this.engine.state.level.id);
      });

      document.getElementById('btn-hud-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.goHome();
      });

      // Pause overlay buttons
      document.getElementById('btn-resume').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.engine.resume();
      });

      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.launchLevel(this.engine.state.level.id);
      });

      document.getElementById('btn-pause-settings').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.lastModalReturn = 'pause';
        this.showScreen('settings');
      });

      document.getElementById('btn-pause-levels').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.returnToMenu();
        this.renderLevelSelect();
        this.showScreen('levels');
      });

      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.goHome();
      });

      // Victory buttons
      this.btnNextLevel.addEventListener('click', () => {
        MI.audio.playUiClick(true);
        const nextId = this.activeResultLevelId < MI.LEVELS.length ? this.activeResultLevelId + 1 : 1;
        this.launchLevel(nextId);
      });

      document.getElementById('btn-victory-replay').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.launchLevel(this.activeResultLevelId);
      });

      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.goHome();
      });

      // Defeat buttons
      document.getElementById('btn-defeat-retry').addEventListener('click', () => {
        MI.audio.playUiClick(true);
        this.launchLevel(this.activeResultLevelId);
      });

      document.getElementById('btn-defeat-levels').addEventListener('click', () => {
        MI.audio.playUiClick(false);
        this.engine.returnToMenu();
        this.renderLevelSelect();
        this.showScreen('levels');
      });

      // Settings listeners
      this.settingVolume.addEventListener('input', () => {
        const val = Number(this.settingVolume.value) / 100;
        const updated = MI.storage.updateSetting('masterVolume', val);
        this.engine.applySettings(updated);
        this.settingVolumeVal.textContent = `${this.settingVolume.value}%`;
      });

      this.settingVolume.addEventListener('change', () => {
        MI.audio.playBar(523.25, 0.5);
      });

      this.settingSfx.addEventListener('change', () => {
        const updated = MI.storage.updateSetting('sfxEnabled', this.settingSfx.checked);
        this.engine.applySettings(updated);
        this._updateMuteIcons(updated.sfxEnabled);
        if (updated.sfxEnabled) MI.audio.playUiClick(true);
      });

      this.settingSens.addEventListener('input', () => {
        const val = Number(this.settingSens.value) / 100;
        const updated = MI.storage.updateSetting('tiltSensitivity', val);
        this.engine.applySettings(updated);
        this.settingSensVal.textContent = `${val.toFixed(2)}×`;
      });

      this.settingInvert.addEventListener('change', () => {
        const updated = MI.storage.updateSetting('invertTilt', this.settingInvert.checked);
        this.engine.applySettings(updated);
      });

      this.settingNoteNames.addEventListener('change', () => {
        const updated = MI.storage.updateSetting('showNoteNames', this.settingNoteNames.checked);
        this.engine.applySettings(updated);
      });

      this.settingTrajectory.addEventListener('change', () => {
        const updated = MI.storage.updateSetting('showTrajectory', this.settingTrajectory.checked);
        this.engine.applySettings(updated);
      });

      this.settingReducedMotion.addEventListener('change', () => {
        const updated = MI.storage.updateSetting('reducedMotion', this.settingReducedMotion.checked);
        this.engine.applySettings(updated);
      });

      this.controlModeBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          MI.audio.playUiClick(false);
          const mode = btn.dataset.controlMode;
          const updated = MI.storage.updateSetting('controlMode', mode);
          this.engine.applySettings(updated);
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

      // Touch / On-screen Tilt & Strike buttons
      this._bindTouchHoldButton('btn-tilt-left', 'left');
      this._bindTouchHoldButton('btn-tilt-right', 'right');

      const strikeBtn = document.getElementById('btn-strike');
      if (strikeBtn) {
        const trigger = (e) => {
          e.preventDefault();
          strikeBtn.classList.add('is-pressed');
          this.engine.input.triggerStrike();
        };
        const release = () => strikeBtn.classList.remove('is-pressed');
        strikeBtn.addEventListener('pointerdown', trigger);
        strikeBtn.addEventListener('pointerup', release);
        strikeBtn.addEventListener('pointerleave', release);
        strikeBtn.addEventListener('pointercancel', release);
      }
    }

    _bindTouchHoldButton(id, dir) {
      const btn = document.getElementById(id);
      if (!btn) return;
      const start = (e) => {
        e.preventDefault();
        btn.classList.add('is-pressed');
        this.engine.input.setTouchTilt(dir, true);
      };
      const end = () => {
        btn.classList.remove('is-pressed');
        this.engine.input.setTouchTilt(dir, false);
      };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', end);
      btn.addEventListener('pointerleave', end);
      btn.addEventListener('pointercancel', end);
    }

    _syncSettingsUI() {
      const s = MI.storage.getSettings();
      const volPct = Math.round(s.masterVolume * 100);
      this.settingVolume.value = String(volPct);
      this.settingVolumeVal.textContent = `${volPct}%`;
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
      const icon = enabled
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
      [this.btnQuickMute, this.btnHudMute].forEach((btn) => {
        if (!btn) return;
        btn.innerHTML = icon;
        btn.setAttribute('aria-label', enabled ? 'Mute audio' : 'Unmute audio');
        btn.title = enabled ? 'Mute audio' : 'Unmute audio';
      });
    }

    showScreen(name) {
      this.currentScreen = name;
      // Keep the 1280x720 gameplay scene mounted beneath pause / result / pause-settings overlays
      const keepGameVisible =
        name === 'playing' ||
        name === 'pause' ||
        name === 'victory' ||
        name === 'defeat' ||
        (name === 'settings' && this.lastModalReturn === 'pause');

      Object.entries(this.screens).forEach(([key, el]) => {
        if (el) el.classList.toggle('is-active', key === name);
      });

      if (this.gameScreen) {
        this.gameScreen.classList.toggle('is-active', keepGameVisible);
      }
      this.menuScene.setActive(name === 'menu');

      if (name === 'menu') {
        this.refreshMenuStats();
      }
    }

    goHome() {
      this.engine.returnToMenu();
      this.showScreen('menu');
    }

    launchLevel(levelId) {
      this.activeResultLevelId = levelId;
      this.showScreen('playing');
      this.engine.startLevel(levelId);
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
      const summary = MI.storage.getSummary(MI.LEVELS.length);
      if (this.levelsSummaryPill) {
        this.levelsSummaryPill.textContent = `${summary.totalStars} / ${summary.maxStars} Stars`;
      }

      this.levelGrid.innerHTML = MI.LEVELS.map((level) => {
        const p = MI.storage.getLevelProgress(level.id);
        const starsHtml = [1, 2, 3].map((n) => STAR_SVG(p.stars >= n)).join('');
        const mutedBadge = level.mutedBars.length ? `<span>${level.mutedBars.length} muted</span>` : '';
        const swayBadge = level.swayAmp > 0 ? '<span>Tide Sway</span>' : '';

        return `
          <button type="button" class="level-card ${p.completed ? 'is-completed' : ''}" data-level-id="${level.id}">
            <div class="level-card__top">
              <span class="level-card__num">STAGE ${String(level.id).padStart(2, '0')}</span>
              <span class="pill ${level.id >= 6 ? 'pill--gold' : ''}">${level.difficulty}</span>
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
              <div class="stars" aria-label="${p.stars} of 3 stars">${starsHtml}</div>
              <span>${p.bestScore > 0 ? p.bestScore.toLocaleString() : 'NEW'}</span>
            </div>
          </button>
        `;
      }).join('');

      this.levelGrid.querySelectorAll('.level-card').forEach((card) => {
        card.addEventListener('click', () => {
          MI.audio.playUiClick(true);
          this.launchLevel(Number(card.dataset.levelId));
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
        const sign = data.tiltDeg > 0.04 ? '+' : '';
        this.hudAngle.textContent = `${sign}${data.tiltDeg.toFixed(1)}°`;
      }
      this.hudProgress.textContent = `Note ${data.progressText}`;

      const pct = Math.max(0, Math.min(100, Math.round(data.resonance)));
      this.hudResonanceFill.style.width = `${pct}%`;
      this.hudResonanceFill.classList.toggle('is-low', pct < 32);
      this.hudResonanceText.textContent = `${pct}%`;
    }

    onPause() {
      this.showScreen('pause');
    }

    onResume() {
      this.showScreen('playing');
    }

    onVictory(res) {
      this.activeResultLevelId = res.level.id;
      this.victoryTitle.textContent = res.level.title;
      this.victorySubtitle.textContent = `Resonance preserved · +${res.integrityBonus} integrity bonus · ${res.perfectCount} perfect strikes`;
      this.victoryStars.innerHTML = [1, 2, 3].map((n) => STAR_SVG(res.stars >= n, true)).join('');
      this.victoryScore.textContent = res.score.toLocaleString();
      this.victoryBest.textContent = res.bestScore.toLocaleString();
      this.victoryCombo.textContent = `${res.maxCombo}×`;
      this.btnNextLevel.textContent = res.level.id < MI.LEVELS.length ? 'Next Stage' : 'Play Encore';
      this.refreshMenuStats();
      this.renderLevelSelect();
      this.showScreen('victory');
    }

    onDefeat(res) {
      this.activeResultLevelId = res.level.id;
      this.defeatSubtitle.textContent = `Resonance faded on Stage ${res.level.id} (${res.level.title}). Steady the inclinometer and try again.`;
      this.defeatScore.textContent = res.score.toLocaleString();
      this.defeatProgress.textContent = `${res.stepIndex}/${res.totalSteps}`;
      this.showScreen('defeat');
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

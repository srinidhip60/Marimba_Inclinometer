/* ============================================================================
   MARIMBA INCLINOMETER — Persistent Storage (Settings, Best Scores & Stars)
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const { STORAGE_KEY, DEFAULT_SETTINGS } = MI.CONSTANTS;

  function defaultData() {
    return {
      settings: Object.assign({}, DEFAULT_SETTINGS),
      progress: {}, // { [levelId]: { bestScore, stars, completed, bestCombo } }
      lastLevelId: 1
    };
  }

  class StorageManager {
    constructor() {
      this.data = this._load();
    }

    _load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (!raw) return defaultData();
        const parsed = JSON.parse(raw);
        return {
          settings: Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {}),
          progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
          lastLevelId: Number(parsed.lastLevelId) || 1
        };
      } catch (err) {
        return defaultData();
      }
    }

    _save() {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (err) {
        // Ignore quota/privacy-mode errors gracefully
      }
    }

    getSettings() {
      return Object.assign({}, this.data.settings);
    }

    updateSetting(key, value) {
      this.data.settings[key] = value;
      this._save();
      return this.getSettings();
    }

    getLevelProgress(levelId) {
      return this.data.progress[levelId] || {
        bestScore: 0,
        stars: 0,
        completed: false,
        bestCombo: 0
      };
    }

    saveLevelResult(levelId, score, stars, bestCombo) {
      const prev = this.getLevelProgress(levelId);
      const next = {
        bestScore: Math.max(prev.bestScore, Math.round(score)),
        stars: Math.max(prev.stars, stars),
        completed: true,
        bestCombo: Math.max(prev.bestCombo || 0, bestCombo || 0)
      };
      this.data.progress[levelId] = next;
      this.data.lastLevelId = levelId;
      this._save();
      return next;
    }

    getSummary(totalLevels) {
      let totalStars = 0;
      let completedCount = 0;
      let nextLevelId = 1;
      let foundIncomplete = false;
      for (let id = 1; id <= totalLevels; id++) {
        const p = this.getLevelProgress(id);
        totalStars += p.stars;
        if (p.completed) {
          completedCount++;
        } else if (!foundIncomplete) {
          nextLevelId = id;
          foundIncomplete = true;
        }
      }
      if (!foundIncomplete) nextLevelId = totalLevels;
      return {
        totalStars,
        maxStars: totalLevels * 3,
        completedCount,
        totalLevels,
        nextLevelId
      };
    }

    resetProgress() {
      this.data.progress = {};
      this.data.lastLevelId = 1;
      this._save();
    }
  }

  MI.storage = new StorageManager();
})(window);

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
      unlockedLevels: [1],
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
        const unlocked = Array.isArray(parsed.unlockedLevels) && parsed.unlockedLevels.length
          ? Array.from(new Set([1, ...parsed.unlockedLevels.map(Number)]))
          : [1];
        return {
          settings: Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {}),
          progress: parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {},
          unlockedLevels: unlocked,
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

    isLevelUnlocked(levelId) {
      const id = Number(levelId);
      if (id <= 1) return true;
      return Array.isArray(this.data.unlockedLevels) && this.data.unlockedLevels.includes(id);
    }

    getUnlockedLevels() {
      return Array.isArray(this.data.unlockedLevels) ? this.data.unlockedLevels.slice() : [1];
    }

    saveLevelResult(levelId, score, stars, bestCombo) {
      const id = Number(levelId);
      const prev = this.getLevelProgress(id);
      const next = {
        bestScore: Math.max(prev.bestScore, Math.round(score)),
        stars: Math.max(prev.stars, stars),
        completed: true,
        bestCombo: Math.max(prev.bestCombo || 0, bestCombo || 0)
      };
      this.data.progress[id] = next;
      if (!Array.isArray(this.data.unlockedLevels)) this.data.unlockedLevels = [1];
      if (!this.data.unlockedLevels.includes(id)) this.data.unlockedLevels.push(id);
      // Unlock the next level sequentially (up to 5 playable campaign levels)
      const nextId = id + 1;
      if (nextId <= 5 && !this.data.unlockedLevels.includes(nextId)) {
        this.data.unlockedLevels.push(nextId);
      }
      this.data.lastLevelId = id;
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
      this.data.unlockedLevels = [1];
      this.data.lastLevelId = 1;
      this._save();
    }
  }

  MI.storage = new StorageManager();
})(window);

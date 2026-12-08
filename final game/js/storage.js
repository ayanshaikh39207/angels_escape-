(function (global) {
  'use strict';

  const STORAGE_KEY = 'hell_escape_save_v1';
  const TOTAL_STAGES = 20;
  const LEVELS_PER_STAGE = 5;
  const TOTAL_LEVELS = TOTAL_STAGES * LEVELS_PER_STAGE;

  function createDefaultSave() {
    return {
      version: 1,
      unlockedStage: 1,
      unlockedLevelIndex: 0, // 0..99 (Level 1 of Stage 1)
      completedLevels: [],   // Array of completed global level indices (0..99)
      currentStage: 1,
      currentLevel: 1,
      lastSessionState: 'menu', // 'menu' | 'playing' | 'completed'
      settings: {
        sound: true,
        music: true
      },
      totalProgress: {
        completedCount: 0,
        totalLevels: TOTAL_LEVELS,
        percent: 0
      },
      deaths: 0,
      hasStartedOnce: false
    };
  }

  function sanitizeSave(raw) {
    const def = createDefaultSave();
    if (!raw || typeof raw !== 'object') return def;

    const completedSet = new Set();
    if (Array.isArray(raw.completedLevels)) {
      for (const idx of raw.completedLevels) {
        if (Number.isInteger(idx) && idx >= 0 && idx < TOTAL_LEVELS) {
          completedSet.add(idx);
        }
      }
    }

    const completedLevels = Array.from(completedSet).sort((a, b) => a - b);
    let maxCompleted = completedLevels.length > 0 ? completedLevels[completedLevels.length - 1] : -1;
    let unlockedLevelIndex = Number.isInteger(raw.unlockedLevelIndex)
      ? Math.max(0, Math.min(TOTAL_LEVELS - 1, raw.unlockedLevelIndex))
      : 0;
    unlockedLevelIndex = Math.max(unlockedLevelIndex, Math.min(TOTAL_LEVELS - 1, maxCompleted + 1));

    const unlockedStage = Math.floor(unlockedLevelIndex / LEVELS_PER_STAGE) + 1;
    const currentStage = Number.isInteger(raw.currentStage)
      ? Math.max(1, Math.min(TOTAL_STAGES, raw.currentStage))
      : 1;
    const currentLevel = Number.isInteger(raw.currentLevel)
      ? Math.max(1, Math.min(LEVELS_PER_STAGE, raw.currentLevel))
      : 1;

    const validStates = new Set(['menu', 'playing', 'completed']);
    const lastSessionState = validStates.has(raw.lastSessionState) ? raw.lastSessionState : 'menu';

    return {
      version: 1,
      unlockedStage,
      unlockedLevelIndex,
      completedLevels,
      currentStage,
      currentLevel,
      lastSessionState,
      settings: {
        sound: raw.settings && typeof raw.settings.sound === 'boolean' ? raw.settings.sound : true,
        music: raw.settings && typeof raw.settings.music === 'boolean' ? raw.settings.music : true
      },
      totalProgress: {
        completedCount: completedLevels.length,
        totalLevels: TOTAL_LEVELS,
        percent: Math.round((completedLevels.length / TOTAL_LEVELS) * 100)
      },
      deaths: Number.isInteger(raw.deaths) && raw.deaths >= 0 ? raw.deaths : 0,
      hasStartedOnce: Boolean(raw.hasStartedOnce || completedLevels.length > 0 || unlockedLevelIndex > 0)
    };
  }

  const SaveManager = {
    TOTAL_STAGES,
    LEVELS_PER_STAGE,
    TOTAL_LEVELS,
    data: createDefaultSave(),

    load() {
      try {
        const raw = global.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          this.data = sanitizeSave(JSON.parse(raw));
        } else {
          this.data = createDefaultSave();
        }
      } catch (e) {
        this.data = createDefaultSave();
      }
      return this.data;
    },

    save() {
      this.recomputeProgress();
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (e) {
        // Ignore storage quota / private mode errors gracefully
      }
    },

    recomputeProgress() {
      const count = this.data.completedLevels.length;
      this.data.unlockedStage = Math.floor(this.data.unlockedLevelIndex / LEVELS_PER_STAGE) + 1;
      this.data.totalProgress = {
        completedCount: count,
        totalLevels: TOTAL_LEVELS,
        percent: Math.round((count / TOTAL_LEVELS) * 100)
      };
    },

    toGlobalIndex(stageNum, levelNum) {
      return (stageNum - 1) * LEVELS_PER_STAGE + (levelNum - 1);
    },

    fromGlobalIndex(index) {
      const clamped = Math.max(0, Math.min(TOTAL_LEVELS - 1, index));
      return {
        stage: Math.floor(clamped / LEVELS_PER_STAGE) + 1,
        level: (clamped % LEVELS_PER_STAGE) + 1
      };
    },

    isLevelUnlocked(stageNum, levelNum) {
      return this.toGlobalIndex(stageNum, levelNum) <= this.data.unlockedLevelIndex;
    },

    isLevelCompleted(stageNum, levelNum) {
      const idx = this.toGlobalIndex(stageNum, levelNum);
      return this.data.completedLevels.includes(idx);
    },

    isStageUnlocked(stageNum) {
      return stageNum <= this.data.unlockedStage;
    },

    getStageCompletedCount(stageNum) {
      let count = 0;
      for (let lvl = 1; lvl <= LEVELS_PER_STAGE; lvl++) {
        if (this.isLevelCompleted(stageNum, lvl)) count++;
      }
      return count;
    },

    isStageCompleted(stageNum) {
      return this.getStageCompletedCount(stageNum) === LEVELS_PER_STAGE;
    },

    markLevelStarted(stageNum, levelNum) {
      this.data.currentStage = stageNum;
      this.data.currentLevel = levelNum;
      this.data.lastSessionState = 'playing';
      this.data.hasStartedOnce = true;
      this.save();
    },

    markLevelCompleted(stageNum, levelNum) {
      const idx = this.toGlobalIndex(stageNum, levelNum);
      if (!this.data.completedLevels.includes(idx)) {
        this.data.completedLevels.push(idx);
        this.data.completedLevels.sort((a, b) => a - b);
      }
      if (idx + 1 < TOTAL_LEVELS && idx + 1 > this.data.unlockedLevelIndex) {
        this.data.unlockedLevelIndex = idx + 1;
      }
      this.data.currentStage = stageNum;
      this.data.currentLevel = levelNum;
      this.data.lastSessionState = 'completed';
      this.data.hasStartedOnce = true;
      this.save();
    },

    incrementDeaths() {
      this.data.deaths += 1;
      this.save();
    },

    setSound(enabled) {
      this.data.settings.sound = Boolean(enabled);
      this.save();
    },

    setMusic(enabled) {
      this.data.settings.music = Boolean(enabled);
      this.save();
    },

    resetAll() {
      const prevSettings = { ...this.data.settings };
      this.data = createDefaultSave();
      this.data.settings = prevSettings;
      this.save();
      return this.data;
    }
  };

  SaveManager.load();

  // Ensure state flushes on background/close on mobile browsers
  global.addEventListener('visibilitychange', () => {
    if (global.document && global.document.visibilityState === 'hidden') {
      SaveManager.save();
    }
  });
  global.addEventListener('pagehide', () => SaveManager.save());

  global.SaveManager = SaveManager;
})(window);

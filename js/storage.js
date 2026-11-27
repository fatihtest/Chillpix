// IndexedDB + localStorage persistence layer

const Storage = (() => {
  const DB_NAME = 'chromanum_db';
  const DB_VERSION = 1;
  const STORE_PUZZLES = 'puzzles';
  const SETTINGS_KEY = 'chromanum_settings_v3';
  const STATS_KEY = 'chromanum_stats_v1';

  const DEFAULT_SETTINGS = {
    toolMode: 'hover', // 'hover' | 'brush' | 'tap'
    highlightActive: true,
    autoNext: true,
    mysteryMode: false,
    darkMode: false,
    sound: true,
    soundVolume: 70,
    soundPack: 'pop',
    speedrunTimer: false,
    skipBackground: true,
    ambientMode: 'off', // 'off' | 'rain' | 'fireplace'
    ambientVolume: 45,
    customBgOpacity: 42,
  };

  const ACHIEVEMENTS = [
    { id: 'first_finish', icon: '🎨', title: 'First Masterpiece', desc: 'Complete your first puzzle' },
    { id: 'pixels_500', icon: '✨', title: 'Pixel Sprayer', desc: 'Color 500 total pixels' },
    { id: 'pixels_2500', icon: '🔥', title: 'Pixel Legend', desc: 'Color 2,500 total pixels' },
    { id: 'camera_creator', icon: '📷', title: 'Snap Artist', desc: 'Create a puzzle from Camera or Upload' },
    { id: 'ai_creator', icon: '🪄', title: 'Prompt Wizard', desc: 'Create a puzzle with Type Prompt' },
    { id: 'bomb_squad', icon: '💣', title: 'Bomb Squad', desc: 'Detonate 3 Color Bombs' },
    { id: 'daily_mystery', icon: '🕵️', title: 'Mystery Solver', desc: 'Solve a Daily Mystery Challenge' },
    { id: 'speed_demon', icon: '⚡', title: 'Speed Demon', desc: 'Finish a puzzle in Speedrun Mode' },
  ];

  const DEFAULT_STATS = {
    completedCount: 0,
    regionsColored: 0,
    streakDays: 0,
    lastActiveDate: null,
    bestTimes: {}, // e.g. { "16x16": 12450, "64x64": 83200 }
    bombs: 0,
    bombGamesProgress: 0,
    bombRuleVersion: 2,
    bombsUsed: 0,
    dailySolvedDate: null,
    dailyStreak: 0,
    badges: {}, // { badgeId: timestamp }
  };

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_PUZZLES)) {
          db.createObjectStore(STORE_PUZZLES, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function getAllPuzzles() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readonly');
      const req = tx.objectStore(STORE_PUZZLES).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function getPuzzle(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readonly');
      const req = tx.objectStore(STORE_PUZZLES).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePuzzle(puzzle) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readwrite');
      tx.objectStore(STORE_PUZZLES).put(puzzle);
      tx.oncomplete = () => resolve(puzzle);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function deletePuzzle(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readwrite');
      tx.objectStore(STORE_PUZZLES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clearAllPuzzles() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PUZZLES, 'readwrite');
      tx.objectStore(STORE_PUZZLES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function getSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function getStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      // One-time wipe of bombs earned under the old 11-pixel rule
      const needsBombReset = parsed.bombRuleVersion !== 2;
      const stats = {
        ...DEFAULT_STATS,
        ...parsed,
        bombs: needsBombReset ? 0 : Number.isFinite(parsed.bombs) ? parsed.bombs : 0,
        bombGamesProgress: needsBombReset ? 0 : parsed.bombGamesProgress || 0,
        bombRuleVersion: 2,
        bombsUsed: parsed.bombsUsed || 0,
        dailySolvedDate: parsed.dailySolvedDate || null,
        dailyStreak: parsed.dailyStreak || 0,
        badges: { ...(parsed.badges || {}) },
        bestTimes: { ...(parsed.bestTimes || {}) },
      };
      if (needsBombReset && raw) {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
      }
      return stats;
    } catch {
      return { ...DEFAULT_STATS, bestTimes: {}, badges: {} };
    }
  }

  function applyStatBadges(stats) {
    const unlocked = [];
    const grant = (id) => {
      if (!stats.badges[id]) {
        stats.badges[id] = Date.now();
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) unlocked.push(def);
      }
    };
    if ((stats.completedCount || 0) >= 1) grant('first_finish');
    if ((stats.regionsColored || 0) >= 500) grant('pixels_500');
    if ((stats.regionsColored || 0) >= 2500) grant('pixels_2500');
    if ((stats.bombsUsed || 0) >= 3) grant('bomb_squad');
    if (stats.dailySolvedDate) grant('daily_mystery');
    return unlocked;
  }

  function unlockBadge(id) {
    const stats = getStats();
    if (stats.badges[id]) return null;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return null;
    stats.badges[id] = Date.now();
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return def;
  }

  function recordDailySolved() {
    const stats = getStats();
    const today = new Date().toISOString().slice(0, 10);
    if (stats.dailySolvedDate !== today) {
      if (stats.dailySolvedDate) {
        const diffDays = Math.round((new Date(today) - new Date(stats.dailySolvedDate)) / 86400000);
        stats.dailyStreak = diffDays === 1 ? (stats.dailyStreak || 0) + 1 : 1;
      } else {
        stats.dailyStreak = 1;
      }
      stats.dailySolvedDate = today;
    }
    const newlyUnlocked = applyStatBadges(stats);
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return { stats, newlyUnlocked };
  }

  function recordActivity({ regionsDelta = 0, completedDelta = 0 } = {}) {
    const stats = getStats();
    const today = new Date().toISOString().slice(0, 10);
    if (stats.lastActiveDate !== today) {
      if (stats.lastActiveDate) {
        const prev = new Date(stats.lastActiveDate);
        const curr = new Date(today);
        const diffDays = Math.round((curr - prev) / 86400000);
        stats.streakDays = diffDays === 1 ? stats.streakDays + 1 : 1;
      } else {
        stats.streakDays = 1;
      }
      stats.lastActiveDate = today;
    }
    stats.regionsColored += regionsDelta;
    stats.completedCount += completedDelta;

    let bombsEarned = 0;
    if (completedDelta > 0) {
      stats.bombGamesProgress = (stats.bombGamesProgress || 0) + completedDelta;
      if (stats.bombGamesProgress >= 4) {
        bombsEarned = Math.floor(stats.bombGamesProgress / 4);
        stats.bombGamesProgress = stats.bombGamesProgress % 4;
        stats.bombs = Math.min(99, (stats.bombs || 0) + bombsEarned);
      }
    }

    const newlyUnlocked = applyStatBadges(stats);
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return { ...stats, bombsEarned, newlyUnlocked };
  }

  function canUseBombOnPuzzle() {
    return (getStats().bombs || 0) > 0;
  }

  function useBomb() {
    const stats = getStats();
    const cur = stats.bombs || 0;
    if (cur <= 0) {
      return { ok: false, bombs: 0, newlyUnlocked: [] };
    }
    stats.bombs = cur - 1;
    stats.bombsUsed = (stats.bombsUsed || 0) + 1;
    const newlyUnlocked = applyStatBadges(stats);
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return { ok: true, bombs: stats.bombs, newlyUnlocked };
  }

  function recordBestTime(gridKey, elapsedMs) {
    if (!gridKey || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
      return { isNewRecord: false, bestMs: null };
    }
    const stats = getStats();
    const prev = stats.bestTimes[gridKey];
    const isNewRecord = !prev || elapsedMs < prev;
    if (isNewRecord) {
      stats.bestTimes[gridKey] = Math.round(elapsedMs);
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
    return { isNewRecord, bestMs: stats.bestTimes[gridKey] };
  }

  function resetAllStats() {
    localStorage.removeItem(STATS_KEY);
    return { ...DEFAULT_STATS, bestTimes: {} };
  }

  return {
    ACHIEVEMENTS,
    getAllPuzzles,
    getPuzzle,
    savePuzzle,
    deletePuzzle,
    clearAllPuzzles,
    getSettings,
    saveSettings,
    getStats,
    recordActivity,
    unlockBadge,
    recordDailySolved,
    canUseBombOnPuzzle,
    useBomb,
    recordBestTime,
    resetAllStats,
  };
})();

// IndexedDB + localStorage persistence layer

const Storage = (() => {
  const DB_NAME = 'chromanum_db';
  const DB_VERSION = 1;
  const STORE_PUZZLES = 'puzzles';
  const SETTINGS_KEY = 'chromanum_settings_v3';
  const STATS_KEY = 'chromanum_stats_v1';
  const LOCK_HASH_KEY = 'chromanum_lock_v1';
  const LOCK_PROMPTED_KEY = 'chromanum_lock_prompted_v1';

  const DEFAULT_SETTINGS = {
    toolMode: 'hover', // 'hover' | 'brush' | 'tap'
    highlightActive: true,
    autoNext: true,
    mysteryMode: false,
    fogOfWar: false,
    darkMode: false,
    sound: true,
    soundVolume: 70,
    soundPack: 'pop',
    speedrunTimer: false,
    skipBackground: true,
    defaultGrid: 'ask', // 'ask' | 'simple' | 'medium' | 'detailed'
    cursorStyle: 'classic_brush',
    bossTheme: 'work', // 'work' | 'school' | 'terminal'
    autoBossOnLeave: false,
    ambientMode: 'off', // 'off' | 'rain' | 'fireplace' | 'lofi_beat' | 'chime_beat' | 'arcade_beat' | 'custom_beat'
    ambientVolume: 45,
    customBgOpacity: 42,
    weatherMode: 'off', // 'off' | 'cherry' | 'snow' | 'fireflies' | 'matrix'
    crtGlow: false,
    symbolAid: false,
    celebrationStyle: 'confetti', // 'confetti' | 'fireworks' | 'stars' | 'gold'
    rainbowBorder: false,
    dailyScreenLimitMin: 30, // 0 = off, else daily minutes warning threshold
  };

  const DAILY_QUEST_DEFS = [
    { id: 'q_pixels', icon: '🎨', title: 'Pixel Sprinter', desc: 'Color 250 pixels today', target: 250, xp: 60, field: 'pixelsToday' },
    { id: 'q_combo', icon: '⚡', title: 'Combo Master', desc: 'Reach a 15× combo today', target: 15, xp: 80, field: 'maxComboToday' },
    { id: 'q_finish', icon: '🏁', title: 'Daily Finisher', desc: 'Finish 1 puzzle today', target: 1, xp: 100, field: 'completedToday' },
  ];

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
    bestRuns: {}, // e.g. { "16x16": { ms: 12450, steps: [idx1, idx2, ...] } }
    pinnedTrophies: [], // array of pinned completed puzzle IDs
    maxCombo: 0,
    bestBlitzScore: 0,
    botWins: 0,
    xp: 0,
    level: 1,
    dailyQuests: { date: null, pixelsToday: 0, maxComboToday: 0, completedToday: 0, claimed: [] },
    dailyHeatmap: {}, // { "YYYY-MM-DD": { pixels, seconds } }
    screenTimeToday: { date: null, seconds: 0 },
    screenTimeTotalSeconds: 0,
    bombs: 0,
    bombGamesProgress: 0,
    bombRuleVersion: 2,
    bombsUsed: 0,
    dailySolvedDate: null,
    dailyStreak: 0,
    badges: {}, // { badgeId: timestamp }
  };

  let dbPromise = null;
  let cachedStats = null;
  let statsFlushTimer = null;

  function flushStatsNow() {
    if (statsFlushTimer) {
      clearTimeout(statsFlushTimer);
      statsFlushTimer = null;
    }
    if (!cachedStats) return;
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(cachedStats));
    } catch {}
  }

  function scheduleStatsFlush() {
    if (statsFlushTimer) return;
    statsFlushTimer = setTimeout(() => {
      statsFlushTimer = null;
      flushStatsNow();
    }, 500);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flushStatsNow);
    window.addEventListener('beforeunload', flushStatsNow);
  }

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
    if (cachedStats) return cachedStats;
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
        bestRuns: { ...(parsed.bestRuns || {}) },
        pinnedTrophies: Array.isArray(parsed.pinnedTrophies) ? [...parsed.pinnedTrophies] : [],
        maxCombo: parsed.maxCombo || 0,
        xp: parsed.xp || 0,
        level: parsed.level || 1,
        botWins: parsed.botWins || 0,
        dailyQuests: ensureTodayQuestsObj(parsed.dailyQuests),
        dailyHeatmap: { ...(parsed.dailyHeatmap || {}) },
        screenTimeToday: ensureTodayScreenTimeObj(parsed.screenTimeToday),
        screenTimeTotalSeconds: parsed.screenTimeTotalSeconds || 0,
      };
      cachedStats = stats;
      if (needsBombReset && raw) {
        flushStatsNow();
      }
      return cachedStats;
    } catch {
      cachedStats = {
        ...DEFAULT_STATS,
        bestTimes: {},
        bestRuns: {},
        pinnedTrophies: [],
        badges: {},
        dailyQuests: ensureTodayQuestsObj(null),
        dailyHeatmap: {},
        screenTimeToday: ensureTodayScreenTimeObj(null),
      };
      return cachedStats;
    }
  }

  function touchHeatmap(stats, today, { pixels = 0, seconds = 0 }) {
    if (!stats.dailyHeatmap || typeof stats.dailyHeatmap !== 'object') stats.dailyHeatmap = {};
    const cur = stats.dailyHeatmap[today] || { pixels: 0, seconds: 0 };
    stats.dailyHeatmap[today] = {
      pixels: (cur.pixels || 0) + pixels,
      seconds: (cur.seconds || 0) + seconds,
    };
    const keys = Object.keys(stats.dailyHeatmap).sort();
    while (keys.length > 90) {
      delete stats.dailyHeatmap[keys.shift()];
    }
  }

  function ensureTodayScreenTimeObj(st) {
    const today = new Date().toISOString().slice(0, 10);
    if (st && st.date === today) {
      return { date: today, seconds: Math.max(0, Number(st.seconds) || 0) };
    }
    return { date: today, seconds: 0 };
  }

  function ensureTodayQuestsObj(q) {
    const today = new Date().toISOString().slice(0, 10);
    if (q && q.date === today) {
      return {
        date: today,
        pixelsToday: q.pixelsToday || 0,
        maxComboToday: q.maxComboToday || 0,
        completedToday: q.completedToday || 0,
        claimed: Array.isArray(q.claimed) ? [...q.claimed] : [],
      };
    }
    return { date: today, pixelsToday: 0, maxComboToday: 0, completedToday: 0, claimed: [] };
  }

  function applyQuestProgressAndLevel(stats) {
    stats.dailyQuests = ensureTodayQuestsObj(stats.dailyQuests);
    const questsCompletedNow = [];
    for (const q of DAILY_QUEST_DEFS) {
      if ((stats.dailyQuests[q.field] || 0) >= q.target && !stats.dailyQuests.claimed.includes(q.id)) {
        stats.dailyQuests.claimed.push(q.id);
        stats.xp = (stats.xp || 0) + q.xp;
        questsCompletedNow.push(q);
      }
    }
    const calcLevel = Math.floor((stats.xp || 0) / 150) + 1;
    let leveledUpTo = 0;
    if (calcLevel > (stats.level || 1)) {
      const gained = calcLevel - (stats.level || 1);
      stats.level = calcLevel;
      stats.bombs = Math.min(99, (stats.bombs || 0) + gained);
      leveledUpTo = calcLevel;
    }
    return { questsCompletedNow, leveledUpTo };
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
    stats.dailyQuests = ensureTodayQuestsObj(stats.dailyQuests);
    if (regionsDelta > 0) {
      stats.dailyQuests.pixelsToday += regionsDelta;
      touchHeatmap(stats, today, { pixels: regionsDelta });
    }
    if (completedDelta > 0) {
      stats.dailyQuests.completedToday += completedDelta;
      stats.xp = (stats.xp || 0) + 25 * completedDelta;
    }

    let bombsEarned = 0;
    if (completedDelta > 0) {
      stats.bombGamesProgress = (stats.bombGamesProgress || 0) + completedDelta;
      if (stats.bombGamesProgress >= 4) {
        bombsEarned = Math.floor(stats.bombGamesProgress / 4);
        stats.bombGamesProgress = stats.bombGamesProgress % 4;
        stats.bombs = Math.min(99, (stats.bombs || 0) + bombsEarned);
      }
    }

    const questRes = applyQuestProgressAndLevel(stats);
    const newlyUnlocked = applyStatBadges(stats);
    if (completedDelta > 0 || newlyUnlocked.length || questRes.questsCompletedNow.length || questRes.leveledUpTo) {
      flushStatsNow();
    } else {
      scheduleStatsFlush();
    }
    return { ...stats, bombsEarned, newlyUnlocked, questsCompletedNow: questRes.questsCompletedNow, leveledUpTo: questRes.leveledUpTo };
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

  function recordBestTime(gridKey, elapsedMs, steps = null) {
    if (!gridKey || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
      return { isNewRecord: false, bestMs: null };
    }
    const stats = getStats();
    const prev = stats.bestTimes[gridKey];
    const isNewRecord = !prev || elapsedMs < prev;
    if (isNewRecord) {
      const rounded = Math.round(elapsedMs);
      stats.bestTimes[gridKey] = rounded;
      if (Array.isArray(steps) && steps.length > 0) {
        stats.bestRuns[gridKey] = {
          ms: rounded,
          steps: steps.slice(0, 12000),
        };
      }
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
      } catch {
        stats.bestRuns = {};
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
      }
    } else if (!stats.bestRuns[gridKey] && Array.isArray(steps) && steps.length > 0 && prev && elapsedMs <= prev * 1.15) {
      stats.bestRuns[gridKey] = {
        ms: Math.round(elapsedMs),
        steps: steps.slice(0, 12000),
      };
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
      } catch {}
    }
    return { isNewRecord, bestMs: stats.bestTimes[gridKey] };
  }

  function getBestRun(gridKey) {
    if (!gridKey) return null;
    const stats = getStats();
    const run = stats.bestRuns && stats.bestRuns[gridKey];
    if (!run || !Array.isArray(run.steps) || !run.steps.length || !run.ms) return null;
    return run;
  }

  function fallbackHash(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i) & 0xff;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }

  async function computePasswordHash(password, salt, forceAlgo = null) {
    const payload = `${salt}::${password}`;
    const canSha = forceAlgo !== 'fnv' && typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined';
    if (canSha) {
      const bytes = new TextEncoder().encode(payload);
      const buf = await crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return { hash: hex, algo: 'sha256' };
    }
    return { hash: fallbackHash(payload) + fallbackHash(payload.split('').reverse().join('')), algo: 'fnv' };
  }

  function readLockRecord() {
    try {
      const raw = localStorage.getItem(LOCK_HASH_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.hash && parsed.salt ? parsed : null;
    } catch {
      return null;
    }
  }

  function hasPassword() {
    return !!readLockRecord();
  }

  function isLockPromptDismissed() {
    return hasPassword() || localStorage.getItem(LOCK_PROMPTED_KEY) === '1';
  }

  function dismissLockPrompt() {
    localStorage.setItem(LOCK_PROMPTED_KEY, '1');
  }

  async function setPassword(password) {
    if (typeof password !== 'string' || password.length < 1) return false;
    const salt = Math.random().toString(16).slice(2, 10) + Date.now().toString(16);
    const { hash, algo } = await computePasswordHash(password, salt);
    localStorage.setItem(LOCK_HASH_KEY, JSON.stringify({ salt, hash, algo }));
    localStorage.setItem(LOCK_PROMPTED_KEY, '1');
    return true;
  }

  async function verifyPassword(password) {
    const rec = readLockRecord();
    if (!rec) return true;
    const { hash } = await computePasswordHash(String(password || ''), rec.salt, rec.algo);
    return hash === rec.hash;
  }

  function clearPassword() {
    localStorage.removeItem(LOCK_HASH_KEY);
  }

  function resetAllStats() {
    if (statsFlushTimer) {
      clearTimeout(statsFlushTimer);
      statsFlushTimer = null;
    }
    cachedStats = null;
    localStorage.removeItem(STATS_KEY);
    return { ...DEFAULT_STATS, bestTimes: {}, bestRuns: {}, pinnedTrophies: [] };
  }

  function togglePinnedTrophy(puzzleId) {
    if (!puzzleId) return { pinned: false, pinnedTrophies: [] };
    const stats = getStats();
    const idx = stats.pinnedTrophies.indexOf(puzzleId);
    let pinned;
    if (idx >= 0) {
      stats.pinnedTrophies.splice(idx, 1);
      pinned = false;
    } else {
      stats.pinnedTrophies.unshift(puzzleId);
      if (stats.pinnedTrophies.length > 24) stats.pinnedTrophies.length = 24;
      pinned = true;
    }
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return { pinned, pinnedTrophies: stats.pinnedTrophies };
  }

  function recordMaxCombo(combo) {
    if (!Number.isFinite(combo) || combo <= 0) return { isBest: false, maxCombo: getStats().maxCombo || 0 };
    const stats = getStats();
    const prev = stats.maxCombo || 0;
    stats.dailyQuests = ensureTodayQuestsObj(stats.dailyQuests);
    let dirty = false;
    if (combo > stats.dailyQuests.maxComboToday) {
      stats.dailyQuests.maxComboToday = combo;
      dirty = true;
    }
    if (combo > prev) {
      stats.maxCombo = combo;
      dirty = true;
    }
    if (dirty) {
      applyQuestProgressAndLevel(stats);
      scheduleStatsFlush();
    }
    return { isBest: combo > prev, maxCombo: stats.maxCombo };
  }

  function recordBlitzScore(score) {
    if (!Number.isFinite(score) || score <= 0) return { isNewRecord: false, bestBlitzScore: getStats().bestBlitzScore || 0 };
    const stats = getStats();
    const prev = stats.bestBlitzScore || 0;
    const isNewRecord = score > prev;
    if (isNewRecord) {
      stats.bestBlitzScore = Math.round(score);
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
    return { isNewRecord, bestBlitzScore: stats.bestBlitzScore || 0 };
  }

  function addScreenTimeSeconds(deltaSec = 1) {
    const add = Math.max(0, Math.round(deltaSec));
    const stats = getStats();
    stats.screenTimeToday = ensureTodayScreenTimeObj(stats.screenTimeToday);
    if (add > 0) {
      stats.screenTimeToday.seconds += add;
      stats.screenTimeTotalSeconds = (stats.screenTimeTotalSeconds || 0) + add;
      touchHeatmap(stats, stats.screenTimeToday.date, { seconds: add });
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
    return {
      todaySeconds: stats.screenTimeToday.seconds,
      totalSeconds: stats.screenTimeTotalSeconds || 0,
    };
  }

  function recordBotWin() {
    const stats = getStats();
    stats.botWins = (stats.botWins || 0) + 1;
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    return stats.botWins;
  }

  return {
    ACHIEVEMENTS,
    DAILY_QUEST_DEFS,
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
    getBestRun,
    togglePinnedTrophy,
    recordMaxCombo,
    recordBlitzScore,
    addScreenTimeSeconds,
    recordBotWin,
    hasPassword,
    isLockPromptDismissed,
    dismissLockPrompt,
    setPassword,
    verifyPassword,
    clearPassword,
    flushStats: flushStatsNow,
    resetAllStats,
  };
})();

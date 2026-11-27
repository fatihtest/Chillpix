// Main App Controller: 5 Sections (Home, Camera, Images, Create Images, Settings)

const App = (() => {
  let settings = Storage.getSettings();
  let puzzles = [];
  let currentSection = 'home';
  let galleryTab = 'all';
  let galleryCategory = 'all';
  let recommendSalt = 0;
  let webRecommended = [];
  let webFeedLoading = false;
  let homeDeleteMode = false;
  const DELETED_STARTERS_KEY = 'chromanum_deleted_ids_v1';

  // Camera state
  let mediaStream = null;
  let facingMode = 'environment';
  let capturedCanvas = null;
  let previewPuzzle = null;
  let showOriginalCam = false;
  let camDifficulty = 'medium';

  // Create Images state
  const CREATE_PALETTE = [
    '#ef4444', '#f97316', '#facc15', '#22c55e',
    '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
    '#78350f', '#1f2937', '#94a3b8', '#ffffff',
  ];
  let aiSourceCanvas = null;
  let aiPreviewPuzzle = null;
  let aiSeed = 42;

  let doodleColor = '#ef4444';
  let doodleErasing = false;
  let doodleDrawing = false;

  let pixelColor = '#3b82f6';
  let pixelErasing = false;
  let pixelSize = 16;
  let pixelGrid = [];
  let pixelDrawing = false;

  let patternSeed = 1;

  async function init() {
    applySettingsToUI();
    await loadOrSeedPuzzles();
    ColoringWorkspace.init({
      onClose: async () => {
        puzzles = await Storage.getAllPuzzles();
        applySettingsToUI();
        renderHome();
        renderGallery();
      },
      onBadgesUnlocked: (badges) => {
        if (!badges || badges.length === 0) return;
        const first = badges[0];
        showToast(`🏆 Badge Unlocked: ${first.icon} ${first.title}!`);
        renderHome();
      },
    });

    setupNavigation();
    setupBossKey();
    setupTutorial();
    setupCameraSection();
    setupImagesSection();
    setupCreateSection();
    setupSettingsSection();

    renderHome();
    renderGallery();
    fetchWebRecommended();
  }

  function setupBossKey() {
    let bossActive = false;
    const bossEl = document.getElementById('boss-screen');
    const origTitle = document.title;

    const toggleBoss = () => {
      bossActive = !bossActive;
      bossEl?.classList.toggle('hidden', !bossActive);
      bossEl?.setAttribute('aria-hidden', bossActive ? 'false' : 'true');
      document.title = bossActive ? 'Meeting Notes — Draft' : origTitle;
      SoundFX.setBossMuted(bossActive);
      ColoringWorkspace.setPaused(bossActive);
    };

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key && e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleBoss();
      }
    });

    const unlockAmbient = () => SoundFX.ensureAmbientUnlocked();
    window.addEventListener('pointerdown', unlockAmbient, { passive: true });
    window.addEventListener('keydown', unlockAmbient, { passive: true });

    document.getElementById('btn-test-boss')?.addEventListener('click', toggleBoss);
  }

  function setupTutorial() {
    const modal = document.getElementById('tutorial-modal');
    const openBtn = document.getElementById('btn-open-tutorial');
    const wsHelpBtn = document.getElementById('ws-help-btn');
    const closeBtn = document.getElementById('btn-close-tutorial');
    const closeX = document.getElementById('btn-close-tutorial-x');
    const SEEN_KEY = 'chromanum_seen_tutorial_v1';

    const openModal = () => modal.classList.remove('hidden');
    const closeModal = () => {
      modal.classList.add('hidden');
      localStorage.setItem(SEEN_KEY, '1');
    };

    openBtn?.addEventListener('click', openModal);
    wsHelpBtn?.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);
    closeX?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    if (!localStorage.getItem(SEEN_KEY)) {
      openModal();
    }
  }

  function getDeletedStarterIds() {
    try {
      return new Set(JSON.parse(localStorage.getItem(DELETED_STARTERS_KEY) || '[]'));
    } catch {
      return new Set();
    }
  }

  function markStarterDeleted(id) {
    const set = getDeletedStarterIds();
    set.add(id);
    localStorage.setItem(DELETED_STARTERS_KEY, JSON.stringify(Array.from(set)));
  }

  async function loadOrSeedPuzzles() {
    const existing = await Storage.getAllPuzzles();
    const deletedStarters = getDeletedStarterIds();
    if (existing.length === 0) {
      const starters = StarterPacks.getAllStarterPuzzles().filter((s) => !deletedStarters.has(s.id));
      for (const s of starters) await Storage.savePuzzle(s);
      puzzles = starters;
      return;
    }

    // Seed any newly added starter packs (unless user deleted them) & upgrade legacy/low-res untouched starters
    const freshStarters = StarterPacks.getAllStarterPuzzles();
    const freshById = new Map(freshStarters.map((s) => [s.id, s]));
    const existingIds = new Set(existing.map((p) => p.id));
    let upgraded = false;

    for (const s of freshStarters) {
      if (!existingIds.has(s.id) && !deletedStarters.has(s.id)) {
        await Storage.savePuzzle(s);
        upgraded = true;
      }
    }

    for (const p of existing) {
      const fresh = freshById.get(p.id);
      if (!fresh) continue;
      if (p.source === 'starter' && (p.mode !== 'pixel' || (p.progress === 0 && p.width < fresh.width))) {
        await Storage.savePuzzle(fresh);
        upgraded = true;
      } else if ((!p.tags && fresh.tags) || (!p.category && fresh.category)) {
        if (fresh.tags) p.tags = fresh.tags;
        if (fresh.recommendReason) p.recommendReason = fresh.recommendReason;
        if (fresh.category) p.category = fresh.category;
        await Storage.savePuzzle(p);
        upgraded = true;
      }
    }
    puzzles = upgraded ? await Storage.getAllPuzzles() : existing;
  }

  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  // ---------------- NAVIGATION ----------------
  function setupNavigation() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.section));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.goto));
    });
    document.getElementById('btn-refresh-recommended')?.addEventListener('click', () => {
      const homeInput = document.getElementById('home-web-search');
      if (homeInput) homeInput.value = '';
      recommendSalt = (recommendSalt + 1) % 1000;
      fetchWebRecommended();
    });
    document.getElementById('btn-see-all-recommended')?.addEventListener('click', () => {
      galleryTab = 'recommended';
      document.querySelectorAll('#images-tabs .tab-pill').forEach((t) => {
        t.classList.toggle('active', t.dataset.tab === 'recommended');
      });
      navigateTo('images');
    });

    const homeSearchInput = document.getElementById('home-web-search');
    const homeSearchBtn = document.getElementById('btn-home-web-search');
    const runHomeSearch = () => {
      const q = homeSearchInput?.value.trim() || '';
      fetchWebRecommended({ query: q });
    };
    homeSearchBtn?.addEventListener('click', runHomeSearch);
    homeSearchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runHomeSearch();
    });

    document.getElementById('btn-home-delete-mode')?.addEventListener('click', () => {
      setHomeDeleteMode(!homeDeleteMode);
    });
    document.getElementById('btn-home-delete-cancel')?.addEventListener('click', () => {
      setHomeDeleteMode(false);
    });
  }

  function setHomeDeleteMode(on) {
    homeDeleteMode = Boolean(on);
    const btn = document.getElementById('btn-home-delete-mode');
    const banner = document.getElementById('home-delete-banner');
    if (btn) {
      btn.textContent = homeDeleteMode ? '✕ Cancel Delete' : '🗑️ Delete';
      btn.classList.toggle('btn-danger', homeDeleteMode);
      btn.classList.toggle('btn-secondary', !homeDeleteMode);
    }
    banner?.classList.toggle('hidden', !homeDeleteMode);
    renderHome();
  }

  async function deletePuzzleFromHome(pz) {
    if (!pz) return;
    if (pz.source === 'starter') markStarterDeleted(pz.id);
    await Storage.deletePuzzle(pz.id);
    puzzles = await Storage.getAllPuzzles();
    homeDeleteMode = false;
    const btn = document.getElementById('btn-home-delete-mode');
    const banner = document.getElementById('home-delete-banner');
    if (btn) {
      btn.textContent = '🗑️ Delete';
      btn.classList.remove('btn-danger');
      btn.classList.add('btn-secondary');
    }
    banner?.classList.add('hidden');
    renderHome();
    renderGallery();
    showToast(`Deleted "${pz.title}"`);
  }

  function navigateTo(section) {
    if (currentSection === 'camera' && section !== 'camera') {
      stopCameraStream();
    }
    currentSection = section;

    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.section === section);
    });
    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${section}`);
    });

    if (section === 'home') renderHome();
    if (section === 'images') renderGallery();
    if (section === 'create') drawPatternPreview();
  }

  // ---------------- 1. HOME ----------------
  function renderHome() {
    const stats = Storage.getStats();
    document.getElementById('stat-completed').textContent = stats.completedCount;
    document.getElementById('stat-regions').textContent = stats.regionsColored;
    document.getElementById('stat-streak').textContent = stats.streakDays;

    const sorted = [...puzzles].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const inProgress = sorted.find((p) => p.progress > 0 && !p.completed) || sorted.find((p) => !p.completed);
    const continueEl = document.getElementById('continue-content');

    const continueCard = document.getElementById('home-continue-card');
    const dailyCard = document.querySelector('.daily-card');
    continueCard?.classList.toggle('delete-target-active', homeDeleteMode && Boolean(inProgress));
    dailyCard?.classList.remove('delete-target-active');

    if (inProgress) {
      continueEl.className = 'continue-active';
      continueEl.innerHTML = `
        <img class="continue-thumb" src="${inProgress.thumbnail}" alt="${escapeHtml(inProgress.title)}" style="image-rendering:pixelated;" />
        <div class="continue-meta">
          <h3>${escapeHtml(inProgress.title)}</h3>
          <span class="subtitle">${inProgress.width}×${inProgress.height} pixels · ${inProgress.progress}% complete</span>
          <div class="progress-mini"><div style="width:${inProgress.progress}%"></div></div>
          <div class="btn-group">
            <button class="btn ${homeDeleteMode ? 'btn-danger' : 'btn-primary'}" id="home-resume-btn">
              ${homeDeleteMode ? '🗑️ Click to Delete This Pic' : '▶ Resume Coloring'}
            </button>
          </div>
        </div>
      `;
      if (homeDeleteMode) {
        continueCard.onclick = () => deletePuzzleFromHome(inProgress);
      } else {
        continueCard.onclick = null;
        document.getElementById('home-resume-btn').addEventListener('click', () => openPuzzle(inProgress.id));
      }
    } else {
      continueCard.onclick = null;
      continueEl.className = 'continue-empty';
      continueEl.innerHTML = `
        <p>All current puzzles are complete! Snap a photo, type an AI prompt, or create an image.</p>
        <div class="btn-group">
          <button class="btn btn-primary" id="home-go-cam">📷 Snap Photo</button>
          <button class="btn btn-secondary" id="home-go-create">✨ Create Image</button>
        </div>
      `;
      document.getElementById('home-go-cam').addEventListener('click', () => navigateTo('camera'));
      document.getElementById('home-go-create').addEventListener('click', () => navigateTo('create'));
    }

    const dayIndex = Math.floor(Date.now() / 86400000);
    const starters = puzzles.filter((p) => p.source === 'starter');
    const daily = starters.length ? starters[dayIndex % starters.length] : puzzles[0];
    const dailyEl = document.getElementById('daily-pick-content');
    const todayStr = new Date().toISOString().slice(0, 10);
    const dailySolvedToday = stats.dailySolvedDate === todayStr;

    if (daily) {
      dailyCard?.classList.toggle('delete-target-active', homeDeleteMode);
      dailyEl.className = 'continue-active';
      const thumbHtml =
        dailySolvedToday || daily.completed
          ? `<img class="continue-thumb" src="${daily.thumbnail}" alt="${escapeHtml(daily.title)}" style="image-rendering:pixelated;" />`
          : `<div class="mystery-thumb-box" aria-label="Mystery Puzzle"><span>?</span><small style="font-size:10px;">MYSTERY</small></div>`;
      dailyEl.innerHTML = `
        ${thumbHtml}
        <div class="continue-meta">
          <h3>${dailySolvedToday || daily.completed ? escapeHtml(daily.title) : '??? Mystery Artwork'}</h3>
          <span class="subtitle">${daily.width}×${daily.height} · ${daily.palette.length} colors · ${
        dailySolvedToday ? `✓ Solved Today (${stats.dailyStreak || 1}🔥)` : 'Preview hidden until 100%'
      }</span>
          <div class="btn-group">
            <button class="btn ${homeDeleteMode ? 'btn-danger' : 'btn-accent'}" id="home-daily-btn">
              ${homeDeleteMode ? '🗑️ Click to Delete This Pic' : dailySolvedToday ? 'View Daily' : '🕵️ Play Daily Mystery'}
            </button>
          </div>
        </div>
      `;
      if (homeDeleteMode) {
        dailyCard.onclick = () => deletePuzzleFromHome(daily);
      } else {
        dailyCard.onclick = null;
        document.getElementById('home-daily-btn').addEventListener('click', () => {
          openPuzzle(daily.id, { isDailyMystery: !dailySolvedToday });
        });
      }
    } else {
      if (dailyCard) dailyCard.onclick = null;
      dailyEl.innerHTML = `<p class="subtitle">No daily pick available.</p>`;
    }

    // Achievements & Badges
    const badgesGrid = document.getElementById('badges-grid');
    const badgesCountEl = document.getElementById('badges-count-text');
    if (badgesGrid) {
      const unlockedMap = stats.badges || {};
      const unlockedCount = Storage.ACHIEVEMENTS.filter((a) => Boolean(unlockedMap[a.id])).length;
      if (badgesCountEl) {
        badgesCountEl.textContent = `${unlockedCount} / ${Storage.ACHIEVEMENTS.length} unlocked`;
      }
      badgesGrid.innerHTML = Storage.ACHIEVEMENTS.map((b) => {
        const isOn = Boolean(unlockedMap[b.id]);
        return `
          <div class="badge-item ${isOn ? 'unlocked' : ''}">
            <span class="badge-icon">${b.icon}</span>
            <div class="badge-meta">
              <strong>${escapeHtml(b.title)}</strong>
              <span>${escapeHtml(b.desc)}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    // Best Speedrun Times
    const bestEl = document.getElementById('best-times-list');
    if (bestEl) {
      const entries = Object.entries(stats.bestTimes || {}).sort((a, b) => {
        const na = parseInt(a[0], 10) || 0;
        const nb = parseInt(b[0], 10) || 0;
        return na - nb;
      });
      if (entries.length === 0) {
        bestEl.innerHTML = `<span class="subtitle">No speedrun records yet — toggle <strong>Speedrun Timer Mode</strong> in Settings and finish a puzzle!</span>`;
      } else {
        bestEl.innerHTML = entries
          .map(
            ([grid, ms]) => `
            <div class="best-time-pill">
              <strong>⏱ ${ColoringWorkspace.formatTimeMs(ms)}</strong>
              <span>${escapeHtml(grid)} grid</span>
            </div>`
          )
          .join('');
      }
    }

    renderHomeRecommended();
  }

  function getRecommendedPuzzles(limit = 8) {
    // Build lightweight preference profile from player's completed/active puzzles
    const tagWeights = new Map();
    const titleWords = new Set();
    let preferredWidth = 0;
    let prefCount = 0;

    for (const p of puzzles) {
      if (p.completed || p.progress > 0 || p.source !== 'starter') {
        const w = p.completed ? 3 : 2;
        for (const t of p.tags || []) {
          tagWeights.set(t, (tagWeights.get(t) || 0) + w);
        }
        for (const word of String(p.title || '').toLowerCase().split(/\W+/)) {
          if (word.length >= 3) titleWords.add(word);
        }
        if (p.width) {
          preferredWidth += p.width;
          prefCount++;
        }
      }
    }
    const avgWidth = prefCount ? preferredWidth / prefCount : 0;

    const scored = puzzles
      .filter((p) => !p.completed)
      .map((p, idx) => {
        let score = p.source === 'starter' ? 10 : 6;
        let reason = p.recommendReason || 'ChillPix Pick';

        // Boost unfinished puzzles matching player's themes
        let tagScore = 0;
        for (const t of p.tags || []) {
          tagScore += tagWeights.get(t) || 0;
        }
        if (tagScore > 0) {
          score += tagScore * 4;
          reason = 'Matches Your Style';
        }

        for (const word of String(p.title || '').toLowerCase().split(/\W+/)) {
          if (titleWords.has(word)) {
            score += 3;
          }
        }

        if (avgWidth && Math.abs(p.width - avgWidth) <= 12) {
          score += 2;
        }
        if (p.progress > 0 && p.progress < 100) {
          score += 5;
          reason = `${p.progress}% Done`;
        }

        // Deterministic rotating salt so "Refresh" shuffles fresh picks cleanly
        const hash = ((idx + 1) * 37 + recommendSalt * 17 + p.id.length * 13) % 19;
        score += hash * 0.25;

        return { puzzle: p, score, reason };
      })
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, limit);
  }

  function getPreferredInternetTopics() {
    const customTerms = [];
    for (const p of puzzles) {
      if (p.source === 'camera' || p.source === 'prompt' || p.source === 'web' || p.completed) {
        const clean = String(p.title || '').replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
        if (clean.length >= 3) customTerms.push(clean);
      }
    }
    return customTerms.slice(0, 3);
  }

  async function fetchWikimediaDirect(queryStr, topicsList) {
    const defaultTopics = [
      'siamese cat',
      'cherry blossom tree japan',
      'tropical coral reef fish',
      'mountain sunset lake reflection',
      'red panda tree',
      'aurora borealis night sky',
      'monarch butterfly flower',
      'snowy owl portrait',
    ];
    const skipWords = ['map', 'diagram', 'flag', 'coat_of_arms', 'logo', 'signature', 'chart', 'locator', 'icon'];
    const topics = queryStr
      ? [queryStr.replace(/^(show me a |show me |show a |show |find a |find )/i, '').replace(/siam cat/gi, 'siamese cat').trim()]
      : (topicsList && topicsList.length ? topicsList : defaultTopics).slice(0, 4);

    const items = [];
    const seen = new Set();
    for (const t of topics) {
      const url =
        'https://commons.wikimedia.org/w/api.php?' +
        new URLSearchParams({
          action: 'query',
          generator: 'search',
          gsrnamespace: '6',
          gsrsearch: `${t} filetype:bitmap`,
          gsrlimit: queryStr ? '10' : '4',
          prop: 'imageinfo',
          iiprop: 'url|mime',
          iiurlwidth: '640',
          format: 'json',
          origin: '*',
        }).toString();
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const json = await res.json();
        const pages = Object.values(json.query?.pages || {});
        for (const pg of pages) {
          const rawTitle = pg.title || '';
          const lower = rawTitle.toLowerCase();
          if (skipWords.some((w) => lower.includes(w))) continue;
          const info = (pg.imageinfo || [])[0] || {};
          if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') continue;
          const imgUrl = info.thumburl || info.url || '';
          if (!imgUrl || seen.has(imgUrl)) continue;
          seen.add(imgUrl);
          const cleanTitle = rawTitle.replace(/^File:/, '').replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
          items.push({
            id: `web_${Math.abs(imgUrl.split('').reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0))}`,
            title: cleanTitle.slice(0, 42) || t,
            topic: t,
            imageUrl: imgUrl,
          });
          if (items.length >= 12) break;
        }
      } catch {}
      if (items.length >= 12) break;
    }
    return items;
  }

  async function fetchWebRecommended({ query = '' } = {}) {
    if (webFeedLoading) return;
    webFeedLoading = true;
    const homeGrid = document.getElementById('home-recommended-grid');
    if (homeGrid && webRecommended.length === 0) {
      homeGrid.innerHTML = `<p class="subtitle">Finding real photos on the internet...</p>`;
    }
    if (galleryTab === 'recommended') renderGallery();

    try {
      const params = new URLSearchParams({ count: '12' });
      const preferred = getPreferredInternetTopics();
      if (query) {
        params.set('q', query);
      } else if (preferred.length > 0 && recommendSalt % 2 === 1) {
        params.set('topics', preferred.join(','));
      }
      const resp = await fetch(`/api/internet-feed?${params.toString()}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      webRecommended = Array.isArray(data.items) ? data.items : [];
    } catch {
      // Static hosting fallback (e.g., GitHub Pages without server.py)
      try {
        webRecommended = await fetchWikimediaDirect(query, recommendSalt % 2 === 1 ? getPreferredInternetTopics() : null);
      } catch {
        webRecommended = [];
      }
    } finally {
      webFeedLoading = false;
      renderHomeRecommended();
      if (galleryTab === 'recommended') renderGallery();
    }
  }

  async function openWebRecommendedPhoto(item, difficulty = 'medium') {
    const existing = puzzles.find((p) => p.id === item.id);
    if (existing) {
      openPuzzle(existing.id);
      return;
    }

    showToast(`Loading "${item.title}" into pixel grid...`);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        if (item.imageUrl.startsWith('http')) image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Could not load photo'));
        image.src = item.imageUrl;
      });

      const maxSide = 768;
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = Math.max(1, Math.round(img.width * scale));
      fullCanvas.height = Math.max(1, Math.round(img.height * scale));
      fullCanvas.getContext('2d').drawImage(img, 0, 0, fullCanvas.width, fullCanvas.height);

      const pz = PuzzleEngine.createPixelPuzzleFromCanvas(fullCanvas, {
        id: item.id,
        title: item.title,
        source: 'web',
        difficulty,
        contrastPct: 15,
        skipBackground: Boolean(settings.skipBackground),
      });
      await Storage.savePuzzle(pz);
      puzzles = await Storage.getAllPuzzles();
      renderGallery();
      ColoringWorkspace.open(pz, settings);
    } catch (err) {
      showToast(`Failed to load internet photo: ${err.message}`);
    }
  }

  function renderHomeRecommended() {
    const grid = document.getElementById('home-recommended-grid');
    if (!grid) return;

    if (webRecommended.length > 0) {
      grid.innerHTML = '';
      for (const item of webRecommended.slice(0, 4)) {
        const card = document.createElement('div');
        card.className = 'rec-card' + (homeDeleteMode ? ' delete-target-active' : '');
        card.innerHTML = `
          <div class="rec-thumb real-photo">
            <img src="${item.imageUrl}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <span class="rec-reason">${homeDeleteMode ? '🗑️ Click to Remove' : '🌐 Web Pick'}</span>
          </div>
          <div class="rec-meta">
            <strong title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</strong>
            <span>${homeDeleteMode ? 'Remove from picks' : 'Click to pixelate &amp; color'}</span>
          </div>
        `;
        card.addEventListener('click', () => {
          if (homeDeleteMode) {
            webRecommended = webRecommended.filter((w) => w.id !== item.id);
            setHomeDeleteMode(false);
            showToast(`Removed "${item.title}"`);
            return;
          }
          openWebRecommendedPhoto(item, 'medium');
        });
        grid.appendChild(card);
      }
      return;
    }

    if (webFeedLoading) {
      grid.innerHTML = `<p class="subtitle">Finding real photos on the internet...</p>`;
      return;
    }

    // Offline fallback to curated local picks
    const picks = getRecommendedPuzzles(4);
    if (picks.length === 0) {
      grid.innerHTML = `<p class="subtitle">You finished everything! Create or snap a new picture to keep playing.</p>`;
      return;
    }

    grid.innerHTML = '';
    for (const { puzzle: p, reason } of picks) {
      const card = document.createElement('div');
      card.className = 'rec-card';
      card.innerHTML = `
        <div class="rec-thumb">
          <img src="${p.thumbnail}" alt="${escapeHtml(p.title)}" />
          <span class="rec-reason">⭐ ${escapeHtml(reason)}</span>
        </div>
        <div class="rec-meta">
          <strong title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</strong>
          <span>${p.width}×${p.height} · ${p.palette.length} colors</span>
        </div>
      `;
      card.addEventListener('click', () => openPuzzle(p.id));
      grid.appendChild(card);
    }
  }

  // ---------------- 2. CAMERA ----------------
  function setupCameraSection() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const statusText = document.getElementById('camera-status-text');
    const startBtn = document.getElementById('btn-start-camera');
    const flipBtn = document.getElementById('btn-flip-camera');
    const snapBtn = document.getElementById('btn-snap-photo');
    const fileInput = document.getElementById('camera-file-input');

    const capturePanel = document.getElementById('camera-capture-panel');
    const editorPanel = document.getElementById('camera-editor-panel');
    const previewCanvas = document.getElementById('camera-preview-canvas');
    const togglePreviewBtn = document.getElementById('btn-toggle-cam-preview');

    const contrastSlider = document.getElementById('cam-contrast-slider');
    const squareCrop = document.getElementById('cam-square-crop');
    const skipBgCb = document.getElementById('cam-skip-bg');

    startBtn.addEventListener('click', () => startCameraStream());
    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startCameraStream();
    });

    snapBtn.addEventListener('click', () => {
      if (!video.videoWidth) return;
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      loadCapturedImage(c, 'Camera Snap');
      stopCameraStream();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const maxSide = 900;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        c.width = Math.round(img.width * ratio);
        c.height = Math.round(img.height * ratio);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        loadCapturedImage(c, file.name.replace(/\.[^.]+$/, '') || 'Uploaded Photo');
        stopCameraStream();
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
      fileInput.value = '';
    });

    document.querySelectorAll('#cam-difficulty .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#cam-difficulty .seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        camDifficulty = btn.dataset.diff;
        rebuildCameraPreview();
      });
    });

    contrastSlider.addEventListener('input', () => {
      document.getElementById('cam-contrast-val').textContent = `${contrastSlider.value}%`;
      rebuildCameraPreview();
    });
    squareCrop.addEventListener('change', rebuildCameraPreview);
    skipBgCb?.addEventListener('change', rebuildCameraPreview);

    togglePreviewBtn.addEventListener('click', () => {
      showOriginalCam = !showOriginalCam;
      togglePreviewBtn.textContent = showOriginalCam ? 'Show Pixel Grid Preview' : 'Show Original Photo';
      drawCameraEditorPreview();
    });

    document.getElementById('btn-retake-photo').addEventListener('click', () => {
      editorPanel.classList.add('hidden');
      capturePanel.classList.remove('hidden');
      capturedCanvas = null;
      previewPuzzle = null;
    });

    document.getElementById('btn-build-cam-puzzle').addEventListener('click', async () => {
      if (!previewPuzzle) return;
      previewPuzzle.title = document.getElementById('cam-title-input').value.trim() || 'My Camera Pic';
      await Storage.savePuzzle(previewPuzzle);
      const badge = Storage.unlockBadge('camera_creator');
      puzzles = await Storage.getAllPuzzles();
      showToast(badge ? `🏆 Badge Unlocked: ${badge.icon} ${badge.title}!` : 'Pixel puzzle created!');
      editorPanel.classList.add('hidden');
      capturePanel.classList.remove('hidden');
      ColoringWorkspace.open(previewPuzzle, settings);
    });

    async function startCameraStream() {
      stopCameraStream();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        statusText.textContent =
          'Live camera requires HTTPS or localhost in this browser. Use "Upload / Mobile Cam" below!';
        return;
      }
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
          audio: false,
        });
        video.srcObject = mediaStream;
        placeholder.classList.add('hidden');
        flipBtn.classList.remove('hidden');
        snapBtn.classList.remove('hidden');
        startBtn.textContent = '🔄 Restart Camera';
      } catch (err) {
        statusText.textContent = `Camera unavailable (${err.message}). You can still use "Upload / Mobile Cam" below!`;
      }
    }

    function loadCapturedImage(canvas, defaultName) {
      capturedCanvas = canvas;
      showOriginalCam = false;
      togglePreviewBtn.textContent = 'Show Original Photo';
      if (skipBgCb) skipBgCb.checked = settings.skipBackground !== false;
      document.getElementById('cam-title-input').value = defaultName.slice(0, 32);
      capturePanel.classList.add('hidden');
      editorPanel.classList.remove('hidden');
      rebuildCameraPreview();
    }

    function getCroppedSource() {
      if (!capturedCanvas) return null;
      if (!squareCrop.checked) return capturedCanvas;
      const side = Math.min(capturedCanvas.width, capturedCanvas.height);
      const sx = (capturedCanvas.width - side) / 2;
      const sy = (capturedCanvas.height - side) / 2;
      const sq = document.createElement('canvas');
      sq.width = side;
      sq.height = side;
      sq.getContext('2d').drawImage(capturedCanvas, sx, sy, side, side, 0, 0, side, side);
      return sq;
    }

    function rebuildCameraPreview() {
      const src = getCroppedSource();
      if (!src) return;
      previewPuzzle = PuzzleEngine.createPixelPuzzleFromCanvas(src, {
        title: document.getElementById('cam-title-input').value.trim() || 'My Camera Pic',
        source: 'camera',
        difficulty: camDifficulty,
        contrastPct: parseInt(contrastSlider.value, 10),
        skipBackground: skipBgCb ? skipBgCb.checked : Boolean(settings.skipBackground),
      });
      drawCameraEditorPreview();
    }

    function drawCameraEditorPreview() {
      const src = getCroppedSource();
      if (!src || !previewPuzzle) return;
      const maxBox = 440;
      const scale = Math.min(maxBox / src.width, maxBox / src.height);
      previewCanvas.width = Math.max(120, Math.round(src.width * scale));
      previewCanvas.height = Math.max(120, Math.round(src.height * scale));

      if (showOriginalCam) {
        const ctx = previewCanvas.getContext('2d');
        ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        ctx.drawImage(src, 0, 0, previewCanvas.width, previewCanvas.height);
        return;
      }

      PuzzleEngine.renderPixelPreview(previewPuzzle, previewCanvas);
    }
  }

  function stopCameraStream() {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    const video = document.getElementById('camera-video');
    if (video) video.srcObject = null;
    document.getElementById('camera-placeholder')?.classList.remove('hidden');
    document.getElementById('btn-flip-camera')?.classList.add('hidden');
    document.getElementById('btn-snap-photo')?.classList.add('hidden');
  }

  // ---------------- 3. IMAGES GALLERY ----------------
  function setupImagesSection() {
    document.querySelectorAll('#images-tabs .tab-pill').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#images-tabs .tab-pill').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        galleryTab = tab.dataset.tab;
        renderGallery();
      });
    });

    const catWrap = document.getElementById('images-category-tabs');
    if (catWrap) {
      catWrap.innerHTML = StarterPacks.CATEGORIES.map(
        (c) => `<button class="cat-pill ${c.id === galleryCategory ? 'active' : ''}" data-cat="${c.id}">${c.label}</button>`
      ).join('');
      catWrap.querySelectorAll('.cat-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          catWrap.querySelectorAll('.cat-pill').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          galleryCategory = btn.dataset.cat;
          renderGallery();
        });
      });
    }

    const searchInput = document.getElementById('web-rec-search');
    const searchBtn = document.getElementById('btn-web-rec-search');
    const shuffleBtn = document.getElementById('btn-web-rec-shuffle');

    searchBtn?.addEventListener('click', () => {
      fetchWebRecommended({ query: searchInput?.value.trim() || '' });
    });
    searchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') fetchWebRecommended({ query: searchInput.value.trim() });
    });
    shuffleBtn?.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      recommendSalt = (recommendSalt + 1) % 1000;
      fetchWebRecommended();
    });
  }

  function renderGallery() {
    const grid = document.getElementById('images-grid');
    const recToolbar = document.getElementById('recommended-toolbar');
    recToolbar?.classList.toggle('hidden', galleryTab !== 'recommended');

    const catWrap = document.getElementById('images-category-tabs');
    catWrap?.classList.toggle('hidden', galleryTab === 'recommended' || galleryTab === 'mine');

    if (galleryTab === 'recommended') {
      if (webFeedLoading && webRecommended.length === 0) {
        grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:36px;"><p class="subtitle">Searching the internet for real photos...</p></div>`;
        return;
      }
      if (webRecommended.length > 0) {
        const diff = document.getElementById('web-rec-grid-size')?.value || 'medium';
        grid.innerHTML = '';
        for (const item of webRecommended) {
          const card = document.createElement('div');
          card.className = 'puzzle-card';
          card.innerHTML = `
            <div class="puzzle-thumb-wrap">
              <img src="${item.imageUrl}" alt="${escapeHtml(item.title)}" style="object-fit:cover;" loading="lazy" />
              <span class="puzzle-badge">🌐 Web Pick</span>
            </div>
            <div class="puzzle-info">
              <div class="puzzle-info-top">
                <strong title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</strong>
              </div>
              <div class="puzzle-meta-row">
                <span>${escapeHtml(item.topic)}</span>
                <span>Click to color</span>
              </div>
            </div>
          `;
          card.querySelector('.puzzle-thumb-wrap').addEventListener('click', () => {
            const chosenDiff = document.getElementById('web-rec-grid-size')?.value || diff;
            openWebRecommendedPhoto(item, chosenDiff);
          });
          grid.appendChild(card);
        }
        return;
      }
    }

    let list = [...puzzles].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const recMap = new Map(getRecommendedPuzzles(12).map((r) => [r.puzzle.id, r.reason]));

    if (galleryTab === 'recommended') {
      list = getRecommendedPuzzles(12).map((r) => r.puzzle);
    }
    if (galleryTab === 'mine') list = list.filter((p) => p.source !== 'starter');
    if (galleryTab === 'starters') list = list.filter((p) => p.source === 'starter');
    if (galleryTab === 'completed') list = list.filter((p) => p.completed);
    if (galleryCategory !== 'all' && galleryTab !== 'mine' && galleryTab !== 'recommended') {
      list = list.filter((p) => p.category === galleryCategory);
    }

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1; text-align:center; padding: 36px;">
          <p class="subtitle">No images in this tab yet. Snap a photo in Camera or describe/draw one in Create Images!</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = '';
    for (const p of list) {
      const card = document.createElement('div');
      card.className = 'puzzle-card';
      const sourceLabel =
        galleryTab === 'recommended' && recMap.has(p.id)
          ? `⭐ ${recMap.get(p.id)}`
          : p.source === 'camera'
          ? '📷 Camera'
          : p.source === 'web'
          ? '🌐 Web'
          : p.source === 'prompt'
          ? '✨ Prompt'
          : p.source === 'doodle'
          ? '🖌️ Doodle'
          : p.source === 'pixel'
          ? '👾 Pixel'
          : p.source === 'pattern'
          ? '🌀 Pattern'
          : '✨ Starter';

      card.innerHTML = `
        <div class="puzzle-thumb-wrap">
          <img src="${p.thumbnail}" alt="${escapeHtml(p.title)}" style="image-rendering:pixelated;" />
          <span class="puzzle-badge ${p.completed ? 'done' : ''}">
            ${p.completed ? '✓ Done' : sourceLabel}
          </span>
        </div>
        <div class="puzzle-info">
          <div class="puzzle-info-top">
            <strong title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</strong>
            <div class="btn-group">
              ${p.progress > 0 ? `<button class="btn btn-small btn-secondary replay-btn" title="Watch 5s Time-Lapse">🎬</button>` : ''}
              ${p.source !== 'starter' ? `<button class="btn btn-small btn-secondary del-btn" title="Delete">🗑️</button>` : ''}
            </div>
          </div>
          <div class="puzzle-meta-row">
            <span>${p.width}×${p.height} · ${p.palette.length} colors</span>
            <span>${p.progress}%</span>
          </div>
          <div class="progress-mini"><div style="width:${p.progress}%"></div></div>
        </div>
      `;

      card.querySelector('.puzzle-thumb-wrap').addEventListener('click', () => openPuzzle(p.id));
      const replayBtn = card.querySelector('.replay-btn');
      if (replayBtn) {
        replayBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          ColoringWorkspace.openTimeLapse(p);
        });
      }
      const delBtn = card.querySelector('.del-btn');
      if (delBtn) {
        delBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await Storage.deletePuzzle(p.id);
          puzzles = await Storage.getAllPuzzles();
          renderGallery();
          renderHome();
          showToast('Image removed');
        });
      }
      grid.appendChild(card);
    }
  }

  // ---------------- 4. CREATE IMAGES ----------------
  function setupCreateSection() {
    document.querySelectorAll('#create-mode-tabs .tab-pill').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#create-mode-tabs .tab-pill').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const mode = tab.dataset.mode;
        document.getElementById('create-prompt-panel').classList.toggle('hidden', mode !== 'prompt');
        document.getElementById('create-pixel-panel').classList.toggle('hidden', mode !== 'pixel');
        document.getElementById('create-doodle-panel').classList.toggle('hidden', mode !== 'doodle');
        document.getElementById('create-pattern-panel').classList.toggle('hidden', mode !== 'pattern');
        if (mode === 'pattern') drawPatternPreview();
      });
    });

    setupPromptCreator();
    setupPixelEditor();
    setupDoodleEditor();
    setupPatternGenerator();
  }

  function setupPromptCreator() {
    const input = document.getElementById('ai-prompt-input');
    const genBtn = document.getElementById('btn-ai-generate');
    const rerollBtn = document.getElementById('btn-ai-reroll');
    const startColorBtn = document.getElementById('btn-ai-start-color');
    const modelSel = document.getElementById('ai-model-select');
    const gridSel = document.getElementById('ai-grid-size');
    const aiSkipBg = document.getElementById('ai-skip-bg');
    const statusEl = document.getElementById('ai-status-msg');
    const previewWrap = document.getElementById('ai-preview-wrap');
    const previewCanvas = document.getElementById('ai-pixel-canvas');

    refreshServerConfig();

    document.querySelectorAll('.chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        input.value = chip.dataset.prompt;
        runGenerate();
      });
    });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') runGenerate();
    });
    genBtn.addEventListener('click', () => {
      aiSeed = Math.floor(Math.random() * 100000);
      runGenerate();
    });
    rerollBtn.addEventListener('click', () => {
      aiSeed = Math.floor(Math.random() * 100000);
      runGenerate();
    });

    gridSel.addEventListener('change', () => {
      if (aiSourceCanvas) rebuildAIPixelPreview();
    });
    aiSkipBg?.addEventListener('change', () => {
      if (aiSourceCanvas) rebuildAIPixelPreview();
    });

    startColorBtn.addEventListener('click', async () => {
      if (!aiPreviewPuzzle) return;
      await Storage.savePuzzle(aiPreviewPuzzle);
      const badge = Storage.unlockBadge('ai_creator');
      puzzles = await Storage.getAllPuzzles();
      showToast(badge ? `🏆 Badge Unlocked: ${badge.icon} ${badge.title}!` : 'Created! Let’s color!');
      ColoringWorkspace.open(aiPreviewPuzzle, settings);
    });

    function rebuildAIPixelPreview() {
      const promptText = input.value.trim() || 'AI Pixel Art';
      aiPreviewPuzzle = PuzzleEngine.createPixelPuzzleFromCanvas(aiSourceCanvas, {
        title: promptText.slice(0, 34),
        source: 'prompt',
        difficulty: gridSel.value,
        contrastPct: 15,
        skipBackground: aiSkipBg ? aiSkipBg.checked : Boolean(settings.skipBackground),
      });
      const maxPrev = 340;
      const sc = Math.min(maxPrev / aiPreviewPuzzle.width, maxPrev / aiPreviewPuzzle.height);
      previewCanvas.width = Math.max(120, Math.round(aiPreviewPuzzle.width * sc));
      previewCanvas.height = Math.max(120, Math.round(aiPreviewPuzzle.height * sc));
      PuzzleEngine.renderPixelPreview(aiPreviewPuzzle, previewCanvas);
      previewWrap.classList.remove('hidden');
    }

    async function runGenerate() {
      const prompt = input.value.trim();
      if (!prompt) {
        showToast('Type what you want to create first!');
        input.focus();
        return;
      }

      const model = modelSel.value;
      genBtn.disabled = true;
      rerollBtn.disabled = true;
      statusEl.textContent =
        model === 'pollinations'
          ? 'Generating with Pollinations... (5–15s)'
          : 'Generating high-quality art with Nano Banana...';

      try {
        const img = await fetchGeneratedImage(prompt, aiSeed, model);
        const maxSide = 768;
        const sc = Math.min(1, maxSide / Math.max(img.width || 512, img.height || 512));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round((img.width || 512) * sc));
        c.height = Math.max(1, Math.round((img.height || 512) * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        aiSourceCanvas = c;
        rebuildAIPixelPreview();
        statusEl.textContent = 'Ready! Pick a grid size or hit "Color This Picture!"';
      } catch (err) {
        statusEl.textContent = `Could not generate image: ${err.message}`;
      } finally {
        genBtn.disabled = false;
        rerollBtn.disabled = false;
      }
    }

    async function fetchGeneratedImage(prompt, seed, model) {
      const proxyUrl = `/api/generate?prompt=${encodeURIComponent(prompt)}&seed=${seed}&model=${encodeURIComponent(model)}`;
      try {
        const resp = await fetch(proxyUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          const objUrl = URL.createObjectURL(blob);
          return await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
              URL.revokeObjectURL(objUrl);
              resolve(img);
            };
            img.onerror = () => {
              URL.revokeObjectURL(objUrl);
              reject(new Error('Invalid image response'));
            };
            img.src = objUrl;
          });
        }
        if (resp.status !== 404) {
          const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
          throw new Error(errText || `HTTP ${resp.status}`);
        }
      } catch (err) {
        if (model !== 'pollinations') throw err;
      }

      if (model !== 'pollinations') {
        throw new Error('Nano Banana requires running server.py locally (or switch AI Model to Free Pollinations online).');
      }

      // Direct Pollinations fallback for static GitHub Pages hosting
      const directUrl = `https://gen.pollinations.ai/image/${encodeURIComponent(
        prompt + ', cute pixel art sprite, bold clean colors, centered subject'
      )}?model=flux&width=512&height=512&seed=${seed}&nologo=true`;
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Image service unreachable'));
        img.src = directUrl;
      });
    }
  }

  async function refreshServerConfig() {
    const statusEl = document.getElementById('api-key-status');
    const modelSel = document.getElementById('ai-model-select');
    try {
      const resp = await fetch('/api/config');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const cfg = await resp.json();
      if (statusEl) {
        statusEl.textContent = cfg.hasKey
          ? 'Nano Banana API key is configured ✓ (stored privately in .env).'
          : 'No API key configured yet — paste one to enable Nano Banana.';
      }
      if (modelSel && !cfg.hasKey) {
        modelSel.value = 'pollinations';
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = 'Static web mode (GitHub Pages) — use Free (Pollinations) online, or run server.py locally for Nano Banana.';
      }
      if (modelSel) modelSel.value = 'pollinations';
    }
  }

  function buildSwatchBar(containerId, initialColor, onPick) {
    const wrap = document.getElementById(containerId);
    wrap.innerHTML = '';
    CREATE_PALETTE.forEach((hex) => {
      const b = document.createElement('button');
      b.className = 'swatch-btn' + (hex === initialColor ? ' active' : '');
      b.style.backgroundColor = hex;
      b.addEventListener('click', () => {
        wrap.querySelectorAll('.swatch-btn').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        onPick(hex);
      });
      wrap.appendChild(b);
    });
  }

  function setupDoodleEditor() {
    const canvas = document.getElementById('doodle-canvas');
    const ctx = canvas.getContext('2d');
    const eraserBtn = document.getElementById('doodle-eraser');

    const resetCanvas = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    resetCanvas();

    buildSwatchBar('doodle-swatches', doodleColor, (hex) => {
      doodleColor = hex;
      doodleErasing = false;
      eraserBtn.style.borderColor = '';
    });

    eraserBtn.addEventListener('click', () => {
      doodleErasing = !doodleErasing;
      eraserBtn.style.borderColor = doodleErasing ? 'var(--primary)' : '';
    });
    document.getElementById('doodle-clear').addEventListener('click', resetCanvas);

    let lastPt = null;
    const getPos = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      };
    };

    const strokeTo = (pt) => {
      ctx.strokeStyle = doodleErasing ? '#ffffff' : doodleColor;
      ctx.lineWidth = parseInt(document.getElementById('doodle-size').value, 10);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lastPt.x, lastPt.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPt = pt;
    };

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      doodleDrawing = true;
      lastPt = getPos(e);
      strokeTo({ x: lastPt.x + 0.1, y: lastPt.y + 0.1 });
    });
    canvas.addEventListener('pointermove', (e) => {
      if (doodleDrawing) strokeTo(getPos(e));
    });
    canvas.addEventListener('pointerup', () => (doodleDrawing = false));
    canvas.addEventListener('pointercancel', () => (doodleDrawing = false));

    document.getElementById('btn-doodle-to-puzzle').addEventListener('click', async () => {
      const title = document.getElementById('doodle-title').value.trim() || 'My Doodle';
      const pz = PuzzleEngine.createPixelPuzzleFromCanvas(canvas, {
        title,
        source: 'doodle',
        difficulty: 'medium',
        contrastPct: 0,
      });
      await Storage.savePuzzle(pz);
      puzzles = await Storage.getAllPuzzles();
      ColoringWorkspace.open(pz, settings);
    });
  }

  function setupPixelEditor() {
    const canvas = document.getElementById('pixel-create-canvas');
    const ctx = canvas.getContext('2d');
    const sizeSel = document.getElementById('pixel-grid-size');
    const eraserBtn = document.getElementById('pixel-eraser');

    const initGrid = (n) => {
      pixelSize = n;
      pixelGrid = new Array(n * n).fill(null);
      drawPixelEditor();
    };

    const drawPixelEditor = () => {
      const cell = canvas.width / pixelSize;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let y = 0; y < pixelSize; y++) {
        for (let x = 0; x < pixelSize; x++) {
          const hex = pixelGrid[y * pixelSize + x];
          if (hex) {
            ctx.fillStyle = hex;
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          ctx.strokeRect(x * cell, y * cell, cell, cell);
        }
      }
    };

    initGrid(16);

    buildSwatchBar('pixel-swatches', pixelColor, (hex) => {
      pixelColor = hex;
      pixelErasing = false;
      eraserBtn.style.borderColor = '';
    });

    eraserBtn.addEventListener('click', () => {
      pixelErasing = !pixelErasing;
      eraserBtn.style.borderColor = pixelErasing ? 'var(--primary)' : '';
    });
    sizeSel.addEventListener('change', () => initGrid(parseInt(sizeSel.value, 10)));
    document.getElementById('pixel-clear').addEventListener('click', () => initGrid(pixelSize));

    const paintAt = (e) => {
      const r = canvas.getBoundingClientRect();
      const gx = Math.floor(((e.clientX - r.left) / r.width) * pixelSize);
      const gy = Math.floor(((e.clientY - r.top) / r.height) * pixelSize);
      if (gx < 0 || gy < 0 || gx >= pixelSize || gy >= pixelSize) return;
      pixelGrid[gy * pixelSize + gx] = pixelErasing ? null : pixelColor;
      drawPixelEditor();
    };

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      pixelDrawing = true;
      paintAt(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (pixelDrawing) paintAt(e);
    });
    canvas.addEventListener('pointerup', () => (pixelDrawing = false));
    canvas.addEventListener('pointercancel', () => (pixelDrawing = false));

    document.getElementById('btn-pixel-to-puzzle').addEventListener('click', async () => {
      const hasAny = pixelGrid.some(Boolean);
      if (!hasAny) {
        showToast('Paint at least a few pixels first!');
        return;
      }
      const title = document.getElementById('pixel-title').value.trim() || 'My Pixel Art';
      const pz = PuzzleEngine.createPixelPuzzle({
        title,
        source: 'pixel',
        width: pixelSize,
        height: pixelSize,
        gridHex: pixelGrid,
      });
      await Storage.savePuzzle(pz);
      puzzles = await Storage.getAllPuzzles();
      ColoringWorkspace.open(pz, settings);
    });
  }

  function setupPatternGenerator() {
    document.getElementById('pattern-style').addEventListener('change', drawPatternPreview);
    document.getElementById('pattern-palette').addEventListener('change', drawPatternPreview);
    document.getElementById('btn-reroll-pattern').addEventListener('click', () => {
      patternSeed = Math.floor(Math.random() * 100000);
      drawPatternPreview();
    });

    document.getElementById('btn-pattern-to-puzzle').addEventListener('click', async () => {
      const canvas = document.getElementById('pattern-preview-canvas');
      const title = document.getElementById('pattern-title').value.trim() || 'Custom Pattern';
      const pz = PuzzleEngine.createPixelPuzzleFromCanvas(canvas, {
        title,
        source: 'pattern',
        difficulty: 'simple',
        contrastPct: 0,
      });
      await Storage.savePuzzle(pz);
      puzzles = await Storage.getAllPuzzles();
      ColoringWorkspace.open(pz, settings);
    });
  }

  function drawPatternPreview() {
    const canvas = document.getElementById('pattern-preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const style = document.getElementById('pattern-style').value;
    const theme = document.getElementById('pattern-palette').value;

    const themes = {
      sunset: ['#2b2d42', '#8d99ae', '#ef233c', '#ff7b00', '#ffd166'],
      ocean: ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8'],
      forest: ['#1b4332', '#2d6a4f', '#52b788', '#b7e4c7', '#e9c46a'],
      neon: ['#10002b', '#7b2cbf', '#ff006e', '#00f5d4', '#fee440'],
    };
    const colors = themes[theme] || themes.sunset;
    let s = patternSeed;
    const rand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };

    ctx.fillStyle = colors[0];
    ctx.fillRect(0, 0, w, h);

    if (style === 'mandala') {
      const cx = w / 2;
      const cy = h / 2;
      const rings = 4;
      for (let r = rings; r >= 1; r--) {
        const radius = (r / rings) * (w * 0.46);
        const petals = 6 + Math.floor(rand() * 3) * 2;
        const col = colors[r % colors.length];
        for (let i = 0; i < petals; i++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate((i / petals) * Math.PI * 2 + r * 0.25);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(radius * 0.52, 0, radius * 0.44, radius * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.fillStyle = colors[4];
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'stainedglass') {
      const pts = [];
      const cols = 4, rows = 4;
      for (let gy = 0; gy <= rows; gy++) {
        for (let gx = 0; gx <= cols; gx++) {
          const jitterX = gx === 0 || gx === cols ? 0 : (rand() - 0.5) * (w / cols) * 0.65;
          const jitterY = gy === 0 || gy === rows ? 0 : (rand() - 0.5) * (h / rows) * 0.65;
          pts.push([(gx / cols) * w + jitterX, (gy / rows) * h + jitterY]);
        }
      }
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * (cols + 1) + gx;
          const p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + cols + 2], p4 = pts[i + cols + 1];
          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.beginPath();
          ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]);
          ctx.closePath(); ctx.fill();

          ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
          ctx.beginPath();
          ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]);
          ctx.closePath(); ctx.fill();
        }
      }
    } else {
      const bands = 6;
      for (let b = 0; b < bands; b++) {
        ctx.fillStyle = colors[b % colors.length];
        ctx.beginPath();
        const baseY = (b / bands) * h;
        ctx.moveTo(0, baseY);
        const amp = 20 + rand() * 25;
        const freq = 0.015 + rand() * 0.01;
        for (let x = 0; x <= w; x += 12) {
          ctx.lineTo(x, baseY + Math.sin(x * freq + b) * amp);
        }
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // ---------------- 5. SETTINGS ----------------
  function setupSettingsSection() {
    const toolSel = document.getElementById('set-tool-mode');
    const highlightCb = document.getElementById('set-highlight');
    const autoNextCb = document.getElementById('set-auto-next');
    const mysteryCb = document.getElementById('set-mystery');
    const skipBgSettingCb = document.getElementById('set-skip-bg');
    const darkCb = document.getElementById('set-dark-mode');
    const speedrunCb = document.getElementById('set-speedrun');
    const soundCb = document.getElementById('set-sound');
    const packSel = document.getElementById('set-sound-pack');
    const testSoundBtn = document.getElementById('btn-test-sound');
    const volSlider = document.getElementById('set-sound-volume');
    const ambientSel = document.getElementById('set-ambient-mode');
    const ambientSlider = document.getElementById('set-ambient-volume');
    const bgPromptInput = document.getElementById('set-bg-prompt');
    const bgSetBtn = document.getElementById('btn-set-bg');
    const bgClearBtn = document.getElementById('btn-clear-bg');
    const bgOpacitySlider = document.getElementById('set-bg-opacity');

    if (packSel && packSel.options.length === 0) {
      SoundFX.SOUND_PACKS.forEach((pk) => {
        const opt = document.createElement('option');
        opt.value = pk.id;
        opt.textContent = pk.name;
        packSel.appendChild(opt);
      });
    }

    const sync = () => {
      settings.toolMode = toolSel.value;
      settings.highlightActive = highlightCb.checked;
      settings.autoNext = autoNextCb.checked;
      settings.mysteryMode = mysteryCb.checked;
      settings.skipBackground = skipBgSettingCb.checked;
      settings.darkMode = darkCb.checked;
      settings.speedrunTimer = speedrunCb.checked;
      settings.sound = soundCb.checked;
      settings.soundPack = packSel.value;
      settings.soundVolume = parseInt(volSlider.value, 10);
      settings.ambientMode = ambientSel.value;
      settings.ambientVolume = parseInt(ambientSlider.value, 10);
      settings.customBgOpacity = parseInt(bgOpacitySlider.value, 10);
      Storage.saveSettings(settings);
      applySettingsToUI();
    };

    [toolSel, highlightCb, autoNextCb, mysteryCb, skipBgSettingCb, darkCb, speedrunCb, soundCb, packSel, ambientSel].forEach((el) => {
      el.addEventListener('change', sync);
    });
    packSel.addEventListener('change', () => {
      SoundFX.setPack(packSel.value);
      SoundFX.testPack();
    });
    testSoundBtn.addEventListener('click', () => {
      SoundFX.testPack();
    });
    volSlider.addEventListener('input', () => {
      const val = parseInt(volSlider.value, 10);
      if (val > 0 && !soundCb.checked) soundCb.checked = true;
      sync();
    });
    volSlider.addEventListener('change', () => {
      if ((settings.soundVolume ?? 70) > 0) SoundFX.pop();
    });
    ambientSlider.addEventListener('input', () => {
      const val = parseInt(ambientSlider.value, 10);
      if (val > 0 && ambientSel.value === 'off') ambientSel.value = 'rain';
      sync();
    });
    bgOpacitySlider?.addEventListener('input', sync);

    const applyCustomBgPrompt = async (textOverride) => {
      const prompt = (textOverride !== undefined ? textOverride : bgPromptInput.value).trim();
      if (!prompt) {
        showToast('Type a background (e.g. turkey flag, usa flag, starry night)');
        bgPromptInput?.focus();
        return;
      }
      if (textOverride !== undefined && bgPromptInput) bgPromptInput.value = textOverride;
      bgSetBtn.disabled = true;
      bgSetBtn.textContent = '⏳ Applying...';
      try {
        const modelSel = document.getElementById('ai-model-select');
        const model = modelSel ? modelSel.value : 'pollinations';
        const bg = await BackgroundManager.generateAndSave(prompt, model);
        applySettingsToUI();
        showToast(`Background set: ${bg.label}`);
      } catch (err) {
        showToast(`Could not set background: ${err.message}`);
      } finally {
        bgSetBtn.disabled = false;
        bgSetBtn.textContent = '✨ Set Background';
      }
    };

    bgSetBtn?.addEventListener('click', () => applyCustomBgPrompt());
    bgPromptInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') applyCustomBgPrompt();
    });
    bgClearBtn?.addEventListener('click', () => {
      BackgroundManager.saveBackground(null);
      if (bgPromptInput) bgPromptInput.value = '';
      applySettingsToUI();
      showToast('Background cleared');
    });
    document.querySelectorAll('.bg-chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => applyCustomBgPrompt(chip.dataset.bg));
    });

    document.getElementById('btn-save-api-key').addEventListener('click', async () => {
      const keyInput = document.getElementById('set-api-key-input');
      const apiKey = keyInput.value.trim();
      if (!apiKey) {
        showToast('Paste an API key first');
        return;
      }
      try {
        const resp = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey }),
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        keyInput.value = '';
        await refreshServerConfig();
        showToast('API key saved!');
      } catch (err) {
        showToast(`Failed to save key: ${err.message}`);
      }
    });

    document.getElementById('btn-reset-data').addEventListener('click', async () => {
      if (!confirm('Reset all custom images, coloring progress, and stats?')) return;
      localStorage.removeItem(DELETED_STARTERS_KEY);
      BackgroundManager.saveBackground(null);
      await Storage.clearAllPuzzles();
      Storage.resetAllStats();
      await loadOrSeedPuzzles();
      applySettingsToUI();
      renderHome();
      renderGallery();
      showToast('All data reset');
    });
  }

  function applySettingsToUI() {
    const vol = Number.isFinite(settings.soundVolume) ? settings.soundVolume : 70;
    const ambVol = Number.isFinite(settings.ambientVolume) ? settings.ambientVolume : 45;
    const ambMode = settings.ambientMode || 'off';
    const bgOp = Number.isFinite(settings.customBgOpacity) ? settings.customBgOpacity : 42;
    const savedBg = BackgroundManager.getSavedBackground();
    BackgroundManager.applyBackground(savedBg, bgOp);

    document.body.dataset.theme = settings.darkMode ? 'dark' : 'light';
    SoundFX.setEnabled(settings.sound);
    SoundFX.setVolume(vol / 100);
    SoundFX.setPack(settings.soundPack || 'pop');
    SoundFX.setAmbientMode(ambMode);
    SoundFX.setAmbientVolume(ambVol / 100);
    document.getElementById('set-tool-mode').value = settings.toolMode;
    document.getElementById('set-highlight').checked = settings.highlightActive;
    document.getElementById('set-auto-next').checked = settings.autoNext;
    document.getElementById('set-mystery').checked = settings.mysteryMode;
    document.getElementById('set-skip-bg').checked = settings.skipBackground !== false;
    const camSkip = document.getElementById('cam-skip-bg');
    if (camSkip) camSkip.checked = settings.skipBackground !== false;
    const aiSkip = document.getElementById('ai-skip-bg');
    if (aiSkip) aiSkip.checked = settings.skipBackground !== false;
    document.getElementById('set-dark-mode').checked = settings.darkMode;
    document.getElementById('set-speedrun').checked = Boolean(settings.speedrunTimer);
    document.getElementById('set-sound').checked = settings.sound;
    document.getElementById('set-sound-pack').value = settings.soundPack || 'pop';
    document.getElementById('set-sound-volume').value = vol;
    document.getElementById('set-sound-volume-val').textContent = `${vol}%`;
    document.getElementById('set-volume-icon').textContent =
      !settings.sound || vol === 0 ? '🔇' : vol < 45 ? '🔉' : '🔊';
    document.getElementById('set-ambient-mode').value = ambMode;
    document.getElementById('set-ambient-volume').value = ambVol;
    document.getElementById('set-ambient-volume-val').textContent = `${ambVol}%`;
    document.getElementById('set-ambient-icon').textContent =
      ambMode === 'fireplace' ? '🔥' : ambMode === 'rain' ? '🌧️' : '🔇';

    const bgOpacityEl = document.getElementById('set-bg-opacity');
    const bgOpacityVal = document.getElementById('set-bg-opacity-val');
    const bgStatus = document.getElementById('bg-status-text');
    if (bgOpacityEl) bgOpacityEl.value = bgOp;
    if (bgOpacityVal) bgOpacityVal.textContent = `${bgOp}%`;
    if (bgStatus) {
      bgStatus.textContent = savedBg
        ? `Active background: ${savedBg.label} (visible behind app & coloring board).`
        : 'Type a flag (e.g. turkey flag, usa flag, japan flag) or any scene to put it in the background.';
    }
  }

  async function openPuzzle(id, options = {}) {
    const pz = await Storage.getPuzzle(id);
    if (!pz) return;
    ColoringWorkspace.open(pz, settings, options);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  return { init };
})();

window.addEventListener('DOMContentLoaded', () => {
  App.init();
});

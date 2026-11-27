// Main App Controller: 5 Sections (Home, Camera, Images, Create Images, Settings)

const App = (() => {
  let settings = Storage.getSettings();
  let puzzles = [];
  let currentSection = 'home';
  let galleryTab = 'all';
  let galleryCategory = 'all';
  let gallerySearch = '';
  let gallerySort = 'newest';
  let galleryAlbum = 'all';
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
  let liveMirrorOn = false;
  let liveMirrorRaf = null;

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
  let deferredInstallPrompt = null;

  function registerPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    }

    const installBtn = document.getElementById('btn-install-app');
    const settingsBtn = document.getElementById('btn-settings-install');
    const statusEl = document.getElementById('pwa-install-status');

    const updateInstallUI = () => {
      const isStandalone =
        window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
      if (isStandalone) {
        installBtn?.classList.add('hidden');
        if (settingsBtn) {
          settingsBtn.textContent = '✓ Installed';
          settingsBtn.disabled = true;
        }
        if (statusEl) statusEl.textContent = 'ChillPix is running in standalone app mode (offline ready!).';
        return;
      }
      installBtn?.classList.toggle('hidden', !deferredInstallPrompt);
      if (settingsBtn) {
        settingsBtn.disabled = false;
        settingsBtn.textContent = deferredInstallPrompt ? '📲 Install Now' : '📲 How to Install';
      }
    };

    const triggerInstall = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          showToast('📲 Installing ChillPix App!');
        }
        deferredInstallPrompt = null;
        updateInstallUI();
        return;
      }
      showToast('Open your browser menu → "Install ChillPix" or "Add to Home Screen"!');
    };

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallUI();
      showToast('🎉 ChillPix installed as an app!');
    });

    installBtn?.addEventListener('click', triggerInstall);
    settingsBtn?.addEventListener('click', triggerInstall);
    updateInstallUI();
  }

  async function init() {
    if (Storage.hasPassword()) {
      document.getElementById('lock-screen')?.classList.remove('hidden');
      document.getElementById('lock-screen')?.setAttribute('aria-hidden', 'false');
    }

    applySettingsToUI();
    await loadOrSeedPuzzles();
    ColoringWorkspace.init({
      onClose: async () => {
        const prevCompleted = new Set(puzzles.filter((p) => p.completed).map((p) => p.id));
        puzzles = await Storage.getAllPuzzles();
        for (const pack of StarterPacks.MYSTERY_PACKS || []) {
          for (let i = 0; i < pack.puzzleIds.length - 1; i++) {
            const curId = pack.puzzleIds[i];
            const nextId = pack.puzzleIds[i + 1];
            const curP = puzzles.find((p) => p.id === curId);
            if (curP?.completed && !prevCompleted.has(curId)) {
              const nextP = puzzles.find((p) => p.id === nextId);
              if (nextP) showToast(`🔓 Mystery Pack Unlocked: ${nextP.title}!`);
            }
          }
        }
        applySettingsToUI();
        renderHome();
        renderGallery();
        if (currentSection === 'trophies') renderTrophyWall();
      },
      onBadgesUnlocked: (badges) => {
        if (!badges || badges.length === 0) return;
        const first = badges[0];
        showToast(`🏆 Badge Unlocked: ${first.icon} ${first.title}!`);
        renderHome();
      },
      onShare: (pz) => openShareModal(pz),
      onWeatherCycle: () => {
        const order = ['off', 'cherry', 'snow', 'fireflies', 'matrix'];
        const next = order[(order.indexOf(settings.weatherMode || 'off') + 1) % order.length];
        settings.weatherMode = next;
        Storage.saveSettings(settings);
        applySettingsToUI();
      },
      onQuestNotice: (res) => {
        if (res.leveledUpTo) {
          showToast(`⬆️ LEVEL ${res.leveledUpTo}! Earned +1 💣 Bonus Bomb!`);
        } else if (res.questsCompletedNow?.length) {
          const q = res.questsCompletedNow[0];
          showToast(`🎯 Daily Quest Done: ${q.title} (+${q.xp} XP)!`);
        }
      },
      onSlideRemix: (pz) => openSlidePuzzle(pz),
    });

    setupNavigation();
    setupBossKey();
    setupGridPicker();
    setupTutorial({ deferAutoOpen: true });
    setupCameraSection();
    setupImagesSection();
    setupCreateSection();
    setupSettingsSection();
    setupShareFeature();
    setupMosaicModal();
    setupSlidePuzzleModal();
    setupPasswordLock();
    setupScreenTimeTracker();
    registerPWA();

    renderHome();
    renderGallery();
    renderTrophyWall();
    fetchWebRecommended();

    startSecurityAndStartupFlow();
  }

  const BOSS_THEMES = {
    work: {
      tabTitle: 'Q4 Operations & Sync Notes — Docs',
      docTitle: 'Q4 Operations & Weekly Sync Notes',
      docSub: 'Saved locally · Last edited just now',
      statusTag: 'Internal Draft',
      terminal: false,
      nav: ['📄 Meeting Notes', '📊 Sprint Metrics', '📅 Action Items', '📁 Archive (2026)'],
      heading: 'Weekly Planning & Follow-Ups',
      bullets: [
        'Review Q4 deliverable timeline and confirm resource allocation with engineering.',
        "Finalize vendor checklist before Friday's status sync.",
        'Consolidate feedback from client walkthrough and update tracking sheet.',
      ],
      notes:
        'Action items:\n- Follow up on infrastructure metrics review\n- Confirm updated milestones for next sprint\n- Prepare summary slide deck for Monday standup',
    },
    school: {
      tabTitle: 'AP Study Guide & Essay Notes — Google Docs',
      docTitle: 'Unit 5 Study Guide & Essay Outline',
      docSub: 'Google Docs · All changes saved',
      statusTag: 'Class Notes',
      terminal: false,
      nav: ['📚 Lecture Summary', '📝 Essay Outline', '🔬 Key Terms', '📅 Exam Prep'],
      heading: 'Key Concepts & Review Questions',
      bullets: [
        'Compare primary causes and long-term economic shifts across chapters 12–14.',
        'Review key vocabulary definitions and lab observations before Friday quiz.',
        'Draft thesis statement + three supporting evidence paragraphs for essay.',
      ],
      notes:
        'Study Checklist:\n- Re-read Chapter 14 summary & highlight primary sources\n- Complete practice problems #1–15\n- Outline conclusion linking evidence back to thesis',
    },
    terminal: {
      tabTitle: 'build-pipeline — node server.js',
      docTitle: 'workspace@dev:~/services/api-gateway — bash',
      docSub: 'PID 18422 · Watching files for changes...',
      statusTag: 'LISTENING :3000',
      terminal: true,
      nav: ['> server.log', '> build.out', '> test-suite', '> env.check'],
      heading: '$ npm run build && npm test',
      bullets: [
        '[09:42:11] INFO  Compiled 42 modules cleanly in 1.38s',
        '[09:42:12] INFO  Healthcheck OK (pool=8/8, latency=4.2ms)',
        '[09:42:14] PASS  48/48 unit & integration assertions passed',
      ],
      notes:
        '$ tail -f logs/worker.log\n[worker-01] job_id=9821 status=completed duration=118ms\n[worker-02] heartbeat ok\n[scheduler] next sync in 04m 12s',
    },
  };

  function applyBossThemeContent() {
    const bossEl = document.getElementById('boss-screen');
    if (!bossEl) return;
    const theme = BOSS_THEMES[settings.bossTheme || 'work'] || BOSS_THEMES.work;
    bossEl.classList.toggle('terminal-theme', Boolean(theme.terminal));
    const titleEl = document.getElementById('boss-doc-title');
    const subEl = document.getElementById('boss-doc-sub');
    const tagEl = document.getElementById('boss-status-tag');
    const sideEl = document.getElementById('boss-sidebar');
    const headEl = document.getElementById('boss-heading');
    const bullEl = document.getElementById('boss-bullets');
    const taEl = document.getElementById('boss-textarea');

    if (titleEl) titleEl.textContent = theme.docTitle;
    if (subEl) subEl.textContent = theme.docSub;
    if (tagEl) tagEl.textContent = theme.statusTag;
    if (sideEl) {
      sideEl.innerHTML = theme.nav
        .map((label, idx) => `<div class="boss-nav-item ${idx === 0 ? 'active' : ''}">${escapeHtml(label)}</div>`)
        .join('');
    }
    if (headEl) headEl.textContent = theme.heading;
    if (bullEl) bullEl.innerHTML = theme.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('');
    if (taEl) taEl.value = theme.notes;
    return theme;
  }

  function setupBossKey() {
    let bossActive = false;
    const bossEl = document.getElementById('boss-screen');
    const origTitle = document.title;

    const setBossState = (next) => {
      bossActive = Boolean(next);
      const theme = applyBossThemeContent();
      bossEl?.classList.toggle('hidden', !bossActive);
      bossEl?.setAttribute('aria-hidden', bossActive ? 'false' : 'true');
      document.title = bossActive ? (theme?.tabTitle || 'Notes — Draft') : origTitle;
      SoundFX.setBossMuted(bossActive);
      ColoringWorkspace.setPaused(bossActive);
    };

    const toggleBoss = () => setBossState(!bossActive);

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key && e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleBoss();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && settings.autoBossOnLeave && !bossActive) {
        setBossState(true);
      }
    });

    const unlockAmbient = () => SoundFX.ensureAmbientUnlocked();
    window.addEventListener('pointerdown', unlockAmbient, { passive: true });
    window.addEventListener('keydown', unlockAmbient, { passive: true });

    document.getElementById('btn-test-boss')?.addEventListener('click', toggleBoss);
  }

  function setupTutorial({ deferAutoOpen = false } = {}) {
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

    if (!deferAutoOpen && !localStorage.getItem(SEEN_KEY)) {
      openModal();
    }
  }

  function maybeShowFirstTimeTutorial() {
    const SEEN_KEY = 'chromanum_seen_tutorial_v1';
    if (!localStorage.getItem(SEEN_KEY)) {
      document.getElementById('tutorial-modal')?.classList.remove('hidden');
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
    const allSeeded = [
      ...StarterPacks.getAllStarterPuzzles(),
      ...(StarterPacks.getMysteryPackPuzzles ? StarterPacks.getMysteryPackPuzzles() : []),
    ];
    if (existing.length === 0) {
      const starters = allSeeded.filter((s) => !deletedStarters.has(s.id));
      for (const s of starters) await Storage.savePuzzle(s);
      puzzles = starters;
      return;
    }

    // Seed any newly added starter/mystery packs (unless user deleted them) & upgrade legacy/low-res untouched starters
    const freshById = new Map(allSeeded.map((s) => [s.id, s]));
    const existingIds = new Set(existing.map((p) => p.id));
    let upgraded = false;

    for (const s of allSeeded) {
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
    document.getElementById('btn-surprise-me')?.addEventListener('click', runZenRandomizer);
  }

  async function runZenRandomizer() {
    const btn = document.getElementById('btn-surprise-me');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '🎲 Picking...';
    }
    try {
      if (webRecommended.length === 0) {
        recommendSalt = (recommendSalt + 1) % 1000;
        await fetchWebRecommended();
      }
      const gridDiff = settings.defaultGrid && settings.defaultGrid !== 'ask' ? settings.defaultGrid : 'medium';

      if (webRecommended.length > 0) {
        const freshPool = webRecommended.filter((w) => !puzzles.some((p) => p.id === w.id));
        const pool = freshPool.length > 0 ? freshPool : webRecommended;
        const pick = pool[Math.floor(Math.random() * pool.length)];

        const existing = puzzles.find((p) => p.id === pick.id);
        if (existing) {
          ColoringWorkspace.open(existing, settings);
          return;
        }
        showToast(`🎲 Surprise Me: "${pick.title}"`);
        const img = await new Promise((resolve, reject) => {
          const image = new Image();
          if (pick.imageUrl.startsWith('http')) image.crossOrigin = 'anonymous';
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('Could not load photo'));
          image.src = pick.imageUrl;
        });
        const maxSide = 768;
        const sc = Math.min(1, maxSide / Math.max(img.width, img.height));
        const fullCanvas = document.createElement('canvas');
        fullCanvas.width = Math.max(1, Math.round(img.width * sc));
        fullCanvas.height = Math.max(1, Math.round(img.height * sc));
        fullCanvas.getContext('2d').drawImage(img, 0, 0, fullCanvas.width, fullCanvas.height);

        const pz = PuzzleEngine.createPixelPuzzleFromCanvas(fullCanvas, {
          id: pick.id,
          title: pick.title,
          source: 'web',
          difficulty: gridDiff,
          contrastPct: 15,
          skipBackground: settings.skipBackground !== false,
        });
        await Storage.savePuzzle(pz);
        puzzles = await Storage.getAllPuzzles();
        renderGallery();
        ColoringWorkspace.open(pz, settings);
        return;
      }

      // Offline fallback: random unfinished starter
      const unfinished = puzzles.filter((p) => !p.completed);
      const fallbackPool = unfinished.length > 0 ? unfinished : puzzles;
      if (fallbackPool.length > 0) {
        const chosen = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
        showToast(`🎲 Surprise Me: "${chosen.title}"`);
        openPuzzle(chosen.id);
      }
    } catch (err) {
      showToast(`Surprise Me failed: ${err.message}`);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🎲 Surprise Me!';
      }
    }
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
    if (section === 'trophies') renderTrophyWall();
  }

  // ---------------- 1. HOME ----------------
  function renderTrophyWall() {
    const stats = Storage.getStats();
    const completed = puzzles.filter((p) => p.completed).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const byId = new Map(completed.map((p) => [p.id, p]));
    const pinnedIds = (stats.pinnedTrophies || []).filter((id) => byId.has(id));
    const unlockedCount = Storage.ACHIEVEMENTS.filter((a) => Boolean(stats.badges?.[a.id])).length;

    const elComp = document.getElementById('tr-completed');
    const elPin = document.getElementById('tr-pinned');
    const elCombo = document.getElementById('tr-max-combo');
    const elBlitz = document.getElementById('tr-blitz');
    const elBadges = document.getElementById('tr-badges');
    if (elComp) elComp.textContent = completed.length;
    if (elPin) elPin.textContent = pinnedIds.length;
    if (elCombo) elCombo.textContent = `${stats.maxCombo || 0}x`;
    if (elBlitz) elBlitz.textContent = stats.bestBlitzScore || 0;
    if (elBadges) elBadges.textContent = `${unlockedCount}/${Storage.ACHIEVEMENTS.length}`;

    const shelf = document.getElementById('trophies-pinned-grid');
    if (shelf) {
      if (pinnedIds.length === 0) {
        shelf.innerHTML = `<p class="subtitle" style="grid-column:1/-1;">No pinned masterpieces yet — finish any picture and click 📌 Pin below!</p>`;
      } else {
        shelf.innerHTML = '';
        for (const id of pinnedIds) {
          const p = byId.get(id);
          const plaque = document.createElement('div');
          plaque.className = 'trophy-plaque';
          plaque.innerHTML = `
            <img src="${p.thumbnail}" alt="${escapeHtml(p.title)}" />
            <div class="trophy-plaque-plate">
              <strong title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</strong>
              <span>${p.width}×${p.height} · ${p.elapsedMs ? ColoringWorkspace.formatTimeMs(p.elapsedMs) : 'Chill Mode'}</span>
            </div>
            <div class="btn-group" style="justify-content:center;">
              <button class="btn btn-small btn-secondary tr-open-btn">View</button>
              <button class="btn btn-small btn-secondary tr-unpin-btn">Unpin</button>
            </div>
          `;
          plaque.querySelector('.tr-open-btn').addEventListener('click', () => openPuzzle(p.id));
          plaque.querySelector('.tr-unpin-btn').addEventListener('click', () => {
            Storage.togglePinnedTrophy(p.id);
            renderTrophyWall();
          });
          shelf.appendChild(plaque);
        }
      }
    }

    const lb = document.getElementById('trophies-leaderboard');
    if (lb) {
      const entries = Object.entries(stats.bestTimes || {}).sort((a, b) => (parseInt(a[0], 10) || 0) - (parseInt(b[0], 10) || 0));
      if (entries.length === 0) {
        lb.innerHTML = `<p class="subtitle">Turn on Speedrun Timer Mode in Settings and beat a puzzle to set your first record!</p>`;
      } else {
        lb.innerHTML = entries
          .map(([gridKey, ms]) => {
            const hasGhost = Boolean(stats.bestRuns && stats.bestRuns[gridKey]);
            return `
              <div class="leaderboard-row">
                <strong>🥇 ${escapeHtml(gridKey)} Grid</strong>
                <span>${hasGhost ? '👻 Ghost Ready · ' : ''}<strong>⏱ ${ColoringWorkspace.formatTimeMs(ms)}</strong></span>
              </div>
            `;
          })
          .join('');
      }
    }

    const bGrid = document.getElementById('trophies-badges-grid');
    if (bGrid) {
      bGrid.innerHTML = Storage.ACHIEVEMENTS.map((b) => {
        const isOn = Boolean(stats.badges?.[b.id]);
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

    const compGrid = document.getElementById('trophies-completed-grid');
    if (compGrid) {
      if (completed.length === 0) {
        compGrid.innerHTML = `<p class="subtitle" style="grid-column:1/-1;">Finish your first picture to display it in your Trophy Collection!</p>`;
      } else {
        compGrid.innerHTML = '';
        for (const p of completed) {
          const isPinned = pinnedIds.includes(p.id);
          const card = document.createElement('div');
          card.className = 'puzzle-card';
          card.innerHTML = `
            <div class="puzzle-thumb-wrap">
              <img src="${p.thumbnail}" alt="${escapeHtml(p.title)}" style="image-rendering:pixelated;" />
              <span class="puzzle-badge done">✓ 100%</span>
            </div>
            <div class="puzzle-info">
              <div class="puzzle-info-top">
                <strong title="${escapeHtml(p.title)}">${escapeHtml(p.title)}</strong>
                <div class="btn-group">
                  <button class="btn btn-small ${isPinned ? 'btn-accent' : 'btn-secondary'} pin-btn" title="Pin to Masterpieces">${isPinned ? '📌 Pinned' : '📌 Pin'}</button>
                  <button class="btn btn-small btn-secondary replay-btn" title="5s Replay">🎬</button>
                </div>
              </div>
              <div class="puzzle-meta-row">
                <span>${p.width}×${p.height}</span>
                <span>${p.elapsedMs ? `⏱ ${ColoringWorkspace.formatTimeMs(p.elapsedMs)}` : 'Zen'}</span>
              </div>
            </div>
          `;
          card.querySelector('.puzzle-thumb-wrap').addEventListener('click', () => openPuzzle(p.id));
          card.querySelector('.pin-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            const res = Storage.togglePinnedTrophy(p.id);
            showToast(res.pinned ? `📌 Pinned "${p.title}" to Trophy Shelf!` : `Unpinned "${p.title}"`);
            renderTrophyWall();
          });
          card.querySelector('.replay-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            ColoringWorkspace.openTimeLapse(p);
          });
          compGrid.appendChild(card);
        }
      }
    }
  }

  function renderHome() {
    const stats = Storage.getStats();
    document.getElementById('stat-completed').textContent = stats.completedCount;
    document.getElementById('stat-regions').textContent = stats.regionsColored;
    document.getElementById('stat-streak').textContent = stats.streakDays;

    const lvl = stats.level || 1;
    const xp = stats.xp || 0;
    const xpInLvl = xp % 150;
    const lvlEl = document.getElementById('stat-level');
    const xpSub = document.getElementById('stat-xp-sub');
    const lvlBadge = document.getElementById('home-level-badge');
    const xpFill = document.getElementById('home-xp-fill');
    const xpTxt = document.getElementById('home-xp-text');
    if (lvlEl) lvlEl.textContent = `Lv. ${lvl}`;
    if (xpSub) xpSub.textContent = `${xpInLvl} / 150 XP`;
    if (lvlBadge) lvlBadge.textContent = `Level ${lvl} Artist (+1 💣 every level up!)`;
    if (xpFill) xpFill.style.width = `${Math.round((xpInLvl / 150) * 100)}%`;
    if (xpTxt) xpTxt.textContent = `${xpInLvl} / 150 XP`;
    refreshScreenTimeDisplays();
    renderHomeHeatmap(stats);

    const questsEl = document.getElementById('home-quests-list');
    if (questsEl) {
      const dq = stats.dailyQuests || {};
      questsEl.innerHTML = (Storage.DAILY_QUEST_DEFS || [])
        .map((q) => {
          const cur = Math.min(q.target, dq[q.field] || 0);
          const done = cur >= q.target || (dq.claimed || []).includes(q.id);
          const pct = Math.min(100, Math.round((cur / q.target) * 100));
          return `
            <div class="quest-card ${done ? 'done' : ''}">
              <div class="quest-top">
                <strong>${q.icon} ${escapeHtml(q.title)}</strong>
                <span>${done ? '✓ Done' : `+${q.xp} XP`}</span>
              </div>
              <span class="subtitle">${escapeHtml(q.desc)} (${cur}/${q.target})</span>
              <div class="quest-bar"><div style="width:${pct}%"></div></div>
            </div>
          `;
        })
        .join('');
    }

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

  let gridPickerState = null;

  function setupGridPicker() {
    const modal = document.getElementById('grid-picker-modal');
    const opts = document.querySelectorAll('#gp-options .gp-option-btn');
    const modeOpts = document.querySelectorAll('#gp-mode-options .gp-mode-btn');
    const botSpeedRow = document.getElementById('gp-bot-speed-row');
    const botSpeedBtns = document.querySelectorAll('#gp-bot-speed-row [data-botspeed]');
    const cancelBtn = document.getElementById('btn-gp-cancel');
    const startBtn = document.getElementById('btn-gp-start');
    const skipBgEl = document.getElementById('gp-skip-bg');
    const fogEl = document.getElementById('gp-fog-of-war');

    opts.forEach((btn) => {
      btn.addEventListener('click', () => {
        opts.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (gridPickerState) gridPickerState.diff = btn.dataset.diff;
      });
    });

    modeOpts.forEach((btn) => {
      btn.addEventListener('click', () => {
        modeOpts.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const m = btn.dataset.playmode || 'solo';
        if (gridPickerState) gridPickerState.playMode = m;
        botSpeedRow?.classList.toggle('hidden', m !== 'bot');
      });
    });

    botSpeedBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        botSpeedBtns.forEach((b) => {
          b.classList.remove('btn-primary');
          b.classList.add('btn-secondary');
        });
        btn.classList.remove('btn-secondary');
        btn.classList.add('btn-primary');
        if (gridPickerState) gridPickerState.botSpeed = btn.dataset.botspeed || 'speedy';
      });
    });

    const closeModal = () => {
      modal?.classList.add('hidden');
      gridPickerState = null;
    };

    cancelBtn?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    startBtn?.addEventListener('click', async () => {
      if (!gridPickerState) return;
      const { diff, playMode, botSpeed, onStart } = gridPickerState;
      const skipBg = skipBgEl ? skipBgEl.checked : Boolean(settings.skipBackground);
      const fogOfWar = fogEl ? fogEl.checked : Boolean(settings.fogOfWar);
      closeModal();
      await onStart(diff, skipBg, playMode || 'solo', fogOfWar, botSpeed || 'speedy');
    });
  }

  function promptGridSizeAndStart({ title, thumbUrl = '', showSkipBg = true, defaultDiff = 'medium', onStart }) {
    const pref = settings.defaultGrid || 'ask';
    if (pref !== 'ask') {
      onStart(pref, settings.skipBackground !== false, 'solo', Boolean(settings.fogOfWar), 'speedy');
      return;
    }

    const modal = document.getElementById('grid-picker-modal');
    const thumbEl = document.getElementById('gp-thumb');
    const titleEl = document.getElementById('gp-title');
    const skipRow = document.getElementById('gp-skip-bg-row');
    const skipEl = document.getElementById('gp-skip-bg');
    const fogEl = document.getElementById('gp-fog-of-war');
    const opts = document.querySelectorAll('#gp-options .gp-option-btn');
    const modeOpts = document.querySelectorAll('#gp-mode-options .gp-mode-btn');
    const botSpeedRow = document.getElementById('gp-bot-speed-row');
    const botSpeedBtns = document.querySelectorAll('#gp-bot-speed-row [data-botspeed]');

    if (titleEl) titleEl.textContent = title || 'Choose Grid Size';
    if (thumbEl) {
      thumbEl.src = thumbUrl || '';
      thumbEl.classList.toggle('hidden', !thumbUrl);
    }
    if (skipRow) skipRow.classList.toggle('hidden', !showSkipBg);
    if (skipEl) skipEl.checked = settings.skipBackground !== false;
    if (fogEl) fogEl.checked = Boolean(settings.fogOfWar);
    botSpeedRow?.classList.add('hidden');
    botSpeedBtns.forEach((b) => {
      const isDef = b.dataset.botspeed === 'speedy';
      b.classList.toggle('btn-primary', isDef);
      b.classList.toggle('btn-secondary', !isDef);
    });

    const chosen = ['simple', 'medium', 'detailed'].includes(defaultDiff) ? defaultDiff : 'medium';
    opts.forEach((b) => b.classList.toggle('active', b.dataset.diff === chosen));
    modeOpts.forEach((b) => b.classList.toggle('active', b.dataset.playmode === 'solo'));

    gridPickerState = { diff: chosen, playMode: 'solo', botSpeed: 'speedy', onStart };
    modal?.classList.remove('hidden');
  }

  async function openWebRecommendedPhoto(item, defaultDiff = 'medium') {
    const existing = puzzles.find((p) => p.id === item.id);
    if (existing && existing.progress > 0) {
      openPuzzle(existing.id);
      return;
    }

    promptGridSizeAndStart({
      title: item.title,
      thumbUrl: item.imageUrl,
      showSkipBg: true,
      defaultDiff,
      onStart: async (difficulty, skipBackground, playMode, fogOfWar, botSpeed) => {
        showToast(`Loading "${item.title}" (${difficulty === 'simple' ? '40×40' : difficulty === 'detailed' ? '96×96' : '64×64'})...`);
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

          if (playMode === 'mosaic') {
            await createAndOpenMosaic(fullCanvas, {
              title: item.title,
              source: 'web',
              difficulty,
              contrastPct: 15,
              skipBackground,
              fogOfWar,
            });
            return;
          }

          const pz = PuzzleEngine.createPixelPuzzleFromCanvas(fullCanvas, {
            id: item.id,
            title: item.title,
            source: 'web',
            difficulty,
            contrastPct: 15,
            skipBackground,
          });
          await Storage.savePuzzle(pz);
          puzzles = await Storage.getAllPuzzles();
          renderGallery();
          ColoringWorkspace.open(pz, settings, { playMode, fogOfWar, botSpeed });
        } catch (err) {
          showToast(`Failed to load internet photo: ${err.message}`);
        }
      },
    });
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
    const mirrorBtn = document.getElementById('btn-live-mirror');
    const mirrorCanvas = document.getElementById('camera-mirror-canvas');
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

    mirrorBtn?.addEventListener('click', () => {
      liveMirrorOn = !liveMirrorOn;
      updateLiveMirrorUI();
      if (liveMirrorOn && mediaStream) startLiveMirrorLoop();
      else stopLiveMirrorLoop();
    });

    function updateLiveMirrorUI() {
      if (!mirrorBtn || !mirrorCanvas) return;
      mirrorBtn.textContent = liveMirrorOn ? '👾 Live Pixel Mirror: ON' : '👾 Live Pixel Mirror: OFF';
      mirrorBtn.classList.toggle('btn-primary', liveMirrorOn);
      mirrorBtn.classList.toggle('btn-secondary', !liveMirrorOn);
      mirrorCanvas.classList.toggle('hidden', !liveMirrorOn || !mediaStream);
    }

    function startLiveMirrorLoop() {
      stopLiveMirrorLoop();
      if (!mirrorCanvas) return;
      const tiny = document.createElement('canvas');
      tiny.width = 48;
      tiny.height = 36;
      const tCtx = tiny.getContext('2d');
      mirrorCanvas.width = 480;
      mirrorCanvas.height = 360;
      const mCtx = mirrorCanvas.getContext('2d');
      let lastDraw = 0;

      const step = (now) => {
        if (!liveMirrorOn || !mediaStream) return;
        if (now - lastDraw >= 45 && video.videoWidth > 0) {
          lastDraw = now;
          tCtx.save();
          if (facingMode === 'user') {
            tCtx.translate(tiny.width, 0);
            tCtx.scale(-1, 1);
          }
          tCtx.drawImage(video, 0, 0, tiny.width, tiny.height);
          tCtx.restore();

          // Slight posterization so live pixel mirror looks clean & colorful
          const img = tCtx.getImageData(0, 0, tiny.width, tiny.height);
          const d = img.data;
          for (let i = 0; i < d.length; i += 4) {
            d[i] = Math.round(d[i] / 36) * 36;
            d[i + 1] = Math.round(d[i + 1] / 36) * 36;
            d[i + 2] = Math.round(d[i + 2] / 36) * 36;
          }
          tCtx.putImageData(img, 0, 0);

          mCtx.imageSmoothingEnabled = false;
          mCtx.clearRect(0, 0, mirrorCanvas.width, mirrorCanvas.height);
          mCtx.drawImage(tiny, 0, 0, mirrorCanvas.width, mirrorCanvas.height);

          // Crisp pixel grid overlay
          mCtx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
          mCtx.lineWidth = 1;
          mCtx.beginPath();
          const cw = mirrorCanvas.width / tiny.width;
          const ch = mirrorCanvas.height / tiny.height;
          for (let x = 1; x < tiny.width; x++) {
            mCtx.moveTo(x * cw, 0);
            mCtx.lineTo(x * cw, mirrorCanvas.height);
          }
          for (let y = 1; y < tiny.height; y++) {
            mCtx.moveTo(0, y * ch);
            mCtx.lineTo(mirrorCanvas.width, y * ch);
          }
          mCtx.stroke();
        }
        liveMirrorRaf = requestAnimationFrame(step);
      };
      liveMirrorRaf = requestAnimationFrame(step);
    }

    function stopLiveMirrorLoop() {
      if (liveMirrorRaf) {
        cancelAnimationFrame(liveMirrorRaf);
        liveMirrorRaf = null;
      }
    }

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
        mirrorBtn?.classList.remove('hidden');
        snapBtn.classList.remove('hidden');
        startBtn.textContent = '🔄 Restart Camera';
        updateLiveMirrorUI();
        if (liveMirrorOn) startLiveMirrorLoop();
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
    if (liveMirrorRaf) {
      cancelAnimationFrame(liveMirrorRaf);
      liveMirrorRaf = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    const video = document.getElementById('camera-video');
    if (video) video.srcObject = null;
    document.getElementById('camera-mirror-canvas')?.classList.add('hidden');
    document.getElementById('camera-placeholder')?.classList.remove('hidden');
    document.getElementById('btn-flip-camera')?.classList.add('hidden');
    document.getElementById('btn-live-mirror')?.classList.add('hidden');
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

    const gSearch = document.getElementById('gallery-search-input');
    const gAlbum = document.getElementById('gallery-album-select');
    const gSort = document.getElementById('gallery-sort-select');
    gSearch?.addEventListener('input', () => {
      gallerySearch = gSearch.value.trim().toLowerCase();
      renderGallery();
    });
    gAlbum?.addEventListener('change', () => {
      galleryAlbum = gAlbum.value || 'all';
      renderGallery();
    });
    gSort?.addEventListener('change', () => {
      gallerySort = gSort.value || 'newest';
      renderGallery();
    });
  }

  function renderGallery() {
    const grid = document.getElementById('images-grid');
    const recToolbar = document.getElementById('recommended-toolbar');
    recToolbar?.classList.toggle('hidden', galleryTab !== 'recommended');

    const filterBar = document.getElementById('gallery-filter-bar');
    filterBar?.classList.toggle('hidden', galleryTab === 'recommended' || galleryTab === 'packs');

    const albumSel = document.getElementById('gallery-album-select');
    if (albumSel) {
      const tags = Array.from(new Set(puzzles.map((p) => (p.userTag || '').trim()).filter(Boolean))).sort();
      const prevVal = galleryAlbum;
      albumSel.innerHTML = `<option value="all">🏷️ All Tags / Albums</option>${tags
        .map((t) => `<option value="${escapeHtml(t)}">🏷️ ${escapeHtml(t)}</option>`)
        .join('')}`;
      albumSel.value = tags.includes(prevVal) ? prevVal : 'all';
      galleryAlbum = albumSel.value;
    }

    const catWrap = document.getElementById('images-category-tabs');
    catWrap?.classList.toggle('hidden', galleryTab === 'recommended' || galleryTab === 'mine' || galleryTab === 'packs');

    const byId = new Map(puzzles.map((p) => [p.id, p]));
    const getPackLockInfo = (puzzle) => {
      if (!puzzle?.packId) return { locked: false, prevTitle: '' };
      const pack = (StarterPacks.MYSTERY_PACKS || []).find((pk) => pk.id === puzzle.packId);
      if (!pack) return { locked: false, prevTitle: '' };
      const idx = pack.puzzleIds.indexOf(puzzle.id);
      if (idx <= 0) return { locked: false, prevTitle: '' };
      const prevPuzzle = byId.get(pack.puzzleIds[idx - 1]);
      return {
        locked: !prevPuzzle?.completed,
        prevTitle: prevPuzzle?.title || 'previous puzzle',
      };
    };

    if (galleryTab === 'packs') {
      grid.innerHTML = '';
      for (const pack of StarterPacks.MYSTERY_PACKS || []) {
        const packPuzzles = pack.puzzleIds.map((id) => byId.get(id)).filter(Boolean);
        const solvedCount = packPuzzles.filter((p) => p.completed).length;
        const sec = document.createElement('div');
        sec.className = 'pack-section-card';
        sec.innerHTML = `
          <div class="pack-header">
            <div>
              <strong>${escapeHtml(pack.title)}</strong>
              <p class="subtitle">${escapeHtml(pack.desc)}</p>
            </div>
            <span class="card-badge">${solvedCount} / ${packPuzzles.length} Unlocked &amp; Solved</span>
          </div>
          <div class="pack-cards-row"></div>
        `;
        const row = sec.querySelector('.pack-cards-row');
        packPuzzles.forEach((p, idx) => {
          const { locked, prevTitle } = getPackLockInfo(p);
          const card = document.createElement('div');
          card.className = `pack-item-card${locked ? ' locked' : ''}`;
          const isMysteryHidden = !locked && !p.completed;
          card.innerHTML = `
            <div class="pack-thumb-box">
              ${
                locked
                  ? `<div class="pack-lock-overlay"><strong>🔒</strong><span>Finish "${escapeHtml(prevTitle)}" to unlock</span></div>`
                  : isMysteryHidden
                  ? `<div class="pack-lock-overlay"><strong>🕵️ ?</strong><span>Level ${idx + 1} · Ready!</span></div>`
                  : `<img src="${p.thumbnail}" alt="${escapeHtml(p.title)}" />`
              }
            </div>
            <div class="puzzle-info">
              <div class="puzzle-info-top">
                <strong>${locked ? `Mystery #${idx + 1}` : isMysteryHidden ? `Mystery #${idx + 1}` : escapeHtml(p.title)}</strong>
                <span class="puzzle-badge ${p.completed ? 'done' : ''}">${p.completed ? '✓ Done' : locked ? '🔒 Locked' : `${p.progress}%`}</span>
              </div>
              <div class="puzzle-meta-row">
                <span>${p.width}×${p.height} · ${p.palette.length} colors</span>
                <span>Level ${idx + 1}/4</span>
              </div>
            </div>
          `;
          card.addEventListener('click', () => {
            if (locked) {
              showToast(`🔒 Complete "${prevTitle}" first to unlock this puzzle!`);
              return;
            }
            openPuzzle(p.id, { isDailyMystery: !p.completed });
          });
          row.appendChild(card);
        });
        grid.appendChild(sec);
      }
      return;
    }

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
              <img src="${item.imageUrl}" alt="${escapeHtml(item.title)}" style="object-fit:contain;" loading="lazy" />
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

    let list = [...puzzles]
      .filter((p) => !getPackLockInfo(p).locked)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const recMap = new Map(getRecommendedPuzzles(12).map((r) => [r.puzzle.id, r.reason]));

    if (galleryTab === 'recommended') {
      list = getRecommendedPuzzles(12).map((r) => r.puzzle);
    }
    if (galleryTab === 'mine') list = list.filter((p) => p.source !== 'starter' && p.source !== 'pack');
    if (galleryTab === 'starters') list = list.filter((p) => p.source === 'starter');
    if (galleryTab === 'completed') list = list.filter((p) => p.completed);
    if (galleryCategory !== 'all' && galleryTab !== 'mine' && galleryTab !== 'recommended') {
      list = list.filter((p) => p.category === galleryCategory);
    }
    if (galleryAlbum && galleryAlbum !== 'all') {
      list = list.filter((p) => (p.userTag || '').trim() === galleryAlbum);
    }
    if (gallerySearch) {
      list = list.filter(
        (p) =>
          (p.title || '').toLowerCase().includes(gallerySearch) ||
          (p.userTag || '').toLowerCase().includes(gallerySearch) ||
          (p.category || '').toLowerCase().includes(gallerySearch)
      );
    }

    if (gallerySort === 'progress_desc') {
      list.sort((a, b) => (b.progress || 0) - (a.progress || 0));
    } else if (gallerySort === 'size_desc') {
      list.sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
    } else if (gallerySort === 'size_asc') {
      list.sort((a, b) => (a.width * a.height || 0) - (b.width * b.height || 0));
    } else if (gallerySort === 'az') {
      list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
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
          : p.source === 'shared'
          ? '🕵️ Mystery'
          : p.source === 'pack'
          ? '🎁 Pack'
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
              <button class="btn btn-small btn-secondary tag-btn" title="Set custom Album / Tag">🏷️</button>
              ${p.completed && p.mode === 'pixel' ? `<button class="btn btn-small btn-secondary slide-btn" title="Play Sliding Puzzle Remix">🎮</button>` : ''}
              ${p.mosaicGroupId ? `<button class="btn btn-small btn-secondary mosaic-btn" title="View 2×2 Mosaic Poster">🧩</button>` : ''}
              ${p.mode === 'pixel' ? `<button class="btn btn-small btn-secondary share-btn" title="Share Mystery Puzzle">🔗</button>` : ''}
              ${p.progress > 0 ? `<button class="btn btn-small btn-secondary replay-btn" title="Watch 5s Time-Lapse">🎬</button>` : ''}
              ${p.source !== 'starter' && p.source !== 'pack' ? `<button class="btn btn-small btn-secondary del-btn" title="Delete">🗑️</button>` : ''}
            </div>
          </div>
          ${p.userTag ? `<span class="user-tag-pill">🏷️ ${escapeHtml(p.userTag)}</span>` : ''}
          <div class="puzzle-meta-row">
            <span>${p.width}×${p.height} · ${p.palette.length} colors</span>
            <span>${p.progress}%</span>
          </div>
          <div class="progress-mini"><div style="width:${p.progress}%"></div></div>
        </div>
      `;

      card.querySelector('.puzzle-thumb-wrap').addEventListener('click', () => openPuzzle(p.id));
      const slideBtn = card.querySelector('.slide-btn');
      if (slideBtn) {
        slideBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openSlidePuzzle(p);
        });
      }
      const tagBtn = card.querySelector('.tag-btn');
      if (tagBtn) {
        tagBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          const next = prompt(`Enter an album or tag for "${p.title}" (leave empty to clear):`, p.userTag || '');
          if (next === null) return;
          p.userTag = next.trim().slice(0, 24);
          await Storage.savePuzzle(p);
          puzzles = await Storage.getAllPuzzles();
          renderGallery();
          showToast(p.userTag ? `🏷️ Tagged "${p.title}" as "${p.userTag}"` : 'Cleared custom tag');
        });
      }
      const mosaicBtn = card.querySelector('.mosaic-btn');
      if (mosaicBtn) {
        mosaicBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openMosaicModal(p.mosaicGroupId);
        });
      }
      const shareBtn = card.querySelector('.share-btn');
      if (shareBtn) {
        shareBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openShareModal(p);
        });
      }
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
    const aspectSel = document.getElementById('ai-aspect-select');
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
      const aspect = aspectSel ? aspectSel.value : 'auto';
      genBtn.disabled = true;
      rerollBtn.disabled = true;
      statusEl.textContent =
        model === 'pollinations'
          ? 'Generating with Pollinations... (5–15s)'
          : 'Generating high-quality art with Nano Banana...';

      try {
        const img = await fetchGeneratedImage(prompt, aiSeed, model, aspect);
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

    function resolveAspectDimsClient(prompt, aspect) {
      let a = aspect || 'auto';
      if (a === 'auto') {
        const lp = prompt.toLowerCase();
        if (/standing|tall|tower|rocket|giraffe|tree|waterfall|person|praying|portrait|full body/.test(lp)) {
          a = 'portrait';
        } else if (/landscape|skyline|sunset|beach|mountain|car|train|bridge|panorama|ocean|horizon/.test(lp)) {
          a = 'landscape';
        } else {
          a = 'square';
        }
      }
      if (a === 'portrait') return { w: 448, h: 640, hint: 'vertical portrait composition' };
      if (a === 'landscape') return { w: 640, h: 448, hint: 'wide horizontal landscape composition' };
      return { w: 512, h: 512, hint: 'balanced composition' };
    }

    async function fetchGeneratedImage(prompt, seed, model, aspect = 'auto') {
      const proxyUrl = `/api/generate?prompt=${encodeURIComponent(prompt)}&seed=${seed}&model=${encodeURIComponent(model)}&aspect=${encodeURIComponent(aspect)}`;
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
      const dims = resolveAspectDimsClient(prompt, aspect);
      const directUrl = `https://gen.pollinations.ai/image/${encodeURIComponent(
        prompt + `, ${dims.hint}, entire subject fully inside frame with margin around edges, nothing cut off, cute pixel art sprite, bold clean colors`
      )}?model=flux&width=${dims.w}&height=${dims.h}&seed=${seed}&nologo=true`;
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
    const stampBtns = document.querySelectorAll('#doodle-stamps .stamp-btn');
    let activeStamp = null;

    const resetCanvas = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    resetCanvas();

    const clearStampSelection = () => {
      activeStamp = null;
      stampBtns.forEach((b) => b.classList.remove('active'));
    };

    stampBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = btn.dataset.stamp;
        if (activeStamp === s) {
          clearStampSelection();
        } else {
          activeStamp = s;
          doodleErasing = false;
          eraserBtn.style.borderColor = '';
          stampBtns.forEach((b) => b.classList.toggle('active', b === btn));
        }
      });
    });

    buildSwatchBar('doodle-swatches', doodleColor, (hex) => {
      doodleColor = hex;
      doodleErasing = false;
      clearStampSelection();
      eraserBtn.style.borderColor = '';
    });

    eraserBtn.addEventListener('click', () => {
      clearStampSelection();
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

    function drawVectorStamp(stampId, cx, cy) {
      const size = Math.max(42, parseInt(document.getElementById('doodle-size').value, 10) * 3.4);
      const col = doodleColor === '#ffffff' ? '#ef4444' : doodleColor;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = col;

      if (stampId === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? size : size * 0.44;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else if (stampId === 'heart') {
        const s = size * 0.85;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.85);
        ctx.bezierCurveTo(-s * 1.3, s * 0.1, -s * 0.9, -s * 0.9, 0, -s * 0.3);
        ctx.bezierCurveTo(s * 0.9, -s * 0.9, s * 1.3, s * 0.1, 0, s * 0.85);
        ctx.fill();
      } else if (stampId === 'moon') {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(size * 0.35, -size * 0.15, size * 0.72, 0, Math.PI * 2);
        ctx.fill();
      } else if (stampId === 'tree') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-size * 0.16, size * 0.35, size * 0.32, size * 0.55);
        ctx.fillStyle = col === '#78350f' ? '#16a34a' : col;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.8, size * 0.45);
        ctx.lineTo(-size * 0.8, size * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (stampId === 'cat') {
        ctx.beginPath();
        ctx.arc(0, size * 0.1, size * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-size * 0.65, -size * 0.15);
        ctx.lineTo(-size * 0.72, -size * 0.9);
        ctx.lineTo(-size * 0.15, -size * 0.5);
        ctx.moveTo(size * 0.65, -size * 0.15);
        ctx.lineTo(size * 0.72, -size * 0.9);
        ctx.lineTo(size * 0.15, -size * 0.5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-size * 0.24, 0, size * 0.12, 0, Math.PI * 2);
        ctx.arc(size * 0.24, 0, size * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(0, size * 0.2, size * 0.11, 0, Math.PI * 2);
        ctx.fill();
      } else if (stampId === 'rocket') {
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.42, size * 0.88, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-size * 0.4, size * 0.25);
        ctx.lineTo(-size * 0.8, size * 0.75);
        ctx.lineTo(-size * 0.3, size * 0.65);
        ctx.moveTo(size * 0.4, size * 0.25);
        ctx.lineTo(size * 0.8, size * 0.75);
        ctx.lineTo(size * 0.3, size * 0.65);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -size * 0.2, size * 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (stampId === 'flower') {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.5, size * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else if (stampId === 'crown') {
        ctx.fillStyle = col === '#ffffff' ? '#facc15' : col;
        ctx.beginPath();
        ctx.moveTo(-size * 0.85, size * 0.55);
        ctx.lineTo(-size * 0.85, -size * 0.45);
        ctx.lineTo(-size * 0.35, size * 0.05);
        ctx.lineTo(0, -size * 0.65);
        ctx.lineTo(size * 0.35, size * 0.05);
        ctx.lineTo(size * 0.85, -size * 0.45);
        ctx.lineTo(size * 0.85, size * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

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
      const pt = getPos(e);
      if (activeStamp) {
        drawVectorStamp(activeStamp, pt.x, pt.y);
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      doodleDrawing = true;
      lastPt = pt;
      strokeTo({ x: lastPt.x + 0.1, y: lastPt.y + 0.1 });
    });
    canvas.addEventListener('pointermove', (e) => {
      if (doodleDrawing && !activeStamp) strokeTo(getPos(e));
    });
    canvas.addEventListener('pointerup', () => (doodleDrawing = false));
    canvas.addEventListener('pointercancel', () => (doodleDrawing = false));

    document.getElementById('btn-doodle-to-puzzle').addEventListener('click', () => {
      const title = document.getElementById('doodle-title').value.trim() || 'My Doodle';
      promptGridSizeAndStart({
        title,
        thumbUrl: canvas.toDataURL('image/png'),
        showSkipBg: true,
        defaultDiff: 'medium',
        onStart: async (difficulty, skipBackground, playMode, fogOfWar, botSpeed) => {
          if (playMode === 'mosaic') {
            await createAndOpenMosaic(canvas, { title, source: 'doodle', difficulty, contrastPct: 0, skipBackground, fogOfWar });
            return;
          }
          const pz = PuzzleEngine.createPixelPuzzleFromCanvas(canvas, {
            title,
            source: 'doodle',
            difficulty,
            contrastPct: 0,
            skipBackground,
          });
          await Storage.savePuzzle(pz);
          puzzles = await Storage.getAllPuzzles();
          ColoringWorkspace.open(pz, settings, { playMode, fogOfWar, botSpeed });
        },
      });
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

    document.getElementById('btn-pattern-to-puzzle').addEventListener('click', () => {
      const canvas = document.getElementById('pattern-preview-canvas');
      const title = document.getElementById('pattern-title').value.trim() || 'Custom Pattern';
      promptGridSizeAndStart({
        title,
        thumbUrl: canvas.toDataURL('image/png'),
        showSkipBg: false,
        defaultDiff: 'simple',
        onStart: async (difficulty, _skipBg, playMode, fogOfWar, botSpeed) => {
          if (playMode === 'mosaic') {
            await createAndOpenMosaic(canvas, { title, source: 'pattern', difficulty, contrastPct: 0, skipBackground: false, fogOfWar });
            return;
          }
          const pz = PuzzleEngine.createPixelPuzzleFromCanvas(canvas, {
            title,
            source: 'pattern',
            difficulty,
            contrastPct: 0,
          });
          await Storage.savePuzzle(pz);
          puzzles = await Storage.getAllPuzzles();
          ColoringWorkspace.open(pz, settings, { playMode, fogOfWar, botSpeed });
        },
      });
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
    const defaultGridSel = document.getElementById('set-default-grid');
    const cursorSel = document.getElementById('set-cursor-style');
    const toolSel = document.getElementById('set-tool-mode');
    const highlightCb = document.getElementById('set-highlight');
    const autoNextCb = document.getElementById('set-auto-next');
    const mysteryCb = document.getElementById('set-mystery');
    const fogCb = document.getElementById('set-fog-of-war');
    const skipBgSettingCb = document.getElementById('set-skip-bg');
    const darkCb = document.getElementById('set-dark-mode');
    const speedrunCb = document.getElementById('set-speedrun');
    const symbolAidCb = document.getElementById('set-symbol-aid');
    const celebrationSel = document.getElementById('set-celebration-style');
    const rainbowBorderCb = document.getElementById('set-rainbow-border');
    const screenLimitSel = document.getElementById('set-screen-limit');
    const weatherSel = document.getElementById('set-weather-mode');
    const crtGlowCb = document.getElementById('set-crt-glow');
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
    const bossThemeSel = document.getElementById('set-boss-theme');
    const autoBossCb = document.getElementById('set-auto-boss');

    if (packSel && packSel.options.length === 0) {
      SoundFX.SOUND_PACKS.forEach((pk) => {
        const opt = document.createElement('option');
        opt.value = pk.id;
        opt.textContent = pk.name;
        packSel.appendChild(opt);
      });
    }

    const sync = () => {
      settings.defaultGrid = defaultGridSel.value;
      settings.cursorStyle = cursorSel.value;
      settings.toolMode = toolSel.value;
      settings.highlightActive = highlightCb.checked;
      settings.autoNext = autoNextCb.checked;
      settings.mysteryMode = mysteryCb.checked;
      if (fogCb) settings.fogOfWar = fogCb.checked;
      settings.skipBackground = skipBgSettingCb.checked;
      settings.darkMode = darkCb.checked;
      settings.speedrunTimer = speedrunCb.checked;
      if (symbolAidCb) settings.symbolAid = symbolAidCb.checked;
      if (celebrationSel) settings.celebrationStyle = celebrationSel.value;
      if (rainbowBorderCb) settings.rainbowBorder = rainbowBorderCb.checked;
      if (screenLimitSel) settings.dailyScreenLimitMin = parseInt(screenLimitSel.value, 10) || 0;
      if (weatherSel) settings.weatherMode = weatherSel.value;
      if (crtGlowCb) settings.crtGlow = crtGlowCb.checked;
      settings.sound = soundCb.checked;
      settings.soundPack = packSel.value;
      settings.soundVolume = parseInt(volSlider.value, 10);
      settings.ambientMode = ambientSel.value;
      settings.ambientVolume = parseInt(ambientSlider.value, 10);
      settings.customBgOpacity = parseInt(bgOpacitySlider.value, 10);
      if (bossThemeSel) settings.bossTheme = bossThemeSel.value;
      if (autoBossCb) settings.autoBossOnLeave = autoBossCb.checked;
      Storage.saveSettings(settings);
      applySettingsToUI();
      refreshScreenTimeDisplays();
    };

    [defaultGridSel, cursorSel, toolSel, highlightCb, autoNextCb, mysteryCb, fogCb, skipBgSettingCb, darkCb, speedrunCb, symbolAidCb, celebrationSel, rainbowBorderCb, screenLimitSel, weatherSel, crtGlowCb, soundCb, packSel, ambientSel, bossThemeSel, autoBossCb].forEach((el) => {
      el?.addEventListener('change', sync);
    });
    setupBeatMaker(ambientSel);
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

    async function performResetAllData() {
      localStorage.removeItem(DELETED_STARTERS_KEY);
      BackgroundManager.saveBackground(null);
      await Storage.clearAllPuzzles();
      Storage.resetAllStats();
      await loadOrSeedPuzzles();
      applySettingsToUI();
      renderHome();
      renderGallery();
      showToast('All data reset');
    }

    appActions.performResetAllData = performResetAllData;

    document.getElementById('btn-reset-data').addEventListener('click', async () => {
      if (Storage.hasPassword()) {
        openLockModal('reset');
        return;
      }
      if (!confirm('Reset all custom images, coloring progress, and stats?')) return;
      await performResetAllData();
    });
  }

  const appActions = { performResetAllData: null };
  let activeSharePuzzle = null;
  let activeLockModalMode = 'first'; // 'first' | 'set' | 'change' | 'remove' | 'reset'

  function encodeRLE(arr) {
    const out = [];
    let i = 0;
    while (i < arr.length) {
      const val = arr[i];
      let run = 1;
      while (i + run < arr.length && arr[i + run] === val) run++;
      out.push(run > 1 ? [val, run] : val);
      i += run;
    }
    return out;
  }

  function decodeRLE(encoded, expectedLen) {
    const out = [];
    for (const item of encoded) {
      if (Array.isArray(item)) {
        const val = Number(item[0]) || 0;
        const run = Math.max(0, Number(item[1]) || 0);
        for (let k = 0; k < run && out.length < expectedLen; k++) out.push(val);
      } else if (out.length < expectedLen) {
        out.push(Number(item) || 0);
      }
    }
    while (out.length < expectedLen) out.push(0);
    return out;
  }

  function toBase64Url(str) {
    return btoa(unescape(encodeURIComponent(str)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }

  function fromBase64Url(b64) {
    const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm + '==='.slice((norm.length + 3) % 4);
    return decodeURIComponent(escape(atob(pad)));
  }

  function serializeMysteryPuzzle(pz) {
    return {
      v: 1,
      t: pz.title || 'Mystery Puzzle',
      w: pz.width,
      h: pz.height,
      p: pz.palette.map((c) => [c.id, c.hex]),
      d: encodeRLE(pz.pixelTargets),
    };
  }

  function deserializeMysteryPuzzle(payload) {
    if (!payload || payload.v !== 1) throw new Error('Unsupported puzzle format');
    const w = parseInt(payload.w, 10);
    const h = parseInt(payload.h, 10);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1 || w > 256 || h > 256) {
      throw new Error('Invalid puzzle dimensions');
    }
    if (!Array.isArray(payload.p) || !Array.isArray(payload.d)) {
      throw new Error('Missing puzzle data');
    }
    const palette = payload.p.map((entry, idx) => {
      const id = Number(entry[0]) || idx + 1;
      const hex = String(entry[1] || '#cccccc');
      const r = parseInt(hex.slice(1, 3), 16) || 0;
      const g = parseInt(hex.slice(3, 5), 16) || 0;
      const b = parseInt(hex.slice(5, 7), 16) || 0;
      return { id, hex, rgb: [r, g, b] };
    });
    const pixelTargets = decodeRLE(payload.d, w * h);
    let fillableCount = 0;
    for (let i = 0; i < pixelTargets.length; i++) {
      if (pixelTargets[i] > 0) fillableCount++;
    }
    const pz = {
      id: `shared_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: String(payload.t || 'Shared Mystery').slice(0, 80),
      source: 'shared',
      category: 'shared',
      mode: 'pixel',
      width: w,
      height: h,
      palette,
      pixelTargets,
      pixelFilled: new Array(w * h).fill(false),
      fillableCount,
      progress: 0,
      completed: false,
      updatedAt: Date.now(),
    };
    pz.thumbnail = PuzzleEngine.renderThumbnail(pz);
    return pz;
  }

  function openShareModal(pz) {
    if (!pz || pz.mode !== 'pixel' || !Array.isArray(pz.pixelTargets)) {
      showToast('Only pixel puzzles can be shared');
      return;
    }
    activeSharePuzzle = pz;
    const payload = serializeMysteryPuzzle(pz);
    const hashData = toBase64Url(JSON.stringify(payload));
    const url = `${window.location.origin}${window.location.pathname}#puzzle=${hashData}`;

    const modal = document.getElementById('share-modal');
    const titleEl = document.getElementById('share-modal-title');
    const inputEl = document.getElementById('share-link-input');
    const noteEl = document.getElementById('share-link-note');
    if (titleEl) titleEl.textContent = `🔗 Share Mystery: ${pz.title}`;
    if (inputEl) inputEl.value = url;
    if (noteEl) {
      noteEl.textContent =
        url.length > 6000
          ? `Large grid (${url.length} chars) — downloading the .chillpix file is easiest to share!`
          : `Anyone opening this link gets "${pz.title}" with the preview hidden in Mystery Mode.`;
    }
    modal?.classList.remove('hidden');
  }

  function setupShareFeature() {
    const modal = document.getElementById('share-modal');
    const closeBtn = document.getElementById('btn-close-share');
    const copyBtn = document.getElementById('btn-copy-share-link');
    const dlBtn = document.getElementById('btn-download-chillpix');
    const linkInput = document.getElementById('share-link-input');
    const importBtn = document.getElementById('btn-import-puzzle');
    const importInput = document.getElementById('import-puzzle-input');

    closeBtn?.addEventListener('click', () => modal?.classList.add('hidden'));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    copyBtn?.addEventListener('click', async () => {
      const val = linkInput?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
      } catch {
        linkInput?.select();
        document.execCommand('copy');
      }
      showToast('🔗 Mystery link copied!');
    });

    dlBtn?.addEventListener('click', () => {
      if (!activeSharePuzzle) return;
      const payload = serializeMysteryPuzzle(activeSharePuzzle);
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = (activeSharePuzzle.title || 'mystery').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      a.href = url;
      a.download = `${slug}.chillpix`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('📦 Downloaded .chillpix mystery file!');
    });

    importBtn?.addEventListener('click', () => importInput?.click());
    importInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      importInput.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const payload = JSON.parse(text);
        const pz = deserializeMysteryPuzzle(payload);
        await Storage.savePuzzle(pz);
        puzzles = await Storage.getAllPuzzles();
        renderGallery();
        showToast(`🕵️ Imported Mystery: ${pz.title}`);
        ColoringWorkspace.open(pz, settings, { isDailyMystery: true });
      } catch (err) {
        showToast(`Could not import puzzle: ${err.message}`);
      }
    });
  }

  async function checkSharedUrlHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#puzzle=')) return false;
    try {
      const b64 = hash.slice('#puzzle='.length);
      const jsonStr = fromBase64Url(b64);
      const payload = JSON.parse(jsonStr);
      const pz = deserializeMysteryPuzzle(payload);
      await Storage.savePuzzle(pz);
      puzzles = await Storage.getAllPuzzles();
      renderHome();
      renderGallery();
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      showToast(`🕵️ Loaded Mystery Puzzle: ${pz.title}!`);
      ColoringWorkspace.open(pz, settings, { isDailyMystery: true });
      return true;
    } catch {
      return false;
    }
  }

  function updateLockUI() {
    const hasPw = Storage.hasPassword();
    const homeLockBtn = document.getElementById('btn-home-lock');
    const setBtn = document.getElementById('btn-lock-set');
    const nowBtn = document.getElementById('btn-lock-now');
    const remBtn = document.getElementById('btn-lock-remove');
    const statusEl = document.getElementById('lock-status-text');

    homeLockBtn?.classList.toggle('hidden', !hasPw);
    nowBtn?.classList.toggle('hidden', !hasPw);
    remBtn?.classList.toggle('hidden', !hasPw);
    if (setBtn) setBtn.textContent = hasPw ? '🔑 Change Password' : '🔐 Set Password';
    if (statusEl) {
      statusEl.textContent = hasPw
        ? 'Password protection is ON. Nobody can enter ChillPix or reset data without your password.'
        : 'Set a password so siblings or friends cannot open ChillPix or delete your saved pictures.';
    }
  }

  function lockAppNow() {
    if (!Storage.hasPassword()) return;
    const screen = document.getElementById('lock-screen');
    const inp = document.getElementById('lock-unlock-input');
    const err = document.getElementById('lock-unlock-error');
    if (inp) inp.value = '';
    err?.classList.add('hidden');
    screen?.classList.remove('hidden');
    screen?.setAttribute('aria-hidden', 'false');
    setTimeout(() => inp?.focus(), 40);
  }

  function openLockModal(mode) {
    activeLockModalMode = mode;
    const modal = document.getElementById('lock-setup-modal');
    const titleEl = document.getElementById('lock-modal-title');
    const descEl = document.getElementById('lock-modal-desc');
    const curRow = document.getElementById('lock-current-row');
    const newRow = document.getElementById('lock-new-row');
    const curInp = document.getElementById('lock-current-input');
    const newInp = document.getElementById('lock-new-input');
    const confInp = document.getElementById('lock-confirm-input');
    const errEl = document.getElementById('lock-modal-error');
    const skipBtn = document.getElementById('btn-lock-skip');
    const saveBtn = document.getElementById('btn-lock-save');

    if (curInp) curInp.value = '';
    if (newInp) newInp.value = '';
    if (confInp) confInp.value = '';
    errEl?.classList.add('hidden');

    if (mode === 'first') {
      titleEl.textContent = '🔐 Create a Safety Password?';
      descEl.textContent = 'Welcome to ChillPix! Set a password so nobody else (like your brother!) can get into your account or delete your artwork.';
      curRow?.classList.add('hidden');
      newRow?.classList.remove('hidden');
      skipBtn.textContent = 'Skip for now';
      saveBtn.textContent = '🔐 Save Password';
    } else if (mode === 'set') {
      titleEl.textContent = '🔐 Set Account Password';
      descEl.textContent = 'Protect your gallery and progress from being opened or deleted without permission.';
      curRow?.classList.add('hidden');
      newRow?.classList.remove('hidden');
      skipBtn.textContent = 'Cancel';
      saveBtn.textContent = '🔐 Save Password';
    } else if (mode === 'change') {
      titleEl.textContent = '🔑 Change Password';
      descEl.textContent = 'Enter your current password, then choose a new password.';
      curRow?.classList.remove('hidden');
      newRow?.classList.remove('hidden');
      skipBtn.textContent = 'Cancel';
      saveBtn.textContent = '🔑 Update Password';
    } else if (mode === 'remove') {
      titleEl.textContent = '🔓 Remove Password';
      descEl.textContent = 'Enter your current password to turn off account lock.';
      curRow?.classList.remove('hidden');
      newRow?.classList.add('hidden');
      skipBtn.textContent = 'Cancel';
      saveBtn.textContent = 'Remove Password';
    } else if (mode === 'reset') {
      titleEl.textContent = '⚠️ Verify Password to Reset';
      descEl.textContent = 'Enter your password before wiping all saved artwork, progress, and stats.';
      curRow?.classList.remove('hidden');
      newRow?.classList.add('hidden');
      skipBtn.textContent = 'Cancel';
      saveBtn.textContent = '⚠️ Verify & Reset All';
    }

    modal?.classList.remove('hidden');
    setTimeout(() => (mode === 'first' || mode === 'set' ? newInp : curInp)?.focus(), 40);
  }

  let postUnlockHandled = false;
  async function onUnlockedStartup() {
    if (postUnlockHandled) return;
    postUnlockHandled = true;
    const loadedShared = await checkSharedUrlHash();
    if (!loadedShared) {
      maybeShowFirstTimeTutorial();
    }
  }

  function startSecurityAndStartupFlow() {
    updateLockUI();
    if (Storage.hasPassword()) {
      lockAppNow();
      return;
    }
    if (!Storage.isLockPromptDismissed()) {
      openLockModal('first');
      return;
    }
    onUnlockedStartup();
  }

  function setupPasswordLock() {
    const unlockBtn = document.getElementById('btn-lock-unlock');
    const unlockInp = document.getElementById('lock-unlock-input');
    const unlockErr = document.getElementById('lock-unlock-error');
    const lockScreen = document.getElementById('lock-screen');

    const tryUnlock = async () => {
      const ok = await Storage.verifyPassword(unlockInp?.value || '');
      if (!ok) {
        unlockErr?.classList.remove('hidden');
        if (unlockInp) unlockInp.value = '';
        unlockInp?.focus();
        return;
      }
      unlockErr?.classList.add('hidden');
      if (unlockInp) unlockInp.value = '';
      lockScreen?.classList.add('hidden');
      lockScreen?.setAttribute('aria-hidden', 'true');
      await onUnlockedStartup();
    };

    unlockBtn?.addEventListener('click', tryUnlock);
    unlockInp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryUnlock();
    });

    document.getElementById('btn-home-lock')?.addEventListener('click', lockAppNow);
    document.getElementById('btn-lock-now')?.addEventListener('click', lockAppNow);
    document.getElementById('btn-lock-set')?.addEventListener('click', () => {
      openLockModal(Storage.hasPassword() ? 'change' : 'set');
    });
    document.getElementById('btn-lock-remove')?.addEventListener('click', () => {
      openLockModal('remove');
    });

    const modal = document.getElementById('lock-setup-modal');
    const errEl = document.getElementById('lock-modal-error');
    const skipBtn = document.getElementById('btn-lock-skip');
    const saveBtn = document.getElementById('btn-lock-save');

    const showErr = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.classList.remove('hidden');
    };

    skipBtn?.addEventListener('click', () => {
      modal?.classList.add('hidden');
      if (activeLockModalMode === 'first') {
        Storage.dismissLockPrompt();
        onUnlockedStartup();
      }
    });

    saveBtn?.addEventListener('click', async () => {
      const cur = document.getElementById('lock-current-input')?.value || '';
      const nw = document.getElementById('lock-new-input')?.value || '';
      const cf = document.getElementById('lock-confirm-input')?.value || '';
      errEl?.classList.add('hidden');

      if (activeLockModalMode === 'change' || activeLockModalMode === 'remove' || activeLockModalMode === 'reset') {
        const ok = await Storage.verifyPassword(cur);
        if (!ok) {
          showErr('Current password is incorrect.');
          return;
        }
      }

      if (activeLockModalMode === 'first' || activeLockModalMode === 'set' || activeLockModalMode === 'change') {
        if (nw.length < 3) {
          showErr('Please enter at least 3 characters for your password.');
          return;
        }
        if (nw !== cf) {
          showErr('Passwords do not match.');
          return;
        }
        await Storage.setPassword(nw);
        modal?.classList.add('hidden');
        updateLockUI();
        showToast('🔐 Password saved!');
        if (activeLockModalMode === 'first') {
          await onUnlockedStartup();
        }
        return;
      }

      if (activeLockModalMode === 'remove') {
        Storage.clearPassword();
        modal?.classList.add('hidden');
        updateLockUI();
        showToast('🔓 Account password removed');
        return;
      }

      if (activeLockModalMode === 'reset') {
        modal?.classList.add('hidden');
        if (appActions.performResetAllData) {
          await appActions.performResetAllData();
        }
      }
    });
  }

  let weatherRaf = null;
  let weatherParticles = [];
  let activeWeatherMode = 'off';

  function updateWeatherEffect(mode) {
    const canvas = document.getElementById('weather-canvas');
    if (!canvas) return;
    if (mode === activeWeatherMode && (mode === 'off' || weatherRaf)) return;
    activeWeatherMode = mode || 'off';
    if (weatherRaf) {
      cancelAnimationFrame(weatherRaf);
      weatherRaf = null;
    }
    if (activeWeatherMode === 'off') {
      canvas.classList.add('hidden');
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    canvas.classList.remove('hidden');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const count = activeWeatherMode === 'matrix' ? 38 : activeWeatherMode === 'snow' ? 65 : 34;
    weatherParticles = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 3 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 28,
      vy: activeWeatherMode === 'fireflies' ? (Math.random() - 0.5) * 18 : 28 + Math.random() * 55,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 2,
      phase: Math.random() * Math.PI * 2,
      ch: String(Math.floor(Math.random() * 10)),
    }));

    let lastT = performance.now();
    const step = (now) => {
      if (activeWeatherMode === 'off') return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) resize();
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of weatherParticles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.phase += dt * 3;

        if (activeWeatherMode !== 'fireflies' && p.y > canvas.height + 16) {
          p.y = -14;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -16) p.x = canvas.width + 12;
        if (p.x > canvas.width + 16) p.x = -12;
        if (activeWeatherMode === 'fireflies') {
          if (p.y < -10) p.y = canvas.height + 8;
          if (p.y > canvas.height + 10) p.y = -8;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        if (activeWeatherMode === 'cherry') {
          ctx.rotate(p.rot);
          ctx.fillStyle = 'rgba(244, 114, 182, 0.72)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 1.1, p.r * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (activeWeatherMode === 'snow') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else if (activeWeatherMode === 'fireflies') {
          const glow = 0.25 + 0.65 * ((Math.sin(p.phase) + 1) * 0.5);
          ctx.fillStyle = `rgba(250, 204, 21, ${glow.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (activeWeatherMode === 'matrix') {
          ctx.fillStyle = 'rgba(34, 197, 94, 0.55)';
          ctx.font = '700 13px monospace';
          ctx.fillText(p.ch, 0, 0);
        }
        ctx.restore();
      }
      weatherRaf = requestAnimationFrame(step);
    };
    weatherRaf = requestAnimationFrame(step);
  }

  function setupBeatMaker(ambientSel) {
    const gridEl = document.getElementById('beat-maker-grid');
    if (!gridEl) return;
    const labels = ['🥾 Kick', '🥁 Snare', '⚡ Hat', '🎹 Chime'];
    let pattern = SoundFX.getCustomBeat();

    const renderPads = () => {
      gridEl.innerHTML = '';
      labels.forEach((label, r) => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'beat-row';
        rowDiv.innerHTML = `<span class="beat-row-label">${label}</span>`;
        for (let c = 0; c < 8; c++) {
          const pad = document.createElement('button');
          pad.type = 'button';
          pad.className = `beat-pad${pattern[r]?.[c] ? ' active' : ''}`;
          pad.title = `${label} step ${c + 1}`;
          pad.addEventListener('click', () => {
            pattern[r][c] = pattern[r][c] ? 0 : 1;
            pattern = SoundFX.saveCustomBeat(pattern);
            pad.classList.toggle('active', Boolean(pattern[r][c]));
          });
          rowDiv.appendChild(pad);
        }
        gridEl.appendChild(rowDiv);
      });
    };
    renderPads();

    document.getElementById('btn-beat-play')?.addEventListener('click', () => {
      settings.ambientMode = 'custom_beat';
      if (ambientSel) ambientSel.value = 'custom_beat';
      if ((settings.ambientVolume ?? 45) <= 0) settings.ambientVolume = 50;
      Storage.saveSettings(settings);
      applySettingsToUI();
      SoundFX.ensureAmbientUnlocked();
      showToast('🎹 Playing My Custom Beat!');
    });

    document.getElementById('btn-beat-random')?.addEventListener('click', () => {
      pattern = [
        Array.from({ length: 8 }, (_, c) => (c % 4 === 0 || Math.random() < 0.2 ? 1 : 0)),
        Array.from({ length: 8 }, (_, c) => (c % 4 === 2 || Math.random() < 0.15 ? 1 : 0)),
        Array.from({ length: 8 }, () => (Math.random() < 0.65 ? 1 : 0)),
        Array.from({ length: 8 }, () => (Math.random() < 0.35 ? 1 : 0)),
      ];
      pattern = SoundFX.saveCustomBeat(pattern);
      renderPads();
      settings.ambientMode = 'custom_beat';
      if (ambientSel) ambientSel.value = 'custom_beat';
      Storage.saveSettings(settings);
      applySettingsToUI();
      SoundFX.ensureAmbientUnlocked();
    });

    document.getElementById('btn-beat-clear')?.addEventListener('click', () => {
      pattern = SoundFX.saveCustomBeat([[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]]);
      renderPads();
    });
  }

  async function createAndOpenMosaic(sourceCanvas, { title, source = 'web', difficulty = 'simple', contrastPct = 10, skipBackground = false, fogOfWar = false }) {
    const groupId = `mos_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hw = Math.max(16, Math.floor(sourceCanvas.width / 2));
    const hh = Math.max(16, Math.floor(sourceCanvas.height / 2));
    const tileNames = ['Top-Left', 'Top-Right', 'Bottom-Left', 'Bottom-Right'];
    const coords = [[0, 0], [hw, 0], [0, hh], [hw, hh]];
    const created = [];

    for (let i = 0; i < 4; i++) {
      const sub = document.createElement('canvas');
      sub.width = hw;
      sub.height = hh;
      sub.getContext('2d').drawImage(sourceCanvas, coords[i][0], coords[i][1], hw, hh, 0, 0, hw, hh);
      const pz = PuzzleEngine.createPixelPuzzleFromCanvas(sub, {
        title: `${title} [${i + 1}/4 ${tileNames[i]}]`,
        source,
        difficulty,
        contrastPct,
        skipBackground,
      });
      pz.mosaicGroupId = groupId;
      pz.mosaicIndex = i;
      pz.mosaicTitle = title;
      await Storage.savePuzzle(pz);
      created.push(pz);
    }
    puzzles = await Storage.getAllPuzzles();
    renderGallery();
    showToast(`🧩 Created 4-Tile Mosaic "${title}"! Starting Tile 1/4...`);
    ColoringWorkspace.open(created[0], settings, { playMode: 'solo', fogOfWar });
  }

  let activeMosaicGroupId = null;

  function openMosaicModal(groupId) {
    const tiles = puzzles
      .filter((p) => p.mosaicGroupId === groupId)
      .sort((a, b) => (a.mosaicIndex || 0) - (b.mosaicIndex || 0));
    if (tiles.length === 0) return;
    activeMosaicGroupId = groupId;

    const modal = document.getElementById('mosaic-modal');
    const titleEl = document.getElementById('mosaic-modal-title');
    const canvas = document.getElementById('mosaic-canvas');
    const bar = document.getElementById('mosaic-tiles-bar');
    if (titleEl) titleEl.textContent = `🧩 ${tiles[0].mosaicTitle || 'Mosaic Poster'}`;

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const halfW = canvas.width / 2;
    const halfH = canvas.height / 2;

    if (bar) bar.innerHTML = '';
    tiles.forEach((tile, idx) => {
      const gx = idx % 2;
      const gy = Math.floor(idx / 2);
      const ox = gx * halfW;
      const oy = gy * halfH;

      const palMap = new Map(tile.palette.map((c) => [c.id, c.hex]));
      const cw = halfW / tile.width;
      const ch = halfH / tile.height;
      for (let y = 0; y < tile.height; y++) {
        for (let x = 0; x < tile.width; x++) {
          const i = y * tile.width + x;
          const cid = tile.pixelTargets[i];
          if (!cid) continue;
          ctx.fillStyle = tile.pixelFilled[i] ? (palMap.get(cid) || '#64748b') : '#e2e8f0';
          ctx.fillRect(ox + x * cw, oy + y * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, halfW, halfH);

      if (bar) {
        const btn = document.createElement('button');
        btn.className = `btn btn-small ${tile.completed ? 'btn-accent' : 'btn-secondary'}`;
        btn.textContent = `Tile ${idx + 1}/4 · ${tile.completed ? '✓ Done' : `${tile.progress}%`}`;
        btn.addEventListener('click', () => {
          modal?.classList.add('hidden');
          openPuzzle(tile.id);
        });
        bar.appendChild(btn);
      }
    });

    modal?.classList.remove('hidden');
  }

  function setupMosaicModal() {
    const modal = document.getElementById('mosaic-modal');
    document.getElementById('btn-close-mosaic')?.addEventListener('click', () => modal?.classList.add('hidden'));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    document.getElementById('btn-mosaic-download')?.addEventListener('click', () => {
      const canvas = document.getElementById('mosaic-canvas');
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = `chillpix-mosaic-${activeMosaicGroupId || 'poster'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  }

  const ST_STATE_KEY = 'chromanum_st_state_v1';
  let pendingScreenSec = 0;

  function formatScreenDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
  }

  function readScreenLimitState(today, limitMin) {
    try {
      const parsed = JSON.parse(localStorage.getItem(ST_STATE_KEY) || '{}');
      if (parsed.date === today && parsed.limitMin === limitMin) {
        return { date: today, limitMin, dismissed: Boolean(parsed.dismissed), snoozeSec: parsed.snoozeSec || 0 };
      }
    } catch {}
    return { date: today, limitMin, dismissed: false, snoozeSec: 0 };
  }

  function refreshScreenTimeDisplays(overrideTodaySec = null, overrideTotalSec = null) {
    const stats = Storage.getStats();
    const todaySec = (overrideTodaySec !== null ? overrideTodaySec : (stats.screenTimeToday?.seconds || 0)) + pendingScreenSec;
    const totalSec = (overrideTotalSec !== null ? overrideTotalSec : (stats.screenTimeTotalSeconds || 0)) + pendingScreenSec;
    const limitMin = Number.isFinite(settings.dailyScreenLimitMin) ? settings.dailyScreenLimitMin : 30;
    const overLimit = limitMin > 0 && todaySec >= limitMin * 60;

    const homeVal = document.getElementById('stat-screentime');
    const homeSub = document.getElementById('stat-screentime-sub');
    if (homeVal) homeVal.textContent = formatScreenDuration(todaySec);
    if (homeSub) {
      homeSub.textContent =
        limitMin > 0
          ? `Limit: ${limitMin}m (${overLimit ? 'Reached!' : `${Math.max(0, limitMin - Math.floor(todaySec / 60))}m left`})`
          : `All-time: ${formatScreenDuration(totalSec)}`;
    }

    const wsPill = document.getElementById('ws-screentime-pill');
    if (wsPill) {
      wsPill.textContent = limitMin > 0 ? `⌛ ${formatScreenDuration(todaySec)} / ${limitMin}m` : `⌛ ${formatScreenDuration(todaySec)}`;
      wsPill.classList.toggle('over-limit', overLimit);
    }

    const setSummary = document.getElementById('screentime-settings-summary');
    if (setSummary) {
      setSummary.textContent = `Today: ${formatScreenDuration(todaySec)} · All-time: ${formatScreenDuration(totalSec)}. Friendly dismissible warning when you hit your limit.`;
    }
  }

  function setupScreenTimeTracker() {
    const modal = document.getElementById('screentime-modal');
    const msgEl = document.getElementById('screentime-modal-msg');
    const dismissBtn = document.getElementById('btn-st-dismiss');
    const snoozeBtn = document.getElementById('btn-st-snooze');

    const flushScreenTime = () => {
      if (pendingScreenSec <= 0) return;
      const toAdd = pendingScreenSec;
      pendingScreenSec = 0;
      const res = Storage.addScreenTimeSeconds(toAdd);
      refreshScreenTimeDisplays(res.todaySeconds, res.totalSeconds);
    };

    window.addEventListener('beforeunload', flushScreenTime);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flushScreenTime();
    });

    dismissBtn?.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const limitMin = Number.isFinite(settings.dailyScreenLimitMin) ? settings.dailyScreenLimitMin : 30;
      const st = readScreenLimitState(today, limitMin);
      st.dismissed = true;
      localStorage.setItem(ST_STATE_KEY, JSON.stringify(st));
      modal?.classList.add('hidden');
    });

    snoozeBtn?.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const limitMin = Number.isFinite(settings.dailyScreenLimitMin) ? settings.dailyScreenLimitMin : 30;
      const st = readScreenLimitState(today, limitMin);
      st.dismissed = false;
      st.snoozeSec = (st.snoozeSec || 0) + 900;
      localStorage.setItem(ST_STATE_KEY, JSON.stringify(st));
      modal?.classList.add('hidden');
      showToast('⏱️ Added +15 minutes before the next reminder!');
    });

    refreshScreenTimeDisplays();

    setInterval(() => {
      if (document.hidden) return;
      const locked = !document.getElementById('lock-screen')?.classList.contains('hidden');
      const boss = !document.getElementById('boss-screen')?.classList.contains('hidden');
      if (locked || boss) return;

      pendingScreenSec += 1;
      if (pendingScreenSec >= 5) {
        flushScreenTime();
      } else {
        refreshScreenTimeDisplays();
      }

      const limitMin = Number.isFinite(settings.dailyScreenLimitMin) ? settings.dailyScreenLimitMin : 30;
      if (limitMin > 0 && modal?.classList.contains('hidden')) {
        const stats = Storage.getStats();
        const todaySec = (stats.screenTimeToday?.seconds || 0) + pendingScreenSec;
        const today = new Date().toISOString().slice(0, 10);
        const st = readScreenLimitState(today, limitMin);
        if (!st.dismissed && todaySec >= limitMin * 60 + (st.snoozeSec || 0)) {
          if (msgEl) {
            msgEl.textContent = `Your time is up! You've spent ${formatScreenDuration(todaySec)} in ChillPix today (limit: ${limitMin} min). This is just a warning — take a break or dismiss to keep playing.`;
          }
          modal.classList.remove('hidden');
        }
      }
    }, 1000);
  }

  function renderHomeHeatmap(stats) {
    const gridEl = document.getElementById('home-heatmap-grid');
    const summaryEl = document.getElementById('home-heatmap-summary');
    if (!gridEl) return;

    const map = stats.dailyHeatmap || {};
    const cells = [];
    let activeDays = 0;
    let total35Px = 0;
    const now = new Date();

    for (let d = 34; d >= 0; d--) {
      const dt = new Date(now.getTime() - d * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const entry = map[iso] || { pixels: 0, seconds: 0 };
      const px = entry.pixels || 0;
      const mins = Math.round((entry.seconds || 0) / 60);
      if (px > 0 || (entry.seconds || 0) >= 60) activeDays++;
      total35Px += px;

      const lvl =
        px >= 500 || mins >= 25
          ? 'heat-4'
          : px >= 200 || mins >= 12
          ? 'heat-3'
          : px >= 60 || mins >= 4
          ? 'heat-2'
          : px > 0 || (entry.seconds || 0) >= 15
          ? 'heat-1'
          : '';
      const tip = `${iso}: ${px} pixels · ${mins}m screen time`;
      cells.push(`<div class="heatmap-cell ${lvl}" title="${escapeHtml(tip)}"></div>`);
    }

    gridEl.innerHTML = cells.join('');
    if (summaryEl) {
      summaryEl.textContent = `${activeDays}/35 active days · ${total35Px} pixels colored`;
    }
  }

  let slideState = null;

  function renderArtworkToOffscreenCanvas(pz, size = 360) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    const palMap = new Map(pz.palette.map((p) => [p.id, p.hex]));
    const cw = size / pz.width;
    const ch = size / pz.height;
    for (let y = 0; y < pz.height; y++) {
      for (let x = 0; x < pz.width; x++) {
        const i = y * pz.width + x;
        const cid = pz.pixelTargets[i];
        if (!cid) continue;
        ctx.fillStyle = pz.pixelFilled[i] || pz.completed ? (palMap.get(cid) || '#cccccc') : '#e2e8f0';
        ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
    return c;
  }

  function startSlideBoard(pz, n) {
    const src = renderArtworkToOffscreenCanvas(pz, 360);
    const total = n * n;
    const tiles = Array.from({ length: total }, (_, i) => i); // last index (total-1) is blank

    // Legal random walk from solved state guarantees 100% solvability
    let blankIdx = total - 1;
    let prevBlank = -1;
    const steps = n === 4 ? 140 : 80;
    for (let s = 0; s < steps; s++) {
      const bx = blankIdx % n;
      const by = Math.floor(blankIdx / n);
      const nbrs = [];
      if (bx > 0) nbrs.push(blankIdx - 1);
      if (bx + 1 < n) nbrs.push(blankIdx + 1);
      if (by > 0) nbrs.push(blankIdx - n);
      if (by + 1 < n) nbrs.push(blankIdx + n);
      const choices = nbrs.filter((idx) => idx !== prevBlank);
      const pick = choices[Math.floor(Math.random() * choices.length)];
      prevBlank = blankIdx;
      [tiles[blankIdx], tiles[pick]] = [tiles[pick], tiles[blankIdx]];
      blankIdx = pick;
    }

    slideState = { pz, n, tiles, blankIdx, moves: 0, src, solved: false };
    drawSlideBoard();
  }

  function drawSlideBoard() {
    if (!slideState) return;
    const { n, tiles, moves, src } = slideState;
    const board = document.getElementById('slide-board');
    const movesEl = document.getElementById('slide-moves-text');
    const b3 = document.getElementById('btn-slide-3x3');
    const b4 = document.getElementById('btn-slide-4x4');
    if (b3 && b4) {
      b3.classList.toggle('btn-primary', n === 3);
      b3.classList.toggle('btn-secondary', n !== 3);
      b4.classList.toggle('btn-primary', n === 4);
      b4.classList.toggle('btn-secondary', n !== 4);
    }
    if (movesEl) movesEl.textContent = slideState.solved ? `🏆 Solved in ${moves} moves!` : `Moves: ${moves}`;
    if (!board) return;

    board.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    board.innerHTML = '';
    const total = n * n;
    const tilePx = Math.floor(src.width / n);

    tiles.forEach((origIdx, posIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      if (origIdx === total - 1 && !slideState.solved) {
        btn.className = 'slide-tile empty';
      } else {
        btn.className = 'slide-tile';
        const c = document.createElement('canvas');
        c.width = tilePx;
        c.height = tilePx;
        const sx = (origIdx % n) * tilePx;
        const sy = Math.floor(origIdx / n) * tilePx;
        c.getContext('2d').drawImage(src, sx, sy, tilePx, tilePx, 0, 0, tilePx, tilePx);
        btn.appendChild(c);
        btn.addEventListener('click', () => moveSlideTile(posIdx));
      }
      board.appendChild(btn);
    });
  }

  function moveSlideTile(posIdx) {
    if (!slideState || slideState.solved) return;
    const { n, tiles, blankIdx } = slideState;
    const px = posIdx % n;
    const py = Math.floor(posIdx / n);
    const bx = blankIdx % n;
    const by = Math.floor(blankIdx / n);
    if (Math.abs(px - bx) + Math.abs(py - by) !== 1) return;

    [tiles[blankIdx], tiles[posIdx]] = [tiles[posIdx], tiles[blankIdx]];
    slideState.blankIdx = posIdx;
    slideState.moves++;
    SoundFX.pop(slideState.moves % 8 + 1);

    const isSolved = tiles.every((val, i) => val === i);
    if (isSolved) {
      slideState.solved = true;
      SoundFX.complete();
      showToast(`🎮 Solved Slide Puzzle in ${slideState.moves} moves!`);
    }
    drawSlideBoard();
  }

  function openSlidePuzzle(pz, n = 3) {
    if (!pz || pz.mode !== 'pixel') return;
    const titleEl = document.getElementById('slide-puzzle-title');
    if (titleEl) titleEl.textContent = `🎮 ${pz.title} — Slide Remix`;
    startSlideBoard(pz, n);
    document.getElementById('slide-puzzle-modal')?.classList.remove('hidden');
  }

  function setupSlidePuzzleModal() {
    const modal = document.getElementById('slide-puzzle-modal');
    document.getElementById('btn-close-slide')?.addEventListener('click', () => modal?.classList.add('hidden'));
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    document.getElementById('btn-slide-3x3')?.addEventListener('click', () => {
      if (slideState?.pz) startSlideBoard(slideState.pz, 3);
    });
    document.getElementById('btn-slide-4x4')?.addEventListener('click', () => {
      if (slideState?.pz) startSlideBoard(slideState.pz, 4);
    });
    document.getElementById('btn-slide-shuffle')?.addEventListener('click', () => {
      if (slideState?.pz) startSlideBoard(slideState.pz, slideState.n || 3);
    });
  }

  function applySettingsToUI() {
    const vol = Number.isFinite(settings.soundVolume) ? settings.soundVolume : 70;
    const ambVol = Number.isFinite(settings.ambientVolume) ? settings.ambientVolume : 45;
    const ambMode = settings.ambientMode || 'off';
    const weatherMode = settings.weatherMode || 'off';
    const bgOp = Number.isFinite(settings.customBgOpacity) ? settings.customBgOpacity : 42;
    const savedBg = BackgroundManager.getSavedBackground();
    BackgroundManager.applyBackground(savedBg, bgOp);

    document.body.dataset.theme = settings.darkMode ? 'dark' : 'light';
    updateWeatherEffect(weatherMode);
    SoundFX.setEnabled(settings.sound);
    SoundFX.setVolume(vol / 100);
    SoundFX.setPack(settings.soundPack || 'pop');
    SoundFX.setAmbientMode(ambMode);
    SoundFX.setAmbientVolume(ambVol / 100);
    document.getElementById('set-default-grid').value = settings.defaultGrid || 'ask';
    document.getElementById('set-cursor-style').value = settings.cursorStyle || 'classic_brush';
    document.getElementById('set-tool-mode').value = settings.toolMode;
    document.getElementById('set-highlight').checked = settings.highlightActive;
    document.getElementById('set-auto-next').checked = settings.autoNext;
    document.getElementById('set-mystery').checked = settings.mysteryMode;
    const fogSetEl = document.getElementById('set-fog-of-war');
    if (fogSetEl) fogSetEl.checked = Boolean(settings.fogOfWar);
    const weatherSetEl = document.getElementById('set-weather-mode');
    if (weatherSetEl) weatherSetEl.value = weatherMode;
    const crtSetEl = document.getElementById('set-crt-glow');
    if (crtSetEl) crtSetEl.checked = Boolean(settings.crtGlow);
    const symSetEl = document.getElementById('set-symbol-aid');
    if (symSetEl) symSetEl.checked = Boolean(settings.symbolAid);
    const celSetEl = document.getElementById('set-celebration-style');
    if (celSetEl) celSetEl.value = settings.celebrationStyle || 'confetti';
    const rbSetEl = document.getElementById('set-rainbow-border');
    if (rbSetEl) rbSetEl.checked = Boolean(settings.rainbowBorder);
    const stLimitEl = document.getElementById('set-screen-limit');
    if (stLimitEl) stLimitEl.value = String(Number.isFinite(settings.dailyScreenLimitMin) ? settings.dailyScreenLimitMin : 30);
    refreshScreenTimeDisplays();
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
      ambMode === 'fireplace' ? '🔥' : ambMode === 'rain' ? '🌧️' : ambMode === 'custom_beat' ? '🎹' : ambMode !== 'off' ? '🎵' : '🔇';
    const bossThemeEl = document.getElementById('set-boss-theme');
    if (bossThemeEl) bossThemeEl.value = settings.bossTheme || 'work';
    const autoBossEl = document.getElementById('set-auto-boss');
    if (autoBossEl) autoBossEl.checked = Boolean(settings.autoBossOnLeave);
    applyBossThemeContent();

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

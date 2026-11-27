// Interactive Zoom/Pan Pixel Coloring Workspace

const ColoringWorkspace = (() => {
  const el = {
    root: () => document.getElementById('coloring-workspace'),
    title: () => document.getElementById('ws-title'),
    progressFill: () => document.getElementById('ws-progress-fill'),
    progressText: () => document.getElementById('ws-progress-text'),
    timerBadge: () => document.getElementById('ws-timer-badge'),
    stage: () => document.getElementById('ws-canvas-stage'),
    canvas: () => document.getElementById('ws-main-canvas'),
    confetti: () => document.getElementById('ws-confetti-canvas'),
    peekOverlay: () => document.getElementById('ws-peek-overlay'),
    peekCanvas: () => document.getElementById('ws-peek-canvas'),
    paletteList: () => document.getElementById('ws-palette-list'),
    backBtn: () => document.getElementById('ws-back-btn'),
    bombBtn: () => document.getElementById('ws-bomb-btn'),
    hintBtn: () => document.getElementById('ws-hint-btn'),
    peekBtn: () => document.getElementById('ws-peek-btn'),
    replayBtn: () => document.getElementById('ws-replay-btn'),
    panBtn: () => document.getElementById('ws-pan-toggle'),
    zoomInBtn: () => document.getElementById('ws-zoom-in'),
    zoomOutBtn: () => document.getElementById('ws-zoom-out'),
    zoomResetBtn: () => document.getElementById('ws-zoom-reset'),
    ambientBtn: () => document.getElementById('ws-ambient-btn'),
    volumeSlider: () => document.getElementById('ws-volume-slider'),
    volumeIcon: () => document.getElementById('ws-volume-icon'),
    downloadBtn: () => document.getElementById('ws-download-btn'),
    modal: () => document.getElementById('ws-complete-modal'),
    modalSubtitle: () => document.getElementById('ws-complete-subtitle'),
    modalReplay: () => document.getElementById('ws-modal-replay'),
    modalDownload: () => document.getElementById('ws-modal-download'),
    modalKeep: () => document.getElementById('ws-modal-keep'),
    modalHome: () => document.getElementById('ws-modal-home'),
  };

  let puzzle = null;
  let settings = {};
  let onCloseCallback = null;
  let onBadgesCallback = null;
  let activeColorId = 1;
  let panMode = false;
  let bombArmed = false;
  let bossPaused = false;
  let isDailyMystery = false;
  let blastEffect = null; // { wx, wy, start, dur }
  const popAnimations = new Map(); // idx -> { gx, gy, start, color }
  const sparkles = []; // { wx, wy, vx, vy, color, size, life, maxLife }
  let selectedFrame = 'none';

  // View transform (logical world coords -> canvas CSS pixels)
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dpr = 1;

  // Offscreen base canvas (used only for legacy region puzzles if any)
  let baseCanvas = null;
  let baseCtx = null;

  // Hint pulse & keyboard pan state
  let hintTarget = null;
  let animFrame = null;
  const heldKeys = new Set();
  let lastFrameTime = 0;

  // Pointer / pinch tracking
  const pointers = new Map();
  let isPainting = false;
  let isPanning = false;
  let lastPanX = 0;
  let lastPanY = 0;
  let lastPaintClient = null;
  let lastHoverClient = null;
  let lastPinchDist = 0;
  let saveTimer = null;
  let replayRaf = null;
  let replayActivePuzzle = null;
  let replayRecorder = null;

  function init({ onClose, onBadgesUnlocked }) {
    onCloseCallback = onClose;
    onBadgesCallback = onBadgesUnlocked;

    el.backBtn().addEventListener('click', close);
    el.modalHome().addEventListener('click', () => {
      el.modal().classList.add('hidden');
      close();
    });
    el.modalKeep().addEventListener('click', () => el.modal().classList.add('hidden'));
    el.modalReplay()?.addEventListener('click', () => {
      el.modal().classList.add('hidden');
      if (puzzle) openTimeLapse(puzzle);
    });
    el.modalDownload().addEventListener('click', openExportModal);
    el.downloadBtn().addEventListener('click', openExportModal);
    el.replayBtn()?.addEventListener('click', () => {
      if (puzzle) openTimeLapse(puzzle);
    });

    document.querySelectorAll('#export-frame-picker .frame-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#export-frame-picker .frame-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedFrame = btn.dataset.frame || 'none';
        renderExportPreview();
      });
    });
    document.getElementById('btn-export-download')?.addEventListener('click', downloadFramedArtwork);
    document.getElementById('btn-close-export')?.addEventListener('click', () => {
      document.getElementById('export-modal')?.classList.add('hidden');
    });
    document.getElementById('btn-close-export-x')?.addEventListener('click', () => {
      document.getElementById('export-modal')?.classList.add('hidden');
    });
    document.getElementById('export-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'export-modal') e.target.classList.add('hidden');
    });

    document.getElementById('btn-replay-again')?.addEventListener('click', () => {
      if (replayActivePuzzle) startTimeLapseAnimation(replayActivePuzzle, false);
    });
    document.getElementById('btn-replay-video')?.addEventListener('click', () => {
      if (replayActivePuzzle) startTimeLapseAnimation(replayActivePuzzle, true);
    });
    document.getElementById('btn-close-replay')?.addEventListener('click', closeTimeLapse);
    document.getElementById('btn-close-replay-x')?.addEventListener('click', closeTimeLapse);
    document.getElementById('replay-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'replay-modal') closeTimeLapse();
    });

    el.zoomInBtn().addEventListener('click', () => zoomBy(1.25));
    el.zoomOutBtn().addEventListener('click', () => zoomBy(0.8));
    el.zoomResetBtn().addEventListener('click', fitToStage);

    el.bombBtn()?.addEventListener('click', toggleBombArmed);
    el.ambientBtn()?.addEventListener('click', () => {
      const order = ['off', 'rain', 'fireplace'];
      const next = order[(order.indexOf(settings.ambientMode || 'off') + 1) % order.length];
      settings.ambientMode = next;
      SoundFX.setAmbientMode(next);
      Storage.saveSettings(settings);
      updateAmbientUI();
    });

    el.volumeSlider()?.addEventListener('input', () => {
      const val = parseInt(el.volumeSlider().value, 10);
      settings.soundVolume = val;
      if (val > 0 && !settings.sound) settings.sound = true;
      SoundFX.setEnabled(settings.sound);
      SoundFX.setVolume(val / 100);
      Storage.saveSettings(settings);
      updateVolumeUI(val);
    });
    el.volumeSlider()?.addEventListener('change', () => {
      if ((settings.soundVolume ?? 70) > 0) SoundFX.pop();
    });

    el.panBtn().addEventListener('click', () => {
      panMode = !panMode;
      updateSpecModeUI();
    });

    el.hintBtn().addEventListener('click', triggerHint);

    const showPeek = () => {
      if (settings.mysteryMode) return;
      el.peekOverlay().classList.remove('hidden');
    };
    const hidePeek = () => el.peekOverlay().classList.add('hidden');

    el.peekBtn().addEventListener('pointerdown', showPeek);
    el.peekBtn().addEventListener('pointerup', hidePeek);
    el.peekBtn().addEventListener('pointerleave', hidePeek);
    el.peekBtn().addEventListener('click', () => {
      if (settings.mysteryMode) return;
      el.peekOverlay().classList.toggle('hidden');
    });

    const canvas = el.canvas();
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('lostpointercapture', onPointerUp);
    canvas.addEventListener('pointerleave', () => {
      lastHoverClient = null;
    });
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('blur', () => {
      pointers.clear();
      heldKeys.clear();
      isPainting = false;
      isPanning = false;
      lastPaintClient = null;
      lastHoverClient = null;
    });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    window.addEventListener('resize', () => {
      if (puzzle && !el.root().classList.contains('hidden')) {
        resizeCanvas();
        draw();
      }
    });
  }

  function updateSpecModeUI() {
    const btn = el.panBtn();
    const hud = document.getElementById('ws-spec-hud');
    if (panMode) {
      btn.textContent = '✋ Drag Pan';
      btn.classList.remove('active-toggle');
      el.canvas().style.cursor = 'grab';
      if (hud) hud.textContent = '✋ Drag Pan · Left-drag or Arrows move · M closer · N smaller';
    } else {
      btn.textContent = '🔍 Spec & Color';
      btn.classList.add('active-toggle');
      el.canvas().style.cursor = 'crosshair';
      if (hud) hud.textContent = '🔍 Spec & Color · Arrows/WASD move · M closer · N smaller';
    }
  }

  function updateVolumeUI(val) {
    const v = Number.isFinite(val) ? val : 70;
    if (el.volumeSlider()) el.volumeSlider().value = v;
    if (el.volumeIcon()) {
      el.volumeIcon().textContent = !settings.sound || v === 0 ? '🔇' : v < 45 ? '🔉' : '🔊';
    }
  }

  function updateAmbientUI() {
    const btn = el.ambientBtn();
    if (!btn) return;
    const mode = settings.ambientMode || 'off';
    btn.textContent = mode === 'rain' ? '🌧️ Rain' : mode === 'fireplace' ? '🔥 Fire' : '🌧️ Off';
    btn.classList.toggle('active-toggle', mode !== 'off');
  }

  function updateBombUI() {
    const btn = el.bombBtn();
    if (!btn || !puzzle) return;
    const stats = Storage.getStats();
    const bombs = stats.bombs || 0;
    const gamesProg = stats.bombGamesProgress || 0;

    btn.title = 'Color Bomb (F): Pop a 7×7 circle! Earn +1 bomb every 4 completed games.';
    if (bombArmed) {
      btn.textContent = `💥 Aiming (${bombs})`;
    } else if (bombs > 0) {
      btn.textContent = `💣 Bomb (${bombs})`;
    } else {
      btn.textContent = `💣 Bomb (0 · ${gamesProg}/4 games)`;
    }
    btn.classList.toggle('armed', bombArmed);
    btn.disabled = bombs <= 0 && !bombArmed;
  }

  function toggleBombArmed() {
    if (!puzzle || puzzle.completed) return;
    const bombs = Storage.getStats().bombs || 0;
    if (!bombArmed && bombs <= 0) return;
    bombArmed = !bombArmed;
    if (bombArmed && panMode) {
      panMode = false;
      updateSpecModeUI();
    }
    updateBombUI();
  }

  function setPaused(val) {
    bossPaused = Boolean(val);
    if (bossPaused) heldKeys.clear();
  }

  function formatTimeMs(ms) {
    const safe = Math.max(0, Math.floor(ms || 0));
    const totalSec = Math.floor(safe / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const tenths = Math.floor((safe % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  function updateTimerUI() {
    const badge = el.timerBadge();
    if (!badge || !puzzle) return;
    badge.classList.toggle('hidden', !settings.speedrunTimer);
    if (settings.speedrunTimer) {
      badge.textContent = `⏱ ${formatTimeMs(puzzle.elapsedMs || 0)}`;
    }
  }

  function open(pz, currentSettings, options = {}) {
    puzzle = pz;
    if (!Array.isArray(puzzle.colorHistory)) puzzle.colorHistory = [];
    if (!Number.isFinite(puzzle.elapsedMs)) puzzle.elapsedMs = 0;
    settings = currentSettings;
    isDailyMystery = Boolean(options.isDailyMystery);
    panMode = false;
    bombArmed = false;
    blastEffect = null;
    popAnimations.clear();
    sparkles.length = 0;
    hintTarget = null;
    lastHoverClient = null;
    heldKeys.clear();
    updateSpecModeUI();
    updateVolumeUI(settings.soundVolume ?? 70);
    updateAmbientUI();
    updateBombUI();
    updateTimerUI();
    el.modal().classList.add('hidden');
    el.peekOverlay().classList.add('hidden');
    el.peekBtn().classList.toggle('hidden', Boolean(settings.mysteryMode || isDailyMystery));

    el.title().textContent = isDailyMystery ? `🕵️ ${puzzle.title}` : puzzle.title;
    el.root().classList.remove('hidden');
    el.root().setAttribute('aria-hidden', 'false');

    buildBaseCanvas();
    buildPeekCanvas();
    pickInitialColor();
    renderPalette();
    updateProgressUI();

    resizeCanvas();
    fitToStage();
    startLoop();
  }

  async function close() {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (puzzle) {
      puzzle.thumbnail = PuzzleEngine.renderThumbnail(puzzle);
      puzzle.updatedAt = Date.now();
      await Storage.savePuzzle(puzzle);
    }
    stopLoop();
    el.root().classList.add('hidden');
    el.root().setAttribute('aria-hidden', 'true');
    puzzle = null;
    if (onCloseCallback) onCloseCallback();
  }

  function resizeCanvas() {
    const stage = el.stage();
    const canvas = el.canvas();
    const conf = el.confetti();
    dpr = window.devicePixelRatio || 1;
    const rect = stage.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    conf.width = canvas.width;
    conf.height = canvas.height;
  }

  function getLogicalSize() {
    if (!puzzle) return { w: 1, h: 1, cell: 1 };
    if (puzzle.mode === 'pixel') {
      const cell = 32;
      return { w: puzzle.width * cell, h: puzzle.height * cell, cell };
    }
    return { w: puzzle.width, h: puzzle.height, cell: 1 };
  }

  function fitToStage() {
    const stage = el.stage().getBoundingClientRect();
    const { w, h } = getLogicalSize();
    const pad = 24;
    const sx = (stage.width - pad * 2) / w;
    const sy = (stage.height - pad * 2) / h;
    scale = Math.min(sx, sy);
    offsetX = (stage.width - w * scale) / 2;
    offsetY = (stage.height - h * scale) / 2;
    draw();
  }

  function zoomBy(factor, centerX, centerY) {
    const stage = el.stage().getBoundingClientRect();
    const cx = centerX !== undefined ? centerX : stage.width / 2;
    const cy = centerY !== undefined ? centerY : stage.height / 2;
    const { w, h } = getLogicalSize();
    const minScale = Math.min(stage.width / w, stage.height / h) * 0.45;
    const maxScale = puzzle.mode === 'pixel' ? 8 : 18;
    const nextScale = Math.max(minScale, Math.min(maxScale, scale * factor));
    const ratio = nextScale / scale;
    offsetX = cx - (cx - offsetX) * ratio;
    offsetY = cy - (cy - offsetY) * ratio;
    scale = nextScale;
    draw();
  }

  function buildBaseCanvas() {
    if (puzzle.mode === 'pixel') return;
    baseCanvas = document.createElement('canvas');
    baseCanvas.width = puzzle.width;
    baseCanvas.height = puzzle.height;
    baseCtx = baseCanvas.getContext('2d');
    refreshBaseCanvas();
  }

  function refreshBaseCanvas() {
    if (!puzzle || puzzle.mode === 'pixel' || !baseCtx) return;
    const w = puzzle.width;
    const h = puzzle.height;
    const img = baseCtx.createImageData(w, h);
    const d = img.data;
    const palMap = new Map(puzzle.palette.map((p) => [p.id, p.rgb]));

    for (let i = 0; i < puzzle.regionMap.length; i++) {
      const rId = puzzle.regionMap[i];
      const reg = puzzle.regions[rId];
      const off = i * 4;
      if (puzzle.coloredRegions[rId]) {
        const rgb = palMap.get(reg.colorId) || [200, 200, 200];
        d[off] = rgb[0]; d[off + 1] = rgb[1]; d[off + 2] = rgb[2]; d[off + 3] = 255;
      } else if (settings.highlightActive && reg.colorId === activeColorId) {
        d[off] = 224; d[off + 1] = 228; d[off + 2] = 255; d[off + 3] = 255;
      } else {
        d[off] = 255; d[off + 1] = 255; d[off + 2] = 255; d[off + 3] = 255;
      }
    }
    baseCtx.putImageData(img, 0, 0);
  }

  function buildPeekCanvas() {
    const pc = el.peekCanvas();
    pc.width = puzzle.width;
    pc.height = puzzle.height;
    const ctx = pc.getContext('2d');
    const img = ctx.createImageData(puzzle.width, puzzle.height);
    const d = img.data;
    const palMap = new Map(puzzle.palette.map((p) => [p.id, p.rgb]));

    if (puzzle.mode === 'pixel') {
      for (let i = 0; i < puzzle.pixelTargets.length; i++) {
        const cid = puzzle.pixelTargets[i];
        const off = i * 4;
        if (cid === 0) {
          d[off] = 255; d[off + 1] = 255; d[off + 2] = 255; d[off + 3] = 255;
        } else {
          const rgb = palMap.get(cid) || [200, 200, 200];
          d[off] = rgb[0]; d[off + 1] = rgb[1]; d[off + 2] = rgb[2]; d[off + 3] = 255;
        }
      }
    } else {
      for (let i = 0; i < puzzle.regionMap.length; i++) {
        const reg = puzzle.regions[puzzle.regionMap[i]];
        const rgb = palMap.get(reg.colorId) || [200, 200, 200];
        const off = i * 4;
        d[off] = rgb[0]; d[off + 1] = rgb[1]; d[off + 2] = rgb[2]; d[off + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    pc.style.imageRendering = puzzle.mode === 'pixel' ? 'pixelated' : 'auto';
  }

  function getColorCounts() {
    const counts = new Map();
    for (const p of puzzle.palette) counts.set(p.id, { total: 0, remaining: 0 });

    if (puzzle.mode === 'pixel') {
      for (let i = 0; i < puzzle.pixelTargets.length; i++) {
        const cid = puzzle.pixelTargets[i];
        if (!cid) continue;
        const entry = counts.get(cid);
        if (entry) {
          entry.total++;
          if (!puzzle.pixelFilled[i]) entry.remaining++;
        }
      }
    } else {
      for (let i = 0; i < puzzle.regions.length; i++) {
        const reg = puzzle.regions[i];
        const entry = counts.get(reg.colorId);
        if (entry) {
          entry.total++;
          if (!puzzle.coloredRegions[i]) entry.remaining++;
        }
      }
    }
    return counts;
  }

  function pickInitialColor() {
    const counts = getColorCounts();
    for (const p of puzzle.palette) {
      if ((counts.get(p.id)?.remaining || 0) > 0) {
        activeColorId = p.id;
        return;
      }
    }
    activeColorId = puzzle.palette[0]?.id || 1;
  }

  function renderPalette() {
    const list = el.paletteList();
    const counts = getColorCounts();
    list.innerHTML = '';

    for (const p of puzzle.palette) {
      const stat = counts.get(p.id) || { total: 0, remaining: 0 };
      const btn = document.createElement('button');
      btn.className = 'palette-chip';
      if (p.id === activeColorId) btn.classList.add('active');
      if (stat.remaining === 0) btn.classList.add('done');

      btn.style.backgroundColor = p.hex;
      btn.style.color = PuzzleEngine.getContrastColor(p.hex);
      btn.innerHTML = `<span>${p.id}</span><small>${stat.remaining === 0 ? '✓' : stat.remaining}</small>`;
      btn.addEventListener('click', () => {
        activeColorId = p.id;
        refreshBaseCanvas();
        renderPalette();
        draw();
      });
      list.appendChild(btn);
    }
  }

  function updateProgressUI() {
    let done = 0;
    let total = 0;
    if (puzzle.mode === 'pixel') {
      for (let i = 0; i < puzzle.pixelTargets.length; i++) {
        if (puzzle.pixelTargets[i] > 0) {
          total++;
          if (puzzle.pixelFilled[i]) done++;
        }
      }
    } else {
      total = puzzle.regions.length;
      for (let i = 0; i < total; i++) {
        if (puzzle.coloredRegions[i]) done++;
      }
    }
    const pct = total ? Math.round((done / total) * 100) : 100;
    puzzle.progress = pct;
    const wasDone = puzzle.completed;
    puzzle.completed = done === total && total > 0;

    el.progressFill().style.width = `${pct}%`;
    el.progressText().textContent = `${pct}%`;
    if (el.replayBtn()) el.replayBtn().disabled = done === 0;

    if (!wasDone && puzzle.completed) {
      const actRes = Storage.recordActivity({ completedDelta: 1 });
      updateBombUI();
      const extraBadges = [...(actRes.newlyUnlocked || [])];
      if (isDailyMystery) {
        const dRes = Storage.recordDailySolved();
        extraBadges.push(...(dRes.newlyUnlocked || []));
      }
      if (settings.speedrunTimer) {
        const sb = Storage.unlockBadge('speed_demon');
        if (sb) extraBadges.push(sb);
      }
      if (extraBadges.length && onBadgesCallback) onBadgesCallback(extraBadges);

      SoundFX.complete();
      launchConfetti();

      let msg = isDailyMystery
        ? `🕵️ Daily Mystery Solved! All ${total} pixels revealed!`
        : `You colored all ${total} numbered pixels!`;
      if (settings.speedrunTimer && (puzzle.elapsedMs || 0) > 0) {
        const gridKey = `${puzzle.width}x${puzzle.height}`;
        const rec = Storage.recordBestTime(gridKey, puzzle.elapsedMs);
        msg = `Finished ${gridKey} in ${formatTimeMs(puzzle.elapsedMs)}!${rec.isNewRecord ? ' 🏆 NEW RECORD!' : ''}`;
      }
      el.modalSubtitle().textContent = msg;
      setTimeout(() => {
        if (puzzle && puzzle.completed) el.modal().classList.remove('hidden');
      }, 650);
    }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (puzzle) {
        puzzle.thumbnail = PuzzleEngine.renderThumbnail(puzzle);
        puzzle.updatedAt = Date.now();
        Storage.savePuzzle(puzzle);
      }
    }, 350);
  }

  function draw() {
    if (!puzzle) return;
    const canvas = el.canvas();
    const ctx = canvas.getContext('2d');
    const stageW = canvas.width / dpr;
    const stageH = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, stageW, stageH);

    const { w, h, cell } = getLogicalSize();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.16)';
    ctx.shadowBlur = 18 / scale;
    ctx.fillRect(0, 0, w, h);
    ctx.shadowColor = 'transparent';

    if (puzzle.mode === 'pixel') {
      drawPixelPuzzle(ctx, cell, stageW, stageH);
    } else {
      drawRegionPuzzle(ctx);
    }

    if (hintTarget && performance.now() < hintTarget.until) {
      const pulse = (Math.sin(performance.now() * 0.012) + 1) * 0.5;
      const hx = puzzle.mode === 'pixel' ? (hintTarget.x + 0.5) * cell : hintTarget.x;
      const hy = puzzle.mode === 'pixel' ? (hintTarget.y + 0.5) * cell : hintTarget.y;
      ctx.strokeStyle = '#ff6b4a';
      ctx.lineWidth = 3 / scale;
      ctx.beginPath();
      ctx.arc(hx, hy, (12 + pulse * 12) / scale, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      hintTarget = null;
    }

    if (blastEffect) {
      const age = (performance.now() - blastEffect.start) / blastEffect.dur;
      if (age >= 1) {
        blastEffect = null;
      } else {
        const radius = (3.5 * cell) * (0.25 + age * 0.95);
        ctx.strokeStyle = `rgba(255, 107, 74, ${1 - age})`;
        ctx.lineWidth = 4 / scale;
        ctx.beginPath();
        ctx.arc(blastEffect.wx, blastEffect.wy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Pixel pop bounce overlay
    if (popAnimations.size > 0 && puzzle.mode === 'pixel') {
      const now = performance.now();
      for (const [idx, anim] of popAnimations.entries()) {
        const t = (now - anim.start) / 260;
        if (t >= 1) {
          popAnimations.delete(idx);
          continue;
        }
        // Elastic bounce scale 0.45 -> 1.18 -> 1.0
        const s = t < 0.55 ? 0.45 + (t / 0.55) * 0.73 : 1.18 - ((t - 0.55) / 0.45) * 0.18;
        const cx = (anim.gx + 0.5) * cell;
        const cy = (anim.gy + 0.5) * cell;
        const sz = cell * s;
        ctx.fillStyle = anim.color;
        ctx.fillRect(cx - sz / 2, cy - sz / 2, sz, sz);
      }
    }

    // Color sparkles
    if (sparkles.length > 0) {
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        const alpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        const sz = sp.size / scale;
        ctx.fillRect(sp.wx - sz / 2, sp.wy - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
    ctx.restore();
  }

  function drawPixelPuzzle(ctx, cell, stageW, stageH) {
    const palMap = new Map(puzzle.palette.map((p) => [p.id, p.hex]));
    const screenCell = scale * cell;
    const showGridLines = screenCell > 5;
    const showNums = screenCell > 10.5;

    // Viewport culling so 48x48+ grids stay silky smooth
    const minX = Math.max(0, Math.floor(-offsetX / (scale * cell)));
    const maxX = Math.min(puzzle.width - 1, Math.ceil((stageW - offsetX) / (scale * cell)));
    const minY = Math.max(0, Math.floor(-offsetY / (scale * cell)));
    const maxY = Math.min(puzzle.height - 1, Math.ceil((stageH - offsetY) / (scale * cell)));

    ctx.font = `700 ${Math.round(cell * 0.44)}px Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * puzzle.width + x;
        const cid = puzzle.pixelTargets[idx];
        const px = x * cell;
        const py = y * cell;

        if (cid === 0) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#f1f5f9' : '#e9eef5';
          ctx.fillRect(px, py, cell + 0.3 / scale, cell + 0.3 / scale);
        } else if (puzzle.pixelFilled[idx]) {
          ctx.fillStyle = palMap.get(cid) || '#cccccc';
          // Slight 0.4px bleed when filled prevents hairline seams between colored pixels
          ctx.fillRect(px, py, cell + 0.4 / scale, cell + 0.4 / scale);
        } else {
          const isMatch = settings.highlightActive && cid === activeColorId;
          ctx.fillStyle = isMatch ? '#dde2ff' : '#ffffff';
          ctx.fillRect(px, py, cell, cell);

          if (showNums) {
            ctx.fillStyle = isMatch ? '#3730a3' : '#475467';
            ctx.fillText(String(cid), px + cell / 2, py + cell / 2);
          }
        }
      }
    }

    if (showGridLines) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.lineWidth = Math.max(0.6, 1 / scale);
      ctx.beginPath();
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (puzzle.pixelTargets[y * puzzle.width + x] === 0) continue;
          const px = x * cell;
          const py = y * cell;
          // Draw cell edges for numbered subject cells only
          ctx.moveTo(px, py);
          ctx.lineTo(px + cell, py);
          ctx.lineTo(px + cell, py + cell);
          ctx.lineTo(px, py + cell);
          ctx.closePath();
        }
      }
      ctx.stroke();
    }
  }

  function drawRegionPuzzle(ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(baseCanvas, 0, 0);

    const w = puzzle.width;
    const h = puzzle.height;
    ctx.strokeStyle = 'rgba(30, 36, 48, 0.45)';
    ctx.lineWidth = Math.max(0.55, 1.1 / scale);
    ctx.beginPath();
    for (let y = 0; y < h; y++) {
      const rowOff = y * w;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x;
        const rId = puzzle.regionMap[idx];
        if (x + 1 < w && puzzle.regionMap[idx + 1] !== rId) {
          ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + 1);
        }
        if (y + 1 < h && puzzle.regionMap[idx + w] !== rId) {
          ctx.moveTo(x, y + 1); ctx.lineTo(x + 1, y + 1);
        }
      }
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < puzzle.regions.length; i++) {
      if (puzzle.coloredRegions[i]) continue;
      const reg = puzzle.regions[i];
      const screenRadius = reg.radius * scale;
      if (screenRadius < 5.5) continue;
      const screenFont = Math.max(8, Math.min(18, screenRadius * 1.15));
      ctx.font = `700 ${screenFont / scale}px Inter, sans-serif`;
      ctx.fillStyle = settings.highlightActive && reg.colorId === activeColorId ? '#3b3cc9' : '#344054';
      ctx.fillText(String(reg.colorId), reg.labelX + 0.5, reg.labelY + 0.5);
    }
  }

  function screenToImage(clientX, clientY) {
    const rect = el.canvas().getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - offsetX) / scale,
      y: (sy - offsetY) / scale,
    };
  }

  function paintLine(fromClient, toClient) {
    const dist = Math.hypot(toClient.x - fromClient.x, toClient.y - fromClient.y);
    const { cell } = getLogicalSize();
    const stepPx = Math.max(2, Math.min(8, scale * cell * 0.35));
    const steps = Math.max(1, Math.ceil(dist / stepPx));
    let anyColored = 0;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = fromClient.x + (toClient.x - fromClient.x) * t;
      const cy = fromClient.y + (toClient.y - fromClient.y) * t;
      if (colorSinglePoint(cx, cy, true)) anyColored++;
    }
    if (anyColored > 0) onSuccessfulColor(anyColored);
  }

  function spawnPixelPop(idx, gx, gy, colorId, sparkCount = 4) {
    const { cell } = getLogicalSize();
    const palEntry = puzzle.palette.find((p) => p.id === colorId);
    const hex = palEntry ? palEntry.hex : '#5b5ce6';
    popAnimations.set(idx, { gx, gy, start: performance.now(), color: hex });

    const wx = (gx + 0.5) * cell;
    const wy = (gy + 0.5) * cell;
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (24 + Math.random() * 55) / Math.max(0.7, scale);
      sparkles.push({
        wx,
        wy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: hex,
        size: 3 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }
  }

  function colorSinglePoint(clientX, clientY, isDrag = false) {
    if (!puzzle) return false;
    const pt = screenToImage(clientX, clientY);
    const { cell } = getLogicalSize();

    if (puzzle.mode === 'pixel') {
      const gx = Math.floor(pt.x / cell);
      const gy = Math.floor(pt.y / cell);
      if (gx < 0 || gy < 0 || gx >= puzzle.width || gy >= puzzle.height) return false;
      const idx = gy * puzzle.width + gx;
      const target = puzzle.pixelTargets[idx];
      if (!target || puzzle.pixelFilled[idx]) return false;

      if (target === activeColorId) {
        puzzle.pixelFilled[idx] = true;
        puzzle.colorHistory.push(idx);
        spawnPixelPop(idx, gx, gy, target, 4);
        return true;
      } else if (!isDrag) {
        SoundFX.wrong();
      }
      return false;
    }

    const ix = Math.floor(pt.x);
    const iy = Math.floor(pt.y);
    if (ix < 0 || iy < 0 || ix >= puzzle.width || iy >= puzzle.height) return false;
    const rId = puzzle.regionMap[iy * puzzle.width + ix];
    if (puzzle.coloredRegions[rId]) return false;

    const reg = puzzle.regions[rId];
    if (reg.colorId === activeColorId) {
      puzzle.coloredRegions[rId] = true;
      puzzle.colorHistory.push(rId);
      return true;
    } else if (!isDrag) {
      SoundFX.wrong();
    }
    return false;
  }

  function detonateBombAt(clientX, clientY) {
    if (!puzzle) return false;
    const pt = screenToImage(clientX, clientY);
    const { cell } = getLogicalSize();
    let count = 0;
    let wx = pt.x;
    let wy = pt.y;

    if (puzzle.mode === 'pixel') {
      const gx = Math.floor(pt.x / cell);
      const gy = Math.floor(pt.y / cell);
      if (gx < 0 || gy < 0 || gx >= puzzle.width || gy >= puzzle.height) return false;
      wx = (gx + 0.5) * cell;
      wy = (gy + 0.5) * cell;

      const r = 3.5;
      for (let dy = -3; dy <= 3; dy++) {
        const ny = gy + dy;
        if (ny < 0 || ny >= puzzle.height) continue;
        for (let dx = -3; dx <= 3; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= puzzle.width) continue;
          if (dx * dx + dy * dy > r * r) continue;
          const idx = ny * puzzle.width + nx;
          if (puzzle.pixelTargets[idx] > 0 && !puzzle.pixelFilled[idx]) {
            puzzle.pixelFilled[idx] = true;
            puzzle.colorHistory.push(idx);
            spawnPixelPop(idx, nx, ny, puzzle.pixelTargets[idx], 2);
            count++;
          }
        }
      }
    } else {
      const ix = Math.floor(pt.x);
      const iy = Math.floor(pt.y);
      if (ix < 0 || iy < 0 || ix >= puzzle.width || iy >= puzzle.height) return false;
      const hitSet = new Set();
      for (let dy = -14; dy <= 14; dy += 2) {
        const ny = iy + dy;
        if (ny < 0 || ny >= puzzle.height) continue;
        for (let dx = -14; dx <= 14; dx += 2) {
          const nx = ix + dx;
          if (nx < 0 || nx >= puzzle.width || dx * dx + dy * dy > 196) continue;
          const rId = puzzle.regionMap[ny * puzzle.width + nx];
          if (!puzzle.coloredRegions[rId]) hitSet.add(rId);
        }
      }
      hitSet.forEach((rId) => {
        puzzle.coloredRegions[rId] = true;
        puzzle.colorHistory.push(rId);
        count++;
      });
    }

    if (count === 0) return false;

    const used = Storage.useBomb();
    if (!used.ok) return false;
    if (used.newlyUnlocked?.length && onBadgesCallback) {
      onBadgesCallback(used.newlyUnlocked);
    }
    bombArmed = false;
    blastEffect = { wx, wy, start: performance.now(), dur: 420 };
    SoundFX.bombBlast();
    onSuccessfulColor(count, true);
    updateBombUI();
    return true;
  }

  function onSuccessfulColor(delta, silentPop = false) {
    hintTarget = null;
    if (!silentPop) SoundFX.pop();
    const res = Storage.recordActivity({ regionsDelta: delta });
    if (res.newlyUnlocked?.length && onBadgesCallback) {
      onBadgesCallback(res.newlyUnlocked);
    }
    updateBombUI();
    refreshBaseCanvas();

    const counts = getColorCounts();
    const activeStat = counts.get(activeColorId);
    if (activeStat && activeStat.remaining === 0) {
      SoundFX.colorDone();
      // Extra celebration sparkles around the canvas center or last pop
      const lastPop = Array.from(popAnimations.values()).pop();
      if (lastPop) {
        const { cell } = getLogicalSize();
        const wx = (lastPop.gx + 0.5) * cell;
        const wy = (lastPop.gy + 0.5) * cell;
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2;
          const spd = (55 + Math.random() * 65) / Math.max(0.7, scale);
          sparkles.push({
            wx,
            wy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: lastPop.color,
            size: 4 + Math.random() * 4,
            life: 0,
            maxLife: 0.55,
          });
        }
      }
      if (settings.autoNext) {
        const next = puzzle.palette.find((p) => (counts.get(p.id)?.remaining || 0) > 0);
        if (next) {
          activeColorId = next.id;
          refreshBaseCanvas();
        }
      }
    }

    renderPalette();
    updateProgressUI();
    draw();
    scheduleSave();
  }

  function onPointerDown(e) {
    SoundFX.ensureAmbientUnlocked();
    try {
      el.canvas().setPointerCapture(e.pointerId);
    } catch {}

    // Prevent stale mouse pointer entries from triggering 2-finger pan
    if (e.pointerType === 'mouse') {
      for (const [pid, info] of pointers.entries()) {
        if (info.type === 'mouse') pointers.delete(pid);
      }
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

    if (pointers.size >= 2) {
      isPainting = false;
      isPanning = true;
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      lastPanX = (pts[0].x + pts[1].x) / 2;
      lastPanY = (pts[0].y + pts[1].y) / 2;
      return;
    }

    if (panMode || e.button === 1 || e.button === 2) {
      isPanning = true;
      lastPanX = e.clientX;
      lastPanY = e.clientY;
      return;
    }

    if (bombArmed && e.button === 0) {
      detonateBombAt(e.clientX, e.clientY);
      return;
    }

    isPainting = true;
    lastPaintClient = { x: e.clientX, y: e.clientY };
    if (colorSinglePoint(e.clientX, e.clientY, false)) {
      onSuccessfulColor(1);
    }
  }

  function onPointerMove(e) {
    // Hover-to-color: moving the mouse over matching pixels paints automatically without holding click
    if (
      e.pointerType === 'mouse' &&
      settings.toolMode === 'hover' &&
      !panMode &&
      !bombArmed &&
      !isPanning &&
      pointers.size === 0
    ) {
      const curr = { x: e.clientX, y: e.clientY };
      paintLine(lastHoverClient || curr, curr);
      lastHoverClient = curr;
      return;
    }

    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });

    if (pointers.size >= 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      offsetX += midX - lastPanX;
      offsetY += midY - lastPanY;
      if (lastPinchDist > 0) {
        const rect = el.canvas().getBoundingClientRect();
        zoomBy(dist / lastPinchDist, midX - rect.left, midY - rect.top);
      }
      lastPinchDist = dist;
      lastPanX = midX;
      lastPanY = midY;
      draw();
      return;
    }

    if (isPanning) {
      offsetX += e.clientX - lastPanX;
      offsetY += e.clientY - lastPanY;
      lastPanX = e.clientX;
      lastPanY = e.clientY;
      draw();
      return;
    }

    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      isPainting = false;
      lastPaintClient = null;
      return;
    }

    if (isPainting && settings.toolMode !== 'tap') {
      const curr = { x: e.clientX, y: e.clientY };
      paintLine(lastPaintClient || curr, curr);
      lastPaintClient = curr;
    }
  }

  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = 0;
    if (pointers.size === 0) {
      isPainting = false;
      isPanning = false;
      lastPaintClient = null;
    }
  }

  function onWheel(e) {
    e.preventDefault();
    const rect = el.canvas().getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
  }

  function triggerHint() {
    if (!puzzle) return;
    let targetPt = null;

    if (puzzle.mode === 'pixel') {
      for (let i = 0; i < puzzle.pixelTargets.length; i++) {
        if (puzzle.pixelTargets[i] === activeColorId && !puzzle.pixelFilled[i]) {
          targetPt = { x: i % puzzle.width, y: Math.floor(i / puzzle.width) };
          break;
        }
      }
    } else {
      for (let i = 0; i < puzzle.regions.length; i++) {
        const reg = puzzle.regions[i];
        if (reg.colorId === activeColorId && !puzzle.coloredRegions[i]) {
          targetPt = { x: reg.labelX, y: reg.labelY };
          break;
        }
      }
    }

    if (!targetPt) return;

    const stage = el.stage().getBoundingClientRect();
    const { cell } = getLogicalSize();
    const wx = puzzle.mode === 'pixel' ? (targetPt.x + 0.5) * cell : targetPt.x;
    const wy = puzzle.mode === 'pixel' ? (targetPt.y + 0.5) * cell : targetPt.y;

    const minHintScale = puzzle.mode === 'pixel' ? 1.1 : 3.2;
    if (scale < minHintScale) scale = minHintScale;
    offsetX = stage.width / 2 - wx * scale;
    offsetY = stage.height / 2 - wy * scale;
    hintTarget = { x: targetPt.x, y: targetPt.y, until: performance.now() + 2600 };
    draw();
  }

  function renderRawArtworkCanvas(outSize = 720) {
    const out = document.createElement('canvas');
    const scaleOut = outSize / Math.max(puzzle.width, puzzle.height);
    out.width = Math.round(puzzle.width * scaleOut);
    out.height = Math.round(puzzle.height * scaleOut);
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);

    if (puzzle.mode === 'pixel') {
      const palMap = new Map(puzzle.palette.map((p) => [p.id, p.hex]));
      const cw = out.width / puzzle.width;
      const ch = out.height / puzzle.height;
      for (let y = 0; y < puzzle.height; y++) {
        for (let x = 0; x < puzzle.width; x++) {
          const i = y * puzzle.width + x;
          if (puzzle.pixelFilled[i]) {
            ctx.fillStyle = palMap.get(puzzle.pixelTargets[i]) || '#fff';
            ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
          }
        }
      }
    } else {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(baseCanvas, 0, 0, out.width, out.height);
    }
    return out;
  }

  function renderFramedArtwork(targetCanvas, frameStyle, size = 1024) {
    const art = renderRawArtworkCanvas(size);
    const aw = art.width;
    const ah = art.height;
    const base = Math.max(aw, ah);

    if (frameStyle === 'polaroid') {
      const pad = Math.round(base * 0.075);
      const bottomPad = Math.round(base * 0.2);
      const outW = aw + pad * 2;
      const outH = ah + pad + bottomPad;
      targetCanvas.width = outW;
      targetCanvas.height = outH;
      const ctx = targetCanvas.getContext('2d');
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, outW, outH);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(pad - 2, pad - 2, aw + 4, ah + 4);
      ctx.drawImage(art, pad, pad, aw, ah);
      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.round(base * 0.042)}px "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(puzzle.title, outW / 2, outH - bottomPad * 0.5);
    } else if (frameStyle === 'arcade') {
      const padX = Math.round(base * 0.11);
      const topPad = Math.round(base * 0.14);
      const botPad = Math.round(base * 0.1);
      const outW = aw + padX * 2;
      const outH = ah + topPad + botPad;
      targetCanvas.width = outW;
      targetCanvas.height = outH;
      const ctx = targetCanvas.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outW, outH);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = Math.max(4, Math.round(base * 0.014));
      ctx.strokeRect(base * 0.025, base * 0.025, outW - base * 0.05, outH - base * 0.05);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = Math.max(2, Math.round(base * 0.006));
      ctx.strokeRect(base * 0.048, base * 0.048, outW - base * 0.096, outH - base * 0.096);
      ctx.fillStyle = '#38bdf8';
      ctx.font = `800 ${Math.round(base * 0.03)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ CHILLPIX ARCADE ★', outW / 2, topPad * 0.58);
      ctx.drawImage(art, padX, topPad, aw, ah);
    } else if (frameStyle === 'gold') {
      const pad = Math.round(base * 0.13);
      const botExtra = Math.round(base * 0.04);
      const outW = aw + pad * 2;
      const outH = ah + pad * 2 + botExtra;
      targetCanvas.width = outW;
      targetCanvas.height = outH;
      const ctx = targetCanvas.getContext('2d');
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, outW, outH);
      const g1 = ctx.createLinearGradient(0, 0, outW, outH);
      g1.addColorStop(0, '#f59e0b');
      g1.addColorStop(0.5, '#fef08a');
      g1.addColorStop(1, '#b45309');
      ctx.fillStyle = g1;
      const m1 = Math.round(base * 0.035);
      const m2 = Math.round(base * 0.07);
      const m3 = Math.round(base * 0.09);
      ctx.fillRect(m1, m1, outW - m1 * 2, outH - m1 * 2);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(m2, m2, outW - m2 * 2, outH - m2 * 2);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(m3, m3, outW - m3 * 2, outH - m3 * 2);
      ctx.drawImage(art, pad, pad, aw, ah);

      const plaqueW = Math.min(outW * 0.55, Math.round(base * 0.34));
      const plaqueH = Math.round(base * 0.042);
      const plaqueY = outH - m3 - plaqueH * 0.45;
      ctx.fillStyle = '#d97706';
      ctx.fillRect((outW - plaqueW) / 2, plaqueY, plaqueW, plaqueH);
      ctx.fillStyle = '#1c1917';
      ctx.font = `700 ${Math.round(base * 0.022)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(puzzle.title.slice(0, 22), outW / 2, plaqueY + plaqueH / 2);
    } else {
      targetCanvas.width = aw;
      targetCanvas.height = ah;
      const ctx = targetCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, aw, ah);
      ctx.drawImage(art, 0, 0, aw, ah);
    }
  }

  function renderExportPreview() {
    if (!puzzle) return;
    const prev = document.getElementById('export-preview-canvas');
    if (prev) renderFramedArtwork(prev, selectedFrame, 420);
  }

  function openExportModal() {
    if (!puzzle) return;
    renderExportPreview();
    document.getElementById('export-modal')?.classList.remove('hidden');
  }

  function downloadFramedArtwork() {
    if (!puzzle) return;
    const out = document.createElement('canvas');
    renderFramedArtwork(out, selectedFrame, 1024);
    const link = document.createElement('a');
    const suffix = selectedFrame === 'none' ? '' : `-${selectedFrame}`;
    link.download = `${puzzle.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${suffix}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
    document.getElementById('export-modal')?.classList.add('hidden');
  }

  function launchConfetti() {
    const c = el.confetti();
    const ctx = c.getContext('2d');
    const pieces = Array.from({ length: 90 }, () => ({
      x: Math.random() * c.width,
      y: -20 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 6,
      vy: 3 + Math.random() * 6,
      size: 6 + Math.random() * 8,
      color: ['#5b5ce6', '#ff6b4a', '#16a34a', '#facc15', '#38bdf8'][Math.floor(Math.random() * 5)],
      rot: Math.random() * Math.PI,
    }));

    let ticks = 0;
    function step() {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += 0.1;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      ticks++;
      if (ticks < 130) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, c.width, c.height);
    }
    requestAnimationFrame(step);
  }

  function onKeyDown(e) {
    if (!puzzle || el.root().classList.contains('hidden')) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'm', 'n'].includes(k)) {
      e.preventDefault();
      if ((k === 'm' || k === 'n') && !e.repeat) {
        zoomBy(k === 'm' ? 1.15 : 0.87);
      }
      heldKeys.add(k);
    } else if (k === 'Shift') {
      heldKeys.add('Shift');
    } else if (k === '=' || k === '+') {
      e.preventDefault();
      zoomBy(1.2);
    } else if (k === '-' || k === '_') {
      e.preventDefault();
      zoomBy(0.84);
    } else if (k === 'f') {
      e.preventDefault();
      toggleBombArmed();
    } else if (k === '0') {
      e.preventDefault();
      fitToStage();
    } else if (k === 'Escape') {
      const em = document.getElementById('export-modal');
      const rm = document.getElementById('replay-modal');
      const tm = document.getElementById('tutorial-modal');
      if (em && !em.classList.contains('hidden')) {
        em.classList.add('hidden');
      } else if (rm && !rm.classList.contains('hidden')) {
        closeTimeLapse();
      } else if (tm && !tm.classList.contains('hidden')) {
        tm.classList.add('hidden');
        localStorage.setItem('chromanum_seen_tutorial_v1', '1');
      } else {
        close();
      }
    }
  }

  function onKeyUp(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    heldKeys.delete(k);
  }

  function startLoop() {
    stopLoop();
    lastFrameTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      if (puzzle && settings.speedrunTimer && !puzzle.completed && !bossPaused) {
        const replayModal = document.getElementById('replay-modal');
        const replayOpen = replayModal && !replayModal.classList.contains('hidden');
        if (!replayOpen) {
          puzzle.elapsedMs = (puzzle.elapsedMs || 0) + dt * 1000;
          updateTimerUI();
        }
      }

      let vx = 0;
      let vy = 0;
      if (heldKeys.has('ArrowLeft') || heldKeys.has('a')) vx += 1;
      if (heldKeys.has('ArrowRight') || heldKeys.has('d')) vx -= 1;
      if (heldKeys.has('ArrowUp') || heldKeys.has('w')) vy += 1;
      if (heldKeys.has('ArrowDown') || heldKeys.has('s')) vy -= 1;

      let moved = false;
      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        const speed = heldKeys.has('Shift') ? 820 : 480;
        offsetX += (vx / len) * speed * dt;
        offsetY += (vy / len) * speed * dt;
        moved = true;

        const activePt =
          isPainting && settings.toolMode !== 'tap'
            ? lastPaintClient
            : settings.toolMode === 'hover' && !panMode
            ? lastHoverClient
            : null;
        if (activePt) {
          if (colorSinglePoint(activePt.x, activePt.y, true)) {
            onSuccessfulColor(1);
          }
        }
      }

      if (heldKeys.has('m')) {
        zoomBy(Math.pow(2.4, dt));
        moved = true;
      }
      if (heldKeys.has('n')) {
        zoomBy(Math.pow(1 / 2.4, dt));
        moved = true;
      }

      if (sparkles.length > 0) {
        for (let i = sparkles.length - 1; i >= 0; i--) {
          const sp = sparkles[i];
          sp.wx += sp.vx * dt;
          sp.wy += sp.vy * dt;
          sp.life += dt;
          if (sp.life >= sp.maxLife) sparkles.splice(i, 1);
        }
        moved = true;
      }

      if (hintTarget || moved || blastEffect || popAnimations.size > 0 || sparkles.length > 0) draw();
      animFrame = requestAnimationFrame(tick);
    };
    animFrame = requestAnimationFrame(tick);
  }

  function stopLoop() {
    heldKeys.clear();
    if (animFrame) {
      cancelAnimationFrame(animFrame);
      animFrame = null;
    }
  }

  // ---------------- 5-SECOND TIME-LAPSE REPLAY ----------------
  function getReplaySteps(pz) {
    if (Array.isArray(pz.colorHistory) && pz.colorHistory.length > 0) {
      return pz.colorHistory;
    }
    // Fallback for puzzles colored before history tracking existed
    const steps = [];
    if (pz.mode === 'pixel') {
      for (let i = 0; i < pz.pixelFilled.length; i++) {
        if (pz.pixelFilled[i] && pz.pixelTargets[i] > 0) steps.push(i);
      }
    } else {
      for (let i = 0; i < pz.coloredRegions.length; i++) {
        if (pz.coloredRegions[i]) steps.push(i);
      }
    }
    return steps;
  }

  function openTimeLapse(targetPuzzle) {
    const steps = getReplaySteps(targetPuzzle);
    if (steps.length === 0) {
      alert('Color at least a few pixels first to watch a time-lapse!');
      return;
    }
    replayActivePuzzle = targetPuzzle;
    document.getElementById('replay-title').textContent = `${targetPuzzle.title} — 5s Replay`;
    document.getElementById('replay-modal').classList.remove('hidden');
    startTimeLapseAnimation(targetPuzzle, false);
  }

  function closeTimeLapse() {
    if (replayRaf) {
      cancelAnimationFrame(replayRaf);
      replayRaf = null;
    }
    if (replayRecorder && replayRecorder.state === 'recording') {
      try { replayRecorder.stop(); } catch {}
    }
    replayRecorder = null;
    document.getElementById('replay-modal')?.classList.add('hidden');
  }

  function startTimeLapseAnimation(pz, recordVideo) {
    if (replayRaf) {
      cancelAnimationFrame(replayRaf);
      replayRaf = null;
    }

    const canvas = document.getElementById('replay-canvas');
    const maxDim = 420;
    const sc = Math.min(maxDim / pz.width, maxDim / pz.height);
    canvas.width = Math.max(160, Math.round(pz.width * sc));
    canvas.height = Math.max(160, Math.round(pz.height * sc));
    const ctx = canvas.getContext('2d');
    const fillEl = document.getElementById('replay-progress-fill');
    const timeEl = document.getElementById('replay-time-text');
    const exportBtn = document.getElementById('btn-replay-video');

    const steps = getReplaySteps(pz);
    const DURATION_MS = 5000;
    const palMap = new Map(pz.palette.map((p) => [p.id, p.hex]));

    // Clear canvas to crisp paper white + subtle empty grid
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cw = canvas.width / pz.width;
    const ch = canvas.height / pz.height;

    if (pz.mode === 'pixel') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < pz.width; x++) {
        ctx.moveTo(x * cw, 0); ctx.lineTo(x * cw, canvas.height);
      }
      for (let y = 1; y < pz.height; y++) {
        ctx.moveTo(0, y * ch); ctx.lineTo(canvas.width, y * ch);
      }
      ctx.stroke();
    }

    let chunks = [];
    if (recordVideo) {
      if (typeof canvas.captureStream === 'function' && typeof MediaRecorder !== 'undefined') {
        try {
          const stream = canvas.captureStream(30);
          replayRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
          replayRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) chunks.push(e.data);
          };
          replayRecorder.onstop = () => {
            exportBtn.disabled = false;
            exportBtn.textContent = '📹 Save Video';
            if (chunks.length > 0) {
              const blob = new Blob(chunks, { type: 'video/webm' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${pz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-timelapse.webm`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
          };
          exportBtn.disabled = true;
          exportBtn.textContent = '⏺ Recording 5s...';
          replayRecorder.start();
        } catch {
          alert('Video recording is not supported in this browser.');
        }
      } else {
        alert('Video recording is not supported in this browser.');
      }
    }

    let drawnCount = 0;
    const startTs = performance.now();

    function frame(now) {
      const elapsed = Math.min(DURATION_MS, now - startTs);
      const frac = elapsed / DURATION_MS;
      const targetCount = Math.min(steps.length, Math.floor(frac * steps.length));

      if (pz.mode === 'pixel') {
        for (let k = drawnCount; k < targetCount; k++) {
          const idx = steps[k];
          const cid = pz.pixelTargets[idx];
          if (!cid) continue;
          const x = idx % pz.width;
          const y = (idx - x) / pz.width;
          ctx.fillStyle = palMap.get(cid) || '#cccccc';
          ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
        }
      } else {
        // Legacy region mode fallback
        for (let k = drawnCount; k < targetCount; k++) {
          const rId = steps[k];
          const col = palMap.get(pz.regions[rId]?.colorId) || '#cccccc';
          ctx.fillStyle = col;
          for (let i = 0; i < pz.regionMap.length; i++) {
            if (pz.regionMap[i] === rId) {
              const x = i % pz.width;
              const y = (i - x) / pz.width;
              ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
            }
          }
        }
      }

      drawnCount = targetCount;
      fillEl.style.width = `${Math.round(frac * 100)}%`;
      timeEl.textContent = `${(elapsed / 1000).toFixed(1)}s / 5.0s`;

      if (elapsed < DURATION_MS) {
        replayRaf = requestAnimationFrame(frame);
      } else {
        fillEl.style.width = '100%';
        timeEl.textContent = '5.0s / 5.0s';
        replayRaf = null;
        if (replayRecorder && replayRecorder.state === 'recording') {
          setTimeout(() => {
            if (replayRecorder && replayRecorder.state === 'recording') replayRecorder.stop();
          }, 150);
        }
      }
    }

    replayRaf = requestAnimationFrame(frame);
  }

  return { init, open, close, openTimeLapse, formatTimeMs, setPaused };
})();

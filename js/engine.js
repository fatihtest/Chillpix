// Image -> Pixel Color-by-Number Puzzle Engine

const PuzzleEngine = (() => {
  const PIXEL_PRESETS = {
    simple: { gridDim: 40, colors: 14 },
    medium: { gridDim: 64, colors: 20 },
    detailed: { gridDim: 96, colors: 28 },
  };

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function getContrastColor(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.62 ? '#181a20' : '#ffffff';
  }

  function applyContrast(data, contrastPct) {
    if (!contrastPct) return data;
    const factor = 1 + contrastPct / 100;
    const out = new Uint8ClampedArray(data.length);
    for (let i = 0; i < data.length; i += 4) {
      out[i] = Math.max(0, Math.min(255, (data[i] - 128) * factor + 128));
      out[i + 1] = Math.max(0, Math.min(255, (data[i + 1] - 128) * factor + 128));
      out[i + 2] = Math.max(0, Math.min(255, (data[i + 2] - 128) * factor + 128));
      out[i + 3] = data[i + 3];
    }
    return out;
  }

  // K-Means quantization on grid pixels
  function quantizeKMeans(pixels, w, h, k, iterations = 10) {
    const total = w * h;
    const step = Math.max(1, Math.floor(total / 2500));
    const samples = [];
    for (let i = 0; i < total; i += step) {
      const p = i * 4;
      samples.push([pixels[p], pixels[p + 1], pixels[p + 2]]);
    }

    const centroids = [samples[Math.floor(samples.length / 2)].slice()];
    while (centroids.length < k && centroids.length < samples.length) {
      let bestIdx = 0;
      let bestDist = -1;
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        let minD = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const cent = centroids[c];
          const d =
            (s[0] - cent[0]) ** 2 +
            (s[1] - cent[1]) ** 2 +
            (s[2] - cent[2]) ** 2;
          if (d < minD) minD = d;
        }
        if (minD > bestDist) {
          bestDist = minD;
          bestIdx = i;
        }
      }
      centroids.push(samples[bestIdx].slice());
    }

    const actualK = centroids.length;
    for (let it = 0; it < iterations; it++) {
      const sums = Array.from({ length: actualK }, () => [0, 0, 0, 0]);
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        let bestC = 0;
        let bestD = Infinity;
        for (let c = 0; c < actualK; c++) {
          const cent = centroids[c];
          const d =
            (s[0] - cent[0]) ** 2 +
            (s[1] - cent[1]) ** 2 +
            (s[2] - cent[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        sums[bestC][0] += s[0];
        sums[bestC][1] += s[1];
        sums[bestC][2] += s[2];
        sums[bestC][3] += 1;
      }
      for (let c = 0; c < actualK; c++) {
        if (sums[c][3] > 0) {
          centroids[c][0] = Math.round(sums[c][0] / sums[c][3]);
          centroids[c][1] = Math.round(sums[c][1] / sums[c][3]);
          centroids[c][2] = Math.round(sums[c][2] / sums[c][3]);
        }
      }
    }

    const colorMap = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const r = pixels[p], g = pixels[p + 1], b = pixels[p + 2];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const cent = centroids[c];
        const d = (r - cent[0]) ** 2 + (g - cent[1]) ** 2 + (b - cent[2]) ** 2;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      colorMap[i] = bestC;
    }

    return { centroids, colorMap };
  }

  // Generate thumbnail DataURL from a pixel puzzle
  function renderThumbnail(puzzle, size = 240) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const tmp = document.createElement('canvas');
    tmp.width = puzzle.width;
    tmp.height = puzzle.height;
    const tCtx = tmp.getContext('2d');
    const imgData = tCtx.createImageData(puzzle.width, puzzle.height);
    const d = imgData.data;

    const palMap = new Map(puzzle.palette.map((p) => [p.id, p.rgb]));
    for (let i = 0; i < puzzle.pixelTargets.length; i++) {
      const cid = puzzle.pixelTargets[i];
      const off = i * 4;
      if (cid === 0) {
        d[off] = 248; d[off + 1] = 249; d[off + 2] = 252; d[off + 3] = 255;
      } else if (puzzle.pixelFilled[i]) {
        const rgb = palMap.get(cid) || [200, 200, 200];
        d[off] = rgb[0]; d[off + 1] = rgb[1]; d[off + 2] = rgb[2]; d[off + 3] = 255;
      } else {
        // Light blueprint tint so uncolored thumbnails still look like crisp grid art
        const rgb = palMap.get(cid) || [220, 224, 232];
        d[off] = Math.round(255 * 0.8 + rgb[0] * 0.2);
        d[off + 1] = Math.round(255 * 0.8 + rgb[1] * 0.2);
        d[off + 2] = Math.round(255 * 0.8 + rgb[2] * 0.2);
        d[off + 3] = 255;
      }
    }

    tCtx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const scale = Math.min(size / puzzle.width, size / puzzle.height);
    const dw = puzzle.width * scale;
    const dh = puzzle.height * scale;
    ctx.drawImage(tmp, (size - dw) / 2, (size - dh) / 2, dw, dh);
    return c.toDataURL('image/png');
  }

  // Render full colored pixel preview onto a display canvas (used in Camera & AI previews)
  function renderPixelPreview(puzzle, targetCanvas) {
    const ctx = targetCanvas.getContext('2d');
    const cw = targetCanvas.width;
    const ch = targetCanvas.height;
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cw, ch);

    const palMap = new Map(puzzle.palette.map((p) => [p.id, p.hex]));
    const cellW = cw / puzzle.width;
    const cellH = ch / puzzle.height;

    for (let y = 0; y < puzzle.height; y++) {
      for (let x = 0; x < puzzle.width; x++) {
        const cid = puzzle.pixelTargets[y * puzzle.width + x];
        if (!cid) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#f1f5f9' : '#e2e8f0';
          ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
          continue;
        }
        ctx.fillStyle = palMap.get(cid) || '#ffffff';
        ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }

    // Crisp subtle pixel grid lines when cells are large enough
    if (cellW >= 4.5) {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < puzzle.width; x++) {
        const px = Math.round(x * cellW) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, ch);
      }
      for (let y = 1; y < puzzle.height; y++) {
        const py = Math.round(y * cellH) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(cw, py);
      }
      ctx.stroke();
    }
  }

  // Detect plain outer background touching the image borders via edge BFS
  function detectOuterBackgroundMask(pixels, colorMap, w, h) {
    const total = w * h;
    const borderCounts = new Map();
    let borderTotal = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x !== 0 && x !== w - 1 && y !== 0 && y !== h - 1) continue;
        const c = colorMap[y * w + x];
        borderCounts.set(c, (borderCounts.get(c) || 0) + 1);
        borderTotal++;
      }
    }

    // Pick dominant border color(s) appearing on >= 18% of perimeter (or at least the top 1)
    const sortedBorder = Array.from(borderCounts.entries()).sort((a, b) => b[1] - a[1]);
    if (sortedBorder.length === 0) return null;
    const bgColors = new Set([sortedBorder[0][0]]);
    for (let i = 1; i < sortedBorder.length; i++) {
      if (sortedBorder[i][1] >= borderTotal * 0.18) {
        bgColors.add(sortedBorder[i][0]);
      }
    }

    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x !== 0 && x !== w - 1 && y !== 0 && y !== h - 1) continue;
        const idx = y * w + x;
        if (bgColors.has(colorMap[idx]) && !bgMask[idx]) {
          bgMask[idx] = 1;
          queue[tail++] = idx;
        }
      }
    }

    while (head < tail) {
      const cur = queue[head++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const cp = cur * 4;
      const cr = pixels[cp];
      const cg = pixels[cp + 1];
      const cb = pixels[cp + 2];

      const tryPush = (nIdx) => {
        if (bgMask[nIdx]) return;
        const np = nIdx * 4;
        const stepDiff =
          Math.abs(pixels[np] - cr) +
          Math.abs(pixels[np + 1] - cg) +
          Math.abs(pixels[np + 2] - cb);
        if (bgColors.has(colorMap[nIdx]) && stepDiff < 95) {
          bgMask[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      };

      if (cx > 0) tryPush(cur - 1);
      if (cx + 1 < w) tryPush(cur + 1);
      if (cy > 0) tryPush(cur - w);
      if (cy + 1 < h) tryPush(cur + w);
    }

    // Safety guard: keep original if > 85% or < 2% would be removed
    if (tail < total * 0.02 || tail > total * 0.85) {
      return null;
    }
    return { bgMask, removedCount: tail };
  }

  // Pad a pixel grid with empty (0) margin cells if subject touches outer edges
  function padTouchEdges(pixelTargets, w, h) {
    let touchTop = false, touchBottom = false, touchLeft = false, touchRight = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (pixelTargets[y * w + x] === 0) continue;
        if (x === 0) touchLeft = true;
        if (x === w - 1) touchRight = true;
        if (y === 0) touchTop = true;
        if (y === h - 1) touchBottom = true;
      }
    }
    const padL = touchLeft ? 2 : 0;
    const padR = touchRight ? 2 : 0;
    const padT = touchTop ? 2 : 0;
    const padB = touchBottom ? 2 : 0;
    if (padL + padR + padT + padB === 0) return { pixelTargets, w, h };

    const nw = w + padL + padR;
    const nh = h + padT + padB;
    const out = new Array(nw * nh).fill(0);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        out[(y + padT) * nw + (x + padL)] = pixelTargets[y * w + x];
      }
    }
    return { pixelTargets: out, w: nw, h: nh };
  }

  // Convert ANY canvas/photo/drawing into a crisp square-pixel Color-by-Number puzzle
  function createPixelPuzzleFromCanvas(sourceCanvas, options = {}) {
    const {
      title = 'My Pixel Picture',
      source = 'camera',
      difficulty = 'medium',
      contrastPct = 15,
      skipBackground = false,
      autoFitSubject = true,
      _fitted = false,
      _hadBg = false,
      id = `px_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    } = options;

    const preset = PIXEL_PRESETS[difficulty] || PIXEL_PRESETS.medium;
    const ratio = sourceCanvas.width / sourceCanvas.height;
    let w, h;
    if (ratio >= 1) {
      w = preset.gridDim;
      h = Math.max(12, Math.round(preset.gridDim / ratio));
    } else {
      h = preset.gridDim;
      w = Math.max(12, Math.round(preset.gridDim * ratio));
    }

    const work = document.createElement('canvas');
    work.width = w;
    work.height = h;
    const ctx = work.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(sourceCanvas, 0, 0, w, h);

    let pixels = ctx.getImageData(0, 0, w, h).data;
    pixels = applyContrast(pixels, contrastPct);

    const { centroids, colorMap } = quantizeKMeans(pixels, w, h, preset.colors);

    let bgMask = null;
    if (skipBackground) {
      const bgRes = detectOuterBackgroundMask(pixels, colorMap, w, h);
      if (bgRes) {
        bgMask = bgRes.bgMask;
      }
    }

    // Auto-fit: if outer background is large or asymmetric, re-crop frame vertically/horizontally to fit the subject
    if (bgMask && autoFitSubject && !_fitted && typeof document !== 'undefined') {
      let minX = w, maxX = -1, minY = h, maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!bgMask[y * w + x]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX >= minX && maxY >= minY) {
        const subjW = maxX - minX + 1;
        const subjH = maxY - minY + 1;
        if (subjW >= 8 && subjH >= 8 && (subjW < w * 0.85 || subjH < h * 0.85)) {
          const padX = Math.max(1, Math.round(subjW * 0.08));
          const padY = Math.max(1, Math.round(subjH * 0.08));
          const cx0 = Math.max(0, minX - padX);
          const cy0 = Math.max(0, minY - padY);
          const cx1 = Math.min(w - 1, maxX + padX);
          const cy1 = Math.min(h - 1, maxY + padY);
          const sx = Math.floor((cx0 / w) * sourceCanvas.width);
          const sy = Math.floor((cy0 / h) * sourceCanvas.height);
          const sw = Math.max(1, Math.ceil(((cx1 - cx0 + 1) / w) * sourceCanvas.width));
          const sh = Math.max(1, Math.ceil(((cy1 - cy0 + 1) / h) * sourceCanvas.height));
          if (sw > 4 && sh > 4) {
            const cropped = document.createElement('canvas');
            cropped.width = sw;
            cropped.height = sh;
            cropped.getContext('2d').drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
            return createPixelPuzzleFromCanvas(cropped, {
              ...options,
              _fitted: true,
              _hadBg: true,
            });
          }
        }
      }
    }

    // Compact used colors (excluding skipped background) into numbered palette 1..K
    const used = new Set();
    for (let i = 0; i < w * h; i++) {
      if (bgMask && bgMask[i]) continue;
      used.add(colorMap[i]);
    }

    const palette = [];
    const rawToPal = new Map();
    let num = 1;
    for (let c = 0; c < centroids.length; c++) {
      if (!used.has(c)) continue;
      const [r, g, b] = centroids[c];
      rawToPal.set(c, num);
      palette.push({ id: num, rgb: [r, g, b], hex: rgbToHex(r, g, b) });
      num++;
    }

    let pixelTargets = new Array(w * h);
    for (let i = 0; i < w * h; i++) {
      pixelTargets[i] = bgMask && bgMask[i] ? 0 : rawToPal.get(colorMap[i]);
    }

    if (bgMask || _hadBg) {
      const padded = padTouchEdges(pixelTargets, w, h);
      pixelTargets = padded.pixelTargets;
      w = padded.w;
      h = padded.h;
    }

    let fillableCount = 0;
    for (let i = 0; i < pixelTargets.length; i++) {
      if (pixelTargets[i] > 0) fillableCount++;
    }

    const puzzle = {
      id,
      title,
      source,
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
    puzzle.thumbnail = renderThumbnail(puzzle);
    return puzzle;
  }

  // Build an exact Pixel Grid puzzle from a flat array of hex colors (null = empty)
  function createPixelPuzzle({ id, title, source = 'pixel', width, height, gridHex }) {
    const colorToId = new Map();
    const palette = [];
    const pixelTargets = new Array(width * height).fill(0);
    let fillableCount = 0;

    for (let i = 0; i < gridHex.length; i++) {
      const hex = gridHex[i];
      if (!hex) continue;
      const norm = hex.toLowerCase();
      let cId = colorToId.get(norm);
      if (!cId) {
        cId = palette.length + 1;
        colorToId.set(norm, cId);
        const r = parseInt(norm.slice(1, 3), 16);
        const g = parseInt(norm.slice(3, 5), 16);
        const b = parseInt(norm.slice(5, 7), 16);
        palette.push({ id: cId, hex: norm, rgb: [r, g, b] });
      }
      pixelTargets[i] = cId;
      fillableCount++;
    }

    const puzzle = {
      id: id || `px_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      source,
      mode: 'pixel',
      width,
      height,
      palette,
      pixelTargets,
      pixelFilled: new Array(width * height).fill(false),
      fillableCount,
      progress: 0,
      completed: false,
      updatedAt: Date.now(),
    };
    puzzle.thumbnail = renderThumbnail(puzzle);
    return puzzle;
  }

  return {
    PIXEL_PRESETS,
    getContrastColor,
    createPixelPuzzleFromCanvas,
    createPixelPuzzle,
    renderPixelPreview,
    renderThumbnail,
  };
})();

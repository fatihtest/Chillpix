// Custom App & Canvas Background Manager (Instant Crisp Flags + AI Wallpaper Generator)

const BackgroundManager = (() => {
  const BG_STORAGE_KEY = 'chromanum_custom_bg_v1';

  const FLAG_ALIASES = [
    { id: 'usa', label: '🇺🇸 USA Flag', keys: ['usa', 'us', 'america', 'american', 'united states'] },
    { id: 'turkey', label: '🇹🇷 Turkey Flag', keys: ['turkey', 'turkiye', 'türkiye', 'turkish'] },
    { id: 'japan', label: '🇯🇵 Japan Flag', keys: ['japan', 'japanese'] },
    { id: 'palestine', label: '🇵🇸 Palestine Flag', keys: ['palestine', 'palestinian'] },
    { id: 'uk', label: '🇬🇧 UK Flag', keys: ['uk', 'britain', 'british', 'united kingdom', 'england'] },
    { id: 'france', label: '🇫🇷 France Flag', keys: ['france', 'french'] },
    { id: 'germany', label: '🇩🇪 Germany Flag', keys: ['germany', 'german'] },
    { id: 'italy', label: '🇮🇹 Italy Flag', keys: ['italy', 'italian'] },
    { id: 'spain', label: '🇪🇸 Spain Flag', keys: ['spain', 'spanish'] },
    { id: 'brazil', label: '🇧🇷 Brazil Flag', keys: ['brazil', 'brazilian'] },
    { id: 'canada', label: '🇨🇦 Canada Flag', keys: ['canada', 'canadian'] },
    { id: 'mexico', label: '🇲🇽 Mexico Flag', keys: ['mexico', 'mexican'] },
    { id: 'ukraine', label: '🇺🇦 Ukraine Flag', keys: ['ukraine', 'ukrainian'] },
    { id: 'india', label: '🇮🇳 India Flag', keys: ['india', 'indian'] },
    { id: 'korea', label: '🇰🇷 South Korea Flag', keys: ['korea', 'south korea', 'korean'] },
    { id: 'saudi', label: '🇸🇦 Saudi Arabia Flag', keys: ['saudi', 'saudi arabia'] },
    { id: 'racing', label: '🏁 Checkered Flag', keys: ['racing', 'checkered', 'race', 'finish'] },
    { id: 'rainbow', label: '🏳️‍🌈 Rainbow Flag', keys: ['rainbow', 'pride'] },
  ];

  function matchInstantFlag(prompt) {
    const clean = prompt
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\b(the|of|flag|flags|background|wallpaper|banner|a|an)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return null;

    for (const flag of FLAG_ALIASES) {
      if (flag.keys.includes(clean)) return flag;
    }
    return null;
  }

  function matchInstantScene(prompt) {
    const clean = prompt.toLowerCase().trim();
    if (clean === 'starry night' || clean === 'starry sky' || clean === 'stars' || clean === 'galaxy') {
      return 'starry';
    }
    return null;
  }

  function drawStar(ctx, cx, cy, outerR, innerR, points = 5, rotOffset = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rotOffset + (i * Math.PI) / points;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function renderFlagDataUrl(flagId) {
    const w = 960;
    const h = 640;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    if (flagId === 'turkey') {
      ctx.fillStyle = '#E30A17';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(w * 0.36, h * 0.5, h * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E30A17';
      ctx.beginPath();
      ctx.arc(w * 0.415, h * 0.5, h * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      drawStar(ctx, w * 0.57, h * 0.5, h * 0.115, h * 0.046, 5, -Math.PI / 10);
    } else if (flagId === 'usa') {
      const stripeH = h / 13;
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#B22234' : '#FFFFFF';
        ctx.fillRect(0, i * stripeH, w, stripeH + 1);
      }
      const cw = w * 0.42;
      const ch = stripeH * 7;
      ctx.fillStyle = '#3C3B6E';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#FFFFFF';
      for (let r = 0; r < 9; r++) {
        const cols = r % 2 === 0 ? 6 : 5;
        const y = ((r + 1) / 10) * ch;
        for (let col = 0; col < cols; col++) {
          const x = ((col + (r % 2 === 0 ? 0.8 : 1.3)) / 6.6) * cw;
          drawStar(ctx, x, y, 11, 4.5);
        }
      }
    } else if (flagId === 'japan') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#BC002D';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (flagId === 'palestine') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#007A3D';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      ctx.fillStyle = '#CE1126';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.36, h / 2);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
    } else if (flagId === 'uk') {
      ctx.fillStyle = '#012169';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 105;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      ctx.strokeStyle = '#C8102E';
      ctx.lineWidth = 48;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.5 - 75, 0, 150, h);
      ctx.fillRect(0, h * 0.5 - 75, w, 150);
      ctx.fillStyle = '#C8102E';
      ctx.fillRect(w * 0.5 - 45, 0, 90, h);
      ctx.fillRect(0, h * 0.5 - 45, w, 90);
    } else if (flagId === 'france') {
      ctx.fillStyle = '#002395'; ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ED2939'; ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
    } else if (flagId === 'germany') {
      ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#DD0000'; ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#FFCE00'; ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
    } else if (flagId === 'italy') {
      ctx.fillStyle = '#009246'; ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#CE2B37'; ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
    } else if (flagId === 'spain') {
      ctx.fillStyle = '#AA151B'; ctx.fillRect(0, 0, w, h * 0.25);
      ctx.fillStyle = '#F1BF00'; ctx.fillRect(0, h * 0.25, w, h * 0.5);
      ctx.fillStyle = '#AA151B'; ctx.fillRect(0, h * 0.75, w, h * 0.25);
    } else if (flagId === 'brazil') {
      ctx.fillStyle = '#009C3B';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFDF00';
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.14);
      ctx.lineTo(w * 0.86, h / 2);
      ctx.lineTo(w / 2, h * 0.86);
      ctx.lineTo(w * 0.14, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(w * 0.44, h * 0.72, h * 0.34, -1.95, -0.88);
      ctx.stroke();
    } else if (flagId === 'canada') {
      ctx.fillStyle = '#FF0000'; ctx.fillRect(0, 0, w * 0.25, h);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(w * 0.25, 0, w * 0.5, h);
      ctx.fillStyle = '#FF0000'; ctx.fillRect(w * 0.75, 0, w * 0.25, h);
      ctx.fillStyle = '#FF0000';
      drawStar(ctx, w * 0.5, h * 0.48, h * 0.22, h * 0.11, 7);
      ctx.fillRect(w * 0.485, h * 0.62, w * 0.03, h * 0.16);
    } else if (flagId === 'mexico') {
      ctx.fillStyle = '#006847'; ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#CE1126'; ctx.fillRect((w * 2) / 3, 0, w / 3 + 1, h);
      ctx.fillStyle = '#8B5A2B';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (flagId === 'ukraine') {
      ctx.fillStyle = '#0057B7'; ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#FFD700'; ctx.fillRect(0, h / 2, w, h / 2);
    } else if (flagId === 'india') {
      ctx.fillStyle = '#FF9933'; ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#138808'; ctx.fillRect(0, (h * 2) / 3, w, h / 3 + 1);
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (flagId === 'korea') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#CD2E3A';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.22, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047A0';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, h * 0.22, 0, Math.PI);
      ctx.fill();
    } else if (flagId === 'saudi') {
      ctx.fillStyle = '#006C35';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w * 0.26, h * 0.62, w * 0.48, 16);
      ctx.fillRect(w * 0.28, h * 0.34, w * 0.44, 18);
      ctx.fillRect(w * 0.34, h * 0.44, w * 0.32, 18);
    } else if (flagId === 'racing') {
      const sq = 80;
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          const even = (Math.floor(x / sq) + Math.floor(y / sq)) % 2 === 0;
          ctx.fillStyle = even ? '#111827' : '#FFFFFF';
          ctx.fillRect(x, y, sq, sq);
        }
      }
    } else if (flagId === 'rainbow') {
      const cols = ['#E40303', '#FF8C00', '#FFED00', '#008026', '#24408E', '#732982'];
      const sh = h / cols.length;
      cols.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * sh, w, sh + 1);
      });
    }

    // Subtle waving fabric sheen
    const grad = ctx.createLinearGradient(0, 0, w, h * 0.4);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(0.25, 'rgba(0,0,0,0.08)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.1)');
    grad.addColorStop(0.75, 'rgba(0,0,0,0.08)');
    grad.addColorStop(1, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    return c.toDataURL('image/jpeg', 0.9);
  }

  function renderStarryDataUrl() {
    const w = 960;
    const h = 640;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#090d1f');
    grad.addColorStop(0.5, '#191847');
    grad.addColorStop(1, '#2c1654');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 160; i++) {
      const x = ((i * 73) % 97) / 97 * w;
      const y = ((i * 137) % 89) / 89 * h;
      const r = (i % 3) + 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + (i % 5) * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.22, 42, 0, Math.PI * 2);
    ctx.fill();
    return c.toDataURL('image/jpeg', 0.9);
  }

  function getSavedBackground() {
    try {
      const raw = localStorage.getItem(BG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveBackground(bgObj) {
    if (!bgObj) {
      localStorage.removeItem(BG_STORAGE_KEY);
    } else {
      localStorage.setItem(BG_STORAGE_KEY, JSON.stringify(bgObj));
    }
  }

  function applyBackground(bgObj, opacityPct = 42) {
    const layer = document.getElementById('custom-bg-layer');
    const op = Math.max(0.1, Math.min(0.9, (opacityPct ?? 42) / 100));
    document.body.style.setProperty('--custom-bg-opacity', String(op));

    if (bgObj && bgObj.dataUrl) {
      document.body.dataset.hasBg = 'true';
      document.body.style.setProperty('--custom-bg-image', `url("${bgObj.dataUrl}")`);
      if (layer) layer.style.backgroundImage = `url("${bgObj.dataUrl}")`;
    } else {
      delete document.body.dataset.hasBg;
      document.body.style.setProperty('--custom-bg-image', 'none');
      if (layer) layer.style.backgroundImage = 'none';
    }
  }

  async function generateAndSave(promptText, modelChoice = 'pollinations') {
    const prompt = promptText.trim();
    if (!prompt) throw new Error('Type a background description first');

    const flag = matchInstantFlag(prompt);
    if (flag) {
      const bg = { label: flag.label, dataUrl: renderFlagDataUrl(flag.id) };
      saveBackground(bg);
      return bg;
    }

    const scene = matchInstantScene(prompt);
    if (scene === 'starry') {
      const bg = { label: '🌌 Starry Night', dataUrl: renderStarryDataUrl() };
      saveBackground(bg);
      return bg;
    }

    // Generate any custom background using /api/generate
    const seed = Math.floor(Math.random() * 100000);
    const url = `/api/generate?prompt=${encodeURIComponent(prompt + ' wallpaper background')}&seed=${seed}&model=${encodeURIComponent(modelChoice)}`;
    const resp = await fetch(url);
    if (!resp.ok) {
      const errText = await resp.text().catch(() => `HTTP ${resp.status}`);
      throw new Error(errText || `HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);

    const dataUrl = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 960;
        c.height = 640;
        const ctx = c.getContext('2d');
        const scale = Math.max(c.width / img.width, c.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
        URL.revokeObjectURL(objUrl);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        reject(new Error('Invalid background image'));
      };
      img.src = objUrl;
    });

    const bg = { label: prompt.slice(0, 32), dataUrl };
    saveBackground(bg);
    return bg;
  }

  return {
    getSavedBackground,
    saveBackground,
    applyBackground,
    generateAndSave,
  };
})();

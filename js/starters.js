// Built-in Starter Packs (16 Crisp Pixel-by-Number Puzzles across 6 Categories)

const StarterPacks = (() => {
  const CATEGORIES = [
    { id: 'all', label: 'All Packs' },
    { id: 'animals', label: '🐾 Animals' },
    { id: 'food', label: '🍜 Food' },
    { id: 'space', label: '🚀 Space' },
    { id: 'nature', label: '🌄 Nature' },
    { id: 'flags', label: '🏳️ Flags' },
    { id: 'art', label: '🌀 Art' },
  ];

  function expandAsciiGrid(rows, legend) {
    const height = rows.length;
    const width = rows[0].length;
    const gridHex = [];
    for (let y = 0; y < height; y++) {
      const row = rows[y];
      for (let x = 0; x < width; x++) {
        const ch = row[x];
        gridHex.push(legend[ch] || null);
      }
    }
    return { width, height, gridHex };
  }

  function withCategory(pz, category) {
    pz.category = category;
    return pz;
  }

  // ---- ANIMALS ----
  function makeCatPixelPuzzle() {
    const legend = {
      '.': '#e0f2fe',
      'O': '#f59e0b',
      'P': '#f472b6',
      'K': '#1f2937',
      'W': '#fffbeb',
      'C': '#fb7185',
    };
    const rows = [
      '................',
      '..OO........OO..',
      '..OPO......OPO..',
      '..OOOO....OOOO..',
      '..OOOOOOOOOOOO..',
      '..OOKOOOOOOKOO..',
      '..OOOOOPOOOOOO..',
      '..OOOWWWWWWO.O..',
      '...OOOOOOOOOO...',
      '....CCCCCCCC....',
      '...OOOOOOOOOO...',
      '...OOWWWWWWO..OO',
      '...OOWWWWWWOO.OO',
      '...OOOOOOOOOOOO.',
      '...OO..OO..OO...',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_cat', title: 'Cozy Ginger Cat', source: 'starter', width, height, gridHex }),
      'animals'
    );
  }

  function makeFrogPixelPuzzle() {
    const legend = {
      '.': '#dcfce7',
      'G': '#22c55e',
      'D': '#15803d',
      'W': '#ffffff',
      'K': '#18181b',
      'P': '#f472b6',
      'L': '#bbf7d0',
    };
    const rows = [
      '................',
      '..GGGG....GGGG..',
      '.GWWWWG..GWWWWG.',
      '.GWKKWG..GWKKWG.',
      '.GGGGGGGGGGGGGG.',
      '.GGGGGGGGGGGGGG.',
      'GGPGGGGGGGGGGPGG',
      'GGGGKKKKKKKKGGGG',
      'GGGGGGGGGGGGGGGG',
      '.GGLLLLLLLLLLGG.',
      '.GLLLLLLLLLLLLG.',
      '..GLLLLLLLLLLG..',
      '..DDGGGGGGGGDD..',
      '.DDD........DDD.',
      '................',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_frog', title: 'Happy Froggy', source: 'starter', width, height, gridHex }),
      'animals'
    );
  }

  function makeDuckPixelPuzzle() {
    const legend = {
      '.': '#bae6fd',
      'Y': '#facc15',
      'D': '#eab308',
      'O': '#f97316',
      'K': '#1f2937',
      'W': '#e0f2fe',
    };
    const rows = [
      '................',
      '......YYYY......',
      '.....YYYYYY.....',
      '....YYKYYYY.....',
      '....YYYYYYOOO...',
      '.....YYYYYOO....',
      '......YYYY......',
      '...YYYYYYYYYY...',
      '..YYYYDDDDYYYY..',
      '..YYYDDDDDDYYY..',
      '...YYYYYYYYYY...',
      '....YYYYYYYY....',
      '......O..O......',
      '.....OO..OO.....',
      'WWWWWWWWWWWWWWWW',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_duck', title: 'Sunny Duckling', source: 'starter', width, height, gridHex }),
      'animals'
    );
  }

  // ---- SPACE ----
  function makeRocketPixelPuzzle() {
    const legend = {
      '.': '#1e293b',
      '*': '#fde047',
      'R': '#ef4444',
      'W': '#f8fafc',
      'B': '#38bdf8',
      'G': '#94a3b8',
      'O': '#f97316',
    };
    const rows = [
      '......*..*......',
      '.*.....RR.....*.',
      '......RRRR......',
      '.....RWWWWR.....',
      '.....RWBWWR..*..',
      '..*..RWBWWR.....',
      '.....RWWWWR.....',
      '....RRWWWWRR....',
      '...RRRWWWWRRR...',
      '...RRGGGGGGGR...',
      '..*..GG..GG.....',
      '.....OO..OO...*.',
      '....O*O..O*O....',
      '.....O....O.....',
      '..*..........*..',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_rocket', title: 'Space Rocket', source: 'starter', width, height, gridHex }),
      'space'
    );
  }

  function makeUfoPixelPuzzle() {
    const legend = {
      '.': '#0f172a',
      '*': '#fde047',
      'C': '#38bdf8',
      'G': '#22c55e',
      'S': '#cbd5e1',
      'D': '#64748b',
      'L': '#a5f3fc',
    };
    const rows = [
      '.*............*.',
      '......CCCC......',
      '.....CCCCCC.....',
      '....CCGGGGCC....',
      '....CCGGGGCC..*.',
      '..SSSSSSSSSSSS..',
      '.SS*SS*SS*SS*SS.',
      'DDDDDDDDDDDDDDDD',
      '..DDDDDDDDDDDD..',
      '.....LLLLLL.....',
      '....LLLLLLLL....',
      '...LLLLLLLLLL...',
      '..LLLLLLLLLLLL..',
      '.*............*.',
      '................',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_ufo', title: 'Pixel UFO', source: 'starter', width, height, gridHex }),
      'space'
    );
  }

  function makePlanetPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 240, 240);
    ctx.fillStyle = '#fde047';
    [[35, 40], [195, 45], [50, 195], [205, 185], [120, 25]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    });
    // Back ring
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(120, 120, 96, 26, -0.32, Math.PI, Math.PI * 2);
    ctx.stroke();
    // Planet
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(120, 120, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(74, 102, 92, 16);
    ctx.fillStyle = '#fdba74';
    ctx.fillRect(82, 124, 76, 12);
    // Front ring
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(120, 120, 96, 26, -0.32, 0, Math.PI);
    ctx.stroke();

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_planet', title: 'Ringed Planet', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'space'
    );
  }

  // ---- FOOD ----
  function makeRamenBowlPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 240, 240);
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.ellipse(120, 118, 86, 52, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(82, 110, 24, 18, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(82, 110, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.arc(154, 105, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16a34a';
    [[118, 92], [130, 128], [102, 134], [142, 134]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(120, 122, 90, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(42, 122, 156, 12);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(130, 75); ctx.lineTo(222, 36);
    ctx.moveTo(136, 86); ctx.lineTo(226, 56);
    ctx.stroke();

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_ramen', title: 'Midnight Ramen', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'food'
    );
  }

  function makeBurgerPixelPuzzle() {
    const legend = {
      '.': '#fff7ed',
      'B': '#f59e0b',
      'S': '#fde68a',
      'L': '#22c55e',
      'T': '#ef4444',
      'C': '#facc15',
      'M': '#78350f',
    };
    const rows = [
      '................',
      '....BBBBBBBB....',
      '...BBBSBBSBBB...',
      '..BBBBBSBBBBBB..',
      '..LLLLLLLLLLLL..',
      '..TTTTTTTTTTTT..',
      '..CCCCCCCCCCCC..',
      '..MMMMMMMMMMMM..',
      '..MMMMMMMMMMMM..',
      '..BBBBBBBBBBBB..',
      '...BBBBBBBBBB...',
      '................',
      '................',
      '................',
      '................',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_burger', title: 'Classic Burger', source: 'starter', width, height, gridHex }),
      'food'
    );
  }

  function makeSushiPixelPuzzle() {
    const legend = {
      '.': '#fce7f3',
      'O': '#fb923c',
      'L': '#fed7aa',
      'W': '#ffffff',
      'K': '#1e293b',
      'G': '#4ade80',
    };
    const rows = [
      '................',
      '................',
      '....OOOOOOOO....',
      '...OOOOLOOOOO...',
      '..OOOOLOOOOLLO..',
      '..OOOOOOOOOOOO..',
      '..WWWWWWWWWWWW..',
      '..WWWWKKKKWWWW..',
      '..WWWWKKKKWWWW..',
      '...WWWKKKKWWW...',
      '................',
      '..GGGG..........',
      '.GGGGGG.........',
      '................',
      '................',
      '................',
    ];
    const { width, height, gridHex } = expandAsciiGrid(rows, legend);
    return withCategory(
      PuzzleEngine.createPixelPuzzle({ id: 'starter_sushi', title: 'Salmon Nigiri', source: 'starter', width, height, gridHex }),
      'food'
    );
  }

  // ---- NATURE ----
  function makeSunsetLandscapePuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3b2d66'; ctx.fillRect(0, 0, 240, 60);
    ctx.fillStyle = '#8b3a62'; ctx.fillRect(0, 60, 240, 50);
    ctx.fillStyle = '#e76f51'; ctx.fillRect(0, 110, 240, 50);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(120, 130, 38, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3b5c';
    ctx.beginPath();
    ctx.moveTo(0, 155); ctx.lineTo(55, 95); ctx.lineTo(115, 145); ctx.lineTo(175, 88); ctx.lineTo(240, 150); ctx.lineTo(240, 180); ctx.lineTo(0, 180);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#241b35';
    ctx.beginPath();
    ctx.moveTo(0, 175); ctx.lineTo(80, 125); ctx.lineTo(150, 172); ctx.lineTo(210, 135); ctx.lineTo(240, 165); ctx.lineTo(240, 190); ctx.lineTo(0, 190);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a9d8f'; ctx.fillRect(0, 180, 240, 60);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(92, 184, 56, 12); ctx.fillRect(102, 202, 36, 10); ctx.fillRect(110, 218, 20, 8);

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_sunset', title: 'Mountain Sunset', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'nature'
    );
  }

  function makeSailboatPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#bae6fd'; ctx.fillRect(0, 0, 240, 165);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(52, 52, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0284c7'; ctx.fillRect(0, 165, 240, 75);
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(55, 162); ctx.lineTo(185, 162); ctx.lineTo(165, 192); ctx.lineTo(75, 192);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(118, 45); ctx.lineTo(118, 152); ctx.lineTo(62, 152);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(126, 62); ctx.lineTo(176, 152); ctx.lineTo(126, 152);
    ctx.closePath(); ctx.fill();

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_sailboat', title: 'Sunny Sailboat', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'nature'
    );
  }

  function makeCactusPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, 240, 175);
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(0, 175, 240, 65);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(185, 55, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.fillRect(102, 55, 36, 125);
    ctx.fillRect(62, 95, 42, 24);
    ctx.fillRect(62, 70, 24, 49);
    ctx.fillRect(138, 110, 42, 24);
    ctx.fillRect(156, 82, 24, 52);
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.arc(120, 50, 12, 0, Math.PI * 2); ctx.fill();

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_cactus', title: 'Desert Cactus', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'nature'
    );
  }

  // ---- FLAGS ----
  function makeUsaFlagPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    const sh = 240 / 13;
    for (let i = 0; i < 13; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#ffffff';
      ctx.fillRect(0, i * sh, 240, sh + 1);
    }
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 108, sh * 7);
    ctx.fillStyle = '#ffffff';
    for (let y = 18; y < 115; y += 26) {
      for (let x = 18; x < 98; x += 26) {
        ctx.fillRect(x, y, 10, 10);
      }
    }
    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_flag_usa', title: 'USA Flag', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'flags'
    );
  }

  function makeTurkeyFlagPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 240, 240);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(92, 120, 54, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(106, 120, 44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(154, 120, 20, 0, Math.PI * 2); ctx.fill();
    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_flag_turkey', title: 'Turkey Flag', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'flags'
    );
  }

  function makeBrazilFlagPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 240, 240);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(120, 32); ctx.lineTo(212, 120); ctx.lineTo(120, 208); ctx.lineTo(28, 120);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath(); ctx.arc(120, 120, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(76, 114, 88, 12);
    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_flag_brazil', title: 'Brazil Flag', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'flags'
    );
  }

  // ---- ART ----
  function makeMandalaStarterPuzzle() {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const ctx = c.getContext('2d');
    const cx = 120, cy = 120;
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, 240, 240);
    const rings = [
      { r: 112, petals: 12, color: '#0ea5e9' },
      { r: 88, petals: 12, color: '#8b5cf6' },
      { r: 64, petals: 8, color: '#ec4899' },
      { r: 40, petals: 8, color: '#f59e0b' },
    ];
    rings.forEach((ring) => {
      for (let i = 0; i < ring.petals; i++) {
        const ang = (i / ring.petals) * Math.PI * 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = ring.color;
        ctx.beginPath();
        ctx.ellipse(ring.r * 0.55, 0, ring.r * 0.42, ring.r * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();

    return withCategory(
      PuzzleEngine.createPixelPuzzleFromCanvas(c, { id: 'starter_mandala', title: 'Lotus Mandala', source: 'starter', difficulty: 'simple', contrastPct: 0 }),
      'art'
    );
  }

  function getAllStarterPuzzles() {
    return [
      makeCatPixelPuzzle(),
      makeRocketPixelPuzzle(),
      makeFrogPixelPuzzle(),
      makeRamenBowlPuzzle(),
      makeSunsetLandscapePuzzle(),
      makeMandalaStarterPuzzle(),
      makeDuckPixelPuzzle(),
      makeUfoPixelPuzzle(),
      makePlanetPuzzle(),
      makeBurgerPixelPuzzle(),
      makeSushiPixelPuzzle(),
      makeSailboatPuzzle(),
      makeCactusPuzzle(),
      makeUsaFlagPuzzle(),
      makeTurkeyFlagPuzzle(),
      makeBrazilFlagPuzzle(),
    ];
  }

  return { CATEGORIES, getAllStarterPuzzles };
})();

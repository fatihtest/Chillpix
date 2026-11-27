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

  const MYSTERY_PACKS = [
    {
      id: 'pack_space',
      title: '🚀 Space Odyssey',
      desc: 'Unlock cosmic puzzles one launch at a time!',
      puzzleIds: ['pack_space_1', 'pack_space_2', 'pack_space_3', 'pack_space_4'],
    },
    {
      id: 'pack_arcade',
      title: '🕹️ Retro Arcade',
      desc: 'Beat each level to reveal the next gaming treasure.',
      puzzleIds: ['pack_arcade_1', 'pack_arcade_2', 'pack_arcade_3', 'pack_arcade_4'],
    },
    {
      id: 'pack_food',
      title: '🍔 Fast Food Feast',
      desc: 'Unlock delicious snacks course by course.',
      puzzleIds: ['pack_food_1', 'pack_food_2', 'pack_food_3', 'pack_food_4'],
    },
    {
      id: 'pack_pets',
      title: '🐾 Cozy Pets',
      desc: 'Collect adorable pixelated companions!',
      puzzleIds: ['pack_pets_1', 'pack_pets_2', 'pack_pets_3', 'pack_pets_4'],
    },
  ];

  function buildPackPuzzle(id, title, category, packId, bg, drawFn) {
    const c = document.createElement('canvas');
    c.width = 200;
    c.height = 200;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 200, 200);
    drawFn(ctx);
    const pz = PuzzleEngine.createPixelPuzzleFromCanvas(c, {
      id,
      title,
      source: 'pack',
      difficulty: 'simple',
      contrastPct: 8,
      skipBackground: false,
    });
    pz.category = category;
    pz.packId = packId;
    return pz;
  }

  function getMysteryPackPuzzles() {
    const specs = [
      // Space Odyssey
      ['pack_space_1', 'Orbital Probe', 'space', 'pack_space', '#0f172a', (ctx) => {
        ctx.fillStyle = '#fde047';
        for (const [x, y] of [[25,30],[165,40],[40,160],[170,150]]) { ctx.fillRect(x, y, 8, 8); }
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(72, 66, 56, 68);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(20, 82, 46, 36); ctx.fillRect(134, 82, 46, 36);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(100, 56, 22, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(100, 100, 16, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_space_2', 'Ringed Saturn', 'space', 'pack_space', '#1e1b4b', (ctx) => {
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(100, 100, 44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.fillRect(62, 86, 76, 12);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.ellipse(100, 104, 78, 22, -0.3, 0, Math.PI * 2); ctx.stroke();
      }],
      ['pack_space_3', 'Astro Helmet', 'space', 'pack_space', '#0f172a', (ctx) => {
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(100, 100, 62, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.roundRect(54, 68, 92, 58, 20); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.fillRect(66, 78, 28, 12);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(72, 152, 56, 20);
      }],
      ['pack_space_4', 'Starship Cruiser', 'space', 'pack_space', '#090d16', (ctx) => {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(100, 26); ctx.lineTo(156, 146); ctx.lineTo(100, 126); ctx.lineTo(44, 146); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(100, 92, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.fillRect(86, 144, 28, 26);
      }],
      // Retro Arcade
      ['pack_arcade_1', 'Pixel Gamepad', 'art', 'pack_arcade', '#1e293b', (ctx) => {
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(30, 66, 140, 74);
        ctx.fillStyle = '#1f2937'; ctx.fillRect(48, 86, 36, 12); ctx.fillRect(60, 74, 12, 36);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(140, 92, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(118, 110, 11, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_arcade_2', 'Victory Crown', 'art', 'pack_arcade', '#312e81', (ctx) => {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(32, 150); ctx.lineTo(32, 70); ctx.lineTo(70, 108); ctx.lineTo(100, 50);
        ctx.lineTo(130, 108); ctx.lineTo(168, 70); ctx.lineTo(168, 150); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(100, 122, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(54, 114, 16, 16); ctx.fillRect(130, 114, 16, 16);
      }],
      ['pack_arcade_3', 'Ruby Potion', 'art', 'pack_arcade', '#1e1b4b', (ctx) => {
        ctx.fillStyle = '#94a3b8'; ctx.fillRect(84, 34, 32, 20);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(74, 52, 52, 22);
        ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(100, 122, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fda4af'; ctx.fillRect(72, 98, 16, 26);
      }],
      ['pack_arcade_4', 'Arcade Trophy', 'art', 'pack_arcade', '#0f172a', (ctx) => {
        ctx.fillStyle = '#facc15'; ctx.fillRect(62, 42, 76, 62);
        ctx.fillRect(44, 52, 18, 36); ctx.fillRect(138, 52, 18, 36);
        ctx.fillRect(88, 104, 24, 36);
        ctx.fillStyle = '#b45309'; ctx.fillRect(64, 140, 72, 24);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(88, 58, 24, 24);
      }],
      // Fast Food Feast
      ['pack_food_1', 'Crispy Fries', 'food', 'pack_food', '#fef3c7', (ctx) => {
        ctx.fillStyle = '#facc15';
        for (let i = 0; i < 6; i++) ctx.fillRect(50 + i * 17, 36 + (i % 2) * 10, 13, 72);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.moveTo(42, 90); ctx.lineTo(158, 90); ctx.lineTo(142, 172); ctx.lineTo(58, 172); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(100, 132, 18, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_food_2', 'Glazed Donut', 'food', 'pack_food', '#e0f2fe', (ctx) => {
        ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(100, 100, 66, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f472b6'; ctx.beginPath(); ctx.arc(100, 96, 56, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.arc(100, 100, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.fillRect(64, 64, 14, 7); ctx.fillRect(122, 118, 14, 7);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(124, 68, 14, 7); ctx.fillRect(60, 120, 14, 7);
      }],
      ['pack_food_3', 'Pepperoni Slice', 'food', 'pack_food', '#fff7ed', (ctx) => {
        ctx.fillStyle = '#d97706'; ctx.fillRect(36, 40, 128, 24);
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.moveTo(42, 64); ctx.lineTo(158, 64); ctx.lineTo(100, 176); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#dc2626';
        for (const [x, y] of [[82,86],[118,90],[100,126]]) {
          ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        }
      }],
      ['pack_food_4', 'Crunchy Taco', 'food', 'pack_food', '#fef9c3', (ctx) => {
        ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(100, 120, 68, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#dc2626'; ctx.fillRect(54, 78, 22, 18); ctx.fillRect(122, 82, 22, 18);
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(100, 144, 72, Math.PI, 0); ctx.fill();
      }],
      // Cozy Pets
      ['pack_pets_1', 'Sleepy Puppy', 'animals', 'pack_pets', '#dcfce7', (ctx) => {
        ctx.fillStyle = '#92400e'; ctx.fillRect(36, 68, 30, 68); ctx.fillRect(134, 68, 30, 68);
        ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(100, 102, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(100, 118, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f2937'; ctx.fillRect(74, 88, 16, 7); ctx.fillRect(110, 88, 16, 7);
        ctx.beginPath(); ctx.arc(100, 110, 9, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_pets_2', 'Fluffy Bunny', 'animals', 'pack_pets', '#fce7f3', (ctx) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(62, 28, 24, 68); ctx.fillRect(114, 28, 24, 68);
        ctx.beginPath(); ctx.arc(100, 116, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f472b6'; ctx.fillRect(69, 38, 10, 44); ctx.fillRect(121, 38, 10, 44);
        ctx.beginPath(); ctx.arc(100, 122, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(80, 106, 7, 0, Math.PI * 2); ctx.arc(120, 106, 7, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_pets_3', 'Orange Fox', 'animals', 'pack_pets', '#e0f2fe', (ctx) => {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.moveTo(46, 72); ctx.lineTo(66, 30); ctx.lineTo(90, 68); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(154, 72); ctx.lineTo(134, 30); ctx.lineTo(110, 68); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(42, 74); ctx.lineTo(158, 74); ctx.lineTo(100, 160); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(56, 100); ctx.lineTo(144, 100); ctx.lineTo(100, 160); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(80, 90, 7, 0, Math.PI * 2); ctx.arc(120, 90, 7, 0, Math.PI * 2); ctx.arc(100, 152, 8, 0, Math.PI * 2); ctx.fill();
      }],
      ['pack_pets_4', 'Baby Penguin', 'animals', 'pack_pets', '#cffafe', (ctx) => {
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.ellipse(100, 108, 52, 62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(100, 118, 34, 44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(86, 94); ctx.lineTo(114, 94); ctx.lineTo(100, 112); ctx.closePath(); ctx.fill();
        ctx.fillRect(62, 164, 24, 12); ctx.fillRect(114, 164, 24, 12);
        ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(80, 82, 6, 0, Math.PI * 2); ctx.arc(120, 82, 6, 0, Math.PI * 2); ctx.fill();
      }],
    ];
    return specs.map(([id, title, cat, packId, bg, fn]) => buildPackPuzzle(id, title, cat, packId, bg, fn));
  }

  return { CATEGORIES, MYSTERY_PACKS, getAllStarterPuzzles, getMysteryPackPuzzles };
})();

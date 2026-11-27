// Lightweight Web Audio API sound synthesizer (10 SFX packs + Rain & Fireplace ambient audio)

const SoundFX = (() => {
  const SOUND_PACKS = [
    { id: 'pop', name: '1. Soft Pop' },
    { id: 'piano', name: '2. Grand Piano' },
    { id: 'retro8bit', name: '3. 8-Bit Chiptune' },
    { id: 'marimba', name: '4. Warm Marimba' },
    { id: 'kalimba', name: '5. Calm Kalimba' },
    { id: 'raindrop', name: '6. Zen Raindrops' },
    { id: 'synthwave', name: '7. Neon Synthwave' },
    { id: 'lofi', name: '8. Lo-Fi Rhodes' },
    { id: 'arcade', name: '9. Arcade Laser' },
    { id: 'musicbox', name: '10. Music Box' },
  ];

  const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const LOFI_NOTES = [261.63, 311.13, 349.23, 392.0, 466.16, 523.25];

  let ctx = null;
  let enabled = true;
  let volume = 0.7;
  let pack = 'pop';
  let noteStep = 0;
  let lastPopAt = 0;
  let bossMuted = false;

  // Ambient & Music Beat state
  const AMBIENT_MODES = ['off', 'rain', 'fireplace', 'lofi_beat', 'chime_beat', 'arcade_beat', 'custom_beat'];
  const CUSTOM_BEAT_KEY = 'chromanum_custom_beat_v1';
  const DEFAULT_CUSTOM_BEAT = [
    [1, 0, 0, 0, 1, 0, 0, 0], // kick
    [0, 0, 1, 0, 0, 0, 1, 0], // snare
    [1, 1, 1, 1, 1, 1, 1, 1], // hat
    [1, 0, 0, 1, 0, 1, 0, 0], // chime
  ];
  let ambientMode = 'off';
  let ambientVolume = 0.45;
  let ambientNodes = null;
  let crackleTimer = null;
  let beatTimer = null;
  let beatStep = 0;

  function ensureRawCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function ensureCtx() {
    if (bossMuted || !enabled || volume <= 0) return null;
    return ensureRawCtx();
  }

  function setEnabled(val) {
    enabled = Boolean(val);
  }

  function setVolume(vol01) {
    const n = Number(vol01);
    volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7;
  }

  function setPack(packId) {
    pack = SOUND_PACKS.some((p) => p.id === packId) ? packId : 'pop';
    noteStep = 0;
  }

  function setBossMuted(muted) {
    bossMuted = Boolean(muted);
    if (bossMuted) {
      stopAmbientNodes();
    } else if (ambientMode !== 'off') {
      startAmbientNodes();
    }
  }

  function playTone(freq, duration = 0.08, type = 'sine', gainVal = 0.12, delay = 0, endFreq = null) {
    const ac = ensureCtx();
    if (!ac) return;
    const scaledGain = Math.max(0.001, gainVal * volume);
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  function pop(comboCount = 1) {
    const nowMs = performance.now();
    if (nowMs - lastPopAt < 34) return;
    lastPopAt = nowMs;

    const c = Math.max(1, Number(comboCount) || 1);
    const scaleIdx = c > 1 ? (c - 1) % PENTATONIC.length : noteStep % PENTATONIC.length;
    const octaveBoost = c > 1 ? Math.min(2, 1 + Math.floor((c - 1) / PENTATONIC.length) * 0.25) : 1;
    const pNote = PENTATONIC[scaleIdx] * octaveBoost;
    noteStep++;

    switch (pack) {
      case 'piano':
        playTone(pNote, 0.24, 'triangle', 0.13);
        playTone(pNote * 2, 0.12, 'sine', 0.04);
        break;
      case 'retro8bit':
        playTone(pNote * 1.25, 0.075, 'square', 0.06, 0, pNote * 1.5);
        break;
      case 'marimba':
        playTone(pNote, 0.11, 'sine', 0.16);
        playTone(pNote * 4, 0.04, 'sine', 0.03);
        break;
      case 'kalimba':
        playTone(pNote * 1.5, 0.22, 'sine', 0.12);
        playTone(pNote * 3, 0.1, 'triangle', 0.04);
        break;
      case 'raindrop': {
        const base = 520 * Math.pow(1.059463, Math.min(18, c > 1 ? c - 1 : noteStep % 5));
        playTone(base, 0.1, 'sine', 0.11, 0, base * 1.45);
        break;
      }
      case 'synthwave':
        playTone(pNote, 0.16, 'sawtooth', 0.055);
        playTone(pNote * 0.5, 0.18, 'triangle', 0.08);
        break;
      case 'lofi': {
        const lIdx = c > 1 ? (c - 1) % LOFI_NOTES.length : noteStep % LOFI_NOTES.length;
        const ln = LOFI_NOTES[lIdx] * octaveBoost;
        playTone(ln, 0.26, 'sine', 0.11);
        playTone(ln * 1.25, 0.22, 'triangle', 0.045);
        break;
      }
      case 'arcade':
        playTone(760 * Math.pow(1.059463, Math.min(16, c > 1 ? c - 1 : noteStep % 4)), 0.09, 'sawtooth', 0.065, 0, 260);
        break;
      case 'musicbox':
        playTone(pNote * 2, 0.3, 'sine', 0.1);
        playTone(pNote * 4, 0.15, 'sine', 0.03);
        break;
      case 'pop':
      default: {
        const popFreq = c > 1 ? 420 * Math.pow(1.059463, Math.min(18, c - 1)) : 500 + Math.random() * 150;
        playTone(popFreq, 0.075, 'triangle', 0.12);
        break;
      }
    }
  }

  function bombBlast() {
    playTone(180, 0.28, 'triangle', 0.22, 0, 48);
    playTone(523.25, 0.18, 'sine', 0.12, 0.05);
    playTone(783.99, 0.22, 'sine', 0.12, 0.11);
  }

  function wrong() {
    if (pack === 'retro8bit' || pack === 'arcade') {
      playTone(150, 0.12, 'square', 0.06, 0, 95);
    } else {
      playTone(170, 0.11, 'sawtooth', 0.055);
    }
  }

  function colorDone() {
    const wave = pack === 'retro8bit' ? 'square' : pack === 'synthwave' ? 'sawtooth' : 'sine';
    const g = wave === 'sine' ? 0.12 : 0.065;
    playTone(587.33, 0.1, wave, g, 0);
    playTone(880, 0.16, wave, g, 0.08);
  }

  function complete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const wave = pack === 'retro8bit' ? 'square' : 'triangle';
    const g = wave === 'square' ? 0.07 : 0.14;
    notes.forEach((n, i) => playTone(n, 0.24, wave, g, i * 0.09));
  }

  function testPack() {
    lastPopAt = 0;
    pop();
    setTimeout(() => {
      lastPopAt = 0;
      pop();
    }, 140);
  }

  // ---------------- AMBIENT RAIN & FIREPLACE ----------------
  function createPinkNoiseBuffer(ac, seconds = 3) {
    const len = ac.sampleRate * seconds;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    return buf;
  }

  function stopAmbientNodes() {
    if (crackleTimer) {
      clearTimeout(crackleTimer);
      crackleTimer = null;
    }
    if (beatTimer) {
      clearInterval(beatTimer);
      beatTimer = null;
    }
    if (ambientNodes) {
      try {
        if (ambientNodes.src) {
          ambientNodes.src.stop();
          ambientNodes.src.disconnect();
        }
        ambientNodes.master.disconnect();
      } catch {}
      ambientNodes = null;
    }
  }

  function playBeatKick(ac, master, freq = 105, dur = 0.18) {
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + dur);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playBeatHat(ac, master, gainVal = 0.09, dur = 0.04) {
    const len = Math.max(64, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5500;
    const g = ac.createGain();
    g.gain.value = gainVal;
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start();
  }

  function playBeatNote(ac, master, freq, dur = 0.65, wave = 'sine', gainVal = 0.14) {
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const lp = ac.createBiquadFilter();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.value = wave === 'square' ? 1400 : 2200;
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function startAmbientNodes() {
    stopAmbientNodes();
    if (bossMuted || ambientMode === 'off' || ambientVolume <= 0) return;

    const ac = ensureRawCtx();
    if (!ac) return;

    const master = ac.createGain();
    master.connect(ac.destination);

    if (ambientMode === 'rain' || ambientMode === 'fireplace') {
      const buf = createPinkNoiseBuffer(ac, 3);
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      master.gain.value = ambientVolume * (ambientMode === 'rain' ? 0.42 : 0.36);

      if (ambientMode === 'rain') {
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1800;
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 260;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(master);
        src.start();
        ambientNodes = { src, master };
      } else {
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 280;
        src.connect(lp);
        lp.connect(master);
        src.start();
        ambientNodes = { src, master };

        const scheduleCrackle = () => {
          if (bossMuted || ambientMode !== 'fireplace' || !ambientNodes) return;
          playCrackleBurst(ac, master);
          crackleTimer = setTimeout(scheduleCrackle, 140 + Math.random() * 520);
        };
        crackleTimer = setTimeout(scheduleCrackle, 200);
      }
      return;
    }

    // Music Beats (Lo-Fi, Wind Chimes, 8-Bit Arcade)
    master.gain.value = ambientVolume * 0.45;
    ambientNodes = { src: null, master };
    beatStep = 0;

    const lofiChords = [
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G6
      [164.81, 196.0, 246.94, 293.66], // Em7
    ];
    const arcadeNotes = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 349.23];

    const stepMs = ambientMode === 'lofi_beat' ? 400 : ambientMode === 'arcade_beat' ? 230 : ambientMode === 'custom_beat' ? 260 : 480;
    const runStep = () => {
      if (bossMuted || !ambientNodes) return;
      const s = beatStep++;
      if (ambientMode === 'lofi_beat') {
        if (s % 8 === 0) {
          const chord = lofiChords[Math.floor(s / 8) % lofiChords.length];
          chord.forEach((f, idx) => playBeatNote(ac, master, f, 2.6, idx === 0 ? 'triangle' : 'sine', 0.11));
        }
        if (s % 4 === 0 || s % 8 === 5) playBeatKick(ac, master, 100, 0.22);
        if (s % 4 === 2) playBeatHat(ac, master, 0.12, 0.08);
        else if (s % 2 === 1) playBeatHat(ac, master, 0.05, 0.035);
      } else if (ambientMode === 'chime_beat') {
        if (s % 6 === 0) {
          const base = PENTATONIC[Math.floor(Math.random() * 4)];
          playBeatNote(ac, master, base * 0.5, 2.5, 'sine', 0.12);
        }
        if (s % 2 === 0 || Math.random() < 0.45) {
          const n = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
          playBeatNote(ac, master, n * 2, 1.1, 'sine', 0.09);
        }
      } else if (ambientMode === 'arcade_beat') {
        const n = arcadeNotes[s % arcadeNotes.length];
        playBeatNote(ac, master, n, 0.18, 'square', 0.055);
        if (s % 4 === 0) {
          playBeatNote(ac, master, n * 0.5, 0.25, 'triangle', 0.14);
          playBeatKick(ac, master, 125, 0.14);
        }
        if (s % 4 === 2) playBeatHat(ac, master, 0.09, 0.045);
      } else if (ambientMode === 'custom_beat') {
        const grid = getCustomBeat();
        const col = s % 8;
        if (grid[0]?.[col]) playBeatKick(ac, master, 108, 0.2);
        if (grid[1]?.[col]) {
          playBeatHat(ac, master, 0.13, 0.085);
          playBeatNote(ac, master, 195, 0.08, 'triangle', 0.12);
        }
        if (grid[2]?.[col]) playBeatHat(ac, master, 0.065, 0.035);
        if (grid[3]?.[col]) playBeatNote(ac, master, PENTATONIC[col % PENTATONIC.length] * 1.5, 0.34, 'sine', 0.13);
      }
    };

    runStep();
    beatTimer = setInterval(runStep, stepMs);
  }

  function playCrackleBurst(ac, masterGain) {
    const dur = 0.015 + Math.random() * 0.025;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const s = ac.createBufferSource();
    s.buffer = buf;

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600 + Math.random() * 2200;
    bp.Q.value = 2.2;

    const g = ac.createGain();
    g.gain.value = 0.25 + Math.random() * 0.45;

    s.connect(bp);
    bp.connect(g);
    g.connect(masterGain);
    s.start();
  }

  function setAmbientMode(mode) {
    ambientMode = AMBIENT_MODES.includes(mode) ? mode : 'off';
    if (ambientMode === 'off') {
      stopAmbientNodes();
    } else {
      startAmbientNodes();
    }
  }

  function setAmbientVolume(vol01) {
    const n = Number(vol01);
    ambientVolume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.45;
    if (ambientNodes) {
      const scale =
        ambientMode === 'rain' ? 0.42 : ambientMode === 'fireplace' ? 0.36 : 0.45;
      ambientNodes.master.gain.value = ambientVolume * scale;
      if (ambientVolume <= 0) stopAmbientNodes();
    } else if (ambientMode !== 'off' && ambientVolume > 0 && !bossMuted) {
      startAmbientNodes();
    }
  }

  function getCustomBeat() {
    try {
      const raw = localStorage.getItem(CUSTOM_BEAT_KEY);
      if (!raw) return DEFAULT_CUSTOM_BEAT.map((r) => [...r]);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 4) {
        return parsed.map((row, r) =>
          Array.from({ length: 8 }, (_, c) => (Array.isArray(row) && row[c] ? 1 : 0))
        );
      }
    } catch {}
    return DEFAULT_CUSTOM_BEAT.map((r) => [...r]);
  }

  function saveCustomBeat(grid) {
    const clean = Array.from({ length: 4 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => (grid?.[r]?.[c] ? 1 : 0))
    );
    localStorage.setItem(CUSTOM_BEAT_KEY, JSON.stringify(clean));
    return clean;
  }

  function ensureAmbientUnlocked() {
    if (ambientMode !== 'off' && !ambientNodes && !bossMuted && ambientVolume > 0) {
      startAmbientNodes();
    }
  }

  return {
    SOUND_PACKS,
    setEnabled,
    setVolume,
    setPack,
    testPack,
    setBossMuted,
    setAmbientMode,
    setAmbientVolume,
    getCustomBeat,
    saveCustomBeat,
    ensureAmbientUnlocked,
    pop,
    bombBlast,
    wrong,
    colorDone,
    complete,
  };
})();

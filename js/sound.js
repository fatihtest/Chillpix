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

  // Ambient state
  let ambientMode = 'off'; // 'off' | 'rain' | 'fireplace'
  let ambientVolume = 0.45;
  let ambientNodes = null;
  let crackleTimer = null;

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

  function pop() {
    const nowMs = performance.now();
    if (nowMs - lastPopAt < 34) return;
    lastPopAt = nowMs;

    const pNote = PENTATONIC[noteStep % PENTATONIC.length];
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
        const base = 560 + (noteStep % 5) * 95;
        playTone(base, 0.1, 'sine', 0.11, 0, base * 1.45);
        break;
      }
      case 'synthwave':
        playTone(pNote, 0.16, 'sawtooth', 0.055);
        playTone(pNote * 0.5, 0.18, 'triangle', 0.08);
        break;
      case 'lofi': {
        const ln = LOFI_NOTES[noteStep % LOFI_NOTES.length];
        playTone(ln, 0.26, 'sine', 0.11);
        playTone(ln * 1.25, 0.22, 'triangle', 0.045);
        break;
      }
      case 'arcade':
        playTone(880 + (noteStep % 4) * 110, 0.09, 'sawtooth', 0.065, 0, 260);
        break;
      case 'musicbox':
        playTone(pNote * 2, 0.3, 'sine', 0.1);
        playTone(pNote * 4, 0.15, 'sine', 0.03);
        break;
      case 'pop':
      default:
        playTone(500 + Math.random() * 150, 0.075, 'triangle', 0.12);
        break;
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
    if (ambientNodes) {
      try {
        ambientNodes.src.stop();
        ambientNodes.src.disconnect();
        ambientNodes.master.disconnect();
      } catch {}
      ambientNodes = null;
    }
  }

  function startAmbientNodes() {
    stopAmbientNodes();
    if (bossMuted || ambientMode === 'off' || ambientVolume <= 0) return;

    const ac = ensureRawCtx();
    if (!ac) return;

    const buf = createPinkNoiseBuffer(ac, 3);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const master = ac.createGain();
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
      master.connect(ac.destination);
      src.start();
      ambientNodes = { src, master };
    } else {
      // Fireplace: warm low rumble + randomized cozy crackles
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 280;

      src.connect(lp);
      lp.connect(master);
      master.connect(ac.destination);
      src.start();
      ambientNodes = { src, master };

      const scheduleCrackle = () => {
        if (bossMuted || ambientMode !== 'fireplace' || !ambientNodes) return;
        playCrackleBurst(ac, master);
        crackleTimer = setTimeout(scheduleCrackle, 140 + Math.random() * 520);
      };
      crackleTimer = setTimeout(scheduleCrackle, 200);
    }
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
    ambientMode = ['off', 'rain', 'fireplace'].includes(mode) ? mode : 'off';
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
      ambientNodes.master.gain.value =
        ambientVolume * (ambientMode === 'rain' ? 0.42 : 0.36);
      if (ambientVolume <= 0) stopAmbientNodes();
    } else if (ambientMode !== 'off' && ambientVolume > 0 && !bossMuted) {
      startAmbientNodes();
    }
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
    ensureAmbientUnlocked,
    pop,
    bombBlast,
    wrong,
    colorDone,
    complete,
  };
})();

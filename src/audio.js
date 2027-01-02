/* Underfall — procedural chiptune score and sound effects (Web Audio, no samples). */

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

function midi(name) {
  if (name == null || name === '.' || name === '-') return null;
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  return 12 * (Number(m[2]) + 1) + NOTE_INDEX[m[1]];
}

function seq(str) {
  return str.trim().split(/\s+/).map(midi);
}

function hz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/* Each pattern is 32 sixteenth-note steps. '.' is a rest. */
const TRACKS = {
  title: {
    bpm: 82,
    gain: 0.8,
    bass: seq('D2 . . . . . . . Bb1 . . . . . . . F2 . . . . . . . C2 . . . . . . .'),
    arp: seq('D4 . A4 . F5 . E5 . D4 . A4 . C5 . Bb4 . A4 . F4 . D5 . C5 . A4 . E4 . G4 .'),
    lead: seq('A4 . . . D5 . . . F5 . . . E5 . D5 . C5 . . . D5 . . . A4 . . . . . . .'),
    pad: [[0, [50, 57, 62, 65]], [8, [46, 53, 58, 62]], [16, [41, 48, 53, 57]], [24, [48, 55, 60, 64]]],
    kick: 'x.......x.......x.......x.......',
    snare: '................................',
    hat: '....x.......x.......x.......x...',
  },
  battle1: {
    bpm: 132,
    gain: 0.9,
    bass: seq('D2 . D2 D3 . D2 D3 . D2 . D2 D3 . D2 D3 . Bb1 . Bb1 Bb2 . Bb1 Bb2 . A1 . A1 A2 . A1 A2 .'),
    arp: seq('D4 F4 A4 D5 A4 F4 D4 F4 D4 F4 A4 D5 A4 F4 D4 F4 Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 A3 C#4 E4 A4 E4 C#4 A3 C#4'),
    lead: seq('D5 . F5 . A5 . G5 F5 E5 . D5 . E5 F5 . . A5 . . G5 F5 E5 . D5 . . . C#5 . E5 .'),
    pad: [[0, [50, 57, 62]], [8, [50, 57, 62]], [16, [46, 53, 58]], [24, [45, 52, 57]]],
    kick: 'x...x...x...x...x...x...x...x...',
    snare: '....x.......x.......x.......x...',
    hat: 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.',
  },
  battle2: {
    bpm: 148,
    gain: 0.9,
    bass: seq('D2 D2 . D2 D3 . D2 . D2 D2 . D2 D3 . A2 . C2 C2 . C2 C3 . C2 . C2 C2 . C2 C3 . G2 . Bb1 Bb1 . Bb1 Bb2 . Bb1 . A1 A1 . A1 A2 . A1 . A1 . A1 A2 E2 A2 .'),
    arp: seq('D4 F4 A4 D5 A4 F4 D4 F4 D4 F4 A4 D5 A4 F4 D4 F4 C4 E4 G4 C5 G4 E4 C4 E4 C4 E4 G4 C5 G4 E4 C4 E4 Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 A3 C#4 E4 A4 E4 C#4 A3 C#4 A3 C#4 E4 A4 E4 C#4 A3 C#4'),
    lead: seq('D5 F5 A5 . G5 . F5 . E5 . F5 G5 A5 . . . C6 . Bb5 A5 G5 . E5 . F5 . G5 . A5 . . . Bb5 . A5 . G5 . F5 . E5 . D5 . C#5 . E5 . A5 . . . G5 F5 E5 . . .'),
    pad: [[0, [50, 57, 62]], [8, [50, 57, 62]], [16, [48, 55, 60]], [24, [46, 53, 58]]],
    kick: 'x..x..x.x..x..x.x..x..x.x..x..x.',
    snare: '....x.......x.......x.......x...',
    hat: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
  battle3: {
    bpm: 162,
    gain: 0.95,
    bass: seq('D2 D2 D2 . D2 D3 . D2 D2 . D2 D3 . D2 D3 D2 Bb1 Bb1 Bb1 . Bb1 Bb2 . Bb1 Bb1 . Bb1 Bb2 . Bb1 Bb2 Bb1 G1 G1 G1 . G1 G2 . G1 G1 . G1 G2 . G1 G2 G1 A1 A1 A1 . A1 A2 . A1 A1 . A1 A2 . E2 A2 C#3'),
    arp: seq('D4 F4 A4 D5 A4 F4 D4 F4 D4 F4 A4 D5 A4 F4 D4 F4 Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 Bb3 D4 F4 Bb4 F4 D4 Bb3 D4 G3 Bb3 D4 G4 D4 Bb3 G3 Bb3 G3 Bb3 D4 G4 D4 Bb3 G3 Bb3 A3 C#4 E4 A4 E4 C#4 A3 C#4 A3 C#4 E4 A4 E4 C#4 A3 C#4'),
    lead: seq('D5 . F5 A5 . G5 F5 . E5 F5 . D5 . E5 F5 G5 . A5 . Bb5 A5 . G5 F5 . E5 . C#5 D5 . E5 F5 . D5 . Bb5 . A5 G5 F5 . E5 . D5 . C#5 . E5 . A5 . G5 F5 E5 . F5 E5 D5 . C#5 . E5 . A5 . . .'),
    pad: [[0, [50, 57, 62]], [8, [50, 57, 62]], [16, [46, 53, 58]], [24, [43, 50, 55]], [28, [45, 52, 57]]],
    kick: 'x.xxx.x.x.xxx.x.x.xxx.x.x.xxx.x.',
    snare: '....x.......x.......x.......x.x.',
    hat: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  },
  ending: {
    bpm: 78,
    gain: 0.75,
    bass: seq('F2 . . . . . . . C2 . . . . . . . D2 . . . . . . . Bb1 . . . . . . .'),
    arp: seq('F4 . A4 . C5 . A4 . F4 . A4 . C5 . D5 . G4 . B4 . D5 . B4 . G4 . B4 . D5 . E5 .'),
    lead: seq('A4 . . . C5 . . . F5 . . . E5 . C5 . D5 . . . B4 . . . C5 . . . . . . .'),
    pad: [[0, [41, 48, 53, 57]], [8, [36, 43, 48, 52]], [16, [38, 45, 50, 53]], [24, [46, 53, 58, 62]]],
    kick: 'x.......x.......x.......x.......',
    snare: '................................',
    hat: '....x.......x.......x.......x...',
  },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('underfall_muted') === '1';
    } catch { /* storage may be unavailable */ }
    this.trackName = 'none';
    this.step = 0;
    this.nextTime = 0;
    this.lastBlip = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.4;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.master);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.nextTime = this.ctx.currentTime + 0.06;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
    }
    try { localStorage.setItem('underfall_muted', muted ? '1' : '0'); } catch { /* ignore */ }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    if (!this.muted) this.sfx('select');
    return this.muted;
  }

  setTrack(name) {
    if (this.trackName === name) return;
    this.trackName = name;
    this.step = 0;
    this.nextTime = this.ctx ? this.ctx.currentTime + 0.08 : 0;
  }

  /* ---------- primitive voices ---------- */

  tone({ type = 'square', freq = 440, freqEnd = null, dur = 0.1, vol = 0.2, attack = 0.004, when = 0, dest = null, detune = 0 }) {
    if (!this.ctx) return;
    const t0 = (when || this.ctx.currentTime) + 0.0001;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd != null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    if (detune) osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.02, dur));
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.15, vol = 0.2, when = 0, filter = 'highpass', freq = 1200, freqEnd = null, q = 0.8 }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = (when || this.ctx.currentTime) + 0.0001;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd != null) f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(t0, Math.random() * 0.4);
    src.stop(t0 + dur + 0.03);
  }

  /* ---------- sound effects ---------- */

  sfx(name) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + 0.004;
    switch (name) {
      case 'select':
        this.tone({ type: 'square', freq: 620, freqEnd: 760, dur: 0.055, vol: 0.08, when: now });
        break;
      case 'confirm':
        this.tone({ type: 'square', freq: 760, dur: 0.055, vol: 0.09, when: now });
        this.tone({ type: 'square', freq: 1140, dur: 0.09, vol: 0.08, when: now + 0.055 });
        break;
      case 'cancel':
        this.tone({ type: 'square', freq: 430, freqEnd: 280, dur: 0.1, vol: 0.08, when: now });
        break;
      case 'blip':
        this.tone({ type: 'square', freq: 480 + Math.random() * 70, dur: 0.032, vol: 0.045, when: now });
        break;
      case 'blipLow':
        this.tone({ type: 'triangle', freq: 190 + Math.random() * 35, dur: 0.045, vol: 0.11, when: now });
        break;
      case 'aimTick':
        this.tone({ type: 'square', freq: 900, dur: 0.025, vol: 0.045, when: now });
        break;
      case 'slash':
        this.noise({ dur: 0.22, vol: 0.28, when: now, filter: 'bandpass', freq: 3600, freqEnd: 600, q: 1.4 });
        this.tone({ type: 'sawtooth', freq: 1250, freqEnd: 180, dur: 0.2, vol: 0.12, when: now });
        break;
      case 'crit':
        this.noise({ dur: 0.3, vol: 0.32, when: now, filter: 'bandpass', freq: 5000, freqEnd: 500, q: 1.2 });
        this.tone({ type: 'square', freq: 1320, freqEnd: 330, dur: 0.26, vol: 0.13, when: now });
        this.tone({ type: 'triangle', freq: 1760, dur: 0.35, vol: 0.12, when: now + 0.03 });
        break;
      case 'bossHit':
        this.tone({ type: 'sawtooth', freq: 190, freqEnd: 65, dur: 0.22, vol: 0.2, when: now });
        this.noise({ dur: 0.12, vol: 0.14, when: now, filter: 'lowpass', freq: 900 });
        break;
      case 'hurt':
        this.tone({ type: 'sawtooth', freq: 300, freqEnd: 72, dur: 0.32, vol: 0.26, when: now });
        this.tone({ type: 'square', freq: 150, freqEnd: 55, dur: 0.28, vol: 0.14, when: now + 0.02 });
        this.noise({ dur: 0.18, vol: 0.2, when: now, filter: 'lowpass', freq: 1800, freqEnd: 300 });
        break;
      case 'heal':
        [659, 784, 988, 1319].forEach((f, i) => this.tone({ type: 'sine', freq: f, dur: 0.22, vol: 0.13, when: now + i * 0.07 }));
        this.tone({ type: 'triangle', freq: 392, dur: 0.5, vol: 0.08, when: now });
        break;
      case 'spare':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.6, vol: 0.11, when: now + i * 0.09 }));
        this.noise({ dur: 0.8, vol: 0.05, when: now, filter: 'highpass', freq: 5000 });
        break;
      case 'phase':
        this.tone({ type: 'sawtooth', freq: 140, freqEnd: 38, dur: 1.2, vol: 0.26, when: now });
        this.noise({ dur: 1.1, vol: 0.22, when: now, filter: 'lowpass', freq: 2200, freqEnd: 120 });
        this.tone({ type: 'square', freq: 880, freqEnd: 220, dur: 0.7, vol: 0.08, when: now + 0.25 });
        break;
      case 'charge':
        this.tone({ type: 'triangle', freq: 110, freqEnd: 660, dur: 0.65, vol: 0.16, when: now });
        break;
      case 'warn':
        this.tone({ type: 'square', freq: 330, dur: 0.07, vol: 0.06, when: now });
        break;
      case 'escape':
        this.tone({ type: 'square', freq: 220, freqEnd: 110, dur: 0.25, vol: 0.09, when: now });
        break;
      case 'shatter':
        this.noise({ dur: 0.5, vol: 0.3, when: now, filter: 'highpass', freq: 2400, freqEnd: 500 });
        for (let i = 0; i < 6; i++) {
          this.tone({ type: 'square', freq: 880 - i * 110, freqEnd: 200, dur: 0.35, vol: 0.09, when: now + i * 0.045 });
        }
        break;
      case 'gameover':
        [392, 349, 311, 262, 196].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.8, vol: 0.14, when: now + i * 0.22 }));
        break;
      case 'victory':
        [523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'square', freq: f, dur: 0.3, vol: 0.1, when: now + i * 0.12 }));
        break;
      case 'page':
        this.noise({ dur: 0.08, vol: 0.07, when: now, filter: 'bandpass', freq: 2600, q: 0.7 });
        break;
      default:
        break;
    }
  }

  /* ---------- music sequencer ---------- */

  scheduleStep(track, step, t) {
    const stepDur = 60 / track.bpm / 4;
    const m = this.musicGain;
    const vol = track.gain || 1;

    const bassNote = track.bass[step % track.bass.length];
    if (bassNote != null) {
      this.tone({ type: 'triangle', freq: hz(bassNote), dur: stepDur * 1.75, vol: 0.24 * vol, when: t, dest: m });
      this.tone({ type: 'square', freq: hz(bassNote), dur: stepDur * 0.8, vol: 0.035 * vol, when: t, dest: m });
    }

    const arpNote = track.arp[step % track.arp.length];
    if (arpNote != null) {
      this.tone({ type: 'square', freq: hz(arpNote), dur: stepDur * 0.85, vol: 0.055 * vol, when: t, dest: m });
      this.tone({ type: 'triangle', freq: hz(arpNote + 12), dur: stepDur * 0.7, vol: 0.035 * vol, when: t + 0.012, dest: m });
    }

    const leadNote = track.lead[step % track.lead.length];
    if (leadNote != null && track.lead.length) {
      this.tone({ type: 'square', freq: hz(leadNote), dur: stepDur * 1.65, vol: 0.075 * vol, when: t, dest: m, detune: 4 });
      this.tone({ type: 'sawtooth', freq: hz(leadNote - 12), dur: stepDur * 1.5, vol: 0.035 * vol, when: t, dest: m });
    }

    if (track.pad) {
      for (const [at, chord] of track.pad) {
        if (step === at || step === at + 32) {
          for (const n of chord) {
            this.tone({ type: 'triangle', freq: hz(n), dur: stepDur * 8.5, vol: 0.042 * vol, attack: 0.25, when: t, dest: m, detune: -4 });
            this.tone({ type: 'sine', freq: hz(n + 12), dur: stepDur * 8.5, vol: 0.022 * vol, attack: 0.3, when: t, dest: m, detune: 5 });
          }
        }
      }
    }

    const kick = track.kick && track.kick[step % track.kick.length] === 'x';
    if (kick) {
      this.tone({ type: 'sine', freq: 132, freqEnd: 42, dur: 0.13, vol: 0.26 * vol, when: t, dest: m });
    }
    const snare = track.snare && track.snare[step % track.snare.length] === 'x';
    if (snare) {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.08 * vol, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        src.connect(f); f.connect(g); g.connect(m);
        src.start(t, 0.1); src.stop(t + 0.16);
      }
    }
    const hat = track.hat && track.hat[step % track.hat.length] === 'x';
    if (hat && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 7200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.032 * vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      src.connect(f); f.connect(g); g.connect(m);
      src.start(t, 0.5); src.stop(t + 0.06);
    }
  }

  update() {
    if (!this.ctx || this.muted) return;
    const track = TRACKS[this.trackName];
    if (!track) return;
    const now = this.ctx.currentTime;
    const stepDur = 60 / track.bpm / 4;
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.06;
    let guard = 0;
    while (this.nextTime < now + 0.16 && guard < 12) {
      this.scheduleStep(track, this.step, this.nextTime);
      this.step = (this.step + 1) % 32;
      this.nextTime += stepDur;
      guard++;
    }
  }
}

export const audio = new AudioEngine();

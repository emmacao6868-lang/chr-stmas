// Polyphonic Web Audio API rendition of "All I Want for Christmas Is You" (Key of G Major)
// Intro ballad section followed by seamless looping upbeat Motown-style holiday chorus.

interface MelodyEvent {
  beat: number;
  midi: number;
  dur: number;
  vel?: number;
}

interface ChordEvent {
  beat: number;
  notes: number[];
  bass: number;
  dur: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Slow expressive intro (24 beats)
const INTRO_BEAT_SEC = 0.6;
const INTRO_TOTAL_BEATS = 24;

const INTRO_CHORDS: ChordEvent[] = [
  { beat: 0, notes: [67, 71, 74], bass: 43, dur: 4 }, // G
  { beat: 4, notes: [67, 72, 76], bass: 48, dur: 2 }, // C
  { beat: 6, notes: [67, 72, 75], bass: 48, dur: 2 }, // Cm
  { beat: 8, notes: [67, 71, 74], bass: 43, dur: 4 }, // G
  { beat: 12, notes: [67, 72, 76], bass: 48, dur: 2 }, // C
  { beat: 14, notes: [67, 72, 75], bass: 48, dur: 2 }, // Cm
  { beat: 16, notes: [67, 71, 74], bass: 43, dur: 2 }, // G
  { beat: 18, notes: [64, 67, 71], bass: 40, dur: 2 }, // Em
  { beat: 20, notes: [67, 72, 75], bass: 48, dur: 2 }, // Cm
  { beat: 22, notes: [66, 69, 72, 74], bass: 50, dur: 2 }, // D7
];

const INTRO_MELODY: MelodyEvent[] = [
  // "I don't want a lot for Christmas"
  { beat: 0.0, midi: 62, dur: 0.45 },
  { beat: 0.5, midi: 67, dur: 0.45 },
  { beat: 1.0, midi: 69, dur: 0.45 },
  { beat: 1.5, midi: 71, dur: 0.45 },
  { beat: 2.0, midi: 74, dur: 0.7 },
  { beat: 2.75, midi: 72, dur: 0.25 },
  { beat: 3.0, midi: 71, dur: 0.45 },
  { beat: 3.5, midi: 69, dur: 0.45 },

  // "There is just one thing I need"
  { beat: 4.0, midi: 71, dur: 0.45 },
  { beat: 4.5, midi: 69, dur: 0.45 },
  { beat: 5.0, midi: 67, dur: 0.45 },
  { beat: 5.5, midi: 64, dur: 0.45 },
  { beat: 6.0, midi: 62, dur: 0.45 },
  { beat: 6.5, midi: 67, dur: 0.45 },
  { beat: 7.0, midi: 64, dur: 0.9 },

  // "I don't care about the presents"
  { beat: 8.0, midi: 62, dur: 0.45 },
  { beat: 8.5, midi: 67, dur: 0.45 },
  { beat: 9.0, midi: 69, dur: 0.45 },
  { beat: 9.5, midi: 71, dur: 0.45 },
  { beat: 10.0, midi: 74, dur: 0.7 },
  { beat: 10.75, midi: 72, dur: 0.25 },
  { beat: 11.0, midi: 71, dur: 0.45 },
  { beat: 11.5, midi: 69, dur: 0.45 },

  // "Underneath the Christmas tree"
  { beat: 12.0, midi: 76, dur: 0.45 },
  { beat: 12.5, midi: 74, dur: 0.45 },
  { beat: 13.0, midi: 72, dur: 0.45 },
  { beat: 13.5, midi: 71, dur: 0.45 },
  { beat: 14.0, midi: 69, dur: 0.7 },
  { beat: 14.75, midi: 67, dur: 1.15 },

  // "Make my wish come true..."
  { beat: 16.0, midi: 71, dur: 0.7 },
  { beat: 16.75, midi: 69, dur: 0.45 },
  { beat: 17.25, midi: 67, dur: 0.45 },
  { beat: 18.0, midi: 71, dur: 0.9 },
  { beat: 19.0, midi: 69, dur: 0.9 },

  // "Baby all I want for Christmas is you!"
  { beat: 20.0, midi: 76, dur: 0.45 },
  { beat: 20.5, midi: 74, dur: 0.45 },
  { beat: 21.0, midi: 72, dur: 0.45 },
  { beat: 21.5, midi: 71, dur: 0.45 },
  { beat: 22.0, midi: 69, dur: 0.45 },
  { beat: 22.5, midi: 67, dur: 0.45 },
  { beat: 23.0, midi: 69, dur: 0.95 },
];

// Upbeat main chorus loop (32 beats @ ~148 BPM)
const LOOP_BEAT_SEC = 0.405;
const LOOP_TOTAL_BEATS = 32;

const LOOP_CHORDS: ChordEvent[] = [
  { beat: 0, notes: [67, 71, 74], bass: 43, dur: 4 }, // G
  { beat: 4, notes: [67, 71, 74], bass: 47, dur: 4 }, // G/B
  { beat: 8, notes: [67, 72, 76], bass: 48, dur: 4 }, // C
  { beat: 12, notes: [67, 72, 75], bass: 48, dur: 4 }, // Cm
  { beat: 16, notes: [66, 71, 75], bass: 47, dur: 4 }, // B7
  { beat: 20, notes: [64, 67, 71], bass: 40, dur: 4 }, // Em
  { beat: 24, notes: [67, 72, 76], bass: 45, dur: 4 }, // Am7
  { beat: 28, notes: [66, 69, 72], bass: 50, dur: 4 }, // D7
];

const LOOP_MELODY: MelodyEvent[] = [
  // "I don't want a lot for Christmas"
  { beat: 0.0, midi: 67, dur: 0.45 },
  { beat: 0.5, midi: 71, dur: 0.45 },
  { beat: 1.0, midi: 74, dur: 0.45 },
  { beat: 1.5, midi: 76, dur: 0.45 },
  { beat: 2.0, midi: 74, dur: 0.7 },
  { beat: 2.75, midi: 71, dur: 0.25 },
  { beat: 3.0, midi: 69, dur: 0.45 },
  { beat: 3.5, midi: 67, dur: 0.45 },

  // "There is just one thing I need"
  { beat: 4.0, midi: 67, dur: 0.45 },
  { beat: 4.5, midi: 71, dur: 0.45 },
  { beat: 5.0, midi: 74, dur: 0.45 },
  { beat: 5.5, midi: 76, dur: 0.45 },
  { beat: 6.0, midi: 79, dur: 0.7 },
  { beat: 6.75, midi: 76, dur: 0.25 },
  { beat: 7.0, midi: 74, dur: 0.9 },

  // "Don't care about the presents"
  { beat: 8.0, midi: 76, dur: 0.45 },
  { beat: 8.5, midi: 74, dur: 0.45 },
  { beat: 9.0, midi: 72, dur: 0.45 },
  { beat: 9.5, midi: 67, dur: 0.45 },
  { beat: 10.0, midi: 72, dur: 0.45 },
  { beat: 10.5, midi: 75, dur: 0.45 },
  { beat: 11.0, midi: 79, dur: 0.45 },
  { beat: 11.5, midi: 75, dur: 0.45 },

  // "Underneath the Christmas tree"
  { beat: 12.0, midi: 74, dur: 0.45 },
  { beat: 12.5, midi: 71, dur: 0.45 },
  { beat: 13.0, midi: 67, dur: 0.45 },
  { beat: 13.5, midi: 69, dur: 0.45 },
  { beat: 14.0, midi: 71, dur: 0.7 },
  { beat: 14.75, midi: 69, dur: 0.25 },
  { beat: 15.0, midi: 67, dur: 0.9 },

  // "I just want you for my own"
  { beat: 16.0, midi: 71, dur: 0.45 },
  { beat: 16.5, midi: 71, dur: 0.45 },
  { beat: 17.0, midi: 71, dur: 0.45 },
  { beat: 17.5, midi: 75, dur: 0.45 },
  { beat: 18.0, midi: 78, dur: 0.45 },
  { beat: 18.5, midi: 76, dur: 0.45 },
  { beat: 19.0, midi: 74, dur: 0.45 },
  { beat: 19.5, midi: 71, dur: 0.45 },

  // "More than you could ever know"
  { beat: 20.0, midi: 72, dur: 0.45 },
  { beat: 20.5, midi: 72, dur: 0.45 },
  { beat: 21.0, midi: 72, dur: 0.45 },
  { beat: 21.5, midi: 75, dur: 0.45 },
  { beat: 22.0, midi: 79, dur: 0.45 },
  { beat: 22.5, midi: 76, dur: 0.45 },
  { beat: 23.0, midi: 74, dur: 0.9 },

  // "Make my wish come true"
  { beat: 24.0, midi: 79, dur: 0.7 },
  { beat: 24.75, midi: 78, dur: 0.45 },
  { beat: 25.25, midi: 76, dur: 0.45 },
  { beat: 26.0, midi: 74, dur: 0.7 },
  { beat: 26.75, midi: 72, dur: 0.45 },
  { beat: 27.25, midi: 71, dur: 0.65 },

  // "All I want for Christmas is you!"
  { beat: 28.0, midi: 69, dur: 0.45 },
  { beat: 28.5, midi: 71, dur: 0.45 },
  { beat: 29.0, midi: 72, dur: 0.45 },
  { beat: 29.5, midi: 74, dur: 0.45 },
  { beat: 30.0, midi: 71, dur: 0.45 },
  { beat: 30.5, midi: 69, dur: 0.45 },
  { beat: 31.0, midi: 67, dur: 0.95 },
  // Festive glockenspiel sparkle
  { beat: 31.0, midi: 79, dur: 0.25, vel: 0.5 },
  { beat: 31.25, midi: 83, dur: 0.25, vel: 0.5 },
  { beat: 31.5, midi: 86, dur: 0.25, vel: 0.5 },
  { beat: 31.75, midi: 91, dur: 0.4, vel: 0.6 },
];

export class AllIWantChristmasPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;

  private muted = false;
  private paused = false;

  private phase: 'intro' | 'loop' = 'intro';
  private stepIdx = 0;
  private nextEventTime = 0;

  private introSchedule: Array<{ timeBeat: number; fn: (when: number) => void }> = [];
  private loopSchedule: Array<{ timeBeat: number; fn: (when: number) => void }> = [];

  constructor() {
    this.buildSchedules();
  }

  private buildSchedules() {
    // Intro schedule (every 0.25 beat grid or event timestamps)
    const introEvents: Array<{ timeBeat: number; fn: (when: number) => void }> = [];
    for (const m of INTRO_MELODY) {
      introEvents.push({
        timeBeat: m.beat,
        fn: (w) => this.playCelesta(midiToFreq(m.midi), w, m.dur * INTRO_BEAT_SEC, (m.vel ?? 1) * 0.28),
      });
    }
    for (const c of INTRO_CHORDS) {
      // Shimmering ballad arpeggio
      c.notes.forEach((n, idx) => {
        introEvents.push({
          timeBeat: c.beat + idx * 0.14,
          fn: (w) => this.playPianoNote(midiToFreq(n), w, c.dur * INTRO_BEAT_SEC * 0.9, 0.12),
        });
      });
      introEvents.push({
        timeBeat: c.beat,
        fn: (w) => this.playBass(midiToFreq(c.bass), w, c.dur * INTRO_BEAT_SEC * 0.95, 0.18),
      });
    }
    // Gentle sleigh bell shimmer every 2 beats during intro
    for (let b = 0; b < INTRO_TOTAL_BEATS; b += 2) {
      introEvents.push({
        timeBeat: b,
        fn: (w) => this.playSleighBell(w, 0.045),
      });
    }
    introEvents.sort((a, b) => a.timeBeat - b.timeBeat);
    this.introSchedule = introEvents;

    // Upbeat loop schedule
    const loopEvents: Array<{ timeBeat: number; fn: (when: number) => void }> = [];
    for (const m of LOOP_MELODY) {
      loopEvents.push({
        timeBeat: m.beat,
        fn: (w) => this.playCelesta(midiToFreq(m.midi), w, m.dur * LOOP_BEAT_SEC, (m.vel ?? 1) * 0.3),
      });
    }
    for (const c of LOOP_CHORDS) {
      // Bouncy Motown piano comping on every beat
      for (let b = 0; b < c.dur; b++) {
        loopEvents.push({
          timeBeat: c.beat + b,
          fn: (w) => {
            c.notes.forEach((n) => this.playPianoNote(midiToFreq(n), w, LOOP_BEAT_SEC * 0.72, 0.095));
          },
        });
      }
      // Walking bass root-fifth-octave
      loopEvents.push({
        timeBeat: c.beat,
        fn: (w) => this.playBass(midiToFreq(c.bass), w, LOOP_BEAT_SEC * 1.4, 0.24),
      });
      loopEvents.push({
        timeBeat: c.beat + 1.5,
        fn: (w) => this.playBass(midiToFreq(c.bass + 7), w, LOOP_BEAT_SEC * 0.9, 0.2),
      });
      loopEvents.push({
        timeBeat: c.beat + 2.5,
        fn: (w) => this.playBass(midiToFreq(c.bass + 12), w, LOOP_BEAT_SEC * 0.9, 0.2),
      });
      loopEvents.push({
        timeBeat: c.beat + 3.5,
        fn: (w) => this.playBass(midiToFreq(c.bass + 7), w, LOOP_BEAT_SEC * 0.45, 0.18),
      });
    }
    // Motown drums + nonstop sleigh bells on every beat & eighth
    for (let b = 0; b < LOOP_TOTAL_BEATS; b++) {
      loopEvents.push({
        timeBeat: b,
        fn: (w) => this.playSleighBell(w, 0.07),
      });
      loopEvents.push({
        timeBeat: b + 0.5,
        fn: (w) => this.playSleighBell(w, 0.045),
      });
      if (b % 4 === 0 || b % 4 === 2.5 || b % 2 === 0) {
        loopEvents.push({
          timeBeat: b,
          fn: (w) => this.playKick(w, 0.22),
        });
      }
      if (b % 2 === 1) {
        loopEvents.push({
          timeBeat: b,
          fn: (w) => this.playSnare(w, 0.11),
        });
      }
    }
    loopEvents.sort((a, b) => a.timeBeat - b.timeBeat);
    this.loopSchedule = loopEvents;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 0.85;

    // Gentle festive room reverb via stereo impulse response
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * 1.4);
    const ir = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = ir;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.22;

    compressor.connect(masterGain);
    compressor.connect(convolver);
    convolver.connect(wetGain);
    wetGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Pre-build white noise buffer for sleigh bells & snare
    const nBuf = ctx.createBuffer(1, Math.floor(rate * 0.25), rate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nData.length; i++) {
      nData[i] = Math.random() * 2 - 1;
    }

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseBuffer = nBuf;
    this.nextEventTime = ctx.currentTime + 0.08;
    return ctx;
  }

  public async tryStart(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if (ctx.state !== 'running') return false;
    this.startLoop();
    return true;
  }

  private startLoop() {
    if (this.timerId !== null || !this.ctx) return;
    if (this.nextEventTime < this.ctx.currentTime) {
      this.nextEventTime = this.ctx.currentTime + 0.05;
    }
    this.timerId = window.setInterval(() => this.tick(), 40);
  }

  private stopLoop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private tick() {
    if (!this.ctx || this.paused || this.ctx.state !== 'running') return;
    const lookAhead = 0.18;
    const now = this.ctx.currentTime;

    while (true) {
      const list = this.phase === 'intro' ? this.introSchedule : this.loopSchedule;
      const beatSec = this.phase === 'intro' ? INTRO_BEAT_SEC : LOOP_BEAT_SEC;
      const totalBeats = this.phase === 'intro' ? INTRO_TOTAL_BEATS : LOOP_TOTAL_BEATS;

      if (this.stepIdx >= list.length) {
        this.nextEventTime += totalBeats * beatSec;
        this.phase = 'loop';
        this.stepIdx = 0;
        continue;
      }

      const ev = list[this.stepIdx];
      const eventAbsTime = this.nextEventTime + ev.timeBeat * beatSec;
      if (eventAbsTime > now + lookAhead) break;

      if (eventAbsTime >= now - 0.05) {
        ev.fn(Math.max(now, eventAbsTime));
      }
      this.stepIdx++;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) {
      this.stopLoop();
    } else if (!this.muted) {
      void this.tryStart();
    }
  }

  public restart() {
    this.phase = 'intro';
    this.stepIdx = 0;
    if (this.ctx) {
      this.nextEventTime = this.ctx.currentTime + 0.08;
    }
  }

  public dispose() {
    this.stopLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.noiseBuffer = null;
  }

  private playCelesta(freq: number, when: number, dur: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, when);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, when);
    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.25;

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.18, dur * 1.35));

    osc1.connect(gain);
    osc2.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);

    const stopAt = when + Math.max(0.2, dur * 1.4);
    osc1.start(when);
    osc2.start(when);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  private playPianoNote(freq: number, when: number, dur: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.18, dur));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(when);
    osc.stop(when + Math.max(0.2, dur) + 0.02);
  }

  private playBass(freq: number, when: number, dur: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.16, dur));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(when);
    osc.stop(when + Math.max(0.18, dur) + 0.02);
  }

  private playSleighBell(when: number, vol: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5600, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(vol, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.085);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);

    src.start(when);
    src.stop(when + 0.1);
  }

  private playKick(when: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.11);

    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(when);
    osc.stop(when + 0.15);
  }

  private playSnare(when: number, vol: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, when);
    bp.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);

    src.start(when);
    src.stop(when + 0.12);
  }
}

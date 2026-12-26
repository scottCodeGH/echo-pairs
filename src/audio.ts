import { makeSong, pitch, type Instrument, type Part, type Song } from './song';

/** A note that is about to sound, so the sand can move with it. */
export type Hit = { time: number; part: number; plate: number | null };

const LOOKAHEAD_SECONDS = 0.12;

/** The loudest sample allowed out. Anything under the knee passes unchanged. */
const CEILING = 0.96;
const KNEE = 0.7;

type Bus = { input: GainNode; output: GainNode; dispose: () => void };

export class Player {
  private song: Song = makeSong();
  private parts: Part[] = [];
  /** Parts that are sounding in the song. */
  readonly playing = new Set<number>();
  onHit: (hit: Hit) => void = () => {};

  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private songBus!: Bus;
  private preview: Bus | null = null;
  private step = 0;
  private nextStepTime = 0;
  private hushedUntil = 0;
  private ticker = 0;

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** True while the song is turned down so that one plate can be heard. */
  get hushed(): boolean {
    return this.now < this.hushedUntil;
  }

  get barSeconds(): number {
    return this.song.stepSeconds * 16;
  }

  get unlocked(): boolean {
    return this.ctx !== null;
  }

  /** Browsers only allow sound after a tap, so call this from the first one. */
  unlock(): void {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 12, attack: 0.003, release: 0.15 });
      // The limiter turns itself up by about 5 dB, so the next gain takes that back.
      // It also halves the level, because a shaper only accepts samples from -1 to 1.
      const trim = new GainNode(ctx, { gain: 0.58 / 2 });
      const ceiling = new WaveShaperNode(ctx, { curve: softCeiling(), oversample: '2x' });
      this.master = new GainNode(ctx, { gain: 0.8 });
      this.master.connect(limiter).connect(trim).connect(ceiling).connect(ctx.destination);
      this.noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.songBus = this.makeBus(this.songLevel());
      if (this.playing.size) this.start();
    }
    void this.ctx.resume();
  }

  /** Plays one part alone, from the first bar. The song goes quiet meanwhile. */
  playPreview(part: number, plate: number): void {
    if (!this.ctx) return;
    this.stopPreview();
    const bus = this.makeBus();
    this.preview = bus;
    const start = this.now + 0.03;
    this.hush(start + this.barSeconds);
    this.parts[part].notes.forEach(([step, tone, length]) => {
      const time = start + step * this.song.stepSeconds;
      this.playNote(bus.input, part, 0, tone, length, time);
      this.onHit({ time, part, plate });
    });
  }

  stopPreview(): void {
    if (!this.preview) return;
    const bus = this.preview;
    this.preview = null;
    bus.output.gain.setTargetAtTime(0, this.now, 0.02);
    setTimeout(bus.dispose, 200);
  }

  /** Brings the song back at once instead of waiting for a preview to end. */
  resumeSong(): void {
    this.hushedUntil = 0;
    if (!this.ctx) return;
    this.songBus.output.gain.cancelScheduledValues(this.now);
    this.songBus.output.gain.setTargetAtTime(1, this.now, 0.04);
  }

  addPart(part: number): void {
    this.playing.add(part);
    // Before the first tap there is nothing to play with, so unlock() starts it.
    if (this.ctx && !this.ticker) this.start();
  }

  private start(): void {
    this.step = 0;
    this.nextStepTime = this.now + 0.05;
    this.ticker = window.setInterval(() => this.schedule(), 25);
  }

  /** Stops everything and gets ready to build a different song. */
  load(parts: Part[], song: Song): void {
    clearInterval(this.ticker);
    this.ticker = 0;
    this.playing.clear();
    this.hushedUntil = 0;
    this.stopPreview();
    this.parts = parts;
    this.song = song;
    if (!this.ctx) return;
    const old = this.songBus;
    old.output.gain.cancelScheduledValues(this.now);
    old.output.gain.setTargetAtTime(0, this.now, 0.03);
    setTimeout(old.dispose, 300);
    this.songBus = this.makeBus(this.songLevel());
  }

  setHidden(hidden: boolean): void {
    if (hidden) void this.ctx?.suspend();
    else void this.ctx?.resume();
  }

  private schedule(): void {
    while (this.nextStepTime < this.now + LOOKAHEAD_SECONDS) {
      const bar = Math.floor(this.step / 16);
      for (const part of this.playing) {
        for (const [step, tone, length] of this.parts[part].notes) {
          if (step !== this.step % 16) continue;
          this.playNote(this.songBus.input, part, bar, tone, length, this.nextStepTime);
          this.onHit({ time: this.nextStepTime, part, plate: null });
        }
      }
      this.step++;
      this.nextStepTime += this.song.stepSeconds;
    }
  }

  /** Two sets of drums or two basses hit together, so those songs play softer. */
  private songLevel(): number {
    const heavy = this.parts.filter(({ instrument }) => instrument === 'drums' || instrument === 'bass').length;
    return Math.min(1, Math.sqrt(2 / Math.max(heavy, 1)));
  }

  private hush(until: number): void {
    this.hushedUntil = until;
    const gain = this.songBus.output.gain;
    gain.cancelScheduledValues(this.now);
    gain.setTargetAtTime(0, this.now, 0.02);
    gain.setTargetAtTime(1, until, 0.05);
  }

  /** A mix bus with its own echo, so stopping it also stops its echoes. */
  private makeBus(level = 1): Bus {
    const ctx = this.ctx!;
    const input = new GainNode(ctx, { gain: level });
    const output = new GainNode(ctx);
    const delay = new DelayNode(ctx, { delayTime: this.song.stepSeconds * 3 });
    const feedback = new GainNode(ctx, { gain: 0.3 });
    const wet = new GainNode(ctx, { gain: 0.22 });
    const highpass = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 500 });
    input.connect(output);
    input.connect(highpass).connect(delay).connect(wet).connect(output);
    delay.connect(feedback).connect(delay);
    output.connect(this.master);
    return { input, output, dispose: () => [input, highpass, delay, feedback, wet, output].forEach((n) => n.disconnect()) };
  }

  private playNote(out: AudioNode, part: number, bar: number, tone: number, length: number, time: number): void {
    const { instrument } = this.parts[part];
    const seconds = length * this.song.stepSeconds;
    if (instrument === 'drums') return tone === 0 ? this.kick(out, time) : this.snare(out, time);
    if (instrument === 'shaker') return this.shake(out, time, tone === 1);
    const midi = pitch(this.song, instrument, bar, tone);
    this.pitched(instrument, out, 440 * 2 ** ((midi - 69) / 12), time, seconds);
  }

  /** A gain that rises quickly and dies away. Every sound here uses one. */
  private envelope(out: AudioNode | AudioParam, time: number, level: number, decay: number, attack = 0.004): GainNode {
    const gain = new GainNode(this.ctx!, { gain: 0 });
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
    gain.connect(out as AudioNode);
    return gain;
  }

  private tone(out: AudioNode, type: OscillatorType, frequency: number, time: number, seconds: number): OscillatorNode {
    const osc = new OscillatorNode(this.ctx!, { type, frequency });
    osc.connect(out);
    osc.start(time);
    osc.stop(time + seconds + 0.05);
    return osc;
  }

  private hiss(out: AudioNode, type: BiquadFilterType, frequency: number, time: number, seconds: number): void {
    const source = new AudioBufferSourceNode(this.ctx!, { buffer: this.noise });
    source.connect(new BiquadFilterNode(this.ctx!, { type, frequency })).connect(out);
    source.start(time, Math.random() * 0.2, seconds + 0.05);
  }

  private kick(out: AudioNode, time: number): void {
    const osc = this.tone(this.envelope(out, time, 0.9, 0.3), 'sine', 150, time, 0.3);
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.09);
  }

  private snare(out: AudioNode, time: number): void {
    this.hiss(this.envelope(out, time, 0.45, 0.16), 'highpass', 1400, time, 0.16);
    this.tone(this.envelope(out, time, 0.3, 0.1), 'triangle', 190, time, 0.1);
  }

  private shake(out: AudioNode, time: number, accent: boolean): void {
    this.hiss(this.envelope(out, time, accent ? 0.7 : 0.34, accent ? 0.09 : 0.05, 0.012), 'highpass', 6000, time, 0.12);
  }

  private pitched(instrument: Instrument, out: AudioNode, frequency: number, time: number, seconds: number): void {
    const ctx = this.ctx!;
    if (instrument === 'bass') {
      const amp = this.envelope(out, time, 0.38, seconds + 0.12);
      const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700, Q: 2 });
      lowpass.connect(amp);
      this.tone(lowpass, 'sawtooth', frequency, time, seconds + 0.12);
      this.tone(amp, 'sine', frequency, time, seconds + 0.12);
    } else if (instrument === 'keys') {
      const amp = this.envelope(out, time, 0.17, seconds + 0.35, 0.008);
      this.tone(amp, 'triangle', frequency, time, seconds + 0.35);
      this.tone(amp, 'sine', frequency * 2.003, time, seconds + 0.35);
    } else if (instrument === 'bells') {
      // A fast sine bending a slower one gives the metallic edge of a bell.
      const carrier = this.tone(this.envelope(out, time, 0.36, 0.9), 'sine', frequency, time, 0.9);
      const bend = this.envelope(carrier.frequency, time, frequency * 1.6, 0.35);
      this.tone(bend, 'sine', frequency * 3.5, time, 0.9);
    } else {
      const lowpass = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 5 });
      lowpass.frequency.setValueAtTime(4200, time);
      lowpass.frequency.exponentialRampToValueAtTime(500, time + 0.16);
      lowpass.connect(this.envelope(out, time, 0.42, 0.26));
      this.tone(lowpass, 'sawtooth', frequency, time, 0.26);
    }
  }
}

/** Bends peaks above the knee so that they never pass the ceiling. */
function softCeiling(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  const room = CEILING - KNEE;
  for (let i = 0; i < curve.length; i++) {
    const sample = (i / (curve.length - 1)) * 4 - 2;
    const size = Math.abs(sample);
    curve[i] = size <= KNEE ? sample : Math.sign(sample) * (KNEE + room * Math.tanh((size - KNEE) / room));
  }
  return curve;
}

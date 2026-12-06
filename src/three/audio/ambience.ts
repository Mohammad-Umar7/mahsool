import type { SoundState } from "../engine";

/**
 * The sound of the farm, made in the browser with no audio files: wind in the
 * fronds, water running into the basin, birds by day, crickets by night, and
 * your own steps on the sand.
 */
export class Ambience {
  private readonly context: AudioContext;
  private readonly master: GainNode;
  private readonly noise: AudioBuffer;
  private readonly wind: { filter: BiquadFilterNode; gain: GainNode };
  private readonly rustle: GainNode;
  private readonly water: GainNode;
  private readonly crickets: GainNode;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private stepDistance = 0;
  private nextBird = 2;
  private clock = 0;
  private disposed = false;

  constructor() {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.context = new Context();
    const context = this.context;

    this.master = context.createGain();
    this.master.gain.value = 0;
    this.master.connect(context.destination);

    // Two seconds of noise, looped, is the raw material for wind, water and steps.
    this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = this.noise.getChannelData(0);
    let brown = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.04 * white) / 1.04;
      data[index] = white * 0.35 + brown * 2.2;
    }

    const loop = (): AudioBufferSourceNode => {
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      source.start(0, Math.random() * 1.5);
      this.sources.push(source);
      return source;
    };

    // Wind: low, slow, always there.
    const windFilter = context.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.4;
    const windGain = context.createGain();
    windGain.gain.value = 0.16;
    loop().connect(windFilter).connect(windGain).connect(this.master);
    this.wind = { filter: windFilter, gain: windGain };

    // Fronds: a dry hiss that comes with the gusts.
    const rustleFilter = context.createBiquadFilter();
    rustleFilter.type = "bandpass";
    rustleFilter.frequency.value = 3100;
    rustleFilter.Q.value = 0.6;
    this.rustle = context.createGain();
    this.rustle.gain.value = 0;
    loop().connect(rustleFilter).connect(this.rustle).connect(this.master);

    // Water falling into the basin.
    const waterHigh = context.createBiquadFilter();
    waterHigh.type = "highpass";
    waterHigh.frequency.value = 1100;
    const waterBand = context.createBiquadFilter();
    waterBand.type = "bandpass";
    waterBand.frequency.value = 2300;
    waterBand.Q.value = 0.9;
    this.water = context.createGain();
    this.water.gain.value = 0;
    loop().connect(waterHigh).connect(waterBand).connect(this.water).connect(this.master);

    // Crickets: a high tone chopped into a trill.
    const tone = context.createOscillator();
    tone.type = "sine";
    tone.frequency.value = 4350;
    const trill = context.createGain();
    trill.gain.value = 0.5;
    const chop = context.createOscillator();
    chop.type = "square";
    chop.frequency.value = 27;
    const chopDepth = context.createGain();
    chopDepth.gain.value = 0.5;
    chop.connect(chopDepth).connect(trill.gain);
    this.crickets = context.createGain();
    this.crickets.gain.value = 0;
    tone.connect(trill).connect(this.crickets).connect(this.master);
    tone.start();
    chop.start();
    this.sources.push(tone, chop);
  }

  /** Browsers only allow sound after a tap; call this from the button. */
  async setEnabled(on: boolean): Promise<void> {
    if (this.disposed) return;
    const now = this.context.currentTime;
    if (on) {
      if (this.context.state === "suspended") await this.context.resume();
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.85, now, 0.5);
    } else {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  update(state: SoundState, dt: number): void {
    if (this.disposed || this.context.state !== "running") return;
    this.clock += dt;
    const now = this.context.currentTime;
    const gust = 0.5 + 0.5 * Math.sin(this.clock * 0.23) * Math.sin(this.clock * 0.071 + 1.3);

    this.wind.filter.frequency.setTargetAtTime(320 + gust * 380, now, 0.4);
    this.wind.gain.gain.setTargetAtTime(0.1 + gust * 0.12, now, 0.4);
    this.rustle.gain.setTargetAtTime(Math.max(0, gust - 0.35) * 0.05, now, 0.3);
    this.water.gain.setTargetAtTime(state.water * state.water * 0.16 * (0.85 + 0.15 * Math.sin(this.clock * 11)), now, 0.2);
    this.crickets.gain.setTargetAtTime(Math.max(0, state.night - 0.35) * 0.03, now, 0.8);

    // Steps: one soft crunch every 75 cm.
    if (state.walking && state.speed > 0.6) {
      this.stepDistance += state.speed * dt;
      if (this.stepDistance > 0.75) {
        this.stepDistance = 0;
        this.step();
      }
    }

    // Birds by day, at uneven intervals.
    if (state.night < 0.4 && this.clock > this.nextBird) {
      this.nextBird = this.clock + 2.5 + Math.random() * 6;
      this.chirp();
    }
  }

  private step(): void {
    const context = this.context;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 520 + Math.random() * 380;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now, Math.random() * 1.5, 0.2);
  }

  private chirp(): void {
    const context = this.context;
    const pan = context.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(this.master);
    const notes = 2 + Math.floor(Math.random() * 4);
    const base = 2600 + Math.random() * 1500;
    let at = context.currentTime + 0.05;
    for (let note = 0; note < notes; note += 1) {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      const gain = context.createGain();
      const length = 0.06 + Math.random() * 0.07;
      oscillator.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.25), at);
      oscillator.frequency.exponentialRampToValueAtTime(base * (1.15 + Math.random() * 0.4), at + length * 0.55);
      oscillator.frequency.exponentialRampToValueAtTime(base * 0.95, at + length);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.035, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
      oscillator.connect(gain).connect(pan);
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
      at += length + 0.04 + Math.random() * 0.09;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    void this.context.close();
  }
}

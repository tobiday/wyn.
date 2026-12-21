/**
 * Procedural Christmas ambience using the Web Audio API.
 * Audio is started only after an explicit user gesture.
 */
export class ChristmasAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.music = null;
    this.sfx = null;
    this.playing = false;
    this.timer = null;
    this.step = 0;
    this.volume = 0.35;
    this.wind = null;
    this.windGain = null;
    this.notes = [
      [659.25, 783.99, 987.77], [587.33, 739.99, 880],
      [523.25, 659.25, 783.99], [587.33, 698.46, 880],
      [659.25, 783.99, 987.77], [783.99, 987.77, 1174.66],
      [698.46, 880, 1046.5], [587.33, 739.99, 880]
    ];
  }

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Web Audio API không được hỗ trợ.');

    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.music = this.ctx.createGain();
    this.sfx = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.music.gain.value = 0;
    this.sfx.gain.value = 0.8;
    this.music.connect(this.master);
    this.sfx.connect(this.master);
    this.master.connect(this.ctx.destination);
    await this.ctx.resume();
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value) || 0));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  tone(frequency, startAt, duration, peak, destination, type = 'sine') {
    if (!this.ctx || !destination) return;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    filter.type = 'lowpass';
    filter.frequency.value = 4200;
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), startAt + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.03);
    oscillator.onended = () => {
      oscillator.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  async play() {
    await this.init();
    if (this.playing) return;
    this.playing = true;
    const now = this.ctx.currentTime;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setValueAtTime(this.music.gain.value, now);
    this.music.gain.linearRampToValueAtTime(0.72, now + 2);
    this.startWind();
    this.step = 0;
    this.next();
    this.timer = window.setInterval(() => this.next(), 720);
  }

  next() {
    if (!this.ctx || !this.playing) return;
    const chord = this.notes[Math.floor(this.step / 4) % this.notes.length];
    const note = chord[this.step % 3];
    const now = this.ctx.currentTime + 0.015;
    this.tone(note, now, 0.85, 0.12, this.music);
    if (this.step % 4 === 0) {
      this.tone(chord[0] / 2, now, 1.5, 0.075, this.music, 'triangle');
      this.tone(chord[1] / 2, now + 0.025, 1.3, 0.045, this.music);
    }
    if (this.step % 2 === 0) this.tone(note * 2, now + 0.04, 0.55, 0.025, this.music);
    this.step += 1;
  }

  startWind() {
    if (!this.ctx) return;
    if (this.wind) {
      if (this.windGain) this.windGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 1.2);
      return;
    }
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * 0.22;

    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 360;
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.music);
    source.start();
    gain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 1.2);
    this.wind = source;
    this.windGain = gain;
  }

  async pause() {
    if (!this.ctx || !this.playing) return;
    this.playing = false;
    window.clearInterval(this.timer);
    this.timer = null;
    const now = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(0, now, 0.18);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.18);
  }

  bell() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [1, 2.76, 5.4].forEach((ratio, index) => {
      this.tone(880 * ratio, now + index * 0.012, 2.1 - index * 0.2, 0.11 / (index + 1), this.sfx);
    });
  }

  sparkle() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [1318.5, 1760, 2093].forEach((frequency, index) => {
      this.tone(frequency, now + index * 0.075, 0.45, 0.05, this.sfx);
    });
  }

  async toggle() {
    if (this.playing) {
      await this.pause();
      return false;
    }
    await this.play();
    return true;
  }

  async dispose() {
    await this.pause();
    if (this.wind) {
      try { this.wind.stop(); } catch (_) { /* already stopped */ }
      this.wind.disconnect();
      this.wind = null;
    }
    if (this.ctx) await this.ctx.close();
    this.ctx = null;
  }
}

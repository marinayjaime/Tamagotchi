// Sonido sintetizado en el dispositivo: no hay archivos de audio. Efectos cortos y un ambiente por bioma.
const N = (start, duration, from, to, gain, noise = 0, vibrato = 0) => ({ start, duration, from, to, gain, noise, vibrato });
const EFFECTS = {
  tap: [N(0, .06, 720, 540, .35)],
  pop: [N(0, .09, 420, 900, .4)],
  soft: [N(0, .16, 300, 240, .3)],
  chirp: [N(0, .11, 880, 1320, .34, 0, 18), N(.12, .14, 1180, 1560, .3, 0, 22)],
  sad: [N(0, .22, 620, 470, .3, 0, 10), N(.24, .3, 480, 360, .26, 0, 10)],
  munch: [N(0, .07, 240, 170, .34, .5), N(.13, .07, 260, 180, .34, .5), N(.26, .08, 230, 160, .3, .5)],
  gulp: [N(0, .1, 300, 520, .34), N(.15, .1, 320, 560, .3)],
  splash: [N(0, .3, 900, 300, .2, .9), N(.05, .12, 700, 1100, .2)],
  sparkle: [N(0, .14, 1568, 1568, .22), N(.08, .16, 2093, 2093, .2), N(.16, .24, 2637, 2637, .18)],
  beat: [N(0, .05, 180, 120, .22)],
  note0: [N(0, .32, 523, 523, .3)],
  note1: [N(0, .32, 659, 659, .3)],
  note2: [N(0, .32, 784, 784, .3)],
  coin: [N(0, .08, 1319, 1319, .26), N(.07, .2, 1760, 1760, .24)],
  levelUp: [N(0, .16, 523, 523, .28), N(.13, .16, 659, 659, .28), N(.26, .16, 784, 784, .28), N(.39, .5, 1047, 1047, .3, 0, 6)],
  hatch: [N(0, .07, 300, 200, .4, .8), N(.16, .07, 340, 220, .4, .8), N(.42, .2, 660, 990, .3), N(.6, .2, 880, 1320, .3), N(.8, .6, 1320, 1320, .28, 0, 8)],
  sleep: [N(0, .4, 523, 494, .2), N(.36, .6, 392, 370, .2)],
  bird: [N(0, .07, 2400, 3000, .2), N(.1, .07, 2600, 3200, .2), N(.22, .12, 3000, 2500, .18)],
  cricket: [0, 1, 2, 3, 4].map(i => N(i * .07, .04, 4200, 4200, .12)),
  chime: [N(0, 1.2, 1568, 1568, .1), N(.18, 1.4, 2349, 2349, .08)],
};
const VOICE = new Set(['chirp', 'sad']);

export class Sound {
  constructor() {
    this.context = null;
    this.buffers = {};
    this.settings = { soundEnabled: true, effectsVolume: .8, voiceVolume: .8, ambienceVolume: .6 };
    this.biome = null;
    this.night = false;
  }

  /** Los navegadores solo permiten audio tras un toque. */
  unlock() {
    if (this.context) { if (this.context.state !== 'running') this.context.resume().catch(() => {}); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.context = new Context();
    this.master = this.context.createGain();
    this.master.connect(this.context.destination);
    this.apply(this.settings);
    this.startAmbience();
    setInterval(() => this.wildlife(), 4000);
  }

  pause(hidden) {
    if (this.context) (hidden ? this.context.suspend() : this.context.resume()).catch(() => {});
  }

  apply(settings) {
    this.settings = settings;
    if (this.master) this.master.gain.value = settings.soundEnabled ? 1 : 0;
    this.updateAmbience();
  }

  render(name) {
    const list = EFFECTS[name], rate = this.context.sampleRate;
    const total = Math.max(...list.map(n => n.start + n.duration)) + .05;
    const buffer = this.context.createBuffer(1, Math.ceil(total * rate), rate), out = buffer.getChannelData(0);
    for (const note of list) {
      const first = Math.floor(note.start * rate), count = Math.floor(note.duration * rate);
      let phase = 0;
      for (let n = 0; n < count && first + n < out.length; n++) {
        const t = n / Math.max(1, count);
        let f = note.from + (note.to - note.from) * t;
        if (note.vibrato) f += Math.sin(n / rate * 2 * Math.PI * 9) * note.vibrato;
        phase += 2 * Math.PI * f / rate;
        const tone = Math.sin(phase) * .8 + Math.sin(phase * 2) * .15 + Math.sin(phase * 3) * .05;
        const white = Math.random() * 2 - 1;
        out[first + n] += (tone * (1 - note.noise) + white * note.noise) * note.gain * Math.min(1, t / .08) * Math.pow(1 - t, 1.6);
      }
    }
    return buffer;
  }

  play(name, volume = null) {
    if (!this.context || !this.settings.soundEnabled || !EFFECTS[name] || document.hidden) return;
    const gain = this.context.createGain();
    gain.gain.value = volume ?? (VOICE.has(name) ? this.settings.voiceVolume : this.settings.effectsVolume);
    const source = this.context.createBufferSource();
    source.buffer = this.buffers[name] ??= this.render(name);
    source.connect(gain).connect(this.master);
    source.start();
  }

  // Ambiente: viento y agua son ruido filtrado; pájaros, grillos y campanillas suenan de vez en cuando.
  startAmbience() {
    const rate = this.context.sampleRate, buffer = this.context.createBuffer(1, rate * 4, rate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const layer = (type, frequency, q, lfoRate, depth) => {
      const source = this.context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      const filter = this.context.createBiquadFilter();
      filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
      const gain = this.context.createGain(); gain.gain.value = 0;
      const swell = this.context.createGain(); swell.gain.value = 1 - depth;
      const lfo = this.context.createOscillator(); lfo.frequency.value = lfoRate;
      const amount = this.context.createGain(); amount.gain.value = depth;
      lfo.connect(amount).connect(swell.gain); lfo.start();
      source.connect(filter).connect(swell).connect(gain).connect(this.master);
      source.start();
      return { filter, gain };
    };
    this.wind = layer('lowpass', 420, .6, .07, .45);
    this.water = layer('bandpass', 900, .7, .13, .5);
    this.updateAmbience();
  }

  setBiome(biome, night) {
    if (this.biome === biome && this.night === night) return;
    this.biome = biome; this.night = night;
    this.updateAmbience();
  }

  updateAmbience() {
    if (!this.wind) return;
    const volume = this.settings.ambienceVolume, now = this.context.currentTime;
    this.wind.filter.frequency.value = this.biome?.windTone ?? 420;
    this.wind.gain.gain.setTargetAtTime((this.biome?.wind ?? 0) * volume * .16, now, 1);
    this.water.gain.gain.setTargetAtTime((this.biome?.water ?? 0) * volume * .13, now, 1);
  }

  wildlife() {
    if (!this.biome) return;
    const volume = this.settings.ambienceVolume * .3;
    if (!this.night && Math.random() < this.biome.birds * .6) this.play('bird', volume);
    if (this.night && Math.random() < this.biome.crickets) this.play('cricket', volume);
    if (Math.random() < this.biome.chimes * .3) this.play('chime', volume);
  }
}

/** Respuesta háptica. iOS no tiene `vibrate`: se usa el interruptor nativo, que vibra al cambiar (iOS 17.4 o posterior). */
let hapticLabel = null;
export function haptic(enabled, pattern = 12) {
  if (!enabled) return;
  if (navigator.vibrate) { navigator.vibrate(pattern); return; }
  if (!hapticLabel) {
    hapticLabel = document.createElement('label');
    hapticLabel.hidden = true;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    hapticLabel.append(input);
    document.body.append(hapticLabel);
  }
  hapticLabel.click();
}

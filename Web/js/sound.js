// Sonido sintetizado en el dispositivo: no hay archivos de audio.
// Una caja de música compone en directo una melodía tranquila para cada bioma; los efectos son cortos, redondos y con algo de sala.

// Una nota: [inicio, duración, tono inicial, tono final, volumen, extras]. Extras: noise (0-1), tone (filtro del ruido, Hz), drops (cuántas gotas sueltas, entre los dos tonos), grains (cuántos granos secos: semillas, tierra suelta), attack (segundos que tarda en llegar), wave ('bell' | 'voice' | 'soft'), vib, trem.
const EFFECTS = {
  tap: [[0, .09, 620, 520, .16]], soft: [[0, .2, 392, 392, .14], [.05, .22, 523, 523, .1]], pop: [[0, .07, 380, 820, .16]],
  // Pisadas: una almohadilla que se posa, casi inaudible. En casa, tela y madera; fuera, hierba.
  step: [[0, .1, 0, 0, .03, { noise: 1, tone: 340, attack: .03 }], [.008, .08, 104, 84, .02, { attack: .018 }]], grass: [[0, .13, 0, 0, .036, { noise: 1, tone: 1300, attack: .05 }], [.05, .1, 0, 0, .022, { noise: 1, tone: 900, attack: .04 }]],
  chirp: [[0, .16, 620, 840, .2, { wave: 'voice', vib: 10 }], [.17, .22, 760, 990, .19, { wave: 'voice', vib: 12 }]],
  thanks: [[0, .13, 620, 760, .2, { wave: 'voice', vib: 8 }], [.15, .13, 700, 860, .2, { wave: 'voice', vib: 8 }], [.31, .38, 820, 1130, .22, { wave: 'voice', vib: 16 }], [.1, .7, 1047, 1047, .07, { wave: 'bell' }], [.24, .7, 1319, 1319, .07, { wave: 'bell' }], [.38, 1, 1568, 1568, .07, { wave: 'bell' }]],
  purr: [[0, .85, 165, 185, .3, { wave: 'soft', trem: 23 }], [.1, .3, 590, 720, .1, { wave: 'voice', vib: 9 }]],
  sad: [[0, .3, 560, 450, .17, { wave: 'voice', vib: 7 }], [.32, .45, 470, 350, .16, { wave: 'voice', vib: 7 }]],
  munch: [[0, .06, 0, 0, .15, { noise: 1, tone: 1000 }], [.01, .08, 230, 150, .13], [.12, .05, 0, 0, .1, { noise: 1, tone: 800 }], [.13, .07, 200, 140, .11]],
  gulp: [[0, .11, 250, 430, .2], [.2, .1, 270, 470, .16]],
  splash: [[0, .16, 210, 120, .12], [0, .5, 420, 1500, .13, { drops: 13 }], [0, .16, 0, 0, .05, { noise: 1, tone: 700 }]],
  shake: [[0, .8, 900, 2600, .1, { drops: 24 }], [0, .7, 0, 0, .05, { noise: 1, tone: 800, trem: 13 }], [.3, .3, 640, 900, .12, { wave: 'voice', vib: 20 }]],
  flush: [[0, 1.1, 240, 620, .1, { drops: 16 }], [0, 1, 0, 0, .05, { noise: 1, tone: 420, trem: 5 }], [.55, .13, 210, 330, .12], [.74, .12, 230, 370, .13], [.92, .12, 260, 430, .13], [1.1, .16, 300, 560, .12]],
  plop: [[0, .1, 190, 90, .3], [.05, .12, 320, 150, .14], [.02, .1, 0, 0, .12, { noise: 1, tone: 500 }]], rub: [[0, .1, 480, 640, .07, { wave: 'soft' }], [0, .1, 0, 0, .05, { noise: 1, tone: 900 }], [.02, .12, 900, 2000, .06, { drops: 3 }]], pat: [[0, .09, 170, 100, .2], [0, .07, 0, 0, .1, { noise: 1, tone: 600 }]],
  drip: [[0, 1.5, 520, 1300, .13, { drops: 5 }]],
  boing: [[0, .2, 300, 520, .15], [.02, .22, 600, 1040, .04]], hop: [[0, .17, 294, 440, .045, { wave: 'soft' }]],
  rise: [[0, 1.3, 392, 392, .08, { wave: 'bell' }], [.14, 1.2, 523, 523, .08, { wave: 'bell' }], [.28, 1.2, 659, 659, .08, { wave: 'bell' }], [.42, 1.2, 784, 784, .08, { wave: 'bell' }], [.56, 1.8, 1175, 1175, .07, { wave: 'bell' }]],
  sparkle: [[0, .7, 1047, 1047, .1, { wave: 'bell' }], [.09, .7, 1319, 1319, .1, { wave: 'bell' }], [.18, 1, 1568, 1568, .1, { wave: 'bell' }], [.27, 1.2, 2093, 2093, .07, { wave: 'bell' }]],
  // Trabajos y aficiones: ruido corto y sordo, nunca un golpe seco.
  // Cavar: la tierra se abre despacio y caen terrones. Sembrar: las semillas gotean en la tierra con tres notas de la caja de música.
  dig: [[0, .24, 0, 0, .06, { noise: 1, tone: 360, attack: .07 }], [.05, .22, 300, 620, .06, { grains: 12 }]],
  sow: [[0, .42, 620, 1250, .05, { grains: 9 }], [0, .6, 659, 659, .05, { wave: 'bell' }], [.13, .6, 784, 784, .05, { wave: 'bell' }], [.26, .9, 988, 988, .055, { wave: 'bell' }], [.34, .24, 0, 0, .035, { noise: 1, tone: 320, attack: .08 }]],
  seeds: [[0, .36, 560, 1150, .035, { grains: 6 }], [.2, .16, 0, 0, .02, { noise: 1, tone: 320, attack: .06 }]],
  rustle: [[0, .2, 0, 0, .026, { noise: 1, tone: 2100, attack: .07 }], [.1, .22, 0, 0, .02, { noise: 1, tone: 1600, attack: .08 }]], brush: [[0, .36, 0, 0, .05, { noise: 1, tone: 1000, attack: .14 }]],
  // Faenas con el dedo: cada hueco terminado sube un escalón de la pentatónica, con un toque de madera debajo.
  rise0: [[0, .5, 523, 523, 0.12, { wave: 'bell' }], [0, .07, 130, 104, .1, { wave: 'soft' }]], rise1: [[0, .5, 587, 587, 0.115, { wave: 'bell' }], [0, .07, 146, 117, .1, { wave: 'soft' }]], rise2: [[0, .5, 659, 659, 0.11, { wave: 'bell' }], [0, .07, 164, 131, .1, { wave: 'soft' }]], rise3: [[0, .5, 784, 784, 0.105, { wave: 'bell' }], [0, .07, 196, 156, .1, { wave: 'soft' }]], rise4: [[0, .5, 880, 880, 0.1, { wave: 'bell' }], [0, .07, 220, 176, .1, { wave: 'soft' }]], rise5: [[0, .5, 1047, 1047, 0.095, { wave: 'bell' }], [0, .07, 261, 209, .1, { wave: 'soft' }]], rise6: [[0, .5, 1175, 1175, 0.09, { wave: 'bell' }], [0, .07, 293, 235, .1, { wave: 'soft' }]], rise7: [[0, .5, 1319, 1319, 0.085, { wave: 'bell' }], [0, .07, 329, 263, .1, { wave: 'soft' }]], rise8: [[0, .5, 1568, 1568, 0.08, { wave: 'bell' }], [0, .07, 392, 313, .1, { wave: 'soft' }]], rise9: [[0, .5, 1760, 1760, 0.075, { wave: 'bell' }], [0, .07, 440, 352, .1, { wave: 'soft' }]], rise10: [[0, .5, 2093, 2093, 0.07, { wave: 'bell' }], [0, .07, 523, 418, .1, { wave: 'soft' }]], rise11: [[0, .5, 2349, 2349, 0.065, { wave: 'bell' }], [0, .07, 587, 469, .1, { wave: 'soft' }]],
  pull: [[0, .16, 170, 290, .05, { wave: 'soft' }]], pluckout: [[0, .08, 260, 740, .17], [.03, .2, 380, 900, .05, { grains: 7 }]], basket: [[0, .09, 200, 140, .12], [.01, .12, 420, 700, .04, { grains: 4 }]], trickle: [[0, .45, 620, 1500, .05, { drops: 4 }]],
  finish: [[0, .7, 784, 784, .1, { wave: 'bell' }], [.08, .7, 988, 988, .1, { wave: 'bell' }], [.16, .8, 1175, 1175, .1, { wave: 'bell' }], [.24, 1.3, 1568, 1568, .11, { wave: 'bell' }], [.24, 1.3, 784, 784, .06, { wave: 'bell' }]],
  swish: [[0, .24, 0, 0, .045, { noise: 1, tone: 900, attack: .1 }]], simmer: [[0, .7, 260, 520, .06, { drops: 5 }]], page: [[0, .22, 0, 0, .03, { noise: 1, tone: 1400, attack: .08 }]],
  pluck0: [[0, .8, 392, 392, .12, { wave: 'bell' }]], pluck1: [[0, .8, 440, 440, .12, { wave: 'bell' }]], pluck2: [[0, .8, 523, 523, .12, { wave: 'bell' }]], pluck3: [[0, .8, 587, 587, .12, { wave: 'bell' }]], pluck4: [[0, .8, 659, 659, .12, { wave: 'bell' }]],
  // Estanque y cocina: la rana hace la nota con un croar corto debajo; el carrete, madera pequeña.
  frog0: [[0, .13, 196, 208, .16, { wave: 'soft' }], [.02, .7, 392, 392, .13, { wave: 'bell' }]], frog1: [[0, .13, 220, 233, .16, { wave: 'soft' }], [.02, .7, 440, 440, .13, { wave: 'bell' }]], frog2: [[0, .13, 262, 277, .16, { wave: 'soft' }], [.02, .7, 523, 523, .13, { wave: 'bell' }]], frog3: [[0, .13, 294, 311, .16, { wave: 'soft' }], [.02, .7, 587, 587, .13, { wave: 'bell' }]], frog4: [[0, .13, 330, 349, .16, { wave: 'soft' }], [.02, .7, 659, 659, .13, { wave: 'bell' }]],
  scrub: [[0, .16, 0, 0, .035, { noise: 1, tone: 1500, attack: .05 }], [.05, .12, 520, 900, .03, { drops: 2 }]],
  croak: [[0, .1, 150, 120, .14, { wave: 'soft' }], [.12, .14, 130, 95, .14, { wave: 'soft' }]], peck: [[0, .06, 520, 380, .07, { wave: 'soft' }]], bite: [[0, .16, 330, 150, .2, { wave: 'soft' }], [.04, .5, 1175, 1175, .1, { wave: 'bell' }]], tug: [[0, .2, 120, 210, .16, { wave: 'soft' }]],
  reel: [[0, .035, 420, 330, .085, { wave: 'soft' }]], snap: [[0, .05, 880, 240, .15, { wave: 'soft' }], [.05, .3, 300, 140, .08, { wave: 'soft' }]], dart: [[0, .22, 0, 0, .04, { noise: 1, tone: 800, attack: .05 }], [0, .2, 420, 900, .04, { drops: 4 }]],
  chop: [[0, .07, 210, 120, .2, { wave: 'soft' }], [0, .05, 0, 0, .05, { noise: 1, tone: 1300, attack: .004 }]], sizzle: [[0, .7, 0, 0, .05, { noise: 1, tone: 2600, attack: .1 }]], fanfare: [[0, .5, 659, 659, .11, { wave: 'bell' }], [.1, .5, 784, 784, .11, { wave: 'bell' }], [.2, 1, 1047, 1047, .12, { wave: 'bell' }]],
  coin: [[0, .5, 988, 988, .13, { wave: 'bell' }], [.08, .8, 1319, 1319, .13, { wave: 'bell' }]],
  levelUp: [[0, .7, 523, 523, .14, { wave: 'bell' }], [.13, .7, 659, 659, .14, { wave: 'bell' }], [.26, .7, 784, 784, .14, { wave: 'bell' }], [.39, 1.4, 1047, 1047, .15, { wave: 'bell' }], [.39, 1.4, 1319, 1319, .08, { wave: 'bell' }]],
  knock: [[0, .06, 240, 170, .16], [.15, .06, 260, 180, .13]], crack: [[0, .05, 900, 520, .14], [0, .03, 0, 0, .14, { noise: 1, tone: 2000 }], [.35, .05, 980, 560, .14], [.35, .03, 0, 0, .14, { noise: 1, tone: 2200 }], [.75, .06, 860, 480, .16], [.75, .04, 0, 0, .16, { noise: 1, tone: 1900 }], [1.35, .08, 760, 380, .18], [1.35, .08, 0, 0, .16, { noise: 1, tone: 1500 }], [1.4, .2, 330, 660, .12]],
  birth: [[0, .9, 659, 659, .13, { wave: 'bell' }], [.14, .9, 784, 784, .13, { wave: 'bell' }], [.28, .9, 988, 988, .13, { wave: 'bell' }], [.42, 1.8, 1319, 1319, .14, { wave: 'bell' }], [.9, .2, 640, 860, .2, { wave: 'voice', vib: 12 }], [1.15, .45, 760, 1080, .2, { wave: 'voice', vib: 18 }]],
  hatch: [[0, .9, 784, 784, .1, { wave: 'bell' }]], sleep: [[0, 1.2, 523, 523, .1, { wave: 'bell' }], [.3, 1.2, 440, 440, .1, { wave: 'bell' }], [.6, 1.8, 349, 349, .11, { wave: 'bell' }]],
  beat: [[0, .07, 200, 130, .16]], note0: [[0, .9, 523, 523, .22, { wave: 'bell' }]], note1: [[0, .9, 659, 659, .22, { wave: 'bell' }]], note2: [[0, .9, 784, 784, .22, { wave: 'bell' }]],
};
const VOICE = new Set(['chirp', 'sad', 'purr', 'thanks']);
const VARIED = new Set(['step', 'grass', 'dig', 'seeds', 'rustle', 'brush', 'swish', 'page', 'munch', 'gulp', 'rub', 'pat', 'plop', 'boing', 'splash', 'drip', 'pop', 'pull', 'pluckout', 'basket', 'trickle']);   // se repiten mucho: nunca dos veces igual
/** Una gota al caer en agua: una burbuja que suena un instante y sube de tono. Las graves duran más. `out` es circular. */
function drop(out, at, frequency, gain, rate) {
  const tau = .007 + .011 * (1000 / frequency) ** .7, count = Math.floor(tau * 6 * rate), start = Math.floor(at * rate); let phase = 0;
  for (let n = 0; n < count; n++) { const s = n / rate; phase += 2 * Math.PI * frequency * (1 + .3 * n / count) / rate; out[(start + n) % out.length] += Math.sin(phase) * Math.exp(-s / tau) * Math.min(1, s / .0018) * gain; }
}
/** Un grano que cae: un toque de madera diminuto y sin cola. */
function grain(out, at, frequency, gain, rate) {
  const count = Math.floor(.03 * rate), start = Math.floor(at * rate);
  for (let n = 0; n < count && start + n < out.length; n++) { const s = n / rate; out[start + n] += Math.sin(2 * Math.PI * frequency * s) * Math.exp(-s / .0055) * Math.min(1, s / .0016) * gain; }
}
const between = (from, to) => from * (to / from) ** Math.random();
const DRY = new Set(['tap', 'step', 'grass', 'dig', 'rustle', 'brush', 'munch', 'gulp', 'beat', 'plop', 'rub', 'pat']);
// Carácter musical de cada bioma: tónica (nota MIDI), acordes en grados, pulso y brillo.
const SONGS = {
  mistwood: { root: 60, chords: [0, 5, 3, 4], bpm: 66, bright: .5 }, dewmeadow: { root: 62, chords: [0, 3, 4, 0], bpm: 76, bright: .7 }, pearlcove: { root: 65, chords: [0, 4, 5, 3], bpm: 68, bright: .75 }, starlitgrove: { root: 57, chords: [5, 3, 0, 4], bpm: 60, bright: .8 },
  cloudisles: { root: 67, chords: [0, 2, 3, 4], bpm: 64, bright: .85 }, amberwood: { root: 58, chords: [0, 5, 1, 4], bpm: 70, bright: .4 }, snowlantern: { root: 64, chords: [0, 2, 5, 3], bpm: 62, bright: .9 }, crystaloasis: { root: 61, chords: [0, 3, 5, 4], bpm: 66, bright: .8 },
};
const MAJOR = [0, 2, 4, 5, 7, 9, 11], SAFE = [0, 1, 2, 4, 5];       // la melodía solo usa la pentatónica: nunca disuena
const pitch = (root, degree) => 440 * 2 ** ((root - 69 + MAJOR[((degree % 7) + 7) % 7] + 12 * Math.floor(degree / 7)) / 12);

export class Sound {
  constructor() {
    this.context = null; this.buffers = {}; this.biome = null; this.song = null; this.night = false;
    this.settings = { soundEnabled: true, effectsVolume: .8, voiceVolume: .8, ambienceVolume: .6 };
  }

  /** Los navegadores solo permiten audio tras un toque. */
  unlock() {
    if (this.context) { if (this.context.state !== 'running' && !document.hidden) this.context.resume().catch(() => {}); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.build(new Context());
    setInterval(() => { if (this.context.state === 'running') this.compose(this.context.currentTime + 1.2); }, 350);
  }

  build(context) {
    this.context = context;
    const gain = (value, to) => { const node = context.createGain(); node.gain.value = value; node.connect(to); return node; };
    const limiter = context.createDynamicsCompressor(); limiter.threshold.value = -10; limiter.ratio.value = 6; limiter.connect(context.destination);
    this.master = gain(1, limiter);
    // Sala pequeña y cálida.
    const rate = context.sampleRate, room = context.createBuffer(2, rate * 2.2, rate);
    for (let c = 0; c < 2; c++) { const data = room.getChannelData(c); let low = 0; for (let i = 0; i < data.length; i++) { const t = i / data.length; low += (Math.random() * 2 - 1 - low) * (.5 - .4 * t); data[i] = low * (1 - t) ** 3.2; } }
    this.hall = context.createConvolver(); this.hall.buffer = room; this.hall.connect(gain(.55, this.master));
    this.music = gain(0, this.master); this.music.connect(this.hall);
    this.effects = gain(1, this.master); this.send = gain(.22, this.hall);
    const noise = this.noise = context.createBuffer(1, rate * 3, rate), data = noise.getChannelData(0); let b = 0; for (let i = 0; i < data.length; i++) { b = b * .86 + (Math.random() * 2 - 1) * .4; data[i] = b; }
    // Ducha: gotas sueltas que caen en la bañera, como lluvia fina. Nada de ruido continuo, que suena a torrente.
    const rain = this.rain = context.createBuffer(2, rate * 9, rate);
    for (let c = 0; c < 2; c++) {
      const out = rain.getChannelData(c);
      for (let i = 0; i < 9 * 26; i++) drop(out, Math.random() * 9, between(1300, 3400), .05 * Math.random() ** 1.6, rate);
      for (let i = 0; i < 9 * 5; i++) drop(out, Math.random() * 9, between(430, 950), .085 * (.3 + .7 * Math.random()), rate);
    }
    const source = context.createBufferSource(), body = context.createBiquadFilter(); source.buffer = rain; source.loop = true; body.type = 'lowpass'; body.frequency.value = 3800; body.Q.value = .2;
    this.tap = gain(0, this.master); source.connect(body).connect(this.tap); this.tap.connect(this.send); source.start();
    // Lluvia: gotas pequeñas y espaciadas sobre hojas, con alguna más redonda en el canalón. Viento: ruido muy filtrado que sube y baja despacio.
    const patter = context.createBuffer(2, rate * 11, rate);
    for (let c = 0; c < 2; c++) { const out = patter.getChannelData(c); for (let i = 0; i < 11 * 46; i++) drop(out, Math.random() * 11, between(900, 2300), .022 * Math.random() ** 1.5, rate); for (let i = 0; i < 11 * 3; i++) drop(out, Math.random() * 11, between(380, 720), .036 * (.3 + .7 * Math.random()), rate); }
    const wet = context.createBufferSource(), roof = context.createBiquadFilter(); wet.buffer = patter; wet.loop = true; roof.type = 'lowpass'; roof.frequency.value = 2300; roof.Q.value = .1; this.patter = gain(0, this.master); wet.connect(roof).connect(this.patter); this.patter.connect(this.send); wet.start();
    const air = context.createBufferSource(), pipe = context.createBiquadFilter(), sway = context.createOscillator(), depth = context.createGain(), swell = context.createGain(), slow = context.createOscillator(), much = context.createGain(); air.buffer = noise; air.loop = true; pipe.type = 'lowpass'; pipe.frequency.value = 330; pipe.Q.value = .4;
    sway.frequency.value = .07; depth.gain.value = 130; sway.connect(depth).connect(pipe.frequency); swell.gain.value = .55; slow.frequency.value = .11; much.gain.value = .4; slow.connect(much).connect(swell.gain); this.breeze = gain(0, this.master); air.connect(pipe).connect(swell).connect(this.breeze); for (const node of [air, sway, slow]) node.start();
    this.next = context.currentTime + .6; this.bar = 0;
    this.apply(this.settings);
  }

  pause(hidden) { if (this.context) (hidden ? this.context.suspend() : this.context.resume()).catch(() => {}); }

  apply(settings) {
    this.settings = settings;
    if (!this.master) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(settings.soundEnabled ? 1 : 0, now, .05);
    this.music.gain.setTargetAtTime(settings.ambienceVolume * (this.night ? .5 : .62), now, .4);
  }

  render(name) {
    const list = EFFECTS[name], rate = this.context.sampleRate, buffer = this.context.createBuffer(1, Math.ceil((Math.max(...list.map(n => n[0] + n[1])) + .05) * rate), rate), out = buffer.getChannelData(0);
    for (const [start, duration, from, to, gain, { noise = 0, tone = 1200, wave = 'round', vib = 0, trem = 0, drops = 0, grains = 0, attack: rise = null } = {}] of list) {
      if (grains) { for (let i = 0; i < grains; i++) grain(out, start + (i + Math.random()) / grains * duration * .85, between(from, to), gain * (.3 + .7 * Math.random()), rate); continue; }
      if (drops) { for (let i = 0; i < drops; i++) { const at = Math.random() ** 1.4 * duration * .92; drop(out, start + at, between(from, to), gain * (.35 + .65 * Math.random()) * (1 - .6 * at / duration), rate); } continue; }
      const first = Math.floor(start * rate), count = Math.floor(duration * rate), cut = 1 - Math.exp(-2 * Math.PI * tone / rate);
      let phase = 0, a = 0, b = 0;
      for (let n = 0; n < count; n++) {
        const t = n / count, s = n / rate, f = from + (to - from) * (t * t * (3 - 2 * t)) + Math.sin(s * 2 * Math.PI * 7) * vib;
        phase += 2 * Math.PI * f / rate;
        const body = wave === 'bell' ? Math.sin(phase) * Math.exp(-s * 3.2) + .28 * Math.sin(phase * 2) * Math.exp(-s * 6) + .12 * Math.sin(phase * 5.4) * Math.exp(-s * 24)
          : wave === 'voice' ? Math.sin(phase + .35 * Math.sin(phase * 2)) * .8 + .16 * Math.sin(phase * 2) + .06 * Math.sin(phase * 3) : wave === 'soft' ? Math.sin(phase) * .8 + .3 * Math.sin(phase * 2) : Math.sin(phase);
        a += (Math.random() * 2 - 1 - a) * cut; b += (a - b) * cut;
        const attack = Math.min(1, s / (rise ?? (wave === 'voice' || wave === 'soft' ? .03 : .004))), release = wave === 'bell' ? Math.min(1, (1 - t) * 6) : wave === 'voice' ? Math.sin(Math.PI * Math.min(1, t * .9 + .1)) ** .6 : (1 - t) ** 1.7;
        out[first + n] += (noise ? b * 2.4 : body) * gain * attack * release * (trem ? .55 + .45 * Math.sin(s * 2 * Math.PI * trem) : 1);
      }
    }
    return buffer;
  }

  play(name, volume = null) {
    if (!this.context || !this.settings.soundEnabled || !EFFECTS[name] || document.hidden) return;
    const gain = this.context.createGain(), source = this.context.createBufferSource();
    gain.gain.value = volume ?? (VOICE.has(name) ? this.settings.voiceVolume : this.settings.effectsVolume);
    source.buffer = this.buffers[name] ??= this.render(name);
    if (VOICE.has(name)) source.playbackRate.value = .95 + Math.random() * .1; else if (VARIED.has(name)) source.playbackRate.value = .88 + Math.random() * .24;
    source.connect(gain).connect(this.effects);
    if (!DRY.has(name)) gain.connect(this.send);
    source.start();
  }

  /** Ducha: 1 abre el grifo, 0 lo cierra y quedan unas gotas. */
  water(on) { if (!this.tap) return; if (!on && this.raining) this.play('drip'); this.raining = !!on; this.tap.gain.setTargetAtTime(on * this.settings.effectsVolume * 1.4, this.context.currentTime, on ? .5 : .25); }

  /** Lluvia en el tejado o viento en las ramas: muy bajo, detrás de la música, y con el mando del ambiente. */
  setSky(sky) {
    const kind = sky?.kind || '', force = sky ? .5 + .5 * sky.strength : 0, key = kind + force.toFixed(1) + this.settings.ambienceVolume + !!this.patter; if (this.skyKey === key) return; this.skyKey = key;
    if (!this.patter) return;
    const now = this.context.currentTime, loud = this.settings.ambienceVolume;
    this.patter.gain.setTargetAtTime(kind === 'rain' ? .62 * force * loud : 0, now, 1.6); this.breeze.gain.setTargetAtTime((kind === 'wind' ? .085 : kind === 'rain' ? .016 : kind === 'snow' ? .018 : 0) * force * loud, now, 2);
  }

  setBiome(look, night, id) {
    if (this.biome === look && this.night === night) return;
    const moved = this.biome !== look;
    this.biome = look; this.night = night; this.song = SONGS[id] || null;
    if (moved && this.context) { this.bar = 0; this.next = Math.max(this.next, this.context.currentTime + .8); }
    this.apply(this.settings);
  }

  // ---------- Caja de música ----------
  bell(at, frequency, volume, length, bright) {
    const c = this.context, out = c.createGain(); out.connect(this.music);
    out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(volume, at + .006); out.gain.exponentialRampToValueAtTime(volume * .001, at + length);
    for (const [ratio, level, decay] of [[1, 1, length], [2, .22 * bright, length * .5], [5.4, .05 * bright, .1]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = frequency * ratio; g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(level * .01, at + decay); o.connect(g).connect(out); o.start(at); o.stop(at + decay + .02);
    }
  }
  pad(at, frequency, volume, length) {
    const c = this.context, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = o2.type = 'triangle'; o.frequency.value = frequency; o2.frequency.value = frequency * 1.004; f.type = 'lowpass'; f.frequency.value = 620;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(volume, at + length * .35); g.gain.linearRampToValueAtTime(0, at + length);
    o.connect(f); o2.connect(f); f.connect(g).connect(this.music); for (const x of [o, o2]) { x.start(at); x.stop(at + length + .05); }
  }
  /** Escribe compases hasta `until`. Forma A A B A con un motivo que se repite: suena a canción, no a notas sueltas. */
  compose(until) {
    const song = this.song;
    if (!song || this.settings.ambienceVolume <= 0) { this.next = Math.max(this.next, this.context.currentTime + .5); return; }
    if (this.next < this.context.currentTime) this.next = this.context.currentTime + .1;
    while (this.next < until) {
      const beat = 60 / (song.bpm * (this.night ? .86 : 1)), bar = this.bar % 24, at = this.next, root = song.root - (this.night ? 5 : 0);
      this.bar += 1; this.next += beat * 4;
      if (bar === 0) this.motif = [0, 1].map(() => { let d = SAFE[Math.floor(Math.random() * 5)] + 7; return [0, 1, 1.5, 2, 3, 3.5].filter((_, i) => i === 0 || Math.random() < (this.night ? .38 : .58)).map(t => { d += [-2, -1, 1, 2][Math.floor(Math.random() * 4)]; d = Math.max(5, Math.min(13, d)); while (!SAFE.includes(((d % 7) + 7) % 7)) d -= 1; return [t, d]; }); });
      // Tras dieciséis compases, ocho de descanso: solo un acorde de vez en cuando.
      const rest = bar >= 16, chord = song.chords[bar % 4];
      if (!rest || bar % 2 === 0) for (const [i, step] of [0, 2, 4].entries()) this.pad(at, pitch(root - 12, chord + step), rest ? .035 : .05, beat * (rest ? 8 : 4.4) + i * .1);
      if (rest) { if (Math.random() < .5) this.bell(at + beat * 2, pitch(root + 12, SAFE[Math.floor(Math.random() * 5)]), .05, 2.6, song.bright); continue; }
      for (const [t, step] of [[0, 0], [1, 2], [2, 4], [3, 2]]) if (t === 0 || !this.night) this.bell(at + t * beat + Math.random() * .012, pitch(root, chord + step), .075 - t * .008, 1.6, song.bright * .5);
      const line = this.motif?.[Math.floor(bar / 4) === 2 ? 1 : 0] || [];
      if (bar % 4 !== 3) for (const [t, degree] of line) this.bell(at + t * beat + Math.random() * .015, pitch(root, degree + (bar % 4 === 2 ? chord % 2 : 0)), .15, 2.2, song.bright);
      else this.bell(at, pitch(root + 12, 0), .13, 3, song.bright);
    }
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

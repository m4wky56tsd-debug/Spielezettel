// Ton für Jule / Aus im ersten Wurf und für den Buzzer.
// Die iPhone-Systemtöne gibt es im Browser nicht, deshalb werden kurze Melodien erzeugt.
const TONES = [
  // notes: [Start in s, Dauer in s, Frequenz in Hz]
  { id: 'fanfare', name: 'Fanfare', wave: 'sawtooth', notes: [[0, .13, 523], [.15, .13, 523], [.3, .13, 523], [.45, .35, 698], [.82, .16, 587], [1, .7, 784]] },
  { id: 'ladder', name: 'Ladder', wave: 'triangle', notes: [523, 587, 659, 698, 784, 880, 988, 1047].map((f, i) => [i * .09, .16, f]) },
  { id: 'descent', name: 'Descent', wave: 'triangle', notes: [1047, 880, 784, 659, 523, 392].map((f, i) => [i * .12, .22, f]) },
  { id: 'bell', name: 'Bell', wave: 'sine', notes: [[0, 1.2, 1319], [0, 1, 1976], [.45, 1.4, 1047], [.45, 1.1, 1568]] },
  { id: 'telegraph', name: 'Telegraph', wave: 'square', notes: [0, .1, .2, .42, .64, .86, .96, 1.06].map((s, i) => [s, i > 2 && i < 5 ? .16 : .06, 880]) },
  { id: 'suspense', name: 'Suspense', wave: 'sawtooth', notes: [[0, .3, 147], [.35, .3, 156], [.7, .3, 147], [1.05, .9, 208]] },
  { id: 'alarm', name: 'Alarm', wave: 'square', notes: range(0, 5).map(i => [i * .2, .17, i % 2 ? 740 : 988]) },
];

const Sound = {
  ctx: null, url: null, audio: null, timer: 0,

  playTone(id) {
    const tone = TONES.find(x => x.id === id) ?? TONES[0];
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = Sound.ctx ??= new Ctx();
    ctx.resume();
    const volume = tone.wave === 'sine' || tone.wave === 'triangle' ? .28 : .1;
    for (const [start, length, freq] of tone.notes) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + .03 + start;
      osc.type = tone.wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + .01);
      gain.gain.setValueAtTime(volume, at + length * .5);
      gain.gain.exponentialRampToValueAtTime(.001, at + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + length + .02);
    }
  },

  /** Spielt den in den Einstellungen gewählten Ton. */
  play(settings) {
    if (settings.sound === 'off') return;
    if (settings.sound === 'file' && Sound.url) {
      Sound.audio?.pause();
      const audio = Sound.audio = new Audio(Sound.url);
      audio.play().catch(() => Sound.playTone(TONES[0].id));
      clearTimeout(Sound.timer);
      Sound.timer = setTimeout(() => audio.pause(), 8000);
      return;
    }
    Sound.playTone(settings.sound === 'file' ? TONES[0].id : settings.tone);
  },

  // Die eigene Audiodatei liegt in IndexedDB.
  db(mode, run) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('spiele-notizblock', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('files');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('files', mode), req = run(tx.objectStore('files'));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
      };
    });
  },
  use(blob) {
    if (Sound.url) URL.revokeObjectURL(Sound.url);
    Sound.url = blob ? URL.createObjectURL(blob) : null;
  },
  async load() {
    try { Sound.use(await Sound.db('readonly', s => s.get('sound'))); } catch { /* ohne Datei spielt die Fanfare */ }
  },
  async store(file) {
    await Sound.db('readwrite', s => s.put(file, 'sound'));
    Sound.use(file);
  },
};

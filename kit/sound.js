// Short sound effects for the TV, made in code so there are no audio files to license.
// Browsers only allow sound after a key press or tap, so the TV shows a "Turn sound on" button.

let ac = null;

// Each tune is a list of notes: [frequency in Hz, length in seconds, wave shape].
const TUNES = {
  join: [[660, 0.08], [880, 0.14]],
  start: [[523, 0.1], [659, 0.1], [784, 0.2]],
  tick: [[880, 0.06]],
  bump: [[150, 0.08, 'square']],
  out: [[320, 0.12, 'sawtooth'], [190, 0.22, 'sawtooth']],
  win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.32]],
  pickup: [[784, 0.05], [1175, 0.09]],
  burst: [[392, 0.05, 'sawtooth'], [587, 0.05, 'sawtooth'], [880, 0.14, 'sawtooth']],
  skid: [[420, 0.07, 'sawtooth'], [300, 0.07, 'sawtooth'], [220, 0.14, 'sawtooth']],
};

export const sound = {
  muted: false,
  get on() { return !!ac && ac.state === 'running'; },
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return Promise.resolve();
    ac ??= new AC();
    return ac.resume();
  },
  play(name) {
    if (!this.on || this.muted || !TUNES[name]) return;
    let at = ac.currentTime;
    for (const [hz, len, wave = 'triangle'] of TUNES[name]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = wave;
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.2, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(gain).connect(ac.destination);
      osc.start(at);
      osc.stop(at + len + 0.02);
      at += len;
    }
  },
};

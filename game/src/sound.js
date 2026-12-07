// Every sound is synthesised with WebAudio — no files, nothing to load. A kick is a short
// low thump, the whistle two shrill bursts, a goal is the crowd: filtered noise swelling
// under a little rising chant of detuned triangles. The context opens on the first user
// gesture, as browsers require; before that, and in staged screenshot scenes, it is silent.

export function createSound() {
  let context = null;
  let master = null;

  function open() {
    if (context !== null) return;
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
  }

  function tone(freqFrom, freqTo, seconds, type, volume, when = 0) {
    if (context === null) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq, when = 0) {
    if (context === null) return;
    const start = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + seconds * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock() {
      open();
      if (context !== null && context.state === 'suspended') context.resume();
    },
    kick(power = 0.5) {
      tone(120 + power * 60, 45, 0.09, 'sine', 0.5);
      noise(0.05, 0.12, 900);
    },
    post() {
      tone(620, 540, 0.22, 'square', 0.12);
    },
    whistle(long = false) {
      const bursts = long ? [0, 0.28, 0.56] : [0];
      for (const when of bursts) {
        tone(2350, 2250, 0.16, 'square', 0.06, when);
        tone(2480, 2380, 0.16, 'square', 0.05, when + 0.03);
      }
    },
    cheer(big = false) {
      noise(big ? 1.6 : 0.8, big ? 0.5 : 0.28, 1100);
      noise(big ? 1.2 : 0.6, 0.2, 2400, 0.08);
      if (big) {
        tone(392, 392, 0.5, 'triangle', 0.12, 0.05);
        tone(494, 494, 0.5, 'triangle', 0.12, 0.22);
        tone(587, 587, 0.8, 'triangle', 0.14, 0.4);
      }
    },
    click() {
      tone(880, 660, 0.05, 'triangle', 0.15);
    },
  };
}

// Every sound is synthesized live with WebAudio: engine roar, scan ping, discovery chime, warp sweep, ambient drone.
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineGain = null;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    // engine: looping filtered noise, opened up while thrusting
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < data.length; i += 1) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; data[i] = (seed / 0x7fffffff) * 2 - 1; }
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    noise.connect(lp); lp.connect(engineGain); engineGain.connect(master); noise.start();
    // ambient drone: two detuned voices breathing under a slow LFO
    [55, 82.4, 110.3].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 2 ? 'sine' : 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.035;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07 + i * 0.03;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain); lfoGain.connect(g.gain);
      o.connect(g); g.connect(master); o.start(); lfo.start();
    });
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    start,
    engine(on) { if (engineGain) engineGain.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.06); },
    scan() { tone(1400, 0.5, 'sine', 0.18, 300); tone(700, 0.9, 'triangle', 0.08, 1800, 0.05); },
    discovery() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, null, i * 0.08)); },
    signal() { [392, 466, 587, 698, 932].forEach((f, i) => tone(f, 0.5, 'sine', 0.16, null, i * 0.11)); },
    warp() { tone(80, 1.6, 'sawtooth', 0.12, 900); tone(160, 1.6, 'sine', 0.1, 1800); },
    land() { tone(200, 0.4, 'square', 0.06, 90); },
    deny() { tone(180, 0.18, 'square', 0.08); tone(140, 0.25, 'square', 0.08, null, 0.12); },
    alarm() { tone(880, 0.12, 'square', 0.06); },
  };
}

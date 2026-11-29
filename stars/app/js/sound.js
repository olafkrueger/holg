// HOLG Stars sound: short sounds made with WebAudio, no sound files. play(type, event) gets every game event;
// unknown types stay silent. Browsers only allow sound after a touch, so unlock() is called on the first touch.

export function createSound() {
  let ctx = null, master = null, enabled = true;

  function unlock() {
    if (!enabled) return;
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = .22;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => { /* stays silent */ });
  }

  // One tone gliding from `freq` to `to`, with a quick attack and a fading end.
  function tone({freq, to = freq, type = 'square', dur = .1, vol = .5, delay = 0}) {
    const t = ctx.currentTime + delay, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + .008);
    gain.gain.exponentialRampToValueAtTime(.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + .02);
  }

  // A burst of noise through a closing filter: explosions.
  function noise({dur = .25, vol = .5, from = 2500, to = 200, delay = 0}) {
    const t = ctx.currentTime + delay, length = Math.ceil(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + dur);
    source.connect(filter).connect(gain).connect(master);
    source.start(t);
  }

  const notes = (list, {type = 'triangle', step = .08, dur = .14, vol = .4} = {}) =>
    list.forEach((freq, i) => tone({freq, type, dur, vol, delay:i * step}));

  const SOUNDS = {
    shot: e => tone({freq:e.triple ? 1200 : 900, to:420, dur:.07, vol:.18}),
    dive: e => tone({freq:e.capture ? 700 : 500, to:e.capture ? 350 : 260, type:'triangle', dur:.35, vol:.12}),
    enemyHit: () => tone({freq:320, to:220, type:'triangle', dur:.07, vol:.35}),
    enemyDown: e => { noise({dur:.22, vol:.45, from:3200, to:300}); if (e.captive) notes([523, 659, 784], {step:.06}); },
    split: () => tone({freq:420, to:1300, type:'sawtooth', dur:.14, vol:.14}),
    shipHit: () => { noise({dur:.7, vol:.8, from:1400, to:60}); tone({freq:180, to:40, type:'sawtooth', dur:.55, vol:.3}); },
    shieldHit: () => { tone({freq:700, to:260, type:'triangle', dur:.3, vol:.45}); tone({freq:1050, to:390, type:'sine', dur:.3, vol:.2}); },
    capture: () => { for (let i = 0; i < 6; i++) tone({freq:i % 2 ? 330 : 392, type:'sine', dur:.12, vol:.25, delay:i * .1}); },
    rescue: () => notes([392, 523, 659, 784], {step:.07}),
    extraLife: () => notes([523, 659, 784, 1047], {step:.09, vol:.35}),
    drop: () => tone({freq:660, to:880, type:'sine', dur:.12, vol:.2}),
    powerUp: () => notes([523, 784, 1047, 1568], {step:.05, dur:.12, vol:.3}),
    powerEnd: () => tone({freq:520, to:300, type:'triangle', dur:.2, vol:.2}),
    comboUp: e => notes([440 * 2 ** ((e.multiplier * 2) / 12), 440 * 2 ** ((e.multiplier * 2 + 7) / 12)], {step:.06, vol:.3}),
    comboLost: () => tone({freq:300, to:180, type:'triangle', dur:.18, vol:.15}),
    waveStart: e => e.boss ? notes([196, 185, 175, 165], {type:'sawtooth', step:.18, dur:.25, vol:.2}) : notes([392, 523], {step:.12}),
    waveClear: () => notes([523, 659, 784, 1047], {step:.1, dur:.25, vol:.35}),
    bossSalvo: () => tone({freq:150, to:90, type:'sawtooth', dur:.25, vol:.22}),
    bossHit: () => tone({freq:1400, to:900, type:'square', dur:.05, vol:.15}),
    bossBlock: () => tone({freq:180, to:140, type:'triangle', dur:.05, vol:.2}),
    bossCore: () => { noise({dur:.45, vol:.6, from:2500, to:120}); tone({freq:300, to:80, type:'sawtooth', dur:.4, vol:.25}); },
    bossDown: () => { noise({dur:1.4, vol:.9, from:3000, to:40}); notes([784, 659, 523, 392, 523, 784, 1047], {step:.12, dur:.22, vol:.3}); },
    gameOver: () => notes([392, 330, 262, 196], {step:.22, dur:.35, vol:.35})
  };

  return {
    unlock,
    get enabled() { return enabled; },
    set enabled(value) {
      enabled = !!value;
      if (enabled) unlock();
      else if (ctx && ctx.state === 'running') ctx.suspend().catch(() => { /* already quiet */ });
    },
    play(type, event = {}) {
      if (!enabled || !ctx || ctx.state !== 'running' || !SOUNDS[type]) return;
      try { SOUNDS[type](event); } catch (error) { console.warn('Sound failed', type, error); }
    }
  };
}

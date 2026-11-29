// HOLG Parcels sound: short sounds made with WebAudio, no sound files. play(type, event) gets every game event;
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
  function tone({freq, to = freq, type = 'triangle', dur = .1, vol = .4, delay = 0}) {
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

  const notes = (list, {type = 'triangle', step = .08, dur = .14, vol = .35} = {}) =>
    list.forEach((freq, i) => tone({freq, type, dur, vol, delay:i * step}));

  const SOUNDS = {
    tap: () => tone({freq:600, to:420, type:'sine', dur:.05, vol:.2}),
    parcelIn: e => e.express ? notes([988, 1319], {type:'sine', step:.07, dur:.1, vol:.2}) : tone({freq:220, to:180, type:'sine', dur:.08, vol:.15}),
    sorted: e => { tone({freq:140, to:90, type:'sine', dur:.12, vol:.5}); notes(e.express ? [659, 988] : [523, 784], {step:.06, delay:.04}); },
    wrong: () => tone({freq:260, to:200, type:'triangle', dur:.22, vol:.25}),
    missed: () => tone({freq:330, to:220, type:'triangle', dur:.3, vol:.2}),
    shown: () => tone({freq:140, to:90, type:'sine', dur:.12, vol:.35}),
    comboUp: e => notes([440 * 2 ** ((e.multiplier * 2) / 12), 440 * 2 ** ((e.multiplier * 2 + 7) / 12)], {step:.06}),
    comboLost: () => tone({freq:300, to:180, type:'triangle', dur:.18, vol:.12}),
    shiftStart: () => notes([392, 523], {step:.12}),
    shiftEnd: e => notes([523, 659, 784, 1047].slice(0, 1 + e.stars), {step:.12, dur:.25}),
    gameOver: () => notes([523, 659, 784, 1047, 784, 1047], {step:.12, dur:.25})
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

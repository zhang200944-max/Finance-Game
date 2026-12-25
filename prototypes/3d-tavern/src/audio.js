// 声音全部由代码合成：风、炉火、人声的嗡嗡、脚步、几个羽管键琴音
let ac, master, nodes = {}, on = true;
const noise = (sec, f) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = f ? l * .96 + w * .04 : w; d[i] = f ? l * 4 : l; } return b; };
function loop(buf, type, freq, q) { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); return { g, f }; }
export const audio = {
  start() {
    if (ac) { ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(ac.destination);
    const br = noise(5, 1), wh = noise(3, 0); nodes.wind = loop(br, 'bandpass', 420, .6); nodes.fire = loop(br, 'lowpass', 260, .4); nodes.wh = wh;
    nodes.mur = [[260, .23], [480, .31], [760, .19]].map(([f, r]) => { const n = loop(br, 'bandpass', f, 3.2), l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = r * 9; lg.gain.value = f * .22; l.connect(lg).connect(n.f.frequency); l.start(); return n; });
    setInterval(() => { if (nodes.fireOn && Math.random() < .5) this.click(1400 + Math.random() * 1800, .05 * Math.random() + .015, .02); }, 160);
  },
  to(n, v, s = 1.2) { if (!ac) return; const go = x => { x.g.gain.cancelScheduledValues(ac.currentTime); x.g.gain.setTargetAtTime(v, ac.currentTime, s / 3); }; if (n === 'mur') nodes.mur.forEach(go); else go(nodes[n]); if (n === 'fire') nodes.fireOn = v > 0; },
  click(f, v, d) { if (!ac) return; const s = ac.createBufferSource(); s.buffer = nodes.wh; const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 1.6; const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(master); s.start(t, Math.random() * 2, d + .05); },
  step(snow) { this.click(snow ? 900 : 330, snow ? .14 : .3, snow ? .12 : .06); },
  knock() { this.click(210, 1.4, .09); setTimeout(() => this.click(190, 1, .1), 130); },
  pluck(m, when = 0, v = .16) { if (!ac) return; const f = 440 * 2 ** ((m - 69) / 12), t = ac.currentTime + when; for (const [h, a] of [[1, 1], [2, .5], [3, .32], [4, .2], [6, .1]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = h === 1 ? 'triangle' : 'sine'; o.frequency.value = f * h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a * .5, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2 / Math.sqrt(h)); o.connect(g).connect(master); o.start(t); o.stop(t + 2.4); } },
  tune(ns, gap = .28) { ns.forEach((n, i) => n && this.pluck(n, i * gap)); },
  toggle() { on = !on; if (ac) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .1); return on; },
  hide(h) { if (ac) h ? ac.suspend() : ac.resume(); },
};

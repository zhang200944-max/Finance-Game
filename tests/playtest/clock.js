// 虚拟时钟：把游戏的计时器、动画帧和随机数都接管过来。
// 好处：不用真的等，一局二十多分钟的游戏一两分钟跑完；同一个种子每次结果一样。
(() => {
  const seed = window.__SEED__ || 1;
  const mulberry = a => () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  Math.random = mulberry(seed * 7919);

  let now = 1000, nextId = 1;
  const base = Date.now();
  const timers = new Map();
  let rafs = [];
  performance.now = () => now;
  Date.now = () => base + now;
  const add = (fn, ms, args, every) => {
    const id = nextId++;
    timers.set(id, { at: now + Math.max(0, +ms || 0), fn, args, every: every ? Math.max(1, +ms || 1) : 0 });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => add(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => add(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  window.requestAnimationFrame = fn => { const id = nextId++; rafs.push([id, fn]); return id; };
  window.cancelAnimationFrame = id => { rafs = rafs.filter(r => r[0] !== id); };

  const call = (fn, ...a) => { try { fn(...a); } catch (e) { window.__ERRORS__.push(String(e && e.stack || e)); } };
  window.__ERRORS__ = [];
  addEventListener('error', e => window.__ERRORS__.push(String(e.error && e.error.stack || e.message)));
  addEventListener('unhandledrejection', e => window.__ERRORS__.push('未处理的 Promise：' + String(e.reason && e.reason.stack || e.reason)));

  window.__clock = {
    rng: mulberry(seed * 104729 + 17), // 机器人自己的随机数，和游戏的分开
    now: () => now,
    step(ms) {
      const end = now + ms;
      for (;;) {
        let id = 0, t = null;
        for (const [k, v] of timers) if (v.at <= end && (!t || v.at < t.at)) { id = k; t = v; }
        if (!t) break;
        now = Math.max(now, t.at);
        if (t.every) t.at = now + t.every; else timers.delete(id);
        call(t.fn, ...t.args);
      }
      now = end;
      const list = rafs; rafs = [];
      for (const [, fn] of list) call(fn, now);
    },
  };
})();

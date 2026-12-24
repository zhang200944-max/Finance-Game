#!/usr/bin/env node
// 故意制造麻烦，看游戏能不能自己缓过来。用法见 README.md
const path = require('path');
const { chromium } = require('playwright-core');
const file = path.resolve(process.argv[2] || path.join(__dirname, '../../game/index.html')), only = process.argv[3];
const PHONE = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, DESKTOP = { viewport: { width: 1280, height: 800 } };
const wait = (p, ms) => p.waitForTimeout(ms);

async function open(browser, { view = PHONE, store = {}, fonts = 'off', init } = {}) {
  const ctx = await browser.newContext({ ...view, locale: 'zh-CN' }), p = await ctx.newPage();
  await p.route(/^https?:/, r => fonts === 'hang' ? undefined : r.abort()); // hang：一直连着，永远不回话
  await p.addInitScript(s => { if (!sessionStorage.on) { for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); sessionStorage.on = 1; } }, { lk2_music: false, lk_mv_mute: true, ...store });
  if (init) await p.addInitScript(init);
  await p.goto('file://' + file, { waitUntil: 'commit' });
  await p.waitForLoadState('load', { timeout: 3000 }).catch(() => { });
  await wait(p, 300);
  return p;
}
const lock = p => p.evaluate(() => __G.lock);
const alive = async p => { const a = await p.evaluate(() => __G.t); await wait(p, 400); return await p.evaluate(() => __G.t) > a; };
// 点掉眼前的卡片和对话，直到能自由走动
async function settle(p) {
  for (let i = 0; i < 80; i++) {
    if (await p.evaluate(() => {
      const $ = id => document.getElementById(id), b = document.querySelector('#over:not([hidden]) .btn.primary, #over:not([hidden]) .btn, #dlg:not([hidden]) .opt');
      if (b) b.click(); else if (!$('dlg').hidden) $('dlg').click(); else return !__G.lock;
    })) return;
    await wait(p, 100);
  }
  throw new Error('一直没法自由走动');
}
async function start(p, role) {
  await p.evaluate(k => { const c = __HUB.CASES.find(c => c.persp.some(x => x.k === k)); __HUB.setEdition(c.id); c.persp.find(x => x.k === k).go(); }, role);
  await wait(p, 200); await settle(p);
}
// 在案件屋子里走到某个人面前说话；返回卡片上的字
async function talk(p, role) {
  await p.evaluate(k => { const c = __HUB.CASES.find(c => c.persp.some(x => x.k === k)); __HUB.goHall(c.id); __HUB.Hall.pick(c, c.persp.find(x => x.k === k)); }, role);
  await wait(p, 400);
  return p.evaluate(() => document.getElementById('ocard').textContent);
}
const first = async p => { await p.evaluate(() => document.querySelector('#over .btn').click()); await wait(p, 1500); };
const saves = p => p.evaluate(() => Object.keys(localStorage).filter(k => /_save/.test(k)).map(k => JSON.parse(localStorage[k])));
async function pushJoy(p) { // 手指按住摇杆往右推，不松开
  const c = await p.context().newCDPSession(p), at = await p.evaluate(() => { const r = document.getElementById('joy').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  const send = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints });
  await send('touchStart', [at]); await send('touchMove', [{ x: at.x + 40, y: at.y }]); await wait(p, 200);
  return () => send('touchEnd', []);
}
const stands = async p => { const x = () => p.evaluate(() => __P.x + ',' + __P.y), a = await x(); await wait(p, 600); return a === await x() || '自己在走'; };

const T = {
  async '字体网站一直连不上，3 秒内也能看到封面'(go) {
    const p = await go({ fonts: 'hang' });
    return p.evaluate(() => !!(window.__G && __G.t > 0));
  },
  async '画一帧时出一次错，游戏还能继续'(go) {
    const p = await go(); await start(p, 'whale');
    await p.evaluate(() => { const r = __G.role, old = r.drawWorld; let n = 0; r.drawWorld = function () { if (!n++) throw new Error('模拟：画面出错'); return old && old.call(this); }; });
    await wait(p, 300); return alive(p);
  },
  async '进门时出错，不会一直黑屏'(go) {
    const p = await go(); await start(p, 'whale');
    await p.evaluate(() => { const r = __G.role, old = r.setupRoom; let n = 0; r.setupRoom = function (m) { if (!n++) throw new Error('模拟：房间出错'); return old.call(this, m); }; __enter('s1'); });
    await wait(p, 4000); return await lock(p) === 0 && alive(p);
  },
  async '剧情中途出错，几秒后还能动'(go) {
    const p = await go(); await start(p, 'whale');
    await p.evaluate(() => { (async () => { __G.lock++; throw new Error('模拟：剧情出错'); })(); });
    await wait(p, 4000); return await lock(p) === 0;
  },
  async '台词还在打字时点“回到档案馆”，会客厅里能走'(go) {
    const p = await go({ view: DESKTOP }); await start(p, 'whale');
    await p.evaluate(() => { __say('测试', '这是一段比较长的台词，用来测试打字机没有打完的时候离开。'.repeat(3)); });
    await wait(p, 300); await p.evaluate(() => document.getElementById('bHome').click()); await wait(p, 2500);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('e'); await wait(p, 200); }
    await settle(p).catch(() => { });
    const x = await p.evaluate(() => __P.x); await p.keyboard.down('a'); await wait(p, 500); await p.keyboard.up('a');
    return await p.evaluate(() => __P.x) !== x || '走不动，lock = ' + await lock(p);
  },
  async '推着摇杆时弹出卡片，松手后不会自己走'(go) {
    const p = await go(); await start(p, 'wolf'); const up = await pushJoy(p);
    await p.evaluate(() => { __card('<h2>测试</h2>'); }); await wait(p, 300); await up(); await wait(p, 100); await settle(p); return stands(p);
  },
  async '推着摇杆时切走，回来不会自己走'(go) {
    const p = await go(); await start(p, 'wolf'); await pushJoy(p);
    await p.evaluate(() => dispatchEvent(new Event('blur'))); await wait(p, 100); return stands(p);
  },
  async '切到后台，声音停下'(go) {
    const p = await go({ store: { lk2_music: true } }); await p.mouse.click(200, 700); await start(p, 'whale');
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await wait(p, 400); const s = await p.evaluate(() => __MUS.master && __MUS.master.context.state); return s === 'suspended' || s;
  },
  async '高刷新率屏幕：一秒最多画 60 次'(go) {
    const p = await go({ init: () => { let q = [], n = 0; window.requestAnimationFrame = f => { q.push(f); return ++n; }; window.__tick = t => { const l = q; q = []; l.forEach(f => f(t)); }; } });
    const n = await p.evaluate(() => {
      let n = 0, t = performance.now() + 1000; const old = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function () { if (this.canvas.id === 'cv') n++; return old.apply(this, arguments); };
      __tick(t); n = 0; for (let i = 0; i < 120; i++) __tick(t += 1000 / 120); return n;
    });
    return n <= 61 || '画了 ' + n + ' 次';
  },
  async '存档：关掉网页的那一刻会存'(go) {
    const p = await go(); await start(p, 'wolf'); await wait(p, 1300);
    await p.evaluate(() => { __G.state.__mark = 77; dispatchEvent(new Event('pagehide')); });
    return (await saves(p)).some(s => s.state.__mark === 77);
  },
  async '存档：散户玩到一半去试狼，散户的进度还在'(go) {
    const p = await go(); await start(p, 'retail'); await p.evaluate(() => { __G.state.__mark = 5; __save(); }); await wait(p, 200);
    await talk(p, 'wolf'); await p.evaluate(() => { document.getElementById('bHome').click(); }); await start(p, 'wolf'); await wait(p, 3300);
    if (!/继续上次/.test(await talk(p, 'retail'))) return '没有“继续上次”';
    await first(p); return p.evaluate(() => __G.mode === 'retail' && __G.state.__mark === 5 && !!__map());
  },
  async '存档：改版前的老存档还能接着玩'(go) {
    const p = await go(); await start(p, 'wolf'); await wait(p, 3300);
    await p.evaluate(() => { __save(); const k = Object.keys(localStorage).find(k => /^lk2_save/.test(k)), d = localStorage[k]; __HUB.goHall('luckin'); localStorage.removeItem(k); localStorage.lk2_save = d; });
    if (!/继续上次/.test(await talk(p, 'wolf'))) return '没有“继续上次”';
    await first(p); return p.evaluate(() => __G.mode === 'wolf' && !!__map());
  },
  async '存档：坏掉的存档不会卡死，回到案件屋子'(go) {
    const p = await go({ store: { lk2_save: { v: 1, mode: 'whale', state: { ch: '?' }, map: { base: '没有这个房间', id: '?' }, P: {}, t: 1 } } });
    await talk(p, 'whale'); await first(p); return p.evaluate(() => __G.mode === 'hall' && !!__map() && !__G.lock);
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const list = Object.entries(T).filter(([k]) => !only || k.includes(only)); let bad = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (list.length) {
      const [name, fn] = list.shift(); let p, r;
      try { r = await fn(async o => p = await open(browser, o)); } catch (e) { r = e.message.split('\n')[0]; }
      if (r !== true) bad++;
      console.log(r === true ? '✓' : '✗', name, r === true || r === false ? '' : '—— ' + r);
      if (p) await p.context().close();
    }
  }));
  await browser.close();
  console.log(bad ? `${bad} 项没过` : '全过');
  process.exit(bad ? 1 : 0);
})();

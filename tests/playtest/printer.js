// 自动试玩：郁金香 · 印刷商罗曼。用法：node tests/playtest/printer.js [每种打法跑几局，默认 6]
// 几种打法：random 乱选；honest 只印亲眼看到和当事人说的；wild 只挑最离奇的；hush 收亚伯拉罕的钱；curious 听来的都去问清楚；steady 先印价目单攒钱，只印靠得住的
const { chromium } = require('playwright');
const path = require('path');
const { measure, sameness } = require('./metrics.js');
const FILE = 'file://' + path.resolve(__dirname, '../../game/index.html');
const N = +process.argv[2] || 6, STYLES = process.env.STYLE ? process.env.STYLE.split(',') : ['random', 'honest', 'wild', 'hush', 'curious', 'steady'];
const VIEWS = [{ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, { viewport: { width: 1280, height: 800 } }];

function bot(style) {
  const T = window.__TL, C = window.__clock, $ = id => document.getElementById(id), rnd = a => a[Math.floor(C.rng() * a.length)];
  const run = { log: [], stats: { walkMs: 0, doors: 0, sceneMs: 0 }, at: { turn: 0 }, small: [] };
  const S = () => T.G.state, txt = e => (e ? e.innerText || e.textContent : '').trim();
  let idle = 0, held = 0, stuck = 0, at = { x: 24, y: 9 }, todo = null, over = false;
  const key = k => { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keyup', { key: k })); };
  const walk = w => { // 走路时间按最短路估算，一格约 0.17 秒
    const spots = { quay: { x: 20, y: 18 }, stall: { x: 27, y: 10 }, pieter: { x: 10, y: 20 } };
    let to = spots[w]; if (!to) { try { const d = T.doorPos(w); to = { x: d.stand.x / 16 | 0, y: d.stand.y / 16 | 0 }; } catch (e) { return; } run.stats.doors++; }
    const d = T.findPath(at, to); if (d > 0) run.stats.walkMs += d * 170; at = to;
  };
  const pickOpt = (who, opts) => {
    const i = opts.findIndex(o => /去问|花一件事/.test(o[1]) && !/印/.test(o[0]));
    if (who === '亚伯拉罕' && opts.length === 2) return style === 'hush' ? 0 : style === 'random' ? rnd([0, 1]) : 1;
    if (opts.length === 2 && opts[1][0].includes('算了') && i === 0) return ['curious', 'honest'].includes(style) ? 0 : style === 'random' ? rnd([0, 1]) : 1;
    if (/这本还那样写/.test(txt($('dm')))) return style === 'random' || style === 'curious' ? rnd([0, 1, 2]) : 0;
    if (who === '学徒') return opts[0] && style === 'steady' && S().ap > 1 ? 0 : 1;
    if (who === '口吻') return { honest: 2, wild: 1, steady: 0 }[style] ?? rnd([0, 1, 2]);
    if (who === '印刷机') return 0;
    if (/讲故事/.test(who)) return style === 'wild' ? opts.length - (opts.length === 3 ? 2 : 1) : style === 'honest' ? 0 : rnd(opts.map((_, i) => i));
    return rnd(opts.map((_, i) => i));
  };
  const compose = () => {
    const b = [...document.querySelectorAll('#ocard .opt')], star = e => (txt(e).match(/★/g) || []).length, solid = e => /亲眼看到|当事人说/.test(txt(e));
    if (!compose.seen) { run.log.push({ t: 'card', ch: S().ch, text: txt($('ocard')) }); }
    const want = Math.min(3, b.length), on = b.filter(e => e.classList.contains('sel')).length;
    if (on >= want) { compose.seen = 0; $('cmpGo').click(); return; }
    compose.seen = 1;
    const off = b.filter(e => !e.classList.contains('sel'));
    off.sort((x, y) => style === 'random' ? C.rng() - .5 : ['honest', 'curious', 'steady'].includes(style) ? solid(y) - solid(x) || star(y) - star(x) : star(y) - star(x));
    off[0].click();
  };
  const act = () => {
    const s = S(), M = T.MAP(), ch = s.ch;
    if (!M.outdoor && todo && todo.length) { const id = todo.shift(), n = M.npcs.find(n => n.id === id); if (n) { T.placeBy(n); C.step(50); T.interact(); } return; }
    const L = T.G.role.tasks().filter(t => t.where && !t.done), req = L.filter(t => t.req);
    let t = ch === 'fall' || (ch === 'write' && C.rng() < .5) ? req[0] || L[0] : rnd(L);
    if (['look', 'mania'].includes(ch) && s.ap === 1 && req[0]) t = req[0];
    if (style === 'steady' && ['look', 'mania'].includes(ch)) t = L.find(t => t.where === 'print') && s.ap > 1 ? L.find(t => t.where === 'print') : req[0] || L.find(t => t.where === 'pauw') || t;
    if (!t) { T.G.role.menu().find(m => m.label === '结束回合').fn(); return; }
    todo = t.where === 'inn' && ch !== 'fall' ? ['gerrit', 'katrijn'] : null;
    walk(t.where); T.go(t.where);
  };
  window.__bot = { run, tick() {
    C.step(40); const s = S();
    if (over) return true;
    if (!$('over').hidden) {
      idle = 0;
      if ($('cmpGo')) { compose(); return false; }
      const c = $('ocard'), b = [...c.querySelectorAll('.btns .btn')], text = txt(c);
      if (!b.length) return false;
      b.forEach(e => { const h = e.offsetHeight; if (matchMedia('(pointer:coarse)').matches && h < 44) run.small.push(txt(e) + ' ' + h); });
      if (/结局 · 印刷商/.test(text)) { run.log.push({ t: 'card', ch: 'done', text, end: 1 }); run.end = txt(c.querySelector('h2')); run.html = c.innerHTML; run.state = JSON.parse(JSON.stringify({ ...s, events: [] })); over = true; return true; }
      C.step(300); run.log.push({ t: 'card', ch: s.ch, text }); (b.find(e => e.classList.contains('primary')) || b[0]).click(); return false;
    }
    if (!$('dlg').hidden) {
      idle = 0; const o = [...$('do').querySelectorAll('.opt')], who = txt($('dn'));
      if (o.length) { const opts = o.map(e => [txt(e.querySelector('span')), txt(e.querySelector('small'))]), k = pickOpt(who, opts); run.log.push({ t: 'choose', ch: s.ch, who, text: txt($('dm')), opts, pick: k, sys: who === '结束回合' }); o[who === '结束回合' ? 0 : k].click(); return false; }
      if (!$('dmore').hidden) { const m = txt($('dm')); C.step(100); run.log.push({ t: 'say', ch: s.ch, who, text: m }); $('dlg').click(); } else $('dlg').click();
      return false;
    }
    if (T.lock() > 0) { idle = 0; if (++held > 20) { key('e'); held = 0; stuck++; } if (stuck > 400) throw new Error("卡住了：锁 " + T.lock() + " " + s.ch + " " + T.MAP().base + " " + $("title").hidden + txt($("dn")) + " ap" + s.ap); return false; }
    held = 0;
    if (++idle > 12) { idle = 0; if (++stuck > 400) throw new Error('卡住了：' + s.ch + ' ' + JSON.stringify(T.G.role.tasks().map(t => t.text))); act(); }
    return false;
  } };
}

(async () => {
  const br = await chromium.launch(), rows = []; let bad = 0;
  for (const style of STYLES) for (let seed = 1; seed <= N; seed++) {
    const v = seed % 2 ? 0 : 1, ctx = await br.newContext(VIEWS[v]), pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push(String(e)));
    await pg.addInitScript(s => { window.__SEED__ = s; }, seed); await pg.addInitScript({ path: path.join(__dirname, 'clock.js') });
    await pg.route(/^https?:/, r => r.abort()); await pg.goto(FILE);
    await pg.evaluate(() => { for (let i = 0; i < 20; i++) window.__clock.step(50); window.__HUB.setEdition('tulip'); window.__TL.Printer.start(); });
    await pg.evaluate(bot, style);
    let end = false, why = '';
    try { for (let i = 0; i < 400 && !end; i++) end = await pg.evaluate(async () => { for (let k = 0; k < 40; k++) { if (window.__bot.tick()) return true; for (let j = 0; j < 6; j++) await Promise.resolve(); } return false; }); } catch (e) { why = String(e).slice(0, 300); }
    const run = await pg.evaluate(() => ({ ...window.__bot.run, errs: window.__ERRORS__ }));
    if (!end || run.errs.length || errs.length || run.small.length) { bad++; console.log('✗', style, seed, why, run.errs, errs, run.small.slice(0, 3), run.log.slice(-2)); }
    const m = measure(run), q = sameness(run), s = run.state || { books: [], chk: {} }, all = s.books.flatMap(b => b.items);
    rows.push({ 打法: style, 种子: seed, 屏: v ? '电脑' : '手机', 结局: run.end, 分钟: +m.min.toFixed(1), 选择: m.choices, 剩钱: s.cash, 问清: Object.keys(s.chk).length, 听来的: all.filter(k => /^(e_|onion|barter|chimney|street|canal)/.test(k)).length, 传回来的: all.filter(k => k.startsWith('e_')).length, 卖出: s.books.reduce((a, b) => a + b.copies, 0), 收钱: !!s.hush, 重合: +q.max.toFixed(2), 重复: +q.repeat.toFixed(2) });
    if (process.env.OUT) require('fs').writeFileSync(`${process.env.OUT}/${style}-${seed}.json`, JSON.stringify(run));
    await ctx.close();
  }
  await br.close(); console.table(rows);
  const mins = rows.map(r => r.分钟); console.log(`共 ${rows.length} 局，出问题 ${bad} 局；时长 ${Math.min(...mins)}–${Math.max(...mins)} 分钟；结局：${[...new Set(rows.map(r => r.结局))].join('、')}`);
  process.exit(bad ? 1 : 0);
})();

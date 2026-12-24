#!/usr/bin/env node
// 用法见 README.md。例：node run.js --roles whale --seeds 1-6
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright-core');
const { measure, sameness } = require('./metrics');

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] || '').startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1]; };
const range = s => String(s).split(',').flatMap(p => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const game = path.resolve(arg('game', path.join(__dirname, '../../game/index.html')));
const out = path.resolve(arg('out', path.join(__dirname, 'out')));
const seeds = range(arg('seeds', '1-6'));
const roles = arg('roles', 'whale,wolf,retail,reborn').split(',');
const views = arg('views', 'phone,desktop').split(',');
const jobs = +arg('jobs', 4), LIMIT = +arg('limit', 25);
const VIEW = { phone: { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } };
const NAME = { whale: '鹿', wolf: '狼', retail: '散户', reborn: '东山再起', phone: '手机', desktop: '电脑' };
const ENDINGS = { whale: 'w_honest,w_coconut,w_admit,w_crash,w_pledge,w_whistle,w_auditquit,w_broke', wolf: 'f_hunt,f_put,f_liq,f_free,f_early,f_sec,f_fake,f_sold,f_clean', reborn: 'r_phoenix,r_cheap,r_small,r_broke,r_quit,r_relapse,r_liquid', retail: 's_top,s_hold,s_all,s_count,s_stop,s_skip' };

async function play(browser, job) {
  const ctx = await browser.newContext({ ...VIEW[job.view], locale: 'zh-CN' });
  const page = await ctx.newPage(), errors = [];
  await page.route(/^https?:/, r => r.abort()); // 字体之类的外部文件不等
  page.on('pageerror', e => errors.push('pageerror ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) errors.push('console ' + m.text()); });
  const store = { lk2_music: false, lk_mv_mute: true, ...(job.store || {}) };
  await page.addInitScript(([s, st]) => { window.__SEED__ = s; try { if (!sessionStorage.on) { localStorage.clear(); for (const k in st) localStorage.setItem(k, JSON.stringify(st[k])); sessionStorage.on = 1; } } catch (e) { } }, [job.seed, store]);
  for (const f of ['clock.js', 'plans.js']) await page.addInitScript({ path: path.join(__dirname, f) });
  const tag = [job.role, job.plan || 'seed' + job.seed, job.view].join('_');
  await page.exposeFunction('__shot', async n => { await new Promise(r => setTimeout(r, 700)); await page.screenshot({ path: path.join(out, tag + '_' + n + '.png') }); });
  await page.goto('file://' + game);
  await page.addScriptTag({ path: path.join(__dirname, 'bot.js') });
  let r;
  try { r = await page.evaluate(o => window.__bot.run(o), { role: job.role, touch: job.view === 'phone', plan: job.plan, fullMV: job.fullMV, shots: job.shots }); }
  catch (e) { r = { ok: false, stuck: '页面崩溃：' + e.message, log: [], errors: [], stats: { walkMs: 0, doors: 0, sceneMs: 0, covered: [], small: {}, unreach: [] }, at: {} }; }
  if (!r.ok) await page.screenshot({ path: path.join(out, tag + '_卡住.png') }).catch(() => { });
  await ctx.close();
  r.errors = [...new Set([...(r.errors || []), ...errors])];
  Object.assign(r, { job, m: measure(r), s: sameness(r) });
  fs.writeFileSync(path.join(out, tag + '.json'), JSON.stringify(r, null, 1));
  return r;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const list = [];
  const planStore = { f_clean: { lk2_whale: { jump: 0, voucher: 0, ads: 0, zhouFired: false, zhouSus: false } } };
  if (arg('endings', false)) {
    const only = arg('endings') === true ? null : arg('endings').split(',');
    for (const role of roles) for (const p of ENDINGS[role].split(',')) if (!only || only.includes(p)) for (const view of views) list.push({ role, plan: p, view, seeds, store: planStore[p] });
  } else for (const role of roles) for (const view of views) for (const seed of seeds) list.push({ role, view, seed, fullMV: seed === seeds[0], shots: !!arg('shots', false) && seed === seeds[0] });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  const res = []; let next = 0;
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (next < list.length) {
      const j = list[next++]; let r;
      if (j.plan) { // 换几个种子试，走到指定结局为止
        for (const seed of j.seeds) { r = await play(browser, { ...j, seed }); r.tries = seed; if (r.ending === j.plan || !r.ok) break; }
      } else r = await play(browser, j);
      res.push(r);
      const bad = !r.ok ? '卡住 ' + r.stuck.split('\n')[0] : r.errors.length ? '报错 ' + r.errors[0].split('\n')[0] : j.plan && r.ending !== j.plan ? '没走到，结局是 ' + r.ending : 'OK';
      console.log(`${NAME[j.role]} ${NAME[j.view]} ${j.plan || '种子' + j.seed}  ${r.m.min.toFixed(1)} 分  字 ${r.m.chars}  选 ${r.m.choices}  门 ${r.m.doors}  卡 ${r.m.cards}  结局 ${r.ending}  ${bad}`);
    }
  }));
  await browser.close();

  const avg = a => a.reduce((x, y) => x + y, 0) / a.length, f = (x, n = 1) => x.toFixed(n);
  const L = ['| 视角 | 局数 | 最长 | 平均 | 字 | 选择 | 进门 | 卡 | 章节重合（平均 / 最高） | 重复选择 | 报错 | 卡死 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = false;
  for (const role of roles) {
    const R = res.filter(r => r.job.role === role); if (!R.length) continue;
    const err = R.filter(r => r.errors.length).length, stuck = R.filter(r => !r.ok).length, max = Math.max(...R.map(r => r.m.min));
    if (err || stuck || max > LIMIT || R.some(r => r.job.plan && r.ending !== r.job.plan)) fail = true;
    L.push(`| ${NAME[role]} | ${R.length} | ${f(max)} 分${max > LIMIT ? ' ❌' : ''} | ${f(avg(R.map(r => r.m.min)))} 分 | ${f(avg(R.map(r => r.m.chars)), 0)} | ${f(avg(R.map(r => r.m.choices)))} | ${f(avg(R.map(r => r.m.doors)))} | ${f(avg(R.map(r => r.m.cards)))} | ${f(avg(R.map(r => r.s.avg)), 2)} / ${f(Math.max(...R.map(r => r.s.max)), 2)} | ${f(avg(R.map(r => r.s.repeat)) * 100, 0)}% | ${err} | ${stuck} |`);
  }
  if (arg('endings', false)) L.push('', '走到的结局：' + res.map(r => `${r.job.plan}${r.ending === r.job.plan ? '✓' : '✗'}（${NAME[r.job.view]}）`).join('　'));
  const covered = [...new Set(res.flatMap(r => r.stats.covered.map(c => NAME[r.job.view] + ' ' + c)))];
  if (covered.length) L.push('', '按钮被挡住：' + covered.join('；'));
  fs.writeFileSync(path.join(out, arg('endings', false) ? 'endings.md' : 'summary.md'), L.join('\n') + '\n');
  console.log('\n' + L.join('\n'));
  process.exit(fail ? 1 : 0);
})();

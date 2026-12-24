// 试玩机器人：跑在网页里，像玩家一样走路、进门、说话、选选项，直到出现结局卡。
// 只通过按键 / 点击 / 摇杆来玩，不直接改游戏状态。用 window.__xxx 只是为了“看”地图和人物位置。
(() => {
  const FRAME = 50; // 每帧 50 毫秒（游戏自己的上限）
  const TS = 16;
  const $ = id => document.getElementById(id);
  const clk = window.__clock, rng = clk.rng;
  const G = () => window.__G, P = () => window.__P, MAP = () => window.__map();
  const chan = new MessageChannel();
  let wake = null;
  chan.port1.onmessage = () => { const w = wake; wake = null; w && w(); };
  const macro = () => new Promise(r => { wake = r; chan.port2.postMessage(0); });
  const setCap = Element.prototype.setPointerCapture;
  Element.prototype.setPointerCapture = function (id) { try { setCap.call(this, id); } catch (e) { /* 模拟的手指没有真的指针 */ } };

  let plan, touch, log, stats, lastPos, stall, attempts, turnKey, done, barLast, appSteps, lastSig, sigN;
  class Stuck extends Error {}

  const pickOf = a => a[Math.floor(rng() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- 时间 ----------
  async function frame(n = 1) {
    for (let i = 0; i < n; i++) {
      const p = P(), m = MAP();
      clk.step(FRAME);
      await macro();
      const q = P();
      if (lastPos && lastPos.m === MAP() && m === MAP() && q.moving) {
        const d = Math.hypot(q.x - lastPos.x, q.y - lastPos.y);
        if (d < 8) { stats.walkPx += d; stats.walkMs += FRAME; }
      }
      lastPos = { x: q.x, y: q.y, m: MAP() };
      if (!$('mv').hidden) stats.mvMs += FRAME;
      else if (G().overlay) stats.sceneMs += FRAME;
      if (++stall > 2400) throw new Stuck('两分钟（游戏时间）没有任何进展');
      if (window.__ERRORS__.length > 20) throw new Stuck('报错太多');
    }
  }

  // ---------- 输入 ----------
  const NAMES = { left: 'a', right: 'd', up: 'w', down: 's' };
  const key = (type, k) => dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));
  async function press(k) {
    key('keydown', k); await frame(); key('keyup', k);
  }
  function pointer(el, type, x, y) {
    el.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: touch ? 'touch' : 'mouse' }));
  }
  let held = null;
  function hold(dir) {
    if (held === dir) return;
    if (touch) {
      const j = $('joy'), r = j.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const v = { left: [-44, 0], right: [44, 0], up: [0, -44], down: [0, 44] }[dir];
      if (!dir) pointer(j, 'pointerup', cx, cy);
      else { if (!held) pointer(j, 'pointerdown', cx, cy); pointer(j, 'pointermove', cx + v[0], cy + v[1]); }
    } else {
      if (held) key('keyup', NAMES[held]);
      if (dir) key('keydown', NAMES[dir]);
    }
    held = dir;
  }
  async function act() { // “调查”键
    hold(null);
    if (touch) { pointer($('tA'), 'pointerdown', 0, 0); await frame(); pointer($('tA'), 'pointerup', 0, 0); }
    else await press('e');
  }
  function click(el, what) {
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    if (!(top && (top === el || el.contains(top)))) {
      const by = top ? (top.id || top.className || top.tagName) : '屏幕外';
      const s = `${what}：被「${by}」挡住`;
      if (!stats.covered.includes(s)) stats.covered.push(s);
    }
    if (touch && r.height && r.height < 44) stats.small[what] = Math.min(stats.small[what] || 99, Math.round(r.height));
    el.click();
  }

  // ---------- 记录 ----------
  function chapter() {
    const g = G(), S = g.state || {};
    if (g.mode === 'whale') return S.ch === 'q' ? 'Q' + (S.q + 2) : S.ch;
    if (g.mode === 'reborn') return S.ch === 'r' ? '第' + (S.stage + 1) + '回合' : S.ch;
    if (g.mode === 'retail') return S.ti <= 2 ? '上市' : S.ti <= 5 ? '狂热' : '风暴';
    return S.ch;
  }
  const textOf = el => (el.innerText || '').replace(/\s+/g, ' ').trim();
  function rec(o) { stall = 0; log.push(Object.assign({ ch: chapter(), day: G().state && G().state.day }, o)); }

  // ---------- 选选项 ----------
  const LEAVE = /^(算了|走开|走了|离开|没事|看看就走|先不|再想想|再看看|再查查|不用了|不调了|关闭|关掉 App|以后再说|再说吧|先放着|（低头走开）)/;
  function choose(who, msg, opts) { // opts: [{label, sub, off}]
    const live = opts.map((o, i) => i).filter(i => !opts[i].off);
    if (!live.length) return -1;
    const find = re => live.find(i => re.test(opts[i].label));
    // 系统菜单
    if (who === '结束回合') return 0;
    if (who === '行动菜单') return find(/关闭/);
    if (msg.startsWith('（对方看着你')) return rng() < .85 ? 0 : 1;
    // 剧本里写好的选择
    for (const [w, re, times, when] of plan.rules || []) {
      if (when && !when(G().state)) continue;
      if (!w.test(who + '｜' + msg)) continue;
      const i = find(re); if (i === undefined) continue;
      const id = w + '' + re;
      if (times && (stats.used[id] || 0) >= times) continue;
      stats.used[id] = (stats.used[id] || 0) + 1;
      return i;
    }
    // 会一直循环的界面：做一两件事就离开
    if (who === '炒股 App' || /交易终端/.test(who)) {
      if (++appSteps > (rng() < .5 ? 1 : 2)) { appSteps = 0; const i = find(/关掉 App|离开/); if (i !== undefined) return i; }
    }
    const w = live.map(i => LEAVE.test(opts[i].label) ? .35 : 1);
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let k = 0; k < live.length; k++) { r -= w[k]; if (r <= 0) return live[k]; }
    return live[live.length - 1];
  }

  // 处理一次“眼前的界面”。有东西处理了就返回 true。
  async function handle() {
    const g = G();
    if (!$('mv').hidden) return handleMV();
    if (!$('over').hidden) return handleCard();
    if (!$('dlg').hidden) return handleDlg();
    if (g.overlay) return handleScene();
    if (g._bar !== undefined && g._bar !== barLast) { const b = barLast; barLast = g._bar; if (b !== undefined && g.lock) return handleBar(); }
    return false;
  }
  async function handleDlg() {
    const btns = [...$('do').querySelectorAll('.opt')];
    if (btns.length) {
      const who = $('dn').textContent, msg = textOf($('dm'));
      const opts = btns.map(b => ({ label: b.querySelector('span').innerText.replace(/^\d+\.\s*/, ''), sub: b.querySelector('small') ? b.querySelector('small').innerText : '', off: b.disabled }));
      const sys = who === '行动菜单' || who === '结束回合';
      const timed = $('do').firstElementChild && !$('do').firstElementChild.classList.contains('opt');
      const i = timed && rng() < (plan.silent || 0) ? -1 : choose(who, msg, opts);
      rec({ t: 'choose', who, text: msg, opts: opts.map(o => [o.label, o.sub]), pick: i, sys, timed });
      if (i < 0) { await frame(140); return true; }
      loopGuard(who + msg + i);
      if (touch) click(btns[i], '选项按钮'); else { click(btns[i], '选项按钮'); }
      await frame(2);
      return true;
    }
    // 普通台词：先等打字机，再继续
    if ($('dmore').hidden) { if (touch) $('dlg').click(); else await press('e'); await frame(2); if ($('dmore').hidden) return true; }
    const who = $('dn').textContent, text = textOf($('dm'));
    rec({ t: 'say', who, text });
    loopGuard(who + text);
    await frame(2);
    if (touch) $('dlg').click(); else await press('e');
    await frame(2);
    return true;
  }
  let endSeen = 0;
  async function handleCard() {
    const oc = $('ocard'), btns = [...oc.querySelectorAll('.btns .btn')];
    if (!btns.length) { await frame(); return true; }
    const raw = oc.innerText || '', text = raw.replace(/\s+/g, ' ').trim();
    const eyebrow = oc.querySelector('.eyebrow') ? oc.querySelector('.eyebrow').textContent : '';
    if (/^结局/.test(eyebrow)) {
      if (!endSeen) {
        endSeen = 1;
        await frame(20);
        rec({ t: 'card', end: 1, text: textOf(oc), n: btns.length });
        if (plan.shots) await plan.shots('结局');
        click(btns[0], '卡片按钮'); await frame(8);
        return true;
      }
      done = true; return true;
    }
    if (endSeen) { rec({ t: 'card', after: 1, text }); await frame(8); click(btns[0], '卡片按钮'); await frame(4); return true; }
    // 地图
    if ($('mapClose')) { $('mapClose').click(); await frame(4); return true; }
    if (btns.length > 1) { // 卡片上带选项（交易终端）
      const opts = btns.map(b => ({ label: b.innerText.trim(), sub: '', off: b.disabled }));
      const i = choose(eyebrow, text, opts);
      rec({ t: 'choose', who: eyebrow, text, opts: opts.map(o => [o.label, '']), pick: i });
      await frame(8); click(btns[i], '卡片按钮'); await frame(4); return true;
    }
    const term = [...oc.querySelectorAll('.term')].map(e => e.innerText.replace(/\s+/g, ' ').trim());
    rec({ t: 'card', text, terms: term.length, n: 1 });
    loopGuard(text);
    await frame(8);
    if (plan.shots && !stats.shot) { stats.shot = 1; await plan.shots('开场'); }
    if (touch) click(btns[0], '卡片按钮'); else await press('enter');
    await frame(4);
    return true;
  }
  async function handleMV() {
    if (!stats.mvSeen) { stats.mvSeen = 1; rec({ t: 'mv' }); }
    stall = 0;
    if (plan.fullMV) { await frame(20); if (plan.shots && !stats.mvShot && stats.mvMs > 15000) { stats.mvShot = 1; await plan.shots('MV'); } stats.mvFull = 1; return true; }
    await frame(4); await press('escape'); await frame(4);
    return true;
  }
  async function handleScene() { // 熔断大屏、烟花、蹲点
    const o = G().overlay;
    if (!o.__seen) { o.__seen = 1; rec({ t: 'scene', name: o.boss ? '蹲点' : o.booms ? '烟花' : '熔断' }); if (o.boss) o.__skill = rng() < (plan.skill ?? .85); }
    if (o.boss) {
      const hide = (o.boss.st === 'warn' || o.boss.st === 'look') && (o.__skill || o.prog < .5);
      if (touch) pointer($('tA'), hide ? 'pointerdown' : 'pointerup', 0, 0); else key(hide ? 'keydown' : 'keyup', ' ');
      if (G().hold && !hide) G().hold = false;
      await frame(); return true;
    }
    await frame(20);
    if (G().overlay === o) { if (touch) pointer($('cv'), 'pointerdown', 10, 10); else await press('e'); }
    await frame(2);
    return true;
  }
  async function handleBar() { // 敲钟、谈判：指针走到中间时按
    rec({ t: 'bar' });
    const tol = rng() < (plan.skill ?? .7) ? .05 : .3;
    for (let i = 0; i < 400; i++) { await frame(); if (Math.abs(G()._bar - .5) < tol) break; }
    await act(); await frame(3); barLast = undefined;
    return true;
  }
  function loopGuard(sig) { if (sig === lastSig) { if (++sigN > 25) throw new Stuck('同一句话重复了 25 次：' + sig.slice(0, 60)); } else { lastSig = sig; sigN = 0; } }
  async function settle(max = 4000) { // 处理到可以自由走动为止
    for (let i = 0, calm = 0; i < max && !done; i++) {
      if (await handle()) { calm = 0; continue; }
      await frame();
      if (!G().lock) { if (++calm >= 3) return; } else calm = 0;
    }
  }

  // ---------- 走路 ----------
  const solid = (x, y, extra) => {
    if (window.__feet(x, y)) return true;
    return (MAP().npcs || []).some(n => n !== extra && n.vis() && !n.ghost && Math.abs(n.x - x) < 10 && Math.abs(n.y - y) < 7);
  };
  // 每 4 像素一格的广度优先。先找离墙有 2 像素余地的路，没有再贴着墙走
  const path = (goal, avoid) => search(goal, avoid, 2) || search(goal, avoid, 0);
  function search(goal, avoid, gap) {
    const m = MAP(), p = P(), Q = 4, W = Math.ceil(m.w * TS / Q), H = Math.ceil(m.h * TS / Q);
    const sx = Math.round(p.x / Q), sy = Math.floor(p.y / Q), id = (x, y) => y * W + x;
    const prev = new Int32Array(W * H).fill(-2); prev[id(sx, sy)] = -1;
    const q = [[sx, sy]];
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h];
      if (goal(x * Q, y * Q)) {
        const out = []; let k = id(x, y);
        while (k >= 0) { out.push([k % W * Q, Math.floor(k / W) * Q]); k = prev[k]; }
        out.reverse();
        return out.filter((a, i) => i === 0 || i === out.length - 1 || (out[i + 1][0] - a[0]) * (a[1] - out[i - 1][1]) !== (out[i + 1][1] - a[1]) * (a[0] - out[i - 1][0]));
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy;
        if (a < 1 || b < 1 || a >= W || b >= H || prev[id(a, b)] !== -2) continue;
        if (solid(a * Q, b * Q)) continue;
        if (gap && (window.__feet(a * Q - gap, b * Q) || window.__feet(a * Q + gap, b * Q) || window.__feet(a * Q, b * Q - gap) || window.__feet(a * Q, b * Q + gap))) continue;
        if (dy > 0 && !m.outdoor && m.rows[Math.floor(b * Q / TS)] && m.rows[Math.floor(b * Q / TS)][Math.floor(a * Q / TS)] === 'x') continue; // 别踩出口
        if (avoid && avoid(a * Q, b * Q)) continue;
        prev[id(a, b)] = id(x, y); q.push([a, b]);
      }
    }
    return null;
  }
  // 走到满足 goal 的地方；中途弹出对话就停下。返回 'ok' / 'stop' / 'none'
  async function walk(goal, avoid) {
    for (let tries = 0; tries < 8; tries++) {
      const way = path(goal, avoid); if (!way) { hold(null); await frame(10); continue; }
      let ok = true;
      for (const [wx, wy] of way.length > 1 ? way.slice(1) : way) {
        for (const ax of ['x', 'y']) {
          const t = ax === 'x' ? wx : wy; let last = 1e9, bad = 0;
          while (Math.abs(P()[ax] - t) > 1.8) {
            if (G().lock || !$('dlg').hidden || G().overlay) { hold(null); return 'stop'; }
            const d = t - P()[ax];
            hold(ax === 'x' ? (d > 0 ? 'right' : 'left') : (d > 0 ? 'down' : 'up'));
            await frame();
            const e = Math.abs(P()[ax] - t); if (e >= last - .3) { if (++bad > 6) { ok = false; break; } } else bad = 0; last = e;
          }
          if (!ok) break;
        }
        if (!ok) break;
      }
      hold(null); await frame();
      if (ok) return 'ok';
      await face(pickOf(Object.keys(VEC))); // 卡在墙角了，挪一步再找路
    }
    return 'none';
  }
  async function face(dir) { hold(dir); await frame(); hold(null); await frame(); }
  const VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  async function talk(n) {
    for (let k = 0; k < 6; k++) {
      let dir = null;
      const r = await walk((x, y) => Object.keys(VEC).some(d => {
        const f = [x + VEC[d][0] * 10, y - 4 + VEC[d][1] * 10];
        const dist = m => Math.hypot(m.x - f[0], m.y - 4 - f[1]);
        if (dist(n) > 13 || (MAP().npcs || []).some(m => m !== n && m.vis() && dist(m) < dist(n))) return false;
        dir = d; return true;
      }));
      if (r === 'stop') return true;
      if (r === 'none') return false;
      await face(dir);
      if (window.__nearNPC() === n) { await act(); await frame(2); if (G().lock) { await settle(); return true; } }
    }
    return false;
  }
  async function useSpot(s) {
    const hit = (x, y) => Math.floor(x / TS) === s.x && Math.floor((y - 2) / TS) === s.y || (s.r && Math.hypot(s.x * TS + 8 - x, s.y * TS + 8 - y) < s.r - 3);
    const front = (x, y) => Object.keys(VEC).find(d => Math.floor((x + VEC[d][0] * 10) / TS) === s.x && Math.floor((y - 4 + VEC[d][1] * 10) / TS) === s.y);
    const crowd = (x, y, d) => (MAP().npcs || []).some(n => n.vis() && Math.hypot(n.x - x - VEC[d][0] * 10, n.y - y - VEC[d][1] * 10) < 20); // 旁边站着人就会先跟人说话
    for (let k = 0; k < 4; k++) {
      let dir = null;
      const r = await walk((x, y) => { const free = Object.keys(VEC).some(d => !crowd(x, y, d)); if (hit(x, y) && free) { dir = Object.keys(VEC).find(d => !crowd(x, y, d)); return true; } const d = front(x, y); if (d && !crowd(x, y, d)) { dir = d; return true; } return false; });
      if (r === 'stop') return true;
      if (r === 'none') return false;
      if (dir) await face(dir);
      if (window.__nearSpot() && !window.__nearNPC()) { await act(); await frame(2); if (G().lock) { await settle(); return true; } }
      else { const f = pickOf(Object.keys(VEC)); await face(f); if (window.__nearSpot() && !window.__nearNPC()) { await act(); await frame(2); if (G().lock) { await settle(); return true; } } }
    }
    return false;
  }

  // ---------- 去一个地方 ----------
  async function goTo(where, taskEl) {
    if (!MAP().outdoor && MAP().id === where) return true;
    const r = rng();
    if (MAP().outdoor && r < (plan.footwork ?? .2)) { // 有时候真的自己走过去
      const d = window.__doorPos(where); if (!d) return false;
      const w = await walk((x, y) => Math.abs(x - d.stand.x) < 5 && Math.abs(y - d.stand.y) < 5);
      await settle(); if (done) return true;
      if (w === 'none') return false;
    } else if (r < .4 || !taskEl) { // 打开地图点一下
      if (touch) click($('bMap'), '地图按钮'); else await press('m');
      await frame(3);
      const b = [...document.querySelectorAll('.mapb')].find(b => b.dataset.id === where);
      if (!b) { if ($('mapClose')) $('mapClose').click(); await frame(3); if (where !== 'stand') return false; window.__travel(where); } // 报摊只在任务里能点
      else click(b, '地图地点');
      await frame(3); await settle();
    } else { // 点任务条
      taskEl.click(); await frame(3); await settle();
    }
    if (done) return true;
    if (['park', 'alley', 'stand'].includes(where)) return true;
    const door = window.__doorPos(where), before = MAP();
    for (let k = 0; k < 40 && MAP() === before && !G().lock; k++) { // 往上走进门
      const dx = door.x - P().x; if (Math.abs(dx) > 2.5) hold(dx > 0 ? 'right' : 'left'); else hold('up');
      await frame();
    }
    hold(null);
    await settle();
    if (MAP().outdoor || done || endSeen) return false;
    stats.doors++; rec({ t: 'door', to: where });
    return true;
  }

  // 每个地点该找谁：先按任务文字，再按谁头上有“！”
  function targets(where, text) {
    const m = MAP(), N = re => m.npcs.filter(n => n.vis() && re.test(n.name || '')), S = re => (m.spots || []).filter(s => re.test(s.label || ''));
    const out = [];
    const mode = G().mode;
    if (/小周|店员|熟人|人心惶惶/.test(text)) out.push(...N(/小周/));
    if (/猫/.test(text)) out.push(...N(/小猫/));
    if (/布告栏/.test(text)) out.push(...S(/布告栏/));
    if (/老李/.test(text)) out.push(...N(/老李/));
    if (/王阿姨|散户/.test(text)) out.push(...N(/王阿姨/));
    if (/反击/.test(text)) out.push(...N(/公关/));
    if (/老钱/.test(text)) out.push(...N(/老钱/));
    if (/敲钟台/.test(text)) out.push(...S(/敲钟台/));
    if (/补贴/.test(text)) out.push(...N(/财务总监|投行经理/));
    if (/债主/.test(text)) out.push(...N(/债主/));
    if (where === 'ware') out.push(...S(/券堆|文件柜/), ...N(/供应链/));
    if (where === 'stand') out.push(...S(/报摊/));
    if (/蹲点|录过/.test(text)) out.push(...S(/蹲点|录过/));
    if (where === 'broker') out.push(...N(/狐狸/));
    out.push(...m.npcs.filter(n => n.vis() && n.alert && n.alert()));
    if (['s1', 's2', 's3'].includes(where)) out.push(...N(/店长/), ...N(/排队|顾客/));
    if (!m.outdoor) out.push(...shuffle(m.npcs.filter(n => n.vis() && !/顾客|^记者$/.test(n.name || ''))));
    return [...new Set(out)];
  }
  async function sneak() { // 狼：摸黑去文件柜，躲着保安的手电
    const m = MAP(), cab = m.spots.find(s => /文件柜/.test(s.label)); if (!cab) return;
    const gd = () => window.__F.guard;
    const danger = (x, y) => { const q = gd(); if (!q) return false; const a = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[q.dir]; const dx = x - q.x, dy = y - 6 - (q.y - 10); let da = Math.atan2(dy, dx) - a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; return Math.hypot(dx, dy) < 78 && Math.abs(da) < .85; };
    const at = (x, y) => Math.floor(x / TS) === 16 && (Math.floor((y - 2) / TS) === 4) || Math.floor((x + 10) / TS) === 16 && [3, 4].includes(Math.floor((y - 4) / TS));
    for (let i = 0; i < 1500 && MAP() === m; i++) {
      if (await handle()) continue;
      if (G().lock) { await frame(); continue; }
      const way = path(at, danger);
      if (!way) { hold(null); await frame(); continue; }
      if (way.length < 2 || at(P().x, P().y)) { await face('right'); if (window.__nearSpot()) { await act(); await settle(); return; } }
      const [wx, wy] = way[Math.min(1, way.length - 1)], dx = wx - P().x, dy = wy - P().y;
      hold(Math.abs(dx) > 2 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      await frame();
    }
    hold(null);
  }
  async function doTask(t, el) {
    if (t.fn) { if (touch && !$('bApp').hidden) click($('bApp'), 'App 按钮'); else el.click(); await frame(3); await settle(); return true; }
    const S0 = G().state;
    if (!await goTo(t.where, el) || done || G().state !== S0) return false;
    if (t.where === 'ware' && G().mode === 'wolf') { await sneak(); await settle(); return true; }
    const here = MAP();
    for (const x of targets(t.where, t.text).slice(0, 2)) {
      if (done || MAP() !== here || G().lock) return true;
      const ap = S0.ap, turn = S0.turn, n = log.length;
      const ok = x.talk || x.home ? await talk(x) : await useSpot(x);
      if (!ok) { if (!stats.unreach.includes(t.where + '·' + (x.name || x.label))) stats.unreach.push(t.where + '·' + (x.name || x.label)); continue; }
      if (S0.ap !== ap || S0.turn !== turn || log.length > n + 1) return true;
    }
    return true;
  }
  async function explore() { // 顺路逛逛：猫、公园、闲聊
    const spot = pickOf(plan.explore || ['alley', 'park', 'park', 'stand']);
    if (!await goTo(spot) || done) return;
    const m = MAP(), pool = [...m.npcs.filter(n => n.vis() && Math.hypot(n.x - P().x, n.y - P().y) < 130 && (n.talk || n.chat)), ...m.spots.filter(s => Math.hypot(s.x * TS - P().x, s.y * TS - P().y) < 130)];
    if (!pool.length) return;
    const x = pickOf(pool); if (x.home) await talk(x); else await useSpot(x);
  }
  async function endTurn() {
    if (touch) click($('bEnd'), '结束回合按钮'); else await press('n');
    await frame(3);
    if ($('dlg').hidden) { stats.noEnd++; if (stats.noEnd > 30) throw new Stuck('没有任务可做，也结束不了回合'); await frame(20); }
    await settle();
  }

  window.__bot = {
    async run(o) {
      plan = o.plan ? window.__PLANS__[o.plan] : (window.__PLANS__['random:' + o.role] || {}); touch = !!o.touch;
      if (o.fullMV) plan.fullMV = true; if (o.shots) plan.shots = window.__shot;
      log = []; stats = { walkPx: 0, walkMs: 0, sceneMs: 0, mvMs: 0, doors: 0, covered: [], small: {}, unreach: [], used: {}, noEnd: 0 };
      lastPos = null; stall = 0; attempts = {}; done = false; barLast = undefined; appSteps = 0; lastSig = ''; sigN = 0; endSeen = 0;
      const out = { ok: false, stuck: null };
      const t0 = clk.now();
      try {
        await frame(5);
        // 和会客厅里点“就是他了”走同一条路
        const hub = window.__HUB; hub.setEdition('luckin');
        hub.CASES.find(c => c.id === 'luckin').persp.find(p => p.k === o.role).go();
        await frame(5);
        while (!done) {
          await settle(); if (done) break;
          const g = G(), S = g.state, role = g.role;
          const tk = [S.turn, S.ch, S.q, S.stage, S.ti].join(); if (tk !== turnKey) { turnKey = tk; attempts = {}; stats.explored = false; }
          if (touch && $('tasks').hidden) { $('bTask').click(); await frame(6); }
          await frame(6);
          if (G().lock) continue; // 又弹出了别的东西，先处理
          if (plan.before && await plan.before({ S, talk, useSpot, goTo, settle, frame, MAP, P, attempts, endTurn })) continue;
          if (!stats.explored && S.ch !== 'ipo' && rng() < (plan.wander ?? .35)) { stats.explored = true; await explore(); continue; }
          stats.explored = true;
          const list = role.tasks(), els = [...document.querySelectorAll('#tasks .tk')];
          const open = list.map(t => ({ t, el: els.find(e => e.textContent.includes(t.text)) })).filter(({ t, el }) => el && !t.done && (t.where || t.fn) && !(plan.skip && plan.skip(t, S)) && (attempts[t.where + t.text.slice(0, 8)] || 0) < (t.req ? 4 : 1));
          if (!open.length) { await endTurn(); continue; }
          const req = open.filter(x => x.t.req), next = plan.prio ? open.sort((a, b) => plan.prio(b.t, S) - plan.prio(a.t, S))[0] : req.length && rng() < (plan.reqFirst ?? .5) ? req[0] : pickOf(open);
          const k = next.t.where + next.t.text.slice(0, 8); attempts[k] = (attempts[k] || 0) + 1;
          await doTask(next.t, next.el);
        }
        out.ok = true;
      } catch (e) { hold(null); out.stuck = String(e.stack || e); }
      const b = window.__book, S = G().state || {};
      out.ending = out.ok ? b.endings[b.endings.length - 1] : null; out.eggs = S.eggsRun;
      out.at = { ch: chapter(), day: S.day, map: MAP() && MAP().id, turn: S.turn, lock: G().lock, dlg: $('dlg').hidden ? '' : textOf($('dlg')) };
      out.ms = clk.now() - t0; out.stats = stats; out.log = log; out.errors = window.__ERRORS__;
      return out;
    },
  };
})();

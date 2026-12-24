// 把一局的记录算成数字。公式来自 CLAUDE.md：
// 时长 = 字数 ÷ 350 字/分 + 每次选择 5 秒 + 每次进门 12 秒 + 每张卡 2 秒 + 走路时间（MV 不计入）
// 字数按“除了空格都算”（标点、数字也算），这是偏严的算法，也和 v33 那次的结果对得上。
// words 是宽松的算法：一个汉字算 1，连在一起的数字或字母算 1，标点不算。只用来参考。
const strict = s => (s || '').replace(/\s/g, '').length;
const words = s => ((s || '').match(/[\u3400-\u9fff]|[A-Za-z0-9.]*[A-Za-z0-9]/g) || []).length;

function measure(run, count = strict) {
  let chars = 0, choices = 0, cards = 0, says = 0, endChars = 0, afterChars = 0, termBoxes = 0;
  for (const e of run.log) {
    const n = count((e.t === 'say' || e.t === 'choose' ? (e.who || '') : '') + ' ' + (e.text || '')) + (e.opts || []).reduce((a, o) => a + count(o[0]) + count(o[1]), 0);
    if (e.after) { afterChars += n; continue; } // “你和历史”对照表跟着 MV 一起，不计入
    if (e.end) endChars += n;
    if (e.t === 'say') { says++; chars += n; }
    if (e.t === 'choose') { chars += n; if (!e.sys && e.opts.length > 1) choices++; }
    if (e.t === 'card') { cards++; chars += n; termBoxes += e.terms || 0; }
  }
  const walk = run.stats.walkMs / 1000, doors = run.stats.doors;
  const min = chars / 350 + (choices * 5 + doors * 12 + cards * 2 + walk) / 60;
  return { min, chars, endChars, afterChars, choices, cards, says, doors, walk, termBoxes, scene: run.stats.sceneMs / 1000, turns: run.at.turn };
}

// 同质化：每章“谁 + 选项”的集合。系统菜单、结束回合、炒股 App / 交易终端这种工具界面不算剧情选择。
const TOOL = /^(结束回合|行动菜单|炒股 App|买入瑞幸|卖出瑞幸|止损|指数基金|狐狸券商.*|衣柜)$/;
const norm = s => (s || '').replace(/[\d.,]+/g, '#').trim();
function sameness(run) {
  const ch = {}, order = [], seen = new Set(); let later = 0, rep = 0;
  for (const e of run.log) {
    if (e.t !== 'choose' || e.sys || TOOL.test(e.who) || /^（对方看着你/.test(e.text)) continue;
    if (!ch[e.ch]) { ch[e.ch] = new Set(); order.push(e.ch); }
    e.opts.forEach(o => ch[e.ch].add(norm(e.who) + '｜' + norm(o[0])));
  }
  for (const e of run.log) {
    if (e.t !== 'choose' || e.sys || TOOL.test(e.who) || /^（对方看着你/.test(e.text) || e.pick < 0) continue;
    const k = norm(e.who) + '｜' + e.opts.map(o => norm(o[0])).join('/');
    if (order.indexOf(e.ch) > 0) { later++; if (seen.has(k)) rep++; }
    seen.add(k);
  }
  let max = 0, pair = '', sum = 0, n = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
    const A = ch[order[i]], B = ch[order[j]], x = [...A].filter(k => B.has(k)).length, v = x / (A.size + B.size - x);
    sum += v; n++; if (v > max) { max = v; pair = order[i] + ' / ' + order[j]; }
  }
  return { avg: n ? sum / n : 0, max, pair, repeat: later ? rep / later : 0 };
}
module.exports = { words, strict, measure, sameness };

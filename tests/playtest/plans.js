// 剧本：为了证明“每个结局都能走到”，每个结局写一套会走到那里的选法。
// rules: [谁|说了什么, 选哪个, 最多用几次, 什么时候才用]；没写到的地方照样随机。
(() => {
  const honest = [/财报怎么报/, /如实报/];
  const jump = [/财报怎么报/, /多跳几个|接着跳|多记几单|一起上/], voucher = [/财报怎么报/, /关联公司|多跳几个/];
  const deny = [[/夸大了 69%/, /绝对不是/], [/起诉这家做空机构/, /会！/], [/关联公司大量购买/, /当然/], [/继续开店/, /开得更快/]];
  const truth = [[/夸大了 69%/, /是的/], [/起诉这家做空机构/, /欢迎监管/], [/关联公司大量购买/, /自查/], [/继续开店/, /先放慢/]];
  const calmZhou = [/小周｜/, /说实话|夸他认真/];
  const quietStorm = [[/公关总监/, /大 V/], [/公关总监/, /先不反击/], [/审计师｜/, /全力配合/], [/法院/, /撤诉/]];
  const money = [[/资金告急/, /紧急增发/], [/投行经理｜股价/, /增发/]];
  const coconut = async c => { // 去公园的树下翻一翻
    if (c.S.coconut || c.S.ch !== 'q') return false;
    await c.goTo('park'); const s = c.MAP().spots.find(s => /树下/.test(s.label)); if (s) await c.useSpot(s); return true;
  };
  const W = (rules, more) => Object.assign({ role: 'whale', rules: [...rules, ...money], wander: .15, silent: 0 }, more);
  const F = (rules, more) => Object.assign({ role: 'wolf', rules, wander: 0, skill: 1, reqFirst: 0 }, more);
  const R = (rules, more) => Object.assign({ role: 'reborn', rules, wander: 0, reqFirst: 1 }, more);
  const S = (rules, more) => Object.assign({ role: 'retail', rules, wander: 0, reqFirst: 1 }, more);
  const noPublish = (t, S) => t.where === 'den' && S.turnsLeft > 1 && !(S.day >= 175 && !S.flags.forgeAsked);
  const evidence = [[/蹲点|偷偷录下/, /开始蹲点/], [/仓库｜/, /等到天黑|溜进去/], [/林记者｜灰狼/, /广告监测/], [/布告栏｜/, /招一批/], [/小周｜/, /请他喝杯咖啡/], [/对冲基金/, /不卖/], [/P 几张/, /不行/]];
  const closeApp = [/炒股 App｜/, /关掉/];

  window.__PLANS__ = {
    'random:whale': {}, 'random:wolf': {}, 'random:reborn': {}, 'random:retail': {},

    w_honest: W([honest, calmZhou], { explore: ['alley', 'stand'] }),
    w_coconut: W([honest, calmZhou], { before: coconut }),
    w_admit: W([jump, calmZhou, ...truth], { explore: ['alley', 'stand'] }),
    w_crash: W([voucher, calmZhou, ...deny, ...quietStorm, [/投行经理｜/, /不用了|不融资/]]),
    w_pledge: W([voucher, calmZhou, ...deny, ...quietStorm, [/投行经理｜/, /我自己的股票|我的股票|都做/]]),
    w_whistle: W([jump, [/小周｜/, /开除/]]),
    w_auditquit: W([voucher, calmZhou, ...deny, [/审计师｜/, /换一家/], ...quietStorm]),
    w_broke: Object.assign(W([]), { rules: [honest, [/资金告急/, /关掉 600|高利贷/], [/店长｜/, /再开一批/], [/店长｜/, /大办|多发点券/], [/金融中心/, /高价/], [/老街咖啡老板/, /价格战/], [/投行经理｜/, /不用了|不融资/], [/小鹿茶/, /做！/]], skip: t => t.where === 'bank' || t.where === 'news', prio: t => /抢地盘/.test(t.text) ? 9 : ['rival', 'deer', 's1', 's2'].includes(t.where) ? 5 : 1, wander: 0 }),

    f_hunt: F([...evidence, [/交易终端/, /做空 0.5 倍/, 1], [/交易终端/, /离开/], [/狐狸掌柜｜/, /看看交易终端/, 1], [/狐狸掌柜｜/, /走了|硬扛|认了|继续扛/], [/报告怎么发/, /匿名交给/], [/怎么办/, /用我们自己/], [/律师函/, /硬刚/]], { skip: noPublish }),
    f_put: F([...evidence, [/交易终端/, /认沽/, 2], [/交易终端/, /离开/], [/狐狸掌柜｜/, /看看交易终端/, 1], [/狐狸掌柜｜/, /走了/], [/报告怎么发/, /匿名交给/], [/怎么办/, /用我们自己/], [/律师函/, /硬刚/]], { skip: noPublish }),
    f_liq: F([[/交易终端/, /做空 2 倍/, 1], [/交易终端/, /离开/], [/狐狸掌柜｜/, /看看交易终端/, 1], [/狐狸掌柜/, /走了|硬扛|认了|继续扛/], ...evidence, [/报告怎么发/, /不发布/]], { skip: noPublish, reqFirst: 0 }),
    f_free: F([...evidence, [/狐狸掌柜/, /走了/], [/报告怎么发/, /匿名交给/], [/怎么办/, /用我们自己/], [/律师函/, /硬刚/]], { skip: (t, S) => t.where === 'broker' || noPublish(t, S) }),
    f_early: F([...evidence, [/交易终端/, /做空 0.5 倍/, 1, S => S.ch === 'inv'], [/交易终端/, /全部平仓/, 1, S => S.ch === 'storm'], [/交易终端/, /离开/], [/狐狸掌柜｜/, /看看交易终端/, 9, S => !S.coveredEarly], [/狐狸掌柜/, /硬扛|认了|继续扛|走了/], [/报告怎么发/, /匿名交给/], [/怎么办/, /用我们自己/], [/律师函/, /硬刚/]], { skip: (t, S) => noPublish(t, S) || (t.where === 'broker' && S.ch === 'inv' && S.shares > 0) }),
    f_sec: F([...evidence, [/报告怎么发/, /SEC/]], { skip: noPublish }),
    f_fake: F([[/P 几张/, /^P/], [/证据可信度/, /再查查/], [/仓库｜/, /算了/], [/报告怎么发/, /用我们自己/], [/律师函/, /硬刚/], [/对冲基金/, /不卖/], [/狐狸掌柜/, /走了/]], { skip: (t, S) => ['s1', 's2', 's3', 'ware', 'news', 'park', 'bank', 'alley'].includes(t.where) || noPublish(t, S) }),
    f_sold: F([[/对冲基金/, /成交/], ...evidence], { skip: noPublish }),
    f_clean: F([...evidence, [/狐狸掌柜/, /走了/], [/报告怎么发/, /匿名|不发布/], [/怎么办/, /不发布/]], { store: { lk2_whale: { jump: 0, voucher: 0, ads: 0, zhouFired: false, zhouSus: false } }, skip: noPublish }),

    r_phoenix: R([[/债主/, /临时清盘/], [/600 家/, /关掉/], [/24 元的拿铁/, /停掉/], [/公众说/, /公开道歉/], [/要不要找下家/, /留任奖金/], [/联名信/, /独立委员会/], [/还能用吗/, /全部照常/], [/外卖平台/, /不签/], [/财报得好看/, /绝对不行/], [/熟客|老顾客/, /拉进/], [/重新审/, /越严/], [/椰浆都被/, /签下/], [/两拨人/, /大钲/], [/集体诉讼/, /和解/], [/加盟店。听说/, /开放/], [/跟不跟/, /每周 9.9/], [/烘焙工厂/, /埃塞/], [/联名咖啡/, /做！/], [/想和咖啡品牌/, /联名/],
      [/先选第一种/, /浓缩咖啡/], [/浓缩咖啡 \+/, /酱香|丝绒/, 9], [/浓缩咖啡 \+/, /厚乳/, 1], [/浓缩咖啡 \+/, /椰浆/, 1], [/浓缩咖啡 \+/, /橙汁/], [/推上市/, /上市/]], {
      skip: t => t.where === 'ex',
      prio: (t, S) => { // 事情比能做的多，先做要紧的
        const P = [['hq', 'bank', 's1', 'news', 's2'], ['deer', 's1', 'audit', 'ware'], ['bank', 'deer', 'ware', 'rival', 's2', 'audit'], ['audit', 'deer', 'rival', 'hq', 'news'], ['rival', 'bank', 'deer', 'ware']][S.stage];
        const i = P.indexOf(t.where); return i < 0 ? -1 : 10 - i;
      } }),
    r_cheap: R([[/债主/, /临时清盘/], [/公众说/, /不说话/], [/联名信/, /全部开除/], [/还能用吗/, /只认/], [/外卖平台/, /签/], [/财报得好看/, /绝对不行/], [/24 元的拿铁/, /停掉/], [/两拨人/, /大钲/], [/加盟店。听说/, /开放/], [/跟不跟/, /8.8/], [/先选第一种/, /不调了/], [/烘焙工厂/, /不花/]], { reqFirst: .3, skip: t => ['ex', 'deer'].includes(t.where) }),
    r_small: R([[/债主/, /临时清盘/], [/600 家/, /关掉/], [/24 元的拿铁/, /停掉/], [/联名信/, /独立委员会/], [/财报得好看/, /绝对不行/], [/两拨人/, /大钲/], [/加盟店。听说/, /只开直营/], [/跟不跟/, /不跟/], [/烘焙工厂/, /不花/]], { skip: t => t.where === 'ex' }),
    r_broke: R([[/债主/, /先拖着/], [/600 家/, /一家不关/], [/24 元的拿铁/, /继续发券/], [/要不要找下家/, /留任奖金/], [/联名信/, /独立委员会/], [/财报得好看/, /绝对不行/], [/两拨人/, /谁都不站/], [/烘焙工厂/, /在福建/], [/集体诉讼/, /和解/], [/先选第一种/, /不调了/]], { reqFirst: .3 }),
    r_quit: R([[/债主/, /临时清盘|先拖着/], [/联名信/, /我辞职/]]),
    r_relapse: R([[/债主/, /临时清盘/], [/600 家/, /关掉/], [/24 元的拿铁/, /停掉/], [/联名信/, /独立委员会/], [/两拨人/, /大钲/], [/财报得好看/, /稍微调/], [/烘焙工厂/, /不花/]]),
    r_liquid: R([[/债主/, /破产清算/], [/确定吗/, /确定/]]),

    s_skip: S([closeApp, [/50 美元|手机上/, /不买|再看看/], [/到底信谁/, /不碰/], [/抄底/, /不碰/], [/阿杰看着你/, /劝阿杰/]]),
    s_all: S([[/买入瑞幸｜/, /全买/], [/炒股 App｜/, /买入瑞幸/, 1], closeApp, [/阿杰看着你/, /我也借/], [/手机上/, /拿着/], [/看着手机/, /先拿着/], [/到底信谁/, /先拿着/], [/4 月 3 日/, /拿着/]]),
    s_top: S([[/看着手机/, /再看看/], [/手机上是 50/, /现在追进去/], [/到底信谁/, /先拿着/], closeApp, [/阿杰看着你/, /不说话/]], {}),
    s_hold: S([[/买入瑞幸｜/, /四分之一|买 \d+ 股$/], [/炒股 App｜/, /买入瑞幸/, 1], closeApp, [/阿杰看着你/, /不说话/], [/手机上/, /拿着/], [/看着手机/, /先拿着/], [/到底信谁/, /先拿着/]]),
    s_count: S([[/买入瑞幸｜/, /买 \d+ 股/], [/炒股 App｜/, /买入瑞幸/, 1], closeApp, [/要数多久/, /整个下午/], [/看着手机/, /先拿着/], [/手机上/, /全卖/], [/到底信谁/, /不碰/], [/抄底/, /不碰/], [/阿杰看着你/, /劝阿杰/]], { skip: t => t.where === 'bank' }),
    s_stop: S([[/买入瑞幸｜/, /买 \d+ 股/], [/炒股 App｜/, /买入瑞幸/, 1], closeApp, [/一起吗/, /下次/], [/看着手机/, /先拿着/], [/手机上/, /全卖/], [/到底信谁/, /不碰/], [/抄底/, /不碰/], [/阿杰看着你/, /不说话/]], { skip: t => ['s1', 's2', 's3', 'stand'].includes(t.where) }),
  };
})();

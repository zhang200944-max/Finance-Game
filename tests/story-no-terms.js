// 剧情自测：机器人随机玩瑞幸四个视角，直到结局。检查：不出现名词卡、没有空卡片、0 报错、不卡死。
// 人物直接“瞬移”去说话，不测走路。用法：node tests/story-no-terms.js 390 780 [种子] [视角,视角]
const path=require('path');const {chromium}=require('playwright');
const [,,W='390',H='780',SEED='1',ONLY='']=process.argv;const mob=+W<600;
const KINDS=ONLY?ONLY.split(','):['whale','wolf','retail','reborn'];
(async()=>{
  const b=await chromium.launch();let fail=0;
  await Promise.all(KINDS.map(async kind=>{
    const ctx=await b.newContext({viewport:{width:+W,height:+H},hasTouch:mob,isMobile:mob,reducedMotion:'reduce'});const p=await ctx.newPage();const errs=[];
    p.on('pageerror',e=>errs.push(e.message));await p.route(/fonts\.g/,r=>r.abort());
    await p.goto('file://'+path.join(__dirname,'..','game/index.html'));await p.click('#rEnter');await p.waitForTimeout(300);
    await p.evaluate(([kind,seed])=>{
      let s=seed*7919+kind.length;const rnd=()=>(s=s*16807%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];const $=i=>document.getElementById(i);
      const R=window.__RES={cards:0,terms:[],empty:[],titles:[],idle:0,done:null,acts:0,sig:''};
      const key=k=>{dispatchEvent(new KeyboardEvent('keydown',{key:k}));dispatchEvent(new KeyboardEvent('keyup',{key:k}));};
      const c=__HUB.CASES[1];__HUB.Hall.pick(c,c.persp.find(x=>x.k===kind));
      let seen='',t0=performance.now(),since=t0;
      R.timer=setInterval(()=>{
        const G=window.__G,S=G.state,over=!$('over').hidden,dlg=!$('dlg').hidden;
        const sig=[S&&S.day,S&&S.turn,S&&S.ap,over&&$('ocard').innerText.length,dlg&&$('dm').textContent.length,G.overlay&&1,R.acts].join('|');if(sig!==R.sig){R.sig=sig;since=performance.now();}R.idle=performance.now()-since;
        if(over){const oc=$('ocard'),t=oc.innerText;if(t!==seen){seen=t;R.cards++;const h=(oc.querySelector('h2')||{}).innerText||t.slice(0,20);R.titles.push(h);
            if(oc.querySelector('.term,[data-lab]'))R.terms.push(h);
            const body=[...oc.children].filter(e=>!e.matches('h2,.eyebrow,.btns')).map(e=>e.innerText).join('').trim();if(body.length<8)R.empty.push(h);}
          if(S&&S.over&&/eyebrow">[^<]*结局|分享/.test(oc.innerHTML)){R.done=(oc.querySelector('h2')||{}).innerText;clearInterval(R.timer);return;}
          const bs=[...oc.querySelectorAll('button:not(:disabled)')].filter(x=>x.offsetWidth&&!/回到档案馆|再来|全屏/.test(x.innerText));if(G.mode==='hall'){oc.querySelector('.btn.primary').click();return;}if(bs.length)pick(bs).click();return;}
        if(!$('mv').hidden){$('mvX').click();return;}
        if(!$('reel').hidden){key('Escape');return;}
        if(dlg){const bs=[...$('do').querySelectorAll('.opt:not(:disabled)')];if(bs.length)pick(bs).click();else key('Enter');return;}
        if(G.overlay){key(pick(['e','Enter',' ','1','2','Escape']));return;}
        if(G.lock&&G.mode!=='hall'&&rnd()<.1){key('e');return;} // 敲钟这类看准时机按的小游戏
        if(G.lock||!__map()||!G.mode||G.mode==='hall')return;
        R.acts++;const m=__map(),q=rnd(),ns=(m.npcs||[]).filter(n=>n.vis()&&n.talk),sp=(m.spots||[]).filter(x=>x.use&&(!x.vis||x.vis()));
        if(G.mode==='whale'&&S.ch==='ipo'){__W.bell();return;} // 先敲钟，不然序章过不去
        const hot=ns.filter(n=>n.alert&&n.alert());
        if(hot.length&&q<.6)__talk(pick(hot));else if(ns.length&&q<.45)__talk(pick(ns));else if(sp.length&&q<.6)pick(sp).use(sp[0]);
        else if(m.outdoor&&q<.93){const ids=Object.values(m.doors);if(ids.length){const id=pick(ids);G.lock++;G.role.canEnter(id).then(ok=>{G.lock--;if(ok)__enter(id);});}}
        else if(!m.outdoor&&q<.9)__exit();
        else __endTurn();
      },35);
    },[kind,+SEED]);
    const t0=Date.now();let r;for(;;){await p.waitForTimeout(1000);r=await p.evaluate(()=>{const {timer,...o}=window.__RES;return {...o,day:__G.state&&__G.state.day,ch:__G.state&&__G.state.ch,mode:__G.mode};});if(r.done||r.idle>30000||Date.now()-t0>200000)break;}
    const ok=r.done&&!r.terms.length&&!r.empty.length&&!errs.length;if(!ok)fail++;
    console.log(`${W}x${H} 种子${SEED} ${kind}: ${r.done?'结局《'+r.done+'》':'没走完（章 '+r.ch+' 日 '+r.day+' 停了 '+(r.idle/1000|0)+' 秒）'}；卡片 ${r.cards}；带名词卡 ${r.terms.length} ${[...new Set(r.terms)]}；空卡 ${r.empty.length} ${[...new Set(r.empty)]}；报错 ${errs.length} ${errs.slice(0,2)}；${((Date.now()-t0)/1000)|0}s`);
    if(!r.done){await p.screenshot({path:path.join(__dirname,'..','out',`stuck-${W}-${kind}.png`)});console.log('  最后几张：',r.titles.slice(-4),r.mode);}
    await ctx.close();}));
  await b.close();process.exitCode=fail?1:0;
})();

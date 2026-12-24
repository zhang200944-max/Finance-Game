// 名词模式自测：从会客厅走进金库，六个柜子走一遍，56 张卡从头点到尾，走出去，刷新看进度，再进两个案件的六个视角。
// 先装：npm i -D playwright && npx playwright install chromium
// 用法：node tests/terms-mode.js 390 780        （手机，真的拖摇杆、点按钮）
//       node tests/terms-mode.js 1280 800       （电脑，键盘 + 鼠标）
//       node tests/terms-mode.js 390 780 熔断,做空   （只玩这几张）   第 4 个参数是随机种子
// 截图在 out/，有问题时退出码是 1。
const path=require('path'),fs=require('fs');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'out');fs.mkdirSync(OUT,{recursive:true});
const [,,W,H,ONLY,SEED]=process.argv;const w=+W,h=+H,mob=w<600;let seed=+(SEED||1);const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const tag=mob?'phone':'desk';
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:mob,isMobile:mob,deviceScaleFactor:mob?2:1});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errs.push('console '+m.text());});
  await p.route(/fonts\.g/,r=>r.abort());
  const url='file://'+path.join(ROOT,'game/index.html');
  await p.goto(url);const tap=l=>mob?l.tap():l.click();const shot=n=>p.screenshot({path:path.join(OUT,`${tag}-${n}.png`)});
  const st=()=>p.evaluate(()=>({x:__P.x,y:__P.y,m:__map()&&__map().base,lock:__lockN(),mode:__G.mode}));
  const cdp=mob?await ctx.newCDPSession(p):null;
  // 走路：电脑用键盘，手机真的拖摇杆
  const drive=async(dx,dy,on)=>{if(!mob){const ks={ArrowLeft:dx<0,ArrowRight:dx>0,ArrowUp:dy<0,ArrowDown:dy>0};for(const k in ks)await p.keyboard[on&&ks[k]?'down':'up'](k);return;}
    const r=await p.locator('#joy').boundingBox();const cx=r.x+r.width/2,cy=r.y+r.height/2;
    if(on){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+dx*44,y:cy+dy*44}]});}
    else await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});};
  const walk=async(ax,v,room)=>{const s=await st();const d=Math.sign(v-s[ax]);if(Math.abs(v-s[ax])<3)return;await drive(ax==='x'?d:0,ax==='y'?d:0,true);const t0=Date.now();
    for(;;){const c=await st();if((room&&c.m!==room)||(c.m===s.m&&(c[ax]-v)*d>=0))break;if(Date.now()-t0>15000){await drive(0,0,false);throw new Error('走不到 '+ax+'='+v+' 停在 '+JSON.stringify(c));}await p.waitForTimeout(30);}await drive(0,0,false);};
  const act=()=>mob?p.locator('#tA').tap():p.keyboard.press('e');
  await tap(p.locator('#rEnter'));await p.waitForTimeout(500);
  await shot('0-lounge');
  await walk('y',96);await walk('x',21*16+8);await walk('y',62);await p.waitForTimeout(200);await shot('1-door');await act();
  await p.waitForFunction(()=>__map()&&__map().base==='vault'&&__lockN()===0);await p.waitForTimeout(900);await shot('2-vault');
  // 六个柜子都走到面前打开一次
  const V=await p.evaluate(()=>__VAULT.VAULT.map(c=>({name:c.name,x:c.x,y:c.y,t:c.t})));
  const names=await p.evaluate(()=>__labNames()),flat=V.flatMap(c=>c.t);
  if(new Set(flat).size!==56||names.length!==56||names.some(n=>!flat.includes(n)))throw new Error('名单不齐');
  for(const c of [...V].sort((a,b)=>b.y-a.y||a.x-b.x)){await walk('x',96);await walk('y',(c.y+1)*16+12);await walk('x',c.x*16+32);await act();await p.waitForSelector('.vtabs [aria-pressed=true]');const got=await p.locator('.vtabs [aria-pressed=true]').innerText();if(!got.startsWith(c.name))throw new Error('柜子不对 '+got+' '+c.name);await tap(p.locator('[data-close]'));await p.waitForTimeout(80);}
  console.log(tag,'六个柜子都走到了');
  const s0=await st();if(s0.lock)throw new Error('lock');await act();await p.waitForSelector('.vtabs');await shot('3-panel');
  const small=new Map(),bad=[];let n=0;
  const chk=async(card,step)=>{const r=await p.evaluate(()=>{const o=[];const box=document.querySelector('.tlab .box')||document.querySelector('#ocard');
      if(box.scrollWidth>box.clientWidth+1)o.push('横向溢出 '+box.scrollWidth+'>'+box.clientWidth);if(/undefined|NaN|\[object|">/.test(box.innerText))o.push('坏字 '+box.innerText.match(/.{0,12}(undefined|NaN|\[object|">).{0,8}/)[0]);
      const br=box.getBoundingClientRect();if(br.left<0||br.right>innerWidth+1||br.top<0||br.bottom>innerHeight+1)o.push('出屏');
      box.querySelectorAll('button').forEach(b=>{const q=b.getBoundingClientRect();if(q.width&&(q.height<43.5||q.width<43.5))o.push('小按钮 '+b.textContent.slice(0,8)+' '+q.width.toFixed(0)+'x'+q.height.toFixed(0));});return o;});r.forEach(x=>bad.push(card+'/'+step+': '+x));};
  await chk('panel',0);
  for(const c of V){await tap(p.locator('.vtabs button',{hasText:c.name}));
    for(const t of c.t){if(ONLY&&!ONLY.split(',').includes(t))continue;const T0=Date.now();
      const ph=async m=>{await chk(t,m);if(['做空','熔断'].includes(t))await shot(`card-${t}-${m}`);};
      try{
        const btn=p.locator(`.vlist [data-term="${t}"]`);if((await btn.getAttribute('class'))==='open')throw new Error('没玩就显示打开过');await tap(btn);
        const L=p.locator('.tlab');await L.waitFor();const next=async i=>{const f=L.locator('.foot button');await f.waitFor({timeout:15000});await tap(f);await p.waitForFunction(k=>document.querySelector('.tlab .foot .s').textContent.startsWith(k+' /'),i,{timeout:4000});};
        const pickOne=async()=>{const q=L.locator('.pick button:not([disabled])'),k=await q.count();await tap(q.nth(Math.floor(rnd()*k)));};
        await ph(1);await pickOne();await next(2);await ph(2);
        for(let k=0;k<12;k++){const s=L.locator('.steps button');if(!await s.count())break;await p.waitForFunction(()=>{const b=document.querySelector('.tlab .steps button');return !b||!b.disabled;},null,{timeout:8000});if(!await s.count())break;await tap(s);}
        await next(3);await pickOne();await L.locator('.foot button').waitFor({timeout:20000});await ph(3);await next(4);
        const R=L.locator('input[type=range]');for(let i=0;i<await R.count();i++)for(const f of [0,1,rnd()]){await R.nth(i).evaluate((e,f)=>{const a=+e.min,z=+e.max,s=+e.step;e.value=a+Math.round((z-a)*f/s)*s;e.dispatchEvent(new Event('input',{bubbles:true}));},f);await p.waitForTimeout(200);await chk(t,4);} // 等滑杆动画（0.15 秒）停下再量
        await ph(4);await next(5);await pickOne();await ph(5);
        await tap(L.locator('.foot button'));await L.waitFor({state:'detached',timeout:4000});
        if((await p.locator(`.vlist [data-term="${t}"]`).getAttribute('class'))!=='open')throw new Error('没标记打开过');
        n++;console.log(tag,n,t,((Date.now()-T0)/1000).toFixed(1)+'s');
      }catch(e){bad.push(t+' 卡住: '+e.message.split('\n')[0]);await shot('fail-'+t);console.log('FAIL',t,e.message.split('\n')[0]);const x=p.locator('.tlab .x');if(await x.count())await tap(x);}
    }}
  await tap(p.locator('.vtabs button').nth(2));await shot('4-panel-done');
  await tap(p.locator('[data-close]'));await p.waitForTimeout(300);await shot('5-vault-done');
  // 走出去
  await walk('x',96);await walk('y',9*16+10);await walk('y',11*16-2,'vault').catch(e=>{bad.push('出不去 '+e.message);});await p.waitForFunction(()=>__map().base==='lounge'&&__lockN()===0,null,{timeout:5000});await shot('6-back');
  await p.reload();await tap(p.locator('#rEnter'));await p.waitForTimeout(500);
  await p.evaluate(()=>{__VAULT.enter();});await p.waitForFunction(()=>__map().base==='vault'&&__lockN()===0);await p.evaluate(()=>{__VAULT.panel(0);});
  const eb=await p.locator('#ocard .eyebrow').innerText();console.log(tag,'刷新后：',eb);await shot('7-reload');
  await tap(p.locator('[data-close]'));
  // 两个案件、六个视角
  for(const [ci,pi] of [[0,0],[0,1],[1,0],[1,1],[1,2],[1,3]]){
    await p.evaluate(()=>__HUB.goHall());await p.waitForTimeout(150);
    const c=await p.evaluate(ci=>{const c=__HUB.CASES[ci];return {door:c.door,k:c.persp.map(x=>x.k),room:c.room};},ci);
    if(pi===0){await walk('y',96);await walk('x',c.door*16+28);await walk('y',62);await act();}else await p.evaluate(ci=>{__HUB.Hall.enterRoom(__HUB.CASES[ci]);},ci);
    await p.waitForFunction(r=>__map()&&__map().base===r&&__lockN()===0,c.room,{timeout:8000});
    await p.evaluate(([ci,pi])=>{const c=__HUB.CASES[ci];__HUB.Hall.pick(c,c.persp[pi]);},[ci,pi]);await p.waitForTimeout(400);await tap(p.locator('#ocard .btn.primary'));
    const ok=await p.waitForFunction(k=>__G.mode===k,c.k[pi],{timeout:8000}).then(()=>1,()=>0);await p.waitForTimeout(1200);if(pi===0)await shot('case-'+c.k[pi]);
    const anyLab=await p.locator('.tlab').count();console.log(tag,'案件',c.k[pi],ok?'进入正常':'进不去',anyLab?'弹了名词卡!':'');if(!ok)bad.push('case '+c.k[pi]);}
  console.log(tag,'通过',n,'张；报错',errs.length,errs.slice(0,5),'；问题',bad.length);[...new Set(bad)].slice(0,40).forEach(x=>console.log('  ',x));
  await b.close();if(errs.length||bad.length)process.exitCode=1;
})().catch(e=>{console.error('CRASH',e.message);process.exit(1);});

// Local integration check. NODE_PATH must include Playwright. Uses a fresh Edge context.
// Drive the game's animation clock in fixed frames. Only UI actions affect the game.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  let seed=42,t=0,next;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const raf=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='frame'?(next=fn,1):raf(fn);
  window.stepFrames=(n,until)=>{
   for(let i=0;i<n;i++){
    next(t+=50);
    if(until?.includes(document.getElementById('phase').textContent))break;
   }
   return document.getElementById('phase').textContent;
  };
 });
 const step=(n=1,until)=>page.evaluate(([n,u])=>window.stepFrames(n,u),[n,until]);
 const click=selector=>page.locator(selector).first().click();
 const data=(k,v)=>click('[data-'+k+'="'+v+'"]');
 const menu=v=>data('menu',v);
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mg_stillwater_v1')));
 const shot=async name=>{if(process.env.STILLWATER_SHOTS)await page.screenshot({path:path.join(process.env.STILLWATER_SHOTS,name+'.png')});};
 const version=process.argv[2]||'index.html';
 await page.goto(pathToFileURL(path.resolve(version)).href);
 await click('#start');await step();
 const bite='FISH ON THE BAIT!',fight='FIGHTING',ready='READY TO CAST',landed='A CATCH TO REMEMBER';
 async function fish(label,switchTest=false){
  await click('#action');await step(20);
  if(switchTest){
   await click('#slot1');
   let i=0;
   while(!(await page.locator('#slot0').textContent()).includes('鱼讯')&&i++<65)await step(40);
   await click('#slot0');await step();
  }
  assert.equal(await step(2600,[bite]),bite);
  const b=await page.locator('#action').boundingBox();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
  if(switchTest)await page.keyboard.down('Space');else await page.mouse.down();
  const hooked=await step(6);
  if(switchTest)console.log('slot then Space',hooked,await page.evaluate(()=>document.activeElement.id));
  assert.equal(hooked,fight);
  const result=await step(2400,[landed,ready]);
  if(switchTest)await page.keyboard.up('Space');else await page.mouse.up();
  const s=await state();
  console.log(label,s.casts,result,s.pending?.species,s.pending?.weight,s.xp,s.money);
  if(result===landed)return s.pending;
  assert.equal(result,ready);
 }
 {
  const first=await fish('first');assert.ok(first);
  await shot('first');
  await data('settle','keep');await menu('base');
  if(await page.locator('[data-market="sell"]:enabled').count())await data('market','sell');
  if(!await page.locator('[data-market="deliver"]').count()){
   await data('outing','bottom');
   for(let n=0;n<16;n++){
    const c=await fish('order',n===0);
    if(!c)continue;
    if(c.species==='bream'&&c.weight>=.45){await shot('order');await data('settle','keep');await menu('base');break;}
    await data('settle','sell');
   }
  }
  await data('market','deliver');await shot('base');
  await click('[data-base-upgrade]');
  await shot('after-upgrade');
  if((await state()).xp<100){
   await data('outing','float');
   for(let n=0;n<6&&(await state()).xp<100;n++)if(await fish('xp'))await data('settle','sell');
   await menu('base');
  }
  await click('[data-river-trip]');
  await step();
  assert.equal((await state()).water,1);
  const perch=await fish('river',true);
  if(perch)await data('settle','release');
 }
 await menu('book');await data('fish-target','catfish');await data('target-depart','catfish');
 await menu('book');await data('target-wait','catfish');await click('#close');await step();
 const preview=()=>page.evaluate(()=>['fit','powerLabel','fishDistribution','fishShareHint'].map(id=>document.getElementById(id).innerText));
 const prior=await preview(),saved=await state();
 await page.reload();await click('#start');await step();
 assert.deepEqual(await preview(),prior);
 await click('#action');await step(20);await shot('catfish');
 await step(2600,[bite]);await page.keyboard.down('Space');assert.equal(await step(7),fight);
 await page.mouse.move(360,280);await page.mouse.wheel(0,100);await page.waitForTimeout(100);await step(4);
 await page.keyboard.press('l');await step(2);await page.keyboard.press('l');await step(2);await page.keyboard.up('Space');
 await menu('guide');
 const [download]=await Promise.all([page.waitForEvent('download'),click('#content [data-playtest-export]')]);
 const json=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 const row=json.casts[0];console.log(version,prior.slice(0,2),row.distanceM,row.waterDepthM,row.habitat,row.dragEvents);
 assert.equal(row.distanceM,35);assert.deepEqual(row.dragEvents.map(e=>e.action),['adjust','lock','unlock']);
 assert.deepEqual(row.target,saved.aim);assert.equal(row.waterDepthM,6.34);
 assert.equal(row.habitat,'汇流深槽');
 assert.equal(json.casts.filter(c=>c.status==='landed').length,4);
 // Separate import fixtures. Nothing is written to the player's browser profile.
 async function importSave(save){
  page.once('dialog',dialog=>dialog.accept());
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('#content [data-import]')]);
  await chooser.setFiles({name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))});
  await page.locator('#modal').waitFor({state:'hidden'});await step();
 }
 delete saved.aim;
 await importSave(saved);
 assert.deepEqual(await preview(),prior);
 await menu('guide');
 const northern={...saved,water:2,spot:1,targetFish:'zander',time:1080,xp:900,power:44,
  book:{...saved.book,burbot:{count:1,best:1},grayling:{count:1,best:.35},zander:{count:2,best:1.8,waters:[1,2]}},
  keep:[{id:'local',species:'zander',weight:.999,water:2}]};
 await importSave(northern);
 await menu('book');
 assert.match(await page.locator('#content').innerText(),/北境三鱼达标 · 2 \/ 3/);
 await shot('north');
 await data('target-depart','zander');
 for(let i=0;i<10;i++){
  const c=await fish('north');
  if(c){
   await data('settle','release');
   if(c.species==='zander'&&c.weight>=1)break;
  }
  await menu('book');
  if(await page.locator('[data-target-wait="zander"]').count())await data('target-wait','zander');
  await click('#close');
 }
 await page.reload();await click('#start');await step();await menu('book');
 assert.match(await page.locator('#content').innerText(),/北境三鱼达标 · 3 \/ 3/);
 await shot('complete');
 await click('#close');
 await page.keyboard.press('g');await shot('gm');await data('gm-minute','1260');await step();
 assert.equal(await page.locator('#clock').textContent(),'21:00');
 await click('#gmClock');await page.locator('#gmTime').fill('23:55');await click('[data-gm-apply]');
 await click('#gmClock');await data('gm-shift','15');await click('#gmClock');await click('[data-gm-freeze]');
 await step(200);assert.equal(await page.locator('#clock').textContent(),'00:10');
 await click('#action');await step(24);
 await click('#gmClock');await data('gm-minute','1200');await step(100);
 assert.equal(await page.locator('#clock').textContent(),'20:00');
 assert.equal(await step(2700,[bite]),bite);
 await step(3);
 await menu('guide');
 const [record]=await Promise.all([page.waitForEvent('download'),click('#content [data-playtest-export]')]);
 const lastCast=JSON.parse(fs.readFileSync(await record.path(),'utf8')).casts[0];
 assert.ok(lastCast.clockFrozen&&lastCast.castMinute===10&&Array.isArray(lastCast.probes));
 console.log('GM live cast',lastCast.probes,lastCast.firstBite.waitSeconds);
 await importSave({...northern,money:15000,gear:{rod:2,line:2,reel:2},book:{...northern.book,catfish:{best:8,count:5}}});
 await menu('base');await menu('big');await shot('rewards');await data('big-reward','catfish8');
 assert.equal((await state()).money,16500);
 await menu('shop');await shot('shop');
 for(let i=0;i<2;i++)for(const key of ['rod','reel','line'])await data('buy-gear',key);
 await page.reload();await click('#start');await step();
 assert.deepEqual((await state()).gear,{rod:4,reel:4,line:4});
 assert.equal(await page.locator('#gmTag').innerText(),'GM');
 await menu('base');await menu('big');assert.equal(await page.locator('[data-big-reward="catfish8"]').count(),0);
 await click('#close');
 for(const [i,capacity] of [[7,120],[8,180],[9,300]]){
  await click('#drills');await data('trial',i);await step(35);
  assert.match(await page.locator('#telemetry').textContent(),new RegExp('/ '+capacity+' m'));
  await click('#drills');
 }
 // Observe normal Canvas bell fittings and Web Audio routing. No game state edits.
 await page.evaluate(()=>{
  const arc=CanvasRenderingContext2D.prototype.arc,connect=AudioNode.prototype.connect;
  window.bellTrace={tips:[],pan:[]};
  CanvasRenderingContext2D.prototype.arc=function(x,y,r,...rest){
   if(r===2.6&&this.canvas.id==='scene')bellTrace.tips.push([x,y]);
   return arc.call(this,x,y,r,...rest);
  };
  AudioNode.prototype.connect=function(to,...rest){
   if(this instanceof GainNode&&to instanceof StereoPannerNode)bellTrace.pan.push(to.pan.value);
   return connect.call(this,to,...rest);
  };
 });
 for(const i of [4,10]){
  await click('#drills');await data('trial',i);
  await page.keyboard.down('Space');await step(104);
  await shot('surge'+i);await page.keyboard.up('Space');await click('#drills');
 }
 await click('#drills');await data('trial',8);
 await page.keyboard.down('Space');
 const cue=()=>page.locator('#fightCue').getAttribute('data-phase');
 const message=()=>page.locator('#message').innerText();
 await step(76);assert.equal(await cue(),'warning');
 const dir=await message(),key=dir.includes('向左压')?'a':'d';
 assert.match(dir,/向[左右]压/);await page.keyboard.down(key);
 await step(15);await shot('brace');
 await step(12);assert.equal(await cue(),'run');
 assert.match(await message(),/侧压奏效/);
 await page.keyboard.up(key);
 await step(39);assert.equal(await cue(),'opening');
 await shot('opening');await page.keyboard.down('Shift');
 await step(10);assert.equal(await cue(),'pump');assert.match(await message(),/松开 Shift/);
 await page.keyboard.up('Shift');await step(2);
 console.log('Big fish controls',dir,key,await message(),await page.locator('#fishEnergy').innerText());
 assert.match(await message(),/放竿收线/);
 await page.keyboard.up('Space');await click('#drills');await step();
 assert.ok(await page.locator('#fightCue').isHidden());
 // Use only the painted water rings to decide when and where to press.
 await click('#drills');await shot('drills');await data('trial',12);
 await step();await click('#cueMode');
 assert.equal(await cue(),'water');
 await page.evaluate(()=>{
  const ellipse=CanvasRenderingContext2D.prototype.ellipse;
  window.rings={amber:[],green:0};
  CanvasRenderingContext2D.prototype.ellipse=function(x,y,...rest){
   if(this.canvas.id==='scene'){
    if(this.strokeStyle.startsWith('rgba(255, 198, 106,'))rings.amber.push(x);
    if(this.strokeStyle==='#97ffdc')rings.green++;
   }
   return ellipse.call(this,x,y,...rest);
  };
 });
 await page.keyboard.down('Space');
 let acted='',sampled=false,open=false;
 for(let j=0;j<45;j++){
  const view=await page.evaluate(()=>{
   stepFrames(4);
   return {done:document.getElementById('fightCue').hidden,
    label:document.getElementById('fishMove').textContent,
    hint:document.getElementById('message').textContent,
    points:rings.amber,green:rings.green};
  });
  if(view.done)break;
  assert.equal(view.label,'');assert.doesNotMatch(view.hint,/Shift|向左压|向右压|保持当前侧压/);
  if(!acted&&view.points.length>=16){
   acted=view.points.at(-1)>view.points.at(-15)?'a':'d';
   await page.keyboard.down(acted);
  }else if(acted&&!sampled){
   await shot('surface');sampled=true;
  }
  if(view.green&&!open){await shot('loosen');open=true;}
 }
 await page.keyboard.up('Space');if(acted)await page.keyboard.up(acted);
 assert.ok(sampled&&open);
 const bankScore=await page.locator('#content').innerText();
 assert.match(bankScore,/近岸一冲 · 压住了/);await shot('bank');
 console.log('Water only',acted,bankScore);
 await data('trial',12);await step();await page.keyboard.press('h');
 assert.notEqual(await cue(),'water');await click('#drills');await step();
 const savedBefore=await state();
 await click('#drills');await data('trial',11);await step();
 assert.equal(await page.locator('#drag').inputValue(),'70');
 await page.keyboard.down('Space');await step(800,[ready]);await page.keyboard.up('Space');
 const score=await page.locator('#content').innerText();
 console.log('Control challenge',score);
 assert.match(await page.locator('#modalTitle').innerText(),/线杯被拉空/);
 assert.match(score,/压住外冲/);await shot('challenge');
 await data('trial',11);await step();
 assert.equal(await page.locator('#drag').inputValue(),'70');
 // Repeat via keyboard, following only what is visible on screen every 250 ms.
 let pressed='',lifting=false,dropAt=-1;
 await page.keyboard.down('Space');
 for(let i=0;i<720;i++){
  const [finished,move]=await page.evaluate(()=>[document.getElementById('fightCue').hidden,document.getElementById('fishMove').textContent]);
  if(finished)break;
  const side=move.includes('已压住')?pressed:move.includes('向右游')?'a':move.includes('向左游')?'d':'';
  if(side!==pressed){
   if(pressed)await page.keyboard.up(pressed);
   if(side)await page.keyboard.down(side);
   pressed=side;
  }
  if(move==='冲后收力'&&!lifting){await page.keyboard.down('Shift');lifting=true;dropAt=i+2;}
  if(i===dropAt){await page.keyboard.up('Shift');lifting=false;}
  await step(5);
 }
 if(pressed)await page.keyboard.up(pressed);
 if(lifting)await page.keyboard.up('Shift');
 await page.keyboard.up('Space');
 assert.match(await page.locator('#modalTitle').innerText(),/已到岸/);
 console.log('Guided challenge',await page.locator('#content').innerText());
 await shot('win');await click('#close');await step();assert.deepEqual(await state(),savedBefore);
 await click('#drills');await click('[data-bell-test]');
 // Let the resized canvas settle before stepping the suspended game clock.
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
 const sceneBox=await page.locator('#scene').boundingBox(),rackBox=await page.locator('.console').boundingBox();
 assert.ok(sceneBox.y+sceneBox.height>=rackBox.y);
 const blind=await page.evaluate(()=>{
  const hidden=['#message','#telemetry','#tensionValue','#progressValue','#action','#log'].every(id=>getComputedStyle(document.querySelector(id)).visibility==='hidden');
  const labels=[...document.querySelectorAll('.rack [id^=slot]')].map(el=>el.textContent);
  const frames=[];
  for(let j=0;j<160;j++){
   bellTrace.tips=[];stepFrames(1);
   frames.push(bellTrace.tips.filter((_,k)=>k%2===0));
  }
  return {hidden,labels,frames,pan:bellTrace.pan};
 });
 assert.ok(blind.hidden);assert.deepEqual(blind.labels,['1 · 左竿','2 · 中竿','3 · 右竿']);
 assert.ok(blind.frames.every(f=>f.length===3));
 const motion=(start,end)=>[0,1,2].map(i=>Math.max(...blind.frames.slice(start,end).map(f=>Math.hypot(f[i][0]-blind.frames[0][i][0],f[i][1]-blind.frames[0][i][1]))));
 const taps=motion(0,90),quiet=motion(92,108),active=motion(120,160);
 const answer=active.indexOf(Math.max(...active)),pans=blind.pan.filter((v,i)=>i%3===0);
 console.log('Blind drill',JSON.stringify({taps,quiet,active,pans}));
 assert.ok(taps.every(x=>x>1)&&quiet.every(x=>x<.1));
 assert.ok(active.filter(x=>x>1).length===1&&active[answer]>taps[answer]);
 assert.deepEqual(pans.slice(0,4),[-.75,0,0,.75]);
 assert.ok(pans.length>=8&&pans.slice(4).every(p=>p===(answer-1)*.75));
 await shot('blind');await click('#slot'+answer);
 assert.match(await page.locator('#content').innerText(),/听对了/);
 await click('[data-bell-test]');await step(20);await page.keyboard.press('1');
 assert.match(await page.locator('#content').innerText(),/轻碰/);
 await click('[data-bell-test]');await page.keyboard.press('Escape');await step();
 assert.equal(await page.locator('#drills').innerText(),'试竿');
 assert.deepEqual(await state(),savedBefore);
 assert.deepEqual(errors,[]);console.log('Browser passed',browser.version());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

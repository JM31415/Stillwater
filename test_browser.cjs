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
 assert.deepEqual(errors,[]);console.log('Browser passed',browser.version());
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

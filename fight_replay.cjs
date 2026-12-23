// Reuse the page code. Only replace the sound devices, not the sound synthesis.
const assert=require('node:assert/strict'),fs=require('node:fs'),newPage=require('./test_runtime.cjs');
function initDevices(seed,sampleRate){
 const devices={ticks:0,water:0,bells:[],buffers:[],draws:0};
 Math.random=()=>{devices.draws++;return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;};
 if(sampleRate){
  const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}});
  const node=()=>({connect(to){this.out=to;return to;},gain:param(),pan:param(),frequency:param(),stop(){},
   start(){
    if(this.buffer){
     if(this.buffer===ratchetBuffer)devices.ticks++;else devices.water++;
    }else if(this.out?.out?.pan)devices.bells.push([this.frequency.value,this.out.out.pan.value]);
   }});
  audio={state:'running',sampleRate,currentTime:0,destination:{},createBufferSource:node,createGain:node,
   createStereoPanner:node,createBiquadFilter:node,createOscillator:node,
   createBuffer(_,size){devices.buffers.push(size);return {getChannelData:()=>new Float32Array(size)};}};
 }
 return devices;
}
function execute(fn,...args){
 const page=newPage();
 return JSON.parse(page('const initDevices='+initDevices.toString()+';JSON.stringify(('+fn.toString()+')(...'+JSON.stringify(args)+'))'));
}
function catchSeries(rate){
 const device=initDevices(42,rate),casts=[];
 S=defaults();S.spot=2;S.hook=1;S.power=80;S.book.roach={count:3,best:.25};
 G.target={x:.64,y:.48};started=true;
 for(let n=0;n<5;n++){
  if(n===1){S.spot=0;S.power=36;G.target={x:.58,y:.49};}
  cast();advanceFishSignal(140);
  const row={species:G.fish.species,weight:G.fish.weight,wait:G.waitElapsed,frames:[]};
  pressAction('Space');
  for(let i=0;i<7200&&G.state==='fight';i++){
   fightStep(1/60);
   if(audio)audio.currentTime+=1/60;
   updateLineSound(1/60);
   row.frames.push([G.distance,G.load,G.looseLine,G.outSpeed,G.reelSpeed,G.side,G.swimHeading,G.energy,G.surge,G.lineOut]);
  }
  row.status=G.state;casts.push(row);releaseAction();
  if(G.state==='result')settle('sell');else if(G.state==='fight')idle('cutoff');
 }
 return {casts,device};
}
function soundCheck(diagnose=false){
 const quiet=execute(catchSeries,0);
 for(const rate of [16000,48000]){
  const live=execute(catchSeries,rate);
  const at=quiet.casts.map((c,i)=>c.frames.findIndex((f,j)=>JSON.stringify(f)!==JSON.stringify(live.casts[i].frames[j])));
  const summary=x=>[x.device.draws,x.casts.map(c=>c.species+' '+c.weight)];
  console.log('sound',rate,JSON.stringify({off:summary(quiet),on:summary(live),at,ticks:live.device.ticks,water:live.device.water,frames:live.casts.reduce((n,c)=>n+c.frames.length,0)}));
  if(diagnose)continue;
  assert.ok(live.device.ticks>0&&live.device.water>0&&live.device.buffers.includes(Math.ceil(.022*rate)));
  assert.equal(quiet.device.draws,live.device.draws);
  assert.deepEqual(at,[-1,-1,-1,-1,-1]);
  assert.deepEqual(live.casts,quiet.casts);
 }
}
function feedbackRun(){
 const device=initDevices(42,48000);
 started=true;S=defaults();slot=0;W=990;H=528;
 modalType='drills';trial(4);
 // Same 2 kg fish, same gear, deliberate cross-shore turn then a short locked surge.
 S.gear.reel=1;G.castGear.reel=1;G.nextTurn=100;G.surge=5;
 const original=fightStep,curve=rodCurve,trace=traceLine;
 let tip,entry,sag,aim,tracing,age=0,frames=[];
 rodCurve=(...args)=>{
  const points=curve(...args);tip=points[18];aim={x:args[2],y:args[3]};return points;
 };
 traceLine=(p,x,y,slack,loose)=>{entry={x,y};sag=0;tracing=true;trace(p,x,y,slack,loose);tracing=false;};
 ctx.quadraticCurveTo=(x,y,ex,ey)=>{
  if(tracing&&entry&&entry.x===ex&&entry.y===ey)sag=(y-(tip.y+ey)/2)/2;
 };
 fightStep=(dt,instant)=>original(dt,instant,age<1.8?0:age<2.4?1.57:age<3.35?2.08:0);
 for(let i=1;i<=1800&&G.state==='fight';i++){
  age=i/60;audio.currentTime=age;
  G.hold=age<1.8||age>=3.45;S.locked=age>=4.7&&age<5.16;
  const ticks=device.ticks,crank=G.crankAngle||0;
  frame(1000*age);
  if(G.state!=='fight')break;
  const angle=((G.crankAngle||0)-crank+2*Math.PI)%(2*Math.PI);
  frames.push({age,d:G.distance,t:G.load,flex:G.flexLoad,slack:G.looseLine,sag,
   slip:G.outSpeed,wind:G.reelSpeed,maxSpeed:rig().speed,radSec:angle*60,ring:device.ticks-ticks,lock:S.locked,
   tip:[tip.x,tip.y],entry:[entry.x,entry.y],bend:Math.hypot(aim.x-tip.x,aim.y-tip.y),
   err:Math.hypot(entry.x-W*(G.target.x+.2*G.side),entry.y-waterY(G.distance)),run:G.surgeTime>0});
 }
 const edge=[];
 for(const x of [.15,.88]){
  for(const sign of [-1,1]){
   modalType='drills';trial(4);G.target.x=x;G.side=sign;G.distance=2;paint(age);
   edge.push(entry.x);
  }
 }
 return {frames,edge};
}
function diagnostics(){
 const {frames,edge}=execute(feedbackRun);
 const max=(list,fn)=>Math.max(...list.map(fn));
 const close=frames.filter(f=>f.d<3),loose=frames.filter(f=>f.slack>.02);
 const rows=frames.filter((f,i)=>i%120===119||f.age===3.5||[loose[0],loose[5],loose.at(-1),close[0],close.at(-1),frames.find(f=>f.run),frames.find(f=>f.run&&!f.lock)].includes(f));
 console.log('feedback',JSON.stringify({edge,n:frames.length,loose:loose.length,near:close.length,entryError:max(frames,f=>f.err),
  looseBend:max(loose,f=>f.flex),nearMin:Math.min(...close.map(f=>f.entry[1]-f.tip[1])),
  tipJump:max(frames.slice(1),(f,i)=>Math.hypot(f.tip[0]-frames[i].tip[0],f.tip[1]-frames[i].tip[1]))}));
 console.log('t dist load flex slack sag wind rad/s slip tick bend tipY entryY');
 for(const f of rows)console.log([f.age,f.d,f.t,f.flex,f.slack,f.sag,f.wind,f.radSec,f.slip,f.ring,f.bend,f.tip[1],f.entry[1]].map(x=>+x.toFixed(3)).join(' '));
 return {frames,edge};
}

// Each group uses the actual trial presets, including the initial 20 ms strike.
function paired(index,policy,count,keepFrames){
 const rows=[],samples=[];
 for(let seed=42;seed<42+count;seed++){
  initDevices(seed,0);
  let outcome='';
  endPractice=message=>{outcome=message;return true;};
  started=true;S=defaults();modalType='drills';trial(index,seed);
  const start=G.lineOut;
  let slip=0,wind=0,peak=0,loose=0,far=0,held=0;
  for(let i=0;i<180*60&&!outcome;i++){
   if(policy==='follow'){
    // Watch the net direction every half second, using only the last observed speeds.
    if(i%30===0)G.hold=i===0||G.outSpeed-G.reelSpeed<=.25;
   }else G.hold=policy!=='3on1off'||i%240<180;
   S.locked=policy==='locked';
   if(G.hold)held+=1/60;
   fightStep(1/60);
   wind+=G.reelSpeed/60;slip+=G.outSpeed/60;
   peak=Math.max(peak,G.load);loose=Math.max(loose,G.looseLine);far=Math.max(far,G.distance);
   if(Math.abs(start+slip-wind-G.lineOut)>1e-7)throw Error('line budget');
   if(seed===42&&keepFrames)samples.push([index,policy,seed,G.timer,G.distance,G.load,G.looseLine,G.lineOut,G.outSpeed,G.reelSpeed,G.reelSpeed-G.outSpeed,slip,wind-slip,+G.hold,+S.locked,+!!G.surgeTime,outcome||(i===180*60-1?'cutoff':'')]);
  }
  rows.push({seed,status:outcome==='练习鱼已到岸。'?'landed':outcome||'cutoff',time:G.timer,held,far,peak,loose,slip,wind,net:wind-slip,end:G.distance});
 }
 return {rows,samples};
}
function compare(count,filename){
 const runs=new Map();
 const csv=['trial,policy,seed,t_s,fish_m,tension_kgf,slack_m,paid_m,slip_mps,wind_mps,net_in_mps,slip_m,net_in_m,hold,locked,surge,outcome'];
 console.log('trial policy outcome, each metric [min, mean, max]');
 for(const [index,policy] of [[4,'hold'],[10,'hold'],[8,'hold'],[8,'3on1off'],[8,'follow'],[8,'locked'],[7,'hold']]){
  const {rows,samples}=execute(paired,index,policy,count,!!filename);
  runs.set(index+'-'+policy,rows);
  const groups={};
  const expected=policy==='locked'?'卷线器机构超载受损。':index===7?'线杯被拉空，已放出 120 m，鱼逃走了。':'landed';
  for(const r of rows)(groups[r.status]??=[]).push(r);
  for(const [status,list] of Object.entries(groups)){
   const summary={n:list.length};
   for(const k of ['time','held','far','peak','loose','slip','wind','net','end']){
    const v=list.map(r=>r[k]);
    summary[k]=[Math.min(...v),v.reduce((a,b)=>a+b)/v.length,Math.max(...v)].map(n=>+n.toFixed(3));
   }
   console.log(index,policy,status,JSON.stringify(summary));
  }
  assert.equal(groups[expected]?.length,count,policy+' / '+index);
  for(const row of samples)csv.push(row.map(x=>typeof x==='number'?+x.toFixed(6):x).join(','));
 }
 for(let j=0;j<count;j++){
  const slower=runs.get('4-hold')[j],faster=runs.get('10-hold')[j];
  assert.ok(slower.time>faster.time&&slower.slip>faster.slip&&slower.far>faster.far);
  const steady=runs.get('8-hold')[j],timed=runs.get('8-3on1off')[j],reactive=runs.get('8-follow')[j];
  assert.ok(steady.time<timed.time&&steady.loose<timed.loose&&reactive.held<steady.held);
 }
 if(filename)fs.writeFileSync(filename,'\uFEFF'+csv.join('\n')+'\n');
}

function checkVisuals(){
 const {frames,edge}=diagnostics();
 assert.ok(frames.length>1000&&frames.every(f=>f.err<1e-6));
 assert.ok(edge.every(x=>x>0&&x<990));
 const loose=frames.filter(f=>f.slack>.02),near=frames.filter(f=>f.d<3);
 assert.ok(loose.length>30&&loose.every(f=>f.t===0&&f.sag>3));
 assert.ok(loose[5].flex<.04&&loose[5].bend<2);
 assert.ok(near.length>20&&near.every(f=>f.entry[1]>f.tip[1]&&f.t>0&&f.sag===0));
 const locked=frames.filter(f=>f.lock&&f.run);
 assert.ok(locked.length&&locked.every(f=>!f.ring&&!f.slip&&f.t>4));
 const unlock=frames.find(f=>f.run&&!f.lock);
 assert.ok(unlock.ring&&unlock.slip>unlock.wind&&unlock.wind>0&&Math.abs(unlock.t-4)<1e-6);
 assert.ok(frames.every(f=>!f.ring||(!f.lock&&f.slip>.025)));
 assert.ok(frames.some(f=>f.ring&&f.wind>f.slip));
 assert.ok(frames.every(f=>Math.abs(f.radSec-15*f.wind/f.maxSpeed)<1e-6));
 const bow=execute(function(){
  let dx;ctx.quadraticCurveTo=x=>dx=x-40;
  traceLine({x:40,y:5},40,160,slackSag({looseLine:.09}),true);
  return dx;
 });
 assert.ok(bow>5);
}
function listen(answer){
 const device=initDevices(42,48000);
 started=true;W=990;H=528;S=defaults();
 $('drills').onclick();
 const prior=JSON.stringify([S,G,parked]),base=[],tips=[];
 const curve=rodCurve;
 rodCurve=(...args)=>{const p=curve(...args);tips.push(p[18]);return p;};
 startBellDrill(answer);
 const motion=Array.from({length:3},()=>[0,0,0]);
 for(let i=1;i<=480;i++){
  tips.length=0;audio.currentTime=i/60;frame(1000*i/60);
  if(tips.length!==3)throw Error('missing parked rod');
  const part=i<270?0:i<330?1:2;
  tips.forEach(({x,y},j)=>{
   if(i===1)base.push({x,y});
   motion[j][part]=Math.max(motion[j][part],Math.hypot(x-base[j].x,y-base[j].y));
  });
 }
 switchRod(answer);
 return {bells:device.bells.filter((b,i)=>i%3===0),motion,unchanged:prior===JSON.stringify([S,G,parked]),result:$('content').innerHTML};
}
function checkBells(){
 for(const answer of [0,1,2]){
  const {bells,motion,unchanged,result}=execute(listen,answer);
  const order=[0,1,1,2,answer,answer,answer,answer,answer];
  assert.deepEqual(bells,order.map(i=>[1510*[.84,1,1.19][i],(i-1)*.75]));
  assert.ok(unchanged&&result.includes('听对了'));
  assert.ok(motion.every(([tap,quiet,bite],i)=>tap>1&&quiet<.01&&(i===answer?bite>tap:bite<.01)));
  console.log('rack',answer+1,'px',motion.map(row=>row.map(x=>+x.toFixed(2))),'Hz/pan',bells.at(-1));
 }
}
// Also exercise the real scheduler, not only the controlled blind cue sequence.
function scheduledRack(seed){
 const device=initDevices(seed,48000);
 started=true;S=defaults();S.time=420;S.book.roach={count:3,best:.25};
 for(let i=0;i<3;i++){
  if(i)switchRod(i);
  S.mode='bottom';cast();tickRack(.8);update(.8);
 }
 toggleRack();
 const records=Array.from({length:3},()=>({tap:0,depart:0,ring:0}));
 for(let n=0;n<150*60;n++){
  const from=device.bells.length;
  audio.currentTime=n/60;tickRack(1/60);advanceFishSignal(1/60);
  const rods=records.map((r,i)=>i===slot?G:parked[i].game);
  rods.forEach((g,i)=>{
   const r=records[i];
   if(g.state==='wait'&&r.tap&&tipSignal(g,'bottom')===0)r.depart++;
  });
  for(let j=from;j<device.bells.length;j+=3){
   const [hz,pan]=device.bells[j],i=1+pan/.75,g=rods[i];
   if(hz!==1510*[.84,1,1.19][i]||tipSignal(g,'bottom')<=0)throw Error('sound/tip mismatch');
   records[i][g.state==='bite'?'ring':'tap']++;
  }
  if(records.every(r=>r.ring>=3))break;
 }
 return records;
}
// The controller observes entry motion, the visible run/settling cue and slack
// every quarter second. It has no access to fish heading, energy or the next run time.
function activeBatch(policy,count,hz,index=8,trace=false){
 const results=[],samples=[];
 for(let seed=42;seed<42+count;seed++){
  initDevices(seed,0);
  let outcome='';
  endPractice=message=>{outcome=message;return true;};
  started=true;S=defaults();modalType='drills';trial(index,seed);
  const start=G.lineOut;
  let x=waterEntryX(G),observe=0,wasRun=false,after=99;
  let floor=0,slip=0,wind=0,maxD=G.distance,maxLoad=0,slack=0,lifts=0,braced=0,first=0,turns=0,raiseUntil=-1;
  const dt=1/hz;
  for(let i=0;i<180*hz&&!outcome;i++){
   const time=i*dt;
   if(time+1e-8>=observe){
    observe+=.25;
    const now=waterEntryX(G),delta=now-x;
    x=now;
    const cue=bigFishCue(),running=cue.phase==='run';
    if(!running&&wasRun)after=0;else after+=.25;
    wasRun=running;
    const direction=Math.abs(delta)>.004?Math.sign(delta):0;
    const side=['active','side','wrong','early','spam'].includes(policy);
    const advised=cue.label.includes('已压住')?G.keySteer:
     cue.phase==='swim'||cue.phase==='warning'?-cue.dir:0;
    const next=policy==='cues'?advised:policy==='fixed'?-1:side?(policy==='wrong'?direction:-direction):0;
    if(next!==G.keySteer){
     turns++;
     if(G.keySteer)pressureKey({code:G.keySteer<0?'KeyA':'KeyD'},false);
     if(next)pressureKey({code:next<0?'KeyA':'KeyD'},true);
    }
    const inWindow=after>=.75&&after<1.25;
    if(cue.phase==='opening')raiseUntil=time+.5;
    const lift=policy==='cues'?time<raiseUntil:policy==='early'?running:policy==='spam'?time%1<.5:
     ['pump','active','wrong'].includes(policy)&&inWindow&&cue.phase!=='loose';
    if(lift&&!G.lift)lifts++;
    G.lift=lift;G.hold=true;
   }
   const was=G.surgeTime>0;
   fightStep(dt);
   if(!was&&G.surgeTime>0&&G.brace>.3)braced++;
   if(G.timer<=6.5)first=G.distance;
   if(G.energy<=.061)floor+=dt;
   wind+=G.reelSpeed*dt;slip+=G.outSpeed*dt;
   maxD=Math.max(maxD,G.distance);maxLoad=Math.max(maxLoad,G.load);slack=Math.max(slack,G.looseLine);
   if(Math.abs(start+slip-wind-G.lineOut)>1e-7)throw Error('line budget');
   if(seed===42&&trace)samples.push([policy,seed,G.timer,G.distance,G.load,G.looseLine,G.lineOut,G.outSpeed,G.reelSpeed,G.reelSpeed-G.outSpeed,slip,wind-slip,G.energy,G.side,G.keySteer,+G.lift,G.raisedLine,+!!G.surgeTime,G.brace||0,+!!G.returning,G.leading||0,G.bankPhase||'',outcome]);
  }
  const metric=G.practice.control||{};
  results.push({seed,floor,bankSlip:metric.bankSlipM??null,returnSeconds:metric.returnSeconds??0,status:outcome==='练习鱼已到岸。'?'landed':outcome||'cutoff',time:G.timer,maxD,maxLoad,slack,slip,net:wind-slip,first,lifts,braced,turns});
 }
 return {results,samples};
}
function activeCheck(hz=60,count=24,index=8,filename){
 const csv=['policy,seed,t_s,fish_m,tension_kgf,slack_m,paid_m,slip_mps,wind_mps,net_in_mps,slip_m,net_in_m,energy,side,steer,lift,raised_m,surge,brace,returning,leading,bank_phase,outcome'];
 const groups={};
 const policies=index===11?['hold','side','pump','active','cues','fixed']:['hold','side','pump','active','cues','wrong','fixed','early','spam'];
 for(const policy of policies){
  const {results,samples}=execute(activeBatch,policy,count,hz,index,!!filename);
  groups[policy]=results;
  for(const status of new Set(results.map(r=>r.status))){
   const list=results.filter(r=>r.status===status);
   const stats=Object.fromEntries(['time','maxD','maxLoad','slack','slip','net','first','lifts','braced','turns','floor','returnSeconds'].map(k=>[k,+(list.reduce((a,b)=>a+b[k],0)/list.length).toFixed(3)]));
   const bank=list.filter(r=>r.bankSlip!==null);
   stats.bankRuns=bank.length;
   if(bank.length)stats.bankSlip=+(bank.reduce((sum,r)=>sum+r.bankSlip,0)/bank.length).toFixed(3);
   console.log('active',hz,index,policy,status,list.length,JSON.stringify(stats));
  }
  for(const row of samples)csv.push(row.map(x=>typeof x==='number'?+x.toFixed(5):x).join(','));
 }
 if(filename)fs.writeFileSync(filename,'\uFEFF'+csv.join('\n')+'\n');
 return groups;
}
soundCheck();
const rack=execute(scheduledRack,42);
console.log('scheduled rack',rack);
assert.ok(rack.every(r=>r.tap>0&&r.depart>0&&r.ring>=3));
checkVisuals();
checkBells();
const fileIndex=process.argv.indexOf('--csv');
compare(24,fileIndex<0?null:process.argv[fileIndex+1]);
const activeFile=process.argv.indexOf('--active-csv');
const batch=activeCheck(60,24,8,activeFile<0?null:process.argv[activeFile+1]);
// Check paired outcomes, not a single favourite seed or one exact time.
for(const [i,hold] of batch.hold.entries()){
 const guided=batch.cues[i],active=batch.active[i];
 assert.ok([hold,guided,active].every(r=>r.status==='landed'));
 assert.ok(active.time<hold.time&&guided.time<hold.time&&active.maxD<hold.maxD);
 assert.ok(active.time<batch.wrong[i].time&&active.time<batch.early[i].time);
}
for(const hz of [20,30]){
 const reference=execute(activeBatch,'hold',6,hz),guided=execute(activeBatch,'cues',6,hz);
 const avg=group=>+(group.results.reduce((sum,r)=>sum+r.time,0)/group.results.length).toFixed(2);
 console.log('frame-rate check',hz,avg(reference),avg(guided));
 assert.ok(guided.results.every((r,i)=>r.status==='landed'&&r.time<reference.results[i].time));
}
const challenge=activeCheck(60,24,11,activeFile<0?null:process.argv[activeFile+1].replace(/\.csv$/i,'')+'.challenge.csv');
assert.ok(challenge.cues.every(r=>r.status==='landed'));
assert.ok(challenge.hold.every(r=>r.status.includes('线杯被拉空')));
assert.ok(challenge.fixed.filter(r=>r.status==='landed').length<challenge.cues.length/2);
assert.ok(challenge.active.every(r=>r.status==='landed'));
for(const hz of [20,30,60,120]){
 const run=p=>execute(activeBatch,p,1,hz,12).results[0];
 const plain=run('hold'),guided=run('cues');
 assert.ok(plain.status==='landed'&&guided.status==='landed');
 assert.ok(plain.bankSlip>guided.bankSlip&&guided.braced===1&&plain.braced===0);
 console.log('bank',hz,'Hz: slip (m), hold / cues',plain.bankSlip.toFixed(2),guided.bankSlip.toFixed(2));
}
console.log('Fight replays passed.');

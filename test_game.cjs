// Deterministic rules tests, with DOM/canvas stand-ins. Does not certify browser rendering.
const assert=require('node:assert/strict'),newPage=require('./test_runtime.cjs');
const run=newPage();let count=0;
function check(name,code){try{assert.equal(run(code),true);console.log('PASS',name);count++;}catch(e){console.error('FAIL',name);throw e;}}
check('loaded rod and its water entry mirror through a complete sweep at two viewport sizes', `(()=>{
 const g={state:'fight',distance:14,load:1.5},oldW=W,oldH=H;
 let previous=null,reference=[];
 try{
  for(const width of [1200,640]){
   W=width;H=width===1200?800:920;previous=null;
   for(let i=0;i<=100;i++){
    const travel=(i-50)*.0032;
    const a=rodCurve(W*.26,H*.88,W*.26,H*.28,W*(.26+travel),H*.53,g,'bottom');
    const b=rodCurve(W*.74,H*.88,W*.74,H*.28,W*(.74-travel),H*.53,g,'bottom');
    if(!a.every((p,j)=>Math.abs(p.x+b[j].x-W)<.02&&Math.abs(p.y-b[j].y)<.02))return false;
    const tip=a[18],x=tip.x/W,y=tip.y/H;
    if(previous&&Math.hypot(x-previous.x,y-previous.y)>.02)return false;
    if(width===1200)reference[i]={x,y};else if(Math.hypot(x-reference[i].x,y-reference[i].y)>.00004)return false;
    previous={x,y};
   }
  }
  return reference[100].x-reference[0].x>.03;
 }finally{W=oldW;H=oldH;}
})()`);
check('near-bank sweep keeps the loaded tip above the water entry without snapping', `(()=>{
 const oldW=W,oldH=H;
 try{
  for(const [width,height] of [[1200,800],[640,920]]){
   W=width;H=height;
   for(const [mode,load,last] of [['float',7,1.1],['bottom',3.8,1.8]]){
    for(const [rootX,aimX,aimY] of mode==='float'?[[.61,.575,.205],[.32,.31,.34]]:[[.61,.51,.415],[.32,.31,.56]]){
     for(const entryX of [.32,.52,.58,.72]){
      const g={state:'fight',load};let previous=null;
      for(let distance=10;distance>=last-.00001;distance-=.05){
       g.distance=distance;
       const ty=H*(.83-.45*(1-Math.exp(-distance/19)));
       const tip=rodCurve(W*rootX,H*1.014,W*aimX,H*aimY,W*entryX,ty,g,mode)[18];
       if(!Number.isFinite(tip.x)||!Number.isFinite(tip.y))return false;
       if(distance<3&&tip.y>=ty-H*.012)return false;
       if(previous&&Math.hypot((tip.x-previous.x)/W,(tip.y-previous.y)/H)>.017)return false;
       previous=tip;
      }
     }
    }
   }
  }
  return true;
 }finally{W=oldW;H=oldH;}
})()`);
check('one-third static hang across 24 length, load and action combinations', `(()=>{
 for(const [length,fixed] of [[2.4,.4],[6.3,.3]])for(const action of ['medium','fast','uniform']){
  for(const ref of [.5,1,2,4]){
   const stiffness=calibratedEI(length,fixed,ref,action);
   const beam=solveRod(length-fixed,stiffness,0,0,ref*9.80665,action,true);
   if(Math.abs(beam.y[18]-length/3)>.001||beam.residual>=.00008)return false;
  }
 }
 return true;
})()`);
check('rod equilibrium converges and preserves section lengths under cross loads', `(()=>{
 for(const load of [0,5,15,35,65])for(const side of [-8,-2,0,2,8]){
  const r=solveRod(3,81,12,side,load);
  if(r.residual>.00008)return false;
  for(let i=1;i<=18;i++)if(Math.abs(Math.hypot(r.x[i]-r.x[i-1],r.y[i]-r.y[i-1])-3/18)>1e-10)return false;
 }
 return true;
})()`);
check('12 unique species; all references legal',`FISH.length===12&&new Set(FISH.map(f=>f.id)).size===12&&FISH.every(f=>f.waters.every(w=>WATERS[w])&&f.baits.every(b=>BAITS[b])&&f.modes.every(m=>MODES[m]))`);
check('save roundtrip and independent key',`S.money=432;save();S=clean(JSON.parse(localStorage.getItem(KEY)));S.money===432&&KEY==='mg_stillwater_v1'`);
check('malformed version rejected',`(()=>{try{clean({v:99});return false}catch{return true}})()`);
check('invalid values sanitized',`(()=>{const d=clean({...defaults(),money:-50,depth:Infinity,gear:{rod:99},keep:[{species:'bad'}]});return d.money===0&&d.depth===1.5&&d.gear.rod===GEAR.rod.length-1&&d.keep.length===0})()`);
check('both V4 methods reach bite with real time updates',`(()=>{started=true;const rng=Math.random;Math.random=()=>0;for(const m of ['bottom','float']){S=defaults();S.mode=m;normalizeBait();idle();cast();for(let i=0;i<3000&&!['bite','idle'].includes(G.state);i++){if(G.state==='retrieve')G.hold=true;update(1/60);}if(G.state!=='bite')return false;strike();if(G.state!=='fight')return false;}Math.random=rng;return true})()`);
check('opening travel during a fight pauses it until the player actually departs',`(()=>{
 modalType='';G.state='fight';const before=G.distance;menu('travel');update(10);
 const paused=modalType==='travel'&&G.state==='fight'&&G.distance===before;
 doTravel(S.water);closeModal();return paused&&G.state==='fight'&&G.distance===before;
})()`);
check('background pauses fight and clock',`(()=>{document.hidden=true;const t=S.time,d=G.distance;update(10);document.hidden=false;return t===S.time&&d===G.distance})()`);
check('guide pauses gameplay',`(()=>{guide();const t=S.time;update(10);const ok=t===S.time;closeModal();return ok})()`);
check('one landing creates one fish and one XP award',`(()=>{S=defaults();G.fish={id:'one',species:'crucian',weight:.5,value:12,water:0};land();const xp=S.xp;land();return S.xp===xp&&S.book.crucian.count===1&&S.pending.id==='one'})()`);
check('pending fish restored on save load',`(()=>{save();S=clean(JSON.parse(localStorage.getItem(KEY)));return S.pending.id==='one'&&S.pending.value===12})()`);
check('repeated sell cannot duplicate money',`(()=>{const m=S.money;settle('sell');settle('sell');return S.money===m+12&&!S.pending})()`);
check('full keep rejects fish without losing pending catch',`(()=>{S.keep=Array.from({length:12},(_,i)=>({id:'k'+i,species:'crucian',weight:.5,value:12,water:0}));S.pending={id:'full',species:'crucian',weight:.5,value:12,water:0};settle('keep');return S.keep.length===12&&S.pending.id==='full'})()`);
check('duplicate fish IDs removed on import',`(()=>{const d=clean({...defaults(),keep:[S.keep[0],S.keep[0]],pending:S.keep[0]});return d.keep.length===1&&d.pending===null})()`);
check('holding with starter line against a large fish breaks line',`(()=>{S=defaults();S.mode='float';modalType='';G={...G,state:'fight',fish:{species:'carp',weight:7},hold:true,tension:.3,distance:35,energy:1,timer:0,over:0,slack:0,surge:8,surgeTime:0};for(let i=0;i<600&&G.state==='fight';i++)update(1/60);return G.state==='idle'})()`);
check('controlled reeling can land starter fish',`(()=>{S=defaults();G={...G,state:'fight',fish:{id:'small',species:'crucian',weight:.3,value:7,water:0},hold:true,tension:.3,distance:35,energy:1,timer:0,over:0,slack:0,surge:6,surgeTime:0};for(let i=0;i<3600&&G.state==='fight';i++){G.hold=G.tension<.65&&G.surgeTime<=0;update(1/60);}return G.state==='result'&&S.pending.id==='small'})()`);
check('save denial returns explicit failure',`(()=>{const original=localStorage.setItem;localStorage.setItem=()=>{throw Error('denied')};const ok=save()===false&&!storageOK;localStorage.setItem=original;return ok})()`);

run(`function setupFight(mode='bottom',weight=5){releaseAction();S=defaults();S.mode=mode;modalType='';started=true;G={...G,state:'fight',castNote:null,castGear:null,playtest:null,hookLossAt:Infinity,burstReserve:1,runPressure:0,dragWindScale:1,onRack:false,inwardTime:0,swimHeading:0,turnSign:1,headingSeed:0,side:0,steer:0,steerPose:0,liftPose:0,strikeLiftLeft:0,handGive:0,position:0,walkTarget:0,flexLoad:0,raisedLine:0,looseLine:0,liftTime:0,nextTurn:undefined,fish:{id:'test',species:'carp',weight,value:100,water:0},distance:25,castLength:25,lineOut:25,energy:1,timer:1,tension:0,load:0,over:0,slack:0,surge:10,surgeTime:0,hold:true,lift:false};resetFightControl();}`);
check('initial strike produces immediate load',`(()=>{setupFight('float',1);G.state='bite';strike();return G.load>.2&&G.tension>0})()`);
check('low drag caps sustained load and pays out',`(()=>{setupFight();S.drag=20;const initial=G.distance;for(let i=0;i<60;i++)fightStep(1/60);return G.state==='fight'&&G.distance>initial&&G.outSpeed>0&&G.load<=rig().dragMax*.2+.01})()`);
check('low drag stays bounded through a burst',`(()=>{setupFight();S.drag=20;G.surgeTime=1;for(let i=0;i<30;i++)fightStep(1/60);return G.state==='fight'&&G.load<.5&&G.outSpeed>0})()`);
check('small fish retrieve near maximum speed',`(()=>{setupFight('bottom',.1);fightStep(.01,true);return G.reelSpeed>rig().speed*.9&&G.outSpeed===0})()`);
check('larger resistance reduces winding speed',`(()=>{setupFight('bottom',.1);fightStep(.01,true);const fast=G.reelSpeed;setupFight('bottom',1);S.drag=95;fightStep(.01,true);return G.reelSpeed<fast&&G.reelSpeed>0&&G.outSpeed>0})()`);
check('hand rod release cannot pay out line',`(()=>{setupFight('float',1);G.hold=false;const d=G.distance;for(let i=0;i<30;i++)fightStep(1/60);return G.lineOut===25&&G.outSpeed===0&&G.distance<=d})()`);
check('hand rod release reduces load',`(()=>{setupFight('float',1);fightStep(.01,true);const up=G.load;G.hold=false;fightStep(.01,true);return G.load<up})()`);
check('cast power changes actual distance',`(()=>{S=defaults();S.mode='bottom';S.power=20;const a=castDistance();S.power=90;return castDistance()>a*1.5})()`);
check('hand-rod power reaches one rod length at 50 and twice the length less one metre at 100', `(()=>{
 S=defaults();S.mode='float';S.power=50;
 const midway=castDistance();S.power=100;G.target.y=.45;
 return midway===6.3&&castDistance()===11.6;
})()`);
check('hand rod water clicks follow the projected depth and clamp to reachable distance', `(()=>{
 setupFight('float',.5);G.practice=null;slot=0;parked.fill(null);idle();
 for(const metres of [2.1,6.3,9.5]){
  aimOnWater(.57,waterY(metres)/H);
  if(Math.abs(castDistance()-metres)>.08||G.target.x!==.57)return false;
 }
 aimOnWater(.57,.43);
 if(S.power!==100||castDistance()!==11.6)return false;
 aimOnWater(.57,.80);if(S.power!==15||castDistance()!==1.9)return false;
 $('power').oninput({target:{value:'50'}});cast();
 return G.castLength===6.3&&G.castNote.distance===6.3&&G.playtest.distanceM===6.3;
})()`);
check('cast motion draws back, swings and delivers the tackle to the selected entry', `(()=>{
 const g={state:'casting',timer:castDuration},tip={x:300,y:250};
 const pose=elapsed=>{g.timer=castDuration-elapsed;return castMotion(g);};
 const raised=pose(.18),released=pose(.42),end=pose(castDuration);
 if(!(raised.pitch<0&&raised.flight===0&&released.pitch>0&&released.flight>0&&end.flight===1&&end.pitch===0))return false;
 let previousX=tip.x;
 for(let i=0;i<=100;i++){
  const motion=pose(i*castDuration/100);
  if(motion.flight===0)continue;
  const movingTip={x:tip.x+(700-tip.x)*motion.sweep,y:tip.y+H*motion.pitch};
  const tackle=castTacklePoint(movingTip,700,500,motion.flight,false);
  if(tackle.x<previousX)return false;
  previousX=tackle.x;
 }
 for(const hand of [true,false]){
  const halfway=castTacklePoint(tip,700,500,.5,hand),landed=castTacklePoint(tip,700,500,end.flight,hand);
  if(!(halfway.x===500&&halfway.y<375&&landed.x===700&&landed.y===500))return false;
 }
 return true;
})()`);
check('hand and parked bottom casts finish at the original distance and start ripples on landing', `(()=>{
 S=defaults();S.mode='float';G.practice=null;slot=0;parked.fill(null);started=true;modalType='';idle();
 cast();const near=G.castLength;
 update(.18);if(G.state!=='casting'||G.castRipple!==0||castMotion(G).flight!==0)return false;
 update(.30);if(G.state!=='casting'||castMotion(G).flight<=0||G.distance!==near)return false;
 update(.29);if(G.state!=='wait'||G.distance!==near||G.castRipple!==castRippleDuration)return false;
 idle();S.mode='bottom';cast();const far=G.castLength;update(.18);switchRod(1);
 const body=parked[0].game;
 tickRack(.24);if(body.state!=='casting'||castMotion(body).flight<=0||body.castRipple!==0)return false;
 tickRack(.35);
 if(body.state!=='wait'||body.distance!==far||body.castRipple!==castRippleDuration)return false;
 tickRack(.6);if(body.castRipple!==0||body.state!=='wait')return false;
 parked.fill(null);return true;
})()`);
check('cast coordinate changes depth and habitat',`(()=>{S=defaults();G.target={x:.25,y:.55};const a=spotContext();G.target={x:.63,y:.43};const b=spotContext();return a.hab!==b.hab&&b.depth>a.depth})()`);
check('pike favours grass over unsuitable bottom',`(()=>{S=defaults();S.time=420;S.mode='spin';const f=FISH.find(f=>f.id==='pike');return fishWeight(f,{depth:2,hab:'grass'})>fishWeight(f,{depth:2,hab:'silt'})*4})()`);
check('crucian favours shallow over deep water',`(()=>{S=defaults();const f=FISH[0];return fishWeight(f,{depth:2,hab:'silt'})>fishWeight(f,{depth:9,hab:'silt'})*2})()`);
check('catfish night activity is higher than noon',`(()=>{S=defaults();S.mode='bottom';const f=FISH.find(f=>f.id==='catfish'),c={depth:5,hab:'hole'};S.time=60;const night=fishWeight(f,c);S.time=720;return night>fishWeight(f,c)*5})()`);
check('each fish has ordered weight and grade thresholds',`FISH.every(f=>f.min<f.median&&f.median<f.upper&&f.upper<f.trophy&&f.trophy<f.blue&&f.blue<f.max&&grade(f,f.min)==='under'&&grade(f,f.qualified)==='normal'&&grade(f,f.trophy)==='star'&&grade(f,f.blue)==='blue')`);
check('bream prices and badges change at 1, 4.2 and 7 kg', `(()=>{
 const f=FISH.find(f=>f.id==='bream');
 const expected=[[.999,'under',21],[1,'normal',42],[2,'normal',84],[4.199,'normal',176],[4.2,'star',353],[6.999,'star',588],[7,'blue',1176]];
 if(!expected.every(([w,g,p])=>grade(f,w)===g&&fishValue(f,w)===p))return false;
 return catchBadge('normal').includes('◆ 达标')&&displayFishWeight(4.199)==='4.20 kg'&&displayFishWeight(4.2)==='4.20 kg';
})()`);
check('blue catch persists grade, value and collection',`(()=>{S=defaults();G.fish={id:'blue',species:'crucian',weight:1.7,value:fishValue(FISH[0],1.7),water:0};land();save();S=clean(JSON.parse(localStorage.getItem(KEY)));return grade(FISH[0],S.pending.weight)==='blue'&&S.pending.value===163&&S.book.crucian.blues===1})()`);
check('30, 60 and 120 Hz produce close fight travel',`(()=>{const distances=[];for(const hz of [30,60,120]){setupFight('bottom',.4);for(let i=0;i<hz;i++)fightStep(1/hz);distances.push(G.distance);}return Math.max(...distances)-Math.min(...distances)<.05})()`);
check('paint executes for all rods, night and fight',`(()=>{S.pending=null;for(const mode of Object.keys(MODES)){S.mode=mode;for(const state of ['idle','casting','bite','fight','retrieve']){G.state=state;G.target={x:.5,y:.6};paint(3);}}S.time=60;paint(8);return true})()`);
check('parked bite keeps its fish while another rod is active', `(()=>{
 S=defaults();started=true;modalType='';slot=0;parked.fill(null);idle();cast();
 update(.8);switchRod(1);const waiting=parked[0];waiting.game.state='nibble';waiting.game.timer=0;
 tickRack(.05);const fish=waiting.game.fish;
 if(G.state!=='idle'||waiting.game.state!=='bite'||!fish)return false;
 switchRod(0);return G.fish.id===fish.id&&G.state==='bite'&&S.baitStock.worm===25;
 })()`);
check('score ducks for fish signals and recovers', `(()=>{G.state='wait';duck=0;score.volume=volume*.25;const baseline=score.volume;duck=2;mixAudio(.1);const quiet=score.volume;duck=0;mixAudio(.5);return quiet<baseline&&score.volume>quiet&&baseline<=.025})()`);
check('trophy previews replay and replace the previous cue independently of score volume', `(()=>{
 const star=$('trophyStar'),blue=$('trophyBlue'),oldVolume=score.volume;
 let starts=[],pauses=[];
 for(const [name,cue,duration] of [['star',star,2.419],['blue',blue,4.115]]){
  cue.duration=duration;cue.volume=1;cue.currentTime=1;
  cue.play=()=>{starts.push([name,cue.currentTime]);return Promise.resolve();};
  cue.pause=()=>pauses.push(name);
 }
 try{
  duck=0;score.volume=0;playingPrize=null;
  prizeSound('star');prizeSound('star');prizeSound('blue');
  return JSON.stringify(starts)===JSON.stringify([['star',0],['star',0],['blue',0]])
    &&pauses.join(',')==='star,star'&&playingPrize===blue&&star.volume===.7&&blue.volume===.7
    &&score.volume===0&&Math.abs(duck-4.215)<.0001;
 }finally{playingPrize=null;score.volume=oldVolume;duck=0;}
})()`);
check('continuous lift exhausts its stroke', `(()=>{setupFight('bottom',.5);G.lift=true;G.hold=false;for(let i=0;i<65;i++)fightStep(.02);return G.reelSpeed===0})()`);
check('7 kg hand rod displays roughly 20 and 45 percent while lifting bream', `(()=>{
 const loads=[.5,1].map(weight=>{setupFight('float',weight);G.fish.species='bream';G.timer=0;G.headingSeed=0;G.steer=0;fightStep(.02,true);return G.load/rig().rod;});
 return loads[0]>.20&&loads[0]<.30&&loads[1]>.40&&loads[1]<.51;
})()`);
check('two kg reel yields to fresh two kg bream and gains on exhausted fish', `(()=>{
 const rates=[1,.12].map(energy=>{setupFight('bottom',2);G.fish.species='bream';G.energy=energy;G.surgeTime=0;G.timer=0;G.headingSeed=0;G.steer=0;S.drag=100;fightStep(.02,true);return G.reelSpeed-G.outSpeed;});
 return rates[0]<0&&rates[1]>0;
})()`);
check('practice runs a real fight then restores equipment and economy', `(()=>{
 setupFight();G.state='idle';G.practice=null;S.water=1;S.spot=2;S.gear.line=2;const before=JSON.stringify(S);
 modalType='drills';trial(3);if(!G.practice||S.water!==0||G.state!=='fight')return false;land();
 return before===JSON.stringify(S)&&G.state==='idle'&&!G.practice;
})()`);
check('4.5 kg hand-rod limit rewards pressure control', `(()=>{
 function attempt(control){
 setupFight('float',4.5);G.fish.species='carp';G.castLength=G.distance=5.2;G.headingSeed=0;G.side=0;G.steer=0;G.rub=0;G.surge=4;G.target={x:.5,y:.6};S.pending=null;
 for(let i=0;i<9000&&G.state==='fight';i++){
   G.hold=control?(G.over<.12&&G.surgeTime<=0):true;
   if(control)G.steer=Math.sign(Math.sin(G.swimHeading));
   fightStep(1/60);
 }
 return G.state;
 }
 return attempt(false)==='idle'&&attempt(true)==='result';
})()`);
check('bottom bell waits for player, even after returning to the open tab', `(()=>{
 S=defaults();G.practice=null;modalType='';started=true;idle();cast();advanceFishSignal(120);
 const fish=G.fish;if(!fish||G.state!=='bite')return false;
 advanceFishSignal(600);if(G.fish!==fish||G.state!=='bite')return false;strike();return G.state==='fight';
})()`);
check('first three landed fish gate novice protection regardless of failed casts', `(()=>{
 S=defaults();S.casts=90;const early=scheduleBite();S.book.carp={count:3,best:.6};return early.gentle&&early.seconds<=6&&!scheduleBite().gentle;
})()`);
check('head turn produces geometric slack and a gradual visual unloading', `(()=>{
 setupFight('bottom',1);G.practice=null;G.nextTurn=G.timer+.01;G.flexLoad=2;G.hold=false;
 const start=G.distance;fightStep(.05);
 if(!(G.swimHeading>0&&G.swimAlong>0&&G.distance>=start))return false;
 const before=G.distance;
 for(let i=0;i<11;i++)fightStep(.05);
 if(!(G.distance<before&&G.looseLine>.1&&G.load===0&&G.flexLoad>0&&G.flexLoad<2))return false;
 const length=G.lineOut;G.hold=true;fightStep(.05);
 return G.lineOut<length&&Math.abs(G.looseLine-Math.max(0,G.lineOut-G.distance-G.raisedLine))<1e-8;
})()`);
check('switching from fighting bottom to hand and back preserves fish as slack self-tightens', `(()=>{
 setupFight('bottom',1);slot=0;parked.fill(null);G.gentle=false;G.practice=null;G.hold=false;
 G.fish.id='rack-fish';G.lineOut=G.distance+.8;G.looseLine=.8;G.inwardTime=.3;G.swimHeading=2.08;G.nextTurn=100;
 const savedLength=G.lineOut;switchRod(2);
 for(let i=0;i<60;i++)tickRack(.05);
 switchRod(0);
 return G.state==='fight'&&G.fish.id==='rack-fish'&&G.looseLine<.001&&G.load>0&&G.lineOut>=savedLength-1e-8;
})()`);
check('a bottom fish only comes off after six continuous seconds of slack, even for a novice', `(()=>{
 setupFight('bottom',1);G.gentle=true;G.hold=false;G.surge=100;G.target.x=.65;
 const slack=()=>{G.lineOut=G.distance+2;G.swimHeading=2.08;};
 const tick=(n,heading)=>{for(let i=0;i<n&&G.state==='fight';i++)fightStep(.05,false,heading);};
 slack();tick(80,2.08);
 if(G.state!=='fight'||G.slack<3.9||G.load!==0)return false;
 G.swimHeading=0;G.hold=true;tick(50,0);
 if(G.state!=='fight'||G.slack!==0||G.load<=0)return false;
 G.hold=false;G.surgeTime=8;slack();tick(117,2.08);
 if(G.state!=='fight'||G.slack<5.8||G.looseLine<=bottomSlackGap)return false;
 tick(5,2.08);
 return G.state==='idle'&&$('toast').textContent.includes('底竿持续松线');
})()`);
check('a slack bottom rod can lose its fish on the rack without canceling a press on the active rod', `(()=>{
 setupFight('bottom',1);slot=0;parked.fill(null);G.practice=null;G.hold=false;G.surge=100;
 G.lineOut=G.distance+40;switchRod(2);
 const active=G,entry=parked[0];
 G.state='wait';G.waitLeft=10;sync();beginFloatStrike('Space');
 for(let i=0;i<123;i++)tickRack(.05);
 const ok=entry.game.state==='idle'&&G===active&&G.state==='wait'&&S.mode==='float'
  &&floatStrikeInput?.game===active&&$('hook').disabled&&$('toast').textContent.startsWith('1 号竿');
 releaseAction('Space');parked.fill(null);return ok;
})()`);
check('unlocked spool and crank move together; locked spool holds its line', `(()=>{
 setupFight('bottom',2);S.drag=30;G.hold=true;fightStep(.02,true);
 if(!(G.reelSpeed>0&&G.outSpeed>G.reelSpeed&&G.load<=.600001))return false;
 const old=G.lineOut;fightStep(.02);
 if(Math.abs(G.lineOut-old-(G.outSpeed-G.reelSpeed)*.02)>1e-8)return false;
 S.locked=true;fightStep(.05);return G.outSpeed===0&&G.load>.6;
})()`);
check('net retrieval can briefly slip, then easing the handle slows the fish and unloads the spool', `(()=>{
 setupFight('bottom',2);S.gear.reel=1;
 G.distance=14;G.lineOut=14/(1+3.8/400);G.swimForce=3.3;
 reelFightStep(.02,false,rig(),3.3,false);
 const initialWind=G.reelSpeed,initialNet=G.reelSpeed-G.outSpeed;
 if(!(Math.abs(G.load-3.8)<1e-6&&G.outSpeed>.025&&initialNet>.025)
   ||reelMotion(G,false)!=='泄力滑出 · 净回线')return false;
 for(let i=0;i<60;i++)reelFightStep(.02,false,rig(),3.3,false);
 return G.reelSpeed<initialWind*.5&&G.reelSpeed<initialNet-.02
  &&G.reelSpeed>.25&&G.outSpeed<.025&&G.load<3.8&&reelMotion(G,false)==='放慢摇轮 · 净回线';
})()`);
check('the ratchet follows actual payout during net retrieval at any music volume', `(()=>{
 setupFight('bottom',2);
 const original={audio,volume,ratchetBuffer,ratchetPhase,ratchetRod,ratchetLastTick},played=[];
 audio={state:'running',currentTime:10,sampleRate:16000,destination:{},
  createBuffer:(_channels,len)=>({getChannelData:()=>new Float32Array(len)}),
  createGain:()=>({gain:{value:0},connect:()=>{}}),
  createBufferSource:()=>({connect(g){this.gain=g.gain;},start(){played.push(this.gain.value);}})};
 ratchetBuffer=null;ratchetRod=null;ratchetLastTick=-Infinity;
 try{
  G.outSpeed=.48;G.reelSpeed=1.1;
  volume=0;updateLineSound(.02);
  if(played.length!==1||played[0]<.24)return false;
  S.locked=true;audio.currentTime+=1;updateLineSound(.1);
  if(played.length!==1)return false;
  S.locked=false;G.outSpeed=0;updateLineSound(.1);
  if(played.length!==1)return false;
  G.outSpeed=.48;volume=.8;updateLineSound(.02);
  return played.length===2&&played[0]===played[1];
 }finally{({audio,volume,ratchetBuffer,ratchetPhase,ratchetRod,ratchetLastTick}=original);}
})()`);
check('the held crank eases under a slipping drag and restores speed on slack line', `(()=>{
 setupFight('bottom',2);G.fish.species='bream';S.drag=65;
 fightStep(.02,true,0);
 const request=rig().speed/(1+3.5*(G.fishForce/rig().torque)**2);
 if(!(G.outSpeed>G.reelSpeed&&G.reelSpeed<request*.7))return false;
 G.lineOut=G.distance+4;
 fightStep(.02,false,0);
 const unloadedRequest=rig().speed/(1+3.5*(G.fishForce/rig().torque)**2);
 return G.outSpeed===0&&Math.abs(G.reelSpeed-unloadedRequest)<1e-9;
})()`);
check('locked resting bream has small visible load fluctuations below crank stall', `(()=>{
 setupFight('bottom',2);G.fish.species='bream';G.target.x=.6;G.energy=.78;S.locked=true;
 const loads=[];
 for(let i=0;i<240&&G.state==='fight';i++){
  fightStep(1/60,i===0,0);
  if(i>=30)loads.push(Math.round(100*G.tension));
 }
 const range=Math.max(...loads)-Math.min(...loads);
 return G.state==='fight'&&range>=3&&range<=10&&Math.max(...loads)<84;
})()`);
check('a locked reel retrieves and tires a resting fish faster but overloads on its next surge', `(()=>{
 function play(locked){
  setupFight('bottom',1.6);G.fish.species='bream';G.gentle=false;G.target.x=.6;
  S.drag=65;S.locked=locked;
  for(let i=0;i<40;i++)fightStep(1/60,i===0,0);
  const rest={distance:G.distance,energy:G.energy,state:G.state};
  G.surgeTime=1;
  for(let i=0;i<65&&G.state==='fight';i++)fightStep(1/60,false,0);
  return {rest,end:G.state};
 }
 const open=play(false),locked=play(true);
 return locked.rest.state==='fight'&&locked.rest.distance<open.rest.distance
 &&locked.rest.energy<open.rest.energy&&locked.end==='idle'&&open.end==='fight';
})()`);
check('hand rod has finite forward travel and can regain it', `(()=>{
 setupFight('float',2);G.gentle=false;G.looseLine=0;G.nextTurn=100;G.position=0;G.walkTarget=0;G.surgeTime=2;moveOnBank(1);moveOnBank(1);moveOnBank(1);
 const start=G.distance;for(let i=0;i<40;i++)fightStep(.04);const front=G.position,far=G.distance;
 if(front!==1.6||G.distance<=start)return false;
 moveOnBank(-1);for(let i=0;i<20;i++)fightStep(.04);
 return G.position<front&&G.distance<far&&G.distance<=start+G.position+G.handGive;
})()`);
check('a hand-rod burst takes bounded reach without paying out fixed line', `(()=>{
 setupFight('float',4.5);G.hold=false;G.surgeTime=1.2;
 G.distance=G.lineOut=G.castLength=5.2;
 const start=G.distance;
 for(let i=0;i<60;i++)fightStep(1/60,false,0);
 if(!(G.distance>start+.45&&G.distance<=start+.85&&G.lineOut===G.castLength&&G.outSpeed===0))return false;
 const far=G.distance;G.surgeTime=1;
 for(let i=0;i<90;i++)fightStep(1/60,false,0);
 if(G.distance>start+.85||G.distance-far>.10||G.position!==0)return false;
 G.hold=true;const gave=G.handGive;
 for(let i=0;i<45;i++)fightStep(1/60,false,Math.PI/3);
 return G.distance<far&&G.handGive<gave&&G.lineOut===G.castLength&&G.outSpeed===0;
})()`);
check('legacy fish are regraded by weight and only known trophy counts migrate', `(()=>{
 const old=defaults();delete old.weightGrades;old.money=206;old.xp=300;
 old.keep=[{id:'bream',species:'bream',weight:1.2,water:0,rarity:'blue',record:true},
  {id:'crucian',species:'crucian',weight:1.3,water:0,rarity:'normal'}];
 old.pending={id:'small',species:'bream',weight:.55,water:0,rarity:'star'};
 old.book={bream:{count:7,best:2,stars:4,blues:2},crucian:{count:5,best:1.7,stars:0,blues:0}};
 const migrated=clean(old),again=clean(JSON.parse(JSON.stringify(migrated)));
 return migrated.money===206&&migrated.xp===300&&migrated.keep[0].record
  &&migrated.keep[0].value===50&&migrated.keep[1].value===62&&migrated.pending.value===12
  &&migrated.book.bream.count===7&&migrated.book.bream.stars===0&&migrated.book.bream.blues===0
  &&again.weightGrades&&again.book.crucian.best===1.7&&again.book.crucian.stars===1&&again.book.crucian.blues===1;
})()`);
check('legacy locked reel returns unlocked, stored catches and purchased gear survive', `(()=>{
 const old=defaults();old.gear.line=2;old.locked=true;old.pending={id:'legacy',species:'crucian',weight:1.7,water:0};
 const fresh=clean(old);return fresh.pending.value===163&&!fresh.locked&&fresh.gear.line===2;
})()`);
check('hook size shifts median fish weights but neither end of the distribution is blocked', `(()=>{
 const random=Math.random;
 try{
  for(const id of ['bream','carp']){
   const f=FISH.find(f=>f.id===id);
   const rows=hookWeightBands.map((_,hook)=>{
    let seed=84319;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    return Array.from({length:2500},()=>rollFishWeight(f,hook,false)).sort((a,b)=>a-b);
   });
   const [small,mid,big]=rows.map(w=>w[1250]);
   if(!(small<mid&&mid<big&&mid>1))return false;
   // Even extreme weights are accepted when the fit roll is low enough.
   for(const hook of [0,2]){
    let rolls=[.9998,0];Math.random=()=>rolls.shift();
    if(rollFishWeight(f,hook,false)<f.blue)return false;
    rolls=[.001,0];if(rollFishWeight(f,hook,false)>=f.qualified)return false;
   }
  }
  S=defaults();S.water=1;S.spot=2;S.bait='worm';
  return pool().some(row=>row.f.id==='catfish'&&row.w>0);
 }finally{Math.random=random;}
})()`);
check('a mismatched hook can shake loose or hold through the same fight', `(()=>{
 const random=Math.random;
 try{
  for(const [roll,expected] of [[0,'idle'],[.99,'fight']]){
   setupFight('bottom',2);S.spot=2;S.hook=2;G.castNote={...spotContext(G.distance),hook:0};
   G.practice=null;G.fish.species='bream';G.state='bite';G.gentle=false;G.target.x=.65;
   Math.random=()=>roll;strike();G.surge=100;G.nextTurn=100;
   for(let i=0;i<80&&G.state==='fight';i++)fightStep(.05,false,0);
   if(G.state!==expected)return false;
   if(expected==='idle'&&!$('toast').textContent.includes('鱼钩和鱼的体型不合'))return false;
  }
  return hookLossChance(2,1)===0&&hookLossChance(2,0)>0&&hookLossChance(.2,2)>0;
 }finally{Math.random=random;}
})()`);
check('two kg bream can be landed with the starter reel after fatigue', `(()=>{
 setupFight('bottom',2);Object.assign(G,{fish:{id:'limit',species:'bream',weight:2,water:0,value:5},nextTurn:5,headingSeed:0,gentle:false,looseLine:0});
 G.target={x:.6,y:.6};S.drag=95;let landedAt=0;
 for(let i=0;i<4500&&G.state==='fight';i++){fightStep(.05);landedAt=i*.05;}
 return G.state==='result'&&landedAt>20;
})()`);
check('super trophy bream and carp are reachable with the top bottom rig in open water', `(()=>{
 const random=Math.random;
 try{
  for(const species of ['bream','carp']){
   let seed=2;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const f=FISH.find(f=>f.id===species);
   setupFight('bottom',f.blue);G.fish.species=species;G.fish.value=fishValue(f,f.blue);
   G.target={x:.65,y:.6};S.spot=2;S.gear={rod:2,line:2,reel:2};S.drag=100;
   G.distance=G.lineOut=G.castLength=14;G.headingSeed=2;G.nextTurn=2.6;G.surge=4.5;G.gentle=false;
   for(let i=0;i<3600&&G.state==='fight';i++)fightStep(1/30,i===0);
   if(G.state!=='result'||S.pending?.species!==species||S.book[species].blues!==1)return false;
  }
  return true;
 }finally{Math.random=random;}
})()`);
check('rod stroke holds distance until lowered and leaves line for the reel', `(()=>{
 setupFight('bottom',.35);G.hold=false;G.lift=true;
 const start=G.distance;
 for(let i=0;i<15;i++)fightStep(.03);
 if(G.distance>=start||G.reelSpeed!==0||G.raisedLine<=0)return false;
 const gained=G.raisedLine;G.lift=false;fightStep(.02);
 if(!(G.raisedLine>0&&G.raisedLine<gained))return false;
 for(let i=0;i<25&&G.raisedLine>0;i++)fightStep(.02);
 if(!(G.raisedLine===0&&G.looseLine>0&&G.looseLine<=gained))return false;
 G.hold=true;for(let i=0;i<30&&G.looseLine>0;i++)fightStep(.02);
 return G.looseLine===0&&G.raisedLine===0;
})()`);
check('repeated short pumps cannot accumulate lift beyond one rod stroke', `(()=>{
 setupFight('bottom',.3);G.hold=false;
 for(let j=0;j<5;j++){
  G.lift=true;for(let i=0;i<12;i++)fightStep(.025);
  G.lift=false;fightStep(.025);
  if(G.raisedLine>1.95)return false;
 }
 return G.state==='fight'&&G.raisedLine>0;
})()`);
check('exhaustion shortens the run', `(()=>{
 const runs=[1,.1].map(energy=>{setupFight('bottom',2);G.energy=energy;G.surge=0;fightStep(.02);return G.surgeTime;});
 return runs[1]<runs[0]*.5;
})()`);
check('three bay habitats match depth and range, on both banks', `(()=>{
 S=defaults();G.target={x:.31,y:.60};const left=spotContext(14);
 G.target.x=.8;const right=spotContext(14);G.target.x=.60;const mid=spotContext(18),far=spotContext(35);
 return left.hab===right.hab&&left.hab==='grass'&&mid.hab==='silt'&&far.hab==='hole'&&left.depth<mid.depth&&mid.depth<far.depth;
})()`);
check('bay habitat and bait change both its waiting time and its species mix', `(()=>{
 const random=Math.random;
 try{
  Math.random=()=>.5;S=defaults();S.hook=1;S.book.roach={count:3,best:.2};S.time=420;
  const sample=(x,power,bait)=>{
   G.target={x,y:.49};S.power=power;S.bait=bait;
   const {seconds,choices}=scheduleBite();
   const share=choices.find(row=>row.f.id==='bream').w/choices.reduce((sum,row)=>sum+row.w,0);
   return {seconds,share};
  };
  const grass=sample(.34,26,'worm'),deep=sample(.62,85,'worm'),larva=sample(.62,85,'larva');
  return grass.seconds<deep.seconds&&grass.share<.1&&deep.share>.7&&larva.seconds<deep.seconds&&larva.share>deep.share;
 }finally{Math.random=random;}
})()`);
check('the bay preview uses the same fish outlook saved with the cast', `(()=>{
 S=defaults();S.time=420;S.hook=1;S.power=85;G.target={x:.62,y:.49};
 G.practice=null;modalType='';started=true;idle();
 const preview=$('fit').textContent;
 if(!preview.includes('远岸深坎')||!preview.includes('常见 欧鳊'))return false;
 const shares=$('fishDistribution').innerHTML;
 if(!shares.includes('欧鳊')||!$('fishSummary').textContent.includes('种'))return false;
 cast();
 const castPreview=$('fit').textContent;
 S.time=12*60;syncLandingHint();
 return castPreview===$('fit').textContent&&shares===$('fishDistribution').innerHTML
 &&G.castNote.outlook.includes('欧鳊')&&G.castNote.preview.choices===G.biteChoices;
})()`);
check('hand-rod preview exposes the actual bait depth and pinning to the bottom', `(()=>{
 S=defaults();S.mode='float';S.depth=3;G.state='idle';G.target={x:.34,y:.58};
 syncLandingHint();
 const bottom=$('fishDepthHint').textContent;
 if(!bottom.includes('设定饵深 3.0 m')||!bottom.includes('饵已贴底'))return false;
 S.depth=.5;syncLandingHint();
 return $('fishDepthHint').textContent.includes('实际 0.5 m')&&$('fishDepthHint').textContent.includes('离底');
})()`);
check('river bait and cast position change the wait and target yield at fixed time and tackle', `(()=>{
 const random=Math.random;
 try{
  Math.random=()=>.5;
  S=defaults();S.water=1;S.spot=1;S.hook=1;S.power=40;S.time=480;S.book.roach={count:3,best:.2};G.state='idle';
  const sample=(x,bait,power=40)=>{
   G.target={x,y:.60};S.bait=bait;S.power=power;
   const c=spotContext(),preview=castPreview(c);
   const {seconds,choices}=scheduleBite(c,preview);
   const perch=choices.find(row=>row.f.id==='perch').w;
   const share=perch/choices.reduce((sum,row)=>sum+row.w,0);
   return {hab:c.hab,seconds,share,wait:preview.waitHint};
  };
  const rock=sample(.66,'larva'),worm=sample(.66,'worm'),wood=sample(.40,'larva'),current=sample(.66,'larva',93);
  return rock.hab==='rock'&&wood.hab==='wood'&&current.hab==='current'&&rock.seconds<worm.seconds*.8
   &&rock.seconds<wood.seconds*.8&&rock.seconds<current.seconds*.8&&rock.share>worm.share+.12
   &&rock.share>wood.share+.07&&rock.share>current.share+.07&&rock.wait.includes('等待中位数');
 }finally{Math.random=random;}
})()`);
check('a parked river cast retains its outlook, uses it at the bite and saves measured wait time', `(()=>{
 S=defaults();S.water=1;S.spot=1;S.hook=1;S.power=40;S.time=480;S.bait='larva';S.book.roach={count:3,best:.2};
 started=true;G.practice=null;slot=0;parked.fill(null);modalType='';idle();G.target={x:.66,y:.60};
 cast();
 const expected=G.pattern.takeAt,preview=G.castNote.preview,shares=$('fishDistribution').innerHTML;
 if(preview.choices!==G.biteChoices||!$('fit').textContent.includes('桥墩岩边'))return false;
 update(.8);switchRod(1);
 S.time=12*60;S.bait='worm';G.target={x:.4,y:.60};sync();
 const roll=rollFish;
 let chosen;
 try{
  rollFish=choices=>{chosen=choices;return roll(choices);};
  tickRack(140);
 }finally{rollFish=roll;}
 switchRod(0);
 const note=G.fish?.note;
 if(G.state!=='bite'||preview.choices!==chosen||$('fishDistribution').innerHTML!==shares
  ||note?.bait!=='larva'||Math.abs(note.waitSeconds-expected)>1e-6)return false;
 const roundtrip=validCatch(JSON.parse(JSON.stringify(G.fish)));
 return roundtrip.note.waitSeconds===note.waitSeconds&&catchNote(roundtrip).includes('秒见真口');
})()`);
check('mixed rack preserves bite time, gear and location through reverse landing and reload', `(()=>{
 S=defaults();slot=0;parked.fill(null);modalType='';started=true;
 for(const [i,x,method] of [[0,.32,'bottom'],[1,.6,'bottom'],[2,.8,'float']]){
  idle();S.mode=method;S.hook=i;G.target={x,y:i===1?.44:.64};S.power=i===1?90:45;
  cast();update(.8);if(i<2)switchRod(i+1);
 }
 for(const [i,minute] of [[0,420],[1,424],[2,428]]){
  S.time=minute;
  if(i<2){
   if(i===0)parked[1].game.waitLeft=40;
   parked[i].game.waitLeft=.01;tickRack(12);
  }
  else{
   G.waitLeft=0;advanceFishSignal(.01);
   for(let j=0;j<6&&G.state!=='bite';j++)advanceFishSignal(G.state==='nibble'?G.timer:G.waitLeft);
  }
 }
 for(const i of [2,1,0]){
  if(slot!==i)switchRod(i);
  if(G.state!=='bite')return false;strike();land();
  const n=clean(JSON.parse(JSON.stringify(S))).pending.note;
  if(n.rod!==i||n.minute!==420+i*4||n.hook!==i||n.hab!==['grass','hole','grass'][i])return false;
  settle('keep');
 }
 return clean(S).keep.length===3&&clean(S).keep.every(c=>catchNote(c).includes('号钩'));
})()`);
check('same fresh two kg bream yields different net travel on starter and upgraded reels', `(()=>{
 const speeds=[0,1].map(tier=>{
  setupFight('bottom',2);G.fish.species='bream';G.headingSeed=0;G.timer=0;G.steer=0;S.gear.reel=tier;S.drag=95;fightStep(.02,true);
  return G.reelSpeed-G.outSpeed;
 });
 return speeds[0]<0&&speeds[1]>0;
})()`);
check('base sells spare catch and fulfils the saved bream order exactly once', `(()=>{
 S=defaults();G.practice=null;G.state='idle';parked.fill(null);
 S.keep=[['a','crucian',.25],['b','bream',.50],['c','bream',1.2]].map(([id,species,weight])=>validCatch({id,species,weight,water:0,rarity:'normal'}));
 const total=S.keep.reduce((n,c)=>n+c.value,0),cash=S.money;
 menu('base');market('sell');if(S.keep.length!==1||S.keep[0].id!=='b')return false;
 market('deliver');S=clean(JSON.parse(localStorage.getItem(KEY)));market('deliver');
 return S.breamOrderDone&&S.keep.length===0&&S.money===cash+total+90;
})()`);
check('keepnet bulk sale preserves the cheapest eligible order fish and reports other sales', `(()=>{
 S=defaults();S.keep=[
  {id:'order',species:'bream',weight:.47,value:20,water:0},
  {id:'spare',species:'bream',weight:.67,value:35,water:0},
  {id:'roach',species:'roach',weight:.25,value:12,water:0}
 ];
 keeper();const before=$('content').innerHTML;
 if(!before.includes('出售其余 2 条 · ₽ 47')||!before.includes('已预留交货'))return false;
 const receipt=sellMarketFish();keeper();
 return receipt.includes('₽47')&&S.money===197&&S.keep.length===1&&S.keep[0].id==='order'
 &&!$('content').innerHTML.includes('data-sell-all')&&$('content').innerHTML.includes('去基地交货');
})()`);
check('older save can start order and leave base with a bottom rig for the dropoff', `(()=>{
 const old=defaults();delete old.breamOrderDone;old.money=410;S=clean(old);base();depart('bottom');
 return !S.breamOrderDone&&S.money===410&&S.spot===2&&S.hook===1&&S.mode==='bottom'&&!modalType&&spotContext().hab==='hole';
})()`);
check('float probes leave both tips unloaded; bottom probe rings twice then rests', `(()=>{
 const g={state:'nibble',distance:22};startBellMotion(g);
 const hits=[],original=rodBell;rodBell=(rod,strength)=>hits.push(strength);
 try{
  for(let i=0;i<78;i++){advanceBell(g,1/60);if(tipSignal(g,'float')!==0)return false;}
  if(hits.length!==2||tipSignal(g,'bottom')!==0)return false;
  g.state='bite';startBellMotion(g);for(let i=0;i<120;i++)advanceBell(g,1/60);
  return hits.length===6&&hits[2]>hits[0]&&g.distance>22&&tipSignal(g,'float')===0;
 }finally{rodBell=original;}
})()`);
check('a float encounter gives one to three probes and one to three windows for the same fish', `(()=>{
 const random=Math.random;
 try{
  for(const [count,roll] of [[1,0],[2,.5],[3,.99]]){
   Math.random=()=>roll;
   S=defaults();S.mode='float';S.bait='bread';modalType='';started=true;parked.fill(null);
   idle();G.target={x:.38,y:.60};cast();G.state='wait';G.waitLeft=0;
   const stock=S.baitStock.bread,distance=G.distance,note=G.castNote;
   advanceFishSignal(.01);
   const fish=G.fish;
   if(!fish)return false;
   for(let i=0;i<count;i++){
    if(G.state!=='nibble'||G.fish!==fish||G.floatProbeDuration!==1+roll)return false;
    advanceFishSignal(G.floatProbeDuration*.4);
    if(!(floatPose(G,0).dip>0))return false;
    advanceFishSignal(G.timer);
    if(i<count-1){
     if(G.state!=='wait'||G.waitLeft<=0)return false;
     advanceFishSignal(G.waitLeft);
    }
   }
   for(let i=0;i<count;i++){
    if(G.state!=='bite'||G.fish!==fish||G.timer!==floatWindow(G))return false;
    advanceFishSignal(G.timer);
    if(G.state!=='wait'||G.waitLeft<=0||G.distance!==distance||G.castNote!==note||S.baitStock.bread!==stock||S.casts!==1)return false;
    if(i<count-1){if(G.fish!==fish||G.floatRestLeft<=0)return false;advanceFishSignal(G.waitLeft);}
   }
   if(G.fish)return false;
   advanceFishSignal(G.waitLeft);
   if(G.state!=='nibble'||!G.fish||G.fish===fish)return false;
  }
  return true;
 }finally{Math.random=random;}
})()`);
check('short float presses do nothing and a valid hold hooks after 0.2 seconds', `(()=>{
 setupFight('float',.5);G.distance=G.castLength=2;G.state='bite';
 G.timer=floatWindow(G);G.floatWindowsLeft=2;G.hold=false;
 const fish=G.fish;
 beginFloatStrike('Space');update(.1);releaseAction('Space');
 if(G.state!=='bite'||G.fish!==fish||G.hold)return false;
 beginFloatStrike(1);update(.19);
 if(G.state!=='bite'||G.hold||$('action').textContent!=='提竿中…')return false;
 update(.01);
 if(G.state!=='fight'||G.fish!==fish||!G.hold)return false;
 releaseAction(1);return !G.hold;
})()`);
check('a confirmed early or late float pull returns the rod and permits another cast', `(()=>{
 setupFight('float',.5);G.hold=false;G.floatProbesLeft=0;G.floatWindowsLeft=2;
 startFloatProbe(G,1.5);G.timer=.1;
 beginFloatStrike('Space');update(.12);
 if(G.state!=='bite')return false;
 update(.08);releaseAction('Space');
 if(G.state!=='idle'||G.fish||!$('toast').textContent.includes('空竿'))return false;
 setupFight('float',.5);G.hold=false;G.state='bite';G.floatWindowsLeft=2;G.timer=.1;
 beginFloatStrike(2);update(.2);releaseAction(2);
 if(G.state!=='idle'||G.fish||!$('toast').textContent.includes('刺鱼晚了'))return false;
 act();return G.state==='casting'&&S.casts===1;
})()`);
check('float holds crossing the end of a window are judged at 0.2 seconds across frame rates', `(()=>{
 for(const hz of [30,60,120])for(const [window,expected] of [[.205,'fight'],[.195,'idle']]){
  setupFight('float',.5);G.hold=false;G.state='bite';G.timer=window;G.floatWindowsLeft=2;
  beginFloatStrike('Space');
  for(let i=0;i<Math.ceil(.2*hz)&&['bite','wait'].includes(G.state);i++)update(1/hz);
  if(G.state!==expected||(expected==='idle'&&!$('toast').textContent.includes('刺鱼晚了')))return false;
  releaseAction();
 }
 return true;
})()`);
check('holding once takes and winds the bottom rod and only the owning input can release it', `(()=>{
 setupFight('bottom',1);G.state='bite';G.hold=false;G.onRack=true;
 if(!pressAction('Space')||G.onRack||G.state!=='fight'||!G.hold||pressAction(4))return false;
 releaseAction('Enter');fightStep(.02);
 if(!G.hold||G.reelSpeed<=0)return false;
 releaseAction('Space');return !G.hold&&actionSource===null;
})()`);
check('side pressure is progressive and changing rods clears grip without a delayed release on the next hold', `(()=>{
 setupFight('bottom',1);slot=0;parked.fill(null);
 pressAction(8);waterPointer=8;
 steerOnWater(G.target.x+.01);if(G.steer!==0)return false;
 steerOnWater(G.target.x+.075);if(Math.abs(G.steer-.5)>1e-6)return false;
 steerOnWater(G.target.x-.2);if(G.steer!==-1)return false;
 switchRod(1);
 if(waterPointer!==null||actionSource!==null||parked[0].game.hold||parked[0].game.steer!==0)return false;
 switchRod(0);pressAction('Space');releaseWater({pointerId:8});
 const held=G.hold;releaseAction('Space');return held&&!G.hold;
})()`);
check('a 2 m hand cast lifts the rod first and then brings the fish in under control', `(()=>{
 setupFight('float',.5);G.state='bite';G.distance=G.castLength=2;G.timer=floatWindow(G);
 G.fish.species='bream';G.floatStyle='lift';G.gentle=true;
 strike();G.hold=true;G.nextTurn=100;
 for(let i=0;i<15;i++)fightStep(1/60,false,0);
 if(G.state!=='fight'||G.distance!==2||G.liftPose<1||G.reelSpeed!==0)return false;
 for(let i=0;i<35;i++)fightStep(1/60,false,0);
 if(G.state!=='fight'||!(G.distance>1.1&&G.distance<1.8))return false;
 for(let i=0;i<100&&G.state==='fight';i++)fightStep(1/60,false,0);
 return G.state==='result'&&S.pending?.species==='bream';
})()`);
check('a fish near shore needs active control and a tight line to land on either rig', `(()=>{
 for(const mode of ['float','bottom']){
  setupFight(mode,.5);G.strikeLiftLeft=0;G.distance=mode==='float'?.75:1.3;G.castLength=G.distance+2;
  G.lineOut=G.distance+1;G.looseLine=1;G.hold=false;
  fightStep(.05,false,0);
  if(G.state!=='fight'||!G.looseLine)return false;
  G.hold=true;fightStep(.05,false,0);
  if(G.state!=='fight'||!G.looseLine)return false;
  G.looseLine=0;G.lineOut=G.distance;G.hold=false;fightStep(.05,false,0);
  if(G.state!=='fight'||G.load<.025)return false;
  G.hold=true;fightStep(.05,false,0);
  if(G.state!=='result')return false;
 }
 return true;
})()`);
check('float size and motion both scale down with distance',`(()=>{
 const near=floatPose({state:'bite',timer:1,distance:2},0);
 const far=floatPose({state:'bite',timer:1,distance:11},0);
 return floatScale(2)>floatScale(11)&&near.dip>far.dip&&far.dip>=18*floatScale(11);
})()`);
check('equipment telemetry shows each load rating without rounding the rig itself', `(()=>{
 setupFight('bottom',1);G.state='idle';S.gear.rod=1;S.gear.reel=1;S.gear.line=2;rigHUD();
 const shown=$('telemetry').textContent;
 return rig().rod===7*1.35&&shown.includes('竿 9.5 kgf · 线 16 kgf · 轮机构 6 kgf')
  &&displayFishWeight(.449)==='449 g'&&displayFishWeight(1.543)==='1.54 kg'&&displayFishWeight(1)==='1.00 kg';
})()`);
check('black float submerges and a walking float carries the line sideways into the strike', `(()=>{
 const timer=floatWindow({})-1.3;
 const signal={state:'bite',timer,distance:25};
 const black=floatPose(signal,0);
 const walking=floatPose({...signal,floatDrift:1},0);
 const lifted=floatPose({...signal,floatStyle:floatStyle('bream')},0);
 const visible=18*floatScale(signal.distance);
 if(!(black.dip>=visible&&black.offset===0&&walking.dip<visible&&walking.offset>0&&lifted.dip<0&&lifted.offset===0))return false;
 if(floatStyle('carp')!=='black'||floatStyle('roach')!=='drift')return false;
 setupFight('float',1);G.state='bite';G.gentle=false;G.timer=timer;G.floatStyle='drift';G.floatDrift=1;
 strike();
 return G.state==='fight'&&Math.abs(G.side*W*.2-walking.offset)<1;
})()`);
check('first rest on starter reel still pays out under an energetic bream', `(()=>{
 setupFight('bottom',2);G.fish.species='bream';G.energy=.85;G.surgeTime=.01;G.surge=5;G.runPressure=1;G.headingSeed=0;G.lineOut=G.distance/(1+1.9/400);
 fightStep(.02);return G.surgeTime===0&&G.runPressure>.9&&G.outSpeed>G.reelSpeed;
})()`);
check('fresh fish generates equal thrust with hand and bottom rigs', `(()=>{
 const values=['float','bottom'].map(mode=>{
  setupFight(mode,2);G.fish.species='bream';G.headingSeed=0;G.hold=false;
  fightStep(.02,true);return G.swimForce;
 });
 return values[0]>0&&Math.abs(values[0]-values[1])<1e-8;
})()`);
check('a sideways swim moves the entry point and loads the line less than an outward swim', `(()=>{
 const samples=[-Math.PI/2,0,Math.PI/2].map(heading=>{
  setupFight('bottom',2);G.fish.species='bream';G.hold=false;G.swimHeading=heading;
  fightStep(.05,true,heading);
  return {thrust:G.swimForce,load:G.load,side:G.side};
 });
 const [left,out,right]=samples;
 return left.thrust===out.thrust&&out.thrust===right.thrust&&out.load>left.load+.5
  &&left.side<0&&right.side>0&&Math.abs(left.side+right.side)<1e-9;
})()`);
check('changing sides or dropping the tip eases into a new pose at different frame rates', `(()=>{
 for(const hz of [30,60,120]){
  setupFight('bottom',1);G.hold=false;G.steer=1;G.lift=true;
  for(let i=0;i<hz/2;i++)fightStep(1/hz);
  if(G.steerPose<.98||G.liftPose<.98)return false;
  G.steer=-1;G.lift=false;fightStep(1/hz);
  if(!(G.steerPose>0&&G.liftPose>0&&G.steerPose<1&&G.liftPose<1))return false;
  for(let i=0;i<hz/2;i++)fightStep(1/hz);
  if(G.steerPose>-.98||G.liftPose>.02)return false;
 }
 return true;
})()`);
check('hand-rod footwork and a loose line do not carry the old lift into retension', `(()=>{
 setupFight('float',4.5);G.castLength=5.2;G.distance=4.2;G.looseLine=.8;G.liftTime=1;G.swimHeading=Math.PI/2;
 G.hold=false;G.walkTarget=.8;
 fightStep(.05,false,Math.PI/2);
 if(!(G.looseLine>.8&&G.position>0&&G.liftTime===0&&G.lineOut===5.2))return false;
 G.walkTarget=G.position;G.hold=true;
 G.looseLine=.04;fightStep(.05,false,Math.PI/2);
 return G.looseLine===0&&G.reelSpeed<1.5&&G.liftTime===0&&G.lineOut===5.2&&G.outSpeed===0;
})()`);
check('a fixed line goes slack on an inward swim and tightens when the fish swims back out', `(()=>{
 setupFight('float',1);G.hold=false;G.swimHeading=2.08;
 const before=G.distance;for(let i=0;i<8;i++)fightStep(.05,false,2.08);
 if(!(G.distance<before&&G.looseLine>.1&&G.lineOut===G.castLength&&G.outSpeed===0))return false;
 for(let i=0;i<40;i++)fightStep(.05,false,0);
 return G.looseLine===0&&G.load>0&&G.lineOut===G.castLength&&G.outSpeed===0;
})()`);
check('a new hand-rod angler sees matching advice and a next step on the first catch', `(()=>{
 S=defaults();G.practice=null;G.fish=null;start();
 if(S.mode!=='float'||!$('log').innerHTML.includes('漂尖轻颤'))return false;
 S.book.crucian={count:1,best:.24};
 S.pending={species:'crucian',weight:.24,value:8,water:0};
 showResult();
 return $('content').innerHTML.includes('带回基地出售并查看鱼市收购单');
})()`);
check('shop previews the equipped and next gear stats and the rack uses the cast habitat name', `(()=>{
 setupFight('bottom',1);G.state='idle';S.water=0;S.spot=0;shop();
 const shown=$('content').innerHTML;
 if(!shown.includes('最大泄力 2 → 4 kgf')||!shown.includes('轮机构承载 3.5 → 6 kgf')||S.gear.reel!==0)return false;
 closeModal();G.state='wait';G.castNote={hab:'silt',depth:2.2,spot:0};rigHUD();rackLabels();
 return $('telemetry').textContent.includes('开阔泥底')&&$('slot'+slot).textContent.includes('开阔泥底');
})()`);
check('the base pauses each cast and upgrades only reach equipment on the next cast', `(()=>{
 S=defaults();S.money=2500;S.mode='bottom';slot=0;parked.fill(null);modalType='';started=true;G.practice=null;
 idle();cast();update(.8);switchRod(1);cast();update(.8);
 parked[0].game.state='nibble';parked[0].game.timer=1;
 const old=G.castGear,wait=G.waitLeft,time=S.time;
 menu('base');if(modalType!=='base')return false;
 menu('shop');if(modalType!=='shop')return false;
 buyGear('reel');buyGear('line');buyGear('rod');update(10);tickRack(10);
 if(S.gear.reel!==1||G.castGear!==old||rig().dragMax!==2||rig().line!==7||rig().rod!==7||
  G.waitLeft!==wait||S.time!==time||parked[0].game.timer!==1)return false;
 if(!gearUpgradeStats('reel',2).includes('4 → 6 kgf'))return false;
 closeModal();switchRod(0);
 if(G.state!=='nibble'||rig().dragMax!==2)return false;
 idle();cast();if(rig().dragMax!==4||rig().line!==11||rig().rod<=7)return false;
 switchRod(1);if(rig().dragMax!==2)return false;
 changeSpot(2);return G.state==='idle'&&S.spot===2&&!rackBusy()&&parked[0].game.castGear===null;
})()`);
check('travel and base presets clear casts only when the fishing location changes', `(()=>{
 S=defaults();S.money=2500;S.xp=1000;S.mode='bottom';S.spot=2;slot=0;parked.fill(null);modalType='';started=true;
 idle();cast();update(.8);switchRod(1);cast();update(.8);
 menu('base');depart('bottom');
 if(modalType||G.state!=='wait'||!rackBusy())return false;
 menu('travel');doTravel(1);const moved=S.water===1&&S.spot===0&&G.state==='idle'&&!rackBusy();
 closeModal();return moved;
})()`);
check('the base explains travel requirements and the river preset prepares a valid perch cast', `(()=>{
 S=defaults();started=true;modalType='';slot=0;G.practice=null;parked.fill(null);
 idle();S.breamOrderDone=true;S.money=50;S.xp=72;
 base();depart('perch');
 if(S.water!==0||modalType!=='base'||!$('content').innerHTML.includes('顺滑 2000'))return false;
 S.gear.reel=1;base();
 if(!$('content').innerHTML.includes('还差 28 XP 到 Lv. 2')||!$('content').innerHTML.includes('还差 ₽10'))return false;
 travel();doTravel(1);
 if(S.water!==0||S.money!==50||!$('content').innerHTML.includes('还差 28 XP 到 Lv. 2'))return false;
 S.money=85;S.xp=100;travel();doTravel(1);base();
 if(S.water!==1||S.money!==25||!$('content').innerHTML.includes('桥墩旁 · 红虫找河鲈'))return false;
 S.baitStock.larva=0;base();depart('perch');
 if(modalType!=='base'||S.spot!==0||!$('content').innerHTML.includes('data-outing="perch" disabled'))return false;
 S.baitStock.larva=3;base();depart('perch');
 if(modalType||S.spot!==1||S.mode!=='bottom'||S.bait!=='larva'||S.hook!==1||S.baitStock.larva!==3||S.money!==25||rig().dragMax!==4)return false;
 const context=spotContext(),forecast=castPreview(context);
 const perch=forecast.choices.find(row=>row.f.id==='perch');
 if(context.hab!=='rock'||context.depth>6||!perch||!forecast.choices.every(row=>row.w<=perch.w))return false;
 cast();return S.baitStock.larva===2&&G.castNote.spot===1&&G.castNote.bait==='larva'
   &&G.castNote.preview.choices.find(row=>row.f.id==='perch').w===perch.w;
})()`);
check('an old save can track a fish through a catalogue button and restore the selection from storage', `(()=>{
 const old=defaults();delete old.targetFish;
 started=true;S=clean(old);G.practice=null;slot=0;parked.fill(null);modalType='';idle();
 if(S.targetFish!==null||suggestedFishTarget()!=='bream')return false;
 selectFishTarget('perch');
 if(S.targetFish!==null||clean({...old,targetFish:'pike'}).targetFish!==null)return false;
 book();
 if(!$('content').innerHTML.includes('data-fish-target="perch"'))return false;
 clickButton({fishTarget:'perch'});
 if(S.targetFish!=='perch')return false;
 S=clean(JSON.parse(localStorage.getItem(KEY)));closeModal();
 return S.targetFish==='perch'&&S.water===0&&S.money===old.money;
})()`);
check('legacy multi-water species require location evidence while endemic fish carry over', `(()=>{
 const old=defaults();delete old.targetFish;
 old.breamOrderDone=true;
 old.book={perch:{count:2,best:.7},catfish:{count:1,best:1.4},burbot:{count:1,best:.8}};
 old.riverCatches=[{id:'legacy-river',species:'perch',note:{rod:0,spot:1,hab:'rock',depth:5.2,hook:1,bait:'larva',minute:480,waitSeconds:32}}];
 old.pending={id:'legacy-catfish',species:'catfish',weight:1.4,water:1};
 old.keep=[{id:'legacy-burbot',species:'burbot',weight:.8,water:2}];
 S=clean({...old,riverCatches:[],pending:null,keep:[]});
 if(targetComplete('perch')||!targetComplete('catfish')||!targetComplete('burbot')||suggestedFishTarget()!=='perch')return false;
 const perch={id:'legacy-perch',species:'perch',weight:.6,water:1};
 for(const evidence of [{pending:perch,keep:[]},{pending:null,keep:[perch]}]){
  S=clean({...old,...evidence,riverCatches:[]});if(!targetComplete('perch'))return false;
 }
 S=clean(old);
 return targetComplete('bream')&&targetComplete('perch')&&targetComplete('catfish')&&targetComplete('burbot')
  &&suggestedFishTarget()==='grayling'&&S.book.perch.count===2&&S.book.catfish.count===1&&S.book.burbot.count===1;
})()`);
check('only a genuine landed catch from the target water advances a tracked fish and survives release', `(()=>{
 S=defaults();S.breamOrderDone=true;started=true;G.practice=null;slot=0;parked.fill(null);modalType='';idle();
 book();selectFishTarget('perch');closeModal();
 function landPerch(water){
  S.water=water;S.spot=1;G.state='fight';
  G.fish={id:'target-perch-'+water,species:'perch',weight:.6,value:33,water};
  land();settle('release');
 }
 landPerch(0);
 if(targetComplete('perch')||!S.book.perch.waters.includes(0)||suggestedFishTarget()!=='perch')return false;
 landPerch(1);S=clean(JSON.parse(localStorage.getItem(KEY)));
 return targetComplete('perch')&&suggestedFishTarget()==='catfish'&&S.book.perch.count===2
  &&S.book.perch.waters.includes(0)&&S.book.perch.waters.includes(1)&&!S.keep.length&&!S.pending;
})()`);
check('departing for the tracked perch requires level, fare and bait before applying its rig', `(()=>{
 S=defaults();S.breamOrderDone=true;started=true;G.practice=null;slot=0;parked.fill(null);modalType='';idle();
 book();
 S.xp=100;departForFish('perch');
 if(S.water!==0||S.money!==150)return false;
 book();selectFishTarget('perch');S.xp=99;departForFish('perch');
 if(S.water!==0||S.money!==150)return false;
 S.xp=100;S.money=59;book();departForFish('perch');
 if(S.water!==0||S.money!==59)return false;
 S.money=150;S.baitStock.larva=0;book();departForFish('perch');
 if(S.water!==0||S.money!==150)return false;
 S.baitStock.larva=2;book();departForFish('perch');
 if(S.water!==1||S.spot!==1||S.money!==90||S.mode!=='bottom'||S.bait!=='larva'||S.hook!==1
  ||S.baitStock.larva!==2||spotContext().hab!=='rock')return false;
 book();departForFish('perch');S=clean(JSON.parse(localStorage.getItem(KEY)));
 return S.water===1&&S.spot===1&&S.money===90&&S.targetFish==='perch';
})()`);
check('looking up a target while fishing preserves the active cast and pauses its wait', `(()=>{
 S=defaults();S.xp=100;S.breamOrderDone=true;started=true;G.practice=null;slot=0;parked.fill(null);modalType='';idle();
 cast();update(.8);const note=G.castNote,left=G.waitLeft;
 menu('book');selectFishTarget('perch');clickButton({targetDepart:'perch'});update(3);
 if(modalType!=='book'||S.water!==0||S.money!==150||G.castNote!==note||G.waitLeft!==left||
  !$('content').innerHTML.includes('结束当前这竿后可按图鉴出钓'))return false;
 closeModal();update(.1);
 return S.targetFish==='perch'&&G.state==='wait'&&G.waitLeft<left;
})()`);
check('river quick landings match each bank at the stated depth and keep the selected tackle', `(()=>{
 S=defaults();S.water=1;S.mode='bottom';S.hook=1;S.bait='larva';
 started=true;modalType='';slot=0;parked.fill(null);G.practice=null;idle();
 for(const shore of [0,1,2]){
  if(S.spot!==shore)changeSpot(shore);
  for(const [index,point] of riverLandings[shore].entries()){
   chooseLandingPreset(index);
   const context=spotContext();
   if(context.hab!==point.hab||S.hook!==1||S.bait!=='larva'||S.baitStock.larva!==10||
    $('landingPresets').hidden||!$('landingPresets').innerHTML.includes('data-landing="'+index+'" aria-pressed="true"'))return false;
  }
 }
 changeSpot(1);chooseLandingPreset(1);cast();
 const castPosition=G.target,castNote=G.castNote;
 chooseLandingPreset(0);
 if(!$('landingPresets').hidden||G.target!==castPosition||G.castNote!==castNote||castNote.hab!=='rock')return false;
 switchRod(1);
 chooseLandingPreset(0);
 return parked[0].game.castNote===castNote&&G.target.x===.4&&spotContext().hab==='wood';
})()`);
check('the bay offers three reachable bottom presets with the advertised habitat and unchanged tackle', `(()=>{
 S=defaults();S.mode='bottom';S.hook=1;S.bait='larva';started=true;modalType='';G.practice=null;
 parked.fill(null);slot=0;idle();
 const distances=[];
 for(const [index,hab] of ['grass','silt','hole'].entries()){
  chooseLandingPreset(index);const context=spotContext();distances.push(context.distance);
  if(context.hab!==hab||S.bait!=='larva'||S.hook!==1||S.baitStock.larva!==10||$('landingPresets').hidden||
   !$('landingPresets').innerHTML.includes('data-landing="'+index+'" aria-pressed="true"'))return false;
 }
 cast();
 if(!$('landingPresets').hidden||G.castNote.hab!=='hole'||G.castLength!==distances[2]||S.baitStock.larva!==9)return false;
 idle();S.mode='float';sync();
 return $('landingPresets').hidden&&distances[0]<distances[1]&&distances[1]<distances[2];
})()`);
check('river notebook keeps actual landed wait after sale and matches spot, bait and hook across reload', `(()=>{
 let legacy=defaults();delete legacy.riverCatches;
 S=clean(legacy);if(S.riverCatches.length)return false;
 S.water=1;S.spot=1;S.hook=1;started=true;G.practice=null;G.state='fight';modalType='';S.pending=null;
 const note={rod:0,spot:1,hab:'rock',depth:5.2,hook:1,bait:'larva',minute:480,waitSeconds:32};
 G.fish={id:'river-journal-test',species:'perch',weight:.46,value:25,water:1,note};
 land();land();
 if(S.riverCatches.length!==1)return false;
 settle('sell');
 if(S.riverCatches.length!==1||S.keep.length||!$('riverNotebookRows').innerHTML.includes('平均等口 32 秒'))return false;
 recordRiverCatch({id:'river-worm-test',species:'bream',water:1,note:{...note,bait:'worm',waitSeconds:54}});
 recordRiverCatch({id:'different-hook',species:'perch',water:1,note:{...note,hook:0,waitSeconds:9}});
 save();S=clean(JSON.parse(localStorage.getItem(KEY)));syncRiverNotebook();
 const html=$('riverNotebookRows').innerHTML;
 if(!html.includes('岩边 · 红虫')||!html.includes('岩边 · 蚯蚓')||!html.includes('等口 54 秒')||html.includes('等口 9 秒'))return false;
 S.spot=2;syncRiverNotebook();
 return S.riverCatches.length===3&&!$('riverNotebook').hidden&&$('riverNotebookRows').innerHTML==='';
})()`);
check('winding a 550 gram carp on the 4 kgf reel preserves load headroom during a run', `(()=>{
 setupFight('bottom',.55);S.gear.reel=1;S.drag=95;S.spot=2;G.target.x=.65;
 G.distance=G.lineOut=G.castLength=14;G.timer=0;G.surge=100;G.nextTurn=100;G.hold=false;
 fightStep(1/60,true,0);G.hold=true;G.surgeTime=1.25;
 let peak=0;
 for(let i=0;i<72;i++){fightStep(1/60,false,0);peak=Math.max(peak,G.load);}
 return G.state==='fight'&&peak<3.8&&G.distance<12&&G.outSpeed===0;
})()`);
check('a light carp on safe starter drag still comes back promptly', `(()=>{
 setupFight('bottom',.3);S.drag=95;S.spot=2;G.target.x=.65;
 G.distance=G.lineOut=G.castLength=14;G.timer=0;G.surge=100;G.nextTurn=100;G.hold=false;
 fightStep(1/60,true,0);G.hold=true;G.surgeTime=1.25;
 for(let i=0;i<159&&G.state==='fight';i++)fightStep(1/60,false,0);
 return G.state==='result'&&S.pending?.weight===.3;
})()`);
check('each reel leaves at least half its maximum drag again for locked load', `(()=>{
 S=defaults();S.mode='bottom';
 return [[2,3.5],[4,6],[6,9]].every(([drag,mechanism],reel)=>{
  const equipment=rig({rod:2,reel,line:2});
  return equipment.dragMax===drag&&equipment.mechanism===mechanism&&mechanism>=1.5*drag;
 });
})()`);
run(`function compareLock(reel,weight,handling){
 setupFight('bottom',weight);S.gear={rod:2,reel,line:2};S.spot=2;S.drag=100;S.locked=handling!=='open';
 G.fish.species='bream';G.target={x:.64,y:.58};
 Object.assign(G,{timer:0,surge:100,nextTurn:100,distance:14,lineOut:14,castLength:14,gentle:false});
 const dt=1/120;
 let restPeak=0,peak=0,out=0;
 for(let i=0;i<132;i++){fightStep(dt,i===0,0);restPeak=Math.max(restPeak,G.load);}
 const restTravel=G.distance-14,restEnergy=G.energy;
 G.surgeTime=1.15;
 for(let i=0;i<138&&G.state==='fight';i++){
  if(handling==='unlock'&&i===12)toggleReelLock();
  fightStep(dt,false,0);peak=Math.max(peak,G.load);out=Math.max(out,G.outSpeed);
 }
 return {reel,weight,handling,restTravel,restPeak,restEnergy,peak,out,state:G.state,reason:G.state==='idle'?logs[0]:''};
}`);
check('locking the middle reel gains line above full drag with mechanical reserve', `(()=>{
 const open=compareLock(1,2.5,'open'),locked=compareLock(1,2.5,'locked');
 return open.restTravel>.2&&locked.restTravel<-.12&&locked.restPeak>4.5&&locked.restPeak<6
  &&locked.restEnergy<open.restEnergy&&locked.out===0&&locked.state==='fight';
})()`);
check('the top reel can overload on a surge and timely unlocking resumes payout', `(()=>{
 const locked=compareLock(2,4.3,'locked'),unlocked=compareLock(2,4.3,'unlock');
 return locked.restPeak>6.5&&locked.restPeak<9&&locked.peak>9&&locked.state==='idle'&&locked.reason.includes('卷线器机构')
  &&unlocked.restTravel===locked.restTravel&&unlocked.state==='fight'&&unlocked.peak<9&&unlocked.out>0;
})()`);
check('hand rod minimum bait depth survives save and is applied to a real cast', `(()=>{
 S=defaults();S.mode='float';G.practice=null;slot=0;parked.fill(null);started=true;modalType='';idle();
 $('depth').oninput({target:{value:'0.3'}});
 $('depth').onchange();
 S=clean(JSON.parse(localStorage.getItem(KEY)));cast();
 return S.depth===.3&&baitDepth(G.castNote)===.3&&G.playtest.baitDepthM===.3;
})()`);
check('water entry plays the recorded cue once for active and racked casts', `(()=>{
 S=defaults();G.practice=null;slot=0;parked.fill(null);started=true;modalType='';idle();
 const cue=$('castSplash');let plays=0;
 cue.play=()=>{plays++;return Promise.resolve();};
 try{
  cast();update(.7);if(plays)return false;
  update(.1);if(plays!==1||cue.currentTime!==0)return false;
  idle();cast();switchRod(1);tickRack(.8);tickRack(.2);
  if(plays!==2||parked[0].game.state!=='wait')return false;
  cast();document.hidden=true;advanceFishSignal(.8);
  return plays===2&&G.state==='wait';
 }finally{document.hidden=false;delete cue.play;}
})()`);
check('local playtest export joins racked true bite, landed fish and empty recollection by cast', `(()=>{
 S=defaults();S.water=1;S.spot=1;S.hook=1;S.bait='larva';S.mode='bottom';G.practice=null;
 started=true;modalType='';slot=0;parked.fill(null);idle();chooseLandingPreset(1);
 cast();const first=G.playtest.id,expected=playtestNumber(G.pattern.takeAt);update(.8);
 switchRod(1);chooseLandingPreset(0);cast();const second=G.playtest.id;update(.8);G.waitLeft=20;
 tickRack(140);advanceFishSignal(3);idle('提前收竿测试');switchRod(0);
 if(G.state!=='bite'||!G.fish)return false;
 strike();land();settle('sell');
 const [landed,recalled]=[first,second].map(id=>savedPlaytestRows().find(row=>row.id===id));
 if(landed.status!=='landed'||landed.firstBite.waitSeconds!==expected||landed.biteCount!==1||landed.rod!==1||
  landed.fish.weightKg!==landed.firstBite.weightKg||landed.hook!==10||landed.bait!=='红虫'||landed.habitat!=='桥墩岩边'||
  recalled.rod!==2||recalled.status!=='recalled'||recalled.waitSeconds!==3||recalled.firstBite)return false;
 let exported;
 const download=downloadJson;
 try{downloadJson=(name,data)=>{exported={name,data};};exportPlaytest();}
 finally{downloadJson=download;}
 return exported.name==='静水远行-试玩记录'&&exported.data.schema===1&&exported.data.casts.filter(row=>row.id===first).length===1;
})()`);
check('float playtest keeps missed windows without ending the cast, then records a late strike', `(()=>{
 S=defaults();S.mode='float';G.practice=null;slot=0;parked.fill(null);started=true;modalType='';idle();
 cast();update(.8);G.waitLeft=0;advanceFishSignal(.01);
 G.floatProbesLeft=0;G.timer=1;advanceFishSignal(1);G.floatWindowsLeft=2;
 const id=G.playtest.id;advanceFishSignal(floatWindow(G));
 let row=savedPlaytestRows().find(row=>row.id===id);
 if(G.state!=='wait'||row.status!=='waiting'||row.biteCount!==1||row.missedWindows!==1||row.firstBite.waitSeconds!==1.01)return false;
 advanceFishSignal(2.5);G.timer=.05;
 beginFloatStrike('Space');update(.1);update(.1);
 row=savedPlaytestRows().find(row=>row.id===id);
 return G.state==='idle'&&row.status==='late_strike'&&row.biteCount===2&&row.lastBite.waitSeconds>row.firstBite.waitSeconds;
})()`);
check('the catfish route fits a 10 hook and voluntary waiting only runs with every rod out', `(()=>{
 S=defaults();S.water=1;S.spot=0;S.time=12*60;S.targetFish='catfish';S.gear.reel=1;
 slot=0;parked.fill(null);started=true;modalType='';G.practice=null;idle();book();
 const money=S.money;departForFish('catfish');
 if(S.spot!==2||S.hook!==1||S.bait!=='worm'||rig().dragMax!==4||spotContext().hab!=='hole'||S.money!==money)return false;
 cast();update(.8);switchRod(1);book();const before=S.time;
 if(!$('content').innerHTML.includes('data-target-wait="catfish" disabled'))return false;
 clickButton({targetWait:'catfish'});
 if(S.time!==before||parked[0].game.state!=='wait')return false;
 closeModal();switchRod(0);idle();book();clickButton({targetWait:'catfish'});
 if(S.time!==20*60||S.money!==money||$('content').innerHTML.includes('data-target-wait="catfish"'))return false;
 S=clean(JSON.parse(localStorage.getItem(KEY)));closeModal();
 return S.time===20*60&&S.targetFish==='catfish'&&S.gear.reel===1;
})()`);
check('highland presets match the bottom and the deeper night route has more target opportunity', `(()=>{
 S=defaults();S.water=2;S.mode='bottom';S.hook=1;S.bait='worm';S.time=22*60;S.book.roach={count:3,best:.22};
 slot=0;parked.fill(null);started=true;modalType='';G.practice=null;idle();
 for(const [spot,landings] of mountainLandings.entries()){
  if(S.spot!==spot)changeSpot(spot);
  for(const [index,preset] of landings.entries()){
   chooseLandingPreset(index);
   if(spotContext().hab!==preset.hab||S.hook!==1||S.bait!=='worm'||$('landingPresets').hidden)return false;
  }
 }
 const targetShare=preview=>preview.choices.find(row=>row.f.id==='burbot').w/preview.choices.reduce((sum,row)=>sum+row.w,0);
 const context=spotContext(),night=castPreview(context);
 S.time=720;const day=castPreview(context);
 S.time=22*60;chooseLandingPreset(0);const rock=castPreview(spotContext());
 return context.hab==='hole'&&night.waitHint.includes('中位数')&&night.outlook.activity>day.outlook.activity*1.55&&targetShare(night)>targetShare(rock)*1.5;
})()`);
check('highland true bite records the measured wait without adding to the river notebook', `(()=>{
 S=defaults();S.water=2;S.spot=2;S.mode='bottom';S.targetFish='burbot';G.practice=null;
 started=true;modalType='';slot=0;parked.fill(null);idle();book();clickButton({targetWait:'burbot'});
 if(S.time!==21*60)return false;
 departForFish('burbot');cast();const expected=G.pattern.takeAt;update(.8);advanceFishSignal(140);
 if(G.state!=='bite'||Math.abs(G.fish.note.waitSeconds-expected)>1e-6)return false;
 strike();land();settle('sell');
 return !S.riverCatches.length&&G.state==='idle';
})()`);
check('northern continuation equips the right method and can wait across midnight for grayling', `(()=>{
 S=defaults();S.water=2;S.spot=2;S.xp=900;S.time=23*60;S.targetFish='burbot';
 S.breamOrderDone=true;S.book={perch:{count:1,best:.5,waters:[1]},catfish:{count:1,best:2,waters:[1]},burbot:{count:1,best:.8,waters:[2]}};
 slot=0;parked.fill(null);started=true;modalType='';G.practice=null;idle();book();
 if(suggestedFishTarget()!=='grayling'||!$('content').innerHTML.includes('追踪下一目标 · 欧洲茴鱼'))return false;
 clickButton({fishTarget:'grayling'});clickButton({targetDepart:'grayling'});book();
 if(S.spot!==0||S.mode!=='float'||S.depth!==1||S.bait!=='larva'||S.hook!==0||S.money!==150||
  spotContext().hab!=='current'||!$('content').innerHTML.includes('等到 06:00'))return false;
 clickButton({targetWait:'grayling'});
 if(S.time!==1800||!fishActiveAt(FISH.find(f=>f.id==='grayling'))||floatStyle('grayling')!=='drift')return false;
 if(!fishActiveAt(FISH.find(f=>f.id==='zander')))return false;
 clickButton({fishTarget:'zander'});
 if(!$('content').innerHTML.includes('等到 18:00'))return false;
 clickButton({targetWait:'zander'});clickButton({targetDepart:'zander'});
 return S.time===2520&&S.water===2&&S.spot===1&&S.mode==='bottom'&&S.hook===1&&S.bait==='worm'&&spotContext().hab==='rock';
})()`);
check('northern collection uses proven local weight and completion survives release and reload', `(()=>{
 S=defaults();S.water=2;S.spot=1;S.targetFish='zander';
 S.book={burbot:{count:1,best:1},grayling:{count:1,best:.35},zander:{count:4,best:1.8,waters:[1,2]}};
 S.keep=[{id:'older-north',species:'zander',weight:.8,water:2}];
 S=clean(S);G.practice=null;slot=0;parked.fill(null);started=true;modalType='';idle();book();
 if(!targetComplete('zander')||S.book.zander.bestByWater[2]!==.8||!$('content').innerHTML.includes('北境三鱼达标 · 2 / 3'))return false;
 closeModal();G.fish={id:'new-north',species:'zander',weight:1,water:2,value:80};G.state='fight';land();
 if(!$('content').innerHTML.includes('北境三鱼达标 3 / 3'))return false;
 settle('release');S=clean(JSON.parse(localStorage.getItem(KEY)));book();
 return S.book.zander.best===1.8&&S.book.zander.bestByWater[2]===1&&$('content').innerHTML.includes('北境三鱼达标 · 3 / 3');
})()`);
// The only state shared between these pages is serialized localStorage.
for(const id of ['bream','perch','catfish','burbot','grayling','zander']){
 const store={},first=newPage(store);
 const signature=`JSON.stringify({aim:G.target,...spotContext(),preview:castPreview(spotContext())})`;
 const expected=first(`start();S.money=900;S.xp=900;S.time=1320;book();
  clickButton({fishTarget:'${id}'});clickButton({targetDepart:'${id}'});save();${signature}`);
 const second=newPage(store);
 assert.deepEqual(JSON.parse(second(`start();pressAction(1);releaseAction(1);
  JSON.stringify({aim:G.playtest.target,depth:G.castNote.depth,hab:G.castNote.hab,distance:G.castLength,preview:G.castNote.preview})`)),JSON.parse(expected));
 console.log('PASS fresh page cast matches prepared aim, distance, depth, habitat and forecast',id);count++;
}
{
 const store={},first=newPage(store);
 first("start();S.xp=900;S.time=1320;book();selectFishTarget('catfish');departForFish('catfish')");
 const raw=JSON.parse(store.mg_stillwater_v1);
 const reload=s=>newPage({mg_stillwater_v1:JSON.stringify(s)})('start();cast();JSON.stringify([G.target,G.castLength,G.castNote.hab,S.money])');
 delete raw.aim;
 assert.equal(reload(raw),'[{"x":0.59,"y":0.49},35,"hole",90]');
 assert.equal(reload({...raw,aim:{x:null,y:8},hook:0}),'[{"x":0.56,"y":0.58},28.7,"current",90]');
 first('aimAt({x:.31,y:.63},65)');
 assert.equal(newPage(store)('start();cast();JSON.stringify(G.target)'),'{"x":0.31,"y":0.63}');
 console.log('PASS legacy preset inference, safe fallback and custom aim precedence');count++;
}
check('locked stretch beyond 120 m with 119 m paid out does not empty the spool',`(()=>{
 setupFight('bottom',3);G.fish.species='bream';S.gear.reel=1;S.locked=true;
 G.gentle=true;G.hold=false;G.distance=120.25;G.lineOut=119;
 fightStep(.05,false,0);
 return G.state==='fight'&&G.lineOut===119&&G.outSpeed===0&&G.distance>120&&G.load>4&&G.load<6;
})()`);
check('last turn caps payout, carries elastic load above drag and records a distinct loss',`(()=>{
 setupFight('bottom',3);G.fish.species='bream';S.gear.reel=1;S.drag=20;G.gentle=true;
 G.hold=false;G.distance=120.25;G.lineOut=119.99;G.waitElapsed=1;
 beginPlaytestCast(spotContext(),castPreview(spotContext()));const row=G.playtest;
 fightStep(.05,false,0);
 return G.state==='idle'&&G.lineOut===120&&Math.abs(G.outSpeed-.2)<1e-8&&G.load>.8&&
  row.status==='lost'&&row.endLineOutM===120&&row.endDistanceM>120&&row.endOutSpeedMps===.2&&row.endLoadKgf===1.17&&row.reason.includes('线杯被拉空')&&row.reason.includes('120 m');
})()`);
check('full slack spool allows retrieval without a false failure',`(()=>{
 setupFight('bottom',1);G.lineOut=120;G.distance=119;G.hold=true;fightStep(.05,false,0);
 return G.state==='fight'&&G.lineOut<120&&G.reelSpeed>0&&G.outSpeed===0;
})()`);
check('slot settings persist, base, local and remote presets and travel release the lock',`(()=>{
 S=defaults();S.xp=900;S.money=900;slot=0;parked.fill(null);modalType='';idle();
 toggleReelLock();switchRod(1);adjustDrag(60);switchRod(0);
 if(!S.locked||S.drag!==95)return false;
 base();depart('bottom');if(S.locked)return false;
 toggleReelLock();book();selectFishTarget('bream');departForFish('bream');if(S.locked)return false;
 toggleReelLock();book();selectFishTarget('catfish');departForFish('catfish');if(S.locked)return false;
 toggleReelLock();travel();doTravel(2);closeModal();if(S.locked)return false;
 switchRod(1);return S.drag===60&&!S.locked&&S.water===2;
})()`);
check('drag events stay with the cast and survive loss, with both clocks and the effective setting',`(()=>{
 S=defaults();slot=0;parked.fill(null);modalType='';idle();cast();update(.8);advanceFishSignal(130);strike();
 const row=G.playtest;adjustDrag(65);adjustDrag(65);fightStep(.1);toggleReelLock();adjustDrag(50);
 fightStep(.05);toggleReelLock();switchRod(1);adjustDrag(35);switchRod(0);idle('结束测试');
 const saved=savedPlaytestRows().find(r=>r.id===row.id),events=saved.dragEvents;
 return saved.status==='lost'&&saved.lockedDuringFight&&!saved.drag.locked&&saved.drag.setting===95&&
  events.map(e=>e.action).join()==='adjust,lock,unlock'&&events.every(e=>e.phase==='fight'&&e.setting===65)&&
  events.map(e=>e.fightSeconds).join()==='0.02,0.12,0.17'&&events[1].locked&&events[1].limitKgf===null&&events[2].limitKgf===1.3;
})()`);
check('travel counts accessible species only, retaining old lure records in the book',`(()=>{
 S=defaults();S.book.pike={count:1,best:1};S.baitStock.larva=0;travel();
 const counts=$('content').innerHTML.match(/\\d+ 种鱼/g);book();
 return counts.join()==='6 种鱼,7 种鱼,5 种鱼'&&$('content').innerHTML.includes('白斑狗鱼');
})()`);
check('deep lake order keeps its cast-time fish mix when bream activity changes at 08:00',`(()=>{
 S=defaults();S.time=479;slot=0;parked.fill(null);modalType='';idle();base();depart('bottom');cast();
 const preview=G.castNote.preview;update(.8);
 const bream=choices=>choices.find(c=>c.f.id==='bream').w;
 const valid=G.biteChoices===preview.choices&&S.time>=480&&bream(pool())<bream(G.biteChoices);
 idle();return valid;
})()`);
check('order shortcut respects XP, fare, bait and one-time costs',`(()=>{
 S=defaults();S.xp=72;S.keep=[{id:'order',species:'bream',weight:.5,water:0,value:11}];modalType='';idle();
 base();clickButton({market:'deliver'});clickButton({baseUpgrade:''});clickButton({baseUpgrade:''});
 if(S.gear.reel!==1||S.money!==91||!$('content').innerHTML.includes('还差 28 XP'))return false;
 clickButton({riverTrip:''});if(S.water)return false;
 S.xp=100;S.baitStock.larva=0;clickButton({riverTrip:''});if(S.water)return false;
 S.baitStock.larva=2;S.money=59;clickButton({riverTrip:''});if(S.water)return false;
 S.money=60;base();clickButton({riverTrip:''});clickButton({riverTrip:''});
 return S.money===0&&S.targetFish==='perch'&&S.water===1&&S.spot===1&&S.baitStock.larva===2&&spotContext().hab==='rock';
})()`);
check('all three northern firsts below threshold remain distinct from local qualification after release',`(()=>{
 S=defaults();S.water=2;modalType='';idle();
 const catchAt=(id,weight)=>{
  S.targetFish=id;G.fish={id:id+weight,species:id,weight,water:2,value:10};G.state='fight';land();
  const msg=$('content').innerHTML;settle('release');S=clean(JSON.parse(localStorage.getItem(KEY)));return msg;
 };
 for(const [id,kg] of [['burbot',1],['grayling',.35],['zander',1]]){
  if(!catchAt(id,kg-.001).includes('本条未达')||!targetStatus(id).includes('已首获 · 达标需'))return false;
 }
 if(suggestedFishTarget()!=='burbot'||!northernCollectionPanel().includes('0 / 3'))return false;
 for(const [id,kg] of [['burbot',1],['grayling',.35],['zander',1]]){
  if(!catchAt(id,kg).includes('本条渔获已达标')||!targetStatus(id).includes('◆ 已达标'))return false;
 }
 return catchAt('zander',.999).includes('原达标纪录保留')&&northernCollectionPanel().includes('3 / 3');
})()`);
check('parked tip moves twice then settles, ringing stays distinct, bank change closes both records',`(()=>{
 S=defaults();slot=0;parked.fill(null);modalType='';idle();cast();update(.8);G.waitLeft=.01;
 G.pattern={probes:[{strength:7,taps:2,period:.28,duration:.56,gap:.74}]};
 const row=G.playtest;switchRod(1);cast();const other=G.playtest;tickRack(.01);
 const g=parked[0].game,frames=[];
 for(let i=0;i<78;i++){
  const tip=rodCurve(.32*W,H,.31*W,.56*H,g.target.x*W,waterY(g.distance),g,'bottom')[18];
  frames.push(tip.y);tickRack(1/60);
 }
 tickRack(.02);
 const range=a=>Math.max(...a)-Math.min(...a);
 if(g.state!=='bite'||range(frames.slice(0,17))<1||range(frames.slice(17,34))<1||range(frames.slice(36))>.1)return false;
 tickRack(.24);if(tipSignal(g,'bottom')<13)return false;
 changeSpot(1);
 return !rackBusy()&&G.state==='idle'&&row.status==='recalled'&&other.status==='recalled';
})()`);
check('GM changes clock, normalizes midnight, validates input and freezes time independently of casting',`(()=>{
 S=defaults();slot=0;parked.fill(null);started=true;modalType='';idle();
 gmPanel();clickButton({gmMinute:'1260'});if(modalType||S.time!==1260)return false;
 gmPanel();$('gmTime').value='24:05';clickButton({gmApply:''});if(!modalType||S.time!==1260)return false;
 $('gmTime').value='23:55';clickButton({gmApply:''});gmPanel();clickButton({gmShift:'15'});
 if(clockText(S.time)!=='00:10'||S.time!==1450)return false;
 gmPanel();clickButton({gmFreeze:''});cast();update(.8);
 const first=G.playtest,left=G.waitLeft,note=G.castNote;
 if(!first.clockFrozen||S.time!==1450||G.state!=='wait')return false;
 switchRod(1);gmPanel();clickButton({gmMinute:'360'});tickRack(.1);switchRod(0);
 if(S.time!==1800||G.castNote!==note||first.castMinute!==10||Math.abs(G.waitLeft-left+.1)>1e-6)return false;
 advanceFishSignal(150);if(G.state!=='bite'||S.time!==1800)return false;
 gmPanel();clickButton({gmFreeze:''});idle();update(1);
 return S.time===1801.8&&clean(JSON.parse(localStorage.getItem(KEY))).time===1800&&!clockFrozen;
})()`);
check('bottom signals include direct takes, isolated light contacts, quiet gaps and return visits',`(()=>{
 const bins=[0,0,0,0,0];let pauses=0,doubles=0;
 for(let i=0;i<1000;i++){
  const {firstDelay,probes,takeAt}=bottomPattern(40,i/1000,false);
  bins[probes.length]++;
  if(firstDelay<1.55||Math.abs(firstDelay+probes.reduce((t,p)=>t+p.duration+p.gap,0)-takeAt)>1e-8)return false;
  if(probes.some(p=>p.gap>=7))pauses++;
  doubles+=probes.filter(p=>p.taps===2).length;
 }
 console.log('bottom patterns',JSON.stringify({bins,pauses,doubles}));
 return bins[0]>30&&bins[1]>100&&bins[2]>100&&bins[3]>50&&pauses>160&&doubles>100;
})()`);
check('one quiet return keeps its bait, records only observed probes and rings persistently on the real take',`(()=>{
 S=defaults();S.mode='bottom';S.bait='larva';modalType='';slot=0;parked.fill(null);idle();cast();update(.8);
 G.pattern={probes:[{period:.4,taps:1,strength:4,duration:.4,gap:12},{period:.3,taps:2,strength:8,duration:.6,gap:1}]};
 const id=G.playtest.id,signals=[],bell=rodBell;
 rodBell=(rod,strength)=>signals.push([rod,strength]);
 try{
  G.waitLeft=2;advanceFishSignal(2.2);
  if(G.state!=='nibble'||G.playtest.probes.length!==1||G.playtest.firstBite||G.fish)return false;
  advanceFishSignal(2);if(G.state!=='wait'||G.fish||signals.length!==1||tipSignal(G,'bottom')!==0)return false;
  switchRod(1);tickRack(10.3);switchRod(0);
  if(G.state!=='nibble'||G.playtest.probes.length!==2||G.playtest.biteCount)return false;
  for(let i=0;i<37;i++)advanceFishSignal(.05);
  if(G.state!=='bite'||S.baitStock.larva!==9||signals.length<4||signals[0][1]>=signals[1][1])return false;
  const fish=G.fish;advanceFishSignal(90);if(G.fish!==fish)return false;
  idle('收竿');
  const saved=savedPlaytestRows().find(r=>r.id===id);
  return saved.firstBite.waitSeconds===16&&saved.biteCount===1&&saved.probes.map(p=>p.at).join()==='2,14.4';
 }finally{rodBell=bell;}
})()`);
check('a multi-probe cast reaches exactly the same true take in a background step and in small frames',`(()=>{
 const replay=dt=>{
  S=defaults();S.water=1;S.mode='bottom';S.time=480;S.book.roach={count:5,best:.3};
  slot=0;parked.fill(null);modalType='';idle();cast();G.pattern=bottomPattern(60,.789,false);
  G.waitLeft=G.pattern.firstDelay;
  switchRod(1);const g=parked[0].game;
  for(let i=0;i<5000&&g.state!=='bite';i++)tickRack(dt,dt>1);
  return JSON.stringify([g.state,g.playtest.probes,g.playtest.firstBite?.waitSeconds]);
 };
 const background=replay(160),fine=replay(.017);switchRod(0);idle();
 return background===fine&&JSON.parse(fine)[1].length>=2&&JSON.parse(fine)[2]===61.3;
})()`);
check('large tackle upgrades retain 120 m for existing casts and use 180/300 m on new casts and reload',`(()=>{
 S=defaults();S.money=20000;S.gear={rod:2,reel:2,line:2};slot=0;parked.fill(null);modalType='';idle();
 cast();shop();for(const k of ['rod','reel','line'])buyGear(k);
 if(rig().capacity!==120||rig(S.gear).capacity!==180||!$('content').innerHTML.includes('180 → 300 m'))return false;
 closeModal();idle();cast();if(G.playtest.gear.capacityM!==180)return false;
 shop();for(const k of ['rod','reel','line'])buyGear(k);
 const cash=S.money;buyGear('reel');if(S.money!==cash||rig().capacity!==180)return false;
 closeModal();idle();S=clean(JSON.parse(localStorage.getItem(KEY)));cast();
 const r=rig(),valid=r.dragMax===14&&r.capacity===300&&r.mechanism===26&&r.line===30&&G.playtest.gear.capacityM===300;
 idle();return valid;
})()`);
check('mixed gear warns about overload and each heavy rod and line raises the weakest link',`(()=>{
 S=defaults();S.gear.reel=4;idle();if($('dragRisk').hidden||recommendedDrag(rig())!==45)return false;
 adjustDrag(45);if(!$('dragRisk').hidden)return false;
 const limits=[[2,2],[3,2],[3,3],[4,3],[4,4]].map(([rod,line])=>weakestPart(rig({rod,line,reel:4}),false).limit);
 return limits.every((n,i)=>!i||n>limits[i-1]);
})()`);
check('heavy trials have matched line capacity, fish distance and safe restoration of normal progress',`(()=>{
 S=defaults();S.water=2;S.spot=1;modalType='';slot=0;parked.fill(null);idle();
 const before=JSON.stringify(S);
 for(let i=7;i<=9;i++){
  $('drills').onclick();trial(i);
  if(!G.practice||G.fish.species!=='catfish'||G.fish.weight!==8||G.castLength!==35||rig().capacity!==[120,180,300][i-7])return false;
  $('drills').onclick();if(before!==JSON.stringify(S)||G.state!=='idle')return false;
 }
 return true;
})()`);
check('big fish milestones recognize legacy records and release, reject duplicates after reload and preserve fish prices',`(()=>{
 S=clean({...defaults(),book:{carp:{count:2,best:4}}});slot=0;parked.fill(null);modalType='';idle();
 menu('big');clickButton({bigReward:'catfish5'});clickButton({bigReward:'carp4'});clickButton({bigReward:'carp4'});
 if(S.money!==550)return false;
 closeModal();S.water=1;G.state='fight';G.fish={id:'goal',species:'catfish',water:1,weight:8,value:520};land();
 if(!$('content').innerHTML.includes('大鱼挑战达成'))return false;
 settle('release');menu('big');clickButton({bigReward:'catfish8'});
 S=clean(JSON.parse(localStorage.getItem(KEY)));clickButton({bigReward:'catfish8'});clickButton({bigReward:'catfish11'});
 closeModal();return S.money===2050&&S.bigRewards.length===2&&S.keep.length===0&&canClaimBigFish(bigFishGoals[2]);
})()`);
run(`function startHeavyTest(){
 S=defaults();started=true;slot=0;parked.fill(null);modalType='drills';G.practice=null;
 trial(8,42);G.hold=true;
}`);
check('large fish recover only after a sustained lull in tension and stop recovering when loaded',`(()=>{
 startHeavyTest();G.energy=.65;G.surge=30;S.drag=5;
 for(let i=0;i<40;i++)fightStep(1/60);
 const low=G.energy;if(G.resting||low>=.65)return false;
 for(let i=0;i<80;i++)fightStep(1/60);
 const rested=G.energy;
 if(!G.resting||rested<=low||bigFishCue().label!=='体力恢复')return false;
 S.drag=95;for(let i=0;i<30;i++)fightStep(1/60);
 const pass=!G.resting&&G.energy<rested;endPractice('');return pass;
})()`);
check('a loaded counter through the warning survives a direction change but not a raised or parked rod',`(()=>{
 for(const action of ['hold','lift','rack']){
  startHeavyTest();
  for(let i=0;i<76;i++)fightStep(.05);
  if(bigFishCue().phase!=='warning'||bigFishCue().dir!==-1)return false;
  pressureKey({code:'KeyD'},true);
  for(let i=0;i<15;i++)fightStep(.05);
  if(G.setSide!==1||G.crossSpeed<=0)return false;
  if(action==='lift')G.lift=true;
  if(action==='rack')setOnRack(true);
  for(let i=0;i<12;i++)fightStep(.05);
  if(!G.surgeTime||((action==='hold')!==(G.brace>.3)))return false;
  if(action==='rack'&&(G.keySteer||bigFishCue()))return false;
  endPractice('');
 }
 return true;
})()`);
check('one stroke per recovery, reeling on the drop, no second stroke by tapping',`(()=>{
 let speeds=[];
 for(const hold of [false,true]){
  startHeavyTest();
  for(let i=0;i<142;i++)fightStep(.05);
  if(bigFishCue().phase!=='opening')return false;
  G.lift=true;for(let i=0;i<10;i++)fightStep(.05);
  if(!G.pumping||G.raisedLine<=0)return false;
  G.hold=hold;G.lift=false;fightStep(.05);speeds.push(G.reelSpeed);
  G.lift=true;fightStep(.05);if(G.pumping||!G.pumpSpent)return false;
  G.lift=false;for(let i=0;i<10;i++)fightStep(.05);
  G.lift=true;fightStep(.05);if(G.pumping)return false;
  endPractice('');
 }
 return speeds[0]===0&&speeds[1]>1;
})()`);
check('heavy fight telemetry separates actual runs, turns and timed lifts and resets for a small fish',`(()=>{
 startHeavyTest();G.playtest={};G.waitElapsed=0;
 for(let i=0;i<142;i++){if(i===76)pressureKey({code:'KeyD'},true);fightStep(.05);}
 G.lift=true;fightStep(.05);
 const c=G.playtest.control;
 if(c.runs!==1||c.bracedRuns!==1||c.timedLifts!==1||c.lifts!==1||c.pressureSeconds<=0||c.peakDistanceM<=35)return false;
 G.playtest=null;endPractice('');modalType='drills';trial(4);
 const ok=bigFishCue()===null&&!G.pumping&&!G.keySteer&&!G.setSide;
 endPractice('');return ok;
})()`);
check('tired fish coast until the bank and can recover under prolonged low tension',`(()=>{
 startHeavyTest();G.energy=.10;G.surge=4;G.distance=G.lineOut=80;G.hold=false;
 for(let i=0;i<330;i++){
  fightStep(1/60);
  if(!G.returning||windingUp()||G.surgeTime||G.bankPhase)return false;
 }
 S.drag=5;for(let i=0;i<530;i++)fightStep(1/60);
 const pass=G.energy>.22&&!G.returning;
 endPractice('');return pass;
})()`);
check('recovery gauge includes distance regained beyond the cast and clears on retry',`(()=>{
 startHeavyTest();G.distance=G.lineOut=100;fightStep(.02);
 G.distance=70;
 if(distanceProgress()<29||distanceProgress()>31)return false;
 endPractice('');startHeavyTest();
 const pass=G.farthest<36&&distanceProgress()<1;endPractice('');return pass;
})()`);
check('the bank burst gets one full warning and consumes reserve without rearming',`(()=>{
 for(const hz of [20,60,120]){
  startHeavyTest();G.energy=.1;G.distance=G.lineOut=18;G.surge=4;
  let warning=0,saw=false;
  for(let i=0;i<10*hz&&G.bankPhase!=='spent';i++){
   fightStep(1/hz);
   if(G.bankPhase==='turn'&&windingUp())warning++;
   if(G.bankPhase==='burst')saw=true;
  }
  const c=G.practice.control;
  if(!saw||warning/hz<1.33||c.runs!==1||c.bankSlipM<.1||G.burstReserve>.65)return false;
  G.hold=false;
  for(let i=0;i<4*hz;i++){G.distance=G.lineOut=14;fightStep(1/hz);}
  if(G.bankPhase!=='spent'||c.runs!==1)return false;
  endPractice('');
 }
 return true;
})()`);
check('surface mode suppresses instructions, keeps safety warnings and restores the same trial',`(()=>{
 S=defaults();started=true;slot=0;parked.fill(null);idle();const before=JSON.stringify(S);
 $('drills').onclick();trial(12);G.hold=true;toggleFightHints();
 for(let i=0;i<125;i++)fightStep(1/60);
 renderHUD();
 if(!windingUp()||$('fishMove').textContent||$('message').textContent)return false;
 S.locked=true;renderHUD();
 if(!$('message').textContent.includes('解锁'))return false;
 S.locked=false;toggleFightHints();
 for(let i=0;i<600&&G.state==='fight';i++)fightStep(1/60);
 if(modalType!=='drills'||!$('content').innerHTML.includes('近岸一冲')||before!==JSON.stringify(S))return false;
 clickButton({trial:'12'});
 const pass=G.state==='fight'&&!G.bankPhase&&G.practice.control.runs===0;
 endPractice('');return pass;
})()`);
if(process.argv.includes('--lock-trace')){
 const cases=run(`[[1,2.5],[2,4.3]].flatMap(([reel,weight])=>['open','locked','unlock'].map(handling=>compareLock(reel,weight,handling)))`);
 for(const result of cases)console.log('lock',JSON.stringify(result,(_key,value)=>typeof value==='number'?Number(value.toFixed(3)):value));
}
if(process.argv.includes('--fish-trace')){
 const rows=run(`(()=>{
  const rows=[];
  for(const [tier,weight] of [[0,2],[1,2],[0,1]]){
   setupFight('bottom',weight);G.fish.species='bream';G.target={x:.6,y:.6};
   G.distance=G.lineOut=G.castLength=14;G.timer=0;G.steer=0;G.turnSign=1;
   G.gentle=true;G.practice=null;S.gear.reel=tier;S.drag=95;G.surge=100;
   for(let i=0;i<=600&&G.state==='fight';i++){
    const t=i/60;
    const heading=t<3?0:t<6?Math.PI/2:t<6.85?2.08:0;
    G.surgeTime=t<3?1:0;
    fightStep(1/60,i===0,heading);
    if(i%6===0)rows.push([tier,t,G.swimForce,G.load,G.distance,G.energy,weight,G.swimHeading,G.swimAlong,G.side*2.8,G.reelSpeed,G.outSpeed,G.outSpeed-G.reelSpeed,G.looseLine]);
   }
  }
  return rows;
 })()`);
 console.log('TRACE '+JSON.stringify(rows));
}
console.log(count+' checks passed.');

if(process.argv.includes('--pace'))for(const rods of [2,3]){
const result=run(`(()=>{
 let seed=79181;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 slot=0;parked.fill(null);modalType='';started=true;S=defaults();S.time=420;G.target={x:.35,y:.6};idle();
 let caught=0,handling=0;const seconds=7200,dt=.1;
 for(let i=0;i<seconds/dt;i++){
   S.time=420;S.baitStock.worm=999;
   if(handling>0){handling-=dt;continue;}
   if(G.state==='result'){caught++;settle('sell');handling=2;continue;}
   if(G.state==='idle'){S.mode='bottom';cast();}
   if(G.state==='bite')strike();
   if(G.state==='fight')G.hold=true;
   tickRack(dt);update(dt);
   if(G.state==='wait'||G.state==='nibble'){
    let next=parked.findIndex((e,j)=>j<${rods}&&j!==slot&&e?.game.state==='bite');
    if(next<0)next=Array.from({length:${rods}},(_,j)=>j).find(j=>j!==slot&&(!parked[j]||parked[j].game.state==='idle'));
    if(next>=0)switchRod(next);
   }
 }
 return {caught,secondsPerFish:seconds/caught};
})()`);console.log('pace',rods,result);}

if(process.argv.includes('--bay'))for(const [hab,x,power,hook,bait] of [
 ['grass',.34,26,0,'worm'],['grass',.34,26,1,'worm'],['grass',.34,26,0,'bread'],
 ['silt',.58,36,0,'worm'],['silt',.58,36,1,'worm'],
 ['hole',.62,85,0,'worm'],['hole',.62,85,1,'worm'],['hole',.62,85,1,'larva']
]){
 const result=run(`(()=>{
  let seed=14239;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  S=defaults();S.book.roach={count:3,best:.2};S.hook=${hook};S.power=${power};S.bait='${bait}';S.baitStock[S.bait]=999;
  slot=0;parked.fill(null);G.practice=null;G.target={x:${x},y:.49};modalType='';started=true;idle();
  let caught=0,bream=0,weight=0,wait=0,bites=0,castAt=0,handling=0;
  for(let i=0;i<72000;i++){
   if(handling>0){handling--;continue;}
   S.time=420;
   if(G.state==='result'){const c=S.pending;caught++;bream+=Number(c.species==='bream');weight+=c.weight;settle('sell');handling=20;continue;}
   if(G.state==='idle'){cast();castAt=i;}
   if(G.state==='bite'){bites++;wait+=(i-castAt)*.1;strike();}
   if(G.state==='fight')G.hold=true;
   update(.1);
  }
  return {hab:spotContext(castDistance()).hab,biteSeconds:+(wait/bites).toFixed(1),per10min:+(caught/12).toFixed(1),breamPct:Math.round(100*bream/caught),meanKg:+(weight/caught).toFixed(3)};
 })()`);assert.equal(result.hab,hab);console.log('bay',hab,[16,10][hook],bait,JSON.stringify(result));
}

if(process.argv.includes('--river'))for(const [name,spot,x,y,power,bait] of [
 ['bridge-rock',1,.66,.60,40,'larva'],['bridge-rock',1,.66,.60,40,'worm'],
 ['bridge-left',1,.40,.60,40,'larva'],['bridge-far',1,.66,.47,69,'larva'],
 ['slow-bank',0,.35,.62,30,'larva'],['slow-bank',0,.35,.62,30,'worm'],
 ['junction',2,.59,.49,65,'worm']
]){
 const result=run(`(()=>{
  const random=Math.random;let seed=41503;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{
   S=defaults();S.water=1;S.spot=${spot};S.time=480;S.hook=1;S.power=${power};S.bait='${bait}';S.baitStock[S.bait]=999;S.gear.reel=1;
   S.book.roach={count:3,best:.2};
   slot=0;parked.fill(null);G.practice=null;G.target={x:${x},y:${y}};modalType='';started=true;idle();
   let caught=0,perch=0,bites=0,wait=0,castAt=0,handling=0;
   const species={};
   for(let i=0;i<72000;i++){
    if(handling>0){handling--;continue;}
    S.time=480;
    if(G.state==='result'){
     const id=S.pending.species;caught++;perch+=Number(id==='perch');species[id]=(species[id]||0)+1;
     settle('sell');handling=20;continue;
    }
    if(G.state==='idle'){cast();castAt=i;}
    if(G.state==='bite'){bites++;wait+=G.fish.note?.waitSeconds??((i-castAt)*.1-.8);strike();}
    if(G.state==='fight')G.hold=true;
    update(.1);
   }
   return {hab:spotContext(castDistance()).hab,avgWaitSeconds:+(wait/bites).toFixed(1),
    bites,landed:caught,landedPer10min:+(caught/12).toFixed(1),perchPer10min:+(perch/12).toFixed(1),
    perchPct:Math.round(100*perch/caught),species};
  }finally{Math.random=random;}
 })()`);
 console.log('river',name,bait,JSON.stringify(result));
}


run(`function replayLateRoute(id,minute,reel,hook=null,preset=null,limitSeconds=120){
 const random=Math.random;
 try{
  S=defaults();S.xp=900;S.money=1000;S.time=minute;S.targetFish=id;
  S.baitStock.larva=240;S.gear={rod:0,reel,line:0};S.breamOrderDone=true;S.book.roach={count:3,best:.22};
  slot=0;parked.fill(null);started=true;modalType='';G.practice=null;idle();
  book();departForFish(id);if(hook!==null)S.hook=hook;
  if(preset!==null)chooseLandingPreset(preset);
  const casts=240,stats={targets:0,targetLanded:0,qualified:0,wait:0,fight:0,cutoffs:0,losses:{}},waits=[];
  for(let i=0;i<casts;i++){
   let seed=(19137^Math.imul(i+1,2654435761))>>>0;
   Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   S.time=minute;cast();update(.8);
   if(S.mode==='float'){
    for(let n=0;n<3000&&G.state!=='bite';n++)advanceFishSignal(.05);
   }else advanceFishSignal(130);
   if(G.state!=='bite')throw Error('Late route did not reach a bite');
   const target=G.fish.species===id;
   stats.wait+=G.waitElapsed;waits.push(G.waitElapsed);stats.targets+=Number(target);
   if(S.mode==='float'){
    pressAction('Space');advanceFishSignal(.2);stats.fight+=.2;
    if(G.state!=='fight')throw Error('Hand rod missed the 0.2 s strike');
   }else{strike();G.hold=true;}
   let steps=0;
   for(;steps<limitSeconds*30&&G.state==='fight';steps++)fightStep(1/30);
   stats.fight+=steps/30;
   if(G.state==='result'){
    stats.targetLanded+=Number(target);
    if(target&&G.fish.weight>=FISH.find(f=>f.id===id).qualified)stats.qualified++;
    settle('sell');
   }else{
    if(target&&G.state==='fight')stats.cutoffs++;
    else if(target){const why=logs[0];stats.losses[why]=(stats.losses[why]||0)+1;}
    if(G.state==='fight')idle('回放到时');
   }
  }
  const round=n=>+n.toFixed(1),elapsed=stats.wait+stats.fight+2.8*casts;
  waits.sort((a,b)=>a-b);
  return {id,minute,limitSeconds,reel:S.mode==='float'?null:rig().dragMax,dragPercent:S.mode==='float'?null:S.drag,hook:hookNumbers[S.hook],habitat:spotContext().hab,distance:castDistance(),casts,
   avgWait:round(stats.wait/casts),medianWait:round((waits[casts/2-1]+waits[casts/2])/2),targetBites:stats.targets,targetLanded:stats.targetLanded,qualified:stats.qualified,
   targetCutoffs:stats.cutoffs,targetLandPct:round(100*stats.targetLanded/stats.targets),
   secondsPerTarget:stats.targetLanded?round(elapsed/stats.targetLanded):null,losses:stats.losses};
 }finally{Math.random=random;}
}`);
if(process.argv.includes('--late-routes')){
 for(const [id,minute,reel,hook=null,preset=null] of [
  ['catfish',720,1],['catfish',1320,0],['catfish',1320,1],['catfish',1320,1,2],['catfish',1320,2,2],
  ['burbot',720,1],['burbot',1320,0],['burbot',1320,1],['burbot',1320,1,null,0],
  ['grayling',360,1],['zander',1080,1],
 ]){
  const row=run('replayLateRoute('+JSON.stringify([id,minute,reel,hook,preset]).slice(1,-1)+')');
  console.log('late-route',JSON.stringify(row));
 }
 console.log('extended',JSON.stringify(run("replayLateRoute('catfish',1320,0,null,null,300)")));
}

// End-to-end play policy. No grants, forced species, weight overrides or clock rewrites.
if(process.argv.includes('--journey')){
 const progress=newPage();
 const trip=progress(`(()=>{
  let seed=42;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const stages=[],record=stage=>stages.push({stage,casts:S.casts,xp:S.xp,money:S.money,water:S.water});
  function fish(){
   if(S.casts>=120)throw Error('Journey exceeded 120 casts at '+S.targetFish);
   if(S.bait==='larva'&&!S.baitStock.larva){
    menu('shop');clickButton({shopTab:'bait'});clickButton({buyBait:'larva'});closeModal();
   }
   pressAction('Space');releaseAction('Space');
   for(let i=0;i<3000&&G.state!=='bite';i++)update(.05);
   if(G.state!=='bite')throw Error('No bite at '+S.targetFish);
   pressAction('Space');
   for(let i=0;i<6000&&G.state!=='idle'&&G.state!=='result';i++)update(.05);
   releaseAction('Space');
   if(G.state==='idle')return;
   if(!S.pending)throw Error('Unresolved fish at '+S.targetFish);
   const choice=qualifiesForOrder(S.pending)||caughtSoFar()===1?'keep':
    S.water===2&&northernFish.includes(S.pending.species)?'release':'sell';
   clickButton({settle:choice});
  }
  function prepare(id){
   book();clickButton({fishTarget:id});clickButton({targetDepart:id});
   if(modalType)throw Error('Cannot depart for '+id+' '+outingNeeds(fishTargets[id]));
  }
  function timedCast(id){
   book();clickButton({targetWait:id});closeModal();fish();
  }
  start();while(!caughtSoFar())fish();record('float');
  base();market('sell');
  if(!orderFish()){
   clickButton({outing:'bottom'});
   while(!orderFish())fish();
   base();
  }
  clickButton({market:'deliver'});record('order');clickButton({baseUpgrade:''});
  if(S.gear.reel!==1)throw Error('Upgrade missing');
  if(travelNeeds(WATERS[1]).length){
   clickButton({outing:'float'});
   while(travelNeeds(WATERS[1]).length)fish();
   base();
  }
  clickButton({riverTrip:''});if(S.water!==1)throw Error('Cannot travel');
  while(!targetComplete('perch'))fish();record('perch');
  prepare('catfish');while(!targetComplete('catfish'))timedCast('catfish');record('catfish');
  while(travelNeeds(WATERS[2]).length)timedCast('catfish');record('Lv4');
  for(const id of northernFish){
   prepare(id);
   while(!targetComplete(id))timedCast(id);record(id);
   while(!targetStatus(id).includes('已达标'))timedCast(id);
   record(id+' qualified');
  }
  return {stages,records:northernCollectionEntries().map(e=>[e.fish.id,e.best]),complete:northernCollectionPanel().includes('3 / 3')};
 })()`);
 assert.ok(trip.complete);console.log('journey',JSON.stringify(trip));
}

if(process.argv.includes('--heavy')){
 const results=run(`(()=>{
  const original=Math.random,rows=[];
  try{
   for(const weight of [5,8,11,14])for(const tier of [2,3,4]){
    const times=[],losses={};let peak=0,cutoffs=0;
    for(let i=0;i<24;i++){
     let seed=(i+1)*17891;
     Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     setupFight('bottom',weight);S.gear={rod:tier,line:tier,reel:tier};S.water=1;S.spot=2;S.hook=2;S.drag=95;
     G.target={x:.59,y:.49};G.fish.species='catfish';G.fish.water=1;G.gentle=false;
     G.distance=G.lineOut=G.castLength=35;G.state='bite';strike();G.hold=true;
     for(let j=0;j<5400&&G.state==='fight';j++){
      fightStep(1/30);peak=Math.max(peak,G.lineOut);
     }
     if(G.state==='result'){times.push(G.timer);settle('sell');}
     else if(G.state==='fight'){cutoffs++;idle();}
     else{const why=logs[0];losses[why]=(losses[why]||0)+1;}
    }
    times.sort((a,b)=>a-b);
    rows.push({weight,tier,landed:times.length,cutoffs,peakM:Math.round(peak),medianSeconds:times.length?+((times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2).toFixed(1):null,losses});
   }
  }finally{Math.random=original;}
  return rows;
 })()`);
 for(const r of results)console.log('heavy',JSON.stringify(r));
}

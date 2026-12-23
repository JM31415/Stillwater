// Authoring source, embedded in stillwater.html. No runtime fetch required.
const HABNAMES={grass:'水草边缘',silt:'软泥浅湾',hole:'深槽',wood:'沉木',rock:'岩底',current:'流水'};
function castDistance(){
 const power=S.power/100;
 if(S.mode==='float'){
  const length=rodDimensions.float.length;
  return +(power<=.5?2*power*length:length+(2*power-1)*(length-1)).toFixed(1);
 }
 const near=clamp((.72-G.target.y)/.29,0,1);
 return +(8+(S.mode==='spin'?32:48)*power*(.35+.65*near)).toFixed(1);
}
const bayLandings=[
 {hab:'grass',x:.34,y:.49,power:26},
 {hab:'silt',x:.58,y:.49,power:36},
 {hab:'hole',x:.62,y:.49,power:85}
];
const riverLandings=[
 [{hab:'grass',x:.35,y:.62,power:30},{hab:'silt',x:.62,y:.60,power:40},{hab:'current',x:.66,y:.47,power:69}],
 [{hab:'wood',x:.40,y:.60,power:40},{hab:'rock',x:.66,y:.60,power:40},{hab:'current',x:.66,y:.47,power:69}],
 [{hab:'rock',x:.35,y:.60,power:38},{hab:'current',x:.63,y:.55,power:50},{hab:'hole',x:.59,y:.49,power:65}]
];
const mountainLandings=[
 [{hab:'grass',x:.35,y:.62,power:28},{hab:'current',x:.63,y:.59,power:38}],
 [{hab:'wood',x:.42,y:.61,power:32},{hab:'rock',x:.61,y:.55,power:44}],
 [{hab:'rock',x:.34,y:.63,power:32},{hab:'hole',x:.59,y:.49,power:62}]
];
function riverHabitat(x,distance){
 if(S.spot===0){
  if(distance<19&&x<.46)return 'grass';
  return distance<28?'silt':'current';
 }
 if(S.spot===1){
  if(distance>=28||x>=.79)return 'current';
  return x<.52?'wood':'rock';
 }
 if(distance<24&&x<.5)return 'rock';
 return distance<29?'current':'hole';
}
function spotContext(distance=castDistance()){
 const x=G.target.x,base=WATERS[S.water].depth[S.spot],reach=S.mode==='float'?distance/18:distance/40;
 if(S.water===0&&S.spot===0){
  const reeds=distance<25&&(x<.43||x>.76);
  const drop=clamp((distance-22)/10,0,1)*clamp(1-Math.abs(x-.61)/.24,0,1);
  const depth=.65+.052*distance+2.8*drop-(reeds?.24:0);
  return {depth,hab:reeds?'grass':drop>.35?'hole':'silt',distance};
 }
 const pit=Math.exp(-((x-.63)**2)/.009)*Math.min(1,reach)*2.5;
 const depth=clamp(.55+base*(.2+reach*.85)+pit,.6,13);
 if(S.water===1)return {depth,hab:riverHabitat(x,distance),distance};
 const hab=S.spot===0?(x<.46?'grass':S.water===2?'current':'silt'):S.spot===1?(x<.55?'wood':'rock'):(x<.4?'rock':'hole');
 return {depth,hab,distance};
}
function baitDepth(c){
 if(S.mode==='bottom')return c.depth;
 if(S.mode==='float')return Math.min(S.depth,c.depth);
 return clamp(c.depth*.6+(3-S.speed)*.5-(G.hold?.3:-.5),.3,c.depth);
}
function fishActiveAt(f,minute=S.time){
 const hour=minute%1440/60;
 return (hour>=f.hours[0]&&hour<f.hours[1])||(hour>=f.hours[2]&&hour<f.hours[3]);
}
function fishWeight(f,c=spotContext()){
 const active=fishActiveAt(f);
 const habitat=f.hab.includes(c.hab)?1:.18,depthFit=c.depth>=f.depth[0]&&c.depth<=f.depth[1]?1:.08;
 const layer=Math.exp(-Math.abs(baitDepth(c)/c.depth-f.layer)*3);
 return (f.density??1)*habitat*depthFit*(active?1:.14)*layer;
}
const bayBaitFit={
 crucian:{bread:1.5,corn:1.15},roach:{bread:1.65,larva:1.2},
 bream:{larva:1.35,corn:1.05},carp:{corn:2,bread:1.3,worm:.75},
 perch:{larva:1.8},tench:{corn:1.3}
};
const bayDensity={grass:.96,silt:.72,hole:.76};
const riverBaitFit={
 crucian:{bread:1.6,corn:1.25},roach:{bread:1.55,larva:1.4,worm:.85},
 bream:{worm:1.12,larva:.72,corn:1.5},carp:{worm:.85,bread:1.22,corn:1.8},
 perch:{larva:3.65},catfish:{worm:1.2}
};
const riverCover={
 perch:{rock:1.6,grass:1.05,wood:1.1,current:.8},
 roach:{current:1.2,grass:1.15},catfish:{wood:1.2,hole:1.25}
};
const riverDensity={grass:1.05,silt:1.02,wood:.91,rock:1,current:.77,hole:.83};
function bayFishing(){return S.water===0&&S.spot===0&&S.mode!=='spin';}
function riverFishing(){return S.water===1&&S.mode!=='spin';}
function mountainFishing(){return S.water===2&&S.mode!=='spin';}
function pool(c=spotContext(G.state==='idle'?castDistance():G.distance)){
 const bay=bayFishing(),river=riverFishing();
 const baitFit=bay?bayBaitFit:river?riverBaitFit:null;
 return compatible().map(f=>{
  let w=fishWeight(f,c);
  if(baitFit){
   const hookFit=S.hook===1&&f.median<.3?.55:S.hook===2&&f.median<.8?.23:1;
   w*=hookFit*(baitFit[f.id]?.[S.bait]??1);
  }
  if(river)w*=riverCover[f.id]?.[c.hab]??1;
  return {f,w};
 });
}
function biteRate(){return S.mode==='float'?.078:.018;}
function caughtSoFar(){return Object.values(S.book).reduce((sum,row)=>sum+row.count,0);}
function localOutlook(context,choices){
 const bay=bayFishing(),river=riverFishing(),mountain=mountainFishing();
 if(!bay&&!river&&!mountain)return null;
 const total=choices.reduce((sum,row)=>sum+row.w,0);
 const activity=bay?clamp(.57+total*.55,.57,1.8)*bayDensity[context.hab]
  :river?clamp(.57+total*.93,.57,2.05)*riverDensity[context.hab]
  :clamp(.52+total*1.55,.52,1.70)*(context.hab==='hole'?1:.9);
 const lead=choices.reduce((best,row)=>!best||row.w>best.w?row:best,null);
 const note=!lead?'当前钩饵无目标鱼':(activity>=1.15?'鱼口较密':activity>=.8?'鱼口一般':'鱼口较稀')+
  ' · '+(lead.w/total>=.55?'常见 '+lead.f.name:'鱼种较杂');
 return {activity,note};
}
function landingHint(context,preview){
 const where=habitatName(context.hab,S.water,context.spot??S.spot)+' · '+context.depth.toFixed(1)+' m';
 return where+' · '+(preview.outlook?.note??(preview.choices.length?'当前钩饵可吸引 '+preview.choices.length+' 种鱼':'当前钩饵无目标鱼'));
}
function syncLandingHint(){
 const info=G.state!=='idle'&&G.castNote;
 const context=info||spotContext(),preview=info?info.preview:castPreview(context);
 syncLandingPresets(context);
 $('fit').textContent=info?'本竿 · '+habitatName(info.hab,S.water,info.spot)+' · '+info.depth.toFixed(1)+' m'+(info.outlook?' · '+info.outlook:''):'预计落点 · '+landingHint(context,preview);
 $('fit').dataset.hour=String(Math.floor(S.time/60));
 const choices=preview?.choices??[],total=choices.reduce((sum,row)=>sum+row.w,0);
 $('fishSummary').textContent=preview?(info?'抛投时鱼情':'预计鱼情')+' · '+choices.length+' 种':'预设鱼讯';
 $('fishDepthHint').textContent=preview?.depthHint??'此场景使用预设鱼讯。';
 $('fishDistribution').innerHTML=choices.slice().sort((a,b)=>b.w-a.w).map(({f,w})=>{
  const pct=100*w/total,share=pct<.1?'低于 0.1%':(+pct.toFixed(1))+'%';
  return '<li><span>'+f.name+'</span><span>'+share+'</span></li>';
 }).join('');
 $('fishShareHint').textContent=choices.length?'咬钩后各鱼种的预计占比。'+(preview.waitHint??''):'';
}
function castPreview(context){
 let depthHint='';
 if(S.mode==='float'){
  const actual=baitDepth(context);
  depthHint='设定饵深 '+S.depth.toFixed(1)+' m · 实际 '+actual.toFixed(1)+' m'+(S.depth>=context.depth?' · 饵已贴底':' · 离底 '+(context.depth-actual).toFixed(1)+' m');
 }else if(S.mode==='bottom'){
  depthHint='饵在水底 · 饵深 '+context.depth.toFixed(1)+' m';
 }
 const choices=pool(context),outlook=localOutlook(context,choices);
 let waitHint='';
 if((riverFishing()||mountainFishing())&&S.mode==='bottom'&&choices.length){
  const typical=biteDelay(biteRate()*outlook.activity,.5,125)+bottomTakeOffset;
  waitHint=caughtSoFar()<3?'前三条鱼有短等口保护。':'真口等待中位数约 '+Math.round(typical)+' 秒。';
 }
 return {choices,depthHint,outlook,waitHint};
}
function biteDelay(rate,roll,limit){
 return Math.min(limit,3-Math.log(Math.max(.0001,1-roll))/rate);
}
function scheduleBite(context=spotContext(),preview=castPreview(context)){
 const gentle=caughtSoFar()<3;
 const outlook=preview.outlook;
 // Even banks without a local bite-rate modifier use the forecast at cast time.
 const choices=S.mode==='spin'?null:preview.choices;
 const rate=biteRate()*(outlook?.activity??1);
 const roll=Math.random();
 const seconds=gentle?3+roll*3:biteDelay(rate,roll,outlook?125:85);
 return {gentle,seconds,choices,note:outlook?.note??''};
}
// Distribute independent taps before the scheduled take. A long quiet gap
// represents a visitor that leaves without taking the bait. No extra bait or fish roll.
const bottomTakeOffset=1.3;
function bottomPattern(seconds,seed,gentle){
 // A local sequence keeps additional bell movements independent of the catch lottery.
 let state=Math.floor(seed*4294967296)>>>0;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const takeAt=seconds+bottomTakeOffset;
 const roll=random(),count=roll<.12?0:roll<.49?1:roll<.83?2:3;
 const probes=[];
 let start=takeAt;
 function prepend(gap,light){
  const period=.24+random()*.27,taps=random()<(light ? .22 : .48)?2:1;
  const strength=(light?3.5:5)+random()*(light?2:5);
  const duration=period*taps;
  if(start-gap-duration<1.55)return false;
  start-=gap+duration;probes.unshift({period,taps,strength,duration,gap});return true;
 }
 for(let i=0;i<count;i++){
  const gap=gentle ? .38+random()*.94 : .4+random()**1.4*3.2;
  if(!prepend(gap,i>0))break;
 }
 if(!gentle&&random()<.27)prepend(7+random()*13,true);
 return {takeAt,firstDelay:start,probes};
}
function rollFish(choices=pool()){
 if(!choices.length)return null;
 let ticket=Math.random()*choices.reduce((total,row)=>total+row.w,0);
 const f=(choices.find(row=>(ticket-=row.w)<=0)||choices.at(-1)).f;
 const weight=rollFishWeight(f,G.castNote?.hook??S.hook,G.gentle);
 return {id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),species:f.id,weight,value:fishValue(f,weight),water:S.water};
}
const weightPercentiles=[0,.5,.9,.992,.9994,1];
function speciesWeightAt(f,percentile){
 const weights=[f.min,f.median,f.upper,f.trophy,f.blue,f.max];
 const i=weightPercentiles.findIndex(p=>percentile<p);
 if(i<0)return f.max;
 const fraction=(percentile-weightPercentiles[i-1])/(weightPercentiles[i]-weightPercentiles[i-1]);
 return weights[i-1]+fraction*(weights[i]-weights[i-1]);
}
const hookWeightBands=[[.08,.85],[.35,3.2],[.85,10]];
function hookWeightFit(weight,hook){
 const [small,large]=hookWeightBands[hook];
 return Math.min(1,weight/small,large/weight);
}
function rollFishWeight(f,hook,gentle){
 // Resample a few times with a soft bias. Even a poor fit can pass on the first draw.
 let closest=f.min,bestFit=0;
 for(let i=0;i<4;i++){
  const weight=Math.round(speciesWeightAt(f,Math.random()**(gentle?1.8:1))*1000)/1000;
  const fit=hookWeightFit(weight,hook);
  if(Math.random()<=.07+.93*fit**2.5)return weight;
  if(fit>bestFit){closest=weight;bestFit=fit;}
 }
 return closest;
}
function hookLossChance(weight,hook){
 const mismatch=1-hookWeightFit(weight,hook);
 return .52*mismatch**.8;
}
function loseHookAt(){
 if(G.practice||reviewMode)return Infinity;
 const chance=hookLossChance(G.fish.weight,G.castNote?.hook??S.hook);
 return chance>0&&fightRandom()<chance?1.3+fightRandom()*2.3:Infinity;
}
function activeGear(){return G.state==='idle'?S.gear:G.castGear??S.gear;}
function rig(gear=activeGear()){
 const [,,reel,dragMax,mechanism,capacity,torque]=GEAR.reel[gear.reel];
 return {rod:7*GEAR.rod[gear.rod][2],line:GEAR.line[gear.line][2],mechanism,dragMax,speed:(S.mode==='bottom'?6.5:5)*reel,capacity,torque,length:rodDimensions[S.mode].length};
}
function displayNumber(value){return String(Number(value.toFixed(1)));}
function displayFishWeight(weight){
 return weight<1?Math.round(weight*1000)+' g':weight.toFixed(2)+' kg';
}
function recommendedDrag(r){
 return Math.min(100,Math.floor(90*weakestPart(r,false).limit/r.dragMax));
}
function syncRig(){const r=rig();$('lock').textContent=S.locked?'解锁泄力':'锁轮';$('quickLock').textContent=S.locked?'解锁 · L':'锁轮 · L';$('quickLock').hidden=S.mode==='float';$('quickLock').setAttribute('aria-pressed',String(S.locked));$('drag').disabled=!!S.locked;$('dragPanel').hidden=S.mode==='float';$('power').value=S.power;$('power').disabled=G.state!=='idle';$('powerLabel').textContent=S.power+'% · '+castDistance()+' m';$('drag').value=S.drag;$('dragLabel').textContent=S.drag+'% · '+displayNumber(r.dragMax*S.drag/100)+' kgf';
 const risk=$('dragRisk'),safe=recommendedDrag(r);
 risk.hidden=S.mode==='float'||S.locked||S.drag<=safe;
 risk.textContent=risk.hidden?'':weakestPart(r,false).name+'余量较小，建议调至 '+safe+'% 以下。';
}
function reelMotion(g,locked){
 const wind=g.reelSpeed||0,slip=g.outSpeed||0,net=slip-wind;
 const travel=net>.025?'净出线':net<-.025?'净回线':'线长持平';
 const spoolCapacity=rig(g.castGear??S.gear).capacity;
 if(g.lineOut>=spoolCapacity-10)return '线杯剩 '+displayNumber(spoolCapacity-g.lineOut)+' m · '+(locked?'已锁轮 · ':'')+travel;
 if(locked)return '已锁轮 · '+(g.hold&&wind<=.025?'摇不动':travel);
 if(slip>.025)return '泄力滑出 · '+travel;
 return g.hold&&g.dragWindScale<.88?'放慢摇轮 · '+travel:travel;
}
function weakestPart(r,hand){
 const limit=Math.min(r.rod,r.line,hand?Infinity:r.mechanism);
 return {limit,name:limit===r.line?'鱼线':limit===r.rod?'鱼竿':'轮机构'};
}
// Water coordinates are lateral position (metres) and distance from the bank.
function lineContact(){
 const obstacle=bankObstacle();
 if(!obstacle||G.distance<=obstacle.z)return null;
 const rodX=(G.steerPose||0)*1.7;
 const fishX=(G.target.x-.5)*14+(G.side||0)*2.8;
 const lineX=rodX+(fishX-rodX)*obstacle.z/Math.max(.1,G.distance);
 return Math.abs(lineX-obstacle.x)<obstacle.radius?{avoid:lineX>=obstacle.x?1:-1}:null;
}
function bankObstacle(){
 if(S.spot===0)return {x:-2.9,z:2.6,radius:.52};
 if(S.spot===1)return {x:-.95,z:4.4,radius:.42};
 return null;
}
// Swim along the line and across it in local, cast-relative coordinates.
function fishHeading(dt,run,command){
 const side=G.side||0;
 if(G.nextTurn!==undefined&&G.timer>=G.nextTurn&&!run&&G.looseLine<=.02){
  G.inwardTime=.86;
  G.nextTurn=G.timer+4+fightRandom()*4;
 }
 const inward=G.inwardTime>0;
 const turn=G.turnSign||1;
 const sweep=.24+.42*(.5+.5*Math.sin(G.timer*.95+(G.headingSeed||0)));
 const target=command??(run?turn*.16:inward?turn*2.08:turn*sweep);
 const heading=G.swimHeading??0;
 G.swimHeading=heading+clamp(target-heading,-dt*7,dt*7);
 if(inward){
  G.inwardTime=Math.max(0,G.inwardTime-dt);
  if(!G.inwardTime)G.turnSign=-turn;
 }else if(!run&&side*turn>.72){
  G.turnSign=-turn;
 }
 const steering=G.steerPose||0;
 const bearing=Math.atan2(side*2.8-steering*1.7,Math.max(.7,G.distance));
 const lateralSpeed=Math.min(2.1,.35+.42*G.swimForce);
 const lateralDrive=Math.sin(G.swimHeading)*lateralSpeed;
 // A shallow pull toward the rod keeps steering effective during a run.
 const sidewaysPull=Math.sin(bearing)*Math.min(2,(G.load||0)*.55);
 G.side=clamp(side+(lateralDrive-sidewaysPull)*dt/2.8,-1,1);
 return G.swimForce*Math.cos(G.swimHeading-bearing);
}
// Loaded fish can be turned against their lateral travel. Use observed motion,
// never the next random turn. Small fish and fixed-line rods keep their old fight.
function heavyFactor(){
 return S.mode==='bottom'&&G.state==='fight'?clamp((G.fish.weight-4)/3,0,1):0;
}
function windingUp(){return G.surgeTime<=0&&G.surge>0&&G.surge<=1.4;}
function settling(){
 return G.surgeTime<=0&&G.runPressure<.47&&G.runPressure>.015&&!windingUp();
}
function workFish(dt,heavy,run,launch){
 const contact=G.looseLine<=.001?clamp(G.load/G.fish.weight,0,1):0;
 const travel=clamp((G.crossSpeed||0)/.6,-1,1);
 // A steady pull eventually lines the fish up with the rod. Changing sides
 // restores the useful angle. Keep a centred rod neutral during the return.
 const pose=G.steerPose;
 G.alignedPose=pose+((G.alignedPose||0)-pose)*Math.exp(-dt/3.5);
 const angle=pose-clamp(G.alignedPose,Math.min(0,pose),Math.max(0,pose));
 const resist=G.onRack?0:-travel*angle*contact;
 // Build pressure over several frames. A late correction cannot stop the first kick.
 G.counter=resist+((G.counter||0)-resist)*Math.exp(-dt*4);
 // A fish can turn as it winds up. Keep the angle already earned while the
 // player maintains the same loaded, low rod, even if the fish changes course.
 if(!contact||G.lift||G.onRack||G.setSide*G.steerPose<.4)G.setSide=0;
 if(windingUp()&&!G.lift&&resist>.4&&G.counter>.55&&!G.setSide)G.setSide=Math.sign(G.steerPose);
 if(launch){
  G.brace=G.lift?0:Math.max(G.setSide ? .75 : 0,G.counter);
  G.setSide=0;G.pumpSpent=false;
 }
 if(!run||!contact||G.onRack)G.brace=0;
 const turn=heavy*contact*(run?G.brace:Math.max(0,G.counter));
 G.turnLoad=turn;
 // Keep the effect proportional to the stroke and require a complete drop before rearming.
 if(G.pumping&&!G.lift)G.lowering=true;
 if(G.lowering&&(G.lift||G.raisedLine<.01))G.pumping=false;
 if(G.lift&&G.raisedLine<.01&&!G.pumping&&!G.pumpSpent&&G.liftTime===0&&settling()&&contact>.45&&!G.onRack){
  G.pumping=true;G.lowering=false;G.pumpSpent=true;
 }
 if(run||!contact||G.onRack||G.liftTime>1)G.pumping=false;
 const stroke=G.pumping&&G.lift&&G.liftTime<.65?heavy*contact:0;
 // Prolonged loss of pressure lets a fish catch its breath. Brief lowering is safe.
 G.restTime=contact<.22&&!run?(G.restTime||0)+dt:0;
 G.resting=G.restTime>.75;

 G.energy=Math.max(.06,G.energy-dt*(.0035*turn+.04*stroke));
 // Following a sideways run straightens the line behind the fish.
 const trailing=run?0:heavy*contact*Math.max(0,-G.counter);
 // Once the fish tires a taut sideways sweep can turn its head toward the
 // bank. Reduce opposing thrust, never add metres to the spool directly.
 G.leading=G.returning&&!run&&!G.bankPhase&&!G.lift&&G.distance>15?turn:0;
 return 1-turn*(run ? .22 : .09)-stroke*.36+trailing*.055-.68*G.leading;
}
// Overdamped line-axis motion. Only a taut line can pull the fish back.
function reelFightStep(dt,instant,r,along,run){
 const spoolCapacity=r.capacity,limit=S.locked?Infinity:r.dragMax*S.drag/100;
 const force=Math.max(0,along);
 const demand=along*(G.lift&&!G.pumping?1.07:.89);
 const mobility=.45+.4*G.runPressure+8/(1+G.swimForce**3);
 // EA in kgf for compatibility with the equipment HUD (400 kgf ~ 3923 N).
 const ea=400;
 let previous=G.lineOut||G.distance;
 if(instant)previous=G.distance/(1+Math.min(Math.max(0,demand),limit)/ea);
 const oldLift=G.raisedLine||0;
 G.liftTime=G.lift?(G.liftTime||0)+dt:0;
 const stroke=G.lift?Math.min(dt,Math.max(0,.65-G.liftTime+dt)):0;
 G.raisedLine=G.lift?Math.min(1.95,oldLift+stroke*3/(1+force/r.rod)*(run?.15:1)):Math.max(0,oldLift-4.5*dt);
 const resistance=force/r.torque;
 let wind=G.hold?r.speed/(1+resistance**2*3.5):0;
 const free=Math.max(.15,G.distance+dt*Math.max(-1.9,mobility*demand));
 const path=free+G.raisedLine;
 if(wind>0){
  const tackleLimit=weakestPart(r,false).limit;
  const ceiling=S.locked?tackleLimit*.85:limit;
  const lengthAtCeiling=(path-dt*mobility*ceiling)/(1+ceiling/ea);
  const headroom=(previous-lengthAtCeiling)/dt;
  if(S.locked){
   // Cranking slows as the load approaches the stall point. Passive fish
   // and rod motion can still push the tackle above it.
   const available=Math.max(0,headroom);
   wind*=(available/(wind+available))**2;
   G.dragWindScale=1;
  }else{
   // Leave room below the drag ceiling when the handle is starting to work against the spool.
   const slipShare=clamp((wind-headroom)/(.4*wind+.25),0,1);
   const yielding=clamp(-headroom/(.6*wind),0,1);
   const sustainable=clamp(.8*headroom,0,wind)+.18*wind*yielding;
   const target=1-slipShare*(1-sustainable/wind);
   const previousScale=G.dragWindScale??1;
   G.dragWindScale=instant||(target===1&&previous-G.distance-oldLift>.15)?target:
    target+(previousScale-target)*Math.exp(-dt*(target<previousScale?11:4));
   wind*=G.dragWindScale;
   if(!G.lift&&limit>r.torque*.63){
    // Ease light-fish winding only when the drag can exceed the working load.
    const workLimit=Math.min(limit,tackleLimit);
    const relief=clamp((.75-Math.max(0,demand)/workLimit)/.2,0,1);
    const loadTarget=workLimit*(1-.20*relief);
    const lengthAtTarget=(path-dt*mobility*loadTarget)/(1+loadTarget/ea);
    const safeWind=Math.max(0,(previous-lengthAtTarget)/dt);
    wind-=relief*Math.max(0,wind-safeWind);
   }
  }
 }else G.dragWindScale=1;
 // Lowering a loaded rod unloads the handle. Only the line released by the
 // actual falling tip can be taken up at free speed, and only while winding.
 if(G.pumping&&!G.lift&&G.hold&&oldLift>G.raisedLine){
  wind=Math.min(r.speed,wind+heavyFactor()*(oldLift-G.raisedLine)/dt);
 }
 const trial=Math.max(.2,previous-wind*dt);
 // Solve T = EA * max(0,(free + lift - mobility*dt*T)/trial - 1).
 // At the last turn the spool can no longer slip. Solve the same elastic
 // equation with the full unstretched length before updating fish motion.
 const atStop=(path-spoolCapacity)/(spoolCapacity/ea+dt*mobility);
 const tension=Math.max(atStop,Math.min(limit,Math.max(0,(path-trial)/(trial/ea+dt*mobility))));
 G.distance=Math.max(.15,free-dt*mobility*tension);
 const actual=G.distance+G.raisedLine;
 G.lineOut=atStop>limit?spoolCapacity:Math.min(spoolCapacity,Math.max(trial,actual/(1+limit/ea)));
 G.spoolExhausted=G.lineOut===spoolCapacity&&atStop>limit;
 G.outSpeed=(G.lineOut-trial)/dt;
 G.reelSpeed=(previous-trial)/dt;
 G.looseLine=Math.max(0,G.lineOut-actual);
 G.load=ea*Math.max(0,actual/G.lineOut-1);
}
const bottomSlackLimit=6,bottomSlackGap=.02;
// Once tired, coast between runs. Keep a burst in reserve for the bank.
// Do not cancel a warning in progress, or re-arm by letting the fish back out.
function returnStep(heavy){
 if(!heavy)return;
 if(G.bankPhase!=='turn'&&G.bankPhase!=='burst'){
  if(G.energy>.22)G.returning=false;
  if(G.energy<=.14&&!windingUp()&&G.surgeTime<=0)G.returning=true;
  if(G.returning&&!G.bankPhase&&heavy>=.5&&G.distance<=15&&G.distance>=12&&G.burstReserve>.48&&G.runPressure<.015){
   G.bankPhase='turn';
   G.bankSide=G.side>0?-1:1;
   G.surge=1.4;
   G.inwardTime=0;
   G.nextTurn=G.timer+3;
  }
 }
 if(G.returning&&G.bankPhase!=='turn')G.surge=Math.max(3,G.surge);
}
function fightStep(dt,instant=false,headingCommand){
 const r=rig(),hand=S.mode==='float',f=FISH.find(f=>f.id===G.fish.species);
 if(G.onRack){G.keySteer=0;G.hold=false;G.lift=false;G.steer=0;}
 G.timer+=dt;
 const heavy=heavyFactor();
 returnStep(heavy);
 G.surge-=dt;
 const launch=G.surge<=0;
 if(launch){
  if(G.bankPhase==='turn'){
   G.bankPhase='burst';
   G.surgeTime=.65+.5*G.burstReserve;
   G.surge=3;
  }else{
   G.surgeTime=.40+.85*G.energy;
   G.surge=4.5+fightRandom()*5+4*(1-G.energy);
  }
  if(G.distance<14)waterSound(G.distance<6?'splash':'swish');
 }
 G.surgeTime=Math.max(0,G.surgeTime-dt);
 const run=G.surgeTime>0;
 if(G.bankPhase==='burst'&&!run)G.bankPhase='spent';
 const settingHook=hand&&G.strikeLiftLeft>0;
 if(settingHook)G.strikeLiftLeft=Math.max(0,G.strikeLiftLeft-dt);
 const lift=hand?(G.hold||settingHook):G.lift;
 const poseBlend=1-Math.exp(-dt*12);
 G.steerPose=(G.steerPose||0)+((G.keySteer||G.steer||0)-(G.steerPose||0))*poseBlend;
 const liftTarget=settingHook?1.45*clamp((handStrikeLiftTime-G.strikeLiftLeft)/.1,0,1):Number(!!lift);
 G.liftPose=(G.liftPose||0)+(liftTarget-(G.liftPose||0))*poseBlend;
 // A loaded bottom rig keeps paying out as the fish settles after a run.
 const impulse=run?1:0;
 G.runPressure=impulse+((G.runPressure||0)-impulse)*Math.exp(-dt*(run?8:1.4));
 // Sustained thrust and the short burst reserve belong to the fish.
 const reserve=G.burstReserve??1;
 const effort=G.runPressure*reserve;
 const phase=G.headingSeed||0;
 const cruise=1+.055*Math.sin(G.timer*3.7+phase)+.025*Math.sin(G.timer*2.03-phase*.6);
 // A tired fish offers less sustained resistance. Its short escape impulse
 // still acts through the normal line, drag and spool solver.
 const tired=heavy*clamp((.16-G.energy)/.10,0,1);
 const thrust=.12+.88*G.energy-.056*tired;
 const escape=G.bankPhase==='burst'?1.85*heavy*effort:0;
 G.swimForce=G.fish.weight*(2*(f.force/.8)*thrust*cruise*(1+.32*effort)+escape);
 const priorSide=G.side||0;
 const drive=heavy?workFish(dt,heavy,run,launch):1;
 const bankHeading=G.bankPhase==='turn'?G.bankSide*.85:G.bankPhase==='burst'?G.bankSide*.18:undefined;
 const headingForce=fishHeading(dt,run,headingCommand??bankHeading);
 if(heavy){
  const speed=dt>0?(G.side-priorSide)*2.8/dt:0;
  G.crossSpeed=speed+((G.crossSpeed||0)-speed)*Math.exp(-dt*8);
 }
 const along=headingForce>0?headingForce*drive:headingForce;
 const force=Math.max(0,along);
 G.burstReserve=clamp(reserve+dt*(G.bankPhase==='burst'?-.48:run?-.22:.11*(1-reserve)),0,1);
 // Work against transmitted load costs stamina; gear only enters through actual load.
 const exertion=clamp((G.load||0)/Math.max(.1,G.swimForce),0,1);
 const spent=.009+.018*exertion+.018*effort;
 // Rest replaces the normal drain, without exceeding full stamina.
 G.energy=heavy&&G.resting?Math.min(1,G.energy+dt*.024*heavy):Math.max(.06,G.energy-dt*spent);
 // Shore position is bounded. Moving forward gives the fixed-line rig extra reach.
 const oldPosition=G.position||0;
 const desiredPosition=hand?(G.walkTarget||0):0;
 G.position=oldPosition+clamp(desiredPosition-oldPosition,-dt*1.5,dt*1.5);
 const step=G.position-oldPosition;
 G.swimAlong=along;
 G.fishForce=force;

 if(!hand){
  reelFightStep(dt,instant,r,along,run);
  // Keep the loaded blank damped, but follow loss of contact promptly.
  const releaseRate=G.looseLine>.001?22:8;
  G.flexLoad=instant?G.load:G.load+((G.flexLoad??G.load)-G.load)*Math.exp(-dt*releaseRate);
 }else{
  const previousSlack=G.looseLine||0;
  const slack=previousSlack>.001?Math.max(0,previousSlack+step*(step>0?.6:1)):0;
  // First use the slack. Even a large fish only takes it up at swimming speed.
  const change=clamp(clamp(along,-1.9,2.5)*dt,-G.distance,slack);
  G.distance+=change;
  G.looseLine=slack-change;
  if(G.looseLine>.001){
   G.load=(G.load||0)*Math.exp(-dt*22);G.tension=G.load/Math.min(r.rod,r.line);
   G.over=0;G.outSpeed=0;G.liftTime=0;
   const recovered=G.hold&&!settingHook?Math.min(G.looseLine,1.5*dt):0;
   G.reelSpeed=recovered/dt;G.looseLine-=recovered;
   G.looseAge=(G.looseAge||0)+dt;G.lineOut=G.castLength;
   if(G.looseLine>.001&&G.looseAge>4&&!G.gentle)return idle('余线持续未收，鱼吐钩了。');
  }else{
   G.looseAge=0;
   const liftDemand=lift?G.fish.weight*(.12+.88*G.energy):0;
   const demand=(force+liftDemand)*(1-.33*G.position/1.6)*(lift?1.08:.54);
   const flex=G.fish.weight>2?.54+.46*Math.min(1,G.liftTime||0):1;
   const target=demand*flex;
   G.load=instant?target:(G.load||0)+(target-(G.load||0))*(1-Math.exp(-dt*(G.fish.weight>2?2.7:22)));
   G.outSpeed=0;G.liftTime=lift?(G.liftTime||0)+dt:0;
   const efficiency=1/(1+(force/(r.rod*.92))**2*3.5);
   const drawSpeed=clamp(.60+(G.distance-1.1)*.53,.60,2.65);
   G.reelSpeed=G.hold&&!settingHook?drawSpeed*efficiency:0;
   // A fixed line does not pay out. During a burst the rod can yield a
   // short stroke, which the angler recovers by bringing the fish back in.
   const give=G.handGive||0,giveLimit=.85;
   const giveSpeed=Math.min(2.2,force*.25,(giveLimit-give)/.18)*G.runPressure*(lift?.64:1);
   const travel=(giveSpeed-G.reelSpeed)*dt+(lift?Math.min(0,step)*efficiency:0);
   G.handGive=clamp(give+travel,0,giveLimit);
   const forward=!lift&&force>0?Math.max(0,step)*.6*G.runPressure:0;
   G.distance=Math.max(0,G.distance+travel+forward);
   G.lineOut=G.castLength;
  }
  G.distance=Math.min(G.distance,(G.castLength||6)+G.position+(G.handGive||0));
 }
 G.fishDepth=Math.max(.1,Math.min(spotContext(G.distance).depth*.50,G.distance*.081)*(run?.48:1));
 if(G.playtest){
  G.playtest.peakLoadKgf=Math.max(G.playtest.peakLoadKgf??0,G.load);
  if(!hand&&S.locked)G.playtest.lockedDuringFight=true;
 }
 if(heavy)G.farthest=Math.max(G.farthest||0,G.distance);
 const record=G.playtest||G.practice;
 if(heavy&&record){
  const c=record.control??={runs:0,bracedRuns:0,lifts:0,timedLifts:0,restSeconds:0,pressureSeconds:0,peakDistanceM:0};
  if(launch){c.runs++;if(G.brace>.3)c.bracedRuns++;}
  if(G.returning)c.returnSeconds=(c.returnSeconds||0)+dt;
  if(G.leading>.3)c.leadSeconds=(c.leadSeconds||0)+dt;
  if(G.bankPhase==='burst'){
   if(launch){c.bankBraced=Number(G.brace>.3);c.bankSlipM=0;}
   c.bankSlipM+=G.outSpeed*dt;
  }
  if(G.lift&&G.liftTime===dt){c.lifts++;if(G.pumping)c.timedLifts++;}
  if(G.resting)c.restSeconds+=dt;
  if(G.turnLoad>.32)c.pressureSeconds+=dt;
  c.peakDistanceM=G.farthest;
 }
 G.wakeClock=(G.wakeClock||0)+dt;
 if(G.wakeClock>.2&&G.fishDepth<.65){
  G.wakeClock=0;G.wake=G.wake||[];
  G.wake.push({x:waterEntryX(G),z:G.distance,at:G.timer});
 }
 if(G.wake)G.wake=G.wake.filter(point=>G.timer-point.at<2);
 const contact=lineContact();
 G.rub=contact?Math.min(4,(G.rub||0)+dt):Math.max(0,(G.rub||0)-dt*2);
 G.avoid=contact?.avoid||0;
 if(!G.gentle&&G.rub>3.5)return idle('钓线在障碍物上持续摩擦，鱼逃脱了。');
 const {limit,name}=weakestPart(r,hand);
 G.tension=G.load/limit;
 const lineFail=G.load>r.line,rodFail=G.load>r.rod,mechFail=!hand&&G.load>r.mechanism;
 G.over=lineFail||rodFail||mechFail?(G.over||0)+dt:0;
 const bottom=S.mode==='bottom';
 const slack=bottom?G.looseLine>bottomSlackGap:hand?G.load<.025:G.looseLine>.2&&!run;
 G.slack=slack?(G.slack||0)+dt:0;
 if(G.over>(hand?.52:.23)){
  return idle(name==='鱼线'?'鱼线超载断裂。':name==='鱼竿'?'竿体承载超限，钓竿受损。':'卷线器机构超载受损。');
 }
 if(G.timer>=G.hookLossAt)return idle('鱼甩脱了，鱼钩和鱼的体型不合。');
 if(bottom&&G.slack>=bottomSlackLimit)return idle('底竿持续松线，鱼脱钩了。');
 if(!bottom&&!G.gentle&&G.slack>6)return idle('鱼线持续失去张力，鱼脱钩了。');
 if(!hand&&G.spoolExhausted)return idle('线杯被拉空，已放出 '+r.capacity+' m，鱼逃走了。');
 if(!G.onRack&&G.hold&&!settingHook&&G.distance<=(hand?1.1:1.8)&&G.looseLine<=.02&&G.load>.025)land();

}
function rigHUD(){const c=G.state!=='idle'&&G.castNote?G.castNote:spotContext(),fighting=G.state==='fight';
 const style=S.mode==='spin'?(G.lift?'抽停':G.hold?'匀速收饵':'停顿下沉'):'';
 const equipment=rig(),hand=S.mode==='float';
 const net=(G.outSpeed||0)-(G.reelSpeed||0);
 const movement=Math.abs(net)<.025?'线长持平':(net>0?'净出线 ':'净回线 ')+Math.abs(net).toFixed(1)+' m/s';
 const lineState=hand?'固定线':movement+' · '+(S.locked?'锁轮':'泄力 '+displayNumber(equipment.dragMax*S.drag/100)+' kgf');
 $('telemetry').textContent=fighting?'鱼力 '+displayNumber(G.fishForce||0)+' kgf · 实载 '+displayNumber(G.load||0)+' kgf\n'+lineState:habitatName(c.hab,S.water,c.spot??S.spot)+' · 水深 '+c.depth.toFixed(1)+' m · 投距 '+displayNumber(G.state==='idle'?castDistance():G.castLength??c.distance)+' m'+(style?' · '+style:'');
 $('telemetry').textContent+='\n竿 '+displayNumber(equipment.rod)+' kgf · 线 '+displayNumber(equipment.line)+' kgf'+(hand?'':' · 轮机构 '+displayNumber(equipment.mechanism)+' kgf · 最大泄力 '+displayNumber(equipment.dragMax)+' kgf');
 if(fighting){
  const percent=limit=>Math.round(100*G.load/limit)+'%';
  $('telemetry').textContent+='\n当前负载　竿 '+percent(equipment.rod)+'　线 '+percent(equipment.line)+(S.mode==='float'?'':'　轮 '+percent(equipment.mechanism));
  if(S.mode!=='float')$('telemetry').textContent+='\n摇回 '+G.reelSpeed.toFixed(1)+' / 滑出 '+G.outSpeed.toFixed(1)+' m/s · 放线 '+displayNumber(G.lineOut)+' / '+equipment.capacity+' m';
 }
 if(fighting&&S.mode==='float')$('telemetry').textContent+='\n向水边前移 '+(G.position||0).toFixed(1)+' / 1.6 m';
 if(fighting&&G.looseLine>.001)$('telemetry').textContent+=' · 余线 '+(G.looseLine<.05?'不足 0.1':displayNumber(G.looseLine))+' m';
 if(fighting&&S.mode==='bottom'&&G.slack>=2)$('telemetry').textContent+=' · '+Math.ceil(bottomSlackLimit-G.slack)+' 秒内收紧';
 if(G.state==='fight'&&G.rub>.1)$('telemetry').textContent+=' · 磨线！点击水面'+(G.avoid<0?'左':'右')+'侧压竿';
 $('telemetry').style.whiteSpace='pre-line';
}
const prizeTracks={star:'trophyStar',blue:'trophyBlue'};
let playingPrize=null;
function prizeSound(g,record=false){
 if(!Object.hasOwn(prizeTracks,g)){
  const notes=record?[523,698,880]:[580,740];
  notes.forEach((n,i)=>setTimeout(()=>sound(n,.32),i*150));
  return;
 }
 const cue=$(prizeTracks[g]);
 const duration=Number.isFinite(cue.duration)?cue.duration:g==='star'?2.419:4.115;
 duck=Math.max(duck,duration+.1);
 playingPrize?.pause?.();
 cue.volume=.7;
 cue.currentTime=0;
 cue.play?.().catch(()=>{});
 playingPrize=cue;
}
function toggleReelLock(){
 if(!started||modalType||G.onRack||S.mode==='float')return;
 S.locked=!S.locked;recordDragEvent(S.locked?'lock':'unlock');syncRig();renderHUD();
}
$('lock').onclick=$('quickLock').onclick=toggleReelLock;
document.addEventListener('keydown',e=>{
 const focus=document.activeElement;
 if(e.code!=='KeyL'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||['SELECT','TEXTAREA'].includes(focus?.tagName)||
  (focus?.tagName==='INPUT'&&focus.type!=='range'))return;
 toggleReelLock();
});
function adjustDrag(value){
 const setting=clamp(value,5,100);
 if(S.mode==='float'||modalType||S.locked||setting===S.drag)return;
 S.drag=setting;recordDragEvent('adjust');syncRig();
}
$('drag').oninput=e=>adjustDrag(+e.target.value);
$('power').oninput=e=>aimAt(G.target,+e.target.value);
$('lift').addEventListener('pointerdown',e=>{e.preventDefault();$('lift').setPointerCapture(e.pointerId);if(['fight','retrieve'].includes(G.state))G.lift=true;});
canvas.addEventListener('wheel',e=>{
 if(S.mode==='float'||modalType)return;
 e.preventDefault();
 if(S.locked||!e.deltaY)return;
 adjustDrag(S.drag+(e.deltaY<0?3:-3));
},{passive:false});
document.addEventListener('keydown',e=>{if(e.key==='Shift'&&!modalType&&['fight','retrieve'].includes(G.state))G.lift=true;});document.addEventListener('keyup',e=>{if(e.key==='Shift')G.lift=false;});

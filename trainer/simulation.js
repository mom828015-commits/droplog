import {swapTiming,reloadTiming,markers,feedEvents} from './handling.js';
import {resetImpulse,steer,effectivePan,impulse,impulseStep,intervalAt} from './dynamics.js';
import {clamp,mix,rad,deg,turnRate,syncConfig} from './controls.js';
import {compatible,zoomSwap,OpticDrive} from './sights.js';
import {weapons,weaponFor,trajectory,travelFactor,gravityDrop,arrowDrop,recoilStep,sprayCone,spreadOffset,damage,projectileRadius,spreadStep} from './armory.js';
import {allocate,place,ray} from './anatomy.js';
import {findContact,assistStep,zones,cutoff,zoneFade,brakeWidth,amberWidth,inwardShare,speedGain} from './contact.js';
import {startSession,practiceMove,stepTarget,observe,blocked,recordFire,recordHit} from './mastery.js';
export {weapons};

export const drills=[
 ['贴身变向','CLOSE STRAFE','跟踪近距离变向目标，移动杆横移，视角杆微调。',7,0],
 ['中距跟枪','SUSTAIN','使用 1× 至 3× 瞄具，持续跟踪横移目标。',24,1],
 ['连射压枪','RECOIL','对固定人形靶连续射击，观察弹着分布和后坐回正。',32,1],
 ['快速切靶','SWITCH','在三个目标间切换，击破后立即转火。',14,2],
 ['移动出枪','MOTION','在标线间横移并滑跳，落地时瞄准开火。',12,0],
 ['单发抢点','PRECISION','单发射击不同高度的圆靶，命中后切换靶位。',19,3]
];
export const lengths=[30,60,90,0],ranges=[0,5,10,15,25,40,65,3,7,20,80,120,200];
export const lives=[0,100,175,225,200,999999];
const speeds=[.65,.91,1.12,1.31],normal=v=>Math.atan2(Math.sin(v),Math.cos(v));
const rnd=(g,a,b)=>a+(b-a)*g.random();
const median=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),i=(b.length-1)/2;return (b[Math.floor(i)]+b[Math.ceil(i)])*.5};
const approach=(x,target,rate,dt)=>x+(target-x)*(1-Math.exp(-rate*dt));
// Target turns and gun scatter must never draw from the same stream.
// A seeded route stays repeatable if the player skips a shot, changes
// weapons or fires a longer burst against a surviving target.
function roll(){
 let x=this.randomState;x^=x<<13;x^=x>>>17;x^=x<<5;
 this.randomState=x>>>0;return this.randomState/4294967296;
}
const lane=()=>({randomState:1,random:roll});
// First-order horizontal acceleration with a continuously changing crouch
// factor. Integrate both velocity and position. No end-of-frame rectangles.
function runLeg(b,t,duck,desired,rate,commit){
 const a=Math.exp(-18*t),e=rate===18?a:Math.exp(-rate*t);
 const target=desired*(1-.38*duck),slope=.38*desired*(duck-b.duck);
 const next=target+(b.vx-target)*e+slope*rate*(rate===18?t*e:(e-a)/(18-rate));
 const dx=target*t+slope*(1-a)/18-(next-b.vx)/rate;
 if(commit){
  b.vx=next;b.x+=dx;
  b.duck=duck+(b.duck-duck)*a;
  b.phase+=Math.abs(dx)*2.43;
 }
 return dx;
}
const period=Math.PI/4;
function rangeLeg(g,b,elapsed){
 const c=g.c,k=g.kind,src=g.lanes[b.i];
 const edge=k===3?Math.min(1.6,g.base*.13):k===0?Math.min(4.3,g.base*.66):Math.min(11,g.base*.5);
 const home=k===3?b.homeX:0;
 const drift=c.botStyle===1?.76:c.botStyle===4?1.22:1;
 const target=(k===3?1.8:k===1?4.15:5.22)*g.speed*drift,rate=k===1?8:18;
 for(let left=elapsed;left>1e-10;){
  if(b.turn<=1e-9||(b.x-home)*b.dir>=edge-1e-9){
   b.dir*=-1;
   b.turn=(k===1?rnd(src,.86,2):k===3?rnd(src,.64,1.25):rnd(src,.29,1.05))/g.speed;
   if(c.level>=1&&src.random()<(c.botStyle===2?.75:.25))b.duckFor=rnd(src,.16,.51);
   if((k===4||c.botStyle===2)&&b.y===0&&src.random()<.28)b.vy=4.9;
  }
  const clock=g.time-left,cycle=Math.floor((clock+1e-9)/period);
  let step=Math.min(left,b.turn);
  if(c.stance===2)step=Math.min(step,(cycle+1)*period-clock);
  else if(b.duckFor>1e-9)step=Math.min(step,b.duckFor);
  const air=b.y>0||b.vy>0;
  if(air){
   const land=(b.vy+Math.sqrt(b.vy*b.vy+32*b.y))/16;
   if(land>1e-9)step=Math.min(step,land);
  }
  const duck=Number(!air&&(c.stance===1||(c.stance===2?cycle%2===0:b.duckFor>1e-9)));
  const need=target*b.dir,room=edge-(b.x-home)*b.dir;
  // Root-find only in the short interval that actually touches a limit.
  if(room<Math.max(Math.abs(b.vx),target)*step&&runLeg(b,step,duck,need,rate,false)*b.dir>=room){
   let lo=0,hi=step;
   for(let n=0;n<20;n++){
    const t=(lo+hi)*.5;
    if(runLeg(b,t,duck,need,rate,false)*b.dir<room)lo=t;else hi=t;
   }
   step=hi;b.turn=step;
  }
  runLeg(b,step,duck,need,rate,true);
  b.turn-=step;b.duckFor=Math.max(0,b.duckFor-step);
  if(air){
   b.y+=(b.vy-8*step)*step;b.vy-=16*step;
   if(b.y<=1e-9&&b.vy<=0){b.y=b.vy=0}
  }
  left-=step;
 }
 if(k===4||k===0){
  const d=g.time*2+b.id;
  // Integrate to a possible velocity reversal before clamping. Otherwise
  // the fraction after leaving the wall depends on the last shot time.
  const start=d-2*elapsed,peak=Math.floor(d/Math.PI)*Math.PI;
  const factor=.9*g.speed,lo=b.homeZ-1,hi=b.homeZ+.95;
  if(peak>start)b.z=clamp(b.z+(Math.cos(start)-Math.cos(peak))*factor,lo,hi);
  const z=b.z+(Math.cos(Math.max(peak,start))-Math.cos(d))*factor;
  b.z=clamp(z,lo,hi);
  b.vz=b.z===z?Math.sin(d)*1.8*g.speed:0;
 }else b.vz=0;
}
// Each four-second leg starts and ends at the centre. Fixed speeds make an
// A/B trial repeatable even when changing the user's full-speed threshold.
export const paces=[1.35,3,5.36];
export function paceAt(t,out={}){
 const stage=Math.floor(t/4)%paces.length,rate=1<<stage,speed=paces[stage];
 const p=(t*rate)%4,sign=p<2?1:-1,d=p%2-1,edge=.16;
 const v=clamp(-d/edge,-1,1);
 const pos=1-(Math.abs(d)<edge?(edge+d*d/edge)*.5:Math.abs(d));
 out.x=sign*speed/rate*pos;out.vx=sign*speed*v;out.speed=speed;out.stage=stage;
 return out;
}
// Optional fixed-speed crossing. This path moves a local dummy only.
// Velocity is constant across the centre, with a continuous reversal at
// both ends. At t=0 it crosses the centre in the positive X direction.
export const benchDistances=[3,5,7,10,12,15,18,20,25,40];
export const benchSpeeds=[0,1.35,2.7,3,5.36,6.28];
export function traverseAt(t,d,speed,p={}){
 p.speed=speed;
 if(!speed){p.x=p.vx=0;return p}
 const leg=turnLeg(d,speed),r=.22*leg;
 const phase=t%(4*leg),sign=phase<2*leg?1:-1;
 const v=phase%(2*leg)-leg;
 p.x=sign*speed*(leg-(Math.abs(v)<r?.5*(r+v*v/r):Math.abs(v)));
 p.vx=sign*speed*clamp(-v/r,-1,1);
 return p;
}
// The preview is a horizontal centre crossing, before the right-stick
// input gate and the inner brake. All fields come from live math.
export function benchReadout(c,ads,d,speed){
 const env={},zoom=+ads,fade=zoneFade(c,d,zoom,env);
 const gate=c.zoneModel?cutoff(c,zoom,env.tier):-1;
 const angular=speed*deg/d;
 const reason=!c.targetComp?'补偿关闭':env.normalScale<=0?'普通 8 档':env.adsScale<=0?'高倍镜关闭':
  env.enabled<=0?'姿态关闭':env.reach<=0?'距离范围外':'';
 const enabled=!reason,half=enabled&&gate>0&&angular>=gate;
 const edge=gate>0?speed*deg/gate:0;
 const share=enabled?c.adhere/100*fade*(c.zoneModel?inwardShare(speed,c.fullSpeed):speedGain(speed,c.fullSpeed)):0;
 return {angular,gate,edge,reason,enabled,half,share,fade,width:brakeWidth(c,zoom)};
}
export function benchProfile(config,mode){
 const c={...config,drill:1,stance:0,botStyle:3,duration:3,distance:3,life:5,assistGuide:2,record:0};
 if(mode===1||mode===2){
  c.alc=0;c.look=4;c.zoom=mode===1?2:3;c.standardOptic=0;c.zoneModel=1;
 }
 if(mode===3){c.zoneModel=1;c.benchWhole=true}
 if(mode===4)c.targetComp=0;
 return syncConfig(c);
}
export const benchLength=12;
// A 12-second lane holds at most 1,440 signed horizontal stick samples and
// one bit field per sample. No world frames, button history or device IDs.
// Samples are read only on review. They never feed back into simulation.
export const turnHz=120,turnSpan=.30;
const heldSamples=5;
const turnThreshold=400; // 4 percent of calibrated horizontal travel.
const turnLeg=(d,v)=>Math.max(.35,Math.min(.88,d*.62/v));
function turnTape(d,v){
 if(!v)return null;
 const n=benchLength*turnHz;
 return {n:0,gap:false,sign:0,edge:0,leg:turnLeg(d,v),stick:new Int16Array(n),flags:new Uint8Array(n)};
}
function logTurn(b,st,on,brake){
 const a=b.tape;if(!a)return;
 // Read the physical direction after axes and dead zone, before the look
 // curve. st.r retains calibrated travel on every non-linear preset.
 const length=Math.hypot(st.x,st.y);
 const x=length?Math.round(10000*clamp(st.r*st.x/length,-1,1)):0;
 const sign=x>=turnThreshold?1:x<=-turnThreshold?-1:0;
 if(sign!==a.sign||a.gap){a.sign=sign;a.edge=b.sampled-b.liveStep}
 while(a.n<a.stick.length&&centreTime(a.n)<=b.sampled+1e-10){
  // Retain the within-bin onset in the upper five bits. This recovers
  // the actual input step, not the next 120 Hz sampling point. Saturate
  // after one interval. Short changes between bins are not scored.
  const phase=clamp(Math.round((centreTime(a.n)-a.edge)*turnHz*31),0,31);
  a.stick[a.n]=x;
  a.flags[a.n]=(phase<<3)|(on?1:0)|(a.gap?2:0)|(brake?4:0);
  a.gap=false;a.n++;
 }
}
const centreTime=i=>(i+.5)/turnHz;
const firstSample=t=>Math.max(0,Math.ceil(t*turnHz-.5-1e-8));
function oneReversal(tape,at,index){
 const start=firstSample(at-turnSpan),end=firstSample(at+turnSpan),mid=firstSample(at);
 const dir=index%2?1:-1;
 const step={at,index,dir,start,end,mid,kind:'ready',delta:null,stable:null,coverage:null,slow:null};
 let prev=0,next=0,ready=false,on=0,total=0,recover=0,brakes=0,first=-1;
 for(let i=start;i<end;i++){
  const flags=tape.flags[i],x=tape.stick[i]*dir;
  if(flags&2){step.kind='gap';step.stable=null;return step}
  if(i<mid){
   prev=x<=-turnThreshold?prev+1:0;
   // A false start before the target turns is superseded only when
   // the player actually settles into the original direction again.
   if(prev>=heldSamples){ready=true;first=-1}
  }else{
   if(flags&1){on++;recover++}else recover=0;
   if(flags&4)brakes++;
   total++;
   if(recover===heldSamples&&step.stable===null){
    const entry=i-heldSamples+1;
    step.stable=entry===mid?0:Math.round(1000*(centreTime(entry)-at));
   }
  }
  next=x>=turnThreshold?next+1:0;
  if(ready&&next===heldSamples&&first===-1)first=i-heldSamples+1;
 }
 step.coverage=Math.round(100*on/total);
 step.slow=Math.round(100*brakes/total);
 // Keep the full persistence margin at either edge. A coarse render
 // cadence must not discard a valid onset exactly on the final bin.
 const limit=turnSpan-heldSamples/turnHz;
 const delta=first<0?Infinity:centreTime(first)-(tape.flags[first]>>>3)/(turnHz*31)-at;
 if(!ready)step.kind='unsteady';
 else if(delta>limit+1e-6)step.kind='miss';
 else if(delta< -limit-1e-6)step.kind='early';
 else step.delta=Math.round(1000*delta)||0;
 return step;
}
function midpoint(values){
 if(!values.length)return null;
 values.sort((a,b)=>a-b);
 return Math.round((values[(values.length-1)>>1]+values[values.length>>1])*.5)||0;
}
export function turnReport(b,interrupted=false){
 const tape=b.tape;
 if(!tape||!(tape.leg>0))return null;
 const marks=[];
 for(let i=0;;i++){
  const at=tape.leg*(1+2*i);
  if(at+turnSpan>b.sampled+1e-8||firstSample(at+turnSpan)>tape.n){
   // Device changes and loss of focus end the lane. Preserve the valid
   // prefix and show a missing interval only if the turn already began.
   if(interrupted&&at<=b.sampled+1e-8)marks.push({at,index:i,dir:i%2?1:-1,
    kind:'gap',delta:null,stable:null,coverage:null,slow:null});
   break;
  }
  marks.push(oneReversal(tape,at,i));
 }
 if(!marks.length)return null;
 const jumps=marks.filter(m=>m.delta!==null).map(m=>m.delta);
 const usable=marks.filter(m=>m.kind!=='gap');
 return {tape,marks,usable:usable.length,valid:jumps.length,delta:midpoint(jumps),
  absolute:midpoint(jumps.map(Math.abs)),early:jumps.filter(x=>x< -40).length,late:jumps.filter(x=>x>40).length,
  coverage:usable.length?Math.round(usable.reduce((sum,m)=>sum+m.coverage,0)/usable.length):null};
}

function prepareBench(g,u,step,initialZoom){
 const b=g.bench;
 b.hand=!!(u.hasPad&&!u.pointer);
 // Start both directions from the same phase. Trigger travel, a pause in
 // ADS and missing pad packets never spend any of the timed route.
 b.activePose=b.hand&&initialZoom===+b.ads&&g.zoom===+b.ads;
 if(!b.activePose&&b.sampled&&b.tape)b.tape.gap=true;
 b.liveStep=b.activePose?Math.min(step,Math.max(0,benchLength-b.sampled)):0;
}
function noteBench(g,u){
 const b=g.bench,dt=b.liveStep;
 if(!dt)return;
 b.sampled+=dt;
 if(u.st.r>.03)b.active+=dt;
 // Only the comparison lane needs the end-of-sample hit after the turn.
 // Leave the original contact used for this substep's response untouched.
 const on=!!g.getContact()?.on;
 if(on)b.on+=dt;
 logTurn(b,u.st,on,g.slow>0);
 if(g.guided&&g.zones?.direction)b.half+=dt;
 if(g.slow>0)b.brake+=dt;
 if(g.followGain>0)b.inward+=dt;
 if(b.sampled>=benchLength-1e-9){b.sampled=benchLength;g.done=true}
}

// A left-stick command is relative to the moving camera. The average world
// wish direction determines displacement, while the exponential response
// gives later directions slightly more weight in the final velocity.
// Two symmetric quadrature points integrate a turn and an ADS strafe change
// without subdividing the whole scene or sampling the controller again.
const halfNode=1/Math.sqrt(12);
function integrateFooting(g,m,arc){
 const h=m.yaw+arc*.5,co=Math.cos(h),si=Math.sin(h);
 const x=m.side*co+m.fore*si,z=m.side*si-m.fore*co;
 let tx=x*m.s,tz=z*m.s,ax=tx,az=tz;
 if(arc||m.slope){
  const c=Math.cos(arc*halfNode),s=Math.sin(arc*halfNode);
  tx=m.s*c*x-m.slope*s*z;
  tz=m.s*c*z+m.slope*s*x;
  // Centroid of exp(k*t), measured from 1/2 in units of halfNode.
  // k<=25/240. Use the small-k series to avoid subtracting near equals.
  const k=m.rate*m.dt,k2=k*k,w=halfNode*k*(1-k2/60+k2*k2/2520);
  ax=tx+w*(m.slope*c*x-m.s*s*z);
  az=tz+w*(m.slope*c*z+m.s*s*x);
 }
 g.vx=m.vx+(ax-m.vx)*m.response;g.vz=m.vz+(az-m.vz)*m.response;
 const nx=m.x+tx*m.dt+(m.vx-g.vx)/m.rate,nz=m.z+tz*m.dt+(m.vz-g.vz)/m.rate;
 g.mx=clamp(nx,-7.7,7.7);g.mz=clamp(nz,-Math.min(6,g.base-1.45),5.95);
 if(nx!==g.mx)g.vx=0;
 if(nz!==g.mz)g.vz=0;
 g.speedNow=Math.hypot(g.vx,g.vz);
}


// An endpoint velocity can be on the other side of the standard brake
// threshold after a short reversal. Interpolate a quadratic rate constrained
// by the true change in bearing. The integral is exact for linear acceleration.
// Cosmetic body lean can move the guide, but never increases the speed gate.
function relativePath(g,ct,dt){
 const b=ct.b,m=g.footing;
 if(!m.valid||b.startId!==b.id)return false;
 if(!g.vx&&!g.vz&&!b.vx&&!b.vz&&!m.startVX&&!m.startVZ&&!b.startVX&&!b.startVZ&&
    g.eye===m.startEye&&b.mid===b.startMid&&m.startZoom===g.zoom)return false;
 const x=b.startX-m.startX,z=m.startZ-b.startZ,d2=x*x+z*z;
 if(d2<.0064)return false;
 const d=Math.sqrt(d2),a=((b.startVX-m.startVX)*z-x*(m.startVZ-b.startVZ))/d2;
 const end=ct.omega;
 const mean=Math.atan2(ct.x*z-x*ct.z,ct.x*x+ct.z*z)/dt;
 m.difference=a-end;
 m.bow=(mean-(a+end)*.5)*6;
 m.depth=d-ct.d;
 m.vertical=b.cv-g.eyeSpeed;
 // Sample height at the same instant as the centre. Reusing the final
 // radius for the entire step narrows the brake early on a crouch and
 // widens it early on a rise. The bubble scale cancels in this ratio.
 m.heightSlope=(b.startHalfY-b.halfY)/(b.halfY+.055*b.size);
 m.lean=Math.atan2(b.lean*.68,ct.d)-Math.atan2(b.startLean*.68,d);
 m.rise=Math.atan2(b.mid-g.eye,ct.d)-Math.atan2(b.startMid-m.startEye,d);
 m.omega=end;m.relative=ct.relativeSpeed;
 return true;
}


export class Drill {
 constructor(c,seed=37464,lesson=null){
  this.c=syncConfig({...c});this.primary=c.weapon;this.slot=0;
  this.slots=[c.weapon,c.backup===c.weapon?(c.weapon+1)%weapons.length:c.backup];
  this.slotOptics=[this.c.optic,c.backupOptic];this.slotAlt=[this.c.alt,c.backupAlt];
  this.spec=weaponFor(this.c);
  this.lens=new OpticDrive(this.c);this.manualZoom=null;this.adsHold=0;this.stickX=0;this.stickY=0;this.eyeSpeed=0;this.spin=0;this.power=0;
  this.savedEnergy=0;this.cool=0;this.swapView=null;this.loadState=null;
  this.accuracy=0;this.walkBloom=0;this.shotSerial=0;
  this.slotState=[null,null];this.burstQueue=0;this.loadHold=0;this.swapTotal=1;this.loadTotal=1;
  this.slow=0;this.helpTime=0;this.turnHelp=0;this.tipHelp=0;this.helpArc=0;this.influence=0;this.meleeTime=0;
  this.fullTime=0;this.relativeSpeed=0;this.followGain=0;
  this.clearTrigger();
  this.lanes=[lane(),lane(),lane()];
  this.seed=seed;this.randomState=seed>>>0||1;
  this.time=0;this.duration=lengths[c.duration];this.left=this.duration;
  this.kind=c.drill;this.gun=c.weapon;this.optic=this.c.optic;
  this.base=ranges[c.distance]||drills[this.kind][3];
  this.speed=speeds[c.level]*c.speed/100;
  this.yaw=0;this.pitch=-.015;this.mx=0;this.mz=0;this.my=0;this.vx=0;this.vy=0;this.vz=0;
  this.eye=1.62;this.crouch=0;this.duckOn=false;this.sliding=0;this.slideReady=0;this.grounded=true;this.sprintOn=false;
  this.zoom=0;this.adsOn=false;this.reload=0;this.swapping=0;this.nextShot=0;this.lastShot=-3;this.hold=0;this.series=0;
  resetImpulse(this);this.walk=0;this.bloom=0;this.speedNow=0;this.buffer=0;this.spent=0;
  this.rounds=weapons.map(w=>w.capacity);
  this.rounds[this.gun]=this.weapon.capacity;
  this.rounds[this.slots[1]]=weaponFor(c,this.slots[1],c.backupAlt).capacity;
  this.targets=[];this.shots=[];this.fx=[];this.impacts=[];this.landed=[];this.lastHit=-1;this.streak=0;
  this.history=[];this.latencies=[];this.current=null;this.didMove=false;this.guided=false;this.angles=[];this.focus=0;
  this.footing={active:false,arc:0,valid:false};
  this.stats={shots:0,melee:0,bullets:0,hits:0,heads:0,kills:0,damage:0,track:0,aim:0,active:0,best:0,steps:0,air:0,close:0,switches:0,taps:0};
  this.elapsedChart=0;this.lastPoints=0;this.completing=0;this.done=false;
  this.nextId=1;this.reps=0;
  this.spots=[0,1,2].map(()=>({x:0,z:0}));
  for(let i=0;i<(this.kind===3?3:1);i++)this.spawn(i,true);
  if(this.kind!==5&&this.kind!==3)this.pitch=Math.atan2(this.targets[0].center-this.eye,this.base);
  if(lesson)startSession(this,lesson);
 }
 startBench(distance,speed,ads){
  if(!benchDistances.includes(distance)||!benchSpeeds.includes(speed)||this.kind!==1||this.time||this.lesson||this.trial||this.study)throw new RangeError('Crossing selection');
  this.bench={distance,speed,ads:!!ads,tape:turnTape(distance,speed),sampled:0,active:0,on:0,half:0,brake:0,inward:0};
  this.duration=0;this.left=0;this.base=distance;this.pace=traverseAt(0,distance,speed);this.pace.vx=0;
  const b=this.targets[0];b.z=b.homeZ=-distance;b.x=0;b.vx=this.pace.vx;
  place(b,0,0);this.pitch=Math.atan2(b.center-this.eye,distance);
 }
 random(){return roll.call(this)}
 get weapon(){return this.spec}
 get ammo(){return this.rounds[this.gun]}
 get distance(){const b=this.current||this.targets.find(b=>b.live);return b?Math.round(Math.hypot(b.x-this.mx,b.z-this.mz)):this.base}
 spawn(i,first=false){
  const c=this.c,k=this.kind,old=this.targets[i];
  // Preserve the launch seed used by existing replay cues. Only initial
  // placement shares this sequence. Subsequent lane events are independent.
  const track=first?this:this.lanes[i];
  const zig=track.random()>.5?1:-1;
  const radius=Math.min(11,this.base*.56),size=1;
  const hp=lives[c.life]||[200,185,999999,92,170,1][k];
  let x=0,z=-this.base,y=0;
  if(k===3){x=(i-1)*radius*.87+rnd(track,-.18,.18)*radius;z-=rnd(track,0,Math.min(6,this.base*.45));}
  if(k===5){
   for(let a=0;a<8;a++){
    x=rnd(track,-radius,radius);y=rnd(track,.1,Math.min(4,this.base*.24));
    if(!old||Math.hypot(x-old.x,y-old.y)>radius*.37)break;
   }
   z-=rnd(track,-.1,.12)*this.base;
  }
  if(!first&&(k===0||k===1||k===4))x=zig*rnd(track,1,Math.min(4,radius));
  const b={id:this.nextId++,i,spawn:this.time,x,y,z,homeX:x,homeZ:z,hp,max:hp,live:true,when:0,dir:zig,turn:rnd(track,.34,.76),
   duck:0,duckFor:0,vx:0,vy:0,vz:0,phase:0,lean:0,flash:0,first:false,size,plate:k===5,clipDamage:0};
  if(first)this.lanes[i].randomState=this.randomState;
  allocate(b,this.c);
  b.duck=this.c.stance===1?1:0;place(b,this.mx,this.mz);this.targets[i]=b;
 }
 stepBot(b,dt){
  if(!b.live){if(this.time>=b.when)this.spawn(b.i);return}
  if(this.footing.valid){
   b.startId=b.id;b.startX=b.x;b.startZ=b.z;b.startVX=b.vx;b.startVZ=b.vz;
   b.startMid=b.mid;b.startLean=b.lean;b.startHalfY=b.halfY;
  }
  b.flash=Math.max(0,b.flash-dt*8);
  if(this.lesson){
   stepTarget(this,b);b.phase+=Math.abs(b.vx)*dt*2.43;
   place(b,this.mx,this.mz,dt);return;
  }
  if(this.pace){
   const p=this.bench?traverseAt(this.bench.sampled+this.bench.liveStep,this.base,this.bench.speed,this.pace):this.study?this.study.path(this.time,this.pace):paceAt(this.time,this.pace);
   if(this.bench&&!this.bench.liveStep)p.vx=0;
   b.x=p.x;b.vx=p.vx;b.phase+=Math.abs(b.vx)*(this.bench?this.bench.liveStep:dt)*2.43;
   place(b,this.mx,this.mz,dt);return;
  }
  const k=this.kind;
  if(k===2||k===5||this.c.botStyle===3||this.c.stance===3){
   b.vx=b.vz=0;
   if(this.c.stance===2)b.duck=approach(b.duck,Math.sin(this.time*4)>0?1:0,19,dt);
   place(b,this.mx,this.mz,dt);return;
  }
  rangeLeg(this,b,dt);place(b,this.mx,this.mz,dt);
 }
 move(u,dt,once,initialZoom=this.zoom){
  if(once&&u.slideTap&&this.c.crouch)this.duckOn=!this.duckOn;
  const down=this.c.crouch?this.duckOn:u.slide;
  if(once&&u.zoomTap&&this.zoom<.1&&!u.aim&&!this.adsOn)this.sprintOn=true;
  if(u.move.y<.38||down||this.zoom>.1)this.sprintOn=false;
  const sprint=u.sprint||(!this.c.sprintHold&&this.sprintOn);
  const gain=5.36*(down?.55:1),hip=sprint?1.27:1;
  const oldSpeed=gain*mix(hip,this.weapon.strafe,this.c.turnModel?initialZoom:this.zoom);
  const speed=gain*mix(hip,this.weapon.strafe,this.zoom);
  if(this.grounded&&down&&this.speedNow>=4.58&&this.time>this.slideReady&&this.crouch<.36){
   this.sliding=.6;this.slideReady=this.time+1.34;this.vx*=1.43;this.vz*=1.43;
  }
  if(once&&u.hop&&this.grounded){this.grounded=false;this.vy=5.4;this.sliding=0;this.fx.push({kind:'jump'});}
  this.sliding=Math.max(0,this.sliding-dt);
  if(!down)this.sliding=0;
  this.crouch=approach(this.crouch,down&&this.grounded?1:0,18,dt);
  const m=this.footing;
  m.rate=this.sliding?.87:this.grounded?25:2.35;
  m.dt=dt;m.response=1-Math.exp(-m.rate*dt);
  m.x=this.mx;m.z=this.mz;m.vx=this.vx;m.vz=this.vz;m.yaw=this.yaw;
  m.side=this.sliding?0:u.move.x;m.fore=this.sliding?0:u.move.y;
  m.s=(oldSpeed+speed)*.5;m.slope=(speed-oldSpeed)*halfNode;
  m.active=!!(this.c.turnModel&&(m.side||m.fore)&&u.st.x);
  // Predict this substep's target contact from the last rate. The accepted
  // displacement below always uses this substep's actual right-stick arc.
  m.arc=m.active&&this.appliedX*u.st.x>0?this.appliedX*rad*dt:0;
  integrateFooting(this,m,m.arc);
  if(!this.grounded){
   this.my+=(this.vy-8*dt)*dt;this.vy-=16*dt;
   if(this.my<=1e-9&&this.vy<0){this.my=0;this.vy=0;this.grounded=true;this.fx.push({kind:'land'})}
  }
  this.eye=1.62+this.my-this.crouch*.53;
  if(!m.active)this.walk+=this.speedNow*dt*1.9;
 }
 // A private, target-free bench uses the same sampled stick, optics and
 // angular integrator as a live drill. It never records a score.
 startTrial(stops=-1,angle=0){
  this.duration=this.left=0;this.targets.length=0;this.pitch=this.yaw=0;
  this.hold=this.adsHold=0;
  this.trial={series:stops<0?null:new StopSeries(stops,angle),flick:emptyTurn(),key:-2,x:0,r:0,sign:0,arc:0,elapsed:0,lap:0,laps:0,ready:false,hint:''};
 }
 trialStep(st,edge,speed,dt){
  const v=this.trial,z=this.zoom===1,key=z?this.optic:-1;
  const transition=this.lens.from||this.zoom>0&&!z;
  const delay=z?this.c.adelay+this.c.aramp:this.c.delay+this.c.ramp;
  const hold=z?this.adsHold:this.hold;
  const sign=Math.sign(speed);
  v.x=speed;v.r=st.r;
  if(v.series){
   v.series.step(st,speed,dt,transition,key,this.pitch);
   return;
  }
  const tracking=v.flick.dir;
  measureTurn(v.flick,st,speed,dt,transition||v.key!==-2&&v.key!==key);
  if(!tracking&&v.flick.dir)v.flick.origin=this.yaw-speed*dt*rad;
  if(v.key!==key){v.key=key;v.lap=v.laps=0}
  const hint=transition?'等待倍率稳定':!edge?'水平推满视角摇杆':Math.abs(st.y)>.10?'保持水平输入':hold<delay+dt*1000-1e-6?'正在加速':Math.abs(speed)<.01?'水平转速为零':'';
  if(hint||sign!==v.sign){v.arc=v.elapsed=0;v.sign=sign}
  v.ready=!hint;v.hint=hint;
  if(!v.ready)return;
  v.arc+=Math.abs(speed)*dt;v.elapsed+=dt;
  if(v.arc+1e-8>=360){
   v.arc=Math.max(0,v.arc-360);
   const remainder=v.arc/Math.abs(speed);
   v.lap=v.elapsed-remainder;v.elapsed=remainder;v.laps++;
  }
 }
 getContact(){return findContact(this)}
 look(u,dt){
  const c=this.c,st=u.st,ct=this.getContact();
  this.current=ct?.b||null;
  const flip=this.stickX*st.x+this.stickY*st.y<-.22;
  const edge=st.edge||(!flip&&(this.hold>0||this.adsHold>0)&&st.r>=.981);
  const rateZoom=this.manualZoom??this.lens.response(this.zoom);
  const lens=c.turnModel?this.lens.sample:this.lens.active;
  const reshaped=edge===st.edge?st:{...st,edge};
  if(flip)this.hold=this.adsHold=0;
  this.stickX=st.x;this.stickY=st.y;
  // Fast turns can cross a thin zone within one physics interval. Subdivide
  // only the angular response. World motion, collision, telemetry, scoring
  // and recoil still advance once, and the native poll rate is unchanged.
  let slices=1,kx=0,ky=0,vx=0,vy=0;
  const side=ct?.side,up=ct?.signedY,m=this.footing;
  // On ADS release a contact may still be in reach at the beginning of
  // this interval even when its endpoint has already faded to zero.
  let path=false,weighted=false;
  const movingGate=ct&&m.valid&&ct.b.id===ct.b.startId&&
    (m.startZoom!==this.zoom||Math.abs(ct.d-ct.env.range)<.16||Math.abs(ct.d-c.zoneNear*.1)<.16);
  if(c.turnModel&&c.zoneModel&&ct&&(ct.env.fade>0||movingGate)&&u.hasPad&&!u.pointer&&c.targetComp&&
     !ct.b.plate&&this.meleeTime<=0&&!this.lesson?.hidden&&st.r>0&&Math.max(st.r,u.move.r)>.03&&Math.abs(ct.ax)<1.5){
   const rx=ct.d*Math.cos(this.pitch)/ct.env.sx,ry=ct.d/ct.env.sy;
   // Cheap rejection before evaluating a second speed. The cap includes
   // maximum stored pitch/optic corrections, not an assumed weapon speed.
   const envelope=dt*rad*(1-rateZoom)*Math.max(c.yaw+c.extra,c.pitch+c.extraY)*c.scale*.01*Math.max(1,c.vertical*.01)
     +dt*rad*rateZoom*Math.max(lens.x+lens.tx,lens.y+lens.ty)*c.ascale*.01*Math.max(1,c.verticalAds*.01);
   if(Math.abs(side)<3.65+rx*(envelope+dt*Math.abs(ct.omega))&&Math.abs(up)<1.98+ry*(envelope+dt*Math.abs(ct.vomega))){
    const base=turnRate(c,reshaped,rateZoom,this.hold+dt*1000,dt*1000,this.adsHold+dt*1000,1,lens);
    vx=base.x*rad;vy=base.y*rad;
    const spanX=dt*rx*(Math.abs(vx)+Math.abs(ct.omega)),spanY=dt*ry*(Math.abs(vy)+Math.abs(ct.vomega));
    if(Math.abs(side)<3.65+spanX&&Math.abs(up)<1.98+spanY){
     kx=rx;ky=ry;
     path=relativePath(this,ct,dt);
     const sweep=Math.max(spanX,spanY);
     slices=Math.min(48,Math.max(1,Math.ceil(sweep*14)));
     const width=brakeWidth(c,this.zoom);
     if(sweep>.012&&slices<8){
      const brake=Math.hypot(side/width,up),boost=Math.hypot(side/amberWidth(width),up/zones.goldY);
      if(Math.abs(side)<.05+spanX||Math.abs(1-brake)<.08+1.6*sweep||Math.abs(1-boost)<.08+sweep)
       slices=Math.max(slices,Math.ceil(dt*1850));
     }
     if(path){
      // Resolve the steep brake transition during a moving pass. No
      // additional physics, ray casts or input reads outside that rim.
      if(Math.abs(1-Math.hypot(side/width,up))<.095+1.3*sweep)
       slices=Math.max(slices,Math.ceil(dt*3300));
      const diff=Math.abs(m.startZoom-this.zoom);
      // Entering ADS can move a brake or acceleration boundary through
      // an otherwise stationary reticle. Only refine near that boundary.
      if(diff>0&&c.alc&&c.alcWidth!==100){
       const prior=brakeWidth(c,m.startZoom),delta=Math.abs(prior-width);
       const margin=.09+sweep+delta;
       if(Math.abs(1-Math.hypot(side/width,up))<margin||
          Math.abs(1-Math.hypot(side/amberWidth(width),up/zones.goldY))<margin){
        slices=Math.min(48,Math.max(slices,Math.ceil(delta*30),Math.ceil(dt*2100)));
       }
      }
      if(diff>0||m.depth!==0){
       const near=c.zoneNear*.1,front=ct.env.range,prior=front+(250-c.hipReach)*(m.startZoom-this.zoom);
       const distal=Math.max(front,prior),proximal=Math.min(front,prior);
       const minD=ct.d+Math.min(0,m.depth),maxD=ct.d+Math.max(0,m.depth);
       const rim=minD<distal&&maxD>proximal-Math.max(.9,proximal*.053);
       weighted=diff>0||rim||(maxD>near&&minD<near+.48);
       // A range transition can last less than two milliseconds. Resolve
       // its smooth falloff locally, without advancing the world again.
       if(rim&&diff>0){
        const scale=Math.max(.9,minD*.053);
        slices=Math.min(48,Math.max(slices,Math.ceil(12*(Math.abs(front-prior)+Math.abs(m.depth))/scale)));
       }
      }
      const gate=cutoff(c,this.zoom,ct.env.tier);
      // Only refine a velocity crossing, never the entire render frame.
      if(gate>0&&Math.abs(Math.abs(ct.omega)*deg-gate)<.02+(Math.abs(m.difference)+.25*Math.abs(m.bow))*deg+40*Math.abs(m.startZoom-this.zoom))
       slices=Math.max(slices,Math.ceil(dt*7200));
      else if(sweep>.003&&(Math.abs(side)<.09+spanX||Math.abs(1-Math.hypot(side/width,up))<.09+sweep))
       slices=Math.max(slices,Math.ceil(dt*1700));
     }
     // Entry cancels stored extra speed, so a small timing error persists
     // after exit. Bound the time step only when crossing this boundary.
     if(edge){
      const rim=Math.hypot(side/zones.blueX,up/zones.blueY);
      if(Math.abs(1-rim)<.012+1.5*(spanX/zones.blueX+spanY/zones.blueY))
       slices=Math.min(48,Math.max(slices,Math.ceil(dt*9600)));
     }
    }
   }
  }
  const interval=dt/slices,ms=interval*1000;
  const baseRate=slices>1?turnRate(c,reshaped,rateZoom,0,0,0,0,lens):null;
  const cos=ky?Math.cos(this.pitch):1,sin=ky?Math.sin(this.pitch):0;
  const unit=ky?kx/cos:1;
  const cx=ky?side/unit:0,cy=ky?up/ky:0,depth=cos-cy*sin;
  let dx=0,dy=0;
  for(let i=0;i<slices;i++){
   if(ky){
    // The target is already at the end of this interval, the stick at
    // its start. Evaluate both at a common midpoint. Preserve the original
    // contact for the post-turn error and the nearest-target selector.
    const lag=dt-(i+.5)*interval;
    const p=lag/dt;
    let turn=ct.omega*lag,rise=ct.vomega*lag;
    if(path){
     const v=m.omega+p*(m.difference+m.bow*(1-p));
     const distance=ct.d+p*m.depth;
     ct.omega=v;ct.sampleDistance=distance;
     ct.relativeSpeed=Math.hypot(v*distance,m.vertical);
     ct.sampleZoom=this.zoom+(m.startZoom-this.zoom)*p;
     if(weighted)ct.sampleFade=zoneFade(c,distance,ct.sampleZoom);
     turn=lag*(m.omega+p*(.5*m.difference+m.bow*(.5-p/3)))+p*m.lean;
     rise=p*m.rise;
    }
    const ax=dx+vx*.5*interval+turn,ay=dy+vy*.5*interval+rise;
    // Rotate the unit-depth ray in the original camera plane. Near a
    // 3 m target the centre and the far side do not share a pixel scale.
    const sx=Math.sin(ax),mx=Math.cos(ax),sy=Math.sin(ay),my=Math.cos(ay);
    const delta=cx*sx+depth*(mx-1),front=1+cos*delta,localY=cy-sin*delta;
    const project=(path?1+p*m.depth/ct.d:1)/Math.max(.01,front*my+localY*sy);
    ct.side=(cx*mx-depth*sx)*unit*project;
    ct.signedY=(localY*my-front*sy)*ky*project/(path?1+p*m.heightSlope:1);
   }
   const help=assistStep(this,u,ct,interval,baseRate);
   const blocked=help.extraFactor<.35;
   this.hold=edge&&!blocked&&(!c.turnModel||rateZoom<1)?this.hold+ms:0;
   this.adsHold=edge&&!blocked&&(c.turnModel?rateZoom>0:this.zoom>0)?this.adsHold+ms:0;
   const rate=baseRate&&(blocked||!edge)?baseRate:turnRate(c,reshaped,rateZoom,this.hold,ms,this.adsHold,blocked?0:help.extraFactor,lens);
   vx=rate.x*rad*help.friction+help.x;vy=rate.y*rad*help.friction+help.y;
   dx+=vx*interval;dy+=vy*interval;
  }
  if(ky){ct.side=side;ct.signedY=up}
  if(path){ct.omega=m.omega;ct.relativeSpeed=m.relative;ct.sampleZoom=undefined;ct.sampleFade=undefined;ct.sampleDistance=undefined}
  m.valid=false;
  if(c.turnModel&&this.zoom===1)this.hold=0;
  const hx=slices===1?vx:dx/dt,hy=slices===1?vy:dy/dt;
  this.appliedX=hx*deg;this.appliedY=hy*deg;
  const motion=this.footing;
  if(motion.active){
   const arc=hx*dt;
   if(Math.abs(arc-motion.arc)>1e-10)integrateFooting(this,motion,arc);
   this.walk+=this.speedNow*dt*1.9;
   motion.active=false;
  }
  const before=this.pitch;
  this.yaw=normal(this.yaw+hx*dt);this.pitch=clamp(before+hy*dt,-1.49,1.49);
  if(this.lesson){this.motionX=hx*dt;this.motionY=this.pitch-before}
  this.spin=Math.hypot(hx,hy)*deg;
  steer(this,hx*dt,this.pitch-before);
  effectivePan(this,hx*deg+this.panInput,dt);
  if(this.trial)this.trialStep(st,edge,hx*deg,dt);
  if(ct){
   this.stats.active+=dt;if(ct.on)this.stats.track+=dt;
   this.stats.aim+=Math.min(45,Math.hypot(ct.ax,ct.ay)*deg)*dt;
   this.focus=ct.err;
  }
  if(this.speedNow>1.4)this.stats.steps+=dt;
  if(!this.grounded)this.stats.air+=dt;
 }
 get overheat(){return this.weapon.action==='heat'}
 clearTrigger(){
  this.buffer=0;this.burstQueue=0;this.burstLeft=0;this.wind=0;this.charge=0;this.drawing=false;this.pending=false;this.shotHeld=false;
 }
 setupGun(){
  const c=this.c;c.weapon=this.gun;c.alt=this.slotAlt[this.slot];c.optic=compatible(c,this.slotOptics[this.slot]);
  this.optic=c.optic;this.slotOptics[this.slot]=this.optic;syncConfig(c);this.lens.reset(c);this.manualZoom=null;
  this.spec=weaponFor(c);this.rounds[this.gun]=Math.min(this.ammo,this.weapon.capacity);
  this.clearTrigger();this.adsHold=0;this.series=0;this.power=0;this.savedEnergy=0;
  this.bloom=0;this.accuracy=0;this.zoom=0;this.lastShot=-5;this.nextShot=0;this.cool=0;
  this.loadState=null;this.swapView=null;resetImpulse(this);
 }
 startReload(continued=false){
  const w=this.weapon;
  if(this.reload>0||this.swapping>0||this.meleeTime>0)return;
  const plan=reloadTiming(w,this.ammo,continued);
  if(plan.duration<=0)return;
  this.loadState={...plan,continued,empty:!this.ammo,ammo:this.ammo,at:this.time,gun:this.gun};
  const state=this.loadState;
  state.beats=markers(w,state);state.cues=feedEvents(w,state);state.index=0;
  this.loadTotal=this.reload=plan.duration;
  this.clearTrigger();this.fx.push({kind:'load',shell:w.shell,heat:this.overheat,gun:this.gun,empty:!this.ammo,continued});
 }
 swap(){
  if(this.swapping>0||this.meleeTime>0)return;
  this.slotOptics[this.slot]=this.optic;
  const old=this.weapon,from={gun:this.gun,weapon:old,optic:this.optic,ammo:this.ammo,zoom:this.zoom,walk:this.walk,overheat:this.overheat,savedEnergy:this.savedEnergy,wind:this.wind,
   loadState:this.loadState,reload:this.reload,loadTotal:this.loadTotal,fireTime:this.lastShot,hand:this.lastHand};
  this.slotState[this.slot]={energy:this.savedEnergy,cool:this.cool,lastShot:this.lastShot,nextShot:this.nextShot,at:this.time,wind:this.wind};
  this.slot=1-this.slot;this.gun=this.slots[this.slot];this.reload=0;this.adsOn=false;
  this.setupGun();
  const state=this.slotState[this.slot],w=this.weapon;
  if(state){
   const age=this.time-state.at;
   if(w.id==='nemesis')this.lastShot=state.lastShot;
   this.savedEnergy=Math.max(0,state.energy-.15*Math.min(age,Math.max(0,this.time-state.lastShot-5)));
   this.nextShot=Math.max(0,state.nextShot);this.wind=Math.max(0,state.wind-age*1.5);
   if(this.overheat&&this.ammo>0){
    const elapsed=Math.max(0,Math.min(age,this.time-state.lastShot-w.handling.coolDelay));
    const cooled=state.cool+elapsed*w.capacity/w.handling.cool;
    this.rounds[this.gun]=Math.min(w.capacity,this.ammo+Math.floor(cooled));
    this.cool=this.ammo===w.capacity?0:cooled%1;
   }
  }
  const timing=swapTiming(old,w);
  this.swapTotal=this.swapping=timing.readyAt;
  this.swapView={...timing,from,at:this.time,end:this.time+Math.max(timing.total,timing.readyAt)};
  this.fx.push({kind:'swap',from:old.gun,gun:this.gun});
 }
 switchOptic(){
  const op=zoomSwap[this.optic];
  if(op==null)return;
  this.c.optic=this.optic=op;this.slotOptics[this.slot]=op;syncConfig(this.c);this.lens.switchTo(this.c);
  this.fx.push({kind:'zoom'});
 }
 switchMode(){
  if(!this.weapon.alt||this.reload||this.swapping||this.meleeTime)return;
  const ratio=this.ammo/this.weapon.capacity;
  this.slotAlt[this.slot]=1-this.slotAlt[this.slot];
  this.setupGun();
  this.rounds[this.gun]=Math.round(ratio*this.weapon.capacity);
  this.swapTotal=this.swapping=this.weapon.handling.prime||.255;
  this.swapView={mode:true,at:this.time,end:this.time+this.swapping,total:this.swapping};
  this.fx.push({kind:'swap',gun:this.gun});
 }
 melee(u){
  if(this.meleeTime||this.swapping)return;
  this.meleeTime=.52;this.meleeDid=false;this.adsOn=false;this.reload=0;this.loadState=null;this.swapView=null;this.clearTrigger();
  this.meleeGuide=!!(u.hasPad&&this.c.meleeComp&&!u.pointer);
  this.fx.push({kind:'punch'});
 }
 tickMelee(dt){
  if(this.meleeTime<=0)return;
  this.meleeTime=this.meleeTime<=dt+1e-9?0:this.meleeTime-dt;
  const ct=this.contact;
  if(ct&&!ct.b.plate&&ct.d<=3.8&&this.meleeGuide&&this.meleeTime>.32&&Math.abs(ct.ax)<.32&&Math.abs(ct.ay)<.38){
   this.yaw=normal(this.yaw+ct.ax*(1-Math.exp(-6*dt)));
   this.pitch=clamp(this.pitch+ct.ay*(1-Math.exp(-5*dt)),-1.49,1.49);
  }
  if(this.meleeDid||this.meleeTime>.32)return;
  this.meleeDid=true;this.stats.melee++;
  if(!ct||ct.d>3.6||ct.err>1.27||ct.b.plate)return;
  const b=ct.b;
  this.impact({w:this.weapon,power:0,melee:true,round:{hit:true}},b,1,b.x,b.center,b.z);
 }
 prepare(dt,u,adsOn){
  const w=this.weapon,id=w.id;
  // Reload, draw and melee can end at the right edge of this slice. The
  // elapsed time still belongs to the action. A shell cancel is immediate.
  const cancelShell=w.shell&&this.ammo>0&&(u.tap||u.shoot);
  const lockedAtStart=this.swapping>0||this.meleeTime>0||(this.reload>0&&!cancelShell);
  if(this.reload>0){
   if(cancelShell){this.reload=0;this.loadState=null}
   else{
    this.reload=this.reload<=dt+1e-9?0:this.reload-dt;
    const load=this.loadState;
    if(load?.cues){
     const phase=1-this.reload/this.loadTotal;
     while(load.index<load.cues.length&&load.cues[load.index][0]<=phase+1e-8){
      const [,cue,hand]=load.cues[load.index++];
      this.fx.push({kind:'mechanism',cue,hand,dual:w.dual,gun:this.gun});
     }
    }
    if(!this.reload){
     this.rounds[this.gun]=Math.min(w.capacity,this.ammo+(this.loadState?.add??w.capacity));
     this.loadState=null;this.cool=0;
     this.series=0;this.bloom=0;this.fx.push({kind:'ready',shell:w.shell});
     if(w.shell&&this.ammo<w.capacity&&!u.shoot)this.startReload(true);
    }
   }
  }
  this.swapping=this.swapping<=dt+1e-9?0:this.swapping-dt;
  const view=this.swapView;
  if(view?.from&&!view.drawn&&this.time>=view.at+view.holster-1e-9){
   view.drawn=true;this.fx.push({kind:'mechanism',cue:'draw',gun:this.gun});
  }
  if(view&&this.time>=view.end-1e-9)this.swapView=null;
  if(this.overheat&&this.ammo&&this.ammo<w.capacity&&this.time-this.lastShot>w.handling.coolDelay){
   this.cool+=dt*w.capacity/w.handling.cool;
   if(this.cool>=1){this.rounds[this.gun]=Math.min(w.capacity,this.ammo+Math.floor(this.cool));this.cool=this.ammo===w.capacity?0:this.cool%1}
  }
  if(!this.ammo&&!this.reload&&!this.swapping&&(this.c.autoReload||w.manual||this.overheat))this.startReload();
  const up=adsOn&&!lockedAtStart&&!this.reload&&!this.swapping&&!this.meleeTime;
  const previousZoom=this.zoom;
  this.zoom=clamp(this.zoom+(up?dt/Math.max(.01,w.zoom):-dt/Math.max(.01,w.zoomOut)),0,1);
  if(this.zoom>1-1e-10)this.zoom=1;
  else if(this.zoom<1e-10)this.zoom=0;
  // A short tap before magnification starts must not restart acceleration.
  // When releasing partway in, only retain unconsumed hip acceleration.
  if(this.c.turnModel&&!up&&this.manualZoom>0&&this.hold){
   this.hold=Math.min(this.hold,this.c.delay+this.c.ramp)*(1-this.lens.response(previousZoom));
  }
  if(!this.c.turnModel)this.manualZoom=null;
  else if(!up||this.zoom<=this.lens.first+1e-10)this.manualZoom=0;
  else if(previousZoom===1)this.manualZoom=1;
  else{
   const mirror=this.lens.sample;
   this.manualZoom=(this.lens.response(previousZoom,mirror)+
    4*this.lens.response((previousZoom+this.zoom)*.5,mirror)+this.lens.response(this.zoom,mirror))/6;
  }
  if(id==='30-30'||id==='peacekeeper'||id==='triple-take'){
   this.power=up&&this.zoom>.82&&this.time-this.lastShot>.095?Math.min(1,this.power+dt/(id==='30-30'?.25:id==='peacekeeper'?.9:.75)):0;
  }
  spreadStep(this,dt);
  if(this.time-this.lastShot>5)this.savedEnergy=Math.max(0,this.savedEnergy-.15*Math.min(dt,this.time-this.lastShot-5));
 }
 shootTick(u,step,once=true){
  const w=this.weapon,pressed=this.buffer>0,queued=this.burstQueue>0,held=u.shoot||pressed||queued;
  this.burstQueue=Math.max(0,this.burstQueue-step);
  this.buffer=Math.max(0,this.buffer-step);
  if(this.meleeTime||this.swapping||this.reload||!this.ammo){
   if(once&&!this.ammo&&u.tap&&!this.reload&&!this.swapping&&!this.meleeTime)this.fx.push({kind:'dry'});
   this.shotHeld=false;return;
  }
  if(w.action==='wind'){
   if(!held)this.wind=Math.max(0,this.wind-step*1.7/w.handling.ramp);
   else if(this.shotHeld)this.wind=Math.min(1,this.wind+step/w.handling.ramp);
   this.shotHeld=held;
  }
  if(w.action==='spin'||w.action==='charge'||w.id==='re-45'&&w.charge){
   if(!held&&!this.burstLeft)this.charge=Math.max(0,this.charge-step*(w.action==='spin'?3:1.7));
   else{
    const live=w.action==='charge'?Math.min(step,Math.max(0,this.time-this.nextShot)):step;
    this.charge=Math.min(1,this.charge+live/Math.max(.02,w.charge));
   }
  }
  if(w.manual){
   if(this.time+1e-9<this.nextShot)return;
   if(held){this.drawing=true;this.charge=Math.min(1,this.charge+step/w.charge)}
   else if(this.drawing){this.drawing=false;this.fire(this.charge);this.charge=0}
   return;
  }
  if(this.time+1e-9<this.nextShot)return;
  if(w.burst>1){
   if(!this.burstLeft){
    if(w.id==='re-45'&&w.charge&&this.charge<.99999)return;
    if(!held)return;
    this.burstLeft=Math.min(w.burst,this.ammo);this.burstQueue=0;
   }
   this.burstLeft--;
  }else if(w.semi?!pressed:!held)return;
  if((w.action==='spin'||w.action==='charge')&&this.charge<.99999)return;
  this.fire(this.power);
  if(w.action==='charge')this.charge=0;
 }
 fire(power=1){
  const w=this.weapon,g=this.gun,stats=this.stats,c=this.c;
  if(!this.ammo)return;
  let dt=this.time-this.lastShot;
  if(dt>Math.max(.36,w.interval*1.65,w.delay+.24))this.series=0;

  const used=Math.min(this.ammo,w.consume);
  this.rounds[g]-=used;this.series++;this.lastShot=this.time;this.buffer=0;
  if(w.id==='nemesis'&&!this.burstLeft)this.savedEnergy=clamp(this.savedEnergy+.165,0,1);
  const gap=intervalAt(w,this.wind,this.burstLeft,this.savedEnergy);
  this.nextShot=this.time+gap;
  stats.shots++;if(w.semi)stats.taps++;
  const pellets=w.id==='30-30'&&this.zoom<.44?7:w.consume===2?used:w.pellets;
  const round={hit:false,id:stats.shots,left:pellets,series:this.series,gun:g,at:this.time},cone=sprayCone(w,this);
  if(this.lesson)recordFire(this,round);
  const angle=this.random()*Math.PI*2,scale=Math.sqrt(this.random())*cone;
  const pattern=pellets>1;
  const error=pattern?(w.id==='30-30'?.36:.08):1;
  const scatter=c.scatter?[0,0]:[Math.cos(angle)*scale*error,Math.sin(angle)*scale*error];
  const traj=trajectory(w,0,power);
  const start=this.shots.length;
  for(let i=0;i<pellets;i++){
   const [ox,oy]=spreadOffset(w,i,this,cone,power,scatter),yaw=this.yaw+ox*rad,pitch=this.pitch+oy*rad;
   const horiz=traj.v*Math.cos(pitch);
   this.shots.push({round,g,w,power,pellets,sx:this.mx,sy:this.eye,sz:this.mz,x:this.mx,y:this.eye,z:this.mz,vx:horiz*Math.sin(yaw),vy:traj.v*Math.sin(pitch),vz:-horiz*Math.cos(yaw),gravity:traj.gravity,rate:traj.rate,age:0});
   stats.bullets++;
  }
  if(this.onLaunch)this.onLaunch(w,round,start);
  this.shotSerial++;
  const idx=!this.grounded?2:this.crouch>.52?1:0;
  this.bloom=Math.min(w.maximum[idx],this.bloom+w.increase[idx]);
  const kick=recoilStep(w,this.series-1,c,c.scatter?null:()=>this.random(),this.pan,this.crouch);
  const hand=w.dual?(this.series-1)%2:0;
  impulse(this,w,gap,kick,hand);
  this.power=0;
  this.fx.push({kind:'fire',gain:w.noise,gun:g,hand,at:this.time,interval:gap,
   dual:w.dual,alt:w.variant,ammo:this.ammo,low:w.capacity>6&&this.ammo<=Math.ceil(w.capacity*.2),
   first:this.series===1,cycle:w.id==='sentinel'||w.id==='kraber'?1:w.id==='peacekeeper'?2:0});
  if(this.ammo===0&&(c.autoReload||w.manual||this.overheat))this.startReload();
 }

 impact(q,b,hit,x,y,z){
  if(this.lesson)recordHit(this,q.round,b);
  const range=q.melee?0:Math.hypot(x-q.sx,y-q.sy,z-q.sz),head=hit===2&&range<=q.w.limit;
  const amount=q.melee?30:q.w.id==='30-30'&&q.pellets===7?Math.round(8*(head?1.25:hit===3?.9:1)):damage(q.w,range,hit,q.power);
  const stats=this.stats;
  if(!q.round.hit){q.round.hit=true;stats.hits++;this.streak++;stats.best=Math.max(this.streak,stats.best);}
  if(head)stats.heads++;
  if(!b.first){
   b.first=true;
   if(this.latencies.length>=512)this.latencies.shift();
   this.latencies.push((this.time-b.spawn)*1000);
  }
  const shield=!b.plate&&b.max<999999&&b.hp>100;
  b.flash=1;b.hp-=amount;b.clipDamage+=amount;
  stats.damage+=amount;this.lastHit=this.time;
  const kill=b.hp<=0;
  this.fx.push({kind:'hit',head,amount,x,y,z,kill,id:b.id,round:q.round,shield,broken:shield&&b.hp<=100});
  if(kill){
   b.live=false;b.when=this.time+(this.kind===5?.145:this.kind===3?.67:.62);
   stats.kills++;stats.switches+=Number(this.kind===3);
   this.fx.push({kind:'down',x:b.x,y:b.center,z:b.z});
   if(this.kind===4&&this.speedNow>2.5)stats.close++;
  }
 }
 bullets(dt){
  for(let i=this.shots.length-1;i>=0;i--){
   const q=this.shots[i],lx=q.x,ly=q.y,lz=q.z;
   q.age+=dt;
   // Keep the launch vector immutable. Integrate from the muzzle on every
   // sample, so a frame split at a firing boundary cannot change the drop.
   const along=travelFactor(q.age,q.rate);
   q.x=q.sx+q.vx*along;q.z=q.sz+q.vz*along;
   q.y=q.sy+q.vy*along-(q.w.manual?arrowDrop(q.age,q.power):gravityDrop(q.age,q.gravity,q.rate,along));
   let remove=false,closest=Infinity,body=null,zone=0;
   const x=q.x-lx,y=q.y-ly,z=q.z-lz,L=Math.hypot(x,y,z);
   if(this.lesson?.cover&&blocked(lx,ly,lz,q.x,q.y,q.z))remove=true;
   if(!remove&&L>1e-9){
    for(const b of this.targets){
     if(!b.live||Math.min(lz,q.z)>b.z+1.06||Math.max(lz,q.z)<b.z-1.06)continue;
     // Estimate age at the target plane, not the end of a low-FPS step.
      const tau=Math.abs(z)>1e-7?clamp((b.z-lz)/z,0,1):.5;
      const width=projectileRadius(q.w,q.age-dt*(1-tau));
      const r=ray(b,lx,ly,lz,x/L,y/L,z/L,L,width);
     if(r&&r.t<closest){closest=r.t;body=b;zone=r.zone}
    }
    if(body){
     remove=true;const f=closest/L;
     const bx=lx+x*f,by=ly+y*f,bz=lz+z*f;
     if(this.kind===2)this.markImpact(bx-body.x,by-body.center,true);
     this.impact(q,body,zone,bx,by,bz);
    }else if(this.kind===2&&z<0){
     const b=this.targets[0];
     if(lz>=b.z&&q.z<b.z&&!q.plane){
      const t=(lz-b.z)/(-z);q.plane=[lx+x*t-b.x,ly+y*t-b.center];
     }
     if(q.plane&&q.z<b.z-.85){this.markImpact(q.plane[0],q.plane[1],false);q.plane=null}
    }
   }
   if(remove||q.z<-248||q.z>12||q.y<.01||q.age>1.55||Math.abs(q.x)>45){
    if(!remove&&q.plane)this.markImpact(q.plane[0],q.plane[1],false);
    if(--q.round.left===0&&!q.round.hit)this.streak=0;
    this.shots[i]=this.shots[this.shots.length-1];this.shots.pop();
   }
  }
 }
 markImpact(x,y,hit){
  this.impacts.push({t:this.time,x,y,hit});
  if(this.impacts.length>48)this.impacts.shift();
 }
 // After the buzzer, only projectiles that already left the muzzle can score.
 // Do not sample buffers, fire, reload, swap or move the camera in this phase.
 finishFlight(dt){
  this.left=0;
  while(dt>1e-9&&this.shots.length){
   const step=Math.min(1/240,dt);
   this.completing+=step;this.time+=step;this.bullets(step);dt-=step;
  }
  if(!this.shots.length)this.done=true;
 }
 advance(dt,u){
  if(this.done||dt<=0)return;
  if(this.duration>0&&this.time>=this.duration-1e-9){
   this.finishFlight(Math.min(.067,dt));return;
  }
  if(this.study)u=this.study.filter(u);
  if(u.adsTap&&this.c.toggle)this.adsOn=!this.adsOn;
  if(this.bench&&u.move.r)u={...u,move:{x:0,y:0,r:0,edge:false}};
  const dry=this.bench||this.study||this.lesson&&!this.lesson.liveFire;
  if(!this.trial&&!dry){
   if(u.swap&&!this.lesson)this.swap();
   if(u.switchMode&&!this.lesson)this.switchMode();
   if(u.melee&&!this.lesson)this.melee(u);
   if(this.c.modeTap&&u.reloadHold){this.loadHold+=dt;if(this.loadHold>.26)this.startReload()}else{this.loadHold=0;if(!this.c.modeTap&&u.reload)this.startReload()}
   if(u.tap){
    const w=this.weapon;
    if(w.burst>1&&this.burstLeft>0&&!this.swapping&&!this.reload)
     this.burstQueue=Math.max(.16,this.nextShot-this.time+(this.burstLeft-1)*w.interval+w.delay+.035);
    else this.buffer=w.burst>1?.165:.09;
   }
  }
  const up=!this.lesson?.trial&&(this.c.toggle?this.adsOn:u.aim);
  if(u.zoomTap&&!this.lesson&&!this.bench&&(this.zoom>.32||up))this.switchOptic();
  this.panInput=0;
  if(u.pointer&&!this.trial){
   const m=.00148*this.c.mouse*.01*mix(1,this.c.mouseAds*.01,this.zoom)/this.lens.ratio(this.zoom);
   const px=u.pointer.x*m,before=this.pitch;
   this.yaw=normal(this.yaw+px);this.pitch=clamp(before-u.pointer.y*m*(this.c.mouseInvert?-1:1),-1.49,1.49);
   this.panInput=px*deg/Math.max(.0001,dt);steer(this,px,this.pitch-before);
  }
  // Process the sampled trigger at the start of the frame. A projectile
  // launched now only experiences recoil from previous discharges.
  if(!this.trial&&!dry&&(u.shoot||this.buffer>0||this.drawing)&&!this.reload&&!this.swapping&&!this.meleeTime&&this.ammo)
   this.shootTick(u,0,true);
  const elapsed=Math.min(.067,dt),quantum=elapsed/Math.max(1,Math.ceil(elapsed*240));
  let remaining=elapsed;
  for(let i=0;remaining>1e-9;i++){
   let step=Math.min(quantum,remaining);
   // Split the rare sub-step containing a release, fire or reload boundary.
   // A 30Hz render loop and a 360Hz render loop now use the same shot times.
   // Start the ADS ramp exactly when the glass engages. At different
   // render rates this event can otherwise move by a full physics slice.
   if(this.c.turnModel&&up&&this.zoom<1&&!this.reload&&!this.swapping&&!this.meleeTime){
    const first=this.lens.first,span=Math.max(.01,this.weapon.zoom);
    const boundary=((this.zoom<first-1e-9?first:1)-this.zoom)*span;
    if(boundary>1e-9&&boundary<step)step=boundary;
   }
   const due=this.nextShot-this.time;
   if(due>1e-9&&due<step)step=due;
   if(this.swapping>1e-9&&this.swapping<step)step=this.swapping;
   if(this.reload>1e-9&&this.reload<step)step=this.reload;
   if(this.meleeTime>1e-9&&this.meleeTime<step)step=this.meleeTime;
   if(this.meleeTime>.32+1e-9&&this.meleeTime-.32<step)step=this.meleeTime-.32;
   if(!up&&this.zoom>0){
    const endZoom=this.zoom*Math.max(.01,this.weapon.zoomOut);
    if(endZoom>1e-9&&endZoom<step)step=endZoom;
   }
   if(this.weapon.charge>0&&this.charge<1&&(u.shoot||this.buffer>0)){
    const rem=(1-this.charge)*this.weapon.charge;
    if(rem>1e-9&&rem<step)step=rem;
   }
   remaining-=step;
   if(this.duration>0&&this.time+step>=this.duration-1e-9){
    this.finishFlight(step+remaining);
    this.time=Math.max(this.duration,this.time);break;
   }
   this.time+=step;
   this.left=this.duration?Math.max(0,this.duration-this.time):this.time;
   const initialZoom=this.zoom;
   this.lens.step(step);this.prepare(step,u,up);
   if(this.trial){this.look(u,step);continue}
   const previousEye=this.eye,m=this.footing;
   m.valid=this.c.turnModel&&this.c.zoneModel&&this.c.targetComp&&u.hasPad&&!u.pointer&&u.st.r>0;
   if(m.valid){
    m.startX=this.mx;m.startZ=this.mz;m.startEye=previousEye;
    m.startVX=this.vx;m.startVZ=this.vz;m.startZoom=initialZoom;
   }
   if(this.lesson)practiceMove(this,u,step);else if(!this.study&&!this.bench)this.move(u,step,i===0,initialZoom);
   this.eyeSpeed=clamp((this.eye-previousEye)/step,-12,12);
   if(this.bench)prepareBench(this,u,step,initialZoom);
   for(const b of this.targets)this.stepBot(b,step);
   this.look(u,step);
   if(this.bench){noteBench(this,u);if(this.done)break;continue}
   if(this.study){this.study.mark(this,u,step);continue}
   if(this.lesson){observe(this,u,step);if(dry)continue}
   this.tickMelee(step);
    impulseStep(this,step);
    // New rounds start at the current instant, with age zero. Only advance
    // earlier projectiles through the time interval that just ended.
    if(this.shots.length)this.bullets(step);
    this.shootTick(u,step,i===0);
   this.elapsedChart+=step;
   if(this.elapsedChart>=2){
    this.history.push(this.stats.damage-this.lastPoints);this.lastPoints=this.stats.damage;
    if(this.history.length>60)this.history.shift();this.elapsedChart-=2;
   }
  }
 }

 result(){
  const s=this.stats,round=Math.round;
  const accuracy=s.shots?s.hits*100/s.shots:0;
  const follow=s.active?100*s.track/s.active:0;
  const secs=Math.max(1,this.duration?Math.min(this.duration,this.time):this.time);
  const score=round((s.damage+(this.kind===5?s.kills*95:s.kills*24))*(.75+accuracy*.0025+follow*.002));
  const chart=this.history.slice();
  if(this.elapsedChart>.03||s.damage>this.lastPoints)chart.push(s.damage-this.lastPoints);
  return {ts:Date.now(),seed:this.seed,drill:this.kind,gun:this.primary,version:2,zoneModel:this.c.zoneModel,assistSec:Math.round(this.helpTime*10)/10,assistArc:Math.round(this.helpArc),fullSec:round(this.fullTime*10)/10,fullSpeed:this.c.fullSpeed,melee:s.melee,tier:this.c.level,duration:this.duration,assist:this.c.assist,score,secs:round(secs),accuracy:round(accuracy*10)/10,follow:round(follow*10)/10,
   shots:s.shots,hits:s.hits,heads:s.heads,kills:s.kills,damage:s.damage,streak:s.best,move:round(s.steps*100/secs),delay:round(median(this.latencies)||0),chart:chart.slice(-46)};
 }
}

// Isolated free-turn meter. Noise thresholds are measurement gates only:
// the simulator always gets the original look-stick sample, even at zero DZ.
export function emptyTurn(){
 return {armed:true,dir:0,idle:0,arc:0,time:0,at90:0,at180:0,result:null};
}
const marks=[45,90,180,360];
export function measureTurn(v,st,speed,dt,transition){
 if(transition){
  v.armed=false;v.dir=v.idle=v.time=v.arc=v.at90=v.at180=0;v.result=null;return;
 }
 const rest=st.r<.035;
 if(rest){
  v.idle+=dt;
  if(v.idle>=.045){
   if(v.dir&&v.arc>=15&&v.arc<=425){
    const target=marks.reduce((a,b)=>Math.abs(v.arc-b)<Math.abs(v.arc-a)?b:a);
    v.result={angle:v.arc,error:v.arc-target,target,time:v.time,at90:v.at90,at180:v.at180,dir:v.dir};
   }
   v.dir=0;v.armed=true;
  }
  return;
 }
 if(v.dir)v.time+=v.idle;
 v.idle=0;
 if(Math.abs(st.y)>.2||v.dir*st.x<-.055){
  v.dir=0;v.armed=false;v.result=null;return;
 }
 if(!v.dir){
  if(!v.armed||Math.abs(st.x)<.05)return;
  v.dir=Math.sign(st.x);v.armed=false;v.result=null;
  v.time=v.arc=v.at90=v.at180=0;
 }
 const before=v.arc;
 v.arc+=speed*dt*v.dir;
 // The flow is sampled in substeps. Interpolate the crossing, not the HUD tick.
 if(before<90&&v.arc>=90&&!v.at90)v.at90=v.time+dt*(90-before)/(v.arc-before);
 if(before<180&&v.arc>=180&&!v.at180)v.at180=v.time+dt*(180-before)/(v.arc-before);
 v.time+=dt;
}

// A target-free return exercise. These thresholds only mark times and
// never change the stick signal, camera, settings, or regular scores.
export const stopGroups=[
 {name:'微调',angles:[3,6,12]},
 {name:'横拉',angles:[15,30,45]},
 {name:'转身',angles:[45,90,180]}
];
const order=[1,-2,3,2,-1,-3,-1,2,-3,-2,1,3];
export const stopCount=order.length;
const returnWindow=.100;
// This transient trace is only allocated after a real push in a stop trial.
// Store a regular time base for the chart. Decimate a long initial sweep
// in place, never the player's release or the final 100 ms.
const plotStep=1/120;
class StopTrace{
 constructor(){
  this.points=[];this.period=plotStep;this.next=0;this.lastPush=0;
 }
 mark(t,y,x){
  const a=this.points,n=a.length;
  if(n&&t<=a[n-3]+1e-8){a[n-3]=t;a[n-2]=y;a[n-1]=x;return}
  a.push(t,y,x);
 }
 sample(start,span,from,to,x){
  const end=start+span;
  while(this.next<=end+1e-9){
   const t=this.next,part=clamp((t-start)/span,0,1);
   this.mark(t,mix(from,to,part),x);
   if(!this.released&&this.points.length===240*3){
    const v=this.points;
    for(let i=0;i<120;i++){v[3*i]=v[6*i];v[3*i+1]=v[6*i+1];v[3*i+2]=v[6*i+2]}
    v.length=360;
    this.period*=2;this.next=this.period*120;
   }else this.next+=this.period;
  }
  this.lastPush=x;
 }
 release(at,angle){
  this.released=true;this.mark(at,angle,this.lastPush);
  this.period=plotStep;this.next=at+plotStep;
 }
}
// A miss counts in units of the actual acceptance window, which differs
// between a 3 degree trim and a 180 degree turn.
export function stopOutlier(results){
 let index=0,worst=-1;
 for(const [i,r] of results.entries()){
  const ratio=Math.abs(r.error)/Math.max(.30,r.target*.05);
  if(ratio>worst){worst=ratio;index=i}
 }
 return index;
}
export function stopReadout(v){
 const slop=Math.max(.3,v.target*.05),at=v.release-v.target;
 if(v.angle<0)return '方向相反。先确认箭头，再水平推杆。';
 if(!v.ok&&Math.abs(at)<=slop)return '松杆时已到位。回中后'+(v.error>0?'继续向前。':'往回偏移。')+'下一杆放松拇指，观察末段。';
 if(v.ok&&Math.abs(at)>slop)return '靠回中后的位移进入容差带。下一杆试着在目标线上松手。';
 if(v.over>slop&&v.error<=slop)return '越过标线后又拉回。下一杆试着一次停住。';
 if(v.ok)return '松杆和最终落点都在容差带内。保持相同的推杆节奏。';
 return v.error>0?'松杆时已越线。下一杆提前一点松手。':'松杆时还没到线。下一杆稍晚松手。';
}


export class StopSeries{
 constructor(index=0,angle=0){
  this.index=stopGroups[index]?index:0;this.group=stopGroups[this.index];
  this.single=this.group.angles.includes(angle)?angle:0;
  this.results=[];this.key=null;this.correct=0;this.done=false;
  this.waiting=true;this.reset();
 }
 reset(){
  this.elapsed=this.neutral=this.moved=this.post=this.drift=this.peak=0;
  this.phase='rest';this.blocked=false;
  const item=order[this.results.length];
  this.trace=null;
  this.target=this.single||this.group.angles[Math.abs(item)-1];this.dir=Math.sign(item);
  this.tolerance=Math.max(.3,this.target*.05);
 }
 step(st,speed,dt,transition,key,pitch){
  if(this.done)return;
  if(this.phase==='show'){
   this.elapsed+=dt;
   if(this.elapsed<.52)return;
   if(this.results.length===stopCount){this.done=true;return}
   this.reset();
  }
  if(transition||this.key!==null&&this.key!==key){
   this.reset();this.blocked=true;return;
  }
  this.blocked=false;
  const quiet=st.r<.035;
  if(this.phase==='rest'){
   this.neutral=quiet?this.neutral+dt:0;
   if(this.neutral<.12)return;
   this.phase='ready';this.vertical=pitch;this.waiting=false;
   this.entry=key;this.moved=0;
   return;
  }
  if(this.phase==='ready'&&this.entry!==key){this.reset();return}
  // Keep the mark fixed even if zero-dead-zone drift moves the sight.
  // The first push fixes the lens for the set. Changing it retries only
  // the pending attempt, without silently mixing ADS and hip measurements.
  this.moved+=this.dir*speed*dt;
  if(this.phase==='ready'){
   if(st.r<.05&&Math.abs(this.moved)<.7)return;
   if(st.r<.05){this.reset();return}
   this.phase='move';this.key=key;this.trace=new StopTrace();
  }
  if(this.phase==='move'){
   if(!quiet){
    this.trace.sample(this.elapsed,dt,this.moved-this.dir*speed*dt,this.moved,(st.x??0)*this.dir);
    this.elapsed+=dt;this.peak=Math.max(this.peak,this.moved);return;
   }
   this.phase='settle';this.release=this.moved-this.dir*speed*dt;
   this.trace.release(this.elapsed,this.release);
  }
  if(this.phase==='settle'){
   const tail=this.moved-this.dir*speed*Math.max(0,this.post+dt-returnWindow);
   this.trace.sample(this.elapsed+this.post,Math.min(dt,returnWindow-this.post),
    this.moved-this.dir*speed*dt,tail,(st.x??0)*this.dir);
   this.drift=Math.max(this.drift,Math.abs(tail-this.release));
   this.post+=dt;
   if(this.post<returnWindow-1e-9)return;
   // The endpoint includes the entire first 100 ms after neutral. Do
   // not classify a player's second correction as hardware snap-back.
   this.moved=tail;
   this.trace.mark(this.elapsed+returnWindow,tail,(st.x??0)*this.dir);
   const error=tail-this.target,ok=Math.abs(error)<=this.tolerance;
   if(ok)this.correct++;
   this.results.push({dir:this.dir,target:this.target,angle:tail,error,ok,
    release:this.release,drift:this.drift,seconds:this.elapsed,trace:this.trace.points,
    over:Math.max(0,this.peak-this.target),vertical:(pitch-this.vertical)*deg});
   this.phase='show';this.elapsed=0;
  }
 }
 summary(){
  if(this.results.length!==stopCount)return null;
  const summarize=a=>({
   hit:a.filter(v=>v.ok).length,bias:median(a.map(v=>v.error)),error:median(a.map(v=>Math.abs(v.error))),
   drift:median(a.map(v=>v.drift)),time:median(a.map(v=>v.seconds)),vertical:median(a.map(v=>Math.abs(v.vertical))),
   overs:a.filter(v=>v.error>0&&!v.ok).length,short:a.filter(v=>v.error<0&&!v.ok).length
  });
  return {all:summarize(this.results),left:summarize(this.results.filter(v=>v.dir<0)),right:summarize(this.results.filter(v=>v.dir>0))};
 }
}

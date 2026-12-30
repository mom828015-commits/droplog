import {swapTiming,reloadTiming,markers,feedEvents} from './handling.js';
import {resetImpulse,steer,effectivePan,impulse,impulseStep,intervalAt} from './dynamics.js';
import {clamp,mix,rad,deg,turnRate,syncConfig} from './controls.js';
import {compatible,zoomSwap,OpticDrive} from './sights.js';
import {weapons,weaponFor,trajectory,travelFactor,gravityDrop,arrowDrop,recoilStep,sprayCone,spreadOffset,damage,projectileRadius,spreadStep} from './armory.js';
import {allocate,place,ray} from './anatomy.js';
import {findContact,assistStep} from './contact.js';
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
  this.stats={shots:0,melee:0,bullets:0,hits:0,heads:0,kills:0,damage:0,track:0,aim:0,active:0,best:0,steps:0,air:0,close:0,switches:0,taps:0};
  this.elapsedChart=0;this.lastPoints=0;this.completing=0;this.done=false;
  this.nextId=1;this.reps=0;
  this.spots=[0,1,2].map(()=>({x:0,z:0}));
  for(let i=0;i<(this.kind===3?3:1);i++)this.spawn(i,true);
  if(this.kind!==5&&this.kind!==3)this.pitch=Math.atan2(this.targets[0].center-this.eye,this.base);
  if(lesson)startSession(this,lesson);
 }
 random(){let x=this.randomState;x^=x<<13;x^=x>>>17;x^=x<<5;this.randomState=x>>>0;return this.randomState/4294967296}
 get weapon(){return this.spec}
 get ammo(){return this.rounds[this.gun]}
 get distance(){const b=this.current||this.targets.find(b=>b.live);return b?Math.round(Math.hypot(b.x-this.mx,b.z-this.mz)):this.base}
 spawn(i,first=false){
  const c=this.c,k=this.kind,old=this.targets[i];
  const zig=this.random()>.5?1:-1;
  const radius=Math.min(11,this.base*.56),size=1;
  const hp=lives[c.life]||[200,185,999999,92,170,1][k];
  let x=0,z=-this.base,y=0;
  if(k===3){x=(i-1)*radius*.87+rnd(this,-.18,.18)*radius;z-=rnd(this,0,Math.min(6,this.base*.45));}
  if(k===5){
   for(let a=0;a<8;a++){
    x=rnd(this,-radius,radius);y=rnd(this,.1,Math.min(4,this.base*.24));
    if(!old||Math.hypot(x-old.x,y-old.y)>radius*.37)break;
   }
   z-=rnd(this,-.1,.12)*this.base;
  }
  if(!first&&(k===0||k===1||k===4))x=zig*rnd(this,1,Math.min(4,radius));
  const b={id:this.nextId++,i,spawn:this.time,x,y,z,homeX:x,homeZ:z,hp,max:hp,live:true,when:0,dir:zig,turn:rnd(this,.34,.76),
   duck:0,duckFor:0,vx:0,vy:0,vz:0,phase:0,lean:0,flash:0,first:false,size,plate:k===5,clipDamage:0};
  allocate(b,this.c);
  b.duck=this.c.stance===1?1:0;place(b,this.mx,this.mz);this.targets[i]=b;
 }
 stepBot(b,dt){
  if(!b.live){if(this.time>=b.when)this.spawn(b.i);return}
  b.flash=Math.max(0,b.flash-dt*8);
  if(this.lesson){
   stepTarget(this,b);b.phase+=Math.abs(b.vx)*dt*2.43;
   place(b,this.mx,this.mz,dt);return;
  }
  if(this.pace){
   const p=this.study?this.study.path(this.time,this.pace):paceAt(this.time,this.pace);
   b.x=p.x;b.vx=p.vx;b.phase+=Math.abs(b.vx)*dt*2.43;
   place(b,this.mx,this.mz,dt);return;
  }
  const k=this.kind;
  if(k===2||k===5||this.c.botStyle===3||this.c.stance===3){
   b.vx=b.vz=0;
   if(this.c.stance===2)b.duck=approach(b.duck,Math.sin(this.time*4)>0?1:0,19,dt);
   place(b,this.mx,this.mz,dt);return;
  }
  b.turn-=dt;b.duckFor-=dt;
  const edge=k===3?Math.min(1.6,this.base*.13):k===0?Math.min(4.3,this.base*.66):Math.min(11,this.base*.5);
  const home=k===3?b.homeX:0;
  if(b.turn<0||(b.x-home)*b.dir>edge){
   b.dir*=-1;
   b.turn=(k===1?rnd(this,.86,2):k===3?rnd(this,.64,1.25):rnd(this,.29,1.05))/this.speed;
   if(this.c.level>=1&&this.random()<(this.c.botStyle===2?.75:.25))b.duckFor=rnd(this,.16,.51);
   if((k===4||this.c.botStyle===2)&&b.y===0&&this.random()<.28)b.vy=4.9;
  }
  b.duck=approach(b.duck,(this.c.stance===1||(this.c.stance===2?Math.sin(this.time*4)>0:b.duckFor>0))&&b.y<=.02?1:0,18,dt);
  const drift=this.c.botStyle===1?.76:this.c.botStyle===4?1.22:1;
  const speed=(k===3?1.8:k===1?4.15:5.22)*this.speed*drift*(1-b.duck*.38);
  b.vx=approach(b.vx,b.dir*speed,k===1?8:18,dt);
  b.vz=(k===4||k===0)?Math.sin(this.time*2+b.id)*1.8*this.speed:0;
  const nz=b.z+b.vz*dt;
  b.x+=b.vx*dt;b.z=clamp(nz,b.homeZ-1,b.homeZ+.95);
  if(b.z!==nz)b.vz=0;
  if(b.y>0||b.vy>0){b.vy-=16*dt;b.y+=b.vy*dt;if(b.y<=0){b.vy=0;b.y=0}}
  b.phase+=Math.abs(b.vx)*dt*2.43;place(b,this.mx,this.mz,dt);
 }
 move(u,dt,once){
  if(once&&u.slideTap&&this.c.crouch)this.duckOn=!this.duckOn;
  const down=this.c.crouch?this.duckOn:u.slide;
  if(once&&u.zoomTap&&this.zoom<.1&&!u.aim&&!this.adsOn)this.sprintOn=true;
  if(u.move.y<.38||down||this.zoom>.1)this.sprintOn=false;
  const sprint=u.sprint||(!this.c.sprintHold&&this.sprintOn);
  let gain=mix(sprint?1.27:1,this.weapon.strafe,this.zoom);
  if(down)gain*=.55;
  if(this.grounded&&down&&this.speedNow>=4.58&&this.time>this.slideReady&&this.crouch<.36){
   this.sliding=.6;this.slideReady=this.time+1.34;this.vx*=1.43;this.vz*=1.43;
  }
  if(once&&u.hop&&this.grounded){this.grounded=false;this.vy=5.4;this.sliding=0;this.fx.push({kind:'jump'});}
  this.sliding=Math.max(0,this.sliding-dt);
  if(!down)this.sliding=0;
  this.crouch=approach(this.crouch,down&&this.grounded?1:0,18,dt);
  const co=Math.cos(this.yaw),si=Math.sin(this.yaw),s=5.36*gain;
  if(this.sliding){this.vx*=Math.exp(-dt*.87);this.vz*=Math.exp(-dt*.87)}
  else{
   const rate=this.grounded?25:2.35;
   this.vx=approach(this.vx,(u.move.x*co+u.move.y*si)*s,rate,dt);
   this.vz=approach(this.vz,(u.move.x*si-u.move.y*co)*s,rate,dt);
  }
  const nx=this.mx+this.vx*dt,nz=this.mz+this.vz*dt;
  this.mx=clamp(nx,-7.7,7.7);
  this.mz=clamp(nz,-Math.min(6,this.base-1.45),5.95);
  if(nx!==this.mx)this.vx=0;
  if(nz!==this.mz)this.vz=0;
  this.speedNow=Math.hypot(this.vx,this.vz);
  if(!this.grounded){
   this.my+=this.vy*dt;this.vy-=16*dt;
   if(this.my<=0){this.my=0;this.vy=0;this.grounded=true;this.fx.push({kind:'land'})}
  }
  this.eye=1.62+this.my-this.crouch*.53;
  this.walk+=this.speedNow*dt*1.9;
 }
 // A private, target-free bench uses the same sampled stick, optics and
 // angular integrator as a live drill. It never records a score.
 startTrial(){
  this.duration=this.left=0;this.targets.length=0;this.pitch=this.yaw=0;
  this.hold=this.adsHold=0;
  this.trial={flick:emptyTurn(),key:-2,x:0,r:0,sign:0,arc:0,elapsed:0,lap:0,laps:0,ready:false,hint:''};
 }
 trialStep(st,edge,speed,dt){
  const v=this.trial,z=this.zoom===1,key=z?this.optic:-1;
  const transition=this.lens.from||this.zoom>0&&!z;
  const delay=z?this.c.adelay+this.c.aramp:this.c.delay+this.c.ramp;
  const hold=z?this.adsHold:this.hold;
  const sign=Math.sign(speed);
  v.x=speed;v.r=st.r;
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
  const help=assistStep(this,u,ct,dt);
  const flip=this.stickX*st.x+this.stickY*st.y<-.22;
  // Hold the rim over tiny contact noise, release on a genuine deflection.
  // No buffering of central motion. A direction reversal starts a new ramp.
  const edge=st.edge||(!flip&&(this.hold>0||this.adsHold>0)&&st.r>=.981);
  const blocked=help.extraFactor<.35;
  const rateZoom=this.manualZoom??this.lens.response(this.zoom);
  // Once the sight is engaged, hip extra speed is no longer accumulating.
  // Letting go of ADS returns the stick to base hip speed immediately, even
  // though the weapon and the optical projection are still lowering.
  this.hold=edge&&!blocked&&(!c.turnModel||rateZoom<1)?(flip?0:this.hold)+dt*1000:0;
  this.adsHold=edge&&!blocked&&(c.turnModel?rateZoom>0:this.zoom>0)?(flip?0:this.adsHold)+dt*1000:0;
  this.stickX=st.x;this.stickY=st.y;
  const rate=turnRate(c,edge===st.edge?st:{...st,edge},rateZoom,this.hold,dt*1000,this.adsHold,blocked?0:help.extraFactor,this.lens.active);
  if(c.turnModel&&this.zoom===1)this.hold=0;
  const hx=rate.x*rad*help.friction+help.x,hy=rate.y*rad*help.friction+help.y;
  this.appliedX=hx*deg;this.appliedY=hy*deg;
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
  this.meleeTime=Math.max(0,this.meleeTime-dt);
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
  if(this.reload>0){
   if(w.shell&&this.ammo>0&&(u.tap||u.shoot)){this.reload=0;this.loadState=null}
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
  const up=adsOn&&!this.reload&&!this.swapping&&!this.meleeTime;
  const previousZoom=this.zoom;
  this.zoom=clamp(this.zoom+(up?dt/Math.max(.01,w.zoom):-dt/Math.max(.01,w.zoomOut)),0,1);
  // A short tap before magnification starts must not restart acceleration.
  // When releasing partway in, only retain unconsumed hip acceleration.
  if(this.c.turnModel&&!up&&this.manualZoom>0&&this.hold){
   this.hold=Math.min(this.hold,this.c.delay+this.c.ramp)*(1-this.lens.response(previousZoom));
  }
  this.manualZoom=this.c.turnModel?(up?this.lens.response((previousZoom+this.zoom)*.5):0):null;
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
  const dry=this.study||this.lesson&&!this.lesson.liveFire;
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
  if(u.zoomTap&&!this.lesson&&(this.zoom>.32||up))this.switchOptic();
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
   const due=this.nextShot-this.time;
   if(due>1e-9&&due<step)step=due;
   if(this.swapping>1e-9&&this.swapping<step)step=this.swapping;
   if(this.reload>1e-9&&this.reload<step)step=this.reload;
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
   this.lens.step(step);this.prepare(step,u,up);
   if(this.trial){this.look(u,step);continue}
   const previousEye=this.eye;
   if(this.lesson)practiceMove(this,u,step);else if(!this.study)this.move(u,step,i===0);
   this.eyeSpeed=clamp((this.eye-previousEye)/step,-12,12);
   for(const b of this.targets)this.stepBot(b,step);
   this.look(u,step);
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

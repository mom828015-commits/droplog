import {clamp,mix,rad,deg,turnRate,syncConfig} from './controls.js';
import {compatible,zoomSwap,OpticDrive} from './sights.js';
import {weapons,weaponFor,trajectory,arrowDrop,recoilStep,sprayCone,spreadOffset,damage} from './armory.js';
import {allocate,place,ray} from './anatomy.js';
import {findContact,assistStep} from './contact.js';
import {startSession,practiceMove,stepTarget,observe,blocked,recordFire,recordHit} from './mastery.js';
export {weapons};

export const drills=[
 ['贴身变向','CLOSE STRAFE','跟住近身急停的靶子，用左摇杆配合右手微调。',7,0],
 ['中距跟枪','SUSTAIN','用一到三倍镜，跟住偶尔回头的横移目标。',24,1],
 ['连射压枪','RECOIL','固定人形靶。打完一梭，观察弹着方向与回正。',32,1],
 ['快速切靶','SWITCH','靶场一次点亮三只目标，击破后立刻转向下一只。',14,2],
 ['移动出枪','MOTION','从两道标线间横移、滑跳，练习落地接枪。',12,0],
 ['单发抢点','PRECISION','打掉亮起的圆心，下一只靶会从不同高低处出现。',19,3]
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
  this.lens=new OpticDrive(this.c);this.adsHold=0;this.stickX=0;this.stickY=0;this.eyeSpeed=0;this.spin=0;this.power=0;
  this.savedEnergy=0;this.cool=0;this.loadHold=0;this.swapTotal=1;this.loadTotal=1;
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
  this.recoilX=0;this.recoilY=0;this.punch=0;this.walk=0;this.bloom=0;this.speedNow=0;this.buffer=0;this.spent=0;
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
   const p=paceAt(this.time,this.pace);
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
  this.trial={key:-2,x:0,r:0,sign:0,arc:0,elapsed:0,lap:0,laps:0,ready:false,hint:''};
 }
 trialStep(st,edge,speed,dt){
  const v=this.trial,z=this.zoom===1,key=z?this.optic:-1;
  const transition=this.lens.from||this.zoom>0&&!z;
  const delay=z?this.c.adelay+this.c.aramp:this.c.delay+this.c.ramp;
  const hold=z?this.adsHold:this.hold;
  const sign=Math.sign(speed);
  v.x=speed;v.r=st.r;
  if(v.key!==key){v.key=key;v.lap=v.laps=0}
  const hint=transition?'等待倍率稳定':!edge?'水平推满视角摇杆':Math.abs(st.y)>.10?'稍微放平摇杆':hold<delay+dt*1000-1e-6?'正在加速':Math.abs(speed)<.01?'水平转速为零':'';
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
  const edge=st.edge||(!flip&&this.hold>0&&st.r>=.981);
  const blocked=help.extraFactor<.35;
  this.hold=edge&&!blocked?(flip?0:this.hold)+dt*1000:0;
  this.adsHold=edge&&!blocked&&this.zoom>0?(flip?0:this.adsHold)+dt*1000:0;
  this.stickX=st.x;this.stickY=st.y;
  const rate=turnRate(c,edge===st.edge?st:{...st,edge},this.lens.response(this.zoom),this.hold,dt*1000,this.adsHold,blocked?0:help.extraFactor,this.lens.active);
  const hx=rate.x*rad*help.friction+help.x,hy=rate.y*rad*help.friction+help.y;
  this.appliedX=hx*deg;this.appliedY=hy*deg;
  const before=this.pitch;
  this.yaw=normal(this.yaw+hx*dt);this.pitch=clamp(before+hy*dt,-1.49,1.49);
  if(this.lesson){this.motionX=hx*dt;this.motionY=this.pitch-before}
  this.spin=Math.hypot(hx,hy)*deg;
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
  this.buffer=0;this.burstLeft=0;this.wind=0;this.charge=0;this.drawing=false;this.pending=false;this.shotHeld=false;
 }
 setupGun(){
  const c=this.c;c.weapon=this.gun;c.alt=this.slotAlt[this.slot];c.optic=compatible(c,this.slotOptics[this.slot]);
  this.optic=c.optic;this.slotOptics[this.slot]=this.optic;syncConfig(c);this.lens.reset(c);
  this.spec=weaponFor(c);this.rounds[this.gun]=Math.min(this.ammo,this.weapon.capacity);
  this.clearTrigger();this.adsHold=0;this.series=0;this.power=0;this.savedEnergy=0;
  this.bloom=0;this.lastShot=-5;this.nextShot=0;
 }
 startReload(){
  const w=this.weapon;
  if(this.reload>0||this.swapping>0||this.ammo>=w.capacity||this.meleeTime>0)return;
  if(this.overheat&&this.ammo>0)return;
  this.loadTotal=this.reload=w.manual?.16:this.overheat?2.2:this.ammo?w.load:w.empty;
  this.clearTrigger();this.fx.push({kind:'load',shell:w.shell,heat:this.overheat});
 }
 swap(){
  if(this.swapping>0||this.meleeTime>0)return;
  this.slotOptics[this.slot]=this.optic;
  const lower=this.weapon.holster;
  this.slot=1-this.slot;this.gun=this.slots[this.slot];this.reload=0;this.adsOn=false;
  this.setupGun();this.swapTotal=this.swapping=(lower+this.weapon.raiseTime)*.54;
  this.fx.push({kind:'swap'});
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
  this.swapTotal=this.swapping=.255;this.fx.push({kind:'swap'});
 }
 melee(u){
  if(this.meleeTime||this.swapping)return;
  this.meleeTime=.52;this.meleeDid=false;this.adsOn=false;this.reload=0;this.clearTrigger();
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
   if(w.shell&&this.ammo>0&&(u.tap||u.shoot)){this.reload=0}
   else{
    this.reload=Math.max(0,this.reload-dt);
    if(!this.reload){
     this.rounds[this.gun]=w.shell?Math.min(w.capacity,this.ammo+(id==='30-30'?2:1)):w.capacity;
     this.series=0;this.bloom=0;this.fx.push({kind:'ready',shell:w.shell});
     if(w.shell&&this.ammo<w.capacity&&!u.shoot)this.startReload();
    }
   }
  }
  this.swapping=Math.max(0,this.swapping-dt);
  if(this.overheat&&this.ammo&&this.ammo<w.capacity&&this.time-this.lastShot>.28){
   this.cool+=dt*w.capacity/1.62;
   if(this.cool>=1){this.rounds[this.gun]=Math.min(w.capacity,this.ammo+Math.floor(this.cool));this.cool%=1}
  }
  if(!this.ammo&&!this.reload&&!this.swapping&&(this.c.autoReload||w.manual||this.overheat))this.startReload();
  const up=adsOn&&!this.reload&&!this.swapping&&!this.meleeTime;
  this.zoom=clamp(this.zoom+(up?dt/Math.max(.01,w.zoom):-dt/Math.max(.01,w.zoomOut)),0,1);
  if(id==='30-30'||id==='peacekeeper'||id==='triple-take'){
   this.power=up&&this.zoom>.82&&this.time-this.lastShot>.095?Math.min(1,this.power+dt/(id==='30-30'?.25:id==='peacekeeper'?.9:.75)):0;
  }
  if(this.time-this.lastShot>w.settle)this.bloom=Math.max(0,this.bloom-dt*w.recovery);
  if(this.time-this.lastShot>1.5)this.savedEnergy=Math.max(0,this.savedEnergy-dt*.155);
 }
 shootTick(u,step,once=true){
  const w=this.weapon,pressed=this.buffer>0,held=u.shoot||pressed;
  this.buffer=Math.max(0,this.buffer-step);
  if(this.meleeTime||this.swapping||this.reload||!this.ammo){
   if(once&&!this.ammo&&u.tap&&!this.reload&&!this.swapping&&!this.meleeTime)this.fx.push({kind:'dry'});
   this.shotHeld=false;return;
  }
  if(w.action==='wind')this.wind=clamp(this.wind+(held?step:-step*1.7)/1.08,0,1);
  if(w.action==='spin'||w.action==='charge'||w.id==='re-45'&&w.charge){
   if(!held&&!this.burstLeft)this.charge=Math.max(0,this.charge-step*(w.action==='spin'?3:1.7));
   else if(this.time>=this.nextShot||w.action==='spin')this.charge=Math.min(1,this.charge+step/Math.max(.02,w.charge));
  }
  if(w.manual){
   if(this.time<this.nextShot)return;
   if(held){this.drawing=true;this.charge=Math.min(1,this.charge+step/w.charge)}
   else if(this.drawing){this.drawing=false;this.fire(this.charge);this.charge=0}
   return;
  }
  if(this.time+1e-9<this.nextShot)return;
  if(w.burst>1){
   if(!this.burstLeft){
    if(w.id==='re-45'&&w.charge&&this.charge<.99999)return;
    if(!held)return;
    this.burstLeft=Math.min(w.burst,this.ammo);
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
  const rollover=this.time-this.nextShot<.0043?Math.max(0,this.time-this.nextShot):0;
  const used=Math.min(this.ammo,w.consume);
  this.rounds[g]-=used;this.series++;this.lastShot=this.time;this.buffer=0;
  if(w.id==='nemesis'&&!this.burstLeft)this.savedEnergy=clamp(this.savedEnergy+.17,0,1);
  const gap=w.action==='wind'?60/(300+600*this.wind):w.burst>1&&!this.burstLeft?(w.id==='nemesis'?mix(.31,.18,this.savedEnergy):w.delay):w.manual?.16:w.action==='charge'?Math.max(.02,w.interval-w.charge):w.interval;
  this.nextShot=this.time+gap-rollover;
  stats.shots++;if(w.semi)stats.taps++;
  const pellets=w.id==='30-30'&&this.zoom<.44?7:w.consume===2?used:w.pellets;
  const round={hit:false,id:stats.shots,left:pellets},cone=sprayCone(w,this);
  if(this.lesson)recordFire(this,round);
  const angle=this.random()*Math.PI*2,scale=Math.sqrt(this.random())*cone;
  const pattern=pellets>1;
  const error=pattern?(w.id==='30-30'?.36:.08):1;
  const scatter=c.scatter?[0,0]:[Math.cos(angle)*scale*error,Math.sin(angle)*scale*error];
  const traj=trajectory(w,1,power);
  for(let i=0;i<pellets;i++){
   const [ox,oy]=spreadOffset(w,i,this,cone,power,scatter),yaw=this.yaw+ox*rad,pitch=this.pitch+oy*rad;
   const horiz=traj.v*Math.cos(pitch);
   this.shots.push({round,g,w,power,pellets,sx:this.mx,sy:this.eye,sz:this.mz,x:this.mx,y:this.eye,z:this.mz,vx:horiz*Math.sin(yaw),vy:traj.v*Math.sin(pitch),vz:-horiz*Math.cos(yaw),gravity:traj.gravity,age:0});
   stats.bullets++;
  }
  this.punch=1;
  const idx=!this.grounded?2:this.crouch>.52?1:0;
  this.bloom=Math.min(w.maximum[idx],this.bloom+w.increase[idx]);
  const kick=recoilStep(w,this.series-1,c,c.scatter?null:()=>this.random(),this.spin,this.crouch);
  let xk=kick.x*rad,yk=kick.y*rad;
  const at=clamp(this.pitch+yk,-1.49,1.49);
  yk=at-this.pitch;
  this.recoilY+=yk;this.recoilX+=xk;
  this.yaw=normal(this.yaw+xk);this.pitch=at;
  this.power=0;
  this.fx.push({kind:'fire',gain:w.noise,gun:g,hand:w.dual?stats.shots%2:0,at:this.time,interval:gap,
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
   q.x+=q.vx*dt;q.z+=q.vz*dt;
   if(q.w.manual)q.y=q.sy+q.vy*q.age-arrowDrop(q.age,q.power);
   else {q.y+=q.vy*dt-.5*q.gravity*dt*dt;q.vy-=q.gravity*dt}
   let remove=false,closest=Infinity,body=null,zone=0;
   const x=q.x-lx,y=q.y-ly,z=q.z-lz,L=Math.hypot(x,y,z);
   if(this.lesson?.cover&&blocked(lx,ly,lz,q.x,q.y,q.z))remove=true;
   if(!remove&&L>1e-9){
    for(const b of this.targets){
     if(!b.live||Math.min(lz,q.z)>b.z+1.06||Math.max(lz,q.z)<b.z-1.06)continue;
     const r=ray(b,lx,ly,lz,x/L,y/L,z/L,L);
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
 advance(dt,u){
  if(this.done||dt<=0)return;
  if(u.adsTap&&this.c.toggle)this.adsOn=!this.adsOn;
  const dry=this.lesson&&!this.lesson.liveFire;
  if(!this.trial&&!dry){
   if(u.swap&&!this.lesson)this.swap();
   if(u.switchMode&&!this.lesson)this.switchMode();
   if(u.melee&&!this.lesson)this.melee(u);
   if(this.c.modeTap&&u.reloadHold){this.loadHold+=dt;if(this.loadHold>.26)this.startReload()}else{this.loadHold=0;if(!this.c.modeTap&&u.reload)this.startReload()}
   if(u.tap)this.buffer=this.weapon.burst>1?.165:.09;
  }
  const up=!this.lesson?.trial&&(this.c.toggle?this.adsOn:u.aim);
  if(u.zoomTap&&!this.lesson&&(this.zoom>.32||up))this.switchOptic();
  if(u.pointer&&!this.trial){
   const m=.00148*this.c.mouse*.01*mix(1,this.c.mouseAds*.01,this.zoom)/this.lens.ratio(this.zoom);
   this.yaw=normal(this.yaw+u.pointer.x*m);this.pitch=clamp(this.pitch-u.pointer.y*m*(this.c.mouseInvert?-1:1),-1.49,1.49);
  }
  const count=Math.max(1,Math.ceil(Math.min(.067,dt)*240)),step=Math.min(.067,dt)/count;
  for(let i=0;i<count;i++){
   this.time+=step;
   if(this.duration>0&&this.time>=this.duration){
    this.left=0;this.completing+=step;this.bullets(step);
    if(this.shots.length===0||this.completing>1.4)this.done=true;
    continue;
   }
   this.left=this.duration?Math.max(0,this.duration-this.time):this.time;
   this.lens.step(step);this.prepare(step,u,up);
   if(this.trial){this.look(u,step);continue}
   const previousEye=this.eye;
   if(this.lesson)practiceMove(this,u,step);else this.move(u,step,i===0);
   this.eyeSpeed=clamp((this.eye-previousEye)/step,-12,12);
   for(const b of this.targets)this.stepBot(b,step);
   this.look(u,step);
   if(this.lesson){observe(this,u,step);if(dry)continue}
   this.tickMelee(step);
   this.punch*=Math.exp(-step*26);
   const recover=this.weapon.burst>1?Math.max(this.weapon.delay+.045,.18):this.weapon.semi?.14:Math.max(.145,this.weapon.interval*1.26);
   if(this.time-this.lastShot>recover||this.swapping){
    const v=1-Math.exp(-step*(this.weapon.kind==='SR'?6.3:9));
    this.yaw=normal(this.yaw-this.recoilX*v);this.pitch=clamp(this.pitch-this.recoilY*v,-1.49,1.49);
    this.recoilX*=1-v;this.recoilY*=1-v;
   }
   this.shootTick(u,step,i===0);this.bullets(step);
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

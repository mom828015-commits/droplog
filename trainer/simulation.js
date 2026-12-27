import {clamp,mix,rad,deg,turnRate,mag} from './controls.js';

export const drills=[
 ['贴身变向','CLOSE STRAFE','跟住近身急停的靶子，用左摇杆配合右手微调。',7,0],
 ['中距跟枪','SUSTAIN','用一到三倍镜，跟住偶尔回头的横移目标。',24,1],
 ['连射压枪','RECOIL','固定人形靶。打完一梭，观察弹着方向与回正。',32,1],
 ['快速切靶','SWITCH','靶场一次点亮三只目标，击破后立刻转向下一只。',14,2],
 ['移动出枪','MOTION','从两道标线间横移、滑跳，练习落地接枪。',12,0],
 ['单发抢点','PRECISION','打掉亮起的圆心，下一只靶会从不同高低处出现。',19,3]
];
export const weapons=[
 {name:'岚 · 冲锋枪',code:'K9',rate:16.4,capacity:26,dmg:13,speed:450,spread:1.28,cone:.092,load:1.5,kx:.155,ky:.32,zoom:.15,noise:.93},
 {name:'逐日 · 步枪',code:'A7',rate:13.3,capacity:28,dmg:14,speed:780,spread:1.75,cone:.07,load:1.9,kx:.16,ky:.345,zoom:.22,noise:.65},
 {name:'燧石 · 霰弹枪',code:'S8',rate:1.18,capacity:6,dmg:13,speed:385,spread:1.5,cone:.86,load:2.35,kx:.44,ky:2.48,zoom:.18,pellets:9,noise:.27},
 {name:'隼 · 单发手枪',code:'P6',rate:3.15,capacity:10,dmg:46,speed:610,spread:.72,cone:.05,load:1.75,kx:.23,ky:1.83,zoom:.16,semi:true,noise:.46}
];
export const lengths=[30,60,90,0],ranges=[0,5,10,15,25,40,65];
export const lives=[0,100,175,225];
const speeds=[.65,.91,1.12,1.31],normal=v=>Math.atan2(Math.sin(v),Math.cos(v));
const rnd=(g,a,b)=>a+(b-a)*g.random();
const median=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),i=(b.length-1)/2;return (b[Math.floor(i)]+b[Math.ceil(i)])*.5};
const approach=(x,target,rate,dt)=>x+(target-x)*(1-Math.exp(-rate*dt));
function nearestBody(x,y,b){
 const r=b.size,top=b.headY;
 if(b.plate)return Math.hypot(x,y-top)<.295*r?2:0;
 const side=x-b.lean*r;
 if((side/.157)**2+((y-top)/.185)**2<=r*r)return 2;
 const u=(y-b.y)/(top-b.y);
 if(u<.008||u>.927)return 0;
 const s=Math.abs(x-b.lean*r*clamp(u*1.5,0,1))/r;
 if(u>.49)return s<(u>.82?.255:.263)?1:0;
 const step=Math.sin(b.phase)*Math.min(1,Math.abs(b.vx)*.24);
 return Math.abs(s-(.092+.13*Math.abs(step))*(1-u*.92))<.115?1:0;
}
function targetShape(b){
 b.headY=b.y+(b.plate?.52:1.69-b.duck*.53+Math.sin(b.phase*2)*Math.min(.023,Math.abs(b.vx)*.004))*b.size;
 b.lean=clamp(b.vx*.021,-.11,.11);
 b.center=b.plate?b.headY:b.y+(b.headY-b.y)*.718;
}
export class Drill {
 constructor(c,seed=37464){
  this.c={...c};this.seed=seed;this.randomState=seed>>>0||1;
  this.time=0;this.duration=lengths[c.duration];this.left=this.duration;
  this.kind=c.drill;this.gun=c.weapon;this.optic=c.optic;
  this.base=ranges[c.distance]||drills[this.kind][3];
  this.speed=speeds[c.level]*c.speed/100;
  this.yaw=0;this.pitch=-.015;this.mx=0;this.mz=0;this.my=0;this.vx=0;this.vy=0;this.vz=0;
  this.eye=1.62;this.crouch=0;this.duckOn=false;this.sliding=0;this.slideReady=0;this.grounded=true;
  this.zoom=0;this.adsOn=false;this.reload=0;this.swapping=0;this.nextShot=0;this.lastShot=-3;this.hold=0;this.series=0;
  this.recoilX=0;this.recoilY=0;this.punch=0;this.walk=0;this.bloom=0;this.speedNow=0;this.buffer=0;this.spent=0;
  this.rounds=weapons.map(w=>w.capacity);
  this.targets=[];this.shots=[];this.fx=[];this.impacts=[];this.landed=[];this.lastHit=-1;this.streak=0;
  this.history=[];this.latencies=[];this.current=null;this.didMove=false;this.guided=false;this.angles=[];this.focus=0;
  this.stats={shots:0,bullets:0,hits:0,heads:0,kills:0,damage:0,track:0,aim:0,active:0,best:0,steps:0,air:0,close:0,switches:0,taps:0};
  this.elapsedChart=0;this.lastPoints=0;this.completing=0;this.done=false;
  this.nextId=1;this.reps=0;
  this.spots=[0,1,2].map(()=>({x:0,z:0}));
  for(let i=0;i<(this.kind===3?3:1);i++)this.spawn(i,true);
  if(this.kind!==5&&this.kind!==3)this.pitch=Math.atan2(this.targets[0].center-this.eye,this.base);
 }
 random(){let x=this.randomState;x^=x<<13;x^=x>>>17;x^=x<<5;this.randomState=x>>>0;return this.randomState/4294967296}
 get weapon(){return weapons[this.gun]}
 get ammo(){return this.rounds[this.gun]}
 get distance(){const b=this.current||this.targets.find(b=>b.live);return b?Math.round(Math.hypot(b.x-this.mx,b.z-this.mz)):this.base}
 spawn(i,first=false){
  const c=this.c,k=this.kind,old=this.targets[i];
  const zig=this.random()>.5?1:-1;
  const radius=Math.min(12,this.base*.56),size=[1.11,1,.975,.91][c.level];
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
  targetShape(b);this.targets[i]=b;
 }
 stepBot(b,dt){
  if(!b.live){if(this.time>=b.when)this.spawn(b.i);return}
  b.flash=Math.max(0,b.flash-dt*8);
  const k=this.kind;
  if(k===2||k===5)return;
  b.turn-=dt;b.duckFor-=dt;
  const edge=k===3?Math.min(1.6,this.base*.13):k===0?Math.min(4.3,this.base*.66):Math.min(11,this.base*.5);
  const home=k===3?b.homeX:0;
  if(b.turn<0||(b.x-home)*b.dir>edge){
   b.dir*=-1;
   b.turn=(k===1?rnd(this,.86,2):k===3?rnd(this,.64,1.25):rnd(this,.29,1.05))/this.speed;
   if(this.c.level>=1&&this.random()<(this.c.botStyle===2?.75:.25))b.duckFor=rnd(this,.16,.51);
   if((k===4||this.c.botStyle===2)&&b.y===0&&this.random()<.28)b.vy=4.9;
  }
  b.duck=approach(b.duck,b.duckFor>0&&b.y<=.02?1:0,18,dt);
  const drift=this.c.botStyle===1?.76:1;
  const speed=(k===3?1.8:k===1?4.15:5.22)*this.speed*drift*(1-b.duck*.38);
  b.vx=approach(b.vx,b.dir*speed,k===1?8:18,dt);
  b.vz=(k===4||k===0)?Math.sin(this.time*2+b.id)*1.8*this.speed:0;
  b.x+=b.vx*dt;b.z=clamp(b.z+b.vz*dt,b.homeZ-1,b.homeZ+.95);
  if(b.y>0||b.vy>0){b.vy-=16*dt;b.y+=b.vy*dt;if(b.y<=0){b.vy=0;b.y=0}}
  b.phase+=Math.abs(b.vx)*dt*2.43;targetShape(b);
 }
 move(u,dt,once){
  if(once&&u.slideTap&&this.c.crouch)this.duckOn=!this.duckOn;
  const down=this.c.crouch?this.duckOn:u.slide;
  let gain=this.zoom>.3?[.84,.53,.79,1][this.gun]:(u.sprint?1.27:1);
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
  this.mz=clamp(nz,-Math.min(6,this.base-3.6),5.95);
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
 getContact(){
  let min=1e4,best=null;
  for(const b of this.targets){
   if(!b.live)continue;
   const x=b.x-this.mx,z=this.mz-b.z,d=Math.hypot(x,z);
   const yaw=Math.atan2(x,z),pitch=Math.atan2(b.center-this.eye,d);
   const ax=normal(yaw-this.yaw),ay=pitch-this.pitch;
   const sizeX=Math.atan2(.45*b.size,d)+.007,sizeY=Math.atan2((b.plate?.43:1.02)*b.size,d)+.005;
   const err=Math.hypot(ax/sizeX,ay/sizeY);
   if(err<min){
    const atX=this.mx+z*Math.tan(this.yaw),atY=this.eye+z*Math.tan(this.pitch)/Math.max(.005,Math.cos(this.yaw));
    min=err;best={b,d,ax,ay,err,on:Math.abs(ax)<.6&&z>0&&nearestBody(atX-b.x,atY,b)!==0,
     omega:((b.vx-this.vx)*z-x*(this.vz-b.vz))/(d*d)};
   }
  }
  return best;
 }
 look(u,dt){
  const c=this.c,st=u.st,contact=this.getContact();
  this.current=contact?.b||null;
  const assistance=contact&&u.hasPad&&!u.pointer&&contact.err<1.12&&contact.d>1.45;
  const strength=assistance?clamp((1.12-contact.err)*2.1,0,1):0;
  const friction=1-c.assist*.01*strength,active=st.r>.032||u.move.r>.16;
  const rot=active&&strength?clamp(contact.omega,-2.7,2.7)*strength*c.adhere*.01:0;
  this.guided=!!(strength&&active&&(c.assist||c.adhere));
  this.hold=st.edge?this.hold+dt*1000:0;
  const rate=turnRate(c,st,this.zoom,this.hold,dt*1000);
  const delta=rate.x*rad*friction+rot;
  this.yaw=normal(this.yaw+delta*dt);this.pitch=clamp(this.pitch+rate.y*rad*dt*friction,-1.49,1.49);
  this.spin=Math.abs(delta)*deg;
  if(contact){
   this.stats.active+=dt;
   if(contact.on)this.stats.track+=dt;
   this.stats.aim+=Math.min(45,Math.hypot(contact.ax,contact.ay)*deg)*dt;
   this.focus=contact.err;
  }
  if(this.speedNow>1.4)this.stats.steps+=dt;
  if(!this.grounded)this.stats.air+=dt;
 }
 startReload(){
  if(this.reload>0||this.swapping>0||this.ammo>=this.weapon.capacity)return;
  this.reload=this.weapon.load;this.fx.push({kind:'load'});
 }
 swap(){
  if(this.swapping>0)return;
  this.gun=(this.gun+1)%4;this.reload=0;this.swapping=.32;this.series=0;this.buffer=0;this.fx.push({kind:'swap'});
 }
 fire(){
  const w=this.weapon,g=this.gun,stats=this.stats;
  if(!this.ammo)return;
  if(this.time-this.lastShot>.34)this.series=0;
  this.rounds[g]--;this.series++;this.lastShot=this.time;
  // Carry a fraction of a physics step forward. Automatic fire must not
  // lose shots because 1 / rate is between display frames.
  const rollover=!w.semi&&this.time-this.nextShot<.0043?Math.max(0,this.time-this.nextShot):0;
  this.nextShot=this.time+1/w.rate-rollover;
  stats.shots++;if(w.semi)stats.taps++;
  const pellets=w.pellets||1,id=stats.shots,round={hit:false,id,left:pellets};
  const jitter=(1+Math.min(1,this.speedNow/5)*.18+(this.grounded?0:.45))*(1-this.crouch*.28);
  const cone=mix(w.spread*(1+this.bloom*.26)*jitter,w.cone*(this.grounded?1:1.5),this.zoom)*this.c.spread*.01;
  for(let i=0;i<pellets;i++){
   const angle=pellets===1?this.random()*Math.PI*2:i*Math.PI*.25+.095*this.series;
   const radius=(pellets===1?Math.sqrt(this.random()):i===0?0:i%2?.94:.69)*rad*cone;
   const yaw=this.yaw+Math.cos(angle)*radius,pitch=this.pitch+Math.sin(angle)*radius;
   const horiz=w.speed*Math.cos(pitch);
   this.shots.push({round,g,x:this.mx,y:this.eye,z:this.mz,vx:horiz*Math.sin(yaw),vy:w.speed*Math.sin(pitch),vz:-horiz*Math.cos(yaw),age:0});
   stats.bullets++;
  }
  this.punch=1;this.bloom=clamp(this.bloom+.25,0,1);
  const sway=Math.sin(.54*this.series+g)*.72+Math.sin(this.series*.235)*.48+rnd(this,-.42,.42);
  const scale=rad*this.c.kick*.01*(1-.24*this.crouch)*(1-Math.min(this.spin/48,1)*.38);
  const yk=w.ky*(this.series<5?1.3:this.series>13?.72:.94)*rnd(this,.9,1.08)*scale,xk=w.kx*sway*scale;
  this.recoilY+=yk;this.recoilX+=xk;
  this.yaw=normal(this.yaw+xk);this.pitch=clamp(this.pitch+yk,-1.49,1.49);
  this.fx.push({kind:'fire',gain:w.noise});
  if(this.ammo===0&&this.c.autoReload)this.startReload();
 }
 impact(q,b,hit,x,y){
  const head=hit===2,amount=Math.round(weapons[q.g].dmg*(head?1.55:1));
  const stats=this.stats;
  if(!q.round.hit){q.round.hit=true;stats.hits++;this.streak++;stats.best=Math.max(this.streak,stats.best);}
  if(head)stats.heads++;
  if(!b.first){
   b.first=true;
   if(this.latencies.length>=512)this.latencies.shift();
   this.latencies.push((this.time-b.spawn)*1000);
  }
  b.flash=1;b.hp-=amount;b.clipDamage+=amount;
  stats.damage+=amount;this.lastHit=this.time;
  const kill=b.hp<=0;
  this.fx.push({kind:'hit',head,amount,x,y,z:b.z,kill,id:b.id});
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
   q.x+=q.vx*dt;q.y+=q.vy*dt-5.5*dt*dt;q.z+=q.vz*dt;q.vy-=11*dt;
   let remove=false;
   if(q.vz<-.01){
    const bTargets=this.targets;
    let closest=Infinity,body=null,zone=0,bx=0,by=0;
    for(const b of bTargets){
     if(!b.live||lz<b.z||q.z>b.z)continue;
     const t=(lz-b.z)/(lz-q.z),x=mix(lx,q.x,t),y=mix(ly,q.y,t);
     const result=nearestBody(x-b.x,y,b);
     if(this.kind===2){
      this.impacts.push({t:this.time,x:x-b.x,y:y-b.center,hit:!!result});
      if(this.impacts.length>48)this.impacts.shift();
     }
     if(result&&t<closest){closest=t;body=b;zone=result;bx=x;by=y}
    }
    if(body){remove=true;this.impact(q,body,zone,bx,by)}
   }
   if(remove||q.z<-93||q.z>12||q.y<=.02||q.age>.42||Math.abs(q.x)>31){
    if(--q.round.left===0&&!q.round.hit)this.streak=0;
    this.shots[i]=this.shots[this.shots.length-1];this.shots.pop();
   }
  }
 }
 advance(dt,u){
  if(this.done||dt<=0)return;
  if(u.adsTap&&this.c.toggle)this.adsOn=!this.adsOn;
  if(u.swap)this.swap();if(u.reload)this.startReload();
  if(u.tap)this.buffer=.09;
  if(u.pointer){
   const m=.00148*this.c.mouse*.01/mix(1,1.31*mag[this.c.optic],this.zoom);
   this.yaw=normal(this.yaw+u.pointer.x*m);this.pitch=clamp(this.pitch-u.pointer.y*m,-1.49,1.49);
  }
  const count=Math.max(1,Math.ceil(Math.min(.067,dt)*240)),step=Math.min(.067,dt)/count;
  for(let i=0;i<count;i++){
   this.time+=step;
   if(this.duration>0&&this.time>=this.duration){
    this.left=0;this.completing+=step;this.bullets(step);
    if(this.shots.length===0||this.completing>.34)this.done=true;
    continue;
   }
   this.left=this.duration?Math.max(0,this.duration-this.time):this.time;
   if(this.reload>0){this.reload=Math.max(0,this.reload-step);if(!this.reload){this.rounds[this.gun]=this.weapon.capacity;this.series=0;this.fx.push({kind:'ready'})}}
   this.swapping=Math.max(0,this.swapping-step);
   if(!this.ammo&&!this.reload&&!this.swapping&&this.c.autoReload)this.startReload();
   const adsOn=(this.c.toggle?this.adsOn:u.aim)&&!this.reload&&!this.swapping;
   this.zoom=clamp(this.zoom+(adsOn?1:-1)*step/this.weapon.zoom,0,1);
   this.move(u,step,i===0);
   for(const b of this.targets)this.stepBot(b,step);
   this.look(u,step);
   this.punch*=Math.exp(-step*26);this.bloom*=Math.exp(-step*2.8);
   if(this.time-this.lastShot>.145){
    const v=1-Math.exp(-step*9);
    this.yaw=normal(this.yaw-this.recoilX*v);this.pitch=clamp(this.pitch-this.recoilY*v,-1.49,1.49);
    this.recoilX*=1-v;this.recoilY*=1-v;
   }
   if(!this.swapping&&!this.reload&&this.time>=this.nextShot&&(this.buffer>0||(!this.weapon.semi&&u.shoot))){
    if(this.ammo>0){this.fire();this.buffer=0}
    else if(this.c.autoReload)this.startReload();
   }
   this.bullets(step);this.buffer=Math.max(0,this.buffer-step);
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
  return {ts:Date.now(),seed:this.seed,drill:this.kind,gun:this.c.weapon,tier:this.c.level,duration:this.duration,assist:this.c.assist,score,secs:round(secs),accuracy:round(accuracy*10)/10,follow:round(follow*10)/10,
   shots:s.shots,hits:s.hits,heads:s.heads,kills:s.kills,damage:s.damage,streak:s.best,move:round(s.steps*100/secs),delay:round(median(this.latencies)||0),chart:chart.slice(-46)};
 }
}

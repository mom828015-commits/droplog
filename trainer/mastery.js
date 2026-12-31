// Offline control practice. The route generator only animates our own target.
// It never writes input or camera angles. Regular drills never allocate a session.
import {clamp,deg,sanitize} from './controls.js';
import {beginTrace,cutPlan,noteFrame,noteShot,noteHit} from './debrief.js';

export const courses=[
 {name:'右杆急停',tag:'PRECISION',distance:18,goal:76,tip:'保持站姿。每次换靶用一次水平推杆完成转向，准星接近胸部时提前收杆，稳定 90 ms。',short:'仅用视角杆，瞄准胸部',metric:'停点'},
 {name:'变向跟踪',tag:'REVERSAL',distance:12,goal:72,tip:'原地跟踪横移目标。目标减速时收杆，变向后反向推杆，缩短准星回到胸部的时间。',short:'目标减速时收杆，变向后反推',metric:'回正'},
 {name:'双杆横移',tag:'STRAFE',distance:7,goal:68,tip:'交替进行同向和反向横移。移动杆控制走位，视角杆修正偏差。主要指标为移动中的胸部在靶时间。',short:'持续横移，用视角杆修正偏差',metric:'回正'},
 {name:'横移压枪',tag:'BURST',distance:21,goal:64,tip:'使用当前武器和瞄具跟踪横移目标。每组连射 4 至 6 发，对比前 3 发和后续弹药的命中率。',short:'瞄准胸部，短连射控制后坐',metric:'回正'},
 {name:'首发转火',tag:'SWITCH',distance:15,goal:67,tip:'黄标出现后转向指定靶，瞄准胸部点射。命中后停止射击。首发命中率按全部亮标轮次计算。',short:'仅射击黄标靶，命中后松开扳机',metric:'首中'},
 {name:'探身回掩',tag:'PEEK',distance:14,goal:65,tip:'从挡板中央按箭头指示探身。命中后立即返回中央绿区，缩短掩体外的暴露时间。',short:'按箭头探身，命中后回掩',metric:'露头'}
];
export const labStart=courses.length;
export const barrier=Object.freeze({half:.76,z:-1.86,depth:.16,height:2.32});
// Continuous segment / slab test shared by visibility and moving projectiles.
// A fast shot can cross both faces within a single simulation step.
export function blocked(x,y,z,tx,ty,tz){
 const {half,z:mid,depth,height}=barrier;
 if(Math.max(z,tz)<mid-depth/2||Math.min(z,tz)>mid+depth/2)return false;
 let lo=0,hi=1;
 for(let k=0;k<3;k++){
  const a=k===0?x:k===1?y:z,v=(k===0?tx:k===1?ty:tz)-a;
  const min=k===0?-half:k===1?0:mid-depth/2,max=k===0?half:k===1?height:mid+depth/2;
  if(Math.abs(v)<1e-10){if(a<min||a>max)return false;continue}
  const s=(min-a)/v,t=(max-a)/v;
  lo=Math.max(lo,Math.min(s,t));hi=Math.min(hi,Math.max(s,t));
  if(lo>hi)return false;
 }
 return true;
}
export const sets=['入门','稳定','进阶','高速','极限'];
// Calibrated for this comparison only. Never inserted into the user's slots.
export const VIDEO_WIDTH=230;
export const labNames=['近身 · 标准 2–1','近身 · ALC 50 / 30','视频 · 标准 1–2','视频 · ALC 50 / 50','当前手感','同速 ALC'];
export const unitSeconds=45;
export const attemptLimit=96;
const times=[1.25,1.1,1,.88,.77],speeds=[.62,.8,1,1.12,1.24];
export function practiceRun(config,id,level=0,raw=false,seed=1731){
 const trial=id>=labStart,index=id-labStart;
 if(!Number.isInteger(id)||id<0||index>=labNames.length||!Number.isInteger(level)||level<0||level>4)throw new RangeError('Training selection');
 const c={...config,drill:1,duration:3,stance:0,botStyle:3,distance:3,life:5,hpLabel:0};
 const distance=trial?(index<2?2.8:5.36):courses[id].distance;
 if(trial){
  Object.assign(c,{assistGuide:2,stickGuide:1});
  if(index<=3){
   Object.assign(c,{zoneModel:1,targetComp:1,zoneNear:10,assistHip:1,assistHighHip:1,compStyle:0,assist:30,adhere:30,fullSpeed:27,bubble:100,body:0,alcWidth:index===3?VIDEO_WIDTH:100,baseCurve:0,baseDead:0,scale:100,vertical:100,moveZone:0,moveDead:12,alc:index%2,cutoffScale:100,standardOptic:0,useOptic:0,responseCal:0,
    look:index<2?2:1,zoom:index<2?1:2,dead:0,outer:2,expo:0,yaw:50,pitch:index===1?30:50,extra:250,extraY:250,ramp:0,delay:0,hipReach:33});
   if(index===1){c.extra=0;c.extraY=0}
  }
  if(index===5){c.alc=1;c.expo=config.expo}
 }else{
  if(raw)c.targetComp=0;
  c.assistGuide=0;
 }
 return {id,level,trial,switching:id===4,cover:id===5,liveFire:id>=3&&!trial,raw:!c.targetComp,seed:seed>>>0||1,c:sanitize(c),distance,duration:trial?0:unitSeconds,name:trial?labNames[index]:courses[id].name};
}
function randomizer(seed){
 let v=seed;
 return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296};
}
// Durations and positions are generated once, never from a frame counter.
// The integral of the velocity ramp is continuous at both ends of each leg.
export function routeFor(run){
 const next=randomizer(run.seed),id=run.id,level=run.level;
 const route=[];let t=0,x=0,sign=next()>.5?1:-1;
 if(run.switching||run.cover){
  const count=(run.cover?10:16)+level*(run.cover?2:3),hold=unitSeconds/count;
  let i=1,repeats=1;
  for(let n=0;n<count;n++){
   // Alternate which side is signalled, with short irregular repeats.
   if(n&&(repeats>=2||next()<.64)){sign*=-1;repeats=1}else if(n)repeats++;
   const prev=i;
   i=(i+(next()>.5?1:2))%3;
   if(n>1&&i===route[n-2].index&&prev===route[n-3]?.index)i=3-prev-i;
   route.push({t:n*hold,hold,sign,index:run.cover?0:i,y:0,shots:0,hits:0,exposed:0});
  }
  return route;
 }
 const max=[2.3,4.4,3.1,4.9][id],height=randomizer(run.seed^0xb432ae5);
 let duck=0;
 while(t<unitSeconds){
  const hold=(id===0?1.64+next()*.32:id===1?.52+next()*.64:id===2?.45+next()*.6:.8+next()*.85)*times[level];
  // Height changes use the rig's crouch rather than raising both feet.
  const nextDuck=id===0?next()*(.21+level*.195):level>=2&&height()<.16+.07*level?1:0;
  const v=(id===1?4.8:id===2?4.58:4.18)*speeds[level]*(.74+next()*.33);
  const rise=Math.min(.13,hold*.23);
  let to=id===0?sign*max*(.22+next()*.78)*(.74+.15*level):clamp(x+sign*v*(hold-rise),-max,max);
  if(id===0&&level>=2&&height()<.43){
   const near=clamp(x+(height()<.5?-1:1)*(.54+height()*.63),-max,max);
   if(Math.abs(x-near)>.45)to=near;
  }
  // A close flick can otherwise land on the previous chest or even overlap it.
  if(id===0&&Math.abs(to-x)<.48)to=x+(x>0?-1:1)*.62;
  route.push({t,x,to,duck,nextDuck,rise,hold});x=to;duck=nextDuck;t+=hold;sign=x>=max?-1:x<=-max?1:-sign;
 }
 return route;
}
// Different seeds can still produce the same sequence of left/right cues.
// Ignore the unused target index in cover practice and the unused peek side
// in switch practice. The physically relevant route is what must change.
export function routeKey(row){
 const {id,level,seed}=row;
 if(id<4)return String(seed);
 const cover=id===5;
 const plan=routeFor({id,level,seed,cover,switching:!cover});
 return plan.map(a=>cover?Number(a.sign>0):a.index).join('');
}
export function newRoute(row,seed){
 let next=seed>>>0||1;
 const prev=routeKey(row);
 for(let n=0;n<64;n++){
  if(next!==row.seed&&routeKey({...row,seed:next})!==prev)return next;
  next=(Math.imul(1664525,next)+1013904223)>>>0||1;
 }
 // Deterministically find a different first cue even with a repeated random source.
 for(const candidate of [1,61783,42357912,138163531,39546256,1919144,712434713]){
  if(routeKey({...row,seed:candidate})!==prev)return candidate;
 }
 throw new Error('Unable to vary route');
}
export function legAt(leg,t,point){
 const a=clamp(t-leg.t,0,leg.hold),k=leg.rise;
 const v=(leg.to-leg.x)/(leg.hold-k);
 const pos=a<k?a*a/(2*k):a>leg.hold-k?leg.hold-k-(leg.hold-a)**2/(2*k):a-k*.5;
 point.x=leg.x+pos*v;point.vx=v*Math.min(1,a/k,(leg.hold-a)/k);return point;
}
export function startSession(g,run){
 g.base=run.distance;g.duration=g.left=run.duration;
 g.lesson={...run,plan:run.trial?[]:cutPlan(routeFor(run),run.slice),leg:-1,elapsed:0,on:0,valid:0,tracking:0,
  same:0,counter:0,along:0,opposite:0,strings:[0,0,0,0,0],series:[0,0],hitSeries:[0,0],
  fail:0,events:0,overshot:0,times:[],totalErr:0,steady:0,stick:0,slide:0,paired:0,laps:0,turn:0,vel:0,mid:0,
  samples:[],nextSample:0,error:0,tip:'',firstStable:false,
  focus:0,hidden:false,ready:false,behind:0,visTime:0,safe:false,returns:0,firsts:0,correct:0};
 beginTrace(g.lesson);
 const b=g.targets[0];b.z=b.homeZ=-g.base;b.x=b.homeX=0;
 if(run.switching){
  g.spawn(1,true);g.spawn(2,true);
  // All three models share the same base range, but retain their own hitboxes.
  const off=(11+run.level*4.25)/deg;
  for(const body of g.targets){
   const a=(body.i-1)*off;
   body.x=body.homeX=g.base*Math.sin(a);body.z=body.homeZ=-g.base*Math.cos(a);
  }
 }
 if(!run.trial)for(const body of g.targets)stepTarget(g,body);
 g.pitch=Math.atan2(b.center-g.eye,g.base);
}
// The lab constrains translation to an annulus, leaving yaw entirely manual.
// There is no automatic correction when a player loses the dummy.
export function practiceMove(g,u,dt){
 const l=g.lesson;
 if(l.trial){
  const v=l.vel,to=5.36*u.move.x;
  l.vel+=(to-v)*(1-Math.exp(-25*dt));
  const travel=to*dt+(v-l.vel)/25;
  l.turn+=travel/l.distance;
  const co=Math.cos(l.turn),si=Math.sin(l.turn);
  g.mx=l.distance*si;g.mz=l.distance*(co-1);
  g.vx=l.vel*co;g.vz=-l.vel*si;g.speedNow=Math.abs(l.vel);
  g.walk+=g.speedNow*dt*1.9;
  l.laps+=Math.abs(travel)/(2*Math.PI*l.distance);return;
 }
 if(l.id===2||l.cover){
  const v=5.36*(1-g.zoom+g.zoom*g.weapon.strafe);
  const start=g.vx,to=u.move.x*v;
  g.vx+=(to-start)*(1-Math.exp(-25*dt));
  const bound=l.cover?2.28:4.3;
  const x=g.mx+to*dt+(start-g.vx)/25;g.mx=clamp(x,-bound,bound);
  if(g.mx!==x)g.vx=0;
  g.speedNow=Math.abs(g.vx);g.walk+=g.speedNow*dt*1.9;
 }
}
function closeLeg(l){
 if(l.leg<0||l.elapsed<.22||l.trial)return;
 l.events++;
 // Commit time and denominator atomically. The unfinished tail of a
 // timed route must not produce a median when that leg is not counted.
 if(!l.firstStable)l.fail++;
 else l.times.push(l.notes[l.leg].settled);
 if(l.passed)l.overshot++;
}
export function stepTarget(g,b){
 const l=g.lesson;
 if(l.trial||b.i!==0)return;
 const plan=l.plan;
 if(l.leg<0||l.leg+1<plan.length&&g.time>=plan[l.leg+1].t){
  closeLeg(l);l.leg++;l.elapsed=l.steady=0;l.firstStable=l.passed=false;l.side=0;
  l.focus=plan[l.leg].index||0;
  l.ready=l.behind>=.09;
 }
 const leg=plan[l.leg];
 if(l.switching)return;
 if(l.cover){
  const w=.74+l.level*.21,t=g.time+(l.slice?.start||0);
  b.x=.84*Math.sin(t*w);b.vx=.84*w*Math.cos(t*w);
  l.hidden=blocked(g.mx,g.eye,g.mz,b.x,b.center,b.z);
  l.safe=l.hidden&&Math.abs(g.mx)<.52;
 }else if(l.id===0){b.x=leg.to;b.vx=0;b.duck=leg.nextDuck;b.cv=0}
 else{
  legAt(leg,g.time,b);
  const z=clamp((g.time-leg.t)/.19,0,1);
  b.duck=leg.duck+(leg.nextDuck-leg.duck)*z*z*(3-2*z);
 }
}
function percentile(a,p){
 if(!a.length)return null;
 return [...a].sort((x,y)=>x-y)[Math.ceil(p*a.length)-1];
}
const pct=(a,b)=>Math.round(Math.min(1,a/(b||1))*100);
// Tag at the trigger, credit at the impact. Never transfer an in-flight
// round to a new cue. A shotgun blast counts as one shot even at the edge.
export function recordFire(g,round){
 const l=g.lesson;
 if(l?.liveFire)noteShot(g,round);
 if(l?.id===3){
  l.strings[Math.min(4,Math.floor(g.time/9))]++;
  round.segment=Number(g.series>3);l.series[round.segment]++;return;
 }
 if(!l?.cover&&!l?.switching)return;
 const cue=l.plan[l.leg];
 cue.shots++;
 round.cue=cue;round.first=cue.shots===1;round.at=l.elapsed;
 round.allowed=l.switching||l.ready&&!l.hidden&&g.mx*cue.sign>0;
 if(!round.allowed)cue.wrong=true;
}
export function recordHit(g,round,b){
 if(g.lesson?.id===3&&round.segment!=null&&!round.hit){noteHit(round);g.lesson.hitSeries[round.segment]++;return}
 const cue=round.cue;
 if(!cue||round.credited)return;
 if(b.i!==cue.index){cue.wrong=true;return}
 if(!round.allowed)return;
 noteHit(round);round.credited=true;cue.hits++;g.lesson.correct++;
 if(!cue.hit){
  cue.hit=true;cue.first=round.first;cue.hitAt=round.at;
  if(cue.first)g.lesson.firsts++;
  if(g.lesson.cover&&g.lesson.plan[g.lesson.leg]===cue&&g.lesson.safe&&g.lesson.behind>=.09){cue.back=true;g.lesson.returns++}
 }
}
function peek(g,l,dt){
 const cue=l.plan[l.leg];
 l.behind=l.safe?l.behind+dt:0;
 if(l.behind>=.09){
  l.ready=true;
  if(cue.hit&&!cue.back){cue.back=true;l.returns++}
 }
 if(!l.hidden){cue.exposed+=dt;l.visTime+=dt}
 const side=cue.sign<0?'左':'右';
 return cue.back?'已回掩，等待提示':!l.ready?'返回挡板中央':cue.hit?'已命中，松开扳机并回掩':
  l.hidden?'从'+side+'边探身':g.mx*cue.sign<0?'换到'+side+'侧再开火':'短点射，命中后回掩';
}
function cueSummary(l,shots){
 const count=l.plan.length;
 const hits=l.plan.reduce((n,a)=>n+a.hits,0),good=l.plan.filter(a=>a.hit);
 const first=pct(good.filter(a=>a.first).length,count);
 const clean=pct(good.filter(a=>!a.wrong).length,count);
 const back=pct(good.filter(a=>a.back).length,count);
 const precise=pct(hits,shots),reached=pct(good.length,count);
 const values=good.map(a=>Math.round((l.cover?a.exposed:a.hitAt)*1000));
 const fast=l.plan.reduce((n,a)=>n+(a.hit&&(!l.cover||a.back)?
  clamp(1-((l.cover?a.exposed:a.hitAt)-(l.cover?.54:.30))/(l.cover?1.75:1.14),0,1):0),0)/count*100;
 // Limit the value of holding the trigger across signals. Automatic bursts
 // of up to five and single shots have the same ceiling.
 const trigger=pct(l.plan.reduce((n,a)=>n+Math.min(5,a.shots),0),shots);
 const grade=(l.cover?.38*back+.20*precise+.17*clean+.25*fast:.34*first+.24*precise+.18*reached+.24*fast)*(.55+.45*trigger/100);
 return {cues:count,good:good.length,wrong:l.plan.filter(a=>a.wrong).length,first,back,precise,reached,fast:Math.round(fast),
  median:percentile(values,.5),p90:percentile(values,.9),trigger,grade:Math.round(grade)};
}
export function observe(g,u,dt){
 const l=g.lesson,ct=l.switching?l.focusContact:g.contact;if(!ct)return;
 const eye=u.st,hand=u.hasPad&&!u.pointer;
 l.elapsed+=dt;
 if(hand)l.valid+=dt;
 if(hand&&eye.r>.065)l.stick+=dt;
 // Contact is evaluated before turning. Record the reticle AFTER this
 // input, without doing a second set of ray tests or feeding it back into aim.
 let ax=ct.ax-(g.motionX||0);
 if(Math.abs(ax)>Math.PI)ax+=ax>0?-2*Math.PI:2*Math.PI;
 const ay=ct.ay-(g.motionY||0),dx=ax*ct.d,dy=ay*ct.d;
 l.error=ax*deg;
 const shift=Math.abs(g.vx)>.85,moving=hand&&shift;
 if(moving)l.slide+=dt;
 if(l.trial){
  if(hand&&Math.abs(l.vel)>1&&eye.r>.2){
   l.paired+=dt;l.totalErr+=Math.abs(l.error)*dt;
   if(Math.abs(dx)<.12)l.mid+=dt;
  }
  l.tip=!hand?'连接手柄，双杆水平向内推':l.id<labStart+2&&Math.abs(l.vel)>3.64?'近身对照　移动杆 60%，视角杆满杆':Math.abs(l.vel)<1?(l.id<labStart+2?'移动杆 60%，视角杆反向满杆':'双杆水平反向输入'):
   l.vel*eye.x>=0?'双杆方向应相反':Math.abs(l.error)>25?'目标超出范围，按查看键重置':g.zones?.direction?'观察过中线后的减速':'观察完整减速区的外沿';
  return;
 }
 // Error is in body-relative world coordinates, not a count of frames.
 const wide=.19*ct.b.wide,tall=.238*ct.b.size;
 const e=Math.hypot(dx/wide,dy/tall);
 const inBand=e<=1&&hand&&!l.hidden;
 if(inBand)l.on+=dt;
 if(inBand&&(l.id!==2||moving))l.tracking+=dt;
 const relative=l.id===2&&moving&&Math.abs(ct.b.vx)>.85?Math.sign(ct.b.vx*g.vx):0;
 noteFrame(g,l,u,dt,-dx/wide,-dy/tall,hand,inBand,moving,relative);
 if(relative){
  if(relative>0){l.same+=dt;if(inBand)l.along+=dt}
  else{l.counter+=dt;if(inBand)l.opposite+=dt}
 }
 l.totalErr+=Math.min(90,Math.hypot(ax,ay)*deg)*dt;
 if(!l.firstStable){
  if(Math.abs(dx)>.12&&l.side===0)l.side=Math.sign(dx);
  if(hand&&!l.passed&&l.side&&dx*l.side< -wide&&g.appliedX*l.side>0&&eye.r>.04){
   l.passed=true;const leg=l.notes[l.leg];leg.over=true;leg.at=g.time;
  }
  // Turning dummies start near rest. Measure the recovery after the
  // initial acceleration, rather than awarding a hit on the first frame.
  const wait=l.id>0&&l.id<4?.09:0;
  l.steady=inBand&&l.elapsed>=wait?l.steady+dt:0;
  if(l.steady>=.09){
   l.firstStable=true;
   l.notes[l.leg].settled=Math.round(Math.max(0,l.elapsed-l.steady)*1000);
  }
 }
 if(g.time+1e-6>=l.nextSample){
  l.samples.push(Math.round(clamp(l.error,-12,12)*10));l.nextSample+=.25;
 }
 l.tip=!hand?'请用手柄完成训练':l.id===2&&!shift?'持续横移，到达边界后换向':
  l.id===3&&!g.stats.shots?'跟踪目标胸部，短连射':courses[l.id].short;
 if(l.cover){
  const hint=peek(g,l,dt);
  if(hand)l.tip=hint;
 }else if(l.switching&&hand){
  const cue=l.plan[l.leg];
  l.tip=cue.hit?'已命中，松开扳机等待黄标':cue.wrong?'目标错误，按黄标转火':courses[l.id].short;
 }
}
export function sessionResult(g){
 const l=g.lesson;if(!l||l.trial||l.slice)return null;
 if(l.report)return l.report;
 closeLeg(l);
 const total=Math.max(Math.min(g.time,unitSeconds),.001),s=g.stats;
 const track=pct(l.on,total),move=pct(l.slide,total);
 const acquire=pct(l.events-l.fail,l.events),settle=percentile(l.times,.5),tail=percentile(l.times,.9);
 const over=pct(l.overshot,l.events),acc=pct(s.hits,s.shots);
 const control=pct(l.tracking,total);
 const cue=l.switching||l.cover?cueSummary(l,s.shots):null;
 const score=Math.min(100,Math.round(cue?cue.grade:l.id===3?.38*track+.42*acc+.2*acquire:
  l.id===2?.78*control+.22*acquire:.53*track+.32*acquire+.15*acquire*(1-over/100)));
 const reason=total<unitSeconds-.02?'训练未满 45 秒，本轮未计分':l.valid<total*.95?'手柄输入不足，专项训练需全程使用手柄':
  l.stick<.35?'视角杆有效输入不足，请手动跟踪目标':l.id===2&&l.slide+1e-6<total*.12?'横移时间占比需达到 12%':
  l.cover&&l.slide+1e-6<total*.06?'横移时间不足，按提示探身并回掩':l.id===3&&(s.shots<8||l.strings.filter(n=>n>0).length<3)?'至少射击 8 发，覆盖 3 个不同的 9 秒时段':
  cue&&l.plan.filter(a=>a.shots>0).length<Math.ceil(cue.cues*.4)?'开火轮次需达到提示总数的 40%':'';
 const enough=!reason&&l.events>0;
 l.report={revision:4,id:l.id,level:l.level,seed:l.seed,raw:l.raw,ts:Date.now(),score:enough?score:0,valid:enough,reason,acc,move,track,control,acquire,
  cue,split:l.id===2?[l.same>=.5?pct(l.along,l.same):null,l.counter>=.5?pct(l.opposite,l.counter):null]:
   l.id===3?l.series.map((n,i)=>n?pct(l.hitSeries[i],n):null):null,
  events:l.events,failed:l.fail,over,settle,tail,shots:s.shots,hits:s.hits,error:Math.round(l.totalErr*100/total)/100,samples:l.samples.slice(0,180)};
 return l.report;
}
export function validAttempt(r){
 return !!(r&&r.valid===true&&typeof r.raw==='boolean'&&Number.isInteger(r.id)&&r.id>=0&&r.id<courses.length&&Number.isInteger(r.level)&&r.level>=0&&r.level<=4&&
  ([2,3].includes(r.id)?Array.isArray(r.split)&&r.split.length===2&&r.split.every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=100):r.split===null)&&
  (r.id<4?!r.cue:r.cue&&['cues','good','wrong','first','back','precise','reached','fast','grade','trigger'].every(k=>Number.isInteger(r.cue[k])&&r.cue[k]>=0&&r.cue[k]<=100)&&
   ['median','p90'].every(k=>r.cue[k]===null||Number.isInteger(r.cue[k])&&r.cue[k]>=0&&r.cue[k]<=45000))&&
  ['ts','seed','events','shots','hits','failed','error'].every(k=>Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1e15)&&
  ['score','track','acc','over','move','control','acquire'].every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=100)&&
  ['settle','tail'].every(k=>r[k]===null||Number.isFinite(r[k])&&r[k]>=0&&r[k]<=45000)&&typeof r.group==='string'&&r.group.length<3200&&
  Array.isArray(r.samples)&&r.samples.length<=180&&r.samples.every(n=>Number.isInteger(n)&&Math.abs(n)<=120));
}
export function advanceLevel(rows,id){
 const group=rows.filter(r=>r.id===id);
 if(!group.length)return 0;
 const last=group[0],pair=group.slice(0,2).filter(r=>r.level===last.level);
 const different=pair.length===2&&pair[0].revision===pair[1].revision&&routeKey(pair[0])!==routeKey(pair[1]);
 const high=different&&pair.every(r=>r.score>=courses[id].goal);
 const low=different&&pair.every(r=>r.score<42);
 return clamp(last.level+(high?1:low?-1:0),0,4);
}
export function nextCourse(rows){
 const todo=courses.map((_,i)=>rows.find(r=>r.id===i));
 const missing=todo.indexOf(undefined);if(missing>=0)return missing;
 // Two successive low results should not make the other drills disappear.
 const due=todo.findIndex(r=>rows.indexOf(r)>=8);if(due>=0)return due;
 const grade=todo.map((r,i)=>r.score-courses[i].goal+12*r.level);
 return grade.indexOf(Math.min(...grade));
}

// Report recorded values and a single adjustment. Missing directional samples are not failures.
export function courseFeedback(r){
 if(!r.valid)return r.reason||'有效片段不足，本轮未计分。';
 const goal=courses[r.id].goal,c=r.cue;
 if(c){
  if(!c.good)return r.id===5?'本轮未命中。按箭头从指定侧探身，瞄准胸部后点射。':'本轮未命中。黄标出现后，将准星移至指定靶胸部再开火。';
  if(c.wrong>2)return r.id===5?
   '有 '+c.wrong+' 轮在遮挡中或非指定侧开火。回到中央绿区后按箭头探身。':
   '有 '+c.wrong+' 轮误击其他目标。转火时松开扳机，确认黄标后再开火。';
  if(c.trigger<70)return '本轮共 '+r.shots+' 发。每次提示控制在 1 至 5 发，命中后松开扳机。';
  if(r.id===5&&c.back<60)return '命中并回掩率 '+c.back+'%。命中后反向横移，待白线进入中央绿区。';
  if(r.id===4&&c.first<65)return '首发命中率 '+c.first+'%。转火接近胸部时减小视角杆推量，准星稳定后点射。';
  if(r.id===5&&c.median!=null&&c.median>1250)return '暴露时间中位数 '+c.median+' ms。探身前预瞄，命中后立即回掩。';
  if(r.score>=goal)return '本轮达到 '+goal+' 分目标。保持当前配置，换路线复测。';
  return r.id===5?'命中 '+c.good+'/'+c.cues+' 轮。每轮从中央绿区出发，命中后原路返回。':
   '首发命中率 '+c.first+'%。优先保持首发精度，再缩短从亮标到开火的时间。';
 }
 if(r.id===2){
  const [along,against]=r.split;
  if(along==null||against==null){
   const missing=along==null?(against==null?'同向、反向':'同向'):'反向';
   return missing+'横移样本不足 0.5 秒。目标移动时，交替练习同向和反向横移。';
  }
  if(r.move<60)return '横移时间占比 '+r.move+'%。持续横移至边界后换向，视角杆修正水平偏差。';
  if(against+12<along)return '反向横移的在靶率低 '+(along-against)+' 个百分点。反向时加大跟枪幅度，目标减速时收杆。';
  if(along+12<against)return '同向横移的在靶率低 '+(against-along)+' 个百分点。用移动杆匹配靶速，视角杆仅作微调。';
 }
 if(r.id===3){
  const [early,late]=r.split;
  if(late==null)return '第 4 发起无连续射击样本。每组连射 4 至 6 发，对比前后段命中率。';
  if(early!=null&&late+15<early)return '第 4 发起命中率下降 '+(early-late)+' 个百分点。先练 4 至 6 发短连射，保持下压均匀。';
  if(r.acc<55)return '本轮命中率 '+r.acc+'%。先稳定首发，再延长连射。换弹期间保持跟枪。';
 }
 if(r.over>=24)return '过冲占比 '+r.over+'%。准星接近胸部边缘时提前收杆，减少反向修正。';
 if(r.acquire<60)return '稳定瞄准 '+(r.events-r.failed)+'/'+r.events+' 段。'+(r.id===0?'接近靶心时减小推量，保持准星稳定 90 ms。':'目标减速时收杆，确认变向后再跟枪。');
 if(r.score>=goal)return '本轮达到 '+goal+' 分目标。保持当前配置，换路线复测。';
 return '胸部在靶率 '+r.track+'%。复盘偏差较大的片段，检查收杆时机和修正幅度。';
}

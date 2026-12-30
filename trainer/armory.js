import {handlingFor} from './handling.js';
import {catalog,variants} from './catalog.js';
import {clamp,mix,rad,deg} from './controls.js';
import {mag,optics,allowed,scopeIndex} from './sights.js';
export const families={AR:'突击步枪',SMG:'冲锋枪',LMG:'轻机枪',MM:'神射手',SR:'狙击枪',SG:'霰弹枪',HG:'手枪'};
export const fireNames={auto:'全自动',semi:'单发',burst:'连发',draw:'蓄力松开',charge:'蓄能击发',spin:'预热',wind:'渐速',heat:'过热',twin:'双持',double:'双管'};
export const gravityUnit=19.05; // approximation in m/s² at scale 1, not Earth's g
export const tunedPaths=new Map();
export const recoilKey=w=>w.id+(w.variant?'.1':'.0');
export function loadPath(k,p){
 if(!/^[a-z0-9-]{2,20}\.[01]$/.test(k)||!catalog.some(w=>w.id===k.slice(0,-2)))return false;
 if(!Array.isArray(p)||p.length<2||p.length>80||!p.every(v=>Array.isArray(v)&&v.length===2&&v.every(t=>Number.isFinite(t)&&Math.abs(t)<=15)))return false;
 tunedPaths.set(k,p.map(v=>v.slice()));return true;
}
function mod(w){
 const id=w.id;
 // The alternate modes have separate spread, ADS, recoil, reload and ammo data.
 if(variants[id])Object.assign(w,variants[id]);
 if(id==='wingman')Object.assign(w,{action:'burst',dual:true,rpm:333.33});
 if(id==='p2020')Object.assign(w,{action:'twin',dual:true,rpm:480});
 if(id==='mozambique')Object.assign(w,{action:'auto',dual:false,rpm:168,dmg:17,mags:[5]});
 if(id==='rampage')w.rpm=390;
 if(id==='sentinel')w.rpm=46.875;
 if(id==='charge-rifle')w.rpm=84;
 if(id==='re-45')Object.assign(w,{action:'auto',rpm:780,mags:[20,22,25,28]});
 if(id==='alternator')Object.assign(w,{action:'double',rpm:465,consume:2});
 if(['r-301','flatline','hemlok'].includes(id))Object.assign(w,{action:'semi',burst:1,delay:0});
}
export function weaponFor(c,i=c.weapon,variant=c.alt){
 const base=catalog[i]||catalog[0],w={...base,gun:i,variant:!!(variant&&base.alt),dual:base.id==='mozambique',consume:1};
 if(w.variant)mod(w);
 w.handling=handlingFor(w);
 const {load,empty,holster,raiseTime,lowerTime,deploy,ready}=w.handling;
 Object.assign(w,{load,empty,holster,raiseTime,lowerTime,deploy,ready});
 w.semi=w.action==='semi'||w.action==='draw';
 w.capacity=w.mags[Math.min(c.magLevel||0,w.mags.length-1)]*(w.dual&&w.id!=='mozambique'?2:1);
 w.barrel=w.brake?clamp(c.barrel|0,0,3):0;
 w.noise=({AR:.64,SMG:.92,LMG:.6,HG:.53,MM:.49,SR:.21,SG:.25})[w.kind];
 w.rate=w.rpm/60;
 w.interval=1/w.rate;
 w.shell=w.id==='mastiff'||w.id==='30-30';
 w.manual=w.id==='bocek';
 w.stock=['HG','SMG','SG'].includes(w.kind)?.06:.08;
 w.label=w.name+(w.variant?' · '+w.alt:w.id==='mozambique'?' · 双持':'');
 w.mode=w.burst>1?w.burst+' 连发':fireNames[w.action];
 w.effective=w.burst>1?60*w.burst/((w.burst-1)*w.interval+w.delay):w.rpm;
 return w;
}
export const weapons=catalog.map((w,i)=>weaponFor({weapon:i}));
export function basis(w,c){
 if(c.calibrated&&tunedPaths.has(recoilKey(w)))return '个人描点';
 return w.model?(w.model.composite?'跨季估算':'趋势拟合'):'参数估算';
}
// Piecewise acceleration integrated from launch. The weak-draw initial
// gravity is unverified and interpolated. Use the same path in UI and play.
export function arrowDrop(t,power){
 const a=Math.max(0,t-mix(.05,.1,power)),b=Math.max(0,t-mix(.15,.2,power));
 return .5*gravityUnit*(1.5*t*t+mix(.5,.75,power)*a*a+.75*b*b);
}
// Training estimate calibrated against two sets of range timings. The
// historical coefficients have no published engine unit. Treat half of
// each coefficient as inverse metres, see SOURCES.md. Distance is the
// path projected on the *initial* direction. Zero drag remains exact.
export function flightTime(d,v,rate){
 if(!rate)return d/v;
 return Math.expm1(rate*d/v)/rate;
}
export function travelFactor(t,rate){
 return rate?Math.log1p(rate*t)/rate:t;
}
// With speed v0/(1+rate*t), the transverse gravity term obeys
// y'' + rate/(1+rate*t) y' = g. Avoid cancellation in short flights.
export function gravityDrop(t,gravity,rate,along){
 const x=t*rate;
 if(x<.004)return .5*gravity*t*t*(1+x*(-1/3+x*(.25-x*.2)));
 return gravity*(t*t+2*(t-along)/rate)*.25;
}
export function trajectory(w,d,power=1){
 const arrow=w.id==='bocek',v=w.speed*(arrow?mix(1,2.8,power):1);
 const gravity=gravityUnit*w.gravity,rate=arrow?0:v*(w.drag||0)*.5;
 const time=flightTime(d,v,rate),arrival=v/(1+rate*time);
 const fall=arrow?arrowDrop(time,power):gravityDrop(time,gravity,rate,d/v);
 return {v,arrival,rate,gravity,time,fall};
}
export function damage(w,d,zone,power=1){
 let base=w.dmg;
 if(w.id==='charge-rifle')base*=1+clamp((d-75)/125,0,1)*35/75;
 if(w.id==='30-30')base=mix(51,71,power);
 if(w.id==='bocek')base=mix(35,w.dmg,power);
 return Math.max(1,Math.round(base*(zone===2&&d<=w.limit?w.head:zone===3?w.leg:1)));
}
// All angles below belong to the offline camera, in degrees. The first
// projectile leaves along the current line of sight, before its own impulse.
export function shotIndex(model,index){
 if(index<model.length)return index;
 const from=clamp(model.loop-1,0,model.length-1);
 return from+(index-model.length)%(model.length-from);
}
export function trackingRelief(turn){
 // Public horizontal-turn tests disagree about the switch point. Use a
 // continuous band, centred on ~3.7°/s. No gate on player strafe speed.
 const t=clamp((Math.abs(turn)-1.75)/4,0,1);
 return t*t*(3-2*t);
}
export function recoilStep(w,index,c,roll=null,horizontal=0,posture=0){
 let x=0,y=0,sx=0,sy=0;
 const p=w.model,personal=c.calibrated?tunedPaths.get(recoilKey(w)):null;
 const custom=personal&&index<personal.length;
 if(custom){
  [x,y]=personal[index];
 }else if(p){
  const j=shotIndex(p,index)*2;
  x=p.impulses[j]*.01;y=p.impulses[j+1]*.01;
  sx=p.noise[0]*Math.abs(w.kickX[1]??1);sy=p.noise[1]*Math.abs(w.kickY[1]??1);
 }else{
  x=w.kickX[0]*(w.dual?(index%2?-1:1):1);
  y=Math.abs(w.kickY[0]);
  sx=Math.abs(w.kickX[1]??0)*.74;sy=Math.abs(w.kickY[1]??0)*.58;
 }
 const rr=()=>roll?(roll()+roll()+roll()-1.5)*1.32:0;
 const f=w.brake,j=w.barrel-1;
 if(!custom&&j>=0&&f){
  x*=f[0]?.[j]??1;y*=f[1]?.[j]??1;
  sx*=f[2]?.[j]??1;sy*=f[3]?.[j]??1;
 }
 const scale=c.kick*.01*(custom?1:1-.1*clamp(posture,0,1));
 const easing=c.smoothing&&!w.semi&&!w.manual?trackingRelief(horizontal):0;
 // Scatter persists when a deliberate pan flattens the centre path.
 return {x:(x*(1-.88*easing)+sx*rr()*(1-.45*easing))*scale,
         y:(y*(1-.76*easing)+sy*rr()*(1-.39*easing))*scale};
}
export function projectPattern(w,c,count=Math.ceil(w.capacity/w.consume),random=null){
 const path=[{x:0,y:0}];let x=0,y=0;
 for(let i=0;i<Math.max(2,Math.min(72,count))-1;i++){
  const pt=recoilStep(w,i,c,random);
  path.push({x:x+=pt.x,y:y+=pt.y});
 }
 return path;
}
// Radius of swept contact in the range. The stage widths are not the
// rendered tracer diameter. Conversion to metres is a training approximation.
export function projectileRadius(w,age){
 const a=w.profile;
 if(!a)return 0;
 const ms=Math.max(0,age)*1000;
 let t=0,v=a[0];
 for(let i=1;i<a.length;i+=2){
  if(ms<a[i])return mix(v,a[i+1],(ms-t)/Math.max(.001,a[i]-t))*.0254;
  t=a[i];v=a[i+1];
 }
 return v*.0254;
}
export function spreadStep(g,dt){
 const w=g.weapon;
 const walk=clamp(g.speedNow/5.36,0,1);
 const speed=walk>g.walkBloom?w.walkRate[0]:w.walkRate[1];
 g.walkBloom=speed?g.walkBloom+clamp(walk-g.walkBloom,-speed*dt,speed*dt):walk;
 if(g.zoom>=g.accuracy)g.accuracy=g.zoom;
 else g.accuracy=Math.max(g.zoom,g.accuracy-dt/Math.max(.16,w.zoomOut*1.32));
 // Only use the part of a time step after the recovery delay.
 const free=clamp(g.time-g.lastShot-w.settle,0,dt);
 if(free)g.bloom=Math.max(0,g.bloom-free*w.recovery);
}
export function sprayCone(w,g){
 const walk=g.walkBloom??clamp(g.speedNow/5.36,0,1);
 const hip=g.grounded?mix(mix(w.hip[0],w.run,walk),w.duck,g.crouch):w.air;
 const ads=g.grounded?mix(w.hip[1],w.stance[0],g.crouch):w.stance[1];
 // A dual wield raises both weapons without a conventional optic.
 const z=w.dual?g.zoom:Math.max(g.zoom,g.accuracy||0);
 const tight=w.dual&&ads===0?hip*.48:ads;
 const cone=mix(hip+g.bloom,tight+g.bloom*(w.dual?.48:.025),z);
 return Math.max(0,cone)*.5*g.c.spread*.01;
}
// Training groups derived from relative pellet geometry. Each discharge
// samples one centre offset so crouch/ADS affects the group as a whole.
const nine=[[0,0],[.77,1],[-.77,1],[0,-1],[0,.79],[-.56,.29],[.56,.29],[-.46,-.45],[.46,-.45]];
const eight=[[-.64,.64],[0,1],[.64,.64],[-.32,0],[.32,0],[-.64,-.64],[0,-1],[.64,-.64]];
export function spreadOffset(w,i,g,cone,power,scatter){
 if(!g.c.spread)return [0,0];
 const k=g.c.spread*.01,zoom=g.zoom;
 const polar=(x,y)=>[x*k+scatter[0],y*k+scatter[1]];
 if(w.id==='mastiff')return polar((i-2)*mix(.84,.52,zoom),0);
 if(w.id==='peacekeeper'){
  const [x,y]=nine[i],f=mix(1.57,.36,power);return polar(x*f,y*f);
 }
 if(w.id==='eva-8'){const [x,y]=eight[i];return polar(x*1.54,y*1.54)}
 if(w.id==='mozambique'){
  const f=mix(w.dual?.82:1,.65,zoom);
  return polar([0,-.60,.60][i]*f,(i?-.65:.50)*f);
 }
 if(w.id==='triple-take')return polar((i-1)*mix(1.60,.056,power),0);
 if(w.action==='double')return polar(i===0?-.15:.15,0);
 if(w.id==='30-30'&&i>0){
  const a=(i-1)*Math.PI/3;
  return polar(Math.cos(a)*1.04,Math.sin(a)*1.04);
 }
 return scatter;
}


export function opticList(c){return allowed(c).map(i=>({i,label:optics[i],value:mag[i],scope:scopeIndex[i]}))}

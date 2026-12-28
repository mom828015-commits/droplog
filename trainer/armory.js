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
 w.semi=w.action==='semi'||w.action==='draw';
 w.capacity=w.mags[Math.min(c.magLevel||0,w.mags.length-1)]*(w.dual&&w.id!=='mozambique'?2:1);
 w.barrel=['r-301','hemlok','nemesis','devotion','spitfire','rampage','l-star','g7-scout','longbow'].includes(w.id)?c.barrel||0:0;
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
 return w.model?'趋势拟合':'参数估算';
}
// Piecewise acceleration integrated from launch. The weak-draw initial
// gravity is unverified and interpolated. Use the same path in UI and play.
export function arrowDrop(t,power){
 const a=Math.max(0,t-mix(.05,.1,power)),b=Math.max(0,t-mix(.15,.2,power));
 return .5*gravityUnit*(1.5*t*t+mix(.5,.75,power)*a*a+.75*b*b);
}
export function trajectory(w,d,power=1){
 const arrow=w.id==='bocek',v=w.speed*(arrow?mix(1,2.8,power):1);
 const gravity=gravityUnit*w.gravity,time=d/v;
 return {v,gravity,time,fall:arrow?arrowDrop(time,power):gravity*time*time*.5};
}
export function damage(w,d,zone,power=1){
 let base=w.dmg;
 if(w.id==='charge-rifle')base*=1+clamp((d-75)/125,0,1)*35/75;
 if(w.id==='30-30')base=mix(51,71,power);
 if(w.id==='bocek')base=mix(35,w.dmg,power);
 return Math.max(1,Math.round(base*(zone===2&&d<=w.limit?w.head:zone===3?w.leg:1)));
}
// Result is the change of angle of the virtual camera for one shot. No
// mouse coordinates or output to devices. A reference fit does not predict RNG.
export function recoilStep(w,index,c,roll=null,angular=0,posture=0){
 let x=0,y=0,sx=0,sy=0;
 const p=w.model,personal=c.calibrated?tunedPaths.get(recoilKey(w)):null;
 const rr=()=>roll?(roll()+roll()+roll()-1.5)*1.32:0;
 if(personal&&index<personal.length){
  [x,y]=personal[index];
 }else if(p){
  let phase=index;
  if(phase>=p.length){
   const begin=clamp(p.loop-1,0,p.length-1);
   phase=begin+(phase-p.length)%(p.length-begin);
  }
  const f=phase*(p.bend.length-1)/(p.length-1),n=Math.floor(f),u=p.bend[n],v=p.bend[n+1]||u;
  // The public center path already includes the base multipliers.
  x=mix(u[0],v[0],f-n);y=mix(u[1],v[1],f-n);
  sx=p.noise[0]*(w.kickX[1]||1);sy=p.noise[1]*(w.kickY[1]||1);
  if(w.id==='alternator')x+=(phase%2?-.13:.13);
  if(w.id==='re-45'&&!w.variant&&phase%3===0)y+=.07;
 }else if(w.id==='nemesis'){
  const stage=index%4,burst=Math.floor(index/4);
  x=[.09,-.04,-.09,.04][stage]+Math.sin(burst*1.7)*.13;
  y=[.46,.28,.3,.23][stage]*1.15; sx=.116;sy=.098;
 }else{
  x=w.kickX[0]*(w.dual?(index%2?-1:1):1);
  y=Math.abs(w.kickY[0]);
  sx=Math.abs(w.kickX[1]||0)*.74;sy=Math.abs(w.kickY[1]||0)*.58;
 }
 const barrel=personal&&index<personal.length?1:[1,.95,.9,.85][w.barrel];
 const smoothing=c.smoothing&&!w.semi?1-.64*clamp((angular-2.6)/2.8,0,1):1;
 const strength=barrel*smoothing*c.kick*.01*(1-.1*posture);
 return {x:(x+sx*rr())*strength,y:(y+sy*rr())*strength};
}
export function projectPattern(w,c,count=Math.ceil(w.capacity/w.consume),random=null){
 const path=[{x:0,y:0}];let x=0,y=0;
 // The short bow preview shows its initial kick. Double-barrel triggers consume two rounds.
 for(let i=0;i<Math.max(2,Math.min(72,count))-1;i++){
  const pt=recoilStep(w,i,c,random);
  path.push({x:x+=pt.x,y:y+=pt.y});
 }
 return path;
}
export function sprayCone(w,game){
 const run=clamp(game.speedNow/5.36,0,1);
 const base=game.grounded?mix(mix(w.hip[0],w.run,run),w.duck,game.crouch):w.air;
 const cone=mix(base+game.bloom,w.dual?(w.hip[1]||base*.48):w.hip[1]+game.bloom*.025,game.zoom);
 return cone*(game.grounded?1:1.35)*.5*game.c.spread*.01;
}
const star=[[0,0],[0,1],[.72,.72],[1,0],[.72,-.72],[0,-1],[-.72,-.72],[-1,0],[-.72,.72]];
const eight=[[-.62,.82],[0,1],[.62,.82],[-.36,0],[.36,0],[-.62,-.82],[0,-1],[.62,-.82]];
// Spread shapes for practice. Angular units; the physical lens does not change them.
export function spreadOffset(w,i,g,cone,power,scatter){
 if(!g.c.spread)return [0,0];
 const k=g.c.spread*.01,zoom=g.zoom;
 const micro=(n,v)=>[n*k+scatter[0],v*k+scatter[1]];
 if(w.id==='mastiff')return micro((i-2)*mix(1.08,.625,zoom),Math.abs(i-2)===1?.056:0);
 if(w.id==='peacekeeper'){
  const p=star[i],f=mix(1.33,.38,power);return micro(p[0]*f,p[1]*f);
 }
 if(w.id==='eva-8'){const p=eight[i];return micro(p[0]*1.36,p[1]*1.27)}
 if(w.id==='mozambique'){const f=mix(w.dual?.84:.97,.54,zoom);return micro([0,-f,f][i],[f,-.35*f,-.35*f][i])}
 if(w.id==='triple-take')return micro((i-1)*mix(1.42,.056,power),0);
 if(w.action==='double')return micro(i===0?-.15:.15,0);
 if(w.id==='30-30'&&i>0){
  const a=(i-1)*Math.PI/3;
  return micro(Math.cos(a)*1.04,Math.sin(a)*1.04);
 }
 return scatter;
}
export function opticList(c){return allowed(c).map(i=>({i,label:optics[i],value:mag[i],scope:scopeIndex[i]}))}

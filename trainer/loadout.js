// Local range equipment. The game profile and the desktop display are never changed.
import {clamp,syncConfig,updateSetting,turnRate,deg} from './controls.js';
import {allowed,compatible,resolutionList,resolution,viewFov} from './sights.js';
import {weapons,weaponFor,recoilKey,tunedPaths} from './armory.js';

export const main=['weapon','alt','optic'],second=['backup','backupAlt','backupOptic'];
const keys=[...main,...second];
export function equip(c,secondary,gun,mode,lens){
 if(!Number.isInteger(gun)||!weapons[gun])return;
 const [w,m,s]=secondary?second:main,[a,b,d]=secondary?main:second;
 if(gun===c[a]){c[a]=c[w];c[b]=c[m];c[d]=c[s]}
 c[w]=gun;c[m]=weapons[gun].alt&&mode===1?1:0;
 c[s]=compatible({weapon:gun,alt:c[m],optic:lens});
 return syncConfig(c);
}
export class Locker{
 constructor(c,record){
  this.mode=new Map();this.lens=new Map();this.manual=!!record?.manual;
  for(const w of weapons){
   const row=record?.items?.[w.id];if(!Array.isArray(row))continue;
   if(w.alt)this.mode.set(w.gun,row[0]===1?1:0);
   for(const alt of [0,1]){
    if(alt&&!w.alt)continue;
    const v=row[1+alt];if(allowed({weapon:w.gun,alt}).includes(v))this.lens.set(w.gun*2+alt,v);
   }
  }
  if(c.weapon===c.backup){c.backup=c.weapon===1?0:1;c.backupAlt=0;c.backupOptic=0;syncConfig(c)}
  this.remember(c);
 }
 remember(c){
  for(const [w,m,s] of [main,second]){
   this.mode.set(c[w],c[m]);this.lens.set(c[w]*2+c[m],c[s]);
  }
 }
 snapshot(){
  return {manual:this.manual,items:Object.fromEntries(weapons.filter(w=>this.mode.has(w.gun)).map(w=>[w.id,[this.mode.get(w.gun),this.lens.get(w.gun*2),this.lens.get(w.gun*2+1)]]))};
 }
 look(c,gun,alt=this.mode.get(gun)||0){
  const t={...c,weapon:gun,alt:weapons[gun]?.alt?alt:0};
  t.optic=compatible(t,this.lens.get(gun*2+t.alt)??c.optic);
  return syncConfig(t);
 }
 pick(c,k,v){
  if(keys.includes(k)){
   const isSecond=second.includes(k);
   if(!isSecond&&k!=='optic')this.manual=true;
   const [w,m,s]=isSecond?second:main;
   if(k===w||k===m){
    const t=this.look({...c,optic:c[s]},k===w?v:c[w],k===m?v:undefined);
    equip(c,isSecond,t.weapon,t.alt,t.optic);
   }else updateSetting(c,k,v);
   this.remember(c);
  }else updateSetting(c,k,v);
 }
 follow(c,i){
  if(!this.manual&&c.weapon!==i){this.pick(c,'weapon',i);this.manual=false}
 }
}
export function stepped(c,k,n,range){
 let arr;
 if(k==='optic')arr=allowed(c);
 else if(k==='backupOptic')arr=allowed({weapon:c.backup,alt:c.backupAlt});
 else if(k==='res')arr=resolutionList(c);
 else if(k==='distance')arr=[0,7,1,8,2,3,9,4,5,6,10,11,12];
 else if(k==='life')arr=[0,1,2,4,3,5];
 else if(k==='vibrate'){
  const delta=n>0?Math.floor(c[k]/25):Math.ceil(c[k]/25);
  return ((delta+n+5)%5)*25;
 }
 else if(k==='fps')arr=[0,1,2,3,5,4,6];
 if(arr)return arr[(Math.max(0,arr.indexOf(c[k]))+arr.length+n)%arr.length];
 const [a,b]=range;
 if(/^o\d$/.test(k)){
  const next=Math.round((c[k]+n)*10)/10;
  return next>b?a:next<a?b:next;
 }
 return (c[k]+n-a+b+1-a)%(b+1-a)+a;
}
export const matchKeys=['drill','weapon','alt','optic','backup','backupOptic','backupAlt','magLevel','barrel','duration','level','distance','life','body','outfit','stance','botStyle','speed','kick','spread','smoothing','scatter','calibrated','autoReload'];
export const controlsKeys=['turnModel','preset','look','zoom','baseCurve','baseDead','alc','dead','outer','moveDead','moveZone','curve','expo','trigger','triggerMode','stick','invert','toggle','crouch','layout','modeTap','yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp','standardOptic','useOptic','scopeMode','scale','ascale','assist','adhere','targetComp','meleeComp','compStyle','bubble','near','hipReach','fov','fovType','mouse','vertical','verticalAds','responseCal','cal25','cal50','cal75','autoSprint','sprintHold','assistHip','assistAds','assistHighHip','assistHighAds','vibrate','assistGuide','stickGuide'];
export const keep=k=>k.startsWith('bind_')||k.startsWith('custom_')||k.startsWith('trim')||['zoneModel','zoneNear','alcWidth','cutoffScale','fullSpeed','fovFine','sightRGB','accent','reticle'].includes(k)||controlsKeys.includes(k)||/^[os]\d$/.test(k);
export const carry=k=>!matchKeys.includes(k);
export function signature(c){
 const equipment=matchKeys.map(k=>c[k]).join('/');
 const input=Object.keys(c).filter(k=>keep(k)&&(k!=='alcWidth'||(c.alc&&c.zoneModel&&(c.alcWidth??100)!==100))&&(k!=='turnModel'||c.turnModel)&&!['vibrate','assistGuide','stickGuide'].includes(k)).sort().map(k=>c[k]).join('/');
 const path=(i,v)=>c.calibrated?tunedPaths.get(recoilKey(weaponFor(c,i,v))):null;
 // Limit records to a small fair-comparison key. No pixels or raw marks in history.
 const content=JSON.stringify([path(c.weapon,c.alt),path(c.backup,c.backupAlt)]);
 let id=0;
 for(let i=0;i<content.length;i++)id=(Math.imul(id,31)+content.charCodeAt(i))>>>0;
 return ['v2.3',equipment,input,c.aspect,c.res,c.width,c.height,c.fit,id].join('.');
}
export const steady=(c,ads)=>turnRate(c,{edge:true,x:1,y:0},ads?1:0,9999).x;
export function measure(c,points,w,h,ads=true,aspect=0){
 if(!Array.isArray(points)||points.length<3||points.length>81||!Number.isFinite(w+h)||w<=0||h<=0)return null;
 const [rw,rh]=resolution(c),ratio=aspect||(rw?rw/rh:w/h);
 const tangent=Math.tan(viewFov(c,ads?1:0)*Math.PI/360);
 const angles=[];
 let prev=null;
 for(const pt of points){
  if(!Array.isArray(pt)||pt.length!==2||pt.some(v=>!Number.isFinite(v))||pt[0]<0||pt[0]>w||pt[1]<0||pt[1]>h)return null;
  const x=(2*pt[0]/w-1)*ratio*tangent,y=(1-2*pt[1]/h)*tangent;
  const cur=[Math.atan(x)*deg,Math.atan2(y,Math.hypot(1,x))*deg];
  if(prev){
   const p=cur.map((v,i)=>Math.round((v-prev[i])*10000)/10000);
   if(p.some(a=>Math.abs(a)>15||!Number.isFinite(a)))return null;
   angles.push(p);
  }
  prev=cur;
 }
 return angles;
}

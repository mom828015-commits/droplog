// Pulse Range. Angular velocity is in degrees/s, ramp times in ms.
import {optics,mag,scopeIndex,scopeFactor,extraScale,viewFov,rawFov,compatible,matchResolution,setRatio,solutions,resolutionList} from './sights.js';
import {catalog} from './catalog.js';
export {optics,mag,viewFov,scopeFactor};
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
export const rad=Math.PI/180,deg=180/Math.PI;
export const B={up:1,down:2,left:4,right:8,start:16,back:32,ls:64,rs:128,lb:256,rb:512,a:4096,b:8192,x:16384,y:32768,lt:65536,rt:131072};
export const options=['4–3 线性','4–1 分镜','4–2 线性','4–3 经典','自定义','3–3 经典','5–4 线性','4–4 经典','4–3 线性 · 小死区','6–4 线性','4–2 线性 · 分镜'];
export const curves=['线性','传统','稳定','高速','精细瞄准','自定义'];
// Public controller measurements. See SOURCES.md. Normal and ADS have independent
// yaw/pitch, extra yaw/pitch, delay and acceleration duration. These are estimates.
export const hip=[
 [50,50,60,0,50,500],[80,50,150,120,0,300],[160,120,220,0,0,330],[240,200,220,0,0,300],
 [380,240,0,0,0,0],[450,300,0,0,0,0],[500,500,0,0,0,0],[500,500,0,0,0,0]];
export const ads=[
 [35,35,20,0,50,500],[60,50,35,35,0,500],[110,75,30,30,250,1000],[150,80,0,0,0,0],
 [200,90,0,0,0,0],[450,300,0,0,0,0],[500,500,0,0,0,0],[500,500,0,0,0,0]];
const presetTable=[[4,3,0,0],[4,1,0,0],[4,2,0,0],[4,3,1,6],null,[3,3,1,6],[5,4,0,0],[4,4,1,6],[4,3,0,6],[6,4,0,0],[4,2,0,0]];
export const actions=['aim','fire','hop','slide','reload','swap','sprint','melee','switchMode'];
export const pads=['lt','rt','a','b','x','y','ls','rs','lb','rb','up','down','left','right'];
export const defaults={
 preset:0,look:4,zoom:3,dead:0,outer:2,moveDead:12,curve:0,expo:0,trigger:8,stick:0,invert:0,toggle:0,crouch:0,layout:0,
 yaw:240,pitch:200,extra:220,extraY:0,delay:0,ramp:300,ayaw:110,apitch:75,aextra:30,aextraY:30,adelay:250,aramp:1000,
 useOptic:0,scale:100,ascale:100,assist:30,adhere:30,fov:110,optic:0,
 drill:0,weapon:0,duration:1,level:1,volume:35,mix:0,mono:0,sfxGun:88,sfxGear:83,sfxHit:95,sfxMenu:70,sfxFoot:100,sfxSelf:76,dynamic:1,quality:1,fps:0,reticle:0,device:0,mouse:100,mouseAds:100,mouseInvert:0,pointerSpeed:50,wideSettings:0,
 leftOffsetX:0,leftOffsetY:0,rightOffsetX:0,rightOffsetY:0,autoReload:1,kick:100,record:1,spread:100,
 distance:0,speed:100,life:0,sightRGB:0xff08dd,accent:0,autoNext:0,shotDisplay:1,botStyle:0,
 version:2,fovFine:0,alc:0,baseCurve:0,baseDead:0,standardOptic:0,scopeMode:0,triggerMode:1,moveZone:0,
 targetComp:1,meleeComp:1,assistHip:1,assistAds:1,assistHighHip:1,assistHighAds:1,compStyle:0,bubble:100,assistGuide:0,near:30,hipReach:33,fovType:0,
 zoneModel:1,zoneNear:10,cutoffScale:100,fullSpeed:27,body:0,outfit:0,alt:0,magLevel:0,barrel:0,backup:1,backupOptic:0,backupAlt:0,
 aspect:0,res:0,width:1920,height:1080,fit:0,vibrate:0,autoSprint:0,sprintHold:1,responseCal:0,cal25:100,cal50:100,cal75:100,
 vertical:100,verticalAds:100,stickGuide:0,smoothing:1,scatter:0,hpLabel:1,
 modeTap:0,stance:0,drawTrace:0,calibrated:1
};
for(const [i,k] of actions.entries())defaults['bind_'+k]=k==='switchMode'?12:i;
for(let i=0;i<8;i++){defaults['o'+i]=100;defaults['s'+i]=3}
export const bounds={preset:[0,options.length-1],look:[1,8],zoom:[1,8],dead:[0,50],outer:[0,40],moveDead:[0,50],curve:[0,5],expo:[0,30],
 trigger:[0,90],stick:[0,3],invert:[0,1],toggle:[0,1],crouch:[0,1],layout:[0,10],yaw:[0,500],pitch:[0,500],extra:[0,300],extraY:[0,300],
 delay:[0,1000],ramp:[0,1000],ayaw:[0,500],apitch:[0,500],aextra:[0,300],aextraY:[0,300],adelay:[0,1000],aramp:[0,1000],
 useOptic:[0,1],scale:[15,350],ascale:[15,350],assist:[0,80],adhere:[0,80],fov:[70,125],optic:[0,optics.length-1],drill:[0,5],weapon:[0,catalog.length-1],duration:[0,3],
 level:[0,3],volume:[0,100],mix:[0,2],mono:[0,1],sfxGun:[0,100],sfxGear:[0,100],sfxHit:[0,100],sfxMenu:[0,100],sfxFoot:[0,100],sfxSelf:[0,100],dynamic:[0,1],quality:[0,3],fps:[0,6],reticle:[0,3],sightRGB:[0,16777215],accent:[0,4],device:[0,5],mouse:[10,300],mouseAds:[10,300],mouseInvert:[0,1],pointerSpeed:[1,100],autoReload:[0,1],kick:[0,200],record:[0,1],
 spread:[0,150],distance:[0,12],speed:[50,180],life:[0,5],autoNext:[0,1],shotDisplay:[0,1],botStyle:[0,4],
 version:[2,2],fovFine:[-500,499],baseCurve:[0,4],baseDead:[0,2],scopeMode:[0,4],triggerMode:[0,5],moveZone:[0,3],
 compStyle:[0,4],zoneNear:[0,60],cutoffScale:[40,200],fullSpeed:[5,100],bubble:[50,165],assistGuide:[0,2],near:[0,60],hipReach:[8,100],body:[0,4],outfit:[0,2],
 magLevel:[0,3],barrel:[0,3],backup:[0,catalog.length-1],backupOptic:[0,optics.length-1],
 aspect:[0,9],res:[0,solutions.length-1],width:[480,7680],height:[360,4320],fit:[0,2],vibrate:[0,100],
 cal25:[35,180],cal50:[35,180],cal75:[35,160],vertical:[15,300],verticalAds:[15,300],stance:[0,3]};
// Aim calibration is per physical endpoint. It never modifies the in-game scalar bank.
for(let i=0;i<optics.length;i++){defaults['trim'+i]=1000;bounds['trim'+i]=[150,3500]}
for(const k of actions)bounds['bind_'+k]=[0,pads.length-1];
for(const k of Object.keys(defaults))if(!bounds[k])bounds[k]=/^o\d$/.test(k)?[20,1000]:/^s\d$/.test(k)?[1,8]:k.includes('Offset')?[-150,150]:[0,1];
const fields=['dead','outer','expo','yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp'];
for(const k of fields){defaults['custom_'+k]=defaults[k];bounds['custom_'+k]=bounds[k]}
defaults.custom_outer=1;
const B1=[0,6,14],B2=[12,22,0],B3=[0,8,18,30,50];
export function speedOf(c,i=c.optic){
 return ads[(c.standardOptic?c['s'+scopeIndex[i]]:c.zoom)-1]||ads[2];
}
export function lookTitle(c){
 if(c.alc)return '高级视角 · 自定义';
 return c.look+'–'+c.zoom+' '+curves[c.baseCurve]+(c.standardOptic?' · 普通分镜':'')+(c.useOptic?' · 分镜':'');
}
function standard(c){
 [c.yaw,c.pitch,c.extra,c.extraY,c.delay,c.ramp]=hip[c.look-1]||hip[3];
 [c.ayaw,c.apitch,c.aextra,c.aextraY,c.adelay,c.aramp]=speedOf(c);
 c.curve=c.baseCurve;c.dead=B1[c.baseDead]??0;c.outer=2;c.expo=exponent(c);
}
function storeAlc(c){for(const k of fields)c['custom_'+k]=c[k]}
function switchAlc(c,v){
 c.alc=v?1:0;
 if(v){for(const k of fields)c[k]=c['custom_'+k];c.curve=5}
 else standard(c);
}
export function syncConfig(c){
 if(!catalog[c.weapon].alt)c.alt=0;
 if(!catalog[c.backup].alt)c.backupAlt=0;
 c.optic=compatible(c);
 c.backupOptic=compatible({weapon:c.backup,optic:c.backupOptic,alt:c.backupAlt});
 if(!c.alc)standard(c);else c.curve=5;
 if(c.fov>110)c.fovType=1;
 if(!resolutionList(c).includes(c.res))setRatio(c,c.aspect);
 return c;
}
export function sanitize(data,seed=defaults){
 const out={...seed};
 for(const [key,[a,b]] of Object.entries(bounds))if(Number.isFinite(data?.[key]))out[key]=clamp(Math.round(data[key]),a,b);
 if(new Set(actions.map(k=>out['bind_'+k])).size!==actions.length){
  const used=new Set();
  for(const k of actions){
   const which='bind_'+k;
   if(used.has(out[which]))out[which]=pads.findIndex((_,i)=>!used.has(i));
   used.add(out[which]);
  }
 }
 if(data&&data.version!==2&&Number.isFinite(data.preset)){
  out.fovType=1;out.baseCurve=Math.min(4,out.curve);out.baseDead=out.dead>10?2:out.dead>0?1:0;
  out.alc=out.preset===4||out.curve===5?1:0;
  out.expo=exponent(out);storeAlc(out);
  out.triggerMode=B3.includes(out.trigger)?B3.indexOf(out.trigger):5;
  out.moveZone=B2.includes(out.moveDead)?B2.indexOf(out.moveDead):3;
  out.compStyle=4;
 }
 if(out.alc)storeAlc(out);
 // Do not advertise PC 0.30 on a hand-edited or migrated custom pair.
 if(!out.compStyle&&(out.assist!==30||out.adhere!==30))out.compStyle=4;
 return syncConfig(out);
}
export function applyPreset(c,n){
 c.preset=clamp(n|0,0,options.length-1);
 if(c.preset===4){switchAlc(c,1);return}
 const [look,zoom,curve,dead]=presetTable[c.preset];
 Object.assign(c,{look,zoom,baseCurve:curve,baseDead:B1.indexOf(dead),scale:100,ascale:100,vertical:100,verticalAds:100,responseCal:0,standardOptic:0,useOptic:c.preset===1||c.preset===10?1:0});
 if(c.useOptic)for(let i=0;i<8;i++)c['o'+i]=[210,230,230,230,280,280,280,280][i];
 if(c.preset===10){
  Object.assign(c,{standardOptic:0,scopeMode:0,moveZone:0,moveDead:B2[0],invert:0,triggerMode:0,trigger:0,targetComp:1,meleeComp:1});
  for(let i=0;i<8;i++)c['s'+i]=[2,3,3,3,3,3,4,4][i];
 }
 switchAlc(c,0);
}
export function updateSetting(c,k,value){
 if(!Object.hasOwn(bounds,k)||!Number.isFinite(value))return;
 value=clamp(Math.round(value),...bounds[k]);
 if(k.startsWith('bind_')){
  if(c.layout!==4){
   const active=layoutFor(c);
   for(const a of actions)c['bind_'+a]=pads.findIndex(p=>B[p]===active[a]);
  }
  const other=actions.map(a=>'bind_'+a).find(a=>a!==k&&c[a]===value);
  if(other)c[other]=c[k];
  c.layout=4;
 }
 if(k==='layout'&&value===4&&c.layout!==4){
  const m=layoutFor(c);
  for(const a of actions)c['bind_'+a]=pads.findIndex(p=>B[p]===m[a]);
 }
 if(k==='alc'&&c.alc===value)return;
 if(k==='preset'){applyPreset(c,value);return}
 if(k==='alc'){if(c.alc)storeAlc(c);switchAlc(c,value);c.preset=4;return}
 if(k==='weapon'&&c.weapon!==value)c.alt=0;
 if(k==='backup'&&c.backup!==value)c.backupAlt=0;
 c[k]=value;
 if(k==='aspect')setRatio(c,value);
 if(k==='fov'||k==='fovType')c.fovFine=0;
 if(k==='fovType'&&!value)c.fov=Math.min(110,c.fov);
 if(k==='triggerMode'&&value!==5)c.trigger=B3[value];
 if(k==='trigger')c.triggerMode=5;
 if(k==='moveZone'&&value!==3)c.moveDead=B2[value];
 if(k==='moveDead')c.moveZone=3;
 if(k==='compStyle'&&value!==4){
  [c.assist,c.adhere]=[[30,30],[46,52],[37,40],[26,27]][value];
 }
 if(k==='assist'||k==='adhere')c.compStyle=4;
 if(k==='curve'&&value!==5){c.baseCurve=value;switchAlc(c,0);c.preset=4}
 if(fields.includes(k)){
  c.alc=1;c.curve=5;storeAlc(c);c.preset=4;
 }else if(['look','zoom','baseDead','baseCurve','standardOptic','useOptic','scale','ascale','responseCal'].includes(k)||/^[os]\d$/.test(k))c.preset=4;
 syncConfig(c);
}
export function fromProfile(data,current){
 if(!data||!Number.isFinite(data.gamepad_aim_speed)||!Number.isFinite(data.gamepad_look_curve))return null;
 const d={...current};
 const val=(k,def)=>Number.isFinite(data['gamepad_'+k])?data['gamepad_'+k]:def;
 const num=(k,b,def)=>clamp(Math.round(val(k,def)),0,b);
 d.look=num('aim_speed',7,3)+1;d.zoom=num('aim_speed_ads_0',7,2)+1;
 d.baseCurve=[1,2,4,3,0][num('look_curve',4,4)];
 d.baseDead=num('deadzone_index_look',2,0);
 d.moveZone=[2,0,1][num('deadzone_index_move',2,1)];
 d.moveDead=B2[d.moveZone];d.triggerMode=num('trigger_threshold',4,0);d.trigger=B3[d.triggerMode];
 d.toggle=val('toggle_ads',0)?1:0;d.invert=data.joy_inverty?1:0;d.crouch=val('togglecrouch_hold',1)?0:1;
 d.stick=num('stick_layout',3,0);
 if(Number.isFinite(data.cl_fovScale)){
  const f=clamp(data.cl_fovScale*70,70,125);
  d.fov=Math.round(f);d.fovFine=Math.round((f-d.fov)*1000);d.fovType=1;
 }
 // Pulling settings from disk must not silently discard local calibration.
 // Mode zero maps input and optics together. Alternative modes stay opt-in.
 d.scopeMode=0;
 d.useOptic=num('use_per_scope_sensitivity_scalars',1,0);
 d.standardOptic=num('use_per_scope_ads_settings',1,0);
 for(let i=0;i<8;i++){
  const s=val('ads_advanced_sensitivity_scalar_'+i,1);
  d['o'+i]=Math.round(100*(s>0?s:1));
  d['s'+i]=num('aim_speed_ads_'+i,7,d.zoom-1)+1;
 }
 d.targetComp=num('custom_assist_on',1,1);
 d.meleeComp=num('aim_assist_melee',1,num('custom_assist_melee',1,d.meleeComp));
 for(const [id,part] of [['assistHip','hip_low'],['assistAds','ads_low'],['assistHighHip','hip_high'],['assistHighAds','ads_high']]){
  d[id]=num('aim_assist_'+part+'_power_scopes',1,d[id]);
 }
 if(Number.isFinite(data.player_setting_autosprint))d.autoSprint=data.player_setting_autosprint?1:0;
 if(Number.isFinite(data.player_setting_holdtosprint))d.sprintHold=data.player_setting_holdtosprint?1:0;
 // Respect a local choice to disable vibration. Turning it on is opt-in.
 if(data.joy_rumble===0)d.vibrate=0;
 if(Number.isInteger(data.sightRGB)&&data.sightRGB>=0&&data.sightRGB<=0xffffff){
  d.sightRGB=data.sightRGB;d.accent=4;
 }
 // A custom game layout is not encoded in the ordinary numeric profile.
 // Preserve existing assignments for custom or unrecognized layout indices.
 if(Number.isInteger(data.gamepad_button_layout)&&data.gamepad_button_layout>=0&&data.gamepad_button_layout<6)
  d.layout=[0,5,6,7,10,8][data.gamepad_button_layout];
 const enabled=val('custom_enabled',0)===1;
 const norm=(v,max)=>v<=1?v*max:v;
 const temp={...d};
 for(const k of fields)temp[k]=d['custom_'+k]??d[k];
 for(const [field,prefix] of [['hip',''],['ads','a']]){
  for(const [prop,label,max] of [['yaw','yaw',500],['pitch','pitch',500],['extra','turn_yaw',300],['extraY','turn_pitch',300],['delay','turn_delay',1000],['ramp','turn_time',1000]]){
   const raw=val('custom_'+field+'_'+label,NaN);
   if(Number.isFinite(raw))temp[prefix+prop]=norm(raw,max);
  }
 }
 for(const [k,name,max] of [['dead','deadzone_in',100],['outer','deadzone_out',100],['expo','curve',30]]){
  const raw=val('custom_'+name,NaN);
  if(Number.isFinite(raw))temp[k]=norm(raw,max);
 }
 for(const k of fields)d['custom_'+k]=temp[k];
 d.preset=4;switchAlc(d,enabled);
 if(matchResolution(d,data.screenWidth,data.screenHeight))d.fit=0;
 return sanitize(d);
}
// v2.0 substituted standard speeds for stored zeroes. Repair only the exact
// inert signature of that import bug. Keep local adjustments and saved slots.
export function legacyCandidate(raw,c){
 return raw?.version===2&&!Object.hasOwn(raw,'sightRGB')&&c.preset===4&&!c.alc&&!!c.useOptic&&
  fields.slice(3).every(k=>raw['custom_'+k]===raw[k]);
}
export function repairBank(raw,c,data){
 if(!legacyCandidate(raw,c)||data?.gamepad_custom_enabled!==0)return false;
 for(const part of ['hip','ads'])for(const name of ['yaw','pitch','turn_yaw','turn_pitch','turn_delay','turn_time']){
  if(data['gamepad_custom_'+part+'_'+name]!==0)return false;
 }
 const d=fromProfile(data,c);
 const same=['look','zoom','baseCurve','baseDead','useOptic','standardOptic','custom_dead','custom_outer','custom_expo'];
 for(let i=0;i<8;i++)same.push('o'+i,'s'+i);
 if(!d||Math.abs(rawFov(d)-rawFov(c))>.001||!same.every(k=>d[k]===c[k]))return false;
 for(const k of fields.slice(3))c['custom_'+k]=0;
 if(c.accent===0&&d.accent===4){c.sightRGB=d.sightRGB;c.accent=4}
 return true;
}
export function shape(x,y,dead,outer,expo=0){
 const r=Math.hypot(x,y);
 if(!Number.isFinite(r)||r<=dead||r<1e-6)return {x:0,y:0,r:0,edge:false};
 const n=clamp((r-dead)/Math.max(.02,1-outer-dead),0,1),factor=Math.pow(n,1+expo*.103)/r;
 return {x:x*factor,y:y*factor,r:n,edge:n>=.998};
}
export const exponent=c=>c.curve===5?c.expo:[0,10,14,3,19][c.curve];
export function response(c,n){
 n=clamp(n,0,1);
 // Continuous, monotone transfer. Four non-linear shapes have different knees.
 let y=n;
 if(c.curve===1)y=n*(.067+.933*Math.pow(n,1.15));
 if(c.curve===2)y=n*n*(.58+.42*n);
 if(c.curve===3)y=n*(1.42-.42*n*n);
 if(c.curve===4)y=.12*n+.88*n*n*n;
 if(c.curve===5)y=Math.pow(n,1+exponent(c)*.103);
 if(c.responseCal){
  const a=.25*c.cal25/100,b=Math.max(a,.5*c.cal50/100),d=Math.max(b,Math.min(.999,.75*c.cal75/100));
  y=y<.25?mix(0,a,y*4):y<.5?mix(a,b,y*4-1):y<.75?mix(b,d,y*4-2):mix(d,1,y*4-3);
 }
 return y;
}
export function axes(raw,c,eye){
 const flip=c.stick===1||c.stick===3,legacy=c.stick>=2;
 const up=eye!==flip,right=legacy?!up:up;
 return {x:right?raw.rx-c.rightOffsetX/1000:raw.lx-c.leftOffsetX/1000,
         y:up?raw.ry-c.rightOffsetY/1000:raw.ly-c.leftOffsetY/1000};
}
export function lookStick(raw,c){
 const a=axes(raw,c,true),s=shape(a.x,a.y,c.dead*.01,c.outer*.01);
 if(s.r){const gain=response(c,s.r)/s.r;s.x*=gain;s.y*=gain}
 return s;
}
export function moveStick(raw,c){
 const a=axes(raw,c,false);
 return shape(a.x,a.y,c.moveDead*.01,.012);
}
export function turnRate(c,st,zoom,hold,elapsedMs=0,adsHold=hold,extraFactor=1,lens=null){
 const f=lens?0:scopeFactor(c),extra=lens?0:extraScale(c);
 // Exact integral of a delayed linear acceleration over this sample.
 const rise=(delay,ramp,h)=>{
  const t=h-delay;
  if(elapsedMs<=0)return t<0?0:ramp?clamp(t/ramp,0,1):1;
  if(t<=0)return 0;
  if(t-elapsedMs>=ramp)return 1;
  const area=x=>x<=0?0:x>=ramp?x-ramp/2:x*x/(2*ramp);
  return clamp((area(t)-area(t-elapsedMs))/elapsedMs,0,1);
 };
 const h=st.edge?rise(c.delay,c.ramp,hold)*extraFactor:0,z=st.edge?rise(lens?.delay??c.adelay,lens?.ramp??c.aramp,adsHold)*extraFactor:0;
 return {
  x:st.x*mix((c.yaw+c.extra*h)*c.scale*.01,(lens?lens.x+lens.tx*z:c.ayaw*f+c.aextra*z*extra)*c.ascale*.01,zoom),
  y:st.y*(c.invert?-1:1)*mix((c.pitch+c.extraY*h)*c.scale*c.vertical*.0001,(lens?lens.y+lens.ty*z:c.apitch*f+c.aextraY*z*extra)*c.ascale*c.verticalAds*.0001,zoom)
 };
}

export const blank=()=>({lx:0,ly:0,rx:0,ry:0,lt:0,rt:0,buttons:0,edge:0,slot:-1,source:'',micros:0,mask:0});
const webMasks=[B.a,B.b,B.x,B.y,B.lb,B.rb,B.lt,B.rt,B.back,B.start,B.ls,B.rs,B.up,B.down,B.left,B.right];
export function mapWeb(p){
 const v=blank();v.slot=p.index;v.source='USB';
 [v.lx,v.ly,v.rx,v.ry]=[p.axes[0]||0,-(p.axes[1]||0),p.axes[2]||0,-(p.axes[3]||0)];
 for(let i=0;i<webMasks.length;i++)if(i!==6&&i!==7&&p.buttons[i]?.pressed)v.buttons|=webMasks[i];
 v.lt=p.buttons[6]?.value||0;v.rt=p.buttons[7]?.value||0;
 return v;
}
const normal=n=>n<0?n/32768:n/32767;
export class Input {
 constructor(){this.view=null;this.prev=blank();this.serial=0;this.step=0;this.changed=false;this.batch=[]}
 setBuffer(array){if(array?.byteLength>=1312)this.view=new DataView(array)}
 readRing(c){
  const v=this.view;
  if(!v)return null;
  const current=v.getInt32(0,true);
  if(!current)return null;
  const begin=Math.max(1,current-31,current<this.serial?current:this.serial+1);
  let accumulated=0,last=this.prev,p;
  for(let n=Math.min(begin,current);n<=current;n++){
   const off=32+40*(n&31);
   if(v.getInt32(off,true)!==n)continue;
   const slot=v.getInt32(off+4,true);
   p=blank();p.slot=slot;p.source=slot>=0?'XInput':'';
   p.buttons=v.getUint16(off+12,true);p.lt=v.getUint8(off+16)/255;p.rt=v.getUint8(off+17)/255;
   p.lx=normal(v.getInt16(off+20,true));p.ly=normal(v.getInt16(off+22,true));
   p.rx=normal(v.getInt16(off+24,true));p.ry=normal(v.getInt16(off+26,true));
   p.micros=v.getUint32(off+28,true);p.mask=v.getInt32(off+32,true);
   if(v.getInt32(off,true)!==n){p=null;break}
   addTriggers(p,c);
   if(n>this.serial&&p.source&&p.slot===last.slot&&p.source===last.source){
    p.edge=p.buttons&~last.buttons;
    accumulated|=p.edge;
    const diff=(p.micros-last.micros)>>>0;
    // Preserve short taps and the duration of opposing stick deflections between repaints.
    // Do not retain buffers across frames, long stalls or device changes.
    if(diff>0&&diff<80000&&n===this.serial+1){
     this.batch.push({...p,span:diff});
    }else this.batch.length=0;
    if(diff>0&&diff<80000)this.step=this.step?mix(this.step,diff/1000,.04):diff/1000;
   }
   last=p;this.serial=n;
  }
  if(p){p.edge=accumulated;return p}
  this.batch.length=0;
  return {...last,edge:0};
 }
 read(c){
  this.batch.length=0;
  const old=this.prev;
  let p=c.device===5?null:this.readRing(c);
  if(!p?.source&&(c.device===0||c.device===5)){
   try{
    const f=Array.from(navigator.getGamepads()).find(k=>k?.connected&&k.mapping==='standard'&&k.axes.length>=4);
    if(f){p=mapWeb(f);addTriggers(p,c);p.edge=p.buttons&~old.buttons}
   }catch{}
  }
  if(!p)p=blank();
  this.changed=p.slot!==old.slot||p.source!==old.source;
  if(this.changed){p.edge=0;this.step=0;this.batch.length=0}
  if(p.source!=='XInput')this.batch.length=0;
  this.prev=p;
  return p;
 }
}
function addTriggers(p,c){
 if(p.lt>c.trigger*.01)p.buttons|=B.lt;if(p.rt>c.trigger*.01)p.buttons|=B.rt;
}
const standardLayout={fire:B.rt,aim:B.lt,hop:B.a,slide:B.b,reload:B.x,swap:B.y,sprint:B.ls,melee:B.rs,switchMode:B.left};
export const layouts=[
 standardLayout,
 {...standardLayout,hop:B.lb,slide:B.rs,melee:B.b},
 {...standardLayout,fire:B.rb,aim:B.lb},
 {...standardLayout,hop:B.rb,slide:B.lb},
 {...standardLayout},
 {...standardLayout,hop:B.lb},
 {...standardLayout,slide:B.rs,melee:B.b},
 {...standardLayout,hop:B.lb,slide:B.rs,melee:B.b},
 {...standardLayout,hop:B.lb,slide:B.rb},
 {...standardLayout,slide:B.rs,melee:B.b,hop:B.rb},
 {...standardLayout,switchMode:B.left}
];
const customLayout={};
export function layoutFor(c){
 if(c.layout!==4)return layouts[c.layout]||standardLayout;
 for(const k of actions)customLayout[k]=B[pads[c['bind_'+k]]];
 return customLayout;
}
export const labelKey=bit=>Object.keys(B).find(k=>B[k]===bit)?.toUpperCase()||'—';
export function mapPlay(p,c,keys,pressed){
 const layout=layoutFor(c),held=p.buttons,edge=p.edge;
 const down=k=>(held&layout[k])!==0,hit=k=>(edge&layout[k])!==0;
 const st=lookStick(p,c),move=moveStick(p,c);
 const x=move.x+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),y=move.y+Number(keys.has('KeyW'))-Number(keys.has('KeyS')),len=Math.max(1,Math.hypot(x,y));
 return {st,move:{x:x/len,y:y/len,r:Math.min(1,Math.hypot(x,y))},
  shoot:down('fire')||keys.has('Mouse0'),tap:hit('fire')||pressed.has('Mouse0'),
  aim:down('aim')||keys.has('Mouse2'),adsTap:hit('aim')||pressed.has('Mouse2'),
  hop:hit('hop')||pressed.has('Space'),slide:down('slide')||keys.has('KeyC')||keys.has('ControlLeft'),slideTap:hit('slide')||pressed.has('KeyC')||pressed.has('ControlLeft'),
  reload:hit('reload')||pressed.has('KeyR'),reloadHold:down('reload')||keys.has('KeyR'),swap:hit('swap')||pressed.has('KeyQ'),
  sprint:down('sprint')||keys.has('ShiftLeft')||!!c.autoSprint&&y>.8,zoomTap:hit('sprint')||pressed.has('ShiftLeft'),
  melee:hit('melee')||pressed.has('KeyF'),switchMode:hit('switchMode')||pressed.has('KeyB'),hasPad:!!p.source&&!keys.size&&!pressed.size};
}

// The display clock owns the round clock. XInput intervals determine the
// relative duration of each sample inside a frame, never extra game time.
const noKey=new Set();
export function advanceInput(game,input,p,dt,keys,pressed,dx=0,dy=0,mouse=false){
 const batch=input.batch,span=batch.reduce((s,v)=>s+v.span,0);
 const split=p.source==='XInput'&&!mouse&&!dx&&!dy&&batch.length>=2&&span<=80000&&dt>0&&span/1e6<dt*2.5+.003;
 if(!split){
  const u=mapPlay(p,game.c,keys,pressed);
  if(dx||dy)u.pointer={x:dx,y:dy};
  if(mouse||dx||dy)u.hasPad=false;
  game.advance(dt,u);return;
 }
 const available=Math.min(.067,dt);
 let i=0,previous=0;
 while(i<batch.length){
  const a=batch[i];let m=a.span,j=i+1;
  for(;j<batch.length;j++){
   const b=batch[j];
   if(b.edge||b.buttons!==a.buttons||b.rx!==a.rx||b.ry!==a.ry||b.lx!==a.lx||b.ly!==a.ly)break;
   m+=b.span;
  }
  const u=mapPlay(a,game.c,keys,previous?noKey:pressed);
  if(pressed.size)u.hasPad=false;
  game.advance(available*m/span,u);previous++;i=j;
 }
}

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
 zoneModel:1,zoneNear:10,alcWidth:100,cutoffScale:100,fullSpeed:27,body:0,outfit:0,alt:0,magLevel:0,barrel:0,backup:1,backupOptic:0,backupAlt:0,
 aspect:0,res:0,width:1920,height:1080,fit:0,vibrate:0,autoSprint:0,sprintHold:1,responseCal:0,cal25:100,cal50:100,cal75:100,
 turnModel:1,vertical:100,verticalAds:100,stickGuide:0,smoothing:1,scatter:0,hpLabel:1,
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
 compStyle:[0,4],zoneNear:[0,60],alcWidth:[75,260],cutoffScale:[40,200],fullSpeed:[5,100],bubble:[50,165],assistGuide:[0,2],near:[0,60],hipReach:[8,100],body:[0,4],outfit:[0,3],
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
// Scalars use hundredths internally to keep old profiles and saved slots valid.
// A fractional tenth of that unit retains the menu's 0.005 increments.
export function settingNumber(key,value){
 const units=/^o\d$/.test(key)?10:1;
 return clamp(Math.round(value*units)/units,...bounds[key]);
}
export function sanitize(data,seed=defaults){
 const out={...seed};
 if(data?.[gateKey])out[gateKey]=data[gateKey];
 for(const key of Object.keys(bounds))if(Number.isFinite(data?.[key]))out[key]=settingNumber(key,data[key]);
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
 value=settingNumber(k,value);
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
  d['o'+i]=Math.round(1000*(s>0?s:1))/10;
  const tier=val('aim_speed_ads_'+i,-1);
  d['s'+i]=tier<0?d.zoom:clamp(Math.round(tier)+1,1,8);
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
// Physical travel is per local device slot, not a sensitivity setting.
// A symbol survives runtime config copies but cannot enter JSON profiles.
export const gateKey=Symbol('stick travel');
export const sectors=16;
const circle=sectors/(2*Math.PI);
const sectorOf=(x,y)=>(Math.atan2(y,x)*circle+sectors)%sectors;
const offsetKey=(c,right)=>[c[right?'rightOffsetX':'leftOffsetX']||0,c[right?'rightOffsetY':'leftOffsetY']||0];
export function gateProfile(value,c){
 const out={};
 for(const k of ['right','left']){
  const e=value?.[k],arr=e?.limits;
  if(!Array.isArray(arr)||arr.length!==sectors||!Array.isArray(e.center)||e.center.length!==2)continue;
  const center=offsetKey(c,k==='right');
  if(center.some((v,i)=>v!==e.center[i]))continue;
  const limits=Array.from(arr);
  if(!limits.every(x=>Number.isInteger(x)&&x>=780&&x<=1000))continue;
  out[k]={center,limits};
 }
 return out.right||out.left?out:null;
}
// Integrate each observed controller interval exactly once. A stale native
// reading cannot count as another sample. Keep only moments and extrema,
// not a variable-sized list of physical controller observations.
export class CenterWindow{
 constructor(){
  this.previous=null;this.clock=null;this.count=this.elapsed=0;this.failure='';
  this.min=[1,1,1,1];this.max=[-1,-1,-1,-1];this.sum=[0,0,0,0];
 }
 add(raw,clock){
  if(this.failure)return;
  const span=this.clock===null?0:(clock-this.clock)>>>0;
  if(this.clock!==null&&(!span||span>0x80000000))return;
  if(span>100000){this.failure='gap';return}
  const sample=[raw.lx,raw.ly,raw.rx,raw.ry];
  for(let i=0;i<4;i++){
   const v=sample[i];
   if(!Number.isFinite(v)||Math.abs(v)>.15){this.failure='moved';return}
   this.min[i]=Math.min(this.min[i],v);this.max[i]=Math.max(this.max[i],v);
   if(span)this.sum[i]+=(v+this.previous[i])*.5*span;
  }
  this.previous=sample;this.count++;this.elapsed+=span;this.clock=clock;
 }
 feed(state,batch,stamp,lost=false){
  if(lost){this.failure='gap';return}
  if(state.source==='XInput'){
   for(const next of batch)this.add(next,next.micros>>>0);
   this.add(state,state.micros>>>0);
  }else this.add(state,Math.round(stamp*1000)>>>0);
 }
 result(){
  if(this.failure||this.elapsed<1850000||this.count<24)return null;
  const avg=this.sum.map(v=>v/this.elapsed);
  if(avg.some((v,i)=>this.max[i]-v>.04||v-this.min[i]>.04))return null;
  // Keep half-step ties symmetric even after summing irregular intervals.
  return avg.map(v=>Math.sign(v)*Math.round(Math.abs(v)*1000+1e-10)||0);
 }
}


// One diagnostic session, owned by the visible controller window. No
// smoothing, calibration writes, simulated input or device access here.
// dt is time between observed samples, not a claim about USB polling.
export const returnDirections=['右','左','上','下'];
export class ReturnProbe{
 constructor(c,right=true){
  this.right=right;this.center=offsetKey(c,right).map(v=>v*.001);
  this.clock=null;this.x=this.y=0;this.phase='still';this.turns=[];
  this.resetBaseline();
 }
 resetBaseline(){
  this.meanX=this.meanY=this.energy=this.span=this.count=0;
  this.interrupted=false;
 }
 resetTurn(){
  this.phase='ready';this.arm=0;this.pressing=false;this.rebound=0;
  this.tail=this.post=this.samples=this.gap=0;
 }
 feed(raw,batch,stamp,lost=false){
  if(this.phase==='done')return;
  if(lost){
   this.clock=null;
   if(this.phase==='still')this.resetBaseline();else this.resetTurn();
   this.interrupted=true;return;
  }
  if(raw.source==='XInput'&&batch?.length){
   for(const p of batch)this.next(p,p.micros>>>0);
  }else this.next(raw,raw.source==='XInput'?raw.micros>>>0:Math.round(stamp*1000)>>>0);
 }
 next(raw,us){
  if(this.clock==null){this.clock=us;return}
  const delta=(us-this.clock)>>>0;
  // Duplicate display refreshes are not additional hardware readings.
  if(!delta||delta>0x80000000)return;
  this.clock=us;
  this.sample(this.right?raw.rx:raw.lx,this.right?raw.ry:raw.ly,delta*.000001);
 }
 sample(x,y,dt){
  if(this.phase==='done'||!(dt>0))return;
  if(!Number.isFinite(x+y+dt)||dt>.080){
   if(this.phase==='still')this.resetBaseline();
   else this.resetTurn();
   this.interrupted=true;return;
  }
  if(this.phase==='still'){
   this.x=x;this.y=y;
   if(Math.max(Math.abs(x),Math.abs(y))>.15||this.count>0&&Math.hypot(x-this.meanX,y-this.meanY)>.045){
    this.resetBaseline();this.interrupted=true;return;
   }
   // Weighted Welford estimate. Repeated display frames cannot inflate
   // the sample count. Static bias and motion around that bias are distinct.
   const time=Math.min(dt,2-this.span),dx=x-this.meanX,dy=y-this.meanY;
   this.count++;this.span+=time;
   this.meanX+=dx*time/this.span;this.meanY+=dy*time/this.span;
   this.energy+=time*(dx*(x-this.meanX)+dy*(y-this.meanY));
   if(this.span<2-1e-9)return;
   this.noise=Math.sqrt(Math.max(0,this.energy/this.span));
   this.offset=Math.hypot(this.meanX-this.center[0],this.meanY-this.center[1]);
   this.resetTurn();this.interrupted=false;
   return;
  }
  const n=this.turns.length,dx=this.x=x-this.meanX,dy=this.y=y-this.meanY;
  const along=(n<2?dx:dy)*(n%2?-1:1),across=Math.abs(n<2?dy:dx);
  if(this.phase==='ready'){
   const aligned=along>=.70&&across<=.24;
   // The first high reading marks the start, not the end, of the hold.
   this.arm=aligned&&this.pressing?this.arm+dt:0;this.pressing=aligned;
   if(this.arm>=.060-1e-9){this.phase='held';this.interrupted=false}
   return;
  }
  if(across>.29||along<-.55||this.phase==='tail'&&along>.45){
   this.resetTurn();this.interrupted=true;return;
  }
  if(this.phase==='held'){
   if(along>.10)return;
   this.phase='tail';this.post=0;
  }else this.post+=dt;
  this.gap=Math.max(this.gap,dt);
  if(this.post<=.100+1e-9){
   this.rebound=Math.max(this.rebound,-along);
   this.tail=Math.hypot(dx,dy);this.samples++;
  }
  if(this.post<.100-1e-9)return;
  if(this.samples<3){
   this.resetTurn();this.interrupted=true;return;
  }
  this.turns.push({peak:this.rebound,tail:this.tail,count:this.samples,gap:this.gap});
  this.resetTurn();
  if(this.turns.length===returnDirections.length)this.phase='done';
 }
}


// Measure two separate rim visits to every direction. Repeated polls do
// not count as another visit. Let the user pause or reverse at any time.
export class GateSweep{
 constructor(c,right=true){
  this.right=right;this.center=offsetKey(c,right);this.tip={x:0,y:0,r:0};
  this.best=new Float64Array(sectors);this.other=new Float64Array(sectors);
  this.seen=new Int32Array(sectors);this.mark=0;this.count=0;this.visits=0;
  this.last=-1;this.locked=false;
 }
 sample(raw){
  const x=(this.right?raw.rx:raw.lx)-this.center[0]*.001,y=(this.right?raw.ry:raw.ly)-this.center[1]*.001;
  if(!Number.isFinite(x+y))return;
  const r=Math.hypot(x,y);this.tip.x=x;this.tip.y=y;this.tip.r=r;
  if(this.locked||r<.78)return;
  const a=sectorOf(x,y),i=Math.round(a)%sectors,v=Math.min(1,r);
  if(this.last!==i){
   this.last=i;
   // A new pass requires reaching the opposite side in between.
   this.mark|=1<<((i+sectors/2)%sectors);
  }
  if(Math.abs(a-Math.round(a))>.42)return;
  const bit=1<<i;
  const was=this.finished(i);
  if((this.mark&bit)||!this.seen[i]){
   this.mark&=~bit;
   this.other[i]=Math.max(this.best[i],this.other[i]);
   this.best[i]=v;this.seen[i]++;this.visits+=this.seen[i]<=2?1:0;
  }else if(v>this.best[i])this.best[i]=v;
  this.count+=Number(this.finished(i))-Number(was);
  if(this.count===sectors)this.locked=true;
 }
 finished(i){return this.seen[i]>1&&Math.abs(this.best[i]-this.other[i])<=.055}
 result(){
  if(!this.locked)return null;
  const limits=Array.from(this.best,(a,i)=>Math.round(Math.max(a,this.other[i])*1000));
  return {center:[...this.center],limits};
 }
}
// Remap only the outer half of available travel. Centre, stick direction,
// user dead zone and the full-scale endpoints are preserved. A calibrated
// centre must not make it impossible to get extra yaw on the short side.
function hardwareGain(x,y,cx,cy,profile){
 const sq=x*x+y*y;
 if(sq<=.25||sq>=1||(!profile&&!cx&&!cy))return 1;
 const r=Math.sqrt(sq);
 let limit=1;
 if(profile){
  const a=sectorOf(x,y),i=Math.floor(a),limits=profile.limits;
  limit=mix(limits[i],limits[(i+1)%sectors],a-i)*.001;
 }
 if(cx||cy){
  const dot=(x*cx+y*cy)/r;
  limit=Math.min(limit,Math.sqrt(Math.max(0,1-cx*cx-cy*cy+dot*dot))-dot);
 }
 if(limit>=1)return 1;
 if(r>=limit)return 1/r;
 const t=(r-.5)/(limit-.5);
 return 1+(1-limit)*t*t*(3-2*t)/r;
}
export function axes(raw,c,eye){
 const flip=c.stick===1||c.stick===3,legacy=c.stick>=2;
 const up=eye!==flip,right=legacy?!up:up;
 const cx=(right?c.rightOffsetX:c.leftOffsetX)/1000,cy=(up?c.rightOffsetY:c.leftOffsetY)/1000;
 let x=(right?raw.rx:raw.lx)-cx,y=(up?raw.ry:raw.ly)-cy;
 if(cx||cy||c[gateKey]){
  const gates=c[gateKey],gx=right?gates?.right:gates?.left,gy=up?gates?.right:gates?.left;
  if(right===up){
   if(cx||cy||gx){const gain=hardwareGain(x,y,cx,cy,gx);x*=gain;y*=gain}
  }else{
   // Mixed-axis layouts use two different physical sticks. Never allow the
   // movement axis to alter the look axis on the other device channel.
   if(cx||gx)x*=hardwareGain(x,0,cx,0,gx);
   if(cy||gy)y*=hardwareGain(0,y,0,cy,gy);
  }
 }
 return {x,y};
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
// Integrate the speed envelope instead of sampling the end of a frame.
// Normal tiers add speed in three stages. ALC and legacy use the straight ramp.
// The stick transfer itself remains linear for Linear / ALC response curve 0.
export function rampRate(u,staged=true){
 if(u<=0)return 0;
 if(u>=1)return 1;
 if(!staged)return u;
 return u<=.3?.5*u:u<=.6?.15+(u-.3)*(5/6):.4+(u-.6)*1.5;
}
export function rampArea(u,staged=true){
 if(u<=0)return 0;
 if(u>=1)return u-(staged?.615:.5);
 if(!staged)return .5*u*u;
 if(u<=.3)return .25*u*u;
 if(u<=.6){const h=u-.3;return .0225+h*(.15+h*(5/12))}
 const h=u-.6;
 return .105+h*(.4+h*.75);
}
function rise(delay,ramp,hold,elapsed,staged){
 const end=hold-delay,start=end-elapsed;
 if(elapsed<=0)return end<0?0:ramp?rampRate(end/ramp,staged):1;
 if(end<=0)return 0;
 if(start>=ramp)return 1;
 if(!ramp)return clamp(end/elapsed,0,1);
 return clamp((rampArea(end/ramp,staged)-rampArea(start/ramp,staged))*ramp/elapsed,0,1);
}
export function turnRate(c,st,zoom,hold,elapsedMs=0,adsHold=hold,extraFactor=1,lens=null){
 const f=lens?0:scopeFactor(c),extra=lens?0:extraScale(c);
 const staged=c.turnModel===1&&!c.alc;
 const h=st.edge&&zoom<1?rise(c.delay,c.ramp,hold,elapsedMs,staged)*extraFactor:0;
 const z=st.edge&&zoom>0?rise(lens?.delay??c.adelay,lens?.ramp??c.aramp,adsHold,elapsedMs,staged)*extraFactor:0;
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
// Adapted Windows-only subset, grouped by common layout. All axes have
// distinct indices. Omitted half axes, inverted axes and ambiguous layouts.
// https://github.com/mdqinc/SDL_GameControllerDB/tree/ad9777100860e892d4970b7061e0efddd08f9f8a
/*
Copyright (C) 1997-2025 Sam Lantinga <slouken@libsdl.org>

This software is provided 'as-is', without any express or implied
warranty.  In no event will the authors be held liable for any damages
arising from the use of this software.

Permission is granted to anyone to use this software for any purpose,
including commercial applications, and to alter it and redistribute it
freely, subject to the following restrictions:

1. The origin of this software must not be misrepresented; you must not
   claim that you wrote the original software. If you use this software
   in a product, an acknowledgment in the product documentation would be
   appreciated but is not required.
2. Altered source versions must be plainly marked as such, and must not be
   misrepresented as being the original software.
3. This notice may not be removed or altered from any source distribution.

*/
// Four signed axis indices then A B X Y LB RB LT RT View Menu LS RS
// and (optionally) four d-pad buttons. A negative index n means axes[-1-n].
const extraPads=new Map();
for(const [layout,ids] of [
 [[-1,-2,-8,-6,0,1,2,3,4,5,10,11,6,7,8,9],'07384736'],
 [[-1,-2,-6,-3,0,1,2,3,4,5,-4,-5,8,9,6,7],'146ba101'],
 [[-1,-2,-6,-3,0,1,3,2,4,5,6,7,8,9,10,11],'22ba1020'],
 [[-1,-2,-6,-3,1,2,0,3,4,5,6,7,9,8,10,11],'06a3ff0d'],
 [[-1,-2,-6,-3,2,1,3,0,4,5,6,7,8,9,10,11],'12bdc001'],
 [[-1,-2,-6,-3,2,1,3,0,6,7,4,5,8,9,10,11],'0e6f0003'],
 [[-1,-2,-6,-3,2,1,3,0,6,7,4,5,8,11,9,10],'0e8f1006'],
 [[-1,-2,-6,-3,2,3,0,1,4,6,5,7,8,9,10,11],'07b50315'],
 [[-1,-2,-5,-3,2,1,3,0,6,7,4,5,8,9,10,11],'0810000311ff3341'],
 [[-1,-2,-4,-7,11,10,9,8,7,6,-5,-6,13,3,5,4],'09557214'],
 [[-1,-2,-4,-6,0,1,3,4,6,7,8,9,10,11,13,14],'050213092dc8301d'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,-6,-3,6,7,8,9],'1badfd01'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,-3,-6,6,7,8,9],'007918d4044fb326045e0291045e02d1045e02dd045e02e0045e02e3045e02fd045e02ff045e0719045e0b0c045e0b13046dc21d0738455607384586073847160738b7260e6f01130e6f01390e6f01460e6f02130e6f02a80e6f03010e6f04010e6f04130f0d00860f0d008c0f0d00c00f0d00dc103814301038143115320a0315320a141689fd001689fe001badf0161badf90124c6543a24c65b0224c65d0435371004'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,-3,-6,6,7,9,10],'0e6f02c80f0d006724c6fafe28de11fc'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,6,7,8,9,10,11],'062a2410'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,10,11,6,7,8,9],'07384526073847260f0d000c15e43f101badf5011badf9001badfd0024c6530024c6531a'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,10,11,7,6,8,9],'0c1288020e4c35100f0d000d'],
 [[-1,-2,-4,-5,0,1,2,3,4,5,12,11,8,9,6,7],'18d19400'],
 [[-1,-2,-4,-5,0,1,2,3,5,4,10,11,7,6,8,9],'045e0202046dca84046dca880738451607384536'],
 [[-1,-2,-4,-5,0,1,2,3,6,7,8,9,10,11,12,13],'04b42411'],
 [[-1,-2,-4,-5,0,1,2,3,9,10,11,12,15,4,13,14,5,6,7,8],'1234bead'],
 [[-1,-2,-4,-5,0,1,2,3,10,11,5,4,7,6,8,9],'045e0289'],
 [[-1,-2,-4,-5,0,1,3,4,6,7,8,9,2,15,13,5],'20bc5052'],
 [[-1,-2,-4,-5,0,1,3,4,6,7,8,9,10,11,12,13],'04b42412'],
 [[-1,-2,-4,-5,0,1,3,4,6,7,8,9,10,11,13,14],'0079181c0079184f0111143105ac033d05ac044d05ac061a0b0579050b0579060f0d01961001000210381441153207051532070719157856194904021949040920bc550020d6402620d6403324c6891a24c6891b24c6892a24c6892b256305262dc821012dc830112dc830122dc830152dc830162dc830172dc8301b2dc8301c2dc831002dc831052dc8310a2dc860123537100735371022353710463537109435371116'],
 [[-1,-2,-4,-5,0,1,3,4,8,9,6,7,10,11,13,14],'05ac022c'],
 [[-1,-2,-4,-5,1,0,4,3,6,7,8,9,10,11,13,14],'200290002dc828652dc831012dc831022dc831032dc831042dc838202dc851112dc851122dc860032dc860062dc860092dc861032dc890002dc890012dc8ab1138200009'],
 [[-1,-2,-4,-5,1,0,4,3,8,9,6,7,10,11,13,14],'10029000'],
 [[-1,-2,-4,-5,1,2,0,3,4,5,-3,-6,8,9,10,11],'0f0d00af'],
 [[-1,-2,-4,-5,1,2,0,3,4,5,6,7,8,9,10,11],'06a3f51806a3f51a0738526207385266'],
 [[-1,-2,-4,-5,1,2,0,3,6,7,8,9,5,4,10,11,12,13,14,15],'289b0044'],
 [[-1,-2,-4,-5,1,3,0,2,6,7,8,9,4,5,14,15,10,11,12,13],'16d00a6016d00d0416d00d0516d00d0616d00d07'],
 [[-1,-2,-4,-5,2,1,3,0,4,5,6,7,8,9,10,11],'20158201'],
 [[-1,-2,-4,-5,2,1,3,0,4,5,6,7,8,11,9,10],'88880308'],
 [[-1,-2,-4,-5,2,1,3,0,6,7,4,5,8,11,9,10],'12415004'],
 [[-1,-2,-4,-5,2,3,0,1,8,11,12,13,17,20,14,15],'056e200a'],
 [[-1,-2,-4,-5,4,5,7,8,10,11,12,13,14,15,17,18],'358a0102358a0201358a0203358a0204'],
 [[-1,-2,-4,-5,6,7,9,10,12,13,14,15,16,17,19,20],'27f80bbf'],
 [[-1,-2,-4,-5,11,10,9,8,7,6,5,4,3,2,1,0],'37d72816'],
 [[-1,-2,-4,-5,15,14,13,12,11,10,-3,-6,7,6,9,8],'2378100a'],
 [[-1,-2,-4,-5,27,26,25,24,23,22,21,20,19,18,17,16],'19150040'],
 [[-1,-2,-4,-3,0,1,2,3,4,5,6,7,8,9,11,12],'124b4d01'],
 [[-1,-2,-4,-3,0,1,2,3,4,6,5,7,8,9,10,11],'0e8f0012'],
 [[-1,-2,-4,-3,0,1,2,3,4,6,5,7,8,10,12,11],'050d0803'],
 [[-1,-2,-4,-3,0,1,2,3,6,4,7,5,8,9,10,11],'1a5c3033'],
 [[-1,-2,-4,-3,0,1,3,2,4,5,6,7,8,9,10,11],'22ba0107'],
 [[-1,-2,-4,-3,0,1,3,4,6,8,7,9,12,14,10,11],'11c05044'],
 [[-1,-2,-4,-3,1,2,0,3,4,5,6,7,8,9,10,11],'06a3040b187c0600'],
 [[-1,-2,-4,-3,1,2,0,3,4,5,6,7,12,9,10,11],'06a3040c'],
 [[-1,-2,-4,-3,2,1,3,0,4,5,6,7,8,9,10,11],'0f3001070f30010b'],
 [[-1,-2,-4,-3,2,1,3,0,6,7,4,5,8,9,10,11],'04d9000204d90f160810000112bde001'],
 [[-1,-2,-4,-3,2,1,3,0,6,7,4,5,8,9,10,11,12,14,15,13],'0b430003'],
 [[-1,-2,-4,-3,2,1,3,0,6,7,4,5,8,11,9,10],'0e8f100912bde002'],
 [[-1,-2,-4,-3,2,1,3,0,6,7,4,5,9,8,10,11],'0f30010a19fa8d91'],
 [[-1,-2,-4,-3,2,3,0,1,4,5,6,7,10,11,8,9],'056e201005ef0003f7660001'],
 [[-1,-2,-4,-3,2,3,0,1,4,6,5,7,8,9,10,11],'07b503120f3001100f300112'],
 [[-1,-2,-3,-6,0,1,2,3,4,5,-4,-5,6,7,10,11],'19490419'],
 [[-1,-2,-3,-6,0,1,2,3,4,5,-4,-5,18,9,10,11,12,13,14,15],'10381418'],
 [[-1,-2,-3,-6,0,1,2,3,4,5,10,11,6,8,7,9],'07384426'],
 [[-1,-2,-3,-6,0,1,2,3,5,4,6,7,13,12,14,15,8,9,10,11],'062a0020'],
 [[-1,-2,-3,-6,0,1,3,4,2,5,-4,-5,16,19,9,10],'38d2101038d21012'],
 [[-1,-2,-3,-6,0,1,3,4,6,7,8,-8,10,11,13,14],'27173144'],
 [[-1,-2,-3,-6,0,1,3,4,6,7,8,9,10,11,13,14],'04b4241005ac022d05ac056b0a1200010f0d012311c051002dc8210073310001'],
 [[-1,-2,-3,-6,0,1,4,5,6,2,7,3,9,8,10,11],'1dd8000e'],
 [[-1,-2,-3,-6,0,2,1,3,10,11,-4,-5,17,16,8,9,4,5,6,7],'2e8a10dd'],
 [[-1,-2,-3,-6,1,0,3,2,10,11,-4,-5,17,16,8,9,4,5,6,7],'2e8a10df'],
 [[-1,-2,-3,-6,1,0,4,3,6,7,8,9,10,11,13,14],'2dc828202dc828402dc830012dc838102dc890152dc8ab20'],
 [[-1,-2,-3,-6,1,2,0,3,4,5,-4,-5,8,9,10,11],'044fd00e054c05c4054c05c5054c09cc054c0ba0054c0ce6054c0df2054c0e5f0738318007388250073883840c1207080c1207130c120e100c120e110c120e130c120e150c120e160c120e180c120e1e0c120ef70c120ef90c121cf20c121cf30c121cf40c121cf50c121cf60c121e100c121e110c121e120c121e180c121e190c121e1c0c1257a80c1257a90c1257aa0c1257ab0c12f11c0e120c120e160c120f0d00550f0d00660f0d006a0f0d008a0f0d009c0f30110111c04001146b0d01146b0d02146b0d131532040115321000153210041532100715321009153211001e1a0c1220d6792a2c2225002e95772532850d1732850d1998860025'],
 [[-1,-2,-3,-6,1,2,0,3,4,5,-4,-5,8,13,10,11],'0f0d00a0'],
 [[-1,-2,-3,-6,1,2,0,3,4,5,-4,-5,13,9,10,11],'0c120ef12c222300'],
 [[-1,-2,-3,-6,1,2,0,3,4,5,6,7,8,9,10,11],'0079181b044fb323044fb32807384520073852630f0d00100f0d00130f0d00210f0d00260f0d00320f0d00420f0d004b0f0d00510f0d005b0f0d00640f0d007b0f0d00840f0d00a50f0d00aa0f0d00ee0f30111210c482c01235ab11146b061114d8cd0714d8face2f24003975450104'],
 [[-1,-2,-3,-6,1,2,0,3,5,4,-5,7,8,9,10,11],'07388481'],
 [[-1,-2,-3,-6,2,1,3,0,4,5,-4,-5,8,9,10,11],'0079188f'],
 [[-1,-2,-3,-6,2,1,3,0,4,5,6,7,8,9,10,11],'00790126040b653004b4c6810e8f000367082666'],
 [[-1,-2,-3,-6,9,8,7,6,5,4,-4,-5,11,0,3,2],'09557210'],
 [[-1,-2,-3,-5,0,1,2,3,4,5,10,11,7,6,8,9],'0c12880a'],
 [[-1,-2,-3,-5,1,0,3,4,6,7,8,9,10,11,13,14],'100801e5'],
 [[-1,-2,-3,-5,1,2,0,3,4,5,6,7,8,9,10,11],'06a3062106a3f62006a3f623'],
 [[-1,-2,-3,-5,2,1,3,0,4,5,6,7,8,9,10,11],'00790002007900070079000a83800003'],
 [[-1,-2,-3,-5,2,3,0,1,4,5,6,7,8,9,10,11],'11ff3331'],
 [[-1,-2,-3,-4,0,1,2,3,4,5,-6,-5,9,10,7,8],'0b054500'],
 [[-1,-2,-3,-4,0,1,2,3,4,5,6,7,8,9,10,11],'057e20090583a0090583b0310c4543200f0d00f610f5018f11c955f011eca7e11345100013453008146b0302146b0303146b0c01146b55001a3408061a3408091a3408232345e01553476d61'],
 [[-1,-2,-3,-4,0,1,2,3,4,5,6,7,10,11,8,9],'05832050'],
 [[-1,-2,-3,-4,0,1,2,3,4,6,5,7,8,9,10,11],'0d9d30110d9d3013'],
 [[-1,-2,-3,-4,0,1,2,3,6,7,4,5,9,8,10,11],'20060118'],
 [[-1,-2,-3,-4,0,1,2,3,9,10,-5,-6,4,6,7,8,11,12,13,14],'0f0d00d8'],
 [[-1,-2,-3,-4,0,1,3,2,4,5,6,7,8,9,10,11],'0e8f310f146b0301'],
 [[-1,-2,-3,-4,0,1,3,2,6,7,4,5,8,9,11,12,13,14,15,16],'057e0330'],
 [[-1,-2,-3,-4,0,1,3,4,6,7,-6,-5,10,11,13,14],'2dc83013'],
 [[-1,-2,-3,-4,0,1,3,4,6,7,8,9,10,11,13,14],'25630623'],
 [[-1,-2,-3,-4,0,2,1,3,4,6,5,7,8,9,10,11],'044fb304044fb312044fb315044fb320044fd00111c05041'],
 [[-1,-2,-3,-4,0,2,1,3,4,6,5,7,9,10,11,12],'044fb300'],
 [[-1,-2,-3,-4,0,2,1,3,8,9,10,11,4,5,6,7],'12098844'],
 [[-1,-2,-3,-4,1,0,2,3,4,5,6,7,8,9,10,11],'0e6f01850f301102'],
 [[-1,-2,-3,-4,1,0,3,2,4,5,6,7,8,9,10,11],'0f0d0202'],
 [[-1,-2,-3,-4,1,0,4,3,6,7,8,9,10,11,13,14],'2dc860002dc860012dc860022dc861002dc861012dc86102'],
 [[-1,-2,-3,-4,1,2,0,3,4,5,6,7,8,9,10,11],'007918000079181a044fd007044fd009046dc216046dc218046dc219046dcad1046dcad2056e20130738325007383384073882630738a8560c120e200c120e210e6f01110e6f01140e6f01190e6f011a0e6f011e0e6f01280e6f012f0e6f01300e6f01320e6f01800e6f01810e6f01840e6f01870e6f01880e6f01890e6f02140e6f13140e6f63020e8f11140e8f310d0e8f31140f0d00090f0d00490f0d004d0f0d00540f0d005c0f0d006b0f0d006e0f0d00850f0d008b0f0d00a60f0d00c10f0d00c90f0d010111c0550312bdc003146b0902146b0d08146b0d1014d8a001153204021532100a1a3402031a34083620d6006020d6319f20d6571d20d6576d20d6579520d657c720d657e520d6a71020d6a71120d6a71220d6a71320d6a71420d6a72020d6ca6d2185010225f083c12c22230262dda71562dda7166469646975451122'],
 [[-1,-2,-3,-4,1,2,0,3,6,7,4,5,8,9,10,11],'acc4801c'],
 [[-1,-2,-3,-4,1,2,0,3,7,5,6,4,8,9,10,11],'07383481'],
 [[-1,-2,-3,-4,1,2,0,3,10,5,11,7,8,9,4,6],'0f0d003d'],
 [[-1,-2,-3,-4,2,1,0,3,4,5,6,7,8,9,10,11],'066270d5'],
 [[-1,-2,-3,-4,2,1,3,0,4,5,6,7,8,9,10,11],'00790122007918d205ac055b05b810020e8f000811c0550011c0550511c0550611c0910511c29107145f01c519fa060719fafff01c101c1720bc126020bc126320bc126420bc216320bc910020e85860256305232563057525f083c225f083c325f083c425f0c12125f0c1312f24002d'],
 [[-1,-2,-3,-4,2,1,3,0,5,7,4,6,9,8,10,11],'09258868'],
 [[-1,-2,-3,-4,2,1,3,0,6,7,4,5,8,9,10,11],'1dd8000f1dd80010'],
 [[-1,-2,-3,-4,2,1,3,0,6,7,4,5,8,11,9,10,12,14,15,13],'66660667'],
 [[-1,-2,-3,-4,2,1,3,0,6,7,4,5,9,8,10,11],'05e30596092518010925180209258800092588660925888866668801'],
 [[-1,-2,-3,-4,2,1,3,0,6,7,4,5,9,8,10,11,12,14,15,13],'1a1522626666880266668804'],
 [[-1,-2,-3,-4,2,3,0,1,4,5,6,7,8,9,10,11],'05b8100405b81006'],
 [[-1,-2,-3,-4,2,3,0,1,4,5,6,7,10,11,8,9],'056e2003056e2005056e200e056e200f05fd300212415044'],
 [[-1,-2,-3,-4,2,3,0,1,4,5,6,7,11,10,8,9],'06a3ff0c'],
 [[-1,-2,-3,-4,2,3,1,0,4,5,6,7,8,9,10,11],'0e6f1113'],
 [[-1,-2,-3,-4,5,3,4,2,8,9,6,7,12,13,10,11],'1dd8000b'],
 [[-1,-2,-3,-4,7,6,4,5,0,2,1,3,10,12,8,9],'06f8a300'],
 [[-1,-2,-3,-4,14,13,15,12,10,11,8,9,0,3,1,2,4,6,7,5],'88880408'],
 ])for(let n=0;n<ids.length;n+=8)extraPads.set(ids.slice(n,n+8),layout);
export const supportedExtraPads=extraPads.size;
export function mapExtra(p,guard){
 if(!p?.connected||p.mapping!==''||!p.axes||!p.buttons||p.axes.length<4||typeof p.id!=='string')return null;
 const match=/(?:Vendor:\s*([a-f0-9]{4})\s+Product:\s*([a-f0-9]{4})\b)|^(?:([a-f0-9]{4})-([a-f0-9]{4})-)/i.exec(p.id);
 if(!match)return null;
 const id=((match[1]||match[3])+(match[2]||match[4])).toLowerCase(),layout=extraPads.get(id);
 if(!layout)return null;
 for(let i=0;i<layout.length;i++){
  const n=layout[i];
  if(n<0){
   const v=p.axes[-1-n];
   if(!Number.isFinite(v)||v<-1.002||v>1.002)return null;
  }else if(!p.buttons[n]||typeof p.buttons[n].pressed!=='boolean')return null;
 }
 const v=blank();v.source='USB';v.slot=p.index;v.padKey=id;
 const axis=n=>clamp(p.axes[-1-layout[n]],-1,1);
 v.lx=axis(0);v.ly=-axis(1);v.rx=axis(2);v.ry=-axis(3);
 const key=id+'_'+p.index;
 if(guard.extraKey!==key){guard.extraKey=key;guard.extraArmed=0}
 for(let i=4;i<layout.length;i++){
  const n=layout[i];
  if(i===10||i===11){
   // Do not let an unknown centred raw axis look like a held trigger.
   const mask=i===10?1:2;
   const raw=n<0?axis(i):p.buttons[n].pressed?1:-1;
   if(raw<=-.98)guard.extraArmed|=mask;
   const value=!(guard.extraArmed&mask)||raw<=-.98?0:(raw+1)*.5;
   if(i===10)v.lt=value;else v.rt=value;
  }else if(p.buttons[n].pressed)v.buttons|=webMasks[i-4];
 }
 // Chromium may expose a POV switch in the tenth raw axis. Ignore neutral
 // values outside the unit range, and anything off the eight-position grid.
 if(layout.length===16&&p.axes.length>=10){
  const angle=(p.axes[9]+1)*3.5,pos=Math.round(angle);
  if(pos>=0&&pos<=7&&Math.abs(pos-angle)<.03)
   v.buttons|=[B.up,B.up|B.right,B.right,B.down|B.right,B.down,B.down|B.left,B.left,B.up|B.left][pos];
 }
 return v;
}

const normal=n=>n<0?n/32768:n/32767;
export class Input {
 constructor(){this.view=null;this.prev=blank();this.serial=0;this.step=0;this.changed=false;this.batch=[];this.lost=false}
 setBuffer(array){if(array?.byteLength>=1312)this.view=new DataView(array)}
 readRing(c){
  const v=this.view;
  if(!v)return null;
  const current=v.getInt32(0,true);
  // A diagnostic must never interpret an overwritten part of the ring as
  // a still stick. Gameplay can continue using the most recent samples.
  if(this.serial&&(current<this.serial||current-this.serial>32))this.lost=true;
  if(!current)return null;
  const begin=Math.max(1,current-31,current<this.serial?current:this.serial+1);
  let accumulated=0,last=this.prev,p;
  for(let n=Math.min(begin,current);n<=current;n++){
   const off=32+40*(n&31);
   if(v.getInt32(off,true)!==n){this.lost=true;continue}
   const slot=v.getInt32(off+4,true);
   p=blank();p.slot=slot;p.source=slot>=0?'XInput':'';
   p.buttons=v.getUint16(off+12,true);p.lt=v.getUint8(off+16)/255;p.rt=v.getUint8(off+17)/255;
   p.lx=normal(v.getInt16(off+20,true));p.ly=normal(v.getInt16(off+22,true));
   p.rx=normal(v.getInt16(off+24,true));p.ry=normal(v.getInt16(off+26,true));
   p.micros=v.getUint32(off+28,true);p.mask=v.getInt32(off+32,true);
   if(v.getInt32(off,true)!==n){this.lost=true;p=null;break}
   addTriggers(p,c);
   if(n>this.serial&&(!p.source||p.slot!==last.slot||p.source!==last.source)){
    // A second device can be selected between two repaints.
    if(this.serial)this.lost=true;
    this.batch.length=0;this.step=0;accumulated=0;
   }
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
  this.lost=false;
  const old=this.prev;
  let p=c.device===5?null:this.readRing(c);
  if(!p?.source&&(c.device===0||c.device===5)){
   try{
    const web=Array.from(navigator.getGamepads());
    const f=web.find(k=>k?.connected&&k.mapping==='standard'&&k.axes.length>=4);
    if(f)p=mapWeb(f);
    else{
     for(const k of web){
      const extra=mapExtra(k,this);
      if(extra){p=extra;break}
     }
    }
    if(p?.source){addTriggers(p,c);p.edge=p.buttons&~old.buttons}
   }catch{}
  }
  if(!p)p=blank();
  if(!p.padKey){this.extraKey=null;this.extraArmed=0}
  this.changed=p.slot!==old.slot||p.source!==old.source||p.padKey!==old.padKey;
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
// Repaint time still owns simulation time. Recover the sample phase at the
// right edge of each frame from the unsigned native clock. A state persists
// to the next poll, not for a frame-scaled copy of the *preceding* interval.
// The newest edge is consumed in this repaint. Never queue a future frame.
function timedSamples(game,input,p,dt,span,keys,pressed){
 const prev=game.lastNative,age=game.nativeAge||0;
 const us=dt*1e6,step=clamp(input.step*1000||2000,500,9000);
 const continuous=prev&&prev.slot===p.slot&&((p.micros-prev.micros)>>>0)===span&&age<24000;
 game.lastNative=p;
 game.nativeAge=continuous?clamp(age+us-span,0,span?step*1.25:32000):0;
 if(!continuous||span<=0)return false;
 if(span>=67000||Math.abs(age+us-span)>Math.max(9000,step*3)){game.nativeAge=0;return false}
 const batch=input.batch,tail=game.nativeAge;
 let state=prev,start=0,sent=0,elapsed=0;
 // Each changed sample must get a nonzero slice even if a poll was late.
 const guard=Math.min(25,us/(batch.length+1)*.125);
 for(let i=0;i<batch.length;i++){
  const sample=batch[i];elapsed+=sample.span;
  if(!sample.edge&&sample.buttons===state.buttons&&sample.rx===state.rx&&sample.ry===state.ry&&sample.lx===state.lx&&sample.ly===state.ly)continue;
  const end=clamp(us-tail-(span-elapsed),start+guard,us-guard*(batch.length-i));
  if(sent||state!==prev||end>guard){
   const u=mapPlay(state===prev&&state.edge?{...state,edge:0}:state,game.c,keys,sent?noKey:pressed);
   if(pressed.size)u.hasPad=false;
   game.advance((end-start)*1e-6,u);sent++;start=end;
  }
  state=sample;
 }
 const u=mapPlay(state===prev&&state.edge?{...state,edge:0}:state,game.c,keys,sent?noKey:pressed);
 if(pressed.size)u.hasPad=false;
 game.advance((us-start)*1e-6,u);
 return true;
}

export function advanceInput(game,input,p,dt,keys,pressed,dx=0,dy=0,mouse=false){
 const batch=input.batch,span=batch.reduce((s,v)=>s+v.span,0);
 const timed=game.c.turnModel===1&&p.source==='XInput'&&Number.isFinite(input.step)&&!mouse&&!dx&&!dy&&dt>0&&dt<=.067;
 if(timed){
  if(input.changed)game.lastNative=null;
  if(timedSamples(game,input,p,dt,span,keys,pressed))return;
 }else if(game.lastNative){game.lastNative=null;game.nativeAge=0}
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

// Only the local numeric view/trigger profile crosses this boundary. Keep
// independent training calibration, slots, scores, gear and bindings intact.
const aimKeys=[
 'sightRGB','accent','preset','look','zoom','baseCurve','baseDead','alc','invert','triggerMode','trigger','moveZone','moveDead',
 'targetComp','meleeComp','assistHip','assistAds','assistHighHip','assistHighAds',
 'fov','fovType','fovFine','standardOptic','useOptic','aspect','res','width','height','fit',
 ...fields,...fields.map(k=>'custom_'+k),...Array.from({length:8},(_,i)=>['s'+i,'o'+i]).flat()
];
export function aimSnapshot(c){
 return Object.fromEntries(aimKeys.map(k=>[k,c[k]]));
}
export function sameAim(a,b){
 return !!a&&!!b&&aimKeys.every(k=>Number.isFinite(a[k])&&(a[k]===b[k]||(!a.alc&&!b.alc&&fields.includes(k))));
}
export function restoreAim(current,saved){
 if(!saved||!aimKeys.every(k=>Number.isFinite(saved[k])&&settingNumber(k,saved[k])===saved[k]))return null;
 const c=sanitize({...current,...aimSnapshot(saved)});
 return sameAim(c,saved)?c:null;
}
// A partial profile may be previewed, but it never starts an automatic update.
export function completeProfile(data){
 if(!data)return false;
 const ok=(name,lo,hi,integer=false)=>Number.isFinite(data[name])&&data[name]>=lo&&data[name]<=hi&&(!integer||Number.isInteger(data[name]));
 const game=(k,lo,hi)=>ok('gamepad_'+k,lo,hi,true);
 if(!ok('cl_fovScale',1,1.79)||!game('aim_speed',0,7)||!game('aim_speed_ads_0',0,7)||!game('look_curve',0,4)||
    !game('deadzone_index_look',0,2)||!game('deadzone_index_move',0,2)||!game('trigger_threshold',0,4)||
    !game('use_per_scope_sensitivity_scalars',0,1)||!game('use_per_scope_ads_settings',0,1)||!game('custom_enabled',0,1))return false;
 for(let i=0;i<7;i++){
  if(data.gamepad_use_per_scope_sensitivity_scalars&&!ok('gamepad_ads_advanced_sensitivity_scalar_'+i,.2,10))return false;
  if(data.gamepad_use_per_scope_ads_settings&&!game('aim_speed_ads_'+i,-1,7))return false;
 }
 if(data.gamepad_custom_enabled){
  for(const part of ['hip','ads'])for(const name of ['yaw','pitch','turn_yaw','turn_pitch','turn_delay','turn_time']){
   const high=name==='yaw'||name==='pitch'?500:name==='turn_yaw'||name==='turn_pitch'?300:1000;
   if(!ok('gamepad_custom_'+part+'_'+name,0,high))return false;
  }
  for(const name of ['curve','deadzone_in','deadzone_out'])if(!ok('gamepad_custom_'+name,0,name==='curve'?30:100))return false;
  for(const part of ['hip','ads'])if(!['yaw','pitch','turn_yaw','turn_pitch'].some(k=>data['gamepad_custom_'+part+'_'+k]>0))return false;
 }
 return true;
}
export function aimProfile(data,current){
 const parsed=fromProfile(data,current);
 if(!parsed)return null;
 const d={...current,...aimSnapshot(parsed)};
 // Missing fields are not requests to clear a local adjustment.
 const keep=(field,...keys)=>{if(!Number.isFinite(data[field]))for(const k of keys)d[k]=current[k]};
 keep('gamepad_custom_enabled','alc','curve',...fields);
 keep('gamepad_aim_speed_ads_0','zoom');
 keep('gamepad_deadzone_index_look','baseDead');
 keep('gamepad_deadzone_index_move','moveDead','moveZone');
 keep('gamepad_trigger_threshold','trigger','triggerMode');
 keep('joy_inverty','invert');
 keep('gamepad_use_per_scope_ads_settings','standardOptic');
 keep('gamepad_use_per_scope_sensitivity_scalars','useOptic');
 keep('gamepad_custom_assist_on','targetComp');
 for(let i=0;i<8;i++){
  const s=data['gamepad_ads_advanced_sensitivity_scalar_'+i];
  if(!Number.isFinite(s)||s<=0)d['o'+i]=current['o'+i];
  keep('gamepad_aim_speed_ads_'+i,'s'+i);
 }
 if(!Number.isFinite(data.gamepad_custom_enabled))for(const k of fields)d['custom_'+k]=current['custom_'+k];
 return sanitize(d);
}
export function syncDecision(data,current,rule){
 const pending=aimProfile(data,current);
 if(!pending)return 'unavailable';
 if(!completeProfile(data))return 'partial';
 if(sameAim(pending,current))return 'matched';
 if(rule?.follow!==true)return 'offer';
 if(!sameAim(rule.applied,current))return 'manual';
 return 'sync';
}

// First turn from neutral, not an already accelerated revolution.
// turnRate(...,ms,ms) integrates the whole interval, including any delay.
export function launchTime(c,ads,angle,st={x:1,y:0,edge:true}){
 if(!Number.isFinite(angle)||angle<=0)return null;
 const full=turnRate(c,st,+ads,9999).x;
 if(!(full>0))return null;
 let lo=0,hi=1000*angle/full+(ads?c.adelay+c.aramp:c.delay+c.ramp);
 for(let i=0;i<36;i++){
  const ms=(hi+lo)*.5,x=turnRate(c,st,+ads,ms,ms).x*ms*.001;
  if(x>=angle)hi=ms;else lo=ms;
 }
 return hi*.001;
}

// Time in the stopping band at a fixed fraction of corrected stick travel.
// This is an offline reference. It never emits input or edits controller
// settings. The same speed integral drives the empty-lane turn and this view.
export function stopTiming(c,ads,angle,level){
 if(!Number.isFinite(angle)||angle<=0||angle>180||!Number.isFinite(level)||level<=0||level>1)return null;
 const st=shape(level,0,c.dead*.01,c.outer*.01);
 if(!st.r)return null;
 st.x=response(c,st.r);
 const speed=turnRate(c,st,+ads,9999).x;
 if(!(speed>0)||!Number.isFinite(speed))return null;
 const margin=Math.max(.30,angle*.05);
 const ms=launchTime(c,ads,angle,st)*1000;
 const from=angle<=margin?0:launchTime(c,ads,angle-margin,st)*1000;
 const until=launchTime(c,ads,angle+margin,st)*1000;
 const sweep=t=>turnRate(c,st,+ads,t,t).x*t*.001;
 const early=clamp(angle-sweep(Math.max(0,ms-20)),0,angle);
 const late=Math.max(0,sweep(ms+20)-angle);
 return {ms,from,until,margin,early,late,speed};
}

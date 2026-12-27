// All angular rates are degrees/second. These profiles are editable models,
// not internal constants or code from any commercial game.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
export const rad=Math.PI/180,deg=180/Math.PI;
export const B={up:1,down:2,left:4,right:8,start:16,back:32,ls:64,rs:128,lb:256,rb:512,a:4096,b:8192,x:16384,y:32768,lt:65536,rt:131072};
export const options=['4–3 线性','4–1 分镜','4–2 线性','4–3 经典','自定 ALC'];
export const optics=['1×','2×','3×','4×','6×','8×','10×','特殊镜'];
export const mag=[1,2,3,4,6,8,10,1.5];
export const curves=['线性','经典','稳定','灵敏','精细','自定'];
const hip=[[70,56,180],[110,85,200],[160,120,220],[240,200,220],[300,240,200],[350,295,180],[410,360,155],[500,435,140]];
const ads=[[55,40],[80,60],[110,75],[150,105],[195,144],[245,192],[320,263],[420,360]];
export const defaults={
 preset:0,look:4,zoom:3,dead:0,outer:1,moveDead:12,curve:0,expo:0,trigger:8,stick:0,invert:0,toggle:0,crouch:0,layout:0,
 yaw:240,pitch:200,extra:220,extraY:0,delay:0,ramp:330,ayaw:110,apitch:75,aextra:0,aextraY:0,adelay:0,aramp:0,
 useOptic:0,scale:100,ascale:100,assist:30,adhere:26,fov:110,optic:0,
 drill:0,weapon:0,duration:1,level:1,volume:35,dynamic:1,quality:1,fps:0,reticle:0,device:0,mouse:100,
 leftOffsetX:0,leftOffsetY:0,rightOffsetX:0,rightOffsetY:0,autoReload:1,kick:100,record:1,spread:100,
 distance:0,speed:100,life:0,accent:0,autoNext:0,shotDisplay:1,botStyle:0
};
export const actions=['aim','fire','hop','slide','reload','swap','sprint'];
export const pads=['lt','rt','a','b','x','y','ls','rs','lb','rb','up','down','left','right'];
for(const [i,k] of actions.entries())defaults['bind_'+k]=i;
for(let i=0;i<8;i++)defaults['o'+i]=100;
export const bounds={preset:[0,4],look:[1,8],zoom:[1,8],dead:[0,35],outer:[0,20],moveDead:[0,45],curve:[0,5],expo:[0,30],
 trigger:[0,80],stick:[0,1],invert:[0,1],toggle:[0,1],crouch:[0,1],layout:[0,4],yaw:[1,500],pitch:[1,500],extra:[0,300],extraY:[0,300],
 delay:[0,1000],ramp:[0,1000],ayaw:[1,500],apitch:[1,500],aextra:[0,300],aextraY:[0,300],adelay:[0,1000],aramp:[0,1000],
 useOptic:[0,1],scale:[25,220],ascale:[25,220],assist:[0,65],adhere:[0,60],fov:[70,125],optic:[0,7],drill:[0,5],weapon:[0,3],duration:[0,3],
 level:[0,3],volume:[0,100],dynamic:[0,1],quality:[0,3],fps:[0,4],reticle:[0,3],device:[0,5],mouse:[10,300],autoReload:[0,1],kick:[0,150],record:[0,1],
 spread:[0,150],distance:[0,6],speed:[50,180],life:[0,3],accent:[0,2],autoNext:[0,1],shotDisplay:[0,1],botStyle:[0,2]};
for(const k of actions)bounds['bind_'+k]=[0,pads.length-1];
for(const k of Object.keys(defaults))if(!bounds[k])bounds[k]=k[0]==='o'?[20,500]:[-150,150];
export function sanitize(data,seed=defaults){
 const out={...seed};
 for(const [key,[a,b]] of Object.entries(bounds))if(Number.isFinite(data?.[key]))out[key]=clamp(Math.round(data[key]),a,b);
 if(new Set(actions.map(k=>out['bind_'+k])).size!==actions.length)for(const [i,k] of actions.entries())out['bind_'+k]=i;
 return out;
}
function speeds(c){
 const [y,p,e]=hip[c.look-1],[a,b]=ads[c.zoom-1];
 Object.assign(c,{yaw:y,pitch:p,extra:e,extraY:0,ramp:330,delay:0,ayaw:a,apitch:b,aextra:0,aextraY:0,aramp:0,adelay:0});
}
export function applyPreset(c,n){
 c.preset=clamp(n|0,0,4);
 if(c.preset===4)return;
 Object.assign(c,{look:4,zoom:[3,1,2,3][n],curve:n===3?1:0,expo:n===3?10:0,outer:1,dead:n===3?6:0,scale:100,ascale:100,useOptic:n===1?1:0});
 if(n===1)for(let i=0;i<8;i++)c['o'+i]=[210,230,230,230,280,280,280,280][i];
 speeds(c);
}
export function updateSetting(c,k,value){
 if(!Object.hasOwn(bounds,k)||!Number.isFinite(value))return;
 value=clamp(Math.round(value),...bounds[k]);
 if(k.startsWith('bind_')){
  const other=actions.map(a=>'bind_'+a).find(a=>a!==k&&c[a]===value);
  if(other)c[other]=c[k];
  c.layout=4;
 }
 c[k]=value;
 if(k==='preset')applyPreset(c,c.preset);
 else if(k==='look'||k==='zoom'){speeds(c);c.preset=4}
 else if(['yaw','pitch','extra','extraY','ramp','delay','ayaw','apitch','aextra','aextraY','aramp','adelay','dead','outer','curve','expo','scale','ascale','useOptic'].includes(k)||/^o\d$/.test(k)){
  if(k==='expo')c.curve=5;
  c.preset=4;
 }
}
export function fromProfile(data,current){
 if(!data||!Number.isFinite(data.gamepad_aim_speed)||!Number.isFinite(data.gamepad_look_curve))return null;
 const d={...current};
 const val=(k,def)=>Number.isFinite(data['gamepad_'+k])?data['gamepad_'+k]:def;
 const alc=val('custom_enabled',0)===1;
 d.look=clamp(val('aim_speed',3)+1,1,8);
 d.zoom=clamp(val('aim_speed_ads_0',2)+1,1,8);
 d.curve=[1,2,4,3,0][val('look_curve',0)]??0;
 d.dead=[0,6,14][val('deadzone_index_look',0)]??0;d.outer=1;
 d.moveDead=[6,12,20][val('deadzone_index_move',1)]??12;
 d.trigger=[5,12,18,28][val('trigger_threshold',0)]??8;
 d.toggle=val('toggle_ads',0)?1:0;d.invert=data.joy_inverty?1:0;
 d.crouch=val('togglecrouch_hold',1)?0:1;
 d.stick=val('stick_layout',0)===1?1:0;
 d.fov=Math.round(clamp((data.cl_fovScale||110/70)*70,70,125));
 d.scale=d.ascale=100;
 speeds(d);
 d.useOptic=val('use_per_scope_sensitivity_scalars',0)===1?1:0;
 for(let i=0;i<8;i++){
  const s=val('ads_advanced_sensitivity_scalar_'+i,1);
  d['o'+i]=Math.round(100*(s>0?s:1));
 }
 if(val('use_per_scope_ads_settings',0)&&!alc){
  d.useOptic=1;
  for(let i=0;i<8;i++){
   const n=val('aim_speed_ads_'+i,-1);
   d['o'+i]=n<0?100:Math.round(100*ads[clamp(n,0,7)][0]/d.ayaw);
  }
 }
 if(alc){
  const norm=(v,max)=>v<=1?v*max:v;
  d.dead=norm(val('custom_deadzone_in',0),100);
  d.outer=norm(val('custom_deadzone_out',.01),100);
  d.curve=5;d.expo=norm(val('custom_curve',0),30);
  for(const [field,prefix] of [['hip',''],['ads','a']]){
   for(const [prop,label,max] of [['yaw','yaw',500],['pitch','pitch',500],['extra','turn_yaw',300],['extraY','turn_pitch',300],['delay','turn_delay',1000],['ramp','turn_time',1000]]){
    const raw=val('custom_'+field+'_'+label,NaN);
    if(Number.isFinite(raw)&&(raw>0||!['yaw','pitch'].includes(prop)))d[prefix+prop]=norm(raw,max);
   }
  }
  if(val('custom_assist_on',1)===0)d.assist=d.adhere=0;
 }
 d.preset=4;
 return sanitize(d);
}
export function shape(x,y,dead,outer,expo=0){
 const r=Math.hypot(x,y);
 if(!Number.isFinite(r)||r<=dead||r<1e-6)return {x:0,y:0,r:0,edge:false};
 const n=clamp((r-dead)/Math.max(.02,1-outer-dead),0,1),factor=Math.pow(n,1+expo*.103)/r;
 return {x:x*factor,y:y*factor,r:n,edge:n>=.998};
}
export const exponent=c=>c.curve===5?c.expo:[0,10,14,3,19][c.curve];
export const scopeFactor=(c,i=c.optic)=>(c.useOptic?c['o'+i]/100:1)/mag[i];
export const viewFov=(c,blend)=>2*Math.atan(Math.tan(c.fov*rad/2)*.75/mix(1,1.31*mag[c.optic],blend))*deg;
export function lookStick(raw,c){
 const x=(c.stick?raw.lx:raw.rx)-(c.stick?c.leftOffsetX:c.rightOffsetX)/1000;
 const y=(c.stick?raw.ly:raw.ry)-(c.stick?c.leftOffsetY:c.rightOffsetY)/1000;
 return shape(x,y,c.dead*.01,c.outer*.01,exponent(c));
}
export function moveStick(raw,c){
 return shape((c.stick?raw.rx:raw.lx)-(c.stick?c.rightOffsetX:c.leftOffsetX)/1000,(c.stick?raw.ry:raw.ly)-(c.stick?c.rightOffsetY:c.leftOffsetY)/1000,c.moveDead*.01,.012);
}
export function turnRate(c,st,zoom,hold,elapsedMs=0){
 const f=scopeFactor(c);
 // Integrate a delayed linear ramp over the sample. Evaluating only at
 // its endpoint makes the turn systematically faster on low refresh screens.
 const rise=(delay,ramp)=>{
  const t=hold-delay;
  if(elapsedMs<=0)return t<0?0:ramp?clamp(t/ramp,0,1):1;
  if(t<=0)return 0;
  if(t-elapsedMs>=ramp)return 1;
  const area=x=>x<=0?0:x>=ramp?x-ramp/2:x*x/(2*ramp);
  return clamp((area(t)-area(t-elapsedMs))/elapsedMs,0,1);
 };
 const hipExtra=st.edge?rise(c.delay,c.ramp):0,adsExtra=st.edge?rise(c.adelay,c.aramp):0;
 return {
  x:st.x*mix((c.yaw+c.extra*hipExtra)*c.scale*.01,(c.ayaw+c.aextra*adsExtra)*f*c.ascale*.01,zoom),
  y:st.y*(c.invert?-1:1)*mix((c.pitch+c.extraY*hipExtra)*c.scale*.01,(c.apitch+c.aextraY*adsExtra)*f*c.ascale*.01,zoom)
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
export const layouts=[
 {fire:B.rt,aim:B.lt,hop:B.a,slide:B.b,reload:B.x,swap:B.y},
 {fire:B.rt,aim:B.lt,hop:B.lb,slide:B.rs,reload:B.x,swap:B.y},
 {fire:B.rb,aim:B.lb,hop:B.a,slide:B.b,reload:B.x,swap:B.y},
 {fire:B.rt,aim:B.lt,hop:B.rb,slide:B.lb,reload:B.x,swap:B.y}
];
const customLayout={};
export function layoutFor(c){
 if(c.layout!==4)return layouts[c.layout];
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
  reload:hit('reload')||pressed.has('KeyR'),swap:hit('swap')||pressed.has('KeyQ'),
  sprint:!!(held&(layout.sprint||B.ls))||keys.has('ShiftLeft'),hasPad:!!p.source
 };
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
  if(mouse)u.hasPad=false;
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
  game.advance(available*m/span,u);previous++;i=j;
 }
}

import {Exhibit} from './exhibit.js';
import {BurstBook,CheckDesk} from './proof.js';
import {B,clamp,syncConfig} from './controls.js';
import {allowed,groups,scopeIndex,optics,resolution,zoomRatio,compatible} from './sights.js';
import {weaponFor,weapons,families,projectPattern,trajectory,loadPath,tunedPaths,recoilKey,basis,damage} from './armory.js';
import {button,key,fmt} from './settings.js';
import {equip,measure,steady,stepped} from './loadout.js';

const $=s=>document.querySelector(s),family=[...Object.keys(families),'PAIR'];
const paired=[27,26,3];
const wrap=(v,n)=>(v+n)%n,places=[10,25,50,100,150,200];
function sizeOf(canvas){
 const k=Math.min(2,window.devicePixelRatio||1);
 const w=Math.max(10,Math.round(canvas.clientWidth*k)),h=Math.max(10,Math.round(canvas.clientHeight*k));
 if(canvas.width===w&&canvas.height===h)return false;
 canvas.width=w;canvas.height=h;return true;
}
function trend(canvas,t){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const path=projectPattern(weaponFor(t),t),dx=path.map(p=>p.x),dy=path.map(p=>p.y);
 const xl=Math.min(...dx),xr=Math.max(...dx),yl=Math.min(...dy),yr=Math.max(...dy);
 const m=.82*Math.min(w/Math.max(.8,xr-xl),h/Math.max(.8,yr-yl));
 const ox=(w-m*(xr+xl))/2,oy=(h+m*(yr+yl))/2;
 ctx.clearRect(0,0,w,h);
 ctx.lineWidth=1;ctx.strokeStyle='#6f9eab36';
 const step=m*(m>90?.25:m>22?1:m>7?3:10);
 ctx.beginPath();
 for(let x=ox%step;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h)}
 for(let y=oy%step;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y)}
 ctx.stroke();
 ctx.lineWidth=1.45;ctx.beginPath();ctx.strokeStyle='#f8997c';
 for(const p of path)ctx.lineTo(ox+m*p.x,oy-m*p.y);
 ctx.stroke();
 for(let i=0;i<path.length;i++){
  const p=path[i],r=clamp(w/79,1.75,4);
  ctx.beginPath();ctx.arc(ox+m*p.x,oy-m*p.y,(i===0?1.75:1)*r,0,Math.PI*2);
  ctx.fillStyle=i===0?'#77f2d1':i%5===4?'#fff4c7':'#ff7c54';ctx.fill();
 }
}
const tips={
 'bocek':'按住拉弓，松开出箭。显示满弓数值，爆炸箭仅练直击。',
 'charge-rifle':'按住蓄能击发。直击伤害随距离上升。',
 '30-30':'开镜蓄力。此处按蓄满后的直击计算。',
 'peacekeeper':'开镜保持瞄准，观察弹丸收束进度。',
 'triple-take':'开镜后弹丸逐渐向中间收束。',
 'l-star':'暂时停火散热。打到过热需更换散热组件。',
 'nemesis':'连续打完四发，下一轮的间隔会缩短。',
 'havoc':'保持扳机，预热后持续射击。',
 'devotion':'持续扣住扳机后逐渐提升射速。',
 're-45':'连发模式先预热再三连发，按住可持续射击。'
};
export class Workshop{
 constructor(api){
  this.book=new BurstBook();this.meter=null;this.exhibit=null;
  this.a=api;this.distance=2;this.returnTo='home';this.angle=0;this.image=null;this.serial=0;
 }
 get family(){return this.pair?'PAIR':weapons[this.t.weapon].kind}
 get group(){return this.pair?paired.map(i=>weapons[i]):weapons.filter(w=>w.kind===this.family)}
 open(from){
  this.exhibit?.dispose();this.exhibit=null;this.meter=null;
  if(from!=='trace'){
   this.pair=false;this.returnTo=from;this.openedGun=this.a.config.weapon;this.t={...this.a.config};this.angle=0;
  }
  this.show();
 }
 select(id){
  if(!weapons[id])return;
  if(this.pair&&!paired.includes(id))this.pair=false;
  const c=this.a.locker.look(this.a.config,id,this.pair?Number(id!==26):undefined);
  Object.assign(this.t,{weapon:id,alt:c.alt,optic:c.optic});
  this.show();
 }
 show(){
  // A newly selected loadout can have a different per-scope ADS tier.
  const c=syncConfig(this.t),w=weaponFor(c),cfg=this.a.config,candidates=allowed(c),rate=steady(c,true);
  const tile=({gun:i,name,mode})=>`<button class="model${i===w.gun?' active':''}" data-cmd="bench:gun:${i}" aria-pressed="${i===w.gun}"><b>${name}</b><small>${i===cfg.weapon?'主武器':i===cfg.backup?'副武器':this.pair?'双持':mode}</small></button>`;
  const stat=(s,v)=>`<div><span>${s}</span><b>${v}</b></div>`;
  const opt=(k,s,n)=>`<div class="pick"><span>${s}</span><button data-cmd="bench:${k}:-1" aria-label="上一项">‹</button><b>${n}</b><button data-cmd="bench:${k}:1" aria-label="下一项">›</button></div>`;
  const barrel=weaponFor({...c,barrel:1}).barrel;
  const basisName=basis(w,c),source=w.dual?({'wingman':'wingman-akimbo','p2020':'p2020-akimbo','mozambique':'mozambique-akimbo'}[w.id]||w.ref):w.ref;
  const ammo=w.id==='l-star'?'热容量':w.manual?'箭':'弹匣';
  const scope=groups[scopeIndex[c.optic]];
  const caption=w.id==='bocek'?'满弓速度':'初速';
  const tip=tips[w.id]||(w.burst>1?'按连发间隔控制开火节奏。':w.semi?'半自动射击。每发射击后需松开扳机。':'连射观察后坐轨迹，短点射对照弹着分布。');
  const cand=candidates.map(i=>`<button data-cmd="bench:lens:${i}" class="chip${i===c.optic?' on':''}" aria-pressed="${i===c.optic}">${optics[i]}</button>`).join('');
  this.a.screen('armory',`<section class="sheet panel workshop"><div class="sheethead split">
    <div class="row"><h2>武器库</h2><span class="pill">${weapons.length} 件武器</span></div>
    <div class="equipped">主　<b>${weapons[cfg.weapon].name}</b>　　副　<b>${weapons[cfg.backup].name}</b></div>
    ${button('back','返回','B')}</div>
    <div class="shelfNav"><span>${key('LB')}</span>${family.map((f,i)=>`<button data-cmd="bench:class:${i}" class="${this.family===f?'on':''}">${families[f]||'双持'}</button>`).join('')}<span>${key('RB')}</span></div>
    <div class="benchGrid"><aside class="models">${this.group.map(tile).join('')}</aside>
    <div class="gunCard"><div class="product"><div class="split"><h2>${w.name}</h2><span class="pill">${w.variant?w.alt:w.mode}</span></div>
      <canvas aria-label="可拖动旋转的训练武器模型" id="turntable"></canvas>
      <div class="split"><span>${w.code}　/　${w.kind}</span><button class="seeModel" data-cmd="bench:inspect">模型检视　${key('LS / G')}</button></div></div>
      <div class="figures">${stat('直击伤害',damage(w,25,1)+(w.pellets>1?' × '+w.pellets:''))}${stat(w.burst>1?'连发内射速':'射速',Math.round(w.rpm)+' RPM')}${stat(ammo,w.capacity)}${stat(caption,trajectory(w,100).v.toFixed(1)+' m/s')}</div>
      <div class="split scopeText"><b>瞄准镜</b><span>${scope}　·　开镜满杆 ${rate.toFixed(1)}°/s　·　视野缩放 ${zoomRatio(c).toFixed(2)}×</span></div>
      <div class="chips">${cand}</div>
      <div class="extra">${w.alt?opt('mode','射击模式',w.variant?w.alt:weapons[c.weapon].mode):''}${w.mags.length>1?opt('mag','LT '+ammo,fmt.magLevel[c.magLevel]):''}${barrel?opt('barrel','RT 稳定器',fmt.barrel[c.barrel]):''}</div>
      <p class="sub">${tip}</p>
    </div>
    <aside class="graphs"><div class="split"><b>后坐趋势</b><span class="pill">${basisName}</span></div>
      <canvas id="pattern" aria-label="由绿点起始的连射中心走势"></canvas>
      <div class="toolsLine"><span>${w.manual?'单箭初始偏移':'绿点起始 · 不含回正'}</span><button data-cmd="bench:trace">截图校准 ↗</button></div>
      <div class="split"><b>弹道参考</b><small>满速平射</small></div>
      <div class="distances"><div><span>距离</span><span>飞行</span><span>下坠</span></div>${places.map(d=>{const {time,fall}=trajectory(w,d);return `<div><b>${d} m</b><span>${Math.round(time*1000)} ms</span><span>${fall<1?(fall*100).toFixed(1)+' cm':fall.toFixed(2)+' m'}</span></div>`}).join('')}</div>
      <button class="openDesk" data-cmd="bench:meter"><b>射击校验</b><span>弹着 · 飞行 · 动作</span>${key('RS / T')}</button>
      <small class="source">EA / TTKDB　·　${source}<br>训练估算。附件等级对主副武器均生效。</small>
    </aside></div>
    <div class="foot"><span>${key('↑ ↓')}选枪</span><span>${key('← →')}瞄具</span>${w.alt?'<span>'+key('Y',true)+'模式</span>':''}<span class="spacer"></span>${button('bench:secondary','设为副武器','X')}${button('bench:primary','装为主武器','A',true)}</div></section>`);
  const cv=$('#turntable');this.needs=true;
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);this.origin=[e.clientX,this.angle]};
  cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId)&&this.origin){this.angle=this.origin[1]+(e.clientX-this.origin[0])*.013;this.rotate=true}};
  this.origin=null;cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=()=>{this.origin=null};
  $('.models .active')?.scrollIntoView({block:'nearest'});
 }
 refresh(x=0,dt=0,y=0){
  if(this.exhibit&&this.a.view==='armory'){this.exhibit.refresh(x,dt,y);return}
  if(this.meter&&this.a.view==='armory'){this.meter.refresh(dt);return}
  if(this.a.view==='armory'){
   // Hardware drift must not keep the inspection scene rendering at rest.
   if(!this.origin&&Math.abs(x)>.21){
    this.angle=(this.angle+Math.sign(x)*(Math.abs(x)-.21)*Math.min(.05,dt)*3.5)%(Math.PI*2);
    this.rotate=true;
   }
   const model=$('#turntable'),pattern=$('#pattern');
   const fresh=this.needs||this.lastWidth!==innerWidth||this.lastHeight!==innerHeight;
   const now=performance.now();
   if(model&&(fresh||this.rotate&&now-this.redraw>=1000/60-1)){
    this.lastWidth=innerWidth;this.lastHeight=innerHeight;this.needs=this.rotate=false;this.redraw=now;
    if(fresh){sizeOf(model);sizeOf(pattern);trend(pattern,this.t)}
    this.a.arena.inspect(model,this.t.weapon,this.t.optic,this.angle);
   }
  }else if(this.a.view==='trace'&&this.image){
   if(this.dirty||this.lastWidth!==innerWidth||this.lastHeight!==innerHeight){this.lastWidth=innerWidth;this.lastHeight=innerHeight;this.paint()}
  }
 }
 apply(second){
  const {config:c,locker,changed,toast}=this.a,t=this.t;
  equip(c,second,t.weapon,t.alt,t.optic);
  c.magLevel=t.magLevel;c.barrel=t.barrel;c.calibrated=t.calibrated;
  locker.remember(c);if(!second||c.weapon!==this.openedGun)locker.manual=true;
  changed('weapon');this.back();
  toast((second?'副武器':'主武器')+'已装备　'+weaponFor(t).label+'　·　'+optics[t.optic]);
 }
 back(){
  if(this.exhibit){this.exhibit.dispose();this.exhibit=null;this.show();return}
  if(this.meter){this.meter=null;this.show();return}
  if(this.a.view==='trace'){
   this.clearBitmap();
   if(this.traceFrom==='armory'){this.t.optic=this.savedLens;this.open('trace');return}
  }
  this.a.arena.releaseInspect();
  if(this.returnTo==='settings')this.a.settings();else this.a.home(1);
 }
 pad(k,axis,h,side,confirm,boost){
  if(this.exhibit)return this.exhibit.pad(k,axis,h,side,confirm);
  if(this.meter)return this.meter.pad(k,axis,h,side,confirm);
  if(this.a.view==='armory'&&k&B.ls)return this.handle('inspect');
  if(this.a.view==='armory'&&k&B.rs)return this.handle('meter');
  if(this.a.view==='trace'){
   if(k&B.x)this.handle('undo');
   else if(k&B.y)this.handle('aim');
   else if(confirm)this.handle(this.image?'accept':'choose');
   else if(side)this.handle('lensStep:'+side);
   return;
  }
  if(side)this.handle('class:'+wrap(family.indexOf(this.family)+side,family.length));
  else if(axis){const row=this.group;this.select(row[wrap(row.findIndex(w=>w.gun===this.t.weapon)+axis,row.length)].gun)}
  else if(h)this.handle('lensStep:'+h);
  else if(k&B.lt){
   if(weaponFor(this.t).mags.length>1)this.handle('mag:1');
   else this.a.toast('当前武器使用固定容量');
  }else if(k&B.rt){
   if(weaponFor({...this.t,barrel:1}).barrel)this.handle('barrel:1');
   else this.a.toast('当前武器不支持稳定器');
  }else if(k&B.y)this.handle('mode:1');
  else if(k&B.x)this.apply(true);
  else if(confirm)this.apply(false);
 }

 handle(cmd){
  const [op,n]=cmd.split(':'),v=Number(n),c=this.t,a=this.a;
  const editing=a.view==='trace';
  if(!c||(!editing&&a.view!=='armory'))return;
  if(this.exhibit){if(cmd.startsWith('ex:'))this.exhibit.handle(cmd.slice(3));return}
  if(this.meter){if(cmd.startsWith('meter:'))this.meter.handle(cmd.slice(6));return}
  if(!editing&&cmd==='inspect'){
   a.arena.releaseInspect();this.exhibit=new Exhibit(this);return;
  }
  if(!editing&&cmd==='meter'){
   a.arena.releaseInspect();
   this.meter=new CheckDesk(this,this.book);return;
  }
  if(editing){
   if(op==='choose')$('#filePicker')?.click();
   else if(op==='undo'){this.points.pop();this.confirm='';this.updateTrace()}
   else if(op==='clear'){this.points=[];this.confirm='';this.updateTrace()}
   else if(op==='aim'){this.ads=!this.ads;this.confirm='';this.updateTrace()}
   else if(op==='original'){this.native=!this.native;this.confirm='';this.updateTrace()}
   else if(op==='lensStep'){c.optic=stepped(c,'optic',v);this.confirm='';this.updateTrace()}
   else if(op==='fit'){this.zoom=1;this.pan=[0,0];this.dirty=true}
   else if(op==='accept'||op==='erase')this.store(op);
   return;
  }
  switch(op){
   case 'class':this.pair=family[v]==='PAIR';return this.select(this.pair?paired[0]:weapons.find(w=>w.kind===family[v])?.gun);
   case 'gun':return this.select(v);
   case 'lens':if(allowed(c).includes(v))c.optic=v;break;
   case 'lensStep':c.optic=stepped(c,'optic',v);break;
   case 'mode':
    if(!weapons[c.weapon].alt)return a.toast('当前武器仅支持一种射击模式');
    c.alt=1-c.alt;this.pair=false;c.optic=compatible(c);break;
   case 'mag':c.magLevel=wrap(c.magLevel+v,4);break;
   case 'barrel':c.barrel=wrap(c.barrel+v,4);break;
   case 'primary':return this.apply(false);
   case 'secondary':return this.apply(true);
   case 'trace':return this.trace('armory');
   default:return;
  }
  const scroll=$('.gunCard').scrollTop;
  this.show();$('.gunCard').scrollTop=scroll;
 }
 clearBitmap(){
  this.serial++;this.image?.close();this.image=null;this.points=[];this.confirm='';this.drag=null;
 }
 trace(from){
  if(from!=='armory'){this.t={...this.a.config};this.returnTo=from}
  this.traceFrom=from;this.clearBitmap();this.ads=true;this.native=false;
  const c=this.t,w=weaponFor(c);
  this.savedLens=c.optic;
  this.a.screen('trace',`<section class="sheet panel workshop tracing"><div class="sheethead split">
    <div class="row"><h2>截图校准</h2><span class="pill">${w.label}</span></div>
    <span class="mini">仅保存角度　·　原图仅在本机临时读取</span>${button('back','返回','B')}</div>
    <div class="traceGrid"><div class="imageStage">
    <canvas id="marking" aria-label="按开火顺序选择弹孔位置"></canvas>
    <div id="fileIntro"><div class="eyebrow">RECOIL LAB</div><h2>选择完整靶场截图</h2><p class="sub">PNG、JPEG 或 WebP　/　最大 32 MB</p>${button('bench:choose','选择图片','A',true)}</div>
    <input type="file" hidden id="filePicker" accept="image/png,image/jpeg,image/webp">
    <div id="imgTools" hidden>滚轮缩放　·　拖动平移　·　单击标记　·　右键撤销</div></div>
    <aside class="traceInfo">
    <div class="split"><b>描点前</b><span class="pill">FOV ${c.fov}</span></div>
    <p class="sub">移除枪管稳定器，正对平墙站定。保持视角和倍率连续射击，不压枪。截图仅裁去黑边，按射击顺序标记弹孔。</p>
    <div class="split"><span>瞄准</span><button class="flip" data-cmd="bench:aim" id="aimType"></button></div>
    <div class="pick"><span>瞄具</span><button data-cmd="bench:lensStep:-1">‹</button><b id="lensLabel"></b><button data-cmd="bench:lensStep:1">›</button></div>
    <div class="split"><span>源画幅</span><button class="flip" data-cmd="bench:original" id="original"></button></div>
    <div id="markRead"></div><p class="sub" id="infoRead"></p>
    <div class="traceButtons">${button('bench:undo','撤销','X')}${button('bench:clear','重画')}${button('bench:fit','全图')}${button('bench:choose','换图')}</div>
    ${button('bench:erase','清除当前模式的个人轨迹')}
    <p class="sub">据弹孔位置校准连射轨迹。未标记部分沿用内置模型。散布、回正和标记顺序会影响结果。</p>
    </aside></div>
    <div class="foot"><span>${key('Y',true)}腰射 / 开镜</span><span>${key('LB')+key('RB')}选择瞄具</span><span class="spacer"></span>${button('bench:accept','保存到当前模式','A',true)}</div></section>`);
  const file=$('#filePicker'),cv=$('#marking');
  file.onchange=()=>{const f=file.files?.[0];file.value='';if(f)this.load(f)};
  cv.oncontextmenu=e=>{e.preventDefault();this.handle('undo')};
  cv.onpointerdown=e=>{
   if(!this.image||e.button!==0)return;
   cv.setPointerCapture(e.pointerId);this.drag={x:e.offsetX,y:e.offsetY,start:this.pan.slice(),moved:false};
  };
  cv.onpointermove=e=>{
   if(!this.image||!this.drag||!cv.hasPointerCapture(e.pointerId))return;
   const d=this.drag,dx=e.offsetX-d.x,dy=e.offsetY-d.y;
   if(!d.moved&&Math.hypot(dx,dy)<3)return;
   d.moved=true;this.pan=[d.start[0]+dx,d.start[1]+dy];this.dirty=true;
  };
  cv.onpointercancel=()=>{this.drag=null};
  cv.onpointerup=e=>{
   if(!this.drag||e.button!==0||!this.image)return;
   const {moved}=this.drag;this.drag=null;if(moved)return;
   const {x,y,f}=this.transform(),u=(e.offsetX-x)/f,v=(e.offsetY-y)/f;
   if(u<0||v<0||u>this.image.width||v>this.image.height)return;
   if(this.points.length>=81)return this.a.toast('最多标记 81 个弹孔');
   this.points.push([u,v]);this.confirm='';this.updateTrace();
  };
  cv.onwheel=e=>{
   if(!this.image)return;
   e.preventDefault();
   const next=clamp(this.zoom*(e.deltaY>0?.8:1.25),1,16),k=next/this.zoom;
   this.pan=next===1?[0,0]:this.pan.map((p,i)=>p*k+(i?e.offsetY-cv.clientHeight*.5:e.offsetX-cv.clientWidth*.5)*(1-k));
   this.zoom=next;this.dirty=true;
  };
  this.updateTrace();
 }
 async load(file){
  if(!file||!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>32*1024*1024){this.a.toast('请用 PNG、JPG 或 WebP 截图，大小不超过 32 MB。');return}
  const serial=++this.serial;
  try{
   const image=await createImageBitmap(file);
   if(serial!==this.serial||this.a.view!=='trace'){image.close();return}
   if(image.width<320||image.height<180||image.width*image.height>36000000){image.close();this.a.toast('请使用至少 320 × 180 且不超过 3600 万像素的图片');return}
   this.image?.close();this.image=image;this.zoom=1;this.pan=[0,0];this.points=[];this.confirm='';
   $('#fileIntro').hidden=true;$('#imgTools').hidden=false;this.updateTrace();
  }catch{if(serial===this.serial)this.a.toast('图像解码失败，已保留原轨迹。')}
 }
 transform(){
  const cv=$('#marking'),img=this.image,w=cv.clientWidth,h=cv.clientHeight;
  const f=this.zoom*Math.min(w/img.width,h/img.height);
  const max=[.5*(w+f*img.width)-58,.5*(h+f*img.height)-58];
  this.pan=this.pan.map((p,i)=>clamp(p,-max[i],max[i]));
  return {f,x:(w-f*img.width)/2+this.pan[0],y:(h-f*img.height)/2+this.pan[1],w,h};
 }
 paint(){
  if(!this.image)return;
  const cv=$('#marking'),ctx=cv.getContext('2d');
  sizeOf(cv);
  const {x,y,f,w,h}=this.transform(),img=this.image;
  ctx.setTransform(cv.width/Math.max(1,w),0,0,cv.height/Math.max(1,h),0,0);
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(img,x,y,f*img.width,f*img.height);
  ctx.lineWidth=1.45;ctx.strokeStyle='#ffb484';ctx.beginPath();
  for(const pt of this.points)ctx.lineTo(x+pt[0]*f,y+pt[1]*f);
  ctx.stroke();ctx.font='bold 12px Bahnschrift, sans-serif';
  this.points.forEach(([a,b],i)=>{
   const X=x+a*f,Y=y+b*f;
   ctx.beginPath();ctx.arc(X,Y,5,0,Math.PI*2);ctx.fillStyle=i?'#ff7952':'#77f2cf';ctx.fill();
   ctx.strokeStyle='#112d3a';ctx.stroke();
   ctx.lineWidth=3;ctx.strokeText(i+1,X+6,Y-5);ctx.fillStyle='#fff';ctx.fillText(i+1,X+6,Y-5);ctx.lineWidth=1.45;
  });
  this.dirty=false;
 }
 updateTrace(){
  const c=this.t,w=weaponFor(c),im=this.image,n=this.points.length;
  const [ww,hh]=resolution(c),ratio=this.native||!ww?(im?im.width/im.height:0):ww/hh;
  this.dirty=true;
  $('#aimType').textContent=this.ads?'开镜':'腰射';
  $('#lensLabel').textContent=optics[c.optic];
  $('#original').textContent=this.native||!ww?'跟随截图':ww+' × '+hh;
  const old=tunedPaths.get(recoilKey(w));
  this.path=im?measure(c,this.points,im.width,im.height,this.ads,ratio):null;
  $('#markRead').textContent=n+' 个弹孔　·　'+(old?'已有 '+old.length+' 段个人轨迹':'使用内置轨迹');
  $('#infoRead').textContent=this.confirm==='accept'?'再次保存将覆盖当前个人轨迹。':this.confirm==='erase'?'再次点击清除，恢复内置轨迹。':n<3?'至少标记 3 个弹孔。拉伸截图请选原游戏画幅。':this.path?'本次可校准 '+this.path.length+' 段，保存后自动启用。':'相邻角度过大，请检查顺序、瞄具和画幅。';
  $('[data-cmd="bench:erase"]').disabled=!old;
  $('[data-cmd="bench:accept"]').disabled=!this.path;
 }
 store(which){
  const w=weaponFor(this.t),id=recoilKey(w),old=tunedPaths.get(id);
  if(which==='accept'&&!this.path)return this.a.toast('请按射击顺序标记至少 3 个有效弹孔。');
  if(old&&this.confirm!==which){this.confirm=which;this.updateTrace();this.a.toast(which==='erase'?'再按清除确认删除':'再按保存确认覆盖');return}
  if(which==='erase')tunedPaths.delete(id);
  else if(!loadPath(id,this.path))return this.a.toast('未检测到有效角度，已保留原轨迹。');
  if(!this.a.save('paths',Object.fromEntries(tunedPaths))){
   if(old)tunedPaths.set(id,old);else tunedPaths.delete(id);
   this.a.toast('空间不足，保留原数据。');return;
  }
  if(which==='accept')this.t.calibrated=this.a.config.calibrated=1;
  this.a.changed('calibrated');this.confirm='';
  this.a.toast(which==='erase'?'已恢复内置轨迹':w.label+'　已保存 '+this.path.length+' 段个人轨迹');
  this.back();
 }
}

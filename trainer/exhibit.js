// Offline model room. It borrows the range renderer, builds one inspection
// object at a time and sleeps when the camera, pose and viewport are unchanged.
import * as T from './three.module.min.js';
import {B,clamp,syncConfig} from './controls.js';
import {allowed,optics,viewport} from './sights.js';
import {weapons,weaponFor} from './armory.js';
import {allocate,place,bodies,zones} from './anatomy.js';
import {createSuit} from './rig.js';
import {inspectModel} from './hardware.js';
import {Drill} from './simulation.js';
import {Hud} from './hud.js';
import {button,key,fmt} from './settings.js';

const R=Math.PI/180,wrap=(n,size)=>(n%size+size)%size,$=s=>document.querySelector(s);
export const views=[
 ['斜侧',-66,13],['左侧',-90,0],['右侧',90,0],['俯视',-90,90],['正面',180,0],['背面',0,0]
];
export const faces=[
 ['斜侧',-32,6],['正面',0,0],['背面',180,0],['左侧',-90,0],['右侧',90,0],['俯视',0,90]
];
const bodyLabels=['标准','轻型','重装'],stanceLabels=['站立','下蹲','向左横移','向右横移','腾空'];
const accent=['','#6ce6d4','#ffa66f','#9aabff'];
const summary=['躯干和手臂','头部','腿部'];
const up=new T.Vector3(0,1,0),axis=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3();
export function sampleTarget(body,outfit,stance=0){
 const b={id:1,x:0,y:stance===4?.43:0,z:0,duck:+(stance===1),live:true,phase:stance===3?4.12:1.18,
  vx:stance===2?-4.8:stance===3?4.8:0,flash:0};
 allocate(b,{body,outfit});place(b,0,8);return b;
}
// Build the same uninflated analytic capsules used by ray(). Projectile
// padding and per-shot scatter belong to the flight model, not this view.
export function volumes(b){
 const group=new T.Group(),materials=accent.map((n,i)=>i?new T.MeshPhongMaterial({
  color:n,specular:0x495964,shininess:24,emissive:new T.Color(n).multiplyScalar(.08)
 }):null);
 for(const [s,t,r,region] of zones){
  p1.fromArray(b.skeleton,s*3);p2.fromArray(b.skeleton,t*3);
  const radius=r*b.thick,length=axis.subVectors(p2,p1).length();
  const geo=length<1e-6?new T.SphereGeometry(radius,24,16):new T.CapsuleGeometry(radius,length,8,24);
  const node=new T.Mesh(geo,materials[region]);
  node.position.lerpVectors(p1,p2,.5);
  if(length>=1e-6)node.quaternion.setFromUnitVectors(up,axis.normalize());
  group.add(node);
 }
 group.rotation.y=b.face;
 group.position.set(b.x,b.y,b.z);
 return {root:group,dispose(){group.removeFromParent();group.children.forEach(n=>n.geometry.dispose());materials.forEach(m=>m?.dispose())}};
}
// Eight extrema from a tight local box, transformed by the camera basis.
// No skinning work on a drag frame.
export function fit(span,az,el,aspect,zoom=1){
 const u=Math.abs(Math.cos(az*R)),v=Math.abs(Math.sin(az*R)),a=Math.abs(Math.cos(el*R)),b=Math.abs(Math.sin(el*R));
 const x=span.x*u+span.z*v,y=span.y*a+(span.z*u+span.x*v)*b;
 return Math.max(.01,x/aspect,y)*.571/zoom;
}
function studio(){
 const scene=new T.Scene();
 const light=(color,power,x,y,z)=>{
  const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);
 };
 light(0xffefda,2.6,-3,6,3.2);
 light(0xd1e9ff,1.26,4.1,2.5,-4);
 light(0xffb578,.81,-4,.56,-3);
 scene.add(new T.HemisphereLight(0xeeeded,0xa4baca,1.06));
 return scene;
}
function copyView(r,scene,cam,el,ctx,w,h,bg){
 const oldColor=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
 try{
  r.setClearColor(bg);r.clear();r.render(scene,cam);ctx.drawImage(el,0,0,w,h);
 }finally{r.setClearColor(oldColor,alpha)}
}
// Preserve the user's stretched or letterboxed display inside any panel.
// The framebuffer aspect belongs to the training profile, not the menu.
export function frameBox(c,w,h,screenAspect){
 const W=Math.max(1,Math.min(w,Math.round(h*screenAspect)));
 const H=Math.max(1,Math.min(h,Math.round(w/screenAspect)));
 const v=viewport(c,W,H,1,4500000);
 v.left+=Math.floor((w-W)/2);v.top+=Math.floor((h-H)/2);
 return v;
}
export function drawPreview(arena,g,canvas,hud=null,screenAspect=innerWidth/innerHeight){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');
 const V=frameBox(g.c,w,h,screenAspect);
 const hand=arena.hand.aspect,world=arena.cam.aspect,box=arena.box,angle=arena.cam.fov;
 try{
  arena.hand.aspect=arena.cam.aspect=V.aspect;arena.hand.updateProjectionMatrix();arena.box=V;
  arena.draw(g,g.time,0);
  ctx.fillStyle='#0b141a';ctx.fillRect(0,0,w,h);
  ctx.drawImage(arena.el,V.left,V.top,V.w,V.h);
  if(hud){
   if(hud.w!==V.w||hud.h!==V.h)hud.resize(V);
   hud.draw(g,arena,0,0,true);ctx.drawImage(hud.el,V.left,V.top,V.w,V.h);
  }
 }finally{
  arena.hand.aspect=hand;arena.cam.aspect=world;arena.box=box;arena.cam.fov=angle;
  arena.hand.updateProjectionMatrix();arena.cam.updateProjectionMatrix();
 }
}

// Use the midpoint of the two endpoints of the actual head capsule.
// Heights include the airborne offset. A projected guide is drawn outside
// the head so the silhouette and exposed portions remain inspectable.
export function headCenter(b,out=new T.Vector3()){
 const j=b.skeleton;
 out.set((j[63]+j[66])*.5,(j[64]+j[67])*.5,(j[65]+j[68])*.5);
 return out.applyAxisAngle(up,b.face).add(b);
}
export function stanceDelta(b){
 return headCenter(b).y-headCenter(sampleTarget(b.body,b.outfit,0)).y;
}
function heightMark(n){
 const d=Math.round(n*1000)/10;
 return d===0?'站立基准':(d<0?'低 ':'高 ')+Math.abs(d).toFixed(1)+' cm';
}
export function alignFloor(stage){
 // Fit both the highest jump pose and floor in front/side comparison views.
 // Use a constant world scale within each build, independent of outfit.
 const h=stage.target.size,range=h*1.89+.43;
 stage.center.set(0,range*.5,0);
 stage.span.set(1.065*h,range,1.38*h);
}
function guide(s,stage){
 const ctx=s.getContext('2d'),W=s.width,H=s.height,k=Math.min(W/900,H/500);
 const cur=stage.target,eye=headCenter(cur),base=stage.originHead;
 const p=eye.clone().project(stage.cam),r=base.clone().project(stage.cam);
 const Y=(1-p.y)*.5*H,old=(1-r.y)*.5*H,X=(1+p.x)*.5*W;
 if(k<=0||Y<24*k||Y>H-38*k||X<.1*W||X>.72*W)return;
 ctx.save();ctx.lineWidth=Math.max(1,1.25*k);
 const x0=X+W*.082,x1=W-24*k;
 const line=(y,color,dash)=>{
  if(y<3||y>=H-3)return;
  ctx.strokeStyle=color;ctx.setLineDash(dash?[4*k,6*k]:[]);
  ctx.beginPath();ctx.moveTo(x0,y);ctx.lineTo(x1,y);ctx.stroke();
 };
 if(Math.abs(Y-old)>20*k)line(old,'#87a0ac99',true);
 line(Y,'#ffaf80a6',false);
 ctx.fillStyle='#ffb98e';ctx.font='600 '+Math.max(12,k*15)+'px "Microsoft YaHei UI"';ctx.textAlign='right';
 ctx.fillText('头部中心   '+Math.round(eye.y*1000)/10+' cm',x1,Y-9*k);
 ctx.fillStyle='#bdd0d7';ctx.font='500 '+Math.max(11,k*14)+'px "Microsoft YaHei UI"';
 ctx.fillText(heightMark(eye.y-base.y),x1,Y+k*20);
 ctx.restore();
}


export class Stage{
 constructor(arena){
  this.arena=arena;this.scene=studio();this.cam=new T.OrthographicCamera(-1,1,1,-1,.01,18);
  this.center=new T.Vector3();this.span=new T.Vector3();
 }
 select(cfg,target=false,stance=0,diagnostic=false){
  const id=target?'t/'+[cfg.body,cfg.outfit,stance,+diagnostic].join('/'):'w/'+[cfg.weapon,cfg.optic].join('/');
  if(this.id===id)return;
  this.clear();
  if(target){
   const b=sampleTarget(cfg.body,cfg.outfit,stance);
   this.asset=createSuit(this.scene,cfg.body,cfg.outfit);
   this.asset.pose(b,0,new T.Vector3(0,1,8),false);
   this.asset.hideShadows();
   this.target=b;this.originHead=headCenter(sampleTarget(b.body,b.outfit));
  }else this.asset=inspectModel(this.scene,cfg.weapon,cfg.optic);
  const {root}=this.asset;
  root.updateMatrixWorld(true);
  root.traverse(n=>{if(n.isSkinnedMesh){n.skeleton.update();n.computeBoundingBox()}});
  const box=new T.Box3().setFromObject(root);
  if(target&&diagnostic){
   // Keep the exact framing of the posed skin for a like-for-like comparison.
   this.asset.dispose();this.asset=volumes(this.target);this.scene.add(this.asset.root);
  }
  box.getCenter(this.center);box.getSize(this.span);
  if(!Number.isFinite(this.span.length())||this.span.length()<.08)throw Error('检视对象尺寸异常');
  this.id=id;
 }
 clear(){
  this.asset?.dispose();this.id=this.asset=this.target=this.originHead=this.pov=null;
 }
 render(canvas,az,el,zoom=1,offsetX=0,offsetY=0){
  const cam=this.cam,w=canvas.width,h=canvas.height,asp=w/h,H=fit(this.span,az,el,asp,zoom);
  const azr=az*R,elr=el*R;
  cam.position.set(Math.sin(azr)*Math.cos(elr),Math.sin(elr),Math.cos(azr)*Math.cos(elr)).multiplyScalar(5).add(this.center);
  cam.up.set(-Math.sin(azr)*Math.sin(elr),Math.cos(elr),-Math.cos(azr)*Math.sin(elr));
  cam.lookAt(this.center);
  cam.left=H*asp*(-1-offsetX*2);cam.right=H*asp*(1-offsetX*2);
  cam.top=H*(1+offsetY*2);cam.bottom=H*(-1+offsetY*2);
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  const ctx=canvas.getContext('2d');
  copyView(this.arena.r,this.scene,cam,this.arena.el,ctx,w,h,0x14212a);
  // A subtle edge falloff leaves the painted models and measuring area clear.
  const fade=ctx.createRadialGradient(w*.5,h*.48,0,w*.5,h*.48,Math.hypot(w,h)*.535);
  fade.addColorStop(0,'rgba(2,8,13,0)');fade.addColorStop(.45,'rgba(2,8,13,.015)');fade.addColorStop(1,'rgba(2,8,13,.42)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
 }
 firstPerson(canvas,c,zoom,screenAspect=innerWidth/innerHeight){
  const key=[c.weapon,c.alt,c.optic,c.outfit,c.body,c.magLevel,c.barrel].join('/');
  if(this.pov?.key!==key){
   const config={...c,drill:2,stance:0,botStyle:3,distance:4,assistGuide:0};
   this.pov={key,g:new Drill(config,7446)};
  }
  const g=this.pov.g;
  g.zoom=zoom;g.accuracy=zoom;
  this.hud??=new Hud(document.createElement('canvas'));
  drawPreview(this.arena,g,canvas,this.hud,screenAspect);

 }
 dispose(){
  this.clear();this.hud=null;
  this.arena.r.renderLists.dispose();
 }
}


const digits=n=>String(n).padStart(2,'0');
const choose=(op,label,active=false,title=label)=>`<button data-cmd="bench:ex:${op}" aria-pressed="${!!active}" title="${title}">${label}</button>`;
function adjust(op,box,n,hint){
 return `<div class="exAdjust"><span>${box}<small>${hint}</small></span>
  <div><button aria-label="上一项${box}" data-cmd="bench:ex:${op}:-1">‹</button>
  <b>${n}</b><button aria-label="下一项${box}" data-cmd="bench:ex:${op}:1">›</button></div></div>`;
}
export class Exhibit{
 constructor(host){
  this.host=host;this.a=host.a;this.c=syncConfig({...host.t});if(this.c.body>2)this.c.body=0;
  this.stage=new Stage(this.a.arena);this.target=false;this.stance=0;this.diagram=false;
  this.history=new Map();this.reset();this.show();
 }
 get list(){return this.target?faces:views}
 get pov(){return !this.target&&this.place>=views.length}
 get count(){return this.list.length+(this.target?0:2)}
 reset(n=0){
  this.place=n;this.spin=false;this.drag=null;this.scale=1;
  this.panX=this.panY=0;this.recenter(n);
 }
 recenter(n){
  const v=this.list[n]||this.list[0];
  this.az=v[1];this.el=v[2];this.dirty=true;
 }
 show(){
  const c=this.c,w=weaponFor(c),t=this.target,v=this.pov;
  const curr=t?c.body:c.weapon,total=t?3:weapons.length,caption=t?bodyLabels[curr]+'人形靶':w.name;
  const pos=this.list.map(n=>n[0]);if(!t)pos.push('腰射','开镜');
  const sub=t?`${Math.round(bodies[curr].h*100)} cm　/　${stanceLabels[this.stance]}`:`${w.code}　/　${w.kind}`;
  const field=t?
   adjust('suit','外观',fmt.outfit[c.outfit],'X')+adjust('step','姿势',stanceLabels[this.stance],'↑ ↓'):
   adjust('step','瞄准镜',optics[c.optic],'↑ ↓')+
   (w.alt?adjust('alt','射击模式',w.variant?w.alt:weapons[c.weapon].mode,'X'):'');
  const tip=t?`<div class="exLegend">${[2,1,3].map(i=>`<span style="--color:${accent[i]}">${summary[i-1]}</span>`).join('')}</div>
    <p>虚线为站立头线。命中区按部位着色，枪身和外部护甲不计入判定。</p>`:
    `<p>${w.dual?'双持时，外观页只展示单侧武器。':'腰射和开镜使用当前视野与画面比例。'}<br>检视期间不改变已装备的武器。</p>`;
  this.a.screen('armory',`<section class="sheet panel workshop exhibit">
   <div class="sheethead split"><div class="row"><h2>模型检视</h2>
    <div class="exTabs">${choose('kind:0','武器',!t)}${choose('kind:1','人形靶',t)}</div>${key('Y')}</div>
    ${button('back','返回武器库','B')}</div>
   <div class="exMain">
    <div class="exStage">
     <canvas id="exView" aria-label="${caption}的多角度检视"></canvas>
     <div class="exMeta"><span>${t?(this.diagram?'命中区':'外观'):v?'第一人称':'外观'}</span>
     <span id="exRead"></span></div>
     <div class="exTools">${v?'':choose('zoom:-1','−',false,'缩小')+'<b id="exZoom"></b>'+choose('zoom:1','＋',false,'放大')+choose('reset','复位')}</div>
    </div>
    <aside class="exSpec">
     <small>${t?'体型':'武器'}　<i>${digits(curr+1)}</i>　/　${digits(total)}</small>
     <h2>${caption}</h2><div class="exSub">${sub}</div>
     <div class="exNav">${choose('cycle:-1',t?'‹　上一体型':'‹　上一件',false,t?'上一个体型':'上一件武器')}${choose('cycle:1',t?'下一体型　›':'下一件　›',false,t?'下一个体型':'下一件武器')}</div>
     ${field}
     ${t?`<div class="exLayer">${choose('layer',key('LS / G')+(this.diagram?'返回外观':'显示命中区'),this.diagram,'切换外观与命中区')}</div>`:
       `<div class="exLayer">${choose('fp',key('LS / G')+(v?'返回外观':'第一人称'),v,'切换外观与第一人称')}</div>`}
     <div class="exNote">${tip}</div>
    </aside>
    <div class="exViews">${pos.map((label,i)=>choose('view:'+i,label,this.place===i)).join('')}</div>
   </div>
   <div class="foot"><span>${key('LB / RB')}${t?'体型':'武器'}</span>
    <span>${key('← →')}视角</span>
    ${v?'':`<span>右杆 / 拖动旋转</span><span>${key('LT / RT')}缩放</span><span class="exPan">右键拖动平移</span>`}
    <span class="spacer"></span>${button('bench:ex:keep',t?'应用靶型':'选中此枪','RS / T')}${button('bench:ex:play',v?this.place===6?'开镜':'腰射':this.spin?'暂停旋转':'自动旋转','A')}
   </div></section>`);
  this.canvas=$('#exView');this.bind();this.dirty=true;this.lastRedraw=-100;
  this.drag=null;
 }
 bind(){
  const el=this.canvas;
  if(this.pov){el.style.cursor='default';return}
  el.oncontextmenu=e=>e.preventDefault();
  el.onpointerdown=e=>{
   if(this.drag)return;
   el.setPointerCapture(e.pointerId);
   this.drag={x:e.clientX,y:e.clientY,shift:e.shiftKey||e.button!==0,az:this.az,el:this.el,u:this.panX,v:this.panY};
  };
  el.onpointermove=e=>{
   if(!el.hasPointerCapture(e.pointerId)||!this.drag)return;
   const d=this.drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
   if(d.shift){
    this.panX=clamp(d.u+dx/el.clientWidth,-.48,.48);
    this.panY=clamp(d.v+dy/el.clientHeight,-.48,.48);this.dirty=true;
   }else this.turn(d.az+dx*.35,d.el+dy*.35);
  };
  el.onlostpointercapture=el.onpointerup=el.onpointercancel=()=>{this.drag=null};
  el.onwheel=e=>{e.preventDefault();this.zoom(-Math.sign(e.deltaY))};
 }
 turn(x,y){
  this.az=x%360;this.el=clamp(y,-90,90);
  if(this.place!==-1){
   this.place=-1;$('.exViews [aria-pressed="true"]')?.setAttribute('aria-pressed','false');
  }
  this.dirty=true;
 }
 zoom(d){
  if(!this.pov){
   this.scale=clamp(this.scale*1.2**d,.6,4);
   if(Math.abs(this.scale-1)<1e-5)this.scale=1;
   this.dirty=true;
  }
 }
 handle(cmd){
  const [op,arg]=cmd.split(':'),v=Number(arg),t=this.target,c=this.c;
  if(op==='keep'){
   if(t){
    this.a.config.body=this.host.t.body=c.body;
    this.a.config.outfit=this.host.t.outfit=c.outfit;
    this.a.changed('body');
    this.a.toast('已应用　'+bodyLabels[c.body]+'　·　'+fmt.outfit[c.outfit]);
   }else{
    this.host.pair=false;
    Object.assign(this.host.t,{weapon:c.weapon,alt:c.alt,optic:c.optic});
    this.host.back();
   }
   return;
  }
  if(op==='kind'){this.target=!!v;this.reset()}
  else if(op==='cycle'){
   if(t)c.body=wrap(c.body+v,3);
   else{
    this.history.set(c.weapon,{alt:c.alt,optic:c.optic});
    const id=wrap(c.weapon+v,weapons.length),n=this.history.get(id)||this.a.locker.look(this.a.config,id);
    Object.assign(c,{weapon:id,optic:n.optic,alt:n.alt});syncConfig(c);
   }
  }else if(op==='step'){
   if(t)this.stance=wrap(this.stance+v,stanceLabels.length);
   else{const o=allowed(c);c.optic=o[wrap(o.indexOf(c.optic)+v,o.length)]}
  }else if(op==='suit'&&t)c.outfit=wrap(c.outfit+v,fmt.outfit.length);
  else if(op==='alt'&&!t&&weapons[c.weapon].alt){c.alt=1-c.alt;syncConfig(c)}
  else if(op==='view'&&v>=0&&v<this.count)this.reset(v);
  else if(op==='reset')this.reset();
  else if(op==='layer'&&t)this.diagram=!this.diagram;
  else if(op==='fp'&&!t)this.reset(this.pov?0:7);
  else if(op==='play'){
   if(this.pov)this.reset(this.place===6?7:6);
   else{if(Math.abs(this.el)>80)this.el=14;this.spin=!this.spin}
  }else if(op==='zoom')return this.zoom(v);
  else return;
  this.show();
 }
 pad(k,axis,h,side,confirm){
  if(side)this.handle('cycle:'+side);
  else if(axis)this.handle('step:'+axis);
  else if(h)this.handle('view:'+wrap(Math.max(0,this.place)+h,this.count));
  else if(k&B.y)this.handle('kind:'+(this.target?0:1));
  else if(k&B.ls)this.handle(this.target?'layer':'fp');
  else if(k&B.x)this.handle(this.target?'suit:1':'alt:1');
  else if(k&B.rs)this.handle('keep');
  else if(k&B.lt)this.zoom(-1);
  else if(k&B.rt)this.zoom(1);
  else if(confirm)this.handle('play');
 }
 refresh(x,dt,y){
  if(document.hidden||!this.canvas?.isConnected)return;
  const s=this.canvas,now=performance.now();
  if(!this.pov&&!this.drag){
   const move=a=>Math.sign(a)*Math.max(0,Math.abs(a)-.21)*Math.min(.05,dt)*189;
   if(Math.abs(x)>.21||Math.abs(y)>.21)this.turn(this.az+move(x),this.el-move(y));
   else if(this.spin)this.turn(this.az+Math.min(dt,.05)*29,this.el);
  }
  if(!this.dirty&&this.cw===innerWidth&&this.ch===innerHeight&&this.density===devicePixelRatio)return;
  this.cw=innerWidth;this.ch=innerHeight;this.density=devicePixelRatio;
  const dpr=Math.min(window.devicePixelRatio,2),w=Math.round(s.clientWidth*dpr),h=Math.round(s.clientHeight*dpr);
  if(w<10||h<10)return;
  if(now-this.lastRedraw<(this.spin?32:15)){this.dirty=true;return}
  if(w!==s.width||h!==s.height){s.width=w;s.height=h}
  this.stage.select(this.c,this.target,this.stance,this.diagram);
  if(this.pov)this.stage.firstPerson(s,this.c,+(this.place===7));
  else{
   if(this.target)alignFloor(this.stage);
   this.stage.render(s,this.az,this.el,this.scale,this.panX,this.panY);
   if(this.target&&Math.abs(this.el)<24&&this.scale<=1.2)guide(s,this.stage);
  }
  $('#exRead').textContent=this.pov?optics[this.c.optic]:`${Math.round(this.az)}°　/　${Math.round(this.el)}°`;
  if(!this.pov)$('#exZoom').textContent=Math.round(this.scale*100)+'%';
  this.dirty=false;this.lastRedraw=now;
 }
 dispose(){this.stage.dispose();this.drag=this.canvas=null}
}

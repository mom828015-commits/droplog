// Range-side instrument panel. Uses the same launch samples and action
// clocks as the drill. No external input, match, video or device is read.
import {Drill} from './simulation.js';
import {clamp,B} from './controls.js';
import {weapons,weaponFor,basis,trajectory,flightTime,gravityDrop,recoilKey,arrowDrop,projectileRadius} from './armory.js';
import {optics} from './sights.js';
import {button,key} from './settings.js';
const wrap=(x,n)=>(n+x%n)%n;
const $=s=>document.querySelector(s);
const distances=[3,5,7,10,15,20,25,32,40,50,65,80,100,120,150,200];
const nearest=d=>distances.reduce((a,v,i)=>Math.abs(v-d)<Math.abs(distances[a]-d)?i:a,0);
const velocities=[1.35,3,5.36,7.2],modes=['中心走势','加入散布','我的压枪'];
const titles=['整匣弹着','飞行时间','动作回放','变向对照'],title=['换弹 · 保留余弹','换弹 · 空仓','切到副武器','切回主武器'];
const now=()=>performance.now();
const ms=t=>Math.round(t*1000)+' ms';
const length=m=>Math.abs(m)<1?(100*m).toFixed(1)+' cm':m.toFixed(2)+' m';
const unit={x:0,y:0,r:0,edge:false};
const rest={st:unit,move:unit,aim:true,hasPad:false,pointer:null,tap:false,shoot:false};

// Bounded RAM only. Starting a fresh magazine does not discard a good
// earlier group until the second shot. Clear when the player resets history.
export class BurstBook{
 constructor(){this.clear()}
 clear(){this.saved=new Map();this.live=null}
 add(g,w,round,start){
  const k=recoilKey(w);
  let b=this.live;
  if(!b||b.key!==k||round.series!==b.rows.length+1||g.time<b.start){
   this.live=b={key:k,range:g.base,optic:g.optic,weapon:w,rows:[],ammo:Math.min(w.capacity,g.ammo+w.consume),
    start:g.time,yaw:g.yaw,pitch:g.pitch,x:g.mx,y:g.eye,z:g.mz,initialZoom:g.zoom};
  }
  if(b.rows.length>=80)return;
  const points=[];
  for(let i=start;i<g.shots.length;i++){
   const p=g.shots[i];
   if(p.round!==round)continue;
   points.push({vx:p.vx,vy:p.vy,vz:p.vz,power:p.power,gravity:p.gravity,rate:p.rate});
  }
  if(!points.length)return;
  b.rows.push({at:g.time-b.start,x:g.mx-b.x,y:g.eye-b.y,z:g.mz-b.z,zoom:g.zoom,points});
  if(b.rows.length>1||!this.saved.has(k)||w.manual)this.saved.set(k,b);
 }
 get(w){return this.saved.get(recoilKey(w))}
}
// Reprojection to a fixed vertical board. The origin is the first line
// of sight, not the first hit. Keep per-pellet direction and player motion.
export function wall(group,distance){
 const sn=Math.sin(group.yaw),co=Math.cos(group.yaw),base=Math.tan(group.pitch)*distance;
 const nodes=[],limits={left:0,right:0,top:0,bottom:0};let omitted=0;
 for(const [i,row]of group.rows.entries()){
  const sx=row.x*co+row.z*sn,forward=row.x*sn-row.z*co;
  for(const p of row.points){
   const vx=p.vx*co+p.vz*sn,v=p.vx*sn-p.vz*co;
   const along=(distance-forward)/v;
   if(v<=0||along<=0||along>4){omitted++;continue}
   const t=flightTime(along,1,p.rate);
   if(!Number.isFinite(t)||t>4){omitted++;continue}
   const x=sx+vx*along,fall=group.weapon.manual?arrowDrop(t,p.power):gravityDrop(t,p.gravity,p.rate,along);
   const y=row.y+p.vy*along-fall-base;
   if(!Number.isFinite(x+y)){omitted++;continue}
   nodes.push({x,y,i,at:row.at,flight:t});
   limits.left=Math.min(limits.left,x);limits.right=Math.max(limits.right,x);
   limits.top=Math.max(limits.top,y);limits.bottom=Math.min(limits.bottom,y);
  }
 }
 return {nodes,limits,omitted,distance};
}
export function reference(config,random=false){
 const c={...config,record:0,duration:3,autoReload:0,drill:2,toggle:0,scatter:+!random,life:5,
  assist:0,adhere:0,targetComp:0,assistGuide:0};
 const g=new Drill(c,0x59acd57),book=new BurstBook(),w=g.weapon;
 g.kind=1;g.targets=[];g.eye=1.62;g.zoom=g.accuracy=1;g.yaw=g.pitch=0;g.power=1;
 g.onLaunch=(weapon,round,start)=>book.add(g,weapon,round,start);
 const u={...rest};
 for(let i=0;i<240*30&&g.ammo;i++){
  u.tap=i===0||w.semi&&!w.manual&&g.nextShot-g.time<.035;
  u.shoot=!w.manual||i<Math.round(w.charge*240);
  g.advance(1/240,u);
  g.fx.length=0;
 }
 const result=book.get(w);
 if(!result||result.rows.length!==Math.ceil(w.capacity/w.consume))throw Error('Invalid range group '+w.id);
 return result;
}
const safeAlt=c=>c.backup===c.weapon?(c.weapon+1)%weapons.length:c.backup;
export function demo(c,mode=0){
 const reverse=mode===3;
 const cfg={...c,autoReload:0,record:0,duration:3,drill:2,distance:1,backup:safeAlt(c)};
 if(reverse){
  cfg.weapon=cfg.backup;cfg.backup=c.weapon;cfg.alt=c.backupAlt;cfg.backupAlt=c.alt;
  cfg.optic=c.backupOptic;cfg.backupOptic=c.optic;
 }
 const g=new Drill(cfg,203),w=g.weapon;
 g.time=0;g.charge=g.zoom=0;g.lastShot=-3;
 if(mode<2){
  const empty=!!mode||w.manual||g.overheat;
  g.rounds[g.gun]=empty?0:Math.max(1,Math.min(w.capacity-1,w.shell?w.capacity-2:Math.floor(w.capacity/3)));
  const initial=g.ammo,plans=[];let total=0;
  do{
   g.startReload(plans.length>0);
   const step=g.loadState;
   if(!step)break;
   plans.push({...step,start:total});
   total+=step.duration;g.rounds[g.gun]+=step.add;g.reload=0;
  }while(g.ammo<w.capacity&&plans.length<70);
  return {g,w,initial,plans,total,empty,mode,ready:total,label:g.overheat?'过热 · 更换镜片':w.manual?'搭箭':title[+empty]};
 }
 g.swap();
 const v=g.swapView;
 return {g,w,mode,total:Math.max(v.total,v.readyAt),ready:v.readyAt,swap:v,label:w.code+' → '+g.weapon.code};
}
export function poseDemo(demo,time){
 const {g,w,mode,total,ready}=demo;
 const t=g.time=clamp(time,0,total);
 if(mode>=2){
  g.swapView=demo.swap;g.swapping=Math.max(0,ready-t);
  return t<demo.swap.holster?'收枪':t<ready?'拔枪':t<total?'可开火':'就绪';
 }
 const plan=demo.plans.find(p=>t<p.start+p.duration-1e-8);
 if(!plan){
  g.rounds[g.gun]=w.capacity;g.loadState=null;g.reload=0;return '就绪';
 }
 g.loadState=plan;g.loadTotal=plan.duration;g.reload=plan.start+plan.duration-t;
 g.rounds[g.gun]=plan.ammo;
 const part=1-g.reload/plan.duration;
 if(w.manual)return '搭箭';
 if(w.shell)return '装入第 '+(plan.ammo+1)+' 发';
 if(g.overheat)return part<plan.beats.seat?'取下镜片':'更换镜片';
 return part<plan.beats.strip?'握持':part<plan.beats.seat?'取换弹匣':plan.empty&&part<plan.beats.finish?'上膛':'复位';
}
function point(ctx,x,y,r,fill){
 ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function line(ctx,x,y,xx,yy,color,width=1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
}
const paper='#0c1a22',muted='#8da6b2',mint='#75f1ce',hot='#ff8055',white='#f7f4eb';
function context(canvas){
 const {clientWidth:w,clientHeight:h}=canvas,r=Math.min(2,window.devicePixelRatio||1);
 const width=Math.max(1,Math.round(r*w)),height=Math.max(1,Math.round(r*h));
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 const ctx=canvas.getContext('2d');
 ctx.setTransform(r,0,0,r,0,0);
 ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);ctx.textAlign='left';ctx.textBaseline='middle';
 ctx.font='600 '+clamp(Math.round(w/56),11,15)+'px Bahnschrift, "Microsoft YaHei UI", sans-serif';
 return {ctx,w,h};
}
function drawPaper(canvas,plot,selected){
 const {ctx:c,w,h}=context(canvas);
 const {nodes,limits:l}=plot;
 const size=Math.max(.18,plot.distance*.009);
 const sx=Math.max(size,l.right-l.left),sy=Math.max(size,l.top-l.bottom);
 const k=Math.min((w-86)/sx,(h-76)/sy);
 if(!(k>.001&&h>20&&w>20))return;
 const ox=(w-(l.left+l.right)*k)*.5,oy=(h+(l.top+l.bottom)*k)*.5;
 const ref=[.005,.01,.02,.05,.1,.2,.5,1,2,5,10,25,50,100].find(u=>u*k>=31)||200;
 c.strokeStyle='#1c303b';c.lineWidth=1;c.beginPath();
 for(let x=ox%(ref*k);x<w;x+=ref*k){c.moveTo(x,0);c.lineTo(x,h)}
 for(let y=oy%(ref*k);y<h;y+=ref*k){c.moveTo(0,y);c.lineTo(w,y)}
 c.stroke();
 c.setLineDash([4,4]);line(c,ox,0,ox,h,'#567181');line(c,0,oy,w,oy,'#567181');c.setLineDash([]);
 c.fillStyle=muted;c.fillText('每格 '+length(ref),13,15);
 const map=p=>[ox+p.x*k,oy-p.y*k];
 const groups=new Map();
 for(const p of nodes){
  if(!groups.has(p.i))groups.set(p.i,[]);
  groups.get(p.i).push(p);
 }
 let prev=null;
 for(const [i,row]of groups){
  const mid={x:0,y:0};
  for(const p of row){mid.x+=p.x/row.length;mid.y+=p.y/row.length}
  const [x,y]=map(mid);
  const lit=i<=selected;
  if(prev)line(c,prev[0],prev[1],x,y,lit?'#d5886d':'#384f58',lit?1.8:1.25);
  prev=[x,y];
 }
 const colored=[...nodes].sort((a,b)=>Number(a.i===selected)-Number(b.i===selected));
 for(const p of colored){
  const [x,y]=map(p),lit=p.i===selected;
  point(c,x,y,lit?5.4:p.i>selected?2.8:3.9,p.i>selected?'#4c636c':!p.i?mint:lit?white:hot);
  if(lit){c.strokeStyle=mint;c.lineWidth=1.35;c.beginPath();c.arc(x,y,9.4,0,Math.PI*2);c.stroke()}
 }
 c.fillStyle='#edf9f2';
 if(!nodes.length)c.fillText('没有向前穿过该距离的弹丸',18,h/2);
 else{
  const labels=new Set([0,selected,nodes[nodes.length-1].i]);
  const placed=[];
  for(const id of [selected,...labels]){
   const p=groups.get(id)?.[0];if(!p)continue;
   const [x,y]=map(p);
   if(placed.some(a=>Math.hypot(a[0]-x,a[1]-y)<34))continue;
   c.fillStyle=id===selected?white:muted;c.fillText('#'+(id+1),x+12,y-12);placed.push([x,y]);
  }
 }
}
function drawFlight(canvas,w,distance){
 const {ctx:c,w:width,h}=context(canvas);
 const x0=51,y0=37,dw=width-87,dh=h-88;
 if(dw<10||dh<10)return;
 const max=200,fall=trajectory(w,max).fall;
 const x=d=>x0+d*dw/max,y=d=>y0+trajectory(w,d).fall*dh/fall;
 for(let n=0;n<=4;n++){
  const r=n/4,i=x(r*max),j=y0+dh*r;
  line(c,i,y0,i,y0+dh,'#263c48');line(c,x0,j,x0+dw,j,'#263c48');
  c.fillStyle=muted;c.textAlign='center';c.fillText(Number((r*max).toFixed(1))+' m',i,y0+dh+24);
  c.textAlign='right';c.fillText((r*fall*100).toFixed(fall<.2?1:0),x0-9,j);
 }
 c.textAlign='left';c.fillStyle=muted;c.fillText('下坠量（cm）',14,16);
 c.strokeStyle=hot;c.lineWidth=2.6;c.beginPath();
 for(let j=0;j<=180;j++){const d=j*max/180;c.lineTo(x(d),y(d))}
 c.stroke();
 c.fillStyle='#ef7c4c14';c.lineTo(x0+dw,y0);c.lineTo(x0,y0);c.closePath();c.fill();
 line(c,x0,y0,x0+dw,y0,'#9fb2b6',1.5);
 const px=x(distance),py=y(distance);
 c.setLineDash([4,4]);line(c,px,y0,px,py,mint,1.75);c.setLineDash([]);
 point(c,px,py,5.8,mint);point(c,px,y0,3,white);
 c.textAlign=px>x0+dw*.65?'right':'left';c.fillStyle=white;
 c.fillText(length(trajectory(w,distance).fall),px+(c.textAlign==='right'?-11:11),py-13);
}

const option=(cmd,label,ch=false)=>`<button class="prChoice${ch?' on':''}" aria-pressed="${ch}" data-cmd="bench:meter:${cmd}">${label}</button>`;
const counter=(a,b)=>`<div class="prStat"><span>${a}</span><strong>${b}</strong></div>`;
const label=(x,v)=>`<div class="split prSmall"><span>${x}</span><b>${v}</b></div>`;
const signed=v=>(v<0?'−':v>0?'+':'')+length(Math.abs(v));
// Fixed 12 s route, two trials with identical geometry. A sweep has a
// linear cruise and a parabolic turnaround. The renderer never advances it.
const spans=[.38,.55,.44,.64,.49,.35,.59,.46,.50,.63,.42,.55];
const turns=[];let routeSeconds=0;
for(const span of spans){
 turns.push({start:routeSeconds,span});
 routeSeconds+=2*span;
}
const period=12,scale=period/routeSeconds;
const testRange=[5,7,10,15],sweepSpeed=5.36;
export function crossing(time,out={}){
 const t=clamp(time,0,period);
 let i=0;
 while(i+1<turns.length&&t>=turns[i+1].start*scale)i++;
 const a=turns[i],h=a.span*scale,t0=a.start*scale+h;
 const s=i%2?-1:1,dt=t-t0,e=.083;
 out.x=s*sweepSpeed*(h-(Math.abs(dt)<e?.5*(e+dt*dt/e):Math.abs(dt)));
 out.vx=-s*sweepSpeed*clamp(dt/e,-1,1);
 out.turn=t>=t0?i:i-1;
 out.sign=t>=t0?-s:s;
 out.t0=t0;
 return out;
}
const blankInput={x:0,y:0,r:0,edge:false};
export class CrossingTest{
 constructor(cfg,rangeIndex,ads,withAssist,index){
  this.withAssist=!!withAssist;this.ads=!!ads;this.index=index;
  const cfg2={...cfg,drill:1,distance:[1,8,2,3][rangeIndex],botStyle:3,life:5,
   stance:0,duration:3,record:0,toggle:0,targetComp:+this.withAssist,assistGuide:0,
   autoSprint:0,stickGuide:0};
  const g=this.g=new Drill(cfg2,5307);
  g.study=this;g.duration=g.left=period;g.pace=crossing(0);
  g.zoom=g.accuracy=+this.ads;
  this.elapsed=this.error=this.inZone=this.input=this.pad=this.onTarget=0;
  this.prevTurn=-1;this.times=[];this.track=[];this.early=0;
  this.intent=0;this.stable=0;this.started=0;this.lastAt=-1;
  this.pending=null;
 }
 filter(u){
  // Isolate the right stick in this drill, including while the menu
  // button is released. Ignore left-stick intent in the assist gate.
  return {st:u.hasPad?u.st:blankInput,move:blankInput,aim:this.ads,
   hasPad:u.hasPad,pointer:null,shoot:false,tap:false};
 }
 path(t,out){return crossing(t,out)}
 mark(g,u,dt){
  const c=g.contact;if(!c)return;
  const p=g.pace,r=u.st;
  this.elapsed+=dt;
  if(u.hasPad)this.pad+=dt;
  if(r.r>.04)this.input+=dt;
  if(g.guided)this.inZone+=dt;
  if(c.on)this.onTarget+=dt;
  const angle=c.ax*180/Math.PI;
  this.error+=Math.abs(angle)*dt;
  if(this.track.length<=g.time*30)this.track.push(angle);
  // Require actual back-and-forth input around the reversal. A held
  // direction must not produce zero-millisecond responses every other leg.
  // The 24 ms confirmation window is removed from the reported latency.
  const push=Math.abs(r.x)>=.04?Math.sign(r.x):0;
  if(push!==this.intent){this.intent=push;this.started=g.time-dt}
  if(push&&g.time-this.started+1e-9>=.024){
   if(this.stable===-push&&this.started-this.lastAt<.30)
    this.pending={sign:push,at:this.started};
   this.stable=push;this.lastAt=g.time;
  }
  if(this.prevTurn!==p.turn){
   this.prevTurn=p.turn;this.changed=p.t0;this.captured=false;
  }
  if(!this.captured&&p.turn>=0&&this.pending?.sign===p.sign){
   const delta=this.pending.at-this.changed;
   if(delta>=-.100&&delta<=.460){
    this.captured=true;
    if(delta<-.0045)this.early++;else this.times.push(Math.max(0,delta));
   }
   this.pending=null;
  }
 }
 result(){
  const t=Math.max(.001,this.elapsed),seq=this.times.slice().sort((a,b)=>a-b),n=seq.length;
  return {assisted:this.withAssist,valid:this.pad>=period*.94&&this.input>.6,
   tracked:this.onTarget/t,mae:this.error/t,coverage:this.inZone/t,turns:n,early:this.early,
   lag:n?(seq[Math.floor((n-1)/2)]+seq[Math.floor(n/2)])*.5:null,track:this.track.slice(0,360)};
 }
}
const traceColors=['#ff8d62','#74e5d1'];
function plotTrack(canvas,rangeIndex,report){
 const {ctx:c,w,h}=context(canvas),left=49,width=w-68,top=46,height=h-83;
 if(width<=0||height<=0)return;
 const scored=!!report&&report.every(r=>r.valid);
 const abs=scored?Math.max(4,Math.ceil(Math.max(...report.flatMap(r=>r.track.map(v=>Math.abs(v))))/4)*4):Math.ceil(180/Math.PI*Math.atan2(3.35,testRange[rangeIndex])/2)*2;
 const x=t=>left+width*t/period,y=v=>top+height*.5*(1-v/abs);
 c.fillStyle=muted;c.fillText(scored?'准星偏差　·　靶在右侧为正':'目标相对起点的水平角度',14,20);
 c.textAlign='center';
 for(let t=0;t<=period;t+=2){
  line(c,x(t),top,x(t),top+height,'#28404d');
  c.fillStyle=muted;c.fillText(t+' s',x(t),top+height+21);
 }
 c.textAlign='right';
 for(let v=-2;v<=2;v++){
  const deg=abs*v/2;
  line(c,x(0),y(deg),x(period),y(deg),v?'#294354':'#527085');
  c.fillStyle=muted;c.fillText(deg+'°',left-7,y(deg));
 }
 c.setLineDash([3,5]);
 for(const leg of turns){
  const u=x((leg.start+leg.span)*scale);
  line(c,u,top,u,top+height,'#7d9ca35e');
 }
 c.setLineDash([]);
 for(let k=0;k<(scored?2:1);k++){
  const path=scored?report[k].track:null;
  c.beginPath();c.lineWidth=1.9;c.strokeStyle=scored?traceColors[k]:mint;
  for(let i=0;i<(path?path.length:361);i++){
   const a=path?path[i]:180/Math.PI*Math.atan2(crossing(i/30).x,testRange[rangeIndex]);
   c.lineTo(x(i/30),y(a));
  }
  c.stroke();
 }
}
function pairedReport(report){
 const header='<div class="prPair"><span>项目</span><b>关闭</b><b>开启</b></div>';
 const row=(x,fn)=>' <div class="prPair"><span>'+x+'</span>'+report.map(r=>'<b>'+fn(r)+'</b>').join('')+'</div>';
 return header+row('在靶时间',r=>(r.tracked*100).toFixed(1)+'%')+
  row('平均水平误差',r=>r.mae.toFixed(2)+'°')+row('反推中位',r=>r.lag==null?'—':ms(r.lag))+
  row('及时反推',r=>r.turns+' / '+turns.length)+row('提前换向',r=>r.early+' 次')+row('补偿生效',r=>r.assisted?(r.coverage*100).toFixed(1)+'%':'—');
}


export class CheckDesk{
 constructor(host,book){
  this.host=host;this.book=book;this.page=0;this.d=7;this.v=1;this.rate=1;this.recent=0;
  this.samples=[];this.mode=1;this.playing=false;this.cursor=0;this.time=0;
  this.rangeIndex=1;this.ads=true;this.studies=new Map();this.order=0;
  this.cfg={...host.t};this.w=weaponFor(this.cfg);
  const recent=book.get(this.w);
  if(recent){this.recent=2;this.d=nearest(recent.range)}
  this.show();
 }
 get api(){return this.host.a}
 get distance(){return distances[this.d]}
 get active(){return this.page===0?this.recent:this.page===1?this.v:this.mode}
 get tempo(){return [.25,.5,1,2][this.rate]}
 source(){
  if(this.recent===2)return this.book.get(this.w);
  return this.samples[this.recent]??=reference(this.cfg,!!this.recent);
 }
 get studyKey(){return this.rangeIndex*2+Number(this.ads)}
 get report(){return this.studies.get(this.studyKey)}
 comparison(){
  const r=this.report,valid=r&&r.every(d=>d.valid);
  const d=testRange[this.rangeIndex],speed=sweepSpeed/d*180/Math.PI;
  const tool=this.ads?'开镜':'腰射',lens=optics[this.cfg.optic];
  const choice=testRange.map((m,i)=>option('dist:'+i,m+' m',i===this.rangeIndex)).join('');
  const order=this.order?'开启 → 关闭':'关闭 → 开启';
  const text=valid?('虚线标记变向。反推需持续 24 毫秒。提前 100 毫秒内单列，变向后 460 毫秒内计入中位数。'+(r[1].coverage?'':'开启组未触发补偿，请核对瞄具和补偿设置。')):
   r?'未取得两段完整的右杆输入。请连接手柄，用右杆跟踪人形靶。':
   '只用右摇杆跟踪靶心。两轮靶距、速度和路线一致，自动保持所选瞄准方式。射击和走位暂时停用。';
  this.api.screen('armory',`<section class="sheet panel workshop proofPage">
   <div class="sheethead split"><div class="row"><h2>射击校验</h2><span class="pill">${this.w.label}</span></div>
    <span class="equipped">${lens}　·　${this.cfg.alc?'高级视角':'标准灵敏度'}</span>${button('back','返回武器库','B')}</div>
   <div class="proofNav">${key('LB')}${titles.map((v,i)=>option('tab:'+i,v,i===3)).join('')}${key('RB')}</div>
   <div class="proofGrid">
    <article><div class="prTop split"><b>${valid?'补偿前后':'跟踪路线'}　/　${tool}</b><span>${d} m　·　${sweepSpeed} m/s</span></div>
     <canvas id="wallBoard" class="crossing" aria-label="${valid?'两组水平误差':'目标横移角度'}"></canvas>
     <div class="prRuler prLegend">${valid?'<b>●　补偿关闭</b><b>●　补偿开启</b>':'12 次变向　·　经过中线时约 '+speed.toFixed(1)+'°/s'}</div>
    </article>
    <aside><div class="prSmall">靶距</div><div class="prFilters">${choice}</div>
     <div class="prFilters">${option('ads:0','腰射',!this.ads)}${option('ads:1','开镜',this.ads)}</div>
     <div id="prData">${valid?pairedReport(r):label('每轮时长','12 秒')+label('目标变向','12 次')+label('补偿顺序',order)+label('成绩保存','仅此页面')}</div>
     <p id="prNotes">${text}</p></aside>
   </div>
   <div class="foot"><span>${key('← →')}靶距</span><span>${key('Y')}切换瞄准</span><span class="spacer"></span>
    ${button('bench:meter:order',order,'X')}${button('bench:meter:start',valid?'再练两轮':'开始两轮','A',true)}
   </div></section>`);
  this.refresh(0,true);
 }
 show(){
  this.playing=false;this.needs=true;
  const w=this.w,tab=this.page;
  this.sequence=null;
  if(tab===3)return this.comparison();
  if(tab===0){
   this.group=this.source();this.plot=wall(this.group,this.distance);
   this.cursor=this.group.rows.length-1;this.total=this.group.rows.at(-1).at;
   this.time=this.total;
  }else if(tab===2){
   this.sequence=demo(this.cfg,this.mode);this.total=this.sequence.total;
   this.time=0;
  }
  const labels=tab===0?modes:tab===1?velocities.map(v=>v.toFixed(2)+' m/s'):title;
  const choices=labels.map((name,i)=>{
   if(tab===2&&!i&&(w.manual||w.action==='heat'))return '';
   if(tab===2&&i===1&&(w.manual||w.action==='heat'))name=w.manual?'搭箭':'换镜片';
   if(!tab&&i===2&&!this.book.get(w))return '';
   return option('pick:'+i,name,i===this.active);
  }).join('');
  const tool=tab===1?'目标横移速度':tab===0?'样本':'动作';
  this.api.screen('armory',`<section class="sheet panel workshop proofPage">
   <div class="sheethead split"><div class="row"><h2>射击校验</h2><span class="pill">${w.label}</span></div>
    <span class="equipped">${optics[!tab?this.group.optic:this.cfg.optic]}　·　${!tab&&this.recent===2?'本次训练':basis(w,this.cfg)}</span>${button('back','返回武器库','B')}</div>
   <div class="proofNav">${key('LB')}${titles.map((v,i)=>option('tab:'+i,v,i===tab)).join('')}${key('RB')}</div>
   <div class="proofGrid">
    <article><div class="prTop split"><b id="prHeading"></b><span id="prStatus"></span></div>
     <canvas id="wallBoard" aria-label="${titles[tab]}"></canvas>
     <div class="prRuler"><button data-cmd="bench:meter:prev" aria-label="后退">‹</button>
      <input id="prPosition" type="range" aria-label="${['发序','距离','时间'][tab]}" min="0" step="1" max="${!tab?this.group.rows.length-1:tab===1?distances.length-1:Math.round(this.total*1000)}">
      <button data-cmd="bench:meter:next" aria-label="前进">›</button><b id="prClock"></b>
     </div>
    </article>
    <aside><div class="prSmall">${tool}</div><div class="prFilters">${choices}</div>
    ${tab===0?`<div class="prDist"><span>靶距</span>${option('near','−')}<b id="prDistance"></b>${option('far','＋')}</div>`:''}
    <div id="prData"></div><p id="prNotes"></p></aside>
   </div>
   <div class="foot">
    <span>${key('← →')}${['逐发','调距离','逐帧'][tab]}</span><span>${key('↑ ↓')}${['调距离','横移速度','跳转'][tab]}</span>
    <span class="spacer"></span>${button('bench:meter:toggle','切换'+(tab===1?'速度':tool),'X')}
    ${tab===1?'':`<button class="mainbtn" id="prTempo" data-cmd="bench:meter:rate"></button>
    <button class="mainbtn prStart" id="prPlay" data-cmd="bench:meter:play"></button>`}
   </div></section>`);
  const track=$('#prPosition');
  track.oninput=()=>{
   this.playing=false;
   if(!tab){this.cursor=+track.value;this.time=this.group.rows[this.cursor].at}
   else if(tab===1)this.d=+track.value;
   else this.time=+track.value*.001;
   this.refresh(0,true);
  };
  const board=$('#wallBoard');
  board.onpointerdown=e=>{
   if(tab===1){
    const dim=board.getBoundingClientRect();
    const max=200;
    const d=clamp((e.clientX-dim.left-51)/(dim.width-87),0,1)*max;
    this.d=nearest(d);this.refresh(0,true);
   }else this.handle('play');
  };
  this.refresh(0,true);
 }
 at(index){
  const n=[this.book.get(this.w)?3:2,4,4][this.page];let i=wrap(index,n);
  if(!this.page)this.recent=i;
  if(this.page===1)this.v=i;
  if(this.page===2){
   if(!i&&(this.w.manual||this.w.action==='heat'))i=index>this.mode?1:3;
   this.mode=i;
  }
  this.show();
 }
 pad(k,axis,h,side,confirm){
  if(side)return this.handle('tab:'+wrap(this.page+side,titles.length));
  if(this.page===3){
   if(k&B.x)return this.handle('order');
   if(k&B.y||axis)return this.handle('ads:'+Number(!this.ads));
   if(h)return this.handle('dist:'+wrap(this.rangeIndex+h,testRange.length));
   if(confirm)return this.handle('start');
   return;
  }
  if(k&B.x)return this.handle('toggle');
  if(k&B.y)return this.handle('rate');
  if(h)return this.handle(h<0?'prev':'next');
  if(axis){
   if(this.page===1)return this.at(this.v-axis);
   return this.handle(axis<0?'far':'near');
  }
  if(confirm)this.handle(this.page===1?'toggle':'play');
 }
 handle(command){
  const [op,n]=command.split(':'),idx=Number(n);
  if(op==='tab'&&Number.isInteger(idx)&&idx>=0&&idx<titles.length){this.page=idx;return this.show()}
  if(this.page===3){
   if(op==='ads'&&(idx===0||idx===1))this.ads=!!idx;
   else if(op==='dist'&&Number.isInteger(idx)&&testRange[idx])this.rangeIndex=idx;
   else if(op==='order')this.order=1-this.order;
   else if(op==='start')return this.api.matchTest(this);
   else return;
   return this.show();
  }
  if(op==='toggle')return this.at(this.active+1);
  if(op==='pick'&&Number.isInteger(idx))return this.at(idx);
  if(op==='rate')this.rate=wrap(this.rate+1,4);
  else if(op==='play'&&this.page!==1){
   if(this.playing)this.playing=false;
   else{
    if(this.time>=this.total-1e-7)this.time=this.cursor=0;
    this.playing=this.total>0;this.last=now();
   }
  }else{
   this.playing=false;
   const step=op==='prev'||op==='near'?-1:1,jump=op==='near'||op==='far';
   if(this.page===1||this.page===0&&jump){
    this.d=clamp(this.d+step,0,distances.length-1);
    if(!this.page)this.plot=wall(this.group,this.distance);
   }else if(!this.page){this.cursor=clamp(this.cursor+step,0,this.group.rows.length-1);this.time=this.group.rows[this.cursor].at}
   else this.time=clamp(this.time+step*(jump?this.total*.1:1/60),0,this.total);
  }
  this.refresh(0,true);
 }
 refresh(dt,force=false){
  const cv=$('#wallBoard');
  if(!cv)return;
  const t=now(),dirty=this.needs||this.width!==cv.clientWidth||this.height!==cv.clientHeight;
  if(!dirty&&!force&&!this.playing)return;
  if(this.playing&&!force&&t-this.last<1000/60-1)return;
  let repaint=force||dirty;
  if(this.playing){
   this.time=Math.min(this.total,this.time+Math.min(.125,(t-this.last)/1000)*this.tempo);
   this.last=t;
   if(this.page===0){
    const prior=this.cursor;
    while(this.cursor+1<this.group.rows.length&&this.group.rows[this.cursor+1].at<=this.time+.000001)this.cursor++;
    repaint=repaint||prior!==this.cursor;
   }else repaint=true;
   if(this.time>=this.total-1e-7){this.playing=false;repaint=true}
  }
  if(!repaint)return;
  this.width=cv.clientWidth;this.height=cv.clientHeight;this.needs=false;
  if(this.page===3){plotTrack(cv,this.rangeIndex,this.report);return}
  const d=this.distance,w=this.w,tab=this.page,track=$('#prPosition');
  const text=(id,v)=>{const el=$('#pr'+id);if(el&&el.textContent!==v)el.textContent=v};
  if(tab!==1){
   const lab=$('#prPlay'),rate=$('#prTempo'),state=this.playing?'暂停':this.time>=this.total-.001?'重播':'播放';
   if(lab.dataset.label!==state){lab.innerHTML=key('A')+state;lab.dataset.label=state}
   if(rate.dataset.tempo!==String(this.rate)){rate.innerHTML=key('Y')+this.tempo+'×';rate.dataset.tempo=this.rate}
   lab.disabled=rate.disabled=this.total<=0;
  }
  let body='',notes='';
  if(!tab){
   const {nodes,omitted}=this.plot,n=nodes.filter(p=>p.i===this.cursor);
   const avg=k=>n.length?n.reduce((s,p)=>s+p[k],0)/n.length:null;
   const row=this.group.rows[this.cursor],stance=this.recent===2?row.zoom>.98?'开镜':row.zoom<.02?'腰射':'切换中':'静止开镜';
   drawPaper(cv,this.plot,this.cursor);
   track.value=this.cursor;
   text('Distance',d+' m');text('Heading',modes[this.recent]+'  /  '+stance);
   text('Status',ms(row.at)+'　·　第 '+(this.cursor+1)+' 发');
   text('Clock',(this.cursor+1)+' / '+this.group.rows.length);
   body=`<div class="prStatGrid">${counter('水平偏移',n.length?signed(avg('x')):'—')}${counter('垂直偏移',n.length?signed(avg('y')):'—')}</div>`+
    label('本发弹丸',row.points.length)+label('距上一发',this.cursor?ms(row.at-this.group.rows[this.cursor-1].at):'首发')+
    label('本发飞行',n.length?ms(avg('flight')):'—')+label('首发至末发',ms(this.total));
   notes=this.recent===2?'本次运行中，连射压枪项目最近的一组。保留实际位移、瞄准和散布。':this.recent===1?'相同设置使用同一组随机数，便于复测。':'满速开火，含枪口上扬、回正和下坠。排除随机波动，保留多弹丸分布。';
   notes+=' 横线和竖线交于首发瞄点。多弹丸取平均偏移。';
   if(omitted)notes+=' 有 '+omitted+' 枚未投影。';
   if(!this.book.get(w))notes+=this.cfg.record?' 在「连射压枪」打一组可回看弹着。':' 开启成绩记录后，可回看本次运行的压枪数据。';
  }else if(tab===1){
   const v=trajectory(w,d),speed=velocities[this.v];
   drawFlight(cv,w,d);
   track.value=this.d;
   text('Heading','平射下坠  /  '+(w.manual?'满弓':'初速 '+v.v.toFixed(1)+' m/s'));
   text('Status','距离 '+d+' m');text('Clock',d+' m');
   const radius=projectileRadius(w,v.time);
   body=`<div class="prStatGrid">${counter('飞行时间',ms(v.time))}${counter('下坠',length(v.fall))}</div>`+
    label('横向移动量',length(speed*v.time))+label('到靶速度',v.arrival.toFixed(1)+' m/s')+label('下坠系数',w.gravity+'×'+(w.manual?' 起':''))+label('命中半径估算',radius?length(radius):'点弹丸');
   notes=(w.manual?'按满弓与分段重力计算。':v.rate?'计入估算阻力，初速与到靶速度分列。':'按无阻力平射计算。')+'横移按目标匀速计算，仅计弹丸离膛后的时间。纵向放大显示。';
  }else{
   const v=this.sequence,tag=poseDemo(v,this.time),stage=v.swap;
   const ratio=Math.min(1.6,devicePixelRatio||1);
   const nw=Math.max(2,Math.round(cv.clientWidth*ratio)),nh=Math.max(2,Math.round(cv.clientHeight*ratio));
   if(cv.width!==nw||cv.height!==nh){cv.width=nw;cv.height=nh}
   const arena=this.api.arena;
   arena.draw(v.g,v.g.time,0);
   const ctx=cv.getContext('2d'),source=arena.el;
   const aspect=source.width/source.height,draw=Math.min(nw/aspect,nh);
   const ww=draw*aspect;
   ctx.fillStyle=paper;ctx.fillRect(0,0,nw,nh);ctx.drawImage(source,(nw-ww)*.5,(nh-draw)*.5,ww,draw);
   track.value=Math.round(this.time*1000);
   text('Heading',v.label);text('Status',tag+'　·　'+v.g.ammo+' 发');text('Clock',this.time.toFixed(2)+' s');
   if(!force&&!dirty&&this.playing)return;
   if(stage){
    body=`<div class="prStatGrid">${counter('切枪至可开火',ms(v.ready))}${counter('动作全程',ms(v.total))}</div>`+
     label(v.w.code+' 收枪',ms(stage.holster))+label(v.g.weapon.code+' 开火解锁',ms(stage.ready))+label('拔枪动画',ms(stage.deploy));
    notes='可开火时间从按下切枪键起算。部分武器在拔枪动作结束前已能扣动扳机，蓄能时间另计。';
   }else{
    const p=v.plans[0];
    body=`<div class="prStatGrid">${counter('装填耗时',ms(v.total))}${counter('起始余弹',v.initial+' 发')}</div>`+
     label('满载',w.capacity+' 发')+label('首次装填',ms(p.duration))+
     (w.shell?label('后续每发',ms(w.handling.step)):w.manual?label('拉满',ms(w.charge)):label('插入动作',ms(p.beats.seat*p.duration)));
    notes='无枪托计时。动作分段为估算。';
   }
  }
  $('#prData').innerHTML=body;text('Notes',notes);
 }
}

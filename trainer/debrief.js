// A bounded, temporary trace for a single finished lesson. These arrays and the
// per-leg notes stay on the lesson, never on the JSON report or the native bridge.
import {clamp} from './controls.js';
export const traceHz=60;
const stride=11;
const HAND=1,ON=2,MOVING=4,HIDDEN=8,RELOAD=16,ADS=32,SAME=64,COUNTER=128,BLUE=256,HALF=512,OTHER=1024;
export function beginTrace(l){
 if(l.trial)return;
 l.notes=l.plan.map(()=>({span:0,hand:0,on:0,travel:0,lock:0,same:0,counter:0,withLock:0,againstLock:0,
  dx:0,dy:0,above:0,below:0,lost:0,gap:0,longest:0,worst:0,reload:0,offX:0,offY:0,flips:0,
  settled:null,over:false,fire:0,hits:0,early:0,late:0,entered:0,first:0,reverse:0,at:0,seen:0}));
 if(l.slice)return;
 l.trace={n:0,data:new Int16Array(Math.ceil(l.duration*traceHz)*stride),bullets:[]};
}
// Axes here are the roles after remapping and curves. The plotted reticle has
// positive X to the right, positive Y upwards. It is not a raw USB input trace.
export function noteFrame(g,l,u,dt,nx,ny,hand,on,moving,relative){
 const a=l.notes[l.leg];
 a.span+=dt;
 const hidden=l.hidden,reloading=g.reload>0;
 if(reloading)a.reload+=dt;
 if(hand){
  a.hand+=dt;
  if(moving)a.travel+=dt;
  if(on){
   a.on+=dt;if(moving)a.lock+=dt;
   if(!a.entered)a.entered=g.time;
  }
  if(relative>0){a.same+=dt;if(on)a.withLock+=dt}
  if(relative<0){a.counter+=dt;if(on)a.againstLock+=dt}
  if(!hidden&&!reloading){
   a.seen+=dt;
   if(on){a.gap=0}else{
    const x=Math.abs(nx),y=Math.abs(ny);
    a.lost+=dt;a.gap+=dt;
    if(a.gap>a.longest){a.longest=a.gap;a.worst=g.time}
    if(y>x){
     a.offY+=dt;
     if(ny>0)a.above+=dt;else a.below+=dt;
    }else a.offX+=dt;
    a.dx+=Math.min(6,x)*dt;a.dy+=Math.min(6,y)*dt;
   }
  }else a.gap=0;
  const direction=Math.abs(u.st.x)>.09?Math.sign(u.st.x):0;
  if(direction){
   if(a.first&&direction!==a.first){a.flips++;if(!a.reverse)a.reverse=g.time}
   a.first=direction;
  }
 }else a.gap=0;
 const tr=l.trace;
 if(!tr||g.time+1e-7<(tr.n+.5)/traceHz||tr.n*stride>=tr.data.length)return;
 const offset=tr.n++*stride,data=tr.data;
 data[offset]=Math.round(clamp(nx,-120,120)*256);
 data[offset+1]=Math.round(clamp(ny,-120,120)*256);
 data[offset+2]=Math.round(u.st.x*1000);
 data[offset+3]=Math.round(u.st.y*1000);
 data[offset+4]=Math.round(u.move.x*1000);
 data[offset+5]=Math.round(u.move.y*1000);
 data[offset+6]=(hand?HAND:0)|(on?ON:0)|(moving?MOVING:0)|(hidden?HIDDEN:0)|(reloading?RELOAD:0)|
  (g.zoom>=.5?ADS:0)|(relative>0?SAME:relative<0?COUNTER:0)|
  (g.c.zoneModel&&g.influence>.005?BLUE:0)|(g.zones?.direction?HALF:0)|
  (l.switching&&g.current?.i!==l.focus?OTHER:0);
 data[offset+7]=l.leg;
 data[offset+8]=Math.round(clamp(g.angularSpeed??0,-327,327)*100);
 data[offset+9]=Math.round((g.slow||0)*1000);
 data[offset+10]=Math.round((g.followGain||0)*1000);
}
export function noteShot(g,round){
 const l=g.lesson,a=l.notes[l.leg];
 round.note=a;
 a.fire++;
 if(g.series>3)a.late++;else a.early++;
 if(l.trace){
  const mark={t:g.time,leg:l.leg,hit:false};
  l.trace.bullets.push(mark);round.mark=mark;
 }
}
export function noteHit(round){
 if(round.noted||!round.note)return;
 round.noted=true;round.note.hits++;
 if(round.mark)round.mark.hit=true;
}
export function readFrame(trace,index){
 if(!trace?.n)return null;
 const i=clamp(Math.round(index)||0,0,trace.n-1),a=i*stride,p=trace.data,s=p[a+6];
 return {i,t:(i+.5)/traceHz,x:p[a]/256,y:p[a+1]/256,rx:p[a+2]/1000,ry:p[a+3]/1000,lx:p[a+4]/1000,ly:p[a+5]/1000,
  on:!!(s&ON),hand:!!(s&HAND),moving:!!(s&MOVING),hidden:!!(s&HIDDEN),reload:!!(s&RELOAD),ads:!!(s&ADS),
  relative:s&SAME?1:s&COUNTER?-1:0,leg:p[a+7],angular:p[a+8]/100,
  blue:!!(s&BLUE),half:!!(s&HALF),other:!!(s&OTHER),brake:p[a+9]/1000,gain:p[a+10]/1000};
}
const pct=(n,d)=>d>0?Math.min(100,Math.round(100*n/d)):null;
const rate=(n,d)=>d>0?n/d:0;
const part=(a,b)=>Math.max(0,1-rate(a,b));
function cost(l,i){
 const a=l.notes[i],cue=l.plan[i];
 if(a.span<.22||a.hand<a.span*.8)return -1;
 const loss=part(a.on,a.hand),swing=a.over?.19:0;
 if(l.switching||l.cover){
  const time=l.cover?cue.exposed:cue.hitAt;
  return (!cue.hit?1:l.cover?!cue.back?.83:0:!cue.first?.53:0)+
   (cue.wrong?.37:0)+.2*part(a.hits,a.fire)+.11*clamp((time||0)/cue.hold,0,1)+.02*Math.min(10,Math.max(0,cue.shots-5));
 }
 const wobble=clamp((a.flips-2)/4,0,1)*.06;
 const revisit=a.settled==null?.36:.27*clamp(a.settled/(1000*a.span),0,1);
 const gap=clamp(a.longest/a.span,0,1);
 const error=clamp(rate(a.dx+a.dy,a.hand)/5,0,1);
 if(l.id===3)return a.fire?.62*part(a.hits,a.fire)+.20*loss+.18*gap:.10*loss;
 if(l.id===2)return .55*part(a.lock,a.hand)+.20*loss+.14*gap+.12*error+wobble;
 return .40*loss+revisit+.16*gap+.11*error+swing+wobble;
}
// Slice boundaries are whole original legs, including crouch timing and cues.
// Exercise time remains 1x. A loop always begins in a fresh neutral scene.
export function spans(l){
 const plan=l.plan,starts=[0];
 let first=0;
 for(let i=1;i<plan.length;i++){
  const split=(plan[i].t-plan[first].t)>=5.6-1e-5;
  if(split&&l.duration-plan[i].t>=4.4-1e-5){starts.push(i);first=i}
 }
 return starts.map((from,j)=>{
  const to=starts[j+1]??plan.length;
  const start=plan[from].t,end=plan[to]?.t??l.duration;
  let pivot=from,high=-2,sum=0,n=0;
  for(let i=from;i<to;i++){
   const w=cost(l,i);
   if(w<0)continue;
   if(w>high){high=w;pivot=i}
   sum+=w;n++;
  }
  const a=l.notes[pivot],leg=plan[pivot];
  const middle=leg.t+Math.min(leg.hold,a.span)*.5;
  const shot=l.trace?.bullets.find(b=>b.leg===pivot&&!b.hit);
  const at=shot?.t||a.at||(l.cover||l.switching?middle:a.worst?Math.max(leg.t,a.worst-Math.min(a.longest*.45,.5)):middle);
  return {from,to,start,end,pivot,at:clamp(at,start,end),rank:n?.62*sum/n+.38*high:-1};
 });
}
export function segments(l){
 return spans(l).filter(s=>s.rank>=0).sort((a,b)=>b.rank-a.rank||a.start-b.start);
}
export function cloneSegment(run,original,slice,pass){
 if(!slice||!original?.notes||original.slice||run.trial||original.id!==run.id||original.level!==run.level||
    original.raw!==run.raw||original.seed!==run.seed||!Number.isInteger(pass)||pass<1||pass>3)
  throw new RangeError('Rehearsal selection');
 const {from,to,start,end}=slice;
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<=from||to>original.plan.length||
    original.plan[from]?.t!==start||(original.plan[to]?.t??original.duration)!==end||end-start<1||end-start>14)
  throw new RangeError('Rehearsal time');
 return {...run,slice:{from,to,start,end,pass},duration:end-start};
}
export function cutPlan(plan,slice){
 if(!slice)return plan;
 const {start,from,to}=slice;
 return plan.slice(from,to).map(leg=>({...leg,t:leg.t-start}));
}
export function segmentStats(l,range){
 const from=range?.from??0,to=range?.to??l.plan.length;
 let span=0,hand=0,lock=0,on=0,travel=0,fire=0,hits=0,good=0,first=0,back=0,over=0,stable=0,n=0,shotsIn=0;
 for(let i=from;i<to;i++){
  const a=l.notes[i],cue=l.plan[i];
  span+=a.span;hand+=a.hand;lock+=a.lock;on+=a.on;travel+=a.travel;fire+=a.fire;hits+=a.hits;
  if(a.span<.22)continue;
  n++;if(a.fire)shotsIn++;if(cue.hit)good++;if(cue.first)first++;if(cue.back)back++;
  if(a.over)over++;if(a.settled!=null)stable++;
 }
 const id=l.id;
 const label=['胸线内','胸线内','移动压准','命中率','首发命中','命中回掩'][id];
 const primary=[pct(on,span),pct(on,span),pct(lock,span),pct(hits,fire),pct(first,n),pct(back,n)][id];
 const secondary=['过冲 '+over+' 次','稳住 '+stable+' / '+n+' 段','横移 '+(pct(travel,span)??0)+'%',hits+' / '+fire+' 发',
  '命中 '+good+' / '+n+' 轮','回掩 '+back+' / '+n+' 轮'][id];
 const reason=!n?'片段太短':hand<span*.95?'需全程使用手柄':l.slice&&l.stick<.08?'需主动推视角杆':
  (l.cover||id===2)&&travel<span*.06?'需要横移':id===3&&!fire?'还没开火':
  (l.cover||l.switching)&&!shotsIn?'未尝试出枪':'';
 return {label,value:reason?'—':primary==null?'—':primary+'%',primary:reason?null:primary,secondary:reason||secondary,reason,span,n};
}
// Give one action at a time. Describe observed input, not the player's intent.
// No diagnosis is produced from a single short release in between two holds.
export function describeLeg(l,s){
 const i=s.pivot,a=l.notes[i],cue=l.plan[i],wait=a.settled,hit=!!cue.hit;
 const lostPct=pct(a.lost,a.seen),lostMs=Math.round(a.longest*1000);
 const slower=a.span>=.22&&wait===null;
 const amt=x=>Math.round(x*1000)+' ms';
 const dir=cue.sign<0?'左':'右';
 const info=(title,fact,action)=>({title,fact,action});
 if(a.hand<a.span*.8)return info('手柄输入不足','这一段混用了其他输入。','接好手柄再试，先确认右上角的连接状态。');
 if(l.cover||l.switching){
  if(cue.wrong)return l.cover?info('出枪位置不对','有一发在遮挡中、错误一侧或准备前打出。','先回到绿区，按提示从'+dir+'侧探出，看到胸口再打。'):
   info('打到了非指定靶','这一轮要打'+['左','中','右'][cue.index]+'靶。','换标时先松扳机，准星移到黄色标记下方再开火。');
  if(!cue.shots)return info('错过一次提示',a.reload>a.span*.35?'这一轮有 '+amt(a.reload)+' 在换弹。':'提示期间没有打出子弹。',l.cover?'先回挡板中心，按提示从'+dir+'侧探身打一次。':'上一轮命中就收枪，留出换弹时间。');
  if(!hit)return info('这一轮没有命中','共打出 '+cue.shots+' 发。',l.cover?'从'+dir+'侧只露出够射击的身位，准星稳住再点射。':'别追着黄标扫。把准星放到胸口，再打第一发。');
  if(l.cover&&!cue.back)return info('命中后没能回掩','露头共 '+amt(cue.exposed)+'。','命中就松扳机，反推移动杆，回到中央绿区停一下。');
  if(!l.cover&&!cue.first)return info('第一发没打中','首次命中的出枪时间是 '+amt(cue.hitAt)+'。','先求首发命中，再缩短转火时间。');
  if(cue.shots>5)return info('连射太长','这一轮打了 '+cue.shots+' 发。','命中先松扳机，把后续子弹留给下一个提示。');
  return l.cover?info('缩短暴露','已回掩，露头共 '+amt(cue.exposed)+'。','出掩体前先摆好准星。命中后立刻收回。'):
   info('保持第一发','首发命中，用时 '+amt(cue.hitAt)+'。','先保持命中，再试着更早停稳。');
 }
 if(l.id===3){
  if(!a.fire)return info(a.reload?'换弹间隙':'没有开火',a.reload?'换弹占了 '+amt(a.reload)+'。':'这一段只进行了跟枪。','先跟到胸线，等这次变向结束再打一个短点射。');
  if(a.hits<a.fire)return info('连射中有漏弹',a.hits+' / '+a.fire+' 发命中。',a.late?'试一组更短的连射，松扳机后保持跟枪。':'用少量子弹检查提前量，稳定跟住后再延长连射。');
  return info('保持连射稳定',a.hits+' / '+a.fire+' 发命中。','下一次保持同样长度，观察能否连续命中。');
 }
 if(l.id===2){
  if(a.travel<a.span*.38)return info('横移时间短','移动占本段 '+pct(a.travel,a.span)+'%。','先持续推移动杆，碰到边界就反向。视角杆只补差。');
  if(a.counter>.12&&(a.same<.12||rate(a.againstLock,a.counter)<rate(a.withLock,a.same)))return info('反向横移','反向时压准 '+pct(a.againstLock,a.counter)+'%。','两边分开时加大视角杆，白模减速就收杆。');
  if(a.same>.12)return info('同向横移','同向时压准 '+pct(a.withLock,a.same)+'%。','移动杆先跟白模走，视角杆保持小幅修正。');
 }
 if(a.over)return info('越过了胸线','停稳前越过中线，离开了另一侧。','准星到胸口边缘就开始收视角杆，别等穿过去再反拉。');
 if(a.lost>.12&&a.offY>a.lost*.57&&Math.max(a.above,a.below)>a.lost*.5)
  return info(a.above>a.below?'准星偏高':'准星偏低','垂直方向偏离了 '+amt(a.offY)+'。',a.above>a.below?'把准星往下放一点，横移时跟着白模的下蹲幅度走。':'把准星往上提一点，先守住胸口的高度。');
 if(a.flips>=3&&a.lost>.12)return info('多次反拉','视角杆水平换向 '+a.flips+' 次。','先减小修正幅度，回到胸口后尽量少反拉。');
 if(slower||lostMs>=250)return info(l.id===0?'还没停稳':'变向后偏离',lostMs?'连续偏离最长 '+lostMs+' ms。':'还没连续稳住 90 ms。',l.id===0?'试着一次把准星送到胸口，收杆后再做一次小修正。':'先看收脚，把旧方向的杆量卸掉，再往新方向推。');
 return info('检查微调',wait==null?'偏离占 '+(lostPct||0)+'%。':'稳住前用了 '+wait+' ms。','看看视角杆轨迹。试着用更小的幅度守住胸线。');
}


// Replay uses a separate clock. Seeking or playing never invokes Drill.advance.
// Only update SVG nodes when the displayed sample actually changes.
const shapes=[
 {name:'准星相对胸口',x:42,y:50,c:'#ffa171',type:'aim'},
 {name:'移动杆',x:78,y:78,c:'#81ead6',type:'move'},
 {name:'视角杆',x:78,y:78,c:'#ffad79',type:'look'}
];
const iconPlot=({name,x,y,c,type},i)=>`<div class="focusWell ${type}" title="${i?'摇杆分工和曲线处理后的推杆量':'以胸线判定区横、纵半径为单位，向右和向上为正'}">
 <div><b>${name}</b><small data-value="${i}"></small></div>
 <svg viewBox="-127 -97 254 194" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <ellipse rx="${x}" ry="${y}" fill="${i?'#1b303b':'#82f6cc10'}" stroke="${i?'#57737d':'#72e9ce'}" stroke-width="1.6"/>
  ${i?'<circle r="43" fill="none" stroke="#92acb044" stroke-dasharray="3 5"/>':'<ellipse rx="84" ry="100" fill="none" stroke="#92acb040" stroke-dasharray="4 7"/>'}
  <path d="M-112 0H112M0 -91V91" stroke="#829ba365" stroke-dasharray="3 5"/>
  <path d="M-5 0H5M0 -5V5" stroke="#eaf3f0" stroke-width="1.8"/>
  <path class="pen" stroke="${c}" stroke-opacity=".78" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <g class="nib" color="${c}">
   <circle r="${i?11:9}" fill="currentColor" fill-opacity=".24" stroke="currentColor" stroke-width="2"/>
   <circle r="3" fill="#fffcef"/>
   ${i?'':'<path d="M-16 0H-6 M6 0H16 M0 -16V-6 M0 6V16" stroke="currentColor" stroke-width="2"/>'}
  </g>
 </svg>
 <span data-sub="${i}"></span>
</div>`;
function points(f,i){
 if(i===1)return [f.lx*78,-f.ly*78];
 if(i===2)return [f.rx*78,-f.ry*78];
 const x=f.x*42,y=-f.y*50,s=Math.max(1,Math.abs(x)/109,Math.abs(y)/78);
 return [x/s,y/s];
}
function axis(v){return (v<0?'−':v>0?'+':'')+Math.round(Math.abs(v)*100)+'%'}
function caption(x,y){
 return Math.hypot(x,y)<.005?'居中':(Math.abs(x)>.004?(x<0?'左 ':'右 ')+Math.round(Math.abs(x)*100)+'%':'')+
  (Math.abs(y)>.004?(Math.abs(x)>.004?'　':'')+(y<0?'下 ':'上 ')+Math.round(Math.abs(y)*100)+'%':'');
}
const two=v=>(v+1+'').padStart(2,'0');
const timestr=t=>t.toFixed(2)+'s';
const unit=n=>(Math.abs(n)<.05?0:n).toFixed(1);
const markColor=f=>!f.hand?'#758088':f.hidden||f.reload?'#536777':f.on?'#70dac4':'#f89467';
function chart(l,s){
 const tr=l.trace,span=s.end-s.start;
 const group=170,step=1000/group;
 const at=x=>clamp((x-s.start)/span,0,1)*1000;
 let data='';
 for(let i=0;i<group;i++){
  const f=readFrame(tr,(s.start+(i+.5)*span/group)*traceHz-.5);
  const half=f.hidden||!f.hand?3:Math.min(19,3+Math.hypot(f.x,f.y)*3.1);
  data+=`<rect x="${(i*step).toFixed(1)}" width="${(step-1).toFixed(1)}" y="${(25-half).toFixed(1)}" height="${(2*half).toFixed(1)}" rx="1" fill="${markColor(f)}"/>`;
 }
 for(let i=s.from+1;i<s.to;i++){
  const x=at(l.plan[i].t);
  data+=`<path d="M${x.toFixed(1)} 0v50" stroke="#e8f1f077" stroke-width="1.5" stroke-dasharray="2 3"/>`;
 }
 for(const mark of tr.bullets){
  if(mark.leg<s.from||mark.leg>=s.to)continue;
  data+=`<circle cx="${at(mark.t).toFixed(1)}" cy="4" r="3.8" fill="${mark.hit?'#a1ffce':'#ff724b'}"/>`;
 }
 return data;
}
export class Playback{
 constructor(l,report){
  this.lesson=l;
  this.ranked=segments(l);
  this.list=[...this.ranked].sort((a,b)=>a.start-b.start);
  this.original=report;
  this.slot=this.list.indexOf(this.ranked[0]);
  this.results=new Map();
  this.rate=.5;
  this.pick(this.slot);
 }
 get selected(){return this.list[this.slot]}
 get listOfTries(){return this.results.get(this.slot)||[]}
 pick(i){
  if(!this.list.length)return;
  this.slot=(i+this.list.length)%this.list.length;
  const s=this.selected;
  this.lo=Math.max(0,Math.ceil(s.start*traceHz-.5));this.hi=Math.min(this.lesson.trace.n-1,Math.ceil(s.end*traceHz-.5)-1);
  this.position=clamp(Math.ceil(s.at*traceHz-.5),this.lo,this.hi);
  this.playing=false;this.cursor=this.position;this.last=-1;
 }
 progress(marked,key){
  const l=this.lesson,s=this.selected,a=describeLeg(l,s),parts=this.listOfTries;
  const initial=segmentStats(l,s),duration=timestr(s.end-s.start);
  const cards=[initial,...parts].map((r,i)=>`<div><small>${i?'第 '+i+' 次':'原段'}　·　${r.label}</small><b>${r.value}</b><small>${r.secondary}</small></div>`).join('');
  const chips=this.list.map((seg,i)=>`<button data-cmd="clipSelect:${i}" aria-pressed="${i===this.slot}" aria-label="片段 ${i+1}，从 ${seg.start.toFixed(1)} 秒开始${seg===this.ranked[0]?'，建议练习':''}">
    ${seg===this.ranked[0]?'<i></i>':''}${two(i)}</button>`).join('');
  return `<section class="sheet camp tape">
   <div class="cupHead"><div><span class="eyebrow">REVIEW　/　${l.name}　·　LV. ${l.level+1}　·　${l.raw?'无补偿':'当前补偿'}</span><h2>控杆复盘</h2></div>
    <div class="clipPicker"><small>${key('LB')} ${key('RB')} 换段　<i></i> 优先练</small><div>${chips}</div></div>
   </div>
   <div class="clipStrip"><b>${a.title}</b><span>${a.fact}${a.action}</span></div>
   <div class="focusPlots">${shapes.map(iconPlot).join('')}</div>
   <div class="tapeCaption"><b>${two(this.slot)}　/　${timestr(s.start)} – ${timestr(s.end)}</b><span id="aimState"></span><span class="focusZones"><span id="zoneBlue"></span><span id="zoneGold"></span><span id="zoneBrake"></span></span><strong id="cursorTime"></strong></div>
   <div class="scrub"><svg viewBox="0 0 1000 50" preserveAspectRatio="none" aria-hidden="true">${chart(l,s)}</svg>
    <input id="progressTap" type="range" min="${this.lo}" max="${this.hi}" value="${this.position}" aria-label="回看本段，按方向键逐帧移动" step="1"><i id="needle"></i>
   </div>
   ${parts.length?`<div class="cupData metrics runStats">${cards}</div>`:`<div class="legendStrip"><span>${initial.label} ${initial.value}　·　${initial.secondary}</span><span>青色在胸线内　橙色偏离　灰色遮挡或换弹</span></div>`}
   <div class="cupActions">${marked('polish',(parts.length?'再':'')+'连练 3 次','A',true)}${parts.length?marked('testElse','换路线测','RS'):''}${marked('movie','<b id="playName">播放</b>','X')}${marked('movieSpeed','<b id="speedName">'+this.rate+'× 慢放</b>','Y')}${marked('back','回结算','B')}</div>
   <div class="cupFoot">${parts.length?'短练不计分。按 RS 或 T 换一条新路线，原档练满 45 秒，看能否保持。':'← → 逐帧　·　每次 '+duration+'，原速重练，重置站位和弹匣　·　只回看本轮，短练不计分'}</div>
  </section>`;
 }
 attach(el){
  const find=s=>el.querySelector(s);
  this.nodes=[...el.querySelectorAll('.focusWell')].map(d=>({value:d.querySelector('[data-value]'),label:d.querySelector('[data-sub]'),dot:d.querySelector('.nib'),stroke:d.querySelector('.pen')}));
  this.needle=find('#needle');this.time=find('#cursorTime');this.status=find('#aimState');
  this.toggle=find('#playName');this.rateText=find('#speedName');
  this.zoneNodes=['#zoneBlue','#zoneGold','#zoneBrake'].map(find);
  this.slider=find('#progressTap');
  this.slider.addEventListener('input',()=>this.seek(this.slider.valueAsNumber));
  this.last=-1;this.update();
 }
 rateNext(){
  this.rate=this.rate===.5?.25:this.rate===.25?1:.5;this.update();
 }
 seek(frame){
  this.playing=false;
  this.position=this.cursor=clamp(Math.round(frame),this.lo,this.hi);
  this.update();
 }
 togglePlay(){
  if(!this.playing&&this.position>=this.hi)this.seek(this.lo);
  this.playing=!this.playing;this.update();
 }
 tick(dt){
  if(!this.playing)return;
  this.cursor+=clamp(dt,0,.1)*traceHz*this.rate;
  if(this.cursor>=this.hi){this.seek(this.hi);return}
  this.position=Math.floor(this.cursor);
  this.update();
 }
 update(){
  if(!this.nodes)return;
  const play=this.playing?'暂停':this.position>=this.hi?'从头看':'播放';
  if(this.toggle.textContent!==play)this.toggle.textContent=play;
  const speed=this.rate+(this.rate===1?'× 原速':'× 慢放');
  if(this.rateText.textContent!==speed)this.rateText.textContent=speed;
  if(this.last===this.position)return;
  this.last=this.position;
  const l=this.lesson,tr=l.trace,f=readFrame(tr,this.position);
  this.slider.value=String(f.i);
  this.slider.setAttribute('aria-valuetext',f.t.toFixed(2)+' 秒');
  this.time.textContent=f.t.toFixed(2)+' s';
  this.needle.style.left=100*(f.i-this.lo)/Math.max(1,this.hi-this.lo)+'%';
  const own=l.plan[f.leg];
  const side=l.cover?(own.sign>0?'右侧探身':'左侧探身'):l.switching?['左靶','中靶','右靶'][own.index]:
   f.relative>0?'同向':f.relative<0?'反向':f.moving?'横移':'';
  const shot=tr.bullets.find(m=>m.leg===f.leg&&f.t>=m.t&&f.t-m.t<.075);
  const situation=shot?(shot.hit?'命中':'未命中'):f.reload?'换弹':f.hidden?'遮挡中':f.on?'胸线内':'胸线外';
  this.status.textContent=f.hand?[side,f.ads?'开镜':'腰射',situation].filter(Boolean).join('　·　'):'非手柄输入';
  const [blue,gold,brake]=this.zoneNodes;
  const coeff=(v)=>v>0&&v<.005?'<0.01':v.toFixed(2);
  const weight=v=>v>0&&v<.005?'<1%':Math.round(v*100)+'%';
  if(l.raw||!f.hand){
   blue.textContent=l.raw?'补偿关闭':'等待输入';gold.textContent=brake.textContent='';
  }else{
   blue.textContent=!l.c.zoneModel?'2.2 对照':f.blue?'停额外转向':'额外未抑制';
   gold.textContent=(l.c.zoneModel?'向内 ':'跟随 ')+coeff(f.gain);
   brake.textContent=(l.c.zoneModel?(f.half?'半区 ':'整区 '):'')+'减速 '+weight(f.brake);
  }
  for(const [i,el] of this.zoneNodes.entries())el.classList.toggle('lit',!l.raw&&f.hand&&!![f.blue,f.gain,f.brake][i]);
  brake.classList.toggle('alc',!!l.c.alc);
  this.zoneNodes[0].parentElement.title=f.other?'该次补偿按邻近靶计算，准星偏差仍相对亮标靶。':'本次输入的实际训练模型权重，向内系数不等于转速增幅。';
  if(f.other&&!l.raw&&(f.brake||f.gain||f.blue))blue.textContent='邻靶 · '+blue.textContent;
  const tails=['','',''];
  for(let j=Math.max(f.i-16,this.lo);j<=f.i;j++){
   const r=readFrame(tr,j);
   for(let i=0;i<3;i++){
    if(!i&&r.leg!==f.leg)continue;
    const [x,y]=points(r,i);
    tails[i]+=(tails[i]?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
   }
  }
  for(const [i,n] of this.nodes.entries()){
   const [x,y]=points(f,i);
   n.dot.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')');
   n.stroke.setAttribute('d',tails[i]);
   if(i===0){
    const clipped=Math.abs(f.x)*42>109||Math.abs(f.y)*50>78;
    n.dot.setAttribute('color',markColor(f));
    n.value.textContent=clipped?'超出图框':f.hidden?'遮挡中':f.on?'压准':'偏离';
    n.label.textContent=f.hand?'横 '+unit(f.x)+'　纵 '+unit(f.y)+'　/　半径':'未接管';
   }else{
    const sx=i===1?f.lx:f.rx,sy=i===1?f.ly:f.ry;
    n.value.textContent=axis(Math.hypot(sx,sy)).replace('+','');
    n.label.textContent=f.hand?caption(sx,sy):'未接管';
   }
  }
 }
}

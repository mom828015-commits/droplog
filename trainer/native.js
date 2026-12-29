// Native range planning, playback and per-session scoring. Work is limited to
// a video File the user chooses. Keep the clip and frame buffers out of storage.
import {reading,difference,periods,checkpoints} from './scoreboard.js';
import {key,pickFile} from './settings.js';
export const programs=[
 {name:'贴身换向',dist:'3–5 m',mode:'腰射',weapon:'R-99',rounds:'3 组 × 2 匣',
  drill:'假人左右平移。准星放在胸口，从左向右跟一匣，反向再打一匣。',
  cue:'换向时先收右杆，再补新方向。别追过外侧肩线。',compare:'只换起手方向。回放检查第一处丢枪出现在变向前还是变向后。'},
 {name:'短距镜跟',dist:'12–18 m',mode:'1×',weapon:'R-99',rounds:'3 组 × 2 匣',
  drill:'假人随机横移。第一匣站定开镜，第二匣加入短距离横移。',
  cue:'左杆保持匀速，右杆只补速度差。每次偏离都从胸线接回。',compare:'两种移动方式分别计数。对比同方向跟枪和反方向跟枪时的漏弹。'},
 {name:'中距控枪',dist:'30–40 m',mode:'2×',weapon:'R-301',rounds:'3 组 × 3 匣',
  drill:'固定距离和配件。先对静止假人连续射击，再换成匀速横移。',
  cue:'前十发看垂直散布，后半匣看横向漂移。每匣开枪前回到胸线。',compare:'只比较相同靶距、倍率和弹匣。连续两组稳定后再把距离增加 5 m。'},
 {name:'双靶转火',dist:'15–25 m',mode:'1×',weapon:'平行步枪',rounds:'3 组 × 6 次',
  drill:'选两个人形靶，每次短连发后换靶，左右各做三次。移枪时松开扳机。',
  cue:'先看下一个落点。右杆快速起动，在肩线前收力。',compare:'回放逐次检查第二个目标的首发落点。越过远侧肩线就缩短最后一段推杆。'},
 {name:'远距点射',dist:'50–70 m',mode:'3×',weapon:'G7 侦察枪',rounds:'3 组 × 20 发',
  drill:'选一对远近不同的靶。每靶两发交替，第一发躯干，第二发回到头线。',
  cue:'等准星复位再打第二发。走位时保留相同的击发节奏。',compare:'同时看命中发数和爆头数。提高节奏后，先确认没有牺牲首发命中。'},
 {name:'补偿对照',dist:'约 3 m',mode:'腰射',weapon:'同一武器',rounds:'2 组 × 3 趟',
  drill:'选静止假人。左右杆持续内打，再持续外打。观察准星从肩线靠近中线的位置。',
  cue:'可分开试标准 2–1 与高级视角腰射 50 / 30。先拍下原设置，结束后恢复。',
  compare:'不射击时只看回放。靶场统计无法推算引擎的补偿强度，换向位置用慢放对照。'}
];
const names=['射击数','伤害','爆头','击杀','命中率 %'];
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0')+'.'+Math.floor((t+.00001)*10)%10;
const num=(n,d=1)=>Number.isFinite(n)?(+n).toFixed(d):'—';
const dates=t=>new Date(t).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const command=(id,name,cl='',extra='')=>`<button data-nav data-cmd="range:${id}" class="${cl}" ${extra}>${name}</button>`;
const stat=(label,value,suffix='')=>`<div><small>${label}</small><strong>${value}</strong>${suffix}</div>`;
function graph(i){
 const alt=i===3||i===4,wide=i===2||i===4;
 const dummy=(x,y,scale)=>`<g transform="translate(${x} ${y}) scale(${scale})" stroke="#93e4d5" fill="#203c41"><path d="M-7 -32L-4 -36H4L7 -32V-23L4 -20H-4L-7 -23ZM-17 -11L-6 -17H6L17 -11L14 5 8 4 6 17H-6L-8 4 -14 5Z"/><circle cy="-5" r="5" stroke="#ff875a" fill="none"/><path d="M-2 -5H2M0 -7V-3" stroke="#ff875a"/></g>`;
 const f=wide?53:64;
 return `<svg viewBox="0 0 320 128" role="img" aria-label="${alt?'两靶间转移准星':'跟随横向移动的目标'}">
  <g stroke="#91aebb" stroke-width=".65" opacity=".22"><path d="M24 114H296M38 98H282M49 84H271M61 72H259M71 62H249M79 53H241M15 124L96 37M305 124L224 37M100 124L134 37M220 124L186 37M160 124V31"/></g>
  <path d="M25 19H13V31M295 19H307V31M25 110H13V98M295 110H307V98" stroke="#63828e" fill="none"/>
  <path d="M68 ${f}H252M74 ${f-5}l-6 5 6 5M246 ${f-5}l6 5 -6 5" fill="none" stroke="#ff875a" stroke-width="1.4" stroke-dasharray="4 3"/>
  ${alt?dummy(91,70,1)+dummy(228,54,wide?.61:.83):dummy(160,f+6,wide?.83:1.2)}
  <path d="M148 111l12 -7 12 7M156 114h8" stroke="#8ce0d3" stroke-width="2" fill="none"/>
  <text fill="#abbdc3" font-size="10" x="160" y="19" text-anchor="middle" font-family="Consolas">${programs[i].dist}</text></svg>`;
}
export function validRangeRecord(r){
 return r&&Number.isInteger(r.id)&&!!programs[r.id]&&Number.isSafeInteger(r.ts)&&r.ts>0&&r.ts<8640000000000000&&
  (r.timed===false?r.from===null&&r.to===null:r.timed===true&&Number.isFinite(r.from)&&Number.isFinite(r.to)&&r.from>=0&&r.to>r.from&&r.to<=86400)&&
  !difference(r.a,r.b).issue&&typeof r.manual==='boolean';
}
export class RangeDesk{
 constructor(env){
  Object.assign(this,env);
  const choice=this.read('station',0);
  this.id=Number.isInteger(choice)&&programs[choice]?choice:0;
  const h=this.read('rangeHistory',[]);
  this.history=(Array.isArray(h)?h:[]).filter(validRangeRecord).slice(0,60);
  this.$=s=>this.root.querySelector(s);
  this.serial=0;
 }
 mount(){
  const intro=this.read('pendingReview',false)===true;
  this.root.innerHTML=`<div class="rHeader"><div><span class="rEyebrow">PULSE &nbsp;/&nbsp; RANGE</span><h2>Apex 靶场</h2></div>
  <nav aria-label="靶场工具">${['训练计划','录像复盘','本地记录'].map((n,i)=>command('page-'+i,n,'rTab')).join('')}</nav>
  ${command('exit',key('B')+'返回','rExit')}</div>
  <div class="rPages"><article class="rPlan"></article><article class="rVideo" hidden></article><article class="rHistory" hidden></article></div>`;
  this.videoPane();this.show(intro?1:0);
  if(intro)this.save('pendingReview',false);
 }
 show(index){
  this.page=index;this.replaceAction='';this.duplicate='';
  this.$('.rPages').scrollTop=0;
  if(index!==1){this.stop();this.video.pause()}
  if(index!==2)this.confirmDelete=-1;
  if(index!==0)this.launch=null;
  if(index===0)this.renderPlan();
  if(index===2)this.logbook();
  this.root.querySelectorAll('.rPages>article').forEach((v,i)=>v.hidden=i!==index);
  this.root.querySelectorAll('.rTab').forEach((v,i)=>v.setAttribute('aria-pressed',String(i===index)));
  this.resetFocus();
 }
 resetFocus(){
  const current=this.$('.rTab[aria-pressed="true"]');
  this.buttons().forEach(b=>b.classList.remove('navFocus'));
  (this.page===0?this.$('.rCourse[aria-pressed="true"]'):this.page===1?this.$('[data-cmd="range:pick"]'):current)?.classList.add('navFocus');
 }
 buttons(){
  return [...this.root.querySelectorAll('button[data-nav]')].filter(b=>!b.disabled&&!b.closest('[hidden]'));
 }
 pad(axis,h,side,confirm){
  if(this.requested)return;
  if(side){this.show((this.page+side+3)%3);return}
  const btns=this.buttons(),idx=Math.max(0,btns.findIndex(b=>b.classList.contains('navFocus')));
  if(axis||h){
   const next=btns[(idx+(axis||h)+btns.length)%btns.length];
   btns.forEach(b=>b.classList.toggle('navFocus',b===next));next?.scrollIntoView({block:'nearest'});
  }else if(confirm)btns[idx]?.click();
 }
 back(){
  if(this.requested)return;
  if(this.launch&&this.page===0){this.launch=null;this.renderPlan();this.resetFocus();return}
  if(this.busy){this.stop();return}
  if(this.page!==0){this.show(0);return}
  this.leave();
 }
 renderPlan(){
  const p=programs[this.id];
  this.$('.rPlan').innerHTML=`<section class="rRoster"><div class="rMinor">训练项目<span>LB / RB　切换页签</span></div>
  ${programs.map((x,i)=>command('plan-'+i,`<i>0${i+1}</i><span>${x.name}</span><small>${x.mode}</small>`,'rCourse',`aria-pressed="${i===this.id}"`)).join('')}
  <div class="rTune"><small>脉场手柄方案</small><b></b><span>游戏内设置请单独确认</span></div></section>
  <section class="rDetails"><div class="rDetailTop"><div><div class="rEyebrow">DRILL &nbsp; 0${this.id+1}</div><h3>${p.name}</h3><p>${p.weapon}　/　${p.mode}　/　${p.dist}</p><b>${p.rounds}</b></div>${graph(this.id)}</div>
  <div class="rSteps"><div><b>动作</b><p>${p.drill}</p></div><div><b>控制</b><p>${p.cue}</p></div><div><b>复盘</b><p>${p.compare}</p></div></div>
  <div class="rSetup"><b>进入游戏后手动选择「靶场」</b><p>${this.id===5?'不必开火。录下左右换向，退出后选录像慢放，对照准星停留位置。':'开启统计，每组开始前重置一次，组内保留计数。录像首尾各停 3 秒，保留顶部白字。'}</p></div></section>
  <aside class="rAction"><div class="rLaunchText" role="status">${this.launch?'确认后脉场将退出，下次打开直接进入录像复盘。':'原版模型、音效和目标补偿。启动成功后脉场退出。'}</div>
  ${this.launch?command('cancel','取消')+command('open-'+this.launch,this.launch==='steam'?'确认启动 Apex':'确认打开 EA app','rHot'):command('launch-steam','Steam 启动 Apex','rHot')+command('launch-ea','打开 EA app')+command('page-1','已有录像 →','rQuiet')}</aside>`;
  this.$('.rTune b').textContent=this.preset;
 }
 handle(op){
  if(this.requested)return;
  const [kind,str]=op.split('-'),n=Number(str);
  if(this.replaceAction!==op)this.replaceAction='';
  if(this.dirty&&!this.busy&&['pick','run','auto','trim'].includes(kind)){
   if(!this.replaceAction){
    this.replaceAction=op;this.note('此操作会替换手动选帧或读数。再按一次确认。');return;
   }
   this.replaceAction='';
  }
  if(kind==='page'&&[0,1,2].includes(n)){this.launch=null;this.show(n)}
  else if(kind==='plan'&&programs[n]){this.launch=null;this.id=n;this.save('station',n);this.renderPlan();this.label();this.resetFocus()}
  else if(kind==='exit')this.back();
  else if(kind==='launch'||kind==='cancel'){
   this.launch=kind==='launch'?str:null;this.renderPlan();this.resetFocus();
   if(this.launch){this.$('.rCourse.navFocus')?.classList.remove('navFocus');this.$('[data-cmd="range:cancel"]').classList.add('navFocus')}
  }else if(kind==='open'&&str===this.launch&&!this.requested&&['steam','ea'].includes(str)){
   this.requested=true;this.$('.rLaunchText').textContent='正在验证本机客户端签名…';this.request(str);
  }else if(kind==='pick')pickFile(this.$('.rPicker'),s=>this.note(s));
  else if(kind==='auto'){if(this.busy)this.stop();else this.scan()}
  else if(kind==='play'&&this.ready&&!this.busy){
   if(this.video.paused)this.video.play().catch(()=>this.note('播放失败，请换用 H.264 格式的录像。'));
   else this.video.pause();
  }
  else if(kind==='mark')this.mark(n);
  else if(kind==='jump')this.jump(n);
  else if(kind==='slower')this.speed();
  else if(kind==='prev'||kind==='next'){this.video.pause();this.seekTo(this.video.currentTime+(kind==='prev'?-.1:.1))}
  else if(kind==='run')this.applyGroup(n);
  else if(kind==='span')this.burst(n);
  else if(kind==='trim')this.selectPart(n);
  else if(kind==='save')this.storeResult();
  else if(kind==='erase'||kind==='undo'||kind==='delete')this.remove(kind,n);
 }
 launched(ok){
  if(!this.requested)return;
  this.requested=false;
  if(ok){this.save('pendingReview',true);this.finish();return}
  this.launch=null;this.renderPlan();this.resetFocus();
  this.$('.rLaunchText').textContent='未能打开已签名的客户端。可手动启动游戏，录完后再选录像。';
 }
 videoPane(){
  this.$('.rVideo').innerHTML=`<div class="rMedia"><input type="file" hidden accept="video/mp4,video/webm,video/quicktime,.m4v" class="rPicker">
   <div class="rMovie"><video controls muted playsinline preload="metadata" disablepictureinpicture controlslist="nodownload noremoteplayback"></video>
    <div class="rBlank"><svg viewBox="0 0 64 50" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="5" width="56" height="40" rx="4"/><path d="M26 17L40 25 26 33Z"/></svg><b>选择靶场录像</b><span>仅在本机分析，视频不会上传</span></div></div>
   <div class="rTimeline">${command('pick','选择录像','rHot')}${command('play','播放','rMediaBtn','disabled')}${command('prev','−0.1 s','rMediaBtn','disabled')}${command('next','+0.1 s','rMediaBtn','disabled')}${command('slower','1×','rMediaBtn','disabled')}${command('auto','重新分析','rMediaBtn','disabled')}</div>
   <div class="rProgress"><i></i></div><div class="rNote" role="status" aria-live="polite"></div>
   <div class="rRuns"></div><section class="rFlow" hidden></section></div>
   <div class="rLedger"><div class="rMinor"><strong class="rTitle"></strong><span>只填当前白字</span></div>
   ${['起点','终点'].map((s,i)=>`<section class="rMark" data-mark="${i}">
    <div class="rMarkHead"><b>${s}</b>${command('jump-'+i,'—','rJump','disabled')}<span></span>${command('mark-'+i,'用当前帧','rMediaBtn','disabled')}</div>
    <canvas hidden width="600" height="70" role="img" aria-label="${s}统计栏"></canvas>
    <div class="rDigits">${names.map((k,j)=>`<label><small>${k}</small><input autocomplete="off" type="number" aria-label="${s}${k}" inputmode="decimal" min="0" step="${j===4?'.01':'1'}" max="${j===4?'100':'999999'}" placeholder="—"></label>`).join('')}</div></section>`).join('')}
   <div class="rScore"></div><div class="rSave">${command('save','保存这组成绩','rHot','disabled')}<small>只保存读数，不保存视频</small></div></div>`;
  this.canvas=document.createElement('canvas');
  this.stamps=[null,null];this.edits=[false,false];this.groups=[];this.label();
  const v=this.video=this.$('video');this.note('选好录像后自动抽帧。也可暂停画面，分别设定起点和终点。');
  this.$('.rPicker').onchange=e=>{
   const file=e.target.files?.[0];e.target.value='';if(file)this.load(file);
  };
  v.onplay=v.onpause=()=>{this.$('[data-cmd="range:play"]').textContent=v.paused?'播放':'暂停'};
  v.onloadeddata=()=>{
   if(!this.url||v.currentSrc!==this.url)return;
   this.enable(true);this.$('.rBlank').hidden=true;
   if(this.page!==1){this.note("录像已载入。返回复盘后选择「重新分析」。");return}
   if(this.dirty){this.note('已保留手动读数。需要抽帧时选择「重新分析」。');return}
   if(v.duration<=3600)this.scan();else this.note('长录像请在进度条选取区间，用当前帧标记起点和终点。');
  };
  v.onerror=()=>{
   if(!this.url)return;
   this.stop();this.enable(false);this.$('.rBlank').hidden=false;
   this.note('当前系统无法解码此录像。可选 H.264 编码的 MP4，或按画面手动录入两组读数。');
  };
  this.$('.rLedger').oninput=e=>{
   const parent=e.target.closest('[data-mark]');if(!parent)return;
   this.dirty=true;this.replaceAction='';this.duplicate='';this.edits[+parent.dataset.mark]=true;parent.querySelector('.rMarkHead span').textContent='手动';
   this.update();
  };
  this.update();
 }
 label(){this.$('.rTitle').textContent='归档项目　'+programs[this.id].name}
 enable(on){
  this.ready=on;this.root.querySelectorAll('.rMediaBtn').forEach(b=>b.disabled=!on);
 }
 note(text,ratio=0){
  this.$('.rNote').textContent=text;this.$('.rProgress i').style.width=(Math.max(0,Math.min(1,ratio))*100)+'%';
 }
 load(file){
  this.stop();this.enable(false);
  this.video.pause();this.video.muted=true;
  if(this.url)URL.revokeObjectURL(this.url);
  this.url=URL.createObjectURL(file);this.video.src=this.url;this.video.playbackRate=1;
  this.$('[data-cmd="range:slower"]').textContent='1×';this.$('.rBlank').hidden=true;
  this.note('正在读取本地录像…');this.reset();
 }
 reset(){
  this.$('.rFlow').hidden=true;this.$('.rFlow').replaceChildren();this.$('.rRuns').replaceChildren();this.groups=[];this.spans=[];this.boundaries=[];this.selected=-1;this.currentGroup=-1;this.dirty=false;this.replaceAction='';this.duplicate='';this.canvas.width=1;
  for(const i of [0,1])this.write(i,null,null);
  this.update();
 }
 setBusy(yes){
  this.busy=yes;
  this.$('[data-cmd="range:auto"]').textContent=yes?'停止分析':'重新分析';
  this.video.controls=!yes;
  if(yes)this.video.muted=true;
  this.root.querySelectorAll('.rMediaBtn:not([data-cmd="range:auto"]),.rDigits input').forEach(el=>el.disabled=yes||el.tagName==='BUTTON'&&!this.ready);
  this.update();
 }
 stop(){
  ++this.serial;this.cancelSeek?.();
  if(this.busy){this.setBusy(false);this.note('已停止自动分析。可手动标记两帧，或重新分析。')}
 }
 close(){
  this.stop();this.video.pause();this.video.onloadeddata=this.video.onplay=this.video.onpause=this.video.onerror=null;
  this.video.removeAttribute('src');this.video.load();
  if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.groups=[];this.spans=[];
  this.canvas.width=1;
 }
 speed(){
  if(!this.ready||this.busy)return;
  const v=this.video;
  v.playbackRate=v.playbackRate===1?.5:v.playbackRate===.5?.25:1;
  this.$('[data-cmd="range:slower"]').textContent=v.playbackRate+'×';
 }
 seekTo(time){
  if(!this.ready||!Number.isFinite(time)||!Number.isFinite(this.video.duration))return;
  this.video.currentTime=Math.max(0,Math.min(this.video.duration-.001,time));
 }
 jump(index){if(!this.busy){this.video.pause();this.seekTo(this.stamps[index])}}
 waitFrame(time){
  const v=this.video;
  return new Promise((resolve,reject)=>{
   const finish=ok=>{
    clearTimeout(timer);v.removeEventListener('seeked',done);
    this.cancelSeek=null;
    if(ok)resolve();else reject(new Error('seek'));
   };
   const done=()=>finish(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-time)<.12);
   this.cancelSeek=()=>finish(false);
   const timer=setTimeout(()=>finish(false),6500);
   v.addEventListener('seeked',done);
   v.pause();
   if(Math.abs(v.currentTime-time)<.002&&!v.seeking&&v.readyState>=2)done();
   else this.seekTo(time);
  });
 }
 async scan(){
  if(this.busy||!this.ready)return;
  const v=this.video,token=++this.serial;
  if(!Number.isFinite(v.duration)||v.duration<1||v.duration>3600){this.note('自动分析适用于 1 秒到 60 分钟的录像。请手动标记两帧。');return}
  this.reset();this.setBusy(true);
  const points=checkpoints(.07,v.duration-.12),samples=[],crops=new Map();
  try{
   for(let i=0;i<points.length;i++){
    const time=points[i];
    this.note(`读取顶部统计　${i+1} / ${points.length}　·　${fmt(time)}`,(i+1)/points.length);
    await this.waitFrame(time);
    if(this.serial!==token)return;
    const raw=reading(v,this.canvas);
    if(raw){
     samples.push({time,raw});
     crops.set(time,this.snapshot(this.canvas));
    }
   }
   const runs=periods(samples),usable=runs.filter(g=>!g.delta.issue);
   this.boundaries=runs.slice(1).map((g,i)=>[runs[i].end.to,g.start.from]);
   this.groups=usable.map(g=>{
    for(const p of g.points){p.open=crops.get(p.from);p.close=crops.get(p.to)}
    return {...g,first:g.start.open,last:g.end.close};
   });
   crops.clear();
   if(usable.length){
    this.$('.rRuns').innerHTML=this.groups.length>1?this.groups.map((g,i)=>command('run-'+i,fmt(g.start.from)+' – '+fmt(g.end.to))).join(''):'';
    this.applyGroup(0);
    this.note((usable.length>1?'已分段，逐组保存。':'已找到一组稳定读数。')+'请核对起止时间和两行白字，未采到的片段可手动标记。',1);
   }else{
    this.note('未找到两段稳定读数。请暂停在统计栏清晰的画面，分别标记起点和终点。',1);
    this.seekTo(0);
   }
  }catch{if(this.serial===token)this.note('未能完成抽帧。可在进度条选取两帧，再核对数字。')}
  finally{if(this.serial===token)this.setBusy(false)}
 }
 snapshot(src){
  const c=document.createElement('canvas');c.width=Math.min(src.width,840);c.height=Math.round(c.width*src.height/src.width);
  c.getContext('2d').drawImage(src,0,0,c.width,c.height);return c;
 }
 applyGroup(n){
  const g=this.groups[n];if(!g)return;
  this.video.pause();this.dirty=false;this.duplicate='';this.replaceAction='';this.currentGroup=n;this.selected=-1;
  this.write(0,g.start.from,g.start.raw,g.first,'多帧');
  this.write(1,g.end.to,g.end.raw,g.last,'多帧');this.update();
  this.$('.rRuns').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(n===i)));
  this.segmentList(g);this.seekTo(g.end.to);
  if(!this.busy)this.note('已选整组。请核对右侧起止读数。',1);
 }
 segmentList(g){
  const items=this.spans=[];
  for(let n=1;n<g.points.length;n++){
   const first=g.points[n-1],last=g.points[n],delta=difference(first.raw,last.raw);
   if(!delta.issue)items.push({first,last,delta});
  }
  const el=this.$('.rFlow');el.hidden=items.length<2;if(el.hidden)return;
  el.innerHTML=`<div class="rMinor">分段回看<span>点时间定位</span>${command('run-'+this.currentGroup,'整组','rWhole')}${command('trim-0','仅计选段','rTrim','disabled')}</div>${items.map(({first,last,delta:d},n)=>command('span-'+n,
   `<span>${fmt(first.to)} – ${fmt(last.from)}</span><span>${d.hits} / ${d.shots}</span><i><em style="width:${num(d.rate)}%"></em></i><b>${num(d.rate)}%</b>`,'rSegment')).join('')}`;
 }
 burst(n){
  const part=this.spans?.[n];if(!part||this.busy||!this.ready)return;
  this.video.pause();this.seekTo(part.first.to);this.selected=n;
  this.$('.rTrim').disabled=false;
  this.$('.rFlow').querySelectorAll('.rSegment').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
  this.note(`分段至 ${fmt(part.last.from)}　·　伤害 ${part.delta.damage}　·　爆头 ${part.delta.heads}　·　击杀 ${part.delta.kills}。保存范围仍以右侧两帧为准。`,1);
 }
 selectPart(){
  const part=this.spans?.[this.selected];
  if(!part||this.busy||!this.ready)return;
  const {first,last}=part;
  this.video.pause();this.dirty=false;this.duplicate='';this.replaceAction='';
  this.write(0,first.to,first.raw,first.close,'分段');
  this.write(1,last.from,last.raw,last.open,'分段');
  this.update();this.seekTo(first.to);
  this.$('.rRuns').querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed','false'));
  this.note(`仅统计 ${fmt(first.to)} – ${fmt(last.from)}。点「整组」恢复原范围。`,1);
 }
 mark(i){
  const v=this.video;if(this.busy||!this.ready||v.seeking||v.readyState<2)return;
  v.pause();
  let raw=null;
  this.dirty=true;this.replaceAction='';this.duplicate='';this.canvas.width=1;
  try{raw=reading(v,this.canvas)}catch{this.canvas.width=1}
  this.write(i,v.currentTime,raw,this.canvas.width>1?this.canvas:null,raw?'单帧':'待填');this.update();
  if(!raw)this.note('这帧的白字不够清楚。换一帧重试，或手动填写数字。');
 }
 write(i,time,raw,crop,kind=''){
  const block=this.$(`[data-mark="${i}"]`),button=block.querySelector('.rJump'),canvas=block.querySelector('canvas');
  this.edits[i]=!raw;this.stamps[i]=time;
  button.disabled=time===null;button.textContent=time===null?'—':fmt(time);
  block.querySelector('.rMarkHead span').textContent=kind;
  canvas.hidden=!crop;
  if(crop){
   canvas.width=crop.width;canvas.height=crop.height;canvas.getContext('2d').drawImage(crop,0,0);
  }else canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  block.querySelectorAll('input').forEach((v,j)=>v.value=raw?(j===4?num(raw[j],2):String(raw[j])):'');
 }
 fields(i){
  return [...this.$(`[data-mark="${i}"]`).querySelectorAll('input')].map(el=>el.value===''?null:el.valueAsNumber);
 }
 result(){
  const a=this.fields(0),b=this.fields(1);
  if(a.includes(null)||b.includes(null))return {issue:'起点和终点各需五项读数。找不到白字时可手动填写。'};
  if(this.stamps.every(Number.isFinite)&&this.stamps[1]<=this.stamps[0])return {issue:'终点应晚于起点。请重新标记。'};
  if(this.stamps.filter(Number.isFinite).length===1)return {issue:'请再标记另一帧。纯手动录入无需选择录像。'};
  if(this.stamps.every(Number.isFinite)&&this.boundaries?.some(([p,q])=>this.stamps[0]<=p&&this.stamps[1]>=q))
   return {issue:'所选区间跨过一次计数异常或重置，请分段保存。'};
  return difference(a,b);
 }
 update(){
  const d=this.result();
  this.$('.rScore').innerHTML=d.issue?`<p>${d.issue}</p>`:`<div class="rStats">${stat('区间命中率',num(d.rate,2)+'%')}${stat('命中 / 发射',d.hits+' / '+d.shots)}${stat('伤害',d.damage)}${stat('爆头',d.heads)}${stat('击杀',d.kills)}</div>`;
  this.$('[data-cmd="range:save"]').disabled=!!d.issue||this.busy;
 }
 storeResult(){
  if(this.busy||this.result().issue)return;
  const full=this.stamps.every(Number.isFinite);
  const r={id:this.id,ts:Date.now(),a:this.fields(0),b:this.fields(1),from:full?this.stamps[0]:null,to:full?this.stamps[1]:null,manual:this.edits.some(Boolean),timed:full};
  if(!validRangeRecord(r))return;
  const key=[r.id,r.timed,r.from,r.to,...r.a,...r.b].join('|');
  if(this.duplicate!==key&&this.history.some(h=>h.id===r.id&&h.timed===r.timed&&h.from===r.from&&h.to===r.to&&
   h.a.join()===r.a.join()&&h.b.join()===r.b.join()&&r.ts-h.ts<600000)){
   this.duplicate=key;this.toast('近期已有相同成绩。再次保存可另记一组。');return;
  }
  const next=[r,...this.history].slice(0,60);
  if(this.save('rangeHistory',next)){
   this.dirty=false;this.history=next;this.show(2);
  }
 }
 remove(kind,n){
  if(!this.history[n])return;
  if(kind==='delete'&&n===this.confirmDelete){
   const next=this.history.filter((_,i)=>i!==n);
   if(this.save('rangeHistory',next))this.history=next;
  }
  this.confirmDelete=kind==='erase'?n:-1;
  this.logbook();this.resetFocus();
 }
 logbook(){
  const h=this.history.filter(v=>v.id===this.id),sum=h.slice(0,5).reduce((p,r)=>{
   const d=difference(r.a,r.b);p.hits+=d.hits;p.shots+=d.shots;return p;
  },{hits:0,shots:0});
  this.$('.rHistory').innerHTML=`<div class="rLogTitle"><div><span class="rEyebrow">LOCAL　/　${this.history.length} OF 60</span><h3>${programs[this.id].name}</h3></div>
   ${stat('同项最近 '+Math.min(5,h.length)+' 组 · 命中率',sum.shots?num(100*sum.hits/sum.shots,2)+'%':'—')}
   ${stat('命中 / 发射',sum.hits+' / '+sum.shots)}${command('page-1','返回录像','rQuiet')}</div>
   <p>${programs[this.id].compare}</p>
   <div class="rTable">${this.history.length?this.history.map((r,i)=>{
    const d=difference(r.a,r.b);
    return `<div class="rEntry"><span><b>${programs[r.id].name}</b><small>${dates(r.ts)}　${r.manual?'手动核对':'画面读数'}</small>${r.timed?`<small>${fmt(r.from)} – ${fmt(r.to)}</small>`:''}</span>
     ${stat('命中率',num(d.rate,2)+'%')}${stat('命中 / 发射',d.hits+' / '+d.shots)}${stat('伤害',d.damage)}${stat('爆头',d.heads)}${stat('击杀',d.kills)}
     <span>${i===this.confirmDelete?command('undo-'+i,'取消')+command('delete-'+i,'确认删除','rDanger'):command('erase-'+i,'删除','rQuiet')}</span></div>`;
   }).join(''):'<div class="rEmpty">还没有靶场成绩。核对录像中的两行白字，保存后在这里对比。</div>'}</div>`;
 }
}

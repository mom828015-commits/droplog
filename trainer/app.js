import {resetImpulse} from './dynamics.js';
import {waveInfo} from './sound.js';
import {RangeDesk} from './native.js';
import {GateSweep,CenterWindow,ReturnProbe,returnDirections,sectors,gateProfile,gateKey,B,options,optics,curves,bounds,defaults,settingNumber,applyPreset,sanitize,syncConfig,updateSetting,fromProfile,clamp,Input,blank,mapPlay,advanceInput} from './controls.js';
import {actions,pads,labelKey,layoutFor,legacyCandidate,repairBank,aimProfile,sameAim,restoreAim,syncDecision,completeProfile,aimSnapshot,lookTitle,lookStick,turnRate,launchTime,stopTiming} from './controls.js';
import {Drill,stopGroups,stopCount,stopOutlier,stopReadout,drills,weapons,ranges,lengths,paceAt,benchProfile,benchReadout,benchDistances,benchSpeeds,turnReport,turnHz,turnSpan,traverseAt} from './simulation.js';
import {Arena} from './arena.js';
import {courses,sets,labNames,labStart,attemptLimit,practiceRun,routeKey,newRoute,advanceLevel,nextCourse,validAttempt,sessionResult,courseFeedback} from './mastery.js';
import {cutoff,gainText} from './contact.js';
import {Playback,cloneSegment,segmentStats} from './debrief.js';
import {Sound,Hud,clock} from './hud.js';
import {levels,caps,key,button,configPage,display,sections,meter,visibleSettings,syncRow,valueStep,tabOrder,numericFactor,timing,mapping,fmt,blocked,describe,shownValue,pickFile} from './settings.js';
import {matchResolution,groups,resolution,ratios,compatible,allowed,zoomRatio,fov43,rawFov,opticScalar,scopeIndex} from './sights.js';
import {weaponFor,loadPath,tunedPaths} from './armory.js';
import {Locker,stepped,keep,carry,steady,signature} from './loadout.js';
import {Workshop} from './workshop.js';
import {CrossingTest} from './proof.js';
import {clipView,ClipReview} from './calibration.js';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const ui=$('#ui'),bridge=window.chrome?.webview,send=s=>bridge?.postMessage(s);
function read(k,d){
 try{return JSON.parse(localStorage.getItem('pr1.'+k))??d}catch{return d}
}
let toastTimer;
function toast(s,ms=2350){
 const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),ms);
}
function save(k,v){
 try{localStorage.setItem('pr1.'+k,JSON.stringify(v));return true}
 catch{toast('本地存储空间不足。当前设置仅在本次运行期间有效。');return false}
}
const incoming=read('config',{}),config=sanitize(incoming),sound=new Sound(read('trainingAudio',false)!==true),input=new Input(),hud=new Hud($('#hud'));
sound.configure(config);
if(read('personalFiles',false))sound.loadLocal().catch(()=>toast('本机原声暂不可用。'));
let locker=new Locker(config,read('equipment',null)),workshop;
let aimRule=read('aimRule',null)||{},survey=null;
const personal=read('paths',null);
if(personal&&typeof personal==='object')for(const [k,path] of Object.entries(personal))loadPath(k,path);
const list=read('history',[]);
const valid=h=>h&&[h.ts,h.gun,h.tier,h.score,h.duration,h.secs,h.follow,h.accuracy,h.drill,h.seed,h.shots,h.hits,h.streak,h.damage,h.kills,h.heads,h.delay,h.move].every(Number.isFinite)&&drills[h.drill]&&weapons[h.gun]&&levels[h.tier]&&Array.isArray(h.chart)&&h.chart.every(Number.isFinite);
let history=(Array.isArray(list)?list:[]).filter(valid).slice(0,120);
const stash=read('slots',[]),slots=[0,1,2].map(i=>stash?.[i]?sanitize(stash[i]):null);
let view='home',game,arena,resting=false,tab=0,line=0,nav=0,modal=null,runSettings=false,preview=null,center=null,turn=null,seed=0;
let fps=0,frameInfo=0,displayHz=60,archivedView=false,listOrigin='home',stored=false,sampling=[],frames=0,dynamic=1,resize=true,background=-800,now=0,prevNow=0,count=0,again=0,summary=null,wasPad=false;
let p=blank(),held=new Set(),pressed=new Set(),mx=0,my=0,savedAt=0,lastAxis=0,nextAxis=0,axisStart=0,pausedMessage='',listIndex=0;
let wizard=null,film=null,reviewCache=null;
const active=()=>view==='run'||view==='count',slot=p=>p.source+'_'+p.slot+(p.padKey?'_'+p.padKey:'');
function device(){
 const el=$('#deviceStatus');
 el.classList.toggle('ok',!!p.source);
 el.innerHTML=`<i></i>${p.source?(p.source==='XInput'?'XInput · '+(p.slot+1)+' 号手柄':p.padKey?'USB · 扩展布局':'标准手柄已连接'):'等待手柄 · 键鼠可用'}`;
}
// Interactive calibration is local to one controller. Nothing touches a
// saved centre, a second stick or a personal preset until the user applies.
let sweep=null;
const hwNames=['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'];
function controllerCopy(to){
 for(const k of hwNames)to[k]=config[k];
 to[gateKey]=config[gateKey];
}
function saveDevice(center,profile){
 const d=Object.fromEntries(hwNames.map(k=>[k,center[k]]));
 const valid=gateProfile(profile,d);
 if(!save('offset.'+slot(p),valid?{...d,travel:valid}:d))return false;
 Object.assign(config,d);config[gateKey]=valid;
 return true;
}
let monitor=null;
function probeStart(right=config.stick!==1){
 if(!p.source){toast('请先连接手柄。');return}
 const title=right?'右杆':'左杆',other=right?'左杆':'右杆';
 const probe=new ReturnProbe(config,right);
 const prior=monitor?.slot===slot(p)&&monitor.probe.right===right?
  monitor.probe.phase==='done'?monitor.probe.turns.map(v=>v.peak):monitor.prior:null;
 $('#toast').classList.remove('show');
 const sectors=returnDirections.map((dir,i)=>`<g class="probeArc" transform="rotate(${[0,180,-90,90][i]} 110 110)"><path d="M181.5 54.5A91 91 0 0 1 181.5 165.5"/><path class="probeArrow" d="M154 110H180M169 100L180 110L169 120"/></g>`).join('');
 const detail=`<div class="probeBench">
  <div class="probeMeter">
   <svg viewBox="0 0 220 220" aria-label="松杆检测方向与摇杆位置">
    <circle cx="110" cy="110" r="90" fill="#0b1c25" stroke="#395564"/>
    <circle cx="110" cy="110" r="63" fill="none" stroke="#52717b" stroke-dasharray="3 5"/>
    <path d="M20 110H200M110 20V200" stroke="#35525d"/>${sectors}
    <circle cx="110" cy="110" r="10" fill="none" stroke="#6d999d"/>
    <circle id="probeDot" cx="110" cy="110" r="5" fill="#fff2d2"/>
   </svg>
   <div class="probeBadge">${p.source==='XInput'?'XINPUT':'USB'}　/　${p.slot+1} 号手柄</div>
  </div><div class="probeText">
   <strong id="probeCue">平放手柄，松开${title}</strong>
   <div class="gateProgress"><i id="probeFill"></i></div>
   <div class="probeNumbers"><div>中心偏差<b id="probeOffset">—</b></div><div>静置抖动<b id="probeNoise">—</b></div></div>
   <div class="probeNumbers probePeaks">${returnDirections.map((dir,i)=>'<div>'+dir+'推<b>—</b>'+(prior?'<small>上次 '+(prior[i]*100).toFixed(1)+'%</small>':'')+'</div>').join('')}</div>
   <div id="probePrompt">先静置 2 秒，再按箭头依次推杆。</div>
  </div>
 </div>
 <div class="stopNote">中心偏差已扣除本机校准值。抖动取静置时的均方根。四向读数为回到中心附近后 100 毫秒内测到的反向峰值，受松手方式和采样间隔影响。</div>`;
 dialog(title+'回中检测','只测量，不改中心、死区和灵敏度。推杆超过虚线，等提示后直接松手。',[
  ['probeSwap','测'+other,'X'],['probeRetry','重测','Y'],['back','返回','B']
 ],detail,'settings',2);
 $('.modal').classList.add('probePanel');
 monitor={probe,prior,slot:slot(p),last:-1,phase:'',direction:-1};
 send('fast');paintProbe();
}
function probeTick(){
 const m=monitor;
 if(!p.source||slot(p)!==m.slot){settings();toast('手柄连接已变化，本次检测已取消。');return}
 const d=m.probe;
 if(d.phase==='done')return;
 d.feed(p,input.batch,now,p.source==='XInput'&&input.lost);
 if(m.phase!==d.phase||m.direction!==d.turns.length||now-m.last>=30)paintProbe();
 if(d.phase==='done')send('idle');
}
function paintProbe(){
 const m=monitor,d=m.probe,n=d.turns.length;
 const finished=d.phase==='done',still=d.phase==='still',dir=returnDirections[n];
 const percent=(v,k=1)=>(v*100).toFixed(k)+'%';
 const cue=finished?'四个方向已测完':still?'静置　'+Math.max(0,2-d.span).toFixed(1)+' 秒':d.phase==='held'?'松开摇杆':d.phase==='tail'?'保持松开':'向'+dir+'推杆　'+(n+1)+' / 4';
 const prompt=finished?'本组最大采样间隔 '+(1000*Math.max(...d.turns.map(r=>r.gap))).toFixed(1)+' ms。按 Y 再测，比较同一方向的两次读数。':
  d.interrupted?(still?'请松开摇杆，重新连续静置 2 秒。':'方向或采样间隔异常，重新测当前方向。'):
  still?'保持静止，静置结束后再推杆。':d.phase==='ready'?'沿箭头推到虚线外，短暂停住。':'让摇杆自行回中，不要往回推。';
 const put=(id,v)=>{const el=$(id);if(el.textContent!==v)el.textContent=v};
 put('#probeCue',cue);put('#probePrompt',prompt);
 $('#probeFill').style.width=(still?d.span*.5:n/4)*100+'%';
 const dot=$('#probeDot'),r=90/Math.max(1,Math.hypot(d.x,d.y));
 dot.setAttribute('cx',110+d.x*r);dot.setAttribute('cy',110-d.y*r);
 if(m.phase!==d.phase||m.direction!==n){
  if(!still){put('#probeOffset',percent(d.offset,2));put('#probeNoise',percent(d.noise,2))}
  all('.probeArc').forEach((arc,i)=>{
   arc.classList.toggle('lit',!still&&i===n);arc.classList.toggle('hit',i<n);
  });
  all('.probePeaks b').forEach((b,i)=>{if(i<n)b.textContent=percent(d.turns[i].peak)});
 }
 m.last=now;m.phase=d.phase;m.direction=n;
}


function gateName(){return sweep?.right?'right':'left'}
function gateStart(right=true){
 if(!p.source){toast('请先连接手柄。');return}
 const current=config[gateKey]?.[right?'right':'left'];
 const stick=right?'右杆':'左杆',other=right?'左杆':'右杆';
 const probe=new GateSweep(config,right);
 dialog(stick+'行程检测','推到外沿，贴着边缘慢转两圈。橙色代表已经过一次，青色代表两次读数一致。',[
  ['gateKeep','应用校正','A',true],['gateOther','测'+other,'X'],['gateRetry','重测','Y'],['back','返回','B'],
  ...(current?[['gateErase','清除'+stick+'行程']]:[])
 ],`<div class="gateBox">
  <canvas width="500" height="500" id="gatePlot" aria-label="十六方向的外圈行程"></canvas>
  <div class="gateInfo"><div class="gateBadge">${p.source==='XInput'?'XINPUT':'USB'}　/　${p.slot+1} 号手柄</div>
  <strong id="gateTotal">0 / 16</strong><div class="gateProgress"><i></i></div>
  <div class="gateRead"><span>当前行程</span><b id="gateNow">—</b></div>
  <div class="gateRead"><span>最短方向</span><b id="gateShort">—</b></div>
  <div class="gateRead"><span>外圈校正</span><b id="gateSaved">${current?'已应用':'未应用'}</b></div>
  <p id="gateMessage" role="status"></p></div></div>
  <div class="gateHint">保留内半圈的响应，中心与死区不变。只有满杆无法加速时才需要校正。</div>`,'settings');
 $('.modal').classList.add('gatePanel');
 sweep={probe,right,device:slot(p),last:-999,canvas:$('#gatePlot').getContext('2d'),started:now};
 paintGate();
}
const directionNames=['右','右偏上','右上','上偏右','上','上偏左','左上','左偏上','左','左偏下','左下','下偏左','下','下偏右','右下','右偏下'];
function paintGate(){
 const {probe:g,canvas:ctx}=sweep;
 const {x,y,r}=g.tip,span=2*Math.PI/sectors;
 const arc=(radius,start,end,color,width)=>{
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.arc(0,0,radius,start,end);ctx.stroke();
 };
 ctx.setTransform(1,0,0,1,250,250);ctx.clearRect(-250,-250,500,500);
 const hot='#ff8158',green='#7af3d7',soft='#7794a6';
 ctx.lineCap='round';ctx.strokeStyle='#46606a';ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(-193,0);ctx.lineTo(193,0);ctx.moveTo(0,-193);ctx.lineTo(0,193);ctx.stroke();
 for(const sn of [.25,.50,.75,1])arc(sn*193,0,2*Math.PI,sn===1?soft:'#344c56',2);
 let min=2,id=-1;
 for(let i=0;i<sectors;i++){
  const a=-i*span,best=Math.max(g.best[i],g.other[i]);
  const color=g.finished(i)?green:g.seen[i]?hot:'#344c56';
  arc(210,a-span*.42,a+span*.42,color,13);
  if(!best)continue;
  if(best<min){min=best;id=i}
  arc(best*193,a-span*.424,a+span*.424,color,4);
 }
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#c7d9dd';ctx.font='21px "Microsoft YaHei UI"';
 for(let i=0;i<16;i+=4)ctx.fillText(directionNames[i],Math.cos(-i*span)*235,Math.sin(-i*span)*235);
 const scale=193/Math.max(1,r),px=x*scale,py=-y*scale;
 ctx.strokeStyle=hot;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(px,py);ctx.stroke();
 ctx.beginPath();ctx.fillStyle='#fff4eb';ctx.arc(px,py,9,0,Math.PI*2);ctx.fill();
 $('#gateTotal').textContent=g.count+' / '+sectors;
 $('.gateProgress i').style.width=100*g.visits/(2*sectors)+'%';
 const percent=v=>(v*100).toFixed(1)+'%';
 $('#gateNow').textContent=percent(r);
 $('#gateShort').textContent=id<0?'—':directionNames[id]+'　'+percent(min);
 const ready=g.locked&&r<.30;
 const b=$('[data-cmd=gateKeep]');
 b.disabled=!ready;
 const hint=g.locked?(ready?(min>=.98?'外圈已接近满行程，可以直接返回。':'已测完。确认两圈都贴着外沿后再应用。'):'已测完，请松开摇杆。'):
  g.visits>=sectors*2?'橙色方向的两次读数不一致，请贴紧外沿再转一圈。':
  now-sweep.started>14000?'请放慢转动速度。低于 78% 的方向不自动放大。':
  g.visits>=sectors?'保持贴边，再转一圈。':'沿外圈连续转动，点亮所有方向。';
 const msg=$('#gateMessage');
 if(msg.textContent!==hint)msg.textContent=hint;
 if(ready&&!sweep.ready){focus(0);sweep.ready=true}
 if(!ready)sweep.ready=false;
}
function gateTick(){
 const task=sweep;
 if(!p.source||slot(p)!==task.device){settings();toast('手柄已切换，未保存本次检测。');return}
 const probe=task.probe;
 for(const sample of input.batch)probe.sample(sample);
 probe.sample(p);
 if(now-task.last<30)return;
 task.last=now;paintGate();
}
function gateAction(cmd){
 if(!sweep||sweep.device!==slot(p)||!p.source)return;
 if(cmd==='gateOther'||cmd==='gateRetry'){gateStart(cmd==='gateOther'?!sweep.right:sweep.right);return}
 const name=gateName(),state={...config[gateKey]};
 if(cmd==='gateKeep'){
  const value=sweep.probe.result();
  if(!value||sweep.probe.tip.r>=.30||!sweep.ready)return;
  state[name]=value;
 }else if(cmd==='gateErase')delete state[name];
 else return;
 const ok=saveDevice(config,state);
 if(ok){settings();toast(cmd==='gateKeep'?'已应用本杆行程。可在空场试转中核对。':'已清除本杆行程，中心校准保留。')}
}
function offsets(clear=false){
 const original=read('offset.'+slot(p),{})||{};
 const d=clear?{}:original;
 for(const k of ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'])config[k]=Number.isFinite(d[k])?clamp(d[k],-150,150):0;
 config[gateKey]=gateProfile(original.travel,config);
 if(clear&&p.source)saveDevice(config,config[gateKey]);
}
function commit(){
 savedAt=0;
 const value={...config};
 for(const k of ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'])delete value[k];
 save('config',value);save('equipment',locker.snapshot());
}
function changed(k){
 if(!config.record&&(k==='record'||k==='all')){workshop?.book.clear();if(game)game.onLaunch=null}
 sound.configure(config);
 if(['quality','dynamic','fps','all','aspect','res','fit','body','outfit'].includes(k)){resize=true;dynamic=1}
 if(k==='device'||k==='all')send('slot'+(config.device===5?0:config.device));
 if(k==='all')offsets();
 savedAt=performance.now()+150;
}
const num=n=>String(n).padStart(2,'0');
const icons=[
 'M3 8h18m-4-4 4 4-4 4M21 16H3m4 4-4-4 4-4',
 'M3 12h6m6 0h6M12 3v6m0 6v6M6 6a8.5 8.5 0 1 0 12 0',
 'M3 20h18M8 15l4-4 4 4M12 11V3m-4 4 4-4 4 4',
 'M5 4a3 3 0 1 0 .01 6A3 3 0 0 0 5 4M19 14a3 3 0 1 0 .01 6A3 3 0 0 0 19 14M11 7h9l-3-3m-4 13H4l3 3',
 'M2 8h9m-6 4h6m-9 4h9m2-12 8 8-8 8m0-12 4 4-4 4',
 'M5 8V4h4m6 0h4v4m0 8v4h-4m-6 0H5v-4m7-8a4 4 0 1 0 .01 8A4 4 0 0 0 12 8'
];
const quick=[
 ['weapon','武器','M3 13V8h13l2-2h3v4h-5l-2 3H9l-1 5H4l1-5zm8-3h2'],
 ['optic','瞄具','M3 12h6m6 0h6M12 3v6m0 6v6M12 5a7 7 0 1 1-.01 14A7 7 0 0 1 12 5'],
 ['level','难度','M4 20v-4h3v4zm6 0V9h3v11zm6 0V4h3v16z'],
 ['duration','时长','M12 6a7.5 7.5 0 1 0 .01 15A7.5 7.5 0 0 0 12 6M12 10v4l3 1M10 3h4m4 4 2-2']
];
const ic=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const preset=lookTitle;
function vent(){
 held.clear();pressed.clear();mx=my=0;
 if(!active()&&document.pointerLockElement)document.exitPointerLock();
}
let station=null;
function rangePage(){
 if(view!=='home')return;
 screen('range','<section class="rDesk" aria-label="Apex 靶场"></section>');
 station=new RangeDesk({root:$('.rDesk'),preset:preset(config),save,read,toast,leave:()=>home(),
  request:target=>{
   if(bridge){commit();send(target==='steam'?'rangeSteam':'rangeEA')}
   else station?.launched(false);
  },finish:()=>{commit();send('close')}});
 station.mount();
}
function screen(name,body='',index=0){
 if(monitor){monitor=null;send('idle')}
 sweep=null;
 if(station){station.close();station=null}
 if(film){film.close();film=null}
 if(view==='settings'&&document.querySelector('.controlDesk[data-screen="9"]'))sound.leaveMonitor();
 resetPoint();const old=active();view=name;document.body.dataset.view=name;
 ui.innerHTML=body;nav=index;
 if(!active()){stopRumble();vent();if(name!=='pause'&&name!=='recap')hud.clear()}
 if(active()!==old){
  sound.quiet(true);
  send(active()?'fast':'idle');resize=true;dynamic=1;frameInfo=performance.now();frames=0;pulseAt=0;fps=0;
 }
 background=-800;nextAxis=performance.now()+235;
 if(name!=='settings')focus(index);
}
function focus(n,snap=false){
 const els=all('#ui [data-nav], .modal .stacked button, .results button');
 if(!els.length)return;
 nav=(n+els.length)%els.length;
 for(const [i,b] of els.entries())b.classList.toggle('navFocus',i===nav);
 if(snap)els[nav]?.scrollIntoView({block:'nearest'});
}
function home(f=0){
 parents.length=0;scopeLayer=-1;
 reviewCache=null;lastRound=null;lap=[];
 runSettings=false;game=null;center=null;turn=null;modal=null;again=0;
 const c=config,d=drills[c.drill],best=history.filter(h=>h.drill===c.drill&&h.duration===lengths[c.duration]&&h.gun===c.weapon&&h.tier===c.level&&h.secs>=h.duration&&h.kind===signature(c)).reduce((n,h)=>Math.max(n,h.score),0);
 const homeBtn=(...args)=>button(...args).replace('<button','<button data-nav');
 screen('home',`<section class="home">
 <div class="titleblock"><div class="eyebrow">${num(c.drill+1)} &nbsp;/&nbsp; ${d[1]}</div><h1>${d[0]}</h1><p>${d[2]}</p></div>
 <div class="modecard"><div class="row"><div class="mini">起始靶距 <b>${ranges[c.distance]||d[3]} m</b></div><span class="spacer"></span><div class="mini">同配置最佳 <b>${best||'—'}</b></div></div>
 <div class="choices">${quick.map(([k,s,path])=>`<button data-choice="${k}" data-cmd="${k==='weapon'?'armory':'next:'+k}" class="choice">${ic(path)}<span><em>${s}</em><b>${k==='weapon'?weaponFor(c).label:display(k,c[k],c)}</b></span></button>`).join('')}</div></div>
 <div class="cta">${homeBtn('start','离线训练','A',true)}${homeBtn('settings','手感调校','Y')}</div>
 <div class="direct"><button class="schoolLink" data-cmd="school">${key('RS')}猎杀专项</button><button data-cmd="armory">${key('LS')}武器库</button><button data-cmd="video">视频设置</button><button id="aimHome" data-cmd="import" title="同步手感 · F4">同步手感</button></div>
 <aside class="sceneTag"><span class="caps">INPUT PROFILE</span><b>${preset(c)}</b>死角 ${c.dead}%　·　腰射 ${fov43(c)}°</aside>
 <div class="modes">${drills.map(([s],i)=>`<button class="tile ${i===c.drill?'chosen':''}" aria-pressed="${i===c.drill}" data-cmd="drill:${i}"><span class="row">${ic(icons[i])}<span class="serial">${num(i+1)}</span></span><b>${s}</b></button>`).join('')}</div>
 <div class="hintbar"><span>${key('LB')+key('RB')}切换项目</span><span>${key('↑ ↓')+key('← →')}调整配置</span><button data-cmd="history">${key('X',true)}训练记录</button><button data-cmd="help">${key('查看')}按键说明</button><span class="spacer"></span><span>本地训练　/　v2.13.0</span></div>
 </section>`,f);
 updateAimBadge();choose(f);
}
function choose(n){
 nav=(n+5)%5;
 all('#ui .choice,#ui .cta button').forEach(b=>b.classList.remove('navFocus'));
 (nav?all('#ui .choice')[nav-1]:$('.cta .mainbtn'))?.classList.add('navFocus');
}
function moveChoice(k,n){
 if(!Object.hasOwn(bounds,k))return;
 const lock=blocked(k,config);
 if(lock){toast(lock);return}
 const current=k.startsWith('bind_')?{...config,[k]:pads.findIndex(s=>B[s]===layoutFor(config)[k.slice(5)])}:config;
 set(k,stepped(current,k,n,bounds[k]));if(view==='home')home(nav);
}
function set(k,v){
 if(!Object.hasOwn(bounds,k)||!Number.isFinite(v))return;
 const lock=blocked(k,config);
 if(lock){toast(lock);return}
 locker.pick(config,k,settingNumber(k,v));
 if(k==='drill')locker.follow(config,drills[config.drill][4]);
 if(k==='vibrate'&&config.vibrate>0)rumble(1,true);
 changed(k);
 if(view==='settings'&&k==='wideSettings'){
  const top=$('.tabs').scrollTop;
  settings();$('.tabs').scrollTop=top;
  $('.tabs .active')?.scrollIntoView({block:'nearest'});
 }else if(view==='settings')updateRows();
}
let scopeLayer=-1,rowsNow=[],parents=[],point=null;
function hint(){
 const el=$('#notice'),item=rowsNow[line];
 if(!el||!item)return;
 const [k,name]=item;
 $('#fieldName').textContent=name.replace(/…$/,'');
 const msg=describe(config,k)||sections[tab][1];
 el.textContent=msg;
}
function selectRow(index,snap=true){
 const rows=all('#ui [data-row]');
 if(!rows.length)return;
 line=tab===3&&!config.alc?0:(index+rows.length)%rows.length;
 rows.forEach((b,i)=>{b.classList.toggle('active',i===line);b.classList.toggle('navFocus',i===line)});
 hint();if(snap)rows[line].scrollIntoView({block:'nearest'});
}
function resetPoint(){
 if(!point)return;
 const v=$('#padPointer');if(v)v.hidden=true;
 point.hot?.classList.remove('pointerHot');
 point=null;
}
function cursorStep(dt,btn){
 if(view!=='settings'||!p.source||!$('#padPointer')){resetPoint();return false}
 const x=p.rx,y=p.ry,m=Math.hypot(x,y);
 if(m<=.22&&!point)return false;
 if(m>.22){
  const px=innerHeight*.94*clamp((m-.22)/.78,0,1)**1.44*config.pointerSpeed*.02*Math.min(dt,.05);
  if(!point){
    const rect=$('.tabs .active')?.getBoundingClientRect();
    point=rect?{x:rect.left+rect.width*.69,y:rect.top+rect.height*.5}:{x:innerWidth*.5,y:innerHeight*.5};
   }
  point.x=clamp(point.x+px*x/m,1,innerWidth-2);point.y=clamp(point.y-px*y/m,1,innerHeight-2);
  const v=$('#padPointer');v.hidden=false;v.style.left=point.x+'px';v.style.top=point.y+'px';
  const area=$('.tabs'),rect=area.getBoundingClientRect();
  if(point.x>rect.left&&point.x<rect.right){
   if(point.y>=rect.bottom-10&&y<-.4)area.scrollTop+=px*.7;
   else if(point.y<=rect.top+10&&y>.4)area.scrollTop-=px*.7;
  }
 }
 const target=document.elementFromPoint(point.x,point.y);
 const row=target?.closest('[data-row]'),button=target?.closest('button'),slider=target?.closest('[data-slider]');
 if(row&&line!==+row.dataset.row)selectRow(+row.dataset.row,false);
 const hot=button??slider?.parentElement;
 if(hot!==point.hot){point.hot?.classList.remove('pointerHot');hot?.classList.add('pointerHot');point.hot=hot}
 if(slider&&!slider.disabled&&(btn&B.a||p.buttons&B.a)){
  const a=slider.getBoundingClientRect(),k=slider.dataset.slider,[min,max]=bounds[k];
  const step=valueStep(k);
  const v=clamp(Math.round((point.x-a.left)/a.width*(max-min)/step)*step+min,min,max);
  if(config[k]!==v)set(k,v);
  return true;
 }
 if(btn&B.a){
  if(button?.dataset.cmd&&!button.disabled){sound.open();command(button.dataset.cmd)}
  else if(row?.dataset.setting&&fmtCycle(row.dataset.setting))moveChoice(row.dataset.setting,1);
  return true;
 }
 return false;
}
function levelEdit(k){
 if(!Object.hasOwn(bounds,k)||blocked(k,config))return;
 const factor=numericFactor(k),[a,b]=bounds[k],title=rowsNow.find(([name])=>name===k)?.[1]||'设置数值';
 const n=+(config[k]/factor).toFixed(4);
 dialog(title,'输入 '+a/factor+' 到 '+b/factor+' 之间的数值。',[['setnumber:'+k,'应用','A',true],['back','取消','B']],
 `<div class="inline" id="directValue"><button data-cmd="delta:down" aria-label="减少">−</button><input type="number" data-bind="${k}" min="${a/factor}" max="${b/factor}" step="${factor===100?.001:1/factor}" value="${n}" aria-label="${title}"><button data-cmd="delta:up" aria-label="增加">＋</button></div>`,'settings');
 const box=$('#directValue input');box.focus();box.select();
}
function inputStep(dir,boost=false){
 const input=$('#directValue input');if(!input)return;
 const k=input.dataset.bind,f=numericFactor(k);
 const digits=f===100?10:1;
 input.value=+(clamp((Math.round(+input.value*f*digits)+dir*(boost?10:1))/digits,...bounds[k])/f).toFixed(4);
}
function putNumber(k){
 const input=$('#directValue input');if(!input||input.dataset.bind!==k)return;
 const f=numericFactor(k),z=+input.value*f,digits=f===100?10:1;
 if(!input.value||!Number.isFinite(z)||z<bounds[k][0]||z>bounds[k][1]||Math.abs(z*digits-Math.round(z*digits))>1e-6){toast('数值超出范围或小数位过多。');return}
 set(k,settingNumber(k,z));settings();
}


const directions=['瞄准','开火','跳跃','蹲下 / 滑铲','换弹','换枪','冲刺 / 开镜切倍率','近战攻击','切换射击模式'];
function setupWizard(){
 if(!p.source){toast('未检测到手柄。连接后可录入按键，或在列表中单独设置。');return}
 wizard={device:slot(p),buttons:[],released:false};wizardStep();
}
function wizardStep(){
 const n=wizard.buttons.length;
 if(n===actions.length){
  dialog('确认按键方案','仅应用于脉场。可在「按键布局」恢复预设。',[['bindsave','应用自定义布局','A',true],['bindredo','重新录入','X'],['back','取消','B']],
   '<div class="binds">'+directions.map((s,i)=>'<div class="split"><span>'+s+'</span><b>'+labelKey(B[pads[wizard.buttons[i]]])+'</b></div>').join('')+'</div>','settings');
  return;
 }
 screen('binding',`<section class="sheet modal keyWizard"><div class="eyebrow">手柄按键　/　${n+1} · ${actions.length}</div>
 <h2>按下「${directions[n]}」对应的键</h2>
 <p class="sub">逐个按下并松开按键。支持十字键、扳机、肩键和摇杆按键。按菜单键或查看键取消。</p>
 <div class="keySteps">${directions.map((s,i)=>`<div class="${i===n?'next':i<n?'done':''}"><small>${s}</small><b>${i<n?labelKey(B[pads[wizard.buttons[i]]]):i===n?'等待按键':'—'}</b></div>`).join('')}</div>
 <div class="row">${n?button('bindundo','退回上一步'):''}${button('back','取消','查看')}</div></section>`);
}
function readBind(){
 if(!wizard)return;
 if(!p.source||slot(p)!==wizard.device){settings();toast('手柄已切换，未修改原方案。');return}
 if(p.edge&(B.start|B.back)){back();return}
 if(!p.buttons&&!p.edge){wizard.released=true;return}
 if(!wizard.released||!p.edge)return;
 wizard.released=false;
 const down=pads.map((s,i)=>p.edge&B[s]?i:-1).filter(i=>i!==-1);
 if(down.length!==1){toast('仅支持单键录入，请松开后重试。');return}
 const i=wizard.buttons.indexOf(down[0]);
 if(i!==-1){toast('该键已分配给'+directions[i]+'，请选择其他按键。');return}
 wizard.buttons.push(down[0]);wizardStep();
}
function settings(t=tab,n=line,bank=t===4?scopeLayer:-1){
 wizard=null;modal=null;center=null;turn=null;
 tab=(t+sections.length)%sections.length;
 scopeLayer=tab===4?bank:-1;
 rowsNow=visibleSettings(tab,scopeLayer);
 screen('settings',configPage(config,tab,runSettings,scopeLayer));
 selectRow(n,n>0);meter(config,p,input.step,sound);
 $('.rail .on')?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function moveTo(t,n=0,bank=-1){
 parents.length=0;
 settings(t,n,bank);
}
function updateRows(){
 for(const row of all('#ui [data-setting]')){
  const k=row.dataset.setting;
  syncRow(row,k,shownValue(k,config),config);
 }
 const root=$('.controlDesk');
 if(root)root.dataset.closed=String(tab===3&&!config.alc);
 if(tab===3&&!config.alc)selectRow(0);
 hint();
 // Reflect the selected settings in the reference panel even between render ticks.
 // The live input graph still runs on the normal display cadence.
 if(tab===5&&!config.wideSettings){meter(config,p,input.step,sound);meterAt=now}
}
function dialog(title,desc,items,detail='',back='home',idx=0){
 modal={back};
 screen('dialog',`<section class="sheet modal"><div class="eyebrow">PULSE RANGE</div><h2>${title}</h2>
  ${desc?`<p class="sub">${desc}</p>`:''}${detail}<div class="stacked">${items.map(v=>button(...v)).join('')}</div></section>`,idx);
}
function help(){
 dialog('按键说明','首页按右杆或 T 进入猎杀专项。专项页按 X 进入绕靶对照，按查看键或 H 查看成绩。冲刺时蹲下可滑铲，滑铲中起跳可滑跳。',[['back','关闭','B',true]],
 `<div class="binds">${mapping(config).map(([s,k,m])=>`<div class="split"><span>${s}</span><b>${k}　/　${m}</b></div>`).join('')}</div>`,view);
}
function compareAim(c,d,partial){
 const row=(label,fn)=>{
  const a=fn(c),b=fn(d);
  return `<tr class="${a!==b?'diff':''}"><th>${label}</th><td>${a}</td><td>${b}</td></tr>`;
 };
 const val=k=>x=>display(k,x[k],x);
 const fovOnly=syncConfig({...c,fovType:d.fovType,fov:d.fov,fovFine:d.fovFine});
 const explain=rawFov(d)!==rawFov(c)?
  row('只换视野 · 当前瞄具',x=>steady(x===d?fovOnly:c,true).toFixed(2)+' °/s'):'';
 const opticRows=groups.map((name,i)=>row(name,x=>{
  const base=x.alc?'ALC':(x.standardOptic?x['s'+i]:x.zoom)+' 档';
  return base+(x.useOptic?' × '+(x['o'+i]/100).toFixed(3):'');
 })).join('');
 const detail=c.alc||d.alc?['','a'].map((p,i)=>row(i?'ADS 水平 / 垂直':'腰射水平 / 垂直',x=>x[p+'yaw']+' / '+x[p+'pitch']+' °/s')+
 row(i?'ADS 额外转速':'腰射额外转速',x=>x[p+'extra']+' / '+x[p+'extraY']+' °/s')+
 row(i?'ADS 延迟 / 加速':'腰射延迟 / 加速',x=>x[p+'delay']+' / '+x[p+'ramp']+' ms')).join(''):'';
 return `<div class="ratebox aimDiff" tabindex="0" aria-label="本机手感对照"><table><thead><tr><th>输入参数</th><th>当前脉场</th><th>${partial?'合并预览':'同步后'}</th></tr></thead>
 <tbody>${row('灵敏度',x=>x.alc?'高级视角 · 曲线 '+x.expo:lookTitle(x))}
 ${row('视野 / 移动死角',x=>x.dead+'% / '+x.moveDead+'%')}
 ${row('外部阈值 / 扳机',x=>x.outer+'% / '+x.trigger+'%')}
 ${row('腰射水平满杆',x=>steady(x,false).toFixed(2)+' °/s')}
 ${row('视角 · 设定 / 腰射',x=>+rawFov(x).toFixed(3)+'° / '+fov43(x)+'°')}
 ${explain}
 ${row(explain?'同步全部 · 当前瞄具':'当前瞄具水平满杆',x=>steady(x,true).toFixed(2)+' °/s')}
 ${row('普通 / 高级分镜',x=>(x.alc?'停用':fmt.standardOptic[x.standardOptic])+' / '+fmt.useOptic[x.useOptic])}
 ${opticRows}${detail}
 ${row('目标 / 近战补偿',x=>(x.targetComp?'开':'关')+' / '+(x.meleeComp?'开':'关'))}
 ${row('反向视角',x=>x.invert?'开':'关')}
 ${row('准星颜色',x=>x.accent===4?'#'+x.sightRGB.toString(16).padStart(6,'0').toUpperCase():val('accent')(x))}
 ${row('训练分辨率',x=>val('res')(x)+' · '+fmt.fit[x.fit])}
 </tbody></table></div>`;
}
function updateAimBadge(){
 const btn=$('#aimHome');
 if(!btn)return;
 const state=syncDecision(survey,config,aimRule);
 const label=state==='manual'?'保留了微调':state==='offer'||state==='sync'?'手感有变化':aimRule.follow&&state==='matched'?'已同步':'同步手感';
 btn.innerHTML=key('RT')+label;
 btn.classList.toggle('pending',state==='offer'||state==='sync'||state==='manual');
}
function surveyProfile(data){
 if(view!=='home'||active())return;
 survey=data;
 const state=syncDecision(data,config,aimRule);
 if(state==='sync'){
  const target=aimProfile(data,config);
  rememberAim(target,true);home(nav);
  toast('已按本机设置更新手感。按 RT 查看或撤销。',3600);
 }else updateAimBadge();
}
function rememberAim(next,follow){
 const undo=sameAim(config,next)?aimRule.undo:aimSnapshot(config);
 Object.assign(config,next);
 aimRule={follow,applied:aimSnapshot(config),undo:undo||null};
 save('aimRule',aimRule);changed('all');commit();
}
function previewProfile(data){
 if(view!=='settings')return;
 survey=data;preview=aimProfile(data,config);
 const state=syncDecision(data,config,aimRule);
 const undo=sameAim(aimRule.applied,config)&&restoreAim(config,aimRule.undo);
 if(!preview&&!undo&&!aimRule.follow){toast('未读取到手柄参数。可使用手感预设或空场试转。');return}
 const partial=state==='partial',current=state==='matched',items=[];
 if(preview&&!current)items.push(['apply','应用一次','A',true]);
 if(preview&&!partial&&(!aimRule.follow||!current))items.push(['follow',current?'启动时同步':aimRule.follow?'恢复同步':'应用并跟随',current?'A':'',current]);
 if(aimRule.follow)items.push(['unfollow','停止跟随']);
 if(undo)items.push(['undoAim','撤销同步']);
 items.push(['back','返回','B']);
 const title=!preview?'本机参数不可用':current?'手感已同步':state==='manual'?'检测到手动调整':'同步手感';
 const info=!preview?'保留当前参数。':partial?'部分设置缺失或未完成。只合并已读取的项目，暂不跟随。':
 state==='manual'?'启动同步已暂停。保留当前手感，或确认下方改动后恢复同步。':
 aimRule.follow?'已开启启动同步。手动改动后会暂停跟随。':'开启跟随后，仅在启动时读取一次。手动调整已同步的参数会暂停跟随。';
 dialog(title,info,items,(preview?compareAim(config,preview,partial):'')+
 `<p class="sub">保留键位、中心校准和单镜微调。仅写入脉场。${preview?'　LB / RB 翻页':''}</p>`,'settings');
 $('.modal').classList.add('aimDialog');
}

function customScreen(){
 const [w,h]=resolution(config);
 const values=[w||Math.round(innerWidth*devicePixelRatio),h||Math.round(innerHeight*devicePixelRatio)];
 dialog('自定义分辨率','仅调整训练画面。可在「视频」选择拉伸、保持比例或居中显示。',[['submitres','应用','A',true],['back','取消','B']],
  `<div class="binds" id="screenForm">${['宽度','高度'].map((s,i)=>`<div class="split"><span>${s}</span><span class="inline"><button data-cmd="resLess:${i}">−</button><input type="number" step="1" min="${i?360:480}" max="${i?4320:7680}" value="${values[i]}" aria-label="${s}"><button data-cmd="resMore:${i}">＋</button></span></div>`).join('')}<p class="sub">LB / RB 调宽度，← → 调高度，按住 RT 快调。<br>480 × 360 至 7680 × 4320，最多 1900 万像素。</p></div>`,'settings');
}
function changeScreen(i,n){
 const a=all('#screenForm input')[i];if(a)a.value=clamp(Math.round(+a.value+n),+a.min,+a.max);
}
function applyScreen(){
 const [w,h]=all('#screenForm input').map(el=>+el.value);
 if(!matchResolution(config,w,h)){toast('请输入有效整数，宽高比需在 0.65 至 5.4 之间。');return}
 changed('res');settings();toast(w+' × '+h+'　·　'+ratios[config.aspect]);
}
let motor=null,buzzTime=-1,buzzTip=0;
function stopRumble(){try{motor?.reset()?.catch(()=>{})}catch{}motor=null}
function rumble(weight,test=false){
 if(!config.vibrate||!p.source||document.hidden||resting||(!test&&now-buzzTime<65))return;
 try{
  const pads=Array.from(navigator.getGamepads()).filter(v=>v?.connected&&v.mapping==='standard');
  const dev=p.source==='USB'?pads.find(v=>v.index===p.slot):pads.length===1?pads[0]:null;
  const act=dev?.vibrationActuator;
  if(!act?.playEffect)throw Error('unavailable');
  const level=weight*config.vibrate/100;
  motor=act;buzzTime=now;
  act.playEffect('dual-rumble',{duration:test?86:46,weakMagnitude:level,strongMagnitude:level*.38}).catch(()=>{if(test)toast('当前设备不支持振动测试')});
 }catch{
  if(test&&now>=buzzTip){toast('无法启用振动。请仅连接一只支持振动的手柄后重试。');buzzTip=now+2000}
 }
}
function slotPicker(writing){
 const buttons=slots.map((s,i)=>[`${writing?'put':'get'}:${i}`,`方案 ${i+1}　${s?preset(s)+' · FOV '+s.fov:'空'}`]);
 dialog(writing?'保存手感方案':'切换手感方案','方案包含视角、按键、分镜和目标补偿参数。训练项目和显示设置保持不变。',[...buttons,['back','返回','B']],'','settings');
}
function startCenter(){
 if(!p.source){toast('请先连接手柄');return}
 center={device:slot(p),start:performance.now()+850,window:new CenterWindow()};
 dialog('摇杆中心校准','平放手柄并松开双杆。校准值按设备槽位保存，检测到明显移动时自动取消。',[['back','取消','B']],'<div class="centerRead">准备测量</div>','settings');
}
function sampleCenter(){
 const c=center;
 if(!c)return;
 if(!p.source||slot(p)!==c.device){settings();toast('手柄已断开，保留原校准');return}
 if(now<c.start)return;
 c.window.feed(p,input.batch,now,p.source==='XInput'&&input.lost);
 if(c.window.failure){settings();toast(c.window.failure==='gap'?'采样中断，请重新校准。':'摇杆偏移超过 15%。请松开双杆后重试。');return}
 const remain=Math.max(0,2000-now+c.start);
 $('.centerRead').textContent='采样中　'+(remain/1000).toFixed(1)+' 秒';
 if(remain)return;
 const offsets=c.window.result();
 if(!offsets){
  settings();toast('读数不足或摇杆有移动。请保持静止后重试。');return;
 }
 const data=Object.fromEntries(hwNames.map((key,i)=>[key,offsets[i]]));
 const old=!!config[gateKey];
 const applied=saveDevice(data,config[gateKey]);settings();
 if(applied)toast(old?'中心已校准。中心变化的摇杆需重测外圈。':'摇杆中心已校准。仍有漂移时可适当增大死区。',3200);
}
function audit(){
 const c=config,stick=x=>lookStick({rx:x,ry:0,lx:x,ly:0},{...c,[gateKey]:null,leftOffsetX:0,rightOffsetX:0,leftOffsetY:0,rightOffsetY:0});
 const inputs=[.25,.50,1].map(stick);
 const row=(label,d,ads,selected=false)=>{
  const speeds=inputs.map(st=>turnRate(d,st,+ads,9999).x);
  const full=speeds[2],t=full>0?(360/full).toFixed(2)+'s':'—';
  const fromRest=[90,180].map(a=>{
   const time=launchTime(d,ads,a);
   return '<td>'+(time===null?'—':time.toFixed(3))+'</td>';
  }).join('');
  const scalar=ads?+opticScalar(d).toFixed(3)+'×':'—';
  return `<tr class="${selected?'active':''}"><th>${label}</th><td>${scalar}</td>${speeds.map(x=>'<td>'+x.toFixed(1)+'</td>').join('')}${fromRest}<td>${t}</td></tr>`;
 };
 const glass=allowed(c).map(i=>row(optics[i],syncConfig({...c,optic:i}),true,i===c.optic)).join('');
 dialog('转速核对',lookTitle(c)+'　·　'+fmt.scopeMode[c.scopeMode]+'　·　'+weapons[c.weapon].name,
 [['back','返回','B',true],...(runSettings?[]:[['spin','空场试转']]),['ads','校准 '+optics[c.optic]]],
 `<div class="ratebox" tabindex="0" aria-label="预计转速表" id="turnTable"><table><thead><tr><th>瞄具</th><th>分镜</th><th>25%</th><th>50%</th><th>满杆</th><th>起转 90°</th><th>起转 180°</th><th>匀速圈</th></tr></thead><tbody>${row('腰射',c,false)}${glass}</tbody></table></div>
 <p class="sub">水平 °/s。起转含加速，用时按秒计。${optics[c.optic]} 画面放大 ${zoomRatio(c).toFixed(2)} 倍，单镜校正 ${c['trim'+c.optic]/10}%。${c.scopeMode===0?' 6×、10× 为估算。':''}</p><small class="pageHint">LB / RB 翻页</small>`,'settings');
 const box=$('.ratebox');
 if(box.scrollHeight>box.clientHeight){
  const tr=box.querySelector('tr.active');
  if(tr)box.scrollTop=Math.max(0,tr.offsetTop-box.offsetTop-(box.clientHeight-tr.clientHeight)*.5);
 }else $('.pageHint').hidden=true;
}
function timeTurn(ads){
 const turns=3,rate=steady(config,ads);
 if(rate<.001){toast('满杆转速为 0。请检查水平转速和额外转向速度。');return}
 turn={ads,turns,ms:clamp(Math.round(turns*360000/rate),100,120000)};
 dialog('整圈计时 · '+(ads?optics[config.optic]+' 开镜':'腰射'),'在游戏靶场选定远处地标。水平满杆，待转速稳定后计时，输入完整圈数和总用时。',[['accepttime','应用校准','A',true],['back','取消','B']],
 `<div class="binds" id="turnForm">${['整圈数','总用时（毫秒）'].map((s,i)=>`<div class="split" data-clock="${i}"><span>${s}</span><span class="inline"><button data-cmd="dec:${i}">−</button><input type="number" step="1" min="${i?100:1}" max="${i?120000:10}" value="${i?turn.ms:turn.turns}"><button data-cmd="inc:${i}">＋</button></span></div>`).join('')}<div id="newRate" class="sub"></div><p class="sub">LB / RB 选圈数，← → 调用时，按住 RT 快调。</p></div>`,'settings');
 calculate();
}
function calculate(i=-1,n=0){
 if(!turn)return;
 const a=all('#turnForm input');
 if(i>=0)a[i].value=clamp(Math.round(+a[i].value+n),+a[i].min,+a[i].max);
 turn.valid=a.every(el=>el.value!==''&&el.checkValidity()&&Number.isInteger(+el.value));
 const [turns,ms]=a.map(el=>+el.value);
 const out=timing(config,turn.ads,turns,ms);
 turn.factor=out.scale;turn.key=out.key;
 $('#newRate').textContent=!turn.valid?'整圈数 1 至 10，用时 100 至 120000 毫秒':`目标 ${out.rate.toFixed(1)} °/s　${turn.ads?'仅当前瞄具':'腰射'}校正 ${out.percent}%${out.capped?'（超出范围，已限幅）':''}`;
}
const oldNames=['岚 · 冲锋枪','逐日 · 步枪','燧石 · 霰弹枪','隼 · 单发手枪'];
function recordName(r){return r.version===2?weaponFor(config,r.gun,r.primaryAlt).label:(oldNames[r.gun]||'旧版')+'（1.0）'}
function recordPage(f=0){
 if(view==='settings'||view==='home')listOrigin=view;
 modal={back:listOrigin};
 listIndex=clamp(f,0,Math.max(0,history.length-1));
 const heading=['日期','项目 · 难度','时间','命中率','训练分'];
 screen('list',`<section class="sheet panel"><div class="sheethead split"><div class="row"><h2>训练记录</h2><span class="pill">最近 ${history.length} 次</span></div>${button('back','返回','B')}</div><div class="history">
 <div class="rline h">${heading.map(h=>'<span>'+h+'</span>').join('')}</div>
 ${history.length?history.map((r,i)=>{
 const t=new Date(r.ts),s=num(t.getMonth()+1)+'/'+num(t.getDate())+'　'+num(t.getHours())+':'+num(t.getMinutes());
 return `<button class="rline" data-cmd="review:${i}"><span>${s}</span><b>${drills[r.drill][0]} · ${levels[r.tier]}</b><span>${clock(r.secs)}</span><span>${r.accuracy}%</span><b>${r.score}　›</b></button>`;
 }).join(''):'<p class="coach">暂无训练记录。完成训练或在自由练习暂停菜单选择「结束并结算」。</p>'}
 </div><div class="foot"><span>${key('↑ ↓')}选择记录　${key('A',true)}查看详情</span><span class="spacer"></span>仅保存在此电脑，最多 120 次</div></section>`);
 listFocus(listIndex);
}
function listFocus(n){
 const els=all('.history button');
 if(!els.length)return;
 listIndex=(n+els.length)%els.length;
 els.forEach((el,i)=>el.classList.toggle('navFocus',listIndex===i));
 els[listIndex].scrollIntoView({block:'nearest'});
}
// The practice menu owns no player settings. Each run gets an isolated copy.
const localScores=read('control3',[]);
let results3=(Array.isArray(localScores)?localScores:[]).filter(validAttempt).slice(0,attemptLimit);
let course=0,tier=0,manualOnly=false,lap=[],labFrom='school',lastRound=null,levelPicked=false;
const marked=(...args)=>button(...args).replace('<button','<button data-nav');
const controlsKey=()=>signature(practiceRun(config,0).c);
const justMine=()=>{const key=controlsKey();return results3.filter(r=>r.group===key)};
const sameSide=()=>justMine().filter(r=>r.raw===(manualOnly||!config.targetComp));
function trainingRows(){
 const rows=sameSide(),fresh=thisLap().filter(r=>r&&!rows.includes(r));
 return [...fresh.sort((a,b)=>b.ts-a.ts),...rows];
}
const planned=()=>advanceLevel(trainingRows(),course);
const pad2=n=>String(n+1).padStart(2,'0');
const measureText=x=>x==null?'—':x+' ms';
function thisLap(){
 const key=controlsKey(),raw=manualOnly||!config.targetComp;
 return courses.map((_,i)=>lap.find(r=>r.id===i&&r.group===key&&r.raw===raw));
}
const isFull=()=>thisLap().every(Boolean);
const graphShapes=[
 'M8 78H50Q58 78 58 70V32Q58 20 67 20H114Q122 20 122 28V57Q122 65 130 65H170Q179 65 179 55V40Q179 31 188 31H238',
 'M8 86L44 28Q52 16 60 28L94 70Q101 78 109 68L136 27Q144 15 152 25L188 77Q201 92 213 72L238 31',
 'M8 62C52 -40 70 136 115 46S178 136 238 33',
 'M8 78L28 62L38 71L70 39L84 58L100 36L117 50L129 21L146 45L160 36L174 57L186 39L208 66L238 40',
 'M8 75L42 75L50 22L95 22L106 56L138 56L149 77L182 77L195 27H238',
 'M8 53H38L58 17H87L109 53H137L155 88H184L207 53H238'
];
function courseArt(id){
 const p=graphShapes[id];
 return `<svg class="courseArt" viewBox="0 0 246 104" aria-hidden="true"><path d="M8 22H238M8 51H238M8 80H238M43 12V92M124 12V92M205 12V92" stroke="#425359" stroke-dasharray="2 5" fill="none"/>
 <path d="${p}" stroke="#ff794d" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path d="${p}" stroke="#fff3cb" stroke-width="3" fill="none" class="laneDash" stroke-dasharray="15 420" stroke-linecap="round"/>
 <circle cx="238" cy="${[20,31,33,40,27,53][id]}" r="5" fill="#f6fffb"/></svg>`
}
function school(select=null,chosenLevel=null){
 if(runSettings){toast('结束当前训练后再进入专项。');return}
 game=null;again=0;modal=null;lastRound=null;reviewCache=null;
 const rows=trainingRows(),smart=nextCourse(rows);
 course=select==null?smart:clamp(select,0,courses.length-1);
 tier=chosenLevel==null?planned():clamp(chosenLevel,0,4);
 levelPicked=tier!==planned();
 const spec=courses[course],raw=manualOnly||!config.targetComp;
 const scores=rows.filter(r=>r.id===course&&r.level===tier),best=scores.reduce((a,r)=>Math.max(a,r.score),0);
 const complete=courses.filter((_,i)=>rows.some(r=>r.id===i)).length;
 const speed=(n)=>n<0?'整区':+n.toFixed(1)+'°/s';
 const current=raw?'无补偿':!config.zoneModel?'2.2 对照':config.alc?'ALC · 完整减速区':'标准 · 腰射 '+speed(cutoff(config))+' / 开镜 '+speed(cutoff(config,1));
 const blocks=courses.map((entry,i)=>{
  const row=rows.find(r=>r.id===i);
  return `<button class="courseTile" aria-pressed="${i===course}" data-cmd="lesson:${i}">
  <span class="cupNo">${pad2(i)}</span><span><b>${entry.name}</b><small>${entry.distance} 米　·　${entry.tag}</small></span>
  <b class="cupStat">${row?row.score+'<small>Lv. '+(row.level+1)+'</small>':i===smart?'建议':'—'}</b></button>`
 }).join('');
 screen('school',`<section class="sheet camp">
  <div class="cupHead"><div><span class="eyebrow">CONTROL　/　${complete} OF ${courses.length}</span><h2>猎杀专项</h2></div>
   <div class="cupMeta"><b>${preset(config)}　·　${current}</b><small>${weaponFor(config).label}　/　${optics[config.optic]}　·　6 × 45 秒</small></div></div>
  <div class="cupLayout"><div class="cupList">${blocks}</div>
   <div class="cupPane"><div class="cupBanner"><div><span class="eyebrow">${pad2(course)}　/　${spec.tag}</span><h2>${spec.name}</h2></div>${courseArt(course)}</div>
   <div class="cupData"><div><small>起始距离</small><b>${spec.distance} m</b></div><div><small>进阶目标</small><b>${spec.goal} 分</b></div><div><small>本档最佳</small><b>${scores.length?best:'—'}</b></div></div>
   <p>${spec.tip}</p>
   <div class="cupLevel"><button aria-label="降低难度" data-cmd="courseLevel:-1">${key('LB')}　−</button><div><b>Lv. ${tier+1}　${sets[tier]}</b>${sets.map((v,i)=>'<i class="'+(i<=tier?'lit':'')+'"></i>').join('')}</div><button aria-label="提高难度" data-cmd="courseLevel:1">＋　${key('RB')}</button></div>
   <small>${levelPicked?'手动难度。':scores.length?'最近一次 '+scores[0].score+' 分。':'当前为初始难度。'}同档连续两条不同路线达标后建议升档。</small>
   </div></div>
   <div class="cupActions">${marked('practice','开始训练','A',true)}${marked('unassist',config.targetComp?(raw?'恢复补偿':'关闭补偿'):'补偿已关闭','Y')}${marked('orbit','绕靶对照','X')}${marked('progress3','成绩','查看')}${marked('back','首页','B')}</div>
   <div class="cupFoot">方向键左右切换项目　·　${key('LB')} ${key('RB')} 调难度　·　${config.record?'成绩仅保存在本机':'已关闭记录'}　·　沿用当前按键</div>
  </section>`);
}
function progressPage(complete=false){
 reviewCache=null;lastRound=null;
 const rows=trainingRows(),raw=manualOnly||!config.targetComp;
 const parts=complete?thisLap():courses.map((_,i)=>rows.find(r=>r.id===i));
 const picked=parts.filter(Boolean),next=nextCourse(rows);
 // Show the last result in the other turn model only where the current
 // model has no run. It is a reference, excluded from goals and placement.
 const oldKey=!complete?signature(practiceRun({...config,turnModel:1-config.turnModel},0).c):'';
 const reference=complete?[]:courses.map((_,i)=>!parts[i]&&results3.find(r=>r.group===oldKey&&r.raw===raw&&r.id===i));
 const previous=reference.filter(Boolean).length,other=config.turnModel?'旧版':'分段';
 const ready=picked.filter(r=>r.score>=courses[r.id].goal).length;
 const cards=courses.map((s,i)=>{
  const old=reference[i];
  if(old)return `<button data-nav data-cmd="inspectCourse:${i}" class="cupRow otherModel"><b>${pad2(i)}　${s.name}</b><span>Lv. ${1+old.level}</span><span class="meter3"><i style="width:${old.score}%"></i></span><strong>${old.score}</strong><small>—</small><span>${other}记录</span><span>待练</span></button>`;
  const r=parts[i],keep=rows.filter(a=>a.id===i&&a.level===r?.level);
  const prev=keep.find(a=>r&&a.revision===r.revision&&routeKey(a)!==routeKey(r)),diff=prev?r.score-prev.score:null;
  const note=r?[`停点 ${measureText(r.settle)}`,`回正 ${measureText(r.settle)}`,`移动在靶 ${r.control}%`,`命中 ${r.acc}%`,`首发 ${r.cue?.first}%`,`回掩 ${r.cue?.back}%`][i]:'待练';
  const target=r?advanceLevel(rows,i):0;
  return `<button data-nav data-cmd="inspectCourse:${i}" class="cupRow ${next===i?'pick':''}">
   <b>${pad2(i)}　${s.name}</b><span>${r?'Lv. '+(1+r.level):'—'}</span>
   <span class="meter3"><i style="width:${r?.score||0}%"></i><em style="left:${s.goal}%"></em></span>
   <strong>${r?r.score:'—'}</strong><small>${diff===null?'—':diff===0?'持平':diff>0?'+'+diff:diff}</small><span>${note}</span>
   <span>${r&&target>r.level?'↑ 升档':r&&target<r.level?'↓ 降档':r&&r.score>=s.goal?'达标':i===next?'建议':'练习'}</span>
  </button>`;
 }).join('');
 game=null;
 screen('progress3',`<section class="sheet camp progress3">
  <div class="cupHead"><div><span class="eyebrow">${complete?'CIRCUIT　/　04:30':'CONTROL　/　LOG'}</span><h2>${complete?'本组完成':'专项成绩'}</h2></div>
  <div class="cupMeta"><b>${picked.length} / 6 项　·　${ready} 项达标${previous?'　·　'+other+' '+previous+' / 6':''}</b><small>${preset(config)}　·　${raw?'无补偿':'当前补偿'}　·　${weaponFor(config).label}</small></div></div>
  <div class="cupTable"><div class="cupRow head"><span>训练</span><span>难度</span><span>进阶目标</span><span>分数</span><span>变化</span><span>关键表现</span><span>建议</span></div>${cards}</div>
  <p class="cupCoach">${picked.length===6?'建议加练':'下一项'}「${courses[next].name}」。${courses[next].tip}</p>
  <div class="cupActions">${marked('workWeak','练'+courses[next].name,'A',true)}${marked('newBatch','从头练一组','X')}${marked('back','专项','B')}</div>
  <div class="cupFoot">${previous?other+'记录仅供参照，不计入当前成绩与升档。':(complete?'本组每项取最后一轮。':'各项取最近一轮。')+'变化只对比同配置、同难度的上一条不同路线。'}${config.record?'只在本机保留最近 96 轮。':'已关闭成绩保存。'}</div>
 </section>`,courses.length);
}
// One panel for preview, a repeatable manual pass and side-by-side trials.
// Results stay in this dialog and never become course grades or profile data.
const testModes=['当前方案','标准 4–2','标准 4–3','同速整区','关闭补偿'];
// All timing and traces are computed from the just-finished local lane.
// Opening the comparison must never apply a sensitivity to the user's slot.
function turnDelay(m){
 if(m.delta===null)return m.kind==='gap'?'中断':m.kind==='miss'?'未反打':m.kind==='early'?'过早':'未判定';
 return m.delta===0?'同步':(m.delta<0?'早 ':'晚 ')+Math.abs(m.delta)+' ms';
}
function turnPlot(round,m){
 if(m.kind==='gap')return '<div class="turnBreak">换向时采样中断<br><small>这段未计入统计</small></div>';
 const {stick,flags}=round.review.tape;
 const x=t=>32+304*((t-m.at)/turnSpan+1),pos=t=>x(t).toFixed(1);
 const target=[],pad=[],hit=[],drag=[],p={};
 for(let i=m.start;i<m.end;i++){
  const t=(i+.5)/turnHz;
  const left=Math.max(32,x(i/turnHz)),right=Math.min(640,x((i+1)/turnHz));
  const vel=traverseAt(t,round.d,round.v,p).vx/round.v;
  target.push(pos(t)+','+(54-41*vel).toFixed(1));
  pad.push(pos(t)+','+(54-41*stick[i]/10000).toFixed(1));
  const strip='M'+left.toFixed(1);
  if(flags[i]&1)hit.push(strip+' 111H'+right.toFixed(1));
  if(flags[i]&4)drag.push(strip+' 127H'+right.toFixed(1));
 }
 const marker=m.delta===null?'':`<path d="M${pos(m.at+m.delta/1000)} 9v88" stroke="#ffbe72" stroke-dasharray="4 3" opacity=".9"/>`;
 return `<svg class="turnPlot" viewBox="0 0 672 158" role="img" aria-label="换向前后各三百毫秒，靶速与右杆水平行程。反打${turnDelay(m)}，换向后在靶 ${m.coverage}%，减速 ${m.slow}%。">
 <rect x="336" y="6" width="304" height="92" fill="#6ee6cf" opacity=".045"/>
 <path d="M32 13H640M32 95H640M32 54H640M32 6V98M640 6V98M184 6V98M488 6V98" stroke="#304654" fill="none"/>
 <path d="M336 6V133" stroke="#bcd1dc" stroke-dasharray="3 3"/>
 <path d="M32 111H640M32 127H640" stroke="#203746" stroke-width="7"/>
 ${marker}
 <polyline points="${target.join(' ')}" fill="none" stroke="#77e4d0" stroke-width="2.5" stroke-linejoin="round"/>
 <polyline points="${pad.join(' ')}" fill="none" stroke="#ffbb70" stroke-width="2.5" stroke-linejoin="round"/>
 <path d="${hit.join('')}" stroke="#9be4ab" stroke-width="7"/>
 <path d="${drag.join('')}" stroke="#a9baf5" stroke-width="7"/>
 <g fill="#b5cbd7" font-size="13.5" text-anchor="middle">
 <text x="15" y="18">右</text><text x="15" y="98">左</text>
 <text x="15" y="116" fill="#9be4ab">在靶</text><text x="15" y="132" fill="#b6c7ff">减速</text>
 <text x="32" y="151">−300</text><text x="184" y="151">−150</text><text x="336" y="151" fill="#eefbff">换向</text>
 <text x="488" y="151">+150</text><text x="636" y="151">+300 ms</text></g></svg>`;
}
function turnAdvice(m){
 if(m.kind==='gap')return '换向期间采样中断。保持同一姿态再练一轮。';
 if(m.kind==='unsteady')return '换向前未持续向原方向推杆。先跟住横移，再练反打。';
 if(m.kind==='early')return '反打过早，超出计时范围。等靶子开始收速再换向。';
 if(m.kind==='miss')return '未测到持续反打。水平推杆至少 4%，保持约 42 ms。';
 if(m.delta>40)return '起杆偏晚。靶速下降时开始收杆，过零后再加力。';
 if(m.delta< -40)return '起杆偏早。先减小推杆幅度，等靶子转身再反打。';
 if(m.stable===null||m.coverage<60)return '换向时机接近。下一轮缩小反打幅度，观察在靶时间。';
 return '换向时机接近。保持推杆节奏，对照另一侧的在靶时间。';
}
function showTurn(entry,rows,index=0,selected=0){
 const round=rows[index],r=round?.review,m=r?.marks[selected];
 if(!m)return;
 const times=r.marks.map((v,k)=>`<button type="button" aria-label="第 ${k+1} 次，${turnDelay(v)}" aria-pressed="${k===selected}" data-state="${v.kind}" data-cmd="turnPoint:${k}">${k+1}</button>`).join('');
 const pair=rows.map((a,k)=>a.review?`<button type="button" aria-pressed="${k===index}" data-cmd="turnCompare:${k}" ${a.review.marks[selected]?'':'disabled'}>${k?'上轮':'本轮'} · ${testModes[a.mode]}<span>${a.review.marks[selected]?turnDelay(a.review.marks[selected]):'未到此处'}</span></button>`:'').join('');
 const value=(label,v)=>`<div><small>${label}</small><b>${v}</b></div>`;
 const backOn=m.stable===null?(m.kind==='gap'?'—':'未跟稳'):m.stable===0?'起始在靶':m.stable+' ms';
 const summary=r.valid?'有效反打 '+r.valid+' / '+r.marks.length+'　·　绝对偏差中位数 '+r.absolute+' ms':'本轮没有可计时的反打';
 const body=`<div class="clockPicks turnCompare">${pair}</div>
 <div class="turnStats">${value('反打时差',turnDelay(m))}${value('首次连续在靶',backOn)}${value('换向后 300 ms 在靶',m.coverage===null?'—':m.coverage+'%')}</div>
 <div class="turnGraph"><div class="turnKey"><b>靶速 / 峰值</b><b>右杆 / 全行程</b><span>${m.at.toFixed(2)} s　·　${m.dir<0?'右移 → 左移':'左移 → 右移'}</span></div>${turnPlot(round,m)}</div>
 <div class="clockLine"><em>← / →　第 ${selected+1} 次</em><small>${summary}</small></div>
 <div class="clockPicks turnPoints">${times}</div>
 <p class="clockFoot">${turnAdvice(m)}</p>`;
 const repeat=round.interrupted?'中断记录':round.complete?'12 秒':'短测';
 const meta=[repeat,round.ads?'开镜':'腰射',round.d+' 米',round.v.toFixed(2)+' m/s',rows.filter(a=>a.review).length>1?'LB / RB 切换轮次':''].filter(Boolean).join('　/　');
 dialog('换向复盘',meta,[['turnAgain','再练本轮','A',true],['turnWorst','最大偏差','X'],['back','返回对照','B']],body,'turnReview');
 modal.turnSheet={entry,rows,index,selected};
 $('.modal').classList.add('clockModal','turnReview');
}
function turnCommand(op,i){
 if(view!=='dialog')return;
 if(op==='turnOpen'){
  const rows=modal?.crossRows;
  if(!rows||!Number.isInteger(i))return;
  if(!rows[i]?.review){toast('移动靶完成一次换向后可复盘。');return}
  showTurn(modal.crossing,rows,i);return;
 }
 const s=modal?.turnSheet;if(!s)return;
 const {entry,rows,index,selected}=s,round=rows[index],marks=round.review.marks;
 if(op==='turnAgain'){
  entry.mode=round.mode;entry.tip='';begin(false,true,entry);return;
 }
 if(op==='turnWorst'){
  const worst=marks.reduce((a,b)=>b.delta!==null&&(!a||Math.abs(b.delta)>Math.abs(a.delta))?b:a,null);
  if(!worst){toast('本轮没有可计时的反打。');return}
  showTurn(entry,rows,index,worst.index);return;
 }
 if(!Number.isInteger(i))return;
 if(op==='turnPoint')showTurn(entry,rows,index,(i%marks.length+marks.length)%marks.length);
 if(op==='turnCompare'){
  if(!rows[i]?.review?.marks[selected]){toast('另一轮没有这次换向记录。');return}
  showTurn(entry,rows,i,selected);
 }
}

function openCrossing(entry){
 const c=benchProfile(config,entry.mode),ads=entry.ads;
 const d=benchDistances[entry.distance],v=benchSpeeds[entry.speed];
 const vText=v.toFixed(2)+' m/s',r=benchReadout(c,ads,d,v);
 const picks=(name,values,active)=>values.map((label,i)=>'<button type="button" data-cmd="'+name+':'+i+'" aria-pressed="'+(active===i)+'">'+label+'</button>').join('');
 const state=r.reason||(!c.zoneModel?'跟随对照':r.half?'半区减速':'整区减速');
 const gate=r.enabled&&r.gate>0?+r.gate.toFixed(2)+'°/s':'—';
 const share=r.enabled?gainText(r.share,c.adhere):'—';
 const desc=r.reason?'当前条件下没有补偿。仍可练习手动跟靶。':!c.zoneModel?'当前使用 2.2 跟随对照，标准档对照使用三区。':
  c.benchWhole?'保留当前转速和倍率，只把三区模型的减速区固定为整区。':
  c.alc?'ALC 保留完整减速区。当前水平宽度 '+Math.round(r.width*100)+'%。':
  r.gate<0?'当前档位不切换半区。':!v?'静止靶不切半区。只推右杆，观察进入内圈后的减速。':
  '以此速度过中线，约 '+r.edge.toFixed(2)+' 米内切半区。'+(r.half?'右移留右侧减速，左移留左侧。':'当前距离保留整区减速。');
 const matches=entry.rounds.filter(a=>a.d===d&&a.v===v&&a.ads===ads);
 // A stopped pass is useful for a quick check, never compare it with a full pass.
 const recent=matches.filter(a=>a.complete===matches[0].complete&&a.interrupted===matches[0].interrupted);
 const history=recent.length?recent.slice(0,2).map((a,i)=>`<div class="crossScore"><strong>${testModes[a.mode]}</strong><span>${a.complete?`12 秒`:a.interrupted?`中断`:`短测 ${(Math.floor(a.time*10)/10).toFixed(1)} s`}</span><span>在靶 ${a.on}%</span><span>减速 ${a.brake}%</span>${a.review?`<button class="turnLink" data-cmd="turnOpen:${i}">复盘</button>`:`<span class="turnEmpty">${a.v?'未换向':'静止靶'}</span>`}</div>`).join(''):
  '<div class="crossEmpty">同距离、同速度、同姿态的两次结果在这里对照。退出校验后清空。</div>';
 const detail=`<div class="crossChoices">
  <div class="clockLine"><em>对照方案</em><small>X 切换</small></div>
  <div class="clockPicks crossModes" role="group" aria-label="对照方案">${picks('crossMode',testModes,entry.mode)}</div>
  <div class="clockLine"><em>距离 · 米</em><small>LB / RB</small></div>
  <div class="clockPicks crossDistances" role="group" aria-label="横移距离">${picks('crossDistance',benchDistances,entry.distance)}</div>
  <div class="clockLine"><em>横移速度 · m/s</em><small>方向键 ← / →</small></div>
  <div class="clockPicks crossSpeeds" role="group" aria-label="横移速度">${picks('crossSpeed',benchSpeeds.map(v=>v?v.toFixed(2):'静止'),entry.speed)}</div>
 </div><div class="crossResult">
 <div class="crossValues"><div><small>过线角速度</small><b>${r.angular.toFixed(1)}°/s</b></div><div><small>切半门槛</small><b>${gate}</b></div><div><small>${c.zoneModel?'向内增益上限':'跟随系数'}</small><b>${share}</b></div><div data-zone="${r.half?'half':'all'}"><small>过线状态</small><b>${state}</b></div></div>
 <p>${desc}</p></div>
 <div class="crossHistory">${history}</div>
 <p class="clockFoot">${entry.tip||(ads?'先开镜，等镜头稳定后用右杆跟靶。':'保持腰射，用右杆跟靶。')+'采满 12 秒自动结束。菜单 / Esc 可提前结束，不改档案。'}</p>`;
 dialog('补偿校验　·　'+(ads?optics[c.optic]:'腰射'),lookTitle(c)+'　/　'+d+' 米　/　'+vText,
  [['crossRun','开始试跟','A',true],['crossSight',ads?'看腰射':'看开镜','Y'],['back','返回','B']],detail,'crossPanel');
 modal.crossing=entry;modal.crossRows=recent.slice(0,2);
 $('.modal').classList.add('clockModal','crossPanel');
}
function crossingCommand(op,i){
 if(op==='zoneBench'){
  if(runSettings){toast('请先结束当前训练。');return}
  if(view!=='orbit'&&view!=='settings')return;
  openCrossing({from:view,prev:nav,mode:0,distance:4,speed:4,ads:true,rounds:[]});
  return;
 }
 const s=modal?.crossing;
 if(view!=='dialog'||!s)return;
 s.tip='';
 if(op==='crossRun'){begin(false,true,s);return}
 if(op==='crossSight')s.ads=!s.ads;
 else{
  const [field,n]=op==='crossSpeed'?['speed',benchSpeeds.length]:op==='crossMode'?['mode',testModes.length]:['distance',benchDistances.length];
  if(!Number.isInteger(i))return;
  s[field]=(i%n+n)%n;
 }
 openCrossing(s);
}
function closeCrossing(msg){
 const s=game.crossing,b=game.bench;
 const complete=game.done;
 if(b.sampled>=1&&b.active>=.5){
  const pct=n=>Math.round(100*n/b.sampled);
  const result={d:b.distance,v:b.speed,ads:b.ads,mode:s.mode,complete,time:b.sampled,on:pct(b.on),brake:pct(b.brake),interrupted:!!msg,review:turnReport(b,!!msg)};
  s.rounds.unshift(result);
  if(s.rounds.length>12)s.rounds.pop();
  s.tip=result.review?(complete?'本轮 12 秒。':'本轮为短测。')+'按查看键 / H 复盘换向，按 X 换方案再练。':
   complete?'本轮 12 秒。按 X 换方案再练。移动靶可复盘换向。':'提前结束。完成一次换向并保持 0.3 秒后可复盘。';
   if(msg)s.tip=msg.split(/[，。]/)[0]+'，本轮中断。'+(result.review?'按查看键 / H 查看已记录的换向。':'按 A 重试。');
 }else s.tip=msg?msg.split(/[，。]/)[0]+'，本轮未记录。按 A 重试。':'本轮未记录。所选姿态保持 1 秒以上，用右杆跟靶至少 0.5 秒。';
 game=null;count=again=0;openCrossing(s);
}

function orbitMenu(index=0){
 if(runSettings){toast('结束当前训练后再进入绕靶对照。');return}
 if(view==='settings'||view==='school')labFrom=view;
 game=null;count=again=0;modal=null;
 const layouts=labNames.map((n,i)=>{
  const r=practiceRun(config,i+labStart),c=r.c;
  return `<button data-nav class="orbitBtn" data-cmd="orbitRun:${i}"><span class="cupNo">${pad2(i)}</span>
   <span><b>${n}</b><small>${r.distance} 米　·　腰射 ${c.yaw} / ${c.pitch} °/s　·　额外 ${c.extra} / ${c.extraY}</small></span><span>↗</span></button>`;
 }).join('');
 screen('orbit',`<section class="sheet camp orbitPanel">
  <div class="cupHead"><div><span class="eyebrow">A / B　　CIRCULAR STRAFE</span><h2>绕靶对照</h2></div>${marked('back','返回','B')}</div>
  <div class="orbitLead"><svg viewBox="0 0 188 148" aria-label="三区示意图"><g fill-opacity=".1" stroke-width="1.8">
    <ellipse cx="80" cy="74" rx="75" ry="67" fill="#53baff" stroke="#53baff"/>
    <ellipse cx="80" cy="74" rx="46" ry="44" fill="#ffd36d" stroke="#ffd36d"/>
    <path d="M80 38 A21 36 0 0 1 80 110Z" fill="#77e5a3" stroke="#77e5a3"/>
    <path d="M80 38 A21 36 0 0 0 80 110" fill="none" stroke="#ff786f" stroke-dasharray="4 3"/>
    <path d="M31 74H68M62 68L68 74L62 80" stroke="#fff" fill="none"/></g></svg>
   <div><div class="cupLegend"><b>蓝 · 停额外转向</b><b>黄 · 向内加速</b><b>绿 · 标准减速</b><b>红 · ALC 整区</b></div>
    <p>双杆水平反向输入，观察准星相对中线的偏移。近身组移动杆约 60%、视角杆满杆。视频组双杆均满杆。按查看键重置。</p>
    <small>固定半径，手动控制。视频 ALC 组用 230% 腰射宽度。其余参考组用常规宽度。</small>
    <button class="clockLink crossLink" data-cmd="zoneBench">X　补偿校验　·　定速横移</button>
   </div></div>
   <div class="orbitGrid">${layouts}</div>
   <div class="cupFoot">方向键选择　·　A 开始　·　菜单 / Esc 返回　·　不计分，不保存临时参数</div>
  </section>`,1+index);
}
function startPractice(id=course,lev=tier,raw=manualOnly,replay=0,pass=0){
 let run=practiceRun(config,id,lev,raw,replay||crypto.getRandomValues(new Uint32Array(1))[0]||1);
 if(pass){
  const pb=reviewCache?.player;if(!pb||!pb.selected)return;
  run=cloneSegment(run,pb.lesson,pb.selected,pass);
 }else{reviewCache=null;lastRound=null}
 const k=controlsKey();
 game=new Drill(run.c,run.seed,run);game.key=k;game.initial={...run.c};game.lesson.group=k;
 if(!run.trial)arena.viewModel.prepare(game);
 if(pass){
  const attempts=reviewCache.tries,prior=attempts.at(-1);
  game.lesson.progress=pass+' / 3　'+(prior?'上次'+prior.label+' '+prior.value:'原速练这一段');
 }
 if(!run.trial){course=id;tier=lev;manualOnly=!!(run.raw&&config.targetComp)}
 wasPad=!!p.source;again=0;modal=null;runSettings=false;pausedMessage='';summary=null;count=run.trial?0:pass?1.9:2.9;
 hud.reset();vent();sound.open();sound.play({kind:'tick'});screen(count?'count':'run');
 $('#toast').classList.remove('show');
}
// Show an existing review without re-inserting a result or changing difficulty.
function openPlayback(){
 if(!reviewCache?.player?.selected)return;
 const pb=reviewCache.player;
 game=null;count=again=0;pausedMessage='';pb.playing=false;
 screen('film3',pb.progress(marked,key));
 pb.attach(ui);
}
function restoreReview(){
 if(!reviewCache)return school(course,tier);
 game=null;count=again=0;
 reviewCache.player.playing=false;
 screen('review3',reviewCache.html);
}
function practiceSlice(pass=1){
 if(!reviewCache?.player?.selected)return;
 if(lastRound?.group!==controlsKey()){school(course,tier);toast('训练配置已更改，请开始新一轮。');return}
 if(pass===1)reviewCache.tries=[];
 startPractice(lastRound.id,lastRound.level,lastRound.raw,lastRound.seed,pass);
}
function transferTest(){
 const old=lastRound;
 if(!old||!reviewCache?.player?.listOfTries.length||old.group!==controlsKey())return;
 const seed=newRoute(old,crypto.getRandomValues(new Uint32Array(1))[0]);
 startPractice(old.id,old.level,old.raw,seed);
 game.lesson.transfer=old;
}
function sliceDone(){
 const l=game.lesson,pb=reviewCache.player;
 reviewCache.tries.push(segmentStats(l));
 if(l.slice.pass<3){practiceSlice(l.slice.pass+1);return}
 pb.results.set(pb.slot,reviewCache.tries);reviewCache.tries=[];
 sound.play({kind:'end'});openPlayback();
}
function lessonReview(){
 const r=sessionResult(game);r.group=game.lesson.group;
 // Compare private attempts in memory even when local recording is disabled.
 const prior=[...lap,...results3].filter(v=>v.group===r.group&&v.id===r.id&&v.level===r.level&&v.revision===r.revision);
 const peer=prior.find(v=>v.seed===r.seed&&v.raw!==r.raw);
 const prev=prior.find(v=>v.raw===r.raw);
 lastRound=r;
 stored=false;
 if(r.valid){
  lap=[r,...lap.filter(a=>a.group!==r.group||a.id!==r.id||a.raw!==r.raw)].slice(0,2*courses.length);
 }
 if(config.record&&r.valid){
  results3=[r,...results3].slice(0,attemptLimit);stored=save('control3',results3);
 }
 const spec=courses[r.id];
 const cue=r.cue,peek=r.id===5;
 const player=r.valid&&game.lesson.trace?.n?new Playback(game.lesson,r):null;
 const explanation=courseFeedback(r);
 const source=game.lesson.transfer;
 const change=r.score-(source?.score??0);
 const pair=source&&r.valid?'新路线 · 原 '+source.score+' 分 · '+(change===0?'持平':change>0?'提高 '+change+' 分':'降低 '+(-change)+' 分'):peer?'同轨'+(peer.raw?'无补偿':'有补偿')+' '+peer.score+' 分 · 胸线 '+peer.track+'%':prev?'上次同档 '+prev.score+' 分 · 胸线 '+prev.track+'%':config.targetComp?'可切换补偿后同轨复测':'X 原路重试';
 const values=cue?[[peek?'命中并回掩':'首发命中',(peek?cue.back:cue.first)+'%'],[spec.metric+'中位',measureText(cue.median)],['有效命中',cue.precise+'%'],[peek?'错侧 / 遮挡':'打错靶',cue.wrong+' 轮']]:
  [['胸部在靶率',r.track+'%'],[spec.metric+'中位',measureText(r.settle)],['过冲占比',r.over+'%'],r.id===3?['命中率',r.acc+'%']:r.id===2?['移动在靶率',r.control+'%']:['平均偏差',r.error.toFixed(2)+'°']];
 const parts=r.split?.map(n=>n==null?'—':n+'%');
 const detail=r.id===2?`同向在靶率 ${parts[0]}　·　反向在靶率 ${parts[1]}`:r.id===3?`前 3 发 ${parts[0]}　·　第 4 发起 ${parts[1]}`:
  cue?`命中 ${cue.good}/${cue.cues} 轮　·　共 ${r.shots} 发`:`稳定 90 ms　·　${r.events-r.failed}/${r.events} 段`;
 const line=r.samples.map((n,i)=>(i?'L':'M')+(i*900/Math.max(1,r.samples.length-1)).toFixed(1)+' '+(60-clamp(n,-80,80)*.66).toFixed(1)).join('');
 const html=`<section class="sheet camp roundReport">
 <div class="cupHead"><div><span class="eyebrow">CONTROL　/　LV. ${r.level+1}　·　${r.raw?'无补偿':'当前补偿'}</span><h2>${spec.name}</h2></div><div class="cupMeta"><b class="cupScore">${r.valid?r.score+' 分':'未计分'}</b><small>${pair}</small></div></div>
 <div class="cupData metrics">${values.map(([s,v])=>`<div><small>${s}</small><b>${v}</b></div>`).join('')}</div>
 <div class="cupPlot"><div class="split"><b>水平偏差　±8°</b><small>上方需向右修正　·　下方需向左修正</small></div>
 <svg viewBox="0 0 900 120" preserveAspectRatio="none" aria-label="每 250 ms 采样一次的水平偏差，中线为零偏差">
 <path d="M0 6H900M0 114H900M300 0V120M600 0V120" stroke="#526066" stroke-dasharray="4 6" fill="none"/>
 <path d="M0 60H900" stroke="#82e6d3" stroke-width="2"/>
 <path d="${line}" fill="none" stroke="#ff945e" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
 <div class="split"><small>${detail}</small><small>${spec.metric} P90　${measureText(cue?cue.p90:r.tail)}</small></div></div>
 <p class="cupCoach">${explanation}</p>
 <div class="cupActions">${marked('nextLesson',r.valid?(isFull()?'本组总评':'下一项'):'重新练习','A',true)}${player?.selected?marked('debrief','控杆复盘','RS'):''}${marked('repeatLesson','同轨重试','X')}${config.targetComp?marked('swapLesson',r.raw?'同轨开补偿':'同轨关补偿','Y'):''}${marked('back','专项','B')}</div>
 <div class="cupFoot">${stored?'已保存到本机':!config.record?'已关闭成绩保存':'仅本轮预览'}　·　${cue?peek?'命中后返回中央绿区计为回掩。暴露时间仅统计命中轮次。':'首发命中率按全部亮标轮次计算。首中用时为亮标至首次命中弹发射的间隔。':'仅比较同配置、同难度的记录。稳定前越过胸部中线并偏出对侧计为过冲。'}</div>
 </section>`;
 reviewCache=player?.selected?{player,html,tries:[]}:null;
 screen('review3',html);
}
function lessonExit(reason=''){
 const l=game?.lesson;if(!l)return;
 if(l.trial){orbitMenu(l.id-labStart);if(reason)toast(reason);return}
 pausedMessage=reason;
 if(l.slice){
  screen('pause',`<section class="sheet modal"><span class="eyebrow">REPEAT　/　${l.slice.pass} OF 3</span><h2>${l.name} · 短练暂停</h2>
   <p class="sub">${reason||'继续训练可保留进度。返回复盘将结束本组三次短练，原成绩不变。'}</p>
   <div class="stacked">${button('resume','继续','A',true)}${button('repeatLesson','重练本次','X')}${button('cancelSlice','回到复盘')}</div></section>`);
  return;
 }
 screen('pause',`<section class="sheet modal"><span class="eyebrow">CONTROL　/　${clock(game.time)}</span><h2>${l.name} · 暂停</h2>
 <p class="sub">${reason||'暂停期间不计时。重新开始会使用相同路线，退出不会保存本轮。'}</p>
 <div class="stacked">${button('resume','继续','A',true)}${button('repeatLesson','重新开始','X')}${button('leaveLesson','退出本轮')}</div></section>`);
}
function repeatLesson(toggle=false){
 const l=view==='review3'?lastRound:game?.lesson;
 if(!l)return;
 const transfer=view==='pause'?game?.lesson?.transfer:null;
 startPractice(l.id,l.level,toggle?!l.raw:l.raw,l.seed,l.slice?.pass||0);
 if(transfer&&!toggle&&view==='count')game.lesson.transfer=transfer;
}


function coach(r){
 if(!r.shots)return '本轮未开火。可在「手感调校」检查扳机输入和激活阈值。';
 if(r.drill===2)return r.accuracy<55?'命中率 '+r.accuracy+'%。在 15 米处开镜连射 10 发，按弹着图分别校正垂直和水平偏差。':'最长连中 '+r.streak+' 发。延长连射，对比弹匣前后段的弹着分布。';
 if(r.drill===5||r.drill===3)return r.accuracy<40?'命中率 '+r.accuracy+'%。准星进入靶心后点射，减少转火期间的无效射击。':r.drill===5?'首次命中后松开扳机，确认新靶位置再转移准星。':'击破当前目标前确认下一靶位，缩短转火间隔。';
 if(r.drill===4&&r.move<58)return '移动时间占比 '+r.move+'%。在两条标线之间持续横移，换弹时练习滑跳。';
 if(r.follow<24)return '在靶时间占比 '+r.follow+'%。靶速可调至 80%，移动杆跟随横移，视角杆修正偏差。';
 if(r.accuracy<38)return '命中率 '+r.accuracy+'%。中距离使用开镜短连射，目标变向时暂停开火。';
 return '最长连中 '+r.streak+' 发。提高一档靶速，复测命中率和在靶时间。';
}
function recap(r,archived=false){
 summary=r;archivedView=archived;
 const max=Math.max(1,...r.chart),prior=history.find(h=>h.ts!==r.ts&&h.ts<r.ts&&h.kind===r.kind&&h.secs===r.secs);
 const delta=prior?r.score-prior.score:0;
 const note=prior?'同配置上次 '+(delta>=0?'+':'')+delta:'训练分';
 const timing=r.delay?r.delay+' ms':'—';
 const stats=[['命中率',r.accuracy+'%'],['准星在靶时间',r.follow+'%'],['击破 / 伤害',r.kills+' / '+r.damage],['首次命中耗时中位数',timing]];
 screen('recap',`<section class="sheet results"><div class="split"><div><span class="eyebrow">${archived?'SESSION LOG':'SESSION COMPLETE'}</span>
 <h2>${drills[r.drill][0]}　${clock(r.secs)}</h2><p class="sub">${recordName(r)}　/　${levels[r.tier]}　/　开火 ${r.shots} 次 · 命中 ${r.hits} 次 · 爆头 ${r.heads} 颗</p></div>
 <div><div class="score">${r.score}</div><span class="mini">${note}</span></div></div>
 <div class="four">${stats.map(([a,b])=>`<div class="stat"><small>${a}</small><b>${b}</b></div>`).join('')}</div>
 <div class="topLabel">每 2 秒造成的伤害　/　最近 ${r.chart.length} 段</div><div class="chart">${r.chart.map(n=>`<i style="height:${Math.max(1,n*100/max)}%" title="${n}"></i>`).join('')}</div>
 <div class="coach">${r.version===2?'目标补偿 '+r.assistSec+' 秒　·　'+(r.zoneModel?'手动加速 ':'跟随 ')+r.assistArc+'°'+(Number.isFinite(r.fullSec)?'　·　满效 '+r.fullSec+' 秒':'')+'　·　近战 '+r.melee+' 次<br>':''}${coach(r)}</div>
 <div class="row">${archived?button('backlist','返回记录','B',true)+button('remove','删除本条'):button('start','开始新一轮','A',true)+button('repeat','同轨重试','X')+button('home','返回','B')}<span class="spacer"></span><span class="sub" id="nextTime">${archived?'历史记录':stored?'已保存到本机':config.record?'仅当前会话':'未开启成绩保存'}</span></div></section>`);
}
function finish(){
 if(!game||!active()&&view!=='pause')return;
 if(game.lesson){
  if(game.lesson.trial){lessonExit();return}
  if(game.lesson.slice){sliceDone();return}
  sound.play({kind:'end'});lessonReview();return;
 }
 if(game.study){completeTest();return}
 if(game.trial||game.pace){pause();return}
 sound.play({kind:'end'});
 const r=game.result();r.primaryAlt=game.initial.alt;r.kind=game.customRun?game.key+'.changed':game.key;
 if(game.time<2||r.secs<2){home();toast('训练时长不足 2 秒，本轮未记录。');return}
 stored=false;
 if(config.record){
  history.unshift(r);history=history.slice(0,120);stored=save('history',history);
 }
 again=config.autoNext?performance.now()+7500:0;
 recap(r);
}
function matchTest(desk,index=0){
 if(runSettings){toast('结束当前训练后可开始对照。');return}
 if(!p.source){toast('连接手柄后，按 A 开始变向对照。');return}
 if(!index)desk.pending=[];
 const t=new CrossingTest(desk.cfg,desk.rangeIndex,desk.ads,desk.order!==index,index);
 game=t.g;game.initial={...game.c};game.key=signature(game.initial);
 wasPad=true;again=0;modal=null;runSettings=false;pausedMessage='';summary=null;count=index?1.9:2.9;
 hud.reset();vent();sound.open();sound.play({kind:'tick'});screen('count');
 $('#toast').classList.remove('show');
}
function leaveTest(msg){
 game=null;count=again=0;
 const desk=workshop.meter;
 if(!desk){home();return}
 desk.pending=null;desk.show();if(msg)toast(msg);
}
function completeTest(){
 const t=game.study,desk=workshop.meter;
 if(!desk||!desk.pending||!game.done||!p.source)return leaveTest('对照已中止，本轮不计。');
 desk.pending[Number(t.withAssist)]=t.result();
 if(!t.index)return matchTest(desk,1);
 desk.studies.set(desk.studyKey,desk.pending);
 desk.order=1-desk.order;
 leaveTest('');
}
// Opened from the stop selector or from a completed attempt. Local context
// belongs to the dialog only. A return to the report keeps its selection.
const clockAngles=[3,6,12,15,30,45,90,180],clockLevels=[.25,.50,.75,1];
function stopClock(item){
 const a=clockAngles[item.angle],level=clockLevels[item.press],fire=item.ads;
 const gun=syncConfig({...config,optic:item.optic});
 const out=stopTiming(gun,fire,a,level);
 const time=ms=>ms<1000?+ms.toFixed(1)+' ms':ms<120000?(ms*.001).toFixed(3)+' 秒':'超过 120 秒';
 const picks=(key,values,choice,unit)=>values.map((n,i)=>
  '<button type="button" data-cmd="'+key+':'+i+'" aria-pressed="'+(i===choice)+'">'+n+unit+'</button>').join('');
 let rail='';
 if(out){
  const {ms,from,until,margin,early,late}=out,span=Math.max(margin,early,late)*1.19;
  const sides=[early,late].map((v,i)=>({
   label:(i?'晚松 +':'早松 −')+v.toFixed(2)+'°',className:v>margin+1e-8?'outside':'inside',
   left:(50+(i?1:-1)*50*v/span).toFixed(3)+'%'
  }));
  const note=ms<20?'到位用时短于 20 毫秒，早松按未推杆计算。':
   Math.max(early,late)<=margin+1e-8?'早松或晚松 20 毫秒都在容差内。':
   Math.min(early,late)>margin+1e-8?'早松和晚松都会偏出。'+(item.press?'可试着减小推杆幅度。':'用更小的幅度微调。'):
   late>margin?'晚松会越线。试着提前一点收杆。':'早松会停在线前。';
  rail=`<div class="clockBox"><div class="clockHead"><span>推到 ${a}°</span><b>${time(ms)}</b><span>到位区间　${time(from)} – ${time(until)}</span></div>
   <div class="clockRail" aria-hidden="true"><span style="width:${(100*margin/span).toFixed(3)}%"></span>
   ${sides.map(v=>'<i class="'+v.className+'" style="left:'+v.left+'"></i>').join('')}</div>
   <div class="clockSteps"><b class="${sides[0].className}">${sides[0].label}</b><span>容差 ±${margin.toFixed(2)}°</span><b class="${sides[1].className}">${sides[1].label}</b></div>
   <div class="clockHint">${note}</div></div>`;
 }else{
  rail='<div class="clockBox clockNone">当前幅度没有水平转速。请增大推杆幅度，或检查死角与水平转速设置。</div>';
 }
 const detail=`<div class="clockTune">
 <div class="clockLine"><em>目标转角</em><small>LB / RB</small></div>
 <div class="clockPicks" role="group" aria-label="目标转角">${picks('timeAngle',clockAngles,item.angle,'°')}</div>
 <div class="clockLine"><em>水平推杆</em><small>方向键 ← / →</small></div>
 <div class="clockPicks press" role="group" aria-label="水平推杆">${picks('timePress',[25,50,75,100],item.press,'%')}</div></div>
 ${rail}<p class="clockFoot">假设从静止瞬间推到所选幅度并保持。模拟值不含目标补偿与手指回程。开练后按首杆实际倍率计分。</p>`;
 dialog('收杆时机　·　'+(fire?optics[gun.optic]:'腰射'),lookTitle(gun)+'　/　'+weapons[gun.weapon].name+(out?'　/　稳定后 '+out.speed.toFixed(2)+'°/秒':''),
  [['timeRun','加练 '+a+'°','A',true],['timeView',fire?'看腰射':'看开镜','Y'],['back',item.set?'返回复盘':'返回','B']],detail,'stopClock');
 modal.timing=item;
 $('.modal').classList.add('clockModal');
}
function timingCommand(op,i){
 if(op==='timeOpen'){
  const set=modal?.stops,n=modal?.trialIndex;
  const replay=set&&Number.isInteger(n);
  if(!replay&&!modal?.stopMenu)return;
  const section=replay?set.index:nav<stopGroups.length?nav:modal.stopMenu.index;
  const index=clockAngles.indexOf(replay?set.results[n].target:stopGroups[section].angles[1]);
  const ads=!!replay&&set.key>=0;
  stopClock({set:replay?set:null,n,section,ads,optic:ads?set.key:config.optic,angle:index,press:1});return;
 }
 const s=modal?.timing;
 if(!s||view!=='dialog')return;
 if(op==='timeRun'){
  const a=clockAngles[s.angle],k=stopGroups[s.section].angles.includes(a)?s.section:stopGroups.findIndex(v=>v.angles.includes(a));
  if(k<0)return;
  if(!stopTiming(syncConfig({...config,optic:s.optic}),s.ads,a,clockLevels[s.press])){
   toast('当前幅度没有转速，请调整后再练。');return;
  }
  startStops(k,a);return;
 }
 if(op==='timeView')s.ads=!s.ads;
 else if(op==='timeAngle'&&Number.isInteger(i))s.angle=((i%clockAngles.length)+clockAngles.length)%clockAngles.length;
 else if(op==='timePress'&&Number.isInteger(i))s.press=clamp(i,0,clockLevels.length-1);
 else return;
 stopClock(s);
}

function stopMenu(index=0){
 if(runSettings){toast('先结束本轮训练，再从手感调校进入。');return}
 dialog('定角急停','按箭头一次推到标线，松开视角杆。左右各 6 次。第一杆确定本组使用腰射或当前瞄具。',[
  ...stopGroups.map((v,i)=>['runStops:'+i,v.name+'　'+v.angles.join('° / ')+'°',i===index?'A':'',i===index]),
  ['timeOpen','收杆时机','X'],['back','返回','B']
 ],'<div class="stopNote">无目标补偿。松杆后继续测量 100 毫秒。按 X 预估推杆用时，或直接单练一个角度。</div>','settings',index);
 modal.stopMenu={index};
 $('.modal').classList.add('stopPickMenu');
}
const stopSigned=value=>(value>=.005?'+':'')+(Math.abs(value)<.005?0:value).toFixed(2)+'°';
function attemptChoices(set,chosen=-1){
 return '<div class="stopBars">'+set.results.map((v,n)=>{
  const hint='第 '+(n+1)+' 杆　'+(v.dir>0?'右':'左')+'转 '+v.target+'°　'+stopSigned(v.error);
  return '<button class="stopPick" aria-label="'+hint+'" title="'+hint+'" data-cmd="inspectStop:'+n+'" aria-pressed="'+(chosen===n)+'"><span class="'+(v.ok?'on':'')+'">'+(v.ok?'✓':v.error>0?'+':'−')+'</span></button>';
 }).join('')+'</div>';
}
function stopChart(v){
 const a=v.trace,t=v.seconds,cut=433,l=32,r=628;
 const horizontal=s=>s<=t?l+(cut-l)*s/Math.max(1e-10,t):cut+(r-cut)*clamp((s-t)*10,0,1);
 const tol=Math.max(.3,v.target*.05);
 let low=Math.min(0,v.target-tol),high=v.target+tol;
 for(let i=1;i<a.length;i+=3){low=Math.min(low,a[i]);high=Math.max(high,a[i])}
 const scale=105/(high-low),y=h=>+(126-(h-low)*scale).toFixed(2);
 let turnLine='',pushLine='';
 for(let i=0;i<a.length;i+=3){
  const x=+horizontal(a[i]).toFixed(2),p=(i?' L':'M')+x+' ';
  turnLine+=p+y(a[i+1]);
  pushLine+=p+(171-21*clamp(a[i+2],-1,1)).toFixed(2);
 }
 const band=y(v.target+tol),height=Math.max(1,y(v.target-tol)-band);
 return `<svg class="stopChart" viewBox="0 0 660 225" role="img" aria-label="上图为相对起点的水平转角，下图为响应曲线处理后的水平推杆量。竖线右侧为松杆后的 100 毫秒。">
  <rect width="660" height="225" rx="9" fill="#091921"/>
  <path d="M433 10H628V198H433Z" fill="#17333e"/>
  <path d="M32 48H628M32 87H628M32 145H628M131 14V198M232 14V198M332 14V198M530 14V198" stroke="#29414e" stroke-width="1"/>
  <rect x="32" y="${band}" width="596" height="${height}" fill="#5fdbba" fill-opacity=".15"/>
  <path d="M32 ${y(0)}H628M32 171H628" stroke="#546d76"/>
  <path d="M32 ${y(v.target)}H628" stroke="#82dfc6" stroke-dasharray="5 5" stroke-width="1.5"/>
  <path d="M433 10V198" stroke="#f5f5ec" stroke-dasharray="3 4"/>
  <path d="${pushLine}" stroke="#78c8fc" fill="none" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="${turnLine}" stroke="#ffb373" fill="none" stroke-width="3.2" stroke-linejoin="round"/>
  <circle cx="433" cy="${y(v.release)}" r="4.2" fill="white"/>
  <circle cx="628" cy="${y(v.angle)}" r="5.3" fill="${v.ok?'#79e9be':'#ff9665'}"/>
  <g font-size="15" fill="#c3d6e2"><text x="32" y="215">起杆</text><text x="433" y="215" text-anchor="middle">松杆　${Math.round(t*1000)} ms</text><text x="628" y="215" text-anchor="end">+100 ms</text></g>
 </svg>`;
}
function inspectStop(i){
 const set=modal?.stops;
 if(!set||!Number.isInteger(i)||set.results.length!==stopCount)return;
 const n=(i+stopCount)%stopCount,v=set.results[n];
 const lens=set.key===-1?'腰射':optics[set.key];
 const direction=v.dir===1?'右转':'左转';
 const detail=`<div class="stopStats">
 <div><small>松杆偏差</small><b>${stopSigned(v.release-v.target)}</b></div>
 <div><small>最终偏差</small><b>${stopSigned(v.error)}</b></div>
 <div><small>回中位移峰值</small><b>${v.drift.toFixed(2)}°</b></div></div>
 <div class="stopKey"><span>水平转角</span><span>水平响应</span><span>目标 ±${Math.max(.3,v.target*.05).toFixed(2)}°</span><button class="clockLink" data-cmd="timeOpen">X　收杆时机</button></div>
 ${stopChart(v)}
 ${attemptChoices(set,n)}
 <div class="stopNote">向目标推杆为正。竖线两侧的时间轴分别缩放。回中位移包含手指修正与摇杆回摆。</div>`;
 dialog('第 '+(n+1)+' 杆　·　'+direction+' '+v.target+'°　/　'+lens,stopReadout(v),
  [['stopFocus','加练 '+v.target+'°','A',true],['inspectStop:'+(n-1),'上一杆','LB'],['inspectStop:'+(n+1),'下一杆','RB'],['back','返回成绩','B']],
  detail,'stopResults');
 modal.stops=set;modal.trialIndex=n;
 $('.modal').classList.add('stopPanel','stopReview');
}
function startStops(index,angle=0){
 if(runSettings||!stopGroups[index])return;
 begin();game.startTrial(index,angle);count=0;document.body.dataset.view=view='run';
 if(!p.source)toast('连接手柄，按箭头方向推杆后松开。按 Esc 返回。');
}


function reviewStops(set=game.trial.series){
 const m=set.summary(),tag=set.key<0?'腰射':optics[set.key];
 const title=(set.single?set.single+'° 加练':set.group.name+'急停')+'　·　'+tag;
 const pos=v=>v.toFixed(2)+'°',sign=v=>Math.abs(v)<.005?'0.00°':(v>0?'+':'')+pos(v);
 const ms=v=>Math.round(1000*v)+' ms';
 const row=(name,a)=>`<tr><th>${name}</th><td>${a.hit} / 6</td><td>${sign(a.bias)}</td><td>${pos(a.drift)}</td><td>${ms(a.time)}</td></tr>`;
 const note=m.all.overs>=5?'过冲偏多。下一组提前松杆，保持起步速度。':m.all.short>=5?'转角不足较多。下一组保持推杆，靠近标线再松开。':
  m.all.drift>.35?'回中后准星仍在移动。放松拇指，观察是否回摆，必要时复查中心校准。':
  Math.abs(m.left.bias-m.right.bias)>.75?'左右偏差不对称。两侧分别核对满杆速度，再检查握持和回中。':
  m.all.hit>=10?'落点稳定。可以换一档转角，或用同一档练开镜。':'保持同一倍率再做一组，优先降低落点偏差。';
 const detail=`<div class="stopStats"><div><small>到位</small><b>${set.correct} / ${stopCount}</b></div><div><small>绝对偏差中位数</small><b>${pos(m.all.error)}</b></div><div><small>推杆中位用时</small><b>${ms(m.all.time)}</b></div></div>
 ${attemptChoices(set)}
 <table class="stopTable"><thead><tr><th>方向</th><th>到位</th><th>偏差</th><th>回中位移</th><th>推杆用时</th></tr></thead><tbody>${row('左转',m.left)}${row('右转',m.right)}</tbody></table>
 <div class="stopNote">表内取中位数。正值为过冲，负值为不足。回中位移取松杆后 100 毫秒内的最大水平偏移。仅显示本组结果。</div>`;
 game=null;again=count=0;
 dialog(title,note,[['repeatStops','再练一组','A',true],['inspectStop:'+stopOutlier(set.results),'逐杆复盘','X'],['stops:'+set.index,'切换转角'],['back','返回设置','B']],detail,'settings');
 modal.stops=set;
 $('.modal').classList.add('stopPanel');
}
function begin(repeat=false,pace=false,cross=null){
 if(!repeat)seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
 again=0;count=2.9;runSettings=false;pausedMessage='';summary=null;
 const run=cross?benchProfile(config,cross.mode):pace?{...config,drill:1,stance:0,duration:3,distance:3,life:5,assistGuide:2}:config;
 game=new Drill(run,seed);
 if(cross){
  game.crossing=cross;
  game.startBench(benchDistances[cross.distance],benchSpeeds[cross.speed],cross.ads);
 }
 if(game.kind===2&&run.record&&!pace){
  const session=game;
  session.onLaunch=(w,r,i)=>workshop.book.add(session,w,r,i);
 }
 game.initial={...run};game.key=signature(run);wasPad=!!p.source;modal=null;hud.reset();vent();
 arena.viewModel.prepare(game);
 if(pace&&!cross)game.pace=paceAt(0);
 sound.open();sound.play({kind:'tick'});screen('count');
 $('#toast').classList.remove('show');
}
function pause(msg=''){
 if(!active()&&view!=='settings'&&view!=='pause'&&view!=='dialog')return;
 if(!game)return;
 if(game.bench){closeCrossing(msg);return}
 if(game.study){leaveTest(msg||'对照已中止，本轮不计。');return}
 if(game.lesson){lessonExit(msg);return}
 if(game.trial||game.pace){game=null;count=again=0;settings();if(msg)toast(msg);return}
 pausedMessage=msg;again=0;
 screen('pause',`<section class="sheet modal"><span class="eyebrow">PAUSED  /  ${clock(game.time)}</span><h2>已暂停</h2><p class="sub">${msg||drills[game.kind][0]+'　·　'+game.weapon.name}</p>
 <div class="stacked">${[['resume','继续','A',true],['settings','手感调校','Y'],['repeat','重新开始','X'],['finish','结束并结算'],['home','放弃本局，返回首页']].map(v=>button(...v)).join('')}</div></section>`);
}
function resume(){
 if(!game)return home();
 controllerCopy(game.c);
 if(game.lesson){
  wasPad=!!p.source;count=1;runSettings=false;game.hold=game.adsHold=0;game.adsOn=false;
  vent();screen('count');sound.open();return;
 }
 const before=game.initial;
 for(const k of Object.keys(config))if(carry(k))game.c[k]=config[k];
 if(config.weapon===game.primary&&before?.optic!==config.optic)game.slotOptics[0]=config.optic;
 if(config.backup===game.slots[1]&&before?.backupOptic!==config.backupOptic)game.slotOptics[1]=config.backupOptic;
 game.optic=game.c.optic=compatible(game.c,game.slotOptics[game.slot]);
 syncConfig(game.c);game.lens.reset(game.c);game.hold=0;game.adsOn=false;game.duckOn=false;game.adsHold=0;game.sprintOn=false;
 if(game.key!==signature(config))game.customRun=true;
 wasPad=!!p.source;count=1;runSettings=false;vent();screen('count');sound.open();
}
function resetAngle(){
 if(!game)return;
 if(game.lesson){
  if(game.lesson.trial)repeatLesson();else toast('专项训练期间无法重置视角。可在暂停菜单同轨重试。');return;
 }
 if(game.study||game.bench)return;
 if(game.trial){game.startTrial(game.trial.series?.index??-1,game.trial.series?.single);return}
 game.yaw=0;game.pitch=-.018;game.hold=game.adsHold=0;resetImpulse(game);
}

function back(){
 if(station){station.back();return}
 if(view==='film3'){restoreReview();return}
 if(view==='school'){home();return}
 if(view==='orbit'){if(labFrom==='settings')settings();else school(course,tier);return}
 if(view==='review3'||view==='progress3'){school(course);return}
 if(view==='binding'){settings();toast('未修改按键方案');return}
 if(view==='armory'||view==='trace'){workshop.back();return}
 if(view==='home'){command('quit');return}
 if(view==='settings'){
  const parent=parents.pop();
  if(parent){settings(...parent);return}
  if(scopeLayer!==-1){settings(4,0,-1);return}
  if(runSettings)pause(peeled());else home();return;
 }
 if(view==='dialog'||view==='list'){
  const dest=modal?.back;center=null;turn=null;preview=null;
  if($('#personalCue'))sound.quiet();
  if(dest==='turnReview'&&modal?.turnSheet){openCrossing(modal.turnSheet.entry);return}
  if(dest==='crossPanel'&&modal?.crossing){
   const s=modal.crossing;
   if(s.from==='orbit')orbitMenu(s.prev);else settings();
   return;
  }
  if(dest==='stopClock'&&modal?.timing){
   const s=modal.timing;
   if(s.set){modal.stops=s.set;return inspectStop(s.n)}
   return stopMenu(s.section);
  }
  if(dest==='stopResults'&&modal?.stops)return reviewStops(modal.stops);
  if(dest==='settings')settings();
  else if(dest==='pause')pause();
  else if(dest==='recap')recap(summary,true);
  else if(dest==='list')recordPage(listIndex);
  else home();
  return;
 }
 if(view==='pause'){resume();return}
 if(view==='recap'){if(archivedView)command('backlist');else home();return}
 if(active())pause();
}
function peeled(){
 const changed=game&&game.key!==signature(config);
 return changed?'视角设置恢复训练后生效。项目和训练规则下轮生效。':'手感设置已保存。';
}
let soundIndex=0;
function localEvents(){
 const gun=weaponFor(config);
 return [
  ['shot'+gun.gun,'gun','开火 · '+gun.name],
  ['shield','hit','护盾命中'],['break','hit','破盾'],['body','hit','身体命中'],['head','hit','头部命中'],['down','hit','击倒'],
  ['eject','gear','卸下弹匣'],['insert','gear','装入弹匣'],['bolt','gear','上膛'],['rack','gear','拉机柄'],['draw','gear','拔枪'],
  ['aim','gear','开镜'],['lower','gear','收镜'],['zoom','gear','切换倍率'],['dry','gear','空仓'],['empty','gun','低弹量'],
  ['jump','self','起跳'],['land','self','落地'],['slide','self','滑铲'],['punch','gear','近战'],
  ...[0,1,2,3].map(i=>['step'+i,'foot','脚步 '+(i+1)])
 ];
}
function bankPage(index=0){
 const choices=localEvents(),[cue,,title]=choices[soundIndex];
 const clip=sound.local.get(cue),info=clip&&waveInfo(clip);
 const status=info?(info.frames/info.hz).toFixed(2)+' s　·　'+info.hz/1000+' kHz　·　'+(info.channels===1?'单声道':'立体声'):'未导入';
 const strict=sound.personalOnly;
 dialog('离线声源',strict?'只播放本机导入的单项原声。未导入的项目静音。':'正在使用脉场训练音效。素材为独立制作，与游戏声音有差异。',[
  ['soundToggle',strict?'改用训练音效':'仅用本机原声'],
  ['soundPick',info?'替换原声':'导入 WAV','A',true],
  ...(info?[['soundTry','试听原声','X'],['soundErase','移除此项']]:[]),
  ['back','返回音频设置','B']
 ],`<div class="soundChooser"><label for="personalCue">声音事件　${key('LB')} ${key('RB')}</label><select id="personalCue" aria-label="声音事件">${choices.map(([k,b,label],i)=>`<option value="${i}" ${i===soundIndex?'selected':''}>${label}${sound.local.has(k)?'　✓':''}</option>`).join('')}</select><b>${status}</b>
 <input type="file" id="personalFile" hidden accept="audio/wav,.wav">
 <small>PCM 16 位 WAV，单条不超过 4 秒。仅保存到本机，切换武器后可分别导入开火声。原版全套声音请用 Apex 靶场。</small></div>`,'settings',index);
 $('.modal').classList.add('soundModal');
 $('#personalCue').onchange=e=>{soundIndex=+e.target.value;bankPage(1)};
 $('#personalFile').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return;
  if(file.size>1536*1024){toast('请选不超过 4 秒的 PCM 16 位 WAV');return}
  try{
   const bytes=await file.arrayBuffer();
   if(!waveInfo(bytes)){toast('仅支持 16–96 kHz、单声道或双声道的 PCM 16 位 WAV。',3500);return}
   await sound.changeLocal(cue,bytes);save('personalFiles',true);
   sound.choosePersonal(true);save('trainingAudio',false);
   if($('#personalCue'))bankPage(2);
   toast('已保存 · '+title);
  }catch{toast('未能保存音频，请检查本地存储空间。')}
 };
}
function switchCue(n){
 soundIndex=(soundIndex+n+localEvents().length)%localEvents().length;
 bankPage(1);
}
function bankCommand(op){
 if(op==='soundBank'){
  bankPage(1);
  const picker=$('#personalFile');
  sound.loadLocal().then(()=>{if(picker===$('#personalFile')&&!picker.dataset.open&&sound.local.size)bankPage(1)}).catch(()=>toast('音频库暂时无法读取。'));
  return;
 }
 if(!$('#personalCue'))return;
 const [cue,bus]=localEvents()[soundIndex];
 if(op==='soundToggle'){
  sound.choosePersonal(!sound.personalOnly);save('trainingAudio',!sound.personalOnly);
  bankPage();
 }else if(op==='soundPick'){
  const picker=$('#personalFile');picker.dataset.open='1';pickFile(picker,toast);
 }
 else if(op==='soundTry'){
  if(!sound.previewLocal(cue,bus))toast('请检查该项音量和原声文件。');
 }else if(op==='soundErase'){
  dialog('移除这项原声？','仅从脉场删除本地副本，原文件保持不变。',[['soundBank','取消','B',true],['soundConfirm','移除']],'','settings');
 }
}


function command(cmd){
 if(cmd==='soundConfirm'){
  sound.changeLocal(localEvents()[soundIndex][0],null).then(()=>{
   save('personalFiles',sound.local.size>0);
   if(view==='dialog')bankPage(1);
  }).catch(()=>toast('未能移除原声。'));return;
 }
 if(cmd.startsWith('sound'))return bankCommand(cmd);
 if(cmd==='native'){rangePage();return}
 if(cmd.startsWith('range:')){station?.handle(cmd.slice(6));return}
 if(cmd.startsWith('bench:'))return workshop.handle(cmd.slice(6));
 const [op,value]=cmd.split(':'),i=Number(value);
 again=0;
 switch(op){
 case 'listen':{
  const audible=sound.audition(value,weaponFor(config));
  if(sound.personalOnly){
   toast(audible?'正在试听本机原声':'没有可播放的原声。请检查「离线声源」和音量。');break;
  }
  toast(audible?(value==='foot'?config.mono?'五步 · 单声道':'脚步 · 从左到右':value==='gun'?'试听 · '+weaponFor(config).name:'护盾、破盾、身体、头部、击倒'):'请检查主音量和分项音量');
  break;
 }
 case 'full':send('full');break;
 case 'quit':
  dialog('退出脉场？',game?'退出后，未结算的本轮进度将丢失。':'手感设置和已保存的训练记录会保留。',[['back','取消','B',true],['close','退出程序']],'',view);break;
 case 'close':commit();send('close');break;
 case 'home':home();break;case 'back':back();break;
 case 'start':begin();break;case 'repeat':begin(true);break;
 case 'pause':pause();break;case 'finish':finish();break;case 'resume':resume();break;
 case 'settings':runSettings=view==='pause';moveTo(tab,scopeLayer<0?line:0);break;
 case 'tab':moveTo(i);break;
 case 'branch':parents.push([tab,line,scopeLayer]);settings(i,0,-1);break;
 case 'scopes':
  if(scopeLayer<0)parents.push([tab,line,scopeLayer]);
  settings(4,i?0:2,i?1:0);break;
 case 'pick':set(value,Number(cmd.split(':')[2]));break;
 case 'wideSettings':{
   if(view!=='settings')break;
   set('wideSettings',1-config.wideSettings);break;
  }
 case 'number':levelEdit(value);break;
 case 'setnumber':putNumber(value);break;
 case 'delta':inputStep(value==='up'?1:-1);break;
 case 'audit':audit();break;
 case 'school':manualOnly=false;lap=[];school();break;
 case 'lesson':if(view==='school'&&i>=0&&i<courses.length)school(i);break;
 case 'courseLevel':if(view==='school')school(course,tier+i);break;
 case 'unassist':if(config.targetComp){manualOnly=!manualOnly;school(course,tier)}else toast('目标补偿已关闭。可在「手感调校」中开启。');break;
 case 'orbit':orbitMenu();break;
 case 'orbitRun':if(view==='orbit'&&i>=0&&i<labNames.length)startPractice(i+labStart,0,false);break;
 case 'practice':if(view==='school')startPractice();break;
 case 'debrief':if(view==='review3')openPlayback();break;
 case 'movie':if(view==='film3')reviewCache.player.togglePlay();break;
 case 'movieSpeed':if(view==='film3')reviewCache.player.rateNext();break;
 case 'clipSelect':if(view==='film3'&&Number.isInteger(i)&&i>=0&&i<reviewCache.player.list.length){reviewCache.player.pick(i);openPlayback()}break;
 case 'testElse':if(view==='film3')transferTest();break;
 case 'polish':if(view==='film3')practiceSlice();break;
 case 'cancelSlice':if(view==='pause'&&game?.lesson?.slice){reviewCache.tries=[];openPlayback()}break;
 case 'repeatLesson':repeatLesson();break;
 case 'swapLesson':if(config.targetComp)repeatLesson(true);break;
 case 'leaveLesson':school(course,tier);break;
 case 'progress3':progressPage();break;
 case 'inspectCourse':if(view==='progress3'&&i>=0&&i<courses.length)school(i);break;
 case 'newBatch':
 case 'workWeak':{
  const n=op==='newBatch'?0:nextCourse(trainingRows());
  course=n;tier=planned();lap=[];startPractice();break;
 }
 case 'nextLesson':
  if(lastRound?.valid){
   const parts=thisLap();
   if(parts.every(Boolean)){progressPage(true);break}
   const n=parts.findIndex((r,i)=>i>course&&!r);
   course=n<0?parts.findIndex(r=>!r):n;tier=planned();startPractice();
  }else if(lastRound)repeatLesson();break;
 case 'turnOpen':case 'turnWorst':case 'turnAgain':case 'turnPoint':case 'turnCompare':
  turnCommand(op,i);break;
 case 'zoneBench':case 'crossSight':case 'crossSpeed':case 'crossDistance':case 'crossMode':case 'crossRun':
  crossingCommand(op,i);break;
 case 'pace':
  if(runSettings){toast('请先结束当前训练，再进入横移试跟。');break}
  begin(false,true);count=0;document.body.dataset.view=view='run';
  if(!p.source)toast('连接手柄后可试跟。按 Esc 返回设置。');
  break;
 case 'stops':stopMenu(Number.isInteger(i)?clamp(i,0,stopGroups.length-1):0);break;
 case 'timeOpen':case 'timeRun':case 'timeView':case 'timeAngle':case 'timePress':
  timingCommand(op,i);break;
 case 'runStops':startStops(i);break;
 case 'repeatStops':if(modal?.stops)startStops(modal.stops.index,modal.stops.single);break;
 case 'inspectStop':inspectStop(i);break;
 case 'stopFocus':
  if(modal?.stops&&Number.isInteger(modal.trialIndex)){
   const set=modal.stops;
   startStops(set.index,set.results[modal.trialIndex].target);
  }
  break;
 case 'spin':
  if(runSettings){toast('请先结束当前训练，再从手感调校进入空场。');break}
  begin();game.startTrial();count=0;document.body.dataset.view=view='run';
  if(!p.source)toast('连接手柄并水平推满视角杆。按 Esc 返回设置。');
  break;
 case 'film':
  dialog('录像测转速','',[['takefilm','测量 2.4 秒','A',true],['savefilm','应用读数'],['browsefilm','更换录像','X'],['back','返回','B']],clipView(),'settings');
  film=new ClipReview($('#clipReview'),config,!!i,focus);break;
 case 'browsefilm':film?.browse();break;
 case 'takefilm':film?.measure();break;
 case 'flipfilm':film?.flip();break;
 case 'savefilm':
  if(film?.proposal){
   const {key,scale}=film.proposal;
   set(key,scale);settings();toast('已应用转速校正，游戏分镜数值保持不变。');
  }else toast('暂无有效读数，请选取匀速片段重测。');
  break;
 case 'trimzero':set('trim'+config.optic,1000);toast(optics[config.optic]+' 已恢复默认校正');break;
 case 'armory':workshop.open(view);break;
 case 'recommend':
  locker.manual=false;locker.follow(config,drills[config.drill][4]);changed('weapon');settings();
  toast('已恢复跟随项目　·　'+weapons[config.weapon].name);break;
 case 'trace':workshop.trace(view);break;
 case 'resolution':customScreen();break;
 case 'submitres':applyScreen();break;
 case 'resMore':case 'resLess':changeScreen(i,op==='resMore'?1:-1);break;
 case 'video':settings(8,0);break;
 case 'bindwizard':case 'bindredo':setupWizard();break;
 case 'bindundo':if(wizard?.buttons.length){wizard.buttons.pop();wizard.released=false;wizardStep()}break;
 case 'bindsave':if(wizard?.buttons.length===actions.length){
   const buttons=wizard.buttons;
   for(const [j,id] of actions.entries())config['bind_'+id]=buttons[j];
   config.layout=4;changed('layout');settings(2,0);toast('已应用自定义按键');
  }break;
 case 'import':settings(0,0);send('profile');break;
 case 'next':case 'prev':
  if(view==='home'||fmtCycle(value))moveChoice(value,op==='next'?1:-1);
  else set(value,config[value]+(op==='next'?1:-1)*valueStep(value));
  break;
 case 'drill':set('drill',i);home();break;
 case 'help':help();break;case 'profile':send('profile');break;
 case 'apply':case 'follow':{
  if(!preview||op==='follow'&&!completeProfile(survey))break;
  rememberAim(preview,op==='follow');preview=null;
  settings(0,0);toast(op==='follow'?'已启用启动同步。按 RT 可查看或撤销。':'已同步一次。可在「校准与方案」核对转速。',3400);break;
 }
 case 'unfollow':aimRule={...aimRule,follow:false};save('aimRule',aimRule);preview=null;settings(0,0);toast('已停止跟随，保留当前手感。');break;
 case 'undoAim':{
  const d=sameAim(aimRule.applied,config)&&restoreAim(config,aimRule.undo);
  if(!d){toast('设置已更改，保留当前手感。');break}
  Object.assign(config,d);preview=null;aimRule={};save('aimRule',aimRule);changed('all');commit();
  settings(0,0);toast('已撤销上次同步，停止跟随。');break;
 }
 case 'save':case 'load':slotPicker(op==='save');break;
 case 'get':
  if(!slots[i]){toast('该槽位暂无方案');break}
  for(const k of Object.keys(config))if(keep(k))config[k]=slots[i][k];
  syncConfig(config);
  changed('all');settings();toast('已切换到方案 '+(i+1));break;
 case 'put':
  if(slots[i])dialog('覆盖方案 '+(i+1)+'？','只更改当前方案。',[['write:'+i,'覆盖','A',true],['back','取消','B']],'','settings');
  else command('write:'+i);break;
 case 'write':slots[i]={...config};save('slots',slots);settings();toast('已保存到方案 '+(i+1));break;
 case 'probe':probeStart();break;
 case 'probeSwap':if(monitor)probeStart(!monitor.probe.right);break;
 case 'probeRetry':if(monitor)probeStart(monitor.probe.right);break;
 case 'gate':gateStart(config.stick!==1);break;
 case 'gateOther':case 'gateRetry':case 'gateKeep':case 'gateErase':gateAction(op);break;
 case 'center':startCenter();break;
 case 'zero':offsets(true);toast('已清除中心偏移及依赖它的外圈校正。');break;
 case 'turn':dialog('选择校准项目','先校准腰射满杆转速，再分别校准各瞄具。',[['hip','腰射','A',true],['ads','开镜 · '+optics[config.optic]],['back','返回','B']],'','settings');break;
 case 'hip':case 'ads':timeTurn(op==='ads');break;
 case 'dec':case 'inc':calculate(i,(op==='inc'?1:-1)*(i?10:1));break;
 case 'accepttime':if(turn?.valid){set(turn.key,turn.factor);settings();toast('整圈速度已校准')}else toast('圈数或总用时无效');break;
 case 'reset':dialog('恢复默认设置？','保留训练记录、个人方案、截图描点和摇杆中心，清除武器搭配记忆。',[['confirmreset','恢复默认','A',true],['back','取消','B']],'','settings');break;
 case 'confirmreset':aimRule={};save('aimRule',aimRule);workshop.book.clear();Object.assign(config,defaults);locker=new Locker(config);changed('all');settings(0,0);toast('已恢复默认设置');break;
 case 'history':recordPage();break;
 case 'review':if(history[i]){listIndex=i;recap(history[i],true)}break;
 case 'backlist':recordPage(listIndex);break;
 case 'remove':
  dialog('删除训练记录','删除后无法恢复，其他训练记录不受影响。',[['back','取消','B',true],['delete','确认删除']],'','recap');break;
 case 'delete':
  history=history.filter(h=>h!==summary);save('history',history);command('backlist');break;
 }
}
const fmtCycle=k=>!!fmt[k]||bounds[k]?.[1]===1||k==='vibrate';
const navKeys={ArrowLeft:B.left,ArrowRight:B.right,ArrowUp:B.up,ArrowDown:B.down,Enter:B.a,Space:B.a,Escape:B.b,KeyQ:B.lb,KeyE:B.rb,KeyY:B.y,KeyX:B.x,KeyH:B.back,KeyG:B.ls,KeyT:B.rs};
function navigate(k,boost=false){
 if(!k)return;
 document.body.classList.remove('mouse');again=0;
 sound.open();if(!(k&(B.a|B.start)))sound.play({kind:'nav'});
 if(k&B.b){back();return}
 const axis=k&B.up?-1:k&B.down?1:0,h=k&B.left?-1:k&B.right?1:0,side=k&B.lb?-1:k&B.rb?1:0,confirm=k&(B.a|B.start);
 if(view==='dialog'&&modal?.turnSheet){
  const s=modal.turnSheet;
  if(side)turnCommand('turnCompare',1-s.index);
  else if(h)turnCommand('turnPoint',s.selected+h);
  else if(k&B.x)turnCommand('turnWorst');
  else if(k&B.back)back();
  else if(confirm)turnCommand('turnAgain');
  return;
 }
 if(view==='dialog'&&modal?.crossing){
  const trial=modal.crossing;
  if(k&B.back)turnCommand('turnOpen',Math.max(0,modal.crossRows.findIndex(r=>r.review)));
  else if(side)crossingCommand('crossDistance',trial.distance+side);
  else if(h)crossingCommand('crossSpeed',trial.speed+h);
  else if(k&B.x)crossingCommand('crossMode',trial.mode+1);
  else if(k&B.y)crossingCommand('crossSight');
  else if(confirm)crossingCommand('crossRun');
  return;
 }
 if(view==='dialog'&&modal?.timing){
  const choice=modal.timing;
  if(side)timingCommand('timeAngle',choice.angle+side);
  else if(h)timingCommand('timePress',choice.press+h);
  else if(k&B.y)timingCommand('timeView');
  else if(confirm)timingCommand('timeRun');
  return;
 }
 if(view==='dialog'&&modal?.stopMenu&&(k&B.x)){timingCommand('timeOpen');return}
 if(view==='dialog'&&modal?.stops){
  const at=modal.trialIndex;
  if(!Number.isInteger(at)&&(k&B.x)){inspectStop(stopOutlier(modal.stops.results));return}
  if(Number.isInteger(at)&&(k&B.x)){timingCommand('timeOpen');return}
  if(Number.isInteger(at)&&(side||h)){inspectStop(at+(side||h));return}
 }
 if(monitor&&k&(B.x|B.y)){probeStart(k&B.x?!monitor.probe.right:monitor.probe.right);return}
 if(sweep&&k&(B.x|B.y)){gateAction(k&B.x?'gateOther':'gateRetry');return}
 if(view==='dialog'&&$('#personalCue')){
  if(side||h){switchCue(side||h);return}
  if(k&B.x){bankCommand('soundTry');return}
 }
 if(station){station.pad(axis,h,side,!!confirm);return}
 if(view==='armory'||view==='trace'){workshop.pad(k,axis,h,side,!!confirm,boost);return}
 if(view==='school'){
  if(k&B.back){progressPage();return}
  if(k&B.x){orbitMenu();return}
  if(k&B.y){command('unassist');return}
  if(h||side){if(h)school((course+h+courses.length)%courses.length);else school(course,tier+side);return}
  if(axis)focus(nav+axis,true);
  if(confirm)command($('#ui .navFocus')?.dataset.cmd||'practice');
  return;
 }
 if(view==='progress3'&&k&B.x){command('newBatch');return}
 if(view==='orbit'){
  if(k&B.x){command('zoneBench');return}
  if(axis||h)focus(nav+(axis*2||h),true);
  if(confirm)command($('#ui .navFocus')?.dataset.cmd||'orbitRun:0');
  return;
 }
 if(view==='film3'){
  const pb=reviewCache.player;
  if(k&B.rs){transferTest();return}
  if(k&B.x){pb.togglePlay();return}
  if(k&B.y){pb.rateNext();return}
  if(side){pb.pick(pb.slot+side);openPlayback();return}
  if(h){pb.seek(pb.position+h*(boost?6:1));return}
  if(axis)focus(nav+axis,true);
  if(confirm)command($('#ui .navFocus')?.dataset.cmd||'polish');
  return;
 }
 if(view==='review3'){
  if(k&B.rs){openPlayback();return}
  if(k&B.x){repeatLesson();return}
  if(k&B.y){command('swapLesson');return}
  if(k&B.back){progressPage();return}
 }
 if(view==='home'){
  if(k&B.rt){command('import');return}
  if(k&B.lt){rangePage();return}
  if(k&B.rs){command('school');return}
  if(k&B.ls||(nav===1&&confirm)){command('armory');return}
  if(k&B.y){command('settings');return}
  if(k&B.x){command('history');return}
  if(k&B.back){help();return}
  if(confirm){begin();return}
  if(axis){choose(nav+axis);return}
  if(side||(h&&!nav)){command('drill:'+((config.drill+(side||h)+6)%6));return}
  if(h&&nav)moveChoice(quick[nav-1][0],h);
 }else if(view==='settings'){
  if(k&B.y){command('wideSettings');return}
  if(side){moveTo(tabOrder[(tabOrder.indexOf(tab)+side+tabOrder.length)%tabOrder.length]);return}
  if(axis){selectRow(line+axis);return}
  const name=rowsNow[line][0];
  if(name[0]==='@'){if(confirm)command(name.slice(1));return}
  if((h||confirm)&&blocked(name,config)){toast(blocked(name,config));return}
  if(h||confirm){
   if(fmtCycle(name))moveChoice(name,h||1);
   else if(h)set(name,config[name]+h*valueStep(name)*(boost?10:1));
   else levelEdit(name);
  }
 }else if(view==='list'){
  if(axis||side)listFocus(listIndex+(axis||side*6));
  if(confirm)command('review:'+listIndex);
 }else{
  if($('#directValue')&&h){inputStep(h,boost);return}
  if(film){
   if(k&B.x){film.browse();return}
   if(k&B.y){film.flip();return}
   if(h||side){film.step((h*.1+side)*(boost?10:1));return}
  }
  if(view==='dialog'&&side&&$('.ratebox')){
   const box=$('.ratebox');box.scrollBy(0,side*Math.max(60,box.clientHeight-51));return;
  }
  if(view==='dialog'&&$('#screenForm')&&(h||side)){changeScreen(side?0:1,(h||side)*(boost?32:1));return}
  if(view==='dialog'&&wizard&&k&B.x){setupWizard();return}
  if(view==='dialog'&&turn){
   if(h)calculate(1,h*(boost?100:10));
   if(side)calculate(0,side);if(h||side)return;
  }
  if(view==='pause'&&game?.lesson&&(k&B.x)){repeatLesson();return}
  if(view==='pause'&&(k&B.y)){if(!game?.lesson)command('settings');return}
  if((view==='pause'||view==='recap'&&!archivedView)&&k&B.x&&game){begin(true);return}
  if(view==='pause'&&k&B.start){resume();return}
  if(axis||h)focus(nav+(axis||h),true);
  if(confirm){
   const b=$('#ui .navFocus');if(b?.dataset.cmd)command(b.dataset.cmd);
  }
 }
}
function menuInput(dt){
 if(view==='binding'){readBind();return}
 if(view==='dialog'&&wizard&&!wizard.released){if(!p.buttons&&!p.edge)wizard.released=true;lastAxis=0;return}
 const b=p.buttons,e=p.edge;
 let dir=b&15;
 if(!dir&&!sweep&&!monitor&&Math.max(Math.abs(p.lx),Math.abs(p.ly))>.67)dir=Math.abs(p.ly)>Math.abs(p.lx)?(p.ly>0?B.up:B.down):(p.lx>0?B.right:B.left);
 const waited=now>=nextAxis;
 if(dir!==lastAxis){axisStart=now;nextAxis=now+365}
 let edge=e&~15;
 if(!edge&&dir&&(dir!==lastAxis||waited||e&dir)){
  edge=dir;if(dir===lastAxis)nextAxis=now+(now-axisStart>1100?57:104);
 }
 lastAxis=dir;
 if(view==='settings'){
  if(dir||edge&~B.a)resetPoint();
  else if(cursorStep(dt,edge))return;
 }
 if(edge)navigate(edge,!!(b&B.rt));
}
function lock(){
 if(active()&&!document.pointerLockElement){
  try{$('#sky').requestPointerLock()?.catch(()=>{})}catch{}
 }
}
function loseFocus(){
 sound.quiet();
 if(view==='film3'&&reviewCache.player.playing)reviewCache.player.togglePlay();
 film?.interrupt();station?.video.pause();stopRumble();vent();again=0;
 if(view==='binding'){settings();toast('录入中断，未改动原方案。')}
 if(center||sweep||monitor){settings();toast('窗口失焦，校准已取消。')}
 if(active())pause('窗口失焦，训练已暂停。');
}
function bindings(){
 document.body.classList.add('mouse');
 document.addEventListener('pointermove',e=>{
  if(view!=='settings'||!e.isTrusted)return;
  resetPoint();
  const item=e.target.closest('[data-row]');
  if(item&&+item.dataset.row!==line&&!e.buttons)selectRow(+item.dataset.row,false);
 });
 document.addEventListener('focusin',e=>{
  if(view!=='settings')return;
  const item=e.target.closest('[data-row]');
  if(item&&+item.dataset.row!==line)selectRow(+item.dataset.row,false);
 });
 document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-cmd]');
  if(!button||button.disabled)return;
  const row=button.closest('[data-row]');if(row)selectRow(+row.dataset.row,false);
  if(e.isTrusted&&e.detail>0)document.body.classList.add('mouse');
  sound.open();if(!button.dataset.cmd.startsWith('listen:'))sound.play({kind:'click'});command(button.dataset.cmd);
  if(!p.source)lock();
 });
 document.addEventListener('contextmenu',e=>{
  e.preventDefault();const k=e.target.closest('[data-choice]')?.dataset.choice;
  if(k!=null&&view==='home')moveChoice(k,-1);
 });
 document.addEventListener('input',e=>{
  const k=e.target.dataset.slider;
  if(k){selectRow(+e.target.closest('[data-row]').dataset.row,false);set(k,+e.target.value)}
  if(e.target.closest('#turnForm'))calculate();
 });
 window.addEventListener('resize',()=>resize=true);
 window.addEventListener('blur',loseFocus);
 window.addEventListener('focus',()=>{resting=false;resize=true;prevNow=0;send(active()?'fast':'idle')});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus();else resize=true});
 window.addEventListener('pagehide',()=>{station?.close();film?.close();commit()});
 window.addEventListener('keydown',e=>{
  if(e.code==='F11'){e.preventDefault();if(!e.repeat)send('full');return}
  if(e.target.type==='number'&&e.code!=='Escape'&&(station||e.code!=='Enter'))return;
  if(view==='settings'&&e.code.startsWith('Arrow')&&e.target.type!=='range')resetPoint();
  if(e.altKey||e.metaKey)return;
  if(view==='home'&&e.code==='F4'&&!e.altKey&&!e.repeat){e.preventDefault();command('import');return}
  if(view==='home'&&e.code==='F6'&&!e.repeat){e.preventDefault();rangePage();return}
  if(e.target.id==='personalCue'&&e.code!=='Escape')return;
  if(station&&e.target.closest?.('video')&&e.code!=='Escape')return;
  if(!active()){
   if(e.code==='Tab')return;
   if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.matches('button:focus-visible'))return;
   if(e.target.type==='range'&&e.code.startsWith('Arrow'))return;
   const k=navKeys[e.code];if(k){e.preventDefault();if(!e.repeat||k<16)navigate(k,e.shiftKey);if(!p.source)lock()}
   return;
  }
  e.preventDefault();
  if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)pause();return}
  if(e.code==='KeyV'){resetAngle();return}
  if(!e.repeat){held.add(e.code);pressed.add(e.code)}
 });
 window.addEventListener('keyup',e=>held.delete(e.code));
 window.addEventListener('mousedown',e=>{
  if(active()){lock();held.add('Mouse'+e.button);pressed.add('Mouse'+e.button)}
 });
 window.addEventListener('mouseup',e=>held.delete('Mouse'+e.button));
 window.addEventListener('mousemove',e=>{
  if(active()){
   if(document.pointerLockElement||!p.source&&e.buttons){mx+=e.movementX;my+=e.movementY}
  }else if(e.movementX||e.movementY)document.body.classList.add('mouse');
 });
 document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&active()&&!p.source)pause('鼠标已释放，点击继续后再次锁定。')});
 bridge?.addEventListener('sharedbufferreceived',event=>input.setBuffer(event.getBuffer()));
 bridge?.addEventListener('message',({data:m})=>{
  if(m.kind==='blur'){resting=true;loseFocus()}
  else if(m.kind==='focus'){resting=false;resize=true;prevNow=0}
  else if(m.kind==='ready'){
   if(legacyCandidate(incoming,config))send('repair');else send('survey');
   changed('all');
  }else if(m.kind==='repair'&&view==='home'&&repairBank(incoming,config,m.values)){
   commit();home(nav);toast('已校正旧版导入的高级视角参数，普通档位保持不变。',3400);
  }
  else if(m.kind==='rangeClient')station?.launched(!!m.ok);
  else if(m.kind==='survey')surveyProfile(m.values);
  else if(m.kind==='profile')previewProfile(m.values);
  else if(m.kind==='fullscreen'){$('header [data-cmd=full] span').textContent=m.value?'窗口':'全屏';resize=true}
 });
 send('ready');
}

function fail(e){
 $('#failure').hidden=false;$('#failure code').textContent=String(e?.message||e).slice(0,320);
 send('idle');document.body.dataset.view='error';
}
let meterAt=-1,rendered=0,pulseAt=0;
function frame(stamp){
 now=stamp;
 const dt=clamp((stamp-(prevNow||stamp))/1000,0,.1);prevNow=stamp;
 if(savedAt&&performance.now()>=savedAt)commit();
 if(document.hidden||resting)return;
 // Estimate the actual refresh cadence before reducing resolution. A 60 Hz
 // display should not be treated as a slow GPU on a fast desktop.
 if(dt>.001&&dt<.05&&sampling.length<74){
  sampling.push(dt);
  if(sampling.length===74){sampling.sort((a,b)=>a-b);displayHz=clamp(Math.round(1/sampling[16]),30,360)}
 }
 if(resize){
  hud.resize(arena.size(config.quality,!active(),active()?dynamic:1,config));
  resize=false;background=-800;
 }
 p=input.read(config);
 if(input.changed){
  offsets();device();
  if(active()&&wasPad){pause(p.source?'手柄已切换，确认后继续。':'手柄已断开，重新连接后继续。')}
  else if(active()&&p.source){wasPad=true;controllerCopy(game.c)}
  lastAxis=0;
 }
 if(active()){
  if(p.edge&B.start){pause();return}
  if(p.edge&B.back)resetAngle();
 }else{
  menuInput(dt);
  if(view==='settings'&&!config.wideSettings&&now-meterAt>32){meterAt=now;meter(config,p,input.step,sound)}
  if(center)sampleCenter();
  if(sweep)gateTick();
  if(monitor)probeTick();
  if(again&&view==='recap'){
   if(now<again)$('#nextTime').textContent=Math.ceil((again-now)/1000)+' 秒后自动再练';
   else begin();
  }
 }
 if(!active()){
  if(film||station||monitor||view==='settings')return;
  if(view==='film3'){reviewCache.player.tick(dt);return}
  if(view==='armory'||view==='trace'){workshop.refresh(p.rx,dt,p.ry);return}
  if(now-background>=(view==='home'?1000/24:125)){
   const elapsed=Math.min((now-background)/1000,.12);background=now;
   arena.draw(game&&(view==='pause'||view==='recap')?game:null,now/1000,elapsed);
  }
  return;
 }
 if(view==='count'){
  const before=Math.ceil(count);
  count=Math.max(0,count-dt);
  if(count===0){document.body.dataset.view=view='run';sound.play({kind:'go'})}
  else if(Math.ceil(count)<before)sound.play({kind:'tick'});
 }else if(view==='run'){
  const mouse=!!(mx||my||held.has('Mouse0')||held.has('Mouse2')||pressed.has('Mouse0')||pressed.has('Mouse2')||document.pointerLockElement&&!p.source);
  advanceInput(game,input,p,dt,held,pressed,mx,my,mouse);
  sound.motion(game);
  for(const e of game.fx){
   if(e.kind==='hit'||e.kind==='down'){hud.accept(e,game);arena.impact(e)}
   if(e.kind==='fire'&&!mouse)rumble(e.gain||.5);
   sound.play(e,game);
  }
  game.fx.length=0;
  if(game.trial?.series?.done){reviewStops();return}
  if(game.done){finish();return}
 }
 pressed.clear();mx=my=0;
 const cap=caps[config.fps],cadence=cap?1000/cap:0;
 const elapsed=now-rendered;
 if(cap&&now+1<pulseAt&&elapsed<100)return;
 if(cap)pulseAt=Math.max(now-cadence*.9,pulseAt||now)+cadence;
 else pulseAt=0;
 rendered=now;
 arena.draw(game,game.time,Math.min(.07,elapsed/1000));
 hud.draw(game,arena,count,fps);
 frames++;
 if(now-frameInfo>830){
  fps=Math.round(frames*1000/(now-frameInfo));frames=0;frameInfo=now;
  const target=Math.min(displayHz,cap||110,140);
  if(config.dynamic&&config.quality>0&&view==='run'){
   const next=clamp(dynamic+(fps<target*.79?-.075:fps>target*.958?.035:0),.65,1);
   if(Math.abs(next-dynamic)>.01){dynamic=next;arena.size(config.quality,false,dynamic)}
  }
 }
}
function tick(t){
 try{frame(t);requestAnimationFrame(tick)}catch(e){fail(e)}
}
try{
 arena=new Arena($('#sky'));
 $('#sky').addEventListener('webglcontextlost',e=>{e.preventDefault();loseFocus();toast('显示设备连接中断，等待恢复。',5500)});
 $('#sky').addEventListener('webglcontextrestored',()=>{resize=true;toast('显示已恢复')});
 workshop=new Workshop({config,get locker(){return locker},arena,toast,save,screen,home,settings,changed,matchTest,get view(){return view}});
 bindings();home();device();changed('all');
 if(read('pendingReview',false)===true)rangePage();
 arena.draw(null,0,.001);$('#boot').hidden=true;
 /* QA_ENTRY */
 requestAnimationFrame(tick);
}catch(e){fail(e)}

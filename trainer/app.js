import {B,options,optics,curves,bounds,defaults,applyPreset,sanitize,syncConfig,updateSetting,fromProfile,clamp,Input,blank,mapPlay,advanceInput} from './controls.js';
import {actions,pads,labelKey,layoutFor,legacyCandidate,repairBank,lookTitle,lookStick,turnRate} from './controls.js';
import {Drill,drills,weapons,ranges,lengths,paceAt} from './simulation.js';
import {Arena} from './arena.js';
import {courses,sets,labNames,labStart,attemptLimit,practiceRun,routeKey,newRoute,advanceLevel,nextCourse,validAttempt,sessionResult} from './mastery.js';
import {cutoff} from './contact.js';
import {Playback,cloneSegment,segmentStats} from './debrief.js';
import {Sound,Hud,clock} from './hud.js';
import {levels,caps,key,button,configPage,display,sections,meter,visibleSettings,syncRow,valueStep,tabOrder,numericFactor,timing,mapping,fmt,blocked,describe,shownValue} from './settings.js';
import {matchResolution,groups,resolution,ratios,compatible,allowed,zoomRatio,fov43,opticScalar,scopeIndex} from './sights.js';
import {weaponFor,loadPath,tunedPaths} from './armory.js';
import {Locker,stepped,keep,carry,steady,signature} from './loadout.js';
import {Workshop} from './workshop.js';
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
 catch{toast('本机存储空间不足，这次修改只在当前窗口有效。');return false}
}
const incoming=read('config',{}),config=sanitize(incoming),sound=new Sound(),input=new Input(),hud=new Hud($('#hud'));
sound.configure(config);
let locker=new Locker(config,read('equipment',null)),workshop;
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
const active=()=>view==='run'||view==='count',slot=p=>p.source+'_'+p.slot;
function device(){
 const el=$('#deviceStatus');
 el.classList.toggle('ok',!!p.source);
 el.innerHTML=`<i></i>${p.source?(p.source==='XInput'?'XInput · '+(p.slot+1)+' 号手柄':'标准手柄已连接'):'等待手柄 · 键鼠可用'}`;
}
function offsets(clear=false){
 const d=clear?{}:read('offset.'+slot(p),{});
 for(const k of ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'])config[k]=Number.isFinite(d[k])?clamp(d[k],-150,150):0;
 if(clear&&p.source)save('offset.'+slot(p),{});
}
function commit(){
 savedAt=0;
 const value={...config};
 for(const k of ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'])delete value[k];
 save('config',value);save('equipment',locker.snapshot());
}
function changed(k){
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
function screen(name,body='',index=0){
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
 <div class="cta">${homeBtn('start','开始训练','A',true)}${homeBtn('settings','手感调校','Y')}</div>
 <div class="direct"><button class="schoolLink" data-cmd="school">${key('RS')}猎杀专项</button><button data-cmd="armory">${key('LS')}武器库</button><button data-cmd="video">视频设置</button><button data-cmd="import">读取本机设置</button></div>
 <aside class="sceneTag"><span class="caps">INPUT PROFILE</span><b>${preset(c)}</b>死角 ${c.dead}%　·　腰射 ${fov43(c)}°</aside>
 <div class="modes">${drills.map(([s],i)=>`<button class="tile ${i===c.drill?'chosen':''}" aria-pressed="${i===c.drill}" data-cmd="drill:${i}"><span class="row">${ic(icons[i])}<span class="serial">${num(i+1)}</span></span><b>${s}</b></button>`).join('')}</div>
 <div class="hintbar"><span>${key('LB')+key('RB')}切换项目</span><span>${key('↑ ↓')+key('← →')}调整配置</span><button data-cmd="history">${key('X',true)}训练记录</button><button data-cmd="help">${key('查看')}按键说明</button><span class="spacer"></span><span>本地训练　/　v2.5</span></div>
 </section>`,f);
 choose(f);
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
 locker.pick(config,k,clamp(Math.round(v),...bounds[k]));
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
 const n=config[k]/factor;
 dialog(title,'输入 '+a/factor+' 到 '+b/factor+' 之间的数值。',[['setnumber:'+k,'应用','A',true],['back','取消','B']],
 `<div class="inline" id="directValue"><button data-cmd="delta:down" aria-label="减少">−</button><input type="number" data-bind="${k}" min="${a/factor}" max="${b/factor}" step="${1/factor}" value="${n}" aria-label="${title}"><button data-cmd="delta:up" aria-label="增加">＋</button></div>`,'settings');
 const box=$('#directValue input');box.focus();box.select();
}
function inputStep(dir,boost=false){
 const input=$('#directValue input');if(!input)return;
 const k=input.dataset.bind,f=numericFactor(k);
 input.value=clamp(Math.round(+input.value*f)+dir*(boost?10:1),...bounds[k])/f;
}
function putNumber(k){
 const input=$('#directValue input');if(!input||input.dataset.bind!==k)return;
 const f=numericFactor(k),z=+input.value*f;
 if(!input.value||!Number.isFinite(z)||z<bounds[k][0]||z>bounds[k][1]||Math.abs(z-Math.round(z))>1e-6){toast('请核对范围和小数位数。');return}
 set(k,Math.round(z));settings();
}


const directions=['瞄准','开火','跳跃','蹲下 / 滑铲','换弹','换枪','冲刺 / 开镜切倍率','近战攻击','切换射击模式'];
function setupWizard(){
 if(!p.source){toast('请先连接手柄，也可以逐项修改按键。');return}
 wizard={device:slot(p),buttons:[],released:false};wizardStep();
}
function wizardStep(){
 const n=wizard.buttons.length;
 if(n===actions.length){
  dialog('确认按键方案','应用后只修改脉场。随时可在按键布局里换回预设。',[['bindsave','应用自定义布局','A',true],['bindredo','重新录入','X'],['back','取消','B']],
   '<div class="binds">'+directions.map((s,i)=>'<div class="split"><span>'+s+'</span><b>'+labelKey(B[pads[wizard.buttons[i]]])+'</b></div>').join('')+'</div>','settings');
  return;
 }
 screen('binding',`<section class="sheet modal keyWizard"><div class="eyebrow">手柄按键　/　${n+1} · ${actions.length}</div>
 <h2>按下「${directions[n]}」对应的键</h2>
 <p class="sub">每次只按一个键，松开后继续。支持十字键、左右扳机、肩键与摇杆按下。菜单键或查看键取消。</p>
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
 if(down.length!==1){toast('松开后只按一个键');return}
 const i=wizard.buttons.indexOf(down[0]);
 if(i!==-1){toast('这个键已经用于'+directions[i]+'，请换一个键。');return}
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
}
function dialog(title,desc,items,detail='',back='home',idx=0){
 modal={back};
 screen('dialog',`<section class="sheet modal"><div class="eyebrow">PULSE RANGE</div><h2>${title}</h2>
  ${desc?`<p class="sub">${desc}</p>`:''}${detail}<div class="stacked">${items.map(v=>button(...v)).join('')}</div></section>`,idx);
}
function help(){
 dialog('按键说明','首页按右杆 / T 进猎杀专项，按 X 对照绕靶，按查看键 / H 看专项成绩。冲刺后蹲伏进入滑铲，再起跳即可滑跳。',[['back','知道了','B',true]],
 `<div class="binds">${mapping(config).map(([s,k,m])=>`<div class="split"><span>${s}</span><b>${k}　/　${m}</b></div>`).join('')}</div>`,view);
}
function previewProfile(data){
 if(view!=='settings')return;
 preview=fromProfile(data,config);
 if(!preview){toast('没有找到可读的手柄参数。可用预设和整圈计时手动校准。');return}
 const d=preview;
 dialog('应用本机手柄设置？','只读本机设置，保留训练器的校准值。请核对普通档位与高级分镜两个开关。',[['apply','应用到脉场','A',true],['back','取消','B']],
 `<div class="binds"><div class="split"><span>生效设置</span><b>${lookTitle(d)}</b></div><div class="split"><span>准星 / 扳机键盲区</span><b>${display('accent',d.accent,d)} / ${display('triggerMode',d.triggerMode,d)}</b></div>
 <div class="split"><span>视野死角 / 腰射视角</span><b>${d.dead}%　/　${fov43(d)}°</b></div>
 <div class="split"><span>满杆腰射 / ${optics[d.optic]}</span><b>${+steady(d,false).toFixed(1)} / ${steady(d,true).toFixed(1)} °/s</b></div>
 <div class="split"><span>按键方案</span><b>${Number.isFinite(data.gamepad_button_layout)&&data.gamepad_button_layout>=6?'自定义 · 保留当前映射':fmt.layout[d.layout]}</b></div>
 <div class="split"><span>自动冲刺 / 近战补偿</span><b>${fmt.autoSprint[d.autoSprint]} / ${fmt.meleeComp[d.meleeComp]}</b></div>
 <div class="split"><span>自定义视角控制</span><b>${d.alc?'开启':'关闭'}</b></div>
 <div class="split"><span>普通分镜 / 高级分镜</span><b>${d.alc?'停用':fmt.standardOptic[d.standardOptic]} / ${fmt.useOptic[d.useOptic]}</b></div>
 <div class="split"><span>训练分辨率</span><b>${display('res',d.res,d)} · ${fmt.fit[d.fit]}</b></div>
 ${d.standardOptic&&!d.alc?'<p class="sub">分镜档位　'+groups.map((s,i)=>s+' '+d['s'+i]).join('　')+'</p>':''}
 <p class="sub">${d.useOptic?'高级倍率　'+groups.map((s,i)=>s+' '+(d['o'+i]/100).toFixed(2)).join('　'):'分镜倍率关闭'}</p></div>`,'settings');
}

function customScreen(){
 const [w,h]=resolution(config);
 const values=[w||Math.round(innerWidth*devicePixelRatio),h||Math.round(innerHeight*devicePixelRatio)];
 dialog('自定义分辨率','只调整训练画面。在视频设置里选择拉伸、黑边或原大居中。',[['submitres','应用','A',true],['back','取消','B']],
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
  if(test&&now>=buzzTip){toast('未检测到可振动的手柄。请只连接一只支持振动的手柄。');buzzTip=now+2000}
 }
}
function slotPicker(writing){
 const buttons=slots.map((s,i)=>[`${writing?'put':'get'}:${i}`,`方案 ${i+1}　${s?preset(s)+' · FOV '+s.fov:'空'}`]);
 dialog(writing?'保存手感方案':'切换手感方案','保存视角、按键、倍镜与辅助参数，不改变训练项目和显示器设置。',[...buttons,['back','返回','B']],'','settings');
}
function startCenter(){
 if(!p.source){toast('请先连接手柄');return}
 center={device:slot(p),start:performance.now()+850,taps:[],values:[0,0,0,0]};
 dialog('请松开两根摇杆','将手柄平放。只测量当前手柄槽位，若摇杆明显移动会取消本次校准。',[['back','取消','B']],'<div class="centerRead">准备测量</div>','settings');
}
function sampleCenter(){
 const c=center;
 if(!c)return;
 if(!p.source||slot(p)!==c.device){settings();toast('手柄已断开，保留原校准');return}
 if(now<c.start)return;
 const sample=[p.lx,p.ly,p.rx,p.ry];
 if(sample.some(a=>Math.abs(a)>.15)){settings();toast('摇杆偏移超过 15%，请完全松手后重试。');return}
 c.taps.push(sample);
 for(let i=0;i<4;i++)c.values[i]+=sample[i];
 const remain=Math.max(0,2000-now+c.start);
 $('.centerRead').textContent='采样中　'+(remain/1000).toFixed(1)+' 秒';
 if(remain)return;
 const average=c.values.map(t=>t/c.taps.length);
 if(c.taps.length<24||c.taps.some(v=>v.some((n,i)=>Math.abs(n-average[i])>.04))){
  settings();toast('摇杆还在移动，请稍后重试。');return;
 }
 const data={};
 ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'].forEach((k,i)=>data[k]=Math.round(average[i]*1000));
 save('offset.'+c.device,data);Object.assign(config,data);settings();toast('中心位置已校准。若仍有漂移，可稍微加大视角死区。',3200);
}
function audit(){
 const c=config,stick=x=>lookStick({rx:x,ry:0,lx:x,ly:0},{...c,leftOffsetX:0,rightOffsetX:0,leftOffsetY:0,rightOffsetY:0});
 const inputs=[.25,.50,1].map(stick);
 const row=(label,d,ads,selected=false)=>{
  const speeds=inputs.map(st=>turnRate(d,st,+ads,9999).x);
  const full=speeds[2],t=full>0?(360/full).toFixed(2)+'s':'—';
  const scalar=ads?+opticScalar(d).toFixed(2)+'×':'—';
  return `<tr class="${selected?'active':''}"><th>${label}</th><td>${scalar}</td>${speeds.map(x=>'<td>'+x.toFixed(1)+'</td>').join('')}<td>${t}</td></tr>`;
 };
 const glass=allowed(c).map(i=>row(optics[i],syncConfig({...c,optic:i}),true,i===c.optic)).join('');
 dialog('转速核对',lookTitle(c)+'　·　'+fmt.scopeMode[c.scopeMode]+'　·　'+weapons[c.weapon].name,
 [['back','返回','B',true],...(runSettings?[]:[['spin','空场试转']]),['ads','校准 '+optics[c.optic]]],
 `<div class="ratebox" tabindex="0" aria-label="预计转速表"><table><thead><tr><th>瞄具</th><th>分镜</th><th>25%</th><th>50%</th><th>满杆</th><th>一圈</th></tr></thead><tbody>${row('腰射',c,false)}${glass}</tbody></table></div>
 <p class="sub">空场水平转速（度/秒），满杆为加速完成后。${optics[c.optic]} 画面放大 ${zoomRatio(c).toFixed(2)} 倍，单镜校正 ${c['trim'+c.optic]/10}%。${c.scopeMode===0?' 6×、10× 为估算。':''}</p><small class="pageHint">LB / RB 翻页</small>`,'settings');
 const box=$('.ratebox');
 if(box.scrollHeight>box.clientHeight){
  const tr=box.querySelector('tr.active');
  if(tr)box.scrollTop=Math.max(0,tr.offsetTop-box.offsetTop-(box.clientHeight-tr.clientHeight)*.5);
 }else $('.pageHint').hidden=true;
}
function timeTurn(ads){
 const turns=3,rate=steady(config,ads);
 if(rate<.001){toast('满杆转速为零。请先调高左右移动速度。');return}
 turn={ads,turns,ms:clamp(Math.round(turns*360000/rate),100,120000)};
 dialog('整圈计时 · '+(ads?optics[config.optic]+' 开镜':'腰射'),'在原游戏的空旷位置，水平推满摇杆，等转速稳定后，选地标计时。将经过的整圈数和总用时填在下方。',[['accepttime','应用校准','A',true],['back','取消','B']],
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
 }).join(''):'<p class="coach">还没有成绩。完成一轮训练，或从自由练习的暂停菜单结算，就能在这里查看。</p>'}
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
   <small>${levelPicked?'已手动选档。':scores.length?'最近一次 '+scores[0].score+' 分。':'首次练习从这档开始。'}连续两条不同路线达标会建议升档。</small>
   </div></div>
   <div class="cupActions">${marked('practice','开始训练','A',true)}${marked('unassist',config.targetComp?(raw?'恢复补偿':'练无补偿'):'补偿已关','Y')}${marked('orbit','绕靶对照','X')}${marked('progress3','成绩','查看')}${marked('back','首页','B')}</div>
   <div class="cupFoot">方向键左右切换项目　·　${key('LB')} ${key('RB')} 调难度　·　${config.record?'成绩仅保存在本机':'已关闭记录'}　·　沿用当前按键</div>
  </section>`);
}
function progressPage(complete=false){
 reviewCache=null;lastRound=null;
 const rows=trainingRows(),raw=manualOnly||!config.targetComp;
 const parts=complete?thisLap():courses.map((_,i)=>rows.find(r=>r.id===i));
 const picked=parts.filter(Boolean),next=nextCourse(rows);
 const ready=picked.filter(r=>r.score>=courses[r.id].goal).length;
 const cards=courses.map((s,i)=>{
  const r=parts[i],keep=rows.filter(a=>a.id===i&&a.level===r?.level);
  const prev=keep.find(a=>r&&a.revision===r.revision&&routeKey(a)!==routeKey(r)),diff=prev?r.score-prev.score:null;
  const note=r?[`停点 ${measureText(r.settle)}`,`回正 ${measureText(r.settle)}`,`移动压准 ${r.control}%`,`命中 ${r.acc}%`,`首发 ${r.cue?.first}%`,`回掩 ${r.cue?.back}%`][i]:'待练';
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
  <div class="cupMeta"><b>${picked.length} / 6 项　·　${ready} 项达标</b><small>${preset(config)}　·　${raw?'无补偿':'当前补偿'}　·　${weaponFor(config).label}</small></div></div>
  <div class="cupTable"><div class="cupRow head"><span>训练</span><span>难度</span><span>进阶目标</span><span>分数</span><span>变化</span><span>关键表现</span><span>建议</span></div>${cards}</div>
  <p class="cupCoach">${picked.length===6?'建议加练':'下一项'}「${courses[next].name}」。${courses[next].tip}</p>
  <div class="cupActions">${marked('workWeak','练'+courses[next].name,'A',true)}${marked('newBatch','从头练一组','X')}${marked('back','专项','B')}</div>
  <div class="cupFoot">${complete?'本组每项取最后一轮。':'各项取最近一轮。'}变化只对比同配置、同难度的上一条不同路线。${config.record?'只在本机保留最近 96 轮。':'已关闭成绩保存。'}</div>
 </section>`,courses.length);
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
    <p>双杆水平反向推，观察准星落在中线还是外沿。近身先用移动杆约六成、视角杆推满。视频组试双杆推满。按查看键重新起步。</p>
    <small>仅固定移动半径，视角完全手动。前四项临时套用参考参数，后两项对比你当前的腰射基础转速。距离与强度为训练估算。</small>
   </div></div>
   <div class="orbitGrid">${layouts}</div>
   <div class="cupFoot">方向键选择　·　A 开始　·　菜单 / Esc 返回　·　不保存成绩和临时参数</div>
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
 if(lastRound?.group!==controlsKey()){school(course,tier);toast('配置已变化，请用当前配置重新练一轮。');return}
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
 const explanation=!r.valid?r.reason:cue&&cue.trigger<70?'扫射时间太长。每次亮标打 1 到 5 发，打中后松开扳机，把准星送回交火区。':
  peek&&cue.back<60?'命中以后松开扳机，反推移动杆。底部白线回到绿区时稍停，确认提示变成「已回掩」。':
  r.id===4&&cue.wrong>2?'打错目标的轮次有 '+cue.wrong+' 次。先松扳机，看清黄标，甩到胸线再开火。':
  r.id===4&&cue.first<65?'先压住转火的第一发。看到黄标再转，快到胸口时收杆，留一点距离做最后修正。':
  peek&&cue.median>1250?'探身时间较长。出掩体前先放好准星，命中就回，不要等打完整梭。':
  r.id===2&&r.move<60?'移动时间偏少。用移动杆连续横移，视角杆只补位置差。':
  r.id===2&&(r.split[1]==null||r.split[1]+12<r.split[0])?'反向横移时容易脱靶。视角杆提前加一点量，白模减速就收，别等越过了再猛拉。':
  r.id===2&&(r.split[0]==null||r.split[0]+12<r.split[1])?'同向时视角杆多推了一截。让移动杆先跟上，视角杆只修正剩下的距离。':
  r.id===3&&r.split[1]!=null&&r.split[1]+15<r.split[0]?'第 4 发后命中下降。把连射缩到 4 至 6 发，先保持横移和下压均匀，再延长开火。':
  r.over>=24?'过冲比较多。准星快到胸口前先松一部分右杆，尽量只做一次小修正。':
  r.acquire<60?'变向后容易丢靶。先降一档，看到白模减速就回杆，确认方向后再推。':
  r.id===3&&r.acc<55?'先把第一发打准，再练短连射。用换弹间隔把准星送回胸线。':
  r.score>=spec.goal?'这一轮已达标。换一条路线再练，看看能否保持。':'守住胸线，多练停稳后的微调。先看准星有没有越过白模，再决定是否反推。';
 const source=game.lesson.transfer;
 const change=r.score-(source?.score??0);
 const pair=source&&r.valid?'新路线 · 原 '+source.score+' 分 · '+(change===0?'持平':change>0?'提高 '+change+' 分':'降低 '+(-change)+' 分'):peer?'同轨'+(peer.raw?'无补偿':'有补偿')+' '+peer.score+' 分 · 胸线 '+peer.track+'%':prev?'本档上次 '+prev.score+' 分 · 胸线 '+prev.track+'%':config.targetComp?'同一路线可切换补偿再测':'X 原路重试';
 const values=cue?[[peek?'命中并回掩':'首发命中',(peek?cue.back:cue.first)+'%'],[spec.metric+'中位',measureText(cue.median)],['有效命中',cue.precise+'%'],[peek?'错侧 / 遮挡':'打错靶',cue.wrong+' 轮']]:
  [['胸线内时间',r.track+'%'],[spec.metric+'中位',measureText(r.settle)],['过冲占比',r.over+'%'],r.id===3?['命中率',r.acc+'%']:r.id===2?['移动中压准',r.control+'%']:['平均偏差',r.error.toFixed(2)+'°']];
 const parts=r.split?.map(n=>n==null?'—':n+'%');
 const detail=r.id===2?`同向压准 ${parts[0]}　·　反向压准 ${parts[1]}`:r.id===3?`前 3 发 ${parts[0]}　·　第 4 发起 ${parts[1]}`:
  cue?`命中 ${cue.good}/${cue.cues} 轮　·　共 ${r.shots} 发`:`稳定 90 ms　·　${r.events-r.failed}/${r.events} 段`;
 const line=r.samples.map((n,i)=>(i?'L':'M')+(i*900/Math.max(1,r.samples.length-1)).toFixed(1)+' '+(60-clamp(n,-80,80)*.66).toFixed(1)).join('');
 const html=`<section class="sheet camp roundReport">
 <div class="cupHead"><div><span class="eyebrow">CONTROL　/　LV. ${r.level+1}　·　${r.raw?'无补偿':'当前补偿'}</span><h2>${spec.name}</h2></div><div class="cupMeta"><b class="cupScore">${r.valid?r.score+' 分':'未计分'}</b><small>${pair}</small></div></div>
 <div class="cupData metrics">${values.map(([s,v])=>`<div><small>${s}</small><b>${v}</b></div>`).join('')}</div>
 <div class="cupPlot"><div class="split"><b>水平偏差　±8°</b><small>上方需向右修正　·　下方需向左修正</small></div>
 <svg viewBox="0 0 900 120" preserveAspectRatio="none" aria-label="每四分之一秒的水平偏差，越靠中线越稳">
 <path d="M0 6H900M0 114H900M300 0V120M600 0V120" stroke="#526066" stroke-dasharray="4 6" fill="none"/>
 <path d="M0 60H900" stroke="#82e6d3" stroke-width="2"/>
 <path d="${line}" fill="none" stroke="#ff945e" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
 <div class="split"><small>${detail}</small><small>${spec.metric} P90　${measureText(cue?cue.p90:r.tail)}</small></div></div>
 <p class="cupCoach">${explanation}</p>
 <div class="cupActions">${marked('nextLesson',r.valid?(isFull()?'本组总评':'下一项'):'重新练习','A',true)}${player?.selected?marked('debrief','控杆复盘','RS'):''}${marked('repeatLesson','同轨重试','X')}${config.targetComp?marked('swapLesson',r.raw?'同轨开补偿':'同轨关补偿','Y'):''}${marked('back','专项','B')}</div>
 <div class="cupFoot">${stored?'已保存到本机':!config.record?'已关闭成绩保存':'仅本轮预览'}　·　${cue?peek?'命中并退回挡板中间才算回掩。露头时间统计命中轮的累计暴露。':'首发按所有亮标轮次统计。首中用时从亮标算到命中那发扣扳机时。':'只比较同配置、同难度的记录。过冲按停稳前越过胸口并离开另一侧的段数统计。'}</div>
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
   <p class="sub">${reason||'继续保留本次进度。返回复盘将放弃这组三次短练，原成绩不变。'}</p>
   <div class="stacked">${button('resume','继续','A',true)}${button('repeatLesson','重来这一次','X')}${button('cancelSlice','回到复盘')}</div></section>`);
  return;
 }
 screen('pause',`<section class="sheet modal"><span class="eyebrow">CONTROL　/　${clock(game.time)}</span><h2>${l.name} · 暂停</h2>
 <p class="sub">${reason||'暂停期间不计时。重新开始会使用相同路线，退出不会保存本轮。'}</p>
 <div class="stacked">${button('resume','继续','A',true)}${button('repeatLesson','从头再练','X')}${button('leaveLesson','退出本轮')}</div></section>`);
}
function repeatLesson(toggle=false){
 const l=view==='review3'?lastRound:game?.lesson;
 if(!l)return;
 const transfer=view==='pause'?game?.lesson?.transfer:null;
 startPractice(l.id,l.level,toggle?!l.raw:l.raw,l.seed,l.slice?.pass||0);
 if(transfer&&!toggle&&view==='count')game.lesson.transfer=transfer;
}


function coach(r){
 if(!r.shots)return '这一轮没有开火。先在手感调校里确认扳机读数，再试试连射压枪。';
 if(r.drill===2)return r.accuracy<55?'先把距离缩短到 15 米。开镜连射十发，观察左下角的弹着图，每次只调整一个方向。':'这一轮最长连中 '+r.streak+' 发。下一轮把连续开火拉长，观察弹匣后半程的准星位置。';
 if(r.drill===5||r.drill===3)return r.accuracy<40?'下一轮先把准星停在靶心再扣扳机。把命中稳定住，再缩短两次开火的间隔。':'试着在击破当前靶前就看向下一只。眼睛先到，右摇杆再跟上。';
 if(r.drill===4&&r.move<58)return '只有 '+r.move+'% 的时间在移动。下轮先保持横移，换弹时尝试冲刺、滑铲再起跳。';
 if(r.follow<24)return '先把速度调到 80%。用左摇杆跟住横移，右摇杆做小幅修正，避免追过头。';
 if(r.accuracy<38)return '准星能跟上，子弹还有些散。中距离试试开镜短连射，靶子变向时先停火。';
 return '最长连中 '+r.streak+' 发。下一轮把靶速加 5%，试着守住这次的命中率。';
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
 <div class="row">${archived?button('backlist','返回记录','B',true)+button('remove','删除本条'):button('start','再来一轮','A',true)+button('repeat','同种子重试','X')+button('home','返回','B')}<span class="spacer"></span><span class="sub" id="nextTime">${archived?'历史记录':stored?'已保存到本机':config.record?'仅当前会话':'未开启成绩保存'}</span></div></section>`);
}
function finish(){
 if(!game||!active()&&view!=='pause')return;
 if(game.lesson){
  if(game.lesson.trial){lessonExit();return}
  if(game.lesson.slice){sliceDone();return}
  sound.play({kind:'end'});lessonReview();return;
 }
 if(game.trial||game.pace){pause();return}
 sound.play({kind:'end'});
 const r=game.result();r.primaryAlt=game.initial.alt;r.kind=game.customRun?game.key+'.changed':game.key;
 if(game.time<2||r.secs<2){home();toast('训练不足 2 秒，没有保存成绩。');return}
 stored=false;
 if(config.record){
  history.unshift(r);history=history.slice(0,120);stored=save('history',history);
 }
 again=config.autoNext?performance.now()+7500:0;
 recap(r);
}
function begin(repeat=false,pace=false){
 if(!repeat)seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
 again=0;count=2.9;runSettings=false;pausedMessage='';summary=null;
 const run=pace?{...config,drill:1,stance:0,duration:3,distance:3,life:5,assistGuide:2}:config;
 game=new Drill(run,seed);game.initial={...run};game.key=signature(run);wasPad=!!p.source;modal=null;hud.reset();vent();
 if(pace)game.pace=paceAt(0);
 sound.open();sound.play({kind:'tick'});screen('count');
 $('#toast').classList.remove('show');
}
function pause(msg=''){
 if(!active()&&view!=='settings'&&view!=='pause'&&view!=='dialog')return;
 if(!game)return;
 if(game.lesson){lessonExit(msg);return}
 if(game.trial||game.pace){game=null;count=again=0;settings();if(msg)toast(msg);return}
 pausedMessage=msg;again=0;
 screen('pause',`<section class="sheet modal"><span class="eyebrow">PAUSED  /  ${clock(game.time)}</span><h2>已暂停</h2><p class="sub">${msg||drills[game.kind][0]+'　·　'+game.weapon.name}</p>
 <div class="stacked">${[['resume','继续','A',true],['settings','手感调校','Y'],['repeat','重新开始','X'],['finish','结束并结算'],['home','放弃本局，返回首页']].map(v=>button(...v)).join('')}</div></section>`);
}
function resume(){
 if(!game)return home();
 if(game.lesson){
  wasPad=!!p.source;count=1;runSettings=false;game.hold=game.adsHold=0;game.adsOn=false;
  for(const k of ['leftOffsetX','leftOffsetY','rightOffsetX','rightOffsetY'])game.c[k]=config[k];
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
  if(game.lesson.trial)repeatLesson();else toast('专项中不能回正。按菜单键可同轨重练。');return;
 }
 if(game.trial){game.startTrial();return}
 game.yaw=0;game.pitch=-.018;game.hold=game.adsHold=game.recoilX=game.recoilY=0;
}

function back(){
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
 return changed?'手感设置会在继续后生效，项目与训练规则从下一轮开始使用。':'手感设置已保存。';
}
function command(cmd){
 if(cmd.startsWith('bench:'))return workshop.handle(cmd.slice(6));
 const [op,value]=cmd.split(':'),i=Number(value);
 again=0;
 switch(op){
 case 'listen':{
  const audible=sound.audition(value,weaponFor(config));
  toast(audible?(value==='foot'?config.mono?'五步 · 单声道':'脚步 · 从左到右':value==='gun'?'试听 · '+weaponFor(config).name:'护盾、破盾、身体、头部、击倒'):'请检查主音量和分项音量');
  break;
 }
 case 'full':send('full');break;
 case 'quit':
  dialog('退出脉场？',game?'退出后，未结算的本轮进度将丢失。':'手感设置和已保存的训练记录会保留。',[['back','先不退出','B',true],['close','退出程序']],'',view);break;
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
 case 'unassist':if(config.targetComp){manualOnly=!manualOnly;school(course,tier)}else toast('当前目标补偿已关闭。请在手感调校中开启。');break;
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
 case 'pace':
  if(runSettings){toast('请先结束当前训练，再进入横移试跟。');break}
  begin(false,true);count=0;document.body.dataset.view=view='run';
  if(!p.source)toast('接上手柄试跟，按 Esc 返回调校。');
  break;
 case 'spin':
  if(runSettings){toast('请先结束当前训练，再从手感调校进入空场。');break}
  begin();game.startTrial();count=0;document.body.dataset.view=view='run';
  if(!p.source)toast('接上手柄，水平推满视角摇杆。按 Esc 返回调校。');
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
  }else toast('先完成一段稳定的测量。');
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
 case 'apply':
  if(preview){Object.assign(config,preview);locker.remember(config);preview=null;changed('all');settings(0,0);toast('已应用到脉场。可在瞄准镜页核对各镜转速。',3450)}break;
 case 'save':case 'load':slotPicker(op==='save');break;
 case 'get':
  if(!slots[i]){toast('这个方案还是空的');break}
  for(const k of Object.keys(config))if(keep(k))config[k]=slots[i][k];
  syncConfig(config);
  changed('all');settings();toast('已切换到方案 '+(i+1));break;
 case 'put':
  if(slots[i])dialog('覆盖方案 '+(i+1)+'？','只更改当前方案。',[['write:'+i,'覆盖','A',true],['back','取消','B']],'','settings');
  else command('write:'+i);break;
 case 'write':slots[i]={...config};save('slots',slots);settings();toast('已保存到方案 '+(i+1));break;
 case 'center':startCenter();break;
 case 'zero':offsets(true);toast('中心校准已清除');break;
 case 'turn':dialog('校准哪一组？','先测量不开镜的满杆速度，再单独调整常用瞄具。',[['hip','腰射','A',true],['ads','开镜 · '+optics[config.optic]],['back','返回','B']],'','settings');break;
 case 'hip':case 'ads':timeTurn(op==='ads');break;
 case 'dec':case 'inc':calculate(i,(op==='inc'?1:-1)*(i?10:1));break;
 case 'accepttime':if(turn?.valid){set(turn.key,turn.factor);settings();toast('整圈速度已校准')}else toast('请先填入有效的圈数和用时');break;
 case 'reset':dialog('恢复默认设置？','保留训练记录、个人方案、截图描点和摇杆中心，清除武器搭配记忆。',[['confirmreset','恢复默认','A',true],['back','取消','B']],'','settings');break;
 case 'confirmreset':Object.assign(config,defaults);locker=new Locker(config);changed('all');settings(0,0);toast('已恢复默认设置');break;
 case 'history':recordPage();break;
 case 'review':if(history[i]){listIndex=i;recap(history[i],true)}break;
 case 'backlist':recordPage(listIndex);break;
 case 'remove':
  dialog('删除这条成绩？','仅删除本条训练记录。',[['back','取消','B',true],['delete','确认删除']],'','recap');break;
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
 if(!dir&&Math.max(Math.abs(p.lx),Math.abs(p.ly))>.67)dir=Math.abs(p.ly)>Math.abs(p.lx)?(p.ly>0?B.up:B.down):(p.lx>0?B.right:B.left);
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
 film?.interrupt();stopRumble();vent();again=0;
 if(view==='binding'){settings();toast('录入中断，未改动原方案。')}
 if(center){settings();toast('离开训练场，已取消校准。')}
 if(active())pause('窗口失去焦点，已暂停训练。');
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
  document.body.classList.add('mouse');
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
 window.addEventListener('pagehide',()=>{film?.close();commit()});
 window.addEventListener('keydown',e=>{
  if(e.code==='F11'){e.preventDefault();if(!e.repeat)send('full');return}
  if(e.target.type==='number'&&e.code!=='Escape'&&e.code!=='Enter')return;
  if(view==='settings'&&e.code.startsWith('Arrow')&&e.target.type!=='range')resetPoint();
  if(e.altKey||e.metaKey)return;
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
   if(legacyCandidate(incoming,config))send('repair');
   changed('all');
  }else if(m.kind==='repair'&&view==='home'&&repairBank(incoming,config,m.values)){
   commit();home(nav);toast('已校正旧版导入的高级视角参数，普通档位保持不变。',3400);
  }
  else if(m.kind==='profile')previewProfile(m.values);
  else if(m.kind==='fullscreen'){$('header button span').textContent=m.value?'窗口':'全屏';resize=true}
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
  else if(active()&&p.source){wasPad=true;Object.assign(game.c,Object.fromEntries(Object.entries(config).filter(([k])=>k.includes('Offset'))))}
  lastAxis=0;
 }
 if(active()){
  if(p.edge&B.start){pause();return}
  if(p.edge&B.back)resetAngle();
 }else{
  menuInput(dt);
  if(view==='settings'&&!config.wideSettings&&now-meterAt>32){meterAt=now;meter(config,p,input.step,sound)}
  if(center)sampleCenter();
  if(again&&view==='recap'){
   if(now<again)$('#nextTime').textContent=Math.ceil((again-now)/1000)+' 秒后自动再练';
   else begin();
  }
 }
 if(!active()){
  if(film||view==='settings')return;
  if(view==='film3'){reviewCache.player.tick(dt);return}
  if(view==='armory'||view==='trace'){workshop.refresh(p.rx,dt);return}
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
 workshop=new Workshop({config,get locker(){return locker},arena,toast,save,screen,home,settings,changed,get view(){return view}});
 bindings();home();device();changed('all');
 arena.draw(null,0,.001);$('#boot').hidden=true;
 /* QA_ENTRY */
 requestAnimationFrame(tick);
}catch(e){fail(e)}

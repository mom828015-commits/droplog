// Nothing can arm live features on boot. An explicit choice applies to one
// local profile, until stopped or this instance exits. No game file access.
const sessionState={epoch:0,oneShot:false,armed:null,allowed:false,probing:false,delay:0,reason:'',last:0,ended:0};
function resetDeskSession(){
 cancelWaiting();sessionState.oneShot=false;sessionState.allowed=false;sessionState.ended=0;sessionState.last=0;
 resetIntake();resetLibraryTools();
}
function cancelWaiting(){
 const s=sessionState;
 s.epoch++;s.armed=null;clearTimeout(s.delay);s.delay=0;s.reason='';
}
async function initSession(){
 sessionState.allowed=await api('liveAccess').catch(()=>false);
 paintSession();
}
function sessionStatus(){
 const w=watch,s=sessionState;
 if(real)return ['演示档案','战绩复盘','查看示例对局的场均伤害和排位净分。','查看小结','desk-session','trend'];
 if(w.live)return [w.clips?'正在录制':'正在识别',w.packOnly?'正在记录开包':w.clips?'正在记录对局与录像':'对局记录中',w.packOnly?'礼包数量变化后会自动核对。':liveSummary(w),'停止联动','desk-off','close'];
 if(s.armed)return ['已准备好','等待 Apex 启动',s.reason||'检测到 Apex 窗口后自动开始记录。','取消等待','desk-off','close'];
 if(s.reason)return ['需要处理','记录未启动',s.reason,'检查设置','desk-link','tune'];
 if(s.ended&&s.last)return ['已结束','本次对局小结',w.lastRP||w.drafted?liveSummary(w):'核对排位净分，回看本次录像。','查看小结','desk-session','trend'];
 return [gamePresent?'已找到游戏':s.allowed?'已允许本次联动':'仅限复盘',gamePresent?'记录当前对局':'自动记录对局',
 gamePresent?'开启后自动读取结算，分数和战绩保存在本机。':'启动 Apex 后识别结算，战绩仅保存在本机。','开启自动记录','desk-link','circlePlay'];
}
function paintSession(){
 const hero=$('#deskLive'),bar=$('#deskRecorder');if(!hero&&!bar)return;
 const s=sessionState,[phase,title,hint,label,act,k]=sessionStatus(),running=watch.live||s.armed;
 const chip=`<span class="deskPhase ${running?'ready':''}"><i></i>${esc(phase)}</span>`;
 if(hero){
  const alt=real?btn('demo','退出演示','close','soft'):running?btn('desk-tray','缩到托盘','tray','soft'):
   act==='desk-session'?btn('desk-link','重新开启记录','circlePlay','soft'):btn('desk-session','查看小结','trend','soft');
  refreshPanel(hero,`<div class="deskKicker">${chip}</div><h2>${esc(title)}</h2><p>${esc(hint)}</p><div class="row">${btn(act,label,k,running?'soft stop':'primary')}${!real&&!db.rows.length&&!running?btn('demo','查看示例','play','soft'):alt}</div>`);
 }
 if(bar){
  const active=!!s.armed&&!watch.live;
  const start=$(tab===7?'[data-act="auto-start"]':'[data-act="clip-start"]');
  if(start)start.disabled=active;
  if(!active){
   bar.replaceChildren();bar.hidden=true;bar._markup=null;
   return;
  }
  bar.hidden=false;
  refreshPanel(bar,`<div class="between wrap deskRun">${chip}<span>${esc(s.reason||'检测到游戏窗口后自动记录')}</span>${btn('desk-off','取消等待','close','soft sm')}</div>`);
 }
}
function sessionToggle(id,label,hint,on=false){
 return `<label class="deskSwitch" for="${id}"><span><b>${esc(label)}</b><small>${esc(hint)}</small></span><input id="${id}" type="checkbox" class="replayToggle" role="switch" ${on?'checked':''}></label>`;
}
async function sessionSetup(spec=null){
 if(real)return toast('退出演示后才能开启记录。');
 if(watch.live||sessionState.armed)return stopSession();
 const settings=spec?.opts||chosenOptions(),prefs=spec?.clips||clipOptions(db.cfg.clipPrefs);
 const recalled=!spec&&memo.enabled?memo.state.record:null;
 const video=!!spec?.clips||(!spec?.packOnly&&(tab===11||!!recalled?.[0]));
 const packOnly=!!spec?.packOnly;
 const profile=db;
 const found=await api('gamesList');
 if(profile!==db||real||watch.live)return;
 dialog('开启自动记录',`<div id="sessionPanel">
 <div class="acctNow">${icon('person',15)}<span>战绩保存到　<b>${esc(accName(accProfile()))}</b></span>${btn('acct-open','换档案','swap','text sm')}</div>
 ${flightLead(found,packOnly)}
 ${found.length>1?`<label>选择游戏窗口<select id="sessionWindow"><option value="">请选择</option>${found.map((w,i)=>`<option value="${w.key}">${esc(w.name)} · 窗口 ${i+1}${w.paused?'（最小化）':''}</option>`).join('')}</select></label>`:''}
 ${packOnly?'':`<div class="sessionIdentity"><label>游戏昵称 <small>选填，用于定位本人战绩栏</small><input id="deskAlias" maxlength="48" placeholder="可稍后填写" value="${esc(settings.nickname)}"></label>
 <label>模式自动识别 <small>未识别时使用</small>${select('deskMode',modes,settings.mode)}</label></div>
 <div class="acctWarning" id="acctAliasWarning" hidden></div><div id="verifyBlock" hidden>${sessionToggle('deskVerify','本人结算自动计入统计','按昵称匹配本人战绩。模式、传奇、地图或战绩存疑时转入待核对',!!settings.verify)}</div>
 ${sessionToggle('deskVideo','自动录制高光','识别到击倒或淘汰时保存片段，连续交火时延长录像',video)}
 <div class="sessionMedia" id="deskMedia" ${video?'':'hidden'}>${sessionToggle('deskAudio','游戏声','包含游戏内语音',prefs.game)}${sessionToggle('deskMic','麦克风','仅本次录制麦克风声音',!!spec?.clips?.mic)}</div>
 ${sessionToggle('deskPacks','同步记录开包','开包数量存疑时转入待核对',trackLog().follow)}`}
 ${sessionToggle('deskHud','游戏悬浮窗','显示战绩和录制状态，可随时关闭')}
 <p class="sessionRisk">${recalled?'已沿用上次设置，麦克风默认关闭。':''}仅本次允许读取选定的 Apex 窗口画面。游戏联动未经 EA 认证，存在账号风险。训练和战术功能在游戏运行时暂停。</p>
 <div class="between wrap">${btn('close','保持关闭','','text')}<button class="primary" id="sessionConfirm">${icon('check')}仅本次开启</button></div>
 <div id="sessionError" role="alert"></div></div>`);
 const box=$('#sessionPanel'),record=$('#deskVideo');
 if(recalled){$('#deskAudio').checked=!!recalled[1];$('#deskHud').checked=!!recalled[2]}
 if(!packOnly)memoTask(22);
 if($('#deskAlias')){
  const sync=()=>{accountAliasHint(get('deskAlias'));$('#verifyBlock').hidden=settings.position!=='auto'||compactText(get('deskAlias')).length<2};
  $('#deskAlias').oninput=sync;sync();
 }
 if(spec?.key&&$('#sessionWindow')&&found.some(x=>x.key===spec.key))$('#sessionWindow').value=spec.key;
 const flight=$('#flightStrip');flight._opt=prefs;
 flight.ontoggle=()=>{if(flight.open)fxChange(flight.querySelector('.flightBody'))};
 flightProbe(flight,prefs);
 if(record)record.onchange=()=>{
  const media=$('#deskMedia');media.hidden=!record.checked;
  flight._paint?.();if(record.checked)fxChange(media);
 };
 $('#sessionConfirm').onclick=async e=>{
  const b=e.currentTarget;b.disabled=true;
  try{
   check(profile===db&&!real&&!watch.live,'档案已切换，请重新开启。');
   check(!$('#acctKeep')||$('#acctKeep').checked,'该昵称已关联其他档案，请确认战绩归属。');
   const picked=$('#sessionWindow')?.value||'';
   check(found.length<=1||picked,'检测到多个窗口，请选择要记录的游戏窗口。');
   const options=packOnly?settings:{...settings,nickname:get('deskAlias').trim(),mode:get('deskMode'),verify:!$('#verifyBlock').hidden&&$('#deskVerify').checked};
   const clips=record?.checked?{...prefs,game:$('#deskAudio').checked,mic:$('#deskMic').checked}:null;
   const follow=!!$('#deskPacks')?.checked;
   await armSession({options,clips,packOnly,follow,hud:$('#deskHud').checked,picked});
  }catch(err){if(box.isConnected)$('#sessionError').textContent=err.message;else toast(err.message)}
  finally{b.disabled=false}
 };
}
async function armSession(spec){
 const s=sessionState,profile=db;
 check(!real&&!watch.live&&!s.armed&&!busy,'请等待上一次操作完成。');
 // Recorder startup errors are reported separately from score capture.
 if(!spec.packOnly){
  const cfg={...db.cfg,capture:spec.options};
  if(spec.follow!==trackLog().follow)cfg.packLog={...trackLog(),follow:spec.follow};
  await save({cfg},'',true);
 }
 check(db===profile&&!real,'档案已切换。');
 const exposure=++s.epoch;
 s.allowed=await api('liveAccess',{enabled:true,hud:!!spec.hud});
 if(s.epoch!==exposure||db!==profile||real){await api('liveAccess',{enabled:false});return}
 if(memoSafe()&&!spec.packOnly){memo.state.record=[+!!spec.clips,+(spec.clips?.game??memo.state.record?.[1]??true),+!!spec.hud];memoSend()}
 s.ended=0;s.reason='';s.last=0;s.oneShot=true;
 s.armed={...spec,profile,slot:users.active,epoch:exposure};
 shut();paintSession();
 await probeSession();
}
async function probeSession(){
 const s=sessionState,item=s.armed;
 if(!item||s.probing||watch.live)return;
 const eligible=()=>s.epoch===item.epoch&&s.armed===item&&item.profile===db&&users.active===item.slot&&!real;
 if(!eligible()){cancelWaiting();return}
 s.probing=true;clearTimeout(s.delay);
 let retry=0;
 try{
  const windows=await api('gamesList');
  if(!eligible())return;
  if(!windows.length){
   retry=gamePresent===true?2400:5000;
   s.reason='检测到游戏窗口后自动记录。可缩到托盘等待。';return;
  }
  const win=item.picked?windows.find(w=>w.key===item.picked):windows.length===1?windows[0]:null;
  if(!win){throw Error('有多个游戏窗口或窗口已变化，请重新选择。')}
  if(win.paused||busy){
   retry=win.paused?2100:500;
   s.reason=win.paused?'游戏已最小化，恢复窗口后自动开始。':'正在保存上一条记录…';return;
  }
  s.reason='';
  await startWatch(win.key,item.options,item.clips,item.packOnly);
  if(eligible()){s.armed=null;s.last=watch.started}
 }catch(err){
  if(eligible()){
   cancelWaiting();s.reason=err.message||'请检查窗口和录制设置。';
   await api('liveAccess',{enabled:false}).catch(()=>{});
   toast(s.reason);
  }
 }finally{
  s.probing=false;
  if(retry&&eligible())s.delay=setTimeout(probeSession,retry);
  if(s.armed&&s.armed!==item)s.delay=setTimeout(probeSession,0);
  paintSession();
 }
}
async function stopSession(){
 const s=sessionState;
 const had=watch.live;
 cancelWaiting();
 try{if(had)await stopWatch()}
 finally{await api('liveAccess',{enabled:false});s.allowed=false}
 if(had)s.ended=Date.now();shut();render();
 toast(had?'已停止联动，战绩保存在本机':'已取消等待，回到仅限复盘');
}
function onDeskPresence(value){
 const s=sessionState;
 if(value===true&&s.armed)probeSession();
 if(value!==false)pauseIntake();else scheduleIntake();
 if(!inGame)paintSession();
}
window.chrome.webview.addEventListener('message',({data:m})=>{
 const s=sessionState;
 if(m.evt==='liveAccessChanged'){
  s.allowed=!!m.active;
  if(!s.allowed){if(s.armed)cancelWaiting();s.oneShot=false}
  paintSession();
 }
 if(m.evt==='ended'&&watch.run===m.run){
  s.last=watch.started||s.last;s.ended=Date.now();
  if(!s.armed&&s.oneShot&&s.allowed)api('liveAccess',{enabled:false}).catch(()=>{});
  paintSession();scheduleIntake();
 }
});

const uiVersion=(document.getElementById('dlVersion')?.textContent||'').match(/^\d+\.\d+\.\d+/)?.[0]||'';
// Local beta features. Never send the feedback text or record any input in the background.
Object.assign(icons,{
 bell:'M18 9a6 6 0 0 0-12 0c0 7-3 7-3 8h18c0-1-3-1-3-8M10 20a2.5 2.5 0 0 0 4 0M12 3V1',
 chat:'M4 4h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6 4V5a1 1 0 0 1 1-1ZM8 9h8M8 13h5',
 tools:'M3 4h6v6H3zM15 4h6v6h-6zM3 15h6v6H3zM18 15v6m-3-3h6',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3'
});
const defaultPins=[9,13,12,10],pinOrder=[9,13,12,10,1,4,7,11,2,3,6,8,5];
function betaConfig(c,out){
 if(c.hideGuide===true)out.hideGuide=true;
 if(c.pins!=null){
  check(Array.isArray(c.pins)&&c.pins.length===4&&new Set(c.pins).size===4&&c.pins.every(i=>pinOrder.includes(i)),'常用功能需选 4 个不同的页面。');
  out.pins=c.pins.slice();
 }
 if(c.reminder!=null){
  const {playlist,lead,targets}=c.reminder;
  check(integer(playlist,0,modes.length-1)&&[0,1,5,10].includes(lead)&&Array.isArray(targets)&&new Set(targets).size===targets.length&&targets.every(v=>modeMaps(playlist).includes(v)),'请核对换图提醒设置。');
  out.reminder={playlist,lead,targets:targets.slice()};
 }
 if(c.lossLimit!=null){
  check([0,2,3,4,5].includes(c.lossLimit),'请核对休息提示设置。');
  out.lossLimit=c.lossLimit;
 }
}
function toolGrid(){
 const group=(label,items)=>`<section><h3>${label}</h3><div class="btGrid">${items.map(i=>btn('go',tabs[i],navicons[i],'btTile',i)).join('')}</div></section>`;
 dialog('全部工具',`<div class="btTools"><div class="row wrap deskExtras">${btn("desk-open","识别截图","photo","primary sm")}${btn("desk-intake","截图收件箱","tray","soft sm")}${btn("desk-session","本次小结","trend","soft sm")}${btn("desk-prefs","设置","tune","text sm")}</div><div class="row wrap">${btn("go","约点娘 · 领航室","compass","soft",14)}${btn("paper-open","纸鹤路书","route","soft")}${btn("nav-duet","同题约战","game","soft")}${btn("beta-trainer","脉场 · 手柄练枪","target","soft")}</div>${group('地图与训练',[1,13,9,4])}${group('对局与复盘',[7,11,2,3])}${group('玩家与赛事',[6,8,10,12])}
 <section><h3>设置与测试</h3><div class="btGrid">${btn('go',tabs[5],'data','btTile',5)+btn('performance','性能与网络','trend','btTile')+btn('hud','游戏悬浮窗','tv','btTile')+btn('beta-feedback','内测反馈','chat','btTile')+btn('center','安全与更新','shield','btTile')+btn('community','社区插件','tools','btTile')}</div></section></div>`,true);
}
function pinPanel(){
 const pins=db.cfg.pins||defaultPins;
 return `<section class="panel btPins"><div class="between"><h2>常用工具</h2>${btn('beta-pins','自定义','edit','text sm')}</div>
 <div class="btPinList">${pins.map(i=>btn(i===9?'practice':'go',i===9?'猜圈训练':tabs[i],navicons[i],i===9?'btTile practiceTile':'btTile',i)).join('')}</div>
 <div class="between">${btn('plan',db.cfg.plan?'调整冲分目标':'设定冲分目标','target','text sm')+btn('beta-tools','全部工具','arrow','text sm')}</div></section>`;
}
function pickPins(){
 const pins=db.cfg.pins||defaultPins;
 dialog('自定义常用工具',form('pinForm','保存',`<p class="hint">为首页选 4 个不同的功能，按顺序排列。</p><div class="twocol top">${pins.map((v,i)=>`<label>位置 ${i+1}<select id="btPin${i}">${pinOrder.map(n=>`<option value="${n}" ${n===v?'selected':''}>${tabs[n]}</option>`).join('')}</select></label>`).join('')}</div>`,btn('beta-default','恢复默认','','text')));
}
// A session is the latest contiguous run of ranked matches, including matches after midnight.
function rankedRun(rows,now=Date.now()){
 const block=[];
 for(const r of rows){
  if(r.at>now)continue;
  if(r.mode!==modes[0])continue;
  if(block.length&&block.at(-1).at-r.at>=3600000)break;
  block.push(r);
 }
 const confirmed=block.filter(r=>!r.review&&r.rp!=null);
 let streak=0;
 for(const r of block){if(r.review||r.rp==null||r.rp>=0)break;streak++}
 const s=summary(confirmed);
 return {block,confirmed,s,streak,ended:!!block.length&&now-block[0].at>=3600000};
}
let runView=false;
function runSection(today,short=false){
 const title=segment('beta-period',['今日战绩','本次排位'],+runView);
 const label=short?'':`<div class="between wrap btSummaryTitle">${title}${autoBar()||btn('go','表现分析','trend','text',3)}</div>`;
 if(!runView){const now=Date.now(),counted=today.filter(r=>!r.review&&r.at<=now);return label+stats(counted)+(counted.length<today.length?`<div class="hint top">${today.length-counted.length} 局待核对或时间未到，暂不计入今日统计。</div>`:"")}
 const {block,confirmed,s,streak,ended}=rankedRun(db.rows),limit=db.cfg.lossLimit??3;
 const n=block.length,gap=n-confirmed.length;
 const detail=n?(ended?'上次 · ':'')+fmt(block.at(-1).at)+' – '+(day(block[0].at)===day(block.at(-1).at)?hour(block[0].at):fmt(block[0].at))+'　'+s.n+' / '+n+' 局已确认':'记录排位后自动汇总，跨天也可连续统计。';
 return label+`<div class="stats">${stat('净 RP',amount(s.rp),'已确认 '+s.n+' 局','trend')+stat('场均 RP',amount(s.avg),'排位共 '+n+' 局','bars')+stat('上分局',confirmed.filter(r=>r.rp>0).length,streak?'连续掉分 '+streak+' 局':'最近连续排位','game')+stat('前五率',pct(s.rate),'已填名次 '+s.placed+' 局','trophy')}</div>
 <div class="btReport between wrap"><span>${detail}${gap?' · '+gap+' 局待核对':''}</span><div class="row">${btn('beta-run','排位小结','trend','text sm')}</div></div>
 ${!ended&&limit&&streak>=limit?`<button class="btWarn" data-act="beta-run">连续 ${streak} 局掉分，已触发掉分提醒</button>`:''}`;
}
function runReport(){
 const {block,confirmed,s,streak}=rankedRun(db.rows),points=block.slice(0,12).reverse(),limit=db.cfg.lossLimit??3;
 const scale=Math.max(1,...points.map(r=>r.review?0:Math.abs(r.rp||0)));
 const graph=points.map(r=>{
  const v=r.review?null:r.rp;
  return `<button data-act="edit" data-v="${esc(r.id)}" title="${fmt(r.at)} · ${esc(r.map)}"><span>${amount(v)}</span><div><i class="${v<0?'down':''}" style="height:${v==null?0:Math.max(1,Math.abs(v)/scale*47)}%"></i></div><small>${v==null?'待核对':hour(r.at)}</small></button>`;
 }).join('');
 dialog('排位小结',form('runForm','保存设置',`<div class="between wrap"><h2>${amount(s.rp)} RP</h2><span>${confirmed.length} / ${block.length} 局已确认　·　连续掉分 ${streak} 局</span></div>
 ${points.length?`<div class="btChart">${graph}</div><p class="hint">最近 ${points.length} 局，从左至右。点击一局可核对记录。</p>`:'<p class="hint top">暂无排位记录。请手动录入或开启自动记录。</p>'}
 <p class="hint top">相邻排位间隔达到 60 分钟即分开统计。待复核或净 RP 缺失的对局不计入成绩，并中断连续掉分。</p>
 <label class="top">首页休息提示<select id="btLoss">${[0,2,3,4,5].map(n=>`<option value="${n}" ${n===limit?'selected':''}>${n?'连续掉分 '+n+' 局':'关闭'}</option>`).join('')}</select></label>`));
}
// One scheduled wake-up per relevant boundary. Recalculate if the local schedule changes.
let mapAlarm=0,alarmKey='',seenAlarms=new Set();
function alarmPlan(cfg,t){
 const r=cfg.reminder;if(!r)return null;
 const at=(offset)=>slot(cfg,r.playlist,t,offset);
 const cur=at(0);if(cur.stale)return null;
 const next=at(1),lead=r.lead*60000;
 const hit=s=>!s.stale&&(!r.targets.length||r.targets.includes(s.map));
 const point=r.lead===0?cur:next;
 const due=point.start-lead;
 const notify=hit(point)&&due<=t&&t-due<60000&&t<point.end&&(lead===0||point.start>t&&due>=cur.start);
 const wake=lead&&hit(next)&&due>t?Math.min(due,cur.end):cur.end;
 return {notify,wake,point,key:[r.playlist,point.start,point.map].join('/')};
}
function armAlarm(force=false){
 const cfg=db.cfg,r=cfg.reminder;
 if(!r||real){clearTimeout(mapAlarm);mapAlarm=0;alarmKey='';return}
 const now=Date.now(),p=alarmPlan(cfg,now);
 if(!p){clearTimeout(mapAlarm);mapAlarm=0;alarmKey='';return}
 const key=users.active+'/'+p.key;
 if(p.notify&&!seenAlarms.has(key)){
  seenAlarms.add(key);
  if(seenAlarms.size>48)seenAlarms.delete(seenAlarms.values().next().value);
  const text=modes[r.playlist]+' · '+p.point.map+(r.lead?' 将于 '+hour(p.point.start)+' 开始':' 已开始')+(p.point.online?'':'（估算）');
  if(!inGame&&!document.hidden)toast(text);
  api('mapAlert',{slot:users.active,text}).catch(()=>{});
 }
 const target=key+'/'+p.wake;
 if(!force&&mapAlarm&&target===alarmKey)return;
 clearTimeout(mapAlarm);alarmKey=target;
 mapAlarm=setTimeout(()=>armAlarm(true),Math.max(500,Math.min(2147480000,p.wake-now+100)));
}
function reminderDialog(){
 const r=db.cfg.reminder||{playlist:mode,lead:5,targets:[]};
 dialog('换图提醒',form('alarmForm','保存提醒',`<div class="twocol"><label>模式<select id="btPlaylist">${modes.map((n,i)=>`<option value="${i}" ${i===r.playlist?'selected':''}>${n}</option>`).join('')}</select></label>
 <label>提醒时间<select id="btLead">${[0,1,5,10].map(n=>`<option value="${n}" ${n===r.lead?'selected':''}>${n?'提前 '+n+' 分钟':'开始时'}</option>`).join('')}</select></label></div>
 <div class="between top"><b>关注的地图</b><small class="muted">不勾选则每次换图都提醒</small></div><div id="alarmMaps"></div>
 <p id="alarmNext" class="hint top"></p><p class="hint top">仅在程序运行时生效。游戏内通过已开启的悬浮窗提醒，后台使用 Windows 通知。排期过期时暂停，系统勿扰可能隐藏通知。</p>`,db.cfg.reminder?btn('beta-off','关闭提醒','','warn sm'):''));
 const preview=()=>{
  const targets=$$('#alarmMaps input:checked').map(el=>el.value),m=+get('btPlaylist'),now=Date.now();
  let text='当前排期内暂无匹配的换图时段。';
  for(let i=1;i<=18;i++){
   const s=slot(db.cfg,m,now,i);if(s.stale)break;
   const at=s.start-60000*(+get('btLead'));
   if(at<slot(db.cfg,m,now,i-1).start||at<now-59000||targets.length&&!targets.includes(s.map))continue;
   text='下次提醒　'+fmt(at)+'　'+s.map+' · '+(s.online?'公开排期':s.custom?'自定义':'本地推算');break;
  }
  $('#alarmNext').textContent=text;
 };
 const draw=()=>{
  const m=+get('btPlaylist');
  $('#alarmMaps').innerHTML=modeMaps(m).map(n=>`<label><input type="checkbox" value="${esc(n)}" ${m===r.playlist&&r.targets.includes(n)?'checked':''}>${esc(n)}</label>`).join('');preview();
 };
 $('#btPlaylist').onchange=draw;$('#alarmMaps').onchange=$('#btLead').onchange=preview;draw();
}
let amdBusy=false,amdLast=null;
async function amdTest(){
 if(amdBusy||watch.live&&watch.clips||inGame)return toast('请在未录像时运行一次自检。');
 const level=+($('#clipQuality')?.value??db.cfg.clipPrefs?.quality??1);
 dialog('AMD 录像自检','<p id="btAmd" class="hint">正在用本地测试图检查两种 AMF 输入方式，不捕获桌面，不保留视频…</p>');
 const node=$('#btAmd');amdBusy=true;
 try{
  const result=amdLast=await api('amdTest',{level});
  if(!node.isConnected||!modal.open)return;
  const meaning={ok:'通过',adapter:'未检测到可用设备',driver:'启动失败，请检查驱动和占用',missing:'检查 FFmpeg 与 AMD 组件',timeout:'超时'};
  const best=result.fast==='ok'?2:result.compat==='ok'?5:null;
  dialog('AMD 录像自检',`<div class="btResult">${['fast','compat'].map((k,i)=>`<div class="between"><b>${i?'兼容 · NV12':'标准 · BGRA'}</b><span class="${result[k]==='ok'?'positive':'negative'}">${meaning[result[k]]}</span></div>`).join('')}</div>
  <p class="hint top">1920 × 1080 · 60 帧测试图 · ${result.mbps} Mbps。仅检查编码器启动与输出，实战流畅度取决于硬件负载。</p>
  <p class="hint top">${best?'可以选择通过的 AMD 模式。双显卡电脑建议按实际录像效果选择。':'请核对显卡是否支持 H.264 编码，升级 Radeon 驱动并关闭其他录像程序后重试。仍可使用单独的对局识别。'}</p>
  <div class="row end top">${btn('close','关闭','','soft')+(best&&$('#clipEngine')?btn('beta-use','使用'+(best===2?'标准模式':'兼容模式'),'film','primary',best):'')}</div>`);
 }catch(e){if(node.isConnected)node.textContent=e.message}
 finally{amdBusy=false}
}
async function feedbackDialog(){
 dialog('内测反馈','<p class="hint" id="btLoad">正在准备本地反馈表…</p>');
 const load=$('#btLoad');
 const [names,b]=await Promise.all([api('gpuNames').catch(()=>[]),api('budget').catch(()=>null)]);
 if(!load.isConnected||!modal.open)return;
 const report=['跃点 '+uiVersion+' · Windows x64','页面 '+tabs[tab],'显卡厂商 '+(names.join(' / ')||'未识别'),'窗口 '+innerWidth+'×'+innerHeight+' · 缩放 '+Math.round(devicePixelRatio*100)+'%'];
 if(b)report.push('性能保护 '+(b.enabled?'开':'关')+' · 减载 '+(b.reduced?'是':'否')+' · 录像组件 '+(b.ff?'有':'无')+' · 引擎 '+b.engine);
 if(watch.started&&!watch.packOnly){
  report.push('本次联动 · 读取 '+watch.frames+' 帧 · 有文字 '+(watch.withText||0)+' 帧 · 有局中 RP '+(watch.badgeReads||0)+' 帧 · 有净分 '+(watch.scored||0)+' 帧 · 个人栏不明 '+(watch.unmatched||0)+' 帧');
  if(watch.quick||watch.reconciled)report.push('排位 · 快速补读 '+(watch.quick||0)+' 帧 · 连排补回 '+(watch.reconciled||0)+' 局');
  report.push('已记 '+watch.saved+' 局 · 局中暂存 '+rankDrafts().length+' 条 · 等待写入 '+(watch.readings?.length||0)+' 条 · 自动触发 '+(watch.triggers||0)+' 次 · 保存视频 '+(watch.exported||0)+' 段'+(watch.replayError?' · 录像暂停':''));
 }
 if(amdLast)report.push('AMF 标准 '+amdLast.fast+' · 兼容 '+amdLast.compat+' · '+amdLast.mbps+' Mbps');
 dialog('内测反馈',`<p class="hint">请描述操作步骤、实际结果和预期结果。请勿填写账号、密钥或个人信息。</p>
 <div class="row wrap top">${btn('beta-alarms','换图提醒','bell','soft sm')+btn('beta-run','排位小结','trend','soft sm')+btn('beta-amd','AMD 自检','chip','soft sm')}</div>
 <label class="top">问题或建议<textarea id="btNote" rows="4" maxlength="1200" placeholder="做了什么？预期和实际表现如何？能否重复出现？"></textarea></label>
 <label class="row top"><input type="checkbox" id="btInclude" checked> 附带以下运行信息</label>
 <pre class="btDiagnostic">${esc(report.join('\n'))}</pre>
 <p class="hint">仅复制到剪贴板。核对后可发给 <b>3569162221@qq.com</b>。</p>
 <div class="row end top">${btn('close','取消','','text')+btn('beta-copy','复制反馈','note','primary')}</div>`);
 $('#btNote').oninput=()=>{for(const button of modal.querySelectorAll('.row.wrap button'))button.disabled=!!get('btNote').trim()};
}
async function betaAction(a,v){
 switch(a){
  case 'beta-tools':return toolGrid();
  case 'beta-trainer':
   try{
    if(watch.live||gamePresent)return toast('请先退出游戏并停止录制，再启动手柄训练。');
    if(await api('openPractice'))toast('正在打开脉场 · 手柄训练');
   }catch(error){toast(error.message)}
   return;
  case 'beta-pins':return pickPins();
  case 'beta-default':defaultPins.forEach((v,i)=>$('#btPin'+i).value=String(v));return;
  case 'beta-period':runView=+v===1;return home();
  case 'beta-run':return runReport();
  case 'beta-alarms':return reminderDialog();
  case 'beta-off':{const cfg={...db.cfg};delete cfg.reminder;return save({cfg},'换图提醒已关闭')}
  case 'beta-feedback':return feedbackDialog();
  case 'beta-copy':{
   const note=get('btNote').trim();if(!note)return toast('请填写遇到的问题或建议。');
   const text=($('#btInclude').checked?$('.btDiagnostic').textContent:'跃点 '+uiVersion)+'\n\n'+note;
   await api('betaCopy',{text});toast('已复制，请核对后自行发送。');return;
  }
  case 'beta-amd':return amdTest();
  case 'beta-use':shut();if($('#clipEngine'))$('#clipEngine').value=v;return;
  case 'beta-light':
   $('#clipQuality').value='0';$('#clipSeconds').value='8';
   if(get('clipEngine')==='4')$('#clipEngine').value='0';
   updateReplaySummary();return toast('已选 18 Mbps 和 8 秒回看，开启录像后生效。');
 }
}

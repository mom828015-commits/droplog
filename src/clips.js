// The replay only uses personal banners in the middle of the captured window.
// Targets stay in transient memory for deduplication and never enter filenames,
// sidecars or the database. Ignore the feed, spectator view and score screens.
const clipReasons=['手动保留','夺冠','单局 4 击杀以上','伤害达到 1,500','击倒','早早出局','自己倒地','连续击倒','淘汰','团灭对手'];
const clipTypes=['全部','精彩操作','下饭操作','手动保留','收藏'];
const clipDefaults={quality:1,engine:0,seconds:15,game:true,good:true,bad:true,results:false};
let clipPageNo=0,clipFilter=0,clipRequest=0,clipRows=[],clipOwner=-1,clipChecking=false;
function clipOptions(value){
 const {quality,engine=0,game=true,seconds,good,bad,results=false}=value||clipDefaults;
 check(integer(engine,0,5)&&integer(quality,0,2)&&[8,15,25].includes(seconds)&&[game,good,bad,results].every(v=>typeof v==='boolean'),'请核对录像设置。');
 return {quality,engine,game,seconds,good,bad,results};
}
function clipFromResult(d){
 if(d?.type!=='game')return 0;
 if(d.place===1)return 1;
 if(d.kills>=4&&!scoreChecks(d).includes('kills'))return 2;
 if(d.damage>=1500)return 3;
 if(d.place>=12&&d.kills===0&&d.damage!=null&&d.damage<150)return 5;
 return 0;
}
const clipFail=n=>n===5||n===6;
const clipExclude=/(?:SPECTATING|SPECTATORMODE|观战中|正在观战|觀戰中|正在觀戰|死亡回放|死亡回顧|DEATHRECAP|MATCHSUMMARY|SQUADSUMMARY|小队排名|小隊排名|比赛总结|比賽總結|比赛摘要|比賽摘要|得分报告|得分報告|RANKEDPOINTSEARNED|总计RP|TOTALRP|击杀\/助攻|擊殺\/助攻|KILLS\/ASSISTS|挑战进度|CHALLENGES)/;
const personalDamage=/(?:[0-9IS]{1,4}[DO囗0]AMAGE(?:[I1《]?NF[L1I凵]?I?C?T?E?[DO]?|DEALT)|\d{1,4}(?:DAMAGE(?:INFLICTED|DEALT)|(?:[点點])?(?:伤害|傷害)(?:已造成)?)|(?:DAMAGEINFLICTED|DAMAGEDEALT|造成了?(?:伤害|傷害))[:：]?\d{1,4})[!！.。]?$/;
function combatCues(raw){
 if(!raw?.width||!raw?.height||!raw.lines?.length&&!raw.focus?.length)return [];
 const center=[];let medal=false;
 for(const l of raw.lines){
  const s=compactText(l.text);
  if(clipExclude.test(s))return [];
  const x=(l.x+l.right)/(2*raw.width),y=(l.y+l.h/2)/raw.height;
  if(x>=.74&&y>=.116&&y<=.305&&/^(?:MULTIKNOCK|MULTIKNOCKDOWN|连续击倒|連續擊倒|多重击倒|多重擊倒)$/.test(s))medal=true;
  if(x<.24||x>.76||y<.115||y>.879||l.h<raw.height*.009)continue;
  center.push({x,y,s:s.replace(/^[·•…<>.、。,-]{1,7}(?=KNOCKEDDOWN|ELIMINATED|击倒|擊倒|淘汰|NIEDERGESCHLAGEN)/,''),l});
 }
 const out=[];
 for(const {s,x,y,l} of center){
  if(/^(?:你是冠军|你是冠軍|你们是冠军|你們是冠軍|YOUARETHECHAMPIONS?|捍卫者冠军)[!！]*$/.test(s)){
   out.push({code:1,who:'',strong:true});continue;
  }
  if(y<.36||l.h>raw.height*.10)continue;
  if(/^(?:KNOCKEDDOWNBY|ELIMINATEDBY|YOUWERE(?:KNOCKEDDOWN|ELIMINATED)BY|你(?:已)?被.{0,36}(?:击倒|擊倒|淘汰|消灭|消滅))/.test(s)||
    /^(?:你已倒地|你已阵亡|你已陣亡|YOUWEREKNOCKEDDOWN|YOUAREDOWN|YOUBLE(?:D|ED)OUT)[!！]*$/.test(s)){
   out.push({code:6,who:'',strong:true});continue;
  }
  if(/^(?:YOUWIPED(?:THE|A)SQUAD|SQUADWIPE|消灭了敌方小队|消滅了敵方小隊|敌方小队已全灭|敵方小隊已全滅)[!！]*$/.test(s)){
   out.push({code:9,who:'',strong:true});continue;
  }
  if(/(?:助攻|辅助|輔助|队友|隊友|ASSIST|TEAMMATE|SQUAD|剩余|统计|次击倒|次擊倒|击倒护盾|擊倒護盾|击倒数|擊倒數|挑战|挑戰|KNOCKDOWNSHIELD)/.test(s))continue;
  const hit=s.match(/^(?:你(?:已经|已經|已)?|YOU)?(击倒了?|擊倒了?|已击倒|已擊倒|已淘汰|淘汰了?|消滅了?|消灭了?|KNOCKEDDOWN|ELIMINATED|NIEDERGESCHLAGEN|ELIMINIERT)[:：!]?(.*)$/);
  if(!hit)continue;
  const attack=/击倒|擊倒|KNOCK|NIEDERGESCHLAGEN/.test(hit[1])?4:8;
  let who=hit[2].replace(/\+\d{1,4}[^+]{0,6}$/,'');
  const withDamage=personalDamage.test(who)||center.some(n=>n.l!==l&&Math.abs(n.x-x)<.20&&n.y>=y-.012&&n.y-y<.086&&personalDamage.test(n.s));
  who=who.replace(/(?:造成了?)?\d{1,4}(?:DAMAGE(?:INFLICTED|DEALT)|[点點]?[伤傷]害)[!！.。]?$/,'');
  if(!who){
   const side=center.find(n=>n.l!==l&&Math.abs(n.y-y)<.014&&n.l.x>=l.right&&n.l.x-l.right<3*l.h&&!/^\+\d/.test(n.s)&&!personalDamage.test(n.s));
   if(side)who=side.s;
  }
  if(/(?:伤害|傷害|DAMAGE|ASSIST|[\/%]|^(?:数|數|排位|敌人|敵人|时间|時間|次数|次數|点数|點數|BY|COUNT|TOTAL))/.test(who)||who.length>42)continue;
  who=who.replace(/[^\p{L}\p{N}]/gu,'').replace(/[IL]/g,'1').replace(/O/g,'0');
  const named=who.length>=2&&!/^\d{1,4}$/.test(who);
  if(!named&&!withDamage)continue;
  const middle=y>=.49&&y<=.81&&x>=.316&&x<=.684;
  out.push({code:attack,medal:medal&&attack===4,who:named?who:'',strong:middle&&(withDamage||named&&(/了|KNOCKEDDOWN|ELIMINATED|已/.test(hit[1])||who.length>=3))});
 }
 if(!out.length&&raw.focus?.length)return combatCues({...raw,lines:[...raw.lines.filter(l=>/MULTIKNOCK|连续击倒|連續擊倒|多重击倒|多重擊倒/.test(compactText(l.text))),...raw.focus],focus:null});
 return out;
}
function clipFromHud(raw){const first=combatCues(raw)[0];return first?.medal?7:first?.code||0}
function sameOpponent(a,b){
 if(a===b)return true;
 if(!a||!b||a.length!==b.length||a.length<6)return false;
 let changed=0;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
  // A different last digit often really is another anonymised opponent.
  if(/\d/.test(a[i])||/\d/.test(b[i])||++changed>1)return false;
 }
 return true;
}
function shouldClip(w,reason,t,who=''){
 if(!reason||!w.clips||!(clipFail(reason)?w.clips.bad:w.clips.good))return false;
 const personal=reason===4||reason===8;
 const recent=(w.recentCues||[]).filter(v=>t-v.t<12000);
 w.recentCues=recent;
 if(personal&&recent.some(v=>v.code===1&&t-v.t<5000))return false;
 if(recent.some(v=>v.code===reason&&(!personal||sameOpponent(who,v.who)||(!who||!v.who)&&t-v.t<2300)))return false;
 const chain=reason===4&&who&&recent.some(v=>v.code===4&&v.who&&t-v.t<=8000&&!sameOpponent(who,v.who));
 recent.push({code:reason,t,who});if(recent.length>18)recent.shift();
 w.lastCue=chain?7:reason;w.lastCueTime=t;
 return true;
}
async function requestClip(w,reason,age=0){
 if(w!==watch||!w.live||!w.clips)return;
 const ok=await api('clipMark',{slot:users.active,run:w.run,reason,age:Math.min(1800,Math.max(0,Math.round(age)))});
 if(w!==watch)return;
 if(ok&&reason>0)w.triggers=(w.triggers||0)+1;
 if(ok)w.clipText=reason?'正在保存 · '+clipReasons[reason]:'正在保留刚才的画面';
 else if(reason===0)toast('缓存中的有效画面不足，请保持游戏窗口可见。');
 else if(w.lastCue===reason){
  // Do not let a cold encoder consume the whole cooldown.
  w.recentCues=[];w.clipText='画面缓存未就绪 · 正在等待下一次操作';
 }
 if(tab===11)clipMeter();
}
function clipScan(w,frame,event,t){
 if(!w.clips||!w.live)return;
 const cues=combatCues(frame);
 const weak=[];
 for(const cue of cues){
  if(!cue.strong&&!(w.weakCues||[]).some(v=>v.code===cue.code&&t-v.t<2600&&sameOpponent(v.who,cue.who))){
   weak.push({...cue,t});continue;
  }
  if(shouldClip(w,cue.code,t,cue.who)){
   if(cue.medal)w.lastCue=7;
   requestClip(w,w.lastCue,(frame.lag||0)+Math.max(0,Date.now()-t)).catch(e=>toast(e.message));
  }
 }
 if(weak.length)api('confirmNext',{run:w.run,slot:users.active}).catch(()=>{});
 w.weakCues=weak;
 if(!cues.length&&w.clips.results&&event){
  const result=clipFromResult(event.d);
  if(result&&shouldClip(w,result,t))requestClip(w,result).catch(e=>toast(e.message));
 }
}
function parseClip(row){
 const f=/^(\d{13})_([0-9])_(\d{1,7})_(\d{1,4})_(\d{1,4})_[0-9a-f]{10}\.(mp4|avi)$/.exec(row.name);
 if(!f)return null;
 const why=+f[2],kind=why===0?3:clipFail(why)?2:1;
 const url='https://replay.droplog.invalid/'+users.active+'/'+row.name;
 return {at:+f[1],name:row.name,why,kind,url,thumb:url.slice(0,-3)+'jpg',format:f[6],duration:Math.round(+f[3]/100)/10+' 秒',size:(row.size/1048576).toFixed(1)+' MB',resolution:f[4]+' × '+f[5]};
}
icons.replayTrash='M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7';
function soundLabel(o){
 return o.game!==false?(o.mic?'游戏声 + 麦克风':'只录游戏声'):(o.mic?'只录麦克风':'静音录像');
}
function replaySwitch(id,name,on){
 return `<label><span>${name}</span><input class="replayToggle" role="switch" id="${id}" type="checkbox" ${on?'checked':''}></label>`;
}
function updateReplaySummary(){
 if(!$('#clipSummary'))return;
 const mic=$('#clipMic').checked,game=$('#clipGame').checked;
 $('#clipSummary').textContent=soundLabel({game,mic});
 $('#clipNote').textContent=mic?'默认输入设备 · 仅本次开启':game?'不录其他应用':'';
 $('#clipSpec').textContent=`${get('clipSeconds')} 秒 · ${[18,28,40][+get('clipQuality')]} Mbps`;
}
function audioState(s){
 const state={init:'连接中',signal:'有信号',quiet:'暂无信号',off:'已关'};
 return ['game','mic'].map((k,i)=>`<span class="${s?.[k]||'off'}"><i></i>${i?'麦克风':'游戏声'} · ${state[s?.[k]||'off']}</span>`).join('');
}
function clipControls(){
 const o=db.cfg.clipPrefs||clipDefaults;
 if(watch.live&&watch.clips)return `<div class="between"><h2>正在录制</h2><b class="clipRec">REC</b></div>
 <div id="clipMeter" class="clipMeter">正在获取画面…</div><div class="replaySound" id="clipSignal" aria-label="录音状态"></div><p class="hint top" id="clipStatus">${esc(watch.clipText||'等待击倒、淘汰或夺冠提示')}</p>
 <div class="row wrap top">${btn('clip-now','保留刚才','download','primary')}${btn('clip-stop','停止录制与识别','','soft')}</div>
 <p class="hint top">已选 ${watch.clips.seconds} 秒回看 · 1080p60 · ${soundLabel(watch.clips)}<br>Ctrl + Shift + F9 保留刚才的画面</p><div class="row end">${btn('hud','游戏悬浮窗','tv','text')}</div><p class="clipSpec">关闭游戏窗口后自动停止。</p>`;
 return `<div class="between"><h2>自动剪辑</h2><span class="pill">1080p · 60 FPS</span></div>
 ${watch.live?'<div class="hint top">已在识别 Apex 窗口，开启录像将重新连接该窗口。</div>':'<label class="clipField">游戏窗口<div class="row"><select id="windows"><option value="">正在查找 Apex…</option></select>'+btn('auto-refresh','','refresh','icon','','刷新游戏窗口')+'</div></label>'}
 <div class="replaySwitches">${replaySwitch("clipGame","游戏声",o.game!==false)}${replaySwitch("clipMic","麦克风",false)}${replaySwitch("clipGood","精彩操作",o.good)}${replaySwitch("clipBad","下饭操作",o.bad)}</div>
 <div class="replaySummary" aria-live="polite"><b id="clipSummary"></b><span id="clipNote"></span></div>
 <details class="replayAdvanced"><summary>高级设置<small id="clipSpec"></small></summary>
 <div class="replaySwitches">${replaySwitch("clipResults","也保存结算画面",o.results)}</div>
 <div class="twocol clipField"><label>回看时长<select id="clipSeconds">${[8,15,25].map(n=>`<option value="${n}" ${n===o.seconds?'selected':''}>${n} 秒</option>`).join('')}</select></label>
 <label>画质与码率<select id="clipQuality">${['流畅 · 18 Mbps','均衡 · 28 Mbps','高清 · 40 Mbps'].map((n,i)=>`<option value="${i}" ${i===o.quality?'selected':''}>${n}</option>`).join('')}</select></label></div>
 <div class="between clipField"><label for="clipEngine">编码器</label><div class="row"><button type="button" data-act="beta-light" class="text sm">低占用预设</button><button type="button" data-act="beta-amd" class="text sm">AMD 自检</button></div></div><select id="clipEngine">${['自动选择硬件 · 推荐','NVIDIA · NVENC','AMD · AMF（自动兼容）','Intel · Quick Sync','CPU · 占用较高，可能掉帧','AMD · AMF 兼容模式'].map((n,i)=>`<option value="${i}" ${i===(o.engine||0)?'selected':''}>${n}</option>`).join('')}</select>
 </details>
 ${btn('clip-start','开启录像与识别','film','primary clipStart')}
 <div class="between">${btn('hud','悬浮窗','tv','text')}${btn('go','识别设置','next','text',7)}</div>`;
}
function clipCover(){
 const last=clipRows[0];
 if(!last)return `<div class="clipCover blank" style="--cover:url('${sceneMap(maps[1])}')"><div class="clipKicker"><i></i> REPLAY　/　LOCAL</div>
 <h2>精彩操作<span>下饭时刻</span></h2><p>自动保留关键画面，也可手动保存刚才的操作。</p></div>`;
 return `<button type="button" data-act="clip-play" data-v="${last.name}" class="clipCover" style="--cover:url('${last.thumb}')">
 <span class="clipKicker">最近保存　/　${clipTypes[last.kind]}</span>
 <i class="clipPlay">${icon('play',26,'currentColor')}</i><span class="coverLabel"><strong>${clipReasons[last.why]}</strong>${fmt(last.at)}　·　${last.duration}　·　${last.resolution}</span></button>`;
}
function clipListMarkup(loading=false){
 const visible=libraryVisible(),pages=Math.max(1,Math.ceil(visible.length/9));
 if(!loading||clipRows.length)clipPageNo=Math.min(clipPageNo,pages-1);
 return `<div class="between wrap clipFilters"><div class="row"><h2>本地片段 <small>${visible.length}</small></h2>${visible.length&&clipFilter!==4?btn("clip-clean","整理","tune","text sm"):""}</div>${segment('clip-filter',clipTypes,clipFilter)}</div>
 ${visible.length?`<div class="clipGallery">${visible.slice(clipPageNo*9,clipPageNo*9+9).map(x=>`<div class="replayItem"><button class="clipCard" data-act="clip-play" data-v="${x.name}">
 <span class="clipPhoto" style="background-image:url('${x.thumb}')"><span class="clipChip kind${x.kind}">${clipTypes[x.kind]}</span><i>${icon('play',16,'currentColor')}</i><small>${x.duration}</small></span>
 <span class="between"><b>${clipReasons[x.why]}</b><small>${fmt(x.at)}</small></span></button>${bookmarkButton(x)}<button type="button" class="replayTrash" data-act="clip-trash" data-v="${x.name}" title="删除片段" aria-label="删除 ${clipReasons[x.why]} ${fmt(x.at)}">${icon("replayTrash",16)}</button></div>`).join('')}</div>
 ${pages>1?`<div class="row end top">${btn('clip-page','上页','','text',-1)} ${clipPageNo+1} / ${pages} ${btn('clip-page','下页','','text',1)}</div>`:''}`:
 '<div class="clipEmpty">'+icon('film',24)+'<b>还没有'+(clipFilter?clipTypes[clipFilter]:'录像')+'片段</b><span>保存完成后会显示在这里。</span></div>'}`;
}
async function loadClips(){
 const slot=users.active,req=++clipRequest;
 const [rows,stars]=await Promise.all([api('clipList'),api('clipStars',{slot})]);
 if(req!==clipRequest||users.active!==slot||real||tab!==11)return;
 clipRows=rows.map(parseClip).filter(Boolean);clipOwner=slot;clipFavorites=new Set(stars);
 $('#clipLead').innerHTML=clipCover();$('#clipList').innerHTML=clipListMarkup();
}
function clipsPage(){
 if(real){view.innerHTML='<div class="panel">'+empty('当前为演示模式','退出演示后才能录制或查看本机片段。',btn('demo','退出演示','close'))+'</div>';return}
 if(clipOwner!==users.active){clipRows=[];clipPageNo=clipFilter=0}
 view.innerHTML=`<div id="deskRecorder"></div><div class="clipDeck"><section id="clipLead">${clipCover()}</section><section class="panel clipSettings" id="clipSetup">${clipControls()}${watch.live&&watch.replayError?`<p class="clipProblem">${esc(watch.replayError)}</p>`:''}</section></div>
 <details class="panel clipRules"><summary>如何判定精彩与下饭操作？</summary>
 <p>精彩操作会回存画面中央出现的个人击倒、淘汰和夺冠。8 秒内击倒不同对手会标为连续击倒。下饭操作记录自己倒地。模糊提示需再次确认，可能漏记或误判。<br>默认跳过结算画面。打开高级设置里的「也保存结算画面」后，精彩操作额外保留夺冠、4 杀以上或伤害达到 1,500 的结算。下饭操作额外保留第 12 名及以后、零击杀且伤害低于 150 的结算。</p>
 <p>输出 1920 × 1080、60 帧/秒。推荐在游戏中使用 1080p 或更高分辨率，画面按比例缩放。低帧率或静止画面会重复帧。采样是去掉编码器补帧后的近似值，并非游戏帧率。自动模式优先尝试检测到的硬件。AMD 优先使用 BGRA 输入，启动失败时会用 NV12 兼容路径重试。CPU 模式需手动选择，对处理器压力较高。低配电脑可选 8 秒回看和 18 Mbps，或仅开启结算识别。</p>
 <p>交火后多留约 4 秒，连续动作会延长结尾。较长的交火会分段保存。开启游戏悬浮窗后，游戏内按 Ctrl + Shift + F9 可手动保存。只录所选窗口的画面。游戏声仅捕获游戏进程及其子进程，可能包含游戏内语音。麦克风使用系统默认输入，仅本次开启。调整声音请先停止再开始。两项都关时不写音轨。录音失败时会暂停录像，设备静音或游戏没有声音时请留意信号提示。内存缓存有上限，实际时长和帧率会受场景、负载和启动时间影响。录像只保存在当前档案的本机文件夹，达到 5 GB 后暂停保存，旧片段不会自动删除。列表显示最近 500 条。</p></details>
 <section id="clipList" class="panel">${clipListMarkup(true)}</section>`;
 paintSession();if(!watch.live)windowsList();else clipMeter();
 const setup=$('#clipSetup');
 setup.addEventListener('change',updateReplaySummary);updateReplaySummary();
 if(!watch.clips||!watch.live)api('videoAvailable').then(ok=>{
  if(!ok&&setup?.isConnected&&!(watch.live&&watch.replayError))setup.insertAdjacentHTML('beforeend','<div class="clipProblem">未找到 FFmpeg，请将支持 gfxcapture 的 ffmpeg.exe 放在助手旁边。</div>');
 }).catch(()=>{});
 loadClips();
}
async function clipMeter(){
 if(inGame||document.hidden||clipChecking||!watch.live||!watch.clips||!$('#clipMeter'))return;
 clipChecking=true;
 try{
  const info=await api('clipBuffer');
  if(!info||!watch.clips||!$('#clipMeter'))return;
  const n=Math.min(100,info.span/(10*info.limit));
  $('#clipMeter').innerHTML=`<b>${(info.span/1000).toFixed(1)} 秒</b>　/　${info.limit} 秒<div class="meter"><i style="width:${n}%"></i></div><small>${esc(info.engine)}　·　${info.mbps} Mbps　·　${info.source<0?"输出 60":"采样约 "+info.source} FPS　·　缓存 ${(info.bytes/1048576).toFixed(1)} MiB</small>`;
  const signal=$('#clipSignal');if(signal)refreshPanel(signal,audioState(info.sound));
  $('#clipStatus').textContent=info.writing?'正在处理片段…':watch.clipText||'等待击倒、淘汰或夺冠提示';
 }finally{clipChecking=false}
}
async function clipsAction(a,v){
 if(real)return;
 if(a==='clip-start'){
  const clips=clipOptions({game:$('#clipGame').checked,quality:+get('clipQuality'),engine:+get('clipEngine'),seconds:+get('clipSeconds'),good:$('#clipGood').checked,bad:$('#clipBad').checked,results:$('#clipResults').checked});
  clips.mic=$('#clipMic').checked;
  const key=watch.live?watch.key:get('windows'),opt=watch.live?watch.opts:chosenOptions();
  if(watch.live)await stopWatch();
  return startWatch(key,opt,clips);
 }
 if(a==='clip-stop')return stopWatch();
 if(a==='clip-now')return requestClip(watch,0);
 if(a==='clip-folder')return api('clipFolder');
 if(a==='clip-refresh')return loadClips();
 if(a==='clip-clean')return cleanVideos();
 if(a==='clip-clean-review')return confirmClean();
 if(a==='clip-clean-execute')return executeClean();
 if(a==='clip-seek')return seekMoment(+v);
 if(a==='clip-filter'||a==='clip-page'){
  if(a==='clip-filter'){clipFilter=+v;clipPageNo=0}else clipPageNo=Math.max(0,clipPageNo+Number(v));
  $('#clipList').innerHTML=clipListMarkup();return;
 }
 const x=clipRows.find(r=>r.name===v);
 if(!x||clipOwner!==users.active)return;
 if(a==='clip-star')return toggleBookmark(x);
 if(a==='clip-trash'){
  if(clipFavorites.has(x.name))return toast('这条已收藏，取消收藏后才能删除。');
  const player=$('.replayVideo');
  if(player){player.pause();player.removeAttribute('src');player.load()}
  dialog('移到回收站？',`<div class="replayRemove"><b>${clipReasons[x.why]} · ${x.duration}</b><small>${fmt(x.at)}　·　${x.size}</small><p>视频、时间标记和封面将一起移到 Windows 回收站。对局记录会保留。</p></div>
   <div class="row end top">${btn('close','取消','','soft')}${btn('clip-confirm','移到回收站','replayTrash','primary',x.name)}</div>`);
  return;
 }
 if(a==='clip-confirm'){
  const b=modal.querySelector('[data-act="clip-confirm"]');
  if(!modal.open||!b||b.disabled||b.dataset.v!==x.name)return;
  b.disabled=true;
  try{
   const done=await api('clipTrash',{slot:clipOwner,name:x.name});
   if(b.isConnected)shut();
   toast(done?'已移到回收站':'视频已移走，列表已更新');
  }finally{
   b.disabled=false;
   if(tab===11)await loadClips();
  }
  return;
 }

 if(a==='clip-external'||x.format!=='mp4')return api('clipOpen',{slot:users.active,name:x.name});
 if(a==='clip-play'){
 dialog(clipTypes[x.kind]+' · '+clipReasons[x.why],`<video class="replayVideo" autoplay controls playsinline src="${x.url}" poster="${x.thumb}"></video>
 <div class="moments" id="clipMoments"></div><div class="between wrap top"><small class="muted">${seasonDate(x.at)}　·　${x.resolution}　·　${x.size}</small><div class="row"><span id="playerStar">${bookmarkButton(x,true)}</span>${btn('clip-trash','删除','replayTrash','warn sm',x.name)}${btn('clip-external','系统播放器','link','soft sm',x.name)}</div></div>`,true);
  await loadMarkers(x);
 }
}
window.chrome.webview.addEventListener('message',({data:e})=>{
 if(e.evt!=='clip'||e.slot!==users.active||real)return;
 const message=e.type==='saved'?'片段已保存 · '+(clipReasons[parseClip({name:e.value,size:0})?.why]||'本地录像'):e.value;
 if(e.run===watch.run){watch.clipText=message;if(e.type==='saved')watch.exported=(watch.exported||0)+1}
 if(tab===11&&e.type==='saved'&&!inGame&&!document.hidden)loadClips();
 if(e.type==='paused'&&e.run===watch.run){watch.clips=null;watch.replayError=message;if(tab===11)clipsPage();if(tab===7)autoPage();updateBadge();paintSession()}
 if(!inGame&&!document.hidden)toast(message);
});


let clipFavorites=new Set(),clipCleaning=false,clipStarring=false;
function resetLibraryTools(){
 ++clipRequest;
 clipOwner=-1;clipRows=[];clipFilter=clipPageNo=0;clipFavorites.clear();
}
function libraryVisible(){
 return clipRows.filter(x=>!clipFilter||(clipFilter===4?clipFavorites.has(x.name):clipFilter===x.kind));
}
function bookmarkButton(x,player=false){
 const on=clipFavorites.has(x.name),label=on?'取消收藏':'收藏';
 const attr=player?'class="soft sm"':`class="clipStar"`;
 return `<button type="button" ${attr} title="${label}" aria-label="${label}" aria-pressed="${on}" data-act="clip-star" data-v="${x.name}">${icon('star',16,on?'currentColor':'none')}${player?'<span>'+label+'</span>':''}</button>`;
}
async function toggleBookmark(x){
 if(clipStarring||clipCleaning)return;
 const slot=clipOwner;
 clipStarring=true;
 try{
  const starred=!clipFavorites.has(x.name);
  const saved=await api('clipStars',{slot,name:x.name,starred});
  if(slot!==users.active||slot!==clipOwner||real)return;
  clipFavorites=new Set(saved);
  if($('#clipList'))$('#clipList').innerHTML=clipListMarkup();
  const mark=$('#playerStar');
  if(mark&&mark.firstElementChild?.dataset.v===x.name)mark.innerHTML=bookmarkButton(x,true);
  toast(starred?'已收藏，整理时会跳过这段':'已取消收藏');
 }finally{clipStarring=false}
}
function cleanVideos(selected=[]){
 if(clipCleaning||clipOwner!==users.active||real)return;
 const list=libraryVisible().filter(x=>!clipFavorites.has(x.name));
 if(!list.length)return toast('没有可整理的未收藏片段。');
 const set=new Set(selected);
 dialog('整理未收藏的片段',`<p class="hint">仅列出当前分类中没有收藏的录像。勾选不想保留的片段，下一步再核对。单次最多 50 段。</p>
 <div id="cleanList">${list.map(x=>`<label><input type="checkbox" value="${x.name}" ${set.has(x.name)?'checked':''}>
 <span><b>${clipReasons[x.why]}</b><small>${fmt(x.at)}　·　${x.duration}</small></span><span>${x.size}</span></label>`).join('')}</div>
 <div class="between wrap top"><small id="cleanSummary" class="muted"></small><div class="row">${btn('close','取消','','text')}${btn('clip-clean-review','下一步','next','soft sm')}</div></div>`);
 function update(){
  const marked=$$('#cleanList input:checked').map(el=>el.value);
  const mb=list.filter(x=>marked.includes(x.name)).reduce((s,x)=>s+parseFloat(x.size),0);
  $('#cleanSummary').textContent=`已选 ${marked.length} 段 · ${mb.toFixed(1)} MB`;
  $('[data-act="clip-clean-review"]').disabled=!marked.length||marked.length>50;
 }
 $('#cleanList').onchange=update;update();
}
function confirmClean(){
 if(!modal.open||!$('#cleanList')||clipOwner!==users.active||real)return;
 const selected=$$('#cleanList input:checked').map(el=>el.value);
 const rows=clipRows.filter(x=>selected.includes(x.name)&&!clipFavorites.has(x.name));
 if(!rows.length||rows.length>50)return;
 dialog('移到回收站？',`<p>这 ${rows.length} 段视频、封面和时间标记将一起移到 Windows 回收站。保留对局记录和收藏。</p>
 <div id="cleanSelection">${rows.map(x=>`<div data-file="${x.name}">${fmt(x.at)}　${clipReasons[x.why]}　${x.size}</div>`).join('')}</div>
 <div class="row end top"><button type="button" class="soft" id="cleanBack">返回检查</button>${btn('clip-clean-execute','移到回收站','replayTrash','primary')}</div>`);
 $('#cleanBack').onclick=()=>cleanVideos(selected);
}
async function executeClean(){
 const root=$('#cleanSelection');
 if(clipCleaning||!modal.open||!root||clipOwner!==users.active||real)return;
 const slot=clipOwner,names=$$('#cleanSelection [data-file]').map(el=>el.dataset.file);
 if(names.length<1||names.length>50)return;
 clipCleaning=true;let total=0,failed=0;
 const current=()=>modal.open&&root.isConnected&&!real&&users.active===slot&&clipOwner===slot;
 try{
  $('#cleanBack').disabled=$('[data-act="clip-clean-execute"]').disabled=true;
  const saved=new Set(await api('clipStars',{slot}));
  for(const name of names){
   if(!current())break;
   if(saved.has(name)||!clipRows.some(x=>x.name===name))continue;
   try{if(await api('clipTrash',{slot,name}))total++;else failed++}catch{failed++}
  }
  if(current())shut();
  toast('已移到回收站 '+total+' 段'+(failed?'，'+failed+' 段未完成，请检查录像文件夹':''));
 }finally{
  clipCleaning=false;
  if(tab===11&&clipOwner===slot&&!real)await loadClips();
 }
}
async function loadMarkers(x){
 const target=$('#clipMoments'),slot=clipOwner;
 const cues=await api('clipCues',{slot,name:x.name}).catch(()=>[]);
 if(!target?.isConnected||!modal.open||slot!==users.active||real)return;
 const items=cues.filter(([why,t])=>Number.isInteger(why)&&why>=0&&why<clipReasons.length&&Number.isInteger(t)&&t>=0&&t<=parseFloat(x.duration)*1000+50);
 if(!items.length)return;
 target.innerHTML='<small>点击从标记前 3 秒回看</small>'+items.map(([why,ms])=>btn('clip-seek',(ms/1000).toFixed(1)+'s · '+clipReasons[why],'flag','soft sm',ms)).join('');
}
function seekMoment(ms){
 const v=$('.replayVideo');
 if(!modal.open||!v||!Number.isFinite(ms))return;
 v.currentTime=Math.min(Math.max(0,ms/1000-3),v.duration||60);
 v.play().catch(()=>toast('请点播放继续'));
}

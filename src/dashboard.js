function kdFor(rows){
 const data=rows.filter(r=>r.kills!=null&&r.deaths!=null),d=sum(data,'deaths'),k=sum(data,'kills');
 return {n:data.length,d,k,value:d>0?k/d:null};
}
function kdLabel(k){return k.value==null?(k.n?'0 死亡':'—'):k.value.toFixed(2)}
function dailyCard(rows){
 const dates=new Map();
 for(const r of rows){const date=day(r.at);if(!dates.has(date))dates.set(date,[]);dates.get(date).push(r)}
 const a=[...dates.entries()].sort((x,y)=>y[0].localeCompare(x[0])).slice(0,14).map(([date,g])=>({date,s:summary(g),k:kdFor(g)}));
 const max=Math.max(1,...a.map(t=>t.k.value??0)),overall=kdFor(rows);
 return `<div class="panel"><div class="between wrap"><h2>每日战报</h2><b class="positive">筛选范围 K/D　${kdLabel(overall)}</b></div>
 <p class="hint top">按最近 14 个有记录的日期展示。K/D 只统计同时填过击杀和死亡的对局，共 ${overall.n} / ${rows.length} 局。总死亡为 0 时不计算比值。</p>
 ${a.length?`<div class="scroll top" style="max-height:310px"><table><thead><tr><th>日期</th><th>局数</th><th>前五率</th><th>场均伤害</th><th>净 RP</th><th>击杀 / 死亡</th><th>每日 K/D</th></tr></thead><tbody>${a.map(({date,s,k})=>`<tr><td>${date}</td><td>${s.n}</td><td>${pct(s.rate)}</td><td>${nfmt(s.damage)}</td><td>${amount(s.rp)}</td><td title="有效样本 ${k.n} 局">${k.n?k.k+' / '+k.d:'—'}</td><td><i class="kdBar" style="width:${Math.round((k.value||0)/max*80)}px"></i>${kdLabel(k)}</td></tr>`).join('')}</tbody></table></div>`:''}</div>`;
}
function refreshPanel(node,markup){
 if(node._markup!==markup){node.innerHTML=markup;node._markup=markup}
}
function updateBadge(){
 const packs=$('nav button[data-v="12"]');
 if(packs)packs.classList.toggle('watching',tracked()||!!db.cfg.packLog?.items.some(x=>x.state==='check'));
 const nav=$('nav button[data-v="7"]');
 const video=$('nav button[data-v="11"]');
 if(video)video.classList.toggle('watching',!!(watch.live&&watch.clips));
 if(nav)nav.classList.toggle('watching',(watch.live&&!watch.packOnly)||feed.active);
 refreshPanel($('#status'),`<i class="dot"></i><span>${real?'演示数据库':watch.live?watch.packOnly?'礼包追踪中':(watch.clips?'录像中 · ':'自动记录中 · ')+watch.saved+' 局':feed.active?(feed.totals?'ID 核对中 · ':'UID 补录中 · ')+db.rows.length+' 局':'本地存储 · '+db.rows.length+' 局'}</span>`);
}
function autoBar(){
 if(real)return '';
 return `<div class="between wrap autoBar" id="autoBar">${barInner()}</div>`;
}
function barInner(){
 const s=db.cfg.ranks?.[0];
 return `<div class="row">${icon('photo',18)}<b>${watch.live?watch.packOnly?'礼包追踪中':watch.clips?'片段录制中':'自动记录中':'自动记录'}</b><small class="muted">${watch.live?watch.packOnly?'单独运行':scoreNotice(watch)||'本次已记 '+watch.saved+' 局':feed.active?(feed.totals?'ID 核对中 · ':'UID 补录中 · ')+db.rows.length+' 局':'未开启'}</small></div>
 <div class="row wrap">${s?`<b class="positive">${esc(s.tier)} ${nfmt(s.rp)} RP</b><small class="muted">${fmt(s.at)}</small>`:''}
 ${writeAction(watch)}${watch.live?btn('auto-stop','停止','','warn sm'):''}${btn('go',watch.live?'查看记录':'去设置','next','text',7)}</div>`;
}
function syncCard(){
 const info=db.cfg.ranks?.[0];
 return `<div class="between"><h2>段位同步</h2><span class="pill">${rankService?rankService.toUpperCase()+' · 启动时同步':'未连接'}</span></div>
 <div class="rankTotal">${info?`${esc(info.tier)} <b>${nfmt(info.rp)}</b> RP`:'暂无段位记录'}</div>
 <div class="hint">${info?'上次留档 '+fmt(info.at)+' · ':''}${esc(rankMessage)}</div>
 <div class="row wrap top">${currentUser()?(rankService?btn('auto-sync','立即同步','trend','soft sm')+btn('auto-unlink','关闭并清除密钥','','text'):btn('auto-key','配置启动同步','lock','soft sm')):btn('go','先创建 ID 档案','profile','soft sm',6)}${btn('id-snapshot','手动记录','','text')}</div>
 <p class="hint top">启动同步需第三方 API 密钥。同时开启窗口识别时，明确显示的当前总 RP 也可留档。</p>
 ${rankService==='als'?btn('auto-source','Data provided by Apex Legends Status','link','text',0):''}`;
}
function showKey(){
 dialog('配置启动同步',form('syncForm','验证并启用',`<p class="hint">当前档案　${esc(profileLabel())}<br>启动跃点或切换到此档案时，将自动查询一次段位和总 RP。同日相同的段位分数只记一次。</p>
 <label class="top">数据服务<select id="rankProvider"><option value="als">Apex Legends Status · 需开发者密钥</option>${currentUser()?.kind==='uid'?'<option value="abt" selected>Apex Ban Tracker · 付费密钥</option>':''}</select></label>
 <label class="top">服务商 API 密钥<input type="password" id="rankKey" autocomplete="off" required minlength="8" maxlength="256" placeholder="请勿输入 EA 密码、验证码或登录令牌"></label>
 <div class="row wrap top">${btn('auto-source','ALS 开发者门户','link','text',1)}${btn('auto-source','ABT 接口说明','link','text',2)}</div>
 <p class="hint top">验证时向所选服务发送平台、玩家标识及该服务的密钥。成功后用 Windows 当前账户加密保存在本机，备份不含密钥。可随时关闭并清除。此操作不绑定或登录 EA 账号。</p>`));
}
function reviewList(){
 const pending=db.rows.filter(r=>r.origin==='auto'&&r.review);
 return `<div class="between"><h2>待核对　<span class="muted small">${pending.length} 局</span></h2>${btn('go','全部对局','arrow','text',2)}</div>
 ${rankStrip()}
 ${db.cfg.inbox?.length?`<div class="between wrap top"><span>有 ${db.cfg.inbox.length} 条短暂结算或冲突记录</span>${btn('desk-pending','去核对','note','soft sm')}</div>`:''}
 ${pending.length?pending.slice(0,6).map(r=>`<div class="listrow trow" data-act="${rpOnly(r)?'desk-digest':'edit'}" data-v="${r.id}"><div class="rankNo">${r.place?'#'+r.place:'—'}</div><div class="grow"><b>${replayTitle(r)}</b><small class="muted">${fmt(r.at)}　${r.mode} · ${sourceLabel(r)}</small></div><div class="right"><b>${rpOnly(r)?amount(r.rp)+' RP':nfmt(r.kills)+' 击杀 / '+nfmt(r.damage)+' 伤害'}</b><small>${rpOnly(r)?'仅净分，可单独确认':amount(r.rp)+' RP'}</small></div>${icon(rpOnly(r)?'next':'edit',16)}</div>`).join(''):'<p class="hint top">识别不清的对局会留在这里，核对后再计入统计。</p>'}`;
}
function scoreNotice(w){
 const preview=draftStatus(w);if(preview)return preview;
 const latest=w.lastRP;
 if(!latest||!latest.id)return '';
 if(w.shown?.latest===latest&&w.shown.rows===db.rows&&w.shown.inbox===db.cfg.inbox)return w.shown.text;
 const stored=db.rows.find(r=>r.id===latest.id),candidate=db.cfg.inbox?.find(c=>c.row.id===latest.id);
 const rp=stored?.rp??candidate?.row.rp;
 const text=rp==null?'':'最近读到 '+signed(rp)+' RP'+(candidate?(latest.flash?'（单帧待核）':'（待核对）'):stored.review?'（待核对）':'');
 w.shown={latest,rows:db.rows,inbox:db.cfg.inbox,text};
 return text;
}
function writeAction(w){
 return w.error&&w.readings?.length?btn('auto-retry','重试写入 '+w.readings.length+' 条','refresh','soft sm'):'';
}
function liveSummary(w){
 const score=scoreNotice(w),mic=w.clips?.mic?'麦克风已开':w.clips?'麦克风已关':'只记战绩';
 if(w.error)return w.error;
 if(w.live&&w.replayError)return '战绩继续记录 · 录像暂停，去精彩时刻查看原因';
 const prefix=!w.saved&&w.drafted?'局中读数已保留':'已记录 '+w.saved+' 局';
 return [prefix,score||(!w.live?'可查看本次战报':mic)].join(' · ');
}
function watchDetails(w){
 if(!w.live&&!w.started)return '可以先开启，再启动 Apex。检测到唯一游戏窗口后自动连接。';
 const t=Date.now(),score=scoreNotice(w);
 let status=score&&w.status.startsWith('已保存净分')?'净分已保存':w.status;
 if(w.live&&!w.packOnly){
  if(t-(w.lastSeen||w.started)>6500)status='暂时收不到游戏画面，请还原游戏窗口或使用无边框模式。';
  else if(w.badgeOnly)status='系统文字识别暂不可用，仍在读右上角 RP。请检查 Windows 识别语言和分辨率。';
  else if(w.frames>=3&&t-Math.max(w.lastBadge||0,w.lastWords||w.started)>6700)status='已连接，但没读到文字。请检查画面和系统 OCR 语言包。';
  else if(w.lastMiss&&t-w.lastMiss<10000&&!w.pending&&w.lastMiss>(w.lastSave||0))status='未找到本人战绩栏，可核对昵称或手动指定列。';
 }
 return [w.error||status,w.readings?.length?'待写入 '+w.readings.length+' 条':'',score,w.live?'已识别 '+w.frames+' 帧':'',w.badgeReads?'读到局中 '+w.badgeReads+' 帧':'',w.quick?'快速补读 '+w.quick+' 帧':'',w.reconciled?'连排补回 '+w.reconciled+' 局':'',w.disagreements?'已跳过 '+w.disagreements+' 帧冲突读数':'',w.live&&w.replayError?'录像已暂停':'',w.packOnly?'':w.saved?'已保存 '+w.saved+' 局':w.drafted?'已暂存局中读数':'等待读取结算'].filter(Boolean).join(' · ');
}
function watchStatus(){
 return `<div class="between wrap"><h2 class="row">${icon('photo',20)}自动识别结算</h2><span class="pill ${watch.live?'positive':''}">${watch.live?'运行中':'未运行'}</span></div>
 <p class="hint top" id="watchText">${esc(watchDetails(watch))}</p><span id="retryCapture">${writeAction(watch)}</span>`;
}
let paneMark=[];
function paintFusion(){
 const box=$('#fusionPane'),mark=[box,db.cfg,db.rows,rankService,feed.active,feed.message,feed.next];
 if(box&&mark.some((v,i)=>v!==paneMark[i])){refreshPanel(box,fusionPane());paneMark=mark}
}
function updateAuto(){
 if(inGame||document.hidden)return;
 paintSession();
 updateBadge();
 if(real)return;
 if(tab===12)refreshTracker();
 if($('#autoBar'))refreshPanel($('#autoBar'),barInner());
 if(tab!==7||!$('#watchText'))return;
 const text=watchDetails(watch);
 if($('#retryCapture'))refreshPanel($('#retryCapture'),writeAction(watch));
 if(watch.live||watch.started)$('#watchText').textContent=text;
 const label=$('#thisRoundLabel');
 if(label&&watch.live){const reading=readingBanner(watch);if(label.textContent!==reading)label.textContent=reading}
 $('#watchState .pill').className='pill '+(watch.live?'positive':'');
 $('#watchState .pill').textContent=watch.live?'运行中':'未运行';
 paintFusion();
 refreshPanel($('#rankSync'),syncCard());
 const review=$('#reviewList');if(review&&(review._rows!==db.rows||review._inbox!==db.cfg.inbox||review._rank!==db.cfg.rankDrafts)){refreshPanel(review,reviewList());review._rows=db.rows;review._inbox=db.cfg.inbox;review._rank=db.cfg.rankDrafts}
 if($('#endWatch')&&!watch.live)autoPage();
}
async function windowsList(){
 const target=$('#windows');if(!target||watch.live)return;
 const list=await api('gamesList');if(!target.isConnected)return;
 const previous=target.value;
 target.innerHTML=list.length?(list.length>1?'<option value="">有多个窗口，请选择一个</option>':'')+list.map((w,i)=>`<option value="${esc(w.key)}">${esc(w.name)}${list.length>1?' · '+(i+1):''}${w.paused?'（已最小化）':''}</option>`).join(''):'<option value="">未检测到 Apex，可预先开启自动记录</option>';
 if(previous&&list.some(w=>w.key===previous))target.value=previous;
}
function autoPage(){
 if(real){view.innerHTML='<div class="panel">'+empty('当前为演示模式','自动记录仅在真实档案中运行。',btn('demo','退出演示','close'))+'</div>';return}
 const opt=watch.live?watch.opts:chosenOptions(),live=watch.live;
 view.innerHTML=`<div id="deskRecorder"></div><section class="panel autoFocus">
 <div class="between wrap"><div id="watchState">${watchStatus()}</div><div class="row">${live?
 `<div class="row wrap" id="endWatch">${btn('go',watch.clips?'查看录像':'开启录像','film','soft',11)}${btn('auto-stop','停止记录','close','warn')}</div>`:
 `${btn('auto-test','识别自检','shield','text sm')}${btn('auto-start','开启自动记录','circlePlay','primary')}`}</div></div>
 <div class="recordChoices">${live?
 `<p class="running"><i class="dot"></i> ${opt.economy?'省资源':'快速识别'}　·　${esc(opt.nickname)||'未设昵称'}　·　<span id="thisRoundLabel">${esc(readingBanner(watch))}</span></p>`:
 `<label class="row" title="关闭后使用省资源模式"><input id="fastScan" type="checkbox" class="replayToggle" role="switch" ${opt.economy?'':'checked'}><span>快速识别<small>自动识别模式和所用传奇，结算时复核净分</small></span></label>
 <label class="row"><input type="checkbox" class="replayToggle" role="switch" id="autoClip"><span>同时录像<small>${soundLabel(clipOptions(db.cfg.clipPrefs))} · 麦克风默认关闭</small></span></label>
 ${btn('go','录像设置','film','text sm',11)}`}</div>
 ${live?'':`<details id="autoAdvanced"><summary><b>识别设置</b><span>自动识别模式和传奇　·　未识别时使用${esc(opt.mode)}　·　${esc(opt.nickname)||'自动定位本人战绩栏'}</span></summary>
 <label class="top">游戏窗口<div class="row"><select id="windows"><option value="">查找 Apex 窗口…</option></select>${btn('auto-refresh','刷新','','soft')}</div></label>
 <div class="twocol top"><label>游戏内显示名<input id="alias" value="${esc(opt.nickname)}" placeholder="识别多人结算时使用" maxlength="48"></label>
 <label>个人数据栏<select id="column">${['自动匹配昵称','左栏','中栏','右栏'].map((n,i)=>{const k=['auto','left','middle','right'][i];return `<option value="${k}" ${k===opt.position?'selected':''}>${n}</option>`}).join('')}</select></label>
 <label>未识别模式时${select('autoMode',modes,opt.mode)}</label><label>未识别传奇时${select('fallbackLegend',names,opt.legend,'留待复核')}</label></div>
   <label class="row top"><input id="autoVerify" class="replayToggle" type="checkbox" role="switch" ${opt.verify?'checked':''}>本人结算自动计入统计 <small>需自动匹配昵称，且战绩连续两次一致。</small></label></details>`}
 <div class="between wrap top"><div class="row wrap"><span class="hint">${esc(profileLabel())}</span>${btn('go','切换档案','profile','text sm',6)}</div>
 <div class="row"><span class="hint">${live&&watch.packOnly?'仅追踪礼包':tracked()?'正在同步追踪礼包':trackLog().follow?'启动后同时追踪礼包':'礼包追踪未联动'}</span>${btn('go','礼包估算','pack','text sm',12)}</div></div></section>
 <div class="panel" id="reviewList">${reviewList()}</div>
 <div class="panel" id="fusionPane">${fusionPane()}</div>
 <div class="split"><div id="rankSync" class="panel">${syncCard()}</div>
 <div class="panel"><h2>${icon('lock')}隐私与范围</h2><p class="hint top">只捕获所选游戏窗口，不读游戏内存或网络流量。录像保存在本机。可在「设置与更新」随时停止联动。</p>
 <details class="howItWorks"><summary>对局保存与统计规则</summary><p class="hint">净分或战绩连续两次识别一致时保存记录。启用「本人结算自动计入统计」后，还需匹配昵称，并确认地图、传奇和战绩。排位对局还需识别净 RP。负号读成点或「一」时，须在两张结算画面上看清负号笔画和数字，且与本局右上角连续两次的扣分一致。其他读数可到「待核对」确认。多人结算无法确认个人栏时跳过。切换档案或关闭游戏会停止捕获。</p></details></div></div>`;
 if(!live)windowsList();paintSession();syncUiPulse();
}
async function autoAction(a,v,el){
 if(real)return;
 switch(a){
 case 'auto-refresh':return windowsList();
 case 'auto-start':return startWatch(get('windows'),{nickname:get('alias').trim(),position:get('column'),mode:get('autoMode'),legend:get('fallbackLegend'),economy:!$('#fastScan').checked,verify:$('#autoVerify').checked},$('#autoClip').checked?clipOptions(db.cfg.clipPrefs):null);
 case 'auto-stop':return stopWatch();
 case 'auto-retry':{
  const w=watch;await retryReadings(w);
  if(activeRecorder(w))toast(w.error||(w.readings?.length?'正在写入，请稍候':'已保存到当前档案'));
  return;
 }
 case 'auto-test':return selfCheck();
 case 'auto-key':if(feed.active)return toast('请先停止定时同步。');return showKey();
 case 'auto-sync':if(feed.pending)return toast('正在同步，请稍候。');return syncRank();
 case 'auto-source':return api('rankSource',{index:+v});
 case 'auto-unlink':
  if(feed.active)throw Error('请先停止定时同步。');
  if(syncing)throw new Error('请等待本次同步完成。');
  if(!el.dataset.confirm){el.dataset.confirm='yes';el.textContent='再次点击确认清除';return}
  await api('forgetRank',{slot:users.active});rankService='';rankMessage='已关闭并清除密钥';updateAuto();break;
 }
}

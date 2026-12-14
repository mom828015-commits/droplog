let ladderPlatform='PC',ladderAutomatic=true;
const boardNames={PC:'PC',PS4:'PlayStation',X1:'Xbox',SWITCH:'Switch'};
const boardKeys=Object.keys(boardNames);
const ladders=Object.fromEntries(['all',...boardKeys].map(k=>[k,{data:null,busy:false,error:'',attempt:0,success:0}]));
const boardTime=t=>day(t).replaceAll('-','/')+' '+hour(t);
const boardStale=(item,summary=false)=>!!item&&Date.now()-item.stamp>(summary?100:20)*60000;
const changeText=n=>n==null?'—':`<span class="${n<0?'negative':n>0?'positive':'muted'}">${n>0?'+':''}${nfmt(n)}</span>`;
function boardCurrent(key){
 const live=ladders[key].data,all=ladders.all.data,c=all?.platforms[key];
 const fromSummary=!!c&&(!live||isCurrentBoard(all)&&!isCurrentBoard(live)||isCurrentBoard(all)===isCurrentBoard(live)&&all.stamp>live.stamp&&(all.split!==live.split||boardStale(live)));
 const src=fromSummary?all:live;
 if(!src)return null;
 const base=fromSummary?c:live;
 const combined=fromSummary?c.combined:null;
 const estimated=combined!=null&&combined>750?combined-750:null;
 return {cut:base.cut,masters:base.masters??estimated,combined,stamp:src.stamp,split:src.split,fromSummary,
  source:fromSummary?'Apex Legends Status':live.manual?'本地导入':'ApexRanked',stale:boardStale(src,fromSummary)};
}
function boardMine(key,cut){
 const reading=db.cfg.ranks?.[0];
 if(real||!reading||currentUser()?.platform!==key||!cut||crossesReset(db.cfg,reading.at,Date.now()))return null;
 const diff=reading.rp-cut;
 return {diff,at:reading.at,rp:reading.rp,label:diff===0?'与底分持平':(diff<0?'距底分还差 ':'高出底分 ')+nfmt(Math.abs(diff))+' RP'};
}
function isCurrentBoard(d){
 if(!d)return false;
 const s=currentSeason(db.cfg),phase=seasonPhase(s,Date.now());
 return phase!==3&&(phase?d.split==='S'+s.id+' · 赛段 '+phase:d.split.startsWith('S'+s.id+' · '));
}
function boardStripInner(){
 const key=currentUser()?.platform||'PC',latest=boardCurrent(key),d=isCurrentBoard(latest)?latest:null;
 const failed=d?.fromSummary?ladders.all.error:ladders[key].error;
 const pending=ladders[key].busy||ladders.all.busy;
 const stamp=d?`${d.stale||failed?'上次数据 · ':''}${fmt(d.stamp)} · ${d.source}`:latest?'等待当前赛段榜单':pending?'正在查询公开榜单…':failed?'暂时无法获取数据':ladderAutomatic?'等待更新':'已暂停自动刷新';
 return `<div class="between"><h2>排位动态 <small>${boardNames[key]}</small></h2>${btn('ladder-open','查看榜单','arrow','text',key)}</div>
 <div class="rankRow">${crest()}<span>猎杀底分</span><strong>${nfmt(d?.cut)} <small>RP</small></strong></div>
 <div class="rankRow">${crest(true)}<span>${d?.masters==null&&d?.combined!=null?'大师及以上':'大师人数'}</span><strong>${d?'≈ '+nfmt(d.masters??d.combined):'—'} <small>人</small></strong></div>
 <div class="rankStamp">${icon('clock',13)} ${stamp}</div>`;
}
function ladderStrip(){return real?'':'<section id="boardStrip" class="panel boardStrip">'+boardStripInner()+'</section>'}
function boardOverview(){
 const all=ladders.all.data;
 if(!all)return `<p class="hint top">${ladders.all.busy?'正在获取平台数据…':'暂无汇总数据。'}</p>`;
 return `<div class="scroll"><table class="boardTable"><thead><tr><th>平台</th><th>底分 RP</th><th>24h 变化</th><th>大师及以上</th></tr></thead><tbody>
 ${boardKeys.map(k=>{
  const d=all.platforms[k];
  return `<tr class="${k===ladderPlatform?'boardChosen':''}"><td>${btn('ladder-platform',boardNames[k],'','text',k)}</td><td><b>${nfmt(d?.cut)}</b></td><td>${changeText(d?.delta)}</td><td>${d?'约 '+nfmt(d.combined):'—'}</td></tr>`
 }).join('')}</tbody></table></div>
 <p class="hint top">${boardStale(all,true)||ladders.all.error?'上次数据 · ':''}${boardTime(all.stamp)}　${all.split}<br>每小时更新。人数包含猎杀者，由来源方估算，可能偏低。</p>`;
}
function boardContent(){
 const k=ladderPlatform,entry=ladders[k],all=ladders.all,d=boardCurrent(k),live=entry.data;
 const mine=isCurrentBoard(d)?boardMine(k,d?.cut):null,busy=entry.busy||all.busy;
 const rows=entry.parts?.[1]?.rows||live?.rows||[],onlyTotal=d?.masters==null&&d?.combined!=null;
 const errors=[entry.error?'ApexRanked · '+entry.error:'',all.error?'Apex Legends Status · '+all.error:''].filter(Boolean);
 if(d&&!isCurrentBoard(d))errors.push('以下是 '+d.split+' 的存档，等待当前赛段榜单。');
 const state=d?(d.stale||entry.error||d.fromSummary&&all.error?'上次数据':'来源更新')+' '+boardTime(d.stamp):busy?'正在加载公开数据…':ladderAutomatic?'暂无数据':'已暂停自动刷新';
 return `<div class="between wrap boardControls"><div class="seg">${boardKeys.map(p=>btn('ladder-platform',boardNames[p],'',k===p?'on':'',p)).join('')}</div>
 <div class="row wrap">${btn('ladder-auto',ladderAutomatic?'自动刷新已开':'自动刷新已关','clock',ladderAutomatic?'text boardEnabled':'text')}${btn('ladder-refresh',busy?'刷新中…':'刷新底分','refresh','soft sm')}</div></div>
 ${errors.length?`<div class="boardIssue">${errors.map(esc).join('<br>')} ${d?'已保留可用数据。':''}</div>`:''}
 <div class="boardStats">
 <div class="boardMetric cutHero">${crest()}<div class="between"><b>${boardNames[k]} 猎杀底分</b>${icon('trophy',20)}</div>
 <div class="num">${nfmt(d?.cut)} <small>RP</small></div><small>平台前 750 名 · ${d?.split||'当前赛段'}</small></div>
 <div class="boardMetric masterHero">${crest(true)}<div class="between"><b>${onlyTotal?'大师及以上':'大师人数'}</b>${icon('people',20)}</div>
 <div class="num">${nfmt(d?.masters??d?.combined)} <small>人</small></div><small>${onlyTotal?'含猎杀者 · 名额未满时不拆分':d?.fromSummary?'估算 · 合计扣除 750 个猎杀名额':'估算 · 不含猎杀者'}</small></div>
 <div class="boardMetric"><div class="between"><b>${mine?'我的底分差距':'榜首积分'}</b>${icon('trend',20)}</div>
 <div class="num">${mine?changeText(mine.diff):nfmt(rows.find(r=>r.pos===1)?.rp)} <small>RP</small></div>
 <small>${mine?`${mine.label} · ${fmt(mine.at)} 记录 ${nfmt(mine.rp)} RP`:esc(rows.find(r=>r.pos===1)?.name||'暂无榜首记录')}</small></div></div>
 <div class="between wrap boardMeta"><span>${state}${d?'　·　'+d.source:''}</span><span>${ladderAutomatic?(k==='SWITCH'?'汇总页每小时更新':'底分每 2 分钟检查 · 全榜每 30 分钟检查'):'手动刷新'} · 数据可能延迟</span></div>
 <div class="boardPair"><div class="panel">
 ${rosterPanel(k)}</div>
 <div class="stack"><div class="panel boardSummary"><div class="between wrap"><h2>各平台底分</h2>${btn('ladder-site','来源','link','text','all')}</div>${boardOverview()}</div>
 <div class="panel"><h2>统计说明</h2><p class="hint top">ApexRanked 提供 PC、PlayStation 和 Xbox 的独立大师估算。Apex Legends Status 提供四平台大师及以上合计。两处的更新时间和统计方法不同。</p>
 <p class="hint top">${mine?'分差取本档案最近一次总 RP。分数相同也不代表已获得名次。':'在相同平台的个人档案中留存总 RP，即可查看与底分的差距。'}</p></div></div></div>`;
}
function ladderPage(){
 if(real){view.innerHTML='<div class="panel">'+empty('当前为演示模式','退出演示后可查看公开排行榜。',btn('demo','退出演示','close'))+'</div>';return}
 view.innerHTML=seasonStrip()+'<section class="stack" id="boardPage">'+boardContent()+'</section>';
}
function boardPaint(){
 navPaint();
 if(real)return;
 if(tab===0&&$('#boardStrip'))refreshPanel($('#boardStrip'),boardStripInner());
 if(tab===8&&$('#boardPage')){
  const y=$('#rosterScroll')?.scrollTop||0;
  const field=document.activeElement,focused=field?.id==='rankFilter',at=field?.selectionStart;
  refreshPanel($('#boardPage'),boardContent());
  if($('#rosterScroll'))$('#rosterScroll').scrollTop=y;
  if(focused&&$('#rankFilter')){$('#rankFilter').focus({preventScroll:true});$('#rankFilter').setSelectionRange(at,at)}
 }
}
async function loadBoard(key,force=false){
 const st=ladders[key],t=Date.now();
 if(!st||st.busy||key==='SWITCH')return;
 const interval=st.error?(st.error.includes('10 分钟')?600000:300000):key==='all'?900000:tab===8?120000:300000;
 if(st.attempt&&t-st.attempt<(force?30000:interval))return;
 st.attempt=t;st.busy=true;boardPaint();
 try{
  const data=await api('ladder',{source:key});
  if(st.data&&data.stamp<st.data.stamp)throw new Error('来源返回较旧数据。');
  installPart(key,1,data);st.success=Date.now();st.error='';await keepBoards(key);
 }catch(err){st.error=err.message||'查询失败。'}
 finally{st.busy=false;boardPaint()}
}
function ladderPulse(force=false){
 if(real||![0,8].includes(tab))return;
 const manual=force===true;
 if(!manual&&(!ladderAutomatic||document.hidden||inGame))return;
 const key=tab===8?ladderPlatform:currentUser()?.platform||'PC';
 const requested=key==='SWITCH'?['all']:tab===8||ladders[key].error?[key,'all']:[key];
 if(manual&&requested.every(k=>ladders[k].busy||Date.now()-ladders[k].attempt<30000))return toast('刚刚查询过，两次手动刷新至少间隔 30 秒。');
 return Promise.all(requested.map(k=>loadBoard(k,manual))).then(async()=>{
  // A slow or unavailable primary must not make the home screen wait one
  // additional refresh interval before asking for the independent summary.
  if(!real&&!requested.includes('all')&&ladders[key]?.error&&[0,8].includes(tab)&&!document.hidden&&!inGame&&(manual||ladderAutomatic)){
   await loadBoard('all',manual);
  }
  if(!manual&&tab===8&&key===ladderPlatform&&ladderAutomatic&&!document.hidden&&!inGame)startFull(key,false);
  if(tab===0&&ladders[key].error&&!real&&ladderAutomatic&&key!=='SWITCH')return loadBoard('all');
 });
}
async function ladderAction(a,v){
 if(real)return;
 if(a.startsWith('ladder-list-'))return rosterAction(a.slice(12),v);
 if(a==='ladder-site')return api('ladderSite',{source:v});
 if(a==='ladder-open'||a==='ladder-platform'){
  if(!boardKeys.includes(v))return;
  if(ladderPlatform!==v)stopFull();
  ladderPlatform=v;
  if(tab!==8)go(8);else{ladderPage();ladderPulse()}
 }else if(a==='ladder-refresh')return ladderPulse(true);
 else if(a==='ladder-auto'){
  ladderAutomatic=await api('ladderAuto',{enabled:!ladderAutomatic});
  if(!ladderAutomatic)stopFull();boardPaint();ladderPulse();
 }
}

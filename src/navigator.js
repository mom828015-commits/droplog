// Dawn. All advice uses explicit local data and the logged-in app profile only.
let navRange=7,navSequence=null;
const navLogo=()=>'<svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="12" stroke-dasharray="15 4" transform="rotate(9 16 16)"/></g><path fill="currentColor" d="M16 0 19 13 30 16 19 19 16 32 13 19 2 16 13 13Z"/><circle cx="16" cy="16" r="2" fill="#eb4156"/></svg>';
function navStats(rows,days=navRange,t=Date.now()){
 const cut=new Date(t);cut.setHours(0,0,0,0);cut.setDate(cut.getDate()-days+1);
 const from=+cut;cut.setDate(cut.getDate()-days);
 const period=[],last=[],checkList=[];
 for(const x of rows){
  if(x.at<+cut||x.at>t||x.mode!==modes[0])continue;
  if(x.review||x.rp==null){if(x.at>=from)checkList.push(x);continue}
  (x.at>=from?period:last).push(x);
 }
 period.sort((a,b)=>b.at-a.at);checkList.sort((a,b)=>b.at-a.at);
 const samples=group(period,'map').filter(x=>maps.includes(x.label));
 const weak=samples.filter(g=>g.n>=3).sort((a,b)=>a.avg-b.avg||b.n-a.n)[0];
 const best=[...period].sort((a,b)=>b.rp-a.rp)[0];
 const errors=group(period.filter(r=>r.rp<0&&tags.slice(0,6).includes(r.tag)),'tag')[0];
 const s=summary(period),prev=summary(last);
 return {period,last,checkList,from,days,s,prev,samples,weak,best,errors,trend:s.n>=3&&prev.n>=3?Math.round(10*(s.avg-prev.avg))/10:null};
}
function navMistakes(log=db.cfg.ringLog||[]){
 const seen=new Set(),list=[];
 for(const a of log){
  const k=a.game+'-'+a.step;if(seen.has(k))continue;
  if(!a.hint){seen.add(k);if(!ringScore(a).hit)list.push(a)}
  else if(!ringScore(a).hit){seen.add(k);list.push(a)}
 }
 return list;
}
function navIdea(info){
 if(info.checkList.length)return ['这 '+info.checkList.length+' 局，咱们对一下分？','未确认的净分不计入这份战报。先从 '+fmt(info.checkList[0].at)+' 这一局开始。','去核对','edit',info.checkList[0].id];
 const lost=navMistakes().length;
 if(lost)return ['有 '+lost+' 道题值得重练','不看提示，再选一次落脚点。独立入圈后，这道题就移出错题本。','重练错题','nav-again',''];
 const g=info.weak;
 if(g&&g.avg<0)return ['从'+g.label+'练起','近 '+info.days+' 天已确认 '+g.n+' 局，场均 '+signed(+g.avg.toFixed(1))+' RP。先看落点附近的转移路线。','看落点','nav-drop',maps.indexOf(g.label)];
 if(info.best?.rp>0)return ['把这局的好判断留下来',info.best.map+' · '+info.best.legend+'，净增 '+info.best.rp+' RP。记下做对的一件事，下次再用。','写笔记','edit',info.best.id];
 return ['一起猜五个圈吧','你挑个落脚点，我来揭晓下一圈。','开始热身','nav-warm',''];
}
function navHome(){
 const h=navIdea(navStats(db.rows,7));
 return `<section class="dawnStrip"><div class="dawnWords"><button type="button" class="navOver" data-act="go" data-v="14">${craneMark(32)} 约点娘　/　领航手记 ${icon('next',15)}</button>
 <h2>${esc(h[0])}</h2><p>${esc(h[1])}</p>
 <div class="row">${btn(h[3],h[2],'arrow','primary sm',h[4])}${btn('paper-open','纸鹤路书','route','soft sm')}${btn('nav-sources','数据核对','shield','text sm')}</div></div>
 <button type="button" class="navFold" data-act="nav-art" aria-pressed="${!!db.cfg.hideGuide}" title="${db.cfg.hideGuide?'显示角色插画':'切换到简洁模式'}">${icon('photo',16)} ${db.cfg.hideGuide?'显示插画':'简洁模式'}</button></section>`;
}
function navBanner(x){
 const idea=navIdea(x);
 return `<section class="dawnStrip navigatorHero"><div class="dawnWords"><div class="navOver">${craneMark(32)} 约点娘　/　我的排位手记</div>
 <h2>${esc(idea[0])}</h2><p>${esc(idea[1])}</p><div class="row">${btn(idea[3],idea[2],'arrow','primary',idea[4])}${btn('nav-method','建议依据','note','soft')}</div></div></section>`;
}
function navSpark(x){
 const rows=x.period.slice(0,24).reverse();if(!rows.length)return '<div class="navMissing">记录第一局排位后，这里会显示累计净分曲线。</div>';
 let net=0;const pts=[0,...rows.map(r=>net+=r.rp)],min=Math.min(0,...pts),max=Math.max(0,...pts),yd=v=>max===min?46:8+74*(max-v)/(max-min),path=pts.map((v,i)=>(i?'L':'M')+(5+490*i/rows.length).toFixed(2)+' '+yd(v).toFixed(1)).join(' ');
 return `<svg viewBox="0 0 500 90" class="navPlot" preserveAspectRatio="none" role="img" aria-label="最近 ${rows.length} 局累计净分 ${signed(net)} RP"><defs><linearGradient id="navMist" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ca4722" stop-opacity=".38"/><stop offset="1" stop-color="#e3a338" stop-opacity="0"/></linearGradient></defs><path d="${path}L495 90H5Z" fill="url(#navMist)"/><path stroke="#784c3b66" stroke-dasharray="5 4" d="M0 ${yd(0)}h500"/><path stroke="#b0341a" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-width="2.2" fill="none" d="${path}"/><circle cx="495" cy="${yd(net)}" r="4" fill="#87280e"/></svg>`
}
function navMapRows(info){
 if(!info.samples.length)return '<p class="hint top">至少有一局已确认的排位后显示分图表现。记录时记得选择地图。</p>';
 return info.samples.map(g=>`<button type="button" data-act="nav-drop" data-v="${maps.indexOf(g.label)}" class="navMap"><span style="background-image:url('${sceneMap(g.label)}')"></span><b>${g.label}</b><small>${g.n} 局</small><strong>${amount(g.avg)} <small>RP / 局</small></strong>${icon('next',14)}</button>`).join('');
}
function navigatorPage(){
 const info=navStats(db.rows),r=info.s,prev=info.prev,miss=navMistakes(),log=(db.cfg.ringLog||[]).filter(x=>!x.hint),hit=log.filter(x=>ringScore(x).hit).length;
 const sample=(title,val)=>`<span><small>${title}</small><b>${val}</b></span>`;
 view.innerHTML=navBanner(info)+`<div class="navGrid"><div class="stack"><section class="panel parchment">
 <div class="between wrap"><h2>排位战报</h2>${segment('nav-range',['近 7 天','近 30 天'],navRange===7?0:1)}</div>
 <div class="navKpis">${sample('确认局数',r.n)+sample('净 RP',amount(r.rp))+sample('场均 RP',amount(r.avg))+sample('前五率',pct(r.rate))}</div>
 ${navSpark(info)}
 <div class="between wrap"><small class="muted">${r.n?'最近 '+Math.min(24,r.n)+' 局累计净分 · 从 0 起算':'待积累记录'}　/　前五率样本 ${r.placed} 局</small>${btn('nav-share','预览战报','arrowUp','text sm')}</div>
 <div class="navNote">${info.trend===null?'本期与上期各满 3 局后比较场均 RP。':'比前 '+navRange+' 天场均 '+signed(info.trend)+' RP，前期 '+prev.n+' 局。'} ${info.errors?'负分局常见笔记标签「'+esc(info.errors.label)+'」共 '+info.errors.n+' 局。':''}</div></section>
 <section class="panel"><div class="between"><h2>分图表现</h2>${btn('go','完整分析','bars','text',3)}</div>${navMapRows(info)}</section></div>
 <div class="stack"><section class="panel navTraining"><div class="between"><h2>猜圈热身</h2>${btn('nav-log','练习记录','list','text')}</div>
 <div class="navDial"><div style="--s:${log.length?Math.round(100*hit/log.length):0}%"><b>${log.length?Math.round(100*hit/log.length)+'%':'—'}</b></div><span>独立入圈率<small>${hit} / ${log.length} 题 · 另有 ${miss.length} 道错题</small></span></div>
 <div class="navPair">${btn('nav-warm','五题热身','compass','primary sm')}${btn('nav-again','重练错题','refresh','soft sm')}</div>
 <button type="button" data-act="nav-duet" class="duetLink">${craneMark(25)}<b>同题约战</b><small>和队友猜同一组圈</small>${icon('next',16)}</button>
 <p class="hint top">热身优先练习近期场均为负的地图。入圈率取最近 120 次作答中的无提示题。</p></section>
 <section class="panel"><div class="between"><h2>待你核对 <small>${info.checkList.length}</small></h2>${btn('go','自动记录','photo','text',7)}</div>
 ${info.checkList.slice(0,3).map(a=>`<button class="navTask" data-act="edit" data-v="${esc(a.id)}"><span>${fmt(a.at)}　${esc(a.map)}</span><b>${a.review?'待复核':'缺少 RP'} ›</b></button>`).join('')||'<p class="hint top">这段时间的记录都核对好啦。</p>'}</section>
 <section class="panel"><div class="between"><h2>数据来源</h2>${btn('nav-sources','逐项核对','shield','text')}</div><div id="navHealth">${navHealth()}</div></section>
 </div></div>`;
}
function navPaint(){
 if(!db?.cfg)return;
 if(tab===14&&$('#navHealth'))refreshPanel($('#navHealth'),navHealth());
 if(modal.open&&$('#navReportBody'))refreshPanel($('#navReportBody'),navSourceBody());
}
function navHealth(){
 const n=modes.filter((_,i)=>slot(db.cfg,i).online).length,k=currentUser()?.platform||'PC',b=boardCurrent(k),st=ladders[k];
 const valid=b&&isCurrentBoard(b),behind=valid&&(b.stale||(b.fromSummary?ladders.all:st).error);
 return `<div class="navRows"><span>公开排期</span><b>${n} / ${modes.length} 个模式</b></div><div class="navRows"><span>${boardNames[k]} 榜单</span><b>${real?'演示模式':!valid?'暂无本赛段数据':behind?'上次数据':b.source}</b></div>`;
}
function navSourceBody(){
 const now=Date.now(),key=(tab===8?ladderPlatform:currentUser()?.platform)||'PC',active=currentSeason(db.cfg),phase=seasonPhase(active,now);
 const row=(kind,name,mark,details)=>`<div class="sourceLine"><i class="${kind}"></i><div><b>${esc(name)}</b><small>${esc(details)}</small></div><strong>${esc(mark)}</strong></div>`;
 const table=modes.map((label,i)=>{
  const s=slot(db.cfg,i,now),t=calendar.slots[i];
  if(s.stale)return row('err',label,'待更新','没有覆盖当前时段的有效排期');
  const desc=s.online?(s.via==='sky'?'Skycraft':'Apex Legends Status')+' · '+fmt(t.stamp)+' 获取':s.custom?'本档案自定排期':'内置 S31 排期推算，请以大厅为准';
  return row(s.online?'ok':'maybe',label+' · '+s.map,s.online?'公开排期':s.custom?'手动校准':'推算',desc+' · '+hour(s.end)+' 换图');
 }).join('');
 const summary=ladders.all.data,rows=ladders[key].data;
 let diff='';
 if(!real&&key!=='SWITCH'&&rows?.cut>0&&isCurrentBoard(rows)&&isCurrentBoard(summary)&&rows.split===summary.split&&summary.platforms[key]?.cut>0){
  const n=rows.cut-summary.platforms[key].cut;
  diff=`<p class="navNote">${n?'两处底分相差 '+nfmt(Math.abs(n))+' RP。':'两处底分一致。'} 按各来源更新时间分别列出，不做平均。</p>`;
 }
 const source=(name,item,state,all=false)=>{
  const base=all?item?.platforms[key]:item;
  if(!base||real)return row('err',name,real?'演示已停用':'未取得',boardNames[key]+' · 暂无可验证的数据');
  const current=isCurrentBoard(item),cache=boardStale(item,all)||!!state.error,details=item.split+' · '+boardTime(item.stamp)+' · '+(all?'大师及以上约 '+nfmt(base.combined)+' 人':base.masters==null?'大师人数缺失':'大师约 '+nfmt(base.masters)+' 人');
  return row(!current?'err':cache||item.manual?'maybe':'ok',name+' / '+boardNames[key],(!current?'旧赛段':cache?'上次数据':item.manual?'本地导入':'底分')+' '+nfmt(base.cut)+' RP',details);
 };
 const pages=Object.values(ladders[key].parts),count=pages.reduce((sum,p)=>sum+p.rows.length,0),old=pages.filter(v=>boardStale(v)||!isCurrentBoard(v)).length;
 const season=active.manual?'手动设置':calendar.season?.end?'公开预计':'预置预计';
 return `<div class="between wrap navSources"><b>地图与赛季</b>${!real?btn('nav-check',calendar.busy?'更新中…':'刷新排期与底分','refresh','soft sm'):''}</div>${table}
 ${row(phase===3?'err':'maybe','S'+active.id+' · '+(phase===3?'已到期':phase?'赛段 '+phase:'赛段未知'),active.end?season:'暂无结束时间',active.end?seasonDate(active.end)+' 本地时间 · 以游戏内公告为准':'新赛季未提供可靠结束时间')}
 <div class="between navSources"><b>底分交叉核对</b>${btn('go','查看榜单','trophy','text',8)}</div>
 ${key==='SWITCH'?'':source(rows?.manual?'本地导入':'ApexRanked',rows,ladders[key])}
 ${source('Apex Legends Status',summary,ladders.all,true)}${diff}${real?'':rosterAudit(key)}
 <p class="hint top">${real?'演示模式不显示真实榜单。':key==='SWITCH'?'Switch 仅有平台汇总，支持手动导入。':'本机收录 '+count+' / 750 个名次，'+pages.length+' 页中有 '+old+' 页已过期或跨赛段。'} 大师人数为估算，未收录的玩家可能造成低估。</p>
 <div class="between navSources"><b>本地训练资料</b>${btn('go','查看落点','map','text',13)}</div>
 ${row('maybe','六张地图 · 历史样本','本地资料','五图共 '+ringData.length+' 组历史圈型，诸王峡谷仅有底图和手动标圈。进化收割器为候选点。')}
 <div class="between wrap top">${btn('calendar-link','EA 公告','link','text sm',6)}${btn('calendar-link','地图来源','link','text sm',8)}${btn('calendar-link','人数口径','link','text sm',4)}${btn('performance','检测网络','trend','soft sm')}</div>`;
}
function navSources(){dialog('数据核对',`<div id="navReportBody">${navSourceBody()}</div>`,true)}
function navMethod(){
 dialog('建议依据',`<p class="hint">约点娘使用本机规则，按当前档案分析。自然日以电脑时区为准，近 ${navRange} 天包含今天。缺少净分、待复核、未来时间的排位不参与表现计算。未填名次的记录不计入前五率。</p>
 <p class="hint top">优先处理未核对的记录，其次练习错题。单张图至少有 3 局确认样本才参与薄弱地图比较。没有足够样本时，只提供热身或笔记建议。</p><p class="hint top">错题本仅看最近 120 题，按同一局和同一轮次去重。使用提示答对不消除旧错题。历史样本不预告当前游戏的安全圈。</p>
 <div class="row end top">${btn('nav-art',db.cfg.hideGuide?'恢复角色插画':'切换简洁模式','photo','soft sm')}${btn('close','知道了','','primary sm')}</div>`);
}
function navQueue(repeat,preferred,log=db.cfg.ringLog||[]){
 if(repeat)return navMistakes(log).slice(0,5).map(v=>({game:v.game,step:v.step}));
 const recent=new Set(log.slice(0,20).map(r=>r.game)),used=new Set(),out=[];
 const bank=ringMaps.includes(preferred)?[preferred,...ringMaps.filter(m=>m!==preferred)]:ringMaps;
 for(let i=0;i<5;i++){
  const m=bank[(preferred>=0&&i<2)?0:preferred>=0?i-1:i],step=[0,1,0,1,2][i];
  const pool=ringPool(m,step).filter(n=>!used.has(n)),fresh=pool.filter(n=>!recent.has(n)),arr=fresh.length?fresh:pool;
  if(!arr.length)continue;
  const game=arr[Math.floor(Math.random()*arr.length)];used.add(game);out.push({game,step});
 }
 return out;
}
function navStart(repeat){
 if(!allowReview())return;
 const g=navStats(db.rows).weak,m=g?.avg<0?maps.indexOf(g.label):-1;
 const q=navQueue(repeat,ringMaps.includes(m)?m:-1);
 if(!q.length){
  dialog('错题本',`<h3>暂时没有错题</h3><p class="hint top">最近 120 次练习中，选在圈外的题会自动收进来。独立答对就会移出。</p><div class="row end top">${btn('nav-warm','先热身五题','compass','primary')}</div>`);return;
 }
 shut();ringCleanup();navSequence={repeat,q,index:0,answers:[]};navLoad();
}
function navLoad(){
 const seq=navSequence,a=seq.q[seq.index];
 Object.assign(ring,{mode:0,map:ringData[a.game][0],game:a.game,step:a.step,source:0,startStep:0,answer:null,pick:null,show:false,helped:false,wide:false,free:null,custom:null,zoom:true,editing:false,readout:null});
 go(9);
}
function navRibbon(){
 const seq=navSequence;if(!seq)return '';
 return `<div class="navRibbon">${navLogo()}<b>${seq.repeat?'错题重练':seq.code?'同题约战':'五题热身'}　${seq.index+1} / ${seq.q.length}</b>
 <div class="navSteps">${seq.q.map((_,i)=>'<i class="'+(seq.answers[i]?(seq.answers[i].hit?'hit':'miss'):i===seq.index?'here':'')+'"></i>').join('')}</div>
 <small>切换题型或地图会退出本组</small>${btn('nav-end','结束','close','text sm')}</div>`;
}
function navNextLabel(){return navSequence.index+1===navSequence.q.length?'查看小结':'下一题'}
function navAnswered(r){
 const seq=navSequence;if(!seq)return;
 const a=seq.q[seq.index];if(r.game!==a.game||r.step!==a.step){navSequence=null;return}
 seq.answers[seq.index]={...r,...ringScore(r)};
}
function navAdvance(){
 const seq=navSequence;if(!seq?.answers[seq.index])return;
 if(seq.index+1<seq.q.length){seq.index++;navLoad();return}
 seq.done=true;memoSavePage();
 const results=seq.answers,ind=results.filter(r=>!r.hint),hits=ind.filter(r=>r.hit).length;
 const lost=navMistakes().length;
 const code=seq.code||(!seq.repeat&&duetCode(seq.q));
 dialog(seq.repeat?'重练小结':seq.code?'约战小结':'热身小结',`<div class="navFinish">${craneMark(60)}<b>${hits} / ${ind.length} 独立入圈</b><small>提示作答 ${results.length-ind.length} 题 · 错题本剩 ${lost} 题</small></div>
 ${results.map(r=>`<div class="navRows"><span>${maps[ringData[r.game][0]]} · 第 ${r.step+1} → ${r.step+2} 圈</span><small>偏差 ${r.offset}%</small><b class="${r.hit?'positive':'negative'}">${r.hint?'提示 · ':''}${r.hit?'入圈':'圈外'}</b></div>`).join('')}
 <p class="hint top">偏差表示所选站点离新圆心有多远，100% 刚好是新圈边缘。</p>
 <div class="row end top wrap">${code?btn('nav-duet','分享本组题码','copy','text sm',code):''}${btn('go','回领航室','back','soft',14)}${btn(lost?'nav-again':'nav-warm',lost?'重练错题':'再来五题','refresh','primary')}</div>`);
}
// The canvas uses only aggregates. The bitmap contains no profile, UID, note, or hidden export metadata.
function navCard(data){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=560;
 const c=canvas.getContext('2d'),grad=c.createLinearGradient(0,0,1070,560);
 grad.addColorStop(0,'#433025');grad.addColorStop(.58,'#1a2a29');grad.addColorStop(1,'#122121');c.fillStyle=grad;c.fillRect(0,0,1080,560);
 const txt=(s,x,y,size,col='#f8f5ee',weight=650)=>{c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';c.fillStyle=col;c.fillText(s,x,y)};
 c.save();c.translate(917,46);for(let i=0;i<100;i++){c.rotate(Math.PI/50);c.fillStyle=i%5?'#ffbf8e57':'#ffbf8eab';c.fillRect(-1,152,2,i%5?6:17)}
 for(const r of [65,135,145,177,240]){c.strokeStyle='#ffbe842f';c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke()}
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.beginPath();c.moveTo(0,125);c.lineTo(-22,0);c.lineTo(0,0);c.closePath();c.fillStyle='#f8b970';c.fill()}
 c.restore();
 txt('跃点   /   纸鹤手记',55,65,25,'#ffc390');txt('近 '+data.days+' 天的排位战报'+(real?'   ·   演示数据':''),55,145,48);
 txt(day(data.from).replaceAll('-','.')+'    –    '+day().replaceAll('-','.'),57,190,21,'#b5bfd1',400);
 const items=[['净 RP',data.s.rp===null?'—':signed(data.s.rp)],['确认局数',data.s.n],['前五率',pct(data.s.rate)],['胜场',data.s.placed?data.s.win:'—']];
 items.forEach(([a,v],i)=>{const x=[55,425,656,881][i];txt(a,x,272,22,'#cbc7cf');txt(v,x,345,54,i?'#fff7f2':'#ffc286')});
 const a=data.period.slice(0,28).reverse();const peak=Math.max(...a.map(r=>Math.abs(r.rp)),1);
 c.fillStyle='#364059';c.fillRect(55,420,970,1);
 a.forEach((r,i)=>{const w=970/a.length;c.fillStyle=r.rp>0?'#62efd2':r.rp<0?'#fe5e70':'#949aaf';c.fillRect(55+i*w+w*.09,420,w*.82,-r.rp/peak*50||2)});
 txt('最近 '+a.length+' 局净分   /   名次样本 '+data.s.placed+' 局   /   待核对 '+data.checkList.length+' 局未计入',55,518,20,'#bac4d2',400);
 txt('本机记录',933,518,20,'#edc28b');return canvas;
}
function navShare(){
 const info=navStats(db.rows);
 if(!info.period.length){dialog('战报分享卡',`<h3>还没有可分享的排位记录</h3><p class="hint top">先在近 ${navRange} 天内记录一局排位并核对净 RP。</p><div class="row end top">${btn('go','去核对','list','soft',2)}${btn('new','记录对局','plus','primary')}</div>`);return}
 dialog('战报分享卡',`<div id="navCard"></div><p class="hint top">只显示本机汇总，不含账号、昵称、UID 和笔记。复制后可粘贴到聊天窗口，不会自动发布。</p><div class="row end top">${btn('close','关闭','','text')}${btn('nav-copy','复制图片','photo','primary')}</div>`,true);
 $('#navCard').append(navCard(info));
}
async function navAction(a,v,el){
 switch(a){
  case 'nav-duet':return duetDialog(v);
  case 'nav-duet-start':return duetStart(false);
  case 'nav-duet-accept':return duetStart(true);
  case 'nav-duet-copy':return duetCopy();
  case 'nav-end':
   if(tab!==9||!navSequence)return;
   navSequence=null;memoSavePage();return go(14);
  case 'nav-warm':return navStart(false);
  case 'nav-again':return navStart(true);
  case 'nav-sources':return navSources();
  case 'nav-method':return navMethod();
  case 'nav-art':return save({cfg:{...db.cfg,hideGuide:!db.cfg.hideGuide}},db.cfg.hideGuide?'已恢复角色插画':'已切换简洁模式');
  case 'nav-range':navRange=+v?30:7;return navigatorPage();
  case 'nav-share':return navShare();
  case 'nav-copy':{
   const c=$('#navCard canvas');if(!c)return;
   el.disabled=true;try{await api('copyReport',{image:c.toDataURL('image/png').split(',')[1]});toast('已复制战报图片')}finally{el.disabled=false}return;
  }
  case 'nav-drop':if(!maps[+v])return;go(13);return dropAction('dz-map',+v);
  case 'nav-log':return ringHistoryFromGuide();
  case 'nav-check':{
   const k=currentUser()?.platform||'PC';if(real||calendar.busy)return;
   el.disabled=true;try{
    await Promise.all([calendarRefresh(true),...Array.from(new Set([k,'all'])).map(s=>loadBoard(s,true))]);
   }finally{navPaint();el.disabled=false}return;
  }
 }
}
function ringHistoryFromGuide(){
 go(9);return ringAction('ring-log');
}


// Page timestamps are independent. Never guess nicknames or fill a missing rank by shifting positions.
function rosterAudit(k){
 const pages=Object.values(ladders[k].parts);
 if(!pages.length)return '';
 const stamps=pages.map(x=>x.stamp),first=Math.min(...stamps),last=Math.max(...stamps);
 const rows=pages.flatMap(p=>p.rows).sort((a,b)=>a.pos-b.pos),conflict=rankDifferences(pages);
 const gap=pages.length*50-rows.length,missing=15-pages.length;
 const status=[first===last?boardTime(last):boardTime(first)+' 至 '+fmt(last)];
 if(gap>0)status.push(gap+' 个名次未收录');
 if(missing>0)status.push(missing+' 页待补全');
 if(pages.some(p=>!isCurrentBoard(p)))status.push('包含旧赛段');
 if(pages.some(p=>boardStale(p)))status.push('含过期快照');
 if(conflict.inner||conflict.outer)status.push('※ 分数与名次顺序不一致（同页 '+conflict.inner+' 处，跨页 '+conflict.outer+' 处），保留来源原值');
 const tail=rows.at(-1),top=ladders[k].data;
 if(top?.cut&&tail?.pos===750&&top.cut!==tail.rp)status.push('第 750 名与首页底分相差 '+Math.abs(tail.rp-top.cut)+' RP，以各自更新时间为准');
 return `<small class="rosterAudit">${esc(status.join(' · '))}</small>`
}

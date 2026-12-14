const partIndices=Array.from({length:15},(_,i)=>i+1);
let filling=null;
for(const entry of Object.values(ladders))Object.assign(entry,{parts:{},page:1,filter:'',note:'',lastRound:0,lastManual:0,pending:[],tried:{},diskIssue:''});
function cleanPart(k,p,source){
 const {stamp,split,cut,masters,rows}=source;
 check(integer(stamp,1548979200000,Date.now()+900000)&&typeof split==='string'&&/^S\d{1,3} · 赛段 \d{1,2}$/.test(split),'来源时间或赛段无效。');
 const deltaOK=v=>v===null||integer(v,-10000000,10000000);
 if(k==='all'){
  const platforms={};
  for(const key of boardKeys){
   const r=source.platforms?.[key];
   if(!r)continue;
   check(integer(r.cut,1,10000000)&&integer(r.combined,0,10000000)&&deltaOK(r.delta),'平台汇总不完整。');
   platforms[key]={cut:r.cut,combined:r.combined,delta:r.delta};
  }
  check(p===1&&Object.keys(platforms).length>0);
  return {stamp,split,platforms};
 }
 check(boardKeys.includes(k)&&partIndices.includes(p)&&source.key===k&&source.page===p,'平台或分页不符。');
 if(k!=='SWITCH')check(integer(cut,1,10000000)&&(masters===null||integer(masters,0,10000000)),'底分格式无效。');
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=50,'该页没有玩家数据。');
 const seen=new Set();
 const clean=rows.map(({pos,rp,delta,name})=>{
  check(integer(pos,p*50-49,p*50)&&!seen.has(pos)&&integer(rp,1,10000000)&&deltaOK(delta),'名次或 RP 格式无效。');
  check(typeof name==='string'&&name.trim()&&name.length<=96&&!/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name),'昵称无效。');
  seen.add(pos);return {pos,rp,delta,name:name.trim()};
 }).sort((a,b)=>a.pos-b.pos);
 return {stamp,split,key:k,page:p,cut:k==='SWITCH'?null:cut,masters:k==='SWITCH'?null:masters,rows:clean,manual:source.manual===true};
}
function installPart(k,p,raw){
 const entry=ladders[k],data=cleanPart(k,p,raw),old=entry.parts[p];
 const base=entry.parts[1]||Object.values(entry.parts)[0];
 if(base&&base.split!==data.split){
  check(p===1&&data.stamp>=base.stamp,'其他赛段的数据已跳过。');
  entry.parts={};entry.page=1;entry.filter='';entry.lastRound=0;entry.pending=[];entry.tried={};
 }
 if(old&&data.stamp<old.stamp)throw Error('来源返回较旧数据。');
 entry.parts[p]=data;
 if(p===1&&k!=='SWITCH')entry.data=data;
}
async function restoreBoards(){
 let result;
 try{result=await api('ladderCache')}catch{return}
 let seed={};try{seed=JSON.parse(result.seed.replace(/^\uFEFF/,''))}catch{}
 for(const k of Object.keys(ladders)){
  let fromDisk={};
  try{fromDisk=JSON.parse(result.cache[k]||'{}')}catch{}
  for(const src of [seed[k],fromDisk]){
   for(const p of partIndices){
    if(!src?.[p])continue;
    try{installPart(k,p,src[p])}catch{}
   }
  }
 }
}
async function keepBoards(k){
 const st=ladders[k];
 try{await api('saveLadder',{source:k,text:JSON.stringify(st.parts)});st.diskIssue=''}
 catch{st.diskIssue='本地写入失败，请检查可用空间。'}
}
// A paused or interrupted direct refresh should make progress on its next attempt.
// Persisted page timestamps remain the authority across restarts.
function refreshOrder(st,manual,now=Date.now()){
 const waiting=new Set(st.pending||[]),stamp=p=>st.parts[p]?.stamp||0;
 const list=partIndices.slice(1).filter(p=>manual?(waiting.size===0||waiting.has(p)):waiting.has(p)||!st.parts[p]||now-stamp(p)>=1800000);
 const weight=p=>p===st.page?-4:p===15?-3:!st.parts[p]?-2:waiting.has(p)?-1:0;
 return list.sort((a,b)=>weight(a)-weight(b)||stamp(a)-stamp(b)||a-b);
}
function refreshLabel(st){
 return st.pending?.length?'继续更新 '+st.pending.length+' 页':'更新全榜';
}
function stopFull(){
 if(!filling)return;
 const job=filling,st=ladders[job.key];
 filling=null;
 st.note='已暂停，'+(st.pending?.length?'剩余 '+st.pending.length+' 页可稍后继续。':'本地数据仍可查看。');
 if(job.wake)job.wake();
}
function rosterDelay(job,ms){
 if(filling!==job||ms<=0)return Promise.resolve();
 return new Promise(done=>{
  const finish=()=>{clearTimeout(timer);job.wake=null;done()};
  const timer=setTimeout(finish,ms);job.wake=finish;
 });
}
async function startFull(k,manual){
 if(k==='SWITCH'||filling||tab!==8||real||ladderPlatform!==k)return;
 const st=ladders[k],t=Date.now();
 if(!manual&&(st.error||t-st.lastRound<1800000))return;
 if(manual&&t-st.lastManual<60000){
  toast('请在 '+Math.ceil((60000-t+st.lastManual)/1000)+' 秒后继续更新。');return;
 }
 if(st.busy){if(manual)toast('正在更新底分，完成后可刷新全榜。');return}
 if(!manual&&!refreshOrder(st,false,t).length&&st.data)return;
 const job=filling={key:k,wake:null};
 if(manual)st.lastManual=t;
 st.lastRound=t;
 let blocked=0,warning='';
 try{
  if(manual||!st.data){
   await loadBoard(k,true);
   if(st.error)throw new Error(st.error);
  }
  if(filling!==job)return;
  if(!st.data)throw Error('无法取得当前赛段，保留本地榜单。');
  const split=st.data.split;
  const order=refreshOrder(st,manual,Date.now());
  st.pending=order.slice();
  for(const page of order){
   if(filling!==job||tab!==8||ladderPlatform!==k)return;
   if(st.data?.split!==split){st.note='赛段已切换，请重新更新。';return}
   if(!manual&&(document.hidden||inGame||!ladderAutomatic)){stopFull();return}
   if(Date.now()-(st.tried[page]||0)<30000){warning='刚查询过的页已暂缓。';continue}
   st.tried[page]=Date.now();
   st.note='直连更新第 '+page+' 页 · 剩余 '+st.pending.length+' 页';boardPaint();
   try{
    const data=await api('ladder',{source:k,page});
    if(filling!==job||st.data?.split!==split)return;
    installPart(k,page,data);st.pending=st.pending.filter(p=>p!==page);
    await keepBoards(k);blocked=0;
   }catch(e){
    warning=e.message||'连接中断。';
    if(warning.includes('10 分钟')||++blocked>=3)throw e;
   }
   if(filling!==job)return;
   if(page!==order.at(-1))await rosterDelay(job,blocked?3100*blocked:1400);
  }
  if(filling===job)st.note=st.pending.length?'第 '+st.pending.join('、')+' 页待更新，已保留原数据。'+warning:'本轮检查完成 · '+hour();
 }catch(err){
  if(filling===job)st.note='已保留本地数据。'+(st.pending?.length?'剩余 '+st.pending.length+' 页。':'')+(err.message||'暂时无法连接来源。');
 }finally{
  if(filling===job){filling=null;boardPaint()}
 }
}

function currentRanks(k){
 const st=ladders[k],byPos=new Map();
 for(const page of Object.values(st.parts))for(const r of page.rows)byPos.set(r.pos,r);
 const query=st.filter.trim().normalize('NFKC').toLowerCase(),rank=query.match(/^#?(\d{1,3})$/);
 const rows=Array.from({length:750},(_,i)=>byPos.get(i+1)||{pos:i+1});
 const found=!query?rows:rank?rows.filter(r=>r.pos===+rank[1]):rows.filter(r=>r.name?.normalize('NFKC').toLowerCase().includes(query));
 const pages=Math.max(1,Math.ceil(found.length/50)),idx=Math.min(st.page,pages);
 return {n:byPos.size,list:found.slice((idx-1)*50,idx*50),found:found.length,pages,idx};
}
// Keep the positions published by the source. Scores may be refreshed independently.
function rankDifferences(pages){
 const rows=pages.flatMap(item=>item.rows).sort((a,b)=>a.pos-b.pos),flags=new Set();
 let inner=0,outer=0;
 for(let j=1;j<rows.length;j++){
  const low=rows[j],high=rows[j-1],a=Math.ceil(high.pos/50),b=Math.ceil(low.pos/50);
  if(low.rp<=high.rp||b-a>1)continue;
  if(a===b)inner++;else outer++;
  flags.add(low.pos);flags.add(high.pos);
 }
 return {flags,inner,outer}
}
function rosterResults(k){
 const st=ladders[k],{n,list,found,pages,idx}=currentRanks(k),q=st.filter.trim();
 const view=st.parts[Math.ceil((list[0]?.pos||1)/50)],marked=rankDifferences(Object.values(st.parts)).flags;
 const desc=q?'找到 '+found+' 个名次':('第 '+(idx*50-49)+'–'+idx*50+' 名');
 return `<div class="between wrap bookNav"><span class="hint">${desc}</span><div class="row">
 ${btn('ladder-list-prev','','back','icon','','上一页')}
 <select id="partSelect" aria-label="榜单页码">${partIndices.slice(0,pages).map(p=>`<option value="${p}" ${idx===p?'selected':''}>${p} / ${pages}</option>`).join('')}</select>
 ${btn('ladder-list-next','','next','icon','','下一页')}</div></div>
 <div class="scroll boardScroll" id="rosterScroll"><table class="boardTable"><thead><tr><th>排名</th><th>玩家</th><th>RP</th><th>24h 变化</th></tr></thead><tbody>
 ${list.map(r=>{
  const part=st.parts[Math.ceil(r.pos/50)];
  const flag=marked.has(r.pos);
  const info=part?(part.manual?'手动导入':'ApexRanked')+' · '+boardTime(part.stamp)+(flag?' · 与相邻已收录名次分数顺序不一致，保留来源原值':''):'本页未下载';
  return `<tr title="${info}"><td><b class="placeTag place${r.pos}">#${r.pos}</b></td><td><span class="boardPlayer ${!r.name?'muted':''}" title="${esc(r.name||'')} · ${info}">${esc(r.name||(part?'来源未收录':'等待更新'))}</span></td><td><b>${nfmt(r.rp)}</b>${flag?'<span style="color:var(--gold)" aria-label="分数待核对"> ※</span>':''}</td><td>${changeText(r.delta)}</td></tr>`
 }).join('')}</tbody></table>${!found?'<p class="hint top">本地榜单没有匹配项，请检查昵称或名次。</p>':''}</div>
 <div class="between wrap top"><small class="muted">${q?'各页时间不同，悬停可查看':view?(view.manual?'导入时间 ':'来源更新 ')+boardTime(view.stamp):'暂无该页数据'}</small>${btn('ladder-list-last','第 750 名','next','text')}</div>`;
}
function rosterPanel(k){
 const st=ladders[k],parts=Object.values(st.parts),count=parts.reduce((n,p)=>n+p.rows.length,0),running=filling?.key===k;
 return `<div class="between wrap"><h2>${boardNames[k]} 猎杀榜</h2><div class="row wrap">
 ${k==='SWITCH'?'':btn(running?'ladder-list-stop':'ladder-list-fetch',running?'暂停更新':refreshLabel(st),'refresh','soft sm')}
 ${btn('ladder-list-transfer','本地导入 / 导出','','text')}</div></div>
 <p class="hint top">${parts.some(p=>p.manual)?'含本地导入数据':k==='SWITCH'?'本地导入':'ApexRanked · 无代理直连'}　${count} / 750 名已收录 · ${parts.length} / 15 页</p>${rosterAudit(k)}
 ${st.note||st.diskIssue?`<p class="hint">${esc(st.note)} ${esc(st.diskIssue)}</p>`:''}
 ${count?`<div class="row top"><input type="search" id="rankFilter" autocomplete="off" value="${esc(st.filter)}" placeholder="搜索全部昵称或名次，如 #750" maxlength="96" aria-label="搜索全榜"><button type="button" class="soft sm" data-act="ladder-list-last">定位 #750</button></div><div id="rankResults">${rosterResults(k)}</div>`:
 `<div class="empty">${icon('trophy',28)}<h3>${k==='SWITCH'?'Switch 支持本地导入':'暂无本地榜单'}</h3><p>${k==='SWITCH'?'来源未提供可直连的 Switch 逐名数据。可导入同平台的公开排名。':'请更新全榜或导入离线文件。'}</p></div>`}
 <div class="between wrap"><small class="muted">不同页更新时间可能不同，缺号不补排。</small>${btn('ladder-site','查看来源','link','text',k)}</div>`;
}
document.addEventListener('input',e=>{
 if(e.target.id!=='rankFilter')return;
 const st=ladders[ladderPlatform];st.filter=e.target.value;st.page=1;
 $('#rankResults').innerHTML=rosterResults(ladderPlatform);
});
document.addEventListener('change',e=>{
 if(e.target.id==='partSelect')setRankPage(+e.target.value);
});
function setRankPage(p){
 const k=ladderPlatform,st=ladders[k],pages=currentRanks(k).pages;
 st.page=Math.min(Math.max(p,1),pages);
 if($('#rankFilter'))$('#rankFilter').value=st.filter;
 if($('#rankResults'))$('#rankResults').innerHTML=rosterResults(k);
}
function exportRoster(k){
 return JSON.stringify({type:'droplog-leaderboard-v1',key:k,parts:ladders[k].parts});
}
function decodeRoster(k,text){
 check(text.length>0&&text.length<450000,'请选择榜单 JSON 或粘贴排名。');
 const parts={};
 if(text.trimStart().startsWith('{')){
  let parsed;
  try{parsed=JSON.parse(text)}catch{throw Error('无法解析 JSON 文件。')}
  check(parsed?.type==='droplog-leaderboard-v1'&&parsed.key===k,'请选择当前平台的跃点榜单文件。');
  for(const p of partIndices){
   if(parsed.parts?.[p])parts[p]=cleanPart(k,p,{...parsed.parts[p],manual:true});
  }
 }else{
  check(k==='SWITCH','电脑和其他主机平台请导入跃点导出的榜单 JSON。');
  const stamp=Date.now(),split=ladders.all.data?.split||ladders.PC.data?.split;
  const lines=text.trim().split(/\r?\n/);
  for(let i=0;i<lines.length;i++){
   const line=lines[i].trim();
   if(!line||i===0&&/^(排名|名次|rank)\s*[,\t]/i.test(line))continue;
   let fields=line.split(line.includes('\t')?'\t':',').map(s=>s.trim());
   check(fields.length===3||fields.length===4,'第 '+(i+1)+' 行需要排名、昵称、RP 和可选的变化。');
   const pos=Number(fields[0].replace(/^#/,'')),p=Math.ceil(pos/50);
   check(integer(pos,1,750),'名次需要在 1 至 750 之间。');
   const row={pos,name:fields[1],rp:Number(fields[2].replaceAll(',','')),delta:fields[3]?Number(fields[3].replaceAll(',','')):null};
   if(!parts[p])parts[p]={key:k,page:p,stamp,split,rows:[],manual:true};
   parts[p].rows.push(row);
  }
  for(const p of Object.keys(parts))parts[p]=cleanPart(k,+p,parts[p]);
 }
 const list=Object.values(parts);
 check(list.length&&list.every(v=>v.split===list[0].split),'文件为空或包含多个赛段。');
 const old=ladders[k].parts,base=old[1]||Object.values(old)[0];
 if(base&&base.split!==list[0].split)check(parts[1]?.stamp>=base.stamp,'不能用之前的赛段覆盖当前数据。');
 const result=base&&base.split===list[0].split?{...old}:{};
 let changed=0;
 for(const p of Object.keys(parts)){
  if(result[p]&&result[p].stamp>parts[p].stamp)continue;
  result[p]=parts[p];changed++;
 }
 check(changed>0,'本地已有更新的榜单。');
 return {parts:result,changed};
}
function transferRoster(k){
 const sw=k==='SWITCH';
 dialog(boardNames[k]+' · 本地榜单',`<p class="hint">可在能联网的电脑导出，再到本机导入。文件只含公开榜单。导入会按页替换同一平台、同一赛段中时间相同或更早的数据。</p>
 <div class="row top wrap">${btn('ladder-list-export','导出榜单 JSON','download','soft sm')}<input type="file" accept=".json${sw?',.csv,.tsv,.txt':''}" id="localRoster" style="max-width:280px"></div>
 <label class="top">${sw?'也可从表格粘贴，用制表符或英文逗号隔开。每行填写名次、昵称、总 RP 和可选的 24 小时变化，按导入时间标记。':'选择同平台文件或粘贴榜单 JSON。'}
 <textarea id="localRanks" rows="5" maxlength="450000" placeholder="${sw?'1,玩家昵称,30000,+280':'仅接受跃点榜单文件'}"></textarea></label>
 <p id="rankPreview" class="hint top"></p><div class="row end top">${btn('close','取消','','text')}${btn('ladder-list-preview','预览导入','upload','primary')}</div>`);
 const area=$('#localRanks'),info=$('#rankPreview'),button=$('[data-act="ladder-list-preview"]');
 function reset(){button.textContent='预览导入';button.dataset.confirm='';info.textContent=''}
 area.addEventListener('input',reset);
 $('#localRoster').onchange=async e=>{
  const f=e.target.files[0];reset();area.value='';if(!f)return;
  if(f.size>1000000){info.textContent='文件超过 1 MB。';return}
  try{area.value=await f.text()}catch{info.textContent='读取失败。'}
 };
}
async function rosterAction(act){
 const k=ladderPlatform,st=ladders[k];
 if(act==='last'){
  st.filter='';setRankPage(15);
  const last=$('#rosterScroll tbody tr:last-child');
  if(last){last.classList.add('boardChosen');last.scrollIntoView({block:'nearest'})}
 }
 if(act==='prev')setRankPage(st.page-1);
 if(act==='next')setRankPage(st.page+1);
 if(act==='fetch')return startFull(k,true);
 if(act==='stop'){stopFull();boardPaint()}
 if(act==='transfer')transferRoster(k);
 if(act==='export'){
  check(Object.keys(st.parts).length>0,'此平台还没有榜单。');
  if(await api('export',{leaderboard:true,format:'json',text:exportRoster(k)}))toast('已导出公开榜单');
 }
 if(act==='preview'){
  const next=decodeRoster(k,$('#localRanks').value.trim());
  const button=$('[data-act="ladder-list-preview"]');
  if(!button.dataset.confirm){
   $('#rankPreview').textContent='将更新 '+next.changed+' 页，更新后共 '+Object.values(next.parts).reduce((n,p)=>n+p.rows.length,0)+' 条。请确认来源和平台。';
   button.dataset.confirm='ok';button.textContent='确认导入';return;
  }
  if(st.busy)throw Error('请等待当前查询结束。');
  stopFull();
  await api('saveLadder',{source:k,text:JSON.stringify(next.parts)});
  st.parts=next.parts;st.pending=[];st.page=1;st.filter='';st.diskIssue='';
  if(k!=='SWITCH')st.data=st.parts[1]||null;
  st.note='已导入 '+next.changed+' 页。';shut();boardPaint();
 }
}

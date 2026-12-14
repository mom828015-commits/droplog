const tiers={Bronze:'青铜',Silver:'白银',Gold:'黄金',Platinum:'白金',Diamond:'钻石',Rookie:'菜鸟',Master:'大师','Apex Predator':'顶尖猎杀者',Predator:'顶尖猎杀者'};
function onlineTier(s){
 const value=String(s||'');
 return value.replace(/^(Bronze|Silver|Gold|Platinum|Diamond|Rookie|Master|Apex Predator|Predator)\b/,s=>tiers[s]).slice(0,32);
}
function renderGames(list){
 const gameRows=list.filter(g=>g&&Number.isFinite(Date.parse(g.matchTime))&&integer(g.rpChange,-99999,99999)).slice(0,25);
 if(!gameRows.length)return '<p class="hint">没有可显示的已收录排位记录。可查看公开网页或补录自己的结算截图。</p>';
 return `<p class="hint top">近期排位 · ${gameRows.length} 条　数据来自 Apex Ban Tracker，时间已转为本地时间。逐局接口按 UID 返回，未提供平台筛选。</p><div class="scroll top"><table><thead><tr><th>结束时间</th><th>传奇</th><th>净 RP</th><th>结算 RP</th></tr></thead><tbody>${gameRows.map(g=>{
  const name=legends.find(l=>l[1].toLowerCase()===String(g.legend).toLowerCase())?.[0]||g.legend||'未知';
  return `<tr><td>${datetime(Date.parse(g.matchTime)).replace('T',' ')}</td><td>${esc(name)}</td><td>${amount(g.rpChange)}</td><td>${integer(g.finalRp,0,10000000)?nfmt(g.finalRp):'—'}</td></tr>`;
 }).join('')}</tbody></table></div>`;
}
function rankMarkup(rank,q){
 check(String(rank.uid)===q.player&&String(rank.platform).toUpperCase()===q.platform,'服务返回的 UID 或平台与输入不符，请核对后重试。');
 const time=Date.parse(rank.lastUpdated),tier=onlineTier(rank.rankTier);
 const show=integer(rank.rankScore,0,10000000);
 return `<div class="between wrap"><div><h2>${esc(rank.username||q.player)}　<span class="pill">${q.platform}</span></h2><div class="hint">UID ${esc(q.player)}　${Number.isFinite(time)?'更新于 '+datetime(time).replace('T',' '):'更新时间未知'}</div></div>
 <h2 class="positive">${esc(tier)||'段位未知'}　${show?nfmt(rank.rankScore)+' RP':'暂无分数'}</h2></div><div id="games" class="top hint">正在加载该 UID 的排位记录…</div>`;
}
async function getOnline(q,token,send=(op,who)=>api('queryPlayer',{...who,op,token})){
 const box=$('#remote');
 if(pendingQuery||!box)return;
 const fields=$$('#queryForm input,#queryForm select,#queryForm button,#advanced button,#owner');
 pendingQuery=true;fields.forEach(b=>b.disabled=true);
 $('#token').value='';box.textContent='正在查询 Apex Ban Tracker…';
 try{
  if(q.kind==='name'){
   const a=await send('search',q);if(!box.isConnected)return;
   const hits=a.filter(r=>String(r.platform).toUpperCase()===q.platform&&/^\d{1,24}$/.test(r.uid)&&typeof r.username==='string');
   if(!hits.length){box.textContent='此平台在前 25 条结果中没有匹配。请确认完整 ID，或改用 UID。';return}
   box.innerHTML='<p class="hint">同名玩家可能有多个，核对平台和 UID 后点选。密钥临时保留到选中、取消或离开此页。</p>';
   for(const hit of hits){
    const b=document.createElement('button');b.className='soft top';b.style.cssText='display:flex;width:100%;justify-content:space-between;white-space:normal';
    b.innerHTML=`<b>${esc(hit.username)}</b><small>${q.platform}　UID ${esc(hit.uid)}</small><span class="positive">${integer(hit.rankScore,0,10000000)?nfmt(hit.rankScore)+' RP':'查看'}　›</span>`;
    b.onclick=()=>getOnline({platform:q.platform,kind:'uid',player:String(hit.uid)},token,send);
    box.append(b);
   }
   const cancel=document.createElement('button');cancel.textContent='取消查询';cancel.onclick=()=>box.replaceChildren();box.append(cancel);return;
  }
  const rank=await send('rank',q);if(!box.isConnected)return;
  box.innerHTML=rankMarkup(rank,q);
  const target=box.querySelector('#games');
  if(currentUser()?.kind!=='uid'||currentUser()?.player!==q.player||currentUser()?.platform!==q.platform){
   const use=document.createElement('button');use.className='soft sm top';use.textContent='用此 UID 建档并设置补录';
   use.onclick=async()=>{try{await chooseProfile('register',q,{after:'auto'})}catch(e){toast(e.message)}};
   box.insertBefore(use,target);
  }
  try{
   const games=await send('games',q);if(!target.isConnected)return;
   target.innerHTML=renderGames(games);
  }catch(e){target.textContent='排位记录没有载入。'+e.message}
  if(!box.isConnected)return;
  const match=currentUser();
  const canSave=match&&match.platform===q.platform&&(match.kind==='uid'?match.player===q.player:match.player.toLowerCase()===String(rank.username).toLowerCase());
  if(canSave&&integer(rank.rankScore,0,10000000)){
   const b=document.createElement('button');b.textContent='核对后保存段位到当前档案';b.className='soft top';
   b.onclick=()=>snapshot(onlineTier(rank.rankTier),rank.rankScore);box.prepend(b);
  }
 }catch(e){box.textContent=e.message}
 finally{pendingQuery=false;fields.forEach(b=>b.disabled=false)}
}
async function playerAction(a,v,el){
 if(real)return;
 if(a==='id-info')return api('infoSite',{index:+v});
 if(a==='id-snapshot')return snapshot();
 if(a==='id-delete'){
  if(!el.dataset.confirm){el.dataset.confirm='1';el.textContent='确认删除';return}
  return save({cfg:{...db.cfg,ranks:db.cfg.ranks.filter((_,i)=>i!==+v)}},'段位记录已移除');
 }
 const q=fromPlayerForm();
 if(a==='id-add')return chooseProfile('register',q);
 if(a==='id-site'||a==='id-recent'){
  const usingTracker=a==='id-recent'&&q.kind!=='uid';
  await api('playerSite',{...q,recent:usingTracker});
  if(tab===6)toast(usingTracker?'已转到 Apex Tracker，若页面无法加载可从公开段位页查看历史。':'已转到 Apex Legends Status。');
  return;
 }
 if(a==='id-api'){
  const token=get('token').trim();check(/^bp_[A-Za-z0-9_.~-]{6,253}$/.test(token),'请使用 Apex Ban Tracker 的 bp_ 接口密钥，或选择上方公开网页查询。');
  return getOnline(q,token);
 }
}

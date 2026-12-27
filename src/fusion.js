// Keep evidence separate from matches until it can be assigned without guessing.
let feed={active:false,pending:false,message:'',next:0,fail:0};
function stopFeed(){
 clearTimeout(feed.timer);
 feed={active:false,pending:false,message:'',next:0,fail:0};
}
function fusionConfig(c,out){
 if(c.inbox!=null){
  check(Array.isArray(c.inbox)&&c.inbox.length<=100);
  out.inbox=c.inbox.map(x=>{
   check(['uid','flash','conflict'].includes(x.kind)&&typeof x.reason==='string'&&x.reason.length<=96);
   const {id,at,mode,legend,map,place,kills,assists,deaths,damage,rp}=validRow(x.row);
   if(x.kind==='uid')check(integer(x.final,0,10000000)&&rp!=null);
   const linked=x.kind==='conflict'&&typeof x.link==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x.link)?{link:x.link}:{};
   return {...linked,kind:x.kind,reason:x.reason,final:x.kind==='uid'?x.final:null,row:{id,at,mode,legend,map,place,kills,assists,deaths,damage,rp,tag:'',note:'',origin:'auto',review:true}};
  });
 }
 if(c.receipts!=null){
  check(Array.isArray(c.receipts)&&c.receipts.length<=500);
  out.receipts=c.receipts.map(({at,id,rp,final})=>{
   check(integer(at,1548979200000,4102444800000)&&typeof id==='string'&&/^[a-zA-Z0-9_-]{0,64}$/.test(id)&&integer(rp,-9999,9999)&&integer(final,0,10000000));
   return {at,id,rp,final};
  });
 }
}
const rpFields=['rp','kills','damage','assists','deaths','place'];
const nearMatch=(a,b,ms=90000)=>a.mode===b.mode&&Math.abs(a.at-b.at)<=ms;
const compatible=(a,b)=>rpFields.every(k=>a[k]==null||b[k]==null||a[k]===b[k]);
const hasStats=r=>r.kills!=null&&r.damage!=null;
function enrich(a,b){
 const copy={...a};
 for(const k of rpFields)if(copy[k]==null)copy[k]=b[k];
 for(const k of ['map','legend'])if(copy[k]==='待确认')copy[k]=b[k];
 return copy;
}
function proof(r,config=db.cfg){return config.receipts?.find(i=>i.id===r.id)}
function sourceLabel(r){
 const evidence=db.cfg.rankEvidence?.find(x=>x.id===r.id),via=evidence?.via;
 if(evidence?.chain)return '连排核对 · '+(via==='tier'?'同段进度':'大厅总分');
 if(!via&&r.id.startsWith('chain_')&&!proof(r))return '连排核对';
 if(r.id.startsWith('single_')&&['total','tier'].includes(via))return via==='total'?'单帧 + 大厅总分差':'单帧 + 同段进度差';
 if(via)return {net:'结算净分',review:'手动核对',single:'结算单帧',total:'大厅总分差',tier:'同段进度差'}[via];
 if(r.id.startsWith('review_'))return '手动核对';
 if(r.id.startsWith('single_'))return '结算单帧';
 if(r.id.startsWith('total_'))return '大厅总分差';
 if(r.id.startsWith('tier_'))return '同段进度差';
 const p=proof(r);
 return p?(hasStats(r)?'UID + 对局':'UID'):(r.origin==='auto'?(r.id.startsWith('check_')?'单帧 + 总分':r.id.startsWith('gap_')?'总分核对':r.id.startsWith('uid_')?'UID':hasStats(r)?'画面识别':'净分记录'):'手动');
}
function queueIn(cfg,row,kind,reason,final=null,link=''){
 const list=cfg.inbox||[];
 if(list.some(x=>x.row.id===row.id||kind!=='uid'&&x.kind===kind&&(x.link||'')===link&&nearMatch(row,x.row,20000)&&compatible(row,x.row)&&hasStats(row)===hasStats(x.row)))return false;
 check(list.length<100,'待核对列表已满，请先处理记录。');
 cfg.inbox=[{kind,row,reason,final,...(link?{link}:{})},...list];return true;
}
function consumeFlash(cfg,row,fence=0){
 if(!cfg.inbox)return;
 const items=cfg.inbox.filter(x=>x.row.at>=fence&&x.kind==='flash'&&nearMatch(x.row,row,20000)&&compatible(x.row,row)&&rpFields.every(k=>x.row[k]==null||row[k]===x.row[k]));
 if(items.length===1)cfg.inbox=cfg.inbox.filter(x=>x!==items[0]);
}
function uidRow(g,now){
 if(!g||typeof g.matchTime!=='string'||!/(?:Z|[+-]\d\d:\d\d)$/i.test(g.matchTime))return null;
 const at=Date.parse(g.matchTime);
 if(!integer(at,now-86400000,now)||!integer(g.rpChange,-9999,9999)||!integer(g.finalRp,0,10000000)||!integer(g.finalRp-g.rpChange,0,10000000))return null;
 const legend=typeof g.legend==='string'&&g.legend.length<60&&readHero(g.legend)||'待确认';
 const row=validRow({id:'uid_'+at,at,mode:'排位',map:'待确认',legend,rp:g.rpChange,place:null,kills:null,damage:null,deaths:null,assists:null,origin:'auto',review:true,note:'',tag:''});
 return {row,final:g.finalRp};
}
function reconcile(games,score,now=Date.now()){
 check(Array.isArray(games)&&games.length<=25,'逐局数据格式异常');
 const cfg={...db.cfg},receipts=[...cfg.receipts||[]],rows=[],claimed=new Set(receipts.map(i=>i.id));
 const events=games.map(g=>uidRow(g,now)).filter(Boolean).sort((a,b)=>b.row.at-a.row.at);
 const local=db.rows.filter(r=>r.mode==='排位'&&r.at>=now-86640000);
 let added=0,merged=0,conflicts=0,skipped=games.length-events.length;
 // Match responses lack a platform field. Require a chain from the verified current score.
 let expected=score;
 for(const ev of events){
  const b=ev.row;
  const duplicateTime=events.some(o=>o!==ev&&o.row.at===b.at);
  if(duplicateTime||ev.final!==expected)expected=null;
  const linked=expected!==null;
  if(linked)expected-=b.rp;
  const seen=receipts.find(p=>p.at===b.at);
  if(seen){
   if(seen.rp!==b.rp||seen.final!==ev.final)conflicts++;
   continue;
  }
  if(db.rows.some(r=>r.id===b.id)||cfg.inbox?.some(x=>x.row.id===b.id))continue;
  if(!linked||Math.abs(b.rp)>2500){conflicts++;continue}
  if(local.some(r=>claimed.has(r.id)&&r.rp===b.rp&&nearMatch(r,b,15000)&&proof(r)?.final===ev.final)){conflicts++;continue}
  const nearby=local.filter(r=>nearMatch(r,b,120000)&&!claimed.has(r.id));
  const a=nearby[0];
  let target=b;
  if(a){
   const unique=nearby.length===1&&nearMatch(a,b)&&events.filter(o=>nearMatch(o.row,a,120000)).length===1;
   const sameLegend=a.legend==='待确认'||b.legend==='待确认'||a.legend===b.legend;
   if(!unique||!sameLegend||!compatible(a,b)||a.rp==null&&(!a.review||a.origin!=='auto')){
    queueIn(cfg,b,'uid','时间相近或数据不符，请选对应对局',ev.final);conflicts++;continue;
   }
   // A later, uniquely matched UID record can supply a missing legend even
   // when the automatic draft already has RP. Never amend reviewed rows.
   const missingHero=a.origin==='auto'&&a.review&&a.legend==='待确认'&&b.legend!=='待确认';
   target=a.rp==null||missingHero?enrich(a,b):a;
   if(target!==a)rows.push(target);
   merged++;
  }else{
   rows.push(b);added++;
  }
  claimed.add(target.id);
  receipts.unshift({id:target.id,at:b.at,rp:b.rp,final:ev.final});
  linkRankReceipt(cfg,target,events,b);
  consumeFlash(cfg,target);
 }
 cfg.receipts=receipts.sort((a,b)=>b.at-a.at).slice(0,500);
 return {cfg,rows,added,merged,conflicts,skipped,changed:added+merged>0||cfg.inbox!==db.cfg.inbox};
}
async function pollFeed(f=feed,fixture){
 if(f!==feed||!f.active||f.pending||real)return;
 clearTimeout(f.timer);
 const slot=users.active;
 if(busy||syncing||pendingQuery||modal.open){f.timer=setTimeout(()=>pollFeed(f),5000);return}
 f.pending=true;f.message=f.totals?'正在查询 ID 总分…':'正在核对段位和逐局记录…';updateAuto();
 try{
  const reply=await api('syncRank',{slot,...(f.totals?{}:{history:true}),...fixture});
  if(f!==feed||real||users.active!==slot)return;
  if(busy||modal.open||watch.lock)throw Error('本机正在记录，稍后重试');
  check(!f.totals||reply.service==='als','档案服务已更改');
  const result=f.totals?{cfg:{...db.cfg},rows:[]}:reconcile(reply.games,reply.score);
  const {cfg,rows,added,merged,conflicts,skipped}=result;
  const service=f.totals?'als':'abt',last=cfg.ranks?.find(x=>x.source===service);
  const fresh=!last||last.rp!==reply.score||day(last.at)!==day()||Date.now()-last.at>=1800000;
  if(fresh)cfg.ranks=[{at:Date.now(),rp:reply.score,tier:onlineTier(reply.tier)+( /^[1-4]$/.test(reply.division)?' '+['','I','II','III','IV'][+reply.division]:''),source:service},...cfg.ranks||[]].slice(0,120);
  const corroborated=f.totals&&fresh&&confirmFlash(cfg);if(corroborated)rows.push(corroborated);
  if(result.changed||fresh)await save({rows,cfg},'',true);
  f.fail=0;rankMessage=(f.totals?'ID':'UID')+' 同步于 '+hour();
  f.message=f.totals?hour()+' · 总分 '+nfmt(reply.score)+' RP · '+(corroborated?'已核对一条单帧净分':'每 4 分钟检查'):hour()+' · 新增 '+added+' 局 · 匹配 '+merged+' 局'+(conflicts?' · '+conflicts+' 条待核对或分数链不符':'')+(skipped?' · '+skipped+' 条超时或无效':'');
 }catch(e){f.fail++;f.message=e.message+' · 将延迟重试'}
 finally{
  f.pending=false;
  if(f===feed&&f.active){
   const delay=Math.min(900000,(f.totals?240000:120000)*2**Math.min(3,f.fail));f.next=Date.now()+delay;
   f.timer=setTimeout(()=>pollFeed(f),delay);updateAuto();
  }
 }
}
function startFeed(){
 check(!real&&currentUser()&&(rankService==='als'||currentUser().kind==='uid'&&rankService==='abt'),'请先配置段位同步。');
 if(feed.active)return;
 feed.totals=rankService==='als';feed.active=true;shut();pollFeed();
}
function confirmFeed(){
 if(rankService==='als')return dialog('开启 ID 总分核对',`<p class="hint">每 4 分钟用当前档案的 Apex Legends Status 密钥查询一次总 RP。结合本地每局净分计算未分配差额，单帧净分与短时间内的独立总分变化一致时可补录。无法从总分推断具体局数。切换档案或退出软件即停止。</p><div class="row bottom">${btn('close','取消','','text')}${btn('fusion-on','确认开启','refresh','primary')}</div>`);
 dialog('开启 UID 逐局补录',`<p class="hint">当前档案　${esc(profileLabel())}</p><p class="hint top">将核对最近 24 小时内最新 25 条已收录的排位记录，每 2 分钟查询一次段位和逐局接口。无须开窗口识别，也可搭配使用。请求计入你的 ABT 套餐。</p><p class="hint top">逐局接口只按 UID 返回。程序先检查平台和总分，再核对连续的积分变化。跨平台共用 UID 时仍可能混淆，请核实后再启用。切换档案或退出软件即停止。</p><div class="row bottom">${btn('close','取消','','text')}${btn('fusion-on','确认开启','refresh','primary')}</div>`);
}
function captureRow(d,opt,t){
 if(d.type==='game')return buildMatch(d,opt,t);
 const row=buildMatch({place:null,kills:null,damage:null,assists:null,deaths:null,rp:d.rp},opt,t);
 row.map=maps.includes(d.map)?d.map:'待确认';row.legend=names.includes(d.legend)?d.legend:'待确认';return row;
}
function nearbyReadings(row,ev){
 const linked=ev.round?.link&&db.rows.find(x=>x.id===ev.round.link&&x.mode===row.mode);
 if(linked)return [linked];
 return db.rows.filter(r=>r.at>=(ev.fence||0)&&nearMatch(row,r,90000)&&(nearMatch(row,r,60000)||proof(r)));
}
function complement(a,b){
 return compatible(a,b)&&((hasStats(a)!==hasStats(b)&&(a.rp!=null||b.rp!=null))||
   hasStats(a)&&hasStats(b)&&a.rp==null&&b.rp!=null);
}
async function disputedFrame(w,ev,t){
 const row=captureRow(ev.d,w.opts,t),cfg={...db.cfg};
 if(ev.round)ev.round.ambiguous=true;
 const label='结算先后出现 '+signed(ev.other)+' 和 '+signed(row.rp)+' RP，请核对最终数字';
 if(queueIn(cfg,row,'conflict',label,null,ev.round?.link||'')){
  await save({cfg},'',true);
  w.status='短暂结算出现不同分数，已放入待核对';
 }
}
async function missedFrame(w,ev,ready=false){
 if(!ev||busy||!ready&&editingRecords()||!w.opts||ev.d.type==='uncertain')return;
 const row=captureRow(ev.d,w.opts,ev.t);
 const recent=nearbyReadings(row,ev);
 if(recent.some(r=>compatible(r,row)&&rpFields.every(k=>row[k]==null||r[k]===row[k])))return;
 const cfg={...db.cfg};
 const only=recent.length===1?recent[0]:null;
 // If one page was visible for a single frame, keep it together with
 // its unique, complementary pending result. Never change a confirmed row.
 if(only?.review&&only.origin==='auto'&&nearMatch(only,row,20000)&&complement(only,row)&&
    !cfg.inbox?.some(x=>nearMatch(x.row,row,20000))){
  const found=enrich(only,row);
  bindRankDraft(cfg,ev,found);
  await save({rows:[found],cfg},'',true);
  noteRankResult(w,ev,found);
  w.latest=found.id;w.status='已合并短暂出现的结算 · 待核对';
  captureFeedback(w,ev.t,found.rp,true,true);
  return;
 }
 if(queueIn(cfg,row,'flash','只读到一帧，尚未确认')){
  const found=confirmFlash(cfg);
  await save({cfg,rows:found?[found]:[]},'',true);
  if(found){w.saved++;w.lastSave=ev.t;w.latest=found.id;w.status='单帧净分已用总分变化核对'}
  else w.status='结算只出现一帧 · 已保留到待核对';
  captureFeedback(w,ev.t,row.rp,true,!found,found?.id||row.id);
 }
}
async function storeEvent(w,ev,t){
 let row=captureRow(ev.d,w.opts,t);
 if(ev.weak)row.id=ev.weak+row.id.slice(4);
 const cfg={...db.cfg};
 const recent=nearbyReadings(row,ev);
 const exact=recent.filter(r=>compatible(row,r)&&rpFields.every(k=>row[k]==null||r[k]===row[k]));
 const pair=recent.filter(r=>r.review&&r.origin==='auto'&&complement(r,row));
 const last=recent[0];
 let target,added=false;
 const same=last&&last.id===ev.round?.link;
 const replace=same&&last.review&&last.origin==='auto'&&!proof(last)&&ev.round.weak&&!ev.weak&&row.rp!=null&&
   !cfg.rankEvidence?.some(x=>x.id===last.id&&['review','net'].includes(x.via))&&compatible({...last,rp:null},row);
 if(replace){
  rankSourceNote(cfg,last.id,'net');
  target=enrich({...last,rp:row.rp},row);w.status='结算净分已核对';
 }else if(same&&!last.review){
  target=last;w.status='保留已确认的对局';
 }else if(exact.length){
  target=exact[0];w.status='已跳过重复结算';
 }else if(pair.length===1&&recent.length===1){
  target=enrich(pair[0],row);
  w.status=hasStats(row)?'已合并个人战绩和净 RP':'已补入上一局净 RP';
 }else if(same||pair.length||last&&(!hasStats(row)||!hasStats(last)||t-last.at<18000)){
  // A linked round stays one match even on a long summary screen.
  if(ev.round)ev.round.ambiguous=true;
  const seen=same&&cfg.inbox?.some(x=>x.kind==='conflict'&&x.link===last.id&&x.row.at>=ev.round.from&&
   x.row.mode===row.mode&&rpFields.every(k=>x.row[k]===row[k]));
  const mismatch=['total','tier'].includes(ev.weak)?'单帧净分与大厅变化不同，请核对这局的结算分':'同一局出现不同读数，请核对分数和战绩';
  if(!seen&&queueIn(cfg,row,'conflict',same?mismatch:'附近有其他对局，请确认是否同一局',null,same?last.id:'')){
   await save({cfg},'',true);
   if(!same)captureFeedback(w,t,row.rp,true,false,row.id);
  }
  w.status=same?'同局读数不一致 · 已保留原记录，请核对':'接近上一局，已放入待核对';
 }else{
  const near=(cfg.inbox||[]).filter(x=>x.row.at>=(ev.fence||0)&&nearMatch(x.row,row,20000));
  const partial=!recent.length&&near.length===1&&near[0].kind==='flash'&&complement(row,near[0].row);
  if(partial)row=enrich(row,near[0].row);
  target=row;added=true;
  if(ev.verified&&w.opts?.verify&&!recent.length&&!partial)target.review=false;
  w.status=partial?'已合并两页结算 · 待核对':ev.d.partial?'已保留本人的模式和传奇，部分数据待核对':hasStats(row)?'已保存一局 · '+row.kills+' 击杀 / '+row.damage+' 伤害':'已保存净分 '+signed(row.rp)+' RP · 等待补全';
 }
 if(target){
  consumeFlash(cfg,target,ev.fence);
  bindRankDraft(cfg,ev,target);
  if(ev.weak&&target.review&&target.rp!=null&&!added&&!exact.length&&last?.rp==null&&!proof(target))rankSourceNote(cfg,target.id,ev.weak);
  const changed=!recent.includes(target);
  if(changed||cfg.inbox!==db.cfg.inbox||cfg.rankDrafts!==db.cfg.rankDrafts)await save({rows:changed?[target]:[],cfg},'',true);
  noteRankResult(w,ev,target);
  w.latest=target.id;if(added){w.saved++;w.lastSave=t}
  if(changed)captureFeedback(w,t,target.rp,!!target.review,ev.weak==='single');
 }
 if(!ev.buffered){w.lastSignature=ev.sig;w.pending=null}
}
// A total alone never creates a game. Require an independent, explicit signed result.
function confirmFlash(cfg,rows=db.rows){
 const b=cfg.ranks?.[0];if(!b||!['als','screen'].includes(b.source)||!cfg.inbox?.length)return null;
 const a=cfg.ranks.slice(1).find(v=>v.source===b.source);
 if(!a||a.at>=b.at||b.at-a.at>1800000||b.rp===a.rp||b.rp===0||a.rp===0)return null;
 if(crossesReset(cfg,a.at,b.at))return null;
 const nearby=cfg.inbox.filter(x=>x.row.mode==='排位'&&x.row.at>a.at&&x.row.at<=b.at);
 if(nearby.length!==1||nearby[0].kind!=='flash')return null;
 const r=nearby[0].row;
 if(r.rp!==b.rp-a.rp||Math.abs(r.rp)>1000||rows.some(v=>v.mode==='排位'&&v.at>a.at-60000&&v.at<=b.at+60000))return null;
 const row={...r,id:'check_'+r.at};
 if(rows.some(v=>v.id===row.id))return null;
 cfg.inbox=cfg.inbox.filter(x=>x!==nearby[0]);
 return row;
}
function intervalGaps(){
 const list=db.cfg.ranks||[],gaps=[];
 for(let i=0;i+1<list.length&&gaps.length<8;i++){
  const b=list[i],a=list.slice(i+1).find(v=>v.source===b.source);
  if(!a||a.at>=b.at||b.at-a.at>7200000||b.at<Date.now()-86400000)continue;
  if(crossesReset(db.cfg,a.at,b.at))continue;
  const rows=db.rows.filter(r=>r.mode==='排位'&&r.at>a.at&&r.at<=b.at);
  const known=sum(rows,'rp'),left=b.rp-a.rp-known,missing=rows.filter(r=>r.rp==null);
  if((left||missing.length)&&Math.abs(left)<=2500)gaps.push({a,b,known,left,rows,missing});
 }
 return gaps;
}
function gapDialog(key){
 const gap=intervalGaps().find(g=>g.b.at===+key);check(gap,'记录已变化，请刷新。');
 const {a,b,known,left,missing}=gap;
 dialog('核对总分变化',`<p class="hint">${fmt(a.at)} 至 ${fmt(b.at)}　${nfmt(a.rp)} → ${nfmt(b.rp)} RP</p>
 <p class="top">总变化 ${amount(b.rp-a.rp)}　已记录 ${amount(known)}　未分配 ${amount(left)} RP</p>
 <p class="hint top">这个区间可能包含多局、延迟或重置。只有确认剩余分差恰好对应一局时才能使用。补建时采用区间结束时间，可再编辑。</p>
 ${missing.length>1?'<p class="hint top">有多局缺分，请先在对局记录中逐局核实。</p>':`<label class="row top"><input type="checkbox" id="oneGap">我确认只有这一局缺分，且分数已更新</label>`}
 <div class="row wrap bottom">${btn('close','取消','','text')}${missing.length>1?btn('go','查看对局','list','soft',2):btn('fusion-fill',missing.length?'填入 '+fmt(missing[0].at)+' 的对局':'补建一局','','primary',key)}</div>`);
}
async function fillGap(key){
 const g=intervalGaps().find(x=>x.b.at===+key);
 check(g&&g.missing.length<2&&$('#oneGap')?.checked,'请先确认仅有这一局缺分。');
 check(!(db.cfg.inbox||[]).some(x=>x.row.mode==='排位'&&x.row.at>g.a.at&&x.row.at<=g.b.at),'请先核对该时段的候选记录，避免重复计分。');
 const row=g.missing.length?{...g.missing[0],rp:g.left}:{...captureRow({type:'rp',rp:g.left},{mode:'排位'},g.b.at),id:'gap_'+g.b.at};
 check(g.missing.length||!db.rows.some(r=>r.id===row.id),'该时段已经补录。');
 await save({rows:[row]},'已核对 '+signed(g.left)+' RP');
}
function matchBrief(r){return fmt(r.at)+'　'+r.legend+'　'+(r.rp==null?'净分未知':signed(r.rp)+' RP')+(hasStats(r)?'　'+r.kills+' 击杀 / '+r.damage+' 伤害':'')}
function conflictReading(current,alternate){
 const next=enrich(current,alternate);
 for(const k of rpFields)if(alternate[k]!=null)next[k]=alternate[k];
 return next;
}
function conflictCard(title,row,source){
 const details=[row.place!=null?'第 '+row.place+' 名':'',row.kills!=null?row.kills+' 击杀':'',
  row.assists!=null?row.assists+' 助攻':'',row.deaths!=null?row.deaths+' 死亡':'',row.damage!=null?row.damage+' 伤害':''].filter(Boolean);
 return `<div class="rankEvidence top"><div><b>${title}</b><small>${esc(sourceLabel(source))}${details.length?' · '+details.join(' / '):''}</small></div>
  <strong>${row.rp==null?'净分未知':signed(row.rp)+' RP'}</strong></div>`;
}
function cueDialog(id){
 const x=db.cfg.inbox?.find(x=>x.row.id===id);check(x,'已处理该记录');
 const linked=x.kind==='conflict'&&x.link&&db.rows.find(r=>r.id===x.link&&r.mode===x.row.mode);
 if(linked){
  const usable=linked.review&&linked.origin==='auto'&&!proof(linked);
  const next=conflictReading(linked,x.row),scored=linked.rp!=null&&next.rp!=null&&next.rp!==linked.rp;
  return dialog('同一局的两次读数',`<p class="hint">${fmt(linked.at)}　${usable?'选出与结算页一致的读数。这一局仍需确认后才计入统计。':'这局已有确定记录，保留原值。'}</p>
   ${conflictCard('当前记录',linked,linked)}${conflictCard('另一读数',next,x.row)}
   <div class="row wrap bottom">${btn('close','稍后核对','','text')}${btn('fusion-ignore',scored?'保留 '+signed(linked.rp)+' RP':'保留原记录','','soft',id)}
   ${usable?btn('fusion-use',scored?'改用 '+signed(next.rp)+' RP':'采用另一读数','','primary',id):''}</div>`);
 }
 const a=x.row,choices=db.rows.filter(r=>nearMatch(a,r,300000)&&compatible(a,r)&&(!proof(r)||x.kind!=='uid'));
 dialog('核对秒匹记录',`<p class="hint">${esc(x.reason)} · ${x.kind==='uid'?'UID':'画面识别'}</p><h3 class="top">${esc(matchBrief(a))}</h3>
 <p class="hint top">可合并至前后 5 分钟内数据相符的一局，只填空缺。若确实是另一局，可单独保存。</p>
 ${choices.map(r=>`<div class="between wrap top"><span>${esc(matchBrief(r))}</span>${btn('fusion-join','合并到此局','','soft sm',id+'|'+r.id)}</div>`).join('')}
 <div class="row wrap bottom">${btn('fusion-ignore','忽略','','text',id)}${btn('close','取消','','text')}${btn('fusion-add','单独保存为一局','','primary',id)}</div>`);
}
async function resolveCue(action,key){
 const [id,to]=key.split('|'),x=db.cfg.inbox?.find(x=>x.row.id===id);check(x,'该条已处理。');
 const cfg={...db.cfg,inbox:db.cfg.inbox.filter(i=>i!==x)},rows=[];
 if(action==='fusion-use'){
  const r=x.kind==='conflict'&&x.link&&db.rows.find(r=>r.id===x.link&&r.mode===x.row.mode);
  check(r?.review&&r.origin==='auto'&&!proof(r),'这局已经处理，请重新打开记录核对。');
  const next=conflictReading(r,x.row);
  if(x.row.rp!=null)rankSourceNote(cfg,r.id,'review');
  rows.push(next);
 }
 if(action==='fusion-add'){
  check(!x.link||!db.rows.some(r=>r.id===x.link),'这是同一局的另一条读数，请在核对页选择。');
  check(!db.rows.some(r=>r.id===id),'已有此记录');
  if(db.rows.some(r=>nearMatch(r,x.row,90000))){
   const b=$('[data-act="fusion-add"]');if(!b?.dataset.again){if(b){b.dataset.again='1';b.textContent='确认是另一局'}return}
  }
  rows.push(x.row)
 }
 if(action==='fusion-join'){
  const r=db.rows.find(r=>r.id===to);check(r&&nearMatch(x.row,r,300000)&&compatible(r,x.row),'无法合并，请重新核对。');
  rows.push(enrich(r,x.row));
 }
 if(x.kind==='uid')cfg.receipts=[{at:x.row.at,id:rows[0]?.id||'',rp:x.row.rp,final:x.final},...cfg.receipts||[]].slice(0,500);
 if(rows.length)consumeFlash(cfg,rows[0]);
 await save({cfg,rows},action==='fusion-use'?'已更新这一局，仍待核对':rows.length?'已保存':x.link?'已保留原记录':'已忽略');
 if(action==='fusion-use'&&watch.round?.link===x.link&&x.row.rp!=null){
  watch.round.resolved=true;watch.round.weak='';
  captureFeedback(watch,Date.now(),x.row.rp,true,false,x.link);
 }
}
function fusionAction(a,v){
 if(real)return;
 switch(a){
 case 'fusion-start':return confirmFeed();
 case 'fusion-on':return startFeed();
 case 'fusion-stop':stopFeed();updateAuto();return;
 case 'fusion-gap':return gapDialog(v);
 case 'fusion-fill':return fillGap(v);
 case 'fusion-cue':return cueDialog(v);
 case 'fusion-use':case 'fusion-join':case 'fusion-add':case 'fusion-ignore':return resolveCue(a,v);
 }
}
function fusionPane(){
 const q=db.cfg.inbox||[],gaps=intervalGaps(),als=rankService==='als',ready=currentUser()?.kind==='uid'&&rankService==='abt';
 return `<div class="between wrap"><h2>${icon('refresh')}秒匹补录</h2><div class="row wrap">${feed.active?'<span class="pill positive">'+(feed.totals?'ID 核对中':'UID 同步中')+'</span>'+btn('fusion-stop','停止同步','','warn sm'):als?btn('fusion-start','开启 ID 总分核对','refresh','soft sm'):ready?btn('fusion-start','开启 UID 补录','refresh','soft sm'):currentUser()?.kind==='uid'?btn('auto-key','配置同步服务','lock','soft sm'):(currentUser()?btn('auto-key','配置 ID 同步','lock','soft sm'):'')+btn('go',currentUser()?'切换数字 UID':'创建 ID 或 UID 档案','profile','soft sm',6)}</div></div>
 <p class="hint top">${feed.active?esc(feed.message)+(feed.pending?'':' · 下次检查 '+hour(feed.next)):'排位记录会自动补读短结算。连排后回大厅，若仅缺一局且差额与该局暂存一致，会补入待核对。无需录像。也可用 ALS 每 4 分钟核对总分，或用 ABT 付费密钥每 2 分钟按 UID 补录。'}</p>
 ${q.length?`<div class="between wrap top"><b>待核对 · ${q.length} 条</b><small class="muted">未计入统计</small></div><div class="scroll" style="max-height:200px">${q.map(x=>`<div class="between wrap top"><div>${esc(matchBrief(x.row))}<div class="hint">${x.kind==='uid'?'UID':'画面'} · ${esc(x.reason)}</div></div>${btn('fusion-cue','核对','edit','soft sm',x.row.id)}</div>`).join('')}</div>`:''}
 ${gaps.length?`<div class="between wrap top"><b>总分差额</b><small class="muted">近 24 小时 · 同来源 · 不自动分摊</small></div>${gaps.map(g=>`<div class="between wrap top"><div>${fmt(g.a.at)} – ${hour(g.b.at)}　${nfmt(g.a.rp)} → ${nfmt(g.b.rp)} RP　已记 ${amount(g.known)}　未分配 ${amount(g.left)}</div>${btn('fusion-gap','核对差额','','soft sm',g.b.at)}</div>`).join('')}`:''}`;
}
function rpAnalysis(rows){
 const raw=rows.filter(r=>r.mode==='排位');if(!raw.length)return '';
 const a=raw.filter(r=>!r.review&&r.at<=Date.now());
 const scored=a.filter(r=>r.rp!=null),up=scored.filter(r=>r.rp>0),down=scored.filter(r=>r.rp<0),flat=scored.length-up.length-down.length;
 const linked=new Set((db.cfg.receipts||[]).map(r=>r.id));
 const uid=scored.filter(r=>linked.has(r.id)||r.id.startsWith('uid_')).length;
 const known=scored.length;
 const mini=(label,value,hint)=>`<div><small class="muted">${label}</small><h2 class="top">${value}</h2><small class="muted">${hint}</small></div>`;
 return `<div class="panel"><div class="between wrap"><h2>${icon('trend')}排位加减分</h2>${real?'':btn('go','核对漏局','arrow','text',7)}</div>
 <div class="four top">${mini('已知净分',known+' / '+a.length+' 局',a.length-known+' 局缺分 · UID 核对 '+uid+' 局')}${mini('上分 · '+up.length+' 局',up.length?amount(sum(up,'rp'))+' RP':'—','场均 '+(up.length?signed(+avg(up,'rp').toFixed(1)):'—'))}${mini('掉分 · '+down.length+' 局',down.length?amount(sum(down,'rp'))+' RP':'—','场均 '+(down.length?signed(+avg(down,'rp').toFixed(1)):'—'))}${mini('上分率',known?Math.round(100*up.length/known)+'%':'—',flat+' 局持平 · 仅统计已知净分')}</div>
 ${known?`<div class="rpMix top" aria-hidden="true"><i style="width:${100*up.length/known}%"></i><i style="width:${100*flat/known}%"></i><i style="width:${100*down.length/known}%"></i></div>`:''}
 <details class="deskRaw"><summary>查看逐局加减分 <small>共 ${raw.length} 局${raw.length>a.length?` · ${raw.length-a.length} 局未计入统计`:``}</small></summary><div class="scroll top" style="max-height:270px"><table><thead><tr><th>近期排位</th><th>记录来源</th><th>净 RP</th><th>结算总 RP</th><th>击杀 / 伤害</th></tr></thead><tbody>${raw.slice(0,30).map(r=>{const p=proof(r);return `<tr class="trow" tabindex="0" data-act="desk-digest" data-v="${r.id}"><td>${fmt(r.at)}</td><td>${sourceLabel(r)}</td><td>${r.rp==null?'待补':amount(r.rp)}</td><td>${p?.rp===r.rp?nfmt(p.final):'—'}</td><td>${nfmt(r.kills)} / ${nfmt(r.damage)}</td></tr>`}).join('')}</tbody></table></div>
 <p class="hint top">只计算已核对的记录。缺分不按 0 分计算，原始明细最多显示最近 30 局。</p></details></div>`;
}

// Per-capture, per-profile ranked evidence. An in-progress badge is a draft,
// never a final score. Persist just the latest repeated number per round.
function rankDraftConfig(c,out){
 if(c.rankEvidence!=null){
  check(Array.isArray(c.rankEvidence)&&c.rankEvidence.length<=250);
  out.rankEvidence=c.rankEvidence.map(({id,via})=>{
   check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id)&&['single','tier','total','net','review'].includes(via));
   return {id,via};
  });
 }
 if(c.rankDrafts==null)return;
 check(Array.isArray(c.rankDrafts)&&c.rankDrafts.length<=250,'排位暂存格式不正确。');
 const seen=new Set();
 out.rankDrafts=c.rankDrafts.map(({key,from,at,rp,link='',squads=null})=>{
  check(typeof key==='string'&&/^round_[0-9_]{1,50}$/.test(key)&&!seen.has(key));
  seen.add(key);
  check(integer(from,1548979200000,4102444800000)&&integer(at,from,4102444800000)&&at<=Date.now()+60000);
  check(integer(rp,-2500,2500)&&(squads===null||integer(squads,1,30)));
  check(typeof link==='string'&&/^[a-zA-Z0-9_-]{0,64}$/.test(link));
  return {key,from,at,rp,link,squads};
 });
}
const rankDrafts=()=>db.cfg.rankDrafts||[];
const draftFor=row=>row&&rankDrafts().find(d=>d.link===row.id);
function rankSourceNote(cfg,id,via){
 cfg.rankEvidence=[{id,via},...(cfg.rankEvidence||[]).filter(x=>x.id!==id)].slice(0,250);
}
// Never match a draft to a UID receipt by time alone. The feed already
// validated the account total and its continuous chain of per-match changes.
function linkRankReceipt(cfg,target,events,b){
 if(!cfg.rankDrafts?.length||target.rp==null)return;
 const options=cfg.rankDrafts.filter(d=>d.at>=b.at-90000&&d.from<=b.at+30000);
 if(options.length!==1)return;
 const d=options[0];
 if(d.link||d.rp!==target.rp||d.at>b.at||b.at-d.at>60000||
   watch.live&&watch.round?.key===d.key&&!watch.round.finished||
   events.some(o=>o.row!==b&&nearMatch(b,o.row,120000))||
   cfg.inbox?.some(x=>nearMatch(x.row,b,120000))||
   db.rows.some(r=>r.id!==target.id&&nearMatch(r,b,120000)))return;
 cfg.rankDrafts=cfg.rankDrafts.map(v=>v===d?{...v,link:target.id}:v);
}
// Editing, deleting, or completing a linked match through the UID service
// must update its draft in the very same SQLite transaction.
function alignRankDrafts(change){
 const cfg=change.cfg||db.cfg,list=cfg.rankDrafts;
 if(!list?.length||!change.rows?.length&&!change.del&&cfg.receipts===db.cfg.receipts)return;
 const next=[],added=new Map((change.rows||[]).map(r=>[r.id,r]));
 let changed=false,live;
 for(const d of list){
  if(!d.link){next.push(d);continue}
  const row=added.get(d.link)||db.rows.find(r=>r.id===d.link);
  const detach=change.del===d.link||!row||row.mode!==modes[0];
  if(!detach&&row.rp==null){next.push(d);continue}
  if(detach)next.push({...d,link:''});
  if(watch.round?.key===d.key)live={r:watch.round,row:detach?null:row};
  changed=true;
 }
 if(changed)change.cfg={...cfg,rankDrafts:next};
 return live;
}
function rankDraftCommitted(live){
 if(!live||watch.round!==live.r)return;
 const {r,row}=live;
 r.link=row?.id||'';
 r.resolved=!!row;
 if(row)watch.lastRP={id:row.id,at:row.at,value:row.rp,review:row.review};
}
function ranksActive(w){return w.opts?.mode===modes[0]&&!w.packOnly}
function squadNumber(lines){
 const set=new Set();
 for(const l of lines){
  const s=ocrClean(l.text).replace(/^[.、·一_]+/,'');
  const m=s.match(/^(\d\d?)(?:剩[余餘][小][队隊](?:数[量最]|數量)?|S[QO]UA[DO]SLEFT)$/)||
   s.match(/^(?:剩[余餘]小[队隊](?:数量|數量)?|SQUADSLEFT)(\d\d?)$/)||s.match(/^剩[余餘](\d\d?)支?小[队隊]$/);
  if(m&&integer(+m[1],1,30))set.add(+m[1]);
 }
 return set.size===1?[...set][0]:null;
}
const jumpCue=/^(?:YOUARETHEJUMPMASTER|YOU'REJUMPMASTER|YOUAREJUMPMASTER|你是跳伞指挥官|你是跳傘指揮官|你是跳伞队长|你是跳傘隊長|正在选择传奇|正在選擇傳奇|选择你的传奇|選擇你的傳奇|SELECTYOURLEGEND)$/;
const postCue=/(?:比赛总结|比賽總結|比赛摘要|比賽摘要|[战戰]局[结結]算|小[队隊]排名|小[队隊]总击杀|SQUADPLACED|SQUADELIMINATED|[队隊]伍已被消[灭滅]|[队隊]伍全[灭滅]|MATCHSUMMARY|REQUEUE(?:SOLO|WITHSQUAD)|[人长長]重新匹配|重新配[对對]|RETURNTOLOBBY|返回大[厅廳]|[得積]分[报報]告|重新排[队隊])/;
const spectatorCue=/^(?:正在[观觀][战戰]|[观觀][战戰]中|旁[观觀]中|SPECTATING|SPECTATINGPLAYER|NEXTTEAM|PREVIOUSTEAM|下一支[队隊]伍|切[换換]玩家)/;
function rankedScene(raw,w){
 const text=raw.lines.map(l=>ocrClean(l.text));
 const textCount=squadNumber(raw.lines),pixelCount=raw.badge?.squads;
 const squads=textCount??(integer(pixelCount,1,20)?pixelCount:null);
 const jump=text.some(s=>jumpCue.test(s)),post=text.some(s=>postCue.test(s)||cardCaption.test(s));
 const lobby=text.some(s=>/^(?:READY|就绪|就緒|准备就绪|準備就緒|取消匹配|正在匹配|大厅|大廳)$/.test(s))&&
    text.some(s=>/^(?:挑战|挑戰|通行证|通行證|商店|STORE|CHALLENGES|PASSES|三排|排位[赛賽]?|積分賽|RANKEDLEAGUES|PLAY|游玩|遊玩)$/.test(s));
 const spectator=!jump&&!lobby&&text.some(s=>spectatorCue.test(s)||
    !post&&(raw.badge||squads!=null)&&/^(?:[观觀][战戰]|SPECTATE)$/.test(s));
 let score=null;
 if(!post&&!spectator&&!jump&&!lobby&&ranksActive(w)){
  if(integer(raw.badge?.rp,-2500,2500))score=raw.badge.rp;
  else if(squads!=null&&raw.width&&raw.height){
   // Fallback only for an explicit signed line alongside the squads counter.
   const hits=raw.lines.filter(l=>!l.clipped&&l.x>=raw.width*.80&&l.y>raw.height*.045&&l.y<raw.height*.20&&l.h<=raw.height*.034&&
       /^(?:[+-]\d{1,4}|0)RP$/.test(ocrClean(l.text)));
   if(hits.length===1){
    const n=Number(ocrClean(hits[0].text).slice(0,-2));
    if(integer(n,-2500,2500))score=n;
   }
  }
 }
 return {score,squads,jump,post,spectator,lobby};
}
function resetRoundFence(w,t){
 w.lastSignature='';w.fence=t;w.recentCues=[];w.weakCues=[];
}
function queueRankDraft(w,r){
 if(r.resolved||r.ignored||r.rp==null)return;
 const list=w.readings??=[];
 const item={key:r.key,from:r.from,at:r.at,rp:r.rp,squads:r.squadsAt===r.at?r.squads:null,link:r.link||''};
 const tail=list[list.length-1];
 if(tail?.draft?.key===r.key&&(!w.writer||list.length>1)){tail.draft=item;return}
 if(list.length>=24){w.error='排位暂存等待写入，请检查本地存储。';return}
 list.push({event:{sig:'draft_'+r.key,round:r},draft:item,t:r.at});
}
async function storeRankDraft(w,{draft,event}){
 const r=event.round;
 if(r.ignored||r.resolved)return;
 const keep=rankDrafts().filter(x=>x.key!==draft.key);
 check(keep.length<250,'排位暂存已满，请核对较早的读数。');
 await save({cfg:{...db.cfg,rankDrafts:[{...draft,link:r.link||''},...keep]}},'',true);
 r.written=true;
 if(!activeRecorder(w))return;
 w.drafted=(w.drafted||0)+(r.counted?0:1);r.counted=true;
 w.status='局中 '+signed(draft.rp)+' RP 已暂存 · 等待结算';
}
// The last change can be minutes before a match ends. Move the timestamp
// forward once at the boundary, without rewriting a stable badge each frame.
function closeRankBadge(w,r=w.round){
 if(!r||r.sealed)return;
 r.sealed=true;
 if(!r.ignored&&!r.resolved&&r.rp!=null&&r.last-r.at>=15000){
  r.at=r.last;queueRankDraft(w,r);
 }
}
function newRankRound(w,p,t){
 closeRankBadge(w);
 const key='round_'+p.t+'_'+crypto.getRandomValues(new Uint32Array(1))[0];
 const r={key,from:p.t,at:t,last:t,squads:null,base:w.rankBase||null};
 w.round=r;w.rankBase=null;
 resetRoundFence(w,p.t);
 return r;
}
// Only switch rounds on an actual transition. Hiding the badge to open the
// map, spectating a teammate or a momentary drop in frame rate is not one.
function observeRankFrame(w,scene,d,t){
 if(!ranksActive(w))return;
 const {score,squads,jump,post,spectator,lobby}=scene;
 let r=w.round;
 if(spectator){w.rankProbe=null;w.spectating=t;return}
 if(jump){
  if(!w.jumping){
   closeRankBadge(w,r);resetRoundFence(w,t);w.round=null;w.rankProbe=null;w.spectating=false;
  }
  w.jumping=true;return;
 }
 if(post||d&&d.type!=='uncertain'||lobby){
  w.jumping=false;
  if(r){closeRankBadge(w,r);r.finished=true;r.closedAt??=t;if(lobby)r.lobby=true}
  else if(!lobby)w.rankBase=null;
  if(post||lobby)w.spectating=false;
  w.rankProbe=null;
  return;
 }
 if(score==null){
  if(w.rankProbe&&t-w.rankProbe.t>5500)w.rankProbe=null;
  return;
 }
 if(w.spectating&&!(squads>=18&&t-w.spectating>15000))return;
 w.spectating=false;w.jumping=false;
 w.lastBadge=t;w.badgeReads=(w.badgeReads||0)+1;
 const p=w.rankProbe;
 const boundary=!!(r&&(
    r.finished||t-r.last>360000||
    (squads>=16&&r.squads!=null&&squads>=r.squads+3)||
    (squads===20&&r.squads!=null&&r.squads<20&&t-r.last>15000)||
    (squads>=18&&t-r.last>18000&&score<r.rp)));
 if(!p||t-p.t>5500||p.score!==score||p.boundary!==boundary){
  w.rankProbe={t,score,squads,boundary};
  if(!r||boundary||score!==r.rp){
   w.status='读到局中 '+signed(score)+' RP · 正在复核';
   api('confirmNext',{run:w.run,slot:users.active}).catch(()=>{});
  }else r.last=t;
  return;
 }
 if(boundary&&r&&!r.finished&&t-r.last<=360000&&!(p.squads>=16&&squads>=16))return;
 if(!r||boundary)r=newRankRound(w,p,t);
 r.last=t;
 if(p.squads!=null&&squads!=null&&Math.abs(p.squads-squads)<=1){
  const n=Math.max(p.squads,squads);
  if(r.squads==null||n<=r.squads){r.squads=n;r.squadsAt=t}
 }
 // Keep the previous value until a different signed value is independently
 // repeated. Do not write every unchanged frame to SQLite.
 if(r.rp!==score){
  r.rp=score;r.at=t;
  queueRankDraft(w,r);
 }
 p.squads=squads;p.t=t;
 w.status=r.ignored?'这一局已处理':'已读到局中 '+signed(score)+' RP · 等待结算';
}
function rankRoundFor(w,t){
 const r=w.round;
 if(!ranksActive(w)||!r||r.ignored||t<r.from||t-r.last>360000||r.closedAt&&t-r.closedAt>150000)return null;
 return r;
}
function bindRankDraft(cfg,ev,target){
 const r=ev.round;if(!r||r.ignored||!target||!cfg.rankDrafts?.some(x=>x.key===r.key))return;
 cfg.rankDrafts=target.rp==null?cfg.rankDrafts.map(x=>x.key===r.key?{...x,link:target.id}:x):cfg.rankDrafts.filter(x=>x.key!==r.key);
}
function noteRankResult(w,ev,target){
 const r=ev.round;if(!r||!target||r.ignored)return;
 r.link=target.id;
 if(target.rp!=null){r.resolved=true;if(ev.d.rp!=null)r.weak=ev.weak||''}
}
function draftStatus(w){
 const r=w.round;
 return r&&r.rp!=null&&!r.ignored&&!r.resolved?
  (r.finished||!w.live?'末次局中 ':'局中 ')+signed(r.rp)+' RP'+(r.written?' · 暂存':' · 等待写入'):'';
}


// Division progress is not account RP. Compare two progress readings only
// when the complete division label and the cap are identical.
const tierCaption=/^(?:ROOKIE|BRONZE|SILVER|GOLD|PLATINUM|DIAMOND|菜鸟|菜鳥|新秀|青铜|青銅|白银|白銀|黄金|黃金|白金|鉑金|铂金|钻石|鑽石)(?:IV|III|II|I|[1-4])$/;
const topTierCaption=/^(?:MASTER|APEXPREDATOR|大师|大師|猎杀者|獵殺者|顶尖猎杀者|頂尖獵殺者|마스터)$/;
function lobbyReading(lines,raw){
 const total=screenPoints(lines);
 if(total!=null)return {score:total,group:'total'};
 if(!raw?.width||!raw?.height)return null;
 const norm=l=>ocrClean(l.text).replace(/[,，]/g,'');
 const left=lines.filter(l=>!l.clipped&&l.x>=0&&l.x<raw.width*.32&&l.y>raw.height*.44&&l.y<raw.height*.78);
 const tiers=[...new Set(left.map(norm).filter(s=>tierCaption.test(s)||topTierCaption.test(s)))];
 const titles=lines.map(norm);
 const inLobby=titles.some(s=>/^(?:就绪|就緒|准备就绪|準備就緒|READY|取消|CANCEL|模式选择|模式選擇|正在匹配|MATCHMAKING|CROSSPLAY)$/.test(s))||
  titles.filter(s=>/^(?:游玩|遊玩|PLAY|挑战|挑戰|通行证|通行證|商店|STORE|CHALLENGES|PASSES|三排|積分賽|排位赛)$/.test(s)).length>=2;
 if((!inLobby&&!raw.lobby?.trusted)||titles.some(s=>postCue.test(s))||raw.badge)return null;
 if(raw.lobby?.trusted){
  const {tier,cap,value}=raw.lobby;
  if(integer(value,0,10000000)&&topTierCaption.test(tier)&&cap===0)return {group:'total',score:value};
  if(tierCaption.test(tier)&&integer(cap,100,2500)&&integer(value,0,cap-1))return {group:'tier',tier,cap,score:value};
 }
 if(tiers.length!==1)return null;
 const tier=tiers[0],values=new Set();
 if(topTierCaption.test(tier)){
  for(const l of left){
   const m=norm(l).match(/^([1-9]\d{3,6})RP$/);
   if(m&&l.h>=raw.height*.012)values.add(+m[1]);
  }
  if(values.size===1)return {score:[...values][0],group:'total'};
 }else{
  for(const l of left){
   const m=norm(l).match(/^(0|[1-9]\d{0,3})\/([1-9]\d{2,3})RP$/);
   if(m&&+m[2]<=2500&&+m[1]<+m[2])values.add(+m[1]+'/'+ +m[2]);
  }
  if(values.size===1){
   const [score,cap]=[...values][0].split('/').map(Number);
   return {group:'tier',tier,score,cap};
  }
 }
 return null;
}
function sameAnchor(a,b){
 return a&&b&&a.group===b.group&&a.tier===b.tier&&a.cap===b.cap;
}
function witnessedDelta(w,b){
 const r=rankRoundFor(w,b.at),a=r?.base;
 if(!r||r.resolved||!r.written||!sameAnchor(a,b)||a.at>r.from||b.at<=r.at||
    r.from-a.at>600000||b.at-a.at>2400000||crossesReset(db.cfg,a.at,b.at))return null;
 const delta=b.score-a.score;
 if(Math.abs(delta)>1500||delta===0&&r.rp!==0||b.group==='total'&&(!a.score||!b.score))return null;
 if(db.rows.some(v=>v.id!==r.link&&v.mode===modes[0]&&v.at>a.at&&v.at<=b.at)||
    db.cfg.inbox?.some(item=>item.row.mode===modes[0]&&item.row.at>a.at&&item.row.at<=b.at)||
    rankDrafts().some(x=>x.key!==r.key&&x.at>a.at&&x.at<=b.at))return null;
 return {round:r,weak:b.group,d:{type:'rp',rp:delta},verified:false,fence:r.from,buffered:true,sig:'delta_'+r.key};
}
async function rememberScreenPoints(w,lines,now,raw){
 if(busy||modal.open||raw?.badge||w.readings?.length)return;
 const reading=lobbyReading(lines,raw);
 if(!reading){w.screenRP=null;return}
 const {score,group}=reading,prev=w.screenRP,b={...reading,at:now};
 w.screenRP=b;
 if(!sameAnchor(prev,b)||prev.score!==score||now-prev.at>11000)return true;
 const current=ranksActive(w)&&rankRoundFor(w,now);
 const ev=current?witnessedDelta(w,b):null;
 if(current){
  closeRankBadge(w,current);current.finished=true;current.closedAt??=now;current.lobby=true;
 }
 if(ev){
  await storeEvent(w,ev,now);
  w.status=(group==='tier'?'同段进度':'大厅总分')+'已补入 '+signed(ev.d.rp)+' RP · 待核对';
 }
 if(!activeRecorder(w))return;
 if(ranksActive(w))w.rankBase=b;
 if(group!=='total')return;
 const prior=db.cfg.ranks?.find(x=>x.source==='screen');
 if(prior&&prior.rp===score&&now-prior.at<1800000)return;
 const entry={at:now,rp:score,tier:'',source:'screen'};
 const cfg={...db.cfg,ranks:[entry,...db.cfg.ranks||[]].slice(0,120)},found=confirmFlash(cfg);
 await save({cfg,rows:found?[found]:[]},'',true);
 if(found){w.saved++;w.lastSave=now;w.latest=found.id;captureFeedback(w,now,found.rp,true);w.status='单帧净分已用总分变化核对'}
 rankMessage='本地识别于 '+hour(now);updateAuto();
}


function rankAttention(){
 return db.rows.filter(r=>r.review).length+(db.cfg.inbox?.length||0)+rankDrafts().filter(d=>!d.link||!db.rows.some(r=>r.review&&r.id===d.link)).length;
}
function visibleRankValues(){
 const records=db.rows.filter(r=>r.mode===modes[0]&&r.review&&r.rp!=null).slice(0,8);
 const flashes=(db.cfg.inbox||[]).filter(x=>x.row.mode===modes[0]&&x.row.rp!=null).slice(0,8);
 return [...records.map(r=>({at:r.at,rp:r.rp,key:r.id,kind:'desk-digest',label:'待核对'})),
   ...flashes.map(x=>({at:x.row.at,rp:x.row.rp,key:x.row.id,kind:'fusion-cue',label:x.kind==='flash'?'单帧':'待核对'}))];
}
function rankStrip(withNet=false,drafts=rankDrafts()){
 const finals=withNet?visibleRankValues():[];
 if(!drafts.length&&!finals.length||real)return '';
 const more=finals.length>0;
 const items=[...finals,...drafts.slice(0,8).map(d=>({...d,kind:'draft-edit',label:'局中'}))].sort((a,b)=>b.at-a.at).slice(0,8);
 return `<section class="rankStrip"><div class="rankLead"><b>${more?'逐局 RP':'局中暂存'}</b><small>未计入统计</small></div>
  <div class="rankValues">${items.map(d=>`<button type="button" data-act="${d.kind}" data-v="${d.key}" class="rankValue ${rpColor(d.rp)}${d.kind==='draft-edit'?' rankTemp':''}" title="${fmt(d.at)} · ${d.label==='局中'?'末次局中读数，最终以结算为准':d.label}"><b>${signed(d.rp)} RP</b><small>${day(d.at)===day()?hour(d.at):fmt(d.at)}${more?' · '+d.label:''}</small></button>`).join('')}</div>
  ${btn(more?'desk-pending':'draft-list',more?'待核对 '+rankAttention():'核对 '+drafts.length+' 局','next','soft sm')}</section>`;
}

function rankDraftList(){
 dialog('局中暂存',`<div class="rankDraftList"><p class="hint">每局只留最后一次稳定读数。它可能是入场扣分或交火时的数值，核对后才计入战绩。</p>
 ${rankDrafts().map(d=>`<div class="rankItem"><div><b>${fmt(d.from)} 起</b><small>${d.link&&db.rows.some(r=>r.id===d.link)?'已关联战绩 · ':''}${hour(d.at)} 读到${d.squads?' · 剩 '+d.squads+' 队':''}</small></div><strong>${amount(d.rp)} RP</strong>${btn('draft-edit','核对','next','soft sm',d.key)}</div>`).join('')||'<p>暂存已处理完。</p>'}</div>`);
}
function rankEdit(key){
 const d=rankDrafts().find(x=>x.key===key);
 if(!d)return rankDraftList();
 const related=db.rows.filter(row=>row.mode===modes[0]&&(row.id===d.link||row.at>=d.from&&row.at<=d.at+180000)).slice(0,8);
 const link=db.rows.find(x=>x.mode===modes[0]&&x.id===d.link);
 if(link&&!related.includes(link))related.unshift(link);
 const active=watch.live&&watch.round?.key===key&&!watch.round?.finished;
 const allow=related.filter(r=>r.rp==null);
 const locked=link&&link.rp!=null;
 dialog('核对排位净分',`<form id="rankEdit" data-key="${key}" data-at="${d.at}">
  <div class="rankEvidence"><div><b>${fmt(d.at)} · 局中读数</b><small>${d.squads?'当时还剩 '+d.squads+' 队':'末次可见分数'}</small></div><strong>${amount(d.rp)} RP</strong></div>
  ${active?'<p class="hint">还在记录这局，结算分出现后会自动更新。回到大厅或停止记录后可手动确认。</p>':locked?`<p class="hint">这局已有 ${signed(link.rp)} RP。保留现有战绩即可。</p>`:
  `<p class="hint">局中分数可能继续变化。请输入结算页的净 RP，扣分请带负号。</p>
  ${related.length?`<label class="top">对应对局<select id="rankLink">${allow.map(r=>`<option value="${r.id}" ${r===link?'selected':''}>补到 ${fmt(r.at)} · ${esc(r.legend)} · ${esc(r.map)}</option>`).join('')}<option value="">单独保存一局</option></select></label>`:''}
  ${related.some(r=>r.rp!=null)?'<p class="hint">附近已有带分对局，请留意重复。</p>':''}
  <div class="row rankConfirm"><label class="grow">最终净 RP<input id="rankFinal" type="text" autocomplete="off" required maxlength="5" placeholder="例如 +62 或 -24"></label>${btn('draft-copy','与读数相同','','soft sm',key)}</div>`}
  <div class="row bottom">${btn('draft-remove','移除暂存','','text sm',key)}<div class="grow"></div>${btn('draft-list','返回','','text')}${!locked&&!active?'<button class="primary" type="submit">确认净分</button>':''}</div></form>`);
}
async function applyRankDraft(form,discard=false){
 const key=form.dataset.key,d=rankDrafts().find(x=>x.key===key);
 if(!d||String(d.at)!==form.dataset.at){rankEdit(key);return toast('结算读数已更新，请重新核对。')}
 const open=watch.round?.key===key?watch.round:null;
 const rows=[],cfg={...db.cfg,rankDrafts:rankDrafts().filter(x=>x!==d)};
 if(!discard){
  check(!open||!watch.live||open.finished,'请先等本局结束。');
  const s=get('rankFinal').normalize('NFKC').trim().replace(/[−–]/g,'-');
  check(/^[+-]?\d{1,4}$/.test(s),'请输入整数，加分可省略加号。');
  const link=$('#rankLink')?.value,existing=link&&db.rows.find(x=>x.id===link&&x.mode===modes[0]);
  check(!link||existing&&existing.rp==null,'这局的分数已更新，请重新核对。');
  const row=existing?{...existing,rp:+s}:captureRow({type:'rp',rp:+s},{mode:modes[0]},d.at);
  if(!existing)row.id='review_'+key.slice(6);
  row.review=false;rows.push(row);rankSourceNote(cfg,row.id,'review');
 }
 await save({cfg,rows},discard?'已移除这条局中读数':'净分已计入战绩');
 if(open){open.ignored=discard;open.resolved=!discard;if(rows.length)open.link=rows[0].id;updateAuto()}
 if(cfg.rankDrafts.length)rankDraftList();
}
async function rankDraftAction(a,v,el){
 if(a==='draft-list')return rankDraftList();
 if(a==='draft-edit')return rankEdit(v);
 if(a==='draft-copy'){
  const d=rankDrafts().find(x=>x.key===v);if(d&&$('#rankFinal')){$('#rankFinal').value=signed(d.rp);$('#rankFinal').focus()}return;
 }
 if(a==='draft-remove'){
  if(!el.dataset.ask){el.dataset.ask='yes';el.textContent='确认移除';return}
  return applyRankDraft(el.form,true);
 }
}


async function studioRanks(s){
 if(!studioActive(s)||s.x.sample||s.edit||s.readRank||s.saving)return;
 const box=$('#clipRank');if(!box)return;
 s.readRank=true;s.video.pause();studioModes(s);
 box.innerHTML='<small role="status">正在查找回放里的局中 RP…</small>';
 try{
  const points=await api('clipRank',{slot:s.slot,name:s.x.name});
  if(!studioActive(s))return;
  s.rankPoints=points.filter(p=>Array.isArray(p)&&integer(p[0],0,120000)&&integer(p[1],-2500,2500));
  box.innerHTML=s.rankPoints.length?`<small>局中读数 · 点击定位，不计入战绩</small><div class="rankTrail">${s.rankPoints.map(([ms,rp],i)=>
     btn('studio-rp-at',signed(rp)+' RP','','scoreChip '+rpColor(rp),i,'跳到 '+studioTime(ms/1000))).join('')}</div>`:'<small>没有读到连续的局中 RP。</small>';
 }catch(e){
  if(studioActive(s))box.innerHTML=`<small>${esc(e.message)}</small>${btn('studio-rp','重试','','text sm')}`;
 }finally{s.readRank=false;if(studioActive(s))studioModes(s)}
}

// Per-capture, per-profile ranked evidence. An in-progress badge is a draft,
// never a final score. Persist just the latest repeated number per round.
function rankDraftConfig(c,out){
 if(c.rankEvidence!=null){
  check(Array.isArray(c.rankEvidence)&&c.rankEvidence.length<=250);
  out.rankEvidence=c.rankEvidence.map(({id,via,chain})=>{
   check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id)&&['single','tier','total','net','review'].includes(via));
   return chain===true&&['tier','total'].includes(via)?{id,via,chain:true}:{id,via};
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
function ranksActive(w){return (w.opts?.mode===modes[0]||w.detectAll===true)&&!w.packOnly}
function squadReadings(lines){
 const set=new Set();
 for(const l of lines){
  const s=ocrClean(l.text).replace(/^[.、·一_]+/,'');
  const m=s.match(/^(\d\d?)(?:剩[余餘][小][队隊](?:数[量最]|數量)?|S[QO]UA[DO]SLEFT)$/)||
   s.match(/^(?:剩[余餘]小[队隊](?:数量|數量)?|SQUADSLEFT)(\d\d?)$/)||s.match(/^剩[余餘](\d\d?)支?小[队隊]$/);
  if(m&&integer(+m[1],1,30))set.add(+m[1]);
 }
 return set;
}
function squadNumber(lines){
 const set=squadReadings(lines);return set.size===1?[...set][0]:null;
}
const jumpCue=/^(?:YOUARETHEJUMPMASTER|YOU'REJUMPMASTER|YOUAREJUMPMASTER|你是跳伞指挥官|你是跳傘指揮官|你是跳伞队长|你是跳傘隊長|正在选择传奇|正在選擇傳奇|选择你的传奇|選擇你的傳奇|SELECTYOURLEGEND)$/;
const postCue=/(?:比赛总结|比賽總結|比赛摘要|比賽摘要|戰績總結|戰局結算|對戰結算|MATCHRESULTS|YOURRESULTS|[战戰]局[结結]算|小[队隊]排名|小[队隊]总击杀|SQUADPLACED|SQUADELIMINATED|[队隊]伍已被消[灭滅]|[队隊]伍全[灭滅]|MATCHSUMMARY|REQUEUE(?:SOLO|WITHSQUAD)|[人长長]重新匹配|重新配[对對]|RETURNTOLOBBY|返回大[厅廳]|[得積]分[报報]告|重新排[队隊])/;
const spectatorCue=/^(?:正在[观觀][战戰]|[观觀][战戰]中|旁[观觀]中|SPECTATING|SPECTATINGPLAYER|NEXTTEAM|PREVIOUSTEAM|下一支[队隊]伍|切[换換]玩家)/;
function rankedScene(raw,w){
 const text=raw.lines.map(l=>ocrClean(l.text));
 const counters=squadReadings(raw.lines),pixelCount=raw.badge?.squads;
 if(integer(pixelCount,1,20))counters.add(pixelCount);
 const squads=counters.size===1?[...counters][0]:null;
 const jump=text.some(s=>jumpCue.test(s)),post=text.some(s=>postCue.test(s)||cardCaption.test(s));
 const lobby=text.some(s=>/^(?:READY|就绪|就緒|准备就绪|準備就緒|取消匹配|正在匹配|大厅|大廳)$/.test(s))&&
    text.some(s=>/^(?:挑战|挑戰|通行证|通行證|商店|STORE|CHALLENGES|PASSES|三排|排位[赛賽]?|積分賽|RANKEDLEAGUES|PLAY|游玩|遊玩)$/.test(s));
 const spectator=!jump&&!lobby&&text.some(s=>spectatorCue.test(s)||
    !post&&(raw.badge||squads!=null)&&/^(?:[观觀][战戰]|SPECTATE)$/.test(s));
 // Use only a repeated introduction with a single exact local nickname
 // to close a prior round. A squad results tab or a spectator card is not one.
 const introduction=!lobby&&!spectator&&!post&&!counters.size&&raw.badge==null&&
   raw.lines.some(l=>!l.clipped&&!l.experimental&&/^(?:YOUR(?:SQUAD|TEAM)|[你您]的(?:小[队隊]|[队隊]伍)|[您你]的小[队隊](?:[成員员]{2}|[阵陣]容)|本[队隊][阵陣]容)$/.test(ocrClean(l.text)))&&
   compactText(w.opts?.nickname||'').length>=2&&
   raw.lines.filter(l=>!l.clipped&&!l.experimental&&nameIs(l.text,w.opts.nickname)).length===1;
 let score=null,conflict=false;
 if(!post&&!spectator&&!jump&&!lobby&&ranksActive(w)){
  const values=new Set();
  if(integer(raw.badge?.rp,-2500,2500))values.add(raw.badge.rp);
  if((values.size||squads!=null)&&raw.width&&raw.height){
   // An anchored, uncut signed RP line is an independent reading. Discard
   // this frame on disagreement, even if one of the readers repeats itself.
   for(const l of raw.lines){
    if(l.clipped||!(l.x>=raw.width*.80&&l.y>raw.height*.045&&l.y<raw.height*.20&&l.h<=raw.height*.034))continue;
    const s=ocrClean(l.text);
    if(!/^(?:[+-]\d{1,4}|0)RP$/.test(s))continue;
    const n=Number(s.slice(0,-2));
    if(integer(n,-2500,2500))values.add(n);
   }
  }
  if(values.size===1)score=[...values][0];
  conflict=values.size>1;
 }
 return {score,squads,jump,post,spectator,lobby,conflict,introduction,hasCounter:counters.size>0};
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
 pushReading(w,{event:{sig:'draft_'+r.key,round:r},draft:item,t:r.at});
}
async function storeRankDraft(w,{draft,event}){
 const r=event.round;
 if(r.ignored||r.resolved)return;
 const keep=rankDrafts().filter(x=>x.key!==draft.key);
 // A real settlement for the same round can be written even if there
 // is no room to persist an intermediate score first.
 if(keep.length>=250&&w.readings?.some(x=>x.event.round===r&&!x.flash&&!x.draft&&x.event.d?.rp!=null))return;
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
 followRequeue(w,r,w.round,p);
 w.round=r;w.rankBase=null;
 resetRoundFence(w,p.t);
 return r;
}
// Only switch rounds on an actual transition. Hiding the badge to open the
// map, spectating a teammate or a momentary drop in frame rate is not one.
function observeRankFrame(w,scene,d,t){
 if(!ranksActive(w))return;
 const {score,squads,post,spectator,lobby}=scene;
 const twin=scene.introduction&&w.ownIntroTime!=null&&t>w.ownIntroTime&&t-w.ownIntroTime<=5500;
 w.ownIntroTime=scene.introduction?t:null;
 const jump=scene.jump||twin;
 let r=w.round;
 if(scene.conflict){
  w.rankProbe=null;w.disagreements=(w.disagreements||0)+1;
  w.status='右上角读数不一致，等待清晰画面';
  if(!w.lastConflict||t-w.lastConflict>=2200)api('confirmNext',{run:w.run,slot:users.active}).catch(()=>{});
  w.lastConflict=t;return;
 }
 if(spectator){w.counterPair=null;w.rankProbe=null;w.spectating=t;return}
 if(jump){
  if(!w.jumping){
   w.jumpAt=t;w.counterPair=null;
   if(r)r.departed=t;else if(w.series)w.series=null;
   closeRankBadge(w,r);resetRoundFence(w,t);w.round=null;w.rankProbe=null;w.spectating=false;
  }
  w.jumping=true;return;
 }
 if(post||d&&d.type!=='uncertain'||lobby){
  w.jumping=false;w.counterPair=null;
  if(r){closeRankBadge(w,r);r.finished=true;r.closedAt??=t;if(lobby)r.lobby=true}
  else if(!lobby){w.rankBase=null;w.series=null}
  if(post||lobby)w.spectating=false;
  w.rankProbe=null;
  return;
 }
 if(score==null){
  // A real drop cue followed by repeated squad counts can identify the
  // round even when the small RP digits cannot be read. There is no draft
  // or total-difference fallback until an actual score is repeated.
  if(!w.spectating&&integer(squads,1,20)){
   if(!r&&w.jumping&&w.jumpAt&&t-w.jumpAt<180000){
    const pair=w.counterPair;
    if(pair&&t>pair.t&&t-pair.t<=5500&&pair.squads>=squads&&pair.squads-squads<=2){
     r=newRankRound(w,pair,t);r.squads=squads;w.jumping=false;w.counterPair=null;
    }else w.counterPair={t,squads};
   }else if(r&&!r.finished&&r.rp==null&&squads<=r.squads){r.last=t;r.squads=squads}
  }else w.counterPair=null;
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
    (squads>=18&&r.rp!=null&&t-r.last>18000&&score<r.rp)));
 if(p&&t<=p.t)return;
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
 if(target.rp!=null){
  r.resolved=true;
  if(!ev.weak&&ev.d?.rp===target.rp&&(ev.d.type==='rp'||ev.d.explicitRP))r.net=target.rp;
  // Read the committed provenance. A matching single frame must never
  // downgrade a confirmed result or make it eligible for replacement.
  const via=db.cfg.rankEvidence?.find(x=>x.id===target.id)?.via||target.id.split('_')[0];
  r.weak=target.review&&target.origin==='auto'&&!proof(target)&&['single','tier','total'].includes(via)?via:'';
 }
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
 if(raw?.badge||raw?.lobby?.conflict||!lines.length&&!raw?.lobby?.trusted)return null;
 const norm=l=>ocrClean(l.text).replace(/[,，]/g,'');
 const titles=lines.map(norm);
 if(titles.some(s=>postCue.test(s)||jumpCue.test(s)||spectatorCue.test(s)||/^(?:SPECTATE|[观觀][战戰])$/.test(s))||
    squadReadings(lines).size)return null;
 const total=screenPoints(lines);
 if(!raw?.width||!raw?.height)return total==null?null:{score:total,group:'total'};
 const left=lines.filter(l=>!l.clipped&&l.x>=0&&l.x<raw.width*.32&&l.y>raw.height*.44&&l.y<raw.height*.78);
 const tiers=[...new Set(left.map(norm).filter(s=>tierCaption.test(s)||topTierCaption.test(s)))];
 const inLobby=titles.some(s=>/^(?:就绪|就緒|准备就绪|準備就緒|READY|取消|CANCEL|模式选择|模式選擇|正在匹配|MATCHMAKING|CROSSPLAY)$/.test(s))||
  titles.filter(s=>/^(?:游玩|遊玩|PLAY|挑战|挑戰|通行证|通行證|商店|STORE|CHALLENGES|PASSES|三排|積分賽|排位赛)$/.test(s)).length>=2;
 const native=raw.lobby?.trusted?raw.lobby:null;
 if(total!=null){
  if(native&&native.cap===0&&native.value!==total)return null;
  if(!inLobby&&!native&&!titles.some(s=>/^(?:当前|當前|CURRENT)/.test(s)))return null;
  return {score:total,group:'total'};
 }
 if((!inLobby&&!native)||tiers.length>1||native&&tiers.length&&native.tier!==tiers[0])return null;
 const tier=native?.tier||tiers[0],values=new Set();
 if(topTierCaption.test(tier)){
  if(native&&native.cap===0&&integer(native.value,0,10000000))values.add(native.value);
  for(const l of left){
   const m=norm(l).match(/^([1-9]\d{3,6})RP$/);
   if(m&&l.h>=raw.height*.012)values.add(+m[1]);
  }
  if(values.size===1)return {score:[...values][0],group:'total'};
 }else if(tierCaption.test(tier)){
  if(native&&integer(native.cap,100,2500)&&native.cap%5===0&&integer(native.value,0,native.cap-1))values.add(native.value+'/'+native.cap);
  for(const l of left){
   const m=norm(l).match(/^(0|[1-9]\d{0,3})\/([1-9]\d{2,3})RP$/);
   if(m&&+m[2]<=2500&&+m[2]%5===0&&+m[1]<+m[2])values.add(+m[1]+'/'+ +m[2]);
  }
  if(values.size===1){
   const [score,cap]=[...values][0].split('/').map(Number);
   // Match the position used by the native zoom pass. Remaining points
   // can veto a truncated bar, never supply a missing digit or a result.
   const k=Math.min(raw.width/1680,raw.height/1080);
   for(const l of left){
    if(l.x<(139+294*.58)*k||l.x>433*k||l.y<raw.height*.53||l.y>raw.height*.693)continue;
    const m=norm(l).match(/^(\d{1,4})RP$/);
    if(m&&+m[1]+score!==cap)return null;
   }
   return {group:'tier',tier,score,cap};
  }
 }
 return null;
}
function sameAnchor(a,b){
 return a&&b&&a.group===b.group&&a.tier===b.tier&&a.cap===b.cap;
}
function witnessedDelta(w,b,r=rankRoundFor(w,b.at)){
 const a=r?.base;
 if(!r||r.ignored||r.checkedLobby||r.resolved&&r.weak!=='single'||!r.written||!sameAnchor(a,b)||a.at>r.from||b.at<=r.at||
    r.from-a.at>600000||b.at-a.at>2400000||crossesReset(db.cfg,a.at,b.at))return null;
 const delta=b.score-a.score;
 if(Math.abs(delta)>1500||delta===0&&r.rp!==0||b.group==='total'&&(!a.score||!b.score))return null;
 if(db.rows.some(v=>v.id!==r.link&&v.mode===modes[0]&&v.at>a.at&&v.at<=b.at)||
    db.cfg.inbox?.some(item=>item.row.mode===modes[0]&&item.row.at>a.at&&item.row.at<=b.at)||
    rankDrafts().some(x=>x.key!==r.key&&x.at>a.at&&x.at<=b.at))return null;
 return {round:r,weak:b.group,d:{type:'rp',rp:delta},verified:false,fence:r.from,buffered:true,sig:'delta_'+r.key};
}
// A lobby can bracket several back-to-back games. Keep references only for
// this recording, starting at a repeated total (or a labelled division bar).
// A gap, an unobserved game or another lobby ends the chain.
function followRequeue(w,r,previous,p){
 if(r.base)w.series={start:r.base,rounds:[]};
 const chain=w.series;
 if(!chain)return;
 const prior=chain.rounds.at(-1);
 if(prior){
  const jump=prior.departed&&p.t>=prior.departed;
  const restart=prior===previous&&prior.finished&&p.squads>=16;
  if(!jump&&!restart||p.t<=prior.last||p.t-prior.last>180000||chain.rounds.length>=6){
   w.series=null;return;
  }
 }
 chain.rounds.push(r);
}
// Recover exactly one missing result. Every other game must have its own
// repeated net score. Require the remainder to equal the missing game's
// repeated signed badge. Never split an aggregate between several games.
function requeueMatch(chain,b){
 if(!chain)return null;
 const {start:a,rounds}=chain;
 if(rounds.length<2||rounds.length>6||!sameAnchor(a,b)||b.at<=a.at||b.at-a.at>5400000||
    a.at>rounds[0].from||rounds[0].from-a.at>600000||crossesReset(db.cfg,a.at,b.at)||
    b.group==='total'&&(!a.score||!b.score))return null;
 let missing=null,sum=0,score=a.score;
 const ids=new Set(),during=at=>at>a.at&&at<=b.at;
 for(const r of rounds){
  if(r.ignored||r.checkedLobby||!r.written||!during(r.at)||r.last<r.at||r.last-r.from>2400000||
     r.rp==null||r.weak||r.ambiguous)return null;
  const row=r.link&&db.rows.find(x=>x.id===r.link);
  if(r.link){
   if(!row||row.origin!=='auto'||row.mode!==modes[0]||!during(row.at)||ids.has(row.id)||proof(row)||
      db.cfg.rankEvidence?.some(x=>x.id===row.id&&x.via!=='net'))return null;
   ids.add(row.id);
  }
  if(r.resolved){
   if(!row||r.net==null||r.net!==row.rp||Math.abs(row.rp)>1500)return null;
   sum+=row.rp;score+=row.rp;
  }else{
   if(missing||row&&(!row.review||row.rp!=null)||Math.abs(r.rp)>1500)return null;
   missing={r,row};score+=r.rp;
  }
  if(b.group==='tier'&&(score<0||score>=b.cap))return null;
 }
 if(!missing||b.score-a.score-sum!==missing.r.rp||score!==b.score||
    db.rows.some(row=>row.mode===modes[0]&&during(row.at)&&!ids.has(row.id))||
    db.cfg.inbox?.some(x=>x.row.mode===modes[0]&&during(x.row.at)))return null;
 const drafts=rankDrafts().filter(x=>during(x.at));
 if(drafts.length!==1||drafts[0].key!==missing.r.key||drafts[0].rp!==missing.r.rp||
    (drafts[0].link||'')!==(missing.r.link||''))return null;
 return missing;
}
async function settleRequeue(w,chain,b){
 const match=requeueMatch(chain,b);
 if(!match)return;
 const {r,row}=match;
 const at=r.closedAt||r.last,ev={round:r,weak:b.group};
 const target=row?{...row,rp:r.rp,review:true}:captureRow({type:'rp',rp:r.rp},w.opts,at);
 if(!row)target.id='chain'+target.id.slice(4);
 target.review=true;
 const cfg={...db.cfg};
 rankSourceNote(cfg,target.id,b.group);
 cfg.rankEvidence[0].chain=true;
 bindRankDraft(cfg,ev,target);
 await save({rows:[target],cfg},'',true);
 if(!activeRecorder(w))return;
 r.checkedLobby=true;noteRankResult(w,ev,target);
 if(!row){w.saved++;w.lastSave=b.at}
 w.reconciled=(w.reconciled||0)+1;
 // A recovered earlier game must not replace the current game's HUD result.
 if(w.round===r){w.latest=target.id;captureFeedback(w,b.at,target.rp,true)}
 w.status='连排核对补回 '+signed(target.rp)+' RP · 待核对';
}
function readLobbyEvidence(w,lines,now,raw){
 const reading=lobbyReading(lines,raw);
 if(!reading){w.screenRP=null;return false}
 const {score,group}=reading,prev=w.screenRP,b={...reading,at:now};
 if(prev&&now<=prev.at)return false;
 w.screenRP=b;
 if(!sameAnchor(prev,b)||prev.score!==score||now-prev.at>11000)return true;
 const r=ranksActive(w)?rankRoundFor(w,now):null;
 if(r){
  closeRankBadge(w,r);r.finished=true;r.closedAt??=now;r.lobby=true;
 }
 const chain=r&&w.series?.rounds.at(-1)===r&&w.series.rounds.length>1?w.series:null;
 if(ranksActive(w)){w.rankBase=b;w.series=null}
 if(!chain&&group!=='total'&&(!r||r.checkedLobby||r.resolved&&r.weak!=='single'))return false;
 const sig=['lobby',r?.key,group,b.tier,b.cap,score].join('_');
 if(w.lastLobby?.sig===sig&&now-w.lastLobby.t<30000||w.readings?.some(x=>x.event.sig===sig))return false;
 if(pushReading(w,{point:b,event:{sig,round:r,chain},t:now}))w.lastLobby={sig,t:now};
 return false;
}
async function rememberScreenPoints(w,lines,now,raw){
 const again=readLobbyEvidence(w,lines,now,raw);
 if(w.readings?.length)await writeReadings(w);
 return again;
}
async function storeLobbyReading(w,{point:b,event}){
 const {score,group,at:now}=b;
 if(event.chain)await settleRequeue(w,event.chain,b);
 if(!activeRecorder(w))return;
 const ev=event.chain?null:witnessedDelta(w,b,event.round);
 if(ev){
  const r=event.round,prior=r.weak==='single'&&r.link?db.rows.find(v=>v.id===r.link):null;
  if(prior){
   if(prior.review&&prior.origin==='auto'&&!proof(prior)&&!db.cfg.rankEvidence?.some(i=>i.id===prior.id&&['review','net'].includes(i.via))){
    if(prior.rp===ev.d.rp){
     const cfg={...db.cfg};rankSourceNote(cfg,prior.id,group);
     await save({cfg},'',true);
     r.weak=group;w.status='单帧与大厅变化一致 · '+signed(ev.d.rp)+' RP，待核对';
    }else await storeEvent(w,ev,now);
   }
  }else{
   await storeEvent(w,ev,now);
   if(r.resolved)w.status=(group==='tier'?'同段进度':'大厅总分')+'已补入 '+signed(ev.d.rp)+' RP · 待核对';
  }
  r.checkedLobby=true;
 }
 if(!activeRecorder(w)||group!=='total')return;
 const prior=db.cfg.ranks?.find(x=>x.source==='screen');
 if(prior&&(now<=prior.at||prior.rp===score&&now-prior.at<1800000))return;
 const entry={at:now,rp:score,tier:'',source:'screen'};
 const cfg={...db.cfg,ranks:[entry,...db.cfg.ranks||[]].sort((a,b)=>b.at-a.at).slice(0,120)},found=cfg.ranks[0]===entry?confirmFlash(cfg):null;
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
 return [...records.map(r=>{
   const source=sourceLabel(r);
   const label=source.startsWith('连排核对')?'连排补回':source==='结算单帧'?'单帧':source==='净分记录'||source==='结算净分'?'结算':'待核对';
   return {at:r.at,rp:r.rp,key:r.id,kind:'desk-digest',label};
  }),
   ...flashes.map(x=>({at:x.row.at,rp:x.row.rp,key:x.row.id,kind:'fusion-cue',label:x.link?'同局分歧':x.kind==='conflict'?'读数分歧':x.kind==='flash'?'单帧':'待核对'}))];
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
 dialog('局中暂存',`<div class="rankDraftList"><p class="hint">每局保留最后一次稳定的 RP 读数，可能只包含入场扣分或部分战斗得分。核对结算净分后计入战绩。</p>
 ${rankDrafts().map(d=>`<div class="rankItem"><div><b>${fmt(d.from)} 起</b><small>${d.link&&db.rows.some(r=>r.id===d.link)?'已关联战绩 · ':''}${hour(d.at)} 读到${d.squads?' · 剩 '+d.squads+' 队':''}</small></div><strong>${amount(d.rp)} RP</strong>${btn('draft-edit','核对','next','soft sm',d.key)}</div>`).join('')||'<p>暂无待核对的局中读数。</p>'}</div>`);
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
  ${active?'<p class="hint">本局记录中，识别到结算净分后自动更新。返回大厅或停止记录后可手动确认。</p>':locked?`<p class="hint">本局已记录 ${signed(link.rp)} RP，无需重复录入。</p>`:
  `<p class="hint">局中分数可能继续变化。请输入结算页的净 RP，扣分请带负号。</p>
  ${related.length?`<label class="top">对应对局<select id="rankLink">${allow.map(r=>`<option value="${r.id}" ${r===link?'selected':''}>补到 ${fmt(r.at)} · ${esc(r.legend)} · ${esc(r.map)}</option>`).join('')}<option value="">单独保存一局</option></select></label>`:''}
  ${related.some(r=>r.rp!=null)?'<p class="hint">相近时间已有排位净分记录，请核对是否为同一局。</p>':''}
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

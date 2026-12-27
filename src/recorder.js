let rankService='',rankMessage='',syncing=false,watch,gen=0;
function resetAuto(service){
 clearTimeout(watch?.retryWrite);
 rankService=service;rankMessage=service?'已配置，等待同步':'未启用';
 watch={live:false,run:++gen,status:'等待启动',frames:0,saved:0,latest:null,lastSeen:0,seenAt:0,lastSignature:'',pending:null,previousRP:null};
}
resetAuto('');
const compactText=s=>String(s||'').normalize('NFKC').toUpperCase().replace(/\s+/g,'').replace(/[–−]/g,'-');
function chosenOptions(){
 const saved=db.cfg.capture;
 return saved||{nickname:currentUser()?.kind==='name'?currentUser().player:'',position:'auto',mode:modes[mode],legend:''};
}
function estimateColumn(lines,full,options,width){
 const ctr=l=>(l.x+l.right)/2;
 const triples=lines.filter(l=>resultTriple.test(ocrClean(l.text)));
 const stats=lines.filter(l=>/伤害|傷害|DAMAGE/.test(compactText(l.text)));
 let markers=(triples.length>=2?triples:stats).map(ctr).sort((a,b)=>a-b);
 const nick=compactText(options.nickname);
 const hits=nick?lines.filter(l=>!l.clipped&&!l.experimental&&nameIs(l.text,nick)):[];
 const manual=options.position!=='auto';
 if(!full.multi&&markers.length<2&&hits.length<=1){
  if(!manual){
   if(hits.length===1&&markers.length===1&&Math.abs(ctr(hits[0])-markers[0])>width*.24)return null;
   return {lines,identified:hits.length===1};
  }
 }
 if(markers.length<2){
  if(!manual&&hits.length!==1)return null;
  markers=[.26,.5,.74].map(x=>x*width);
 }
 if(markers.length>3||markers.some((v,i)=>i&&v-markers[i-1]<width*.11))return null;
 let index;
 if(!manual){
  if(hits.length!==1)return null;
  const target=ctr(hits[0]);
  index=markers.map((m,i)=>[Math.abs(target-m),i]).sort((a,b)=>a[0]-b[0])[0][1];
  const gap=Math.abs(markers[index]-target);
  if(gap>width*.18||markers.some((m,i)=>i!==index&&Math.abs(m-target)-gap<width*.045))return null;
 }else{
  if(options.position==='middle'&&markers.length!==3)return null;
  index=options.position==='left'?0:options.position==='right'?markers.length-1:1;
 }
 const lo=index?(markers[index-1]+markers[index])/2:0;
 const hi=index===markers.length-1?width:(markers[index]+markers[index+1])/2;
 const chosen=lines.filter(l=>ctr(l)>=lo&&ctr(l)<hi);
 return {lines:chosen,identified:!manual};
}
function resultColumns(lines,options){
 // Windows OCR can split 伤 into 亻 + 方. Repair the complete damage caption
 // before counting player columns, never the number or the player's name.
 if(!lines.some(l=>l.text?.includes('亻'))||!lines.some(l=>/^(?:比赛总结|小队排名|比赛结算|MATCHSUMMARY|SQUADSUMMARY|SQUADPLACED)/.test(ocrClean(l.text))))return lines;
 return lines.map(l=>{
  if(l.clipped||l.experimental||nameIs(l.text,options.nickname)||!l.text?.includes('亻'))return l;
  const match=ocrClean(l.text).match(/^造成亻方害(\d{1,5})$/);
  if(!match||+match[1]>30000)return l;
  return {...l,text:'造成伤害'+match[1],splitColumn:true};
 });
}
function evaluateFrame(raw,options){
 const lines=resultColumns(raw.lines,options);
 const text=lines.map(l=>ocrClean(l.text)).join('\n');
 const full=parseLines(lines);
 const rp=full.data.rp,explicitRP=full.explicitRP;
 if(statChallenge.test(text)&&!/(?:小队排名|小隊排名|SQUADPLACED|比赛总结|MATCHSUMMARY|结算详情)/.test(text))return null;
 const rankScreen=full.rankCard||/(?:排名得分|排位积分|排位分|排位赛战报|积分明细|RANKED(?:LEAGUES|SCORE|POINTS|BREAKDOWN)|RPBREAKDOWN|总计RP|TOTALRP)/.test(text);
 const result=/(?:小队排名|小隊排名|队伍排名|小队名次|小隊名次|SQUADPLACED|SQUADPLACEMENT|比赛总结|比赛摘要|比赛结算|战绩总结|比賽摘要|比賽總結|戰績總結|對戰結算|MATCHSUMMARY|MATCHRESULTS|YOURRESULTS|SQUADSUMMARY|比赛结果|小队战绩|结算详情|(?:击杀|擊殺|KILLS)\/(?:助攻|ASSISTS)\/)/.test(text);
 const separateRP=result&&(options.mode===modes[0]||readModeBanner(lines,options.nickname).mode===modes[0])&&lines.some(l=>/^(?:[+\-]\d{1,4}|0)RP$/.test(ocrClean(l.text)));
 const rankOnly=(rankScreen||explicitRP||separateRP||full.labelledRP)&&rp!=null&&Math.abs(rp)<=2500?{type:'rp',rp}:null;
 if(!result||full.rankCard)return rankOnly;
 const sel=estimateColumn(lines,full,options,raw.width);
 if(!sel)return rankOnly||{type:'uncertain'};
 const own=personalStats(sel.lines,parseLines(sel.lines),sel);
 if(own.multi)return rankOnly||{type:'uncertain'};
 const a=own.data;
 if(a.kills>80||a.damage>30000||a.assists>80||a.deaths>25)return rankOnly;
 const partial=a.kills==null||a.damage==null;
 if(partial&&(!sel.identified||full.data.place==null||a.damage==null&&a.kills==null||own.conflicts.some(k=>['kills','damage'].includes(k))))return rankOnly;
 if(full.data.place==null&&a.assists==null)return rankOnly;
 const extra=Array.isArray(lines[0]?.labels)?lines[0].labels:[];
 const anchor=sel.lines.find(l=>nameIs(l.text,options.nickname));
 const ownExtra=anchor&&sel.identified?extra.filter(l=>Math.abs(l.x+l.right-anchor.x-anchor.right)<raw.width*.17):[];
 const primary=ownLegend(sel.lines,options),detected=readModeBanner(lines,options.nickname);
 const labels=primary.legend||primary.legendConflict?primary:ownLegend(ownExtra,options);
 // Map and mode often flank the placement on a single header row. Only
 // consider a recovered label away from the player's column on that row.
 const headline=extra.length&&anchor&&sel.identified?lines.find(l=>!l.clipped&&l.y+l.h<anchor.y&&/^(?:小[队隊]排名|SQUADPLACED|SQUADPLACEMENT)[#＃]?\d{1,2}$/.test(ocrClean(l.text))):null;
 const modeExtra=headline?[...new Set([...ownExtra,...extra.filter(l=>l.orphan&&l.y+l.h<anchor.y&&Math.abs(headline.y-l.y)<=Math.max(l.h,headline.h)*.72)])]:ownExtra;
 const mark=detected.mode||detected.modeConflict?detected:readModeBanner(modeExtra,options.nickname);
 if(labels!==primary&&labels.legend)labels.enhanced=true;
 if(mark!==detected&&mark.mode)mark.modeRepair=true;
 const legend=labels.legend;
 if(rp!=null&&!mark.mode&&!mark.modeConflict)mark.mode=modes[0];
 if(partial&&(!legend||labels.legendConflict||!mark.mode||mark.modeConflict))return rankOnly;
 const onBoard=playlistMap(lines,mark);
 const mapText=mapKey(text);
 const mapsSeen=maps.filter((m,i)=>mapText.includes(m)||mapText.includes(mapKey(english[i])));
 const map=onBoard||(mapsSeen.length===1?mapsSeen[0]:null);
 return {type:'game',identified:sel.identified,explicitRP:explicitRP,legend,map,...mark,legendConflict:labels.legendConflict,
  partial,recovered:partial||lines.some(l=>l.splitColumn)||!!full.recovered||!!raw.reviewDigits||labels.enhanced||!!own.restoredStat||!!mark.modeRepair,
  place:full.data.place??null,kills:a.kills??null,assists:a.assists??null,deaths:a.deaths??null,
  damage:a.damage??null,rp:rp!=null&&Math.abs(rp)<=2500?rp:null};
}
function screenPoints(lines){
 const found=new Set();
 for(const l of lines){
  if(l.clipped)continue;
  const text=compactText(l.text).replaceAll(',','').replace(/[:：]/g,'');
  const explicit=text.match(/^(?:当前(?:总)?(?:排位分|排位积分|RP)|當前(?:總)?(?:積分|RP)|CURRENTRP|CURRENTRANKPOINTS)(\d{1,7})(?:RP)?$/);
  const bar=text.match(/^(\d{3,7})\/(\d{3,7})RP$/);
  if(explicit)found.add(Number(explicit[1]));
  if(bar&&+bar[2]>2500&&+bar[2]>+bar[1]&&+bar[2]-bar[1]<=1500)found.add(Number(bar[1]));
 }
 return found.size===1?[...found][0]:null;
}
// A Chinese OCR engine can return a dot or the character for one in
// place of a minus. Keep explicitRP strict. A restored sign qualifies
// only with two independent badge samples from this exact round and
// two matching full personal summaries, never with a cost or draft alone.
function lossWitness(w,raw,scene,d,t){
 if(!w.live||!w.opts?.verify||w.opts.position!=='auto'||!ranksActive(w)||
    !Number.isSafeInteger(raw.sampled)||raw.sampled<0||scene.jump||scene.lobby||scene.spectator||scene.conflict||w.spectating){
  w.lossBadge=null;return '';
 }
 const prior=w.lossBadge;
 if(scene.score!=null){
  const rp=scene.score;
  if(raw.badge?.resampled||rp>=0||rp!==raw.badge?.rp){w.lossBadge=null;return ''}
  if(prior&&prior.rp===rp&&t>prior.at&&t-prior.at<=5500){
   prior.previous=prior.at;prior.at=t;
  }else w.lossBadge={rp,at:t,previous:null};
  return '';
 }
 if(!prior)return '';
 if(t-prior.at>12000||d?.type==='uncertain'||d?.type==='game'&&!d.identified||d?.rp!=null&&d.rp!==prior.rp){
  w.lossBadge=null;return '';
 }
 if(prior.previous==null||!scene.post||d?.type!=='game'||!d.identified||d.explicitRP||
    d.rp!==prior.rp||t<=prior.at||raw.badge||raw.lobby)return '';
 const r=rankRoundFor(w,t);
 if(!r||!r.written||r.resolved||r.ambiguous||r.link||r.lobby||r.departed||r.rp!==d.rp||
    prior.previous<r.from||r.last!==prior.at||r.closedAt&&t-r.closedAt>3000)return '';
 let key='';
 for(const line of raw.lines){
  const s=ocrClean(line.text);
  if(line.card!=null||line.below!=null||line.netGlyph||line.restored||statChallenge.test(s)||rpComponent.test(s)||cardCaption.test(s))return '';
  if(!line.dash)continue;
  const hit=s.match(/^(.+?)[一·•.、]([1-9]\d{0,3})(?:RP)?$/);
  if(key||line.clipped||!hit||!netLabel.test(hit[1])||-Number(hit[2])!==d.rp)return '';
  key=r.key+'_'+prior.at+'_'+hit[1];
 }
 return key;
}
function stableEvent(w,d,t,loss=''){
 if(!d||d.type==='uncertain'){
  w.pending=null;
  if(t-w.seenAt>20000)w.lastSignature='';
  if(d){w.lastMiss=t;w.status='没认出本人战绩栏，请核对游戏内显示名或指定个人列。'}
  else if(!w.saved||t-w.lastSave>12000)w.status='等待战绩结算画面';
  return null;
 }
 const sig=d.type==='game'?[d.place,d.kills,d.assists,d.damage,d.rp].join('/'):'rp'+d.rp;
 w.seenAt=t;
 if(w.lastSignature===sig){w.pending=null;return null}
 if(w.pending?.sig!==sig||t-w.pending.t>11000){
  w.pending={sig,t,d,loss};w.status=d.rp==null?'检测到结算，等待下一帧确认':'读到 '+signed(d.rp)+' RP · 正在复核';return null;
 }
 if(t<=w.pending.t)return null;
 const prior=w.pending.d;
 const pairedLoss=!!loss&&loss===w.pending.loss&&t-w.pending.t<=2500&&w.pending.other==null;
 const verified=verifiedMatch(prior,d,w.opts,pairedLoss);
 if(d.type==='game'){
  const trustedColumn=prior.identified&&d.identified&&prior.map&&prior.map===d.map&&
   ![prior,d].some(x=>x.intro||x.legendConflict||x.modeConflict||x.changedIdentity||x.partial)&&!w.lineup?.changedIdentity;
  if(trustedColumn&&prior.mode&&!d.mode&&modes.includes(prior.mode)&&prior.legend&&prior.legend===d.legend){
   d.mode=prior.mode;d.reviewContext=true;
  }
  if(trustedColumn&&prior.mode&&prior.mode===d.mode&&!!prior.legend!==!!d.legend&&names.includes(prior.legend||d.legend)){
   d.legend=prior.legend||d.legend;d.reviewContext=true;
  }else if(prior.legend!==d.legend)d.legend=null;
  for(const k of ['deaths','rp','map'])if(prior[k]!==d[k])d[k]=null;
  if(prior.mode&&d.mode&&prior.mode!==d.mode){d.mode=null;d.modeConflict=true}
  if(prior.legendConflict)d.legendConflict=true;
 }
 // Only the original, independently repeated fields can qualify for automatic filing.
 return {sig,d,verified};
}
// Very short damage readings next to multiple kills can indicate that
// the right of the number was lost. Keep these out of automatic statistics.
function checkShortDamage(r){
 return r&&r.kills>=2&&r.damage!=null&&r.damage<12*r.kills;
}
function scoreChecks(r){
 const keys=[];
 if(r?.damage!=null&&(checkShortDamage(r)||r.damage>=5000))keys.push('damage');
 // Large values may be legitimate, but a damaged 11 can read as 77.
 // Ask for corroboration without capping results a player can confirm.
 if(r?.kills>=30)keys.push('kills');
 if(r?.assists>=30)keys.push('assists');
 if(r?.deaths>=5)keys.push('deaths');
 return keys;
}
function verifiedMatch(first,second,options,pairedLoss=false){
 if(scoreChecks(first).length||scoreChecks(second).length)return false;
 if(!options?.verify||options.position!=='auto'||compactText(options.nickname).length<2||
    first?.type!=='game'||second?.type!=='game'||!first.identified||!second.identified)return false;
 if([first,second].some(d=>d.reviewContext||d.modeConflict||d.legendConflict||d.recovered))return false;
 // A fallback preference is a draft hint, never confirmation of the playlist.
 const resolved=d=>d.rp!=null?modes[0]:d.mode;
 const actual=resolved(second);
 if(resolved(first)!==actual||first.mode!==second.mode||!modes.includes(actual))return false;
 if(first.intro!==second.intro)return false;
 if(!names.includes(second.legend)||!modeMaps(modes.indexOf(actual)).includes(second.map))return false;
 const ranked=actual===modes[0];
 const signedResult=first.explicitRP&&second.explicitRP||pairedLoss&&second.rp<0;
 if(ranked?second.rp==null||!signedResult:second.rp!=null)return false;
 const required=['map','legend','kills','place','damage','assists'];
 return required.every(k=>second[k]!=null&&second[k]===first[k])&&first.rp===second.rp&&first.deaths===second.deaths;
}
function buildMatch(d,opt,t){
 const preferred=!d.modeConflict&&modes.includes(d.mode)?d.mode:opt.mode;
 const ranked=d.rp!=null||preferred===modes[0],mi=ranked?0:Math.max(1,modes.indexOf(preferred)),s=slot(db.cfg,mi,t);
 const map=[d.map,s.map].find(x=>modeMaps(mi).includes(x))||'待确认';
 return validRow({id:'auto_'+t+'_'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('_'),
  at:t,mode:modes[mi],map,legend:d.legendConflict?'待确认':d.legend||opt.legend||'待确认',
  place:d.place,kills:d.kills,assists:d.assists,deaths:d.deaths,damage:d.damage,rp:ranked?d.rp:null,
  tag:'',note:d.type==='game'&&d.rp==null&&(!d.mode||d.modeConflict)?'自动记录时没读清模式，暂用预设「'+modes[mi]+'」。请核对。':'',origin:'auto',review:true});
}
function editingRecords(){return modal.open&&!!modal.querySelector('form,#deskInbox,#sessionPanel,#communityRoot')}
// Keep capture independent of the WebView, a settings dialog or a slow save.
// Only parsed fields are queued, never frame pixels or an OCR transcript.
function activeRecorder(w){
 return w===watch&&!real&&(!w.profile||w.profile===db)&&(w.slot==null||w.slot===users.active);
}
function nextMatchVisible(lines){
 if(squadNumber(lines)!=null)return true;
 return lines.some(l=>/^(?:YOUARETHEJUMPMASTER|YOU'REJUMPMASTER|YOUAREJUMPMASTER|你是跳伞指挥官|你是跳傘指揮官|你是跳伞队长|你是跳傘隊長|正在选择传奇|正在選擇傳奇|选择你的传奇|選擇你的傳奇|SELECTYOURLEGEND|[1-9]\d?SQUADSLEFT|SQUADSLEFT[1-9]\d?|剩余[1-9]\d?(?:支)?小队|剩餘[1-9]\d?(?:支)?小隊|剩余小队[1-9]\d?|剩餘小隊[1-9]\d?)$/.test(ocrClean(l.text)));
}
// The queue belongs to a single profile and capture run. Keep only parsed
// fields; a stalled disk must never lead to retained frames or transcripts.
function pushReading(w,item){
 const list=w.readings??=[];
 if(list.length>=96){
  w.overflow=(w.overflow||0)+1;
  w.error='有读数未暂存，请先处理写入问题，再核对最近的结算。';
  return false;
 }
 list.push(item);return true;
}
function enqueueReading(w,e,t,flash=false){
 if(!e||!w.opts||e.d.type==='uncertain')return;
 const q=w.readings??=[];
 if(q.some(x=>x.event.sig===e.sig&&x.flash===flash&&x.event.fence===(w.fence||0)))return;
 if(!pushReading(w,{event:{...e,d:{...e.d},round:rankRoundFor(w,t),fence:w.fence||0,buffered:true},t,flash}))return;
 if(!flash){w.pending=null;w.lastSignature=e.sig}
}
function planWrite(w,delay){
 if(w.retryWrite||!activeRecorder(w))return;
 w.retryWrite=setTimeout(()=>{
  w.retryWrite=0;
  if(activeRecorder(w))writeReadings(w);
 },delay);
}
async function retryReadings(w){
 if(!activeRecorder(w)||!w.readings?.length||w.writer)return;
 w.readings[0].due=0;
 await writeReadings(w);
}
async function writeReadings(w,finish=false){
 if(!activeRecorder(w))return;
 if(finish)w.finishing=true;
 if(w.writer)return w.writer;
 if(!w.readings?.length)return;
 const delay=(w.readings[0].due||0)-Date.now();
 if(delay>0){planWrite(w,delay);return}
 clearTimeout(w.retryWrite);w.retryWrite=0;
 if(busy||(!w.finishing&&editingRecords())){
  w.status='已读到结算 · 等待保存';
  planWrite(w,350);
  return;
 }
 const flush=async()=>{
  while(activeRecorder(w)&&w.readings.length&&!busy&&(w.finishing||!editingRecords())){
   const item=w.readings[0],{event,t,flash}=item;
   try{
    if(item.draft)await storeRankDraft(w,item);
    else if(item.point)await storeLobbyReading(w,item);
    else if(flash&&event.other!=null)await disputedFrame(w,event,t);
    else if(flash&&event.round)await storeEvent(w,{...event,weak:event.d.rp!=null?'single':'',verified:false},t);
    else if(flash)await missedFrame(w,event,true);
    else await storeEvent(w,event,t);
    if(!activeRecorder(w))return;
    w.readings.shift();
    w.error=w.overflow?'写入已恢复，队列曾满，请核对最近的结算。':'';
   }catch(e){
    if(!activeRecorder(w))return;
    // Keep the original round, timestamp and position until the transaction
    // succeeds. Incoming game frames must not bypass the backoff.
    item.attempt=Math.min(7,(item.attempt||0)+1);
    const delay=Math.min(12000,250*2**(item.attempt-1));
    item.due=Date.now()+delay;
    w.error='写入暂缓 · '+(e.message||'本地存储不可用')+' 将自动重试，请保留当前档案。';
    w.status=w.error;break;
   }
  }
 };
 w.writer=flush();
 try{await w.writer}finally{
  w.writer=null;
  if(activeRecorder(w)){
   if(w.readings.length)planWrite(w,Math.max(80,(w.readings[0].due||0)-Date.now()));
   updateAuto();
  }
 }
}
async function endReadings(w){
 if(!activeRecorder(w))return;
 closeRankBadge(w);
 if(w.pending){enqueueReading(w,w.pending,w.pending.t,true);w.pending=null}
 if(w.readings?.length&&w.readings[0].due&&!w.writer)w.readings[0].due=0;
 const until=Date.now()+3500;
 do{
  await writeReadings(w,true);
  if(!w.readings?.length||!activeRecorder(w))return;
  await new Promise(ok=>setTimeout(ok,70));
 }while(Date.now()<until);
 if(w.readings?.length&&!w.error)w.error='有结算还在等待写入，请暂时保留当前档案。';
}
function captureFeedback(w,t,score,review,flash=false,id=w.latest){
 if(score==null)return;
 w.lastRP={id,at:t,value:score,review,flash};
 if(w===watch&&w.live)api('hudResult',{slot:users.active,run:w.run,rp:score,review,flash}).catch(()=>{});
}
function readEvidence(w,raw,d,t,scene=rankedScene(raw,w)){
 markLineup(w,raw,scene,d,t);
 const prev=w.pending;
 const ev=stableEvent(w,d,t,lossWitness(w,raw,scene,d,t));
 // Cross-check RP separately from the statistics column. Animation or
 // delayed assists can change that column while explicit net RP is stable.
 const direct=x=>x?.rp!=null&&(x.type==='rp'||x.type==='game'&&x.explicitRP);
 const agreed=!ev&&w.pending?.t===t&&prev&&t>prev.t&&t-prev.t<=5500&&direct(d)&&direct(prev.d)&&d.rp===prev.d.rp;
 if(agreed&&w.lastSignature!=='rp'+d.rp){
  const keep=w.pending;
  enqueueReading(w,{sig:'rp'+d.rp,d:{type:'rp',rp:d.rp},verified:false},t);
  // The latest stats can still earn their own confirmation on the next frame.
  if(d.type==='game')w.pending=keep;
 }
 // A transition may remove just the RP field while the same stats stay
 // visible. Conversely, two different unconfirmed totals must not win by
 // arrival order. Keep the discrepancy for review unless a value repeats.
 if(!ev&&!agreed&&prev&&w.pending?.t===t&&t-prev.t<5500&&direct(prev.d)&&direct(d)&&prev.d.rp!==d.rp){
  w.pending.other=prev.d.rp;
 }
 const changing=!d||d.type==='uncertain'||prev&&(d.type!==prev.d.type||prev.d.rp!=null&&d.rp==null);
 if(prev&&!ev&&!agreed&&changing&&w.pending?.other==null)enqueueReading(w,prev,prev.t,true);
 observeRankFrame(w,scene,d,t);
 if(!d&&(w.saved||w.lastRP||prev)&&!w.round&&nextMatchVisible(raw.lines))resetRoundFence(w,t);
 if(ev)enqueueReading(w,ev,t);
 if(!w.opts?.economy&&w.lineup?.phase==='start'&&!w.lineup?.introOK&&(!w.lineup.poke||t-w.lineup.poke>1400)){
  w.lineup.poke=t;api('confirmNext',{run:w.run,slot:users.active}).catch(()=>{});
 }
 const needCheck=ranksActive(w)&&scene.post&&!scene.spectator&&d?.rp==null;
 const reveal=needCheck&&(!w.postAt||t-w.postAt>3000);
 w.postAt=needCheck?t:0;
 if(reveal||!ev&&w.pending&&w.pending.t===t)api('confirmNext',{run:w.run,slot:users.active,summary:reveal}).catch(()=>{});
 return ev;
}
// WebView can batch several callbacks into a single millisecond. Retain
// capture order and the actual spacing between samples for RP matching.
function sampleTime(w,data,now){
 if(!Number.isSafeInteger(data.sampled)||data.sampled<0)return now;
 if(w.lastSample!=null&&data.sampled<=w.lastSample)return null;
 w.lastSample=data.sampled;
 w.sampleStart??=now-data.sampled-Math.max(0,Math.min(5000,data.lag||0));
 return Math.min(now,w.sampleStart+data.sampled);
}
async function onAutoMessage({data:e}){
 const w=watch;
 if(e.evt==='drainCapture'){
  let ok=false;
  try{
   if(e.slot===users.active){
    if(activeRecorder(w)){
     w.live=false;fxState();await endReadings(w);
     if(activeRecorder(w)){w.status=w.error||'本次自动记录已停止';updateAuto()}
    }
    ok=!w.readings?.length&&!w.pending;
   }
  }finally{await api('captureDrained',{slot:e.slot,serial:e.serial,ok})}
  return;
 }
 if(!e.evt||e.run!==w.run||!w.live)return;
 if(e.evt==='ended'){
  w.live=false;fxState();
  await endReadings(w);
  if(!activeRecorder(w))return;
  w.status=w.error||e.reason;updateAuto();if(tab===11)clipsPage();return
 }
 if(e.evt!=='frame'||e.slot!==users.active||!activeRecorder(w))return;
 const delivered=Date.now(),t=sampleTime(w,e.data,delivered);
 if(t==null)return;
 if(e.data.quick)w.quick=(w.quick||0)+1;
 w.frames++;w.lastSeen=delivered;w.badgeOnly=!!e.data.badgeOnly;
 try{
  if(!w.packOnly){
   const scene=rankedScene(e.data,w);
   const d=scene.score!=null||scene.conflict||scene.spectator||!scene.post&&(e.data.badge||scene.jump||scene.lobby||scene.hasCounter)?null:evaluateFrame(e.data,w.opts);
   const ev=readEvidence(w,e.data,d,t,scene);
   if(e.data.lines.length){w.lastWords=t;w.withText=(w.withText||0)+1}
   if(d){w.lastResult=t;if(d.type==='uncertain')w.unmatched=(w.unmatched||0)+1}
   if(d?.rp!=null)w.scored=(w.scored||0)+1;
   if(w.clips)clipScan(w,e.data,ev,delivered);
   // Capture the evidence in frame order, even when a save, dialog or pack
   // counter is still busy. Only the eventual write is deferred.
   if(readLobbyEvidence(w,e.data.lines,t,e.data))api('confirmNext',{run:w.run,slot:e.slot}).catch(()=>{});
   if(w.readings?.length)await writeReadings(w);
   if(!activeRecorder(w)||!w.live)return;
  }
  if(w.lock)return;
  w.lock=true;
  try{
   if(w.tracker){
    try{await observePacks(w,e.data,t)}
    catch(e){if(w.tracker){w.tracker.status='未记录 · '+e.message;w.tracker.last=''}}
    if(w.packOnly){w.status=w.tracker?.status||'正在停止';return}
    if(!activeRecorder(w)||!w.live)return;
   }
  }finally{w.lock=false}
 }catch(err){w.status='未保存 · '+err.message}
 finally{if(activeRecorder(w))updateAuto()}
}
window.chrome.webview.addEventListener('message',onAutoMessage);
async function startWatch(key,options,clips=null,packOnly=false){
 if(!watch.live&&watch.readings?.length){await endReadings(watch);check(!watch.readings.length,'上一局仍在等待写入，请稍后再试。')}
 if(!key||!sessionState.allowed&&!(await api('liveAccess')))return sessionSetup({opts:options,clips,packOnly,key});
 if(sessionState.armed&&!sessionState.probing)return toast('已在等待游戏，取消等待后可修改记录方式。');
 check(key,'未检测到 Apex 游戏窗口。请启动游戏并刷新。');
 check(!real&&!watch.live,'请先退出演示或停止当前识别。');
 const cfg=validCfg({...db.cfg,...(packOnly?{}:{capture:options}),...(clips?{clipPrefs:clips}:{})});
 await save({cfg},'',true);
 const s=rankService,m=rankMessage;resetAuto(s);rankMessage=m;
 const w=watch;w.profile=db;w.slot=users.active;w.packOnly=packOnly;w.detectAll=!packOnly;w.tracker=packOnly||cfg.packLog?.follow?newPackTracker():null;w.opts=packOnly?options:cfg.capture;w.live=true;fxState();w.key=key;w.clips=clips;w.status='正在连接游戏窗口';w.started=Date.now();
 try{
  const problem=await api('watch',{slot:users.active,key,run:w.run,economy:!!w.opts.economy,clips,packOnly,ranked:!packOnly});
  if(w!==watch||!w.live)return;
  if(problem){w.clips=null;w.replayError='录像未启动，战绩继续记录。'+problem}
  w.status=packOnly?w.tracker.status:'等待战绩结算画面';
  toast(w.replayError||(packOnly?'礼包追踪已开启 · 未启动战绩和录像':w.clips?'片段录像和结算识别已开启':'自动记录已启动，保持跃点运行即可'));
 }
 catch(err){w.live=false;fxState();w.status='启动失败 · '+err.message;throw err}
 finally{if(tab===7)autoPage();if(tab===11)clipsPage();syncUiPulse();updateAuto()}
}
async function stopWatch(){
 const w=watch;
 if(w.live){
  const done=await api('unwatch');
  w.live=false;fxState();await endReadings(w);
  w.status=w.error||(done===false?'最后一帧未能及时读完，请核对这局分数。':'本次自动记录已停止');
 }
 if(sessionState.oneShot){sessionState.ended=Date.now();await api('liveAccess',{enabled:false})}
 if(tab===7)autoPage();if(tab===11)clipsPage();syncUiPulse();updateAuto();
}
async function syncRank(provider,token,fixture){
 if(real||!currentUser()||syncing)return;
 if(provider)check(token&&token.length>=8&&token.length<=256,'请填写自己的服务商 API 密钥。');
 const slot=users.active;syncing=true;rankMessage='正在同步…';updateAuto();
 try{
  const params={slot};if(provider){params.service=provider;params.token=token}
  if(fixture)params.fixture=fixture;
  const r=await api('syncRank',params);
  if(slot!==users.active||real)return;
  rankService=r.service;
  const tier=(onlineTier(r.tier)+(/^[1-4]$/.test(r.division)?' '+['','I','II','III','IV'][+r.division]:'')).trim().slice(0,32);
  const first=db.cfg.ranks?.[0];
  if(!first||first.rp!==r.score||first.tier!==tier||day(first.at)!==day()){
   if(busy)throw new Error('数据正在写入，请稍后点同步。');
   await save({cfg:{...db.cfg,ranks:[{at:Date.now(),tier,rp:r.score,source:r.service},...(db.cfg.ranks||[])].slice(0,120)}},'',true);
  }
  rankMessage='同步于 '+hour();if(provider&&$('#syncForm'))shut();
  if(tab===6&&!modal.open)playerPage();
 }catch(e){rankMessage=e.message;if(provider)toast(e.message)}
 finally{syncing=false;updateAuto()}
}

// Only normalized labels and timestamps can cross a capture boundary. Never keep
// a player list, a window image or a transcript in the round context.
const heroTable=(()=>{
 const m=new Map(),alts={
  '班加罗尔':'班加羅爾 邦加羅爾 邦加罗尔','暴雷':'轟哥 轰哥','亡灵':'亡靈',
  '疯玛吉':'瘋瑪吉 瘋狂瑪吉 疯狂玛吉','弹道':'彈道','艾克赛尔':'艾克賽爾 艾瑟兒',
  '动力小子':'動力小子 辛烷','恶灵':'惡靈','艾许':'艾許','地平线':'地平線 天際線 天际线',
  '变幻':'變幻','寻血猎犬':'尋血獵犬 尋血犬 寻血犬','密客':'暗碼士 暗码士',
  '瓦尔基里':'瓦爾基里','希尔':'希爾 席爾','万蒂奇':'萬蒂奇 萬塔捷','琉雀':'雀影',
  '直布罗陀':'直布羅陀','命脉':'命脈 生命線 生命线','罗芭':'羅芭','纽卡斯尔':'紐卡斯爾 紐卡索',
  '导线管':'導線管 導管','侵蚀':'侵蝕 腐蝕','沃特森':'華森 华森','兰伯特':'蘭伯特 蕾帕特','卡特莉丝':'卡特莉絲 摧化姬'
 };
 for(const [cn,en] of legends)for(const word of [cn,en,...(alts[cn]||'').split(' ')])if(word)m.set(compactText(word),cn);
 return m;
})();
const heroTitle=/^(?:本局(?:使用的?)?|已[选選][择擇]?|[选選]用|使用(?:的)?|你的|您的|所用)?(?:[传傳]奇|英雄)[:：\-]?|^(?:PLAYEDAS|YOURLEGEND|LEGENDPLAYED|LEGEND|YOUSELECTED|YOUAREPLAYINGAS)[:：\-]?/;
const stripClub=s=>compactText(s).replace(/^\[[^\]]{1,8}\]/,'');
const nameIs=(s,nick)=>!!nick&&stripClub(s)===stripClub(nick);
const readHero=s=>heroTable.get(compactText(s).replace(heroTitle,''));
function ownLegend(lines,options,onlyTagged=false){
 const result=new Set();let enhanced=false;
 for(const l of lines){
  if(l.clipped||l.experimental)continue;
  const name=compactText(l.text);
  if(nameIs(name,options.nickname)||onlyTagged&&!heroTitle.test(name))continue;
  const hero=readHero(name);
  if(hero)result.add(hero);
  else if(!onlyTagged){
   const fixed=readDamagedHero(l,name,options);
   if(fixed){result.add(fixed);enhanced=true}
  }
  const alternate=l.alt&&compactText(l.alt);
  const other=alternate&&readHero(alternate);
  if(other&&!nameIs(alternate,options.nickname)&&(hero||heroTitle.test(name)&&heroTitle.test(alternate))){
   const a=name.replace(heroTitle,''),b=alternate.replace(heroTitle,'');
   if(hero||a.length===b.length&&b.length>=3&&[...a].filter((v,i)=>v!==b[i]).length===1){result.add(other);if(!hero)enhanced=true}
  }
 }
 return {legend:result.size===1?[...result][0]:null,legendConflict:result.size>1,enhanced};
}
const matchModePatterns=[
 /^(?:排位(?:[赛賽]|[联聯]盟|模式)?|[积積]分[赛賽]|排位[联聯][赛賽]|排位[赛賽]模式|[积積]分[联聯][赛賽]|RANKED(?:LEAGUES?|BR|BATTLEROYALE|MATCH|PLAY)?)$/,
 /^(?:非排位(?:[赛賽]|模式)?|(?:一般|普通)(?:模式|[赛賽])|普通匹配|休[闲閒]模式|[双雙三四]排(?:模式)?|[双雙三四]人(?:小[队隊]|[组組])|TRIOS|DUOS|QUADS|UNRANKED(?:BR|BATTLEROYALE)?|PUBS)$/,
 /^(?:外卡(?:模式|[赛賽])?|WILDCARD(?:MODE)?)$/,
 /^(?:混合模式|混合[轮輪][换換]|MIXTAPE|[团團][队隊]死[斗鬥]|TEAMDEATHMATCH|TDM|武器[竞競][赛賽]|[枪槍][枝械][竞競][赛賽]|GUNRUN|控制模式|CONTROL)$/,
 /^(?:(?:[进進]化版)?(?:[机機]器人|人[机機])(?:大逃[杀殺]|模式|[对對][战戰]|[练練][习習])?(?:[进進]化版)?|BOTROYALE(?:EVOLVED)?|BOTMATCH)$/
];
const nameModeTag=/^(?:本局模式|[游遊][戏戲]模式|[对對]局模式|模式|比赛模式|比賽模式|PLAYLIST|GAMEMODE|MODE)[:：]?/;
function readModeBanner(lines,blockedName){
 const seen=new Set(),pure=[];let modeRepair=false;
 let mixType=null;
 for(const item of lines){
  if(item.clipped||item.experimental||nameIs(item.text,blockedName))continue;
  const s=compactText(item.text).replace(/[|｜•·]/g,'/').replace(/^[>\[【]+|[<\]】]+$/g,'');
  if(s.length>56||statChallenge.test(s))continue;
  let field=s.replace(nameModeTag,'');
  const named=field.split(/[-－—]/);
  if(named.length===2&&named.some(part=>isMapLabel(part)))field=named.join('/');
  // Only split delimiters around a map or a squad-size suffix. Menu lists
  // containing several unrelated playlists must never elect the first one.
  const parts=field.split(/[\/:：]/).filter(Boolean);
  if(parts.length>3)continue;
  const hasMap=parts.some(a=>isMapLabel(a));
  if(parts.length>=2&&!hasMap&&!parts.slice(1).every(a=>/^(?:TRIOS|DUOS|三排|双排|雙排|[三双雙]人小[队隊])$/.test(a)))continue;
  if(parts.length===1&&!matchModePatterns.some(p=>p.test(parts[0]))){
   const more=readDamagedMode(item);
   if(more){seen.add(more);modeRepair=true;continue}
  }
  for(const [idx,token] of parts.entries()){
   if(idx>0&&/^(?:TRIOS|DUOS|三排|双排|雙排|[三双雙]人小[队隊])$/.test(token)&&!isMapLabel(parts[0]))continue;
   const token2=token.replace(/^(?:大逃[杀殺]|BATTLEROYALE)[-－]/,'').replace(/[-－](?:TRIOS|DUOS|三排|双排|雙排|三人小[队隊])$/,'');
   const mi=token2==='控制'&&(field!==s||hasMap)?3:token2==='匹配'&&(nameModeTag.test(s)||hasMap)?1:matchModePatterns.findIndex(p=>p.test(token2));
   if(mi===-1||/^(?:CONTROL|控制)$/.test(token2)&&!nameModeTag.test(s)&&!hasMap)continue;
   if(mi===3){
    if(/TDM|DEATHMATCH|死[斗鬥]/.test(token2))mixType='团队死斗';
    if(/GUNRUN|[竞競][赛賽]/.test(token2))mixType='武器竞赛';
    if(/CONTROL|控制/.test(token2))mixType='控制';
   }
   seen.add(modes[mi]);pure.push(token2);
  }
 }
 // A secondary team-size badge is not evidence of unranked play next to a more specific title.
 if(seen.size>1&&!pure.some(s=>/非排位|UNRANKED|一般|普通|匹配|PUBS/.test(s)))seen.delete(modes[1]);
 return {mode:seen.size===1?[...seen][0]:null,modeConflict:seen.size>1,mixType,modeRepair};
}
function mapKey(s){return compactText(s).replace(/['’\-.:：]/g,'').replaceAll('風暴點','风暴点').replaceAll('電力區域','电力区域').replaceAll('殘月','残月').replaceAll('世界盡頭','世界尽头').replaceAll('奧林匹斯','奥林匹斯').replaceAll('諸王峽谷','诸王峡谷')}
const mapNames=new Map([...maps.flatMap((name,i)=>[[name,name],[mapKey(english[i]),name]]),['電力區','电力区域'],['电力区','电力区域'],['國王峽谷','诸王峡谷'],['王者峽谷','诸王峡谷']]);
const isMapLabel=s=>mapNames.has(mapKey(s))||mixItems.some(a=>s===a[0]||mapKey(s)===mapKey(a[3].split(' - ')[0]));
function playlistMap(lines,detected){
 const choices=new Set();
 for(const l of lines){
  if(l.clipped||l.experimental)continue;
  for(const piece of compactText(l.text).replace(/^(?:当前地图|地图|地圖|MAP)[:：]?/,'').split(/[|｜•·/:：\-－—]/)){
   const k=mapKey(piece);
   if(mapNames.has(k))choices.add(mapNames.get(k));
   if(detected?.mixType)for(const [cn,type,,en] of mixItems)
    if(type===detected.mixType&&(piece===cn||k===mapKey(en.split(' - ')[0])))choices.add(cn+' · '+type);
  }
 }
 return choices.size===1?[...choices][0]:null;
}
function scanSquadHero(raw,opts,isSquad){
 if(opts.position!=='auto'||compactText(opts.nickname).length<2||!raw.width)return null;
 const ls=raw.lines.filter(l=>!l.clipped&&!l.experimental),mine=ls.filter(l=>nameIs(l.text,opts.nickname));
 if(mine.length!==1)return null;
 const mid=l=>(l.x+l.right)*.5,d=mine[0],cx=mid(d);
 if(!Number.isFinite(cx))return null;
 const fit=ls.filter(l=>{const y=Math.abs(l.y-d.y);return Math.abs(mid(l)-cx)<=raw.width*.083&&y<=Math.min((raw.height||raw.width*.5625)*.24,Math.max(d.h,l.h)*6.5)&&y>=Math.min(d.h,l.h)*.66});
 const chosen=ownLegend(fit,opts,!isSquad);return chosen.enhanced?null:chosen.legend;
}
function roundVote(c,key,value,t){
 if(!value)return;
 const old=c[key];
 if(c[key+'OK']&&c[key+'OK']!==value){
  c[key+'OK']=null;
  if(key==='intro'||key==='mode')c.changedIdentity=true;
 }
 if(!old||old.value!==value||t-old.time>6000){
  c[key]={value,time:t,seen:1};
  return;
 }
 if(t>old.time){old.seen=Math.min(old.seen+1,4);old.time=t}
 if(old.seen>=2)c[key+'OK']=value;
}
function markLineup(w,raw,scene,d,t){
 const opts=w.opts;
 if(!opts||w.packOnly||!Array.isArray(raw?.lines))return;
 const ls=raw.lines;
 const lineup=!!scene.introduction&&!scene.post&&!scene.spectator&&!scene.lobby;
 const launch=scene.jump||lineup;
 const end=scene.post||d?.type==='game'||d?.type==='rp';
 const active=scene.hasCounter||scene.score!=null;
 const prev=w.lineup;
 if(scene.spectator||w.spectating&&!launch&&!end&&!scene.lobby)return;
 const field=scene.lobby?'lobby':launch?'start':end?'finish':active?'play':'';
 if(!field)return;
 const fresh=!prev||t<prev.t||t-prev.t>240000||t-prev.from>2700000||
  field==='lobby'&&prev.phase!=='lobby'||field==='start'&&prev.phase!=='start'||
  field==='play'&&prev.phase==='finish'||field==='finish'&&prev.phase==='lobby'||
  field==='finish'&&prev.phase==='finish'&&t-prev.t>90000||
  field==='play'&&prev.phase==='play'&&scene.squads>=16&&prev.squads!=null&&scene.squads>=prev.squads+3;
 const c=fresh?(w.lineup={from:t}):prev;
 if(fresh){w.detectedMode=w.detectedHero=w.detectedMap=null;w.currentNet=null;w.contextReview=false}
 if(fresh&&field==='start'&&prev?.phase==='lobby'&&prev.modeOK&&t-prev.t<60000){
  c.queueHint=prev.modeOK;c.queueMap=prev.mapOK;
 }
 c.phase=field;c.t=t;
 if(field==='play'&&scene.squads!=null)c.squads=scene.squads;
 if(field==='play'&&scene.score!=null)roundVote(c,'mode',modes[0],t);
 if(field==='lobby'||field==='start'||field==='finish'){
  const mark=d?.type==='game'?d:readModeBanner(ls,opts.nickname);
  const picked=mark.mode;
  const detectedMap=d?.map||playlistMap(ls,mark);
  if(!mark.modeConflict&&picked&&!mark.modeRepair)roundVote(c,'mode',picked,t);
  if(detectedMap)roundVote(c,'map',detectedMap,t);
  if(launch){
   const hero=lineup&&scanSquadHero(raw,opts,true);
   if(hero&&lineup)roundVote(c,'intro',hero,t);
  }
  if(d?.type==='game'&&d.identified&&!d.legendConflict&&!d.recovered&&d.legend)roundVote(c,'hero',d.legend,t);
 }
 if(end&&(!d||d.type==='rp')&&opts.position==='auto'&&!ls.some(l=>statChallenge.test(ocrClean(l.text)))){
  const partial=scanSquadHero(raw,opts,false);
  if(partial)roundVote(c,'hero',partial,t);
 }
 if(!d||!end||d.type==='uncertain')return;
 // Unconfirmed lobby labels and hover cards are never sufficient to file a game.
 const scoreRank=d.rp!=null,ranked=scoreRank||w.round?.written&&!w.round?.departed&&!w.round?.resolved&&!w.round?.lobby;
 if(scoreRank)roundVote(c,'mode',modes[0],t);
 if(c.modeOK&&d.mode&&c.modeOK!==d.mode||ranked&&(d.mode||c.modeOK)&&(d.mode||c.modeOK)!==modes[0])d.modeConflict=true;
 if(!d.modeConflict){
  if(ranked)d.mode=modes[0];
  else if(!d.mode)d.mode=c.modeOK||null;
 }
 if(c.changedIdentity||d.modeConflict||d.legendConflict||d.recovered)d.reviewContext=true;
 if(d.type==='game'&&d.rp!=null&&w.round?.written&&w.round.rp!==d.rp&&!w.round.departed&&t-w.round.last<=8000){
  d.reviewContext=true;
 }
 if(!d.mode&&!d.modeConflict&&!scoreRank&&c.queueHint&&!c.changedIdentity){d.mode=c.queueHint;d.reviewContext=true}
 if(!d.legendConflict&&c.introOK&&d.legend&&c.introOK!==d.legend)d.reviewContext=true;
 if(!d.legend&&!d.legendConflict&&(c.introOK||d.type==='rp'&&c.heroOK)&&(d.identified||d.type==='rp')){
  d.legend=c.introOK||c.heroOK;d.intro=true;
 }
 if(!d.map&&c.mapOK&&modeMaps(modes.indexOf(d.mode||opts.mode)).includes(c.mapOK))d.map=c.mapOK;
 if(d.map&&c.mapOK&&d.map!==c.mapOK)d.reviewContext=true;
 if(d.mode&&!d.modeConflict)w.detectedMode=d.mode;
 if(d.legend&&!d.legendConflict)w.detectedHero=d.legend;
 if(d.map)w.detectedMap=d.map;
 if(d.reviewContext)w.contextReview=true;
 if(d.rp!=null)w.currentNet=d.rp;
}
function readingBanner(w){
 const c=w.lineup||{};
 const done=c.phase==='finish',mode=done&&w.detectedMode||c.modeOK,hero=done&&w.detectedHero||c.heroOK||c.introOK;
 const map=done&&w.detectedMap||c.mapOK;
 const items=[mode||'等待模式',hero||'等待本人传奇',map,done&&w.currentNet!=null?signed(w.currentNet)+' RP':''].filter(Boolean);
 return (c.phase==='lobby'?'大厅预选':done?'结算识别':'本局识别')+'　'+items.join(' · ')+(done&&w.contextReview?'　请核对':'');
}
// Ambiguous Latin ligatures are only interpreted inside a personal table.
// A repaired heading may populate a pending row but cannot verify a game.
function personalStats(lines,parsed,selected){
 if(!selected.identified||parsed.multi||parsed.data.damage==null||parsed.conflicts.some(k=>['kills','assists','damage'].includes(k)))return parsed;
 const read=lines.filter(l=>!l.clipped&&l.h>0).map(l=>({...l,text:ocrClean(l.text)}));
 const hit=p=>{const f=read.filter(k=>p.test(k.text));return f.length===1?f[0]:null};
 const a=hit(/^(?:KILLS|(?:°C|°С)LLS)\d{1,2}$/);
 const b=hit(/^ASS(?:I|[《〈«])STS\d{1,2}$/);
 const c=hit(/^DAMAGE(?:DEALT)?\d{1,5}$/);
 if(!a||!b||!c||parsed.data.kills!=null&&parsed.data.assists!=null)return parsed;
 const center=l=>(l.x+l.right)*.5,step=(u,v)=>v.y-u.y>=u.h*.8&&v.y-u.y<=u.h*5&&Math.abs(center(u)-center(v))<=4*Math.max(u.h,v.h);
 if(!step(a,b)||!step(b,c))return parsed;
 const kills=+a.text.match(/\d+$/)[0],assists=+b.text.match(/\d+$/)[0];
 if(parsed.data.kills!=null&&parsed.data.kills!==kills||parsed.data.assists!=null&&parsed.data.assists!==assists)return parsed;
 return {...parsed,restoredStat:true,data:{...parsed.data,kills,assists}};
}
const fragileNames=new Map(Object.entries({
 '生命綿':'命脉','生命腺':'命脉','天際綿':'地平线','天际綿':'地平线',
 '邦加爾':'班加罗尔','狂瑪吉':'疯玛吉'
}));
function readDamagedHero(l,name,opts){
 if(l.clipped||l.experimental||nameIs(name,opts.nickname))return null;
 const title=heroTitle.test(name),base=name.replace(heroTitle,'');
 const other=compactText(l.alt||'').replace(/^(?:LEGEND[.:：]?|传[奇竒]?|傳[奇竒]?|英雄)/,'');
 const normalized=base.replace(/°C/g,'IC').replace(/凵/g,'LI').replace(/^([A-Z]+)[《》〈〉«»]([A-Z]+)$/,'$1I$2');
 // A damaged prefix alone is insufficient. Require an independent, intact
 // label from the same printed line and keep this card pending.
 if(/^亻专[丁奇]/.test(name)&&/^[传傳]奇/.test(compactText(l.alt||''))&&heroTable.has(other)&&!nameIs(other,opts.nickname))return heroTable.get(other);
 if(title&&normalized!==base&&normalized.length>=5&&heroTable.has(normalized))return heroTable.get(normalized);
 if(other&&heroTable.has(other)&&name.length>=3&&
    (title||/^[传傳]/.test(name))&&(name.endsWith(other)||base===other.slice(1)||normalized===other))return heroTable.get(other);
 if(title&&base.length>2&&fragileNames.has(base))return fragileNames.get(base);
 return null;
}
function readDamagedMode(l){
 const raw=compactText(l.text);
 if(l.clipped||l.experimental||raw.length>21)return null;
 const alt=compactText(l.alt||'');
 const family=matchModePatterns.findIndex(p=>p.test(alt));
 if(family>=0&&alt.length>=3&&alt.length===raw.length&&[...alt].filter((c,i)=>raw[i]!==c).length<=1)return modes[family];
 if(raw==='夕卜卡'&&(!alt||alt==='外卡'))return modes[2];
 if(/^(?:丬乍位|菲排位)$/.test(raw)&&(!alt||alt==='非排位'))return modes[1];
 if(/^[进進]化版[机機]器人大逃[汞杀殺]$/.test(raw))return modes[4];
 if(/^团阝人死斗$/.test(raw))return modes[3];
 return null;
}

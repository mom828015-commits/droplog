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
 const hits=nick?lines.filter(l=>{const t=compactText(l.text).replace(/^\[[^\]]{1,6}\]/,'');return t===nick}):[];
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
function evaluateFrame(raw,options){
 const lines=raw.lines;
 const text=lines.map(l=>ocrClean(l.text)).join('\n');
 const full=parseLines(lines);
 const rp=full.data.rp,explicitRP=full.explicitRP;
 if(statChallenge.test(text)&&!/(?:小队排名|小隊排名|SQUADPLACED|比赛总结|MATCHSUMMARY|结算详情)/.test(text))return null;
 const rankScreen=full.rankCard||/(?:排名得分|排位积分|排位分|排位赛战报|积分明细|RANKED(?:LEAGUES|SCORE|POINTS|BREAKDOWN)|RPBREAKDOWN|总计RP|TOTALRP)/.test(text);
 const result=/(?:小队排名|小隊排名|队伍排名|小队名次|小隊名次|SQUADPLACED|SQUADPLACEMENT|比赛总结|比赛摘要|比赛结算|战绩总结|比賽摘要|MATCHSUMMARY|SQUADSUMMARY|比赛结果|小队战绩|结算详情|(?:击杀|擊殺|KILLS)\/(?:助攻|ASSISTS)\/)/.test(text);
 const separateRP=result&&options.mode===modes[0]&&lines.some(l=>/^(?:[+\-]\d{1,4}|0)RP$/.test(ocrClean(l.text)));
 const rankOnly=(rankScreen||explicitRP||separateRP||full.labelledRP&&options.mode===modes[0])&&rp!=null&&Math.abs(rp)<=2500?{type:'rp',rp}:null;
 if(!result||full.rankCard)return rankOnly;
 const sel=estimateColumn(lines,full,options,raw.width);
 if(!sel)return rankOnly||{type:'uncertain'};
 const own=parseLines(sel.lines);
 if(own.multi)return rankOnly||{type:'uncertain'};
 const a=own.data;
 if(a.kills==null||a.kills>80||a.damage==null||a.damage>30000||a.assists>80||a.deaths>25)return rankOnly;
 if(full.data.place==null&&a.assists==null)return rankOnly;
 const strings=sel.lines.map(l=>compactText(l.text));
 const hero=legends.filter(([cn,en])=>strings.some(t=>[compactText(cn),compactText(en)].includes(t.replace(/^(?:传奇|LEGEND)[:：]?/,''))));
 const legend=hero.length===1?hero[0][0]:null;
 const mapText=text.replace(/['\u2019\-]/g,'').replaceAll('風暴點','风暴点').replaceAll('電力區域','电力区域').replaceAll('殘月','残月').replaceAll('世界盡頭','世界尽头').replaceAll('奧林匹斯','奥林匹斯').replaceAll('諸王峽谷','诸王峡谷');
 const map=maps.filter((m,i)=>mapText.includes(m)||mapText.includes(compactText(english[i]).replace(/['\u2019\-]/g,'')));
 return {type:'game',identified:sel.identified,explicitRP:explicitRP,legend,map:map.length===1?map[0]:null,
  place:full.data.place??null,kills:a.kills,assists:a.assists??null,deaths:a.deaths??null,
  damage:a.damage,rp:rp!=null&&Math.abs(rp)<=2500?rp:null};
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
  if(rp>=0||rp!==raw.badge?.rp){w.lossBadge=null;return ''}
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
  for(const k of ['deaths','rp','legend','map'])if(prior[k]!==d[k])d[k]=null;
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
 if(!names.includes(second.legend)||!modeMaps(modes.indexOf(options.mode)).includes(second.map))return false;
 const ranked=options.mode===modes[0];
 const signedResult=first.explicitRP&&second.explicitRP||pairedLoss&&second.rp<0;
 if(ranked?second.rp==null||!signedResult:second.rp!=null)return false;
 const required=['map','legend','kills','place','damage','assists'];
 return required.every(k=>second[k]!=null&&second[k]===first[k])&&first.rp===second.rp&&first.deaths===second.deaths;
}
function buildMatch(d,opt,t){
 const ranked=d.rp!=null||opt.mode==='排位',mi=ranked?0:Math.max(1,modes.indexOf(opt.mode)),s=slot(db.cfg,mi,t);
 const map=[d.map,s.map].find(x=>modeMaps(mi).includes(x))||'待确认';
 return validRow({id:'auto_'+t+'_'+Array.from(crypto.getRandomValues(new Uint32Array(2))).join('_'),
  at:t,mode:modes[mi],map,legend:d.legend||opt.legend||'待确认',
  place:d.place,kills:d.kills,assists:d.assists,deaths:d.deaths,damage:d.damage,rp:ranked?d.rp:null,
  tag:'',note:'',origin:'auto',review:true});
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
 const w=watch;w.profile=db;w.slot=users.active;w.packOnly=packOnly;w.tracker=packOnly||cfg.packLog?.follow?newPackTracker():null;w.opts=packOnly?options:cfg.capture;w.live=true;fxState();w.key=key;w.clips=clips;w.status='正在连接游戏窗口';w.started=Date.now();
 try{
  const problem=await api('watch',{slot:users.active,key,run:w.run,economy:!!w.opts.economy,clips,packOnly,ranked:!packOnly&&w.opts.mode===modes[0]});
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

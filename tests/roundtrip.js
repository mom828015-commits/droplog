(async()=>{
 const host=api,trace=line=>host('trace',{line}),pause=n=>new Promise(ok=>setTimeout(ok,n)),test=async(ok,n)=>{if(!ok)throw Error(n);await trace('ok '+n)};
 const shot=async name=>{toastBox.classList.remove('on');await pause(280);await host('shot',{name})};
 const opts={nickname:'LakeRiver',position:'auto',mode:'排位',legend:'',verify:true,economy:false};
 const line=(text,i=0,x=32,h=26,width=235)=>({text,x,y:40*i+16,h,right:x+width}),make=(...v)=>({width:1920,height:1080,lines:v.map((s,i)=>typeof s==='string'?line(s,i):s)});
 const card=(n,caption='Ranked Points Earned')=>make('MATCH SUMMARY','RANKED',line((n>=0?'+':'')+n,5,860,31,76),line(caption,6,860,21,225),'Cost of Entry -65 RP','Combat RP Total 120 RP','Kills 1 20 RP','Placement RP Total +35 RP');
 const crew=make('比赛总结',opts.nickname,'小队排名 #6','击杀 3','助攻 2','死亡 0','造成伤害 1095',maps[0],names[0]);
 const boundary=make('You are the Jumpmaster');
 try{
  await ready;$('#launch')?.remove();await host('resize',{w:1380,h:900});go(7);
  await test(!db.rows.length&&!db.cfg.inbox?.length,'scratch database empty');
  for(const score of [14,0,-37,100,-5,231]){
   for(const label of ['Ranked Points Earned','获得的排位积分','獲得的排名點數']){
    const c=card(score,label),d=evaluateFrame(c,opts),r=parseLines(c.lines);
    await test(d?.type==='rp'&&d.rp===score&&Object.keys(r.data).join()==='rp','amount above '+label+' '+score);
   }
  }
  const legacy=make('比赛总结','得分报告',line('得分调整',4,830,22,80),line('+202 RP',5,722,37,190),'8600 RP','9300 RP');
  await test(evaluateFrame(legacy,opts)?.rp===202,'right aligned old report');
  for(const text of ['Ranked Points Earned: -118','-118 Ranked Points Earned','排位积分变化 -118 RP','得分调整 -118 RP','-118 RP']){
    await test(evaluateFrame(make('小队排名 #6',text),opts)?.rp===-118,'inline or standalone amount '+text);
  }
  const reject=[make('RANKED LEAGUES','COST OF ENTRY -66 RP'),make('MATCH SUMMARY','RANKED','COMBAT RP TOTAL +40 RP','PLACEMENT RP -35 RP'),make('RANKED POINTS EARNED','RANKED','0 RP','1000 RP','Cost of Entry -65 RP'),make('RANKED LEAGUES','CURRENT RP 27512','ENTRY COST -70RP'),make('上赛季','排位积分变化 +400 RP'),make('大 厅','排位赛','获得的排位积分 +66 RP'),make('MATCHMAKING','NET RP +30'),make('比赛总结','排名积分 +90 RP','入场费 -65 RP'),make('每日挑战','-30 RP'),make('RANKED','RANKED POINTS EARNED +3300 RP'),make('MATCH SUMMARY','RANKED','击杀积分 +75 RP'),make('小队排名 #3','总计 RP +45','净RP -57')];
  for(const z of reject)await test(evaluateFrame(z,opts)?.rp==null,'ignore component, ambiguity or non-result '+z.lines[0].text);
  const conflict=card(38);conflict.lines[0].card=88;
  await test(evaluateFrame(conflict,opts)?.rp==null,'physical score and caption cannot disagree');
  const low=card(18);low.lines[2].clipped=true;
  await test(evaluateFrame(low,opts)?.rp==null,'cut digit is not trusted');
  const w=watch;w.opts=opts;w.live=true;w.started=Date.now();w.profile=db;w.slot=users.active;
  let hud=[],confirm=0;api=(cmd,args)=>{if(cmd==='hudResult'){hud.push(args);return Promise.resolve()}if(cmd==='confirmNext'){confirm++;return Promise.resolve()}return host(cmd,args)};
  const frame=(data,slot=users.active,run=w.run)=>onAutoMessage({data:{evt:'frame',run,slot,data:structuredClone(data)}});
  const send=async(...list)=>{for(const z of list){await frame(z);await pause(12)}};
  await frame(card(71),users.active+1);await frame(card(71),users.active,w.run-1);
  await test(!w.pending&&!w.frames,'ignore wrong profile or session');
  await send(card(135));await test(!!w.pending&&!db.rows.length&&confirm===1,'one frame schedules fresh OCR');
  await send(card(135),card(135),card(135));
  await test(db.rows.length===1&&db.rows[0].rp===135&&db.rows[0].review&&!db.rows[0].kills,'numeric result creates one provisional match');
  await test(scoreNotice(w).includes('+135')&&hud.length===1&&hud[0].review,'immediate feedback without counting');
  await send(crew,crew);await test(db.rows.length===1&&db.rows[0].damage===1095&&db.rows[0].rp===135,'stats attach to the same match');
  await send(boundary,crew,crew,card(135),card(135));
  await test(db.rows.length===2&&db.rows.every(r=>r.rp===135&&r.damage===1095&&r.review),'same score and stats after new match, reverse order');
  await send(boundary,card(-48),make('Lobby'));
  await test(db.cfg.inbox?.length===1&&db.cfg.inbox[0].row.rp===-48&&db.rows.length===2,'single-frame card goes to review');
  await send(crew,crew);await test(db.rows.length===3&&db.rows[0].rp===-48&&!db.cfg.inbox.length&&db.rows[0].review,'confirmed stats absorb exactly one provisional score');
  await send(boundary,crew,crew,card(0),make('Lobby'));
  await test(db.rows.length===4&&db.rows[0].rp===0&&db.rows[0].damage===1095&&!db.cfg.inbox.length,'quick zero after stable stats preserved');
  await send(boundary);
  busy=true;try{await send(card(-65),card(-65),make('Lobby'));await test(w.readings?.length===1&&db.rows.length===4,'hold while SQLite busy')}finally{busy=false}
  await pause(740);await test(db.rows.length===5&&db.rows[0].rp===-65&&w.readings.length===0,'deferred result written even after view disappeared');
  await send(boundary);
  dialog('测试编辑','<form><input value="example"></form>');await pause(110);
  await send(card(-65),card(-65),make('Lobby'));
  await test(db.rows.length===5&&w.readings.length===1&&modal.open,'hold without closing user editor');
  shut();await pause(810);
  await test(db.rows.length===6&&db.rows[0].rp===-65&&db.rows[1].rp===-65,'same loss after boundary is another game');
  await send(boundary);
  w.lock=true;await send(card(84),card(84));w.lock=false;
  await test(db.rows.length===7&&db.rows[0].rp===84,'score during ancillary processing');
  autoPage();updateAuto();await pause(180);
  await test($('#watchText').textContent.includes('+84 RP')&&$('#watchText').textContent.includes('已保存 7 局'),'visible session summary');
  await shot('liveScore');
  await send(boundary,card(22));await onAutoMessage({data:{evt:'ended',run:w.run,reason:'已结束'}});
  await test(!w.live&&db.cfg.inbox.length===1&&db.cfg.inbox[0].row.rp===22,'window closed with a pending frame');
  await test(db.rows.every(r=>r.review)&&!summary(db.rows.filter(r=>!r.review)).n,'no automatic verified totals');
  reviewPending();await pause(220);
  await test(!!$('#reviewQueue [data-act="fusion-cue"]')&&$('#reviewQueue').textContent.includes('确认净分'),'one place to review short and incomplete records');
  await shot('pendingScore');
  shut();await pause(270);
  const only=db.rows[0].id;detailReview(only);await pause(100);
  const btn=$('#deskMatch [data-act="desk-next-review"]');
  await test(btn&&btn.textContent.includes('确认净分'),'explicit RP-only acceptance');
  await acceptPending(only,btn);await pause(250);
  const confirmed=summary(db.rows.filter(x=>!x.review));
  await test(confirmed.n===1&&confirmed.rp===84&&confirmed.damage==null&&confirmed.kills==null&&db.rows[0].kills==null,'no invented stats for accepted RP');
  if(modal.open)shut();
  await trace('ROWS '+JSON.stringify(db.rows.map(r=>[r.rp,r.kills,r.damage,r.review])));
  await trace('INBOX '+JSON.stringify(db.cfg.inbox.map(x=>[x.kind,x.row.rp])));
  await test(!diagnostic.length,'no runtime errors');await trace('PASS');
 }catch(e){busy=false;await trace('ERROR '+e+' '+e.stack)}
 await host('finish');
})();

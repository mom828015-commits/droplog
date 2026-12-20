(async()=>{
 const print=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),pause=n=>new Promise(ok=>setTimeout(ok,n));
 const test=async(ok,s)=>{if(!ok)throw Error('FAIL: '+s);await print('ok '+s)};
 const submit=async id=>{$('#'+id).requestSubmit();await pause(170);while(busy)await pause(75)};
 try{
  const intro=$('#launch');
  if(intro)for(const anim of intro.getAnimations({subtree:true})){anim.pause();anim.currentTime=695}
  await ready;
  await test(!!intro&&!!intro.querySelector('svg'),'startup art loaded');
  await shot('intro');intro.remove();
  for(let i=0;i<100&&calendar.busy;i++)await pause(40);
  if(users.active)await activate('switch',{slot:0});
  await print('start '+new Date().toISOString()+' dimensions '+innerWidth+','+innerHeight+' '+db.rows.length);
  if(db.rows.length){
   await test(db.rows.length===1&&db.rows[0].rp===75&&db.rows[0].note.startsWith('中文'),'reload SQLite');
   await save({del:db.rows[0].id,cfg:{}});
  }
  if(Object.keys(db.cfg).length)await save({cfg:{}},'');
  ladderAutomatic=true;await api('ladderAuto',{enabled:true});
  await Promise.all(['PC','PS4','X1','all'].map(k=>loadBoard(k,true)));
  for(let i=0;i<40&&Object.values(ladders).some(s=>s.busy);i++)await pause(50);
  if(ladders.PC.data&&ladders.all.data){
   for(const k of ['PC','PS4','X1']){
    const b=ladders[k].data;
    await test(b?.cut>0&&b.masters>0&&b.rows.length===50&&b.rows[49].pos===50&&b.rows[0].rp>=b.cut,k+' public 50 and population');
   }
   await test(Object.keys(ladders.all.data.platforms).length===4,'four platforms');
   for(const k of ['PC','PS4','X1']){
    const st=ladders[k];st.error='';st.attempt=Date.now();st.lastRound=Date.now();
    await test(partIndices.every(p=>st.parts[p]?.page===p)&&st.parts[15].rows.some(r=>r.pos===750),k+' all 15 pages including 750');
   }
   toastBox.classList.remove('on');go(8);await shot('ladder');
   await action('ladder-list-last','');await test($('#partSelect').value==='15'&&$('#rosterScroll').textContent.includes('#750'),'last page navigation');
   $('#rosterScroll').scrollTop=9999;await shot('last750');
   const srch=$('#rankFilter');srch.value='#750';srch.dispatchEvent(new Event('input',{bubbles:true}));
   await test($$('#rosterScroll tbody tr').length===1&&$('.placeTag').textContent==='#750','global rank search');
   srch.value=ladders.PC.parts[15].rows[0].name;srch.dispatchEvent(new Event('input',{bubbles:true}));
   await test($('#rosterScroll').textContent.includes(srch.value),'global name search');
   srch.value='';srch.dispatchEvent(new Event('input',{bubbles:true}));
   const portable=exportRoster('PC'),originalCount=currentRanks('PC').n;
   await test(Object.keys(decodeRoster('PC',portable).parts).length===15,'portable 15 page backup');
   let badKey=false;
   try{decodeRoster('X1',portable)}catch{badKey=true}
   await test(badKey,'block cross-platform imports');
   let stale=false;
   try{installPart('PC',15,{...ladders.PC.parts[15],stamp:ladders.PC.parts[15].stamp-60000})}catch{stale=true}
   await test(stale&&exportRoster('PC')===portable,'do not regress page');
   const manual=decodeRoster('SWITCH','1,Test User,17000,+44\n750,Last,16000,0');
   await test(manual.parts[15].rows[0].name==='Last'&&manual.changed===2,'offline TSV or CSV import');
   await keepBoards('PC');
   const cache=JSON.parse((await api('ladderCache')).cache.PC);
   await test(cache[15].rows.length===ladders.PC.parts[15].rows.length,'file cache persisted');
   ladders.PC.parts={};ladders.PC.data=null;await restoreBoards();
   await test(currentRanks('PC').n===originalCount&&exportRoster('PC')===portable,'offline reload');
   boardPaint();
   await test($('#rosterScroll')&&$$('#rosterScroll tbody tr').length===50&&!boardMine('PC',22000),'leaderboard and no unrelated gap');
   await ladderAction('ladder-platform','SWITCH');await shot('switch');
   await test($('#boardPage').innerText.includes('Switch')&&!$('#rosterScroll')&&boardCurrent('SWITCH').combined>0,'Switch overview only');
   await ladderAction('ladder-platform','PC');await ladderAction('ladder-auto');
   await test(!ladderAutomatic&&!(await api('ladderAuto')),'disable public auto refresh');
   await ladderAction('ladder-auto');await test(ladderAutomatic,'enable public auto refresh');
   const first=ladders.PC.data.rows[0],n=first.name;
   first.name='<img src=x onerror=alert(1)>';boardPaint();
   await test(!$('#boardPage img')&&$('.boardPlayer').textContent===first.name,'escaped names');first.name=n;
   ladders.PC.error='暂不可用';boardPaint();await test($('#boardPage').textContent.includes('上次数据')&&$$('#rosterScroll tbody tr').length===50,'last good results identified');
   ladders.PC.error='';await api('resize',{w:900,h:650});await shot('ladderCompact');
   await test($('main').scrollWidth<=$('main').clientWidth,'compact leaderboard width');
   await api('resize',{w:1280,h:830});go(0);
  }
  let invalid=false;
  try{await api('ladder',{source:'PC',testData:'<html>missing data</html>'})}catch(e){invalid=true}
  await test(invalid,'reject invalid public source');
  await test((await api('ladderSite',{source:'SWITCH'})).endsWith('/SWITCH'),'Switch platform link');
  toastBox.classList.remove('on');await shot('home');
  await test($$('#nav button').length===8&&$$('#utility button').length===3&&$('#nav [aria-current=page]').dataset.v==='0','navigation groups and active page');
  {
   const orig=db.cfg;
   $('#btAll').click();
   await test(modal.open&&$$('.btGrid [data-act="go"]').length===13&&$$('.btGrid button').length===18,'all tools reachable, settings and feedback');
   await shot('toolbox');shut();await pause(30);
   pickPins();$('#btPin0').value='13';await submit('pinForm');
   await test(modal.open&&!db.cfg.pins,'reject duplicate shortcuts');
   $('#btPin0').value='6';await submit('pinForm');
   await test(!modal.open&&$('#view .btPinList button').dataset.v==='6'&&(await api('load')).cfg.pins[0]===6,'pinned shortcut persisted');
   const now=Date.now(),stamp=new Date(2026,11,13,0,8).getTime();
   const sample=[[-12,0],[-25,10],[71,21,true],[41,27],[91,87]].map(([rp,t,review],i)=>({id:'test'+i,at:stamp-t*60000,rp,review,mode:modes[0]}));
   const run=rankedRun(sample,stamp);
   await test(run.s.n===3&&run.s.rp===4&&run.streak===2&&run.block.length===4&&!run.ended&&rankedRun(sample,stamp+3600000).ended,'session crosses midnight, skips uncertain points and splits at 60 minutes');
   await test(rankedRun([{at:stamp,mode:modes[0],rp:null},...sample],stamp).streak===0,'missing RP breaks streak');
   await betaAction('beta-period','1');runReport();$('#btLoss').value='2';await submit('runForm');
   await test(!modal.open&&$('#view .btReport')&&db.cfg.lossLimit===2,'ranked empty state and reminder saved');
   await betaAction('beta-period','0');
   const tmp={rotation:{0:{season:currentSeason({}).id,order:[maps[0],maps[1]],start:now-55*60000,mins:60}},reminder:{playlist:0,lead:5,targets:[maps[1]]}};
   await test(alarmPlan(tmp,now).notify&&!alarmPlan(tmp,now-1).notify&&!alarmPlan(tmp,now+60000).notify,'reminder lead and expiry');
   tmp.reminder.targets=[maps[0]];
   await test(!alarmPlan(tmp,now).notify,'only selected maps trigger');
   tmp.reminder.lead=0;tmp.reminder.targets=[];
   await test(alarmPlan(tmp,now+300000).notify,'on rotation alert');
   tmp.reminder.lead=5;
   const size=seenAlarms.size;
   await save({cfg:{...orig,...tmp}},'');armAlarm();armAlarm();
   await test(mapAlarm&&seenAlarms.size===size+1,'single delivery across rerenders');
   reminderDialog();$('#btPlaylist').value=3;$('#btPlaylist').dispatchEvent(new Event('change'));
   await test($$('#alarmMaps input').length===mixMaps.length,'mixtape choices');
   $('#alarmMaps input').click();await submit('alarmForm');
   await test(!modal.open&&(await api('load')).cfg.reminder.targets[0]===mixMaps[0],'alarm persistence');
   await betaAction('beta-off');await test(!db.cfg.reminder&&!mapAlarm,'cancel timer and clear setting');
   let invalid=0;
   for(const value of [{pins:[1,1,1,1]},{pins:[0,2,3,4]},{lossLimit:-3},{reminder:{playlist:0,lead:5,targets:['x']}},{reminder:{playlist:5,lead:5,targets:[]}}])try{validCfg(value)}catch{invalid++}
   await test(invalid===5,'invalid beta configurations rejected');
   await save({cfg:orig},'');
   await feedbackDialog();await test(modal.open&&$('.btDiagnostic')&&!$('.btDiagnostic').textContent.includes('\\\\')&&!$('.btDiagnostic').textContent.includes('ExamplePlayer'),'privacy limited feedback fields');
   $('#btNote').value='test';$('#btInclude').checked=false;await betaAction('beta-copy');
   await test(toastBox.textContent.includes('已复制'),'feedback clipboard command (mock)');shut();
   go(11);$('#clipEngine').value='2';await betaAction('beta-light');
   await test(get('clipEngine')==='2'&&get('clipSeconds')==='8'&&get('clipQuality')==='0'&&clipOptions({...clipDefaults,engine:5}).engine===5,'AMD low overhead settings and explicit compatibility');
   go(3);await test(!uiClock,'no second timer on static views');
   go(0);backgroundMode(true);await test(!uiClock,'pause main clock in game');backgroundMode(false);await test(document.hidden||!!uiClock,'resume dashboard clock');
   toastBox.classList.remove('on');
  }

  for(const m of maps){
   const img=new Image();img.src=sceneMap(m);await img.decode();
   await test(img.naturalWidth===1280&&img.naturalHeight>=400,'embedded rotation scene '+m);
  }
  await test(!!$('#timer')&&!!$('#boardStrip')&&!!$('.homeDeck .seasonStrip')&&!!$('.today .firstFlight')&&!!$('.today [data-act="flight-panel"]')&&!!$('.today [data-act="new"]')&&parseFloat($('#elapsed').style.width)<=100,'home rotation, ranked and first-game actions');
  $('#rail').click();await test(document.body.classList.contains('folded')&&$('#rail').getAttribute('aria-expanded')==='false','collapse sidebar without losing page');
  $('#rail').click();manualRail=null;paintRail();
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true,cancelable:true}));
  await test(modal.open&&document.activeElement.id==='queryPage'&&$$('#quickList button').length>=15,'Ctrl K quick search');
  const qpage=$('#queryPage');qpage.value='圈';qpage.dispatchEvent(new Event('input',{bubbles:true}));await shot('jump');
  const key=k=>qpage.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
  key('ArrowDown');await test($('#quickList .picked')===$$('#quickList button')[1],'select quick action by keyboard');
  qpage.value='底分';qpage.dispatchEvent(new Event('input',{bubbles:true}));key('Enter');await test(tab===8&&!modal.open,'keyboard page jump');
  go(0);$('#findPage').click();$('#queryPage').value='???';$('#queryPage').dispatchEvent(new Event('input'));
  await test(!$('#quickList button'),'empty command search');shut();
  $('#findPage').click();$('#queryPage').value='algs';$('#queryPage').dispatchEvent(new Event('input'));
  $('#quickList button').click();await pause(160);
  await test(tab===10&&$$('.esTime').length===8&&$$('.esChoice').length===7,'open tournament page, channels, replays and slots');
  const page=await api('algsSchedule');
  if(page){
   const official=parseChamps(page);
   await test(official.length===10&&official.every(o=>champSeed.some(t=>o.name===t.name&&o.ts===t.ts))&&!!esState.sync,'10 EA matches identical to bundled snapshot');
  }else await test(esState.failed&&esState.slots.length===8,'built-in offline schedule');
  const matches=champGroups(champSeed);
  await test(!!$('#esStatus').textContent&&$('#esStatus').textContent.includes(page?'EA 赛程':'内置赛程'),'online / fallback data label');
  await test(matches.length===8&&matches[0].title.includes('C vs D')&&matches[7].title.includes('总决赛'),'same-time games and match point finals');
  esportsTick(matches[0].ts-1000);await test($('#esCount').textContent.includes('01')&&$$('.nextSlot').length===1,'time until opening');
  esportsTick(matches[0].ts);await test($('#esRound').textContent.includes('已到计划')&&!$('#esRound').textContent.includes('直播中'),'no invented live state');
  esportsTick(matches.at(-1).ts+5*3600000);await test(!$('.nextSlot')&&$('#esRound').textContent.includes('暂无'),'past final fallback');esportsTick();
  let partial=false;try{parseChamps('<html>offline</html>')}catch{partial=true}
  await test(partial,'refuse invalid schedule data');
  const links=await Promise.all([...Array(8).keys()].map(i=>esportsAction('es-watch',i)));
  await test(links[0].endsWith('/multiview')&&links[1].endsWith('/playapex')&&links[2].endsWith('/live')&&links[3].endsWith('/streams')&&links.slice(4,7).every(x=>x.startsWith('https://www.youtube.com/watch?v='))&&links[7].endsWith('champs-2027'),'8 fixed official links');
  await test((await esportsAction('es-watch',8))==='https://www.huya.com/657368','domestic direct watch channel');
  await test(await esportsAction('es-web',4)===links[4],'browser fallback links');
  let blocked=false;try{await api('broadcast',{index:9})}catch{blocked=true}
  await test(blocked,'refuse unlisted channel');
  toastBox.classList.remove('on');await shot('esports');
  await api('resize',{w:800,h:600});await pause(110);
  const fits=()=>$('main').scrollWidth<=$('main').clientWidth+1;
  await shot('esCompact');
  for(const i of [0,1,2,3,4,5,6,7,8,9,10,12,13,11]){go(i);await pause(26);await test(fits(),'800px page width '+i)}
  await shot('smallStudy');go(0);await shot('smallDashboard');
  await api('resize',{w:1536,h:900});await pause(140);go(0);
  await test(!document.body.classList.contains('folded')&&fits(),'automatic navigation expansion');
  await shot('bigDashboard');
  await api('resize',{w:1280,h:830});await pause(150);go(0);
  await action('ring-open',2);await test(tab===9&&ring.mode===1&&ring.map===2,'map button opens real atlas');go(0);
  $('.practiceTile').click();await test(tab===9&&ring.mode===0&&ring.map===2,'practice tile restores exercise mode');ringCleanup();go(0);
  await api('resize',{w:880,h:620});await pause(85);$('#rail').click();
  await test(!document.body.classList.contains('folded')&&fits(),'expanded small sidebar');$('#rail').click();manualRail=null;
  await api('resize',{w:1280,h:830});await pause(90);go(0);
  await test($('.seasonStrip')&&$('[data-deadline="end"]')&&seasonLeft(90061000,0)==='1 天 01:01:01'&&seasonLeft(1,0)==='00:00:01'&&seasonLeft(0,0)==='已到期','season timer and boundaries');
  updateSeason(seasonDefaults.split);await test(!$('.seasonStrip [data-deadline="split"]')&&$('.seasonStrip').textContent.includes('排位赛段 2'),'split rollover');
  updateSeason(seasonDefaults.end);await test($('.seasonStrip').textContent.includes('请核对游戏内排期'),'no negative countdown');updateSeason();
  await action('season');await shot('season');
  $('#seasonEnd').value=datetime(seasonDefaults.split);await submit('seasonForm');await test(modal.open&&!db.cfg.s31,'reject reversed season dates');
  $('#seasonEnd').value=datetime(seasonDefaults.end+3600000);await submit('seasonForm');
  await test(!modal.open&&(await api('load')).cfg.s31.end===seasonDefaults.end+3600000&&$('.seasonStrip').textContent.includes('自定'),'custom season end persisted');
  go(8);await test($('.seasonStrip').textContent.includes(seasonDate(seasonDefaults.end+3600000)),'same season time on ladder');
  await action('season');await action('season-reset');await submit('seasonForm');await test(!(await api('load')).cfg.s31,'restore default season time');go(0);
  {
   go(9);const before=db.rows.length;
   const loaded=async()=>{
    for(let i=0;i<120&&!atlasLoaded?.ok;i++)await pause(35);
    return atlasLoaded?.image.naturalWidth===4096&&atlasLoaded.image.naturalHeight===4096&&atlasLoaded.map===ring.map;
   };
   await test(await loaded(),'embedded 4096px map loaded');
   await ringAction('ring-mode','1');
   for(const m of [0,1,2,3,4,5]){
    await ringAction('ring-open',m);
    await test(await loaded()&&atlasData[m].places.every(([x,y])=>ringInside([x,y]))&&atlasData[m].consoles.length>=15,'offline atlas '+maps[m]);
    if(m===0)await ringAction('ring-layer','consoles');
    toastBox.classList.remove('on');await shot('atlas'+m);
   }
   await ringAction('ring-layer','consoles');
   await ringAction('ring-wide');await test(!!$('.wideAtlas'),'large atlas');await shot('large');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));await test(!$('.wideAtlas'),'large atlas escape');
   await ringAction('ring-mag',1);await test(ring.proj[2]>492/16384,'zoom and projection');await ringAction('ring-mag',0);
   await ringAction('ring-mode','0');await test(await loaded(),'atlas back to ranked practice');

   const template=ringData.findIndex((o,i)=>o[0]===0&&ringLook(0,0,o[2],i).length===12&&ringDist(o[2],o[3])>1500);
   ring.game=template;ringPage();
   await test(new Set(ringData.slice(0,449).map(o=>JSON.stringify(o.slice(2)))).size===449&&ringData.slice(0,449).every(([m,id,...a])=>a.length===4&&a.every((v,j)=>ringInside(v)&&v[2]>0&&(!j||ringDist(a[j-1],v)+v[2]<=a[j-1][2]+5))),'449 unique bounded ALGS trajectories');
   await test(ring.similar.length===12&&!ring.similar.some(o=>o.i===template)&&ring.guide.hits===ringCover(ring.guide.p,ring.similar),'hint omits current game and reports actual coverage');
   await test($('[data-act="ring-submit"]').disabled,'no blind submission');
   ringChoose([0,0]);await test(!ring.pick,'reject point outside');toastBox.classList.remove('on');
   const canvas=$('#rnCanvas'),rect=canvas.getBoundingClientRect();
   canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.x+rect.width*.48,clientY:rect.y+rect.height*.42}));
   await test(ring.pick&&ringInside(ring.pick),'scaled canvas pointer selection');
   await ringAction('ring-help');await test(!!document.querySelector('.rnKey .best'),'hint legend tracks toggle');
   const answer=ringData[template][3];
   ringChoose([answer[0]+Math.round(answer[2]*.16),answer[1]+Math.round(answer[2]*.24)]);
   if(ringDist(ring.pick,answer)>answer[2])ringChoose(answer.slice(0,2));
   toastBox.classList.remove('on');await shot('lesson');await ringAction('ring-submit');await ringAction('ring-submit');
   await test(ring.answer&&ringScore(ring.answer).hit&&db.cfg.ringLog.length===1&&db.cfg.ringLog[0].hint&&db.rows.length===before,'one submission, training isolated from matches');
   await shot('reveal');
   await ringAction('ring-next');await test(ring.game===template&&ring.step===1&&!ring.answer&&!ring.show,'second stage continuity');
   const center=ringCurrent(),next=ringData[template][4];
   ringChoose([center[0]+Math.round(center[2]*(center[0]<next[0]?-.92:.92)),center[1]]);
   await ringAction('ring-submit');await test(!ringScore(ring.answer).hit&&db.cfg.ringLog.length===2,'missed ring feedback');
   await ringAction('ring-next');await test(ring.step===2,'third stage');ringChoose(ringCurrent().slice(0,2));await ringAction('ring-submit');
   await ringAction('ring-next');await test(ring.game!==template&&ring.step===0,'fresh match after third reveal');
   await ringAction('ring-log');await ringAction('ring-replay','2');await test(ring.answer&&ring.game===template&&db.cfg.ringLog.length===3,'replay without score inflation');
   await test(unpack(JSON.stringify({type:'droplog-apex-v1',...(await api('load'))}),[]).cfg.ringLog.length===3,'practice history in SQLite and JSON');
   await ringAction('ring-mode','1');ringChoose([8120,8070]);
   await ringAction('ring-radius');ringChoose([12980,8070]);await test(ringCurrent()[2]===4860&&ring.guide&&ring.similar.length===12,'manual current circle and historical suggestion');
   await shot('reference');
   const poolSizes=[245,231,321,156,42,0];
   await test(poolSizes.every((n,m)=>ringPool(m).length===n)&&ringData.length===995,'five training maps and three video sets');
   await test(ringData.slice(449).every(([m,id,...a])=>a.length===5&&id.startsWith('BV')&&a.every((p,j)=>p?ringInside(p)&&p[2]>0&&(!j||!a[j-1]||ringDist(p,a[j-1])+p[2]<=a[j-1][2]+33):id==='BV1XbBpBLE9U@1170'&&j===1)),'video trajectories bounded to measured pixel tolerance');
   const partial=ringData.findIndex(r=>r[1]==='BV1XbBpBLE9U@1170');
   await test(!hasStep(partial,0)&&!hasStep(partial,1)&&hasStep(partial,2)&&hasStep(partial,3)&&ringMaps.reduce((n,m)=>n+[0,1,2,3].reduce((v,s)=>v+ringPool(m,s).length,0),0)===3529,'no fabricated missing stage, 3529 exercises');
   let refused=false;
   try{ringConfig({ringLog:[{game:partial,step:0,x:0,y:0,hint:false,at:Date.now()}]},{});}catch(e){refused=true}
   await test(refused,'reject missing answers on backup import');
   await ringAction('ring-mode','0');
   const mapChange=m=>{$('#rnMap').value=String(m);$('#rnMap').dispatchEvent(new Event('change'))};
   const order=k=>{$('#rnOrder').value=String(k);$('#rnOrder').dispatchEvent(new Event('change'))};
   for(const [m,n] of [[1,182],[2,321],[4,42]]){
    mapChange(m);order(1);await test(await loaded()&&isVideo(ring.game)&&$('#rnClip').options.length===n&&ring.game===ringPool(m,0,1)[0],'video order and eligible clips '+m);
    if(m===2){toastBox.classList.remove('on');await shot('videoTrain')}
    const game=ring.game;
    for(let s=0;s<4;s++){
     await ringAction('ring-step',String(s));
     await test(ring.game===game&&ring.step===s&&ring.similar.every(o=>o.i!==game&&hasStep(o.i,s)),'video continuity '+m+' step '+s);
    }
    ringChoose(ringData[game][6].slice(0,2));await ringAction('ring-submit');
    await test(ringScore(ring.answer).hit&&db.cfg.ringLog[0].step===3&&hasStep(db.cfg.ringLog[0].game,3),'fifth ring score '+m);
    if(m===2)await shot('videoAnswer');
    await ringAction('ring-next');await test(ring.game===ringPool(m,3,1)[1],'ordered next clip '+m);
    await ringAction('ring-step','0');
   }
   mapChange(1);order(3);await test(!isVideo(ring.game),'ALGS filter');
   await ringAction('ring-step',3);await test(isVideo(ring.game),'4 to 5 only eligible videos');
   $('#rnClip').value=String(partial);$('#rnClip').dispatchEvent(new Event('change'));await ringAction('ring-step',2);
   await test(ring.game===partial&&ringCurrent()[2]>0,'partial clip direct jump and no previous circle');
   await ringAction('ring-step',1);await test(ring.game!==partial&&hasStep(ring.game,1),'missing stage skipped');
   await test(unpack(JSON.stringify({type:'droplog-apex-v1',...(await api('load'))}),[]).cfg.ringLog[0].step===3,'fifth stage history round trip');
   const refs=await visionLoad(),makeBlob=c=>new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.9));
   let screenshot;
   for(const m of [0,1,2,3,4,5]){
    const img=new Image();img.crossOrigin='anonymous';img.src=thumbMap(maps[m]);await img.decode();
    const stage=[0,1,0,2,3,0][m],p=ringData[ringPool(m,stage)[0]]?.[stage+2]||[8670,9340,4800];
    const frame=document.createElement('canvas');frame.width=1600;frame.height=900;
    const g=frame.getContext('2d'),s=840,x=360,y=30;
    g.fillStyle='#1e2c37';g.fillRect(0,0,1600,900);g.drawImage(img,x,y,s,s);
    g.fillStyle='rgba(168,52,22,.20)';g.fillRect(x,y,s,s);
    g.fillStyle='#fff';g.font='bold 14px sans-serif';
    for(const [a,b,cn] of atlasData[m].places)g.fillText(cn,x+s*a/ringSize-22,y+s*b/ringSize);
    const loc=visionLocate(frame,refs);
    await test(loc?.map===m&&Math.abs(loc.x-x)<5&&Math.abs(loc.size-s)<5&&!visionScan(frame,loc).choices.length,'map with labels but no ring '+m);
    g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(x+p[0]*s/ringSize,y+p[1]*s/ringSize,p[2]*s/ringSize,0,Math.PI*2);g.stroke();
    const file=await makeBlob(frame),time=performance.now();
    await loadRingImage(file,true);
    await print('screenshot '+m+' '+Math.round(performance.now()-time)+'ms');
    await test(ring.mode===1&&ring.map===m&&ring.custom&&ring.step===stage&&ringDist(p,ring.custom)<76&&Math.abs(ring.custom[2]-p[2])<50&&ring.readout.choices.length===1,'single ring detection and stage '+m);
    await test(!!ring.forecast===(ring.similar.length>=3)&&(!ring.forecast||ringDist(ring.forecast,ring.custom)+ring.forecast[2]<=ring.custom[2]+.001),'bounded forecast and low sample suppression '+m);
    if(m===2){
     screenshot=file;toastBox.classList.remove('on');await shot('autoRing');
     await ringAction('ring-review');await test(modal.open&&modal.innerText.includes('170 次')&&modal.innerText.includes('321 / 321'),'historical estimates and center baseline');
     await shot('backtest');shut();
    }
   }
   await test(!ring.forecast&&!ring.guide&&view.innerText.includes('没有历史样本'),'no prediction for unsupported map');
   const clip=new DataTransfer();clip.items.add(new File([screenshot],'ring.jpg',{type:'image/jpeg'}));
   document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clip,cancelable:true,bubbles:true}));
   for(let k=0;k<100&&ring.map!==2;k++)await pause(35);
   await test(ring.map===2&&ring.custom&&!!ring.forecast&&!modal.open,'paste recognized as map only on training screen');
   await ringAction('ring-step','1');
   await test(!ring.custom&&!ring.forecast,'do not retain stale forecast on unrecognized stage');
   await ringAction('ring-step','0');await test(!!ring.custom&&!!ring.forecast,'restore detected stage');
   await ringAction('ring-mode','0');await test(!ring.photo&&!ring.readout,'no screenshot left behind on practice map');
   mapChange(4);await ringAction('ring-mode','1');
   mapChange(5);ringChoose([7900,8100]);
   await test(!ring.guide&&!ring.similar.length&&view.innerText.includes('没有历史样本'),'no invented data on unsupported map');
   const fg=document.createElement('canvas');fg.width=600;fg.height=400;
   const ctx=fg.getContext('2d');ctx.fillStyle='#16af72';ctx.fillRect(100,0,400,400);
   const blob=await new Promise(resolve=>fg.toBlob(resolve));await loadRingImage(blob,true);await test(modal.open&&ring.crop?.auto&&!ring.forecast,'unknown image offers manual calibration');
   const crop=$('#rnCrop'),area=crop.getBoundingClientRect();
   for(const [i,j] of [[.17,.005],[.83,.995]])crop.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:area.x+area.width*i,clientY:area.y+area.height*j}));
   await ringAction('ring-use');await test(ring.photo?.width===1600&&!modal.open&&!ring.crop&&!JSON.stringify(db.cfg).includes('data:image'),'local image calibration only in memory');
   await ringAction('ring-mode','0');await test(!ring.photo&&ring.map===0,'clear image on map change');
   await api('resize',{w:880,h:620});await shot('lessonSmall');await test($('main').scrollWidth<=$('main').clientWidth,'compact lesson');
   await api('resize',{w:1280,h:830});await ringAction('ring-mode','2');toastBox.classList.remove('on');await shot('planner');
   await test(rotationBudget([100,420,17,25]).leave===3&&rotationBudget([30,420,17,25]).leave===-67&&rotationBudget([1,NaN,10,20])===null,'timing budget and invalid input');
   await ringAction('ring-plan');await test(!!ring.timer,'live timer starts');go(0);await test(!ring.timer,'timer clears on leave');
   await save({cfg:{}},'');ringCleanup();
  }
  await test(names.length===28&&maps.length===6,'roster');
  await test(slot({},0,Date.parse('2026-12-12T10:29:59Z')).map==='电力区域'&&slot({},0,Date.parse('2026-12-12T10:30Z')).map==='残月','rank rollover');
  await test(slot({},1,Date.parse('2026-12-12T09:00Z')).map==='残月'&&slot({},1,Date.parse('2026-12-12T08:59:59Z')).map==='电力区域','pub rollover');
  await test(slot({},1,expires).stale,'expiry');
  const ll=items=>items.map((text,i)=>({text,x:10,y:i*40,h:32,right:320}));
  const team=parseLines(ll(['小队排名 #4','4/2/6','伤害 1700','1/0/2','伤害 438']));
  await test(team.multi&&team.data.kills==null&&team.data.damage==null&&team.data.place===4,'multi column guard');
  const info=parseLines(ll(['Squad placed # 8','Kills / Assists / Knocks','2 / 1 / 3','Damage Dealt','543','- 36 RP'])).data;
  await test(info.place===8&&info.kills===2&&info.assists===1&&info.damage===543&&info.rp===-36,'English and negative RP');
  const missing=summary([{rp:50,mode:'排位',place:3},{mode:'匹配',kills:0,damage:500},{mode:'匹配',kills:2,damage:0}]);
  await test(missing.damage===250&&missing.avg===50&&missing.rate===100&&missing.kills===1,'null and zero denominators');
  {
   const now=Date.now();
   await test(modes.length===5&&mixMaps.length===9&&modeMaps(3).includes('气压计 · 控制'),'five playlists with nine mixed-mode combinations');
   const fixtureTime=Date.parse('2026-12-14T10:00Z');
   if(await api('calendar',{index:8})){
    // The archived HTML covers a fixed week. Replay the CHECK-only snapshot
    // at a date it actually covers, then verify it expires and restore the clock.
    const readNow=Date.now,before={...calendar},cache=await api('calendarCache');
    try{
     Date.now=()=>fixtureTime;
     calendar.slots=[];calendar.season=null;calendar.attempt=0;
     await calendarRefresh(true);
     const bundle=await api('calendarCache');
     await test(calendar.slots.length===5&&modes.every((_,i)=>calendar.slots[i]?.rows.length>1&&calendar.slots[i].rows.every(r=>modeMaps(i).includes(r.map)))&&calendar.season.id===31,'real public tables for all five modes');
     await test(calendar.slots[3].rows.length===96&&calendar.slots[4].via==='sky','full mixtape table and independent bot royale source');
     calendar.slots=[];calendar.season=null;restoreCalendar(bundle,fixtureTime);
     await test(modes.every((m,i)=>slot({},i,fixtureTime).online)&&calendar.season.end===seasonDefaults.end,'reload season and schedule cache');
     const expired=Math.max(...calendar.slots.map(s=>s.rows.at(-1).end))+1000;
     calendar.slots=[];restoreCalendar(bundle,expired);
     await test(!calendar.slots.some(Boolean)&&modes.every((_,i)=>!slot({},i,expired).online),'retired cache no longer counts as live');
    }finally{
     Date.now=readNow;Object.assign(calendar,before);
     await api('calendarCache',{value:cache||calendarSnapshot()});
    }
   }else await test(!slot({},2,fixtureTime).stale&&!slot({},3,fixtureTime).stale&&!slot({},4,fixtureTime).stale,'built-in wildcard, mixtape and bot maps without network');
   let rejected=false;
   try{parseTable('<html>not a valid table</html>',0,31,now)}catch{rejected=true}
   await test(rejected,'invalid map response rejected');
   await test(slot({},2,Date.parse('2026-12-12T18:00Z')).map==='残月'&&slot({},3,Date.parse('2026-12-12T18:00Z')).map==='雷霆擂台 · 团队死斗'&&slot({},4,Date.parse('2026-12-12T18:00Z')).map==='电力区域','independent rotation boundaries');
   const old=calendar.season;
   const prev={id:31,part:2,end:now-10,stamp:now-60000};
   const detected=parseSeason('Current split (Season 32 Split 1)','',prev,now);
   calendar.season=detected;
   await test(currentSeason({s31:seasonDefaults}).id===32&&!currentSeason({}).end&&!seasonStrip().includes('S31'),'new season discards stale S31 deadlines');
   const legacy={rotation:{0:{order:[maps[1]],start:now-900000,mins:60}}};
   await test(slot(legacy,0).stale&&crossesReset(legacy,now-2000,now+1000),'do not extrapolate old maps or RP across a rollover');
   await test(mergeSeason(prev,{id:32,part:1,start:now-1000,split:now+60000,end:now+120000},prev).id===32,'new dated season supersedes stale source');
   let back=false;try{parseSeason('Current split (Season 31 Split 2)','',detected,now)}catch{back=true}
   await test(back,'do not roll back to an older season');
   await test(!isCurrentBoard({split:'S31 · 赛段 2'})&&isCurrentBoard({split:'S32 · 赛段 1'}),'filter prior season ranking snapshots');
   calendar.season=old;
   for(const artwork of [mixMaps[1],mixMaps[3],mixMaps[0],mixMaps[4],mixMaps[5]]){
    const img=new Image();img.src=mapArt(artwork).art;await img.decode();await test(img.naturalWidth>=640,'offline arena '+artwork);
   }
   go(1);toastBox.classList.remove('on');
   await test($$('.modeCard').length===5&&$('.winterCard'),'five current maps and seasonal event');
   await action('mode','2');await shot('wildcard');
   record();await test(get('playMode')==='外卡'&&$('#rp').disabled&&maps.includes(get('playMap')),'wildcard record linked to displayed map');
   $('#playMode').value=modes[3];$('#playMode').dispatchEvent(new Event('change',{bubbles:true}));
   await test(mixMaps.includes(get('playMap'))&&$('#rp').disabled,'mixtape form uses arena map list');
   $('#legend').value=names[0];$('#kills').value='3';
   const row=readForm();shut();
   await test(row.mode===modes[3]&&row.rp===null&&unpack(JSON.stringify({type:'droplog-apex-v1',rows:[row],cfg:{}}),[]).add.length===1,'mixed-mode record and backup');
   await action('mode','3');await shot('mixtape');
   await api('resize',{w:800,h:605});await pause(90);await shot('mapsSmall');
   await test($('main').scrollWidth<=$('main').clientWidth+1,'compact mode picker');
   await api('resize',{w:1280,h:830});await pause(90);
   await action('mode','4');await shot('bots');
   seasonDialog();await action('next-season');
   await test(get('seasonId')==='32'&&!get('seasonEnd')&&!get('splitEnd'),'manual switch clears old deadlines');
   $('#seasonEnd').value=datetime(Date.now()+110*86400000);await submit('seasonForm');
   await test((await api('load')).cfg.season.id===32&&slot(db.cfg,4).stale&&!$('.winterCard'),'manual season survives SQLite save and suppresses old events');
   calibration();$('#m0').value=maps[4];await submit('calForm');
   await test(slot(db.cfg,4).custom&&slot(db.cfg,4).map===maps[4]&&db.cfg.rotation[4].season===32,'manual new-season map');
   await action('restoreCal');seasonDialog();await action('season-reset');await submit('seasonForm');
   await test(currentSeason(db.cfg).id===31&&!db.cfg.season,'return to automatically detected season');
   toastBox.classList.remove('on');
  }
  go(1);await action('mode','0');await shot('rotation');await action('mode','1');await shot('pub');
  calibration();$('#m0').value=maps[0];$('#m1').value=maps[1];$('#m2').value=maps[2];$('#anchor').value=datetime(Date.now()-70000);await submit('calForm');
  await test(db.cfg.rotation?.[1]?.order.length===3&&slot(db.cfg,1).map===maps[0],'calibrate');
  await action('restoreCal');await action('mode','0');
  await test(!db.cfg.rotation[1],'restore schedule');
  go(4);await action('star',names[8]);await shot('legends');await test(shortlist().length===28&&db.cfg.fav[0]===names[8],'legend cards');
  go(0);record();await shot('form');await submit('recordForm');await test(modal.open&&!db.rows.length,'reject blank');
  toastBox.classList.remove('on');
  const canvas=document.createElement('canvas');canvas.width=840;canvas.height=465;
  const g=canvas.getContext('2d');g.fillStyle='#202530';g.fillRect(0,0,840,465);g.font='44px Microsoft YaHei';g.fillStyle='#fff';
  ['小队排名   #3','击杀 / 助攻 / 击倒','5 / 2 / 6','造成伤害   1234','+75 RP'].forEach((s,i)=>g.fillText(s,48,70+i*78));
  await loadImage(await new Promise(ok=>canvas.toBlob(ok)));
  await print($('#readout').textContent);await shot('ocr');
  const d=readForm();await print(JSON.stringify(d));
  await test(d.place===3&&d.kills===5&&d.assists===2&&d.damage===1234&&d.rp===75,'OCR fill');
  $('#note').value='中文 <svg> "x"';await submit('recordForm');
  await test(!modal.open&&db.rows.length===1,'save');
  const id=db.rows[0].id;
  const db2=await api('load');await test(db2.rows[0].note==='中文 <svg> "x"'&&db2.rows[0].rp===75,'read saved values');
  await test(csv([{...db.rows[0],note:'=123'}]).includes("'=123"),'CSV escape');
  await test(unpack(JSON.stringify({type:'droplog-apex-v1',rows:db.rows,cfg:db.cfg}),db.rows).add.length===0,'import deduplication');
  record(id);$('#rp').value='-36';$('#damage').value='';await submit('recordForm');
  await test(db.rows.length===1&&db.rows[0].rp===-36&&db.rows[0].damage===null,'edit and null');
  editPlan();$('#base').value=8520;$('#goal').value=12000;await submit('planForm');
  await test(progress(db.rows,db.cfg.plan).now===8484,'rank plan');
  record(id);const del=$('[data-act="remove"]');del.click();del.click();await pause(250);
  await test((await api('load')).rows.length===0,'remove');
  importFile(JSON.stringify({type:'droplog-apex-v1',rows:db2.rows,cfg:db2.cfg}));$('#takeCfg').checked=true;await submit('mergeForm');await test(db.rows.length===1&&db.rows[0].rp===75,'import and apply');
  toastBox.classList.remove('on');demo();await shot('demo');go(2);await shot('history');go(3);await shot('analysis');go(5);await shot('settings');demo();
  await test(db.rows.length===1&&(await api('load')).rows.length===1,'demo isolation');
  go(6);toastBox.classList.remove('on');await shot('player');
  const u=normalizePlayer('PC','name','https://apexlegendsstatus.com/profile/uid/PS4/1234567890123456789');
  await test(u.platform==='PS4'&&u.kind==='uid'&&u.player==='1234567890123456789','UID precision and profile URL');
  await test((await api('playerSite',{...u,recent:false}))==='https://apexlegendsstatus.com/profile/uid/PS4/1234567890123456789','public rank link');
  const x=normalizePlayer('PC','name','https://apex.tracker.gg/apex/profile/xbl/Apex%20Player/overview');
  await test((await api('playerSite',{...x,recent:true}))==='https://apex.tracker.gg/apex/profile/xbl/Apex%20Player/matches','match link and space encoding');
  let rejected=0;
  for(const p of ['https://example.org/profile','../user','test@example.com','...','?pw=password','bp_example_dummy_test']){
   try{await api('playerSite',{kind:'name',platform:'PC',player:p,recent:false})}catch(e){rejected++}
  }
  await test(rejected===6,'invalid player strings rejected at host');
  $('#playerName').value='ExamplePlayer';
  await playerAction('id-add');const active=users.active;
  await test(active!==0&&db.rows.length===0,'new player isolated');
  snapshot();$('#rankText').value='BR Rank Diamond IV 12,345 RP';$('#rankText').dispatchEvent(new Event('input'));
  await test(get('overall')==='12345'&&get('tier')==='Diamond IV','rank paste');
  await submit('snapshotForm');await test(db.cfg.ranks[0].rp===12345,'local snapshot');
  await activate('register',{kind:'name',player:'exampleplayer',platform:'PC'});
  await test(active===users.active,'case-insensitive profile');
  const q={kind:'uid',platform:'PC',player:'1234567890'};
  const fixtures={search:[{uid:q.player,platform:'PC',username:'ExamplePlayer',rankScore:18500}],rank:{uid:q.player,username:'ExamplePlayer',platform:'PC',rankScore:18500,rankTier:'Master',lastUpdated:'2026-03-17T12:00:00Z',isBanned:false},games:[{rpChange:120,finalRp:18620,legend:'Wraith',matchTime:'2026-03-17T11:20:00Z',estimatedKills:{mostLikelyKills:4}}]};
  const send=(op)=>api('queryPlayer',{op,fixture:JSON.stringify(fixtures[op])});
  await test(!('isBanned' in (await send('rank')))&&!('estimatedKills' in (await send('games'))[0]),'only requested fields retained');
  $('#advanced').open=true;await getOnline({player:'ExamplePlayer',platform:'PC',kind:'name'},'dummy',send);
  $('#remote button').click();await pause(200);
  await test($('#remote').textContent.includes('大师')&&$('#games').textContent.includes('恶灵')&&$('#games').textContent.includes('+120'),'search, rank and match response');
  await getOnline(q,'dummy',async(op)=>{if(op==='games')throw new Error('未公开');return fixtures.rank});
  await test($('#remote').textContent.includes('大师')&&$('#games').textContent.includes('未公开'),'partial result');
  {
   const expected=[[1,0],[2,1],[20,19],[21,19],[22,20],[100,59],[300,159],[304,159],[305,160],[500,199],[501,199],[502,200],[600,209],[602,210],[700,222],[800,239],[900,264],[1000,314],[1500,429],[2000,544]];
   await test(expected.every(([n,p])=>levelPacks(n)===p)&&Array.from({length:1999},(_,i)=>levelPacks(i+2)-levelPacks(i+1)).every(n=>n===0||n===1),'pack rewards over all 2000 levels and prestige boundaries');
   const calc=options=>packTotals(validPacks({...packDefaults(),...options}));
   const s=calc({level:500,pass:100,bought:100,other:50,stock:19,pausedOpens:10,excluded:18,history:1,base:120});
   await test(s.eligible===420&&s.opened===448&&s.round===300&&s.remaining===200,'eligible packs, previous drop, unopened inventory and excluded types');
   const trial=n=>calc({manual:true,direct:n});
   await test(trial(0).remaining===500&&trial(499).remaining===1&&trial(500).remaining===null&&trial(501).round===501&&trial(501).remaining===null,'no rollover without a recorded shard drop');
   await test(calc({history:2,level:500}).remaining===null&&calc({paused:true,level:500}).remaining===null,'no prediction for unknown or ineligible history');
   const bad=[{other:-1},{stock:2},{bought:1.5},{level:0},{level:2001},{history:5},{history:1,base:5},{stock:'33'},{paused:'true'},{direct:NaN}];
   await test(bad.every(options=>{try{calc(options);return false}catch{return true}})&&!validCfg({}).packs,'reject corrupt pack inputs, load older backups');
   palette();$('#queryPage').value='传家宝';$('#queryPage').dispatchEvent(new Event('input'));$('#quickList button').click();
   const fill=(key,v)=>{const t=$('#pk_'+key);t.value=String(v);t.dispatchEvent(new Event('input',{bubbles:true}))};
   const numAt=key=>$('#pk'+key).textContent;
   await test(tab===12&&numAt('Left')==='500'&&fits(),'pack page by Ctrl K search');
   fill('level','');await test($('[data-act="pack-save"]').disabled&&numAt('Left')==='—','invalid level cannot save');
   fill('level',888);$('#pkStage').value='2';$('#pkStage').dispatchEvent(new Event('input',{bubbles:true}));
   await test($('#pk_level').value==='388'&&numAt('Earned')==='261 包','convert prestige tier and cumulative level');
   for(const key of ['pass','bought','other','stock','excluded'])fill(key,packExample()[key]);
   await packAction('pack-history','1');await packAction('pack-infer');fill('since',312);await packAction('pack-inferred');
   await test(numAt('Eligible')==='406'&&numAt('Round')==='312'&&$('#pk_base').value==='94'&&numAt('Left')==='188'&&numAt('Opened')==='424','live preview and back-calculated drop');
   go(0);go(12);await test(numAt('Round')==='312'&&!db.cfg.packs,'retain unsaved pack draft on navigation');
   await packAction('pack-save');toastBox.classList.remove('on');
   const disk=(await api('load')).cfg;
   const backup=unpack(JSON.stringify({type:'droplog-apex-v1',rows:[],cfg:disk}),[]);
   await test(disk.packs.level===888&&backup.cfg.packs.base===94&&JSON.stringify(backup.cfg.packs)===JSON.stringify(packExample()),'pack ledger SQLite save and JSON round trip');
   await shot('packs');
   await packAction('pack-open','1');await test(numAt('Stock')==='6'&&numAt('Round')==='313'&&numAt('Opened')==='425','use inventory without counting twice');
   $('#pkPaused').click();await packAction('pack-open','1');await packAction('pack-extra','1');
   await test(numAt('Stock')==='5'&&numAt('Eligible')==='407'&&numAt('Opened')==='427'&&numAt('Left')==='—','no progress from ineligible opens');
   await packAction('pack-revert');await packAction('pack-mode',1);fill('direct',500);fill('stock',18);
   await packAction('pack-open','10');await test(numAt('Stock')==='8'&&numAt('Eligible')==='510'&&numAt('Round')==='416','direct count excludes stock and allows batch opens');
   await packAction('pack-drop');await test(modal.open&&numAt('Round')==='416','require confirmation before resetting');await packAction('pack-confirm');
   await test(numAt('Round')==='0'&&numAt('Left')==='500'&&numAt('Eligible')==='510','reset current round, keep lifetime count');
   await packAction('pack-history',2);await test(numAt('Round')==='—'&&numAt('Left')==='—'&&numAt('Eligible')==='510','preserve known total with unknown last drop');
   await packAction('pack-revert');await api('resize',{w:800,h:600});await pause(130);
   await test(fits()&&numAt('Round')==='312','compact pack calculator layout');await shot('packsSmall');
   await api('resize',{w:1280,h:830});await pause(130);go(6);
  }

  await activate('switch',{slot:0});await test(db.rows.length===1&&!db.cfg.ranks&&!db.cfg.packs,'default profile preserved');
  await activate('switch',{slot:active});await test(db.cfg.ranks?.[0].rp===12345&&db.cfg.packs?.base===94,'per-player database reloaded');
  await save({cfg:{}},'');await activate('switch',{slot:0});go(0);toastBox.classList.remove('on');
  await activate('switch',{slot:active});go(7);toastBox.classList.remove('on');await shot('auto');
  for(const row of [...db.rows])await save({del:row.id},'');
  await save({cfg:{}},'');
  await selfCheck();await test(modal.innerText.includes('识别通过'),'built-in local diagnostic');shut();
  const linked=JSON.stringify({global:{uid:'1234567890',name:'ExamplePlayer',platform:'PC',rank:{rankName:'Gold',rankDiv:2,rankScore:7123}}});
  const wrong=linked.replace('ExamplePlayer','WrongName');
  await syncRank('als','mock_token_123456',wrong);
  await test(!rankService&&!db.cfg.ranks,'reject mismatched ID');
  await syncRank('als','mock_token_123456',linked);
  await test(rankService==='als'&&db.cfg.ranks?.[0]?.rp===7123&&db.cfg.ranks[0].tier==='黄金 II','link valid rank with encrypted key');
  await test(boardMine('PC',8100).diff===-977&&!boardMine('PS4',8100),'only same platform gets personal gap');
  await syncRank(null,null,linked);
  feed.active=true;feed.totals=true;
  await pollFeed(feed,{fixture:linked.replace('7123','7183')});
  await test(db.cfg.ranks[0].rp===7183&&db.rows.length===0&&intervalGaps()[0]?.left===60,'ID total only, no invented game');
  stopFeed();await save({cfg:{...db.cfg,ranks:db.cfg.ranks.slice(1)}},'');
  await test(db.cfg.ranks.length===1&&!JSON.stringify(await api('load')).includes('mock_token'),'key decrypt, duplicate suppression, key omitted');
  await api('forgetRank',{slot:active});rankService='';
  await test(screenPoints(ll(['+75 RP','-52 RP','12,700 XP']))===null&&screenPoints(ll(['12,035 / 13,000 RP']))===12035,'exclude RP delta from total');
  const stamp=Date.now();
  await rememberScreenPoints(watch,ll(['当前 RP 12,345']),stamp);await rememberScreenPoints(watch,ll(['当前 RP 12,345']),stamp+1800);
  await test(db.cfg.ranks?.[0]?.rp===12345&&db.cfg.ranks[0].source==='screen','offline current RP snapshot');
  const me={nickname:'MyName',position:'auto',mode:'排位',legend:'恶灵'};
  const sq={width:1400,lines:[{text:'小队排名 #4',x:600,right:800,y:20,h:40}]};
  for(const [name,x,k,dmg] of [['Ally1',150,2,201],['MyName',660,6,1218],['Ally2',1060,9,1590]]){
   [name,'击杀/助攻/击倒',k+'/2/9','造成伤害 '+dmg].forEach((text,i)=>sq.lines.push({x,right:x+180,y:130+60*i,h:42,text}));
  }
  await test(evaluateFrame(sq,me)?.kills===6&&evaluateFrame(sq,me).damage===1218&&evaluateFrame(sq,{...me,nickname:'Nobody'})?.type==='uncertain','multi-person exact nickname or skip');
  await test(evaluateFrame({width:800,lines:ll(['击杀 9','伤害 1000','排名 3'])},me)===null,'reject unrelated screen');
  await test(evaluateFrame({width:800,lines:ll(['排名得分','+23 RP'])},me)?.type==='rp','separate RP screen');
  await test(kdFor([{kills:6,deaths:2},{kills:12,deaths:null},{kills:1,deaths:0}]).value===3.5&&kdFor([{kills:3,deaths:0}]).value===null,'KD explicit pairs only');
  await test($('#fastScan').checked&&!validCfg({capture:me}).capture.economy,'previous preferences default to fast');
  const draft={lastSignature:'',pending:null},sample=evaluateFrame(sq,me);
  await test(!stableEvent(draft,sample,1100)&&!stableEvent(draft,null,1300)&&!stableEvent(draft,sample,1600)&&!stableEvent(draft,{...sample,damage:2222},1900)&&stableEvent(draft,{...sample,damage:2222},2200).d.damage===2222,'ignore transient and changing values');
  {
   await activate('register',q);go(7);
   const now=Date.now(),base=now-3600000;
   const w={opts:{position:'auto',mode:'排位',legend:'',nickname:''},saved:0};
   const ev=rp=>({sig:'rp'+rp,d:{type:'rp',rp}});
   const battle={sig:'battle',d:{type:'game',kills:4,damage:870,place:5,assists:2,deaths:1,rp:null,legend:'恶灵',map:null}};
   const clear=async()=>{for(const r of [...db.rows])await save({del:r.id},'');await save({cfg:{}},'')};
   await clear();
   await test(evaluateFrame({width:800,lines:ll(['排名得分','击杀 +30 RP','总计 RP -42'])},w.opts)?.rp===-42,'explicit net beats line items');
   await storeEvent(w,ev(-42),base);await test(db.rows.length===1&&db.rows[0].rp===-42&&db.rows[0].kills===null,'score alone survives instant requeue');
   await storeEvent(w,battle,base+4500);await storeEvent(w,ev(-42),base+8500);
   await test(db.rows.length===1&&db.rows[0].damage===870&&db.rows[0].rp===-42,'reverse OCR merge and dedup');
   await storeEvent(w,battle,base+245000);await storeEvent(w,ev(0),base+255000);
   await test(db.rows.length===2&&db.rows[0].rp===0,'stats then zero RP');
   await missedFrame(w,{...ev(72),t:base+450000});
   await test(db.cfg.inbox.length===1&&db.rows.length===2,'single frame excluded from totals');
   await save({cfg:{...db.cfg,ranks:[{rp:9020,at:base+510000,tier:'',source:'screen'},{rp:9000,at:base-90000,tier:'',source:'screen'}]}},'');
   const gap=intervalGaps()[0];await test(gap.left===62&&db.rows.length===2,'gap subtracts accounted RP');
   toastBox.classList.remove('on');await shot('fallback');
   gapDialog(gap.b.at);let denied=false;try{await fillGap(gap.b.at)}catch{denied=true}
   await test(denied,'gap needs explicit confirmation');$('#oneGap').checked=true;
   let blocked=false;try{await fillGap(gap.b.at)}catch{blocked=true}
   await test(blocked,'prevent overlap of a draft and gap');shut();
   await resolveCue('fusion-ignore',db.cfg.inbox[0].row.id);
   gapDialog(gap.b.at);$('#oneGap').checked=true;await fillGap(gap.b.at);await test(db.rows.length===3&&intervalGaps().length===0,'confirmed gap saved exactly once');
   await clear();
   const proofCfg={inbox:[{kind:'flash',row:captureRow({type:'rp',rp:-48},w.opts,base+10000)}],ranks:[{source:'screen',at:base+20000,rp:9100},{source:'screen',at:base,rp:9148}]};
   await test(!confirmFlash({...proofCfg,ranks:[proofCfg.ranks[0],{...proofCfg.ranks[1],source:'als'}]})&&!confirmFlash({...proofCfg,inbox:[...proofCfg.inbox,...proofCfg.inbox]})&&!confirmFlash(proofCfg,[proofCfg.inbox[0].row]),'no mixing sources, ambiguous flashes or known games');
   await test(confirmFlash(proofCfg)?.rp===-48&&!proofCfg.inbox.length,'score flash independently confirmed');
   const start=now-1600000;
   await storeEvent(w,battle,start+10000);
   const games=[[-42,18500,start+1200000],[0,18542,start+550000],[42,18542,start]].map(([rpChange,finalRp,t])=>({matchTime:new Date(t).toISOString(),rpChange,finalRp,legend:'Wraith',estimatedKills:{mostLikelyKills:9}}));
   const params={fixture:JSON.stringify(fixtures.rank),gamesFixture:JSON.stringify(games)};
   await syncRank('abt','mock_token_123456',params.fixture);
   await test(rankService==='abt'&&users.active!==active,'ABT bound to UID');
   feed.active=true;
   await pollFeed(feed,params);
   await print(feed.message);
   await test(db.rows.length===3&&db.rows[0].rp===-42&&db.rows[0].kills===null&&db.rows[1].rp===0&&db.rows[2].rp===42&&db.rows[2].damage===870,'UID delayed batch and local OCR merge');
   toastBox.classList.remove('on');await shot('fusion');
   await pollFeed(feed,params);
   await test(db.rows.length===3&&db.cfg.receipts.length===3&&summary(db.rows).rp===0,'UID retry idempotent and net zero');
   await test(unpack(JSON.stringify({type:'droplog-apex-v1',...(await api('load'))}),[]).cfg.receipts.length===3,'UID proof survived database and backup');
   const extra={...games[0],matchTime:new Date(now-1000).toISOString(),rpChange:88,finalRp:18588};
   await test(!reconcile([extra],18500).changed,'inconsistent platform score quarantined');
   await save({rows:[{...db.rows[2],id:'manual_1',origin:'manual',review:false,at:now-5000,rp:41}]},'');
   const mismatch=reconcile([extra],18588);
   await test(mismatch.rows.length===0&&mismatch.cfg.inbox.length===1,'manual score protected from conflicting UID');
   await save({cfg:mismatch.cfg},'');await resolveCue('fusion-ignore',extra.matchTime?'uid_'+Date.parse(extra.matchTime):'');
   await test(!reconcile([extra],18588).changed,'dismissed UID not reimported');
   await save({del:'manual_1'},'');go(3);toastBox.classList.remove('on');
   await test(db.rows.every(r=>r.review)&&view.innerText.includes('0 / 0 局')&&view.innerText.includes('已排除 3 局'),'unverified UID results visible but excluded');
   await save({rows:db.rows.map(r=>({...r,review:false,map:maps[0],legend:names[0]}))},'');
   go(3);toastBox.classList.remove('on');await shot('rpAnalysis');
   await test(view.innerText.includes('3 / 3 局')&&view.innerText.includes('33%'),'scoring coverage and positive rate');
   go(7);await api('resize',{w:880,h:620});await pause(250);
   await test($('main').scrollWidth<=$('main').clientWidth,'compact fusion controls');
   await api('resize',{w:1280,h:830});
   await api('forgetRank',{slot:users.active});rankService='';await clear();
   await activate('switch',{slot:active});await test(!feed.active&&!db.rows.length,'profile switch stops UID polling');
  }
  {
   const raw=(text,width=1920,height=1080)=>({width,height,lines:text.split('\n').map((text,i)=>({text,x:.6*width,right:.72*width,y:(.6+i*.04)*height,h:20}))});
   const img=s=>inspectPackScreen(raw(s));
   const until=async(fn,ms=6700)=>{const stop=Date.now()+ms;while(Date.now()<stop){if(fn())return true;await pause(90)}return !!fn()};
   const frames=(t,s,at)=>{
    const a=packReading(t,raw(s),at);
    return a.confirm?packReading(t,raw(s),at+250).events||[]:a.events||[];
   };
   const tooSoon=newPackTracker();
   await test(packReading(tooSoon,raw('APEX PACKS 25'),100).confirm&&tooSoon.stock===null,'pack OCR waits for confirmation');
   frames(tooSoon,'APEX PACKS 16',1000);
   packReading(tooSoon,raw('APEX PACKS 6'),1600);
   packReading(tooSoon,raw('APEX PACKS 16'),2000);
   await test(packReading(tooSoon,raw('APEX PACKS 6'),2300).confirm&&tooSoon.stock===16,'an intervening frame cancels a false inventory change');
   await test(img('准备就绪\n剩余 15 个 Apex 组合包').stock===15&&img('剩餘 １８ 個 APEX 組合包').stock===18&&img('17 Apex Packs Remaining').stock===17&&img('APEX PACKS\nOwned: 12').stock===12,'inventory in simplified, traditional, English and fullwidth');
   await test([1280,1920,2560,3840].every(w=>inspectPackScreen(raw('APEX PACKS\n23',w,w*9/16)).stock===23),'relative OCR boxes on split lines at 720p to 4K');
   await test(img('BUY 10 APEX PACKS').scene==='store'&&img('购买\n10个APEX组合包').scene==='store'&&!img('OPEN 10 APEX PACKS').n&&img('3 SQUADS LEFT\n2 APEX PACKS').scene==='match','store, action buttons and match HUD cannot debit packs');
   const t=newPackTracker();
   frames(t,'APEX PACKS 17',1000);
   const split=frames(t,'OPENED 1 APEX PACK',1600);
   const one=frames(t,'16 APEX PACKS REMAINING',2100)[0];
   const ten=frames(t,'OPENED 10 APEX PACKS\n6 APEX PACKS REMAINING',3200)[0];
   await test(!split.length&&one.n===1&&one.auto&&ten.n===10&&ten.auto&&!frames(t,'OPENED 10 APEX PACKS\n6 APEX PACKS REMAINING',6000).length,'separate receipt and inventory, one or ten, no repeats');
   const bad=frames(t,'已开启 10 个 APEX 组合包\n剩余 5 个 APEX 组合包',9000)[0];
   await test(!bad.auto&&bad.why==='conflict'&&!frames(t,'APEX 组合包 4',10200)[0].auto,'conflicting and inventory-only deltas require review');
   const ev=frames(t,'已开启 1 个收集活动组合包',12000)[0];
   await test(ev.auto&&ev.type==='special'&&applyPackEvent(packExample(),ev).excluded===19&&packTotals(applyPackEvent(packExample(),ev)).round===312,'event pack is excluded from pity');
   await test(!frames(t,'收集活动组合包\nAPEX组合包 8\n开包结果',14500)[0].auto&&!frames(t,'HEIRLOOM SHARDS\nMYTHIC\nAPEX PACKS 4\nYOU RECEIVED',16000)[0].auto,'mixed packs and incomplete shard evidence require confirmation');
   const base={...packExample(),paused:true};
   await test(packTotals(applyPackEvent(base,one)).eligible===406&&applyPackEvent(base,one).pausedOpens===1,'suspended progress does not increase');
   let invalidLog=false;
   try{validCfg({packLog:{items:[{type:'<img>'}],follow:true}})}catch{invalidLog=true}
   await test(invalidLog,'malformed tracker backup blocked');
   const inert='<script>globalThis.neverRun=true;10 Apex Packs<\/script><tr><td>Order 8800</td><td>10 Apex Packs</td></tr><tr><td>Order 8800</td><td>10 Apex Packs</td></tr><p>已退款 20 个Apex组合包</p><p>50 Apex Packs 2000 Coins</p><p>Event Pack 15 Apex Packs</p><p>购买 3 个 APEX 组合包</p>';
   const buy=packPurchases(inert);
   await test(buy.count===2&&buy.total===13&&buy.duplicates===1&&buy.skipped===3&&!globalThis.neverRun,'EA HTML candidate rows only, skip scripts, refunds, duplicates, coins and event bundles');
   go(12);const originalCfg=db.cfg;
   await readPackFile(new File([inert],'export.html'),false);
   await test(modal.open&&$('#ptPurchases').value==='13'&&db.cfg===originalCfg,'HTML preview before writing');
   await trackAction('pt-fill');await test(!modal.open&&packDraft().dirty&&$('#pk_bought').value==='13'&&db.cfg===originalCfg,'EA import never directly credits packs');
   await packAction('pack-revert');
   await readPackFile(new File(['<tr><td>1000 Apex Coins</td></tr>'],'ea.html'),false);
   await test(!$('#ptPurchases')&&modal.innerText.includes('没有找到'),'no pack count inferred from coin balance');shut();
   await api('resize',{w:1280,h:830});
   await save({cfg:{...originalCfg,packs:{...packExample(),stock:17}}},'');
   const canvas=document.createElement('canvas');canvas.width=960;canvas.height=380;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#15141b';ctx.fillRect(0,0,960,380);
   ctx.fillStyle='white';ctx.font='45px Microsoft YaHei UI';ctx.fillText('剩余 14 个 APEX 组合包',65,215);
   const picture=await new Promise(res=>canvas.toBlob(res));
   await readPackFile(picture,true);
   await test($('#ptCount')?.value==='14'&&$('#ptType').value==='align'&&db.cfg.packs.stock===17,'real PNG OCR screenshot preview');
   shut();
   await test(!(await api('liveAccess'))&&!(await api('hudConfig')).enabled,'review-only by default');
   await api('liveAccess',{enabled:true});
   const key=await api('sampleWindow');
   const scene=text=>api('packScene',{text});
   await scene('准备就绪\n剩余 17 个 APEX 组合包');
   await trackAction('pt-setup');await until(()=>$('#windows')?.value===key);
   await shot('packSetup');
   $('#ptFollow').checked=true;
   await trackAction('pt-begin');
   await test(watch.packOnly&&trackLog().follow&&await until(()=>watch.tracker.stock===17)&&!watch.clips,'WGC dedicated tracker starts with saved inventory, no clips');
   await scene('开包结果\n已开启 10 个 APEX 组合包\n剩余 7 个 APEX 组合包\n史诗   稀有   普通品质');
   await test(await until(()=>trackLog().items[0]?.type==='open'&&!busy)&&db.cfg.packs.stock===7&&packTotals(db.cfg.packs).round===312,'WGC stable inventory and ten pack receipt auto saved');
   toastBox.classList.remove('on');await shot('packLive');
   await scene('开包结果\n传家宝碎片   传家宝碎片   传家宝碎片\n神话   神话   神话\n剩余 7 个 APEX 组合包');
   await test(await until(()=>trackLog().items[0]?.type==='shard'&&!busy)&&packTotals(db.cfg.packs).round===0&&db.cfg.packs.stock===7,'WGC shard bonus resets once, no stock consumption');
   await scene('准备就绪\n剩余 6 个 APEX 组合包');
   await test(await until(()=>trackPending().length===1&&!busy)&&db.cfg.packs.stock===7&&trackLog().items.length===3,'WGC inventory change alone stays pending');
   await trackAction('pt-log');await shot('packHistory');shut();
   await scene('剩余 7 支小队\n小队排名 #3\n击杀 / 助攻 / 击倒\n5 / 2 / 6\n造成伤害 1234\n+75 RP\n死亡 1');
   await test(await until(()=>watch.tracker.match)&&!watch.saved,'dedicated mode suspends on match, never adds a match');
   const mark=watch.frames;await pause(1650);
   await test(mark===watch.frames,'no extra scans during gameplay cooldown');
   await scene('准备就绪\n剩余 6 个 APEX 组合包');
   await test(await until(()=>!watch.tracker.match&&watch.tracker.last!=='',10500)&&trackLog().items.length===3,'lobby wakes tracker without double debit');
   await trackAction('pt-setup');await trackAction('pt-stop');
   await test(!watch.live&&trackLog().items.length===3&&trackPending().length===1,'stop dedicated mode, retain pending and undo state');
   const backup=unpack(JSON.stringify({type:'droplog-apex-v1',cfg:(await api('load')).cfg,rows:[]}),[]);
   await test(backup.cfg.packLog.undo.after.base===406&&backup.cfg.packLog.items.length===3,'SQLite and JSON tracker history retained');
   await trackAction('pt-undo',trackLog().undo.id);
   await test(packTotals(db.cfg.packs).round===312&&db.cfg.packs.stock===7&&!trackLog().undo,'undo most recent auto drop');
   await trackAction('pt-review',trackPending()[0].id);
   $('#ptCount').value='1';$('[data-act="pt-apply"]').click();await until(()=>!busy);
   await test(db.cfg.packs.stock===6&&packTotals(db.cfg.packs).round===313&&!trackPending().length,'review and credit inventory once');shut();
   await scene('准备就绪\n剩余 6 个 APEX 组合包');
   await startWatch(key,chosenOptions());await test(tracked()&&!watch.packOnly&&await until(()=>watch.tracker.stock===6),'reuse existing match OCR when following');
   await trackAction('pt-setup');$('#ptFollow').checked=false;await trackAction('pt-stop');
   await test(watch.live&&!tracked()&&!trackLog().follow,'detach without interrupting match capture');
   await stopWatch();await api('closeSample');toastBox.classList.remove('on');
   await api('resize',{w:800,h:600});go(12);await pause(110);await shot('packNarrow');
   await test(fits()&&$('#ptTools').scrollWidth<=$('#ptTools').clientWidth+1,'narrow tracker panel fits');
   await api('resize',{w:1280,h:830});await save({cfg:originalCfg},'');go(7);
  }


  {
   const cfg=db.cfg;
   await api('resize',{w:1280,h:830});go(13);await dz.img.decode();await pause(130);
   toastBox.classList.remove('on');await shot('drop');
   await test(!!$('#dzMap')&&dz.labels.length===20&&fits(),'tactical atlas loaded');
   const expect=[23,20,20,22,22,24],expanded=[80,77,69,82,81,88],samples=[27,252,371,14,13,7];
   const tiny=document.createElement('canvas');tiny.width=tiny.height=dzN;
   const tk=tiny.getContext('2d');
   for(const [x,color] of [[20,'#dddb25'],[36,'#77ed26'],[52,'#dfb42a'],[68,'#a8bb70']]){
    tk.fillStyle=color;
    for(let i=-3;i<=3;i++)for(let j=0;j<=3;j+=3)tk.fillRect(x+i,20+Math.abs(i)+j,1,2);
   }
   const tinyPoints=dzDiamonds(tk.getImageData(0,0,dzN,dzN).data);
   await test(tinyPoints.length===2&&tinyPoints[0][0]===20&&tinyPoints[1][0]===68,'compact and tinted chevrons distinct from orange and green icons');
   let screenshot;
   for(const m of [0,1,2,3,4,5]){
    dropAction('dz-map',m);await dz.img.decode();await pause(65);
    const {routes,evo,landmarks}=dropData[m],places=dz.places;
    await test(dz.img.naturalWidth>=2048&&places.length===expect[m]&&$('#dzPoi').options.length===places.length&&fits(),'tactical atlas and place count '+m);
    const inBounds=p=>p.length===2&&p.every(v=>integer(v,0,16384));
    await test(new Set(routes.map(([a,b])=>a+'-'+b)).size===expanded[m]&&routes.length===expanded[m]&&routes.every(([a,b,gate,line])=>a!==b&&places[a]&&places[b]&&gate&&line.length&&line.every(inBounds)),'unique directed routes with named intermediate points '+m);
    await test(evo.length===samples[m]&&evo.every(inBounds)&&dz.resources.nearest.length>0,'separate history and estimated search areas '+m);
    const {origins,refs,borders}=dropData[m];
    await test(origins.length===evo.length&&origins.every((ids,i)=>ids.length&&new Set(ids).size===ids.length&&ids.every(j=>refs[j]?.[1].startsWith('https://'))&&evo.slice(0,i).every(q=>ringDist(q,evo[i])>=130)),'deduplicated points and verifiable sources '+m);
    await test(borders.length===(m===5?0:atlasData[m].places.length)&&borders.every(p=>p.length>=3&&p.every(inBounds)),'aligned boundary layer '+m);
    const original=dzPoi();
    let valid=true;
    for(const extras of [false,true])for(let i=0;i<places.length;i++){
     dz.extras=extras;dz.poi[m]=i;
     for(const mode of [0,1]){
      dz.mode=mode;
      const options=dzRoutes();
      valid&&=options.length>0&&options.every(({other,points},k)=>(extras||!landmarks.includes(other))&&points[mode?points.length-1:0]===places[i]&&points[mode?0:points.length-1]===places[other]&&(!k||options[k-1].length<=options[k].length));
     }
    }
    await test(valid,'all landmarks have incoming and outgoing routes in both filter states '+m);
    dz.extras=false;dz.poi[m]=original;dropAction('dz-mode',1);await pause(44);
    if(m===0)await shot('incoming');
    dropAction('dz-path',0);await pause(50);
    await test(dz.z>1&&dz.labels.some(t=>t.index===original)&&dz.labels.some(t=>t.index===dz.paths[0].other),'route zoom keeps endpoints '+m);
    if(m===1)await shot('routeZoom');
    dropAction('dz-mode',2);await pause(50);
    if(m===2)await shot('evo');
    if(m===3)await shot('worldEvo');
    if(m===5)await shot('canyonEvo');
    await test(dz.resources.shown.length===samples[m]&&dz.resources.shown.every(o=>o.type===0),'no estimated areas by default '+m);
    if(m===0){
     dropAction('dz-more');await test(dz.resources.shown.filter(o=>o.type===2).length===7,'community clue layer');
     dropAction('dz-more');
    }
    dropAction('dz-point',0);await pause(50);
    await test(dz.z===2.6&&dz.pin&&dz.resources.shown.some(o=>o.p===dz.pin),'click nearest EVO reference '+m);
    dropAction('dz-sources');await pause(30);
    const ids=origins[evo.indexOf(dz.pin)];
    await test(modal.open&&modal.querySelectorAll('.dzRef.hit').length===ids.length&&modal.querySelectorAll('.dzRef input').length===refs.length,'selected point linked to sources '+m);
    if(m===2)await shot('evoRefs');
    dropAction('dz-filter',0);
    await test(!modal.open&&dz.resources.shown.length===origins.filter(a=>a.includes(0)).length&&dz.resources.shown.every(o=>o.refs.includes(0)),'filter by just one reference '+m);
    dropAction('dz-filter',-1);
    dropAction('dz-zoom',0);dropAction('dz-layer',2);
    await test(!dz.resources.shown.length&&dz.z===1,'layer disable and pan reset '+m);
    dropAction('dz-layer',0);
    const im=new Image();im.crossOrigin='anonymous';im.src=thumbMap(maps[m]);await im.decode();
    const cv=document.createElement('canvas');cv.width=1600;cv.height=900;
    const g=cv.getContext('2d');g.drawImage(im,380,30,840,840);
    for(const [x,y] of [[500,450],[735,357],[940,470],[835,605]]){
     g.save();g.translate(x,y);g.beginPath();g.moveTo(0,-11);g.lineTo(11,0);g.lineTo(0,11);g.lineTo(-11,0);g.closePath();g.fillStyle='#090916';g.fill();g.strokeStyle='#f3f308';g.lineWidth=1.5;g.stroke();
     for(const j of [-4,0,4]){g.beginPath();g.moveTo(-3,j+2);g.lineTo(0,j-1);g.lineTo(3,j+2);g.stroke()}
     g.restore();
    }
    screenshot=await new Promise(ok=>cv.toBlob(ok,'image/png'));
    const start=performance.now();await dropImport(screenshot);
    await print('EVO screenshot '+m+' '+Math.round(performance.now()-start)+'ms '+$('#dzCount')?.textContent);
    await test(modal.open&&modal.innerText.includes(maps[m])&&$('#dzCount')?.textContent.includes('4 个'),'map and four candidate icons detected '+m);
    if(m!==5){shut();await pause(30)}
   }
   const canvas=$('#dzCrop'),rect=canvas.getBoundingClientRect();
   const point=(x,y)=>canvas.dispatchEvent(new MouseEvent('click',{clientX:rect.x+(x-380)*rect.width/840,clientY:rect.y+(y-30)*rect.height/840}));
   point(500,450);await test($('#dzCount').textContent.includes('3 个'),'remove candidate');
   point(500,450);await test($('#dzCount').textContent.includes('4 个'),'restore candidate');
   $('[data-act="dz-retry"]').click();point(500,450);
   await test($('#dzCount').textContent.includes('4 个'),'example-based icon fallback');
   $('[data-act="dz-accept"]').click();for(let i=0;i<90&&busy;i++)await pause(50);await pause(80);
   await test(!modal.open&&dz.only&&dzPersonal().length===4&&dz.resources.shown.every(o=>o.type===1),'confirmed only, personal layer');
   const roundtrip=unpack(JSON.stringify({type:'droplog-apex-v1',...(await api('load'))}),[]).cfg;
   await test(roundtrip.evoMarks[5].length===4&&roundtrip.evoMarks[5].some(p=>ringDist(p,[2341,8192])<90),'confirmed coordinates from disk and backup');
   await dzWrite(5,[[2341,8192]]);await test(dzPersonal().length===4,'screenshot merge deduplication');
   dropAction('dz-edit');dropAction('dz-clear');dropAction('dz-edit');
   await test(dzPersonal().length===4,'cancel draft');
   dropAction('dz-edit');dropAction('dz-clear');await dropAction('dz-save');
   await test(!dzPersonal().length,'manual clear and save');
   let rejected=0;
   for(const v of [{6:[[3,1]]},{0:[[-1,123]]},{1:[[21,16385]]},{2:[[1,'abc']]},{3:Array(301).fill([100,100])}])try{validCfg({evoMarks:v})}catch{rejected++}
   await test(rejected===5&&!validCfg({}).evoMarks,'validate stored EVO markers and old configs');
   await api('resize',{w:800,h:600});dropAction('dz-map',3);dropAction('dz-mode',0);dropAction('dz-layer',0);await dz.img.decode();await pause(100);
   toastBox.classList.remove('on');await shot('dropSmall');await test(fits()&&$('#dzSide').scrollWidth<=$('#dzSide').clientWidth+1,'800px tactical atlas');
   await api('resize',{w:1280,h:830});go(7);await save({cfg},'');
   await test(!dz.img&&!dz.resize&&!dz.frame,'leave atlas releases image and drawing callbacks');
  }


  const timings=[];
  for(const delay of [15,360,615,120,490]){
   const game=await api('sampleWindow');
   await startWatch(game,me);
   for(let i=0;i<160&&!watch.frames;i++)await pause(25);
   await test(watch.frames>0&&!watch.saved,'waiting screen ignored');
   await pause(delay);
   const start=performance.now(),before=watch.frames;
   await api('showResult');
   for(let i=0;i<320&&!watch.saved;i++)await pause(25);
   const elapsed=Math.round(performance.now()-start);
   await print('timing_ms '+JSON.stringify({delay,elapsed,frames:watch.frames-before,saved:watch.saved}));
   await test(watch.saved===1&&db.rows.length===1&&watch.frames-before>=2,'confirmed by two frames');
   timings.push(elapsed);
   if(timings.length<5){
    await stopWatch();await api('closeSample');
    await save({del:db.rows[0].id},'');
   }
  }
  timings.sort((a,b)=>a-b);
  await print('benchmark_1080p_ms '+JSON.stringify({samples:timings,median:timings[2]}));
  const target=watch.frames+1;
  for(let i=0;i<48&&watch.frames<target;i++)await pause(100);
  await print(JSON.stringify({frames:watch.frames,status:watch.status,saved:watch.saved,deaths:db.rows[0]?.deaths,damage:db.rows[0]?.damage,target}));
  await test(watch.frames>=target&&watch.saved===1&&db.rows.length===1&&db.rows[0].damage===1234&&db.rows[0].deaths===1,'real capture through OCR to one row');
  await shot('running');
  await api('closeSample');for(let i=0;i<24&&watch.live;i++)await pause(75);
  await test(!watch.live,'capture stops on window close');
  const persisted=await api('load');
  await test(persisted.rows[0].deaths===1&&persisted.rows[0].origin==='auto'&&persisted.rows[0].review,'origin, review and deaths persisted');
  await test(unpack(JSON.stringify({type:'droplog-apex-v1',rows:persisted.rows,cfg:persisted.cfg}),[]).add[0].deaths===1,'automatic JSON backup roundtrip');
  await test(!evaluateFrame({width:800,lines:ll(['击杀 3','失败'])},me),'incomplete OCR ignored');
  record(persisted.rows[0].id);await submit('recordForm');
  await test(!db.rows[0].review&&db.rows[0].origin==='auto'&&db.rows[0].deaths===1,'manual review accepted');
  go(3);await shot('daily');
  await save({del:persisted.rows[0].id,cfg:{}},'');go(7);
  await test(await api('liveAccess'),'explicit full app grant survives closing one window');
  const slow=await api('sampleWindow');await windowsList();
  $('#windows').value=slow;$('#fastScan').checked=false;
  await autoAction('auto-start');
  await test(watch.opts.economy&&(await api('load')).cfg.capture.economy,'low power setting saved');
  await api('showResult');
  for(let i=0;i<80&&!watch.saved;i++)await pause(100);
  await test(watch.saved===1&&db.rows[0].damage===1234,'low power recording');
  await stopWatch();await api('closeSample');await test(!$('#fastScan').checked,'low power setting restored');
  await save({del:db.rows[0].id,cfg:{}},'');await activate('switch',{slot:0});go(0);
  await test(!await api('liveAccess'),'switching account clears previous access');
  await api('liveAccess',{enabled:true});
  await api('resize',{w:880,h:620});toastBox.classList.remove('on');await shot('compact');await test($('main').scrollWidth<=$('main').clientWidth,'compact size');
  {
   await api('resize',{w:1280,h:830});go(11);await pause(160);toastBox.classList.remove('on');await shot('clipSetup');
   await action('performance');await pause(2300);await shot('budget');
   await test((await api('budget')).views>0&&$('#pcScope').textContent.includes('个界面子进程'),'includes WebView processes only in open performance view');
   await test(!!$('#pcGuard')&&$$('.pcRoute').length===5&&(await api('budget')).total>0,'performance and route panel');
   await test((await api('guardVerify'))&&!(await api('budget',{enabled:false})).enabled&&(await api('budget',{enabled:true})).enabled,'sustained pressure, hysteresis and settings');
   shut();await pause(120);
   await action('hud');await pause(150);await shot('hudSettings');
   const preview=$('.hudExample img');
   await preview.decode();
   await test($('#hudOn').checked&&preview.naturalWidth===424&&preview.naturalHeight===64&&$('.hudSizes [aria-pressed="true"]').dataset.hudSize==='1','compact native HUD preview and default');
   for(const [mode,w,h] of [[2,312,94],[0,152,26]]){
    $('.hudSizes button[data-hud-size="'+mode+'"]').click();await preview.decode();
    await test(preview.naturalWidth===2*w&&preview.naturalHeight===2*h&&$('#hudPixels').textContent.includes(w+' × '+h),'HUD style preview '+mode);
   }
   await test((await api('hudConfig')).layout===1,'HUD preview does not change live overlay');
   $('#hudSecond').checked=true;
   $('#hudAlpha').value=75;$('#hudPin').value='3';await action('hud-save');
   let settings=await api('hudConfig');
   await test(settings.secondary&&settings.anchor===3&&settings.opacity===75&&settings.layout===0,'saved position, size and transparency');
   await api('hudConfig',{enabled:true,anchor:2,opacity:86});
   await test((await api('hudConfig')).layout===0,'legacy calls preserve overlay size');
   let rejected=false;try{await api('hudConfig',{enabled:true,anchor:2,opacity:86,layout:3})}catch{rejected=true}
   await test(rejected&&(await api('hudConfig')).layout===0,'reject invalid HUD size without changing preferences');
   await api('hudConfig',{enabled:true,anchor:2,opacity:86,layout:1});
   const raw=(text,x=350)=>({width:1000,height:600,lines:[{text,x,y:359,h:22,right:x+160}]});
   await test(clipOptions({quality:1,seconds:8,good:true,bad:true}).engine===0&&$('#clipEngine').options.length===6,'legacy settings use automatic hardware');
   await test(clipFromHud(raw('KNOCKED DOWN Pilot'))===4&&clipFromHud(raw('你已倒地'))===6&&clipFromHud(raw('KNOCKED DOWN BY Pilot'))===6&&clipFromHud(raw('击倒 Test',790))===0,'center HUD positives and feed exclusion');
   await test(clipFromResult({type:'game',kills:0,place:13,damage:115})===5&&clipFromResult({type:'game',kills:0,place:6,damage:115})===0&&clipFromResult({type:'game',place:1})===1&&clipFromResult({type:'rp',rp:-64})===0,'good and bad highlight boundaries');
   await test($('#clipGame').checked&&!$('#clipMic').checked&&$('#clipSetup [role=switch]')&&!$('.replayAdvanced').open,'compact controls default to game audio');
   await test(!('mic' in clipOptions({...clipDefaults,mic:true}))&&clipOptions({quality:1,seconds:8,good:true,bad:true}).game,'never remember microphone and migrate legacy sound');
   for(const [game,mic,text] of [[false,false,'静音录像'],[true,true,'游戏声 + 麦克风'],[false,true,'只录麦克风'],[true,false,'只录游戏声']]){
    $('#clipGame').checked=game;$('#clipMic').checked=mic;updateReplaySummary();
    await test($('#clipSummary').textContent===text,'sound options '+text);
   }
   const gates={clips:clipDefaults};
   await test(shouldClip(gates,4,5000)&&!shouldClip(gates,4,6500)&&!shouldClip({clips:{bad:false}},6,5500),'clip cooldown and filter');
   let invalid=false;try{await api('clipOpen',{name:'../file.mp4',slot:users.active})}catch{invalid=true}
   await test(invalid,'block unrelated file launches');
   const waitFor=async(fn,ms=12500)=>{const limit=Date.now()+ms;while(Date.now()<limit){if(await fn())return true;await pause(160)}return false};
   const initial=new Set((await api('clipList')).map(x=>x.name));
   for(const bad of [false,true]){
    const windowId=await api('sampleWindow');await windowsList();$('#windows').value=windowId;
    const full=await api('hudFull');await print('fullscreen '+JSON.stringify(full));
    await test(full.ok&&full.multi&&full.fallback,'monitor bounds, secondary display and one-display fallback');
    $('#clipSeconds').value='8';$('#clipQuality').value=bad?'0':'1';$('#clipResults').checked=true;
    await clipsAction('clip-start');
    await test(watch.live&&!!watch.clips,'clips armed '+bad);
    const hud=await api('hudCheck');await print('overlay '+JSON.stringify(hud));
    await test(hud.visible&&hud.hidden&&hud.width===212&&hud.height===32&&hud.transparent&&(hud.style&0x080800a0)===0x080800a0,'compact layered nonactivating overlay and hide');
    if(!bad)for(const [layout,w,h] of [[0,152,26],[2,312,94],[1,212,32]]){
     await api('hudConfig',{enabled:true,anchor:2,opacity:45,layout});
     const changed=await api('hudCheck');
     await test(changed.visible&&changed.hidden&&changed.width===w&&changed.height===h&&changed.transparent,'live resize HUD '+layout);
    }
    if(!bad){await api('hudConfig',{enabled:false,anchor:2,opacity:86});await test(!(await api('hudCheck')).visible,'disable overlay');await api('hudConfig',{enabled:true,anchor:2,opacity:86})}
    backgroundMode(true);
    if(!bad){
     await pause(930);await api('desktopFixture',{full:true});await pause(1300);
     await test(watch.live&&watch.clips&&(await api('clipBuffer')).on,'survives full-screen switch during capture');
     await api('desktopFixture',{full:false});await pause(1100);
    }else await pause(2100);
    await api('clipScene',{bad});
    await test(await waitFor(()=>watch.lastCue===(bad?5:2)),'real WGC and OCR clip trigger '+bad);
    await test(inGame&&watch.live,'automatic detector still active with dashboard asleep');
    backgroundMode(false);
    const buf=await api('clipBuffer');await test(buf.sound?.game!=='off'&&buf.sound?.mic==='off','process audio without microphone');await print('clip buffer '+JSON.stringify(buf));
    await test(buf.on&&buf.frames>1&&buf.bytes<=40*1048576&&buf.fps===60&&buf.w===1920&&buf.h===1080,'bounded 1080p60 H264 loop');
    await test(await waitFor(()=>clipRows.some(x=>!initial.has(x.name)&&x.why===(bad?5:2)),20000),'auto video saved '+bad);
    if(bad)await shot('clipRunning');
    await clipsAction('clip-stop');await api('closeSample');await pause(280);
    await test(!watch.live&&!(await api('clipBuffer')),'stop releases rolling cache');
   }
   await test(clipRows.filter(x=>!initial.has(x.name)).length===2,'one clip per event');
   const favClip=clipRows[0];
   await clipsAction('clip-star',favClip.name);await loadClips();await clipsAction('clip-filter','4');
   await test(clipFavorites.has(favClip.name)&&$$('.clipGallery .clipCard').length===1,'saved favorites and distinct filter');
   await clipsAction('clip-trash',favClip.name);
   await test(!modal.open&&!$('[data-act="clip-confirm"]'),'favorites protected from removal');
   await clipsAction('clip-filter','0');
   await windowsList();toastBox.classList.remove('on');await shot('clips');
   await clipsAction('clip-filter','2');await test(!$('.kind1')&&!!$('.kind2'),'filter lowlights');
   const sample=clipRows.find(x=>!initial.has(x.name));
   await test((await api('clipOpen',{slot:users.active,name:sample.name})).endsWith(sample.name),'system player path');
   if(sample.format==='mp4'){
    await clipsAction('clip-play',sample.name);const player=$('.replayVideo');
    await test(await waitFor(()=>player.currentTime>.1&&player.videoWidth===1920&&player.videoHeight===1080,5000),'embedded H264 playback');
     await test(await waitFor(()=>player.currentTime>3.0,5000),'playback advances into result');
     const markers=await api('clipCues',{slot:users.active,name:sample.name});
     await test(markers.length>=1&&markers.every(([code,ms])=>code>=0&&code<=6&&ms>=0&&ms<=player.duration*1000+20),'recorded event offsets are within video');
     await test($$('#clipMoments button').length===markers.length,'bounded cue controls in player');
     await clipsAction('clip-seek',String(markers[0][1]));await pause(90);
     await test(Math.abs(player.currentTime-Math.max(0,markers[0][1]/1000-3))<1,'seek with three-second lead-in');
     await shot('clipPlayback');shut();
   }
   await clipsAction('clip-filter','0');await api('resize',{w:800,h:600});await pause(110);await shot('clipSmall');
   await test($('main').scrollWidth<=$('main').clientWidth+1,'compact gallery fits');
   const manualWindow=await api('sampleWindow');await windowsList();$('#windows').value=manualWindow;
   $('#clipGame').checked=false;
   $('#clipQuality').value='2';$('#clipGood').checked=$('#clipBad').checked=false;
   await clipsAction('clip-start');await pause(2400);
   await test(!await api('clipMark',{slot:users.active,run:watch.run,reason:2}),'manual mode blocks automatic marks');
   await clipsAction('clip-now');await clipsAction('clip-stop');await api('closeSample');
   await test(await waitFor(()=>clipRows.some(x=>!initial.has(x.name)&&x.why===0&&x.resolution==='1920 × 1080'),20000),'flush manual clip on stop');
   await test(db.cfg.clipPrefs.game===false&&!$('#clipMic').checked,'silent mode persists, not microphone');
   const victim=clipRows.find(r=>!initial.has(r.name)&&r.why===0);
   await clipsAction('clip-play',victim.name);await clipsAction('clip-trash',victim.name);
   await test(modal.open&&!$('.replayVideo')&&!!$('.replayItem .replayTrash'),'release player before deletion');
   await shot('deleteConfirm');shut();await pause(90);await loadClips();
   await test(clipRows.some(x=>x.name===victim.name),'cancel keeps video');
   for(const args of [{slot:users.active,name:'../'+victim.name},{slot:users.active+1,name:victim.name}]){
    let safe=false;try{await api('clipTrash',args)}catch{safe=true}
    await test(safe,'reject invalid removal');
   }
   await clipsAction('clip-trash',victim.name);await clipsAction('clip-confirm',victim.name);
   await test(!clipRows.some(x=>x.name===victim.name)&&clipRows.length===initial.size+2&&!modal.open,'remove only confirmed video and refresh');
   await clipsAction('clip-clean');
   await test($$('#cleanList input').length===1&&!$('#cleanList input').checked&&$('#cleanList input').value!==favClip.name,'batch list skips favorites, empty by default');
   $('#cleanList input').click();await clipsAction('clip-clean-review');
   await test(!!$('#cleanSelection')&&clipRows.length===2,'batch review is not a delete');await shot('batchCheck');
   $('#cleanBack').click();await test($('#cleanList input').checked,'batch review can go back');
   await clipsAction('clip-clean-review');await clipsAction('clip-clean-execute');
   await test(clipRows.length===1&&clipRows[0].name===favClip.name,'only selected disposable test video removed');
   await activate('switch',{slot:active});await pause(240);await test(clipRows.length===0&&!clipFavorites.size,'clips and favorites separated by local profile');
   await activate('switch',{slot:0});
   for(const r of db.rows.filter(r=>r.id.startsWith('auto_')))await save({del:r.id},'');
   await save({cfg:{}},'');
  }
  await print('PASS');
 }catch(err){await print('ERROR '+err.stack);await shot('failure')}
 await api('finish');
})();







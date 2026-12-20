(async()=>{
 const trace=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),wait=n=>new Promise(r=>setTimeout(r,n));
 const test=async(yes,label)=>{if(!yes)throw Error('FAIL '+label);await trace('ok '+label)};
 const fails=async fn=>{try{await fn();return false}catch{return true}};
 const until=async fn=>{for(let n=0;n<180;n++){if(fn())return true;await wait(35)}return false};
 const jump=async(s,t)=>{s.video.pause();studioGoto(s,t);await until(()=>!s.video.seeking);await wait(110)};
 const width=async(w,h)=>{await api('resize',{w,h});await wait(320)};
 const fit=()=>[modal,$('#studio'),$('.studioTools'),$('#cutPanel'),$('#cuePanel')].every(x=>x.scrollWidth<=x.clientWidth+1)&&modal.scrollHeight<=modal.clientHeight+1;
 try{
  await ready;flightFx.halt?.(false);await width(1440,900);go(11);await loadClips();await wait(650);
  const initial=db.rows.length;
  await test(!await api('liveAccess')&&flightAvailable&&clipRows.length===0,'optional sample with no recording or access');
  const button=$('.flightCover');
  await test(!!button&&!$('video')&&!replayDesk,'only a still on the empty shelf');
  await shot('sample');button.click();
  await test(await until(()=>replayDesk?.video.currentTime>.05&&replayDesk.video.videoWidth===1920),'play fixed local motion sample');
  const s=replayDesk,v=s.video;
  await test(s.x.sample&&s.duration===18&&s.canEdit&&s.cues.length===3&&v.videoHeight===1080,'real 18s 1080p video and cue points');
  await test(!$('#studio [data-act="clip-trash"]')&&!$('#studio [data-act="clip-external"]')&&!$('#playerStar'),'no profile controls on demo video');
  await test(s.fights.map(l=>l.join('-')).join(',')==='1-11.5,12.8-18','join the first two rings');
  $$('#clipMoments button')[2].click();await wait(230);
  await test(s.current===2&&v.currentTime>=12.7&&v.currentTime<14.2,'direct click jumps to final ring with lead-in');
  await jump(s,15.6);await shot('fly');await test(fit(),'sample fits large');
  await action('studio-quick');await wait(230);
  await test(s.quick&&v.currentTime>1&&v.currentTime<2.5,'compact replay of gates');
  await jump(s,3.45);await width(800,570);await shot('flySmall');await test(fit(),'sample fits small');
  await action('studio-edit');await wait(290);
  await test(s.edit&&s.cutValid&&s.edges.join(',')==='1,8.25','selected gate seeds editor');
  const field=(i,n)=>{const e=$('#edge'+i);e.value=n;e.dispatchEvent(new Event('input'))};
  field(0,3.25);field(1,5.75);
  await test(fit(),'sample editor fits minimum window');
  await width(1440,900);await shot('flyCut');
  await action('studio-save');await trace('EXPORT '+$('#cutHint').textContent);
  await test($('#cutHint').textContent.startsWith('已保存'),'save a copy through normal encoder');
  const base={slot:users.active,sample:true,name:'flight.mp4',start:3200,end:4200,muted:false};
  for(const change of [{end:18001},{name:'../flight.mp4'},{name:'flight.jpg'},{sample:false},{slot:99}]){
   await test(await fails(()=>api('clipSlice',{...base,...change})),'reject invalid sample request '+JSON.stringify(change));
  }
  shut();await wait(200);
  await test(!replayDesk&&!v.hasAttribute('src')&&!s.alarm,'release sample decoder');
  await test((await api('clipList')).length===0&&db.rows.length===initial&&!watch.live&&!(await api('recordingSetup')).libraryMiB,'no profile data, clip or quota changes');
  const opt=routes().findIndex(q=>q[0]==='试飞回放');
  await test(opt>=0,'sample in quick search');jumpTo(opt);await wait(250);
  await test(studioActive(replayDesk),'open from command palette');shut();
  demo();go(11);await wait(310);$('[data-act="studio-sample"]').click();await wait(410);
  await test(!!real&&studioActive(replayDesk)&&!$('#clipLead'),'sample is separate in demo mode');
  $$('#clipMoments button')[1].click();await wait(210);
  await test(replayDesk.current===1,'marked jump in demo mode');shut();await demo();await wait(400);
  await test(!real&&db.rows.length===initial&&!replayDesk,'profile restored');
  await test(!window.diagnostic.length,'no runtime errors '+JSON.stringify(window.diagnostic));await trace('PASS');
 }catch(e){await trace(String(e)+' '+e.stack)}
 await api('finish');
})();

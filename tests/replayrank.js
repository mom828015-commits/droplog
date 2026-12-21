(async()=>{
 const log=line=>api('trace',{line}),pause=n=>new Promise(ok=>setTimeout(ok,n)),test=async(ok,title)=>{if(!ok)throw Error(title);await log('ok '+title)};
 const rejects=async fn=>{try{await fn()}catch{return true}return false};
 const until=async(fn,max=4000)=>{let end=performance.now()+max;do{if(fn())return true;await pause(50)}while(performance.now()<end);return false};
 try{
  await ready;$('#launch')?.remove();go(11);await loadClips();await pause(240);
  const x=clipRows[0];await test(clipRows.length===1&&!await api('liveAccess'),'one local test MP4 with live access off');
  await test(await rejects(()=>api('clipRank',{name:x.name,slot:users.active+1})),'wrong owner denied');
  await test(await rejects(()=>api('clipRank',{name:'../'+x.name,slot:users.active})),'reject traversal');
  await test(await rejects(()=>api('clipRank',{name:'flight.mp4',slot:users.active})),'demo clip denied');
  await clipsAction('clip-play',x.name);const s=replayDesk;
  await test(await until(()=>s.video.currentTime>.05),'open player');
  const read=studioRanks(s);
  await test(s.readRank&&s.video.paused,'scan runs on request with playback paused');
  await read;
  await log('FOUND '+JSON.stringify(s.rankPoints)+' '+$('#clipRank').textContent);
  await test(s.rankPoints?.map(v=>v[1]).join()===(-48)+',-14,69,135,0','signed trajectory includes positive, negative, zero and three digits');
  await test(!db.rows.length&&!db.cfg.rankDrafts?.length&&!s.readRank,'no write to match list or settings');
  const entries=$$('[data-act="studio-rp-at"]');
  await test(entries.length===5,'all timeline links available');entries[3].click();
  await test(await until(()=>s.video.paused&&Math.abs(s.video.currentTime-s.rankPoints[3][0]/1000)<.18),'jump to the selected score without automatic playback');
  await api('shot',{name:'replayRank'});
  await api('resize',{w:830,h:600});await pause(250);
  await test(modal.scrollWidth<=modal.clientWidth+1&&$('#cuePanel').scrollWidth<=$('#cuePanel').clientWidth+1,'narrow player fits');await api('shot',{name:'replayRankSmall'});
  shut();await pause(130);await test(!replayDesk,'close review');
  const k=await api('sampleWindow');await test(await rejects(()=>api('clipRank',{name:x.name,slot:users.active})),'skip scans during gameplay');
  await api('closeSample');
  await clipsAction('clip-play',x.name);const job=studioRanks(replayDesk);shut();await job;
  await test(!replayDesk&&!modal.open&&!db.rows.length,'cancel on close without resurrecting UI');
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack);try{await api('closeSample')}catch{}}
 await api('finish');
})();

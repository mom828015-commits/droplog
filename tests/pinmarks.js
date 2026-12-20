(async()=>{
 const log=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),wait=n=>new Promise(r=>setTimeout(r,n));
 const test=async(ok,name)=>{if(!ok)throw Error('FAIL '+name);await log('ok '+name)};
 const until=async fn=>{for(let i=0;i<120;i++){if(fn())return true;await wait(35)}return false};
 const seek=async t=>{const s=replayDesk;s.video.pause();studioGoto(s,t);await until(()=>!s.video.seeking);await wait(90)};
 const fail=async req=>{try{await api('clipPins',req);return false}catch{return true}};
 try{
  await ready;flightFx.halt?.(false);go(11);await loadClips();await wait(450);
  const [x,plain]=clipRows,req={slot:users.active,name:x.name},auto=JSON.stringify(await api('clipCues',req));
  await test(!!x&&!!plain&&JSON.parse(auto).length===3&&!(await api('clipPins',req)).length,'wing library and empty personal marks');
  await studioOpen(x);const s=replayDesk;
  await until(()=>s.video.readyState>=2);await seek(6.25);
  document.dispatchEvent(new KeyboardEvent('keydown',{key:'m',bubbles:true}));
  await test(await until(()=>s.pins.length===1)&&s.pins[0]===6250,'M stores paused position');
  await test(s.cues.length===4&&s.cues[1].manual&&s.current===1&&$('#rangeArt .handMark'),'sorted manual and automatic cues');
  await test($('#clipMoments [aria-current=true]').textContent.includes('手动标记'),'preserve keyboard control');
  await seek(6.38);await action('studio-pin');await test(s.pins.length===1,'deduplicate neighbouring key presses');
  await seek(12.3);$('[data-act="studio-pin"]').click();await test(await until(()=>s.pins.length===2),'mark using button');
  await test(s.fights.length===1&&s.fights[0].join(',')==='1,18','manual mark joins nearby highlights');
  await wait(360);await shot('marks');
  await api('resize',{w:800,h:570});await wait(330);await shot('marksSmall');
  const mark=$('#clipMoments [aria-current=true]').getBoundingClientRect(),panel=$('#clipMoments').getBoundingClientRect();
  await test(mark.top>=panel.top-1&&mark.bottom<=panel.bottom+1,'selected manual mark remains visible after resizing');
  await test($$('#clipMoments .handCue').every(e=>e.scrollWidth<=e.clientWidth+1&&e.firstElementChild.scrollWidth<=e.firstElementChild.clientWidth+1),'manual mark fits small player');
  $('[data-act="studio-unpin"][data-v="6250"]').click();
  await test(await until(()=>s.pins.join(',')==='12300'),'remove only one personal mark');
  await test(JSON.stringify(await api('clipCues',req))===auto,'detector sidecar remains intact');
  shut();await wait(180);await studioOpen(x);await until(()=>replayDesk.video.readyState>=2);
  await test(replayDesk.pins.join(',')==='12300','manual mark persists after closing');
  $('.handCue [data-index]').click();await wait(190);
  await test(replayDesk.video.currentTime>=9.25&&replayDesk.video.currentTime<10.4&&replayDesk.cues[replayDesk.current].manual,'manual cue with three seconds lead-in');
  await action('studio-edit');await test(replayDesk.edges.join(',')==='9.3,16.55','trim opens around selected mark');
  await action('studio-pin');await test(replayDesk.pins.length===1,'editing ignores M');shut();
  const add={...req,at:2000,add:true,expected:'12300'};
  for(const bad of [{slot:99},{at:18000},{at:-4},{at:12250},{add:false},{expected:''},{name:'../'+x.name},{name:x.name.replace('.mp4','.avi')}]){
   await test(await fail({...add,...bad}),'reject '+JSON.stringify(bad));
  }
  let pins=[12300];
  for(let n=0;n<7;n++)pins=await api('clipPins',{...add,expected:pins.join(','),at:500*n});
  await test(pins.length===8&&await fail({...add,at:4000,expected:pins.join(',')}),'cap at 8 personal markers');
  await studioOpen(plain);await until(()=>replayDesk.video.readyState>=2);await seek(4.85);await action('studio-pin');
  await test(replayDesk.cues.length===1&&replayDesk.cues[0].manual&&!$('[data-act="studio-quick"]').disabled,'manual-only file gains navigation');
  shut();await wait(260);
  accountEdit(-1);$('#acPlatform').value='PC';$('#acKind').value='name';$('#acPlayer').value='ShotAccount';$('#acLabel').value='Second';
  $('#acPlayer').dispatchEvent(new Event('input'));await saveAccountEdit($('#accountEdit'));await wait(230);
  await test(users.active!==0&&await fail(req)&&await fail({...req,slot:users.active}),'profile change rejects old owner and another library');
  await activate('switch',{slot:0});await wait(270);go(11);await loadClips();
  await test((await api('clipPins',req)).length===8,'back to original profile');
  await studioSample();await until(()=>replayDesk.video.readyState>=2);await seek(2.15);await action('studio-pin');
  await test(replayDesk.pins.length===1&&$('#clipMoments').innerText.includes('临时标记'),'sample has temporary notes');
  shut();await wait(100);await studioSample();await test(!replayDesk.pins.length,'temporary marker disappears on close');shut();
  await wait(250);await clipsAction('clip-trash',plain.name);await clipsAction('clip-confirm',plain.name);
  await test((await api('clipList')).length===1&&await fail({...req,name:plain.name}),'isolated delete removes source and pins from active player');
  await test(!window.diagnostic.length,'no runtime errors '+JSON.stringify(window.diagnostic));await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

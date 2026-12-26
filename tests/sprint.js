// Windows Graphics Capture -> native OCR -> ordinary recorder -> isolated SQLite.
// Only the CHECK build can open this generated, non-game test window.
(async()=>{
 const host=api,log=line=>host('trace',{line}),wait=ms=>new Promise(done=>setTimeout(done,ms));
 const scene=(text,band=0)=>host('matchScene',{text,band});
 const until=async(fn,timeout)=>{const end=performance.now()+timeout;while(!fn()&&performance.now()<end)await wait(16);return !!fn()};
 const test=async(ok,msg)=>{if(!ok)throw Error(msg);await log('ok '+msg)};
 const opts={mode:'排位',nickname:'TestPilot',position:'auto',legend:'',verify:true};
 let taps;
 const timeline=[];
 const results=[];
 try{
  await ready;$('#launch')?.remove();go(7);
  sessionState.allowed=await host('liveAccess',{enabled:true});
  const key=await host('sampleWindow');
  window.chrome.webview.addEventListener('message',({data:e})=>{
   if(e.evt==='frame'&&e.data.costs){
    const d=e.data;taps=d.costs;
    timeline.push([Math.round(performance.now()),d.lag,d.quick,d.lines.map(x=>x.text),taps.peeks,taps.triggered]);
    if(timeline.length>8)timeline.shift();
   }
  });
  for(const economy of [false,true]){
   await scene('~gameIDLE');taps=null;
   await startWatch(key,{...opts,economy});
   await test(await until(()=>watch.round?.written,4800),'live signed badge, low power = '+economy);
   await scene('~game',1);await wait(2150);
   await test(!db.rows.length||results.length>0,'a live badge does not create a result');
   const cost=taps,baseCount=db.rows.length;
   await scene('~bad',1);await wait(economy?960:640);
   await test(db.rows.length===baseCount&&!watch.pending,'ignore a signed entry cost');
   // Include touching glyphs, repeated negative scores, a thin
   // minus below NET RP, and a final transition straight to a new drop.
   const scores=[-31,144,-61,-34,35,-44,42,-34,-52,economy?-30:18];
   const spans=economy?[320,395,540,700,840]:[158,208,284,390,540];
   const cases=[];
   for(let i=0;i<scores.length;i++){
    const rp=scores[i],fence=watch.fence,old=watch.round?.key;
    await scene('~jump',2);
    if(!await until(()=>watch.fence!==fence,2700))throw Error('unseen drop cue '+i);
    await scene('~game',i%4);
    if(!await until(()=>watch.round?.written&&watch.round.key!==old,4000))throw Error('missing round '+i);
    await wait(40+((i*113)%330));
    if(i===9){
     // A moving background with no badge used to spend all the fast
     // retries just before the result appeared.
     await scene('~gameCOVER',0);await wait(2675);
    }else if(i>=5){await scene(i%2?'SQUAD ELIMINATED':'~bad',i%4);await wait(427+i*69)}
    const before=new Set(db.rows.map(r=>r.id)),t=performance.now(),value=signed(rp);
    const card=i%4===0?'@'+value:i%4===1?'比赛总结\n小队排名 #9\n本局 RP  '+value:
      i%4===2?'MATCH SUMMARY\nSQUAD PLACED #9\nNET RP\n'+value:'MATCH SUMMARY\nSQUAD PLACED #9\nRP CHANGE  '+value;
    await scene(card,i===9?2:i%4);await wait(i===9?(economy?340:185):spans[(i*3)%spans.length]);await scene(i===scores.length-1?'~jump':'~pause');
    const ms=Math.round(performance.now()-t);
    await until(()=>db.rows.some(r=>!before.has(r.id)),economy?1620:880);
    if(watch.writer)await watch.writer;
    const rows=db.rows.filter(r=>!before.has(r.id));
    if(rows.length>1||rows.some(r=>r.rp!==rp))throw Error('wrong sign, number or duplicate '+i);
    if(!rows.length)await log('MISS '+JSON.stringify({i,rp,ms,t:Math.round(t),timeline}));
    cases.push({rp,ms,id:rows[0]?.id,one:rows[0]?.id.startsWith('single_')});
   }
   await stopWatch();
   const disk=await host('load');
   const correct=cases.filter(c=>c.id&&disk.rows.some(r=>r.id===c.id&&r.rp===c.rp)).length;
   const summary={economy,total:cases.length,correct,single:cases.filter(c=>c.one).length,probes:cost?.peeks,fast:watch.quick||0};
   results.push(summary);
   await log('SPRINT '+JSON.stringify(summary));
   await test(disk.rows.length===baseCount+correct&&!disk.cfg.inbox?.length,'one durable result per captured game');
   // The ordinary path is kept on unsupported GPUs. Scheduling is measured
   // separately from correctness so the report shows missing short cards.
   await test(correct>=(cost?.available&&cost.peeks>0?8:1),'timed result coverage for this device');
  }
  await host('closeSample');await log('PASS');
 }catch(e){
  await log('ERROR '+e+' '+e.stack);
  if(watch.live)await stopWatch().catch(()=>{});
  await host('closeSample').catch(()=>{});
 }finally{await host('finish')}
})();

(async()=>{
 const host=api,log=line=>host('trace',{line}),pause=ms=>new Promise(r=>setTimeout(r,ms));
 const opt={nickname:'TestPilot',position:'auto',mode:'排位',legend:'',verify:true,economy:false};
 const until=async(fn,max=2700)=>{let end=Date.now()+max;do{if(fn())return true;await pause(40)}while(Date.now()<end);return false};
 let stage=-1;
 try{
  await ready;$('#launch')?.remove();go(7);
  const key=await host('sampleWindow');sessionState.allowed=await host('liveAccess',{enabled:true});
  window.chrome.webview.addEventListener('message',({data:e})=>{
   if(e.evt==='frame'&&stage>=0){
    const a=e.data,d=evaluateFrame(a,opt),cols=a.lines.map(l=>[l.text,l.below,l.dash]);
    log('LIVE '+JSON.stringify([stage,d,cols]));
   }
  });
  await startWatch(key,opt);await pause(880);
  const items=[['MATCH SUMMARY\nSQUAD PLACED #13\nNET RP\n-53',-53],['小隊排名 #7\n總計 RP\n+125',125],['比赛总结\n小队排名 #18\n本局 RP  -64',-64],['MATCH SUMMARY\nSQUAD PLACED #12\nRP CHANGE   -44',-44],['MATCH SUMMARY\nSQUAD PLACED #12\nNET RP\n•39',null]];
  const results=[];
  for(let i=0;i<items.length;i++){
   const tick=Date.now();stage=-1;
   await host('matchScene',{text:'YOU ARE THE JUMPMASTER',band:0});
   await until(()=>watch.fence>=tick,1600);await pause(80);
   const [text,value]=items[i],initial=db.rows.length,at=Date.now();stage=i;
   await host('matchScene',{text,band:0});
   if(value==null)await pause(1950);else await until(()=>db.rows.length>initial);
   const row=db.rows.length===initial?null:db.rows[0];
   results.push({i,value,rp:row?.rp??null,ms:Date.now()-at,ok:value==null?!row&&!(db.cfg.inbox||[]).length:row?.rp===value&&!!row.review});
  }
  await log('SPLITLIVE '+JSON.stringify(results));await stopWatch();await host('closeSample');
  if(results.some(r=>!r.ok))throw Error('Unresolved live results');
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await host('finish');
})();

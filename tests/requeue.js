(async()=>{
 const host=api,trace=line=>host('trace',{line}),pause=n=>new Promise(ok=>setTimeout(ok,n));
 const test=async(ok,n)=>{if(!ok)throw Error(n);await trace('ok '+n)};
 const rejects=async fn=>{try{await fn();return false}catch{return true}};
 const opts={nickname:'ValleyPilot',position:'auto',mode:'排位',legend:'',verify:true,economy:false};
 const line=(text,i=0,x=32,h=26,width=235)=>({text,x,y:40*i+16,h,right:x+width}),make=(...v)=>({width:1920,height:1080,lines:v.map((s,i)=>typeof s==='string'?line(s,i):s)});
 const total=n=>make('当前总 RP '+n,'准备就绪','商店'),bar=(value,tier='钻石 IV',cap=1000)=>({...make('挑战','商店','就绪'),lobby:{trusted:true,tier:ocrClean(tier),cap,value}});
 const badge=(rp,n=10)=>({...make(n+' 剩余小队数量'),badge:{rp}});
 const game=make('比赛总结',opts.nickname,'小队排名 #6','击杀 3','助攻 2','死亡 0','造成伤害 1095',maps[0],names[0]);
 const card=n=>make('MATCH SUMMARY','RANKED','本局 RP '+signed(n),'Cost of Entry -65 RP','Comfort');
 const jump=make('YOU ARE THE JUMPMASTER'),blank=make(),post=make('队长决定重新匹配','小队排名 #9');
 let w;
 const start=()=>{resetAuto('');w=watch;Object.assign(w,{opts,live:true,started:Date.now(),profile:db,slot:users.active})};
 const event=(z,slot=users.active,run=w.run)=>onAutoMessage({data:{evt:'frame',slot,run,data:structuredClone(z)}});
 const send=async(...zs)=>{for(const z of zs){await event(z);await pause(10)}};
 const two=z=>send(z,z);
 const stop=async()=>{await onAutoMessage({data:{evt:'ended',run:w.run,reason:'游戏窗口已关闭'}})};
 const saved=()=>host('load');
 const shot=async name=>{toastBox.classList.remove('on');await pause(265);await host('shot',{name})};
 const fits=()=> $('main').scrollWidth<=$('main').clientWidth+1&&(!modal.open||modal.scrollWidth<=modal.clientWidth+1);
 try{
  await ready;$('#launch')?.remove();await host('resize',{w:1380,h:900});go(0);start();
  api=(c,a)=>['confirmNext','hudResult'].includes(c)?Promise.resolve():host(c,a);
  const sequence=async({values,missing,base=14000,offset=0,section=false,change=false,waitSingle=false,stats=false,skip=false}={})=>{
   start();
   const anchor=section?bar:total,begin=Date.now(),before=db.rows.length,old=rankDrafts().length;
   await two(anchor(base));
   let balance=base;
   for(let i=0;i<values.length;i++){
    const v=values[i];balance+=v;
    await send(jump);
    await two(badge(v));
    if(missing.includes(i)){
     if(stats)await two(game);
     else if(waitSingle)await send(card(v),blank);
     else await send(post);
    }else await two(card(v));
   }
   const chain=w.series;
   if(skip)await send(jump,post);
   const point=change?bar(balance,'钻石 III'):anchor(balance+offset);
   await send(point);
   await test(!w.reconciled,'one lobby sample is not enough');
   await two(point);
   const rows=db.rows.filter(x=>x.at>=begin),extra=rows.filter(x=>sourceLabel(x).includes('连排核对'));
   const out={chain,rows,extra,n:db.rows.length-before,drafts:rankDrafts().length-old,found:w.reconciled||0};
   await stop();await pause(13);return out;
  };
  for(const missing of [[0],[1],[2]]){
   const z=await sequence({values:[-48,108,-48],missing});
   await test(z.n===3&&z.found===1&&z.extra.length===1&&z.extra[0].review&&z.drafts===0,'exactly one missing game '+missing);
   await test(z.rows.map(v=>v.rp).join(',')==='-48,108,-48','chronology and equal negatives remain separate');
   await test(z.rows[2-missing[0]].id===z.extra[0].id,'backfill keeps original game time '+missing);
   const db2=await saved();
   await test(!!db2.rows.find(v=>v.id===z.extra[0].id)&&!!db2.cfg.rankEvidence.find(v=>v.id===z.extra[0].id&&v.chain),'committed to SQLite '+missing);
  }
  const tier=await sequence({values:[56,-36],missing:[1],section:true,base:220});
  await test(tier.found===1&&tier.extra.length===1&&tier.extra[0].rp===-36&&sourceLabel(tier.extra[0]).includes('同段'),'same tier, same cap');
  const partial=await sequence({values:[42,-32],missing:[0],stats:true});
  await test(partial.found===1&&partial.n===2&&partial.extra[0].rp===42&&partial.extra[0].damage===1095,'complete existing stats without a duplicate');
  const sum=await sequence({values:[-42,42],missing:[1]});
  await test(sum.found===1&&sum.n===2&&sum.extra[0].rp===42,'net zero across two games is not zero for each game');
  const again=await sequence({values:[-39,50,18],missing:[0,2]});
  await test(!again.found&&again.n===1&&again.drafts===2,'two missing results remain separate drafts');
  const single=await sequence({values:[68,-45],missing:[1],waitSingle:true});
  await test(!single.found&&single.n===2,'a lone score is not used to fill another game');
  for(const o of [{offset:1},{section:true,base:280,change:true},{section:true,base:21},{skip:true}]){
   const bad=await sequence({values:[-45,77],missing:[0],...o});
   await test(!bad.found&&!bad.extra.length&&bad.n===1&&bad.drafts===1,'reject ambiguous series '+JSON.stringify(o));
  }
  await test(!parseLines(make('本局 RP +1厶1').lines).data.rp,'internal corruption cannot be a one-digit score');
  start();
  const seen=db.rows.length,conflicts=db.cfg.inbox?.length||0;
  await send(jump);await two(badge(-33));await send(card(-32),card(-41),blank);
  await test(db.rows.length===seen&&db.cfg.inbox?.length===conflicts+1&&db.cfg.inbox[0].kind==='conflict'&&db.cfg.inbox[0].reason.includes('-32')&&db.cfg.inbox[0].reason.includes('-41'),'two different unconfirmed frames stay in review');
  await send(jump);await two(badge(-41));await send(card(-33),card(-41),card(-41),blank);
  await test(db.rows.length===seen+1&&db.rows[0].rp===-41,'repeated explicit result wins over a transitory value');
  await send(jump);await two(badge(-44));
  const first=structuredClone(game); first.lines.push(line('本局 RP +47',9));
  await send(first,game,game,blank);
  await test(db.rows.length===seen+2&&db.rows[0].rp===47&&db.rows[0].damage===1095,'retain a short RP field while the stats page stays up');
  await send(jump);
  const n=rankDrafts().length;
  await send(make('17 SQUADS LEFT'),make('16 SQUADS LEFT'));
  await test(!rankDrafts().slice(0,1).some(r=>r.key===w.round?.key)&&!!w.round&&n===rankDrafts().length,'squad counts cannot produce any score');
  await send(card(-27),blank);
  await test(db.rows.length===seen+3&&db.rows[0].rp===-27&&db.rows[0].review&&db.rows[0].id.startsWith('single_'),'drop plus repeated squads can group a single explicit result');
  await send(jump);await two(make('8 SQUADS LEFT','SPECTATING'));
  await test(!w.round,'spectator counter cannot anchor a game');
  await stop();
  const clock={},stamp=Date.now();
  const a=sampleTime(clock,{sampled:520,lag:207},stamp),b=sampleTime(clock,{sampled:660,lag:67},stamp);
  await test(b-a===140&&sampleTime(clock,{sampled:560,lag:7},stamp)===null,'batched frame ordering and rejection of stale frames');
  await test(!parseLines(make('TOTAL RP +1厶1').lines).data.rp,'a corrupted number cannot yield a shorter result');
  // Two physical HUD reads and two complete personal summaries can
  // corroborate an OCR minus. Simulate captured timestamps, not keystrokes.
  const dashTotal=(label='本局 RP',sign='．')=>{
   const z=structuredClone(game);
   z.lines.push({...line(label+' '+sign+' 48',9),dash:true});
   return z;
  };
  const variants=['match','english','mismatch','spectator','another round','wrong name','one badge','one summary','option off','stale','conflicting HUD','text only','entry fee','unconfirmed sign','inline repair','other label','duplicate frame','earlier total','zero badge'];
  for(const reason of variants){
   await pause(12);start();
   w.opts={...opts,verify:reason!=='option off'};
   const before=new Set(db.rows.map(r=>r.id)),ok=reason==='match'||reason==='english';
   let stamp=0;
   const show=async(z,advance=52)=>{stamp+=advance;await send({...z,sampled:stamp})};
   await show(jump);
   const corner=badge(reason==='mismatch'?-49:reason==='zero badge'?0:-48);
   await show(corner);
   if(reason!=='one badge')await show(corner,reason==='duplicate frame'?0:52);
   if(reason==='stale'&&w.lossBadge)w.lossBadge.at-=13000;
   if(reason==='spectator')await show(make('SPECTATING PLAYER'));
   if(reason==='another round')await show(jump);
   if(reason==='earlier total')await show(card(-31));
   if(reason==='conflicting HUD'){
    const both=badge(-48);both.lines.push({...line('-45 RP',2,1750,20,95),y:107});await show(both);
   }
   const screen=reason==='english'?dashTotal('NET RP','一'):dashTotal();
   if(reason==='wrong name')screen.lines[1].text='AnotherPilot';
   if(reason==='text only')screen.lines=screen.lines.slice(0,2).concat(screen.lines.at(-1));
   if(reason==='entry fee')screen.lines.push(line('Cost of Entry -48 RP',10));
   if(reason==='unconfirmed sign')screen.lines.at(-1).dash=false;
   if(reason==='inline repair')screen.lines[9]={...line('本局 RP',9),below:-48};
   await show(screen);
   if(reason!=='one summary')await show(reason==='other label'?dashTotal('净 RP'):screen);
   await stop();
   const disk=await saved(),found=disk.rows.filter(r=>!before.has(r.id));
   await test(ok?found.length===1&&!found[0].review&&found[0].rp===-48&&found[0].damage===1095:!found.some(r=>!r.review),'localized loss check / '+reason);
  }
  await trace('PASS');
 }catch(e){await trace('ERROR '+e+' '+e.stack+' '+JSON.stringify({status:w?.status,error:w?.error,queue:w?.readings?.length,rows:db.rows.map(r=>r.rp),drafts:rankDrafts().map(d=>d.rp),inbox:db.cfg.inbox?.length,series:w?.series,reconciled:w?.reconciled}))}
 finally{api=host;await host('finish')}
})();

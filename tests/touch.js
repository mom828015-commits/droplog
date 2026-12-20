(async()=>{
 const trace=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),wait=n=>new Promise(r=>setTimeout(r,n));
 const test=async (v,msg)=>{if(!v)throw Error('FAIL '+msg);await trace('ok '+msg)};
 const row=(id,rp,i,review=true)=>({id,at:Date.now()-i*600000,map:maps[0],legend:names[0],mode:'排位',damage:200+i*357,rp,review,origin:'manual',note:'测试 '+id,kills:i,deaths:1,assists:0,tag:'',place:i*2+1});
 const settle=async()=>{await wait(110);for(let i=0;i<80&&busy;i++)await wait(20)};
 const clickUndo=async()=>{const b=$('.undoRecent');if(!b)throw Error('undo missing');b.click();await settle()};
 const loaded=async id=>(await api('load')).rows.find(v=>v.id===id);
 try{
  await ready;flightFx.halt?.(false);
  await test(!real&&!db.rows.length&&gamePresent===false,'isolated empty profile');
  const rows=[row('pending42',83,0),row('pending43',-52,1),row('real44',1,2,false)];
  await save({rows},'');reviewPending();await wait(210);
  $('#reviewQueue [data-act="desk-next-review"]').click();await settle();
  await test(!!$('.undoRecent')&&!db.rows[0].review&&!!$('#reviewQueue')&&!(await loaded('pending42')).review,'confirm writes exactly one row');
  await wait(300);await shot('undo');await clickUndo();
  await test((await loaded('pending42')).review&&db.rows.filter(r=>r.review).length===2&&!recentChange,'undo confirmation persisted once');
  shut();record('real44');const del=$('[data-act="remove"]');del.click();del.click();await settle();
  await test(!await loaded('real44')&&!!$('.undoRecent'),'confirmed delete stored');
  await clickUndo();const back=await loaded('real44');
  await test(back.note===rows[2].note&&back.at===rows[2].at&&back.rp===1&&!back.review,'undo delete restores fields');
  await removeLoggedGame('real44');await save({rows:[{...rows[2],rp:250}]},'',true);
  await undoRecent();await test((await loaded('real44')).rp===250&&!recentChange,'do not reverse over newer content');
  await removeLoggedGame('real44');const stale=recentChange;
  await save({cfg:{...db.cfg,hideGuide:true}},'',true);await test(!canReverse(stale),'revision invalidates old undo');
  await undoRecent();await test(!await loaded('real44'),'old undo does not resurrect removed row');
  await save({rows:[rows[2]]},'');await removeLoggedGame('real44');
  const old=recentChange;
  accountEdit(-1);$('#acPlatform').value='PC';$('#acKind').value='name';$('#acPlayer').value='TestAccount';$('#acLabel').value='对照档案';
  $('#acPlayer').dispatchEvent(new Event('input'));await saveAccountEdit($('#accountEdit'));await wait(190);
  await test(users.active!==0&&!recentChange&&!canReverse(old),'new account clears old undo capability');
  await undoRecent();await test(!(await api('load')).rows.length,'new account stays empty');
  await activate('switch',{slot:0});await settle();
  await test(!db.rows.find(r=>r.id==='real44')&&db.rows.length===2,'returning keeps intended deletion');
  await hudDialog();await wait(310);$('#hudPin').value='4';$('#hudPin').dispatchEvent(new Event('change'));await wait(310);
  await test($('.hudExample img').style.bottom==='8%'&&$('.hudExample img').style.left==='3%','overlay preview reaches bottom left');
  $('[data-hud-size="1"]').click();await wait(245);await test($('[data-hud-size="1"]').getAttribute('aria-pressed')==='true','layout change preview');shut();
  if(!deskAssetFree){
   go(9);await wait(780);ringChoose(ringCurrent().slice(0,2));await wait(40);
   await test(!!ring.pick&&!ring.answer&&!$('#rnSide .rnTitle.positive'),'pin does not expose answer');
   await ringAction('ring-submit');await wait(180);
   await test(ring.answer&&db.cfg.ringLog.length===1&&$('#rnSide .rnTitle'),'one answer and complete visual result');
   if(flightFx.level===2)await test(!!$('.rnScreen .fxMap')&&getComputedStyle($('.rnScreen .fxMap')).pointerEvents==='none','short, click-through result overlay');
   await shot('ringReveal');await wait(740);await test(!$('.fxMap'),'ring overlay removed');
   go(13);await wait(560);await dropAction('dz-poi','1');await wait(105);
   await test(dzPoi()===1&&$('#dzMap')&&(!$('.fxMap')||getComputedStyle($('.fxMap')).pointerEvents==='none'),'drop highlight does not intercept map gestures');
   if(dz.paths.length){await dropAction('dz-path','0');await wait(140);await shot('route')}
   await wait(800);await test(!$('.fxMap'),'drop overlay removed');
   applyGamePresence(true);await test(!$('#dzMap')&&!$('#rnCanvas')&&!$('.fxMap'),'in-game practice stays unavailable');
   applyGamePresence(false);go(0);
  }
  await wait(940);await test(!flightFx.active.size&&!window.diagnostic.length,'no persistent animation or errors '+JSON.stringify(window.diagnostic));
  await trace('PASS');
 }catch(e){await trace(String(e)+' '+e.stack)}
 await api('finish');
})();

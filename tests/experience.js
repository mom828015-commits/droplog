(async()=>{
 const log=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),pause=n=>new Promise(r=>setTimeout(r,n));
 const test=async (ok,n)=>{if(!ok)throw Error('FAIL '+n);await log('ok '+n)};
 const rejects=async f=>{try{await f();return false}catch{return true}};
 const phone=async (w,h)=>{await api('resize',{w,h});await pause(110)};
 const fit=(box=modal)=>box.scrollWidth<=box.clientWidth+1;
 const until=async fn=>{for(let i=0;i<70;i++){if(fn())return true;await pause(35)}return false};
 try{
  const opening=$('#launch');
  if(opening){for(const a of opening.getAnimations({subtree:true})){a.pause();a.currentTime=750}}
  await ready;
  if(opening&&opening.isConnected){await shot('opening');opening.dispatchEvent(new PointerEvent('pointerdown'))}
  await test(!$('body>#launch'),'skip intro without taking an action');await pause(320);
  await test(!watch.live&&!await api('liveAccess'),'no recording or live access on boot');
  await test(await api('motionGet')==='21'&&flightFx.value==='21','normal motion on new device');
  await test(await rejects(()=>api('motionSave',{value:'33'}))&&await rejects(()=>api('motionSave',{value:'21\n'})),'invalid motion ignored');
  prefsPanel();await action('fx-panel');await pause(830);await shot('motion');
  await test(!!$('#flightDemo .paperBird')&&fit(),'local preview fits');
  await action('fx-pick','1');await test(await api('motionGet')==='11'&&$('#flightIntro').disabled,'light motion is persisted');
  await action('fx-pick','0');await test(await api('motionGet')==='01'&&flightFx.level===0,'motion off persisted');
  shut();go(3);go(0);go(2);await pause(70);
  await test(!document.getAnimations().length&&!flightFx.active.size,'zero animation in static mode');
  motionPanel();await action('fx-pick','2');$('#flightIntro').click();await until(()=>!flightFx.pending);
  await test(await api('motionGet')==='20','switch off only the opener');
  $('#flightIntro').click();await until(()=>!flightFx.pending);shut();
  go(0);await pause(820);await shot('first');
  go(3);go(0);go(7);go(2);go(3);go(0);
  backgroundMode(true);await pause(55);
  await test(flightFx.level===0&&!document.getAnimations().length&&uiClock===0,'cancel motion on game focus');
  backgroundMode(false);go(0);
  await test(flightFx.level===(fxPref.matches?0:2),'restore preferred level');
  await sessionSetup();await test(await until(()=>$('#flightStrip')._paint),'advisory check responds');
  const details=await api('recordingSetup');await log('SETUP '+JSON.stringify(details));
  await test($('#flightList').children.length===2,'no missing encoder warning if video is off');
  $('#deskVideo').click();$('#flightStrip').open=true;await pause(220);
  await test($('#flightList').children.length===4&&$('#deskAudio').checked&&!$('#deskMic').checked,'conditional video and space checks');
  await test(!await api('liveAccess')&&!watch.live&&!sessionState.armed,'check never enables capture');await shot('setupOpen');shut();
  const good={window:true,ocr:true,language:'zh-Hans-CN',freeMiB:12000,ffmpeg:true,libraryMiB:0};
  await test(flightReadings(good,true).every(r=>r.status===1),'supported local capabilities');
  await test(flightReadings(null,true).every(r=>r.status===0),'unknown status is not success');
  await test(flightReadings({...good,ffmpeg:false,freeMiB:500,libraryMiB:5120},true).filter(r=>r.status===-1).length===3,'detect missing encoder and both capacity limits');
  await test(flightReadings({...good,libraryMiB:4608},true,{good:false,bad:false}).filter(r=>r.status===0).length===2,'early warning and no auto-trigger');
  await test(flightReadings({...good,ocr:false},false).find(r=>r.key==='ocr').status===-1,'no text engine');
  await flightPanel();await pause(230);await shot('setup');shut();
  const now=+new Date(2026,11,1,0,1);
  const row=(rp,i,data={})=>({mode:modes[0],at:now-i*1000,rp,id:'e'+i,...data});
  const sheet=[row(111,-10),row(90,0,{review:true}),row(70,1,{mode:modes[1]}),row(0,2),row(-20,3),row(-20,4),row(null,5),row(110,60),row(60,61)];
  const today=rpSeries(sheet,0,now),recent=rpSeries(sheet,6,now);
  await test(today.net===70&&today.n===4&&today.review===1&&today.points.length===5,'today includes midnight, zero, repeats, excludes pending and future');
  await test(today.points.map(p=>p.net).join(',')==='110,110,90,70,70'&&today.points[1].delta===null,'known cumulative net only');
  await test(recent.net===130&&recent.best===1&&recent.worst===4,'cross midnight history, ties prefer newest');
  await test(rpSeries([row(null,0)],0,now).net===null&&rpSeries([row(0,0)],0,now).net===0,'gap is not a zero');
  await phone(1440,900);go(0);await pause(560);
  demo();await pause(600);await shot('demo');
  await test($$('.today .stats .stat').length===4&&$$('.today .scoreChip').length>0&&!!$('.today [data-act="rp-book"]'),'populated daily summary plus clickable score strip');
  rpBook(2);await pause(450);await shot('rpbook');
  await test($$('.rpPoint').length===db.rows.filter(r=>r.mode===modes[0]).length,'one point per confirmed ranked match');
  $('#rpSlider').value='0';$('#rpSlider').dispatchEvent(new Event('input'));
  await test($('[data-act=rp-prev]').disabled&&$('.rpPoint.selected').dataset.rpPos==='0','slider reaches first result');
  await action('rp-next');await action('rp-next');const target=$('#scoreBook')._d.points[2].row.id;
  await action('rp-detail',target);await test(!!$('#deskMatch')&&!!$('[data-act=rp-return]'),'selected match opens');
  $('[data-act=rp-return]').click();await pause(110);await test($('#scoreBook')._selected===2,'back preserves selected result');shut();
  db.rows=Array.from({length:360},(_,i)=>({...db.rows[0],id:'day'+i,rp:i%16===6?null:i%3?1234:-97,at:Date.now()-i}));
  const many=rpSeries(db.rows,0,Date.now()+1000);
  await test(many.points.length===360,'same-day large batch');
  for(const [w,h] of [[800,570],[1024,670],[1366,768],[1920,1080]]){
   await phone(w,h);go(0);await pause(280);
   if(w===800){await shot('many');await log('FIT '+JSON.stringify(['main','#view','.scoreDots','.deskRoot','.deskToday','.deskHero'].map(s=>[s,$(s).scrollWidth,$(s).clientWidth]))+' '+JSON.stringify($$('main *').filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).slice(0,12).map(e=>[e.className,e.scrollWidth,e.clientWidth])))}
   await test(fit($('main'))&&$('.scoreDots').scrollWidth<=$('.scoreDots').clientWidth+1,'RP chip strip fits '+w);
   rpBook(0);await pause(300);const box=$('#scoreBook');
   await test(fit()&&$$('.rpPoint').length===50&&box._selected===359&&$('.rpPoint.selected').dataset.rpPos==='359','full-day paging '+w);
   for(const i of [0,49,50,123,356]){rpSelect(box,i);await test($('.rpPoint.selected').dataset.rpPos===String(i)&&!$('.rpGraph').outerHTML.includes('NaN'),'retained chart at '+i+' / '+w)}
   if(w===800){await shot('rpSmall');await test($('#rpLine').getBoundingClientRect().bottom<modal.getBoundingClientRect().bottom,'details visible without scrolling')}
   shut();motionPanel();await pause(100);await test(fit(),'motion settings fit '+w);shut();
  }
  await demo();await pause(920);
  await test(!real&&db.rows.length===0&&!watch.live&&!await api('liveAccess'),'preserve actual empty profile');
  await log('ANIM '+JSON.stringify([...new Set([...flightFx.active,...document.getAnimations()])].map(a=>[a.playState,a.effect?.target?.className,a.effect?.target?.id,a.transitionProperty,a.animationName])));
  await test(flightFx.active.size===0&&!document.getAnimations().length,'no lingering animation');
  await test(!window.diagnostic.length,'no runtime errors '+JSON.stringify(window.diagnostic));await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

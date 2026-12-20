(async()=>{
 const log=line=>api('trace',{line:String(line)}),shot=name=>api('shot',{name}),wait=n=>new Promise(r=>setTimeout(r,n));
 const test=async(ok,label)=>{if(!ok)throw Error('FAIL '+label);await log('ok '+label)};
 const size=async(w,h)=>{await api('resize',{w,h});await wait(280)};
 const until=async fn=>{for(let n=0;n<175;n++){if(fn())return true;await wait(35)}return false};
 const read=()=>until(()=>$('#scoreTrial')&&!$('#scoreTrial')._reading);
 const fits=()=>modal.scrollWidth<=modal.clientWidth+1&&$$('.trialScore').every(b=>b.scrollWidth<=b.clientWidth+1);
 try{
  await ready;flightFx.halt?.(false);const initial=JSON.stringify(db.rows);
  go(7);await wait(290);
  $('[data-act="auto-test"]').click();
  await test(await read(),'offline OCR run complete');
  await log('DETAIL '+$('#trialStatus').textContent+' '+$('.trialCards').innerText.replaceAll('\n',' / '));
  await test($$('.readGood').length===3&&$('#trialStatus').textContent.includes('识别通过'),'both signed totals and game summary pass');
  $$('.trialScore')[1].click();await wait(320);
  await test($('.trialPicture p').textContent.includes('读到 -48 RP')&&fits(),'inspect recovered minus');
  await shot('readScores');$$('.trialScore')[2].click();await wait(290);
  await test($('.trialPicture p').textContent.includes('伤害 1234'),'also inspect personal stats');
  await size(800,570);await shot('readSmall');await test(fits()&&modal.scrollHeight<=modal.clientHeight+2,'small trial panel');
  const bad=[trialGrade(2,{type:'game',place:3,kills:5,damage:1234,deaths:0,rp:75}),trialGrade(0,null),trialGrade(1,{type:'rp',rp:48})];
  await test(bad.every(x=>!x.good),'reject wrong sign, missing number, wrong death count');
  shut();await flightPanel();
  $('[data-act="flight-read"]').click();await test(await read(),'quick inline run');
  $$('.trialScore')[2].click();await wait(220);
  await test(!!$('#flightFull')&&!$('.trialDetail').hidden&&fits(),'individual details inside setup');
  await size(1366,900);await shot('setupResult');shut();
  await sessionSetup();
  const alias=$('#deskAlias');alias.value='SavedValue';alias.dispatchEvent(new Event('input'));
  $('#flightStrip').open=true;$('#deskVideo').click();$('[data-act="flight-read"]').click();
  await test(await read()&&alias.value==='SavedValue'&&$('#deskVideo').checked&&!$('#deskMic').checked&&fits(),'keep form values during preflight');shut();
  await test(!await api('liveAccess')&&!watch.live&&!sessionState.armed,'no live access');
  const pending=selfCheck();shut();await pending;
  await test(!modal.open&&!$('#scoreTrial')?.isConnected||!modal.open&&!$('#scoreTrial')?._reading,'closing while reading never reopens dialog');
  backgroundMode(true);await selfCheck();await test(!modal.open,'game focus blocks new self-test');backgroundMode(false);
  await test(JSON.stringify(db.rows)===initial,'no data changes');
  await test(!window.diagnostic.length,'no JS errors '+JSON.stringify(window.diagnostic));await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

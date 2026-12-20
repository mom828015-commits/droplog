(async()=>{
 const log=line=>api('trace',{line:String(line)}),wait=n=>new Promise(r=>setTimeout(r,n)),test=async(ok,n)=>{if(!ok)throw Error('FAIL '+n);await log('ok '+n)};
 try{
  const initial=document.body.dataset.appearance,first=flightFx.level,had=!!$('#launch'),os=fxPref.matches;
  const choices=['21','00','11','20'],index=choices.indexOf(initial),next=choices[(index+1)%4];
  await log('START '+(index+1)+' '+initial);
  await test(index>=0&&first===(os?0:+initial[0]),'initial mode before async state '+initial);
  await test(had===(initial==='21'&&!os),'launch decision and system setting '+initial);
  if(had){
   window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   await test(!$('#launch')&&!flightFx.halt,'keyboard closes launch');
  }
  await ready;await test(initial===await api('motionGet')&&flightFx.value===initial,'read back preference after restart '+initial);
  await test(!watch.live&&!sessionState.armed&&!await api('liveAccess'),'no access after restart '+initial);
  go(3);go(7);go(0);
  if(os||initial==='00'){
   await wait(30);await test(!document.getAnimations().length&&!flightFx.active.size,'off also blocks CSS');
  }else if(initial==='11'){
   const active=[...flightFx.active];await test(active.length>0&&active.every(a=>a.effect.getTiming().duration<=100&&!a.effect.getKeyframes().some(f=>f.transform)),'light uses short fades');
  }else{
   await test(flightFx.active.size>0,'manual navigation animated');
  }
  backgroundMode(true);await wait(80);
  await test(!flightFx.level&&!document.getAnimations().length&&!flightFx.active.size&&!uiClock,'game pause stops active transitions');
  backgroundMode(false);await wait(120);await test(flightFx.level===first,'return from game to saved mode');
  motionPanel();
  await test($('#flightIntro').checked===(initial[1]==='1')&&$('#flightIntro').disabled===(initial[0]!=='2'),'preference panel matches disk');
  await fxSave(next);shut();
  await test(await api('motionGet')===next,'persist '+next+' for next launch');
  await wait(530);
  await test(!flightFx.active.size&&!window.diagnostic.length,'idle after close without errors');
  await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

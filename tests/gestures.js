(async()=>{
 const log=line=>api('trace',{line:String(line)}),test=async(ok,label)=>{if(!ok)throw Error('FAIL '+label);await log('ok '+label)};
 const wait=n=>new Promise(r=>setTimeout(r,n)),shot=name=>api('shot',{name});
 const until=async fn=>{for(let i=0;i<140;i++){if(fn())return true;await wait(40)}return false};
 const drag=async(el,seconds,lift=true)=>{
  const box=el.getBoundingClientRect(),x=box.x+box.width/2,y=box.y+box.height/2;
  const move=$('.studioScrub').getBoundingClientRect().width*seconds/replayDesk.duration;
  const mouse=(kind,d)=>api('testPointer',{kind,x:x+d,y});
  await mouse('mousePressed',0);await wait(35);
  await test(!!replayDesk.drag&&el.hasPointerCapture(replayDesk.drag.id),'pointer captured by '+el.id);
  for(let i=1;i<=5;i++)await mouse('mouseMoved',move*i/5);
  if(lift)await mouse('mouseReleased',move);
  await wait(130);
 };
 const key=(el,k,shiftKey=false)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,shiftKey,cancelable:true}));
 try{
  await ready;flightFx.halt?.(false);
  await api('resize',{w:1280,h:800});go(11);await wait(480);
  await studioSample();const s=replayDesk,v=s.video;
  await test(await until(()=>v.currentTime>.35),'play sample');
  if(flightFx.level===2){
   await test(await until(()=>s.motion?.length===2),'smooth playhead active');
   v.playbackRate=1.5;await wait(200);
   await test(s.motion.every(a=>a.playbackRate===1.5&&Math.abs(a.currentTime-v.currentTime*1000)<155),'sync playback rate and position');
  }
  v.pause();v.currentTime=4.1;await wait(180);
  await test(!s.motion&&!s.root.classList.contains('studioSmooth'),'pause releases effect');
  await action('studio-edit');await wait(320);
  const a=$('#grip0'),b=$('#grip1');
  await test(s.edges[1]===8.25&&s.edges[0]===1&&!a.hidden&&!b.hidden,'A and B visible');
  await drag(a,2.25);await log('EDGES '+s.edges);
  await test(Math.abs(s.edges[0]-3.25)<.04&&Math.abs(v.currentTime-s.edges[0])<.04&&!s.drag,'drag start and seek');
  await drag(b,-2.5);
  await test(Math.abs(s.edges[1]-5.75)<.04&&Math.abs(v.currentTime-s.edges[1])<.04,'drag end previews final frame');
  await shot('grips');
  const oldA=s.edges[0],oldB=s.edges[1];key(a,'ArrowRight');key(b,'ArrowLeft',true);
  await test(Math.abs(s.edges[0]-oldA-.01)<.001&&Math.abs(s.edges[1]-oldB+.5)<.001,'keyboard fine and coarse steps');
  key(a,'End');await test(Math.abs(s.edges[1]-s.edges[0]-.5)<.001&&s.cutValid,'cannot cross end');
  key(a,'Home');key(b,'End');await wait(100);
  await test(s.edges.join(',')==='0,18'&&a.getBoundingClientRect().right<=b.getBoundingClientRect().left,'full bounds');
  await api('resize',{w:800,h:570});await wait(320);await drag(b,-11.2);
  await test(Math.abs(s.edges[1]-6.8)<.05&&s.cutValid&&modal.scrollWidth===modal.clientWidth,'resized mapping');
  await drag(a,9.1);
  await test(s.cutValid&&Math.abs(s.edges[1]-s.edges[0]-.5)<.001&&a.getBoundingClientRect().right<=b.getBoundingClientRect().left,'drag clamped to half second');
  key(a,'Home');key(b,'End');v.currentTime=5.27;await wait(180);
  key(document,'i');v.currentTime=8.42;await wait(180);key(document,'o');await wait(100);
  await test(s.edges.join(',')==='5.27,8.42','I and O use playhead');
  await action('studio-repeat');await wait(190);await test(!!s.loop&&!v.paused,'loop preview');
  await drag(a,.2,false);backgroundMode(true);await wait(120);
  await test(!s.drag&&!s.loop&&v.paused&&!s.motion&&!s.alarm,'game focus cancels drag, clock and compositor work');
  backgroundMode(false);shut();await wait(300);
  await test(!document.getAnimations().length&&!replayDesk,'close releases player and effects');
  await test(!window.diagnostic.length,'no runtime errors '+JSON.stringify(window.diagnostic));await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

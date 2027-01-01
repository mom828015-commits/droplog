(async()=>{
 const w=window.chrome.webview,send=s=>w.postMessage(s),log=x=>send('qa:'+x),wait=ms=>new Promise(ok=>setTimeout(ok,ms)),q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const msg={};w.addEventListener('message',({data:e})=>{msg[e.kind]=e});
 const waitFor=async(test,m=3900)=>{const a=performance.now();while(!test()&&performance.now()-a<m)await wait(36);return test()};
 const shot=async name=>{await wait(420);send('shot:'+name);if(!await waitFor(()=>msg.shot?.name===name))throw Error('screenshot '+name)};
 let n=0;
 function ok(v,k){if(!v)throw Error(k);n++;log('OK '+k)}
 try{
  const ready=await waitFor(()=>window.qaBridge||q('#failure:not([hidden])'),7800);
  if(!window.qaBridge)throw Error('startup '+q('#failure code').textContent+' '+(ready?'':'timeout'));
  const a=window.qaBridge,{command:cmd,config:c,B,arena,input,navigate:go}=a;
  await waitFor(()=>input.view);ok(!!input.view,'WebView shared buffer available');
  const native=new a.Input();native.setBuffer(input.view.buffer);
  const packet=native.read({...c,device:3});
  ok(packet.slot===2&&packet.source==='XInput'&&packet.mask===4&&packet.buttons===(B.a|B.rb|B.lt|B.rt),'C# native packet and JS buttons agree');
  ok(packet.lx===-1&&packet.ly===1&&packet.ry===-.375&&Math.abs(packet.rx-.5)<.001&&Math.round(packet.rt*255)===213,'signed sticks and trigger pressure cross the native bridge');
  log('shape '+innerWidth+'x'+innerHeight+' buffer '+!!input.view);
  ok(a.view()==='home'&&all('.tile').length===6,'six cards');
  await shot('home');
  {
   const before=JSON.stringify(c),oldBody=c.body,oldOutfit=c.outfit;
   const bench=a.workshop;
   const see=async()=>{
    const valid=()=>!bench.exhibit?.dirty&&q('#exRead')?.innerText;
    if(!await waitFor(valid,3700))throw Error('no inspection frame '+(q('#failure code')?.textContent||''));
   };
   const display=()=>q('#exView').getContext('2d');
   const action=x=>cmd('bench:ex:'+x);
   const fit=sel=>{const el=q(sel);return el.scrollWidth<=el.clientWidth+2&&el.scrollHeight<=el.clientHeight+2};
   go(B.ls);ok(q('.seeModel')&&a.view()==='armory','open gallery entry from home');
   cmd('bench:gun:0');cmd('bench:lens:0');
   const plan=JSON.stringify(bench.t);
   go(B.ls);await see();
   const room=bench.exhibit;
   ok(!!room&&all('.exViews button').length===8&&q('#exView').width>300,'six angles and two aim views');
   ok(q('.exSpec h2').innerText.includes('R-99')&&room.stage.asset.root.children.length,'inspection starts with the current gun');
   await shot('modelGun');
   const cache=room.stage.asset;
   const seq=arena.r.info.render.frame;
   for(let i=0;i<240;i++)room.refresh(.15,1/120,-.11);
   ok(arena.r.info.render.frame===seq,'no additional graphics passes on idle drift');
   room.refresh(.8,.04,.49);
   ok(room.place===-1&&room.az!==-66&&room.el!==13,'inspect both stick axes');
   for(let i=0;i<6;i++){
    action('view:'+i);await see();
    ok(room.place===i&&room.stage.asset===cache&&all('.exViews [aria-pressed=true]').length===1,'rotate without rebuilding angle '+i);
   }
   go(B.rt);ok(room.scale>1,'controller detail zoom');
   go(B.lt);ok(room.scale===1,'controller reverse zoom');
   q('#exView').dispatchEvent(new WheelEvent('wheel',{deltaY:-200}));
   ok(room.scale>1,'inspection wheel zoom');action('reset');
   go(B.a);ok(room.spin,'turntable begins');await wait(240);
   go(B.a);ok(!room.spin&&room.az!==-66,'turntable stops after a rotation');
   const oldAspect=arena.hand.aspect,oldLens=arena.cam.aspect,oldBox=arena.box;
   go(B.ls);await see();ok(room.pov&&room.place===7&&room.stage.pov.g.zoom===1,'first-person ADS');
   ok(arena.hand.aspect===oldAspect&&arena.cam.aspect===oldLens&&arena.box===oldBox,'separate aim preview restores camera ratios');
   const snapshot=display().getImageData(Math.floor(room.canvas.width/2)-3,Math.floor(room.canvas.height/2)-3,6,6);
   ok(snapshot.data.some((v,i)=>i%4!==3&&v>55),'reticle region has pixels');
   await shot('modelADS');go(B.a);await see();
   ok(room.place===6&&room.stage.pov.g.zoom===0,'first-person hip');await shot('modelHip');
   go(B.down);await see();ok(room.c.optic!==0&&room.stage.pov.g.c.optic===room.c.optic,'change sight on live preview');
   go(B.rb);await see();go(B.lb);await see();ok(room.c.weapon===0&&room.c.optic!==0,'individual inspection lenses remembered');
   go(B.y);await see();
   ok(room.target&&all('.exViews button').length===6,'target turntable');
   action('view:1');go(B.x);go(B.x);go(B.x);await see();
   ok(room.c.outfit===3&&room.stage.target.outfit===3,'select fourth training kit');
   await shot('modelBot');
   go(B.down);go(B.rb);await see();
   const pos=room.stage.center.clone(),size=room.stage.span.clone();
   ok(room.stance===1&&room.c.body===1&&room.stage.target.duck===1,'crouched light body');
   await shot('modelCrouch');go(B.ls);await see();
   ok(room.diagram&&room.stage.asset.root.children.length===19&&room.stage.center.equals(pos)&&room.stage.span.equals(size),'nineteen live regions, unchanged framing');
   await shot('modelHit');
   for(let i=0;i<5;i++){
    go(B.down);await see();ok(room.stance===(i+2)%5&&room.stage.asset.root.children.length===19,'poses and hit volumes '+i);
   }
   go(B.ls);go(B.rb);go(B.down);go(B.left);await see();
   send('compact');await wait(430);
   ok(fit('.exMain')&&fit('.exSpec')&&fit('.exhibit .foot')&&fit('.exViews'),'target room fits 800 px window');
   await shot('modelSmall');
   go(B.y);await see();ok(fit('.exMain')&&fit('.exViews')&&fit('.exhibit .foot'),'gun room fits 800 px window');
   await shot('modelCompactGun');
   go(B.b);ok(!bench.exhibit&&!room.canvas&&!room.stage.asset&&q('#turntable')&&plan===JSON.stringify(bench.t),'leaving disposes the inspection and preserves loadout');
   send('wide');await wait(380);
   ok(before===JSON.stringify(c),'inspection does not alter user configuration');
   go(B.ls);go(B.rb);go(B.rs);
   ok(!bench.exhibit&&bench.t.weapon===1&&JSON.stringify(c)===before,'select returns to armory without equipping');
   go(B.ls);go(B.y);go(B.rb);go(B.x);go(B.rs);
   ok(c.body===1&&c.outfit===1,'explicit target apply');
   go(B.b);go(B.b);a.set('body',oldBody);a.set('outfit',oldOutfit);
   q('#toast').classList.remove('show');
   ok(a.view()==='home'&&JSON.stringify(c)===before,'return to home with original settings');
  }


  {
   const backUp=JSON.stringify(c),stationHistory=localStorage.getItem('pr1.history');
   go(B.lt);
   ok(a.view()==='range'&&all('.rCourse').length===6,'LT opens the native range without starting a program');
   ok(q('.rPlan').scrollWidth<=q('.rPlan').clientWidth+2,'room for native plan');
   cmd('range:plan-5');ok(q('.rPlan h3').textContent==='补偿对照','deliberate standard and ALC comparison');
   cmd('range:plan-0');await shot('nativePlan');
   cmd('range:launch-steam');ok(q('[data-cmd="range:open-steam"]')&&q('[data-cmd="range:cancel"]').classList.contains('navFocus'),'native game startup needs confirmation and defaults to cancel');
   go(B.b);ok(!q('[data-cmd="range:open-steam"]'),'B cancels launcher');
   cmd('range:launch-ea');cmd('range:open-ea');
   ok(await waitFor(()=>q('.rLaunchText')?.textContent.includes('未能打开')),'check build never launches a client');
   go(B.rb);ok(!q('.rVideo').hidden&&q('.rVideo video').muted,'review defaults to silent on local video');
   const entered=(idx,values)=>{
     const fields=all('[data-mark="'+idx+'"] input');
     fields.forEach((v,j)=>{v.value=String(values[j]);v.dispatchEvent(new Event('input',{bubbles:true}))});
   };
   entered(0,[799,7109,31,25,30.54]);entered(1,[1062,9252,32,35,30.13]);
   ok(q('.rScore').innerText.includes('28.90%')&&q('.rScore').textContent.includes('76 / 263'),'range accuracy comes from integer hit deltas');
   await shot('nativeScore');
   entered(1,[10,0,0,0,0]);ok(q('[data-cmd="range:save"]').disabled,'counter reset is rejected');
   entered(1,[1062,9252,32,35,30.13]);cmd('range:save');
   ok(q('.rHistory').innerText.includes('28.90%')&&all('.rEntry').length===1,'range record is saved as a separate summary');
   const entry=JSON.parse(localStorage.getItem('pr1.rangeHistory'))[0];
   ok(entry.manual&&entry.timed===false&&entry.from===null&&entry.to===null&&!JSON.stringify(entry).match(/file|blob|video|path|name/i),'no fictional times, filenames or media in saved manual result');
   cmd('range:page-1');cmd('range:save');ok(all('.rEntry').length===1&&a.view()==='range','disallow duplicate save');
   cmd('range:save');ok(all('.rEntry').length===2,'confirmed identical result is a separate set');
   cmd('range:erase-0');cmd('range:delete-0');
   q('#toast').classList.remove('show');await shot('nativeHistory');
   cmd('range:erase-0');cmd('range:undo-0');ok(all('.rEntry').length===1,'cancel removal');
   cmd('range:erase-0');cmd('range:delete-0');ok(!all('.rEntry').length,'confirmed removal only deletes selected summary');
   go(B.b);go(B.b);
   ok(a.view()==='home'&&!q('.rDesk')&&JSON.stringify(c)===backUp&&localStorage.getItem('pr1.history')===stationHistory,'leaving desk preserves offline training and key bindings');
   send('compact');await wait(390);cmd('native');
   const fits=target=>target.scrollWidth<=target.clientWidth+2&&target.getBoundingClientRect().right<=innerWidth+1;
   ok(fits(q('.rDesk'))&&fits(q('.rPlan')),'compact plan fits');
   await shot('nativeSmall');cmd('range:page-1');ok(fits(q('.rVideo')),'compact review fits');go(B.b);go(B.b);
   send('wide');await wait(360);
  }


  {
   const before=JSON.stringify(c);
   // Two-channel PCM impulse. No use of the system audio output or user library.
   for(const mono of [false,true]){
    const ac=new OfflineAudioContext(2,4800,48000),local=new a.sound.constructor(true);
    const bytes=new ArrayBuffer(44+4800*4),v=new DataView(bytes);
    for(const [p,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]){
     for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i));
    }
    for(const [p,n] of [[4,bytes.byteLength-8],[16,16],[24,48000],[28,192000],[40,bytes.byteLength-44]])v.setUint32(p,n,true);
    for(const [p,n] of [[20,1],[22,2],[32,4],[34,16],[48,16384]])v.setUint16(p,n,true);
    local.configure({...c,mono,volume:100,sfxGun:100});local.attach(ac);local.local.set('shot0',bytes);
    local.directVoice('shot0','gun');const raw=await ac.startRendering();
    const l=raw.getChannelData(0)[1],r=raw.getChannelData(1)[1];
    ok(mono?l===.25&&r===.25:l===.5&&r===0,'local stereo PCM and mono downmix '+mono);
   }
   const render=async(mono,mode,volume=100)=>{
    const ac=new OfflineAudioContext(2,48000*2,48000),mix=new a.sound.constructor();
    mix.configure({...c,mono,volume});mix.attach(ac);
    const audible=mix.audition(mode,new a.Drill(c).weapon);
    const render=await ac.startRendering();
    const L=render.getChannelData(0),R=render.getChannelData(1);
    let error=0,monoMax=0,peak=0;
    for(let i=0;i<L.length;i++){
     const max=Math.max(Math.abs(L[i]),Math.abs(R[i]));
     if(!Number.isFinite(max))error++;
     peak=Math.max(peak,max);monoMax=Math.max(monoMax,Math.abs(L[i]-R[i]));
    }
    const sum=(v,start,n)=>v.subarray(start,start+n).reduce((s,a)=>s+a*a,0);
    return {audible,error,monoMax,peak,begin:sum(L,0,10500)-sum(R,0,10500),end:sum(R,49920,10500)-sum(L,49920,10500)};
   };
   const ear=await render(0,'foot'),single=await render(1,'foot');
   ok(!ear.error&&ear.begin>1&&ear.end>1,'Web Audio stereo pan reverses across the listener');
   ok(!single.error&&single.peak>.01&&single.monoMax===0,'Web Audio dual mono matches samples');
   for(const mode of ['gun','hit']){
    const hot=await render(0,mode),silent=await render(0,mode,0);
    ok(hot.audible&&!hot.error&&hot.peak>.035&&hot.peak<.99,mode+' no nonfinite or clipped peaks');
    ok(!silent.peak&&!silent.error&&!silent.audible,mode+' zero master level is truly silent');
   }
   cmd('settings');cmd('tab:9');
   ok(a.sound.personalOnly&&!a.sound.local.size,'new profile uses only local sources');
   cmd('listen:gun');ok(!a.sound.voices.size,'an empty sound bank stays silent');
   cmd('soundBank');await wait(110);
   ok(q('#personalCue')?.options.length>20,'one local event selector for gun and common cues');
   cmd('soundToggle');cmd('back');
   ok(!a.sound.personalOnly,'training sound requires an explicit switch');
   ok(q('[data-setting="sfxGun"]')&&q('[data-setting="mono"]'),'audio tab opened');
   ok(q('#meter').dataset.mode==='mix','audio page uses stereo monitor instead of stick chart');
   cmd('listen:foot');await wait(50);
   ok(await waitFor(()=>a.sound.tap?.pair.length===2),'audio page attaches two stereo taps');
   q('#toast').classList.remove('show');await shot('mix');
   cmd('tab:10');
   ok(!a.sound.tap&&!a.sound.voices.size,'leaving audio page disconnects analyser and cancels delayed steps');
   ok(q('[data-slider=mouseAds]')&&q('.deskKeys')?.innerText.includes('左键'),'mouse tab has active settings and keyboard map');
   cmd('tab:9');
   cmd('listen:gun');ok(a.sound.voices.size>0,'preview plays actual weapon');
   a.set('volume',0);ok(!a.sound.voices.size,'mute cancels pending audition');
   a.set('volume',JSON.parse(before).volume);cmd('tab:0');a.home(0);
   ok(JSON.stringify(c)===before,'audition retains original controls');
  }
  const original3=JSON.stringify(c),mock3={...a.blank(),source:'XInput',slot:0};
  const fits3=()=>all('.camp,.cupLayout,.cupPane,.cupActions,.courseTile,.orbitBtn').every(e=>e.scrollWidth<=e.clientWidth+2);
  ok(c.zoneModel===1&&q('[data-cmd="school"]'),'zone default and training entry');
  a.link(mock3);await wait(90);
  go(B.rs);
  ok(a.view()==='school'&&all('.courseTile').length===6&&fits3(),'control plan and six drills fit');
  await shot('camp');
  go(B.right);go(B.rb);
  ok(q('.cupBanner h2').innerText==='变向跟踪'&&q('.cupLevel').innerText.includes('Lv. 2'),'controller picks course and tier');
  go(B.y);ok(q('.cupMeta').innerText.includes('无补偿')&&c.targetComp===1,'manual practice does not edit settings');go(B.y);
  go(B.x);ok(a.view()==='orbit'&&all('.orbitBtn').length===6&&fits3(),'comparison menu fit');
  await shot('orbitMenu');
  const zonePanelFits=()=>all('.crossPanel,.crossPanel .clockPicks,.crossResult,.crossValues > div,.crossScore,.crossPanel .stacked button').every(e=>e.scrollWidth<=e.clientWidth+2)&&q('.crossPanel').scrollHeight<=q('.crossPanel').clientHeight+2;
  go(B.x);
  ok(q('.crossPanel')&&q('[data-cmd="crossRun"]')&&zonePanelFits(),'crossing from orbit fits desktop');
  go(B.back);ok(!!q('.crossPanel')&&!q('.turnReview'),'empty lane has no review');
  go(B.x);
  ok(q('.crossResult').innerText.includes('25.6°/s')&&q('.crossResult').innerText.includes('20°/s')&&q('.crossValues [data-zone="half"]'),'4–2 preview crosses at 12m');
  await shot('crossPreview');
  go(B.x);
  ok(q('.crossResult').innerText.includes('30°/s')&&q('.crossResult').innerText.includes('整区减速'),'4–3 preview below threshold');
  go(B.x);ok(q('.crossResult').innerText.includes('固定为整区'),'unchanged rates with whole brake');
  go(B.x);ok(q('.crossResult').innerText.includes('补偿关闭'),'unassisted preview stays explicit');
  go(B.y);go(B.lb);go(B.left);
  ok(q('.crossPanel h2').innerText.includes('腰射')&&q('[data-cmd="crossDistance:3"]').getAttribute('aria-pressed')==='true'&&q('[data-cmd="crossSpeed:3"]').getAttribute('aria-pressed')==='true','distance, speed, sight keys are independent');
  cmd('crossSpeed:0');cmd('crossMode:1');go(B.rb);
  ok(q('.crossResult').innerText.includes('静止靶')&&q('.crossResult').innerText.includes('55°/s'),'static target avoids directional cut');
  go(B.y);cmd('crossSpeed:4');
  for(const testMode of [1,2]){
   cmd('crossMode:'+testMode);go(B.a);
   const trial=a.g();
   ok(a.view()==='count'&&trial.bench?.distance===12&&trial.bench.ads&&trial.c.zoom===testMode+1&&trial.c.record===0,'temporary crossing slot '+testMode);
   a.forcePlay();
   a.link({...mock3,rx:.14,lx:.72,lt:1,rt:1,buttons:B.lt|B.rt});
   ok(await waitFor(()=>trial.bench.sampled>1.15||!q('#failure').hidden,4400)&&q('#failure').hidden,'cross trial uses requested pose '+testMode);
   ok(trial.bench.active>1&&trial.stats.shots===0&&!trial.shots.length&&trial.mx===0&&!trial.stats.kills,'stationary manual strafe without shots '+testMode);
   if(testMode===1)await shot('crossLive');
   a.link(mock3);a.pause();
   ok(q('.crossPanel')&&all('.crossScore').length===testMode&&zonePanelFits()&&JSON.stringify(c)===original3,'time table survives return '+testMode);
  }
  ok(q('.crossHistory').innerText.includes('短测')&&q('.crossHistory').innerText.includes('4–2')&&q('.crossHistory').innerText.includes('4–3'),'two comparison runs match conditions');
  await shot('crossPair');
  go(B.left);ok(!q('.crossScore'),'changing speed clears only the comparison view');
  go(B.right);ok(all('.crossScore').length===2,'matching speed restores the local comparison');
  go(B.x);go(B.a);
  const fullPass=a.g();
  a.forcePlay();
  a.link({...mock3,rx:.11,lt:1,buttons:B.lt});
  ok(await waitFor(()=>fullPass.bench.sampled>.7,4300),'same-rate pass starts with the sight settled');
  a.link(mock3);
  ok(await waitFor(()=>fullPass.zoom===0,3600),'trigger release pauses the same-route pass');
  const heldAt=fullPass.bench.sampled,xAt=fullPass.targets[0].x;
  await waitFor(()=>fullPass.zoom===1,220);
  ok(fullPass.bench.sampled===heldAt&&fullPass.targets[0].x===xAt,'idle stance holds both distance and time');
  a.link({...mock3,lt:1,buttons:B.lt});
  ok(await waitFor(()=>a.view()==='dialog'&&q('.crossPanel'),24000)&&fullPass.done&&fullPass.bench.sampled===12&&q('.clockFoot').textContent.includes('12 秒')&&all('.crossScore').length===1&&q('.crossScore').textContent.includes('同速整区'),'only complete passes belong to timed results');
  a.link(mock3);go(B.x);go(B.a);
  const freePass=a.g();
  a.forcePlay();a.link({...mock3,rx:.18,lt:1,buttons:B.lt});
  ok(await waitFor(()=>freePass.bench.sampled>.67,3900)&&!freePass.guided&&!freePass.bench.brake,'unassisted trial stays manual');
  // Fixed test packets inside this isolated QA window only.
  for(const [ix,when] of [.966,2.59,4.43,6.22,7.9,9.65,11.42].entries()){
   if(!await waitFor(()=>freePass.bench.sampled>=when,6200))throw Error('mock turn '+ix);
   a.link({...mock3,lt:1,rx:ix%2?.18:-.18,buttons:B.lt});
  }
  ok(await waitFor(()=>a.view()==='dialog'&&q('.crossPanel'),24000)&&freePass.done&&all('.crossScore').length===2&&!q('.crossHistory').innerText.includes('短测')&&q('.crossScore').textContent.includes('关闭补偿')&&zonePanelFits(),'two complete trials align without mixing short trials');
  a.link(mock3);await shot('crossComplete');
  const turnFits=()=>all('.turnReview,.turnCompare,.turnCompare button,.turnPoints,.turnStats div,.turnKey,.turnReview .stacked button').every(e=>e.scrollWidth<=e.clientWidth+2)&&q('.turnReview').scrollHeight<=q('.turnReview').clientHeight+2;
  ok(all('button.turnLink').length===2&&q('.clockFoot').innerText.includes('复盘'),'two independent reversal reports');
  go(B.back);
  ok(q('.turnReview')&&q('.turnPlot')&&all('.turnPoints button').length===7&&turnFits(),'open reversal review with view button');
  ok(q('.turnStats').innerText.includes('ms')&&q('.turnReview .clockLine').innerText.includes('中位数')&&q('.turnCompare [aria-pressed=true]').innerText.includes('关闭补偿'),'timing and selected round visible');
  await shot('turnReport');
  go(B.left);ok(q('[data-cmd="turnPoint:6"]').getAttribute('aria-pressed')==='true','wrap left from first reversal');
  go(B.right);go(B.right);
  ok(q('.turnKey').innerText.includes('左移 → 右移')&&q('[data-cmd="turnPoint:1"]').getAttribute('aria-pressed')==='true','right steps through left-to-right turn');
  go(B.lb);ok(q('.turnCompare [aria-pressed=true]').innerText.includes('同速整区')&&q('[data-cmd="turnPoint:1"]').getAttribute('aria-pressed')==='true'&&turnFits(),'same mark in prior trial');
  await shot('turnPair');
  cmd('turnPoint:0');
  ok(q('.turnBreak')&&!q('.turnPlot')&&q('.turnStats').innerText.includes('中断')&&all('.turnStats b').slice(1).every(el=>el.innerText==='—'),'pause mark is not an on-target zero');
  await shot('turnGap');
  go(B.rb);go(B.x);
  ok(q('.turnPlot')&&q('.turnStats').innerText.includes('ms')&&turnFits()&&JSON.stringify(c)===original3,'largest absolute timing error retains local profile');
  send('compact');await wait(360);await shot('turnSmall');
  ok(turnFits(),'minimum window turn review');
  go(B.back);ok(zonePanelFits()&&all('.crossScore').length===2,'return to comparison at minimum size');
  cmd('turnOpen:1');go(B.right);go(B.a);
  const replay=a.g();
  ok(replay?.bench?.ads&&replay.c.benchWhole&&replay.bench.distance===12&&replay.bench.speed===5.36&&replay.bench.tape!==fullPass.bench.tape,'retry restores selected temporary plan with independent tape');
  a.forcePlay();a.link(mock3);a.pause();
  ok(q('.crossPanel')&&all('.crossScore').length===2&&JSON.stringify(c)===original3,'aborting before first turn keeps both usable rounds');
  cmd('turnOpen:0');go(B.b);
  ok(q('.crossPanel')&&all('.crossScore').length===2,'cancel returns to same pair');
  send('wide');await wait(390);
  go(B.a);const cut=a.g();a.forcePlay();a.link({...mock3,rx:.19,lt:1,buttons:B.lt});
  ok(await waitFor(()=>cut.bench.sampled>2.66,6700),'fresh trial reaches second turn before a disconnect');
  a.link({});
  ok(await waitFor(()=>q('.crossPanel')&&q('.crossScore'))&&all('.crossScore').length===1&&q('.crossScore').innerText.includes('中断')&&q('.clockFoot').innerText.includes('断开'),'loss of device ends lane without merging into complete passes');
  a.link(mock3);await wait(160);go(B.back);
  ok(q('.turnReview')&&q('.turnPlot')&&all('.turnPoints button').length===2,'intact prefix stays reviewable after device loss');
  go(B.right);
  ok(q('.turnBreak')&&!q('.turnPlot')&&q('.turnStats').innerText.includes('中断'),'final partial reversal explicitly marked missing');
  go(B.b);
  go(B.b);ok(a.view()==='orbit'&&JSON.stringify(c)===original3,'return to the same orbit menu with no config writes');
  for(let i=0;i<6;i++){
   cmd('orbitRun:'+i);
   const g=a.g();
   ok(g.lesson.id===i+6&&g.lesson.trial&&g.c.stickGuide&&g.c.assistGuide===2,'temporary orbit '+i);
   a.link({...mock3,lx:i<2?.63:1,rx:-1,buttons:B.lt|B.rt,rt:1,lt:1});
   ok(await waitFor(()=>g.lesson.paired>.15||!q('#failure').hidden,2200)&&g.zoom===0&&!g.stats.shots&&q('#failure').hidden,'hip-only orbit in production renderer '+i);
   if(i<=1)await shot(i?'orbitRed':'orbitGreen');
   if(i===2)ok(await waitFor(()=>Math.abs(g.lesson.error)<1&&g.zones.direction===-1),'standard settles by the midline');
   if(i===3){
    ok(g.c.alcWidth===230&&await waitFor(()=>Math.abs(g.lesson.error)>9),'ALC recorded contact remains outside the centre');
    await shot('crossOrbit');
   }
   a.link(mock3);a.pause();ok(a.view()==='orbit'&&JSON.stringify(c)===original3,'manual exit preserves settings '+i);
  }
  go(B.b);go(B.a);
  ok(a.view()==='count'&&a.g()?.lesson?.id===1&&a.g()?.lesson?.level===1,'A starts the selected control course');
  a.forcePlay();await waitFor(()=>a.view()==='run');
  a.link({...mock3,rx:.14});await shot('lesson');
  const exam=a.g(),key3=exam.lesson.seed;
  a.link({});ok(await waitFor(()=>a.view()==='pause'),'controller unplug pauses a scored attempt');
  const snap=exam.time;await wait(120);ok(exam.time===snap,'graceful pause freezes the route');
  a.link(mock3);await wait(120);go(B.start);a.forcePlay();
  ok(await waitFor(()=>a.view()==='run'&&exam.time>snap)&&exam.lesson.seed===key3,'resume the same route after reconnect');
  a.pause();ok(a.view()==='pause'&&!q('[data-cmd="settings"]'),'pause freezes the graded configuration');
  go(B.x);ok(a.g()!==exam&&a.g().lesson.seed===key3,'same route restart');
  a.forcePlay();await waitFor(()=>a.view()==='run');
  const round=a.g(),em=new Set();
  for(let i=0;i<2800&&!round.done;i++)round.advance(1/60,a.play({...mock3,rx:Math.sin(i*.175)*.16},round.c,em,em));
  a.link(mock3);
  ok(await waitFor(()=>a.view()==='review3',2700)&&q('.cupPlot svg')&&fits3()&&q('.cupScore').innerText.includes('分')&&!q('.cupScore').innerText.includes('未'),'course review with data');
  ok(a.history().length===0&&JSON.parse(localStorage.getItem('pr1.control3'))[0].seed===key3,'separate score bank');
  await shot('report3');
  const marks3=localStorage.getItem('pr1.control3'),reviewText=q('.cupScore').innerText;
  const fitsTape=()=>all('.tape,.clipPicker,.focusWell,.cupActions,.roundReport').every(o=>o.scrollWidth<=o.clientWidth+2&&o.scrollHeight<=o.clientHeight+2);
  go(B.rs);
  ok(a.view()==='film3'&&all('.focusWell').length===3&&fitsTape(),'replay after a full route with three axes');
  ok(q('#zoneBlue')&&q('#zoneGold').innerText.includes('向内')&&q('#zoneBrake').innerText.includes('减速'),'instantaneous blue, acceleration and brake data');
  const pos=()=>+q('#progressTap').value;
  const startFrame=pos();
  go(B.left);ok(pos()===Math.max(+q('#progressTap').min,startFrame-1),'step one frame');
  go(B.y);ok(q('#speedName').innerText.includes('0.25'),'quarter speed review');
  go(B.y);go(B.y);ok(q('#speedName').innerText.includes('0.5'),'return to half speed');
  const chip=()=>q('.clipPicker [aria-pressed="true"]').dataset.cmd,first3=chip();
  go(B.rb);ok(chip()!==first3,'next full section');
  go(B.lb);ok(chip()===first3&&pos()===startFrame,'back to marked time');
  const seekTo=x=>{const r=q('#progressTap');r.value=x;r.dispatchEvent(new Event('input',{bubbles:true}))};
  await shot('focus3');
  let noteTest=false;
  const options=all('.clipPicker button');
  for(let i=0;i<options.length&&!noteTest;i++){
   cmd('clipSelect:'+i);const bar=q('#progressTap'),trace=round.lesson.trace;
   for(let j=+bar.min;j<=+bar.max;j++){
    if(trace.data[j*11+9]<30||trace.data[j*11+10]<=0)continue;
    seekTo(j);noteTest=q('#zoneBlue').classList.contains('lit')&&q('#zoneBrake').classList.contains('lit')&&q('#zoneGold').classList.contains('lit');
    if(noteTest){await shot('brake3');break}
   }
  }
  ok(noteTest,'visual assist playback uses recorded non-zero zone state');
  cmd(first3);seekTo(+q('#progressTap').min);
  const lo=pos();go(B.x);ok(await waitFor(()=>pos()>lo),'replay moves at isolated UI time');
  go(B.x);const pausedFrame=pos();await wait(130);ok(pausedFrame===pos()&&q('#playName').innerText==='播放','replay can freeze on a sample');
  seekTo(+q('#progressTap').max);go(B.x);ok(pos()===lo,'watch again from start');
  go(B.x);
  go(B.a);
  ok(a.g().lesson.slice.pass===1&&a.g().lesson.seed===key3&&a.g().duration<14,'short loop uses same course');
  a.pause();go(B.x);ok(a.g().lesson.slice.pass===1&&a.view()==='count','retry short loop');
  a.pause();cmd('cancelSlice');ok(a.view()==='film3'&&!a.g()&&chip()===first3,'cancel leaves original replay');
  go(B.a);
  const doLoop=async(i)=>{
   const g=a.g(),snap=g.lesson;
   ok(snap.slice.pass===i&&!snap.trace&&g.time===0,'fresh rehearsal '+i);
   a.forcePlay();await waitFor(()=>a.view()==='run');
   for(let n=0;n<1000&&!g.done;n++){
    g.advance(1/60,a.play({...mock3,rx:Math.sin(n*.095)*.115},g.c,em,em));g.fx.length=0;
   }
   ok(await waitFor(()=>a.g()!==g,2750)&&a.view()===(i===3?'film3':'count'),'next repetition '+i);
  };
  await doLoop(1);await doLoop(2);await doLoop(3);
  ok(all('.runStats>div').length===4&&fitsTape()&&marks3===localStorage.getItem('pr1.control3'),'three tries compare with baseline without inserting scores');
  await shot('focusLoop');
  send('compact');await wait(310);await shot('sFocus');
  ok(fitsTape(),'small window replay with four cards');
  go(B.b);ok(a.view()==='review3'&&q('.cupScore').innerText===reviewText&&fitsTape(),'return to full original report');
  await shot('sReport');send('wide');await wait(350);
  ok(localStorage.getItem('pr1.control3')===marks3,'returning from replay never writes scores');
  go(B.y);
  ok(a.g()?.lesson?.raw&&a.g().lesson.seed===key3&&!a.g().c.targetComp&&c.targetComp===1,'same-route raw compare');
  a.pause();cmd('leaveLesson');ok(a.view()==='school'&&q('.cupMeta').innerText.includes('无补偿'),'same-route variant stays selected');
  go(B.y);go(B.back);ok(a.view()==='progress3'&&all('.cupTable button').length===6,'pad opens control log');
  go(B.b);
  const fitsHeight=()=>all('.camp').every(e=>e.scrollHeight<=e.clientHeight+3);
  const closeSession=async(g,i)=>{
   for(let n=0;n<2860&&!g.done;n++){
    const x=Math.sin(n*.034);
    const fire=i>=3&&n%62<27,walk=i===5||i===2;
    const cmd=a.play({...mock3,rx:.233*Math.cos(.059*n),lx:walk?x:0,rt:fire?1:0,buttons:fire?B.rt:0},g.c,em,em);
    g.advance(1/60,cmd);g.fx.length=0;
   }
   const seen=await waitFor(()=>a.view()==='review3',3000);
   if(!seen)log('timeout '+JSON.stringify({view:a.view(),visible:document.visibilityState,focus:document.hasFocus(),time:g.time,done:g.done,size:g.shots.length,renderer:q('#failure code')?.innerText,reason:q('.modal .sub')?.innerText}));
   ok(seen&&fits3()&&q('.cupScore').innerText.endsWith('分')&&!q('.cupScore').innerText.includes('未'),'simulation completes '+i+' '+q('.cupCoach')?.innerText);
  };
  for(const i of [0,2,3,4,5]){
   if(i===0){cmd('lesson:0');go(B.a)}else go(B.a);
   const g=a.g();
   ok(g?.lesson?.id===i&&!g.lesson.raw,'next lesson skips completed route '+i);
   a.forcePlay();await waitFor(()=>a.view()==='run');
   if(i===4){
    await shot('transfer');
    ok(g.targets.length===3&&g.lesson.focusContact?.b.i===g.lesson.focus,'correct marked target contact');
   }
   if(i===5){
    await shot('shelter');ok(g.lesson.hidden&&arena.cover.visible,'cover panel occludes middle');
    a.link({...mock3,lx:g.lesson.plan[0].sign});
    ok(await waitFor(()=>Math.abs(g.mx)>1.36&&!g.lesson.hidden),'strafing exposes the target');
    a.link(mock3);await shot('peek');
   }
   await closeSession(g,i);
   go(B.rs);
   ok(a.view()==='film3'&&q('.clipStrip b')&&fitsTape(),'review for each lesson '+i);
   if(i===2){
    const tr=g.lesson.trace,selected=q('#progressTap');
    const n=Array.from({length:+selected.max-+selected.min+1},(_,j)=>j+(+selected.min)).find(k=>tr.data[k*11+9]>100&&tr.data[k*11+10]>0);
    if(n!=null)seekTo(n);
    await shot('focusMove');
   }
   if(i===4)await shot('focusShoot');
   go(B.b);ok(a.view()==='review3','original report preserved '+i);
   if(i===2){ok(q('.cupPlot').innerText.includes('反向在靶率'),'mirror and counter strafe split');await shot('reportDual')}
   if(i===3){ok(q('.cupPlot').innerText.includes('第 4 发起'),'early and late shot split');await shot('reportBurst')}
   if(i===4)await shot('reportSwitch');
   if(i===5)await shot('reportPeek');
  }
  go(B.a);
  ok(a.view()==='progress3'&&q('.cupHead').innerText.includes('本组完成')&&fitsHeight(),'full group review');
  await shot('summary3');
  send('compact');await wait(360);await shot('sStats');
  ok(fitsHeight()&&fits3(),'minimum window score overview');
  go(B.b);await shot('sCamp');ok(fitsHeight()&&fits3(),'minimum window practice menu');
  go(B.x);await shot('sOrbit');ok(fitsHeight()&&fits3(),'minimum window orbit menu');
  go(B.x);go(B.x);go(B.left);
  await shot('crossSmall');
  ok(zonePanelFits()&&!q('.crossScore'),'minimum crossing fits and prior comparisons are cleared');
  go(B.b);go(B.b);
  go(B.back);go(B.x);
  ok(a.g()?.lesson?.id===0,'fresh lap from progress');
  a.pause();cmd('leaveLesson');go(B.b);send('wide');await wait(380);
  const store3=localStorage.getItem('pr1.control3');
  a.set('record',0);cmd('school');cmd('lesson:4');go(B.a);a.forcePlay();
  await waitFor(()=>a.view()==='run');await closeSession(a.g(),4);
  ok(localStorage.getItem('pr1.control3')===store3&&q('.cupFoot').innerText.includes('已关闭'),'private practice does not persist a new score');
  const privateSeed=a.g().lesson.seed;
  for(let run=0;run<48;run++){
   go(B.y);a.forcePlay();await waitFor(()=>a.view()==='run');await closeSession(a.g(),4);
   ok(a.g().lesson.seed===privateSeed&&a.g().lesson.raw===(run%2===0)&&localStorage.getItem('pr1.control3')===store3,'switch stress round '+(run+1));
  }
  go(B.y);a.forcePlay();await waitFor(()=>a.view()==='run');await closeSession(a.g(),4);
  ok(a.g().lesson.seed===privateSeed&&q('.cupMeta').innerText.includes('同轨有补偿')&&localStorage.getItem('pr1.control3')===store3,'private paired comparison stays in memory');
  go(B.rs);ok(q('#zoneBlue').innerText==='补偿关闭'&&!q('#zoneGold').textContent&&!q('#zoneBrake').textContent,'raw replay shows no active assist');go(B.a);ok(a.g().lesson.raw&&!a.g().c.targetComp,'practice an unassisted clip');
  a.pause();cmd('cancelSlice');go(B.b);
  go(B.rs);go(B.a);
  for(const i of [1,2,3])await doLoop(i);
  ok(q('[data-cmd=testElse]')&&fitsTape(),'new-route test offered after practice');
  go(B.rs);const fresh=a.g();
  ok(fresh.duration===45&&fresh.lesson.raw&&fresh.lesson.seed!==privateSeed&&fresh.lesson.transfer.seed===privateSeed&&fresh.lesson.id===4,'new 45 second validation keeps the input setting');
  a.pause();go(B.x);ok(a.g().lesson.transfer.seed===privateSeed&&a.g().lesson.seed===fresh.lesson.seed,'paused retest keeps its comparison');
  a.forcePlay();await waitFor(()=>a.view()==='run');await closeSession(a.g(),4);
  ok(q('.cupMeta').innerText.includes('新路线')&&localStorage.getItem('pr1.control3')===store3,'new route comparison stays private');
  go(B.b);go(B.b);a.set('record',1);a.link({});await wait(115);
  ok(a.view()==='home'&&JSON.stringify(c)===original3,'all user settings unchanged after course');

  log('draws '+arena.r.info.render.calls+' tris '+arena.r.info.render.triangles);
  go(B.rb);ok(c.drill===1&&c.weapon===1,'drill and gun selection');
  go(B.y);ok(a.view()==='settings','gamepad adjustment');
  await shot('settings');
  cmd('tab:6');cmd('armory');await shot('armory');
  ok(a.view()==='armory'&&all('.model').length===5,'AR gun shelf');
  go(B.rb);go(B.down);go(B.left);await shot('armory2');ok(a.workshop.t.weapon===8&&a.workshop.t.optic===7,'category and sight');
  go(B.b);cmd('tab:0');
  cmd('profile');await waitFor(()=>msg.profile,3300);
  log('profile response '+!!msg.profile);
  if(msg.profile?.values?.gamepad_aim_speed!==undefined){ok(a.view()==='dialog','profile preview');go(B.b);ok(c.preset===0,'preview did not change settings')}
  a.previewProfile({gamepad_aim_speed:3,gamepad_aim_speed_ads_0:2,gamepad_look_curve:4,gamepad_use_per_scope_sensitivity_scalars:1,gamepad_ads_advanced_sensitivity_scalar_1:2.35});
  go(B.a);ok(c.preset===4&&c.look===4&&c.zoom===3&&c.curve===0&&c.o1===235,'profile applies');
  cmd('ads');await shot('calibration');go(B.b);ok(a.view()==='settings','cancel calibration');
  cmd('save');go(B.a);cmd('next:look');ok(c.look===5,'adjust');cmd('load');go(B.a);ok(c.look===4,'save and restore slot');
  send('narrow');await wait(370);cmd('tab:5');await shot('narrowAssist');
  ok(all('.tabs,.line').every(e=>e.scrollWidth<=e.clientWidth+2),'narrow assist settings do not overflow');
  cmd('tab:4');await shot('narrow');
  log('small '+innerWidth+'x'+innerHeight+' columns '+all('.tabs,.line').map(e=>e.scrollWidth-e.clientWidth).reduce((x,y)=>Math.max(x,y),0));
  cmd('film:1');
  const fc=a.clip();
  ok(fc.ads&&fc.accept.disabled&&fc.video.muted&&fc.video.volume===0,'clip defaults to silent and no acceptance');
  go(B.y);ok(!fc.ads&&fc.accept.disabled,'Y changes tested camera and rejects previous proposal');
  fc.load(new File(['broken'],'clip.notvideo'));ok(!fc.url&&fc.accept.disabled,'invalid extension rejected');
  fc.load(new File(['broken'],'clip.mp4'));ok(await waitFor(()=>!fc.url)&&fc.accept.disabled,'undecodable clip releases object URL');
  await shot('filmSmall');go(B.b);
  ok(!a.clip()&&fc.closed&&!fc.video.getAttribute('src'),'close releases local source and callbacks');
  go(B.b);await shot('small');go(B.ls);await shot('armSmall');cmd('bench:trace');await shot('markSmall');go(B.b);go(B.b);
  cmd('drill:0');cmd('start');a.forcePlay();
  ok(await waitFor(()=>a.view()==='run'),'opening countdown');
  await wait(1280);await shot('play');log('fps measured '+a.elapsed());go(B.b);ok(a.view()==='pause','pause and release');
  go(B.y);
  const paused=a.g();cmd('spin');ok(a.g()===paused&&!a.g().trial&&a.view()==='settings','bench cannot replace paused drill');
  cmd('pace');ok(a.g()===paused&&!a.g().pace&&a.view()==='settings','pace check preserves paused round');
  go(B.b);ok(a.view()==='pause','return from pause settings');
  cmd('home');send('wide');await wait(300);
  cmd('drill:2');cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');
  const h=a.g(),b=a.blank(),keys=new Set(),u=a.play(b,c,keys,keys);
  u.aim=true;
  for(let i=0;i<415;i++)h.advance(.01,u);
  for(let i=0;i<28;i++)h.advance(.01,{...u,shoot:true});
  log('hits '+h.stats.hits+' flashes '+h.fx.length);
  const groupNow=a.workshop.book.get(h.weapon);
  ok(groupNow?.rows.length>1&&groupNow.rows[0].points.length>0,'drill records actual local launch group');
  ok(arena.viewModel.cache.has(h.slots[1]*2),'second slot already prepared before play');
  h.c.toggle=1;h.adsOn=true;
  ok(h.stats.hits>0,'ADS target contacts');
  await shot('sight');
  const aim=arena.project(h.targets[0].x,h.targets[0].center,h.targets[0].z);
  log('aim '+JSON.stringify(aim)+' fps '+a.elapsed()+' calls '+arena.r.info.render.calls);
  ok(h.zoom>.9&&!!aim,'ADS camera');cmd('pause');await shot('pause');cmd('finish');
  ok(a.view()==='recap'&&a.history().length===1,'finish persists');await shot('result');
  cmd('home');go(B.x);ok(a.view()==='list','history');go(B.a);cmd('remove');cmd('delete');ok(!a.history().length,'single deletion');
  go(B.b);cmd('drill:3');cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');await shot('switch');
  window.dispatchEvent(new Event('blur'));ok(a.view()==='pause','blur auto pause');
  cmd('home');cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');cmd('pause');cmd('finish');
  ok(a.view()==='home'&&!a.history().length,'aborted sub-two-second round discarded');
  const device={source:'XInput',slot:0};
  a.link(device);ok(await waitFor(()=>q('#deviceStatus').classList.contains('ok')),'synthetic device detected');
  go(B.y);cmd('tab:1');cmd('center');
  a.link({...device,lx:.012,ry:-.02});await waitFor(()=>a.view()==='settings',4450);
  ok(c.leftOffsetX===12&&c.rightOffsetY===-20,'center samples persist');
  {
   const key='pr1.offset.XInput_0',old=localStorage.getItem(key),history=localStorage.getItem('pr1.history');
   let tick=40000000;
   const feed=(rx,ry,n=1,dt=4000)=>{
    while(n--){
     tick+=dt;a.link({...device,lx:.012,ly:0,rx,ry:ry-.02,micros:tick});
     a.frame(performance.now());
    }
   };
   cmd('probe');
   ok(q('.probePanel')&&q('#probeCue').innerText.includes('静置'),'return probe begins stationary');
   feed(.12,.02,12);feed(.42,.06,5);
   feed(.011,-.004,502);
   ok(q('#probeOffset').innerText==='1.17%'&&q('#probeNoise').innerText==='0.00%','return probe separates static centre from noise');
   ok(q('#probeCue').innerText.includes('向右'),'right direction first');
   await shot('probeReady');
   for(const [i,[x,y]] of [[1,0],[-1,0],[0,1],[0,-1]].entries()){
    feed(.011+.85*x,-.004+.85*y,18);
    ok(q('#probeCue').innerText==='松开摇杆','stable outer hold '+i);
    feed(.011+.04*x,-.004+.04*y);
    feed(.011-(.015+i*.01)*x,-.004-(.015+i*.01)*y);
    feed(.011,-.004,40);
    ok(all('.probePeaks b')[i].innerText===(1.5+i).toFixed(1)+'%','measured reverse peak '+i);
   }
   ok(q('#probeCue').innerText.includes('已测完')&&all('.probeArc.hit').length===4,'all four directions confirmed');
   await shot('probeDone');
   go(B.y);ok(all('.probePeaks small').length===4&&q('.probePeaks small').textContent.includes('1.5%'),'a retry retains a local side-by-side reference');
   send('compact');await wait(360);
   ok(q('.probePanel').scrollWidth<=q('.probePanel').clientWidth+1&&q('.probePanel').getBoundingClientRect().bottom<=innerHeight+1,'compact return probe fits');
   await shot('probeMini');send('wide');await wait(380);
   go(B.x);ok(!q('.probePeaks small')&&q('.probePanel h2').innerText.includes('左杆')&&q('#probeOffset').innerText==='—','swap stick clears private measurements');
   go(B.y);ok(q('.probePanel h2').innerText.includes('左杆'),'retry selected stick');
   go(B.b);ok(a.view()==='settings'&&localStorage.getItem(key)===old&&localStorage.getItem('pr1.history')===history,'diagnostic does not write centre or session results');
   cmd('probe');a.link({...device,slot:1});a.frame(performance.now());
   ok(a.view()==='settings'&&!q('.probePanel'),'switch device discards unfinished diagnostic');
   a.link({...device,lx:.012,ry:-.02});a.frame(performance.now());
  }

  {
   const state=()=>JSON.parse(localStorage.getItem('pr1.offset.XInput_0')),saved=JSON.stringify(state());
   const sample=(rx=0,ry=0,lx=0,ly=0)=>{a.link({...device,lx:lx+.012,ly,rx,ry:ry-.02});a.frame(performance.now())};
   const circle=(right,n,short=.88)=>{
    for(let i=0;i<n;i++){
     const z=i*Math.PI/52,x=Math.cos(z)*short,y=Math.sin(z)*.965;
     if(right)sample(x,y);else sample(0,0,x,y);
    }
   };
   cmd('gate');circle(true,106);
   ok(q('#gatePlot')&&q('[data-cmd="gateKeep"]').disabled&&q('#gateSaved').textContent==='未应用','single rim pass cannot apply');
   circle(true,226);
   await shot('travelHeld');
   ok(q('#gateTotal').textContent==='16 / 16'&&q('[data-cmd="gateKeep"]').disabled,'two passes require neutral before applying');
   sample();
   ok(await waitFor(()=>!q('[data-cmd="gateKeep"]').disabled),'centre enables review');
   await shot('travelReady');
   ok(JSON.stringify(state())===saved,'no automatic rewrite on measurement');
   go(B.a);
   ok(a.view()==='settings'&&state().travel.right.limits.length===16&&state().rightOffsetY===-20&&!state().travel.left,'right gate and centre stored locally');
   ok(a.play({...a.blank(),rx:.88,ry:-.02},c,new Set(),new Set()).st.edge,'corrected short side reaches rim');
   cmd('gate');go(B.x);circle(false,240,.90);sample();
   ok(await waitFor(()=>!q('[data-cmd="gateKeep"]').disabled)&&q('.gatePanel h2').textContent.includes('左杆'),'physical left stick does not move focus during test');
   go(B.a);
   ok(state().travel.left.limits.length===16&&state().travel.right.limits.length===16,'both physical sticks saved independently');
   const prior=JSON.stringify(state());
   cmd('gate');circle(true,70);go(B.y);
   ok(q('#gateTotal').textContent==='0 / 16'&&JSON.stringify(state())===prior,'retry never replaces a saved sweep');
   window.dispatchEvent(new Event('blur'));
   ok(a.view()==='settings'&&JSON.stringify(state())===prior,'focus loss cancels travel test');
   cmd('gate');a.link({...device,slot:1});a.frame(performance.now());
   ok(a.view()==='settings'&&JSON.stringify(state())===prior&&!a.play({...a.blank(),rx:.88},c,new Set(),new Set()).st.edge,'different slot cannot inherit calibration or apply a partial sweep');
   sample();cmd('gate');
   ok(q('#gateSaved').textContent==='已应用','return to slot restores gate');
   cmd('gateErase');ok(!state().travel.right&&!!state().travel.left,'clearing one gate keeps its peer');
   cmd('gate');go(B.x);cmd('gateErase');
   ok(!state().travel&&state().leftOffsetX===12&&state().rightOffsetY===-20,'reset both gates preserves existing centres');
   sample();
  }
  {
   const priors=localStorage.getItem('pr1.history');
   cmd('stops');
   ok(q('.modal h2')?.textContent==='定角急停'&&all('[data-cmd^="runStops:"]').length===3,'three stop ranges');
   go(B.a);
   const g=a.g(),s=g.trial.series,keys=new Set();
   const make=rx=>a.play({...a.blank(),...device,rx,ry:-.02,lx:.012},c,keys,keys);
   const play=(x,t)=>{const u=make(x);while(t>1e-9){const dt=Math.min(1/120,t);g.advance(dt,u);t-=dt}};
   play(0,.2);ok(s.phase==='ready'&&s.target===3&&g.targets.length===0,'stop cue is target-free');
   await shot('stopReady');
   ok(q('#failure').hidden&&s.results.length===0,'drift alone does not add an attempt');
   for(let j=0;j<12;j++){
    const sign=s.dir,goal=s.target,requested=j%4===1?.72:j%4===2?1.3:1;
    const u=make(.32*sign);g.advance(.001,u);const speed=Math.abs(g.appliedX);
    play(.32*sign,goal*requested/speed-.001);
    play(0,.11);ok(s.results.length===j+1&&s.results[j].dir===sign,'stop '+(j+1)+' tagged once');
    play(0,.72);
   }
   ok(await waitFor(()=>q('.stopPanel'))&&/微调急停/.test(q('.stopPanel h2').textContent)&&all('.stopBars span').length===12,'report shows 12 directional attempts');
   ok(all('.stopBars .on').length===6&&all('.stopTable tbody tr').length===2,'report separates overshoot and short turns');
   ok(localStorage.getItem('pr1.history')===priors&&!a.g(),'stop practice cannot change scores or retain game');
   await shot('stopSummary');
   go(B.x);
   const selected=()=>all('.stopPick').findIndex(v=>v.getAttribute('aria-pressed')==='true');
   ok(q('.stopReview')&&selected()>=0&&all('.stopChart circle').length===2,'stop trace presents release and final anchor');
   ok(!q('.stopChart').outerHTML.match(/NaN|undefined|Infinity/)&&q('.stopReview .sub').innerText.length>5,'finite stop trace and feedback');
   const at=selected();
   go(B.rb);ok(selected()===(at+1)%12,'shoulder next');
   go(B.lb);ok(selected()===at,'shoulder previous');
   cmd('inspectStop:0');go(B.left);ok(selected()===11,'left wraps to final attempt');
   go(B.right);ok(selected()===0,'right wraps to first attempt');
   all('.stopPick')[1].click();
   ok(selected()===1&&q('.stopReview h2').textContent.includes('左转 6°'),'click on second stop');
   await shot('stopDetail');
   const stateBefore=JSON.stringify(c);
   go(B.x);
   ok(q('.clockModal h2')?.textContent.includes('腰射')&&q('[data-cmd="timeAngle:1"]').getAttribute('aria-pressed')==='true','timing opens from the selected 6 degree attempt');
   ok(q('.clockHead b').textContent.includes('ms')&&!q('.clockBox').textContent.match(/NaN|undefined|Infinity/),'timing renders a valid hold');
   const hipValue=q('.clockHead b').textContent;
   go(B.y);ok(!q('.clockModal h2')?.textContent.includes('腰射')&&q('.clockHead b').textContent!==hipValue,'Y previews current optic');
   ok(all('.clockPicks button').length===12&&all('.clockSteps b').length===2,'eight angles and four strengths');
   await shot('timeAds');
   go(B.lb);go(B.lb);ok(q('[data-cmd="timeAngle:7"]').getAttribute('aria-pressed')==='true','clock wraps to 180');
   go(B.rb);go(B.rb);go(B.right);
   ok(q('[data-cmd="timePress:2"]').getAttribute('aria-pressed')==='true','right increases travel');
   go(B.left);go(B.left);go(B.left);ok(q('[data-cmd="timePress:0"]').getAttribute('aria-pressed')==='true','never wraps from low travel to maximum');
   q('[data-cmd="timePress:3"]').click();
   ok(q('[data-cmd="timePress:3"]').getAttribute('aria-pressed')==='true','pointer changes amplitude');
   q('[data-cmd="timeAngle:6"]').click();go(B.y);
   ok(q('[data-cmd="timeRun"]').textContent.includes('90°')&&q('.clockHead b').textContent!==hipValue,'90 degree trial from neutral');
   await shot('timeHip');
   send('compact');await wait(360);
   ok(q('.clockModal').scrollWidth<=q('.clockModal').clientWidth+1&&q('.clockModal').getBoundingClientRect().bottom<=innerHeight+1&&q('.clockModal').scrollHeight<=q('.clockModal').clientHeight+1,'small timing fits');
   await shot('timeMini');send('wide');await wait(380);
   go(B.b);ok(selected()===1&&q('.stopReview')&&JSON.stringify(c)===stateBefore,'timing returns to original chart without editing profile');
   send('compact');await wait(370);
   ok(q('.stopReview').scrollWidth<=q('.stopReview').clientWidth+1&&q('.stopReview').getBoundingClientRect().bottom<=innerHeight+1,'small review fits');
   await shot('stopMini');send('wide');await wait(380);
   go(B.b);ok(q('.stopPanel')&&!q('.stopReview')&&all('.stopPick').length===12,'stop trace returns to same report');
   cmd('inspectStop:1');go(B.a);
   const fixed=a.g().trial.series;
   ok(fixed.single===6&&fixed.results.length===0&&fixed.target===6,'practice selected angle without a new profile');
   a.g().advance(.152,make(0));go(B.start);if(a.view()==='run')cmd('pause');
   ok(a.view()==='settings'&&localStorage.getItem('pr1.history')===priors,'focused stop exits without history');
   cmd('stops');go(B.a);
   ok(a.g().trial.series.results.length===0,'stop replay starts fresh');
   go(B.start);if(a.view()==='run')cmd('pause');
   ok(a.view()==='settings','stop practice returns to the settings page');
   cmd('stops:1');ok(q('.stopPickMenu')&&q('[data-cmd="timeOpen"]'),'open timing from range selection');
   go(B.x);ok(q('[data-cmd="timeAngle:4"]').getAttribute('aria-pressed')==='true','start at selected range midpoint');
   go(B.b);ok(q('.stopPickMenu .navFocus')?.textContent.includes('横拉'),'back returns to previous group');
   cmd('timeOpen');cmd('timeAngle:7');go(B.a);
   ok(a.g()?.trial?.series?.single===180&&a.g().trial.series.index===2,'select another group and start its 180 degree drill');
   go(B.start);if(a.view()==='run')cmd('pause');
   ok(a.view()==='settings'&&localStorage.getItem('pr1.history')===priors,'preview and single-angle practice stay unranked');
  }
  a.link({...device,lx:.012,ry:-.02});cmd('tab:2');cmd('next:bind_aim');
  ok(c.layout===4&&c.bind_aim===1&&c.bind_fire===0,'custom bindings swapped');
  cmd('prev:bind_aim');cmd('zero');ok(c.leftOffsetX===0&&c.rightOffsetY===0,'center clear');
  a.link(device);
  cmd('tab:4');for(let i=0;i<16&&c.optic!==1;i++)cmd('next:optic');ok(c.optic===1,'2x selected from compatible list');cmd('ads');
  const meter=all('#turnForm input')[1];meter.value='3000';meter.dispatchEvent(new Event('input',{bubbles:true}));
  const prevScale=c.ascale,saved=c.o0;cmd('accepttime');
  ok(c.ascale===prevScale&&c.o0===saved&&c.o1===235&&c.trim1!==1000,'one scope calibrated without changing adjacent settings');
  go(B.b);cmd('drill:4');
  a.link({...device,buttons:B.a,edge:B.a});
  ok(await waitFor(()=>a.view()==='count',1300),'A launches drill');
  a.forcePlay();a.link({...device,rx:.21,lx:.8,rt:1,lt:1,buttons:B.lt|B.rt,edge:B.rt|B.lt});
  await wait(550);
  ok(a.view()==='run'&&a.g().stats.shots>=3&&a.g().zoom>.84&&a.g().mx>0,'pad fires moves and aims');
  a.link({});ok(await waitFor(()=>a.view()==='pause'),'device unplug pauses');
  a.link(device);await wait(105);go(B.start);a.forcePlay();await wait(115);ok(a.view()==='run','resume after reconnect');
  cmd('pause');cmd('home');cmd('drill:5');cmd('start');a.forcePlay();await wait(175);await shot('precision');
  cmd('pause');cmd('home');cmd('help');await shot('keys');cmd('back');
  cmd('drill:0');go(B.y);cmd('tab:0');cmd('confirmreset');go(B.b);
  ok(a.view()==='home'&&c.preset===0,'reset and return');
  a.link({});await wait(100);
  go(B.y);
  for(let t=0;t<11;t++){
   cmd('tab:'+t);
   ok(q('.rail .on')&&all('[data-row]').length>=(t===10?3:10)&&!/NaN|undefined/.test(q('.settingsV2').textContent),'settings tab '+t);
   if([3,5,6,8].includes(t))await shot('tab'+t);
  }
  cmd('tab:0');
  const beforeLayout=JSON.stringify(Object.entries(c).filter(([k])=>k.startsWith('bind_')||k==='layout'));
  const checkCursor={...a.blank(),source:'XInput',slot:0,rx:.49};
  a.link(checkCursor);
  ok(await waitFor(()=>!!q('#padPointer')&&!q('#padPointer').hidden),'real right stick cursor begins at selected row');
  a.link({...checkCursor,rx:0,buttons:B.down,edge:B.down});
  ok(await waitFor(()=>q('#padPointer').hidden&&q('.tabs .active').dataset.setting==='stick'),'D-pad dismisses pointer and advances only once');
  a.link({});await wait(65);
  q('[data-cmd="pick:toggle:1"]').click();ok(c.toggle===1&&q('[data-cmd="pick:toggle:1"]').getAttribute('aria-pressed')==='true','direct selection does not cycle to opposite value');
  q('[data-cmd="pick:toggle:0"]').click();
  q('[data-cmd="branch:3"]').click();
  ok(q('.controlDesk').dataset.closed==='true'&&!q('[data-setting="dead"]').getClientRects().length,'advanced fields hidden when ALC disabled');
  go(B.b);ok(q('.tabs .active').dataset.cmd==='branch:3','back restores originating row');
  ok(beforeLayout===JSON.stringify(Object.entries(c).filter(([k])=>k.startsWith('bind_')||k==='layout')),'menu leaves game bindings intact');
  cmd('tab:3');const yaw=c.yaw;
  cmd('next:yaw');ok(!c.alc&&c.yaw===yaw,'disabled slider protected');
  cmd('next:alc');cmd('next:yaw');const newYaw=c.yaw;
  ok(c.alc===1&&newYaw===yaw+1&&!q('[data-slider="yaw"]').disabled,'custom yaw enabled');
  cmd('next:alc');ok(!c.alc&&c.yaw===yaw,'normal speed restored');
  cmd('next:alc');ok(c.yaw===newYaw,'custom speed restored');cmd('next:alc');
  cmd('tab:8');cmd('resolution');
  const res=(w,h)=>{all('#screenForm input').forEach((el,i)=>el.value=i?h:w);cmd('submitres')};
  res(7680,400);ok(a.view()==='dialog','reject invalid resolution');
  res(1920,1440);ok(a.view()==='settings'&&c.aspect===3,'4:3 match');
  await shot('video');
  cmd('tab:4');a.set('standardOptic',1);a.set('s4',5);
  cmd('tab:6');cmd('armory');cmd('bench:gun:23');
  ok(a.workshop.t.ayaw===200&&a.workshop.t.optic===12,'selecting a built-in zoom updates the preview speed');
  go(B.lt);go(B.rt);ok(a.workshop.t.magLevel===0&&a.workshop.t.barrel===0,'unsupported attachments unchanged');
  go(B.b);cmd('tab:4');a.set('standardOptic',0);
  cmd('tab:6');cmd('armory');cmd('bench:gun:1');cmd('bench:lens:9');go(B.lt);go(B.rt);
  const checkCfg=JSON.stringify(a.workshop.t);
  go(B.rs);await wait(92);
  const checker=a.workshop.meter;
  ok(checker&&checker.page===0&&q('#wallBoard').width>0&&q('#prClock').textContent.includes('/'),'range desk on stick press');
  if(checker.recent===2)go(B.x);
  ok(checker.group.rows.length===checker.w.capacity,'reference contains every round');
  const lastRound=checker.cursor;
  go(B.left);ok(checker.cursor===lastRound-1,'back one round');go(B.right);
  go(B.x);ok(checker.recent===1&&checker.group.rows.length>0,'deterministic spread sample');
  const oldRange=checker.distance;go(B.up);ok(checker.distance>oldRange,'board distance step');
  go(B.y);ok(checker.tempo===1,'cycle speed');go(B.a);
  await wait(145);ok(checker.playing&&checker.time>0,'group playback advances');go(B.a);
  ok(!checker.playing,'pause group');await shot('proofWall');
  go(B.rb);go(B.right);go(B.up);ok(checker.page===1&&q('#prHeading').textContent.includes('平射'),'flight view');
  await shot('proofFlight');
  go(B.rb);go(B.up);go(B.up);go(B.up);go(B.right);
  ok(checker.page===2&&checker.time>0&&q('#prData').textContent.includes('装填耗时'),'seek reload action');
  await shot('proofAction');
  go(B.x);go(B.up);
  ok(checker.sequence.swap.readyAt>0&&q('#prData').textContent.includes('可开火'),'switch ready clock');
  const camera=q('#prPosition');camera.value=camera.max;camera.dispatchEvent(new Event('input',{bubbles:true}));
  ok(Math.abs(checker.time-checker.total)<.001,'action slider seeks last frame');
  go(B.rb);ok(checker.page===3&&q('.crossing'),'tracking comparison route');go(B.y);go(B.left);
  go(B.a);ok(a.view()==='armory'&&!a.g(),'pair requires a controller before leaving the desk');
  a.link(device);ok(await waitFor(()=>q('#deviceStatus').classList.contains('ok')),'paired trial controller attached');
  const initialScores=a.history().length;
  ok(checker.rangeIndex===0&&!checker.ads,'5m hip trial');go(B.a);
  for(let i=0;i<2;i++){
   const sample=a.g();ok(sample.study?.index===i&&sample.c.targetComp===i&&sample.base===5,'trial order '+i);
   a.forcePlay();await waitFor(()=>a.view()==='run');
   const u=a.play({...a.blank(),source:'XInput',rx:.28,rt:1},sample.c,new Set(),new Set());
   for(let n=0;n<1230&&!sample.done;n++){
    u.st.x=Math.cos(sample.time*6)*.24;sample.advance(.01,u);
   }
   ok(!sample.stats.shots&&!sample.mx&&sample.done,'read-only tracking exercise '+i);
   ok(await waitFor(()=>a.g()!==sample),'trial transition '+i);
  }
  ok(checker.report?.length===2&&checker.report.every(r=>r.valid)&&q('.prPair'),'comparable local trials');
  ok(checker.order===1&&a.history().length===initialScores&&JSON.stringify(a.workshop.t)===checkCfg,'interleaved order, scores and equipment unchanged');
  await shot('proofCompare');go(B.a);ok(a.g().study.withAssist,'new trial order reversed');cmd('pause');
  ok(a.view()==='armory'&&checker.report?.length===2,'aborted trial preserves previous comparison');
  go(B.b);ok(!a.workshop.meter&&q('#turntable')&&JSON.stringify(a.workshop.t)===checkCfg,'return without selecting or changing equipment');
  a.link({});await wait(110);
  const rotation=a.workshop.angle;
  a.workshop.refresh(.16,.02);ok(a.workshop.angle===rotation,'stick drift does not rotate model');
  a.workshop.refresh(.72,.02);ok(a.workshop.angle>rotation,'right stick rotates model');
  go(B.a);ok(c.weapon===1&&c.backup===0&&c.optic===9&&c.barrel===1&&c.magLevel===1,'main gun and attachments saved');
  cmd('armory');cmd('bench:gun:23');ok(a.workshop.t.optic===12,'built-in sniper sight');go(B.right);go(B.x);
  ok(c.weapon===1&&c.backup===23&&c.backupOptic===13,'secondary equipped');
  cmd('armory');cmd('bench:gun:0');go(B.a);cmd('armory');cmd('bench:gun:1');go(B.a);
  ok(c.optic===9&&c.weapon===1,'optic retained after switching guns');
  a.set('drill',5);ok(c.weapon===1,'manual weapon overrides recommendation');
  cmd('recommend');ok(c.weapon===3&&c.backup===23,'restore recommended main without wiping the backup');
  a.set('drill',0);ok(c.weapon===0,'recommendation follows the drill after explicit reset');
  a.set('weapon',1);ok(c.optic===9,'recommendation leaves prior scope preferences intact');
  cmd('tab:5');
  await waitFor(()=>!q('#toast').classList.contains('show'));
  await shot('zones');
  ok(q('[data-setting="zoneModel"]').innerText.includes('三区')&&q('#keys').innerText.includes('门槛'),'zone panel shows the angular thresholds');
  q('[data-cmd="orbit"]').click();go(B.b);
  ok(a.view()==='settings'&&q('.rail .on').dataset.cmd==='tab:5','return to target compensation menu');
  ok(q('[data-setting="alcWidth"]')&&q('[data-slider="alcWidth"]').disabled,'standard mode protects the ALC width');
  cmd('zoneBench');
  ok(q('.crossPanel')&&q('[data-cmd="crossMode:0"]').getAttribute('aria-pressed')==='true','open crossing from compensation settings');
  go(B.b);ok(a.view()==='settings'&&q('[data-setting="zoneModel"]'),'crossing returns to compensation settings');
  a.set('zoneModel',0);
  ok(q('#keys').textContent.includes('1.35 → 0.15'),'gain legend updates in the same settings event, independent of frame timing');
  const threshold=q('[data-slider="fullSpeed"]'),settingsBefore=JSON.stringify(c),scoresBefore=a.history().length;
  await waitFor(()=>!q('#toast').classList.contains('show'));
  await shot('assist');
  ok(q('#keys').innerText.includes('1.35 → 0.15')&&q('#keys').innerText.includes('5.36 → 0.30'),'gain preview shows the three test speeds');
  ok(c.fullSpeed===27&&threshold&&q('[data-setting="compStyle"]').innerText.includes('0.30'),'PC preset has an adjustable relative speed threshold');
  threshold.value=42;threshold.dispatchEvent(new Event('input',{bubbles:true}));
  ok(q('#keys').textContent.includes('3 → 0.24'),'velocity coefficient updates synchronously');
  ok(c.fullSpeed===42&&q('[data-setting="fullSpeed"]').innerText.includes('4.2 m/s'),'threshold slider and units');
  ok(await waitFor(()=>q('#keys').innerText.includes('3 → 0.24')),'live curve and numeric preview change with threshold');
  a.set('targetComp',0);
  ok(q('#keys').textContent.includes('已关闭'),'disable feedback updates before the next frame');
  ok(await waitFor(()=>q('#keys').innerText.includes('已关闭')),'disabled preview');
  a.set('targetComp',1);
  a.set('fullSpeed',27);a.link(device);await wait(100);
  q('[data-cmd="pace"]').click();
  ok(await waitFor(()=>a.view()==='run'&&a.g()?.pace&&a.g().time>.04),'open paced drill from assist settings');
  const pace=a.g();
  ok(pace.c.assistGuide===2&&pace.base===15&&!pace.guided&&pace.followGain===0,'idle controller never steers in the lab');
  a.link({...device,ly:.28});
  pace.time=1.96;
  ok(await waitFor(()=>pace.relativeSpeed>1&&pace.relativeSpeed<1.7&&pace.followGain>0&&pace.followGain<.3,1600),'slow crossing has reduced tracking');
  pace.time=3.98;
  ok(await waitFor(()=>pace.followFull&&pace.helpState==='跟随满效'&&pace.followGain===.3,1400),'normal crossing reaches 0.30');
  send('shot:pace');ok(await waitFor(()=>msg.shot?.name==='pace'),'paced follow HUD rendered');
  a.link({...device,rx:.01});ok(await waitFor(()=>pace.followGain===0&&!pace.guided),'centre noise releases rotation');
  a.link({...device,edge:B.start,buttons:B.start});
  ok(await waitFor(()=>a.view()==='settings')&&q('.rail .on').dataset.cmd==='tab:5'&&!a.g(),'menu returns to assist tab');
  a.link(device);await wait(85);
  ok(JSON.stringify(c)===settingsBefore&&a.history().length===scoresBefore,'pace test preserves settings and scores');
  cmd('pace');a.finish();ok(a.view()==='settings'&&!a.g()&&a.history().length===scoresBefore,'practice cannot leak into history');
  a.set('zoneModel',1);a.set('assistGuide',2);a.set('stickGuide',1);cmd('tab:7');a.set('drill',2);a.set('distance',1);
  go(B.b);a.link({...device,lx:.17});
  cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');
  ok(await waitFor(()=>a.g().guided),'local assist active in bubble');
  a.link({...device,lx:.156});await shot('close');
  const rangeGame=a.g();
  ok(Math.abs(arena.cam.aspect-4/3)<.001&&arena.box.stretch>1&&q('#hud').clientWidth===q('#sky').clientWidth,'stretched camera and HUD size match');
  a.link({...device,lt:1,buttons:B.lt});await wait(360);
  await shot('two');ok(rangeGame.zoom>.99&&rangeGame.optic===9,'variable sight lower endpoint');
  a.link({...device,lt:1,buttons:B.ls|B.lt,edge:B.ls});
  ok(await waitFor(()=>rangeGame.optic===3),'sprint click changes ADS scope to 4x');
  a.link({...device,lt:1,buttons:B.lt});await shot('four');
  a.link({...device,buttons:B.y,edge:B.y});await wait(800);
  a.link({...device,lt:1,buttons:B.lt});await wait(550);
  ok(await waitFor(()=>rangeGame.gun===23&&rangeGame.optic===13&&rangeGame.zoom>.95&&!rangeGame.guided&&rangeGame.helpState.includes('狙击'),2400),'secondary 10x and long-glass exclusion');
  cmd('pause');cmd('home');a.link(device);
  a.set('drill',2);a.set('distance',12);a.set('fit',1);a.set('body',1);a.set('weapon',23);a.set('optic',13);
  cmd('start');a.forcePlay();a.link({...device,lt:1,buttons:B.lt});await wait(600);
  ok(await waitFor(()=>a.g()?.zoom>.99)&&arena.box.left>0&&Math.abs(arena.box.stretch-1)<.002&&a.g().targets[0].body===1,'letterbox and light frame');
  await shot('far');cmd('pause');cmd('home');a.link(device);cmd('video');cmd('confirmreset');go(B.b);
  go(B.ls);cmd('bench:trace');
  const bench=a.workshop,fixture=document.createElement('canvas');fixture.width=1280;fixture.height=720;
  const fctx=fixture.getContext('2d');
  fctx.fillStyle='#29404a';fctx.fillRect(0,0,1280,720);fctx.strokeStyle='#496572';fctx.lineWidth=1.3;
  for(let i=0;i<=1280;i+=40){fctx.beginPath();fctx.moveTo(i,0);fctx.lineTo(i,720);fctx.stroke()}
  for(let j=0;j<=720;j+=40){fctx.beginPath();fctx.moveTo(0,j);fctx.lineTo(1280,j);fctx.stroke()}
  const marks=[[640,415],[645,397],[658,379],[668,359],[654,338],[632,322],[612,301],[611,282]];
  fctx.fillStyle='#ddd1b1';for(const [x,y] of marks){fctx.beginPath();fctx.arc(x,y,4.9,0,Math.PI*2);fctx.fill()}
  const blob=await new Promise(ok=>fixture.toBlob(ok,'image/png'));
  await bench.load(new File([blob],'synthetic.png',{type:'image/png'}));
  ok(bench.image?.width===1280,'local screenshot decode');
  bench.points=marks.slice();bench.updateTrace();await shot('marks');
  ok(bench.path?.length===7&&bench.path[0][0]>0&&bench.path[0][1]>0,'pixel to angle transform');
  const beforeGlass=bench.path[0][0];go(B.y);ok(bench.path[0][0]>beforeGlass,'ADS calibration depends on FOV');
  go(B.x);ok(bench.path.length===6,'undo mark');go(B.a);
  ok(a.view()==='armory'&&!bench.image&&q('.graphs .pill').textContent==='个人描点','personal data and bitmap disposal');
  const store=localStorage.getItem('pr1.paths');ok(store.length<260&&!store.includes('synthetic')&&Object.keys(JSON.parse(store)).length===1,'only angular offsets stored');
  cmd('bench:trace');cmd('bench:erase');ok(a.view()==='trace'&&bench.confirm==='erase','confirm delete');cmd('bench:erase');
  ok(a.view()==='armory'&&localStorage.getItem('pr1.paths')==='{}','remove only saved path');
  go(B.b);cmd('home');
  a.link(device);await waitFor(()=>a.pad()?.source==='XInput');
  go(B.y);cmd('tab:2');cmd('bindwizard');
  ok(a.view()==='binding','start setup wizard');await shot('wizard');
  function clickPress(bit){
   return new Promise(async resolve=>{
    a.link(device);await wait(76);a.link({...device,buttons:bit,edge:bit});await wait(64);a.link(device);await wait(62);resolve();
   });
  }
  await clickPress(B.lb);await clickPress(B.lb);
  ok(all('.keySteps .done').length===1,'duplicate blocked in wizard');
  await clickPress(B.back);ok(a.view()==='settings'&&c.layout===0,'cancel wizard keeps original');
  cmd('bindwizard');
  for(const bit of [B.lt,B.rt,B.lb,B.rs,B.x,B.y,B.ls,B.b,B.left])await clickPress(bit);
  ok(a.view()==='dialog'&&q('.navFocus')?.dataset.cmd==='bindsave','release final D-pad input before accepting custom controls');go(B.a);
  ok(a.view()==='settings'&&c.layout===4&&c.bind_hop===8&&c.bind_slide===7&&c.bind_melee===3,'custom button set applied');
  cmd('confirmreset');go(B.b);go(B.ls);cmd('bench:class:7');
  ok(all('.model').length===3&&bench.t.optic===16,'akimbo gun shelf');
  go(B.down);ok(bench.t.weapon===26&&bench.t.optic===16,'akimbo shotgun');
  go(B.down);ok(bench.t.weapon===3&&bench.t.alt===1&&bench.t.optic===16,'akimbo heavy pistol');
  await shot('akimbo');go(B.a);a.set('body',2);a.set('distance',1);a.set('botStyle',3);
  cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');await shot('pair');
  ok(a.g().weapon.dual&&arena.viewModel.current.length===2,'dual weapon viewmodel and heavy target');
  cmd('pause');cmd('home');cmd('video');cmd('confirmreset');go(B.b);
  for(let j=0;j<3;j++){
   a.set('body',j);cmd('home');await shot('form'+j);
  }
  a.set('outfit',1);cmd('home');await shot('armor');
   a.set('outfit',2);a.set('body',0);cmd('home');await shot('violet');
   ok(c.outfit===2&&arena.preview.outfit===2,'third palette applied to lobby');
   a.set('outfit',0);
  a.set('drill',2);a.set('body',3);a.set('distance',3);a.set('duration',3);
  const seen=new Set(),subs=new Set();
  for(let n=0;n<29;n++){
   a.set('weapon',n);
   if(c.alt)a.set('alt',0);
   cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');
   const trial=a.g();
   if(!await waitFor(()=>arena.viewModel.id===n&&a.g().time>0,2600))throw Error('model '+n);
   seen.add(trial.weapon.id);
   if(trial.weapon.alt){
    trial.switchMode();subs.add(trial.weapon.id);
    if(!await waitFor(()=>arena.viewModel.current.length===1+Number(trial.weapon.dual)&&!trial.swapping,2100+1000*trial.weapon.handling.prime))throw Error('variant '+n);
   }
   if(n===19){a.link({...device,buttons:B.rt|B.lt});await wait(410);await shot('bow');a.link(device)}
   cmd('pause');cmd('home');
  }
  ok(seen.size===29&&subs.size===12,'draw all gun models plus alternate modes');
  log('resource counts '+JSON.stringify(arena.r.info.memory));
  ok(arena.r.info.memory.geometries<760&&arena.r.info.memory.textures<115,'bounded geometry and texture allocation');
  cmd('video');cmd('confirmreset');go(B.b);

  // Rehearse the standard -> advanced (zero values) -> standard route.
  a.link(device);go(B.y);cmd('tab:0');
  const sample={gamepad_aim_speed:3,gamepad_aim_speed_ads_0:1,gamepad_look_curve:4,
   gamepad_use_per_scope_ads_settings:0,gamepad_use_per_scope_sensitivity_scalars:1,
   gamepad_custom_enabled:0,gamepad_custom_hip_yaw:0,gamepad_custom_ads_yaw:0,gamepad_custom_deadzone_out:.01,
   cl_fovScale:1.7,sightRGB:0xff08dd,screenWidth:1920,screenHeight:1440};
  for(let i=0;i<8;i++){
   sample['gamepad_ads_advanced_sensitivity_scalar_'+i]=[2.1,2.3,2.3,2.3,2.8,2.8,2.8,2.8][i];
   sample['gamepad_aim_speed_ads_'+i]=[1,2,2,2,2,2,3,3][i];
  }
  for(const field of ['ads','hip'])for(const n of ['yaw','pitch','turn_yaw','turn_pitch','turn_delay','turn_time'])sample['gamepad_custom_'+field+'_'+n]=0;
  {
   const local={...sample,gamepad_deadzone_index_move:1,gamepad_deadzone_index_look:0,gamepad_trigger_threshold:0,cl_fovScale:1.55,
    gamepad_ads_advanced_sensitivity_scalar_0:2.055,gamepad_ads_advanced_sensitivity_scalar_2:2.37,gamepad_button_layout:5};
   const before={...c};
   a.home();a.surveyProfile(local);
   ok(q('#aimHome')?.classList.contains('pending')&&c.o0===before.o0,'home offers local values without applying');
   go(B.rt);await waitFor(()=>q('.aimDiff'));
   ok(a.view()==='dialog'&&!q('[data-cmd=follow]'),'RT opens comparison and incomplete configs cannot follow');
   go(B.b);a.previewProfile(local);
   ok(q('.aimDiff').textContent.includes('2.055')&&q('.aimDiff').textContent.includes('108.5'),'profile retains exact optic and FOV');
   const srcFov=before.fovType===0&&before.fov<=110?70*(1+(before.fov-70)*.01375):Math.min(119,before.fov+(before.fovFine||0)*.001);
   ok(q('.aimDiff').textContent.includes('只换视野')===(srcFov!==108.5),'hide the duplicate reference when actual fields of view match');
   go(B.b);a.previewProfile({...local,cl_fovScale:srcFov===119?1.50:1.70});
   const testRows=all('.aimDiff tbody tr').map(row=>row.innerText);
   ok(testRows.some(s=>s.includes('同步全部 · 当前瞄具'))&&testRows.some(s=>s.includes('只换视野 · 当前瞄具')),'separate field of view and final sensitivity deltas');
   ok(!q('.aimDiff').textContent.match(/NaN|Infinity|undefined/)&&c.fov===before.fov&&c.fovFine===before.fovFine,'sync estimate does not write settings');
   q('#toast').classList.remove('show');await shot('syncFocus');
   go(B.b);a.previewProfile(local);
   q('#toast').classList.remove('show');await shot('sync');
   const box=q('.aimDiff');go(B.rb);await wait(80);
   ok(box.scrollTop>0||box.scrollHeight<=box.clientHeight,'compare all local rows with bumpers');
   go(B.lb);cmd('follow');
   ok(c.o0===205.5&&c.layout===before.layout&&c.scale===before.scale&&c.turnModel===1,'follow leaves calibration and controls intact');
   const other={...local,gamepad_ads_advanced_sensitivity_scalar_0:2.125};
   a.home();a.surveyProfile(other);
   ok(c.o0===212.5&&!q('#aimHome').classList.contains('pending'),'second clean sync applies new source');
   a.set('o0',221.5);a.home();a.surveyProfile(other);
   ok(c.o0===221.5&&q('#aimHome').textContent.includes('微调'),'manual edits pause follow');
   a.set('o0',212.5);a.settings(0,0);a.previewProfile(other);
   ok(q('[data-cmd=undoAim]')&&q('[data-cmd=unfollow]'),'offer restore and stop');
   cmd('undoAim');
   ok(c.o0===205.5&&!JSON.parse(localStorage.getItem('pr1.aimRule')).follow,'one-step restore clears automatic changes');
   Object.assign(c,before);a.settings(0,0);
  }
  a.previewProfile(sample);await shot('import42');go(B.a);
  ok(c.look===4&&c.zoom===2&&c.useOptic&&!c.standardOptic&&!c.alc&&c.accent===4&&c.sightRGB===0xff08dd,'4-2 independent switches and RGB');
  go(B.b);go(B.rs);q('#toast').classList.remove('show');
  ok(a.view()==='school'&&q('.cupMeta').innerText.includes('55°/s')&&q('.cupMeta').innerText.includes('20°/s')&&q('.cupHead').innerText.includes('0 OF 6'),'4-2 mixed optic profile has independent record bank');
  await shot('camp42');go(B.b);go(B.y);
  cmd('tab:0');for(let j=0;j<8;j++)go(B.down);
  q('#toast').classList.remove('show');
  go(B.y);
  ok(c.wideSettings===1&&!q('#meter').offsetWidth,'Y expands the settings list and stops reading the sidebar');
  q('[data-setting="look"]').scrollIntoView({block:'center'});await shot('control42');
  ok(q('[data-setting="look"] .value').textContent.includes('4')&&q('[data-setting="zoom"] .value').textContent.includes('2'),'controller tab renders standard 4-2');
  cmd('tab:3');await shot('alcOff');
  ok(q('[data-slider="yaw"]').disabled&&q('[data-slider="yaw"]').value==='0','dormant zero preserved in UI');
  cmd('next:alc');ok(!c.yaw&&!c.ayaw&&c.outer===1,'actual advanced bank');
  await shot('alcOn');q('.tabs').scrollTop=q('.tabs').scrollHeight;await shot('alcTail');cmd('scopes:1');
  ok(q('.tabs .active')?.dataset.setting==='useOptic','advanced optic entry');
  q('#toast').classList.remove('show');await shot('scopes42');
  q('[data-cmd="number:o2"]').click();
  const input2=q('#directValue input');
  ok(a.view()==='dialog'&&input2?.value==='2.3','numeric field shows 3x scale in display units');
  input2.value='12.2';cmd('setnumber:o2');
  ok(a.view()==='dialog'&&c.o2===230,'out of bounds optical value rejected');
  input2.value='2.37';cmd('setnumber:o2');
  ok(c.o2===237&&q('[data-slider="o2"]').value==='237'&&q('[data-setting="o2"] .value').textContent==='2.37','exact slider, value label and config all agree');
  q('[data-cmd="number:o2"]').click();q('#directValue input').value='2.365';cmd('setnumber:o2');
  ok(c.o2===236.5&&q('[data-slider="o2"]').value==='236.5'&&q('[data-setting="o2"] .value').textContent==='2.365','thousandth optic readout stays exact');
  a.set('o2',230);go(B.b);ok(q('.controlDesk')?.dataset.screen==='3','optic subpage returns to custom looks');
  cmd('tab:3');cmd('next:alc');ok(c.yaw===240&&c.ayaw===60&&c.o2===230,'return to normal with scope values');
  cmd('tab:0');cmd('scopes:0');ok(q('.tabs .active')?.dataset.setting==='standardOptic','normal optic entry');
  q('#toast').classList.remove('show');await shot('normal42');
  ok(q('[data-setting=s0] button').disabled&&!q('[data-setting=zoom] button').disabled&&c.o2===230,'normal optics off without clearing advanced optics');
  q('[data-cmd="wideSettings"]').click();
  ok(!c.wideSettings&&q('.tabs .active')?.dataset.setting==='standardOptic','details panel reopens at the same selection');
  a.set('weapon',7);a.set('optic',2);cmd('audit');
  ok(q('.ratebox tr.active')?.textContent.includes('42.4'),'calibrated 3x in rate preview');await shot('rates');
  ok(q('#turnTable tbody tr').textContent.includes('0.480')&&q('#turnTable').scrollWidth<=q('#turnTable').clientWidth+1,'launch time includes standard ramp and fits the table');
  const historySize=a.history().length;
  cmd('spin');a.link({...device,rx:1,rt:1,buttons:B.rt});
  ok(await waitFor(()=>a.g()?.trial?.lap>0)&&Math.abs(a.g().trial.lap-360/460)<.001,'bench measures actual horizontal revolution');
  ok(a.g().targets.length===0&&a.g().stats.shots===0,'bench ignores combat');
  ok(Math.abs(a.g().trial.flick.at180-.47954)<.001,'live stick meter includes the acceleration phase');
  a.link(device);await wait(100);a.g().startTrial();a.link({...device,rx:-1});
  await waitFor(()=>a.g().trial.flick.arc>=85);
  a.link(device);await waitFor(()=>a.g().trial.flick.result);
  ok(a.g().trial.flick.result?.dir===-1&&a.g().trial.flick.result?.target===90,'recenter captures left turn landing');
  q('#toast').classList.remove('show');await shot('landing');
  a.link({...device,rx:1,lt:1,buttons:B.lt});await wait(790);
  ok(a.g()?.zoom===1&&Math.abs(a.g().trial.x-42.43)<.15&&a.g().trial.lap===0,'bench resets on ADS');
  await shot('spin');a.link(device);cmd('pause');
  ok(a.view()==='settings'&&!a.g()&&a.history().length===historySize,'bench exits to settings without saving');
  cmd('film:1');await shot('film');go(B.b);
  a.set('weapon',20);a.set('optic',5);cmd('audit');
  const table=q('.ratebox'),activeRow=q('tr.active'),r0=table.getBoundingClientRect(),r1=activeRow.getBoundingClientRect();
  ok(r1.bottom<=r0.bottom+2&&r1.top>=r0.top+1,'long table opens at selected optic');
  go(B.lb);await wait(140);ok(table.scrollTop<=1,'LB starts at short optics');
  go(B.rb);await wait(140);ok(table.scrollTop+table.clientHeight+2>=table.scrollHeight,'RB reveals longest optics');
  go(B.b);go(B.b);
  a.set('drill',2);a.set('body',0);a.set('duration',3);a.set('botStyle',3);a.set('assistGuide',0);a.set('stickGuide',0);
  for(const [gun,lens,range,name] of [[0,0,9,'one'],[1,1,4,'bruiser'],[7,2,4,'ranger'],[5,9,4,'circle2'],[5,3,4,'circle4'],[20,10,6,'long4'],[20,5,10,'long8'],[1,14,9,'holo'],[1,8,9,'holo12'],[0,7,9,'iron'],[5,7,1,'coil'],[0,0,1,'closeOne']]){
   a.set('weapon',gun);a.set('optic',lens);a.set('distance',range);
   a.link(device);cmd('start');a.forcePlay();await waitFor(()=>a.view()==='run');
   if(lens===2)await shot('hip42');
   if(name==='closeOne')await shot('crest');
   a.link({...device,lt:1,buttons:B.lt});
   ok(await waitFor(()=>a.g()?.zoom>.998&&a.g().optic===lens&&arena.viewModel.current[0]?.optic===lens,1800),'visible ADS '+name);
   await shot(name);
   if(lens===9){
    const m=arena.viewModel.current[0].sight;
    a.g().switchOptic();await wait(240);
    ok(a.g().optic===3&&arena.viewModel.current[0].sight===m&&!a.g().lens.from,'variable power reuses physical frame');
   }
   cmd('pause');cmd('home');a.link(device);
  }
  ok(arena.viewModel.cache.size<=5&&arena.held.children.length<=8,'only five recently used hands kept after weapon sweep');
  ok(arena.r.info.programs.every(p=>p.diagnostics?.runnable!==false),'all active GPU programs compiled');
  const maps=new Set();for(const scene of [arena.s,arena.held])scene.traverse(n=>{
   if(n.material?.isMeshPhongMaterial&&n.material.map)maps.add(n.material.map);
   if(n.material?.normalMap)maps.add(n.material.normalMap);
   for(const u of Object.values(n.material?.uniforms||{}))if(u.value?.isTexture)maps.add(u.value);
  });
  ok(maps.size>=6&&Array.from(maps).every(x=>x.image?.width>0),'six embedded surface maps decode offline');
  ok(q('#failure').hidden,'no uncaught render failure');
  log('PASS '+n);
 }catch(e){log('FAILED '+String(e)+' '+String(e.stack));try{await shot('error')}catch{}}
 finally{send('qaend')}
})()

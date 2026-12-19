(async()=>{
 const original=api,trace=line=>original('trace',{line}),test=async(v,n)=>{if(!v)throw Error(n);await trace('ok '+n)};
 const fixture=(text,x=380,y=617,h=24,width=240)=>({text,x,y,h,right:x+width}),frame=(...a)=>({width:1000,height:1000,lines:a.map((v,i)=>typeof v==='string'?fixture(v,380,608+i*35):v)});
 try{
  await ready;$('#launch')?.remove();go(11);
  await test(!clipOptions({seconds:8,quality:0,good:true,bad:true}).results&&!$('#clipResults').checked,'old profiles use combat clips by default');
  await test(clipOptions({...clipDefaults,results:true}).results===true&&!('mic' in clipOptions({...clipDefaults,mic:true})),'optional result footage, microphone not persisted');
  const pos=[
   ['击倒了 追风',4],['KNOCKED DOWN Jack',4],['已淘汰 桃花',8],['淘汰 Sage',8],['Eliminated FastOne',8],['KNOCKED DOWN [TAG] Other   121 DAMAGE INFLICTED',4],
   ['擊倒 小巷 造成了 136 傷害',4],['击倒了对手 156 伤害',4],['你是冠军！',1],['YOU ARE THE CHAMPION',1],
   ['ELIMINATED BY Pathfinder',6],['KNOCKED DOWN BY Wraith',6],['你被小白击倒',6],['你已倒地',6],['你已被擊倒',6],['敌方小队已全灭',9],['SQUAD WIPE',9]
  ];
  for(const [s,n] of pos)await test(clipFromHud(frame(s))===n,'personal cue '+s);
  const neg=[
   '助攻 击倒 Axx','KNOCKED DOWN ASSIST PILOT','ASSIST ELIMINATION APEX','击倒护盾','剩余小队 4','KNOCKDOWN SHIELD','淘汰 12','击倒 23','小队全灭','SQUAD ELIMINATED','造成 189 伤害','击倒数 18','击倒 敌人','击倒挑战 2','125 Damage Inflicted','KNOCKED DOWN','淘汰','队友击倒队长','本场比赛排名 4','击杀 / 助攻 / 击倒'
  ];
  for(const s of neg)await test(!clipFromHud(frame(s)),'ignore '+s);
  for(const f of [frame('KNOCKED DOWN Bravo','SPECTATING'),frame('ELIMINATED Bravo','DEATH RECAP'),frame('击倒了 小花','小队排名 #3'),frame('比赛总结','淘汰 AAAAA'),frame(fixture('击倒了 小花',788,130,23,180)),frame(fixture('击倒了 小花',312,90,23,210)),frame(fixture('KNOCKED DOWN Test',330,540,4,220))])
    await test(!clipFromHud(f),'ignore restricted surfaces');
  await test(combatCues(frame('KNOCKED DOWN','134 DAMAGE INFLICTED'))[0]?.strong,'two complementary lines survive hidden name');
  await test(combatCues(frame(fixture('击倒了',307,652,23,135),fixture('AXX_E',458,651,24,127)))[0]?.strong,'label and name separated by OCR');
  let times=[],confirm=0;
  api=(cmd,args)=>{if(cmd==='clipMark'){times.push(args.reason);return Promise.resolve(true)}if(cmd==='confirmNext'){confirm++;return Promise.resolve()}return original(cmd,args)};
  const w=watch;w.live=true;w.clips={...clipDefaults};
  const start=Date.now(),cue=(ms,text)=>clipScan(w,frame(text),null,start+ms);
  cue(5,'KNOCKED DOWN Falcon');cue(300,'KNOCKED DOWN FaIcon');cue(520,'KNOCKED DOWN Falcon');
  await test(times.join()==='4','single frame, dedupe repeated name');
  cue(720,'KNOCKED DOWN King01');cue(1100,'KNOCKED DOWN King02');cue(1300,'KNOCKED DOWN King02');
  await test(times.join()==='4,7,7','fast triple knock and distinct suffixes');
  cue(2000,'ELIMINATED Falcon');cue(2300,'ELIMINATED Falcon');cue(3200,'SQUAD WIPE');
  await test(times.join()==='4,7,7,8,9','elimination and wipe extend same fight');
  const result={d:{type:'game',damage:1800,kills:5,place:3}};
  clipScan(w,frame('小队排名 #3'),result,start+9000);
  await test(times.length===5,'summary screen is not combat');
  w.clips.results=true;clipScan(w,frame('小队排名 #3'),result,start+9400);
  await test(times.at(-1)===2,'legacy clips remain available');
  w.clips.bad=false;cue(11000,'你已倒地');await test(times.length===6,'suppress own death when disabled');
  w.clips.good=false;w.clips.bad=true;cue(12500,'ELIMINATED Eagle');cue(13000,'你被玩家击倒');
  await test(times.length===7&&times.at(-1)===6,'only own death enabled');
  w.clips={...clipDefaults};const weak=frame(fixture('击倒 KZ',325,455));
  clipScan(w,weak,null,start+16000);await test(times.length===7&&confirm,'weak cue needs confirmation');
  clipScan(w,weak,null,start+16200);await test(times.length===8&&times.at(-1)===4,'second weak cue confirms');
  w.live=false;w.clips=null;
  for(let n=0;n<=9;n++){
   const row=parseClip({name:'1797500000000_'+n+'_15800_1920_1080_ab321ab232.mp4',size:1234567});
   await test(row&&row.why===n&&row.kind===([5,6].includes(n)?2:n?1:3),'category preserved '+n);
  }
  await test(!parseClip({name:'1797500000000_10_15800_1920_1080_ab321ab232.mp4'}),'unrecognised names ignored');
  await test(!diagnostic.length,'no runtime errors');await trace('PASS');
 }catch(e){await trace('ERROR '+e+' '+e.stack)}
 await original('finish');
})();

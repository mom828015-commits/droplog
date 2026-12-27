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
  // Mixed playlists in one session, including localized names, a queue switch,
  // spectator screens, ambiguous labels and independent chart fragments.
  {
   const result=(mode,hero,map='风暴点',score=null,nick=opts.nickname)=>make('比赛总结',nick,'小队排名 #5','击杀 5','助攻 3','死亡 1','造成伤害 1267',map,...(mode?[mode]:[]),...(hero?[hero]:[]),...(score!=null?['本局净 RP '+signed(score)]:[]));
   const labels=['排位赛','非排位','外卡','团队死斗','进化版机器人大逃杀'];
   const persons=['班加罗尔','轟哥','亡靈','Mad Maggie','BALLISTIC'];
   for(let mi=0;mi<5;mi++){
    const map=mi===3?'雷霆擂台':'风暴点';
    const d=evaluateFrame(result(labels[mi],persons[mi],map,mi?null:-38),opts);
    const r=buildMatch(d,opts,Date.now());
    await test(d.identified&&d.mode===modes[mi]&&d.legend===names[mi]&&r.mode===modes[mi]&&r.map===(mi===3?'雷霆擂台 · 团队死斗':map)&&r.rp===(mi?null:-38),'playlist overrides fallback '+mi);
   }
   for(const [raw,want] of [['非排位','匹配'],['RANKED LEAGUES','排位'],['WILD CARD / TRIOS','外卡'],['RANKED / TRIOS','排位'],['UNRANKED','匹配'],['機器人大逃殺進化版','人机'],['TEAM DEATHMATCH','混合模式'],['CONTROL',null],['控制模式','混合模式'],['正在匹配',null],['外卡每日任务',null],['参加4场排位赛',null],['Unranked bonus',null],['枪械控制',null]]){
    await test(readModeBanner(make(raw).lines,'').mode===want,'playlist words '+raw);
   }
   const me={...opts,nickname:'Pilot54'};
   await test(names.length===28&&legends.every(([cn,en])=>[cn,en,'Legend: '+en,'傳奇 '+cn].every(s=>ownLegend(make(s).lines,me).legend===cn)),'28 names, both labels and display languages');
   await test(!ownLegend(make('Horizon').lines,{...me,nickname:'Horizon'}).legend,'a matching gamer tag is not a legend');
   await test(!ownLegend(make('ASH','WRAITH').lines,me).legend,'two possible legends require review');
   await test(!ownLegend([{text:'ASH',clipped:true}].filter(Boolean),me).legend,'cut legend cannot decide');
   const rivals=make('你的队伍',line('Other',2,150),line('恶灵',3,150),line('[ABC] '+me.nickname,2,780),line('生命線',3,780),line('Horizon',2,1450),line('地平线',3,1450),'WILDCARD','OLYMPUS');
   const check={opts:me,live:true,detectAll:true};
   let tick=Date.now()-18000;
   const visit=(a,pass=true,time=tick+=50)=>{
    const f=rankedScene(a,check),d=pass?evaluateFrame(a,me):null;
    markLineup(check,a,f,d,time);return d;
   };
   visit(rivals,false);
   await test(!check.lineup.introOK,'one squad introduction does not persist');
   visit(rivals,false);
   await test(check.lineup.introOK==='命脉'&&check.lineup.modeOK==='外卡','only repeated legend underneath the local nickname');
   visit(make('SPECTATING','WRAITH','外卡'),false);
   const end=result(null,null,'OLYMPUS',null,me.nickname);
   const aligned=[visit(end),visit(end)];
   await test(aligned.every(d=>d.mode==='外卡'&&d.legend==='命脉'&&d.map==='奥林匹斯')&&verifiedMatch(...aligned,me),'squad intro carries through missing result labels');
   const switchHero=visit(result('外卡','密客','OLYMPUS',null,me.nickname));
   await test(switchHero.reviewContext&&!verifiedMatch(switchHero,switchHero,me),'result disagrees with introduction');
   visit(jump,false);
   await test(!visit(end).legend&&!check.lineup.modeOK,'a new drop forgets the old hero');
   visit(rivals,false);visit(rivals,false);
   const b=visit(result('排位','恶灵','奥林匹斯',82,me.nickname));
   await test(b.reviewContext&&!verifiedMatch(b,b,me),'contradictory modes and RP never auto-file');
   const stranger=visit(result(null,null,'OLYMPUS',null,'Other'));
   await test(!stranger.identified&&!stranger.legend,'previous player not applied to an unknown column');
   const word=(text,x,y,width,h)=>({text,x,y,right:x+width,h});
   const fractured=(sign,target)=>[word('比赛总结',30,30,100,24),word('总计 RP',420,220,104,28),word(sign,430,274,19,sign==='-'?4:19),word(target,453,sign==='-'?261:269,70,30)];
   for(const [sign,target,v] of [['+','152',152],['-','34 RP',-34],['+','0',null],['+','2445',2445],['+','30B',null],['+','2510',null],['~','45',null],['','82',null]]){
    const x=parseLines(fractured(sign,target));
    await test((x.data.rp??null)===v&&!x.explicitRP,'separate sign and value '+sign+target);
   }
   await test(parseLines([...fractured('-','34'),word('33',520,263,56,27)]).data.rp==null,'loose neighboring digit blocks separated sign');
   await test(parseLines([...fractured('-','35'),line('入场费 -35 RP',10)]).data.rp==null,'do not join entry fee');
   await test(parseLines([line('比赛总结'),{...line('净 RP +32'),alt:'净 RP +82'}]).data.rp==null,'two scales disagree on a digit');
   const renewed=parseLines([line('比赛总结'),{...line('本局 RP +2O2'),alt:'本局 RP +202'}]);
   await test(renewed.data.rp===202&&renewed.recovered&&!renewed.explicitRP,'second pass repairs intact signed token for review only');
   await test(!parseLines([line('比赛总结'),{...line('净 RP 2O2'),alt:'净 RP +202'}]).data.rp,'a second scale never invents a sign');
   await test(!parseLines([line('比赛总结'),{...line('净 RP +12O'),alt:'净 RP -120'}]).data.rp,'second pass must agree on printed polarity');
   for(const label of ['本局净 RP','MATCH RP TOTAL','本局排位积分','TOTAL RP CHANGE','RP 变化','NET RP EARNED'])
    await test(parseLines(make(label+' -37').lines).data.rp===-37,'explicit result heading '+label);
   // No new game may be certified from the user's preferred playlist.
   const absent=evaluateFrame(result(null,'命脉','风暴点',null,me.nickname),me);
   await test(!verifiedMatch(absent,{...absent},{...me,mode:'匹配'}),'default playlist stays a review draft');
   for(const [x,y] of [['匹配',null],['模式：匹配','匹配'],['普通模式','匹配'],['積位',null],['普通般',null],['排位任务',null],['YOU ARE IN CONTROL',null]]){
    await test(readModeBanner(make(x).lines,'').mode===y,'safe mode boundaries '+x);
   }
   const orig={opts:me,detectAll:true,round:{rp:23,written:true,at:tick,last:tick,sealed:true},lastSignature:'rp23'};
   const intro=rankedScene(rivals,orig);
   await test(intro.introduction&&!intro.jump&&!intro.post,'owned introduction detected');
   observeRankFrame(orig,intro,null,tick+20);
   await test(!!orig.round,'one header cannot depart a round');
   observeRankFrame(orig,intro,null,tick+21);
   await test(!orig.round&&orig.jumping&&!orig.lastSignature,'two owned introductions close the old round');
   for(const ls of [['YOUR SQUAD','SomeoneElse'],['YOUR TEAM',me.nickname,me.nickname],['YOUR SQUAD',me.nickname,'MATCH SUMMARY'],['SPECTATING',me.nickname,'YOUR TEAM'],['YOUR TEAM','20 SQUADS LEFT',me.nickname]]){
    await test(!rankedScene(make(...ls),orig).introduction,'no squad promotion '+ls.join(' '));
   }
   const swap={};
   roundVote(swap,'mode','外卡',1);roundVote(swap,'mode','外卡',2);roundVote(swap,'mode','人机',3);
   await test(!swap.modeOK&&swap.changedIdentity,'a competing playlist suspends the old vote');
   for(const [txt,choice] of [['排位联赛 — 风暴点','排位'],['外卡 - 奥林匹斯','外卡'],['GUN RUN','混合模式'],['挑战 - 外卡',null],['完成 - 匹配',null]]){
    await test(readModeBanner(make(txt).lines,'').mode===choice,'mode and map separator '+txt);
   }
   const hscore={live:true,opts:me,detectAll:true};
   const blurry={...badge(-32),sampled:3,badge:{rp:-32,resampled:true}};
   lossWitness(hscore,blurry,rankedScene(blurry,hscore),null,tick);
   await test(!hscore.lossBadge,'a scaled draft cannot corroborate a questionable minus sign');
   const recordTime=Date.now()-10000;
   const feedRow={legend:'生命線',matchTime:new Date(recordTime).toISOString(),rpChange:34,finalRp:8302};
   await test(uidRow(feedRow,Date.now()).row.legend==='命脉','localized UID hero');
   await test(uidRow({...feedRow,legend:'not a hero'},Date.now()).row.legend==='待确认','unrecognized UID hero stays unknown');

   {
    const cols=make('比赛总结','小队排名 #8','夕 卜 卡','风暴点',
     line('North',2,332),line('传奇 班加罗尔',3,332),line('击杀 8',5,332),line('助攻 4',6,332),line('造成亻方害 1748',7,332),
     line('Sierra',2,820),line('传奇 暴雷',3,820),line('击杀 9',5,820),line('助攻 5',6,820),line('造成伤害 1930',7,820),
     line(opts.nickname,2,1380),line('传奇 兰伯特',3,1380),line('击杀 6',5,1380),line('助攻 2',6,1380),line('造 成 亻 方 害 1384',7,1380));
    const right=evaluateFrame(cols,opts);
    await test(right.identified&&right.legend==='兰伯特'&&right.damage===1384&&right.kills===6&&right.mode==='外卡'&&right.recovered,'split damage caption selects the correct player at the right');
    await test(!verifiedMatch(right,right,{...opts,verify:true}),'a split column never auto-files');
    await test(evaluateFrame(cols,{...opts,nickname:'Sierra'}).damage===1930&&evaluateFrame(cols,{...opts,nickname:'North'}).damage===1748,'left and middle players stay distinct');
    await test(!evaluateFrame(cols,{...opts,nickname:'SomeoneElse'})?.identified,'missing name cannot inherit damage');
    const bad=make('比赛总结','造成亻方害 1.4','总造成亻方害 214','造成亻方害 30001',{...line('造成亻方害 121'),clipped:true},'造成亻方害 4121 RP',{...line('造成亻方害 909'),experimental:true});
    await test(!resultColumns(bad.lines,opts).some(l=>l.splitColumn),'reject clipped, aggregate, excess and non-numeric damage labels');
    await test(!resultColumns(make('训练场','造成亻方害 871').lines,opts).some(l=>l.splitColumn),'no caption repair outside a result');
    const broken={...line('亻 专 丁 山 、 2 ～ ．'),alt:'传奇 恶灵'};
    await test(!ownLegend([{...broken,alt:null}],opts).legend&&!ownLegend([{...broken,alt:'恶灵'}],opts).legend&&ownLegend([broken],opts).legend==='恶灵'&&ownLegend([broken],opts).enhanced,'require the complete legend heading in the independent crop');
    await test(!readModeBanner([{...line('夕卜卡'),alt:'匹配'}],opts.nickname).mode&&readModeBanner(make('夕卜卡').lines,'夕卜卡').mode==null,'ambiguous wildcard label and player name are ignored');
   }
   {
    const opt={...opts,verify:true,position:'auto',mode:modes[1]};
    const card=make('比赛总结',line('小队排名 #8',2,850),line(opt.nickname,6,830),line('传奇 幻象',8,840),line('击杀 7',11,850),line('助攻 3',13,850),line('造成伤害 1456',15,860),line('风暴点',2,1435));
    const undecided=evaluateFrame(card,opt);
    await test(!undecided.mode&&buildMatch(undecided,opt,Date.now()).note.includes('暂用预设'),'the fallback mode is visibly marked on a draft');
    const loose={...line('外卡',2,290),orphan:true};
    card.lines[0].labels=[loose];
    const filled=evaluateFrame(card,opt);
    await test(filled.mode===modes[2]&&filled.recovered&&!verifiedMatch(filled,filled,opt),'recovered mode belongs to the placement row, draft only');
    card.lines[0].labels=[{...loose,y:272}];
    await test(!evaluateFrame(card,opt).mode,'a teammate name outside the header is not the playlist');
    const snip=ownLegend([line('LEGEND: M 《 RAG E',4,840)],opt);
    await test(snip.legend==='幻象'&&snip.enhanced&&!ownLegend([line('M 《 RAG E',4,840)],opt).legend,'repair a split I only inside an exact legend field');
    const first={...filled,legend:null},other={...filled,legend:'幻象'};
    const run=(u,v)=>{const local={opts:opt,seenAt:0,pending:null};stableEvent(local,{...u},41);return stableEvent(local,{...v},130)};
    const event=run(first,other);
    await test(!event.verified&&event.d.legend==='幻象'&&event.d.reviewContext,'a second labeled read inside a repeated personal column can retain a hero for review');
    await test(!run({...first,identified:false},other).d.legend&&!run({...first,legend:'恶灵'},other).d.legend,'do not merge across missing identity or competing legends');
    await test(!run({...first,legendConflict:true},other).d.legend&&!run({...first,mode:modes[0]},other).d.legend,'a disagreement on mode or player prevents recovery');
   }

   {
    const same={...opts,position:'auto',verify:true};
    const one={type:'game',identified:true,mode:'外卡',map:'风暴点',legend:'恶灵',place:8,kills:6,assists:2,damage:1490,rp:null};
    const two={...one,mode:null};
    const pair=(u,v)=>{const local={opts:same,seenAt:0,pending:null};stableEvent(local,{...u},50);return stableEvent(local,{...v},125)};
    await test([pair(one,two),pair(two,one)].every(x=>x.d.mode==='外卡'&&!x.verified),'retain a sole header mode on either frame of a person-matched pending row');
    await test(!pair(one,{...two,map:'奥林匹斯'}).d.mode&&!pair(one,{...two,identified:false}).d.mode&&!pair(one,{...two,legend:'命脉'}).d.mode,'never restore one playlist across player, map or legend changes');
   }

   // Drive the complete queue and read the saved rows from the isolated database.
   start();w.detectAll=true;w.opts={...opts,mode:'匹配'};
   const before=new Set(db.rows.map(x=>x.id));
   for(let mi=0;mi<5;mi++){
    await send(jump);
    const block=result(labels[mi],persons[mi],mi===3?'雷霆擂台':'风暴点',mi?null:121);
    await two(block);
   }
   await stop();
   const after=(await saved()).rows.filter(x=>!before.has(x.id));
   await test(after.length===5&&modes.every((mode,i)=>after.filter(x=>x.mode===mode&&x.legend===names[i]&&x.rp===(i?null:121)).length===1),'actual database switches five playlists and five heroes');
  }

  await trace('PASS');
 }catch(e){await trace('ERROR '+e+' '+e.stack+' '+JSON.stringify({status:w?.status,error:w?.error,queue:w?.readings?.length,rows:db.rows.map(r=>r.rp),drafts:rankDrafts().map(d=>d.rp),inbox:db.cfg.inbox?.length,series:w?.series,reconciled:w?.reconciled}))}
 finally{api=host;await host('finish')}
})();

// Only local labels and known actions reach the page. Never insert remote markup.
const champSeed=[
 ['Group A vs B','28T04:00'],['Group C vs D','28T04:00'],
 ['Group B vs D','28T08:00'],['Group A vs C','28T08:00'],
 ['Group B vs C','29T04:00'],['Group A vs D','29T08:15'],
 ['Elimination Round 1','30T01:00'],['Winners Round','30T05:15'],
 ['Elimination Round 2','30T09:30'],['Match Point Finals','31T05:15']
].map(([name,when])=>({name,ts:Date.parse('2027-01-'+when+':00Z'),done:false}));
function champLabel(name){
 const group=/^Group ([A-D]) vs ([A-D])$/.exec(name);
 return group?group[1]+' vs '+group[2]:({'Elimination Round 1':'败者组第一轮','Winners Round':'胜者组','Elimination Round 2':'败者组第二轮','Match Point Finals':'赛点制总决赛'})[name];
}
function parseChamps(raw){
 const data=String(raw).replaceAll('\\"','"'),rows=new Map();
 for(const found of data.matchAll(/\{"isMatchPointFormat":[^{}]{1,230}"slug":\{[^{}]{1,220}\}[^{}]{1,600}\}/g)){
  try{
   const item=JSON.parse(found[0]),{name,startsAt,status,slug}=item;
   if(slug.eventSlug!=='champs-2027'||slug.yearSlug!=='year-6'||!champSeed.some(x=>x.name===name))continue;
   const ts=Date.parse(startsAt);
   if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(startsAt)||!(ts>=Date.UTC(2026,11)&&ts<Date.UTC(2027,6)))continue;
   rows.set(name,{name,ts,done:status==='completed'});
  }catch{}
 }
 if(rows.size!==champSeed.length)throw Error('赛程不完整');
 return [...rows.values()].sort((a,b)=>a.ts-b.ts);
}
function champGroups(data){
 const groups=[];
 for(const event of data){
  let slot=groups.at(-1);
  if(!slot||slot.ts!==event.ts){
   slot={ts:event.ts,labels:[],done:true};groups.push(slot);
  }
  slot.labels.push(champLabel(event.name));slot.done=slot.done&&event.done;
 }
 return groups.map(s=>({...s,title:s.labels.join('  /  ')}));
}
const esState={slots:champGroups(champSeed),busy:false,attempt:0,sync:0,failed:false,phase:''};
function champState(slots,now){
 // Time alone never establishes that a stream is live.
 const next=slots.findIndex(s=>s.ts>now&&!s.done);
 const current=slots.findLastIndex(s=>s.ts<=now);
 if(current>=0&&!slots[current].done&&now-slots[current].ts<4*3600000)return {i:current,due:true};
 return {i:next,due:false};
}
function esportsTick(now=Date.now()){
 const target=$('#esCount');if(!target)return;
 const {slots}=esState,{i,due}=champState(slots,now),slot=slots[i];
 const phase=i+'-'+due;
 if(phase!==esState.phase){
  esState.phase=phase;
  $('#esRound').textContent=slot?(due?'已到计划开赛时间':'下一场')+'　'+slot.title:'暂无后续排期';
  $('#esMoment').textContent=slot?seasonDate(slot.ts)+'　·　本机时间':'请到赛事官网查看后续安排';
  $('#esSchedule').innerHTML=slots.map((s,j)=>`<div class="esTime ${j===i?'nextSlot':''}"><span>${day(s.ts).slice(5).replace('-','/')}</span><b>${hour(s.ts)}</b><span>${esc(s.title)}</span>${s.done?'<small>已结束</small>':j===i?'<small>'+(due?'到点':'下一场')+'</small>':''}</div>`).join('');
 }
 target.textContent=!slot?'查看赛事回放':due?'开播情况以频道为准':seasonLeft(slot.ts,now);
}
function esportsStatus(){
 if(tab!==10||!$('#esStatus'))return;
 const {busy,sync,failed}=esState;
 $('#esStatus').textContent=busy?'正在获取 EA 赛程…':(failed?'更新失败 · ':'')+(sync?'EA 赛程 '+fmt(sync)+' 更新':'内置赛程 · 2026/12/13');
 $('[data-act=es-refresh]').disabled=busy;
}
async function refreshEsports(manual=false){
 if(esState.busy)return;
 const elapsed=Date.now()-esState.attempt;
 if(elapsed>=0&&elapsed<(manual?10000:300000)){
  if(manual)toast('刚刚查询过赛程，请稍后再试。');return;
 }
 esState.busy=true;esState.attempt=Date.now();esportsStatus();
 try{
  const schedule=parseChamps(await api('algsSchedule'));
  esState.slots=champGroups(schedule);
  esState.sync=Date.now();esState.failed=false;esState.phase='';
  await api('eventCache',{value:JSON.stringify({time:esState.sync,schedule})}).catch(()=>{});
 }catch{
  esState.failed=true;
  if(manual&&tab===10)toast('暂时无法更新，保留现有赛程。可以打开赛事官网核对。');
 }finally{
  esState.busy=false;if(tab===10){esportsStatus();esportsTick()}
 }
}
async function restoreEvents(){
 try{
  const {time,schedule}=JSON.parse(await api('eventCache'));
  if(!integer(time,Date.UTC(2026,10),Date.now()+60000)||!Array.isArray(schedule)||schedule.length!==champSeed.length)return;
  const names=new Set(champSeed.map(e=>e.name));
  if(!schedule.every(e=>names.delete(e.name)&&integer(e.ts,Date.UTC(2026,11),Date.UTC(2027,6))&&typeof e.done==='boolean'))return;
  if(!esState.sync){esState.slots=champGroups(schedule.sort((a,b)=>a.ts-b.ts));esState.sync=time;esState.phase='';if(tab===10){esportsTick();esportsStatus()}}
 }catch{}
}
function esportsPage(){
 const sources=[
  [8,'虎牙 APEX 赛事','大陆直连 · 中文直播与重播','play'],
  [0,'EA 多视角','队伍视角与地图','tv'],
  [1,'Twitch','PlayApex 官方主台','bars'],
  [2,'YouTube','ALGS 官方直播','play']
 ];
 const vods=[
  [4,'总决赛','11 月 1 日','04',3],
  [5,'小组赛 · 第二天上半场','10 月 30 日','02',0],
  [6,'小组赛 · 第一天上半场','10 月 29 日','01',4]
 ];
 const external=(idx,label)=>btn('es-web','','arrowUp','icon',idx,'用浏览器打开'+label);
 view.innerHTML=`<div class="esGrid">
 <section class="esHero" style="--esScene:url('${sceneMap(maps[1])}')">
  <div class="esEyebrow"><i></i> ALGS　/　YEAR 6</div>
  <h2>札幌冠军赛</h2>
  <div class="esRound" id="esRound"></div>
  <div id="esCount"></div><div id="esMoment"></div>
  <div class="row">${btn('es-watch','中文观赛','play','primary',8)}${btn('es-watch','赛事官网','arrow','soft',7)}</div>
 </section>
 <section class="panel esChannels">
  <div class="between"><h2>直播频道</h2><span>内置直连窗口</span></div>
  ${sources.map(([idx,label,sub,k])=>`<div class="esLine">
   <button type="button" class="esChoice" data-act="es-watch" data-v="${idx}"><span class="esMark src${idx}">${icon(k,20,k==='play'?'currentColor':'none')}</span><span><b>${label}</b><small>${sub}</small></span></button>${external(idx,label)}
  </div>`).join('')}
  <div class="esFoot">${icon('arrowUp',14)} 点击右侧箭头可在浏览器打开</div>
 </section>
 <section class="panel esVods">
  <div class="between"><h2>官方回放</h2>${btn('es-watch','全部回放','arrow','text',3)}</div>
  <div class="esSeries">2026 拉斯维加斯 · 第二赛段季后赛</div>
  ${vods.map(([idx,title,date,n,img])=>`<div class="esLine">
   <button class="esChoice" type="button" data-act="es-watch" data-v="${idx}" title="播放${title}">
    <span class="esThumb" style="background-image:linear-gradient(100deg,#0e111940,#0001),url('${sceneMap(maps[img])}')"><i>${icon('play',15,'currentColor')}</i></span>
    <span><b>${title}</b><small>DAY ${n}　·　${date}</small></span>
   </button>${external(idx,title)}</div>`).join('')}
 </section>
 <section class="panel esCalendar">
  <div class="between"><h2>札幌赛程</h2><span>本机时间 · 2027</span></div>
  <div id="esSchedule"></div>
 </section>
 </div>
 <div class="esInfo">${icon('tv',16)}<span>观赛窗口可置顶。开播时间、可选视角与播放权限以平台为准，无法播放时可切换频道。</span></div>`;
 esState.phase='';esportsTick();esportsStatus();refreshEsports();
}
async function esportsAction(a,v){
 if(a==='es-refresh')return refreshEsports(true);
 if(a==='es-watch'||a==='es-web'){
  try{return await api('broadcast',{index:Number(v),outside:a==='es-web'})}
  catch{toast('未能打开赛事，请尝试其他频道或检查默认浏览器。')}
 }
}
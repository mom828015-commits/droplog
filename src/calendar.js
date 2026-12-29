// Daily map tables and season metadata are public, independent of the active player.
const calendar={slots:[],season:null,event:null,busy:false,attempt:0,failed:0,diskIssue:false};
const sourceNames=['Battle royale ranked','Battle royale pubs','Freestyle pubs','Mixtape pubs'];
function decodeMap(label,m){
 const clean=label.trim().replace(/&#0?39;|&apos;|’/g,"'").replace(/\s+/g,' ');
 if(!/^[a-zA-Z0-9][a-zA-Z0-9 .'():/-]{0,67}$/.test(clean))return '';
 if(m===3){
  const i=mixItems.findIndex(x=>x[3].toLowerCase()===clean.toLowerCase().replace('skull town','skulltown'));
  return mixMaps[i]||clean;
 }
 const key=clean.toUpperCase().replace(/ - WILDCARD$/,'').replace(/ NIGHT$/,'').replace(/[^A-Z0-9]/g,'');
 const i=english.findIndex(x=>x.replace(/[^A-Z0-9]/g,'')===key);
 return maps[i]||clean;
}
function validateTable(value,m,now){
 const {season,rows,stamp}=value;
 check(integer(season,31,999)&&integer(stamp,1548979200000,now+300000)&&Array.isArray(rows)&&rows.length>=2&&rows.length<=200);
 const clean=rows.map(({map,start,end},i)=>{
  check(typeof map==='string'&&(modeMaps(m).includes(map)||/^[a-zA-Z0-9][a-zA-Z0-9 .'():/-]{0,67}$/.test(map)));
  check(integer(start,stamp-86400000,stamp+8*86400000)&&integer(end,start+60000,start+86400000)&&(!i||rows[i-1].end===start));
  return {map,start,end};
 });
 check(clean[0].start<=now&&clean.at(-1).end>now);
 return {season,rows:clean,stamp,via:value.via==='sky'?'sky':'als'};
}
function parseTable(html,m,season,now=Date.now()){
 const heading=html.match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1]?.trim();
 check(heading?.toLowerCase()===sourceNames[m].toLowerCase()+' map rotation','地图来源模式不匹配');
 const rows=[];
 for(const match of html.matchAll(/<h3[^>]{0,220}>([^<]{1,100})<\/h3>\s*<p[^>]{0,240}>\s*From\s*<span data-tz="(\d{10})"[^>]*>[^<]*<\/span>\s*to\s*<span data-tz="(\d{10})"/gi)){
  const map=decodeMap(match[1],m);
  check(map&&!/^(?:unknown|no map data|n\/a)$/i.test(map));
  rows.push({map,start:+match[2]*1000,end:+match[3]*1000});
 }
 return validateTable({season,rows,stamp:now},m,now);
}
function parseSeason(cap,countdown,prev,now=Date.now()){
 const active=cap.match(/Current split\s*\(Season\s+(\d{1,3})\s+Split\s+([12])\)/i);
 check(active,'赛季信息缺失');
 const id=+active[1],part=+active[2];
 check(id>=31&&id>=(prev?.id||31)&&!(id===prev?.id&&part<prev.part),'来源返回旧赛季');
 const next=+(countdown.match(/\bstartTime\s*=\s*(\d{10})\s*;/)?.[1]||0)*1000;
 const title=countdown.match(/<title>Season\s+(\d+)([^<]{0,90})countdown/i);
 const same=id===prev?.id;
 const s={id,part,stamp:now,start:same?prev.start:null,split:same?prev.split:null,end:same?prev.end:null,
  change:same&&part===prev.part?prev.change:prev?now:null};
 if(next>now&&next-now<180*86400000&&title){
  if(part===1&&+title[1]===id&&/split 2/i.test(title[2]))s.split=next;
  if(+title[1]===id+1&&!/split 2/i.test(title[2]))s.end=next;
 }
 return s;
}
// Extract only the published timestamps and playlist names from the SSR data.
function parseSky(html,now=Date.now()){
 const body=html.match(/<script[^>]+id="__NUXT_DATA__"[^>]*>([^<]+)<\/script>/)?.[1];
 const list=JSON.parse(body);
 check(Array.isArray(list)&&list.length<15000);
 const root=list.find(x=>x&&Number.isInteger(x.bot_royale)&&Number.isInteger(x.rankedSchedule));
 const get=i=>Number.isInteger(i)?list[i]:undefined;
 const raw=get(get(root.rankedSchedule)?.season);
 let season=null;
 if(raw){
  const id=get(raw.seasonNumber),part=get(raw.currentSplit),start=get(raw.seasonStartTimestamp)*1000,end=get(raw.seasonFinishTimestamp)*1000;
  const split=get(part===1?raw.splitEndTimestamp:raw.splitStartTimestamp)*1000;
  if(integer(id,31,999)&&integer(part,1,2)&&integer(start,now-180*86400000,now)&&integer(end,now+1,start+180*86400000)&&
     integer(split,start+1,end-1)&&((part===1)===(now<split))&&get(raw.status)==='active')
    season={id,part,start,end,split,stamp:now};
 }
 const tables=['ranked','battle_royale','wildcard','mixtape','bot_royale'].map((key,m)=>{
  try{
   const p=get(root[key]);
   const rows=[p.current,...get(p.upcoming)].map(i=>{
    const r=get(i);
    return {map:decodeMap(get(r.map),m),start:get(r.start)*1000,end:get(r.end)*1000};
   });
   return validateTable({rows,stamp:now,season:season?.id||31,via:'sky'},m,now);
  }catch{return null}
 });
 const current=get(get(root.event)?.current);
 const event=current?checkEvent({name:get(current.nameZh),map:get(current.code),start:get(current.start)*1000,end:get(current.end)*1000,season:season?.id},now):null;
 return {tables,season,event};
}
function checkEvent(event,t){
 if(!event||typeof event.name!=='string'||typeof event.map!=='string')return null;
 const {name,map,start,end,season}=event;
 if(!integer(season,31,999)||!integer(start,t-120*86400000,t)||!integer(end,t+1,start+120*86400000))return null;
 if(!/^[\u3400-\u9fffa-zA-Z0-9 ·：()（）.'-]{1,55}$/.test(name)||!/^[a-z0-9_]{1,64}$/.test(map))return null;
 return {name,map,start,end,season};
}
function mergeSeason(als,sky,prev){
 if(!sky||sky.id<(prev?.id||31)||sky.id===prev?.id&&sky.part<prev.part)return als||prev;
 if(als&&(als.id>sky.id||als.id===sky.id&&als.part>sky.part))return als;
 const same=prev?.id===sky.id&&prev.part===sky.part;
 return {...sky,change:same?prev.change:sky.part===1?sky.start:sky.split};
}
function restoreCalendar(data,now=Date.now()){
 if(!data)return;
 try{
  const {season,slots,event}=JSON.parse(data);
  calendar.event=checkEvent(event,now);
  if(season&&integer(season.id,31,999)&&integer(season.part,1,2)&&integer(season.stamp,1548979200000,now+300000)
    &&['start','end','split','change'].every(k=>season[k]==null||integer(season[k],1548979200000,4102444800000))){
   const {id,part,stamp,start,split,end,change}=season;
   calendar.season={id,part,stamp,start,split,end,change};
  }
  for(let m=0;m<modes.length;m++){
   try{calendar.slots[m]=validateTable(slots[m],m,now)}catch{}
  }
 }catch{}
}
const calendarSnapshot=()=>JSON.stringify({season:calendar.season,slots:calendar.slots,event:calendar.event});
function calendarStatus(){
 const el=$('#calendarStatus');
 if(el)el.textContent=calendar.busy?'正在更新地图与赛季…':calendar.diskIssue?'缓存未写入':calendar.failed?'部分来源不可用 · 保留有效排期':calendar.attempt?'已检查 '+hour(calendar.attempt):'暂无更新';
 const b=$('[data-act=calendar-refresh]');if(b)b.disabled=calendar.busy;
}
async function calendarRefresh(manual=false){
 if(real||calendar.busy)return;
 const now=Date.now(),s=currentSeason({});
 const rollover=[s.end,s.split,expires].some(t=>t&&t>calendar.attempt&&t<=now);
 const near=calendar.slots.some(d=>d&&d.rows.at(-1).end-now<3600000);
 const delay=manual||rollover?30000:calendar.failed||near||s.end&&now>=s.end?900000:4*3600000;
 if(calendar.attempt&&now-calendar.attempt<delay&&now>=calendar.attempt){
  if(manual)toast('刚刚更新过，请稍后再试。');return;
 }
 calendar.busy=true;calendar.attempt=now;calendar.failed=0;calendarStatus();
 try{
  const old=calendar.season;
  const feed=await api('calendar',{index:8}).catch(()=>'');
  let als=null,sky=null;
  try{sky=parseSky(feed)}catch{}
  // Publish validated local-region data immediately. The longer tables can arrive later.
  if(sky?.season&&sky.season.id>=(old?.id||31)&&sky.tables.some(Boolean)){
   const next=mergeSeason(null,sky.season,old);
   if(next&&next.id===sky.season.id&&next.part===sky.season.part){
    calendar.season=next;calendar.event=sky.event;
    if((old?.id||31)!==next.id)calendar.slots=[];
    sky.tables.forEach((t,i)=>{
     const prev=calendar.slots[i];
     if(t&&(!prev||prev.season!==next.id||prev.rows.at(-1).end<=t.rows.at(-1).end||prev.rows.at(-1).end<=now))calendar.slots[i]=t;
    });
    if(!inGame&&!document.hidden&&[0,1].includes(tab)&&!modal.open){rotKey='refresh';tick()}
   }
  }
  const cap=await api('calendar',{index:4}).catch(()=>'');
  const timer=sky?.season?'':await api('calendar',{index:5}).catch(()=>'');
  try{als=parseSeason(cap,timer,old)}catch{}
  calendar.season=mergeSeason(als,sky?.season,old);
  if(!als&&!sky?.season)calendar.failed++;
  const id=calendar.season?.id||31;
  if((old?.id||31)!==id)calendar.slots=[];
  if(sky?.season?.id===id)calendar.event=sky.event;
  // Two simultaneous requests at most. Each mode retains its own last valid table.
  async function load(index){
   try{
    let table;
    if(index!==4&&(!sky?.tables[index]||!!cap||manual))try{table=parseTable(await api('calendar',{index}),index,id)}catch{}
    if(!table){
     const alt=sky?.tables[index];
     check(alt&&(!sky.season||sky.season.id===id));
     table={...alt,season:id};
    }
    const prev=calendar.slots[index];
    if(prev?.season===id&&prev.rows[0].start>table.rows[0].start)throw Error('旧排期');
    calendar.slots[index]=table;
   }catch{calendar.failed++}
  }
  await load(4);await Promise.all([load(0),load(1)]);await Promise.all([load(2),load(3)]);
  try{await api('calendarCache',{value:calendarSnapshot()});calendar.diskIssue=false}catch{calendar.diskIssue=true}
 }finally{
  calendar.busy=false;armAlarm(true);navPaint();
  if(!real){
   if(inGame||document.hidden)redrawPending=true;
   else if([0,1,8].includes(tab)&&!modal.open)render();
   else{updateSeason();calendarStatus();rotKey='refresh'}
   if(manual)toast(calendar.failed?'部分来源未能更新，已保留有效数据。':'已更新五种模式和赛季信息。');
  }
 }
}
function calendarPulse(){
 if(!inGame&&!document.hidden&&[0,1,8].includes(tab))calendarRefresh();
}
function mapArt(name){
 const mix=mixItems[mixMaps.indexOf(name)],base=mix?mix[2]:maps.indexOf(name);
 const id=base>=0&&base<6?base:-1;
 const arena=[4,0,null,1,2,3,null,1,0][mixMaps.indexOf(name)];
 const art=arena!=null?atlasOrigin+'arena'+arena+'.webp':id>=0?sceneMap(maps[id]):'';
 return {id,art,name:mix?mix[0]:name,kind:mix?.[1]||'',subtitle:mix?mix[3]:english[id]||'MAP ROTATION'};
}
function practiceBase(){
 const id=mapArt(slot(db.cfg,mode).map).id;
 return id<0?0:id;
}
function arenaPreview(name){
 if(!allowReview())return;
 const x=mapArt(name);
 if(!x.art)return;
 dialog(name,`<img class="arenaImage" alt="${esc(x.name)}场景" src="${x.art}"><p class="hint top">${esc(x.subtitle)} · 混合模式场景图</p>`,true);
}
function rotationOverview(t){
 return `<div class="modeOverview">${modes.map((label,i)=>{
  const s=slot(db.cfg,i,t),x=mapArt(s.map);
  return `<button type="button" data-act="mode" data-v="${i}" aria-pressed="${i===mode}" class="modeCard" style="--art:${x.art?'url('+x.art+')':'none'}"><span>${label}${x.kind?' · '+x.kind:''}</span><b>${s.stale?'待更新':esc(x.name)}</b><small>${s.stale?'点击校准':hour(s.end)+' 换图'}</small></button>`;
 }).join('')}</div>`;
}
function eventCard(now){
 const event=checkEvent(calendar.event,now);
 if(event&&currentSeason(db.cfg).id===event.season){
  const date=event.name.includes('冬季特快')&&event.season===31?'EA 活动期 12 月 8 日至 1 月 5 日 · 当前排期至 ':'当前排期至 ';
  const base=maps.indexOf(decodeMap(event.map.replaceAll('_',' '),1));
  const photo=base>=0?'<span class="winterArt" style="background-image:url('+sceneMap(maps[base])+')"></span>':'';
  return '<div class="winterCard">'+photo+'<div><b>'+esc(event.name)+'</b><small>'+date+seasonDate(event.end)+' · 以游戏大厅为准</small></div><div class="grow"></div>'+(base>=0?btn('ring-open','查看底图','map','text',base):'')+btn('calendar-link','核对排期','link','text',8)+'</div>';
 }
 if(currentSeason(db.cfg).id!==31||now<Date.parse('2026-12-08T18:00Z')||now>=expires)return '';
 return `<div class="winterCard"><span class="winterArt" style="background-image:url('${sceneMap(maps[3])}')"></span><div><b>冬季特快 · 世界尽头</b><small>EA 活动期 12 月 8 日至 1 月 5 日 · 当前队列以大厅为准</small></div><div class="grow"></div>${btn('ring-open','查看底图','map','text',3)}${btn('calendar-link','EA 公告','link','text',7)}</div>`;
}

// Explicit S31 fallback only. An unknown boundary never starts a guessed new season.
const seasonDefaults=Object.freeze({split:Date.parse('2026-12-15T18:00:00Z'),end:Date.parse('2027-02-09T18:00:00Z')});
function validSeason(s){
 const {id,split=null,end}=s;
 check(integer(id,31,999)&&integer(end,1548979200000,4102444800000)&&end%60000===0,'请检查赛季编号与结束时间。');
 check(split===null||integer(split,1548979200000,end-60000)&&split%60000===0,'第一赛段结束时间必须早于赛季结束时间。');
 return {id,split,end};
}
function currentSeason(cfg){
 const data=calendar.season,live=data?.id||31;
 const manual=cfg.season?.id>=live?cfg.season:live===31&&cfg.s31?{...cfg.s31,id:31}:null;
 if(manual)return {...manual,manual:true,part:manual.id===live?data?.part:0};
 const preset=live===31?seasonDefaults:{};
 return {id:live,end:data?.end||preset.end||null,split:data?.split||preset.split||null,part:data?.part||0,manual:false};
}
function customSchedule(cfg,m,s=currentSeason(cfg)){
 const spec=cfg.rotation?.[m];return spec&&(spec.season??31)===s.id?spec:null;
}
function crossesReset(cfg,a,b){
 const s=currentSeason(cfg);
 const marks=[s.split,s.end,calendar.season?.start,calendar.season?.change,cfg.s31?.end,seasonDefaults.end];
 if(marks.some(t=>t&&a<t&&t<=b))return true;
 return !!(s.end&&a>=s.end)||s.id!==31&&(!s.end||!s.split&&!s.part);
}
function seasonLeft(end,now){
 const seconds=Math.ceil((end-now)/1000);
 if(seconds<=0)return '已到期';
 const days=Math.floor(seconds/86400);
 return (days?days+' 天 ':'')+remaining((seconds%86400)*1000);
}
function seasonDate(ts){return day(ts).replaceAll('-','/')+' '+hour(ts)}
function seasonPhase(s,now){
 if(s.end&&now>=s.end)return 3;
 if(s.split&&(s.manual||s.part!==2))return now<s.split?1:2;
 return s.part||0;
}
function seasonStrip(now=Date.now()){
 const s=currentSeason(db.cfg),phase=seasonPhase(s,now);
 const item=(key,title)=>`<span class="seasonItem"><span class="seasonHeading">${title}<small>${s.manual?'自定':calendar.season?.[key]?'公开预计':'预计'}</small></span><time datetime="${new Date(s[key]).toISOString()}">${seasonDate(s[key])}</time><strong data-deadline="${key}">${seasonLeft(s[key],now)}</strong></span>`;
 const note=(a,b)=>`<span class="seasonItem"><span class="seasonHeading">${a}</span><time>${b}</time></span>`;
 const first=s.end?item('end','S'+s.id+' 赛季结束'):note('S'+s.id+' 赛季结束','暂无可靠时间，可手动设置');
 const second=phase===1&&s.split?item('split','排位赛段 1 结束'):phase===3?note('等待新赛季数据','请核对游戏内排期'):note('排位赛段 '+(phase||'待确认'),phase===2?'与本赛季同时结束':'等待赛段排期');
 return `<button type="button" class="seasonStrip" data-act="season" data-phase="${phase}" data-season="${s.id}" title="按本机时区显示 · 点击切换赛季或校准时间">${first}${second}<span class="seasonEdit">${icon('edit',15)} 赛季设置</span></button>`;
}
function updateSeason(now=Date.now()){
 const s=currentSeason(db.cfg),phase=seasonPhase(s,now);
 let strip=$('.seasonStrip');if(!strip)return;
 if(+strip.dataset.phase!==phase||+strip.dataset.season!==s.id){strip.outerHTML=seasonStrip(now);strip=$('.seasonStrip');if(tab===0||tab===8)boardPaint()}
 for(const node of strip.querySelectorAll('[data-deadline]')){
  const end=s[node.dataset.deadline];if(!end)continue;
  node.textContent=seasonLeft(end,now);node.classList.toggle('near',end>now&&end-now<=86400000);
 }
}
function seasonDialog(){
 const s=currentSeason(db.cfg),online=currentSeason({}),zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 dialog('赛季与排期',form('seasonForm','保存设置',`<p class="hint">自动识别为 S${online.id}${calendar.season?' · 上次核对 '+fmt(calendar.season.stamp):' · 内置参考'}。按本机时区 ${esc(zone)} 填写，时间以游戏内为准。</p>
 <div class="top seasonPicker">${input('seasonId','赛季编号',s.id,'number','min="'+online.id+'" max="999" required')}${btn('next-season','下一赛季','next','soft')}</div>
 <div class="twocol top">${input('seasonEnd','赛季结束',s.end?datetime(s.end):'','datetime-local','')}${input('splitEnd','赛段 1 结束（可选）',s.split?datetime(s.split):'','datetime-local','')}</div>
 <p class="hint top">公开数据确认换季后自动更新。离线可填写新赛季编号和截止时间。旧赛季的手动轮换不再套用，历史战绩和猜圈练习保留。</p>
 <div class="row wrap top">${btn('calendar-link','当前赛段','link','soft sm',4)}${btn('calendar-link','赛季排期','link','soft sm',8)}${btn('calendar-link','倒计时来源','link','soft sm',5)}${btn('calendar-link','EA 公告','link','soft sm',6)}</div>`,btn('season-reset','恢复自动','refresh','text')));
 $('#seasonId').onchange=()=>fillSeason(+get('seasonId'));
}
function fillSeason(id){
 const online=currentSeason({}),s=id===online.id?online:currentSeason(db.cfg).id===id?currentSeason(db.cfg):{};
 $('#seasonId').value=id;$('#seasonEnd').value=s.end?datetime(s.end):'';$('#splitEnd').value=s.split?datetime(s.split):'';
}
function readSeasonTime(id){const v=get(id),t=Date.parse(v);check(Number.isFinite(t)&&datetime(t)===v,'请填写有效的本地日期和时间。');return t}
function configuredSeason(){
 const cfg={...db.cfg},id=num('seasonId'),online=currentSeason({});
 const end=get('seasonEnd')?readSeasonTime('seasonEnd'):null,split=get('splitEnd')?readSeasonTime('splitEnd'):null;
 check(id>=online.id,'已检测到更新的赛季，请重新打开设置。');
 delete cfg.season;delete cfg.s31;
 if(id!==online.id||end!==online.end||split!==online.split){
  const value=validSeason({id,split,end});
  if(id===31&&split)cfg.s31={end,split};else cfg.season=value;
 }
 return cfg;
}

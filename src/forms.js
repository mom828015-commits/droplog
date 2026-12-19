function input(id,label,val='',type='text',extra='',cl=''){
 return `<label class="${cl}">${label}<input id="${id}" type="${type}" value="${esc(val)}" ${extra}></label>`;
}
function form(id,label,body,extra=''){
 return `<form id="${id}" autocomplete="off">${body}${bottom(label,extra)}</form>`;
}
function get(id){return $('#'+id).value}
function num(id){const val=get(id).trim();if(!val)return null;check(/^[+-]?\d+$/.test(val),'请填写整数，净 RP 可带正负号。');return Number(val)}
function editPlan(){
 const p=db.cfg.plan||{};
 dialog('冲分目标',form('planForm','保存目标',`<p class="hint">起点填开始日期首局之前的 RP。工具在此基础上累加开始日期至今的排位净分，统计不受页面筛选影响。</p>
 <div class="twocol top">${input('from','开始日期',p.from||day(),'date','required min="2019-02-04" max="'+day()+'"')}${input('to','目标截止日期',p.to||day(Date.now()+14*864e5),'date','required max="2099-12-31"')}
 ${input('base','起点 RP',p.base,'number','required min="0" max="999999" placeholder="例如 8500"')}${input('goal','目标 RP',p.goal,'number','required min="1" max="1000000" placeholder="例如 12000"')}</div>
 <p class="hint top">如果中途有赛季重置、漏记或分数修正，可将开始日期改为今天，并更新起点。目标过期后仍会累计到今天。</p>`,p.from?btn('dropPlan','取消目标','','text'):''));
}
function calibration(){
 const s=slot(db.cfg,mode),spec=customSchedule(db.cfg,mode)||presets[mode],list=modeMaps(mode);
 const start=s.stale?Date.now():s.start;
 const pos=Math.max(0,spec.order.indexOf(s.map));
 const order=s.stale?[...list.slice(0,1)]:s.online?[...new Set(Array.from({length:list.length},(_,i)=>slot(db.cfg,mode,Date.now(),i).map).filter(x=>list.includes(x)))]:[...spec.order.slice(pos),...spec.order.slice(0,pos)];
 const minutes=s.online?Math.round((s.end-s.start)/60000):spec.mins;
 dialog(modes[mode]+'轮换校准',form('calForm','保存并应用',`<p class="hint">按本地时间填写第一张地图的开始时间，依次选择后续地图。空位自动跳过，最后一张结束后回到第一张。仅当前赛季和模式生效，优先于在线数据。</p>
 <div class="twocol top">${input('anchor','第一张地图开始时间',datetime(start),'datetime-local','required min="2019-02-04T00:00" max="2099-12-31T23:59"')}${input('mins','每张持续分钟数',minutes,'number','required min="1" max="1440"')}</div>
 <div class="three top">${list.map((_,i)=>`<label>第 ${i+1} 张${select('m'+i,list,order[i],i?'跳过':null)}</label>`).join('')}</div>
 <div class="top">${btn('calendar-link','在线核对','link','text',mode===4||s.via==='sky'?8:mode)}</div>`,customSchedule(db.cfg,mode)?btn('restoreCal','恢复自动','','text'):''));
 $('#calForm').dataset.season=currentSeason(db.cfg).id;
}
let original=null,scanId=0,autoMap=true;
const ocrLabels={place:'小队名次',kills:'击杀',assists:'助攻',deaths:'死亡',damage:'伤害',rp:'净 RP'};
function record(id,scan=false,resume=false){
 original=db.rows.find(r=>r.id===id);
 const r=original||{},last=db.rows[0],m=r.mode??(tab<=1?modes[mode]:(last?.mode||modes[mode])),mi=modes.indexOf(m);
 const s=slot(db.cfg,mi),picks=[...new Set([...(db.cfg.fav||[]),...names])];
 scanId++;autoMap=!original;
 const cols=[['place','1–30',1,30],['kills','选填',0,999],['assists','选填',0,999],['deaths','选填',0,99],['damage','选填',0,99999],['rp','如 +55 或 -40',-9999,9999]];
 dialog(original?'修改对局':'记录对局',form('recordForm',original?'保存修改':'保存对局',`<div class="scanlayout"><div class="scan">
 <div class="preview" id="preview"><div class="empty">${icon('photo',31)}<b>选择结算截图或按 Ctrl + V</b>${btn('choose','选择图片','upload','soft sm')}</div></div>
 <p class="hint top">在图上拖框选中自己的数据栏。只识别选区，松开后自动重试。</p>
 <div class="row wrap top">${btn('choose','更换图片','','soft sm')}${btn('rescan','识别整图','','soft sm')}</div><p class="hint top" id="readStatus">仅在本机处理，不保存截图。</p><div id="readout" hidden></div></div>
 <div><div class="between wrap" style="margin-bottom:13px"><p class="hint">未记录的数值留空，至少填一项。</p>${btn('choose','导入截图','photo','text')}</div>
 <div class="formgrid">
  <label class="half">模式${select('playMode',modes,m)}</label>${input('at','对局时间',datetime(r.at??Date.now()),'datetime-local','min="2019-02-04T00:00" max="'+datetime(Date.now())+'" required','half')}
  <label class="half">地图${select('playMap',r.map==='待确认'?[...modeMaps(mi),'待确认']:modeMaps(mi),r.map??(s.stale?'':s.map),'选择地图')}</label>
  <label class="half">传奇${select('legend',r.legend==='待确认'?[...picks,'待确认']:picks,r.legend||last?.legend||db.cfg.fav?.[0],'选择传奇')}</label>
  ${cols.map(([k,pl,min,max])=>input(k,ocrLabels[k],r[k],k==='rp'?'text':'number',(k==='rp'?'maxlength="6"':'min="'+min+'" max="'+max+'"')+' placeholder="'+pl+'"','')).join('')}
  <label class="full">复盘标签${select('tag',tags,r.tag,'不添加标签')}</label>
  <label class="full">笔记<textarea id="note" maxlength="300" placeholder="下次想保留或改变什么？">${esc(r.note)}</textarea></label></div>
 <div class="hint top" id="recordHint"></div></div></div>`,original?btn('remove','删除此局','','warn sm',id):''),scan);
 changeMode(false);sourceImage=null;
 if(!original&&!scan&&memoSafe()){
  const f=$('#recordForm'),d=memoDraft();
  if(!d||resume)f.dataset.manual='1';
  $('#recordHint').insertAdjacentHTML('afterend','<div id="memoNotice">'+(d?'已保留上一份草稿。本局请直接保存。'+btn('memo-fill','继续填写','edit','text sm'):'自动暂存手填数字，笔记需保存对局。')+'</div>');
  const footer=f.querySelector('.bottom');
  if(!d||resume)footer.insertAdjacentHTML('afterbegin',btn('memo-toss','放弃草稿','','text sm'));
 }
 if(!scan)$(original?'#place':(last||db.cfg.fav?.length?'#place':'#legend')).focus();
}
function changeMode(update=true){
 const i=modes.indexOf(get('playMode')),at=Date.parse(get('at'));
 $('#rp').disabled=i!==0;
 if(update&&autoMap&&Number.isFinite(at)){
  const s=slot(db.cfg,i,at);
  $('#playMap').value=s.stale?'':s.map;
 }
 $('#recordHint').textContent=(i?modes[i]+'不计 RP。':'请填结算页的净 RP，掉分用负数。')+(autoMap?'地图按所填时间推算，请核对。':'');
}
function readForm(){
 const r={id:original?.id||Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join(''),mode:get('playMode'),at:Date.parse(get('at')),legend:get('legend'),map:get('playMap'),place:num('place'),kills:num('kills'),assists:num('assists'),damage:num('damage'),deaths:num('deaths'),origin:original?.origin||'manual',review:false,rp:$('#rp').disabled?null:num('rp'),tag:get('tag'),note:get('note').trim()};
 if(original&&datetime(original.at)===get('at'))r.at=original.at;
 else if(!original&&datetime(Date.now())===get('at'))r.at=Date.now();
 if(r.map==='待确认'||r.legend==='待确认')r.review=true;return validRow(r);
}
function importFile(raw){
 previewImport=unpack(raw,db.rows);
 const a=previewImport;const source=JSON.parse(raw.replace(/^\uFEFF/,"")).profile;
 dialog('合并本地备份',form('mergeForm','确认合并',`<p class="hint">来源为 ${esc(typeof source==="string"?source:"旧版备份")}。合并目标为 ${esc(profileLabel())}。</p><p>将添加 <b class="positive">${a.add.length}</b> 局，跳过 ${a.skipped} 条相同 ID 的记录。已有对局保持不变。</p><label class="row top"><input id="takeCfg" type="checkbox">同时用备份中的目标、段位记录、收藏、赛季时间、轮换、练习记录和补录状态替换现有设置。备份中如有礼包进度，也将一并替换</label>`));
}
function download(isCsv,scope){
 if(real)return toast('演示记录不能导出。');
 const rows=scope==='filtered'?filtered(filters):db.rows;
 const text=isCsv?csv(rows):JSON.stringify({type:'droplog-apex-v1',profile:profileLabel(),created:new Date().toISOString(),rows,cfg:db.cfg},null,2);
 return api('export',{text,format:isCsv?'csv':'json'}).then(ok=>{if(ok)toast('已导出 '+rows.length+' 局')});
}



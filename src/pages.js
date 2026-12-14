function tick(){
 updateSeason();
 if(tab===10)esportsTick();
 if(tab===11)clipMeter();
 if(tab>1)return;
 const t=Date.now(),s=slot(db.cfg,mode,t);
 const key=[s.start,day(),mode,s.stale,tab===1?modes.map((_,m)=>slot(db.cfg,m,t).map).join(','):''].join('/');
 if(rotKey!==key){
  if(rotKey){render();return}
  rotKey=key;
 }
 const timer=$('#timer');if(timer)timer.textContent=remaining(s.end-t);
 const bar=$('#elapsed');if(bar)bar.style.width=100*(t-s.start)/(s.end-s.start)+'%';
 const clock=$('#clock');if(clock&&clock.textContent!==hour(t))clock.textContent=hour(t);
}
function hero(){
 const t=Date.now(),cur=slot(db.cfg,mode,t),x=mapArt(cur.map);
 const upcoming=[1,2,3].map(k=>slot(db.cfg,mode,t,k));
 const artwork=x.art?"background-image:url('"+x.art+"')":'background-image:linear-gradient(125deg,#232b3b,#212c25)';
 const open=x.id>=0?btn('ring-open',mode===3?'查看底图':'查看地图','map','sm atlasOpen',x.id):x.art?btn('arena-view','场景图','photo','sm atlasOpen',cur.map):'';
 const title=cur.stale?'请更新排期':esc(x.name);
 return `<section class="rotationDeck">
 <div class="hero" style="${artwork}">
 <div class="between heroHead">${tab===0?segment('mode',modes,mode):'<span class="mapModeTag">'+icon('rotate',15)+modes[mode]+' · 当前地图</span>'} ${open}</div>
 <div class="sceneTitle"><div class="eyebrow">${cur.stale?'ROTATION':esc(x.subtitle)}</div>
 <h2>${title}${x.kind?'<small>'+x.kind+'</small>':''}</h2></div>
 <div class="herofoot">${cur.stale?'<div class="row">'+btn('calendar-refresh','联网更新','refresh','primary')+btn('cal','手动校准','edit','soft')+'</div>':`<div class="row"><span class="timer" id="timer">${remaining(cur.end-t)}</span><span class="timerHint">后换图</span></div>
 <div class="clockRange">${icon('clock',14)} ${hour(cur.start)} – ${hour(cur.end)}<span>${cur.custom?'自定义轮换':cur.online?'公开排期':'本地推算'}</span></div>`}</div>
 ${cur.stale?'':`<div class="routeTrack"><i id="elapsed" style="width:${100*(t-cur.start)/(cur.end-cur.start)}%"></i></div>`}
 </div>
 <div class="queue"><div class="between"><h3>接下来</h3>${tab===0?btn('go','全部轮换','arrow','text',1):btn('cal','校准','edit','text')}</div>
 <div class="upcoming">${upcoming.map(s=>{
  if(s.stale)return '<div class="up muted">待更新</div>';
  const next=mapArt(s.map);
  const attr=next.id>=0?'data-act="ring-open" data-v="'+next.id+'"':next.art?'data-act="arena-view" data-v="'+esc(s.map)+'"':'disabled';
  return `<button type="button" title="${esc(s.map)}" ${attr} class="up"><span class="thumb" style="background-image:${next.art?"url('"+next.art+"')":'none'}"></span><span><b>${esc(next.name)}${next.kind?'<i>'+next.kind+'</i>':''}</b><span class="mono">${day(t)===day(s.start)?'':'次日 '}${hour(s.start)} – ${hour(s.end)}</span></span></button>`
 }).join('')}</div></div></section>`;
}
function stat(label,value,hint,k){
 return `<div class="stat"><div class="statIco">${icon(k,20)}</div><div><span class="statName">${label}</span><div class="num">${value}</div><small class="muted">${hint}</small></div></div>`;
}
function stats(rows){
 const s=summary(rows);
 return `<div class="stats">${stat('对局场次',s.n,`${s.win} 胜 · ${s.top} 局前五`,'game')}${stat('净 RP',amount(s.rp),s.ranked?'场均 '+signed(+s.avg.toFixed(1))+' RP':'仅统计排位','trend')}${stat('场均伤害',nfmt(s.damage),'场均击杀 '+nfmt(s.kills),'bolt')}${stat('前五率',pct(s.rate),s.placed?`已记录 ${s.placed} 局名次`:'等待记录名次','trophy')}</div>`;
}
function empty(title,note,actions){return `<div class="empty">${icon('note',32)}<h3>${title}</h3><p>${note}</p><div class="row">${actions}</div></div>`}
function planCard(){
 const plan=db.cfg.plan,p=progress(db.rows,plan);
 return `<div class="panel goal"><div class="between"><h2>冲分目标</h2>${p?btn('plan','调整','edit','text'):'<span class="eyebrow">RANKED</span>'}</div>${!p?`<div class="goalIcon top">${icon('target',26)}</div><h3 class="top">这次想打到多少分？</h3><p class="hint">填入起点和目标 RP，按截止日期算出每天还需要拿多少分。</p>${btn('plan','设定目标','plus','soft sm')}`:`<div class="top"><span class="num">${nfmt(p.now)}</span> <span class="muted"> / ${nfmt(plan.goal)} RP</span></div><div class="meter"><i style="width:${p.pct}%"></i></div><div class="between small"><b>${p.left?'还差 '+p.left+' RP':'目标已达成'}</b><span class="muted">${p.pct}%</span></div><p class="hint">${p.left?(p.daily>0?'含今天还剩 '+p.daily+' 天，每天需净增 '+p.pace+' RP。':'截止日期已过，可以调整目标日期。'):'本阶段已达到目标，可以设定新目标。'}${p.left&&p.games?'按计划内最近 '+Math.min(20,p.n)+' 局的均分，约需 '+p.games+' 局。':''}</p><small class="muted">${plan.from.slice(5)} 至 ${plan.to.slice(5)} · 已计 ${p.n} 局</small>`}</div>`;
}
function practiceTile(){
 const m=maps[practiceBase()];
 return `<button type="button" class="practiceTile" data-act="practice" style="--terrain:url('${sceneMap(m)}')"><span class="practiceReticle"></span><span class="eyebrow">RING TRAINING</span><b>猜圈训练 ${icon('arrowUp',17)}</b><small>3,529 道练习 · 赛后截图复盘</small></button>`;
}
function home(){
 const midnight=new Date();midnight.setHours(0,0,0,0);
 const start=+midnight,end=midnight.setDate(midnight.getDate()+1),rows=[],latest=db.rows.slice(0,4);
 // SQLite and incremental saves both return newest first.
 for(const r of db.rows){if(r.at<start)break;if(r.at<end)rows.push(r)}
 const match=r=>`<button class="matchLine" data-act="edit" data-v="${r.id}">
 <span class="matchImage" ${mapArt(r.map).art?`style="background-image:url('${mapArt(r.map).art}')"`:''}><b class="${r.place===1?'winPlace':''}">${r.place?'#'+r.place:'—'}</b></span>
 <span class="matchName"><b>${r.legend}</b><small>${r.mode} · ${r.map}</small></span>
 <span class="matchTime">${day(r.at)===day()?hour(r.at):fmt(r.at)}</span>
 <span class="matchKills">${nfmt(r.kills)} 击杀 · ${nfmt(r.assists)} 助攻</span>
 <b class="matchScore">${r.mode===modes[0]?amount(r.rp)+' RP':nfmt(r.damage)+' 伤害'}</b>${icon('next',15)}</button>`;
 view.innerHTML=`${navHome()}<div class="homeDeck">${hero()}<div class="rankSide">${real?practiceTile():ladderStrip()}${seasonStrip()}</div></div>
 <section class="panel today">${runSection(rows)}</section>
 <div class="homeDeck recentDeck"><section class="panel recent"><div class="between"><h2>最近对局</h2>${btn('go','查看全部','arrow','text',2)}</div>
 ${latest.length?latest.map(match).join(''):`<div class="startToday"><div class="recordIcon">${icon('list',25)}</div><div><h3>记录第一局</h3><p>粘贴结算截图 <kbd>Ctrl V</kbd> 或手动填写</p></div><div class="row">${btn('go','自动记录','photo','soft sm',7)}${btn('demo','查看演示','','text')}</div></div>`}</section>
 ${pinPanel()}</div>${db.cfg.plan?planCard():''}`;
}
function rotation(){
 const t=Date.now(),s=slot(db.cfg,mode,t),spec=customSchedule(db.cfg,mode)||presets[mode];
 const a=Array.from({length:12},(_,k)=>slot(db.cfg,mode,t,k)).filter(x=>!x.stale);
 // Calculate all next-slot averages in one pass regardless of the number of schedule rows.
 const scores=new Map();
 if(mode===0)for(const row of db.rows){
  if(row.mode!==modes[0]||row.review||row.rp==null||row.at>t)continue;
  let score=scores.get(row.map);
  if(!score){score={sum:0,n:0};scores.set(row.map,score)}
  score.sum+=row.rp;score.n++;
 }
 const origin=s.stale?'没有有效排期，请更新或手动校准。':s.online?(s.via==='sky'?'Skycraft':'Apex Legends Status')+' · '+fmt(calendar.slots[mode].stamp)+' 获取，显示来源提供的时段。':(s.custom?'当前档案已校准':'S31 本地推算')+'，每 '+spec.mins+' 分钟轮换。';
 view.innerHTML=rotationOverview(t)+hero()+eventCard(t)+`<div class="panel"><div class="between wrap"><h2>${modes[mode]}时间表　<span class="muted small" id="clock"></span></h2><div class="row wrap">${btn('season','赛季设置','clock','text')}${btn('calendar-link','在线核对','link','text',mode===4||s.via==='sky'?8:mode)}${btn('cal','修改排期','edit','soft sm')}</div></div>
 <p class="hint top">${origin} 按本机时间显示，以游戏大厅为准。${mode===3?'底图仅供定位，活动版本的场地可能不同。':''}</p>
 <div class="scroll top"><table><thead><tr><th>日期</th><th>开始</th><th>结束</th><th>地图</th><th>${mode===0?'个人场均 RP':mode===3?'玩法':'模式'}</th></tr></thead><tbody>
 ${a.map((x,k)=>`<tr><td>${day(x.start)}</td><td>${hour(x.start)}</td><td>${day(x.start)===day(x.end)?'':'次日 '}${hour(x.end)}</td><td>${esc(mapArt(x.map).name)} ${k?'':'<span class="pill positive">当前</span>'}</td><td>${mode===0?amount(scores.has(x.map)?scores.get(x.map).sum/scores.get(x.map).n:null):mapArt(x.map).kind||modes[mode]}</td></tr>`).join('')}</tbody></table></div></div>`;
 calendarStatus();
}
function filterBar(f,a){
 return `<div class="filter" id="filters" data-mode="${a}">${select('fmode',modes,f.mode,'全部模式')}${select('fmap',recordMaps,f.map,'全部地图')}${select('flegend',names,f.legend,'全部传奇')}${a==='history'?select('ftag',tags,f.tag,'全部标签'):''}${select('frange',['今天','近 7 天','近 30 天','最近 20 局'],f.range,'全部时间')}${btn('resetFilters','重置','','text',a)}</div>`;
}
function filtered(f){
 let r=db.rows.filter(r=>['mode','legend','map','tag'].every(k=>!f[k]||r[k]===f[k]));
 if(f.range==='最近 20 局')return r.slice(0,20);
 if(f.range){let d=new Date();d.setDate(d.getDate()-({'今天':0,'近 7 天':6,'近 30 天':29}[f.range]||0));r=r.filter(x=>day(x.at)>=day(d))}
 return r;
}
function historyView(){
 const rows=filtered(filters),n=rows.length,max=Math.max(1,Math.ceil(n/12));historyPage=Math.min(max-1,historyPage);
 view.innerHTML=`<div class="panel">${filterBar(filters,'history')}</div>${stats(rows)}
 <div class="panel"><div class="between"><h2>对局明细　<small class="muted">${n} 局</small></h2>${n?btn('csv','导出筛选结果','download','text','filtered'):''}</div>
 ${n?`<div class="scroll top"><table><thead><tr>${['时间','模式 / 地图','传奇','名次','击杀 / 助攻 / 死亡','伤害','净 RP','复盘',''].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.slice(historyPage*12,historyPage*12+12).map(r=>`<tr class="trow" tabindex="0" data-act="edit" data-v="${r.id}"><td>${fmt(r.at)}</td><td><span class="histMap" style="background-image:url('${mapArt(r.map).art}')"></span>${r.mode} · ${r.map}</td><td>${r.legend} ${r.origin==="auto"?'<span class="pill">'+(r.review?"待复核":"自动")+"</span>":""}</td><td class="${r.place===1?'accent':''}">${r.place?'#'+r.place:'—'}</td><td>${nfmt(r.kills)} / ${nfmt(r.assists)} / ${nfmt(r.deaths)}</td><td>${nfmt(r.damage)}</td><td>${amount(r.rp)}</td><td class="note muted" title="${esc(r.note)}">${esc(r.tag||r.note||'—')}</td><td>${btn('edit','','edit','icon',r.id,'修改')}</td></tr>`).join('')}</tbody></table></div><div class="row end top">${btn('page','上一页','','text',-1)}<span class="small muted">${historyPage+1} / ${max}</span>${btn('page','下一页','','text',1)}</div>`:empty(db.rows.length?'没有符合条件的对局':'还没有对局记录','可以补记过去的战绩，或在数据管理中导入备份。',db.rows.length?btn('resetFilters','清除筛选','','soft','history'):btn('new','记录对局','plus','soft'))}</div>`;
}


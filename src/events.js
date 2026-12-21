async function action(a,v,el){
 if(a.startsWith('draft-'))return rankDraftAction(a,v,el);
 if(a.startsWith('fx-'))return motionAction(a,v);
 if(a.startsWith('rp-'))return ledgerAction(a,v);
 if(a.startsWith('flight-'))return flightAction(a,v,el);
 if(a.startsWith('studio-'))return studioAction(a,v);
 if(a.startsWith('memo-'))return memoAction(a,v,el);
 if(a.startsWith('acct-'))return accountAction(a,v,el);
 if(a.startsWith('desk-'))return deskAction(a,v,el);
 if(a.startsWith('paper-'))return paperAction(a,v,el);
 if(a.startsWith('nav-'))return navAction(a,v,el);
 if(a.startsWith('beta-'))return betaAction(a,v);
 if(a==='center')return centerDialog();
 if(a==='community')return communityDialog();
 if(a==='performance')return performancePanel();
 if(a==='direct-check')return testDirect();
 if(a==='open-video'){shut();return go(11)}
 if(a==='hud')return hudDialog();
 if(a==='hud-save')return saveHud();
 if(a.startsWith('dz-'))return dropAction(a,v);
 if(a.startsWith('pt-'))return trackAction(a,v);
 if(a.startsWith('pack-'))return packAction(a,v);
 if(a.startsWith('clip-'))return clipsAction(a,v,el);
 if(a.startsWith('es-'))return esportsAction(a,v);
 if(a.startsWith('ring-'))return ringAction(a,v);
 if(a.startsWith('fusion-'))return fusionAction(a,v);
 if(a.startsWith('ladder-'))return ladderAction(a,v,el);
 if(a.startsWith('auto-'))return autoAction(a,v,el);
 if(a.startsWith('id-'))return playerAction(a,v,el);
 switch(a){
  case 'practice':go(9);return ringAction('ring-mode',0);
  case 'review-recheck':await refreshGamePresence();if(gamePresent!==false)allowReview();return;
  case 'rail':toggleRail();break;
  case 'palette':palette();break;
  case 'jump':jumpTo(+v);break;
  case 'go':go(+v);break;
  case 'close':shut();break;
  case 'demo':demo();break;
  case 'mode':mode=+v;render();break;
  case 'new':record();break;
  case 'scan':record('',true);$('#imageFile').click();break;
  case 'choose':$('#imageFile').click();break;
  case 'rescan':if(sourceImage){const c=$('#preview canvas');c.getContext('2d').drawImage(sourceImage,0,0,c.width,c.height);await recognize()}break;
  case 'edit':shut();record(v);break;
  case 'remove':
   if(el.dataset.confirm)return removeLoggedGame(v);
   el.dataset.confirm='1';el.textContent='再次点击确认删除';break;
  case 'page':historyPage=Math.max(0,historyPage+Number(v));historyView();$('main').scrollTop=0;break;
  case 'metric':metric=+v;insights();fxGraph();break;
  case 'resetFilters':if(v==='history'){filters={};historyPage=0;historyView()}else{analysis={};insights()}break;
  case 'drill':{
    const [k,s]=v.split('|');filters={...analysis,[k]:s};historyPage=0;go(2);break;
  }
  case 'season':seasonDialog();break;
  case 'season-reset':fillSeason(currentSeason({}).id);break;
  case 'next-season':fillSeason(Math.min(999,+get('seasonId')+1));break;
  case 'calendar-link':return api('calendarLink',{index:+v});
  case 'calendar-refresh':return calendarRefresh(true);
  case 'arena-view':return arenaPreview(v);
  case 'plan':editPlan();break;
  case 'dropPlan':if(el.dataset.confirm)return save({cfg:{...db.cfg,plan:null}},'已取消目标');el.dataset.confirm='1';el.textContent='确认取消目标';break;
  case 'cal':calibration();break;
  case 'restoreCal':{
   const rotation={...db.cfg.rotation};delete rotation[mode];
   return save({cfg:{...db.cfg,rotation}},'已恢复预设');
  }
  case 'onlyFav':onlyFav=!onlyFav;handbook();break;
  case 'star':{
   const fav=new Set(db.cfg.fav||[]);if(fav.has(v))fav.delete(v);else fav.add(v);
   return save({cfg:{...db.cfg,fav:[...fav]}},fav.has(v)?'已加入常用':'已取消收藏');
  }
  case 'pick':{
   const a=shortlist();if(!a.length)return toast('当前筛选没有可选传奇。');
   const [n,en,r,t]=a[Math.floor(Math.random()*a.length)];
   dialog('本局候选',`<div class="panel"><span class="eyebrow">${en.toUpperCase()}</span><h1 style="color:${colors[r]}">${n} <small>${roles[r]}</small></h1><p class="top">${t}</p></div><div class="row end top">${btn('pick','再抽一次','shuffle')+btn('use','记录此传奇','plus','primary',n)}</div>`);break;
  }
  case 'use':record();$('#legend').value=v;break;
  case 'backup':return download(false);
  case 'csv':return download(true,v);
  case 'restore':if(!real)$('#jsonFile').click();break;
  case 'folder':return api('folder');
  case 'link':return api('link',{index:+v});
  case 'license':dialog('Microsoft WebView2','<pre>'+esc(await api('license'))+'</pre>');break;
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]');if(!b||busy)return;
 const old=memo.epoch,origin=db,slide=fxSegmentBefore(b);
 try{
  await action(b.dataset.act,b.dataset.v,b);
  fxSegmentAfter(slide);
  if(old===memo.epoch&&origin===db&&!modal.open&&/^(?:mode|rail|metric|page|resetFilters|onlyFav|beta-period|nav-range|clip-filter|clip-page|ladder-platform|roster-page|dz-|ring-)/.test(b.dataset.act))memoChanged();
 }catch(err){toast(err.message)}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.matches('.trow'))e.target.click();
 if([' ','Enter'].includes(e.key)&&e.target.matches('.chart circle[data-v]')){e.preventDefault();detailReview(e.target.dataset.v)}
 if(e.ctrlKey&&e.key.toLowerCase()==='n'&&!modal.open){e.preventDefault();record()}
});
document.addEventListener('input',e=>{
 if(e.target.id==='search'){search=e.target.value;legendList()}
 if(e.target.closest('label.filled'))e.target.parentNode.classList.remove('filled');
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='role'){focusRole=t.value;legendList()}
 if(t.id==='playMap'){autoMap=false;changeMode(false)}
 if(t.id==='playMode'){
  const list=modeMaps(modes.indexOf(get('playMode'))),old=get('playMap');
  if(!list.includes(old))autoMap=true;
  $('#playMap').innerHTML=opts(list,old,'选择地图');
 }
 if(t.id==='playMode'||t.id==='at')changeMode();
 if(t.closest('#filters')){
  const hist=$('#filters').dataset.mode==='history';const obj=hist?filters:analysis;
  obj[t.id.slice(1)]=t.value;
  if(hist){historyPage=0;historyView()}else insights();
 }
 if(t.closest('#recordForm'))memoInput(t.closest('#recordForm'));
 else if(!modal.open)memoChanged();
});
document.addEventListener('submit',async e=>{
 e.preventDefault();
 if(busy)return;
 try{
  switch(e.target.id){
   case 'accountEdit':return await saveAccountEdit(e.target);
   case 'rankEdit':return await applyRankDraft(e.target);
   case 'acctMove':return await accMoveSubmit(e.target);
   case 'acctResetForm':return await accSubmitReset(e.target);
   case 'runForm':await save({cfg:{...db.cfg,lossLimit:+get('btLoss')}},'排位提示已保存');break;
   case 'pinForm':await save({cfg:{...db.cfg,pins:defaultPins.map((_,i)=>+get('btPin'+i))}},'常用工具已更新');break;
   case 'alarmForm':await save({cfg:{...db.cfg,reminder:{playlist:+get('btPlaylist'),lead:+get('btLead'),targets:$$('#alarmMaps input:checked').map(el=>el.value)}}},'换图提醒已保存');break;
   case 'seasonForm':{
    const cfg=configuredSeason();
    await save({cfg},'赛季时间已保存');break;
   }
   case 'syncForm':await syncRank(get('rankProvider'),get('rankKey').trim());break;
   case 'queryForm':await playerAction('id-site');break;
   case 'snapshotForm':await saveSnapshot();break;
   case 'recordForm':{
    const r=readForm();
    if(!original&&db.rows.slice(0,10).some(x=>Math.abs(r.at-x.at)<60000&&['map','mode','legend','place','kills','assists','damage','rp'].every(k=>x[k]===r[k]))&&!e.target.dataset.again){
     e.target.dataset.again=1;toast('一分钟内已有相同数据，如需重复记录请再次保存。');return;
    }
    const item=intakeState.items.find(x=>x.id===+e.target.dataset.receipt);
    const filing=e.target.dataset.memo==='1'&&memoSafe()&&!!memoDraft();
    await save(filing?{rows:[r],draftEpoch:memo.epoch}:{rows:[r]},'对局已保存');
    if(filing)memoDiscardDraft(true);
    if(item&&intakeState.items.includes(item)){item.savedId=r.id;updateIntakeBadge()}
    break;
   }
   case 'planForm':await save({cfg:{...db.cfg,plan:{from:get('from'),to:get('to'),base:num('base'),goal:num('goal')}}},'目标已保存');break;
   case 'calForm':{
    check(+$('#calForm').dataset.season===currentSeason(db.cfg).id,'赛季已更新，请重新校准。');
    const spec={season:currentSeason(db.cfg).id,order:modeMaps(mode).map((_,i)=>get('m'+i)).filter(Boolean),start:Date.parse(get('anchor')),mins:num('mins')};
    await save({cfg:{...db.cfg,rotation:{...db.cfg.rotation,[mode]:spec}}},'排期已校准');break;
   }
   case 'mergeForm':{
    check(!real&&previewImport,'请重新选择备份。');
    const change={rows:previewImport.add};if($('#takeCfg').checked){change.cfg=previewImport.cfg;if(!change.cfg.packs&&!change.cfg.packLog){if(db.cfg.packs)change.cfg.packs=db.cfg.packs;if(db.cfg.packLog)change.cfg.packLog=db.cfg.packLog}else if(change.cfg.packLog){change.cfg.packLog.follow=trackLog().follow}}
    await save(change,'已合并 '+change.rows.length+' 局');previewImport=null;break;
   }
  }
 }catch(err){toast(err.message)}
});
modal.addEventListener('close',()=>{
 if(!modal.open){studioDispose();scanId++;if(sourceImage){sourceImage.close();sourceImage=null}document.body.append(toastBox);modal.innerHTML=''}
});
let uiClock=0;
function syncUiPulse(){
 fxState();
 const need=!document.hidden&&!inGame&&([0,1,8,10,11].includes(tab)||tab===7&&watch.live);
 if(!need&&uiClock){clearInterval(uiClock);uiClock=0}
 if(need&&!uiClock)uiClock=setInterval(tick,1000);
}
launchIntro();
const ready=api('start').then(async bundle=>{
 applyAccount(bundle);restoreEvents();
 const [,cached,auto]=await Promise.all([restoreBoards(),api('calendarCache').catch(()=>''),api('ladderAuto').catch(()=>false),refreshGamePresence()]);
 restoreCalendar(cached);ladderAutomatic=auto;
 memoRestoreBoard();memoReturn(true);render();
 setInterval(()=>{if(!inGame&&!document.hidden&&ladderAutomatic)ladderPulse()},30000);
 document.addEventListener('visibilitychange',()=>{syncUiPulse();resumeDashboard()});
 calendarPulse();setInterval(()=>{publishDaily();calendarPulse();if(db.cfg.reminder)armAlarm()},60000);
 if(rankService)syncRank();
 scheduleReleases();
 await initSession();
}).catch(err=>{$('#title').textContent='无法载入数据';view.textContent=err.message;throw err});

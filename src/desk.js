// The home page offers two primary jobs. The rest of the toolbox remains searchable.
Object.assign(icons,{
 tune:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 4h4v4H8zM13 10h4v4h-4zM6 16h4v4H6z',
 tray:'M4 9V4h16v5M2 12h5l2 3h6l2-3h5v8H2zM12 2v9m-3-3 3 3 3-3',
 circlePlay:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M10 8l6 4-6 4z',
 check:'m5 12 4 4L19 6',focus:'M3 9V4h5M3 15v5h5M21 9V4h-5m5 11v5h-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 flag:'M5 21V4m0 1c5-5 9 5 15 0v10c-6 5-10-5-15 0'
});
const deskAssetFree=typeof publicAssetsMissing!=='undefined'&&publicAssetsMissing;
function deskCard(act,k,title,sub,v='',cls=''){
 return `<button type="button" data-act="${act}" data-v="${esc(v)}" class="deskCard ${cls}"><i>${icon(k,21)}</i><span><b>${esc(title)}</b><small>${esc(sub)}</small></span>${icon('next',15)}</button>`;
}
function deskTabs(){
 const nav=i=>`<button type="button" title="${tabs[i]}" aria-label="${tabs[i]}" data-act="go" data-v="${i}" ${i===tab?'class="on" aria-current="page"':''}>${icon(navicons[i],20)}${i===tab?'<i class="navInk" aria-hidden="true"></i>':''}<span>${['首页','地图轮换','对局记录','战绩分析','传奇手册','数据管理','玩家查询','自动记录','猎杀榜','猜圈训练','官方赛事','精彩时刻','礼包估算','落点战术'][i]||tabs[i]}</span></button>`;
 $('#nav').innerHTML=[['常用',[0,2,11,1]],['练习与分析',[9,13,3,7]]].map(([n,a])=>'<div class="navTitle">'+n+'</div>'+a.map(nav).join('')).join('');
 if([4,5,6,8,10,12].includes(tab))$('#nav').insertAdjacentHTML('beforeend',nav(tab));
 $('#btAll').innerHTML=icon('tools',19)+'<span>全部工具</span>'+icon('next',15);
 $('#utility').innerHTML=`<button data-act="desk-intake" title="截图收件箱" aria-label="截图收件箱">${icon('tray',19)}<span>截图收件箱</span><b id="queueNumber" hidden></b></button>
 <button data-act="hud" title="游戏悬浮窗" aria-label="游戏悬浮窗">${icon('tv',19)}<span>悬浮窗</span></button>
 <button data-act="desk-prefs" title="设置与更新" aria-label="设置与更新">${icon('tune',19)}<span>设置与更新</span></button>`;
 $('#btFeedback').innerHTML=icon('chat',18)+'<span>内测反馈</span>';
 $('#guideLink').innerHTML='<i></i><span>约点娘</span><em>陪练</em>';
 updateIntakeBadge();
}
function deskHeader(){
 if(tab===0){
  $('#title').textContent='首页';
  $('#sub').textContent=dayLabel();
  $('#actions').innerHTML=`${real?'':accSwitchButton(true)}${btn('beta-trainer','手柄练枪','target','soft sm openPractice','','打开脉场 2.5 · 控制器设置、武器试听、猎杀专项与控杆复盘')}${btn('desk-tray','','tray','icon','','缩到系统托盘')}${btn('desk-prefs','','tune','icon','','设置与更新')}`;
 }
 const hero=$('#deskLive');if(hero)paintSession();
 if(tab===7||tab===11){
  const actions=$('#actions');
  if(tab===7)actions.innerHTML=btn('desk-pending','待核对','list','soft')+btn('desk-prefs','设置','tune','soft');
  if(!real&&!$('#deskRecorder'))view.insertAdjacentHTML('afterbegin','<div id="deskRecorder"></div>');
  paintSession();
 }
 if(tab===3||tab===2)renderReviewDock();

 if(tab===13&&gamePresent===false&&!deskAssetFree)compactDrop();
 if([6,7,11,12].includes(tab))simplifyDetails();
}
function prefsPanel(){
 const entries=[
  ['memo-panel','clock','使用记忆',memo.enabled?'记住上次页面、筛选和草稿':'已关闭 · 在这里重新开启'],
  ['go','focus','识别设置','调整速度、昵称与自动选栏',7],
  ['center','shield','安全与更新','本次授权、版本检查、联系作者'],
  ['performance','trend','性能与网络','查看占用、低负载保护、网络自检'],
  ['hud','tv','悬浮窗','尺寸、位置、不透明度和快捷键'],
  ['go','film','录像与声音','画质、显卡、麦克风、游戏声',11],
  ['acct-open','swap','切换账号','本机档案、Steam 和 EA app'],
  ['acct-reset','resetBack','重置与恢复','只调整当前档案，可撤销'],
  ['go','profile','玩家查询','公开 ID、数字 UID 和段位',6],
  ['go','data','数据管理','备份、恢复、导出对局',5],
  ['desk-intake','tray','截图收件箱','批量识别、自动接收新截图'],
  ['community','tools','社区插件','导入清单或用 AI 做训练题']
 ];
 dialog('设置',`<div class="deskPrefs">${entries.map(v=>deskCard(...v)).join('')}</div>
 <div class="between wrap top"><div class="row">${btn('fx-panel','界面动效','motion','soft sm')}${btn('nav-art',db.cfg.hideGuide?'恢复插画':'隐藏插画','photo','soft sm')}${btn('beta-pins','自定义常用工具','edit','text sm')}</div><div class="row">${btn('beta-feedback','意见反馈','chat','text sm')}<small class="muted">v5.4.10</small></div></div>`,true);
}
function deskMap(){
 const now=Date.now(),s=slot(db.cfg,mode,now),next=slot(db.cfg,mode,now,1),a=mapArt(s.map);
 const name=s.stale?'排期待更新':a.name,from=s.stale?'更新后再看当前地图':s.custom?'自定义轮换':s.online?'公开排期':'本地推算';
 return `<section class="deskMap" style="--map-scene:${a.art&&!s.stale?`url('${a.art}')`:'none'}">
 <div class="between"><button type="button" class="plain deskMapLabel" data-act="go" data-v="1">${icon('map',17)} 当前地图 ${icon('next',13)}</button>
 <div class="row">${btn('beta-alarms','','bell',db.cfg.reminder?'icon btEnabled':'icon','','换图提醒')}<select id="deskPlaylist" aria-label="选择地图模式">${modes.map((n,i)=>`<option value="${i}" ${i===mode?'selected':''}>${n}</option>`).join('')}</select></div></div>
 <div class="deskMapMain"><button class="plain" data-act="${s.stale?'calendar-refresh':a.id>=0&&!deskAssetFree&&!gamePresent?'ring-open':'go'}" data-v="${a.id>=0&&!deskAssetFree&&!gamePresent?a.id:1}">${esc(name)}</button>
 ${s.stale?btn('calendar-refresh','更新排期','refresh','soft sm'):`<span class="deskCountdown"><b id="timer">${remaining(s.end-now)}</b> 后换图</span>`}</div>
 <div class="deskMapFoot"><span>${next.stale?'查看轮换':'下一张　'+esc(mapArt(next.map).name)}</span><button class="plain" data-act="go" data-v="1">${from}${icon('next',13)}</button></div>
 ${s.stale?'':`<span class="deskTrack"><i id="elapsed" style="width:${100*(now-s.start)/(s.end-s.start)}%"></i></span>`}</section>`;
}
function deskStart(rows,latest,match){
 const pending=db.rows.filter(r=>r.review);
 const today=rows.filter(r=>!r.review&&r.at<=Date.now());
 const count=pending.length+(db.cfg.inbox?.length||0),needsAttention=!real&&count>0;
 const rankLine=rankStrip(true),shown=!!rankLine&&visibleRankValues().length>0;
 const alert=needsAttention&&!shown?`<button type="button" class="deskNotice" data-act="desk-pending">${icon('note')}<b>${count} 条待核对</b><span>确认后计入统计</span>${icon('next',16)}</button>`:'';
 const t=summary(today),streak=rankedRun(db.rows);
 const sub='试试现有记录，不会影响你的档案';
 const title=real?'看看你的排位表现':'识别截图';
 const entry=real?deskCard('go','trend',title,sub,3):deskCard('desk-open','photo',title,'拖入图片或按 Ctrl + V','','deskPhoto');
 const warm=deskAssetFree?deskCard('go','map','查看轮换','当前地图和后续排期',1):
  deskCard('desk-practice','target','猜圈练习',gamePresent?'游戏结束后再练':(db.cfg.ringLog?.length?'根据错题自动选 5 题':'自动选 5 道入门题'));
 const clips=deskCard('go','film','精彩时刻',watch.live&&watch.clips?'正在录制 · 点此查看':'录制、收藏和回看片段',11);
 const note=real?'演示数据':t.n?'已确认 '+t.n+' 局':needsAttention?'等你确认':'尚未记录';
 const insight=reviewTrend(today);
 const prompt=streak.streak>=(db.cfg.lossLimit??3)&&!streak.ended&&(db.cfg.lossLimit??3)>0?`<span>排位连续 ${streak.streak} 局掉分，休息一下？</span>`:'';
 view.innerHTML=`<div class="deskRoot">
 <div class="deskTop"><section class="dawnStrip deskHero">${fxRouteOrnament()}<div id="deskLive"></div>
 <button type="button" class="navFold" data-act="nav-art" title="${db.cfg.hideGuide?'显示角色插画':'隐藏角色插画'}" aria-label="切换角色插画" aria-pressed="${!!db.cfg.hideGuide}">${icon('photo',15)}</button></section>${deskMap()}</div>
 <div class="deskLaunch">${entry}${warm}${clips}</div><div class="memoStrip" id="memoStrip" hidden></div>
 ${rankLine}${alert}<section class="today panel deskToday"><div class="between wrap">${segment('beta-period',['今日战绩','本次排位'],+runView)}
 <div class="row"><small class="muted">${note}</small>${btn('desk-session','本次小结','arrow','text sm')}</div></div>
 ${runView?runSection(rows,true):t.n?stats(today)+rpChips(today):rankLine?'<p class="hint top">点击上方分数即可核对。标有“局中”的数值可能还会变化。</p>':rpNewDay(count)}
 ${runView||!t.n?'':`<div class="deskTip">${icon('trend',16)}${prompt||insight}${btn(t.n?'go':'new',t.n?'详细分析':'手动记录',t.n?'next':'plus','text sm',t.n?3:'')}</div>`}</section>
 <div class="homeDeck deskBottom"><div class="stack">
 <section class="panel recent"><div class="between"><h2>最近对局</h2>${btn('go','查看全部','arrow','text sm',2)}</div>
 ${latest.length?latest.map(match).join(''):`<div class="deskEmpty"><span>${icon('list',22)}<span>${rankDrafts().length?'暂存读数已保留在上方':'第一局记录会出现在这里'}</span></span>${btn('demo','看看示例','play','soft sm')}</div>`}</section>
 ${pinPanel()}${db.cfg.plan?planCard():''}
 </div><div class="rankSide">${real?practiceTile():ladderStrip()}${seasonStrip()}</div></div></div>`;
 memoPaint();
 $('#deskPlaylist').onchange=e=>{mode=+e.target.value;render()};
 paintSession();
}
function simplifyDetails(){
 const head=$('#deskRecorder');
 if(head&&head.nextElementSibling)head.nextElementSibling.classList.add('deskModule');
}
function compactDrop(){
 const help=$('#sub');if(help)help.textContent='选一个地点，查看附近路线和收割器候选点';
}
async function deskAction(a,v,el){
 switch(a){
 case 'desk-prefs':return prefsPanel();
 case 'desk-tray':shut();return api('trayMinimize');
 case 'desk-link':return sessionSetup();
 case 'desk-off':return stopSession();

 case 'desk-open':return openImages();
 case 'desk-intake':return intakePanel();
 case 'desk-pending':return reviewPending();
 case 'desk-session':return sessionReport();
 case 'desk-practice':return adaptiveStart();
 case 'desk-smart':return intakeResult(v);
 case 'desk-separate':return intakeResult(v,true);
 case 'desk-digest':return detailReview(v);
 case 'desk-past':return practiceReplay(v);
 case 'desk-map':return go(9);
 case 'desk-inbox':return chooseInbox();
 case 'desk-unwatch':return stopInbox();
 case 'desk-clear':return clearIntake();
 case 'desk-clips':return openMatchVideos(v);
 case 'desk-share':return shareOne(v);
 case 'desk-next-review':return acceptPending(v,el);
 case 'desk-play-video':return playLinkedVideo(v);
 case 'desk-loss':return lossDetails(+v);
 case 'desk-range':return sessionReport([0,10,30][+v]);

 case 'desk-pins':return pickPins();
 }
}

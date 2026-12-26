const icons={back:'M15 5l-7 7 7 7',
 refresh:'M20 10A8 8 0 0 0 6 6L3 9M3 4v5h5M4 14a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
 profile:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a5 5 0 0 1 5-5h4M20 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0m-1 2.5 3 3',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
 trend:'M3 3v18h18M6 15l5-5 3 3 7-8M15 5h6v6',
 people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0M16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1',
 map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16M15 5v16',
 data:'M3 6a9 3.5 0 0 1 18 0A9 3.5 0 0 1 3 6v12a9 3.5 0 0 0 18 0V6 M3 12a9 3.5 0 0 0 18 0',
 photo:'M3 8V4a1 1 0 0 1 1-1h4m8 0h4a1 1 0 0 1 1 1v4m0 8v4a1 1 0 0 1-1 1h-4m-8 0H4a1 1 0 0 1-1-1v-4M6 12h12M8 8h8M8 16h8',
 plus:'M4 12h16M12 4v16',close:'M6 6l12 12M18 6 6 18',next:'M9 5l7 7-7 7',arrow:'M4 12h16M14 6l6 6-6 6',
 target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 9-9m-5 5 1-5 2 2 2 2z',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',
 trophy:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 4 5m10-7h4v2a5 5 0 0 1-4 5m-5 3v6m-5 0h10',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 star:'M12 2l3 6.4 7 .9-5 5 1.2 7L12 18l-6.2 3.3 1.2-7-5-5 7-.9z',
 edit:'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4M13 21h8',
 note:'M5 3h10l4 4v14H5zM9 11h6m-6 5h4M14 3v5h5',
 folder:'M2 6h7l2 2h11v12H2zM2 12h20',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
 link:'M14 4h6v6M20 4 10 14M9 5H4v15h15v-5',
 shield:'M12 2 3 6v5q0 6 9 11 9-5 9-11V6zM8 12l3 3 5-6',
 shuffle:'M3 6h3q3 0 6 6t6 6h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
 compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 8l-2 6-6 2 2-6z',
 heart:'M12 20 4 12C-2 5 7 0 12 6c5-6 14-1 8 6zM6 11h3l1-2 3 5 2-3h3',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3'
};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(k,size=18,fill='none')=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const btn=(a,label,k='',cl='soft',v='',title='')=>`<button type="button" class="${cl}" data-act="${a}" data-v="${esc(v)}" title="${esc(title||label)}">${k?icon(k):''}${label?'<span>'+esc(label)+'</span>':''}</button>`;
const opts=(values,v,first)=>[...(first?[['',first]]:[]),...values.map(n=>[n,n])].map(([x,label])=>`<option value="${esc(x)}" ${v===x?'selected':''}>${esc(label)}</option>`).join('');
const select=(id,values,v,first)=>`<select id="${id}" aria-label="${first||id}">${opts(values,v,first)}</select>`;
const segment=(a,list,idx)=>`<div class="seg">${list.map((n,i)=>btn(a,n,'',idx===i?'on':'',i)).join('')}</div>`;
const amount=v=>v==null?'—':`<span class="${v<0?'negative':v>0?'positive':''}">${signed(+v.toFixed(1))}</span>`;
const pct=v=>v==null?'—':v+'%';
const roleColor=n=>colors[legends[names.indexOf(n)]?.[2]??0];
const modal=$('#modal'),view=$('#view'),toastBox=$('#toast');
let seq=0,waits=new Map(),toastId;
function toast(msg){
 forgetChange();
 (modal.open?modal:document.body).append(toastBox);toastBox.dataset.note=/错误|失败|不足|无法|未能|无效|请先|不可|未启动/.test(msg)?'warn':/成功|已保存|已开启|已核对|已恢复|已加入/.test(msg)?'done':'info';toastBox.textContent=msg;toastBox.classList.add('on');clearTimeout(toastId);toastId=setTimeout(()=>toastBox.classList.remove('on'),3600);
}
function api(cmd,data={}){
 const id=++seq;
 return new Promise((resolve,reject)=>{waits.set(id,{resolve,reject});window.chrome.webview.postMessage({cmd,id,...data})});
}
window.chrome.webview.addEventListener('message',({data})=>{
 const cb=waits.get(data.id);if(!cb)return;waits.delete(data.id);
 if(data.error)cb.reject(new Error(data.error));else cb.resolve(data.result);
});
window.addEventListener('unhandledrejection',e=>toast(e.reason.message||String(e.reason)));
function shut(){forgetChange();studioDispose();if(paperDraft)paperRelease();if(modal.open)modal.close();document.body.append(toastBox)}
function dialog(title,body,wide=false){
 const wasOpen=modal.open;forgetChange();studioDispose();modal.setAttribute('aria-label',title);
 if(title!=='纸鹤路书'&&paperDraft)paperRelease();
 document.body.append(toastBox);modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="between dialoghead"><h2>${esc(title)}</h2>${btn('close','','close','icon','','关闭')}</div>${body}`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;fxPanel(wasOpen);
}
function bottom(label,extra=''){return `<div class="row bottom">${extra}<div class="grow"></div>${btn('close','取消','','text')}<button type="submit" class="primary">${label}</button></div>`}
let db={rows:[],cfg:{},rev:0},real=null,busy=false,tab=0,mode=0,historyPage=0,rotKey='',period=0,metric=0;
let filters={},analysis={},previewImport=null,focusRole='',search='',onlyFav=false;
const tabs=['今日概览','地图轮换','对局记录','表现分析','传奇手册','数据管理','玩家查询','自动记录','猎杀排行榜','新手训练','官方赛事','精彩时刻','礼包估算','落点战术','领航室'];
const navicons=['home','map','list','trend','people','data','profile','photo','trophy','compass','tv','film','pack','route','compass'];
const dayLabel=()=>`${day().replace('-',' 年 ').replace('-',' 月 ')} 日　星期${'日一二三四五六'[new Date().getDay()]}`;
const descriptions=[dayLabel,'按本机时间显示 · 点击模式查看排期','按时间倒序排列，点开一局即可修改或补记。','表现只看已核对对局。加减分明细保留原始记录。','收藏常用传奇，查看定位和队伍配合提示。','个人对局和设置保存在此电脑上。'];
async function save(change,msg='保存成功',background=false){
 if(busy)throw new Error('正在保存，请稍后再试。');
 busy=true;
 try{
  const aligned=alignRankDrafts(change);
  if(change.cfg)change.cfg=validCfg(change.cfg);
  if(change.rows)change.rows.forEach(validRow);
  if(!real)db.rev=await api('save',{...change,rev:db.rev,slot:users.active});
  rankDraftCommitted(aligned);
  const rankChange=!!change.cfg&&(db.cfg.rankDrafts?.[0]?.at!==change.cfg.rankDrafts?.[0]?.at||db.cfg.rankDrafts?.length!==change.cfg.rankDrafts?.length);
  if(change.cfg)db.cfg=change.cfg;
  const add=change.rows||[];
  if(add.length||change.del){
   const seen=new Set(add.map(r=>r.id));
   const keep=db.rows.filter(r=>r.id!==change.del&&!seen.has(r.id));
   db.rows=!add.length?keep:add.length===1&&(!keep.length||add[0].at>=keep[0].at)?[add[0],...keep]:[...add,...keep].sort((a,b)=>b.at-a.at);
  }
  if(background){
   if(add.length||change.del)publishDaily();
   if(inGame||document.hidden){redrawPending=true;return}
   if(tab===7)updateAuto();
   else if(!modal.open&&[0,1,2,3,14].includes(tab)){
    if(add.length||change.del||rankChange)render();
    else if(tab===0){if($('#autoBar'))refreshPanel($('#autoBar'),barInner());boardPaint()}
   }
   updateBadge();
  }else{shut();render();if(msg)toast(real?'仅在演示中生效':msg)}
 }finally{busy=false}
}
function resetFilter(){filters={};analysis={};historyPage=0;period=0;metric=0;focusRole='';search='';onlyFav=false}
function demo(){
 if(watch.readings?.length)return toast('请先完成本档案的结算写入。');
 if(watch.live||sessionState.armed||intakeState.enabled||syncing||feed.active)return toast('请先停止联动、截图收件箱和同步，再切换演示。');
 if(real){db=real;real=null;return memoAfterDemo()}
 else{
  real=db;
  const rows=Array.from({length:32},(_,i)=>{
   const at=Date.now()-i*1070000-(i>4?86400000*Math.floor(i/5):0),rank=i%6!==5;
   const place=[2,8,1,16,4,7,9,1,13,17,5,6][i%12];
   return {id:'demo'+i,at,mode:modes[rank?0:1],map:maps[(i*7+Math.floor(i/4))%3],legend:names[[7,8,7,19,14,15,19,7,15][i%9]],place,kills:Math.max(0,(18-place)%7),assists:i%4,damage:Math.round(2080-place*101+(i%3)*70),rp:rank?[114,18,221,-49,58,25,3,184,-37,-51,41,39][i%12]:null,tag:place===1?tags[7]:place>11?tags[i%4]:tags[6],note:i===0?'队伍提前进圈，决赛圈保留了转移空间。':''};
  });
  db={rows,cfg:{packs:packExample(),fav:[names[7],names[19]],plan:{base:8640,goal:12000,from:day(Date.now()-7*864e5),to:day(Date.now()+10*864e5)}}};
 }
 ringCleanup();resetFilter();go(0);
}
function go(i){
 if(i===9&&tab!==9&&memoSafe()&&gamePresent===false&&!navSequence&&memo.state.series&&
   !ring.photo&&!ring.custom&&!ring.crop&&!ring.readout&&ring.mode===0&&ring.game===memo.state.ring?.[2]&&ring.step===memo.state.ring[3]){
  memoRestoreRing(memo.state);
 }
 if(tab===9&&i!==9){navSequence=null;ringLeave()}
 if(tab===13&&i!==13)dropLeave();
 if(tab===8&&i!==8)stopFull();
 tab=i;shut();render();calendarPulse();$('main').scrollTop=0;memoPage(i);
}
function render(){
 const fromNav=navMark===tab?null:fxMenuTop();
 publishDaily();armAlarm();syncUiPulse();
 renderNavigation();
 document.body.classList.toggle('simpleArt',db.cfg.hideGuide===true);
 $('#guideLink').setAttribute('aria-current',tab===14?'page':'false');
 $('#sample').innerHTML=real?`<div class="between"><b>演示模式 · 以下为模拟数据，改动不写入数据库</b>${btn('demo','退出演示','close','soft sm')}</div>`:'';
 $('#actions').innerHTML=tab===13?btn('dz-guide','点位说明','note')+btn('dz-shot','导入地图截图','photo','primary','','选择或粘贴完整地图截图 · Ctrl+V'):tab===12?btn('pack-guide','计算规则','note')+btn('pack-save','保存到档案','download','primary'):tab===11?(real?'':btn('clip-refresh','刷新','refresh','soft')+btn('clip-folder','打开录像文件夹','folder','primary')):tab===1?'<span id="calendarStatus" role="status"></span>'+btn('calendar-refresh','更新地图与赛季','refresh','soft'):tab===10?'<span id="esStatus" role="status"></span>'+btn('es-refresh','刷新赛程','refresh','soft'):tab===9?'<span class="rnShortcut">粘贴地图 <kbd>Ctrl V</kbd></span>'+btn('ring-auto','截图猜圈','photo','primary','','选择完整地图截图，自动识别白圈'):btn('scan','识别截图','photo','soft','','粘贴或选择结算截图 · Ctrl+V')+btn('new','记录对局','plus','primary','','记录对局 · Ctrl+N');
 if(tab===0||tab===1)$('#actions').insertAdjacentHTML('afterbegin',btn('beta-alarms',db.cfg.reminder?'提醒已开':'换图提醒','bell',db.cfg.reminder?'soft btEnabled':'soft'));
 if(tab===13)$('#actions').insertAdjacentHTML('afterbegin',btn('paper-open','纸鹤路书','route','soft',dz.m));
 if(tab===14)$('#actions').innerHTML=btn('paper-open','纸鹤路书','route','soft')+btn("nav-sources","数据核对","shield","soft")+btn("nav-share","战报分享卡","arrowUp","primary");
 if(![0,1,2,7,9,10,11,12,13,14].includes(tab))$('#actions').innerHTML=btn('beta-tools','全部工具','tools','soft');
 $('#title').textContent=tabs[tab];$('#sub').textContent=tab===14?'约点娘的手记 · 本地分析与练习':tab===13?'落点制路线练习  /  进化收割器  /  本地地图':tab===12?'传家宝碎片 · 根据当前档案的开包记录估算':tab===11?'硬件录像 · 自动保留精彩与下饭操作':tab===10?'ALGS · Apex 英雄全球系列赛':tab===9?'995 组历史圈型  /  3,529 道练习':tab===8?'大逃杀排位 · 各平台独立排名，时间按本机时区显示。':tab===7?'本机识别结算画面，按当前档案自动保存。':tab===6?'按平台和玩家 ID 查看公开资料。':tab?descriptions[tab]:dayLabel();
 if(!real&&tab!==0)$('#title').insertAdjacentHTML('beforeend',accSwitchButton(false));
 rotKey='';
 [home,rotation,historyView,insights,handbook,settings,playerPage,autoPage,ladderPage,ringPage,esportsPage,clipsPage,packsPage,dropPage,navigatorPage][tab]();
 deskHeader();fxRendered(fromNav);
 updateBadge();
 tick();
 ladderPulse();
}

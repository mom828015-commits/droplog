// Safe state only. The host stores enumerated numbers separately from match data
// and never sends this table to plugins, exports or remote services.
const memo={state:{},epoch:0,enabled:false,last:'',bound:null,silent:false,issue:false,ticket:0};
const memoRanges=['今天','近 7 天','近 30 天','最近 20 局'];
const memoKeys=['mode','map','legend','tag','range'];
const memoLists=[modes,recordMaps,names,tags,memoRanges];
const memoTools={20:['本次小结','trend'],21:['上次查看的对局','note'],22:['自动记录设置','circlePlay'],23:['待核对对局','list']};
const memoSafe=()=>memo.enabled&&!real&&!memo.silent&&db===memo.bound&&!accountPending;
const memoNumber=(n,min,max,def=0)=>Number.isInteger(n)&&n>=min&&n<=max?n:def;
const memoItem=(arr,i,fallback='')=>arr[memoNumber(i,0,arr.length-1,-1)]??fallback;
function memoViewFilter(f){return memoKeys.map((k,i)=>memoLists[i].indexOf(f[k]))}
function memoReadFilter(st=[]){
 const out={};
 memoKeys.forEach((k,i)=>{const v=memoItem(memoLists[i],st[i]);if(v)out[k]=v});
 return out;
}
function memoClearQueue(){memo.ticket++}
function memoSend(erase=false,onlyDraft=false){
 if(!memo.epoch||memo.bound!==db||real)return Promise.resolve(false);
 const state=memo.enabled?memo.state:{off:[1]},text=JSON.stringify(state);
 if(!erase&&memo.last===text)return Promise.resolve(true);
 const epoch=memo.epoch,slot=users.active;
 memo.last=text;
 return api('rememberView',{slot,epoch,state,erase,onlyDraft}).then(()=>{
  if(memo.epoch===epoch)memo.issue=false;
  return true;
 },()=>{
  if(epoch===memo.epoch&&db===memo.bound){
   memo.last='';memo.issue=true;toast('这次使用位置没有保存，请检查本机存储。');
  }
  return false;
 });
}
window.chrome.webview.addEventListener('message',({data:e})=>{
 if(e.evt==='memoryError'&&users.active===e.slot){memo.issue=true;memo.last='';toast('使用记忆暂未写入，下次操作时会重试。')}
});
function memoRecent(code){
 if(!memoSafe()||code===0)return;
 memo.state.recent=[code,...(memo.state.recent||[]).filter(x=>x!==code)].slice(0,5);
}
function memoTime(t){return [Math.floor(t/60000),t%60000]}
function memoGetTime(pair,i=0){return (pair?.[i]||0)*60000+(pair?.[i+1]||0)}
function memoDetail(){
 const q=memo.state.detail;if(!q)return null;
 const found=db.rows.filter(x=>x.at===memoGetTime(q)&&memoId(x.id)===q[2]);
 return found.length===1?found[0]:null;
}
function memoId(id){
 let n=0;for(let i=0;i<id.length;i++)n=(n*131+id.charCodeAt(i))%99999989;
 return n;
}
function memoTask(code,row){
 if(!memoSafe())return;
 if(code===21)memo.state.detail=[...memoTime(row.at),memoId(row.id)];
 if(code===20)memo.state.tool=[memoNumber(row,0,30)];
 memoRecent(code);memoSend();memoPaint();
}
function memoSaveRing(s){
 if(gamePresent!==false||deskAssetFree||!ringData.length)return;
 const t=ring;
 if(t.photo||t.readout||t.crop||t.custom||t.editing)return;
 if(t.mode===2){if(rotationBudget(t.budget))s.budget=t.budget.map(Math.round);s.ring=[2,t.map];delete s.series;return}
 if(t.mode!==0||t.game<0)return;
 const {game,step,map}=t;
 const pick=t.pick&&ringInside(t.pick)?t.pick.map(Math.round):[-1,-1];
 s.ring=[0,map,game,step,t.source||0,t.startStep||0,...pick,+!!t.helped,...memoTime(t.answer?.at||0)];
 if(navSequence&&!navSequence.done){
  const u=navSequence;
  s.series=[u.code?2:u.repeat?1:0,u.index,...u.q.flatMap((q,i)=>[q.game,q.step,...memoTime(u.answers[i]?.at||0)])];
 }else delete s.series;
}
function memoRestoreRing(s){
 if(deskAssetFree||!ringData.length||!s.ring)return;
 const [type,map,game,step,order,start,x,y,hint]=s.ring;
 if(type===2){
  ring.mode=2;ring.map=memoNumber(map,0,maps.length-1);
  if(s.budget?.length===4&&rotationBudget(s.budget))ring.budget=[...s.budget];
  return;
 }
 const valid=(g,j)=>memoNumber(g,0,ringData.length-1,-1)>=0&&memoNumber(j,0,3,-1)>=0&&hasStep(g,j);
 if(type!==0||!ringMaps.includes(map)||!valid(game,step)||ringData[game][0]!==map)return;
 const saved=(g,j,t)=>db.cfg.ringLog?.find(a=>a.at===t&&a.step===j&&a.game===g);
 const answer=saved(game,step,memoGetTime(s.ring,9));
 const pick=answer?[answer.x,answer.y]:Number.isInteger(x)&&Number.isInteger(y)&&ringInside([x,y])?[x,y]:null;
 Object.assign(ring,{mode:0,map,game,step,source:memoNumber(order,0,3),startStep:memoNumber(start,0,3),pick,answer:answer||null,helped:!!hint,show:false});
 const seq=s.series;
 if(!seq||seq.length<6||seq.length>22||(seq.length-2)%4)return;
 const [kind,index]=seq,q=[],answers=[];
 for(let i=2;i<seq.length;i+=4){
  const g=seq[i],j=seq[i+1];if(!valid(g,j))return;
  const a=saved(g,j,memoGetTime(seq,i+2));
  if(a)answers[q.length]={...a,...ringScore(a)};
  else if(q.length<index)return;
  q.push({game:g,step:j});
 }
 if(!q[index]||q[index].game!==game||q[index].step!==step)return;
 navSequence={repeat:kind===1,q,index,answers};
 if(kind===2&&q.length===5)navSequence.code=duetCode(q);
}
function memoSavePage(){
 if(!memoSafe())return;
 const s=memo.state;
 s.home=[mode,+runView];s.page=[tab];
 if(manualRail!==null)s.layout=[+manualRail];
 if(tab===2)s.history=[...memoViewFilter(filters),historyPage];
 if(tab===3)s.analysis=[...memoViewFilter(analysis),metric];
 if(tab===4)s.legend=[roles.indexOf(focusRole),+onlyFav];
 if(tab===8)s.board=[boardKeys.indexOf(ladderPlatform),...boardKeys.map(k=>ladders[k].filter?1:ladders[k].page||1)];
 if(tab===9)memoSaveRing(s);
 if(tab===11&&clipOwner===users.active)s.clips=[clipFilter,clipPageNo];

 if(tab===13&&gamePresent===false&&!deskAssetFree&&!dz.edit&&!dz.importId){
  s.zone=[dz.m,dz.mode,dz.layer,+dz.names,+dz.extras,...dz.poi,Math.round(dz.x),Math.round(dz.y),Math.round(dz.z*100)];
 }
 if(tab===14)s.nav=[navRange];
 memoSend();
}
function memoChanged(){
 if(!memoSafe())return;
 const id=++memo.ticket;
 queueMicrotask(()=>{if(id===memo.ticket)memoSavePage()});
}
function memoPage(i){
 if(!memoSafe())return;
 if(!(i===9||i===13)||gamePresent===false)memoRecent(i);
 memoSavePage();if(!i)memoPaint();
}
function memoApply(bundle){
 memoClearQueue();
 const s=bundle.views&&typeof bundle.views==='object'?bundle.views:{};
 for(const k of Object.keys(s))if(!Array.isArray(s[k])||s[k].length>48||!s[k].every(Number.isInteger))delete s[k];
 Object.assign(memo,{state:s.off?{}:s,epoch:bundle.epoch||0,enabled:!s.off,last:JSON.stringify(s),bound:db,silent:false,issue:false});
 memoRestoreControls();
}
function memoRestoreBoard(){
 const s=memo.state;
 ladderPlatform=memoItem(boardKeys,s.board?.[0],currentUser()?.platform||'PC');
 for(const [i,k] of boardKeys.entries()){ladders[k].filter='';ladders[k].page=memoNumber(s.board?.[i+1],1,15,1)}
}
function memoRestoreControls(){
 const s=memo.state;
 resetFilter();
 mode=memoNumber(s.home?.[0],0,modes.length-1);
 runView=!!s.home?.[1];
 manualRail=s.layout?!!s.layout[0]:null;
 filters=memoReadFilter(s.history);
 historyPage=memoNumber(s.history?.[5],0,100000);
 analysis=memoReadFilter(s.analysis);metric=memoNumber(s.analysis?.[5],0,1);
 focusRole=memoItem(roles,s.legend?.[0]);onlyFav=!!s.legend?.[1];
 memoRestoreBoard();
 if(s.clips){clipFilter=memoNumber(s.clips[0],0,clipTypes.length-1);clipPageNo=memoNumber(s.clips[1],0,10000);clipOwner=users.active}
 navRange=[7,30].includes(s.nav?.[0])?s.nav[0]:7;

 const z=s.zone||[];
 Object.assign(dz,{m:memoNumber(z[0],0,5,1),mode:memoNumber(z[1],0,2),layer:memoNumber(z[2],0,2),row:0,names:z[3]!==0,extras:!!z[4],poi:[22,19,11,5,6,11],only:false,more:false,source:-1});
 if(z.length===14&&!deskAssetFree){
  dz.poi=dz.poi.map((p,i)=>memoNumber(z[i+5],0,atlasData[i].places.length+dropData[i].extra.length-1,p));
  dz.x=memoNumber(z[11],0,ringSize,8192);dz.y=memoNumber(z[12],0,ringSize,8192);dz.z=memoNumber(z[13],100,800,100)/100;
 }
 memoRestoreRing(s);
 navMark=-1;
}
function memoReturn(boot){
 const s=memo.state;
 const target=memoNumber(s.page?.[0],0,tabs.length-1,-1);
 if(!boot&&tab===8)stopFull();
 if(s.resume?.[0]===0||!memo.enabled)tab=0;
 else if(target>=0)tab=target;
 // Adding an ID from the player page should leave its local query tools in reach.
 else if(boot||tab!==6)tab=0;
 if([9,13].includes(tab)&&(gamePresent!==false||deskAssetFree))tab=0;
 if(tab!==0)$('main').scrollTop=0;
}
function memoAfterDemo(){
 if(real)return;
 ringCleanup();dropLeave();dzReset();resetLibraryTools();
 memoRestoreControls();memoReturn(true);shut();render();$('main').scrollTop=0;
}


const memoFields=['place','kills','assists','deaths','damage','rp'];
const memoBounds=[[1,30],[0,999],[0,999],[0,99],[0,99999],[-9999,9999]];
function memoDraft(){
 const d=memo.state.draft;if(!d||d.length!==12)return null;
 const at=memoGetTime(d);
 if(at<1548979200000||at>Date.now()+60000||!modes[d[2]])return null;
 return {at,mode:modes[d[2]],map:memoItem(recordMaps,d[3]),legend:memoItem(names,d[4]),tag:memoItem(tags,d[5]),
  numbers:memoFields.map((_,i)=>memoNumber(d[6+i],...memoBounds[i],null))};
}
function memoInput(form){
 if(!memoSafe()||!form?.isConnected||form.dataset.manual!=='1'||form.dataset.receipt||original||sourceImage)return;
 const at=Date.parse(get('at'));
 if(!Number.isFinite(at)||at<1548979200000||at>Date.now()+60000)return;
 const nums=memoFields.map((k,i)=>{
  const field=$('#'+k);if(!field||field.disabled||field.closest('.filled')||!/^[-+]?\d{1,5}$/.test(field.value.trim()))return 100001;
  return memoNumber(Number(field.value),...memoBounds[i],100001);
 });
 if(nums.every(n=>n===100001)){
  if(form.dataset.memo==='1'){
   memoDiscardDraft();delete form.dataset.memo;
   $('#memoNotice').textContent='自动暂存手填数字，笔记需保存对局。';
   form.querySelector('.bottom [data-act="close"]').textContent='取消';
  }
  return;
 }
 memo.state.draft=[...memoTime(at),modes.indexOf(get('playMode')),recordMaps.indexOf(get('playMap')),names.indexOf(get('legend')),tags.indexOf(get('tag')),...nums];
 form.dataset.memo='1';
 form.querySelector('.bottom [data-act="close"]').textContent='暂存数字并关闭';
 memoSend();memoPaint();
 const note=$('#memoNotice');if(note)note.textContent='数字已暂存，未计入战绩。笔记请点「保存对局」后再离开。';
}
function memoDiscardDraft(filed=false){
 if(!memo.enabled||real||db!==memo.bound)return;
 delete memo.state.draft;
 if(filed)memo.last=JSON.stringify(memo.state);else memoSend();
 memoPaint();
}
function memoFill(){
 const d=memoDraft();if(!d||real)return;
 shut();record('',false,true);
 const form=$('#recordForm');if(!form?.dataset.manual||!$('#memoNotice'))return;
 $('#playMode').value=d.mode;
 const list=modeMaps(modes.indexOf(d.mode));
 $('#playMap').innerHTML=opts(list,d.map,'选择地图');
 $('#legend').value=d.legend;$('#tag').value=d.tag;$('#at').value=datetime(d.at);
 autoMap=false;
 memoFields.forEach((k,i)=>$('#'+k).value=d.numbers[i]??'');
 changeMode(false);form.dataset.memo='1';
 form.querySelector('.bottom [data-act="close"]').textContent='暂存数字并关闭';
 $('#memoNotice').textContent='已接着上次填写。请核对时间、地图、传奇和战绩，笔记没有暂存。';
}
function memoTitle(n){
 if(n===9&&memo.state.series)return '猜圈练习 · 第 '+(memo.state.series[1]+1)+' 题';
 if(n===9&&memo.state.ring?.[0]===0&&maps[memo.state.ring[1]])return '猜圈 · '+maps[memo.state.ring[1]];
 if(n===13&&maps[memo.state.zone?.[0]])return '落点 · '+maps[memo.state.zone[0]];
 if(n===20&&[10,30].includes(memo.state.tool?.[0]))return '最近 '+memo.state.tool[0]+' 局';
 return memoTools[n]?.[0]||tabs[n]||'';
}
function memoRecentList(){
 if(!memo.enabled||real)return [];
 return [...new Set(memo.state.recent||[])].filter(n=>{
  if(n===21)return !!memoDetail();
  if(n===9||n===13)return !deskAssetFree&&gamePresent===false;
  return n>0&&(n<tabs.length||Object.hasOwn(memoTools,n));
 }).slice(0,5);
}
function memoPaint(){
 const box=$('#memoStrip');if(!box)return;
 const list=memoRecentList(),d=memo.enabled&&!real?memoDraft():null;
 box.hidden=!d&&!list.length;
 if(box.hidden){box.replaceChildren();return}
 const last=list[0];
 box.innerHTML=`${icon('clock',16)}<small>${d?'未保存的对局':'继续上次'}</small>
 <button type="button" class="memoGo" data-act="${d?'memo-fill':'memo-go'}" data-v="${last??''}"><b>${esc(d?fmt(d.at)+' · '+d.mode:memoTitle(last))}</b>${icon('next',14)}</button>
 ${d?'':list.slice(1,3).map(n=>btn('memo-go',memoTitle(n),'','text sm memoLess',n)).join('')}
 <i></i>${btn('memo-panel','使用记忆','tune','text sm')}`;
}
function memoOpen(n){
 if(!memo.enabled||real||!memoRecentList().includes(n))return toast('当前档案下暂时无法继续。');
 shut();
 if(n===20)return sessionReport(memo.state.tool?.[0]||0);
 if(n===21)return detailReview(memoDetail().id);
 if(n===22)return watch.live||sessionState.armed?go(7):sessionSetup();
 if(n===23)return reviewPending();
 if(n===9&&gamePresent===false&&memo.state.ring&&tab!==9){ringCleanup();memoRestoreRing(memo.state)}
 return go(n);
}
function memoPanel(){
 if(real)return toast('退出演示后可管理自己的使用记忆。');
 const recent=memoRecentList(),d=memoDraft(),a=accProfile();
 dialog('使用记忆',`<section class="memoPanel" id="memoPanel">
  <div class="acctDetail">${accAvatar(a,true)}${accIdentity(a)}<small>${memo.issue?'未写入':memo.enabled?'仅本机 · 已开启':'已关闭'}</small></div>
  ${sessionToggle('memoEnable','记住上次操作','保留本档案的页面、筛选、练习位置和手填数字草稿',memo.enabled)}
  ${memo.enabled?sessionToggle('memoResume','打开时回到上次页面','关闭后从首页开始，仍可点「继续上次」',memo.state.resume?.[0]!==0):''}
  ${d?`<div class="memoDraft"><div><b>手填草稿</b><small>${fmt(d.at)} · ${esc(d.mode)} · 未计入战绩</small></div>${btn('memo-clearDraft','丢弃','','text sm')}${btn('memo-fill','继续填写','edit','soft sm')}</div>`:''}
  ${recent.length?`<div class="memoRecent"><b>最近使用</b><div class="row wrap">${recent.map(n=>btn('memo-go',memoTitle(n),navicons[n]||memoTools[n]?.[1],'soft sm',n)).join('')}</div></div>`:''}
  <p class="acctNote">只保存本机位置和数字，不保存截图、笔记、搜索词或登录信息。重开后录屏、麦克风和悬浮窗不会自动启动。</p>
  <div class="between wrap">${memo.enabled?btn('memo-clear','清空使用记忆','resetBack','text sm'):'<i></i>'}${btn('close','完成','check','primary sm')}</div>
 </section>`);
 $('#memoEnable').onchange=e=>{
  if(e.target.checked)return memoSetEnabled(true);
  e.target.checked=true;memoConfirm('off');
 };
 const start=$('#memoResume');
 if(start)start.onchange=async()=>{memo.state.resume=[+start.checked];await memoSend()};
}
function memoConfirm(which){
 const draft=which==='draft',off=which==='off';
 dialog(draft?'放弃手填草稿':off?'关闭并清空记忆':'清空使用记忆',`<div class="acct" id="memoConfirm">
 <p>只处理「${esc(accName(accProfile()))}」的${draft?'这份手填草稿':'使用位置、最近工具和数字草稿'}。${off?'关闭后将不再记录这些操作。':''}</p>
 <p class="hint">已保存的对局、录像、礼包和练习记录都会保留。清空后无法撤销。</p>
 <div class="acctEnd">${btn('memo-panel','取消','','soft')}${btn('memo-erase',draft?'放弃草稿':off?'确认关闭':'确认清空','resetBack','primary',which)}</div></div>`);
}
async function memoSetEnabled(yes,draft=false){
 if(real||memo.bound!==db)return;
 const old={enabled:memo.enabled,state:memo.state},epoch=memo.epoch;
 memoClearQueue();memo.silent=true;
 memo.enabled=yes;
 if(draft)memo.state={...memo.state};
 else memo.state=yes&&old.state.resume?{resume:old.state.resume}:{};
 delete memo.state.draft;
 const good=await memoSend(true,draft);
 if(epoch!==memo.epoch)return;
 memo.silent=false;
 if(!good)Object.assign(memo,old);
 memoPaint();memoPanel();
 if(good)toast(draft?'草稿已丢弃':!yes?'已关闭并清空':'已'+(old.enabled?'清空使用记忆':'开启使用记忆'));
}
function memoAction(a,v,el){
 if(real)return toast('演示操作不会写入使用记忆。');
 switch(a){
 case 'memo-panel':return memoPanel();
 case 'memo-clear':return memoConfirm('clear');
 case 'memo-clearDraft':return memoConfirm('draft');
 case 'memo-fill':return memoFill();
 case 'memo-erase':if($('#memoConfirm')&&['draft','off','clear'].includes(v)){el.disabled=true;return memoSetEnabled(v!=='off',v==='draft')}break;
 case 'memo-go':return memoOpen(+v);
 case 'memo-toss':
  if(!memoDraft()){shut();return}
  if(el.dataset.sure!=='1'){
   el.dataset.sure='1';el.textContent='确认放弃';
   setTimeout(()=>{if(el.isConnected){el.dataset.sure='';el.textContent='放弃草稿'}},3200);
   return;
  }
  memoDiscardDraft();shut();return toast('已放弃数字草稿');
 }
}
document.addEventListener('input',e=>{
 if(e.target.closest('#recordForm')&&e.target.id!=='note')memoInput(e.target.closest('#recordForm'));
 else if(e.target.closest('#rnFields'))memoChanged();
});
document.addEventListener('pointerup',e=>{
 if(tab===9||tab===13)if(e.target.closest('canvas')&&!modal.open)memoChanged();
});

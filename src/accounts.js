// The only identity used to file matches is the explicit local slot. External client sign-in is never inferred.
Object.assign(icons,{
 swap:'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6v1',
 pinTop:'M8 3h8m-7 0v6l-4 4v2h14v-2l-4-4V3M12 15v7',
 boxRestore:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
 resetBack:'M3 5v6h6M3 11a9 9 0 1 1 2.9 7.2',
 client:'M3 4h18v13H3zM8 21h8M12 17v4M8 10l3 3 5-6',
 dots:'M5 12h.1m6.8 0h.1m6.9 0h.1',
 compare:'M5 20V9m7 11V4m7 16v-7'
});
let lastRecovery=null,accountPending=false,accountQuery='',accountHidden=false,accountSerial=0,accountLaunchBusy=false;
const clientNames={steam:'Steam',ea:'EA app'};
const platformShort={PC:'PC',PS4:'PlayStation',X1:'Xbox',SWITCH:'Switch'};
function accMeta(slot=users.active){
 return users.meta?.find(v=>v.slot===slot)||{slot,label:'',client:'',pin:false,hidden:false,used:0};
}
function accProfile(slot=users.active){
 const x=slot===0?{slot:0,player:'默认档案',platform:'',kind:''}:users.list.find(x=>x.slot===slot);
 check(x,'未找到这个档案，请重新打开账号。');
 const pref=accMeta(slot),title=pref.label||x.player,platform=platformShort[x.platform]||'本机';
 const id=x.slot?(x.kind==='uid'?'UID ':'ID ')+x.player:'无需绑定玩家';
 return {...x,...pref,title,platformText:platform,identity:id,subtitle:platform+' · '+(x.slot&&pref.label?id:x.slot?(x.kind==='uid'?'数字 UID':'玩家 ID'):id)};
}
const accName=x=>x.title+' · '+x.platformText;
function accOrder(includeActive=false,showHidden=false){
 const list=[0,...users.list.map(p=>p.slot)].map(accProfile);
 return list.filter(a=>(includeActive||users.active!==a.slot)&&a.hidden===showHidden)
   .sort((a,b)=>Number(b.pin)-Number(a.pin)||(a.pin?a.slot-b.slot:b.used-a.used||b.slot-a.slot));
}
function accSwitchButton(home){
 const a=accProfile();
 const name=a.label||a.slot?a.title:'切换账号';
 return `<button type="button" data-act="acct-open" class="acctSwitch ${home?'soft deskProfile':'userBadge sm'}" title="切换账号 · Ctrl + J　${esc(a.identity)}" aria-label="切换账号，当前${esc(accName(a))}">${icon('person',16)}<span>${esc(name)}</span>${a.slot?`<small>${esc(a.platformText)}</small>`:''}${icon('swap',14)}</button>`;
}
function accUpdateButtons(){
 for(const x of $$('.acctSwitch'))x.outerHTML=accSwitchButton(x.classList.contains('deskProfile'));
}
function accAvatar(a,large=false){
 const n=a.slot?Array.from(String(a.title).normalize('NFKC'))[0]?.toUpperCase():'';
 return `<i class="acctAvatar av${a.slot%6}${large?' avLarge':''}" aria-hidden="true">${n?esc(n):icon('person',large?24:17)}</i>`;
}
function accIdentity(a,extra=''){
 return `<div class="acctName"><b title="${esc(a.title)}">${esc(a.title)}${extra}</b><small title="${esc(a.identity)}">${esc(a.subtitle)}${a.client?' · '+clientNames[a.client]:''}</small></div>`;
}
function accHints(){
 const a=accProfile(),now=Date.now(),got=db.rows.filter(r=>r.at<=now&&!r.review);
 const shortcut=accOrder(true).filter(x=>x.pin).slice(0,4).findIndex(x=>x.slot===a.slot);
 const waiting=db.rows.length-got.length;
 return `<section class="acctHero">${accAvatar(a,true)}<div class="acctMain">${accIdentity(a,'<em>当前档案'+(shortcut>=0?' · Alt '+(shortcut+1):'')+'</em>')}<p>${got.length} 局已确认${waiting?' · '+waiting+' 局待核对':''}${db.cfg.ranks?.length?'　'+nfmt(db.cfg.ranks[0].rp)+' 总 RP':''}</p></div>
 <div class="acctHeroBtns">${btn('acct-edit','编辑','edit','soft sm',a.slot)}${btn('go','查战绩','profile','soft sm',6)}</div></section>`;
}
function accPrevious(){
 return accOrder().filter(a=>a.used).sort((a,b)=>b.used-a.used)[0];
}
function accRow(a,hotkeys,previous){
 const fast=hotkeys.indexOf(a.slot);
 return `<div class="acctRow" data-item="${a.slot}">
 <button class="acctPick" type="button" data-act="${a.hidden?'acct-unhide':'acct-use'}" data-v="${a.slot}" title="${a.hidden?'恢复到列表':'切换到 '+esc(accName(a))}">${accAvatar(a)}${accIdentity(a,previous===a.slot?'<em title="Ctrl + Shift + J">上次使用</em>':'')}${fast>=0?`<kbd>Alt ${fast+1}</kbd>`:''}</button>
 <div class="acctOps">${a.hidden?btn('acct-unhide','恢复','','soft sm',a.slot):
 `${a.client?btn('acct-target','','client','icon sm',a.slot,'去 '+clientNames[a.client]+' 换号'):''}${btn('acct-pin','','pinTop','icon sm '+(a.pin?'pinOn':''),a.slot,a.pin?'取消置顶':'置顶')}${btn('acct-edit','','edit','icon sm',a.slot,'编辑与收起')}${btn('acct-use','切换','swap','soft sm',a.slot,'切换本机档案')}`}</div>
 </div>`;
}
function accFilter(){
 const area=$('#acctList');if(!area)return;
 const search=accountQuery.toLocaleLowerCase().trim().split(/\s+/);
 const found=accOrder(false,accountHidden).filter(a=>{
  const hay=[a.title,a.player,a.platform,a.platformText,a.kind,clientNames[a.client]||''].join(' ').toLowerCase();
  return search.every(q=>hay.includes(q));
 });
 const hotkeys=accOrder(true).filter(x=>x.pin).slice(0,4).map(x=>x.slot);
 const previous=accPrevious()?.slot;
 area.innerHTML=found.map(x=>accRow(x,hotkeys,previous)).join('')||`<div class="acctEmpty">${accountQuery?'未找到匹配的 ID 或备注。':accountHidden?'暂无已收起的档案。':'每个游戏账号可单独建档，战绩与录像按档案保存。'}${accountHidden?'':btn('acct-new',accountQuery?'使用此 ID 建档':'新建档案','plus','text sm')}</div>`;
}
function accountHub(keep=false){
 if(real)return toast('请先退出演示，再切换账号。');
 if(!keep){accountQuery='';accountHidden=false}
 const size=users.list.length,hidden=accOrder(false,true).length;
 const a=accProfile();
 dialog('切换账号',`<div class="acct" id="acctHub">
 ${accHints()}
 <div class="acctHead"><b>${accountHidden?'已收起':'其他档案'} <small>${accountHidden?hidden:size-hidden}</small></b>
 <div class="acctQuery">${icon('find',15)}<input id="acctSearch" type="search" maxlength="60" autocomplete="off" spellcheck="false" placeholder="搜备注、ID 或平台" value="${esc(accountQuery)}" aria-label="搜索档案"></div>
 ${btn('acct-new','新建档案','plus','primary sm')}</div>
 <div class="acctList" id="acctList"></div>
 <div class="acctFoot">${size>0?btn('acct-compare','档案对比','compare','text sm'):''}${hidden||accountHidden?btn('acct-hidden',accountHidden?'返回常用':'已收起 '+hidden,'boxRestore','text sm'):''}<i></i>${btn('acct-reset','重置与恢复','resetBack','text sm')}</div>
 <div class="acctClient"><div><b>换游戏账号</b><small>在官方客户端登录，再回来选档案。</small></div>
 ${accClientBtn('steam',a.client)}${accClientBtn('ea',a.client)}</div>
 </div>`,true);
 modal.classList.add('acctModal');
 const q=$('#acctSearch');
 if(!size){$('.acctHead').hidden=true;$('#acctList').innerHTML=`<div class="acctEmpty">给大号和小号各建一个档案，战绩、礼包和录像会分开存。${btn('acct-new','新建档案','plus','primary sm')}</div>`;return}
 q.oninput=()=>{accountQuery=q.value;accFilter()};
 q.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const list=$$('#acctList .acctPick');if(list.length===1)list[0].click();else if(!list.length&&!accountHidden)accountEdit(-1)}};
 accFilter();
 if(size>=5)q.focus({preventScroll:true});
}
function accClientBtn(which,preferred){
 return `<button class="soft acctClientBtn ${which===preferred?'acctPref':''}" type="button" data-act="acct-client" data-v="${which}">${icon('client',17)}${clientNames[which]}${icon('arrowUp',14)}</button>`;
}
function accDrafts(){
 const list=[];
 if(packDrafts.get(db)?.dirty)list.push('礼包修改');
 if(dz.edit)list.push('地图标记');
 return list;
}
function accDisruptions(){
 const drafts=accDrafts();
 const what=[];
 if(watch.live||sessionState.armed||sessionState.allowed)what.push('停止联动、录像或等待');
 if(feed.active)what.push('停止逐局同步');
 if(drafts.length)what.push('放弃未保存的'+drafts.join('和'));
 if(intakeState.enabled||intakeState.items.length||intakeState.pending)what.push('清空临时收件箱，停止接收截图');
 return what;
}
function accExisting(q){
 return users.list.find(x=>x.kind===q.kind&&x.platform===q.platform&&x.player.toUpperCase()===q.player.toUpperCase());
}
let accountIntent=null;
async function chooseProfile(cmd,data,flags={}){
 check(!real&&!accountPending&&!accountLaunchBusy,'请等当前操作完成。');
 const existing=cmd==='register'?accExisting(data):null;
 if(existing){cmd='switch';data={slot:existing.slot};delete flags.meta}
 if(cmd==='switch'&&data.slot===users.active){
  if(flags.after==='setup'){shut();return sessionSetup()}
  if(flags.after==='auto'){go(7);return true}

  shut();toast('当前已是 '+accName(accProfile()));return true;
 }
 const name=cmd==='switch'?accName(accProfile(data.slot)):data.player+' · '+platformShort[data.platform];
 check(!pendingQuery&&!busy&&!syncing&&!feed.pending&&!watch.lock,'请等当前操作完成。');
 const risk=accDisruptions();
 if(!flags.confirmed&&risk.length){
  accountIntent={cmd,data,flags,source:users.active};
  dialog('确认切换档案',`<div class="acct" id="acctConfirm"><p class="acctQuestion">切到 <b>${esc(name)}</b>？</p><p class="hint">${risk.map(esc).join('，')}。已保存的对局、录像和原始图片不受影响。</p>
   <div class="acctEnd">${btn('close','留在当前档案','','soft')}${btn('acct-confirm',accDrafts().length?'放弃修改并切换':'停止并切换','swap','primary')}</div></div>`);
  return false;
 }
 accountPending=true;
 try{
  if(sessionState.armed||sessionState.allowed||watch.live)await stopSession();
  await activate(cmd,data);
  if(flags.meta&&cmd==='register')await setAccountMeta(users.active,flags.meta);
  if(flags.after==='setup'){await sessionSetup()}
  else if(flags.after==='auto')go(7);

  return true;
 }finally{accountPending=false}
}
async function setAccountMeta(slot,changes){
 const x={...accMeta(slot),...changes},start=users.active;
 const list=await api('accountMeta',{slot:start,target:slot,label:x.label,client:x.client,pin:x.pin,hidden:x.hidden});
 if(start!==users.active)return;
 users.meta=list;accUpdateButtons();
}
function accClientSelect(id,value,empty='每次选择'){
 return `<select id="${id}"><option value="">${empty}</option>${Object.entries(clientNames).map(([k,n])=>`<option value="${k}" ${value===k?'selected':''}>${n}</option>`).join('')}</select>`;
}
function accountEdit(id,after=''){
 const create=id<0,x=create?{platform:'PC',kind:'name',label:'',client:after,pin:false}:accProfile(id);
 const initial=create&&!after&&accountQuery&&!accountQuery.includes('@')?accountQuery.trim():'';
 dialog(create?'新建本机档案':'编辑档案',`<form id="accountEdit" class="acct" autocomplete="off" data-slot="${id}" data-return="${after}">
 ${create?`<div class="acctColumns"><label>游戏平台<select id="acPlatform">${Object.entries(platforms).map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')}</select></label>
 <label>档案标识<select id="acKind"><option value="name">玩家 ID</option><option value="uid">数字 UID</option></select></label></div>
 <label>玩家 ID、数字 UID 或公开战绩链接<input id="acPlayer" maxlength="420" required value="${esc(initial)}" placeholder="PC 玩家填写 EA 公开 ID" spellcheck="false"></label>
 <p class="hint" id="acHint">只在本机建档。已有同平台同标识的档案会直接切换。</p>`:
 `<div class="acctDetail">${accAvatar(x,true)}${accIdentity(x)}</div>`}
 <div class="acctColumns"><label>备注 <small>选填</small><input id="acLabel" maxlength="24" value="${esc(x.label)}" placeholder="例如 主号、练习号"></label>
 <label id="acLauncherField" ${!x.platform||x.platform==='PC'?'':'hidden'}>常用客户端${accClientSelect('acClient',x.client)}</label></div>
 <label class="acctCheck"><input type="checkbox" id="acPin" ${x.pin?'checked':''}>置顶这个档案 <small>前四个可用 Alt + 1 至 4 快切</small></label>
 <div class="acctNote">${create?'档案仅保存在本机。请在官方客户端登录，勿在此输入密码、邮箱、验证码或密钥。':'备注仅用于本机显示。改名不会改变公开 ID、账号关联或历史战绩。'}</div>
 <div class="acctEnd">${!create&&id!==0&&id!==users.active?btn(x.hidden?'acct-unhide':'acct-hide',x.hidden?'恢复':'收起此档案','boxRestore','text sm',id,'不删除战绩和录像'):''}<i></i>${after?btn('acct-client','返回','','soft',after):btn('acct-back','返回','','soft')}<button id="accountSave" type="submit" class="primary">${create?'创建并使用':'保存'}</button></div></form>`);
 if(!create){$('#acLabel').focus();return}
 if(after){$('#acPlatform').disabled=true;$('#acClient').disabled=true;$('#accountEdit .acctNote').textContent='填写公开 ID。在官方客户端换号并返回确认后，跃点才会创建或切换档案。请勿输入登录信息。'}
 const refresh=()=>{
  const platform=get('acPlatform'),sw=platform==='SWITCH';
  if(sw)$('#acKind').value='uid';
  $('#acKind').disabled=sw;
  $('#acLauncherField').hidden=platform!=='PC';
  const typed=get('acPlayer').trim();
  if(!sw&&!$('#acKind').dataset.manual)$('#acKind').value=/^\d{12,24}$/.test(typed)?'uid':'name';
  const uid=get('acKind')==='uid';
  $('#acPlayer').placeholder=uid?'数字 UID，保留完整位数':platform==='PC'?'PC 玩家填写 EA 公开 ID':'游戏内的公开 ID';
  let msg=uid?'按完整 UID 保存，不转为数值。':'支持 Apex Legends Status 和 Apex Tracker 的玩家主页链接。';
  $('#accountSave').textContent=after?'下一步':'创建并使用';
  if(typed)try{
   const r=normalizePlayer(platform,get('acKind'),typed),found=accExisting(r);
   if(after&&r.platform!=='PC')msg='电脑客户端仅支持 PC 档案。';
   else if(found){msg='已有 '+accName(accProfile(found.slot))+'，'+(after?'换好号后使用。':'将切换到已有档案，保留原设置。');$('#accountSave').textContent=after?'下一步':'使用已有档案'}
   else if(/^https?:/i.test(typed))msg='已识别 '+platformShort[r.platform]+' · '+(r.kind==='uid'?'UID ':'ID ')+r.player;
   else if(!uid&&/^\d{6,24}$/.test(typed))msg='这是一串数字。若是 UID，请把档案标识改为「数字 UID」。';
  }catch(e){msg=e.message}
  $('#acHint').textContent=msg;
 };
 $('#acKind').onchange=()=>{$('#acKind').dataset.manual='1';refresh()};$('#acPlatform').onchange=refresh;$('#acPlayer').oninput=refresh;refresh();$('#acPlayer').focus();
}
async function saveAccountEdit(form){
 const id=+form.dataset.slot,label=get('acLabel').trim(),pin=$('#acPin').checked;
 check(!/[\p{Cc}\p{Cf}<>@]|\b(?:bp_|ghp_|github_pat_)/iu.test(label),'备注中请勿输入邮箱、密钥或特殊控制字符。');
 if(id>=0){
  await setAccountMeta(id,{label,pin,client:get('acClient')});accountHub();toast('档案设置已保存');return;
 }
 const data=normalizePlayer(get('acPlatform'),get('acKind'),get('acPlayer'));
 const client=data.platform==='PC'?get('acClient'):'';
 const back=form.dataset.return;
 if(back){
  check(data.platform==='PC','电脑客户端仅支持 PC 档案。');
  const existing=accExisting(data);
  if(existing&&!accMeta(existing.slot).hidden)return accClient(back,existing.slot);
  return accClient(back,undefined,{data,meta:{label,pin,client},existing:existing?.slot});
 }
 return chooseProfile('register',data,{meta:{label,pin,client}});
}


function accOptions(list,id,value){
 return `<select id="${id}" aria-label="选择本机档案">${list.map(x=>`<option value="${x.slot}" ${x.slot===value?'selected':''}>${esc(accName(x))}${x.label&&x.slot?' · '+esc(x.identity):''}</option>`).join('')}</select>`;
}
function accClient(client,target,plan=null){
 check(!real&&Object.hasOwn(clientNames,client),'请选择 Steam 或 EA app。');
 const steam=client==='steam',name=clientNames[client],all=accOrder(true).filter(x=>!x.slot||x.platform==='PC');
 const pick=all.find(x=>x.slot===target)||all.find(x=>x.slot===users.active&&(!x.client||x.client===client))||all.find(x=>x.client===client)||all.find(x=>x.slot===users.active)||all[0];
 const which=steam?'在 Steam 左上角菜单选择「更改账号」或退出登录，选择另一个账号。':'在 EA app 左上角菜单选择「退出登录」，再登录另一个 EA 账号。';
 dialog('换游戏账号',`<section class="acct" id="clientHub" data-kind="${client}">
  <div class="acctChooser">${Object.entries(clientNames).map(([k,n])=>`<button type="button" class="${k===client?'chosen':''}" data-act="acct-client" data-v="${k}" aria-pressed="${client===k}">${icon('client',19)}${n}</button>`).join('')}</div>
  <div class="acctStep"><i>1</i><div><b>选择换号后的战绩档案</b><div class="row acctTarget">${accOptions(all,'clientSlot',pick.slot)}${btn('acct-new','新建','plus','text sm',client)}</div><small>当前档案为 ${esc(accName(accProfile()))}，确认后切换。</small></div></div>
  <div class="acctStep"><i>2</i><div><b>在 ${name} 切换账号</b><p>${which}</p>
  <div class="row wrap">${btn('acct-launch','打开 '+name,'arrowUp','soft sm','open')}${btn('acct-launch','手动定位','folder','text sm','pick')}</div>
  <p id="clientStatus" role="status">仅打开官方程序，登录和验证都在客户端内完成。</p>
  <div id="clientInstall" hidden>${btn('acct-launch','前往官网下载','link','text sm','install')}</div></div></div>
  <div class="acctStep"><i>3</i><div><b>返回跃点确认档案</b><p id="clientCheck"></p></div></div>
  <div class="acctNote">切换前请退出 Apex，无需解除 Steam 与 EA 的关联。跃点不读取登录状态，不代填密码或退出账号。</div>
  <div class="acctEnd">${btn('acct-back','返回','','text')}${btn('acct-finish','已在客户端换号，使用此档案','check','primary')}</div></section>`);
 const field=$('#clientSlot');
 if(plan){
  field.planned=plan;
  const name=plan.existing?accName(accProfile(plan.existing))+' · 恢复':(plan.meta.label?plan.meta.label+' · ':'')+plan.data.player+' · 待新建';
  field.prepend(new Option(name,'pending',true,true));
  field.value='pending';
 }
 field.onchange=()=>{
  if(field.value==='pending'){
   const p=field.planned;
   $('#clientCheck').textContent='登录后核对 '+(p.data.kind==='uid'?'UID ':'ID ')+p.data.player+'。返回跃点确认档案后再'+(p.existing?'恢复并使用已有档案。':'新建并使用此档案。');
   return;
  }
  const a=accProfile(+field.value);
  $('#clientCheck').textContent='登录后核对 '+accName(a)+(a.label&&a.slot?' · '+a.identity:'')+'。'+(a.client&&a.client!==client?'该档案常用 '+clientNames[a.client]+'，请确认平台。':'');
 };field.onchange();
 if(gamePresent||watch.live||sessionState.armed)$('#clientStatus').textContent='请先退出游戏，停止记录或取消等待，再打开客户端。';
}
async function accOpen(op){
 const host=$('#clientHub');if(!host||accountLaunchBusy||accountPending)return;
 const client=host.dataset.kind,field=$('#clientStatus');
 if(watch.live||sessionState.armed){field.textContent='请先停止联动或取消等待。';return}
 accountLaunchBusy=true;
 const buttons=[...host.querySelectorAll('button,select')];
 for(const b of buttons)b.disabled=true;
 field.textContent='正在核对客户端…';
 try{
  const reply=await api('client',{slot:users.active,client,op});
  if(!host.isConnected)return;
  const msg={ready:'已找到官方签名的程序，可以打开。',requested:'已请求打开 '+clientNames[client]+'。若已有窗口，请切回它完成登录。',missing:'未检测到签名有效的客户端。可手动定位或官网下载。',untrusted:'无法确认程序的文件名或官方签名，未打开。',cancel:'已取消定位。',web:'已请求打开官方下载页。'};
  field.textContent=msg[reply.status]||'请从系统开始菜单打开客户端。';
  $('#clientInstall').hidden=!['untrusted','missing'].includes(reply.status);
 }catch(e){if(host.isConnected)field.textContent=e.message}
 finally{accountLaunchBusy=false;for(const b of buttons)b.disabled=false}
}
async function accCompare(left=users.active,right=accOrder()[0]?.slot,days=7){
 if(real)return;
 const source=users.active,all=accOrder(true);
 if(all.length<2)return toast('至少需要两个未收起的档案才能对比。');
 if(left===right)right=all.find(a=>a.slot!==left).slot;
 dialog('档案对比',`<div class="acct" id="acctCompare"><div class="between wrap"><small>对比本机战绩，当前档案保持不变</small><div class="seg">${[7,30,0].map(d=>btn('acct-range',d?'最近 '+d+' 天':'全部','',days===d?'on':'',d)).join('')}</div></div>
 <div class="acctColumns"><label>左侧档案${accOptions(all,'acctLeft',left)}</label><label>右侧档案${accOptions(all,'acctRight',right)}</label></div>
 <div id="acctNumbers" aria-live="polite" class="acctNumbers">读取本机汇总…</div>
 <p class="hint">按本机自然日统计。净 RP 只算已确认且有净分的排位。前五率只算已填名次的对局。</p>
 <div class="acctEnd">${btn('acct-back','返回','','soft')}${btn('acct-use','使用右侧档案','swap','primary',right)}</div></div>`);
 const id=++accountSerial,area=$('#acctNumbers');
 area.dataset.days=days;
 $('#acctLeft').onchange=()=>accCompare(+get('acctLeft'),right,days);
 $('#acctRight').onchange=()=>accCompare(left===+get('acctRight')?right:left,+get('acctRight'),days);
 try{
  const data=await Promise.all([left,right].map(target=>api('accountPreview',{slot:source,target,days})));
  if(id!==accountSerial||!area.isConnected||users.active!==source)return;
  const pairs=[['已确认',v=>v.total-v.waiting+' 局'],['净 RP',v=>v.ranked?signed(v.rp):'—'],['已记净分',v=>v.ranked+' 局'],['场均伤害',v=>nfmt(v.damage)],['前五率',v=>v.placed?Math.round(100*v.top/v.placed)+'%':'—'],['待核对',v=>v.waiting+' 局'],['最近对局',v=>v.last?fmt(v.last):'—']];
  area.innerHTML=pairs.map(([label,value])=>`<div><b>${esc(value(data[0]))}</b><small>${label}</small><b>${esc(value(data[1]))}</b></div>`).join('');
 }catch(e){if(area.isConnected)area.textContent='暂时无法读取汇总，请稍后再试。'}
}
const accountScopes={
 recording:['录制与识别','昵称、选栏、模式、录像偏好','film'],
 preferences:['全部偏好','录制识别、常用工具、提醒、目标、轮换和赛季校准','tune'],
 training:['猜圈练习','清空本档案的作答和错题','target'],
 routes:['地图标记','移除自建路书与自记收割器坐标','map'],
 packs:['礼包进度','移除开包历史、库存和保底估算','gift'],
 matches:['战绩与段位','全部对局、待核分、段位与冲分目标','trend'],
 all:['重新开始','清空本档案的战绩、练习、礼包和全部偏好','resetBack']
};
function accReset(){
 if(real)return toast('演示模式下无法重置。');
 const drafts=accDrafts();
 const backup=lastRecovery,counts={matches:db.rows.length+' 局',training:(db.cfg.ringLog?.length||0)+' 次'};
 dialog('重置与恢复',`<section class="acct" id="acctReset">
 <div class="acctDetail">${accAvatar(accProfile())}${accIdentity(accProfile())}${btn('backup','先备份','download','soft sm')}</div>
 <div class="acctNote">重置仅影响当前档案，保留录像、截图原件、其他账号、密钥、悬浮窗和全局设置。重启后仍可撤销最近一次重置。</div>
 ${drafts.length?`<div class="acctNote acctAlert">有未保存的${drafts.join('和')}。请先保存或撤销修改，再重置或恢复。</div>`:''}
 ${backup?`<div class="acctRestore"><div><b>可恢复 · ${esc(accountScopes[backup.scope]?.[0]||'档案')}</b><small>${fmt(backup.at)}${backup.matches?' · '+backup.matches+' 局':''}</small></div>${btn('acct-scope','恢复','resetBack','soft sm','undo')}</div>`:''}
 <div class="acctGrid">${Object.entries(accountScopes).map(([id,[label,hint,k]])=>deskCard('acct-scope',icons[k]?k:'boxRestore',label+(counts[id]?' · '+counts[id]:''),hint,id,id==='all'?'acctCaution':'')).join('')}</div>
 <div class="acctEnd">${btn('acct-back','返回账号面板','back','text sm')}</div></section>`,true);
 modal.classList.add('acctModal');
}
function accConfirmReset(scope){
 check(!accDrafts().length,'请先保存或撤销'+accDrafts().join('和')+'。');
 const undo=scope==='undo',key=undo?lastRecovery?.scope:scope,item=accountScopes[key];
 check(item&&!real,'请重新选择要调整的内容。');
 const a=accProfile(),clearRows=['all','matches'].includes(key);
 dialog(undo?'恢复上一次重置':'确认重置',`<form class="acct" id="acctResetForm" data-scope="${scope}" data-slot="${a.slot}" data-rev="${db.rev}" data-before="${lastRecovery?.at||0}">
 <div class="acctDetail">${accAvatar(a,true)}${accIdentity(a)}</div>
 <p class="acctQuestion">${undo?'恢复':'重置'}「${item[0]}」${clearRows?' · '+(undo?lastRecovery.matches:db.rows.length)+' 局':''}</p>
 <p class="hint">${undo?'恢复旧记录，保留重置后新增的对局。记录或设置冲突时保留当前内容。恢复后，此撤销点将失效。':item[1]+'。不会移除录像、其他档案或官方平台账号。'}</p>
 ${!undo&&lastRecovery?'<div class="acctNote acctAlert">本次重置将覆盖上次的撤销点。如需保留上次重置前的数据，请先返回并恢复。</div>':''}
 ${!undo&&clearRows?'<label>为防误触，请输入「重置」<input id="acctWord" autocomplete="off" required placeholder="重置"></label>':''}
 <label class="acctCheck"><input id="acctAcknowledge" type="checkbox" required>我已核对当前档案和${undo?'恢复':'重置'}范围</label>
 <div class="acctEnd">${btn('acct-reset','返回','','soft')}<button class="primary" type="submit" disabled id="acctDo">${undo?'确认恢复':'确认重置'}</button></div></form>`);
 $('#acctResetForm').oninput=()=>$('#acctDo').disabled=!$('#acctAcknowledge').checked||!!$('#acctWord')&&get('acctWord').trim()!=='重置';
}
async function accSubmitReset(form){
 check(!accDrafts().length,'请先保存或撤销'+accDrafts().join('和')+'。');
 check(!real&&!accountPending&&!accountLaunchBusy&&!busy&&!pendingQuery&&!syncing&&!feed.pending,'请等当前操作完成。');
 check(!watch.live&&!sessionState.armed&&!feed.active&&!sessionState.allowed&&!intakeState.busy&&!intakeState.enabled&&!intakeState.items.length&&!intakeState.pending,'请先停止联动和同步，处理并关闭截图收件箱。');
 check(+form.dataset.slot===users.active&&+form.dataset.rev===db.rev&&$('#acctAcknowledge').checked&&(!$('#acctWord')||get('acctWord').trim()==='重置'),'请重新核对档案和范围。');
 const scope=form.dataset.scope;
 busy=true;
 try{
  const result=await api('accountReset',{slot:users.active,scope,rev:db.rev,confirm:true,previous:+form.dataset.before});
  applyAccount({users,data:result.data,service:rankService,backup:result.backup,views:result.views,epoch:result.epoch});
  memo.silent=true;try{go(0);accReset()}finally{memo.silent=false}
  toast(scope==='undo'?(result.kept?'已恢复，保留了重置后修改的设置':'已恢复上一次重置'):'已重置，可在「重置与恢复」中撤销');
 }finally{busy=false}
}



function accountAliasHint(value){
 const dest=$('#acctAliasWarning');if(!dest)return;
 const name=compactText(value),mine=accProfile();
 dest.hidden=true;dest.replaceChildren();
 if(name.length<2||mine.kind==='name'&&compactText(mine.player)===name)return;
 const hits=accOrder().filter(a=>a.platform==='PC'&&a.kind==='name'&&compactText(a.player)===name);
 if(!hits.length){
  if(mine.kind==='name'){
   dest.hidden=false;
   dest.innerHTML=`<div class="between wrap"><span>显示名和档案 ID 不同，记分仍可用。多人结算请以游戏内名字为准。</span>${btn('acct-use-id','用档案 ID','profile','soft sm')}</div>`;
  }
  return;
 }
 const hit=hits[0];dest.hidden=false;
 dest.innerHTML=`<div class="between wrap"><b>当前昵称与「${esc(hit.title)}」的 ID 相同</b>${btn('acct-alias','切换至此档案','swap','soft sm',hit.slot)}</div><label class="acctCheck"><input type="checkbox" id="acctKeep">仍把这一局记在「${esc(mine.title)}」</label>`;
}
async function accountAction(a,v,el){
 if(real)return toast('请先退出演示。');
 if(accountPending||accountLaunchBusy)return toast('正在处理上一次操作。');
 switch(a){
  case 'acct-open':case 'acct-back':return accountHub();
  case 'acct-hidden':accountHidden=!accountHidden;accountQuery='';return accountHub(true);
  case 'acct-new':return accountEdit(-1,Object.hasOwn(clientNames,v)?v:'');
  case 'acct-edit':return accountEdit(+v);
  case 'acct-use':return chooseProfile('switch',{slot:+v});
  case 'acct-use-id':{
   const input=$('#deskAlias'),a=accProfile();
   if(input&&a.kind==='name'){input.value=a.player;input.dispatchEvent(new Event('input'))}return;
  }
  case 'acct-alias':return chooseProfile('switch',{slot:+v},{after:'setup'});
  case 'acct-confirm':{
    const p=accountIntent;accountIntent=null;
    check(p&&$('#acctConfirm')&&p.source===users.active,'请重新选择档案。');
    return chooseProfile(p.cmd,p.data,{...p.flags,confirmed:true});
  }
  case 'acct-pin':case 'acct-hide':case 'acct-unhide':{
   if(el)el.disabled=true;
   try{
    await setAccountMeta(+v,a==='acct-pin'?{pin:!accMeta(+v).pin}:{hidden:a==='acct-hide',pin:false});
    if(!modal.open)return;
    if(a==='acct-pin'&&$('#acctList'))accFilter();
    else{accountHub();toast(a==='acct-hide'?'已收起，战绩和录像保留':'已恢复到档案列表')}
   }finally{if(el)el.disabled=false}
   return;
  }
  case 'acct-compare':return accCompare();
  case 'acct-range':return accCompare(+get('acctLeft'),+get('acctRight'),+v);
  case 'acct-client':{
   const field=$('#clientSlot');
   return field?.value==='pending'?accClient(v,undefined,field.planned):accClient(v,field?+field.value:undefined);
  }
  case 'acct-target':{const a=accProfile(+v);return accClient(a.client||'steam',a.slot)}
  case 'acct-launch':return accOpen(v);
  case 'acct-finish':{
   check(!watch.live&&!sessionState.armed,'请先停止联动或取消等待。');
   if(get('clientSlot')==='pending'){
    const p=$('#clientSlot').planned;
    return chooseProfile('register',p.data,{meta:{...p.meta,client:$('#clientHub').dataset.kind}});
   }
   const slot=+get('clientSlot');
   if(slot===users.active){shut();toast('将记入 '+accName(accProfile()));return}
   return chooseProfile('switch',{slot});
  }
  case 'acct-reset':return accReset();
  case 'acct-move':return accMoveDialog(v);
  case 'acct-review':return detailReview(v);
  case 'acct-scope':return accConfirmReset(v);
 }
}
document.addEventListener('keydown',e=>{
 if(e.repeat||e.isComposing||e.metaKey||real||busy||modal.open||accountPending||e.target.closest('input,textarea,select,[contenteditable]'))return;
 if(e.ctrlKey&&!e.altKey&&e.key.toLowerCase()==='j'){
  e.preventDefault();const prev=e.shiftKey?accPrevious():null;
  if(prev)chooseProfile('switch',{slot:prev.slot}).catch(e=>toast(e.message));else accountHub();return;
 }
 if(e.shiftKey)return;
 if(!e.ctrlKey&&e.altKey&&/^[1-4]$/.test(e.key)){
  const target=accOrder(true).filter(a=>a.pin)[+e.key-1];
  if(target){e.preventDefault();chooseProfile('switch',{slot:target.slot}).catch(e=>toast(e.message))}
 }
});



function canReassignResult(r){
 return !real&&!!r&&!/^(uid|gap|check)_/.test(r.id)&&!proof(r)&&accOrder().length>0;
}
function accMoveDialog(id){
 const r=db.rows.find(r=>r.id===id);
 check(canReassignResult(r),'仅可移动没有在线核对凭据的本机对局。');
 const list=accOrder(),src=accProfile();
 dialog('更正对局归属',`<form id="acctMove" class="acct" data-match="${esc(r.id)}" data-from="${users.active}" data-rev="${db.rev}">
 <div class="acctDetail">${accAvatar(src)}<div class="acctName"><b>${esc(src.title)}　·　${esc(r.map)}　·　${esc(r.legend)}</b><small>${fmt(r.at)}　${esc(r.mode)}　${r.rp==null?'':signed(r.rp)+' RP'}</small></div></div>
 <label>目标档案${accOptions(list,'acctDestination',-1)}</label>
 <div class="acctNote">会移动这一局及其笔记。录像、段位快照和个人设置留在原档案。若目标档案在相近时间已有对局，移动会暂停。</div>
 <label class="acctCheck"><input type="checkbox" required id="acctMoveCheck"><span id="acctMoveLabel">已核对账号与对局</span></label>
 <div class="acctEnd">${btn('acct-review','返回','','soft',r.id)}<button class="primary" id="acctMoveSubmit" type="submit" disabled>确认移动</button></div></form>`);
 const field=$('#acctDestination'),tick=$('#acctMoveCheck'),ok=$('#acctMoveSubmit');
 field.prepend(new Option('请选择目标档案','',true,true));field.value='';
 tick.disabled=true;
 field.onchange=()=>{
   tick.checked=false;tick.disabled=field.value==='';ok.disabled=true;
   $('#acctMoveLabel').textContent=field.value===''?'已核对账号与对局':'从「'+accName(src)+'」移到「'+accName(accProfile(+field.value))+'」';
 };
 tick.onchange=()=>ok.disabled=!tick.checked||field.value==='';
}
async function accMoveSubmit(form){
 const target=get('acctDestination'),id=form.dataset.match;
 check(!real&&!busy&&!accountPending&&!pendingQuery&&!syncing&&!feed.pending&&!feed.active&&!watch.live&&!sessionState.armed&&!sessionState.allowed&&!intakeState.busy,'请先停止记录、联动和同步，再移动对局。');
 check(target!==''&&+target!==users.active&&+form.dataset.from===users.active&&db.rev===+form.dataset.rev&&$('#acctMoveCheck').checked,'请先核对目标档案。');
 const dest=accProfile(+target),row=db.rows.find(r=>r.id===id);
 check(canReassignResult(row)&&!dest.hidden,'请重新选择对局和档案。');
 busy=true;
 try{
   const data=await api('accountMove',{slot:users.active,target:+target,rev:db.rev,match:id,confirm:true});
   db.rev=data.rev;db.rows=data.rows;db.cfg=validCfg(data.cfg);
   shut();render();
   dialog('已更正归属',`<div class="acct"><p>已移入「${esc(accName(dest))}」。当前仍在「${esc(accName(accProfile()))}」。</p><p class="hint">如需移回，请在目标档案中打开本局并选择「改归属」。</p><div class="acctEnd">${btn('close','保留当前档案','','soft')}${btn('acct-use','切换至目标档案','swap','primary',dest.slot)}</div></div>`);
 }finally{busy=false}
}

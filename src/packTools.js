function trackTools(){
 if(real)return `<span class="muted">演示模式 · 退出演示后可追踪游戏窗口和核对 EA 文件。</span>`;
 const active=tracked(),pending=trackPending().length;
 return `<div class="ptInfo"><i class="ptLight ${active?'active':''}">${icon('photo',20)}</i><div><b>礼包自动追踪</b><span id="ptMode">${active?watch.packOnly?'单独运行':'与战绩共用识别':trackLog().follow?'随战绩启动':'未开启'}</span>
 <small id="ptMessage" role="status"></small></div></div>
 <div class="ptButtons">${btn('pt-setup',active?'追踪设置':'开启追踪',active?'edit':'play',active?'soft sm':'ptStart sm')}
 ${btn('pt-log',pending?'待核对 '+pending:'开包记录','list',pending?'ptStart sm':'soft sm')}
 ${btn('pt-picture','识别截图','photo','soft sm','','选择大厅或开包截图，也可以按 Ctrl V')}
 ${btn('pt-ea','EA 数据','upload','soft sm')}</div>`;
}
function paintTrack(){
 const node=$('#ptTools');if(!node)return;
 refreshPanel(node,trackTools());
 const msg=$('#ptMessage');
 if(msg){
  const recent=trackLog().items[0],tracker=watch.tracker;
  const status=tracked()?tracker.status+(tracker.stock!==null?' · 库存 '+tracker.stock:''):recent?'最近 · '+trackKinds[recent.type]+'  '+trackStates[recent.state]:'识别库存和开包结果，存疑记录列入待核对';
  if(msg.textContent!==status)msg.textContent=status;
 }
}
function refreshTracker(){
 if(!$('#ptTools'))return;
 const d=packDrafts.get(db);
 if(d&&!d.dirty&&d.source!==JSON.stringify(db.cfg.packs))packsPage();
 else paintTrack();
}
function packSetup(){
 const live=watch.live,only=live&&watch.packOnly;
 dialog('礼包自动追踪',`<div class="ptSheet"><div class="ptLead">${icon('shield',21)}<div><b>${esc(profileLabel())}</b><p>${live?only?'当前仅追踪礼包，没有录制或记录战绩。':'直接使用现有识别结果，不另开窗口捕获。':'只捕获选中的 Apex 窗口，识别结果在本机处理。'}</p></div></div>
 ${live?'':`<label class="top">游戏窗口<div class="row"><select id="windows"><option value="">正在查找窗口…</option></select>${btn('pt-refresh','刷新','refresh','soft sm')}</div></label>`}
 <label class="ptToggle"><input id="ptFollow" type="checkbox" class="replayToggle" role="switch" ${trackLog().follow?'checked':''}>以后启动战绩识别或录像时，同时追踪礼包</label>
 <div class="ptSteps"><p><b>1</b>开包前先在普通包库存页停留约 3 秒。已有进度请先保存并核对库存。</p>
 <p><b>2</b>在开包结果页稍停，随后回到库存页。识别到对局后暂停计数，单独运行时约每 8 秒检查是否返回大厅。</p>
 <p><b>3</b>普通包扣减需有库存和结果两项证据。特殊活动包单独记录，碎片奖励不额外扣库存。可在「开包记录」中撤销最近一次入账。</p></div>
 <small>${db.cfg.packs?'不会追溯开启前的开包历史。':'首次追踪从当前库存起算，历史进度默认为「记不清」。'}单独追踪不会启动录像。切换档案或关闭游戏会停止捕获。</small></div>
 <div class="row bottom wrap">${tracked()?btn('pt-stop','停止追踪','close','warn'):btn('close','取消','','text')}<div class="grow"></div>${btn('pt-begin',tracked()?'保存设置':live?'加入当前识别':'开始追踪',tracked()?'':'play','primary')}</div>`);
 if(!live)windowsList();
}
function packLogDialog(){
 const log=trackLog(),pending=trackPending(),undo=log.undo;
 const rows=[...pending.slice().reverse(),...log.items.filter(x=>x.state!=='check')];
 const canUndo=undo&&JSON.stringify(undo.after)===JSON.stringify(db.cfg.packs);
 const row=e=>{
  const pair=e.from!=null&&e.to!=null?'库存 '+e.from+' → '+e.to:e.to!=null?'库存 '+e.to:'';
  const controls=e.state==='check'?btn('pt-ignore','忽略','','text sm',e.id)+btn('pt-review','核对','','soft sm',e.id):canUndo&&e.id===undo.id?btn('pt-undo','撤销','','soft sm',e.id):'';
  return `<div class="ptLine"><div class="ptStamp">${fmt(e.id)}</div><div><b>${trackKinds[e.type]} ${e.type==='shard'||e.type==='align'?'':'× '+e.n}</b> <span class="ptTag ${e.state}">${trackStates[e.state]}</span>
  <small>${pair?pair+' · ':''}${trackReasons[e.why]}</small></div><div class="row">${controls}</div></div>`;
 };
 dialog('开包记录',`<div class="ptSheet"><div class="between wrap"><b>${esc(profileLabel())}</b><span class="pill">${pending.length} 条待核对</span></div>
 <p>待核对的记录按时间先后排列，不会改动进度。最近一次入账可撤销，手动保存进度后以新数值为准。</p></div>
 <div class="ptList">${rows.map(row).join('')||'<p class="hint">这里会保留最近 120 条追踪和截图记录。开始前请先核对普通包库存。</p>'}</div>
 <div class="row bottom end">${btn('close','完成','','soft')}</div>`,true);
}
function checkTrackReady(){
 check(!packDrafts.get(db)?.dirty,'请先保存或撤销礼包页的修改，再处理记录。');
}
function reviewPack(e){
 const before=db.cfg.packs||unknownPacks();
 const types=Object.keys(trackKinds);
 dialog(e.why==='image'?'核对截图':'核对礼包记录',`<div class="ptSheet">
 <p>${trackReasons[e.why]}。当前已保存库存 <b>${before.stock}</b> 包。${e.to!=null?'画面识别库存 <b>'+e.to+'</b> 包。':''}</p>
 <div class="ptForm"><label>入账方式<select id="ptType">${types.map(t=>`<option value="${t}" ${e.type===t?'selected':''}>${({open:'普通包 · 扣库存',extra:'普通包 · 不扣库存',align:'只校准库存',special:'特殊活动包',shard:'碎片掉落 · 开始新一轮'})[t]}</option>`).join('')}</select></label>
 <label>数量<input id="ptCount" type="text" inputmode="numeric" value="${e.n}"></label></div>
 <div class="ptSteps" id="ptEffect"></div><small>仅在普通包随机开出碎片时开始新一轮。活动直送和兑换不重置。批量开包中途掉落时，请按实际顺序分开记账。</small>
 </div><div class="row bottom end">${btn('close','取消','','text')}${btn('pt-apply','确认入账','','primary')}</div>`);
 const type=$('#ptType'),num=$('#ptCount'),ok=$('[data-act="pt-apply"]'),target=db;
 const read=()=>{
  const n=type.value==='shard'?0:Number(num.value.trim());
  check(type.value==='shard'||(/^\d+$/.test(num.value.trim())&&integer(n,0,999999)),'请填写有效的整数。');
  return {...e,type:type.value,n,state:'ok'};
 };
 const preview=()=>{
  num.disabled=type.value==='shard';
  try{
   const event=read(),p=applyPackEvent(before,event),r=packTotals(p);
   $('#ptEffect').textContent='入账后库存 '+p.stock+' 包，累计已开 '+r.opened+' 包，本轮有效 '+(r.round??'未知')+'。'+(event.type==='align'&&!p.manual?'同时调整「赠送及其他」，保持累计已开不变。':'');
   ok.disabled=false;
  }catch(err){$('#ptEffect').textContent=err.message;ok.disabled=true}
 };
 type.onchange=()=>{num.value=type.value==='align'?e.to??before.stock:type.value==='shard'?0:Math.max(1,e.type==='align'?before.stock-e.n:e.n);preview()};
 num.oninput=preview;preview();
 ok.onclick=async()=>{
  try{
   if(busy)return;
   check(target===db&&!real,'档案已切换，请重新核对。');checkTrackReady();
   const log=trackLog();
   if(e.id)check(log.items.some(i=>i.id===e.id&&i.state==='check'),'这条记录已处理。');
   const item=read();item.id=item.id||Math.max(Date.now(),(log.items[0]?.id||0)+1);
   const after=applyPackEvent(before,item);
   await save({cfg:{...db.cfg,packs:after,packLog:changedPackLog(log,item,before,after)}},'礼包记录已保存');
   if(tracked())watch.tracker=newPackTracker();
   if(e.id)packLogDialog();
  }catch(err){toast(err.message)}
 };
}
function choosePackFile(imageMode){
 const pick=document.createElement('input');pick.type='file';
 pick.accept=imageMode?'image/png,image/jpeg,image/webp,image/bmp':'.html,.htm';
 pick.onchange=()=>{if(pick.files[0])readPackFile(pick.files[0],imageMode).catch(err=>toast(err.message))};pick.click();
}
// Extract only candidate quantities. Never render, attach, execute, persist or send the exported document.
function packPurchases(source){
 const rows=source.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style|noscript)\b[^<>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,' ')
  .replace(/[\r\n]+/g,' ').replace(/<\/?(?:tr|li|p|div|br|h[1-6])\b[^<>]*>/gi,'\n').replace(/<[^<>]{0,2048}>/g,' ')
  .replace(/&(?:nbsp|#160|#xA0);/gi,' ').replace(/&(?:times|#215);/gi,'×').replace(/[ \t\r]+/g,' ').split('\n');
 let count=0,total=0,skipped=0,duplicates=0;
 const seen=new Set(),sizes=new Map();
 for(const row of rows){
  if(row.length>1024||!/(?:apex|组合包|組合包)/i.test(row))continue;
  const s=trackText(row);
  if(!/APEX(?:英雄)?(?:PACKS?|组合包|組合包|礼包|禮包)/.test(s))continue;
  if(specialPack.test(s)||/REFUND|CANCEL|DECLINED|PENDING|REVERSE|FAILED|DISPUTE|CHARGEBACK|退款|待处理|已取消|失败|點數|金币|金幣|COINS?|BUNDLE|同捆|捆绑|通行证|BATTLEPASS|OPENED|已开|已開|余额|BALANCE/.test(s)){skipped++;continue}
  const matches=[...row.normalize('NFKC').matchAll(/(?:^|[^\d.,])(\d{1,4})\s*(?:[X×个個]\s*)?APEX\s*(?:英雄\s*)?(?:PACKS?\b|组合包|組合包|礼包|禮包)|APEX\s*(?:英雄\s*)?(?:PACKS?\b|组合包|組合包|礼包|禮包)\s*[X×]\s*(\d{1,4})(?![\d.,])/gi)];
  if(matches.length!==1){skipped++;continue}
  const n=Number(matches[0][1]||matches[0][2]);
  if(!integer(n,1,999)){skipped++;continue}
  if(seen.has(s)){duplicates++;continue}
  seen.add(s);count++;total+=n;sizes.set(n,(sizes.get(n)||0)+1);
 }
 return {count,total,skipped,duplicates,sizes:[...sizes]};
}
async function readPackFile(file,imageMode){
 const profile=db;
 check(!real&&tab===12,'请在真实档案的礼包页面操作。');
 check(file.size<=24*1024*1024,'文件超过 24 MB，请先截取需要的部分。');
 if(!imageMode){
  check(/\.html?$/i.test(file.name),'请选择 EA 下载的 HTML 文件。');
  const html=await file.text();
  if(profile!==db||tab!==12||real)return;
  const r=packPurchases(html);
  const disabled=packDraft().p.manual;
  dialog('EA 数据核对',`<div class="ptSheet"><div class="ptLead">${icon('pack',24)}<div><b>${r.count?'找到 '+r.count+' 条候选，共 '+r.total+' 包':'没有找到明确的普通包数量'}</b>
  <p>跳过 ${r.skipped} 条含义不明或不计数的内容，略过 ${r.duplicates} 条相同记录。</p></div></div>
  ${r.count?'<div class="ptSteps">'+r.sizes.slice(0,12).map(([n,c])=>n+' 包 × '+c+' 条').join('　')+(r.sizes.length>12?'　…':'')+'</div>':''}
  <p>EA 文件可能只有点券和订单。相同金额、重复订单或缺失的平台记录会影响结果。这里无法获取官方开包计数。</p>
  ${r.count?disabled?'<p>当前为「直接填写」。如需核对购买数量，请切换至「按等级估算」后再导入。</p>':`<label>确认购买的普通包总数（替换当前 ${esc(packDraft().p.bought||0)} 包）<input id="ptPurchases" type="text" inputmode="numeric" value="${r.total}"></label>`:''}
  <small>只填入草稿，核对后再保存。文件原文和账号资料不会写入档案。</small></div>
  <div class="row bottom end">${btn('close','关闭','','text')}${r.count&&!disabled?btn('pt-fill','填入购买数','','primary'):''}</div>`);
  return;
 }
 checkTrackReady();
 check(/^image\/(?:jpeg|png|webp|bmp)$/i.test(file.type),'请选择 PNG、JPG、WebP 或 BMP 截图。');
 const bitmap=await createImageBitmap(file),c=document.createElement('canvas');
 try{
  const scale=Math.min(2,2400/bitmap.width,1800/bitmap.height);
  c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=c.getContext('2d');ctx.filter='contrast(120%)';ctx.drawImage(bitmap,0,0,c.width,c.height);
 }finally{bitmap.close()}
 const lines=await api('ocr',{image:c.toDataURL('image/jpeg',.95).split(',')[1]});
 if(profile!==db||tab!==12||real)return;
 previewPackReading(inspectPackScreen({width:c.width,height:c.height,lines}));
}
function previewPackReading(f){
 check(!['store','match','other'].includes(f.scene)&&!f.ambiguous,'没有识别到明确的礼包信息。可裁剪出数量和礼包名称再试。');
 const from=db.cfg.packs?.stock??0,to=f.stock,delta=to==null?0:from-to;
 const type=f.scene==='shard'?'shard':f.kind==='special'?'special':f.scene==='result'&&delta>0?'open':to!=null?'align':'extra';
 check(f.scene!=='menu'||to!=null,'没有读到库存数字，请保留数字和礼包名称。');
 const n=type==='shard'?0:type==='align'?to:f.n||(delta>0?delta:1);
 reviewPack({id:0,type,n,from,to,why:'image',state:'check'});
}
async function trackAction(a,v){
 if(real||tab!==12)return;
 if(a==='pt-setup')return packSetup();
 if(a==='pt-refresh')return windowsList();
 if(a==='pt-log')return packLogDialog();
 if(a==='pt-picture')return choosePackFile(true);
 if(a==='pt-ea')return dialog('核对 EA 账号数据',`<div class="ptSheet"><p>在 EA 账户设置的「安全与隐私」里请求下载 EA 数据，选择解压后的 HTML 文件。</p><p>助手只提取写明普通 Apex 礼包数量的候选行，不能把点券充值或订单金额直接换算成开包数。请对照原始订单核对。</p><div class="ptLead">${icon('lock')}<b>本机处理，无需密码或验证码，原文件不会上传。</b></div></div><div class="row bottom end">${btn('close','取消','','text')}${btn('pt-html','选择 HTML','folder','primary')}</div>`);
 if(a==='pt-html')return choosePackFile(false);
 if(a==='pt-fill'){
  const val=get('ptPurchases').trim();
  check(/^\d+$/.test(val)&&integer(+val,0,999999),'请核对普通包购买数量。');
  const d=packDraft();d.p.bought=+val;d.dirty=true;shut();packsPage();return;
 }
 if(a==='pt-begin'||a==='pt-stop'){
  const only=watch.packOnly&&watch.live,live=watch.live;
  const follow=$('#ptFollow').checked;
  if(a==='pt-begin'&&!tracked())checkTrackReady();
  const key=live?watch.key:$('#windows')?.value;
  if(a==='pt-begin'&&!live)check(key,'请先打开 Apex 并刷新窗口列表。');
  if(follow!==trackLog().follow)await save({cfg:{...db.cfg,packLog:{...trackLog(),follow}}},'',true);
  if(a==='pt-stop'){
   if(only)await stopWatch();else watch.tracker=null;
  }else if(!live)await startWatch(key,chosenOptions(),null,true);
  else if(!watch.tracker)watch.tracker=newPackTracker();
  shut();paintTrack();updateBadge();return;
 }
 const log=trackLog(),e=log.items.find(x=>x.id===+v);
 if(!e||a==='pt-apply')return;
 if(a==='pt-ignore'&&e.state==='check'){
  await save({cfg:{...db.cfg,packLog:changedPackLog(log,{...e,state:'no'})}},'');packLogDialog();return;
 }
 checkTrackReady();
 if(a==='pt-review'&&e.state==='check')return reviewPack(e);
 if(a==='pt-undo'&&log.undo?.id===e.id&&JSON.stringify(log.undo.after)===JSON.stringify(db.cfg.packs)){
  const packLog=changedPackLog(log,{...e,state:'undo'});delete packLog.undo;
  await save({cfg:{...db.cfg,packs:log.undo.before,packLog}},'已撤销最近一次入账');packLogDialog();
 }
}

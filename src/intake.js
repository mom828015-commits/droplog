// User-supplied images only. The JS queue is short-lived, byte-bounded, and
// intentionally separate from saved matches and from the video capture pipeline.
const intakeState={enabled:false,pending:0,skipped:0,folder:'',epoch:0,id:0,items:[],busy:false,scheduled:0,processing:0,bytes:0};
const inboxTypes={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',bmp:'image/bmp'};
function resetIntake(){
 clearIntake(true);
 Object.assign(intakeState,{enabled:false,pending:0,skipped:0,folder:''});
}
function pauseIntake(){
 intakeState.epoch++;stopVision();
 if(modal.open&&(modal.querySelector('#deskInbox,#deskPick,#consentInbox')||modal.dataset.intake==='yes')){
  shut();delete modal.dataset.intake;
 }
 $('#dropSheet').hidden=true;
 for(const item of intakeState.items)if(item.type==='reading')item.type='waiting';
 updateIntakeBadge();
}
function clearIntake(silent=false){
 const b=intakeState;stopVision();
 b.epoch++;b.items=[];b.bytes=0;clearTimeout(b.scheduled);b.scheduled=0;
 if(!silent){updateIntakeBadge();if($('#deskInbox'))drawIntake();toast('已清空临时结果，原图保留')}
}
function openImages(){
 if(real)return toast('请先退出演示再导入自己的截图。');
 if(allowReview())$('#smartFile').click();
}
function updateIntakeBadge(){
 const b=intakeState,p=$('#queueNumber'),n=b.items.length+b.pending;
 if(p){p.hidden=!n;p.textContent=String(n)}
 const caption=$('.deskPhoto small');
 if(caption)caption.textContent=gamePresent?'退出游戏后可自动复盘':b.busy?'正在本机识别…':b.items.length?'已处理 '+b.items.length+' 张 · 再选图片':'拖入图片或按 Ctrl + V';
 const progress=$('#deskProgress');
 if(progress){
  const done=b.items.filter(i=>!['waiting','reading'].includes(i.type)).length;
  progress.hidden=!b.busy;
  progress.textContent=`正在识别 ${Math.min(done+1,b.items.length)} / ${b.items.length}`;
 }
 if($('#deskInbox'))drawIntake();
}
function applyInboxStatus(state){
 if(!state)return;
 const {enabled,pending,skipped,folder}=state;
 Object.assign(intakeState,{enabled,pending,skipped,folder});
 updateIntakeBadge();
}
function intakePanel(){
 if(real)return toast('退出演示即可导入自己的截图。');
 if(!allowReview())return;
 dialog('截图收件箱',`<section id="deskInbox"></section>`,true);
 drawIntake();
}
function drawIntake(){
 const root=$('#deskInbox');if(!root||!modal.open)return;
 const b=intakeState,top=modal.scrollTop,found=b.items.filter(x=>x.type==='map'&&x.scan.choices.length);
 const message=deskAssetFree?'公开版支持结算和礼包截图。地图识别需要完整资料。':'大地图自动找白圈，结算自动填数字，开包截图自动核对库存。';
 root.innerHTML=`<button type="button" class="imageTarget" data-act="desk-open">
 ${icon('photo',29)}<strong>拖入截图，或点击选择</strong><span>${message}</span>
 <small>可一次选多张　·　也可按 Ctrl + V 粘贴</small></button>
 <div class="inboxControl"><div><b>${b.enabled?'正在接收新截图':'自动接收新截图'}</b><small>${b.enabled?esc(b.folder)+'　·　仅本次，游戏退出后开始处理':'选一个专用文件夹。只接收新图片，不扫描旧文件。'}</small></div>${btn(b.enabled?'desk-unwatch':'desk-inbox',b.enabled?'停止接收':'选择文件夹','folder','soft sm')}</div>
 ${b.pending||b.skipped?`<small>等待导入 ${b.pending} 张${b.skipped?' · '+b.skipped+' 张无法读取或队列已满，请手动选择':''}</small>`:''}
 <div class="between wrap"><h3>本次识别　${b.items.length}</h3>
 <div class="row">${(found.length>1||found[0]?.scan?.multiple)?btn('desk-past','连圈回看','route','soft sm'):''}${b.items.length?btn('desk-clear','清空临时结果','','text sm'):''}</div></div>
 <div class="inboxResults">${b.items.slice().reverse().map(it=>`<button class="inboxRow" data-act="desk-smart" data-v="${it.id}" ${['waiting','reading','error'].includes(it.type)?'disabled':''}>
 ${icon(({waiting:'clock',reading:'refresh',map:'map',packs:'pack',record:'list',unknown:'find',error:'close'})[it.type],19)}
 <span><b>${esc(it.type==='waiting'?'等待识别':it.type==='reading'?'正在识别…':it.savedId&&db.rows.some(r=>r.id===it.savedId)?'已保存 · 查看对局':it.title)}</b><small>${esc(it.file.name||'粘贴的截图')}${it.note?'　·　'+esc(it.note):''}</small></span>${icon('next',16)}</button>`).join('')||'<p class="hint">识别结果会留在这里，关闭软件或切换档案后清空。</p>'}</div>
 <div class="between wrap"><small class="muted">只在本机分析。战绩和礼包需你确认才写入。</small>${btn('close','完成','','soft sm')}</div>`;
 modal.scrollTop=top;
}
function chooseInbox(){
 if(real||!allowReview())return;
 dialog('自动接收截图',`<div id="consentInbox" class="stack"><p>请选择一个只存放 Apex 截图的本地文件夹。此后新增的图片会自动进入收件箱，旧图片和子文件夹不会读取。</p><p class="hint">只在本次运行中接收。游戏期间仅暂存文件名，退出后在本机逐张识别。最多等待 20 张，单张不超过 14 MB，不上传、不删除原图。</p><div class="row end">${btn('desk-intake','取消','','text')}<button id="allowInbox" class="primary">选择文件夹并开启</button></div></div>`);
 $('#allowInbox').onclick=async e=>{
  const account=users.active,button=e.currentTarget;button.disabled=true;
  try{
   const status=await api('inboxChoose',{slot:account});
   if(account!==users.active||real)return;
   applyInboxStatus(status);
   if(button.isConnected)intakePanel();
   scheduleIntake();
  }catch(err){button.disabled=false;toast(err.message)}
 };
}
async function stopInbox(){
 applyInboxStatus(await api('inboxStop'));toast('已停止接收新截图');
}
function scheduleIntake(){
 const b=intakeState;clearTimeout(b.scheduled);b.scheduled=0;
 if(gamePresent!==false||real||inGame||b.busy||!b.pending&&!b.items.some(i=>i.type==='waiting'))return;
 b.scheduled=setTimeout(()=>{processIntake().catch(err=>toast(err.message))},230);
}
function imageType(file){return inboxTypes[String(file.name||'').split('.').pop().toLowerCase()]||file.type}
async function fingerprint(file){
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(crypto.subtle){
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return [...new Uint8Array(hash)].map(c=>c.toString(16).padStart(2,'0')).join('');
 }
 let a=0x811c9dc5,b=2166136261;
 for(const x of bytes){a=Math.imul(a^x,16777619);b=Math.imul(b+x,2246822519)}
 return bytes.length+':'+a+':'+b;
}
function queueImage(input,source,auto){
 const b=intakeState;
 const type=imageType(input);
 if(!Object.values(inboxTypes).includes(type)||!input.size||input.size>=32*1024*1024)return null;
 const file=input.type===type?input:new File([input],input.name||'地图截图',{type,lastModified:input.lastModified});
 while(b.items.length>=20||b.bytes+file.size>64*1024*1024){
  const idx=b.items.findIndex(i=>!['waiting','reading'].includes(i.type));
  if(idx<0)return null;
  b.bytes-=b.items.splice(idx,1)[0].file.size;
 }
 const item={id:++b.id,type:'waiting',source,file,auto};b.bytes+=file.size;b.items.push(item);
 return item;
}
async function receiveImages(files,source='manual'){
 if(real)return toast('退出演示后再使用截图识别。');
 if(!allowReview())return;
 const list=[...files],single=list.length===1;
 const accepted=list.slice(0,20).map(file=>queueImage(file,source,single)).filter(Boolean);
 if(!accepted.length)return toast('请选择小于 32 MB 的 PNG、JPG、WebP 或 BMP 图片。');
 if(!single)intakePanel();else if($('#deskPick'))shut();
 if(accepted.length<list.length)toast('已接收 '+accepted.length+' 张。单批最多 20 张、合计 64 MB。');
 await processIntake();
}
// A local, per-image choice only. Never infer a player from a look-alike
// nickname, nor use a previous screenshot's selection in the next match.
function scoreColumnOptions(frame){
 const options=chosenOptions(),columns=[];
 for(const [position,label] of [['left','左栏'],['middle','中栏'],['right','右栏']]){
  const d=evaluateFrame(frame,{...options,position});
  if(d?.type!=='game'||scoreChecks(d).length)continue;
  columns.push({label,stats:{kills:d.kills,assists:d.assists,deaths:d.deaths,damage:d.damage}});
 }
 return columns.length>1?columns:undefined;
}
function classifyText(frame){
 const guess=inspectPackScreen(frame),d=evaluateFrame(frame,chosenOptions()),z=parseLines(frame.lines);
 const text=frame.lines.map(l=>ocrClean(l.text)).join('\n');
 const challenges=statChallenge.test(text)&&!/(?:小队排名|小隊排名|SQUADPLACED|比赛总结|MATCHSUMMARY|结算详情)/.test(text);
 if(challenges)return {type:'unknown',title:'非对局统计',note:'可能是任务或生涯数据，请人工确认',blocked:true};
 const hasScore=Object.keys(z.data).length>=2&&(z.data.place!=null||z.data.damage!=null||z.data.rp!=null||/(?:比赛总结|MATCHSUMMARY|SQUADPLACED|击杀\/助攻|KILLS\/ASSISTS)/.test(text));
 if(d?.type==='game'||d?.type==='rp'||d?.type==='uncertain'||z.multi||hasScore){
  const m=d?.type==='game'?d:z.data;
  // Keep only parsed fields, never a transcript of the whole screenshot.
  const parsed={...z.data};
  if(d?.type==='game'&&d.identified)for(const k of Object.keys(ocrLabels))if(d[k]!=null)parsed[k]=d[k];
  if(d?.type==='rp'&&d.rp!=null)parsed.rp=d.rp;
  if(d?.type==='uncertain')for(const k of ['damage','kills','deaths','assists'])delete parsed[k];
  const detail=[m.place?'第 '+m.place+' 名':'',m.kills!=null?m.kills+' 击杀':'',m.damage!=null?m.damage+' 伤害':'',m.rp!=null?signed(m.rp)+' RP':''].filter(Boolean).join(' · ');
  const multi=!!((z.multi&&!d?.identified)||d?.type==='uncertain');
  return {type:'record',title:'对局结算',note:z.multi?'多人结算，请核对自己的一栏':detail||'需要核对数据',fields:d,reading:{data:parsed,needsNet:z.needsNet,multi,columns:multi?scoreColumnOptions(frame):undefined,conflicts:z.conflicts.filter(k=>parsed[k]==null)}};
 }
 if(!['lobby','other','match','store'].includes(guess.scene)&&!guess.ambiguous&&(guess.stock!=null||['result','shard'].includes(guess.scene))){
  return {type:'packs',title:'礼包截图',note:guess.stock!=null?'当前库存 '+guess.stock+' 包':'点击核对开包结果',pack:guess};
 }
 return {type:'unknown',title:'未能判断图片类型',note:'点此手动选择用途'};
}
async function identifyImage(file,active){
 const img=await createImageBitmap(file);
 try{
  check(Math.min(img.width,img.height)>=140&&img.width*img.height<=40000000,'尺寸不合适，请截取清晰画面。');
  if(!active())return null;
  const mapCard=({scan,loc})=>{
   const last=scan.choices.at(-1);
   return {type:'map',title:maps[scan.map]+(last?' · 第 '+(last.step+1)+' 圈':' · 大地图'),
     note:last?(scan.multiple?'识别到 '+scan.choices.length+' 个白圈':'已定位白圈'):'未找到白圈，点此手动标记',loc,scan};
  };
  const tryMap=!deskAssetFree&&Math.min(img.width,img.height)>=350;
  const hit=tryMap?await locateAndRead(img,active,1):null;
  if(!active())return null;
  if(hit?.scan)return mapCard(hit);
  let result,failure;
  try{result=await readScorePhoto(img,active)}catch(e){failure=e}
  if(!active())return null;
  if(hit?.defer&&(!result||result.classification.type==='unknown')){
   const alternate=await locateAndRead(img,active,2);
   if(!active())return null;
   if(alternate?.scan)return mapCard(alternate);
  }
  if(failure)throw failure;
  return result?.classification||null;
 }finally{img.close()}
}
async function processIntake(){
 const b=intakeState;
 if(b.busy||real||gamePresent!==false||inGame)return;
 b.busy=true;b.processing++;
 const epoch=b.epoch,profile=db,active=()=>epoch===b.epoch&&gamePresent===false&&!real&&db===profile;
 try{
  await refreshGamePresence();
  while(active()){
   let item=b.items.find(i=>i.type==='waiting');
   if(!item&&b.pending&&b.enabled){
    const result=await api('inboxNext',{slot:users.active});
    if(!active())return;
    if(!result){applyInboxStatus(await api('inboxState'));break}
    applyInboxStatus(result.status);
    if(!result.raw)continue;
    const content=Uint8Array.fromBase64?Uint8Array.fromBase64(result.raw):Uint8Array.from(atob(result.raw),x=>x.charCodeAt(0));
    item=queueImage(new File([content],result.name,{type:imageType({name:result.name}),lastModified:result.modified||Date.now()}),'folder',false);
    if(!item)continue;
   }
   if(!item)break;
   item.type='reading';updateIntakeBadge();
   const start=performance.now();
   try{
    const hash=await fingerprint(item.file);
    if(!active())return;
    const duplicate=b.items.find(x=>x.hash===hash&&x!==item&&x.type!=='error');
    if(duplicate){
     b.items.splice(b.items.indexOf(item),1);b.bytes-=item.file.size;
     if(item.auto){toast('已识别过这张图，打开上次结果');await intakeResult(duplicate.id)}
     continue;
    }
    item.hash=hash;
    const result=await identifyImage(item.file,active);
    if(!active()||!result)return;
    Object.assign(item,result,{ms:Math.round(performance.now()-start)});
    updateIntakeBadge();
    if(item.auto&&(!modal.open||$('#deskInbox')))await intakeResult(item.id);
   }catch(err){
    if(!active())return;
    item.type='error';item.title='识别未完成';item.note=err.message;
    if(item.auto)toast(err.message);
   }
   await new Promise(done=>setTimeout(done,20));
  }
  if(active()&&b.items.some(i=>i.source==='folder')&&!modal.open&&b.items.length)toast('截图已处理，可在「截图收件箱」查看。');
 }catch(err){if(active()){b.pending=0;toast(err.message)}}
 finally{
  b.busy=false;updateIntakeBadge();scheduleIntake();
 }
}
async function intakeResult(id,forceNew=false){
 const [key,round]=String(id).split('|');
 const b=intakeState,it=b.items.find(x=>x.id===+key);if(!it||real)return;
 await refreshGamePresence();
 if(!allowReview()||!b.items.includes(it))return;
 const start=b.epoch;
 if(it.type==='map'){
  const image=await createImageBitmap(it.file);
  let photo;
  try{photo=await mapPhoto(image,it.loc)}finally{image.close()}
  if(start!==b.epoch||gamePresent!==false){photo.close();return}
  navSequence=null;go(9);
  // A later circle, when present, is the last known state on this screenshot.
  showReadout(it.scan,photo,true,round==null?null:+round);
  return;
 }
 if(it.type==='record'){
  if(!forceNew){
   if(it.savedId&&db.rows.some(r=>r.id===it.savedId))return detailReview(it.savedId);
   const near=likelyMatch(it.reading.data,it.file.lastModified,db.rows);
   if(near){
    dialog('可能已经记录过这局',`<div id="deskPick"><p class="hint">截图时间和多项数据与下面这局接近。点开可以核对已有记录，也可以把这张截图另存一局。</p>
    ${reviewRow(near)}
    <div class="between wrap">${btn('desk-separate','另存一局','plus','text sm',it.id)}${btn('desk-digest','核对已有记录','check','primary',near.id)}</div></div>`,true);
    return;
   }
  }
  shut();await loadImage(it.file,it);
  return;
 }
 if(it.type==='packs'){go(12);return previewPackReading(it.pack)}
 dialog('这是什么截图？',`<div id="deskPick"><p class="hint">没有把握时不写入记录。选一种用途继续，或换一张更完整的截图。</p>
 ${deskCard('desk-manual','map','地图和白圈','手动框选完整地图','map')}
 ${deskCard('desk-manual','list','对局结算','框选自己的数据栏','record')}
 ${deskCard('desk-manual','pack','开包和库存','核对礼包数量','packs')}</div>`);
 for(const button of $$('#deskPick button'))button.onclick=async()=>{
  if(!allowReview())return;
  try{
   const type=button.dataset.v;shut();
   if(type==='map'){go(9);await loadRingImage(it.file,true)}
   if(type==='record')await loadImage(it.file);
   if(type==='packs'){go(12);await readPackFile(it.file,true)}
  }catch(e){toast(e.message)}
 };
}
window.chrome.webview.addEventListener('message',({data:e})=>{
 if(e.evt!=='inboxChanged')return;
 applyInboxStatus(e.status);
 if(e.error)toast(e.error);scheduleIntake();
});
document.addEventListener('paste',e=>{
 if(!modal.open||!$('#deskInbox'))return;
 const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'));
 if(files.length){e.preventDefault();receiveImages(files)}
});
$('#smartFile').onchange=e=>{const files=[...e.target.files];e.target.value='';if(files.length)receiveImages(files)};
let dragDepth=0;
const acceptsImages=()=>!real&&gamePresent===false&&(!modal.open||!!$('#deskInbox'));
document.addEventListener('dragenter',e=>{
 e.preventDefault();if(!e.dataTransfer.types.includes('Files')||!acceptsImages())return;
 dragDepth++;const sheet=$('#dropSheet');sheet.hidden=false;sheet.innerHTML='<b>松开即可识别截图</b><span>图片只在本机处理</span>';
});
document.addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('#dropSheet').hidden=true}});
document.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect=acceptsImages()?'copy':'none'});
document.addEventListener('drop',e=>{
 e.preventDefault();dragDepth=0;$('#dropSheet').hidden=true;
 if(!acceptsImages()){if(gamePresent!==false)allowReview();return}
 const list=[...e.dataTransfer.files];if(list.length)receiveImages(list);
});


function likelyMatch(data,at,rows){
 if(!Number.isFinite(at))return null;
 const keys=['place','kills','assists','damage','rp'];
 const hits=rows.filter(row=>{
  if(Math.abs(row.at-at)>3*60000)return false;
  const both=keys.filter(k=>data[k]!=null&&row[k]!=null);
  if(!both.every(k=>data[k]===row[k]))return false;
  return both.length>=2&&((both.includes('damage')&&data.damage>0)||both.includes('rp')&&data.rp!==0||both.length>=4&&data.kills>0);
 });
 return hits.length===1?hits[0]:null;
}

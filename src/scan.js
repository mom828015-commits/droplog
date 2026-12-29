let sourceImage=null;
function clearAuto(keepTotals){
 $('#scoreChoices')?.remove();$('#scoreTeam')?.remove();
 for(const key of Object.keys(ocrLabels)){
  if(keepTotals&&(key==='place'||key==='rp'))continue;
  const field=$('#'+key);
  if(field.parentNode.classList.contains('filled')){field.value='';field.parentNode.classList.remove('filled')}
 }
}
async function loadImage(file,seed=null){
 check(file.size<32*1024*1024,'截图超过 32 MB，请先裁剪。');
 if(!modal.open||!$('#recordForm'))record('',true);
 const request=++scanId;
 const img=await createImageBitmap(file);
 if(request!==scanId||!modal.open||!$('#recordForm')){img.close();return}
 if(sourceImage)sourceImage.close();
 sourceImage=img;
 delete $('#recordForm').dataset.manual;
 if($('#memoNotice')){
  $('#memoNotice').textContent='截图和识别结果不会暂存，请核对后保存对局。';
  $('#recordForm .bottom [data-act="close"]').textContent='关闭';
  $('#recordForm [data-act="memo-toss"]')?.remove();
 }
 modal.classList.add('wide');
 const factor=Math.min(1,1500/img.width,1160/img.height);
 $('#preview').innerHTML=`<canvas width="${Math.max(1,Math.round(img.width*factor))}" height="${Math.max(1,Math.round(img.height*factor))}"></canvas>`;
 const canvas=$('#preview canvas'),c=canvas.getContext('2d');
 const paint=()=>c.drawImage(img,0,0,canvas.width,canvas.height);
 const point=e=>{let b=canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-b.x)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.y)/b.height))]};
 let p=null;
 const area=q=>[Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1])];
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);p=point(e)};
 canvas.onpointermove=e=>{
  if(!p)return;
  const [x,y,w,h]=area(point(e)).map((n,j)=>n*(j%2?canvas.height:canvas.width));
  paint();c.fillStyle='#0b0f18a6';c.fillRect(0,0,canvas.width,canvas.height);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();paint();c.restore();c.strokeStyle='#67ffd5';c.lineWidth=4;c.strokeRect(x,y,w,h);
 };
 canvas.onpointerup=e=>{
  if(!p)return;
  const a=area(point(e));p=null;
  if(a[2]*img.width>=20&&a[3]*img.height>=20)recognize(a);
  else {paint();recognize()}
 };
 canvas.onpointercancel=()=>{p=null;paint()};
 paint();modal.scrollTop=0;
 if(!seed)return recognize();
 const form=$('#recordForm');
 form.dataset.receipt=seed.id;
 const time=seed.file.lastModified,fromFile=Number.isFinite(time)&&time>=1548979200000&&time<=Date.now();
 if(fromFile)$('#at').value=datetime(time);
 const options=chosenOptions(),d=seed.fields;
 if(seed.reading.data.rp!=null)$('#playMode').value=modes[0];
 else if(modes.includes(d?.mode)&&!d.modeConflict)$('#playMode').value=d.mode;
 else if(modes.includes(options.mode))$('#playMode').value=options.mode;
 changeMode();
 if(d?.map&&modeMaps(modes.indexOf(get('playMode'))).includes(d.map))$('#playMap').value=d.map;
 if(d?.legend&&names.includes(d.legend))$('#legend').value=d.legend;
 fillRecognition(seed.reading,$('#readStatus'),true);
 if(fromFile)$('#recordHint').textContent='时间取自图片修改时间，请确认地图、传奇和对局时间。';
 if(intakeState.items.length>1)$('#readStatus').insertAdjacentHTML('afterend',btn('desk-intake','回到收件箱','tray','text sm'));
}
async function recognize(area=[0,0,1,1]){
 const img=sourceImage;if(!img)return;
 const turn=++scanId,status=$('#readStatus'),out=$('#readout');
 clearAuto(wasCropped(area));
 status.textContent='正在调用 Windows 本地文字识别…';out.hidden=true;
 const [x,y,w,h]=area.map((n,i)=>Math.round(n*(i%2?img.height:img.width)));
 try{
  const active=()=>turn===scanId&&modal.open&&status.isConnected;
  const answer=await readScorePhoto(img,active,{x,y,w,h});
  if(!active()||!answer)return;
  out.textContent=answer.lines.map(l=>l.text).join('\n')||'未读取到文字';out.hidden=false;
  const labels=answer.classification?.fields;
  if(!wasCropped(area)&&labels?.type==='game'&&document.querySelector('#playMode')){
   const target=answer.reading.data.rp!=null?modes[0]:!labels.modeConflict&&labels.mode;
   if(modes.includes(target)&&get('playMode')!==target){$('#playMode').value=target;changeMode()}
   if(names.includes(labels.legend)&&!labels.legendConflict)$('#legend').value=labels.legend;
   if(modeMaps(modes.indexOf(get('playMode'))).includes(labels.map))$('#playMap').value=labels.map;
  }
  fillRecognition(answer.reading,status);
 }catch(err){if(turn===scanId)status.textContent='识别失败，可手填。'+err.message}
}
function scoreChoices(values,status){
 $('#scoreChoices')?.remove();
 if(!values)return;
 const panel=document.createElement('div');
 panel.id='scoreChoices';
 for(const [key,list] of Object.entries(values)){
  if(!Object.hasOwn(ocrLabels,key)||!Array.isArray(list)||list.length!==2||!list.every(Number.isInteger))continue;
  const input=$('#'+key);
  if(!input||input.disabled||input.value!=='')continue;
  const line=document.createElement('div');
  line.className='row wrap';line.textContent=ocrLabels[key]+' · 请选择识别结果';
  for(const n of list){
   const b=document.createElement('button');
   b.className='soft sm';b.type='button';b.textContent=key==='rp'?signed(n):String(n);
   b.onclick=()=>{
    if(!line.isConnected||!input.isConnected||input.disabled)return;
    if(input.value!==''){input.focus();return}
    input.value=String(n);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();
    line.remove();if(!panel.children.length)panel.remove();
    status.textContent='已按所选数据栏填写'+ocrLabels[key]+'，请核对其他项目后保存。';
   };
   line.appendChild(b);
  }
  panel.appendChild(line);
 }
 if(panel.children.length)status.after(panel);
}
function scoreTeam(columns,status){
 $('#scoreTeam')?.remove();
 if(!columns||columns.length<2)return;
 const panel=document.createElement('div');
 panel.id='scoreTeam';panel.className='row wrap';
 for(const column of columns){
  const b=document.createElement('button'),d=column.stats;
  b.type='button';b.className='soft sm';
  b.textContent=column.label+' · '+d.kills+' 杀 / '+d.damage+' 伤';
  b.onclick=()=>{
   if(!panel.isConnected)return;
   const keys=['kills','assists','deaths','damage'];
   for(const key of keys){
    const input=$('#'+key);
    if(!input||input.disabled||input.value!==''||!Number.isInteger(d[key]))continue;
    input.value=String(d[key]);
    input.dispatchEvent(new Event('input',{bubbles:true}));
   }
   status.textContent='已选择'+column.label+'。请核对本局数字，下局会重新判断本人栏位。';panel.remove();
  };
  panel.appendChild(b);
 }
 status.after(panel);
}
function fillRecognition({data,multi,rechecked,conflicts,choices,columns},status,cached=false){
 let n=0;
 for(const [k,v] of Object.entries(data)){
  if(!Object.hasOwn(ocrLabels,k))continue;
  const el=$('#'+k);
  if(!el.disabled&&el.value===''){el.value=v;el.parentNode.classList.add('filled');n++}
 }
 status.textContent=n?'已识别 '+n+' 项（绿色边框），请逐项核对后保存。手填值不会被覆盖。':'暂无可自动填写的项目。请框选本人战绩栏或手动录入。';
 if(multi){
  status.textContent=columns?.length>=2?'请选择本人战绩栏，或在原图上框选本人数据。':'检测到多组战绩。请框选本人数据栏，确认前将保留击杀、助攻和伤害的原值。';
  scoreTeam(columns,status);
 }
 else if(cached)status.textContent+=' 可拖框重识别。';
 if(!multi)scoreChoices(choices,status);
 if(!multi&&rechecked)status.textContent+=conflicts?.length?' 两次识别不一致的项目已留空。':' 已自动增强复核。';
}
function wasCropped(area){return area[2]<1||area[3]<1}
document.addEventListener('paste',e=>{
 if(modal.open&&!$('#recordForm'))return;
 const file=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));
 if(file){e.preventDefault();if(!modal.open&&tab===0&&!real){receiveImages([file]);return}if(tab===13&&!modal.open)dropImport(file);else if(tab===9&&!modal.open)loadRingImage(file,true);else if(tab===12&&!modal.open)readPackFile(file,true).catch(err=>toast(err.message));else loadImage(file)}
});
$('#imageFile').onchange=e=>{const f=e.target.files[0];if(f)loadImage(f);e.target.value=''};
$('#jsonFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f||real)return;
 check(f.size<20*1024*1024,'备份文件超过 20 MB。');
 try{importFile(await f.text())}catch(err){toast(err instanceof SyntaxError?'JSON 文件无法解析。':err.message)}
};


// Return only local text boxes to the parser. The encoded frame and canvas are
// short lived. The inbox never stores a raw transcript or a second bitmap.
async function scoreReadPass(img,active,pass,rect){
 const {x,y,w,h}=rect||{x:0,y:0,w:img.width,h:img.height};
 const c=document.createElement('canvas');
 const scale=Math.min(rect?.zoom||(rect?2.5:(pass?2:1.55)),(pass?2600:2080)/w,(pass?1800:1340)/h);
 c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 const ctx=c.getContext('2d',{alpha:false});
 ctx.filter=pass?'none':'contrast(125%)';
 ctx.drawImage(img,x,y,w,h,0,0,c.width,c.height);
 if(pass){
  const pix=ctx.getImageData(0,0,c.width,c.height),d=pix.data,hist=new Uint32Array(256);
  let seen=0;
  for(let i=0;i<d.length;i+=32){hist[(d[i]+d[i+1]*2+d[i+2])>>2]++;seen++}
  let hi=255,left=Math.max(15,seen*.002);
  for(;hi>0&&left>hist[hi];hi--)left-=hist[hi];
  const edge=Math.max(75,Math.min(202,Math.floor(hi*.72)));
  for(let i=0;i<d.length;i+=4){
   const v=(d[i]+2*d[i+1]+d[i+2])>>2;
   d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,(edge-v)*7+128));
  }
  ctx.putImageData(pix,0,0);
 }
 try{
  const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',pass ? .98 : .95));
  if(!blob||!active())return null;
  const image=await new Promise((ok,fail)=>{
   const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);
   reader.onerror=()=>fail(new Error('无法转换图片'));reader.readAsDataURL(blob);
  });
  if(!active())return null;
  const lines=await api('ocr',{image});
  if(!active())return null;
  const classification=classifyText({width:c.width,height:c.height,lines});
  const reading=classification.blocked?{data:{},multi:false}:classification.reading||parseLines(lines);
  return {lines,classification,scale:c.width/w,reading};
 }finally{c.width=c.height=1}
}
function retryReason(pass){
 if(!pass)return 0;
 const {lines,reading,classification}=pass;
 const t=lines.map(l=>ocrClean(l.text)).join('\n');
 if(classification.blocked||classification.type==='packs'||reading.data.rp!=null&&lines.some(l=>Number.isInteger(l.card)))return 0;
 if(reading.multi){
  const opts=chosenOptions();
  return opts.position==='auto'&&compactText(opts.nickname).length>=2?1:0;
 }
 if(scoreChecks(reading.data).length||lines.some(l=>l.clipped))return 1;
 const d=reading.data;
 // A sparse read can have clear labels but no player stats, or just a
 // few stray digits on a busy background. Give it one contrast pass.
 if(classification.type==='record'&&d.damage!=null&&d.kills==null&&d.assists==null&&!reading.conflicts?.includes('kills'))return 1;
 if(classification.type==='record'&&d.kills!=null&&d.damage!=null&&d.assists==null&&d.deaths!=null&&d.place!=null&&!reading.conflicts?.includes('assists'))return 1;
 if(!t||t.length<9||classification.type==='unknown'&&lines.length<=4&&(t.match(/\p{L}/gu)||[]).length<3)return 2;
 if(classification.type==='unknown'&&/(?:组合包|組合包|PACKS?|击倒|擊倒|助攻|ASSISTS|RP[+\-]|排名|死亡|#\d)/.test(t))return 2;
 if(reading.data.place==null&&reading.data.kills!=null&&reading.data.damage!=null&&reading.data.deaths!=null)return 1;
 if(reading.data.deaths!=null&&reading.data.damage==null&&reading.data.kills==null)return 1;
 if(reading.needsNet)return 1;
 if(reading.data.rp==null&&!reading.conflicts?.includes('rp')&&/(?:^|\n)[+\-一·]\d{1,4}(?:$|\n)/.test(t))return 1;
 if(reading.data.damage==null&&!reading.conflicts?.includes('damage')&&reading.data.kills!=null&&reading.data.assists!=null&&/造成|DEALT|小队排名|小隊排名|SQUADPLAC/.test(t))return 1;
 if(reading.data.rp==null&&!reading.conflicts?.includes('rp')&&/RP\n[+\-一·]\d{1,4}(?:$|\n)/.test(t))return 1;
 if(reading.data.kills==null&&!reading.conflicts?.includes('kills')&&reading.data.assists!=null&&reading.data.damage!=null&&/MATCHSUMMARY|SQUADPLAC|比赛总结|小队排名|小隊排名/.test(t))return 1;
 if(!/结算|比赛总结|小队排名|小隊排名|造成伤害|造成傷害|擊殺|击杀|SQUAD|KILLS|DAMAGE|MATCHSUMMARY/.test(t))return 0;
 const supports={damage:/伤害|傷害|DAMAGE/,assists:/助攻|ASSISTS/,kills:/击杀|擊殺|KILLS/,place:/小队排名|小隊排名|SQUADPLAC/,rp:/总计RP|NETRP|TOTALRP|净RP|本局RP|RPCHANGE/,deaths:/死亡|DEATHS/};
 return Object.keys(supports).some(k=>reading.data[k]==null&&!reading.conflicts?.includes(k)&&supports[k].test(t))?1:0;
}
// A lone total label often has a small, separate signed number directly
// underneath. Put only these two regions side by side for one local pass.
function localScoreRect(img,first,rect){
 const {reading,lines,scale}=first;
 if(!reading.needsNet||reading.multi||checkShortDamage(reading.data)||reading.data.rp!=null||reading.data.damage==null||reading.data.kills==null)return null;
 const totals=lines.filter(l=>netLabel.test(ocrClean(l.text)));
 if(totals.length!==1)return null;
 const t=totals[0],d=t.h/scale;
 if(d<6||d>170)return null;
 const bounds=rect||{x:0,y:0,w:img.width,h:img.height};
 const x=Math.max(0,t.x/scale-d*.48),y=Math.max(0,t.y/scale-d*.34);
 const w=t.right/scale-x+d*.3,firstH=1.60*d,lowY=y+firstH,below=Math.min(bounds.h-lowY,d*1.69);
 const digits=Math.min(bounds.w-x,5.4*d);
 if(w<=d||w>d*12||below<d||digits<d||x+w>bounds.w)return null;
 const c=document.createElement('canvas'),z=48/d;
 c.width=Math.round((w+digits)*z);c.height=Math.round(Math.max(firstH,below)*z);
 const g=c.getContext('2d',{alpha:false});g.imageSmoothingQuality='high';
 g.drawImage(img,bounds.x+x,bounds.y+y,w,firstH,0,0,Math.round(w*z),c.height);
 g.drawImage(img,bounds.x+x,bounds.y+lowY,digits,below,Math.round(w*z),0,c.width-Math.round(w*z),c.height);
 return c;
}
async function readScorePhoto(img,active,rect){
 const first=await scoreReadPass(img,active,0,rect),cause=retryReason(first);
 if(!cause||!active())return first;
 // Unusual numbers are still valid values. Require a corroborating
 // pass before suggesting them rather than truncating or changing them.
 const verify={};
 const d=first.reading.data;
 const checks=scoreChecks(d);
 // A two-digit damage value without a kill count or placement can be
 // a truncated thousands group. Do not display it without corroboration.
 if(!first.reading.multi&&d.damage!=null&&d.damage<100&&d.kills==null&&d.assists==null&&d.place==null)checks.push('damage');
 for(const k of checks){
  verify[k]=first.reading.data[k];delete first.reading.data[k];
  first.classification.note='部分数字需确认，请对照原图';
 }
 let second;
 const local=Object.keys(verify).length?null:localScoreRect(img,first,rect);
 try{second=local?await scoreReadPass(local,active,0,{x:0,y:0,w:local.width,h:local.height,zoom:1}):await scoreReadPass(img,active,cause,rect)}catch{return first}
 finally{if(local)local.width=local.height=1}
 if(!active()||!second)return null;
 if(local){
  const value=second.reading.data.rp;
  if(value!=null&&Math.abs(value)<=2500&&!second.reading.multi&&second.lines.length===1&&netLabel.test(ocrClean(second.lines[0].text).replace(/[+\-一·•]\d{1,4}(?:RP)?$/,''))){
   first.reading={...first.reading,data:{...first.reading.data,rp:value},needsNet:false,rechecked:true,
    conflicts:(first.reading.conflicts||[]).filter(k=>k!=='rp')};
   if(first.classification.type==='record'){
    first.classification.reading=first.reading;
    first.classification.note='已放大复核净 RP，保存前请确认正负号';
   }
  }
  return first;
 }
 if(second.classification.blocked)return second;
 for(const k of scoreChecks(second.reading.data)){
  if(verify[k]==null&&first.reading.data[k]==null)delete second.reading.data[k];
 }
 for(const k in verify)if(verify[k]!==second.reading.data[k]){
  first.reading.conflicts=[...new Set([...(first.reading.conflicts||[]),k])];
 }
 if(second.classification.type==='unknown'&&!rect)return first;
 if(first.reading.multi&&(!second.classification.fields?.identified||second.reading.multi))return first;
 if(first.classification.type==='unknown'&&second.classification.type!=='unknown'){
  second.rechecked=true;
  if(second.reading)second.reading.rechecked=true;
  return second;
 }
 if(first.classification.type!==second.classification.type||second.reading.multi)return first;
 const data={...first.reading.data},other=second.reading.data;
 const uncertain=read=>(read.conflicts||[]).filter(k=>k!=='rp'||!read.needsNet);
 const previous=uncertain(first.reading).filter(k=>!first.reading.multi||k==='place'||k==='rp');
 const conflicts=new Set([...previous,...uncertain(second.reading)]),choices={};
 for(const k of Object.keys(ocrLabels)){
  const prior=verify[k]??data[k];
  if(other[k]!=null&&prior!=null&&other[k]!==prior){
   conflicts.add(k);
   if(!first.reading.multi)choices[k]=[prior,other[k]];
  }
  if(data[k]==null&&other[k]!=null)data[k]=other[k];
 }
 for(const key of conflicts)delete data[key];
 first.reading={data,multi:false,rechecked:true,conflicts:[...conflicts],choices};
 if(first.classification.fields?.type!=='game'&&second.classification.fields?.identified)first.classification.fields=second.classification.fields;
 if(first.classification.type==='record'){
  first.classification.reading=first.reading;
  first.classification.note=conflicts.size?'两次识别有出入，已留空待核对':'已增强识别 · '+Object.keys(data).length+' 项可核对';
 }
 first.rechecked=true;return first;
}

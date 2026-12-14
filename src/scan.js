let sourceImage=null;
function clearAuto(keepTotals){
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
 const scale=Math.min(2.5,2750/Math.max(w,h),Math.max(1,1350/Math.max(w,h)));
 const canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
 const c=canvas.getContext('2d');c.filter='contrast(125%)';c.drawImage(img,x,y,w,h,0,0,canvas.width,canvas.height);
 try{
  const lines=await api('ocr',{image:canvas.toDataURL('image/png').split(',')[1]});
  if(turn!==scanId||!modal.open||!status.isConnected)return;
  out.textContent=lines.map(l=>l.text).join('\n')||'未读取到文字';out.hidden=false;
  fillRecognition(parseLines(lines),status);
 }catch(err){if(turn===scanId)status.textContent='识别失败，可手填。'+err.message}
}
function fillRecognition({data,multi},status,cached=false){
 let n=0;
 for(const [k,v] of Object.entries(data)){
  if(!Object.hasOwn(ocrLabels,k))continue;
  const el=$('#'+k);
  if(!el.disabled&&el.value===''){el.value=v;el.parentNode.classList.add('filled');n++}
 }
 status.textContent=n?'已试填 '+n+' 项（绿色边框），请逐项核对后保存。手填值不会被覆盖。':'未找到可试填的空项。请框选个人数据，或手动填写。';
 if(multi)status.textContent='检测到多组数据，请在图上框选自己的数据栏。个人击杀、助攻和伤害暂不填写。';
 else if(cached)status.textContent+=' 可拖框重识别。';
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

// On-demand, local example matching. No model, screen capture, file retention or background work.
const dzN=1024;
// Look for the yellow, dark-backed diamond with internal chevrons. Weak matches
// always require manual review, and custom HUD palettes can use example matching.
function dzDiamonds(px,w=dzN,h=dzN,map=-1){
 const mask=new Uint8Array(w*h),todo=[],out=[];
 const beacons=dropData[map]?.beacons||[];
 for(let k=0,i=0;k<mask.length;k++,i+=4){
  const r=px[i],g=px[i+1],b=px[i+2];
  if(r>147&&g>151&&Math.abs(r-g)<24&&Math.min(r,g)-b>76)mask[k]=1;
  else if(r>145&&g>132&&r-g<62&&g-r<27&&Math.min(r,g)-b>83)mask[k]=1;
  else if(r>140&&g>165&&g-r>=12&&g-r<=54&&g-b>54&&r-b>8)mask[k]=1;
 }
 const gap=Math.max(2,Math.round(Math.min(w,h)/335));
 for(let k=0;k<mask.length;k++){
  if(mask[k]!==1)continue;
  let ax=w,ay=h,bx=0,by=0;
  todo.length=0;todo.push(k);mask[k]=2;
  for(let j=0;j<todo.length;j++){
   const at=todo[j],x=at%w,y=(at/w)|0;
   ax=Math.min(ax,x);ay=Math.min(ay,y);bx=Math.max(bx,x);by=Math.max(by,y);
   for(let i=Math.max(0,y-gap);i<=Math.min(h-1,y+gap);i++)for(let a=Math.max(0,x-gap);a<=Math.min(w-1,x+gap);a++){
    const q=i*w+a;
    if(mask[q]===1){mask[q]=2;todo.push(q)}
   }
  }
  const dx=bx-ax+1,dy=by-ay+1,fill=todo.length/(dx*dy);
  const x=(ax+bx)/2,y=(ay+by)/2;
  // On an unzoomed map the chevrons are only a few pixels wide. Some
  // green respawn icons turn yellow after compression, especially at edges.
  if(dx>=4&&dx<=9&&dy>=5&&dy<=10&&dy/dx>=.8&&dy/dx<=2&&todo.length>=6){
   let sat=0,blue=0,rg=0;
   for(const q of todo){
    const i=q*4;rg+=px[i]-px[i+1];blue+=px[i+2];sat+=Math.min(px[i],px[i+1])-px[i+2];
   }
   const n=todo.length;
   // Orange dashes on the flight path have a much stronger red channel.
   const gold=sat>102*n&&blue<99*n&&rg>=-14*n&&rg<35*n;
   const tinted=n>=10&&dy>=5&&dy<=9&&dx>=5&&dx<=8&&sat>16*n&&blue>95*n&&rg< -14*n&&rg> -46*n&&fill<.83;
   if((gold||tinted)&&!beacons.some(([u,v])=>Math.hypot(x*ringSize/w-u,y*ringSize/h-v)<96))
    out.push([Math.round(x),Math.round(y)]);
   continue;
  }
  if(dx<10||dx>55||dy/dx<.75||dy/dx>1.32||fill<.055||fill>.49)continue;
  let outside=0,rim=0,middle=0,dark=0,green=0;
  for(const q of todo){
   if(px[q*4+1]-px[q*4]>28)green++;
   const d=Math.abs(q%w-x)/dx+Math.abs(((q/w)|0)-y)/dy;
   if(d>.61)outside++;else if(d>.38)rim++;else if(d<.26)middle++;
  }
  if(green>todo.length*.12||outside>todo.length*.1||rim<todo.length*.16||middle<todo.length*.09)continue;
  for(let j=ay;j<=by;j++)for(let i=ax;i<=bx;i++){
   const q=(j*w+i)*4;
   if(px[q]+px[q+1]+px[q+2]<200)dark++;
  }
  if(dark>dx*dy*.23)out.push([Math.round(x),Math.round(y)]);
 }
 return out.length>24?[]:out;
}
function dzMatch(pixels,x,y,r){
 const n=dzN,idx=(a,b)=>(a+b*n)*4,points=[],inside=(a,b)=>a>=r&&b>=r&&a<n-r&&b<n-r;
 if(!inside(x,y))return [[x,y]];
 // Prefer saturated or high-contrast pixels inside the icon, not the surrounding terrain.
 for(let b=-r+1;b<r;b++)for(let a=-r+1;a<r;a++){
  const d=Math.hypot(a,b)/r;if(d>=1)continue;
  const i=idx(x+a,y+b),R=pixels[i],G=pixels[i+1],B=pixels[i+2],max=Math.max(R,G,B),sat=max-Math.min(R,G,B);
  const lum=k=>pixels[k]*.28+pixels[k+1]*.58+pixels[k+2]*.14;
  const edge=Math.abs(lum(i-4)-lum(i+4))+Math.abs(lum(i-4*n)-lum(i+4*n));
  points.push({a,b,k:idx(a,b),R,G,B,score:(sat+edge*.65+max*.36)*(1-d*.6)});
 }
 points.sort((a,b)=>b.score-a.score);
 if(!points.length||points[0].score<85)return [[x,y]];
 const samples=[];
 for(const p of points){
  if(samples.every(q=>(p.a-q.a)**2+(p.b-q.b)**2>=3))samples.push(p);
  if(samples.length===44)break;
 }
 const count=samples.length,offsets=new Int32Array(count),colors=new Int32Array(count*3);
 samples.forEach((p,i)=>{offsets[i]=p.k;colors.set([p.R,p.G,p.B],i*3)});
 const candidates=[];
 for(let b=r;b<n-r;b++)for(let a=r;a<n-r;a++){
  const center=idx(a,b);let loss=0;
  for(let i=0;i<count;i++){
   const at=center+offsets[i],j=i*3;
   loss+=Math.abs(pixels[at]-colors[j])+Math.abs(pixels[at+1]-colors[j+1])+Math.abs(pixels[at+2]-colors[j+2]);
   if(loss>103*(i+1)+230)break;
   if(i===count-1&&loss<89*count)candidates.push({a,b,loss});
  }
  // Low-detail regions make poor examples. Never flood the UI with similar map pixels.
  if(candidates.length>5000)return [[x,y]];
 }
 const picked=[[x,y]];
 for(const {a,b} of candidates.sort((u,v)=>u.loss-v.loss)){
  if(picked.every(([u,v])=>(u-a)**2+(v-b)**2>Math.max(17,r*2)**2))picked.push([a,b]);
  if(picked.length>=24)break;
 }
 return picked;
}
async function dropImport(file){
 if(tab!==13||modal.open||!allowReview())return;
 if(dz.edit)return toast('请先保存或退出手动标点。');
 if(file.size>32*1024*1024||!/^image\/(png|jpeg|webp|bmp)$/i.test(file.type))return toast('请使用 32 MB 以内的 PNG、JPG、WebP 或 BMP 图片。');
 let bitmap;
 const id=dz.importId=Symbol(),slot=users.active;
 const stillOpen=()=>dz.importId===id&&tab===13&&slot===users.active&&modal.open&&$('#dzScanning');
 try{
  dialog('导入地图截图','<p id="dzScanning" class="hint">正在本机定位完整地图…</p>');
  bitmap=await createImageBitmap(file);
  if(!stillOpen())return;
  check(Math.min(bitmap.width,bitmap.height)>=384&&bitmap.width*bitmap.height<=34000000,'图片尺寸超出范围，请使用清晰的完整地图截图。');
  const refs=await visionLoad();if(!stillOpen())return;
  const hit=visionLocate(bitmap,refs);
  check(hit,'未定位到完整地图。请使用朝北且未缩放的游戏大地图，或直接在地图页手动标点。');
  const data=visionPixels(bitmap,dzN,dzN,hit);
  dzReview(data,hit.map);
 }catch(e){
  if(stillOpen()){shut();toast(e.name==='InvalidStateError'?'图片无法读取，请重新截图。':e.message)}
 }finally{bitmap?.close();if(id===dz.importId)dz.importId=null}
}
function dzReview(data,m){
 const n=dzN,scale=ringSize/n,prior=db.cfg.evoMarks?.[m]?.length||0;
 let selected=dzDiamonds(data,n,n,m),size=1,seed=null,auto=selected.length>0;
 dialog('核对进化收割器 · '+maps[m],`<div class="dzReview">
 <canvas id="dzCrop" width="${n}" height="${n}" aria-label="点一个收割器图标，再核对并增删候选"></canvas>
 <div class="dzCheck"><h3 id="dzCount"></h3><p class="hint" id="dzInstruction"></p><div><p class="hint">图标大小</p>${segment('dz-template',['小','中','大'],size)}</div>
 ${btn('dz-retry','重新取样','rotate','soft sm')}
 <p class="hint">核对地图和落点。只保留本局可见的收割器，误识别的图标点一下就能删除。</p>
 <label>保存至${maps[m]}<select id="dzStrategy"><option value="add">合并已有 ${prior} 个点</option><option value="replace">替换已有 ${prior} 个点</option></select></label>
 ${btn('dz-accept','确认标记','','primary')+btn('close','取消','','text sm')}</div></div>`,true);
 const canvas=$('#dzCrop'),c=canvas.getContext('2d'),base=new ImageData(data,n,n),ok=$('[data-act="dz-accept"]');
 function paint(){
  c.putImageData(base,0,0);
  for(const [x,y] of selected){
   c.beginPath();c.arc(x,y,16,0,Math.PI*2);c.lineWidth=7;c.strokeStyle='#06171c';c.stroke();c.lineWidth=4;c.strokeStyle='#6bffd0';c.stroke();
  }
  $('#dzCount').textContent=seed||auto?'待核对 · '+selected.length+' 个':'选取样本';
  $('#dzInstruction').textContent=auto?'已初筛黄色图标。点击图片增删，或重新取样。':seed?'点击图片增删。更换图标大小会重新匹配，覆盖本次修改。':'先点一个清晰的收割器图标中心，查找相似图标。';
  for(const b of $$('[data-act="dz-template"]'))b.disabled=auto;
  ok.disabled=!selected.length;
 }
 function scan(){selected=dzMatch(data,...seed,[6,9,12][size]);paint()}
 canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),p=[e.clientX-rect.left,e.clientY-rect.top].map((k,i)=>dzLimit(Math.round(k*n/(i?rect.height:rect.width)),0,n-1));
  if(!seed&&!auto){seed=p;scan();return}
  const index=selected.findIndex(q=>ringDist(p,q)<17);
  if(index>=0)selected.splice(index,1);else if(selected.length<100)selected.push(p);
  paint();
 };
 for(const el of $$('[data-act="dz-template"]'))el.onclick=()=>{
  size=Number(el.dataset.v);
  for(const b of $$('[data-act="dz-template"]'))b.classList.toggle('on',b===el);
  if(seed)scan();
 };
 $('[data-act="dz-retry"]').onclick=()=>{auto=false;seed=null;selected=[];paint()};
 ok.onclick=async()=>{
  if(busy||!selected.length)return;
  try{await dzWrite(m,selected.map(p=>p.map(v=>Math.round(v*scale))),$('#dzStrategy').value==='replace')}
  catch(e){toast(e.message)}
 };
 // Release the screenshot even if the dialog is dismissed with Escape.
 modal.addEventListener('close',()=>{canvas.width=canvas.height=1;if(!modal.open&&modal.contains(canvas))modal.replaceChildren()},{once:true});
 paint();
}


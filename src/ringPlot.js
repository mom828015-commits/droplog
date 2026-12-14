// Render on clicks only. Contours describe historical fourth-circle density, not terrain.
function ringDensity(t){
 const omit=t.mode===0?t.game:-1,key=t.map+'-'+omit;
 if(t.density?.key===key)return t.density.image;
 const size=384,array=new Float32Array(size*size);
 let high=0;
 for(const i of ringPool(t.map)){
  if(i===omit)continue;
  const p=ringData[i][5],cx=p[0]/ringSize*size,cy=p[1]/ringSize*size;
  for(let y=Math.max(0,Math.floor(cy)-44);y<Math.min(size,cy+44);y++)
   for(let x=Math.max(0,Math.floor(cx)-44);x<Math.min(size,cx+44);x++){
    const a=array[y*size+x]+=Math.exp(-((x-cx)**2+(y-cy)**2)/355);
    if(a>high)high=a;
   }
 }
 const image=document.createElement('canvas');image.width=image.height=size;
 const c=image.getContext('2d'),d=c.createImageData(size,size);
 for(let i=0;i<array.length;i++){
  const value=Math.pow(array[i]/(high||1),.6);
  const z=Math.round(value*13),edge=z>=2&&(Math.round(Math.pow((array[i+1]||0)/high,.6)*13)!==z||Math.round(Math.pow((array[i+size]||0)/high,.6)*13)!==z);
  const k=edge?1:0;
  d.data.set([16+22*value+16*k,28+89*value+23*k,46+100*value+26*k,255],i*4);
 }
 c.putImageData(d,0,0);
 t.density={key,image};return image;
}
function ringDraw(){
 const t=ring,canvas=$('#rnCanvas');if(!canvas)return;
 const c=canvas.getContext('2d'),cur=ringCurrent(),training=t.mode===0;
 const scale=t.free?t.free[2]:t.zoom&&cur?195/cur[2]:492/ringSize;
 const origin=t.free?t.free.slice(0,2):t.zoom&&cur?[300-cur[0]*scale,250-cur[1]*scale]:[54,4];
 if(t.free){origin[0]=Math.max(300-ringSize*scale,Math.min(300,origin[0]));origin[1]=Math.max(250-ringSize*scale,Math.min(250,origin[1]))}
 const len=ringSize*scale;
 t.proj=[...origin,scale];
 const xy=q=>[origin[0]+q[0]*scale,origin[1]+q[1]*scale];
 const line=(p,q,color,w=1,dash=[])=>{c.beginPath();c.strokeStyle=color;c.lineWidth=w;c.setLineDash(dash);c.moveTo(...p);c.lineTo(...q);c.stroke();c.setLineDash([])};
 const dot=(p,r,fill,stroke='',w=1,dash=[])=>{
  c.beginPath();c.arc(...p,r,0,2*Math.PI);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([])}
 };
 const txt=(s,x,y,f='bold 12px Segoe UI',color='#b5ccdf')=>{c.font=f;c.fillStyle=color;c.textAlign='center';c.fillText(s,x,y)};
 c.setTransform(2,0,0,2,0,0);c.fillStyle='#0a1420';c.fillRect(0,0,600,500);
 const bg=atlasBackdrop(t);
 if(!bg){
  txt(atlasLoaded?.error?'地图未载入，请切换地图重试':'正在载入 '+maps[t.map]+' 地图…',300,250,'bold 15px Microsoft YaHei UI');return;
 }
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
 c.drawImage(bg,...origin,len,len);
 if(t.heat&&ringMaps.includes(t.map)){c.save();c.globalAlpha=.52;c.globalCompositeOperation='screen';c.drawImage(ringDensity(t),...origin,len,len);c.restore()}
 atlasLabels(c,t,xy,scale);
 if(cur){
  const o=xy(cur),R=cur[2]*scale;
  c.beginPath();c.rect(0,0,600,500);c.moveTo(o[0]+R,o[1]);c.arc(...o,R,0,Math.PI*2);c.fillStyle='#07091757';c.fill('evenodd');
  if(training&&t.step>0&&ringData[t.game][t.step+1]){
   const prev=ringData[t.game][t.step+1];dot(xy(prev),prev[2]*scale,null,'#fafaff77',1.4,[8,6]);
   line(xy(prev),o,'#e1e8f477',1,[3,4]);
  }
  dot(o,R,null,'#06182788',5);dot(o,R,null,'#f5fcff',2.4);
  dot(o,3.2,'#fff','#142533',1.5);
  line([o[0]-9,o[1]],[o[0]+9,o[1]],'#fff');line([o[0],o[1]-9],[o[0],o[1]+9],'#fff');
  if(!training&&t.forecast){
   const q=t.forecast,p=xy(q);
   dot(p,q[2]*scale,'#3894fc22','#0a172bb0',5,[8,5]);
   dot(p,q[2]*scale,null,'#66c5ff',2.7,[8,5]);
   dot(p,3.6,'#142e52','#86d9ff',1.8);
  }
  if(t.show||t.answer||!training){
   for(const item of t.similar){
    const p=xy(item.p);line(o,p,'#ffe3a249',1,[2,4]);
    dot(p,4,'#ffd179','#533d28',1.2);
   }
   if(t.guide){
    const p=xy(t.guide.p);c.save();c.translate(...p);c.rotate(Math.PI/4);
    c.fillStyle='#66c5ff';c.fillRect(-6,-6,12,12);c.strokeStyle='#062542';c.lineWidth=2;c.strokeRect(-6,-6,12,12);c.restore();
   }
  }
  if(t.answer){
   const q=ringData[t.game][t.step+3],p=xy(q);
   dot(p,q[2]*scale,'#39edbb22','#55f4c6',3);dot(p,4,'#59ffd3','#103b36',2);
   line(xy(t.pick),p,'#ebfff7cc',1.5,[4,4]);
  }
  if(t.pick){
   const p=xy(t.pick);dot(p,13,'#fe735b33','#ff9272',1.5);dot(p,6,'#ff7052','#ffffff',2);
  }
 }
 c.fillStyle='#07101fd9';c.beginPath();c.roundRect(12,12,160,42,7);c.fill();
 txt(english[t.map],92,30,'bold 13px Segoe UI','#ebf5ff');
 txt(training?(isVideo(t.game)?'VIDEO':'ALGS')+'    /    '+String(t.game+1).padStart(3,'0')+'      R'+(t.step+1):'MAP    /    R'+(t.step+1),92,46,'11px Segoe UI','#86afc8');
 txt('N',572,26,'bold 14px Segoe UI','#ffffff');
 c.beginPath();c.moveTo(572,32);c.lineTo(579,54);c.lineTo(572,49);c.lineTo(565,54);c.closePath();c.fillStyle='#ff8563';c.fill();
}
async function loadRingImage(file,auto=false){
 if(tab!==9||!allowReview())return;
 const t=ring,job=++ringImageJob;
 const active=()=>job===ringImageJob&&t===ring&&tab===9&&!modal.open;
 let img;
 try{
  check(file.size<32*1024*1024&&/^image\/(png|jpeg|webp|bmp)$/.test(file.type),'请使用小于 32 MB 的 PNG、JPG、BMP 或 WebP 截图。');
  img=await createImageBitmap(file);
  if(!active()||!auto&&t.mode===2){img.close();return}
  if(Math.min(img.width,img.height)<240||img.width*img.height>40000000){img.close();throw Error('请提供清晰的完整大地图，建议 1080p。')}
  if(auto){
   const templates=await visionLoad();
   if(!active()){img.close();return}
   const loc=visionLocate(img,templates);
   if(loc){
    const scan=visionScan(img,loc),size=1280;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    canvas.getContext('2d').drawImage(img,loc.x,loc.y,loc.size,loc.size,0,0,size,size);
    const photo=await createImageBitmap(canvas);
    img.close();
    if(!active()){photo.close();return}
    showReadout(scan,photo);
    return;
   }
  }
  const ratio=Math.min(1,1170/img.width,740/img.height);
  t.crop={img,points:[],auto};
  dialog(auto?'未能自动定位地图 · 手动校准':'校准 '+maps[t.map]+' 底图',`<p class="hint">${auto?'请选择正确地图，框选后将重试白圈识别。<select id="rnFixMap" aria-label="校准地图">'+maps.map((n,i)=>'<option value="'+i+'" '+(i===t.map?'selected':'')+'>'+n+'</option>').join('')+'</select>':'选择北向朝上、未缩放的完整地图。'}依次点击地图正方形的左上和右下角，排除两侧菜单。橙色方框应与地图重合。</p>
  <canvas class="rnCrop top" id="rnCrop" width="${Math.round(img.width*ratio)}" height="${Math.round(img.height*ratio)}"></canvas>
  <div class="between wrap top"><span id="rnCropText" class="positive"></span><div class="row">${btn('ring-recrop','重选','refresh','text')}${btn('close','取消','','text')}${btn('ring-use',auto?'识别白圈':'使用底图','','primary sm')}</div></div>`,true);
  const el=$('#rnCrop');
  el.onclick=e=>{
   const b=el.getBoundingClientRect(),p=[(e.clientX-b.x)/b.width*img.width,(e.clientY-b.y)/b.height*img.height],pts=t.crop.points;
   if(pts.length===2)pts.length=0;
   if(pts.length){
    const a=pts[0],w=p[0]-a[0],h=p[1]-a[1];
    if(Math.min(w,h)<180||Math.abs(w-h)>.07*Math.max(w,h))return toast('请点地图右下角，选区需要接近正方形。');
   }
   pts.push(p);paintCrop();
  };
  paintCrop();
 }catch(e){img?.close();if(active())toast('读取地图失败，可用手动底图 · '+e.message)}
}
function paintCrop(){
 const c=$('#rnCrop'),ctx=c.getContext('2d'),{img,points}=ring.crop;
 ctx.drawImage(img,0,0,c.width,c.height);
 ctx.lineWidth=3;ctx.strokeStyle='#ff8356';
 const [a,b]=points.map(p=>[p[0]*c.width/img.width,p[1]*c.height/img.height]);
 if(a){ctx.beginPath();ctx.arc(...a,6,0,Math.PI*2);ctx.stroke()}
 if(b)ctx.strokeRect(...a,b[0]-a[0],b[1]-a[1]);
 $('#rnCropText').textContent=['① 点击地图左上角','② 点击地图右下角','请核对橙色方框'][points.length];
 $('[data-act="ring-use"]').disabled=points.length!==2;
}
async function finishCrop(){
 const t=ring,d=t.crop;if(!d||d.points.length!==2)return;
 const [a,b]=d.points;
 const img=await createImageBitmap(d.img,Math.round(a[0]),Math.round(a[1]),Math.round(b[0]-a[0]),Math.round(b[1]-a[1]),{resizeWidth:1600,resizeHeight:1600,resizeQuality:'high'});
 if(ring!==t||t.crop!==d||!modal.open){img.close();return}
 d.img.close();t.crop=null;
 if(d.auto){
  const scan=visionScan(img,{x:0,y:0,size:img.width,map:+$('#rnFixMap').value});
  shut();showReadout(scan,img);return;
 }
 t.photo?.close();t.photo=img;t.autoPhoto=false;t.readout=null;
 shut();ringPage();toast('底图仅在本次使用，按地图比例核对位置。');
}
$('#ringFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadRingImage(f)};
modal.addEventListener('close',()=>{if(ring.crop&&!modal.open){ring.crop.img.close();ring.crop=null}});


// Static study maps. The large image and resize observer live only while this view is open.
const dz={m:1,poi:[22,19,11,5,6,11],mode:0,extras:false,source:-1,more:false,only:false,row:0,layer:0,names:true,z:1,x:8192,y:8192,edit:null,pin:null,labels:[],places:[],frame:0};
const dzLimit=(n,min,max)=>Math.max(min,Math.min(max,n));
function validEvoMarks(data){
 const out={},msg='进化收割器标记格式或坐标不正确。';
 check(data&&typeof data==='object'&&!Array.isArray(data),msg);
 for(const [k,v] of Object.entries(data)){
  check(/^[0-5]$/.test(k)&&Array.isArray(v)&&v.length<=300,msg);
  out[k]=v.map(p=>{check(Array.isArray(p)&&p.length===2&&p.every(i=>integer(i,0,ringSize)),msg);return p.slice()});
 }
 return out;
}
const dzPoi=()=>dz.poi[dz.m],dzHome=()=>dz.places[dzPoi()],dzPersonal=()=>dz.edit??db.cfg.evoMarks?.[dz.m]??[];
function dzBearing(a,b){
 if(ringDist(a,b)<120)return '近处';
 return ['东','东南','南','西南','西','西北','北','东北'][(8+Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*4/Math.PI))%8];
}
function dzRoutes(){
 const incoming=dz.mode===1,{routes,landmarks}=dropData[dz.m];
 return routes.filter(r=>r[incoming?1:0]===dzPoi()&&(dz.extras||!landmarks.includes(r[incoming?0:1]))).map(([a,b,gate,path])=>{
  const other=incoming?a:b,points=[dz.places[a],...path,dz.places[b]];
  const length=points.slice(1).reduce((s,p,i)=>s+ringDist(points[i],p),0);
  return {other,gate,points,length,bearing:dzBearing(dzHome(),dz.places[other])};
 }).sort((a,b)=>a.length-b.length);
}
// Keep suggested search areas separate from the historical observations and the user's marks.
function dzResources(){
 const {evo,zones,routes,origins}=dropData[dz.m],home=dzHome(),byRange=(a,b)=>ringDist(a.p,home)-ringDist(b.p,home);
 const raw=evo.map((p,i)=>({p,type:0,refs:origins[i]})).filter(o=>dz.source<0||o.refs.includes(dz.source)).sort(byRange);
 const pins=dzPersonal().map(p=>({p,type:1,name:'我的标记'})).sort(byRange);
 const reports=(dz.more?zones:[]).map(p=>({p,type:2,name:p[2]})).sort(byRange),areas=[];
 if(dz.more&&evo.length<35){
  const bends=routes.flatMap(([a,b,gate,path])=>a<b||!routes.some(r=>r[0]===b&&r[1]===a)?path.map(p=>({p,name:gate,type:3})):[]);
  const valid=bends.filter(({p})=>ringDist([8192,8192],p)<6900&&dz.places.every(q=>ringDist(q,p)>920));
  valid.sort((a,b)=>ringDist(a.p,[8192,8192])-ringDist(b.p,[8192,8192]));
  for(const r of valid)if([...areas,...reports,...raw].every(q=>ringDist(q.p,r.p)>1450))areas.push(r);
 }
 areas.sort(byRange);
 const only=!!(dz.only&&pins.length||dz.edit);
 const candidates=only?pins:[...pins,...raw].sort(byRange).concat([...reports,...areas].sort(byRange)),nearest=[];
 for(const r of candidates)if(nearest.length<4&&nearest.every(o=>ringDist(o.p,r.p)>680))nearest.push(r);
 const nearby=list=>list.filter((r,i)=>i<2||ringDist(r.p,home)<2750);
 return {raw,pins,reports,areas,nearest,only,shown:dz.layer===2&&!dz.edit?[]:only?pins:dz.layer===1?[...areas,...reports,...raw,...pins]:[...nearby(areas),...nearby(reports),...nearby(raw),...pins]};
}
function dzReset(){dz.z=1;dz.x=dz.y=8192}
function dropLeave(){
 dz.resize?.disconnect();dz.resize=null;
 if(dz.img)dz.img.onload=dz.img.onerror=null;
 dz.img=dz.edit=dz.pin=null;dz.only=dz.more=false;dz.source=-1;dz.labels=[];dz.importId=null;
 if(dz.frame)cancelAnimationFrame(dz.frame);dz.frame=0;
}
function dropPage(){
 if(gamePresent!==false)return showReviewPause();
 const notebook=$('header [data-act="paper-open"]');if(notebook)notebook.dataset.v=String(dz.m);
 const m=dz.m;
 dz.resize?.disconnect();
 dz.places=atlasData[m].places.concat(dropData[m].extra);
 view.innerHTML=`<section class="dz"><div class="dzMaps">${maps.map((name,i)=>`<button data-act="dz-map" data-v="${i}" aria-pressed="${m===i}" style="--scene:url('${sceneMap(name)}')"><b>${name}</b><small>${atlasData[i].places.length+dropData[i].extra.length} 地点 · ${dropData[i].evo.length} 黄点</small></button>`).join('')}</div>
 <div class="dzLayout"><div class="panel dzLeft"><div class="dzStage"><canvas id="dzMap" aria-label="${maps[m]}，点击地名选择落点，滚轮缩放，拖动平移"></canvas>
 <div class="dzZoom">${btn('dz-zoom','','plus','icon',1,'放大')+btn('dz-zoom','−','','icon',-1,'缩小')+btn('dz-zoom','','target','icon',0,'全图复位')}</div>
 <div id="dzKey"></div><div id="dzRead"></div></div><div id="dzTools"></div></div>
 <div id="dzSide" class="panel"></div></div><input type="file" id="dzFile" hidden accept="image/png,image/jpeg,image/webp,image/bmp"></section>`;
 $('#dzFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)dropImport(f)};
 if(dz.img?.dataset.m!==String(m)){
  if(dz.img)dz.img.onload=dz.img.onerror=null;
  const img=dz.img=new Image();img.dataset.m=m;img.decoding='async';
  img.onload=dzSchedule;img.onerror=()=>toast('内置底图加载失败，请核对安装包。');
  img.src=atlasOrigin+'atlas'+m+'.webp';
 }
 const canvas=$('#dzMap');
 dzEvents(canvas);
 dz.resize=new ResizeObserver(dzSchedule);dz.resize.observe(canvas);
 dzUpdate();
}
function dzUpdate(){
 if(tab!==13||!$('#dzMap'))return;
 const m=dz.m,home=dzHome(),r=dz.resources=dzResources(),paths=dz.paths=dzRoutes(),incoming=dz.mode===1,resource=dz.mode===2;
 const ext=dropData[m].landmarks,data=dropData[m],season=currentSeason(db.cfg);
 const chip=(color,t,style='')=>`<span><i style="--ink:${color}" class="${style}"></i>${t}</span>`;
 $('#dzKey').innerHTML=(resource?'':chip(incoming?'#ffad75':'#ff475e',incoming?'来袭方向':'闪击方向','line'))+(dz.layer===2&&!dz.edit?'':(!r.only&&r.raw.length?chip('#ffdc5b','历史候选'):'' )+(!r.only&&r.reports.length?chip('#ffdc5b','社区范围','dashed'):'')+(!r.only&&r.areas.length?chip('#96cafb','推测搜索区','dashed'):'')+(r.pins.length?chip('#4affce','我的标记'):''));
 $('#dzTools').innerHTML=`<div class="row">${icon('bolt',17)}进化收割器${dz.edit?'正在标点':segment('dz-layer',['附近','全图','隐藏'],dz.layer)}</div><div class="row">${btn('dz-label',dz.names?'地名开':'地名关','','text sm')+btn('dz-edit',dz.edit?'退出标点':'手动标点','edit','soft sm')}</div>`;
 const hint=dz.source>=0?esc(data.refs[dz.source][0])+' · '+r.raw.length+' 个候选点':`${r.raw.length} 个历史候选点，${data.refs.length} 份公开资料。${r.raw.length<40?'仅覆盖局部。':'刷新位置随对局变化。'}`;
 const clues=!dz.edit&&!r.only&&r.raw.length<35&&dz.source<0?btn('dz-more',dz.more?'隐藏线索':'显示线索','','text sm'):'';
 const selectPoi=`<div class="dzChoose"><label for="dzPoi">我的落点</label><select id="dzPoi">${dz.places.map((p,i)=>`<option value="${i}" ${i===dzPoi()?'selected':''}>${esc(p[2])}${ext.includes(i)?' · 扩展地标':''}</option>`).join('')}</select></div>`;
 const detail=paths[dz.row],from=incoming?dz.places[detail.other]:home,to=incoming?home:dz.places[detail.other];
 const route=`<div class="dzTitle">${incoming?'可能来袭的落点':'可闪击的落点'} ${ext.length?btn('dz-extras',dz.extras?'收起扩展地标':'含扩展地标','','text sm'):'<small>'+paths.length+' 条路线</small>'}</div>
 <div class="dzRows">${paths.map(({other,gate,bearing},i)=>`<div class="dzItem ${i===dz.row?'on':''}"><button data-act="dz-path" data-v="${i}" aria-pressed="${i===dz.row}"><em>${i+1}</em><b>${dz.places[other][2]}</b><span>${bearing} · ${gate}</span></button>${btn('dz-poi','','next','icon',other,'切换到'+dz.places[other][2])}</div>`).join('')}</div>
 <div class="dzTip"><b>${from[2]} ${icon('arrow',14)} ${to[2]}</b><p>${incoming?'注意来自'+detail.bearing+'面的队伍，优先观察':'向'+detail.bearing+'面转移，先看'}${detail.gate}。${incoming?'落地先确认队友和退路。':'确认队友跟上再靠近。'}</p></div>`;
 const near=`<div class="dzTitle">附近先看 <small>按直线距离</small></div><div class="dzRows">${r.nearest.map((o,i)=>`<div class="dzItem ${dz.pin===o.p?'on':''}"><button data-act="dz-point" data-v="${i}"><em>${i+1}</em><b>${dzBearing(home,o.p)}</b><span>${o.type===0?(o.refs.length>1?o.refs.length+' 份资料标记':'历史候选'):['','我的标记','社区线索','推测范围'][o.type]}${o.type>1?' · '+o.name:''}</span></button></div>`).join('')}</div>
 <div class="dzTip"><div class="between"><b>我的标记　${r.pins.length} 个</b>${r.pins.length?btn('dz-only',dz.only?'显示参考':'只看我的','','soft sm'):''}</div><p>${r.pins.length?'仅供复盘，换局后请重新核对。':'按 Ctrl V 粘贴大地图，核对自动识别的图标后保存。'}</p><div class="row wrap">${btn('dz-shot','导入截图','photo','soft sm')+btn('dz-edit','手动标点','edit','text sm')}</div></div>`;
 const edit=`<div class="dzTitle">手动标记收割器 <small>${r.pins.length} 个</small></div><p class="hint">点地图添加，点已有的绿色标记删除。支持滚轮放大和拖动。保存后只修改当前档案的${maps[m]}标记。</p><div class="row wrap top">${btn('dz-clear','清空草稿','','text sm')+btn('dz-edit','取消','','soft sm')+btn('dz-save','保存标记','','primary sm')}</div>`;
 $('#dzSide').className='panel'+(incoming?' dzIn':'');
 $('#dzSide').innerHTML=selectPoi+(dz.edit?edit:segment('dz-mode',['闪击','被闪击','收割器'],dz.mode)+(resource?near:route))+`<div class="dzSummary"><div class="between wrap"><b>${icon("bolt",16)} 进化收割器</b><div class="row">${clues}${dz.edit?"":btn("dz-sources","来源","","soft sm")}</div></div><p>${hint} ${dz.source<0?"":btn("dz-filter","全部资料","","text sm",-1)}</p>${dz.more&&!r.only?"<p>黄虚线是社区描述，蓝虚线是推测区域。</p>":""}</div>
 <p class="dzFine">${season.id>31||season.end&&Date.now()>season.end?'旧版地图与路线，需按新赛季核对。':'路线为地形示意，实际分配及刷新以游戏为准。'}</p>`;
 if(resource&&!dz.edit&&!r.nearest.length)$('#dzSide .dzRows').textContent='暂无标记';
 $('#dzPoi').onchange=e=>dzSelect(+e.target.value);
 $('#dzMap').classList.toggle('marking',!!dz.edit);
 dzSchedule();
}
function dzSelect(i){
 dz.poi[dz.m]=i;dz.pin=null;dz.row=0;dz.cue=true;
 if(dz.z>1){dz.x=dzHome()[0];dz.y=dzHome()[1];dz.z=Math.min(2,dz.z)}
 dzUpdate();
}
function dzSchedule(){
 if(!dz.frame&&tab===13)dz.frame=requestAnimationFrame(()=>{dz.frame=0;dzDraw()});
}
function dzTransform(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,side=Math.min(w,h)*dz.z,scale=side/ringSize;
 const clamp=(n,size)=>{const span=Math.min(8192,size/2/scale);return dzLimit(n,span,ringSize-span)};
 dz.x=clamp(dz.x,w);dz.y=clamp(dz.y,h);
 const left=w/2-dz.x*scale,top=h/2-dz.y*scale;
 return {w,h,left,top,scale,side,xy:p=>[left+p[0]*scale,top+p[1]*scale],un:(x,y)=>[(x-left)/scale,(y-top)/scale]};
}
function dzZoom(factor,x,y){
 const canvas=$('#dzMap'),{w,h,un}=dzTransform(canvas);
 if(!factor)dzReset();
 else{
  x??=w/2;y??=h/2;
  const [a,b]=un(x,y),z=dzLimit(dz.z*factor,1,6),k=dz.z/z;
  dz.x=a+(dz.x-a)*k;dz.y=b+(dz.y-b)*k;dz.z=z;
 }
 dzSchedule();
}
function dzEvents(c){
 let drag;
 c.onwheel=e=>{e.preventDefault();dzZoom(e.deltaY<0?1.19:1/1.19,e.offsetX,e.offsetY)};
 c.onpointerdown=e=>{
  if(e.button||drag)return;
  drag={x:e.clientX,y:e.clientY,a:dz.x,b:dz.y,id:e.pointerId,scale:dzTransform(c).scale};
  c.setPointerCapture(e.pointerId);
 };
 c.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;dz.x=drag.a-dx/drag.scale;dz.y=drag.b-dy/drag.scale;dzSchedule();
 };
 c.onlostpointercapture=c.onpointercancel=()=>{drag=null};
 c.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const moved=drag.moved;drag=null;if(moved)return;
  const x=e.offsetX,y=e.offsetY,{un,scale}=dzTransform(c),p=un(x,y).map(Math.round);
  if(dz.edit){
   if(!p.every(n=>integer(n,0,ringSize)))return;
   const idx=dz.edit.findIndex(q=>ringDist(p,q)*scale<10);
   if(idx!==-1)dz.edit.splice(idx,1);
   else if(dz.edit.length<300)dz.edit.push(p);else return toast('每张图最多保存 300 个点。');
   dz.pin=null;dzUpdate();return;
  }
  const label=dz.labels.find(o=>Math.abs(x-o.x)<=o.half+4&&Math.abs(y-o.y)<12);
  if(label)return dzSelect(label.index);
  const near=dz.resources.shown.filter(o=>ringDist(p,o.p)*scale<(o.type>1?760*scale:10))
   .sort((a,b)=>Number(a.type>1)-Number(b.type>1)||ringDist(a.p,p)-ringDist(b.p,p))[0];
  if(near){dz.pin=near.p;dzUpdate();return}
  const closest=dz.places.map((q,i)=>[ringDist(p,q)*scale,i]).sort((a,b)=>a[0]-b[0])[0];
  if(closest[0]<22)dzSelect(closest[1]);
 };
}
function dzDraw(){
 const cv=$('#dzMap');if(!cv||tab!==13||!cv.clientWidth)return;fxUntrace(cv);
 const c=cv.getContext('2d'),{w,h,side,scale,left,top,xy}=dzTransform(cv);
 const dpr=Math.min(2,devicePixelRatio);
 if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
 if(dz.img?.naturalWidth){c.drawImage(dz.img,left,top,side,side);c.fillStyle=dz.mode===2?'#06091538':'#07091663';c.fillRect(left,top,side,side)}
 c.textAlign='center';c.textBaseline='middle';c.lineJoin=c.lineCap='round';
 const circle=(x,y,r,fill,line,width=1)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}};
 if(!dz.edit){
  for(const [i,color] of [[dzPoi(),'#ff586c'],[dz.mode===2?null:dz.paths[dz.row]?.other,'#ffe4c0']]){
   const polygon=dropData[dz.m].borders[i];
   if(!polygon?.length)continue;
   c.beginPath();for(const p of polygon)c.lineTo(...xy(p));c.closePath();
   c.fillStyle=color+'18';c.fill();c.strokeStyle=color+'ce';c.lineWidth=1.5;c.stroke();
  }
 }
 for(const o of dz.resources.shown){
  const [x,y]=xy(o.p),t=o.type;
  if(t>=2){
   const color=t===2?'#ffda58':'#9bd5ff';
   c.setLineDash([5,4]);circle(x,y,760*scale,color+'28',color,1.8);c.setLineDash([]);
  }else circle(x,y,t?5.1:dz.z>2?4:3.2,t?'#49ffcb':'#ffda48','#251e1a',1.3);
 }
 const color=dz.mode===1?'#ff9e60':'#ff4057',routes=dz.mode===2?[]:dz.paths;
 const drawRoute=(path,main)=>{
  const pts=path.points.map(xy),mid=Math.floor((pts.length-2)/2);
  c.beginPath();for(const p of pts)c.lineTo(...p);
  c.lineWidth=main?7:4;c.strokeStyle='#0d0b10aa';c.stroke();
  c.lineWidth=main?3.8:2.2;c.strokeStyle=main?color:'#ffddd6df';if(!main)c.setLineDash([5,5]);c.stroke();c.setLineDash([]);
  for(let j=1;j<pts.length;j++){
   const u=pts[j-1],v=pts[j],len=ringDist(u,v);
   if(len<35&&pts.length>2&&j!==mid+1)continue;
   c.save();c.translate((u[0]+v[0])/2,(u[1]+v[1])/2);c.rotate(Math.atan2(v[1]-u[1],v[0]-u[0]));
   c.beginPath();c.moveTo(8,0);c.lineTo(-5,-6);c.lineTo(-2,0);c.lineTo(-5,6);c.closePath();c.strokeStyle='#180908';c.lineWidth=2.5;c.stroke();c.fillStyle=main?color:'#fff';c.fill();c.restore();
  }
  if(main)for(const [x,y] of pts.slice(1,-1))circle(x,y,4,color,'#fff',1.5);
 };
 routes.forEach((r,i)=>{if(i!==dz.row)drawRoute(r,false)});if(routes.length)drawRoute(routes[dz.row],true);
 const pin=dz.resources.shown.find(o=>o.p===dz.pin);
 if(pin){const [x,y]=xy(pin.p);circle(x,y,12,'#fff1','#fff',2)}
 dz.labels=[];
 const priority=i=>i===dzPoi()?0:i===routes[dz.row]?.other?1:routes.some(r=>r.other===i)?2:3;
 const order=dz.places.map((p,i)=>i).sort((a,b)=>priority(a)-priority(b));
 for(const i of order){
  const [x,y]=xy(dz.places[i]),primary=i===dzPoi(),idx=routes.findIndex(r=>r.other===i),active=idx!==-1,focus=primary||active;
  if(x<-6||y<-6||x>w+6||y>h+6)continue;
  if(dz.edit)continue;
  if(!dz.names&&!focus){circle(x,y,2.4,'#ecebf1','#090911');continue}
  const size=focus?(w<480?11:13):w<480?10:12;
  c.font='600 '+size+'px "Microsoft YaHei UI"';
  const name=(active?idx+1+'  ':'')+dz.places[i][2],half=c.measureText(name).width/2+(focus?8:3);
  const X=dzLimit(x,half+3,w-half-3),Y=[y,y-20,y+20,y-37,y+37].find(v=>v>10&&v<h-10&&!dz.labels.some(t=>Math.abs(v-t.y)<21&&Math.abs(X-t.x)<half+t.half+3));
  if(Y==null)continue;
  dz.labels.push({x:X,y:Y,index:i,half});
  if(Math.abs(Y-y)>10){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle='#eee9';c.lineWidth=1;c.stroke()}
  if(focus){
   c.beginPath();c.roundRect(X-half,Y-11,half*2,22,5);c.fillStyle=primary?'#ed243f':'#100d15f5';c.fill();
   c.lineWidth=1.5;c.strokeStyle=primary?'#ffb3bc':idx===dz.row?color:'#ffe4dba6';c.stroke();
  }else{
   c.strokeStyle='#0b1016ea';c.lineWidth=3.5;c.strokeText(name,X,Y);
  }
  c.fillStyle=focus?'#fff':'#f0eee8';c.fillText(name,X,Y);
 }
 if(routes.length&&dz.z>1.3){
  const current=routes[dz.row],p=current.points[dz.mode===1?current.points.length-2:1],[x,y]=xy(p);
  c.font='600 12px "Microsoft YaHei UI"';c.strokeStyle='#150c10';c.lineWidth=4;c.fillStyle='#fff3ca';
  const width=c.measureText(current.gate).width/2,tx=dzLimit(x,width+4,w-width-4);
  const ty=[y-19,y+19,y-36,y+36].find(v=>v>10&&v<h-12&&!dz.labels.some(t=>Math.abs(v-t.y)<22&&Math.abs(tx-t.x)<width+t.half+4));
  if(ty!=null&&x>=0&&x<w){c.strokeText(current.gate,tx,ty);c.fillText(current.gate,tx,ty)}
 }
 if(dz.mode===2){
  for(const o of dz.resources.shown)if(o.type===1)circle(...xy(o.p),5.2,'#49ffcb','#111923',1.5);
  if(pin)circle(...xy(pin.p),11,'#fff1','#fff',2);
 }
 if(dz.cue){
  dz.cue=false;
  if(!dz.edit&&flightFx.level===2){
   const pts=dz.mode===2?[xy(pin?.p||dzHome())]:(routes[dz.row]?.points||[dzHome()]).map(xy);
   fxMap(cv,pts,w,h,dz.mode===2?'#ffe288':'#ffceb0');
  }
 }
 $('#dzRead').textContent=dz.edit?'点击增删标记':pin?(pin.refs?dropData[dz.m].refs[pin.refs[0]][0]+(pin.refs.length>1?' 等 '+pin.refs.length+' 份':''):['','我的标记','社区范围','推测搜索区'][pin.type])+' · '+(pin.type<2?dzBearing(dzHome(),pin.p):pin.name):dz.z>1?dz.z.toFixed(1)+'×  拖动平移':'滚轮缩放  ·  点击地名';
}
async function dzWrite(m,points,replace=false){
 const old=db.cfg.evoMarks?.[m]||[],next=replace?[]:old.slice();
 for(const p of points)if(!next.some(q=>ringDist(q,p)<(replace?1:130)))next.push(p);
 check(next.length<=300,'本图标记超过 300 个，请先整理已有标记。');
 const prev=dz.edit;dz.edit=null;dz.source=-1;dz.more=false;dz.pin=null;dz.mode=2;dz.layer=1;dz.only=next.length>0;dzReset();
 if(dz.m!==m){dz.m=m;dz.row=0;dzReset()}
 try{await save({cfg:{...db.cfg,evoMarks:{...db.cfg.evoMarks,[m]:next}}},'已保存 '+maps[m]+' 的 '+next.length+' 个个人标记')}
 catch(e){if(gamePresent===false&&tab===13)dz.edit=prev;throw e}
}
function dzSources(){
 const d=dropData[dz.m],selected=dz.resources.shown.find(o=>o.p===dz.pin)?.refs||[];
 const html=d.refs.map(([name,url],i)=>{
  const count=d.origins.filter(ids=>ids.includes(i)).length;
  return `<section class="dzRef ${selected.includes(i)?'hit':''}"><div class="between wrap"><b>${esc(name)}　${count} 个${selected.includes(i)?' · 当前点':''}</b>${btn('dz-filter','在图上看','','soft sm',i)}</div>
   <input type="text" aria-label="${esc(name)} 资料地址" value="${esc(url)}" readonly></section>`;
 }).join('');
 dialog(maps[dz.m]+' · 进化收割器来源',`<div class="stack"><div class="between wrap"><h3>${d.evo.length} 个历史候选点</h3>${btn('dz-filter','查看全部资料','','soft sm',-1)}</div>
 <p class="hint">邻近标记合并，同一地点可有多份来源。样本跨赛季，无法推算本局刷新概率。点地址可选中复制。</p>
 <div class="dzRefs">${html}</div></div>`);
 for(const field of modal.querySelectorAll('.dzRef input'))field.onclick=()=>field.select();
 modal.querySelector('.dzRef.hit')?.scrollIntoView({block:'nearest'});
}
function dropAction(a,v){
 if(!allowReview())return;
 const n=Number(v);
 switch(a){
  case 'dz-jump':dz.m=n;dz.row=0;dzReset();return go(13);
  case 'dz-map':
   if(dz.edit)return toast('请先保存或退出手动标点。');
   dz.m=n;dz.row=0;dz.pin=null;dz.only=dz.more=false;dz.source=-1;dzReset();return dropPage();
  case 'dz-sources':return dzSources();
  case 'dz-more':dz.more=!dz.more;dz.layer=1;dz.pin=null;break;
  case 'dz-filter':
   shut();dz.source=n;dz.mode=2;dz.layer=1;dz.more=dz.only=false;dz.pin=null;dz.row=0;dzReset();break;
  case 'dz-poi':return dzSelect(n);
  case 'dz-mode':dz.cue=true;dz.mode=n;dz.row=0;dz.pin=null;if(n===2)dz.layer=1;dzReset();break;
  case 'dz-extras':dz.extras=!dz.extras;dz.row=0;dzReset();break;
  case 'dz-only':dz.only=!dz.only;dz.pin=null;dz.layer=1;dzReset();break;
  case 'dz-path':{
   dz.cue=true;
   dz.row=n;dz.pin=null;
   const points=dz.paths[n].points,xx=points.map(p=>p[0]),yy=points.map(p=>p[1]);
   dz.x=(Math.min(...xx)+Math.max(...xx))/2;dz.y=(Math.min(...yy)+Math.max(...yy))/2;
   dz.z=dzLimit(9200/Math.max(Math.max(...xx)-Math.min(...xx),Math.max(...yy)-Math.min(...yy)),1.35,3.5);
   break;
  }
  case 'dz-point':dz.cue=true;dz.pin=dz.resources.nearest[n].p;dz.x=dz.pin[0];dz.y=dz.pin[1];dz.z=2.6;dz.layer=1;break;
  case 'dz-layer':dz.only=false;dz.layer=n;dz.pin=null;break;
  case 'dz-label':dz.names=!dz.names;break;
  case 'dz-edit':
   if(dz.edit)dz.edit=null;
   else{dz.edit=dzPersonal().slice();dz.mode=2;dz.layer=1;dz.pin=null}
   break;
  case 'dz-clear':if(dz.edit)dz.edit=[];break;
  case 'dz-save':if(dz.edit)return dzWrite(dz.m,dz.edit,true);return;
  case 'dz-zoom':return dzZoom(n===0?0:n>0?1.35:1/1.35);
  case 'dz-shot':return dz.edit?toast('请先保存或退出手动标点。'):$('#dzFile').click();
  case 'dz-guide':return dialog('落点与进化收割器',`<div class="stack">
   <section><h3>选择要复盘的落点</h3><p class="hint">点地名或从列表选择附近地点。六张实图共 131 个参考位置，含部分小地标。每局可分配地点随模式和赛季改变。默认排除风暴点的三个扩展地标、世界尽头的试炼场和碎片，以及诸王峡谷的四个辅助地标。点「含扩展地标」即可加入路线。上方为北。</p></section>
   <section><h3>看箭头分清方向</h3><p class="hint">闪击路线从红色落点出发，被闪击路线指向当前落点。路线按地图折线长度排序，编号对应右侧列表。亮线标出选中路线，白色小圆点标出途经位置。点击路线放大，右侧箭头切换落点。有区域资料时，细线勾勒当前落点和目标所在区域。路线根据地形推演，未验证直飞和全程通行条件。图中不包含实际敌方位置或抵达时间。</p></section>
   <section><h3>收割器会随对局变化</h3><p class="hint">六图黄点为历史截图或分布图上的候选点，已合并邻近位置，可能有误差或遗漏。点击黄点后打开「来源」查看对应资料，也可按来源筛选。样本较少的地图可点「显示线索」，黄虚线为社区描述，蓝虚线为按路口推测的搜索区。绿点为已手动确认并保存的位置。</p></section>
   <section><h3>用赛后截图核对</h3><p class="hint">按 Ctrl V 或导入完整、朝北、未缩放的地图。会初筛黄色图标。也可点一个清晰的进化收割器图标重新取样，核对相似图标并增删。仅保存确认后的坐标。图标未显示时可手动标点。</p></section></div>`);
  default:return;
 }
 dzUpdate();
}

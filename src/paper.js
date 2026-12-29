// A private map sketchbook, one entry per map and profile. Normalized atlas units only.
function paperConfig(input,out){
 if(input.routesBook==null)return;
 const books=input.routesBook;
 check(typeof books==='object'&&!Array.isArray(books)&&Object.keys(books).length<=maps.length,'路书格式无效。');
 const result={};
 for(const [key,list] of Object.entries(books)){
  check(/^[0-5]$/.test(key)&&Array.isArray(list)&&list.length>=1&&list.length<=5,'每张图最多标记五处。');
  result[key]=list.map(p=>{
   check(Array.isArray(p)&&p.length===2&&p.every(v=>integer(v,0,ringSize)),'路书点位超出地图范围。');return p.slice();
  });
 }
 if(Object.keys(result).length)out.routesBook=result;
}
const craneMark=(w=30)=>`<svg aria-hidden="true" viewBox="0 0 60 48" width="${w}" height="${w*.8}"><path fill="#fff1d3" d="M1 15L13 10 22 25 53 1 41 25 59 24 30 39 16 33 12 15Z"/><path fill="#f37846" d="M53 1 46 15 35 15ZM2 15 13 10 12 15Z"/><path fill="#ce9967" d="M22 25 30 39 16 33 12 15ZM53 1 30 39 42 24Z"/><path fill="none" stroke="#74452b" stroke-width="1" d="M30 39 22 25 53 1M30 39 53 1M41 25 30 39 59 24"/></svg>`;
let paperDraft=null;
function paperNearest(m,p){
 const poi=atlasData[m].places.reduce((a,b)=>ringDist(p,b)<ringDist(p,a)?b:a);
 if(ringDist(p,poi)<2000)return poi[2]+'附近';
 return '自定位置 '+Math.round(100*p[0]/ringSize)+' · '+Math.round(100*p[1]/ringSize);
}
function paperWhat(a,i){return !i?'落点':i===a.length-1?'集合':'途经'}
function paperDrawPath(c,list,left,top,size,stroke=1){
 const dots=list.map(p=>[left+size*p[0]/ringSize,top+size*p[1]/ringSize]);
 if(!dots.length)return;
 c.save();c.lineJoin=c.lineCap='round';
 c.beginPath();dots.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
 c.strokeStyle='#181818be';c.lineWidth=6*stroke;c.stroke();
 c.lineWidth=3*stroke;c.setLineDash([9*stroke,6*stroke]);c.strokeStyle='#ffeab2';c.stroke();c.setLineDash([]);
 c.font='bold '+Math.round(stroke*14)+'px "Segoe UI"';c.textBaseline='middle';c.textAlign='center';
 dots.forEach(([x,y],i)=>{
  const r=13*stroke;x=Math.max(left+r+1,Math.min(left+size-r-1,x));y=Math.max(top+r+1,Math.min(top+size-r-1,y));
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=i===0?'#d44327':i===dots.length-1?'#12645d':'#302922';c.fill();
  c.strokeStyle='#fff2c9';c.lineWidth=2*stroke;c.stroke();c.fillStyle='#fff8e6';c.fillText(String(i+1),x,y+stroke*.6);
 });c.restore();
}
function paperLabels(c,img,m,x,y,s){
 c.drawImage(img,x,y,s,s);c.fillStyle='#171f213d';c.fillRect(x,y,s,s);
 c.save();c.translate(x,y);c.scale(s/600,s/600);
 const used=[];
 c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#0a1016dc';c.fillStyle='#fff3d8';c.font='600 12px "Microsoft YaHei UI"';c.textAlign='center';
 for(const [u,v,name] of atlasData[m].places){
  const a=u*600/ringSize,b=v*600/ringSize+4,width=c.measureText(name).width/2;
  if(a<width+2||a>598-width||b<14||b>594||used.some(([xx,yy,w])=>Math.abs(xx-a)<width+w+4&&Math.abs(b-yy)<16))continue;
  used.push([a,b,width]);c.strokeText(name,a,b);c.fillText(name,a,b)
 }
 c.restore();
}
function paperCard(d){
 const el=document.createElement('canvas');el.width=1080;el.height=560;
 const c=el.getContext('2d');c.fillStyle='#fbedd4';c.fillRect(0,0,1080,560);
 c.fillStyle='#14332f';c.fillRect(0,0,558,560);
 paperLabels(c,d.img,d.map,11,12,536);paperDrawPath(c,d.points,11,12,536);
 const ink=(text,x,y,font,size=23,e=600)=>{c.fillStyle=font;c.font=e+' '+size+'px "Segoe UI","Microsoft YaHei UI",sans-serif';c.fillText(text,x,y,412)};
 c.fillStyle='#bd4d2b';c.fillRect(594,35,56,4);
 ink('跃点  /  纸鹤路书'+(real?'   ·   演示':''),594,82,'#984023',24);ink(maps[d.map],594,149,'#1b302e',48,720);
 d.points.forEach((p,i)=>{
  const y=215+i*60;
  ink('0'+(i+1),595,y,'#bb4a28',26);ink(paperWhat(d.points,i),650,y,'#6e5545',20);ink(paperNearest(d.map,p),733,y,'#192f2c',23);
  c.fillStyle='#b99a703f';c.fillRect(594,y+18,438,1)
 });
 ink('手绘计划  /  连线仅示顺序，请以实际地形为准',594,519,'#634f3c',17,450);
 ink('S31  ·  Apex Legends Status',594,545,'#845737',15,480);return el;
}
function paperRender(){
 const d=paperDraft,canvas=$('#paperMap');if(!d||!canvas)return;
 const c=canvas.getContext('2d'),s=canvas.width;
 c.fillStyle='#132322';c.fillRect(0,0,s,s);
 if(d.ready){paperLabels(c,d.img,d.map,0,0,s);paperDrawPath(c,d.points,0,0,s,1.9)}
 $('#paperStatus').textContent=d.ready?'已选 '+d.points.length+' / 5 处':d.error?'地图未能载入，请重新打开':'正在打开本机地图…';
 $('#paperUndo').disabled=!d.history.length;
 $('#paperSave').disabled=!d.ready||!d.dirty;
 $('#paperCopy').disabled=!d.ready||d.points.length<2;
 $('#paperList').innerHTML=d.points.map((p,i)=>`<button type="button" data-act="paper-remove" data-v="${i}" title="移除第 ${i+1} 个点"><em>0${i+1}</em><small>${paperWhat(d.points,i)}</small><b>${esc(paperNearest(d.map,p))}</b>${icon('close',13)}</button>`).join('')||'<p class="hint">先在地图上点选落点，再点队伍集合的位置。也可以用下方的地名选点。</p>';
}
function paperOpen(map=practiceBase()){
 if(!allowReview())return;
 const m=integer(map,0,5)?map:0;
 const draft=paperDraft={map:m,points:(db.cfg.routesBook?.[m]||[]).map(p=>p.slice()),history:[],ready:false,dirty:false,img:new Image(),slot:users.active,profile:!!real};
 dialog('纸鹤路书',`<div class="paperGrid"><div class="paperAtlas"><canvas id="paperMap" width="1080" height="1080" aria-label="在地图上依次点选路线，也可用地名按钮添加"></canvas></div>
 <div class="paperSide"><div class="row">${craneMark(39)}${select('paperWhich',maps,maps[m])}</div>
 <div class="between"><b id="paperStatus" role="status"></b><button type="button" class="text sm" data-act="paper-undo" id="paperUndo">撤销</button></div><div id="paperList"></div>
 <div class="row"><select id="paperPlace" aria-label="选择地点">${atlasData[m].places.map((a,i)=>`<option value="${i}">${esc(a[2])}</option>`).join('')}</select>${btn('paper-add','加点','plus','soft sm')}</div>
 <small>每图保存一条计划。虚线只表示先后顺序，不判断通行条件。底图采用 Apex Legends Status 的 S31 资料。</small>
 <div class="navPair"><button type="button" class="soft sm" data-act="paper-save" id="paperSave">保存路书</button><button type="button" class="primary sm" id="paperCopy" data-act="paper-copy">复制路线图</button></div></div></div>`,true);
 modal.classList.add('paperModal');
 $('#paperMap').onclick=e=>{
  const rect=e.currentTarget.getBoundingClientRect();paperAdd([Math.round(ringSize*(e.clientX-rect.left)/rect.width),Math.round(ringSize*(e.clientY-rect.top)/rect.height)]);
 };
 $('#paperWhich').onchange=e=>{
  const n=maps.indexOf(e.target.value);
  if(draft.dirty){e.target.value=maps[m];toast('请先保存或撤销当前修改，再换图。');return}
  paperRelease();paperOpen(n);
 };
 draft.img.crossOrigin='anonymous';draft.img.decoding='async';
 draft.img.onload=()=>{if(draft===paperDraft){draft.ready=true;paperRender()}};
 draft.img.onerror=()=>{if(draft===paperDraft){draft.error=true;paperRender()}};
 draft.img.src=atlasOrigin+'atlas'+m+'.webp';paperRender();
}
function paperUpdate(d){
 d.dirty=JSON.stringify(db.cfg.routesBook?.[d.map]||[])!==JSON.stringify(d.points);
 paperRender();
}
function paperAdd(p){
 const d=paperDraft;if(!d?.ready||!ringInside(p))return;
 if(d.points.length>=5)return toast('最多五处，点右侧列表可移除。');
 if(d.points.some(a=>ringDist(a,p)<230))return toast('与已有点位距离过近，请重新选点。');
 d.history.push(d.points.slice());if(d.history.length>72)d.history.shift();d.points.push(p);paperUpdate(d);
}
function paperRelease(){
 if(!paperDraft)return;
 paperDraft.img.onload=paperDraft.img.onerror=null;
 paperDraft=null;
 const canvas=$('#paperMap');if(canvas){canvas.width=1;canvas.height=1}
}
modal.addEventListener('close',()=>{if(!modal.open)paperRelease()});
async function paperAction(a,v,el){
 if(a==='paper-open')return paperOpen(v!==undefined&&v!==''?+v:practiceBase());
 const d=paperDraft;if(!d?.ready||!$('#paperMap')||users.active!==d.slot||!!real!==d.profile)return;
 if(a==='paper-add')return paperAdd(atlasData[d.map].places[+$('#paperPlace').value].slice(0,2).map(Math.round));
 if(a==='paper-undo'&&d.history.length)d.points=d.history.pop();
 if(a==='paper-remove'&&integer(+v,0,d.points.length-1)){d.history.push(d.points.slice());if(d.history.length>72)d.history.shift();d.points.splice(+v,1)}
 if(a==='paper-save'){
  const routesBook={...db.cfg.routesBook};
  if(d.points.length)routesBook[d.map]=d.points;else delete routesBook[d.map];
  await save({cfg:{...db.cfg,routesBook}},d.points.length?'已保存'+maps[d.map]+'路书':'已清空本图路书');return;
 }
 if(a==='paper-copy'){
  if(d.points.length<2)return;
  el.disabled=true;
  try{
   const c=paperCard(d);
   await api('copyReport',{image:c.toDataURL('image/png').split(',')[1]});toast('已复制路线图，可粘贴给队友');
  }finally{el.disabled=false}
  return;
 }
 paperUpdate(d);
}

// A local-only WebView resource is decoded on demand. Keep just the selected large map.
const atlasOrigin='https://maps.droplog.invalid/';
const thumbMap=m=>atlasOrigin+'thumb'+maps.indexOf(m)+'.webp';
let atlasLoaded=null;
function atlasRelease(){
 if(atlasLoaded){atlasLoaded.image.onload=null;atlasLoaded.image.onerror=null}
 atlasLoaded=null;
}
function atlasBackdrop(t){
 if(t.photo)return t.photo;
 if(!atlasLoaded||atlasLoaded.map!==t.map){
  atlasRelease();
  const image=new Image(),entry={image,map:t.map,ok:false};
  atlasLoaded=entry;
  image.decoding='async';
  image.onload=()=>{if(atlasLoaded===entry){entry.ok=true;if(tab===9&&ring.map===entry.map)ringDraw()}};
  image.onerror=()=>{if(atlasLoaded===entry){entry.error=true;ringDraw()}};
  image.src=atlasOrigin+'atlas'+t.map+'.webp';
 }
 return atlasLoaded.ok?atlasLoaded.image:null;
}
function atlasLabels(c,t,xy,scale){
 const data=atlasData[t.map];
 if(t.consoles){
  c.save();c.lineWidth=1.6;
  for(const p of data.consoles){
   const [x,y]=xy(p);if(x<0||x>600||y<0||y>500)continue;
   c.fillStyle='#07241c';c.strokeStyle='#66ffba';c.beginPath();c.arc(x,y,7,0,2*Math.PI);c.fill();c.stroke();
   c.beginPath();c.arc(x,y,3,0,2*Math.PI);c.stroke();
  }
  c.restore();
 }
 if(t.names===false)return;
 c.save();
 const px=scale*ringSize<690?12:14;
 c.font='bold '+px+'px "Microsoft YaHei UI",sans-serif';c.textAlign='center';c.textBaseline='middle';
 c.lineJoin='round';c.lineWidth=3.6;c.strokeStyle='#080b13f0';c.fillStyle='#fcf8ed';
 const used=t.consoles?data.consoles.map(p=>[...xy(p),8]):[];
 for(const [X,Y,cn,en] of data.places){
  let [x,y]=xy([X,Y]);
  const label=t.english?en:cn,w=c.measureText(label).width/2;
  if(x-w<4||x+w>596||y<12||y>486||x-w<168&&y<58||x+w>552&&y<60)continue;
  y=[y,y-18,y+18].find(q=>q>=12&&q<487&&!used.some(([u,v,h])=>Math.abs(x-u)<h+w+3&&Math.abs(q-v)<px+4));
  if(y===undefined)continue;
  used.push([x,y,w]);c.strokeText(label,x,y);c.fillText(label,x,y);
 }
 c.restore();
}
function nearestPoi(p){
 if(!p)return '';
 const found=atlasData[ring.map].places.reduce((prev,item)=>ringDist(p,item)<ringDist(p,prev)?item:prev);
 return ringDist(p,found)<2700?found[ring.english?3:2]+'附近':'';
}
function atlasTools(t,sampled){
 const toggle=(key,label,on)=>`<button type="button" data-act="ring-layer" data-v="${key}" class="rnToggle" aria-pressed="${!!on}">${label}</button>`;
 return `<div class="between wrap rnTools"><div class="row wrap">${toggle('names','地名',t.names!==false)}${toggle('consoles','探圈台',t.consoles)}${sampled?toggle('heat','圈型热图',t.heat):''}${t.names!==false?toggle('english','EN',t.english):''}</div>
 <div class="row">${btn('ring-mag','−','','soft sm',-1,'缩小')}${btn('ring-mag','复位','','text',0,'恢复全图')}${btn('ring-mag','＋','','soft sm',1,'放大')}</div></div>`;
}
function atlasZoom(t,amount,pos=[300,250]){
 if(!amount){t.free=null;t.zoom=false;ringPage();return}
 const [x,y,k]=t.proj,scale=Math.max(492/ringSize,Math.min(6250/ringSize,k*amount));
 if(scale<=492/ringSize){t.free=null;t.zoom=false}
 else t.free=[pos[0]-(pos[0]-x)*scale/k,pos[1]-(pos[1]-y)*scale/k,scale];
 ringDraw();
}
function atlasGestures(canvas,t){
 const coord=e=>{const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)/b.width*600,(e.clientY-b.top)/b.height*500]};
 let drag=null,shifted=false;
 canvas.onwheel=e=>{e.preventDefault();atlasZoom(t,e.deltaY<0?1.24:1/1.24,coord(e))};
 canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  shifted=false;drag={p:coord(e),view:t.proj};canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag)return;
  const p=coord(e),dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];
  if(!shifted&&Math.hypot(dx,dy)<4)return;
  shifted=true;t.free=[drag.view[0]+dx,drag.view[1]+dy,drag.view[2]];
  canvas.style.cursor='grabbing';ringDraw();
 };
 canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;canvas.style.cursor=''};
 canvas.addEventListener('click',e=>{if(shifted){shifted=false;e.stopImmediatePropagation()}},true);
}
function atlasAction(a,v){
 if(!allowReview())return;
 const t=ring;
 if(a==='ring-open'){
  const m=+v;
  if(t.map!==m){t.photo?.close();t.photo=null}
  t.mode=1;t.map=m;t.wide=false;ringNew(0,false);go(9);return;
 }
 if(a==='ring-wide'){t.wide=!t.wide;ringPage();return}
 if(a==='ring-mag')return atlasZoom(t,+v===0?0:+v>0?1.5:1/1.5);
 if(a==='ring-layer'){
  if(v==='names')t.names=t.names===false;
  else if(['consoles','heat','english'].includes(v))t[v]=!t[v];
  ringPage();
 }
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&tab===9&&ring.wide&&!modal.open){e.preventDefault();atlasAction('ring-wide')}
});

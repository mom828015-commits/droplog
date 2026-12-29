// Read only the five bright counters in a recording of a range session.
// Coordinates use a 1280-wide reference. The dim previous column is never scored.
// All glyphs below are mathematical strokes in an 8-unit box, no font or atlas.
const cols=[-254,-142.25,-27,88.5,201.5],clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const shapes=[
 [7.4,'1.45,1.5 2.15,.72 5.15,.72 5.94,1.45 5.94,6.55 5.18,7.31 2.21,7.31 1.45,6.55 1.45,1.5'],
 [4.0,'.95,.69 2.62,.69 2.62,7.46'],
 [6.5,'1.2,1.6 1.8,.68 4.7,.68 5.38,1.29 5.38,2.78 1.24,6.54 1.24,7.32 5.46,7.32'],
 [6.5,'1.19,.64 5.16,.64 2.72,3.54 4.54,3.54 5.32,4.36 5.32,6.66 4.68,7.35 1.87,7.35 1.18,6.6 1.18,5.95'],
 [6.8,'4.49,7.46 4.49,.63 3.87,.63 .95,5.24 .95,5.57 5.83,5.57'],
 [6.7,'5.37,.66 1.38,.66 1.38,3.59 4.78,3.59 5.42,4.28 5.42,6.61 4.74,7.29 1.92,7.29 1.22,6.57 1.22,6.11'],
 [6.9,'5.54,1.80 5.54,1.39 4.94,.68 2.04,.68 1.33,1.42 1.33,6.55 2.05,7.3 4.92,7.3 5.57,6.59 5.57,4.65 4.9,3.96 1.36,3.96'],
 [6.1,'.93,.71 5.23,.71 2.03,7.48'],
 [6.9,'1.36,1.45 2.08,.71 4.9,.71 5.5,1.45 5.5,3.04 4.78,3.83 5.65,4.57 5.65,6.59 4.93,7.33 1.99,7.33 1.21,6.59 1.21,4.57 2.04,3.83 1.36,3.04 1.36,1.45|2,3.83 4.85,3.83'],
 [6.9,'1.35,6.35 1.35,6.49 2.07,7.29 4.91,7.29 5.56,6.54 5.56,1.49 4.91,.69 2.03,.69 1.3,1.38 1.3,3.5 2.01,4.24 5.56,4.24'],
 [2.75,'1.38,6.98 1.38,7.53'],
 [8.15,'1.4,.78 3.19,.78 3.19,3.4 1.4,3.4 1.4,.78|5.04,4.62 6.8,4.62 6.8,7.28 5.04,7.28 5.04,4.62|2.32,7.47 5.77,.56'],
 [2.65,'1.48,6.84 1.12,8.32']
].map(([w,p],id)=>{
 const segments=[];
 for(const line of p.split('|')){
  let start=null;
  for(const pt of line.split(' ')){
   const [x,y]=pt.split(',').map(Number);
   if(start){
    const [a,b]=start,u=x-a,v=y-b,d=u*u+v*v;
    segments.push([a,b,u,v,d,id===11?.47:Math.abs(u)>Math.abs(v)*1.5?.62:.73]);
   }
   start=[x,y];
  }
 }
 return {id,w,segments};
});
function ink(g,x,y){
 let res=0;
 for(const [a,b,u,v,d,r] of g.segments){
  const t=clamp(((x-a)*u+(y-b)*v)/d,0,1),dx=x-a-t*u,dy=y-b-t*v;
  res=Math.max(res,clamp(.5+(r-Math.sqrt(dx*dx+dy*dy))*1.15,0,1));
 }
 return res;
}
const variants=shapes.map(g=>{
 const out=[];
 for(let w=Math.round(g.w*2)-2;w<=Math.round(g.w*2)+2;w++){
  if(w<4)continue;
  for(const shift of [-.35,0,.35]){
   const vec=new Float32Array(w*8);
   for(let x=0;x<w;x++)for(let y=0;y<8;y++)vec[x*8+y]=ink(g,(x+.5)*g.w/w+shift,y+.5);
   out.push({w,vec,cost:((w*.5-g.w)**2*.32+shift*shift*.48),id:g.id});
  }
 }
 return out;
});
const digits=variants.slice(0,10).flat();
function readWord(data,mid,percent){
 const width=data.length/8;
 let l=width,r=0;
 for(let x=0;x<width;x++){
  let m=0;
  for(let y=0;y<8;y++)m=Math.max(m,data[x*8+y]);
  if(m>.64){l=Math.min(x,l);r=x+1}
 }
 if(r-l<(percent?37:3)||Math.abs(mid-(l+r)*.5)>3.2)return;
 const cache=new Map();
 function match(start,group){
  const key=(start<<4)+group;
  if(cache.has(key))return cache.get(key);
  const results=[],opts=group===0?digits:variants[group];
  for(const {id,w,vec,cost} of opts){
   if(start+w>width)continue;
   let error=cost;
   for(let j=0,k=start*8;j<vec.length;j++){
    const e=vec[j]-data[k+j];error+=e*e;
   }
   if(id===6||id===9)error+=.92;
   const old=results[w],row={id,error,w};
   if(!old||old.error>error){
    if(old)row.other=old.id===id?old.other:old.error;
    results[w]=row;
   }else if(old.id!==id&&!(old.other<=error))old.other=error;
  }
  const ret=results.filter(Boolean);cache.set(key,ret);return ret;
 }
 let best;
 for(let n=1;n<=(percent?3:6);n++){
  if(percent&&n===3&&r-l<62)continue;
  let pattern=Array(n).fill(0);
  if(percent)pattern.push(10,0,0,11);
  else if(n>3)pattern.splice(n-3,0,12);
  const min=pattern.reduce((v,d)=>v+(d?shapes[d].w:3.25)*2,0);
  const max=pattern.reduce((v,d)=>v+(d?shapes[d].w:7.75)*2,0);
  if(r-l+5<min||r-l-1>max)continue;
  let states=[];
  for(let x=Math.max(0,l-3);x<=l;x++)states[x]={cost:(x-l+1)**2*.22,word:'',weak:1};
  for(const part of pattern){
   const next=[];
   for(let x=0;x<states.length;x++){
    const st=states[x];if(!st)continue;
    for(const {id,error,w,other} of match(x,part)){
     const end=x+w,cost=st.cost+error;
     if(end>r+4||next[end]?.cost<=cost)continue;
     next[end]={word:st.word+(id<10?id:id===10?'.':''),cost,weak:Math.min(st.weak,other==null?1:(other-error)/5)};
    }
   }
   states=next;
  }
  for(let x=r;x<states.length;x++){
   const st=states[x];if(!st||/^0\d/.test(st.word))continue;
   const cost=st.cost+(x-r-1)**2*.22;
   if(!best||best.cost>cost)best={...st,cost,value:Number(st.word),error:cost/((r-l+2)*8)};
  }
 }
 return best;
}
// Luminance buffer contains the cropped top centre only. Units are in source pixels.
export function readStrip(bytes,width,height,scale,debug=false){
 if(!Number.isFinite(scale)||scale<.62||!Number.isInteger(width)||!Number.isInteger(height)||bytes.length!==width*height)return null;
 const anchors=cols.map(x=>Math.round(width/2+x*scale)),half=Math.round(22*scale);
 if(anchors[0]<half||anchors[4]+half>=width)return null;
 const rows=[];
 for(let y=0;y<height;y++){
  let lit=0;
  for(const cx of anchors){
   let bright=0;
   for(let x=cx-half;x<cx+half;x++)if(bytes[y*width+x]>185)bright++;
   if(bright>=Math.max(1,Math.floor(scale)))lit++;
  }
  rows.push(lit>=4);
 }
 for(let i=0;i<height;i++){
  if(!rows[i])continue;
  const top=i;
  while(rows[i])i++;
  const h=i-top;
  if(h<5.6*scale||h>9.65*scale||top<1||i>=height-1)continue;
  const read=[];
  for(let j=0;j<cols.length;j++){
   const cx=width/2+cols[j]*scale,vec=new Float32Array(88*8);
   for(let x=0;x<88;x++){
    const sx=cx+(x-43.5)*scale*.5-.5,ix=Math.floor(sx),fx=sx-ix;
    for(let y=0;y<8;y++){
     const sy=top+(y+.5)*h/8-.5,iy=Math.floor(sy),fy=sy-iy,b=iy*width+ix;
     const a=bytes[b]*(1-fx)+bytes[b+1]*fx,z=bytes[b+width]*(1-fx)+bytes[b+1+width]*fx;
     vec[x*8+y]=clamp((a+(z-a)*fy-86)/154,0,1);
    }
   }
   read.push(readWord(vec,44,j===4));
  }
  const raw=read.map(x=>x?.value),error=Math.max(...read.map(x=>x?.error??1)),weak=Math.min(...read.map(x=>x?.weak??0));
  if(debug)return {top,h,raw,error,weak,errors:read.map(x=>+(x?.error??1).toFixed(3))};
  if(error<.11&&raw[4]<=100)return {raw,error,weak};
 }
 return null;
}

// A displayed percent has a rounding interval. Return an integer only if there
// is one possible hit count and the last decimal agrees with the HUD.
export function inferHits(shots,rate){
 if(!Number.isSafeInteger(shots)||shots<0||shots>999999||!Number.isFinite(rate)||rate<0||rate>100)return null;
 if(!shots)return rate===0?0:null;
 const key=Math.round(rate*100);
 if(Math.abs(rate*100-key)>1e-6)return null;
 const n=Math.round(key*shots/10000);
 const fits=h=>h>=0&&h<=shots&&Math.abs(h*10000-key*shots)<=shots*.5+.000001;
 return fits(n)&&!fits(n-1)&&!fits(n+1)?n:null;
}
export function parseCounters(raw){
 if(!Array.isArray(raw)||raw.length!==5||!raw.slice(0,4).every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999999))return null;
 const [shots,damage,heads,kills,rate]=raw,hits=inferHits(shots,rate);
 if(hits===null||!shots&&(damage||heads||kills))return null;
 return {shots,damage,heads,kills,rate,hits};
}
export function difference(start,end){
 const a=parseCounters(start),b=parseCounters(end);
 if(!a||!b)return {issue:'检查五项读数。命中率需填两位小数，并与射击数对应。'};
 const result={};
 for(const k of ['shots','hits','damage','heads','kills']){
  result[k]=b[k]-a[k];if(result[k]<0)return {issue:'计数回退。请在同一次重置内标记起点和终点。'};
 }
 if(!result.shots)return {issue:'两帧间没有新增射击。请调整起点或终点。'};
 if(result.hits>result.shots)return {issue:'命中数超过新增射击数。请避开子弹在途或结算中的画面。'};
 return {...result,rate:result.hits*100/result.shots};
}
function same(p,q){return p.every((v,i)=>q[i]===v)}
// Deliberately conservative. A single transitional frame cannot define a
// boundary, and a verified reset breaks the series instead of mixing totals.
export function periods(samples){
 const stable=[];let current;
 for(const s of samples.slice().sort((a,b)=>a.time-b.time)){
  if(!Number.isFinite(s.time)||s.time<0||!parseCounters(s.raw))continue;
  if(current&&same(s.raw,current.raw)&&s.time-current.to<=12){
   if(s.time-current.to<.09)continue;
   current.count++;current.to=s.time;
  }else{
   current={from:s.time,to:s.time,count:1,raw:s.raw.slice()};stable.push(current);
  }
 }
 const groups=[];let run;
 for(const frame of stable.filter(s=>s.count>=2)){
  const tail=run?.[run.length-1];
  if(tail&&same(tail.raw,frame.raw)){
   tail.to=frame.to;tail.count+=frame.count;continue;
  }
  // More rounds but fewer hits can still indicate a reset between samples.
  const prev=tail&&parseCounters(tail.raw),next=parseCounters(frame.raw);
  if(!prev||['shots','hits','damage','heads','kills'].some(k=>next[k]<prev[k])||
     next.hits-prev.hits>next.shots-prev.shots){
   run=[];groups.push(run);
  }
  run.push(frame);
 }
 return groups.map(points=>{
  const start=points[0],end=points[points.length-1],delta=difference(start.raw,end.raw);
  return {start,end,delta,points};
 });
}
export function checkpoints(a,b){
 if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b-a<.6)return [];
 const d=b-a,span=Math.min(d/6,.38),all=new Set();
 const add=t=>{if(t>=a&&t<=b)all.add(Math.round(t*1000)/1000)};
 for(const x of [0,1,2,3,4,6,8,10]){add(a+x*span);add(b-x*span)}
 const steps=Math.max(2,Math.min(22,Math.floor(d/4)));
 for(let n=1;n<steps;n++){
  const c=a+d*n/steps;add(c);add(c+span);
 }
 const points=[];
 for(const t of [...all].sort((x,y)=>x-y))if(!points.length||t-points.at(-1)>=.095)points.push(t);
 return points;
}
export function reading(video,canvas,source=null){
 const w=video.videoWidth,h=video.videoHeight;
 if(w<800||h<400)return null;
 const ratio=w/h;
 const widths=[w,...(Math.abs(ratio-16/9)>.04?[h*16/9]:[])];
 for(const span of widths){
  if(span*.48>w)continue;
  const k=Math.min(1,2560/span),scale=k*span/1280;
  const dw=Math.round(600*scale),dh=Math.round(70*scale),sw=dw/k,sh=dh/k;
  const sy=Math.max(0,Math.round((h-span*9/16)*.5));
  for(const pos of sy>h*.02?[0,sy]:[0]){
   if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh}
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(video,Math.round((w-sw)*.5),Math.round(pos+10*scale/k),sw,sh,0,0,dw,dh);
   const data=ctx.getImageData(0,0,dw,dh).data,buf=new Uint8Array(dw*dh);
   for(let i=0;i<buf.length;i++)buf[i]=(data[i*4]*3+data[i*4+1]*6+data[i*4+2])*.1;
   const result=readStrip(buf,dw,dh,scale);
   if(result&&result.error<.08&&parseCounters(result.raw)){
    if(source)source(canvas);return result.raw;
   }
  }
 }
 return null;
}

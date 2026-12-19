// The worker contains only these static local math functions. Never compile text from
// files, cards, WebView messages, or URLs. It only sees image pixels and cached anchors.
const visionJobs=new Set();
let visionWorkerCount=0,visionFallbackCount=0;
let idleVisionWorker=null,visionRetire=0;
function retireVisionWorker(){
 clearTimeout(visionRetire);visionRetire=0;
 if(idleVisionWorker){idleVisionWorker.terminate();idleVisionWorker=null}
}
function stopVision(){
 retireVisionWorker();
 for(const job of [...visionJobs])job();
}
// path 0 checks all ratios for explicit map imports. During batch intake
// check the native ratio first, reserving stretched-map work for unclear images.
function visionAnalyze(bitmap,templates,path=0){
 // Score panels and menus often consist almost entirely of one flat color.
 // A full-size reference map must contain texture over a much larger area.
 const grid=visionPixels(bitmap,144,90),bins=new Uint16Array(64);
 let peak=0,edges=0;
 for(let i=0;i<grid.length;i+=4){
  const y=(grid[i]+grid[i+1]*2+grid[i+2])>>4;
  const n=++bins[y];if(n>peak)peak=n;
  if(i>=576){
   const d=Math.abs((grid[i]-grid[i-576])+2*(grid[i+1]-grid[i-575])+(grid[i+2]-grid[i-574]));
   if(d>=24)edges++;
  }
 }
 // A plain gradient with a few lines of text also has very few local edges.
 if(peak>144*90*.937||edges<144*89*.021)return null;
 const normal=path!==2&&visionLocate(bitmap,templates);
 if(normal)return {loc:normal,scan:visionScan(bitmap,normal)};
 // Some screenshots have been rescaled from a different game aspect ratio.
 // Only accept a new alignment if a real arc as well as the reference map matches.
 const ratio=bitmap.width/bitmap.height;
 if(ratio<1.18||ratio>3.5)return null;
 const candidates=[16/9,16/10,4/3,21/9].filter(x=>Math.abs(x-ratio)>.04&&Math.max(x,ratio)/Math.min(x,ratio)<1.5);
 if(path===1)return candidates.length?{defer:true}:null;
 for(const target of candidates.sort((a,b)=>Math.abs(a-ratio)-Math.abs(b-ratio))){
  const c=new OffscreenCanvas(Math.round(bitmap.height*target),bitmap.height);
  c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);
  const p=visionLocate(c,templates);
  if(!p||p.score<.24)continue;
  const scan=visionScan(c,p);
  if(!scan.choices.length)continue;
  const fx=bitmap.width/c.width;
  return {loc:{...p,x:p.x*fx,w:p.size*fx,h:p.size},scan:{...scan,stretched:true}};
 }
 return null;
}
function visionScript(){
 const radii=maps.map((_,m)=>Array.from({length:ringStages(m)},(_,i)=>ringBaseSize(m,i)));
 return [
  "'use strict';const document={createElement:()=>new OffscreenCanvas(1,1)};",
  `const sizes=${JSON.stringify(radii)},ringBaseSize=(m,s)=>sizes[m][s],ringStages=m=>sizes[m].length;`,
  `const visionN=${visionN},visionGrid=${visionGrid},visionSizes=${JSON.stringify(visionSizes)},ringSize=${ringSize},visionAngles=${JSON.stringify(visionAngles)};`,
  `const ringDist=${ringDist},ringInside=${ringInside};`,
  ...[visionPixels,visionGradient,visionScore,visionLocate,visionMask,visionFit,visionScan,visionAnalyze].map(f=>f.toString()),
  'let references;onmessage=e=>{const {bitmap,templates,path}=e.data;if(templates)references=templates;try{postMessage(visionAnalyze(bitmap,references,path))}finally{bitmap.close()}}'
 ].join('\n');
}
async function locateAndRead(image,active=()=>true,path=0){
 const templates=await visionLoad();
 if(!active())return null;
 const ratio=Math.min(1,2080/Math.max(image.width,image.height));
 const bitmap=await createImageBitmap(image,{resizeWidth:Math.max(1,Math.round(image.width*ratio)),resizeHeight:Math.max(1,Math.round(image.height*ratio)),resizeQuality:'high'});
 if(!active()){bitmap.close();return null}
 const fx=image.width/bitmap.width,fy=image.height/bitmap.height;
 let worker,url,stop,result,initialized=false,reusable=false;
 try{
  if(idleVisionWorker){
   worker=idleVisionWorker;idleVisionWorker=null;initialized=true;
   clearTimeout(visionRetire);visionRetire=0;
  }else{
   url=URL.createObjectURL(new Blob([visionScript()],{type:'text/javascript'}));
   worker=new Worker(url);
  }
  result=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{stop();},12000);
   const settle=(cb,value)=>{clearTimeout(timer);cb(value)};
   stop=()=>settle(resolve,null);
   visionJobs.add(stop);
   worker.onmessage=e=>{visionWorkerCount++;reusable=true;settle(resolve,e.data)};
   worker.onerror=e=>{e.preventDefault();settle(reject,new Error('本地识别线程不可用'))};
   try{worker.postMessage({bitmap,path,templates:initialized?null:templates},[bitmap])}catch(e){settle(reject,e)}
  });
 }catch{
  if(!active())return null;
  visionFallbackCount++;
  // WebView installations without worker support keep the existing recognition path.
  const loc=visionLocate(image,templates);
  return loc?{loc,scan:visionScan(image,loc)}:null;
 }finally{
  if(stop)visionJobs.delete(stop);
  if(worker&&reusable&&!idleVisionWorker&&active()&&gamePresent===false){
   worker.onmessage=worker.onerror=null;idleVisionWorker=worker;
   visionRetire=setTimeout(retireVisionWorker,6500);
  }else worker?.terminate();
  if(url)URL.revokeObjectURL(url);bitmap.close();
 }
 if(!active()||!result)return null;
 if(result.defer)return result;
 const {loc,scan}=result;
 return {loc:{...loc,x:loc.x*fx,y:loc.y*fy,w:(loc.w||loc.size)*fx,h:(loc.h||loc.size)*fy,size:loc.size*fy},scan};
}
async function mapPhoto(img,loc){
 const c=document.createElement('canvas');c.width=c.height=1280;
 c.getContext('2d').drawImage(img,loc.x,loc.y,loc.w||loc.size,loc.h||loc.size,0,0,1280,1280);
 return await createImageBitmap(c);
}

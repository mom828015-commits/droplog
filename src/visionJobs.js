// The worker contains only these static local math functions. Never compile text from
// files, cards, WebView messages, or URLs. It only sees image pixels and cached anchors.
const visionJobs=new Set();
let visionWorkerCount=0,visionFallbackCount=0;
function stopVision(){
 for(const job of [...visionJobs])job();
}
function visionAnalyze(bitmap,templates){
 const normal=visionLocate(bitmap,templates);
 if(normal)return {loc:normal,scan:visionScan(bitmap,normal)};
 // Some screenshots have been rescaled from a different game aspect ratio.
 // Only accept a new alignment if a real arc as well as the reference map matches.
 const ratio=bitmap.width/bitmap.height;
 if(ratio<1.18||ratio>3.5)return null;
 const candidates=[16/9,16/10,4/3,21/9].filter(x=>Math.abs(x-ratio)>.04&&Math.max(x,ratio)/Math.min(x,ratio)<1.5);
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
  'onmessage=e=>{const {bitmap,templates}=e.data;try{postMessage(visionAnalyze(bitmap,templates))}finally{bitmap.close()}}'
 ].join('\n');
}
async function locateAndRead(image,active=()=>true){
 const templates=await visionLoad();
 if(!active())return null;
 const ratio=Math.min(1,2304/Math.max(image.width,image.height));
 const bitmap=await createImageBitmap(image,{resizeWidth:Math.max(1,Math.round(image.width*ratio)),resizeHeight:Math.max(1,Math.round(image.height*ratio)),resizeQuality:'high'});
 if(!active()){bitmap.close();return null}
 const fx=image.width/bitmap.width,fy=image.height/bitmap.height;
 let worker,url,stop,result;
 try{
  url=URL.createObjectURL(new Blob([visionScript()],{type:'text/javascript'}));
  worker=new Worker(url);
  result=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{stop();},12000);
   const settle=(cb,value)=>{clearTimeout(timer);cb(value)};
   stop=()=>settle(resolve,null);
   visionJobs.add(stop);
   worker.onmessage=e=>{visionWorkerCount++;settle(resolve,e.data)};
   worker.onerror=e=>{e.preventDefault();settle(reject,new Error('本地识别线程不可用'))};
   try{worker.postMessage({bitmap,templates},[bitmap])}catch(e){settle(reject,e)}
  });
 }catch{
  if(!active())return null;
  visionFallbackCount++;
  // WebView installations without worker support keep the existing recognition path.
  const loc=visionLocate(image,templates);
  return loc?{loc,scan:visionScan(image,loc)}:null;
 }finally{
  if(stop)visionJobs.delete(stop);worker?.terminate();if(url)URL.revokeObjectURL(url);bitmap.close();
 }
 if(!active()||!result)return null;
 const {loc,scan}=result;
 return {loc:{...loc,x:loc.x*fx,y:loc.y*fy,w:(loc.w||loc.size)*fx,h:(loc.h||loc.size)*fy,size:loc.size*fy},scan};
}
async function mapPhoto(img,loc){
 const c=document.createElement('canvas');c.width=c.height=1280;
 c.getContext('2d').drawImage(img,loc.x,loc.y,loc.w||loc.size,loc.h||loc.size,0,0,1280,1280);
 return await createImageBitmap(c);
}

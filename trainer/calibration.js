// Offline camera measurements. Only in-memory luminance and numeric results.
// No screen capture, network calls, controller access or system input.
import {viewFov,resolution,isLong,optics} from './sights.js';
const median=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length&1?s[m]:(s[m-1]+s[m])*.5};
const bounded=(x,a,b)=>Math.max(a,Math.min(b,x));
const degree=180/Math.PI;
function plane(w,h){
 return {w,h,g:new Uint8Array(w*h)};
}
function pyramid(w,h){
 return [plane(w,h),plane(w/2,h/2),plane(w/4,h/4)];
}
function down(a,b){
 const u=a.g,v=b.g,n=a.w;
 let k=0;
 for(let j=0;j<u.length;j+=2*n)for(let i=j;i<j+n;i+=2)v[k++]=(u[i]+u[i+1]+u[i+n]+u[i+n+1]+2)>>2;
}
// Reject the temporal HUD, weapon silhouette, frame and reticle. Sample a
// spatial grid so a moving bot cannot dominate the solution.
function points(a,op){
 const {g,w,h}=a,out=[];
 const round=op===9||op===3,wide=op===1||op===2,high=isLong(op);
 const radius=high?.46:.55;
 for(let y=48;y<=h-48;y+=16)for(let x=32;x<=w-32;x+=16){
  const sx=Math.abs(x-w/2)/h,sy=(y-h/2)/h,r=Math.hypot(sx,sy);
  if(sx>.59||sy>.24||sy>.035&&sx<.33||r<.047||high&&r>radius||
     round&&r>.177&&r<.34||wide&&sx>.163&&sx<.31&&sy>-.20||
     (op===8||op===14||op===15)&&r>.098&&r<.24)continue;
  let best=50,bx,by;
  for(let j=y-4;j<=y+4;j+=4)for(let i=x-4;i<=x+4;i+=4){
   let a=0,b=0,c=0;
   const at=j*w+i;
   for(let q=at-2*w;q<=at+2*w;q+=w)for(let k=q-2;k<=q+2;k++){
    const dx=g[k+1]-g[k-1],dy=g[k+w]-g[k-w];
    a+=dx*dx;b+=dx*dy;c+=dy*dy;
   }
   const e=(a*c-b*b)/(1+a+c);
   if(e>best){best=e;bx=i;by=j}
  }
  if(best>50)out.push([bx,by]);
 }
 return out;
}
function track(prev,next,x,y,tmp){
 let u=0,v=0,quality=0;
 for(let l=2;l>=0;l--){
  const a=prev[l].g,b=next[l].g,w=prev[l].w,h=prev[l].h;
  const X=x>>l,Y=y>>l,r=l===2?3:4;
  if(l===2){
   let best=1e9;
   for(let j=-2;j<=2;j++)for(let i=Math.max(-10,r-X);i<=Math.min(10,w-1-r-X);i++){
    let diff=0;
    for(let n=(Y-2)*w+X;n<=(Y+2)*w+X;n+=w){
     for(let z=n-2;z<=n+2;z++)diff+=Math.abs(a[z]-b[z+j*w+i]);
    }
    if(diff<best){best=diff;u=i;v=j}
   }
  }else{u*=2;v*=2}
  let aa=0,ab=0,bb=0,k=0;
  for(let j=(Y-r)*w+X;j<=(Y+r)*w+X;j+=w)for(let p=j-r;p<=j+r;p++){
   const dx=(a[p+1]-a[p-1])*.5,dy=(a[p+w]-a[p-w])*.5;
   aa+=dx*dx;ab+=dx*dy;bb+=dy*dy;tmp[k++]=dx;tmp[k++]=dy;
  }
  const det=aa*bb-ab*ab;
  if(det<=.5)return;
  for(let t=0;t<7;t++){
   const i=Math.floor(u),j=Math.floor(v);
   if(X+i<r||Y+j<r||X+i>=w-1-r||Y+j>=h-1-r)return;
   const f=u-i,g=v-j,b0=(1-f)*(1-g),b1=f*(1-g),b2=(1-f)*g,b3=f*g;
   let da=0,db=0,sum=0;
   k=0;
   for(let n=(Y-r)*w+X;n<=(Y+r)*w+X;n+=w)for(let p=n-r;p<=n+r;p++){
    const z=p+j*w+i;
    const e=a[p]-b[z]*b0-b[z+1]*b1-b[z+w]*b2-b[z+w+1]*b3;
    da+=tmp[k++]*e;db+=tmp[k++]*e;sum+=Math.abs(e);
   }
   const du=(bb*da-ab*db)/det,dv=(aa*db-ab*da)/det;
   if(!Number.isFinite(du+dv)||Math.abs(du)+Math.abs(dv)>6)return;
   u+=du;v+=dv;quality=sum/((1+2*r)**2);
   if(du*du+dv*dv<.0002)break;
  }
 }
 if(quality>18||Math.abs(u)<.47||Math.abs(v)>Math.abs(u)*1.25+2)return;
 return [u,v];
}
// Fit both flow components to the three parameters of a rotation.
// A and B are center displacements, C accounts for the elevation of the view.
function fit(q){
 let a=0,b=0,c=0,d=0,e=0,f=0,x=0,y=0,z=0;
 for(const [u,v,h,k,l,m,n] of q){
  a+=h*h+k*k;b+=h*k+k*l;c+=h*m+k*n;
  d+=k*k+l*l;e+=k*m+l*n;f+=m*m+n*n;
  x+=h*u+k*v;y+=k*u+l*v;z+=m*u+n*v;
 }
 const det=a*(d*f-e*e)+b*(c*e-b*f)+c*(b*e-c*d);
 if(Math.abs(det)<1e-7)return;
 const A=((d*f-e*e)*x+(c*e-b*f)*y+(b*e-c*d)*z)/det;
 const B=((c*e-b*f)*x+(a*f-c*c)*y+(b*c-a*e)*z)/det;
 const C=((b*e-c*d)*x+(b*c-a*e)*y+(a*d-b*b)*z)/det;
 return [A,B,C];
}
function estimate(prev,next,f,op,tmp){
 const src=prev[0],pts=points(src,op),q=[];
 for(const [x,y] of pts){
  const s=track(prev,next,x,y,tmp);if(!s)continue;
  const [u,v]=s,dx=(x+.5-src.w/2+u*.5)/f,dy=(y+.5-src.h/2+v*.5)/f;
  q.push([u,v,1+dx*dx,dx*dy,1+dy*dy,dy,-dx]);
 }
 if(q.length<9||q.length<.18*pts.length)return;
 const med=median(q.map(p=>p[0]/p[2]));
 let good=q.filter(p=>Math.abs(p[0]/p[2]-med)<Math.max(1.3,.40*Math.abs(med)));
 for(let iteration=0;iteration<4;iteration++){
  if(good.length<8||good.length<q.length*.38)return;
  const result=fit(good);
  if(!result)return;
  const [A,B,C]=result;
  const residue=q.map(([u,v,h,k,l,m,n])=>Math.hypot(u-A*h-B*k-C*m,v-A*k-B*l-C*n));
  const cutoff=bounded(2.75*median(residue),.36,1.85);
  if(iteration===3){
   if(Math.abs(B)>Math.abs(A)*.45||Math.abs(C)>Math.abs(A)*.65||!Number.isFinite(A+B+C))return;
   const turn=-Math.sign(A)*2*Math.atan(.5*Math.hypot(A,C)/f)*degree;
   return {turn,points:good.length,err:median(residue.filter(v=>v<cutoff))};
  }
  good=q.filter((p,i)=>residue[i]<=cutoff);
 }
}
export class Sweep {
 constructor(c,ads,width,height){
  const [rw,rh]=resolution(c),ratio=rw&&rh?rw/rh:width/height;
  if(!(ratio>=.65&&ratio<=5.4))throw Error('画幅无效');
  const h=240,w=bounded(Math.round(h*ratio/4)*4,156,1296);
  this.width=w;this.height=h;this.f=h*.5/Math.tan(viewFov(c,ads?1:0)*Math.PI/360);
  this.optic=ads?c.optic:-1;
  this.prev=pyramid(w,h);this.next=pyramid(w,h);this.tmp=new Float32Array(162);
  this.frames=[];this.time=null;this.start=null;
 }
 feed(raw,seconds){
  const {width:w,height:h}=this;
  if(!Number.isFinite(seconds)||this.time!=null&&seconds<=this.time)return;
  const g=this.next[0].g;
  if(raw.length===w*h)g.set(raw);
  else if(raw.length===w*h*4){
   for(let i=0,k=0;i<g.length;i++,k+=4)g[i]=(raw[k]*54+raw[k+1]*183+raw[k+2]*19+128)>>8;
  }else throw Error('画面尺寸变化，请重新选择录像');
  down(this.next[0],this.next[1]);down(this.next[1],this.next[2]);
  if(this.time!==null){
   const dt=seconds-this.time;
   const result=dt<=.06?estimate(this.prev,this.next,this.f,this.optic,this.tmp):null;
   this.frames.push({dt,time:seconds-this.start,turn:result?.turn??NaN,points:result?.points??0});
  }else this.start=seconds;
  this.time=seconds;
  const before=this.prev;this.prev=this.next;this.next=before;
 }
 result(){
  const reject=reason=>({ok:false,reason});
  const a=this.frames;
  if(a.length<24||a.at(-1).time<1.05)return reject('有效片段不足 2 秒。请前移取样起点。');
  const windows=[];
  for(let i=0;i<a.length;){
   const begin=a[i].time-a[i].dt,group=[];let end=begin;
   while(i<a.length&&end<begin+.19){end=a[i].time;group.push(a[i++])}
   const valid=group.filter(v=>Number.isFinite(v.turn)&&v.points>=8);
   let span=0,turn=0;
   for(const v of valid){span+=v.dt;turn+=v.turn}
   if(span<.135||span<(end-begin)*.7||valid.length<4)continue;
   windows.push({rate:turn/span,span,turn,begin,end,count:valid.length});
  }
  if(windows.length<5)return reject('画面特征不足。请选取包含建筑轮廓、无切镜或枪口火光的片段。');
  const med=median(windows.map(v=>v.rate));
  const steady=windows.filter(v=>Math.abs(v.rate-med)<Math.abs(med)*.075);
  const seconds=steady.reduce((s,v)=>s+v.span,0);
  if(steady.length<windows.length*.68||seconds<.93||seconds<a.at(-1).time*.50)return reject('转速波动较大。请选取满杆加速结束后的匀速片段。');
  const rate=Math.abs(steady.reduce((s,v)=>s+v.turn,0)/seconds);
  if(!Number.isFinite(rate)||rate<3||rate>820)return reject('未检测到稳定转向。取样期间请保持水平、单向满杆。');
  return {ok:true,rate,seconds,frames:steady.reduce((s,v)=>s+v.count,0),direction:med>0?'右':'左'};
 }
}

// No File or object URL leaves this dialog. Video is muted and only the
// selected few seconds are decoded. The app stores a scalar on confirmation.
import {steady} from './loadout.js';
import {timing,pickFile} from './settings.js';
const clock=t=>{const ticks=Math.round(t*100);return Math.floor(ticks/6000)+':'+(ticks%6000/100).toFixed(2).padStart(5,'0')};
export function clipView(){
 return `<div id="clipReview">
 <div class="filmTop"><button data-cmd="flipfilm" id="filmMode"></button><span id="filmSetup"></span></div>
 <div class="filmBox"><video muted playsinline preload="auto" disablepictureinpicture></video>
 <button class="filmDrop" data-cmd="browsefilm">选择本机录像<small>MP4 / WebM　·　仅在本机分析，退出即释放</small></button></div>
 <input hidden accept="video/mp4,video/webm,.mp4,.webm,.m4v" type="file">
 <div class="filmBar"><input type="range" aria-label="录像开始位置" min="0" max="0" step="0.01" value="0" disabled><output>0:00.00</output></div>
 <p class="filmFeedback" role="status"></p>
 <small>按 Y 切换腰射和当前镜。方向键微调，LB / RB 跳转一秒，按住 RT 快进或快退。</small></div>`;
}
// Pin video pixels and presentation time to one immutable frame. On a
// busy display drawImage(video) can see the next decoded picture while
// requestVideoFrameCallback still describes the previous one.
export function takeFrame(video,meta,paint,Frame=globalThis.VideoFrame){
 let frame=null;
 if(typeof Frame==='function'){
  try{
   frame=new Frame(video);
   const t=frame.timestamp/1e6;
   if(Number.isFinite(frame.timestamp)&&t>=0&&Math.abs(t-meta.mediaTime)<=.10){
    paint(frame);
    return {time:t,fixed:true};
   }
  }catch{
   // Older WebViews can expose the constructor but disallow this source.
  }finally{frame?.close()}
 }
 paint(video);
 return {time:meta.mediaTime,fixed:false};
}

export class ClipReview {
 constructor(root,c,ads,focus){
  this.root=root;this.c={...c};this.ads=ads;this.focus=focus;
  this.input=root.querySelector('[type=file]');this.slider=root.querySelector('[type=range]');
  this.drop=root.querySelector('.filmDrop');this.video=root.querySelector('video');
  this.video.muted=true;this.video.volume=0;this.output=root.querySelector('output');
  this.feedback=root.querySelector('.filmFeedback');
  this.play=root.parentElement.querySelector('[data-cmd=takefilm]');
  this.accept=root.parentElement.querySelector('[data-cmd=savefilm]');
  this.closed=false;this.token=0;this.url='';this.length=0;
  this.mode();
  this.input.onchange=()=>{
   const file=this.input.files[0];
   this.input.value='';
   if(file)this.load(file);
  };
  this.slider.oninput=()=>this.seek(+this.slider.value);
 }
 write(s){this.feedback.textContent=s}
 invalidate(){
  this.proposal=null;this.accept.disabled=true;
 }
 mode(){
  this.invalidate();
  const [w,h]=resolution(this.c);
  this.root.querySelector('#filmMode').textContent=(this.ads?optics[this.c.optic]:'腰射')+'  ⇄';
  this.root.querySelector('#filmSetup').textContent=(w?w+' × '+h:'跟随录像')+'　·　预计 '+steady(this.c,this.ads).toFixed(1)+'°/s';
  this.write('画幅和瞄具需与录像一致。选择远离目标、原地水平满杆且转速稳定的片段。');
 }
 flip(){
  this.stop();this.ads=!this.ads;this.mode();
 }
 browse(){pickFile(this.input,s=>this.write(s))}
 stop(rewind=true){
  this.token++;
  this.video.onended=null;this.video.pause();
  if(this.callback!=null)this.video.cancelVideoFrameCallback?.(this.callback);
  this.callback=null;clearTimeout(this.timer);
  this.busy=false;this.play.querySelector('span').textContent='测量 2.4 秒';
  this.slider.disabled=!this.length;
  if(rewind&&this.length){
   const t=+this.slider.value;
   this.video.currentTime=t;this.output.textContent=clock(t)+' / '+clock(this.length);
  }
 }
 release(){
  this.stop(false);
  this.video.onloadedmetadata=this.video.onerror=this.video.onended=null;
  this.video.removeAttribute('src');this.video.load();
  if(this.url)URL.revokeObjectURL(this.url);
  this.url='';this.length=0;this.slider.disabled=true;this.drop.hidden=false;this.invalidate();
  this.slider.max=this.slider.value=0;this.output.textContent=clock(0);
 }
 close(){
  this.closed=true;this.release();this.slider.oninput=this.input.onchange=null;
 }
 load(file){
  if(this.closed)return;
  this.release();
  if(!file?.size||!(/\.(?:mp4|webm|m4v)$/i.test(file.name)))return this.write('请选择 MP4 或 WebM 录像。');
  const v=this.video,url=this.url=URL.createObjectURL(file);
  this.write('读取录像…');
  const bad=()=>{
   if(this.closed||url!==this.url)return;
   this.release();this.write('录像解码失败。请改用 H.264 编码的 MP4，或使用整圈计时。');
  };
  const loaded=()=>{
   if(this.closed||url!==this.url)return;
   if(v.videoWidth<160||v.videoHeight<100||v.videoWidth*v.videoHeight>36000000)return bad();
   if(!resolution(this.c)[0]&&(v.videoWidth/v.videoHeight<.65||v.videoWidth/v.videoHeight>5.4)){
    this.release();this.write('录像画幅超出范围，请选用全屏原画或先设置正确的分辨率。');return;
   }
   let length=v.duration;
   if(!Number.isFinite(length)&&v.seekable.length)length=v.seekable.end(v.seekable.length-1);
   if(!Number.isFinite(length)||length<1.15)return bad();
   this.drop.hidden=true;this.length=length;this.slider.disabled=false;
   this.slider.max=Math.max(0,length-1.1).toFixed(2);
   this.seek(0);this.focus(0);
  };
  v.onerror=bad;v.onloadedmetadata=loaded;v.src=url;v.load();
 }
 seek(seconds){
  if(!this.length)return;
  this.stop(false);this.invalidate();
  const t=bounded(seconds,0,+this.slider.max);
  this.output.textContent=clock(t)+' / '+clock(this.length);
  this.slider.value=t;this.video.currentTime=t;
  this.write('选取至少 2 秒的单向匀速转动。取样期间保持倍率不变，避开人形靶。');
 }
 step(dir){this.seek(+this.slider.value+dir)}
 interrupt(){
  if(!this.busy)return;
  this.stop();this.write('窗口失焦，测量暂停。返回后可从原位置重测。');
 }
 async measure(){
  if(this.closed)return;
  if(this.busy){this.interrupt();return}
  if(!this.length){this.browse();return}
  const v=this.video;
  if(!v.requestVideoFrameCallback){this.write('当前播放器不支持逐帧读取，可返回使用整圈计时。');return}
  const original=steady(this.c,this.ads);
  if(original<.01){this.write('当前水平转速为零，请先核对自定义视角控制。');return}
  const start=+this.slider.value;
  this.stop(false);this.invalidate();
  this.busy=true;this.slider.disabled=true;this.play.querySelector('span').textContent='停止测量';
  const token=this.token;
  this.write('正在测量画面位移…');
  const sweep=new Sweep(this.c,this.ads,v.videoWidth,v.videoHeight);
  const el=document.createElement('canvas');el.width=sweep.width;el.height=sweep.height;
  const ctx=el.getContext('2d',{willReadFrequently:true,alpha:false});
  // Two bilinear passes form a small area filter for high-resolution video.
  // A one-pass 8:1 reduction aliases fine edges near a long scope's center.
  let smaller=null,pre=null;
  if(v.videoWidth>=el.width*2&&v.videoHeight>=el.height*2){
   smaller=document.createElement('canvas');smaller.width=el.width*2;smaller.height=el.height*2;
   pre=smaller.getContext('2d',{willReadFrequently:true,alpha:false});
  }
  const finish=msg=>{
   if(this.closed||token!==this.token)return;
   this.stop();el.width=el.height=1;
   if(smaller)smaller.width=smaller.height=1;
   if(msg){this.write(msg);return}
   const result=sweep.result();
   if(!result.ok){this.write(result.reason);return}
   const {rate,direction,frames,seconds}=result;
   const target=timing(this.c,this.ads,1,360000/rate);
   const drift=(rate/original-1)*100;
   const info=direction+'转 '+rate.toFixed(1)+'°/s，稳定 '+seconds.toFixed(2)+' 秒，'+frames+' 帧。';
   if(target.capped||Math.abs(drift)>42){
    this.write(info+'读数与当前转速偏差较大。请核对倍率、画幅和推杆行程，或改用整圈计时。');return;
   }
   this.proposal={...target,rate,original};
   this.accept.disabled=false;
   this.write(info+'当前 '+original.toFixed(1)+'°/s，'+(Math.abs(drift)<1?'偏差小于 1%，可保留原值。':'建议校正到 '+target.percent+'%。')+' 校正范围为'+(this.ads?optics[this.c.optic]:'腰射')+'。');
  };
  let frameType=globalThis.VideoFrame;
  const paint=image=>{
   if(pre)pre.drawImage(image,0,0,smaller.width,smaller.height);
   ctx.drawImage(pre?smaller:image,0,0,el.width,el.height);
  };
  const read=(_,meta)=>{
   if(this.closed||token!==this.token)return;
   let t=meta.mediaTime;
   if(t>=start-.008&&!v.seeking){
    try{
     const frame=takeFrame(v,meta,paint,frameType);
     if(!frame.fixed){
      frameType=null;
      if(v.playbackRate>.4)v.playbackRate=.35;
     }
     t=frame.time;
     if(t>=start-.008)sweep.feed(ctx.getImageData(0,0,el.width,el.height).data,t);
    }catch{return finish('未获得有效读数，已保留原设置。')}
    if(sweep.frames.length%8===0)this.output.textContent=clock(t)+' / '+clock(this.length);
    if(t-start>=2.39||t>=this.length-.03||sweep.frames.length>=360)return finish();
   }
   this.callback=v.requestVideoFrameCallback(read);
  };
  this.timer=setTimeout(()=>finish('读取超时。请更换录像或使用整圈计时。'),12000);
  v.onended=()=>finish();
  v.currentTime=start;v.playbackRate=.58;
  try{this.callback=v.requestVideoFrameCallback(read);await v.play()}
  catch{finish('播放器无法启动，请重新选择录像。')}
 }
}

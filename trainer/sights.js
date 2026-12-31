// Local optical model. Project using an unstretched 4:3 reference angle.
// A stretched image changes display distance, never a stick's angular velocity.
import {catalog} from './catalog.js';
const D=Math.PI/180,t=x=>Math.tan(x*D*.5),a=x=>2*Math.atan(x)/D;
export const optics=['1× 经典','2× 格斗家','3× 游侠','2–4× · 4×','6× 狙击','4–8× · 8×','4–10× · 10×','机械瞄具','1–2× · 1×','2–4× · 2×','4–8× · 4×','4–10× · 4×','6–10× · 6×','6–10× · 10×','1× 全息','1–2× · 2×','双持 · 收束'];
export const mag=[1,2,3,4,6,8,10,1,1,2,4,4,6,10,1,2,1];
export const groups=['1× / 机瞄','2×','3×','4×','6×','8×','10×','希尔被动'];
export const scopeIndex=[0,1,2,3,4,5,6,0,0,1,3,3,4,6,0,1,0];
export const zoomSwap={8:15,15:8,9:3,3:9,10:5,5:10,11:6,6:11,12:13,13:12};
export const isLong=i=>i===4||i===5||i===6||i>=10&&i<=13;
const close=[7,0,14,8,15,1],medium=[...close,2,9,3],long=[...medium,4,10,5,11,6];
export function allowed(c,gun=c.weapon){
 const w=catalog[gun]||catalog[0];
 if(w.id==='kraber')return [12,13];
 if(w.id==='mozambique'&&!c.alt||['wingman','p2020'].includes(w.id)&&c.alt)return [16];
 if(w.id==='bocek')return [...close,2];
 return w.kind==='SR'?long:['AR','LMG','MM'].includes(w.kind)?medium:close;
}
export function compatible(c,i=c.optic){
 const list=allowed(c);
 return list.includes(i)?i:list.includes(0)?0:list[0];
}
// The hip camera rounds its 4:3 reference to a whole degree and stops at
// 115. The sight camera still responds to the fractional, pre-cap value.
export const rawFov=c=>Math.min(119,Math.max(70,c.fovType===0&&c.fov<=110?70*(1+(c.fov-70)*.01375):c.fov+(c.fovFine||0)*.001));
export const fov43=c=>Math.min(115,Math.round(rawFov(c)));
export function opticAngle(c,i=c.optic){
 const m=mag[i]||1;
 if(i===16)return fov43(c)*.975;
 // Use a different sight line for the long-gun irons.
 const base=i===7&&['SR','AR','MM','LMG'].includes(catalog[c.weapon]?.kind)?55:m===1?60:a(t(70)/m);
 return Math.max(3,base*rawFov(c)/70);
}
export const projectedFov=(c,ratio)=>a(.75*t(fov43(c))/ratio);
export function viewFov(c,blend=0,i=c.optic){
 return projectedFov(c,1+(zoomRatio(c,i)-1)*blend);
}
export function zoomRatio(c,i=c.optic){return t(fov43(c))/t(opticAngle(c,i))}
export function opticalScale(c,i=c.optic){
 const z=zoomRatio(c,i);
 let k;
 if(c.scopeMode===0){
  // Empirical camera model. 0.597 is focal length per half-width
  // at the measured 119° input. Keep the angular conversion separate
  // from the player's individual optic scalars and from hip rendering.
  const ref=.597*t(119)/t(rawFov(c));
  k=i===16?1/z:ref*t(opticAngle(c,i));
 }else k=c.scopeMode===1?1/z:c.scopeMode===2?1:c.scopeMode===3?1/(mag[i]||1):zoomRatio(c,0)/z;
 return k*(c['trim'+i]??1000)*.001;
}
export const opticScalar=(c,i=c.optic)=>c.useOptic?c['o'+scopeIndex[i]]*.01:1;
export const scopeFactor=(c,i=c.optic)=>opticalScale(c,i)*opticScalar(c,i);
// Full-stick acceleration is added after multiplying the base response.
export const extraScale=(c,i=c.optic)=>c.scopeMode===0?opticalScale(c,i):scopeFactor(c,i);
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const blend=(a,b,k)=>a+(b-a)*k;
// An optic consists of glass and two independent angular responses.
// Cache the trigonometry. Only variable-power transitions recompute the
// coefficients during a round. No texture or frame allocation on a zoom click.
export function lensState(c){
 const ratio=zoomRatio(c),f=scopeFactor(c),e=extraScale(c);
 return {ratio,x:c.ayaw*f,y:c.apitch*f,tx:c.aextra*e,ty:c.aextraY*e,delay:c.adelay,ramp:c.aramp};
}
export class OpticDrive {
 constructor(c){this.reset(c)}
 reset(c){
  this.target=this.active=this.sample=lensState(c);
  this.from=null;this.elapsed=0;this.duration=0;this.long=isLong(c.optic);
 }
 switchTo(c){
  this.from=this.sample=this.active;this.target=lensState(c);this.elapsed=0;
  this.factor=Math.log(this.target.ratio/this.from.ratio);
  // New scratch only on a click. A reversal must retain the visible end of
  // the previous interval, even if it was another unfinished transition.
  this.visual={};this.mid={};
  this.duration=isLong(c.optic)?.185:c.optic===8||c.optic===15?.14:.155;
 }
 evaluate(time,out){
  const a=this.from,b=this.target;
  if(time>=this.duration)return b;
  const k=smooth(time/this.duration),ratio=a.ratio*Math.exp(this.factor*k);
  // Interpolate on-screen travel, then project through this lens.
  const x=(1-k)*a.ratio/ratio,y=k*b.ratio/ratio;
  out.ratio=ratio;out.x=a.x*x+b.x*y;out.y=a.y*x+b.y*y;
  out.tx=a.tx*x+b.tx*y;out.ty=a.ty*x+b.ty*y;
  out.delay=blend(a.delay,b.delay,k);out.ramp=blend(a.ramp,b.ramp,k);
  return out;
 }
 step(dt){
  if(!this.from){this.sample=this.active;return}
  // The renderer consumes the endpoint. Integrate manual angular velocity
  // through the middle of the interval, including the last partial slice.
  this.sample=this.evaluate(this.elapsed+.5*dt,this.mid);
  this.elapsed+=dt;
  if(this.elapsed+1e-9>=this.duration){this.active=this.target;this.from=null;return}
  this.active=this.evaluate(this.elapsed,this.visual);
 }
 get first(){return this.long?.50:.265}
 engage(t){
  // The receiver starts moving before magnification is visible.
  const first=this.first;
  return smooth((t-first)/(1-first));
 }
 ratio(t){
  return t<=0?1:t>=1?this.active.ratio:Math.pow(this.active.ratio,this.engage(t));
 }
 response(t,lens=this.active){
  if(t<=0||t>=1)return t;
  const k=this.engage(t),r=lens.ratio,screen=r**k;
  // Equivalent mix weight when the lens and handling change together.
  return Math.abs(r-1)<1e-8?k:(screen-1)*r/(screen*(r-1));
 }
}
export const ratios=['跟随窗口','16∶9','16∶10','4∶3','5∶4','3∶2','21∶9','32∶9','自定义','1∶1'];
export const sizes=[
 [],
 [[1280,720],[1600,900],[1920,1080],[2304,1296],[2560,1440],[3200,1800],[3840,2160]],
 [[1280,800],[1440,900],[1600,1000],[1680,1050],[1728,1080],[1920,1200],[2304,1440],[2560,1600]],
 [[1024,768],[1152,864],[1280,960],[1400,1050],[1440,1080],[1600,1200],[1920,1440],[2048,1536],[2560,1920]],
 [[1280,1024],[1350,1080],[1600,1280],[1800,1440]],
 [[1350,900],[1620,1080],[1920,1280],[2160,1440]],
 [[1920,810],[2560,1080],[3440,1440],[3840,1600],[5120,2160]],
 [[2560,720],[3840,1080],[5120,1440]],[],[[1080,1080],[1440,1440],[1920,1920]]
];
export const solutions=[[0,0],...sizes.flat(),[-1,-1]];
export function matchResolution(c,w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<480||h<360||w>7680||h>4320||w/h<.65||w/h>5.4||w*h>19000000)return false;
 const i=solutions.findIndex(a=>a[0]===w&&a[1]===h);
 c.res=i<0?solutions.length-1:i;c.width=w;c.height=h;c.aspect=i<0?8:sizes.findIndex(v=>v.some(([x,y])=>x===w&&y===h));
 return true;
}
export function setRatio(c,n){
 c.aspect=n;
 if(n===0)c.res=0;
 else if(n===8)c.res=solutions.length-1;
 else{
  const list=sizes[n],h=solutions[c.res]?.[1]>0?solutions[c.res][1]:c.height;
  const wh=list.reduce((p,v)=>Math.abs(v[1]-h)<Math.abs(p[1]-h)?v:p);
  c.res=solutions.indexOf(wh);
 }
}
export function resolutionList(c){
 if(c.aspect===8)return [solutions.length-1];
 if(c.aspect===0)return [0];
 return sizes[c.aspect].map(s=>solutions.indexOf(s));
}
export function resolution(c){
 const wh=solutions[c.res]||solutions[0];
 return wh[0]===-1?[c.width,c.height]:wh;
}
export function viewport(c,w,h,dpr=1,maxPixels=9500000){
 w=Math.max(1,w);h=Math.max(1,h);
 const [x,y]=resolution(c),rw=x||Math.round(w*dpr),rh=y||Math.round(h*dpr);
 const aspect=rw/rh,fit=c.fit===1?Math.min(w/rw,h/rh):c.fit===2?Math.min(1/dpr,w/rw,h/rh):0;
 const W=fit?Math.min(w,Math.round(rw*fit)):w,H=fit?Math.min(h,Math.round(rh*fit)):h;
 const k=Math.min(1,Math.sqrt(maxPixels/(rw*rh)),8192/rw,4608/rh);
 return {w:W,h:H,left:Math.floor((w-W)*.5),top:Math.floor((h-H)*.5),aspect,rw:Math.round(rw*k),rh:Math.round(rh*k),stretch:W/H/aspect,capped:k<1};
}
export function describeScreen(c,w,h,dpr=1){
 const v=viewport(c,w,h,dpr);
 const vert=viewFov(c,0);
 return {horizontal:a(t(vert)*v.aspect),vertical:vert,ads:a(t(viewFov(c,1))*v.aspect),...v};
}

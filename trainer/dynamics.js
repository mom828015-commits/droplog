// Local target range. All recoil state is angular and lives in the drill.
// Separation of (a) view impulses, (b) debt remaining after counter-steer,
// (c) visual bolt/hand animation avoids double recovery on trigger release.
import {clamp,rad,mix} from './controls.js';
import {recoilStep} from './armory.js';

const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const consume=(remaining,dx)=>remaining*dx<0?
 Math.sign(remaining)*Math.max(0,Math.abs(remaining)-Math.abs(dx)):remaining;
export function resetImpulse(g){
 g.recoilX=g.recoilY=g.impulseX=g.impulseY=g.punch=0;
 g.riseTime=.028;g.releaseAt=-1;g.restore=10;
 g.shotX=g.shotY=g.pan=g.panInput=0;g.lastHand=0;g.lastKick=0;
}
export function steer(g,dx,dy){
 // Only movement against the outstanding displacement consumes it. Movement
 // beyond the initial point is retained as intentional input.
 g.recoilX=consume(g.recoilX,dx);
 g.recoilY=consume(g.recoilY,dy);
}
export function effectivePan(g,value,dt){
 const reverse=g.pan*value<0;
 if(reverse)g.pan=0;
 const gain=1-Math.exp(-dt/(Math.abs(value)>Math.abs(g.pan)?.019:.013));
 g.pan+=gain*(value-g.pan);
 return g.pan;
}
export function returnProfile(w,gap){
 const heavy=w.kind==='SR',slow=w.semi||w.manual||w.action==='charge';
 const delay=w.dual?.108:slow?(heavy?.151:w.kind==='HG'?.112:.134):
  w.burst>1?Math.max(.175,gap+.023):Math.min(.28,Math.max(.135,gap*1.29));
 // The only observed time constant is the energy rifle (.028 s).
 // Shorten the response for fast actions, preserve a tail between shots.
 const rise=w.id==='havoc'?.028:clamp(w.interval*.32,.016,heavy?.043:.033);
 // Time to ~95% recovery is about three time constants after the delay.
 const restore=heavy?7.6:slow?11:10.6;
 return {rise,delay,restore};
}
export function impulse(g,w,gap,kick,hand){
 const {rise,delay,restore}=returnProfile(w,gap);
 g.releaseAt=g.time+delay;g.restore=restore;g.riseTime=rise;
 g.lastHand=hand;g.punch=1;g.shotX=kick.x;g.shotY=kick.y;
 g.lastKick=Math.hypot(kick.x,kick.y);
 g.impulseX+=kick.x*rad;g.impulseY+=kick.y*rad;
}
export function impulseStep(g,dt){
 if(g.punch>.00001)g.punch*=Math.exp(-dt*24);else g.punch=0;
 if(!(g.recoilX||g.recoilY||g.impulseX||g.impulseY))return;
 const tail=Math.exp(-dt/g.riseTime);
 const decay=g.time<=g.releaseAt?1:Math.exp(-g.restore*Math.min(g.time-g.releaseAt,dt));
 const x=g.recoilX,y=g.recoilY;
 const nextX=(x+(1-tail)*g.impulseX)*decay;
 const nextY=(y+(1-tail)*g.impulseY)*decay;
 g.impulseX*=tail*decay;g.impulseY*=tail*decay;
 if(Math.abs(g.impulseX)<1e-11)g.impulseX=0;
 if(Math.abs(g.impulseY)<1e-11)g.impulseY=0;
 const aim=clamp(g.pitch+nextY-y,-1.49,1.49);
 g.recoilX=Math.abs(nextX)<1e-11?0:nextX;
 g.recoilY=clamp(y+aim-g.pitch,Math.min(0,nextY),Math.max(0,nextY));
 if(Math.abs(g.recoilY)<1e-11)g.recoilY=0;
 g.yaw=wrap(g.yaw+g.recoilX-x);g.pitch=aim;
}
export const energyDelay=energy=>mix(.31,.18,clamp(energy,0,1));
// For the spin-up weapon, integrate a linear fire-rate ramp over exactly
// one round. 1 / instantaneous rate overestimates every early gap.
export function intervalAt(w,wind=0,burstLeft=0,energy=0){
 if(w.action==='wind'){
  const span=w.handling.ramp,lo=5,hi=w.rate;
  const f=mix(lo,hi,wind),a=(hi-lo)/span,t=(1-wind)*span;
  if(a<=0)return w.interval;
  const n=t*(hi+f)*.5;
  return n>=1?2/(f+Math.sqrt(f*f+2*a)):t+(1-n)/hi;
 }
 if(w.burst>1&&!burstLeft)return w.id==='nemesis'?energyDelay(energy):w.delay;
 if(w.manual)return w.handling.step;
 if(w.action==='charge')return Math.max(0,w.interval-w.charge);
 return w.interval;
}
// First shot follows an initial charge, never a negative delay. Display
// elapsed times relative to discharge. For bolt/draw guns show the kick
// peak separately; it has largely returned before the next impact.
export function cycleTrace(w,c,count=Math.ceil(w.capacity/w.consume),pan=0){
 const out=[];let x=0,y=0,px=0,py=0,time=0,energy=0;
 for(let i=0;i<Math.max(1,Math.min(80,count));i++){
  const end=(i+1)%w.burst===0;
  if(end&&w.id==='nemesis')energy=clamp(energy+.165,0,1);
  const wind=w.handling.ramp?clamp(time/w.handling.ramp,0,1):0;
  const gap=intervalAt(w,wind,end?0:1,energy);
  const elapsed=gap+(w.manual||w.action==='charge'?w.charge:0);
  const {rise,delay,restore}=returnProfile(w,gap);
  const f=Math.exp(-Math.max(0,elapsed-delay)*restore);
  const k=recoilStep(w,i,c,null,pan);
  const a=Math.exp(-elapsed/rise);
  px+=k.x;py+=k.y;
  out.push({time,x,y,dx:k.x,dy:k.y,peakX:x+px,peakY:y+py,gap:elapsed});
  x=(x+px*(1-a))*f;y=(y+py*(1-a))*f;
  px*=a*f;py*=a*f;time+=elapsed;
 }
 return out;
}

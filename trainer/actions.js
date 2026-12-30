// Range animation tracks. The action clock is independent of render FPS.
// Each row has holster direction, pitch/yaw/roll at presentation, hand raise,
// feed release, seating and chamber timings, and its bolt travel (metres).
import {clamp,mix} from './controls.js';
import {drawString} from './foundry.js';
import * as T from './three.module.min.js';
import {actions,markers} from './handling.js';
export {actions,markers};
export const smooth=(l,h,t)=>{
 const k=clamp((t-l)/Math.max(1e-8,h-l),0,1);return k*k*(3-2*k);
};
const windowed=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
const bump=(t,c,span)=>{const a=clamp(1-Math.abs(t-c)/span,0,1);return a*a*(3-2*a)};
const tmp=new T.Vector3(),off=new T.Vector3();
const rotation=new T.Quaternion(),euler=new T.Euler();
export function shown(g){
 const action=g.swapView;
 return action?.from&&g.time-action.at<action.holster-1e-9?action.from:g;
}
export function readAction(g,out={}){
 const state=shown(g),v=g.swapView;
 const elapsed=v?Math.max(0,g.time-v.at):0;
 out.old=state!==g;out.weapon=state.weapon;out.gun=state.gun;
 out.optic=state.optic;out.ammo=state.ammo;out.state=state;
 out.zoom=out.old?state.zoom*(1-smooth(0,Math.min(.24,v.holster*.9),elapsed)):g.zoom;
 out.holster=out.old?smooth(0,v.holster,elapsed):0;
 out.raise=!out.old&&v?.from?1-smooth(0,v.ready,elapsed-v.holster):0;
 out.settle=!out.old&&v?.from?smooth(0,v.ready,elapsed-v.holster)*(1-smooth(v.ready,v.deploy,elapsed-v.holster)):0;
 out.mode=v?.mode?clamp(elapsed/v.total,0,1):-1;
 out.loading=!!(state.reload&&state.loadState);
 out.load=out.loading?clamp(1-state.reload/state.loadTotal,0,1):0;
 out.age=g.time-(out.old?state.fireTime:g.lastShot);
 out.hand=out.old?state.hand:g.lastHand;
 return out;
}
function movingParts(r,w,frame,out,g,side){
 const {bolt:b,magazine:m,cycle,feed}=r;
 const travel=actions[w.gun][8];
 const {age,state}=frame,dual=w.dual;
 b.position.copy(r.rail);m.position.copy(r.seat);
 b.rotation.set(0,0,0);m.rotation.set(0,0,0);m.visible=feed!=='loader';
 out.support.copy(r.rest);out.grip.copy(r.hold);
 if(r.small)out.support.copy(r.hold).add(off.set(-.031,-.023,-.029));
 out.curl=0;out.wrist=0;out.palm=0;out.charge=0;
 if(r.bow){
  const f=frame.old?0:g.charge;
  drawString(r,f);
  r.nock.visible=!!frame.ammo&&(frame.load>.33||!frame.loading);
  out.grip.set(.059,-.071-f*.038,-.147+r.nock.position.z);
  out.charge=f;
  return;
 }
 const active=!dual||frame.hand===Number(side===-1);
 const fired=age>=0&&age<2&&active;
 let cycleAt=0;
 if(fired){
  const duration=w.handling.cycle||w.interval;
  cycleAt=age/Math.max(.025,duration);
  const piston=windowed(age,0,.020,.029,Math.min(.089,w.interval*.9));
  if(cycle==='slide'||cycle==='rack'||cycle==='twin'||cycle==='coil')b.position.z+=travel*piston;
  if(cycle==='twin')b.position.x+=.012*(frame.ammo%2?1:-1)*piston;
  if(cycle==='cylinder')b.rotation.z=smooth(.018,.128,age)*Math.PI/3;
  if(cycle==='capacitor'||cycle==='choke')b.position.z+=.036*piston;
  if(cycle==='hinge')b.position.z+=.023*piston;
 }
 if(cycle==='rotor')b.rotation.z=(g.shotSerial??0)*Math.PI/3+(fired?smooth(0,.127,age)-1:0)*Math.PI/3;
 if(cycle==='choke')b.position.z-=.045*(g.power||0);
 if(cycle==='capacitor')b.position.z-=.031*(g.charge||0);
 if(feed==='lens')b.position.y+=.009*(1-frame.ammo/w.capacity);
 const pose=state.loadState;
 let t=frame.load;
 if(dual&&frame.loading)t=clamp((t-(side<0?.39:0))/.61,0,1);
 const manipulating=frame.loading&&(!dual||t>0&&t<1);
 let rack=0,unlock=0,handAtBolt=0;
 if(manipulating){
  const a=actions[w.gun],{strip:s,seat,finish}=pose.beats||markers(w,pose);
  const continued=pose.continued,isShell=w.shell;
  const entry=continued?1:smooth(0,s+.04,t);
  const hold=isShell&&frame.ammo+pose.add<w.capacity;
  const leave=hold?1:1-smooth(.755,1,t);
  const load=entry*leave;
  const slip=bump(t,seat+.018,.048);
  const release=windowed(t,s*.5,s,.715,.86);
  const reach=windowed(t,.012,s,.69,.9);
  const charge=pose.empty||[3,5,12,13,14,22].includes(w.gun);
  const catchBolt=charge?windowed(t,seat+.025,finish,finish+.03,.93):0;
  const jerk=charge?bump(t,finish+.04,.056):0;
  const tilt=dual?.42:1;
  out.ax+=(a[1]*(isShell?.93:1)*load+slip*.058-jerk*.083)*tilt;
  out.ay+=(a[2]*load+.058*bump(t,s,.14)-.043*slip)*tilt;
  out.az+=(a[3]*load-.063*release+.075*jerk)*tilt;
  out.tx+=load*(w.gun===5?.091:dual?.058:-.014);
  out.ty+=load*a[4]*(dual?.35:1)+.013*slip-.015*jerk;
  out.tz+=load*(w.gun===5?-.033:.016)-.018*slip;
  out.curl=reach*.92;out.wrist=load;out.palm=release;
  if(dual)out.ty-=.225*windowed(t,.10,.37,.54,.91);
  const mid=(s+seat)*.5;
  const dropping=t<mid;
  const leaveSlot=smooth(s,mid-.027,t),comeHome=1-smooth(mid+.027,seat,t);
  const d=dropping?leaveSlot:comeHome;
  // Meet both halves of the exchange at the same pose. A magazine
  // accelerates out of the well, passes below the image and decelerates
  // into the new seat, with no instantaneous reversal of the wrist.
  const eased=d*(1-smooth(.72,1,d));
  const feedTwist=(dropping?1:-1)*eased;
  const engaged=windowed(t,0,s-.018,seat+.005,charge?finish+.05:.972);

  if(feed==='shell'){
   const push=smooth(continued?.08:.15,seat,t);
   m.position.x-=.039+(1-push)*.082;
   m.position.y-=(1-push)*.192;
   m.position.z+=(1-push)*.097;
   m.rotation.x=(1-push)*.62;m.rotation.y=(1-push)*-.31;
   m.visible=t<seat+.012&&t>.025;
   const grab=(continued?1:smooth(.01,.16,t))*(hold?1:1-smooth(seat,.94,t));
   out.support.lerp(tmp.copy(m.position).add(r.grab),grab);
   if(hold)out.support.lerp(tmp.copy(r.seat).add(r.grab).add(off.set(-.121,-.192,.097)),smooth(seat+.02,.98,t));
   const squeeze=(continued?1:smooth(.015,.17,t))*(hold?1:1-smooth(seat,.90,t));
   out.curl=.58*squeeze;out.palm=squeeze;
   out.az=a[3]*load;out.ay=a[2]*load;
   if(continued&&hold)out.wrist=1;
   if(pose.empty)rack=windowed(t,seat+.03,.66,.71,.90);
  }else if(feed==='loader'){
   const swing=windowed(t,.025,s,.70,.83);
   b.position.x-=.123*swing;b.position.y-=.016*swing;
   b.rotation.z+=Math.PI*2*smooth(.18,.53,t);
   m.position.copy(b.position);
   m.position.z+=.084+.119*windowed(t,.0,.28,.39,seat)+.177*smooth(seat,.76,t);
   m.position.y-=.25*(1-windowed(t,.28,.43,seat,.77));
   m.visible=t>.31&&t<.76;
   out.support.lerp(tmp.copy(m.position).add(r.grab),windowed(t,.17,.42,.68,.95));
   out.az+=bump(t,.78,.1)*.24;
  }else{
   const sideFeed=feed==='cassette'||feed==='lens';
   const excursion=feed==='rock'?.42:feed==='saddle'?.47:feed==='drum'?.39:r.small?.30:.375;
   if(sideFeed){
    m.position.x-=d*(feed==='lens'?.22:.246);
    m.position.y-=d*d*.196;m.position.z+=feedTwist*.054;
    m.rotation.z=d*.45;m.rotation.x=-feedTwist*.46;
   }else{
    m.position.y-=d*excursion;
    m.position.x-=d*.068-feedTwist*.032;
    m.position.z+=feedTwist*(feed==='rock'?-.103:.06);
    m.rotation.x+=(feed==='rock'?-.54:.18)*d+feedTwist*.23;
    m.rotation.z+=d*(dual?.035:.32);
   }
   // Drop towards the bottom of the camera, even with a canted gun.
   // Apply this displacement in local space to keep the fingers on the grip.
   if(d>.4){
    rotation.setFromEuler(euler.set(out.ax+.041,out.ay+.114,out.az-.118,'YXZ')).invert();
    off.set(-.058,-(sideFeed?.55:feed==='saddle'?.41:.265),.058).applyQuaternion(rotation);
    m.position.addScaledVector(off,smooth(.4,1,d));
   }
   const freeDrop=!pose.empty||sideFeed||feed==='saddle'||feed==='drum';
   if(!freeDrop&&dropping)m.rotation.z-=eased*.6;
   if(feed==='lens')m.rotation.x+=t*6.283*release;
   if(feed==='drum')m.rotation.z+=d*.72;
   const holdMag=tmp.copy(r.grab).applyQuaternion(m.quaternion).add(m.position);
   out.support.lerp(holdMag,engaged);
   if(w.gun===5||feed==='lens'){
    out.support.x-=.016*reach;
    out.support.y-=.03*reach;
    out.curl*=.42;
   }
   if(cycle==='lid')b.rotation.x=-1.24*windowed(t,0,s,.65,.84);
   if(cycle==='vent')b.rotation.x=-.72*windowed(t,0,s,.68,.87);
   if(cycle==='hinge')b.rotation.x=-.55*windowed(t,.02,s,.59,.79);
   if(charge){
    rack=catchBolt;unlock=catchBolt;
    handAtBolt=cycle==='slide'||cycle==='turn'||cycle==='rack'||cycle==='coil'?windowed(t,seat+.003,finish,.838,.989):0;
   }
  }
 }else{
  if(fired&&frame.ammo>0&&(cycle==='turn'||cycle==='lever'||cycle==='pump')){
   rack=windowed(cycleAt,.10,.36,.45,.78);
   unlock=windowed(cycleAt,.04,.21,.65,.81);
   out.ax+=.082*rack;out.ay+=.044*unlock;out.az-=.095*unlock;out.ty-=.028*rack;
   if(cycle==='turn')handAtBolt=windowed(cycleAt,.015,.195,.681,.94);
  }
  if(cycle==='capacitor'||cycle==='coil')out.charge=g.charge||0;
 }
 if(cycle==='lever'){
  b.rotation.x=1.17*rack;
  out.grip.z-=.049*rack;out.grip.y-=.044*rack;
 }else if(cycle==='turn'){
  b.rotation.z=-.94*unlock;b.position.z+=travel*rack;
  if(handAtBolt>0){
   const handle=tmp.set(-.096,-.041,.059).applyQuaternion(b.quaternion).add(b.position);
   out.grip.lerp(handle,handAtBolt);
  }
 }else if(cycle==='pump'){
  b.position.z+=rack*travel;
  out.support.z+=rack*travel;
 }else if(cycle==='slide'||cycle==='rack'||cycle==='coil'||cycle==='twin'){
  // Keep the slide locked back until a fresh magazine has seated.
  if(cycle==='slide'&&r.small&&frame.ammo===0){
   const close=frame.loading?smooth(pose.beats.seat,pose.beats.finish,t):0;
   b.position.z=r.rail.z+travel*(1-close);rack*=close;
  }
  b.position.z+=travel*rack;
  if(handAtBolt>0){
   out.support.lerp(tmp.copy(b.position).add(off.set(-r.r-.037,-.018,.006)),handAtBolt);
   out.curl=Math.max(out.curl,handAtBolt);
  }
 }
}

export function poseState(){
 return {support:new T.Vector3(),grip:new T.Vector3(),anchor:new T.Vector3(),rest:new T.Vector3(),elbow:new T.Vector3(),inv:new T.Quaternion()};
}
export function poseParts(r,g,frame,out,side=1){
 const w=frame.weapon,dir=actions[w.gun][0],heavy=w.kind==='LMG'||w.kind==='SR';
 const z=frame.zoom,z2=z*z*(3-2*z);
 const bob=clamp(g.speedNow/6,0,1)*(1-z2);
 const punch=g.meleeTime?Math.sin(Math.PI*g.meleeTime/.52):0;
 const age=frame.age;
 const active=!w.dual||frame.hand===Number(side===-1);
 const dt=heavy?.035:w.kind==='SG'?.031:w.kind==='HG'?.024:.021;
 const energy=clamp(.54+g.lastKick*.46,.43,2.26);
 const rise=age<0||age>.31?0:(1-Math.exp(-age/.007))*Math.exp(-age/dt)*1.94;
 const recoil=rise*(active?1:.05)*energy;
 const jump=frame.old?0:recoil;
 // The camera already received the recoil. At full sight the remaining
 // motion is butt travel and a small rotation around the sight axis.
 out.ax=jump*mix(.066,.012,z2);
 out.ay=jump*clamp(g.shotX*.044,-.032,.032)*(1-z2);
 out.az=jump*(-.032+.008*side)*(1-z2*.70);
 out.tx=0;out.ty=jump*mix(.004,-.003,z2);out.tz=jump*mix(.027,.008,z2);
 out.pulse=rise;
 movingParts(r,w,frame,out,g,side);
 const running=clamp((g.speedNow-5.31)*.92,0,1)*(1-z2)*(1-punch)*(frame.loading?0:1);
 if(frame.mode>=0){
  const t=frame.mode,prime=w.handling.prime>0;
  const change=windowed(t,0,.24,.68,1);
  out.ax+=change*(prime?.38:-.19);
  out.az-=change*(prime?.81:.32);
  out.ay+=change*.23;
  out.ty+=change*(prime?.068:-.019);
  out.support.lerp(tmp.copy(r.seat).add(off.set(-.074,-.028,.005)),change);
  out.curl=change;
  if(prime)out.tz+=bump(t,.65,.065)*.03;
 }
 const down=frame.holster**2.1,up=frame.raise**1.9,stow=down+up;
 const heavySwing=heavy?.105:.043;
 out.ax+=-.50*down-.34*up+.018*frame.settle+running*(-.33+.073*Math.sin(g.walk))+.29*punch;
 out.ay+=dir*(down+up*.66)+running*.39+.23*punch;
 out.az+=(dir<0?.31:-.37)*down-.33*up-.044*frame.settle-running*.34-.17*punch;
 out.tx+=(dir*.24)*stow+running*.058+.069*punch+.012*bob*Math.sin(g.walk);
 out.ty-=stow*(.345+heavySwing)+running*.054+.212*punch-.012*frame.settle;
 out.tz+=.102*stow+running*.083-.116*punch;
 out.tx*=side;out.ay*=side;out.az*=side;
 return out;
}

// Stand-alone training only. Everything here operates on synthetic targets
// owned by Drill. It has no access to capture, drivers, OS input or other apps.
import {clamp,mix,deg} from './controls.js';
import {isLong,scopeIndex} from './sights.js';
import {ray} from './anatomy.js';
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const band=t=>{const v=clamp(t,0,1);return v*v*(3-2*v)};
// Purely local model. The threshold is in tenths of a metre per second.
// 2.7 m/s is about half this trainer's base strafe speed, not an EA constant.
export const speedGain=(speed,fullSpeed)=>band(speed*10/fullSpeed);
// A near-maximum fraction must not round up to the full mark in the HUD.
export function gainText(value,cap){
 if(value>0&&value<cap/100&&value*100>=cap-.5)return '<'+(cap/100).toFixed(2);
 return value>0&&value<.005?'<0.01':value.toFixed(2);
}
export function envelope(c,b,dist,zoom){
 const range=mix(c.hipReach,250,zoom);
 const reach=band((dist-c.near*.1)/.48)*band((range-dist)/Math.max(.9,range*.053));
 const adsScale=isLong(c.optic)?1-band((zoom-.18)/.7):1;
 const high=isLong(c.optic),enabled=mix(high?c.assistHighHip:c.assistHip,high?c.assistHighAds:c.assistAds,zoom);
 // Community estimate. Standard levels 7 and 8 share a peak speed.
 // Blend hip, ordinary ADS or current optic independently while zooming.
 const tier=c.standardOptic?c['s'+scopeIndex[c.optic]]:c.zoom;
 const normalScale=c.alc?1:mix(+(c.look!==8),+(tier!==8),zoom);
 const fade=reach*adsScale*enabled*normalScale;
 const sizeX=(b.plate?.36:b.halfX*1.43)*c.bubble*.01;
 const cap=(b.plate?0:Math.max(.02,b.halfY-.29*b.size));
 const sizeY=(b.plate?.36:.379*b.thick)*c.bubble*.01;
 return {range,reach,adsScale,enabled,normalScale,fade,sx:sizeX,sy:sizeY,cap};
}
export function findContact(g){
 const c=g.c,cp=Math.cos(g.pitch),dx=Math.sin(g.yaw)*cp,dy=Math.sin(g.pitch),dz=-Math.cos(g.yaw)*cp;
 let best=null,low=Infinity;
 for(const b of g.targets){
  if(!b.live)continue;
  const x=b.x-g.mx,z=g.mz-b.z,y=b.mid-g.eye,d=Math.hypot(x,z);
  if(d<=.08)continue;
  const env=envelope(c,b,d,g.zoom),ax=angle(Math.atan2(x,z)-g.yaw);
  const axTarget=angle(Math.atan2(x,z)+Math.atan2(b.lean*.68,d)-g.yaw);
  const ay=Math.atan2(b.center-g.eye,d)-g.pitch;
  const maxX=Math.atan2(env.sx,d),vertical=d*Math.tan(g.pitch)-y;
  const side=axTarget/maxX,high=Math.max(0,Math.abs(vertical)-env.cap)/env.sy;
  const err=Math.sqrt(side*side+high*high);
  // Short hysteresis removes flicker for targets crossing at similar depth.
  const level=err-(g.current===b?.082:0)+Math.min(.05,d*.00021);
  if(level>=low)continue;
  const on=Math.abs(ax)<.65&&!!ray(b,g.mx,g.eye,g.mz,dx,dy,dz,d+2);
  const relX=b.vx-g.vx,relDepth=g.vz-b.vz;
  // Evaluate cross motion in world units before converting to radians.
  // Running straight at a target does not count as crossing it. Moving
  // together cancels, counter-strafing adds, and changing FOV cannot give
  // extra tracking. Use the same signed motion for the final camera delta.
  const lateral=(relX*z-x*relDepth)/d,verticalSpeed=b.cv-g.eyeSpeed;
  const relativeSpeed=Math.hypot(lateral,verticalSpeed);
  const omega=lateral/d;
  const radial=(x*relX+z*relDepth)/d;
  const vomega=(verticalSpeed*d-(b.center-g.eye)*radial)/(d*d+(b.center-g.eye)**2);
  best={b,d,ax:axTarget,ay,err,on,omega,vomega,relativeSpeed,env};low=level;
 }
 return best;
}
export function assistStep(g,u,ct,dt){
 const c=g.c,s=u.st;
 const eligible=!!(u.hasPad&&!u.pointer&&c.targetComp&&ct&&!ct.b.plate&&g.meleeTime<=0);
 const w=eligible?band((1-ct.err)/.47)*ct.env.fade:0;
 // No invented stick motion, no RC filtering or latch. This small eligibility
 // band prevents centre noise from triggering assist. Keep the manual stick
 // curve intact, including deliberate fine motion with a zero look dead zone.
 const input=Math.max(s.r,u.move.r),intent=band((input-.03)/.03);
 const relative=ct?.relativeSpeed||0,gate=speedGain(relative,c.fullSpeed);
 const strength=w*intent,rim=band((s.r-.68)/.30);
 const friction=1-c.assist*.01*strength*(1-.16*rim*(1-g.zoom));
 // The look stick can deliberately break away. Never steer from positional
 // error. The only source of angular motion here is the observed target delta.
 const angular=ct?Math.hypot(ct.omega,ct.vomega):0;
 const against=angular?-(s.x*ct.omega+s.y*(c.invert?-1:1)*ct.vomega)/angular:0;
 const rotate=w*(c.adhere/100)*intent*gate*(1-band((against-.12)/.64));
 const x=rotate?ct.omega*rotate:0,y=rotate?ct.vomega*rotate:0;
 g.guided=friction<1||rotate>0;
 g.contact=ct;
 g.influence=strength;g.slow=1-friction;g.relativeSpeed=relative;g.followGain=rotate;
 const full=rotate>0&&gate===1&&rotate===c.adhere/100;
 g.followFull=full;
 g.turnHelp=x;g.tipHelp=y;
 g.helpState=!c.targetComp?'补偿关闭':!u.hasPad||u.pointer?'手柄未接管':!ct?'等待目标':ct.b.plate?'圆靶无补偿':
  g.meleeTime>0?'近战中':ct.env.normalScale<=0?'普通 8 档无补偿':ct.env.adsScale<=0?'狙击镜无补偿':ct.env.enabled<=0?'当前姿态关闭':ct.env.reach<=0?'距离范围外':ct.err>=1?'气泡外':!input?'等待摇杆输入':
  !intent?'推杆量不足':!c.adhere?(c.assist?'仅减速':'无补偿'):!relative?'无相对移动':against>=.76?'反向脱离':full?'跟随满效':gate<1?'相对速度不足':intent<1?'轻推摇杆':against>.12?'反向减弱':ct.env.fade<1?'范围衰减':'气泡边缘';
 if(g.guided){g.helpTime+=dt;g.helpArc+=Math.hypot(x,y)*dt*deg}
 if(full)g.fullTime+=dt;
 return {friction,x,y,extraFactor:1-clamp((strength*c.assist+rotate*100)/30,0,1)};
}

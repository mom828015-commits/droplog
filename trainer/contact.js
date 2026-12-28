// Stand-alone training only. Everything here operates on synthetic targets
// owned by Drill. It has no access to capture, drivers, OS input or other apps.
import {clamp,mix,deg,rad} from './controls.js';
import {isLong,scopeIndex} from './sights.js';
import {ray} from './anatomy.js';
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const band=t=>{const v=clamp(t,0,1);return v*v*(3-2*v)};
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
  const omega=(relX*z-x*relDepth)/(d*d);
  const radial=(x*relX+z*relDepth)/d;
  const vomega=((b.cv-g.eyeSpeed)*d-(b.center-g.eye)*radial)/(d*d+(b.center-g.eye)**2);
  best={b,d,ax:axTarget,ay,err,on,omega,vomega,env};low=level;
 }
 return best;
}
export function assistStep(g,u,ct,dt){
 const c=g.c,s=u.st;
 const eligible=!!(u.hasPad&&!u.pointer&&c.targetComp&&ct&&!ct.b.plate&&g.meleeTime<=0);
 const w=eligible?band((1-ct.err)/.47)*ct.env.fade:0;
 const input=clamp(Math.max(s.r/.03,u.move.r/.15),0,1);
 // No positional snapping. Relative motion, including one's own lateral
 // movement, drives this component, and a stationary pair produces zero.
 const strength=w*band(input),rim=band((s.r-.68)/.30);
 // Preserve slowdown on a full sweep, while leaving the player free to
 // turn away. Predict no future positions and never use positional error
 // to steer. Fast relative crossings fade instead of pulling the camera.
 const relative=ct?Math.hypot(ct.omega,ct.vomega):0;
 const boundary=mix(.96,.49,g.zoom);
 const gate=1-band((relative-boundary*.84)/(boundary*1.10));
 // At the center of an ordinary ADS crossing the configured slowdown
 // also applies at the rim. Hip sweeps retain some breakaway speed.
 const friction=1-c.assist*.01*strength*(1-.16*rim*(1-g.zoom))*(.7+.3*gate);
 const oppose=ct&&s.x*ct.omega<0?band((Math.abs(s.x)-.12)/.58):0;
 const rotate=strength*c.adhere*.01*(1-.76*rim)*(1-.68*oppose)*gate;
 const x=rotate&&ct?clamp(ct.omega,-3.3,3.3)*rotate:0;
 const y=rotate&&ct?clamp(ct.vomega,-1.85,1.85)*rotate*.72:0;
 g.guided=!!(strength>.001&&(rotate>.0001||c.assist));
 g.contact=ct;
 g.influence=strength;g.slow=1-friction;
 g.turnHelp=x;g.tipHelp=y;
 g.helpState=!c.targetComp?'补偿关闭':!u.hasPad||u.pointer?'手柄未接管':!ct?'等待目标':ct.b.plate?'圆靶无补偿':
  ct.env.normalScale<=.001?'普通 8 档无补偿':ct.env.adsScale<=.001?'狙击镜无补偿':ct.env.enabled<=.001?'当前姿态关闭':ct.env.reach<=.001?'距离范围外':ct.err>=1?'气泡外':!input?'等待摇杆输入':g.guided?'气泡内':'无补偿';
 if(g.guided){g.helpTime+=dt;g.helpArc+=Math.hypot(x,y)*dt*deg}
 return {friction,x,y,extraFactor:1-strength*clamp((c.assist+c.adhere)/46,0,1)};
}

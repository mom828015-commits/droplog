// Stand-alone training only. Everything here operates on synthetic targets
// owned by Drill. It has no access to capture, drivers, OS input or other apps.
import {clamp,mix,deg,rad,turnRate} from './controls.js';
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
// Sample the same reach and optic curve for a displayed contact and for a
// point inside a turn. No temporary envelope per angular sample.
export function zoneFade(c,dist,zoom,view){
 const range=mix(c.hipReach,250,zoom);
 const reach=band((dist-(c.zoneModel?c.zoneNear:c.near)*.1)/.48)*band((range-dist)/Math.max(.9,range*.053));
 const high=isLong(c.optic),adsScale=high?1-band((zoom-.18)/.7):1;
 const enabled=mix(high?c.assistHighHip:c.assistHip,high?c.assistHighAds:c.assistAds,zoom);
 // Community estimate. Standard levels 7 and 8 share a peak speed.
 // Blend hip, ordinary ADS or current optic independently while zooming.
 const tier=c.standardOptic?c['s'+scopeIndex[c.optic]]:c.zoom;
 const normalScale=c.alc?1:mix(+(c.look!==8),+(tier!==8),zoom);
 const fade=reach*adsScale*enabled*normalScale;
 if(view){
  view.range=range;view.reach=reach;view.adsScale=adsScale;
  view.enabled=enabled;view.normalScale=normalScale;view.tier=tier;
 }
 return fade;
}
export function envelope(c,b,dist,zoom){
 const sizeX=(b.plate?.36:b.halfX*1.43)*c.bubble*.01;
 const cap=(b.plate||c.zoneModel?0:Math.max(.02,b.halfY-.29*b.size));
 const sizeY=(b.plate?.36:c.zoneModel?b.halfY+.055*b.size:.379*b.thick)*c.bubble*.01;
 const view={sx:sizeX,sy:sizeY,cap};
 view.fade=zoneFade(c,dist,zoom,view);
 return view;
}
export function findContact(g){
 const c=g.c,cp=Math.cos(g.pitch),lx=Math.sin(g.yaw),lz=Math.cos(g.yaw);
 const dx=lx*cp,dy=Math.sin(g.pitch),dz=-lz*cp;
 const crowded=g.targets.length>1,lesson=g.lesson;
 let best=null,low=Infinity,surface=Infinity,priority=-1;
 if(lesson?.switching)lesson.focusContact=null;
 for(const b of g.targets){
  if(!b.live)continue;
  const x=b.x-g.mx,z=g.mz-b.z,y=b.mid-g.eye,d=Math.hypot(x,z);
  if(d<=.08)continue;
  // The body directly under the sight takes precedence over any score
  // based on projected centre. The broad phase encloses every offline
  // pose and all limb capsules. Keep the exact same ray as a zero-width shot.
  const focus=lesson?.switching&&b.i===lesson.focus;
  const forward=x*lx+z*lz;
  const near=forward> -1.25&&Math.abs(x*lz-z*lx)<1.25&&Math.abs(y*cp-forward*dy)<1.8;
  const hit=near&&!lesson?.hidden?ray(b,g.mx,g.eye,g.mz,dx,dy,dz,d+Math.abs(y)+2):null;
  if(!focus&&surface<Infinity&&(!hit||hit.t>=surface))continue;
  const env=envelope(c,b,d,g.zoom);
  const axTarget=angle(Math.atan2(x,z)+Math.atan2(b.lean*.68,d)-g.yaw);
  const ay=Math.atan2(b.center-g.eye,d)-g.pitch;
  let side,high,signedY;
  if(c.zoneModel){
   // Project the same mid-body point that the guide draws. The focal
   // length cancels against the guide radii. Ignore cosmetic camera roll.
   const forward=d*Math.cos(axTarget),depth=forward*cp+y*dy;
   const ratio=depth>.001&&Math.abs(axTarget)<1.50?d/depth:0;
   side=ratio?d*Math.sin(axTarget)*ratio/env.sx:99*(Math.sign(axTarget)||1);
   signedY=(y*cp-forward*dy)*ratio/env.sy;
   high=Math.abs(signedY);
  }else{
   const vertical=d*Math.tan(g.pitch)-y;
   side=axTarget/Math.atan2(env.sx,d);
   high=Math.max(0,Math.abs(vertical)-env.cap)/env.sy;
   signedY=-vertical/env.sy;
  }
  const err=Math.sqrt(side*side+high*high);
  // Off body, keep the previous target only within the same priority
  // class. An out-of-range, rearward or plate guide cannot mask a valid
  // blue region. Never sum the corrections of overlapping targets.
  const active=crowded&&c.zoneModel&&c.targetComp&&env.fade>0&&!b.plate&&!lesson?.hidden&&
   side*side/(zones.blueX*zones.blueX)+high*high/(zones.blueY*zones.blueY)<1;
  const rank=hit?2:active?1:0;
  const level=err-(g.current===b?.082:0)+Math.min(.05,d*.00021);
  const prefer=hit?hit.t<surface:rank>priority||rank===priority&&level<low;
  if(!prefer&&!focus)continue;
  const on=!!hit;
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
  const candidate={b,d,x,z,side,signedY,ax:axTarget,ay,err,on,omega,vomega,relativeSpeed,verticalSpeed,env};
  if(focus)g.lesson.focusContact=candidate;
  if(g.lesson?.hidden){env.fade=0;candidate.on=false}
  if(prefer){best=candidate;low=level;priority=rank;if(hit)surface=hit.t}
 }
 // Course metrics still follow the requested target. A hidden rear body
 // cannot receive a visible on-target sample through a nearer figure.
 if(lesson?.switching&&lesson.focusContact&&lesson.focusContact!==best)lesson.focusContact.on=false;
 return best;
}
export function assistStep(g,u,ct,dt,baseRate=null){
 if(g.c.zoneModel)return zoneStep(g,u,ct,dt,baseRate);
 // Explicit 2.2 comparison. This branch is never mixed into the zone calculation.
 const c=g.c,s=u.st;
 const eligible=!!(u.hasPad&&!u.pointer&&c.targetComp&&ct&&!ct.b.plate&&g.meleeTime<=0&&!g.lesson?.hidden);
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

// The diagrams give relative sizes, not world units. A zone's dimensions are
// relative to a single moving reference ellipse, shared with the HUD.
// D = no extra turn, A = inward acceleration, B = braking. C reshapes B.
export const zones=Object.freeze({blueX:3.55,blueY:1.87,goldX:2.17,goldY:1.23});
const hipCut=[20,30,50,55,60,60,60,-1],adsCut=[20,20,30,35,50,-1,-1,-1];
export function cutoff(c,zoom=0,tier=c.standardOptic?c['s'+scopeIndex[c.optic]]:c.zoom){
 if(c.alc||c.benchWhole===true)return -1;
 const hip=hipCut[c.look-1],ads=adsCut[tier-1];
 const base=hip<0||ads<0?(zoom<.5?hip:ads):mix(hip,ads,zoom);
 return base>0?base*c.cutoffScale*.01:-1;
}
// The optional ALC comparison widens only the horizontal hip response.
// Keep B nested in A, keep D and vertical radii fixed. A fully raised
// sight always uses the stored ADS geometry, even with an ALC sample.
export const brakeWidth=(c,zoom)=>c.alc&&c.zoneModel?mix((c.alcWidth??100)*.01,1,zoom):1;
export const amberWidth=width=>Math.max(zones.goldX,width*1.15);
const inside=(x,y)=>band((1-x*x-y*y)/.13);
// x and y point from the reticle towards the body. An object travelling
// right keeps the brake on its right half. The same applies in reverse.
export function zoneWeights(side,up,travel,gate,out={},width=1){
 const {blueX,blueY,goldY}=zones;
 const goldX=amberWidth(width);
 out.blue=inside(side/blueX,up/blueY);
 out.gold=inside(side/goldX,up/goldY);
 out.direction=gate>0&&Math.abs(travel)>=gate?Math.sign(travel):0;
 out.brake=inside(side/width,up)*(out.direction?band(.5-side*out.direction/.075):1);
 return out;
}
// The coefficient is referenced to each manual axis before the common
// brake. The stationary share is a training assumption. Changing direction
// never reuses an earlier velocity or injects a new source of rotation.
export function inwardShare(speed,fullSpeed){
 return .60+.40*speedGain(Math.abs(speed),fullSpeed);
}
function axisGain(rate,offset,speed,limit,fullSpeed){
 if(rate*offset<=0)return 0;
 return limit*inwardShare(speed,fullSpeed)*band(Math.abs(offset)/.04);
}
function zoneStep(g,u,ct,dt,baseRate){
 const c=g.c,s=u.st,env=ct?.env;
 const live=!!(u.hasPad&&!u.pointer&&c.targetComp&&ct&&!ct.b.plate&&g.meleeTime<=0&&!g.lesson?.hidden);
 const fade=live?(ct.sampleFade??env.fade):0;
 const w=fade*band((Math.max(s.r,u.move.r)-.03)/.03);
 const gate=cutoff(c,ct?.sampleZoom??g.zoom,env?.tier);
 const angular=ct?ct.omega*deg:0;
 const z=zoneWeights(ct?.side??999,ct?.signedY??999,angular,gate,g.zones||(g.zones={}),brakeWidth(c,ct?.sampleZoom??g.zoom));
 // Only manual turn input can get faster. No position correction, replayed
 // motion, target lock or stored acceleration on the way through the ring.
 const blue=z.blue*w,brake=z.brake*w*c.assist*.01;
 const hold=blue>.005,friction=1-brake;
 const speed=ct?.relativeSpeed||0;
 // A moving left stick must not amplify an idle look stick. Use physical
 // travel for intent, independent of response curve and the manual speed.
 const intent=band((s.r-.03)/.03);
 const horizontal=ct?Math.abs(ct.omega*(ct.sampleDistance??ct.d)):0;
 const lift=Math.abs(ct?.verticalSpeed??0);
 z.horizontal=horizontal;z.lift=lift;z.manual=intent;
 z.gainX=0;z.gainY=0;
 let x=0,y=0;
 if(w>0&&z.gold>0&&c.adhere&&intent>0){
  const r=baseRate||turnRate(c,s,g.manualZoom??g.lens.response(g.zoom),0,0,0,0,c.turnModel?g.lens.sample:g.lens.active);
  const limit=c.adhere/100*z.gold*fade*intent;
  // Figure motion on one axis cannot fill the other axis. Keep the
  // projected outline centre independent of the higher chest scoring mark.
  z.gainX=axisGain(r.x,ct.side,horizontal,limit,c.fullSpeed);
  z.gainY=axisGain(r.y,ct.signedY,lift,limit,c.fullSpeed);
  x=r.x*z.gainX;y=r.y*z.gainY;
 }
 const boost=Math.max(z.gainX,z.gainY);
 x*=friction*rad;y*=friction*rad;
 g.contact=ct;g.relativeSpeed=speed;g.angularSpeed=angular;g.cutoff=gate;
 g.slow=brake;g.turnHelp=x;g.tipHelp=y;g.followGain=boost;
 g.influence=blue;g.guided=hold||brake>0||boost>0;
 g.followFull=boost>0&&boost===c.adhere/100&&brake===0;
 g.helpState=!c.targetComp?'补偿关闭':!u.hasPad||u.pointer?'手柄未接管':!ct?'等待目标':ct.b.plate?'圆靶无补偿':
  g.meleeTime>0?'近战中':env.normalScale<=0?'普通 8 档':env.adsScale<=0?'狙击镜关闭':env.enabled<=0?'姿态关闭':env.reach<=0?'距离范围外':
  !z.blue?'区域外':!w?'等待摇杆':brake&&boost?'加速与减速':brake?'进入减速区':boost?'向内加速':hold?'额外转向停用':'等待进入';
 if(g.guided)g.helpTime+=dt;
 g.helpArc+=Math.hypot(x,y)*dt*deg;
 if(g.followFull)g.fullTime+=dt;
 return {friction,x,y,extraFactor:hold?0:1};
}

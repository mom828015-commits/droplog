// Original range hardware. The display names are training references only.
// No commercial model, texture, sound, animation or silhouette is embedded.
import * as T from './three.module.min.js';
import {group,block,ball,hoop,cylinder,panel,rod,bake,sign,dark,coal,metal,cream,hot,mint} from './art.js';
import {clamp,mix} from './controls.js';
import {isLong,mag} from './sights.js';
import {catalog} from './catalog.js';
const silver=0x80989c,deep=0x13212c,steel=0x455665,chalk=0xe6e7d8,orange=0xff673c;
const parts=[
// chassis length, receiver half-width, tube, paint, pattern, clip style
 [.395,.046,.11,0xf56532,1,1],[.53,.049,.148,0x399eac,2,2],[.561,.055,.164,0xcb8745,4,0],[.25,.052,.091,0xf2e7cc,3,3],
 [.519,.058,.175,0xd9a540,5,2],[.556,.061,.16,0xbbd5bb,6,4],[.56,.051,.147,0xa6bcb9,3,1],[.565,.061,.212,0x5878d3,7,4],
 [.362,.051,.094,0xeba339,4,1],[.415,.052,.073,0xc15448,2,2],[.406,.055,.103,0xa6bd7c,6,1],[.411,.047,.098,0x44bcbb,7,4],
 [.604,.067,.22,0x7cbd93,7,5],[.618,.071,.17,0xdf6546,6,4],[.597,.066,.22,0xbb843c,5,5],[.632,.066,.253,0xc4c4b9,2,5],
 [.579,.047,.176,0x778d9b,2,2],[.629,.066,.215,0x40b2b3,7,4],[.572,.043,.276,0xb66742,5,0],[.362,.046,.121,0x50b1c8,6,0],
 [.678,.049,.298,0xdac88e,2,2],[.724,.052,.35,0x8894d3,3,1],[.698,.071,.226,0x46d4c3,7,4],[.739,.068,.394,0xcb6135,5,3],
 [.434,.054,.172,0xf4b943,1,5],[.516,.073,.153,0xea6947,4,0],[.25,.05,.081,0xc57046,4,1],[.229,.036,.044,0x77a9bc,1,1],[.262,.04,.056,0x7b9bc3,7,1]
];
export const chassis=parts;
const white=0xebe8d5;
function tube(o,c,x,y,z,r,len,n=16,lit=false){
 return cylinder(o,c,x,y,z,r,r,len,n,Math.PI/2,0,0,lit);
}
function limb(p,c,x,y,z,X,Y,Z,r,R){
 const v=new T.Vector3(X-x,Y-y,Z-z);
 const q=cylinder(p,c,(x+X)/2,(y+Y)/2,(z+Z)/2,R,r,v.length(),12);
 q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return q;
}
function gauntlet(parent,x,y,z,forward=false,off=false){
 const p=group(parent,x,y,z),s=off?-1:1;
 const v=forward?-1:s;
 limb(p,0x1c2a34,v*.327,-.292,.229,v*.019,-.023,0,.098,.058);
 limb(p,0x727f83,v*.181,-.166,.127,v*.06,-.061,.038,.083,.064);
 limb(p,deep,v*.144,-.14,.104,v*.131,-.128,.093,.088,.086);
 limb(p,orange,v*.083,-.085,.055,v*.066,-.071,.043,.075,.073);
 ball(p,dark,0,0,0,.056,.067,.055);
 panel(p,0x354957,-.035*v,.011,-.013,.077,.073,.084,.014,-.3,.07,.49*v);
 for(let i=0;i<4;i++){
  const dx=forward?.008:-.029*s;
  panel(p,deep,dx,forward?.043:.039-i*.021,forward?-.043+i*.025:-.054,.088,.017+Number(forward)*.042,.02+Number(!forward)*.011,.006,0,0,forward?.13:0);
  panel(p,steel,forward?-.039:.015,forward?.042:.039-i*.02,forward?-.041+i*.025:-.07,.021,.015,.019,.004);
 }
 panel(p,coal,forward?-.042:.027,.044,.031,.037,.046,.099,.011,-.32,-.17,-.19);
 if(forward){
  panel(p,silver,-.084,-.047,.042,.019,.085,.112,.006,.31,.14,-.52);
  panel(p,mint,-.094,-.037,.061,.006,.009,.07,.001,.31,.14,-.52,true);
 }
 return bake(p);
}
function receiver(holder,i){
 const [len,r,tip,c,style,clip]=parts[i],w=catalog[i];
 const small=w.kind==='HG'||w.id==='mozambique',long=w.kind==='SR',double=[8,13,17,25,26].includes(i);
 const chassis=group(holder),front=-len-.148,muzzle=front-tip,back=-.061;
 const core=group(chassis),top=-.071,bottom=small?-.155:-.189,base=(top+bottom)*.5;
 const energy=style===6||style===7;
 const tint=energy?0x63ecd1:0xff8856;
 const blockAt=(x,Y,z,W,H,D,main,angle=0)=>panel(core,main,x,Y,z,W,H,D,.009,0,0,angle);
 if(i===19){
  // Flexible split bow. String is driven by the draw phase.
  const handle=group(chassis);
  panel(handle,metal,0,-.067,-.394,.047,.286,.063,.013);
  for(const s of [-1,1]){
   rod(handle,coal,[0,.05*s,-.39],[.031,.204*s,-.431],.055,.076);
   rod(handle,c,[.031,.193*s,-.441],[.014,.394*s,-.314],.043,.075);
   rod(handle,silver,[.008,.392*s,-.319],[0,.502*s,-.178],.024,.032);
   cylinder(handle,coal,0,.499*s,-.178,.056,.056,.048,16,0,0,Math.PI/2);
   cylinder(handle,c,.025,.499*s,-.178,.034,.034,.015,16,0,0,Math.PI/2);
   rod(handle,0xa6b7b4,[.021,.499*s,-.171],[.021,.08*s,-.111],.006,.006);
  }
  tube(handle,mint,.036,-.011,-.392,.004,.614,9,true);
  cylinder(handle,c,.036,-.011,-.735,.018,.002,.078,8,-Math.PI/2);
  bake(handle);return {chassis,front:-.397,muzzle:-.736,small:false,bow:true,len:.375,r,base:-.093,clip:0};
 }
 blockAt(0,base,(front+back)/2,r*2,bottom*-1+top,back-front,deep);
 blockAt(0,top+.009,front*.54,1.79*r,.029,-front*.78,steel);
 blockAt(0,top+.022,-.204,r*1.72,.017,.176,coal);
 const rear=small?-.108:-.166;
 panel(core,small?c:steel,0,base-.012,rear,r*2.16,.136,small?.128:.194,.017,-.081);
 panel(core,dark,0,base+.005,-.055,r*1.76,.092,.042,.009);
 panel(core,0x121c21,0,base+.003,-.03,.068,.047,.013,.004);
 for(let n=0;n<3;n++)panel(core,n===0?orange:mint,(n-1)*.018,base+.005,-.021,.011,.007,.005,.001,0,0,0,true);
 // Recessed rail cuts, angular handguard and high-contrast safety catches.
 for(const s of [-1,1]){
  const x=s*r;
  blockAt(x,base+.009,front*.595,.024,.078,len*.586,c,s*.093);
  blockAt(x*1.14,base-.01,front*.62,.014,.025,len*.45,deep);
  panel(core,s*(r+.011),top-.02,rear,.024,.049,small?.097:.178,.008,0,0,-s*.28);
  const vents=small?3:4+(i%5);
  for(let n=0;n<vents;n++){
   const z=front*.74+n*.023;
   panel(core,n===0?tint:steel,x*1.31,base+.001,z,.007,.038,.011,.001,.29,0,0,energy&&n===0);
  }
  if(style===1||style===5||style===7){
   panel(core,white,s*(r+.012),top-.008,front*.81,.026,.065,.127,.008,-.39,0,-s*.32);
   panel(core,deep,s*(r+.027),top-.004,front*.825,.012,.029,.071,.002,-.3);
  }
  if(energy){
   tube(core,deep,x*1.06,base-.013,front*.82,.026,.223);
   tube(core,tint,x*1.06,base-.013,front*.82,.028,.151,12,true);
   for(let j=0;j<4;j++)tube(core,dark,x*1.06,base-.013,front*.82+(j-1.5)*.039,.032,.012);
  }
  if(long){
   tube(core,steel,x*1.31,base-.011,-.204,.018,.169);
   cylinder(core,c,x*1.74,base-.006,-.133,.032,.032,.054,12,0,0,Math.PI/2);
  }
  for(let j=0;j<(small?2:5);j++)panel(core,coal,x*.65,top+.025,-.278-j*.025,.031,.012,.012,.003);
  tube(core,silver,s*r*.765,base+.02,rear,.008,.081,8);
 }
 if(!small){
  panel(core,steel,0,base-.011,-.028,r*1.67,.124,.082,.014);
  panel(core,coal,0,base-.013,.052,r*1.38,.077,.136,.011);
  panel(core,dark,0,base-.043,.128,r*1.91,.196,.054,.015,.08);
  panel(core,c,0,base-.016,.058,r*1.47,.022,.085,.008);
  if(style===5||style===2){
   panel(core,c,0,base-.043,.095,r*1.68,.086,.096,.018,-.288);
   panel(core,steel,0,base-.095,.106,r*1.66,.041,.036,.006);
  }
 }
 // Grip, trigger guard, magazine well, and moving bolt housing.
 panel(core,dark,0,bottom-.054,-.188,.058,.157,.087,.012,-.27);
 panel(core,coal,0,bottom-.044,-.229,.041,.017,.095,.004);
 panel(core,steel,0,bottom-.019,-.265,.044,.07,.019,.005,.253);
 cylinder(core,hot,-r-.013,base-.029,-.163,.013,.012,.016,12,0,0,Math.PI/2);
 if(clip===3&&small){
  cylinder(core,gunmetal(),0,base-.005,-.23,.083,.083,.121,12,Math.PI/2);
  for(let n=0;n<6;n++)tube(core,0xa48657,.059*Math.sin(n*Math.PI/3),base-.005+.059*Math.cos(n*Math.PI/3),-.22,.014,.111);
 }
 const clipZ=small?-.193:style===5?-.109:-.3;
 const magazine=group(chassis,0,bottom,clipZ);
 if(clip===5){
  cylinder(magazine,dark,0,-.067,0,.11,.113,.179,16,0,0,Math.PI/2);
  cylinder(magazine,c,0,-.067,.092,.088,.088,.018,16,0,0,Math.PI/2);
  tube(magazine,steel,0,-.067,.105,.066,.023);
 }else if(clip&&(!small||clip===1)){
  const bend=clip===2?.28:-.09;
  panel(magazine,steel,0,-.089,0,.071,.221,.109,.01,bend);
  panel(magazine,c,0,-.193,-.188*bend,.078,.03,.124,.006,bend);
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)panel(magazine,clip===4?mint:dark,s*.037,-.094,.026*(j-1)-bend*.08,.007,.128,.014,.002,bend,0,0,clip===4);
  }
 }
 if(i===2||i===25){
  tube(core,metal,0,bottom,front+.111,.039,.347);
  for(let j=0;j<6;j++)tube(core,j===2?c:deep,0,bottom,front+.142+j*.022,.051,.017);
 }
 const width=double?.024:0;
 for(const x of double?[-width,width]:[0]){
  const rr=double?.022:long?.031:.028;
  tube(core,metal,x,base,front-tip*.44,rr,tip+.092);
  for(let n=0;n<3;n++)tube(core,n===2?c:coal,x,base,front-n*tip*.18,rr*1.16,.023);
  tube(core,coal,x,base,muzzle,rr*1.26,long?.138:.073);
  tube(core,steel,x,base,muzzle-.042,rr*1.28,.008);
 }
 if(i===17)tube(core,tint,0,base-.048,muzzle+.012,.022,.115);
 if(long||style===7)for(let j=0;j<4;j++)tube(core,c,0,base,muzzle+.066+j*.019,.039,.009);
 const bolt=group(chassis,0,top-.003,-.172);
 panel(bolt,silver,r+.009,0,0,.026,.034,.136,.006);
 panel(bolt,dark,r+.035,0,.033,.069,.022,.026,.006);
 panel(bolt,c,r+.071,0,.034,.018,.011,.016,.002);
 bake(core);bake(magazine);bake(bolt);
 return {chassis,front,muzzle,small,bow:false,len,r,base,clip,magazine,bolt};
}
function gunmetal(){return 0x404b55}


function sight(o,index){
 const mount=group(o,0,0,-.246);
 if(index===16)return mount;
 if(index===7){
  for(const s of [-1,1]){
   panel(mount,steel,s*.024,-.018,.08,.015,.061,.022,.004,0,0,s*-.17);
   panel(mount,mint,s*.022,-.001,.093,.009,.006,.003,.001,0,0,0,true);
  }
  panel(mount,metal,0,-.023,-.135,.012,.045,.018,.003);
  panel(mount,orange,0,-.004,-.124,.008,.014,.002,.001,0,0,0,true);
 }else if(mag[index]===1&&index!==8){
  // Etched open optic. The centre dot remains in the HUD so its anchor is the projectile ray.
  for(const s of [-1,1]){
   panel(mount,deep,s*.058,-.01,0,.015,.115,.027,.006,0,0,s*-.15);
   panel(mount,steel,s*.046,.046,0,.061,.013,.024,.004,0,0,s*-.41);
   panel(mount,hot,s*.036,-.038,.018,.022,.006,.004,.001,0,0,0,true);
  }
  panel(mount,metal,0,-.053,0,.126,.022,.065,.006);
  if(index===14)hoop(mount,deep,0,0,0,.061,.007);
 }else{
  const high=isLong(index),size=high?.072:mag[index]>=3?.077:.065;
  const len=high?.273:mag[index]>2?.154:.088;
  for(let k=0;k<=6;k++){
   const near=k===6,far=k===0;
   const r=size+((near||far)?.006:0);
   hoop(mount,k===5?steel:k===1?0x69858b:coal,0,0,len*(k/6-.48),r,near?.012:far?.009:.008);
  }
  for(let k=0;k<16;k++){
   const n=Math.PI*2*k/16,x=Math.cos(n)*size,y=Math.sin(n)*size;
   panel(mount,k%4===0?steel:metal,x,y,0,.014,size*.44,len,.003,0,0,n);
  }
  cylinder(mount,deep,0,size+.014,0,.028,.026,.038,16);
  cylinder(mount,silver,0,size+.031,0,.023,.023,.008,16);
  cylinder(mount,dark,size+.008,0,0,.028,.027,.039,14,0,0,Math.PI/2);
  cylinder(mount,orange,size+.026,0,0,.013,.014,.009,14,0,0,Math.PI/2);
  panel(mount,coal,0,-size+.004,0,.074,.03,len*.6,.006);
 }
 return bake(mount);
}
function makeFlash(parent,w){
 const o=group(parent,0,w.base,w.muzzle-.036);
 cylinder(o,0xffefa8,0,0,-.051,.009,.044,.14,7,-Math.PI/2,0,0,true);
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3;
  rod(o,i%2?0xffa54b:0xffdf73,[0,0,0],[.083*Math.cos(a),.083*Math.sin(a),-.099],.008,.009,true);
 }
 return bake(o);
}
function playerHand(root,i,side){
 const o=group(root),r=receiver(o,i);
 const hand=gauntlet(o,0,-.237,-.175,false,side<0);
 const support=gauntlet(o,-.035,-.205,r.front*.75,true);support.visible=!r.small;
 const flash=makeFlash(o,r);flash.visible=false;
 return {o,r,hand,support,flash,side,optic:-1,sight:null};
}
export class Viewmodel{
 constructor(scene){
  this.scene=scene;this.cache=new Map();this.current=[];this.aim=null;this.id=-1;
 }
 model(i,dual=false){
  if(this.id===i&&this.current.length===1+Number(dual))return;
  for(const item of this.current)item.o.visible=false;
  this.id=i;
  const get=side=>{
   const k=i*2+Number(side<0);
   if(!this.cache.has(k))this.cache.set(k,playerHand(this.scene,i,side));
   const m=this.cache.get(k);m.o.visible=true;return m;
  };
  this.current=dual?[get(1),get(-1)]:[get(1)];
 }
 change(m,op){
  if(m.optic===op)return;
  if(m.sight){
   m.sight.traverse(obj=>{if(obj.userData.baked){obj.geometry.dispose();obj.material.dispose()}});
   m.o.remove(m.sight);
  }
  m.sight=sight(m.o,op);m.optic=op;
  if(m.r.bow)m.sight.position.x=.035;
 }
 draw(g,time){
  const w=g.weapon,op=g.optic;
  this.model(g.gun,w.dual);
  const z=g.zoom,s=z*z*(3-2*z),hip=1-s;
  const reload=clamp(1-g.reload/Math.max(.001,g.loadTotal),0,1),load=g.reload?Math.sin(Math.PI*reload):0;
  const swap=g.swapping?Math.sin(Math.PI*g.swapping/g.swapTotal):0;
  const bob=clamp(g.speedNow/6,0,1)*hip,punch=g.meleeTime?Math.sin(Math.PI*g.meleeTime/.52):0;
  for(const m of this.current){
   const {o,r,side}=m;
   this.change(m,op);
   const firing=!w.dual||side===(g.stats.shots%2===0?-1:1);
   const recoil=g.punch*(firing?1:.045);
   const y=(w.dual?.118:.161*hip)+.014;
   const shake=recoil*(w.kind==='SG'||w.kind==='SR'||w.id==='wingman'?1.46:.82);
   const lower=w.dual?.071:0,near=mag[op]>=2&&op!==16;
   const offsetX=w.dual?.17+.046*hip:r.bow?-.035+.237*hip:.209*hip;
   const distance=w.dual?.31:.168+.082*hip+(near?.044:0);
   const bobX=.013*Math.sin(g.walk)*bob,bobY=.008*Math.sin(g.walk*2)*bob;
   o.position.set(side*offsetX+bobX-.061*load,-y+shake*.006+bobY-load*.106-swap*.5-.19*punch-lower,-distance+shake*.021+load*.081-.128*punch);
   o.rotation.set(.032*hip+shake*.066-load*.53+.21*punch,.13*hip*side+load*.34*side,(-.098*hip-load*.62+.031*Math.sin(g.walk)*bob)*side);
   o.scale.set(1,1,1);
   if(w.dual){o.rotation.y+=.095*side;o.rotation.z-=.067*side}
   if(r.bow){
    r.chassis.rotation.z=.19*hip;
    m.hand.position.z=-.35+.228*g.charge;
   }
   if(r.bolt)r.bolt.position.z=-.172+shake*.074+.036*Math.sin(2*Math.PI*reload)*load;
   if(r.magazine)r.magazine.position.y=-.192-Math.max(0,Math.sin((reload-.1)*Math.PI*1.36))*.346*load*(r.clip!==0);
   m.support.position.y=-.205-.19*load;
   m.support.position.z=r.front*.75+.12*load;
   m.support.visible=!r.small;
   m.flash.visible=!r.bow&&firing&&g.time-g.lastShot<.032;
   if(m.flash.visible){m.flash.rotation.z=time*179;m.flash.scale.setScalar((near?.57:.76)+recoil*.36)}
   if(z>.952&&(isLong(op)||mag[op]>=3&&op!==16))o.visible=false;else o.visible=true;
   m.sight.position.y=.014;
   m.sight.visible=!w.dual;
  }
 }
}


// Rotate the in-range meshes on the workbench. Only one preview is resident.
export function inspectModel(scene,i,optic){
 const root=group(scene),center=group(root),model=receiver(center,i);
 const glass=sight(center,optic);glass.position.y=.014;
 if(model.bow)glass.position.x=.035;
 const box=new T.Box3().setFromObject(center,true),s=box.getSize(new T.Vector3());
 box.getCenter(center.position).multiplyScalar(-1);
 return {root,s,key:i+'/'+optic,dispose(){
  root.removeFromParent();
  root.traverse(n=>{if(n.userData.baked){n.geometry.dispose();n.material.dispose()}});
 }};
}

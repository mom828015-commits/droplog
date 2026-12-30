// Original workshop assemblies. Distances here are local drawing units:
// +u goes forward along -Z, +v down; camera and input are always independent.
import * as T from './three.module.min.js';
import {add,mat,group,block,ball,rod,pipe,sweep,cylinder,bake,panel} from './art.js';
import {catalog} from './catalog.js';
const ink=0x101721,rubber=0x252c35,oxide=0x334353,blue=0x374d5b,steel=0x5e747c,edge=0x9aacac,
 brass=0xc79c52,gold=0xf1c369,ivory=0xe3e4d5,flame=0xff6942,glow=0x79f4e4,azure=0x45b8f7,
 plum=0x4c3163,indigo=0x262c58,leather=0x754331,grain=0xb06534;
const both=[-1,1],half=Math.PI*.5;
const v3=(u,y,x=0)=>[x*.001,-y*.001,-u*.001];
const put=(p,u,y,x=0)=>p.position.set(x*.001,-y*.001,-u*.001);
const box=(p,c,u,y,x,d,h,w,e=2,angle=0,g=false)=>
 panel(p,c,x*.001,-y*.001,-u*.001,w*.001,h*.001,d*.001,e*.001,angle,0,0,g);
function shell(p,c,rows,bevel=.37,hot=false){
 return sweep(p,c,rows.slice().reverse().map(([u,y,w,h,x=0])=>[-u*.001,-y*.001,w*.001,h*.001,x*.001]),bevel,hot);
}
function plate(p,c,x,w,pts,e=1,lit=false){
 const s=new T.Shape(pts.map(([u,v])=>new T.Vector2(u*.001,-v*.001)));
 const r=Math.min(w*.4,e)*.001;
 const mesh=new T.ExtrudeGeometry(s,{depth:w*.001-2*r,steps:1,bevelEnabled:r>0,bevelThickness:r,bevelSize:r,bevelSegments:1});
 mesh.translate(0,0,-w*.0005+r);mesh.rotateY(half);
 return add(p,mesh,mat(c,lit),x*.001,0,0);
}
function cheeks(p,c,x,w,pts,e=1,lit=false){for(const k of both)plate(p,c,k*x,w,pts,e,lit)}
function wire(p,c,line,r,hot=false,n=9){return pipe(p,c,line.map(a=>v3(...a)),r*.001,hot,n)}
function strut(p,c,a,b,w,h=w,hot=false){return rod(p,c,v3(...a),v3(...b),w*.001,h*.001,hot)}
function tube(p,c,u,y,x,r,len,n=14,lit=false,tip=r){
 return cylinder(p,c,x*.001,-y*.001,-u*.001,r*.001,tip*.001,len*.001,n,half,0,0,lit);
}
function disk(p,c,u,y,x,r,h,n=14,lit=false){
 return cylinder(p,c,x*.001,-y*.001,-u*.001,r*.001,r*.001,h*.001,n,0,0,half,lit);
}
function pins(p,w,coords,r=5,col=steel){
 for(const k of both)for(const [u,y]of coords){
  disk(p,ink,u,y,k*w,r+1.8,3,10);disk(p,col,u,y,k*(w+2),r,2,8);
  disk(p,rubber,u,y,k*(w+3.3),r*.49,1,6);
 }
}
function gills(p,w,u,v,n,space=16,h=26,skew=-.36,color=steel,light=false){
 for(const k of both)for(let i=0;i<n;i++){
  const a=u+i*space;
  box(p,ink,a,v,k*w,space*.59,h,4,1,skew);
  box(p,color,a+2,v-h*.15,k*(w+2),space*.23,h*.63,1,0,skew,light);
 }
}
function ribs(p,u,v,x,n,len,width,height,angle=0,c=rubber){
 for(let i=0;i<n;i++)box(p,c,u+i*len,v,x,len*.59,height,width,1,angle);
}
function rail(r,u,to,y=63,wide=41,c=oxide,slots=8){
 const p=r.core;
 shell(p,c,[[u-12,y+9,wide*.39,6],[u,y+5,wide*.5,10],[to,y+5,wide*.5,10],[to+17,y+10,wide*.38,5]]);
 ribs(p,u+7,y-4,0,slots,(to-u)/slots,wide+1.5,9,0,rubber);
 for(const k of both)box(p,steel,(u+to)*.5,y+2,k*wide*.49,to-u,3,2,0);
}
function seat(r,mode,u,v,x=0){
 const m=r.magazine;
 put(m,u,v,x);r.feed=mode;r.seat=m.position.clone();
 return m;
}
function bolt(r,mode,u,v,x=0){
 put(r.bolt,u,v,x);r.cycle=mode;r.rail=r.bolt.position.clone();return r.bolt;
}
function grip(r,u=194,v=157,slant=46,length=137,w=48,c=rubber){
 const p=r.core,t=u-slant,b=v+length;
 plate(p,ink,0,w+6,[[u-39,v+2],[u+28,v],[u+38,v+27],[t+29,b-22],[t+37,b-5],[t+31,b+3],[t-31,b+3],[t-39,b-9],[u-31,v+41]],4);
 cheeks(p,c,w*.5+2,8,[[u-28,v+23],[u+24,v+23],[t+23,b-12],[t-26,b-12]],3);
 for(let j=0;j<6;j++)for(const k of both){
  const f=(j+2)/9;
  box(p,j===5?steel:ink,u-f*slant,v+length*f+8,k*(w*.5+6),44,5,2,0,-.19);
 }
 pins(p,w*.5+4,[[t-11,b-19],[u-18,v+34]],3.2);
 box(p,oxide,t,b,0,82,10,w+12,3);
 wire(p,ink,[[u+54,v+6],[u+103,v+14],[u+98,v+58],[u+21,v+55]],7);
 wire(p,edge,[[u+54,v+12],[u+50,v+27],[u+59,v+42]],3,false,5);
 r.hold=v3(u-slant*.47,v+length*.5);
}

// The rear silhouette reads differently from the gallery and in the grip pass.
// Each design uses the same attachment point as the original grip animation.
const braces=[
 'fold','strut','saddle',null,'case','pack','spine','twin','fold','brace',
 'case','twin','tank','pack','tank','brace','spine','case','saddle',null,
 'precision','precision','tank','precision','strut','spine'
];
function tail(r,type,end,u,v,w,c){
 const p=r.core,id=r.gun,kind=braces[id]||(type?'brace':'case'),D=u-end;
 const m=f=>end+f*D,roll=kind==='saddle'?.205:kind==='precision'?-.058:.083;
 const accent=[brass,0x31978e,brass,edge,gold,0xb5d73a,0xaa4c33,azure,gold,flame,0xcaa242,0x30adaa,
  0x769b76,flame,brass,flame,0xe78b45,0x7edfd9,brass,brass,0x466dd2,0x9f91d5,0x22babb,0xcb542c,0xe7bd7e,0xcb5525][id]||steel;
 if(kind==='saddle'){
  // Curved walnut-like upper edge and a scallop under the wrist.
  const timber=id===18?0x945339:0x84442e;
  shell(p,timber,[[end,v+25,w-3,59],[m(.1),v+24,w+1,56],[m(.37),v+9,w,43],[m(.55),v-4,w-3,32],[m(.73),v-11,w-8,24],[m(.86),v-6,w-6,29],[u,v,w,37]],.76);
  for(const k of both){
   const x=k*(w+1);
   for(let i=0;i<4;i++)wire(p,i===3?grain:0x693928,
    [[m(.05),v+6+i*13,x],[m(.29),v-1+i*10,x-.5*k],[m(.52),v-12+i*6,x-4*k],[m(.71),v-11+i*4,x-9*k]],.86);
   plate(p,leather,x,4,[[m(.09),v-18],[m(.37),v-22],[m(.50),v-12],[m(.18),v+11],[m(.1),v+4]],.9);
   for(let i=0;i<6;i++)box(p,grain,m(.14+i*.039),v-7-i*1.5,x+k*2,3,17,1,.2,-.48);
   wire(p,gold,[[m(.21),v+54,x-3*k],[m(.38),v+39,x-3*k],[m(.63),v+10,x-6*k]],1.7);
  }
  shell(p,brass,[[m(.76),v-9,w-5,28],[m(.80),v-9,w-4,29]],.67);
 }else if(kind==='precision'){
  // Slotted recoil shoe, adjustable cheek rest and independent lower rail.
  const pale=id===20?0xd0d6df:id===21?0x636382:0x524e4a;
  const loft=id===20?43:id===21?26:34;
  shell(p,ink,[[end,v+3,w-11,22],[m(.22),v-11,w-9,17],[m(.68),v-12,w-11,15],[u,v-3,w-4,24]],.51);
  shell(p,pale,[[m(.06),v-loft+18,w-11,9],[m(.17),v-loft,w-3,15],[m(.58),v-loft,w-2,19],[m(.77),v-21,w-6,15],[m(.85),v-11,w-11,8]],.5);
  for(const k of both){
   const x=k*(w-4);
   strut(p,steel,[m(.04),v+55,k*16],[m(.94),v+23,k*16],9,7);
   plate(p,oxide,x,10,[[end,v-19],[m(.26),v-37],[m(.22),v-4],[m(.125),v+16],[m(.125),v+64],[end,v+81]],2);
   plate(p,accent,x+k*2,4,[[m(.21),v-loft-1],[m(.6),v-loft-4],[m(.7),v-loft+8],[m(.25),v-loft+6]],1);
   disk(p,ink,m(.13),v+1,x+k*5,15,8);
   disk(p,steel,m(.13),v+1,x+k*12,11,9,10);
   disk(p,accent,m(.13),v+1,x+k*18,5,5,8);
   plate(p,c,x,9,[[m(.55),v+30],[m(.69),v+8],[m(.76),v-11],[u,v-15],[u,v+23],[m(.93),v+38],[m(.65),v+51]],3);
   for(let j=0;j<5;j++)box(p,edge,m(.35+j*.052),v-4,x,4,j%2?6:12,2,0);
  }
  box(p,steel,m(.27),v-21,0,27,21,w*1.54,5);
  box(p,ink,m(.57),v-17,0,19,28,w*1.5,4);
 }else if(kind==='tank'||kind==='case'||kind==='pack'||kind==='spine'){
  const big=kind==='tank',pack=kind==='pack',high=big?58:pack?49:45;
  const far=kind==='spine'?59:high;
  shell(p,rubber,[[end,v+15,w-8,far],[m(.17),v+10,w,high],[m(.42),v-2,w-3,high-7],[m(.73),v-8,w-7,high-15],[u,v,w,37]],.58);
  shell(p,c,[[m(.07),v+12,w-5,high-10],[m(.19),v+6,w+1,high+1],[m(.52),v-4,w+3,high-5],[m(.91),v-7,w-4,high-16]],.41);
  for(const k of both){
   const x=k*(w+1);
   plate(p,big?oxide:ink,x,6,[[m(.21),v-21],[m(.29),v-30],[m(.58),v-32],[m(.82),v-16],[m(.69),v+5],[m(.27),v+22],[m(.21),v+14]],1);
   if(pack||big){
    const off=big?0:-6;
    tube(p,ink,m(.51),v+off,x,17,D*.55,14);
    tube(p,steel,m(.47),v+off,x,15,D*.44,16);
    for(let i=0;i<5;i++)tube(p,i===0||i===4?accent:rubber,m(.32+i*.078),v+off,x,18,7,14);
   }else{
    for(let i=0;i<5;i++)box(p,i===0?accent:steel,m(.3+i*.068),v-3-i*2,x+3*k,6,28-i,4,1,-.44);
   }
   wire(p,accent,[[m(.24),v+high-7,x-5*k],[m(.42),v+high-13,x-3*k],[m(.74),v+high-24,x-7*k],[m(.89),v+high-29,x-8*k]],2.6);
  }
  if(big)box(p,ink,m(.31),v-high,0,D*.41,21,w*1.68,6,-.11);
  if(kind==='spine')strut(p,steel,[m(.07),v+66,0],[m(.95),v+17,0],16,10);
  if(!big)box(p,oxide,m(.63),v-high+4,0,D*.34,15,w*1.37,4,-.092);
 }else{
  const fold=kind==='fold',twin=kind==='twin',y=fold?25:15;
  for(const k of both){
   const x=k*w*.63;
   tube(p,steel,m(.49),v-y,x,fold?6:twin?13:9,D,12);
   tube(p,c,m(.66),v-y,x,fold?9:twin?16:12,.54*D,12);
   strut(p,oxide,[end+14,v+47,x],[u-1,v+(fold?29:10),x],fold?8:11,7);
   plate(p,c,k*(w-6),7,[[m(.02),v-y-13],[m(.14),v-y-23],[m(.24),v-y+8],[m(.12),v+15],[m(.11),v+62],[m(.01),v+63]],1.6);
   if(!fold){
    plate(p,rubber,k*(w-5),7,[[m(.28),v-y-18],[m(.46),v-y-27],[m(.66),v-y-24],[m(.59),v-y+6],[m(.32),v-y+4]],2);
    for(let j=0;j<4;j++)box(p,j===0?accent:steel,m(.34+j*.059),v-y-8,k*(w+.5),5,16,4,1,.4);
   }
   if(twin)wire(p,accent,[[m(.08),v+37,x],[m(.19),v+23,x],[m(.42),v+14,x],[m(.78),v+2,x]],2,true);
  }
  shell(p,c,[[end+3,v-13,w-3,20],[m(.21),v-26,w,17],[m(.56),v-y-5,w*.81,10]],.45);
  if(!fold){
   box(p,rubber,m(.31),v-36,0,D*.42,14,w*1.7,4,-.18);
   strut(p,c,[m(.32),v+41,0],[m(.67),v-15,0],10,8);
  }
 }
 // Ribbed pressure pad with its own heel angle and attachment lugs.
 const h=kind==='precision'?154:kind==='fold'?113:137;
 box(p,ink,end,v+18,0,21,h,w*2+7,6,roll);
 box(p,oxide,end+10,v+8,0,14,h*.76,w*2+8,4,roll);
 for(let i=0;i<8;i++)box(p,rubber,end-13+roll*(i-4)*h*.103,v-25+i*h*.103,0,6,6,w*1.68,1,roll);
 for(const k of both){
  disk(p,ink,end+12,v+33,k*(w+4),8,2,10);
  disk(p,accent,end+12,v+33,k*(w+6),5,4,8);
 }
}


// Rear service panel. The outline, ports and status bars are visible in
// the first-person pass, including when the user lowers the optic.
function cap(r,u,v,w,h,c,kind=0){
 const p=r.core;
 shell(p,rubber,[[u-6,v,w-6,h-5],[u,v,w+1,h],[u+21,v,w,h],[u+24,v,w-4,h-4]],.57);
 for(const k of both){
  box(p,c,u-5,v+1,k*(w-9),10,h*1.23,8,2);
  for(const h0 of [-1,1])tube(p,edge,u-8,v+h*.46*h0,k*(w-9),2.35,5,6);
 }
 if(kind===1){
  tube(p,steel,u-7,v,0,w*.52,9,12);tube(p,ink,u-13,v,0,w*.4,5,12);
  tube(p,c,u-16,v,0,w*.24,3,8,true);
 }else{
  box(p,ink,u-8,v,0,7,h*.91,w*1.12,2);
  for(let j=0;j<3;j++)box(p,j===0?c:oxide,u-12,v+(j-1)*h*.24,0,3,3,w*(.93-j*.14),.5,0,j===0);
 }
}
// The moving piece includes a handle and the internal carriage, independent
// of the scope mount. Unlock and return can be posed separately.
function slider(r,u,v,x,len=81,c=steel,mode='slide'){
 const b=bolt(r,mode,u,v);
 box(b,c,0,0,0,len,27,Math.abs(x)*2+5,4);
 for(const k of both){
  box(b,ink,1,0,k*(Math.abs(x)+4),len*.79,18,4,1);
  box(b,edge,-4,-4,k*(Math.abs(x)+7),len*.62,3,2,0);
 }
 const dir=Math.sign(x)||1;
 disk(b,steel,0,0,x+dir*10,8,25,10);box(b,rubber,-4,0,x+dir*23,39,16,15,3,-.1);
}
// Keep the muzzle centre used by the flash, even on the multi-tube assemblies.
function crown(r,u,v,to,width,mode,x,c,tip){
 const p=r.core,id=r.gun,solo=x===0&&id!==26&&id!==17,port=width*.55,lip=to-4;
 const collar=[7,2,6,2,3,4,1,4,5,7,6,4,8,8,2,3,6,5,1,0,6,2,4,3,3,5,5,1,4][id];
 // Concentric face and facets wrap around the front, with recesses at 12 and 6.
 tube(p,oxide,to+1,v,x,width*1.135,3,14);
 tube(p,ink,to+2.5,v,x,width*.91,3,16);
 tube(p,mode===3?0x1f7087:steel,to+4,v,x,width*.69,2,16);
 tube(p,mode===3?glow:0x050a11,to+5,v,x,port,2,16,mode===3);
 if(!solo)return;
 const base=to-tip,mid=(base+to)/2;
 if(collar===2||collar===3){
  // Fluted shoulders with a stepped cap.
  const wing=collar===3?1.76:1.46;
  for(const k of both){
   const X=k*width*1.08;
   plate(p,rubber,X,width*.66,[[base,v-width*.92],[base+9,v-width*wing*.75],[to-4,v-width],[to+3,v+width*.67],[to-21,v+width],[base,v+width*.7]],1.6);
   for(let j=0;j<(id===23?5:3);j++){
    const f=base+tip*(.18+j*(id===23?.16:.29));
    box(p,ink,f,v,k*width*1.43,tip*.111,width*1.22,3,.5,.2);
    box(p,c,f+2,v+width*.12,k*width*1.45,tip*.031,width*.74,3,.3,.2);
   }
  }
  tube(p,steel,lip,v,0,width*1.48,6,10);
 }else if(collar===4||collar===8){
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3,dy=Math.sin(a)*width*1.32,dx=Math.cos(a)*width*1.32;
   tube(p,ink,mid,v+dy,dx,5,tip*.81,8);
   tube(p,c,mid+2,v+dy,dx,3.4,tip*.82,8);
  }
  tube(p,oxide,to-9,v,0,width*1.55,8,12);tube(p,c,base+7,v,0,width*1.54,7,14);
  if(collar===8){
   tube(p,rubber,base-29,v,0,width*1.28,32,12);
   for(let j=0;j<3;j++)tube(p,glow,base-21-8*j,v,0,width*1.29,3.5,14,true);
  }
 }else if(collar===6||collar===7){
  for(const k of both){
   const X=k*width*1.3;
   plate(p,c,X,5,[[base-16,v+5],[base+9,v-11],[to-15,v-12],[to-10,v+9],[mid,v+12]],1);
   for(let i=0;i<3;i++)disk(p,ink,base+tip*(.18+.23*i),v,k*width*1.46,3,4,8);
  }
  if(collar===6){
   const from=base-Math.max(28,(base-u)*.46);
   tube(p,ink,from,v,0,width*1.12,13,14);
   tube(p,edge,from+8,v,0,width*1.14,3,14);
   wire(p,steel,[[from,v-width,0],[from+7,v-width-9,0],[base-12,v-width-9,0],[base+11,v-width,0]],3);
  }
 }else{
  for(let i=0;i<4;i++)tube(p,i===0?c:oxide,base+tip*(.21+i*.157),v,0,width*1.46,4,16);
 }
}
function iceField(p){
 // Long continuous ceramic spine with a stepped blue border, four raised
 // fasteners and a break between the breech cover and the fore-end.
 const bone=0xd8dfea,porcelain=0xe7e7e1,cobalt=0x304aa5,night=0x23395f;
 shell(p,bone,[[5,97,26,25],[49,85,45,33],[92,80,54,37],[168,85,56,37],[259,94,50,35],[378,101,45,33]],.75);
 shell(p,porcelain,[[334,96,48,22],[402,92,54,33],[492,88,57,37],[614,97,48,42],[730,102,40,47],[808,110,36,42],[845,122,25,24]],.84);
 for(const k of both){
  shell(p,cobalt,[[26,79,5,10,32*k],[78,64,9,14,45*k],[143,64,8,13,47*k],[228,75,7,12,43*k],[318,90,6,8,44*k]],.47);
  shell(p,cobalt,[[319,96,4,7,47*k],[406,77,6,11,49*k],[589,81,7,17,44*k],[735,88,6,15,35*k],[816,101,4,14,28*k]],.61);
  wire(p,0x97bdff,[[335,95,49*k],[446,68,49*k],[618,71,42*k],[755,82,31*k],[818,93,29*k]],2.2);
  plate(p,night,56*k,8,[[106,89],[204,78],[248,96],[372,86],[401,117],[316,144],[212,136],[165,104],[118,106]],1.3);
  plate(p,bone,61*k,6,[[129,94],[198,85],[268,100],[349,91],[368,104],[303,128],[228,123],[178,99]],1.8);
  plate(p,cobalt,65*k,3,[[208,98],[298,108],[320,104],[294,117],[240,114]],.67);
  for(let i=0;i<4;i++)box(p,i===0?azure:steel,134+i*16,88-i*1.3,k*65,7,17,3,.5,-.25,i===0);
  for(let i=0;i<8;i++){
   const u=470+i*36;
   box(p,ink,u,92,49*k,11,30,5,2,-.51);
   box(p,steel,u+2,87,52*k,3,14,3,1,-.51);
  }
  for(let i=0;i<4;i++){
   const u=146+i*103;
   box(p,steel,u,45,24*k,25,8,14,2);
   cylinder(p,ink,k*.025,-.040,-u*.001,.005,.005,.004,8);
   cylinder(p,brass,k*.025,-.038,-u*.001,.003,.003,.002,6);
  }
 }
 shell(p,ink,[[591,65,16,7],[660,62,20,9],[730,67,16,7]],.4);
 ribs(p,610,54,0,6,18,37,9,.05,oxide);
 pins(p,64,[[145,110],[230,93],[358,107]],4,edge);
}


function barrel(r,u,v,to,width=22,mode=0,x=0,c=steel){
 const p=r.core,d=to-u,tip=Math.min(d*.49,mode===2?126:69);
 tube(p,mode===3?oxide:steel,(to+u)*.5,v,x,width,d+2,18);
 tube(p,ink,u+11,v,x,width+6,29,12);
 for(let j=0;j<3;j++)tube(p,j===0?c:rubber,u+26+j*7,v,x,width+4.5,3.8,14);
 tube(p,rubber,to-tip/2,v,x,width*1.36,tip,mode===1?8:16);
 tube(p,c,to-tip*.87,v,x,width*1.39,tip*.14,16);
 tube(p,edge,to-3,v,x,width*1.39,6,16);
 tube(p,ink,to+.5,v,x,width*.96,2,16);
 tube(p,mode===3?glow:rubber,to+1.7,v,x,width*.54,1.8,14,mode===3);
 if(mode===1||mode===2){
  for(let j=0;j<(mode===2?4:2);j++){
   const f=to-tip*(.2+j*(mode===2?.139:.27));
   for(const k of both)box(p,ink,f,v,k*(width*1.35)+x,tip*.092,width*.93,4,1,.17);
   box(p,ink,f,v-width*1.32,x,tip*.096,5,width*.84,1);
  }
 }else if(mode===3){
  for(let j=0;j<3;j++)tube(p,j?c:glow,to-tip*(.34+.16*j),v,x,width*1.42,4,16,j===0);
 }
 crown(r,u,v,to,width,mode,x,c,tip);
 r.muzzle=-to*.001;r.base=-v*.001;
}

function magazine(r,u,y,h,depth,width,bend,c,trim=steel){
 const p=seat(r,Math.abs(bend)>27?'rock':'box',u,y);
 const f=depth*.5,w=width*.5,d=bend;
 plate(p,rubber,0,width,[[-f,-16],[f,-16],[f+1,h*.32],[f+d*.35,h*.65],[f+d,h],[d-f,h+4],[d*.32-f,h*.63],[-f,h*.33]],4);
 cheeks(p,c,w,6,[[-f+7,11],[f-7,11],[f-7+d*.32,h*.65],[f-8+d,h-14],[-f+7+d,h-12],[-f+7+d*.29,h*.6]],1.6);
 for(const k of both)for(let i=0;i<3;i++){
  const z=(i-1)*depth*.22;
  wire(p,i===1?trim:ink,[[z,28,k*(w+3)],[z+d*.32,h*.6,k*(w+4)],[z+d*.83,h-24,k*(w+3)]],2,false,4);
 }
 box(p,ink,d,h,0,depth+11,16,width+10,4,d*.002);
 box(p,trim,d,h+6,0,depth-4,6,width+5,1,d*.002);
 box(p,steel,0,-5,0,depth+2,15,width+1);
 if(r.small||r.gun===8){
  box(r.core,oxide,u,y-4,0,depth+8,17,width+14,4);
  box(p,rubber,0,h*.46,0,depth+1,h*.91,width+6,3);
 }else box(r.core,oxide,u,y-3,0,depth+19,29,width+23,5);
 r.reach=h*.72;
}
function cell(r,u,v,w,h,c,accent,side=0){
 const m=seat(r,side?'cassette':'cell',u,v,side);
 shell(m,ink,[[-w*.5,12,27,40],[-w*.41,17,39,52],[w*.37,17,39,52],[w*.51,8,28,40]]);
 for(let j=0;j<3;j++){
  const x=side?Math.sign(side)*36:0;
  if(!side){
   if(j===0)box(m,oxide,0,h*.6,0,w*.84,h*.79,68,8);
   box(m,accent,(j-1)*w*.234,h*.6,0,w*.112,h*.44,72,2,0,true);
  }else{
   tube(m,j===1?accent:c,0,17+(j-1)*23,x,8,w*.68,10,j===1);
  }
 }
 for(const k of both){
  box(m,c,k*w*.39,side?14:h*.41,0,16,side?81:h*.94,81,4,k*.07);
  box(m,steel,k*w*.37,30,0,8,31,84);
 }
 box(m,rubber,0,side?63:h,0,w*.94,18,80,4);
 r.reach=side?25:h*.7;
}
function drum(r,u,v,rad,d,c){
 const m=seat(r,'drum',u,v);
 tube(m,ink,0,0,0,rad,d,24);tube(m,c,0,0,0,rad+1,d*.7,24);
 for(const k of both){
  tube(m,steel,k*d*.45,0,0,rad+3,11,24);
  tube(m,rubber,k*(d*.49+2),0,0,rad*.83,12,24);
  tube(m,c,k*(d*.49+7),0,0,rad*.62,8,18);
  tube(m,ink,k*(d*.49+10),0,0,rad*.33,11,12);
  tube(m,edge,k*(d*.49+17),0,0,rad*.18,5,8);
 }
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5;
  tube(m,rubber,0,rad*Math.cos(a),rad*Math.sin(a),4,d*.86,6);
  tube(m,steel,-d/2-7,rad*.71*Math.cos(a),rad*.71*Math.sin(a),3,5,6);
 }
 r.reach=rad*.42;
}
function shellGate(r,u,v,n=1){
 const p=seat(r,'shell',u,v);
 tube(p,flame,0,0,0,12,71);tube(p,brass,-29,0,0,13,17);tube(p,gold,-35,0,0,14,3);
 tube(p,ink,-37,0,0,5,3);r.reach=8;
 for(let j=0;j<n;j++)tube(r.core,ink,u+(j-1)*26,v-14,-28,11,29);
}
function ventCover(r,u,to,w,v,c,n){
 shell(r.core,c,[[u,v,w*.74,31],[u+24,v,w,49],[to-20,v-3,w,42],[to,v-6,w*.82,33]]);
 gills(r.core,w,u+43,v-2,n,(to-u-61)/n,35,-.41,steel);
 pins(r.core,w,[[u+28,v+22],[to-24,v+19]],3.4);
}
function flex(r,u,v,x,count,sep,radius,c,edgeTone){
 const p=r.core;
 for(let i=0;i<count;i++)tube(p,i%3===0?c:edgeTone,u+i*sep,v,x,radius,sep*.62,14,i%3===0);
}
// Each profile constructs its own sections, feed, action and support point.
// The first, sixth and twenty-first use the supplied first-person footage.
// Twin vent fins, three-dimensional scroll trim and a recessed blue cooling band.
// Local dimensions come from the visible rear face in the supplied range clip.
function crest(p){
 const night=0x222344,navy=0x234167,blue=0x395789,indigo=0x433589;
 const gilt=0xc89549,tip=0xffda83,maroon=0x8250ab;
 // Raised bridge over the paired stock tubes with a blue ceramic window.
 shell(p,gilt,[[-79,129,38,32],[-53,117,50,38],[-19,108,53,34],[31,95,50,32],[78,85,44,28],[134,82,39,21]],.48);
 shell(p,night,[[-77,117,26,23],[-45,96,39,22],[-9,88,45,26],[24,89,41,21],[77,77,43,24],[138,75,36,22]],.59);
 shell(p,tip,[[-38,84,23,11],[-15,78,29,16],[11,72,28,16],[45,66,21,14],[61,62,19,11]],.31);
 shell(p,blue,[[-28,76,19,6],[-8,71,23,11],[10,64,23,10],[35,61,19,9]],.38);
 for(let i=0;i<4;i++){
  const u=-16+i*12;
  wire(p,0x87deff,[[u,59-2.5*i,-19],[u+2,57-2.5*i,0],[u,59-2.5*i,19 ]],1.29,true);
 }
 shell(p,brass,[[28,66,22,12],[49,60,28,10],[70,55,30,9],[105,53,25,9]],.3);
 shell(p,rubber,[[37,56,18,4],[57,51,23,5],[98,48,20,6]],.3);
 shell(p,indigo,[[88,57,21,11],[107,49,22,9],[153,50,22,10],[178,58,17,9]],.61);
 for(let i=0;i<5;i++){
  const u=99+i*11;
  wire(p,0xb996ff,[[u,44,-20],[u-3,40,-14],[u-3,39,14],[u,44,20]],1.4,true);
 }
 for(const s of both){
  // Each fin is hollow at its heel. Stepped insets show three dark slots.
  shell(p,gilt,[[-38,81,10,26,51*s],[-24,84,13,29,51*s],[22,83,13,27,51*s],[71,86,11,17,46*s],[116,93,6,9,44*s]],.29);
  shell(p,indigo,[[-39,78,9,22,51*s],[-28,80,13,28,52*s],[26,81,13,28,53*s],[84,92,8,16,47*s]],.32);
  box(p,tip,-39,80,51*s,4,51,23,2,.04);
  box(p,night,-41,80,51*s,4,47,19,2,.04);
  for(let j=0;j<3;j++)box(p,ink,-44+j*.45,65+j*15,51*s,3,11,14-j*2,1,.04);
  wire(p,0x7458c6,[[-38,56,53*s],[-14,51,54*s],[28,55,54*s],[79,76,47*s]],1.85);
  wire(p,tip,[[28,60,28*s],[62,46,31*s],[95,43,27*s],[108,48,26*s]],2.9);
  wire(p,gilt,[[-76,104,31*s],[-40,97,38*s],[24,75,43*s],[109,58,46*s],[179,50,41*s],[219,71,43*s]],4.2);
  // Arched side chambers. Fluted metal wraps around each side of the body.
  plate(p,brass,56*s,13,[[27,111],[78,78],[179,58],[289,67],[349,94],[389,104],[371,140],[260,151],[126,154],[97,141],[47,148]],3);
  plate(p,navy,63*s,6,[[80,111],[149,87],[249,77],[297,84],[365,110],[348,132],[267,141],[141,144],[105,136],[60,138]],2);
  for(let i=0;i<11;i++){
   const u=104+i*21.5;
   wire(p,i%3?0x425772:gilt,[[u-13,134,67*s],[u-16,116,67.7*s],[u,98,68*s],[u+17,87+Math.abs(5-i)*2.5,67*s]],1.15);
  }
  plate(p,gilt,65*s,10,[[38,102],[67,77],[177,56],[219,65],[153,86],[131,100],[102,100],[76,109],[63,129],[27,126]],2);
  plate(p,tip,70*s,2,[[53,99],[79,79],[168,62],[144,73],[99,80]],.5);
  wire(p,tip,[[30,139,57*s],[88,147,66*s],[174,153,66*s],[273,150,66*s],[350,136,67*s],[390,105,63*s],[414,89,60*s]],3.9);
  // Pointed upper guard with an inlaid blue enamel scale.
  plate(p,gilt,59*s,11,[[319,79],[363,61],[427,80],[478,99],[458,109],[432,107],[397,152],[369,162],[327,148],[353,134],[368,104]],2.6);
  wire(p,tip,[[388,62,57*s],[413,69,65*s],[473,97,65*s],[435,103,66*s],[405,149,65*s],[368,166,63*s],[307,158,57*s]],3.7);
  wire(p,night,[[376,73,66*s],[412,81,66*s],[434,90,66*s],[407,99,66*s],[398,116,66*s],[381,128,66*s]],1.2,false,14);
  for(let j=0;j<3;j++)wire(p,gold,[[323+j*13,75,59*s],[338+j*13,68,54*s],[362+j*13,72,37*s]],2.5);
  plate(p,0x668ac9,64*s,5,[[186,79],[216,62],[263,68],[286,81],[267,95],[237,99],[223,93]],1.6);
  plate(p,0x7ce5ff,68*s,2,[[193,79],[230,69],[267,77],[248,93],[232,92]],.9,true);
  wire(p,ivory,[[192,79,71*s],[215,61,67*s],[240,62,68*s],[282,78,67*s],[261,92,68*s],[234,98,68*s],[191,79,71*s]],1.8);
  tube(p,gold,11,122,53*s,7,24,12);
  tube(p,night,-2,122,53*s,4,3,10);
 }
 pins(p,69,[[124,87],[387,82],[68,120],[331,134]],3.6,gold);
}


function comet(r){
 const p=r.core,a=0xe0a141,b=0x8350cf;
 tail(r,1,-93,70,134,29,brass);
 grip(r,183,152,40,128,42,indigo);
 shell(p,indigo,[[38,127,35,38],[85,123,51,64],[149,127,56,67],[278,121,51,53],[337,135,43,59],[495,126,38,49],[541,126,27,36]],.56);
 cap(r,45,126,38,42,gold);
 shell(p,plum,[[65,83,22,16],[129,75,46,20],[265,79,45,18],[355,95,38,16]],.64);
 rail(r,147,329,58,43,brass,10);
 cheeks(p,brass,48,12,[[61,107],[111,71],[207,69],[303,99],[341,158],[307,154],[266,115],[134,116],[102,149],[76,153]],2.6);
 cheeks(p,indigo,55,4,[[86,112],[133,82],[211,82],[280,106],[254,111],[130,108],[104,137]],.8);
 cheeks(p,b,54,8,[[116,126],[256,125],[293,167],[232,181],[182,163],[129,171]],2);
 for(const k of both){
  wire(p,gold,[[62,121,42*k],[117,65,51*k],[288,84,47*k],[368,132,53*k],[502,95,46*k],[540,65,38*k]],4.1);
  wire(p,0xffa3db,[[133,149,59*k],[200,151,59*k],[304,124,54*k],[408,106,54*k]],2.1,true);
  wire(p,gold,[[59,105,32*k],[104,73,47*k],[196,54,45*k],[262,63,42*k]],2.6);
  for(let j=0;j<5;j++)box(p,j===4?gold:brass,128+j*21,110,k*58,5,27,4,1,-.55);
  disk(p,a,331,133,k*53,18,10);disk(p,ink,331,133,k*59,11,5);disk(p,0xff7edb,331,133,k*63,6,5,6,true);
 }
 shell(p,b,[[332,124,40,44],[371,115,51,56],[474,118,50,52],[521,128,43,46]],.62);
 cheeks(p,brass,48,12,[[354,151],[367,120],[468,94],[523,53],[550,57],[511,104],[489,112],[530,126],[513,144],[450,124],[385,137]],2);
 cheeks(p,indigo,53,6,[[395,119],[466,105],[512,75],[488,105],[456,114]],1.4);
 gills(p,51,385,150,6,17,24,.44,gold);
 for(const k of both){
  wire(p,gold,[[146,64,39*k],[113,55,44*k],[94,54,19*k],[64,90,17*k]],3);
  wire(p,brass,[[349,163,51*k],[438,159,53*k],[501,186,46*k]],3);
 }
 crest(p);
 pins(p,56,[[97,111],[233,95],[291,140],[456,130]],4,ivory);
 magazine(r,315,184,139,66,52,-7,plum,gold);
 slider(r,254,115,52,73,brass);
 barrel(r,491,124,655,19,1,0,brass);r.rest=v3(435,194,-24);
}
function patrol(r){
 const p=r.core,a=0x357887,lime=0x89b9b3;
 grip(r,192,156,48,142,46,rubber);tail(r,1,-196,68,121,35,oxide);
 shell(p,oxide,[[45,129,33,43],[91,121,43,54],[286,123,50,56],[382,129,47,59],[453,123,39,44],[630,123,34,31]]);
 shell(p,a,[[57,95,31,17],[89,87,41,26],[317,91,49,29],[409,103,40,36],[479,115,35,27]]);
 cheeks(p,lime,48,7,[[133,133],[184,105],[279,106],[316,122],[378,117],[391,141],[249,162],[198,154],[145,174]],1.6);
 cheeks(p,rubber,53,4,[[231,134],[267,117],[352,126],[354,136],[277,144]],1);
 rail(r,109,439,61,48,steel,15);cap(r,56,122,39,45,flame);
 ventCover(r,414,664,41,122,a,8);
 shell(p,ink,[[389,164,35,14],[431,178,43,21],[622,166,38,23],[665,144,31,12]]);
 ribs(p,437,196,0,11,14,77,10,.14);
 pins(p,51,[[151,141],[198,124],[296,155],[366,133]],4);
 for(const k of both){
  box(p,flame,200,100,k*46,85,6,5,1);
  box(p,steel,571,81,k*31,158,9,8,2);
  disk(p,steel,409,149,k*45,14,8);
 }
 slider(r,267,100,-45,91);magazine(r,327,187,170,83,55,32,steel,ink);
 barrel(r,647,119,826,21,1,0,steel);r.rest=v3(489,215,-23);
}
function frontier(r){
 const p=r.core,c=0x27657b,a=0xd1a075;
 tail(r,0,-237,86,125,34,leather);grip(r,178,155,54,130,49,leather);
 shell(p,oxide,[[54,127,36,47],[104,123,55,59],[319,125,53,61],[457,132,47,53],[630,133,37,37]]);
 cap(r,62,125,43,52,brass,1);
 cheeks(p,c,53,9,[[70,97],[208,68],[374,78],[432,106],[410,159],[304,161],[276,116],[103,137]],2);
 cheeks(p,a,57,6,[[101,104],[212,82],[343,85],[366,94],[201,97],[125,123]],1);
 for(const k of both){
  wire(p,azure,[[141,148,k*53],[302,150,k*56],[384,117,k*60],[447,134,k*47]],3,true);
  disk(p,brass,278,131,59*k,24,8,16);
  disk(p,ink,278,131,66*k,15,8,12);
  disk(p,glow,278,131,71*k,8,5,6,true);
 }
 rail(r,158,312,60,50,oxide,7);
 tube(p,steel,610,113,0,35,419,20);
 tube(p,c,617,172,0,27,371);
 flex(r,492,150,0,8,18,51,brass,oxide);
 shell(p,leather,[[409,181,29,22],[441,186,53,34],[609,180,49,29],[667,171,42,21]]);
 gills(p,49,473,185,7,18,34,.53,grain);
 const b=bolt(r,'lever',204,168);
 wire(b,steel,[[48,4,0],[70,57,0],[19,90,0],[-54,101,0],[-68,64,0],[-37,34,0]],10);
 disk(b,a,0,0,0,17,101,12);
 cell(r,357,182,111,82,c,azure);pins(p,58,[[108,116],[189,101],[398,115]],4);
 barrel(r,666,114,883,33,3,0,brass);r.rest=v3(515,228,-25);
}

function spindle(r){
 const p=r.core,c=ivory,t=0xa5542f;
 grip(r,139,132,41,149,53,leather);
 shell(p,oxide,[[56,116,25,36],[92,112,37,44],[177,117,39,50],[310,114,39,44],[381,111,34,38]]);
 cap(r,64,115,28,35,brass);
 shell(p,c,[[66,94,28,19],[92,77,43,18],[271,78,48,19],[298,92,41,25],[387,99,37,21]],.31);
 shell(p,c,[[256,148,47,33],[305,141,45,49],[373,135,37,39],[406,135,31,36]]);
 const b=bolt(r,'cylinder',192,126);
 tube(b,steel,0,0,0,49,114,24);
 tube(b,ink,0,0,0,50,71,18);
 for(let i=0;i<6;i++){
  const a=(i+.5)*Math.PI/3,dy=36*Math.cos(a),x=36*Math.sin(a);
  tube(b,oxide,0,dy,x,16,93,10);
  tube(b,brass,-57,dy*.86,x*.86,10,5,12);
  tube(b,ink,-61,dy*.86,x*.86,4,3,8);
 }
 tube(b,t,0,0,0,53,9,24);
 const m=seat(r,'loader',191,126);
 tube(m,rubber,0,0,0,32,54);tube(m,brass,-30,0,0,19,18);
 for(let j=0;j<6;j++){
  const a=(j+.5)*Math.PI/3;
  tube(m,gold,23,30*Math.cos(a),30*Math.sin(a),8,61,10);
 }
 m.visible=false;
 rail(r,104,299,54,34,steel,6);barrel(r,344,113,472,25,1,0,t);
 cheeks(p,t,40,10,[[274,112],[372,123],[386,149],[302,150]],1.8);
 gills(p,45,294,132,4,21,18,.4,ink);pins(p,43,[[107,99],[333,102]],4);
 box(p,ink,93,70,0,46,25,21,4,.45);
 r.rest=v3(171,222,-29);
}
function keel(r){
 const p=r.core,c=0xe3a44b,d=0x914c37;
 tail(r,0,-192,68,121,41,rubber);grip(r,229,159,42,121,54,oxide);
 shell(p,rubber,[[23,136,39,41],[76,122,58,65],[288,127,53,61],[399,147,61,65],[533,128,52,45],[627,134,43,37]]);
 shell(p,c,[[39,95,37,24],[88,81,58,31],[309,100,56,39],[374,105,64,29],[453,91,46,15]],.57);
 cheeks(p,oxide,57,12,[[36,103],[192,101],[302,129],[283,163],[179,148],[63,147]],3);
 cheeks(p,c,62,7,[[127,157],[214,147],[277,167],[309,122],[429,121],[385,197],[311,186],[244,175],[211,161]],2);
 rail(r,152,396,63,56,oxide,10);cap(r,43,125,47,53,flame);
 for(const k of both){
  wire(p,grain,[[112,91,k*67],[288,99,k*65],[340,137,k*67],[472,121,k*59]],6);
  strut(p,edge,[325,147,k*72],[389,149,k*72],5,8);
  disk(p,ink,319,144,k*65,14,13);disk(p,flame,319,144,k*73,9,6);
 }
 shell(p,d,[[403,157,50,43],[482,136,53,68],[594,133,48,55],[664,139,38,39]]);
 gills(p,51,495,109,6,20,24,.31,rubber);
 for(let j=0;j<7;j++)box(p,j%2?rubber:ink,454+j*20,180-j*2,0,10,45,106,2,-.16);
 magazine(r,99,185,151,84,63,-50,oxide,c);
 slider(r,234,111,53,101,edge);pins(p,61,[[101,127],[193,119],[419,151]],5);
 barrel(r,628,121,837,23,2,0,c);r.rest=v3(474,220,-25);
}

// A continuous sloping battery cover. The removable display sits flush in the
// dark seal; all layers share the same slope and the same hand transform.
function cellCover(p){
 const lime=0xb9d438,lighter=0xd6ea63,gray=0x2b3438;
 shell(p,lime,[[-48,179,50,38],[-27,165,59,39],[13,153,66,38],[49,136,61,40],[90,119,57,41],[152,105,49,47],[204,106,48,49],[273,119,41,46]],.55);
 // Break the glancing highlight across the top into two moulded cheeks.
 for(const k of both){
  shell(p,0xbed742,[[-18,145,13,27,49*k],[57,111,17,24,44*k],[125,88,16,22,39*k],[193,83,13,22,32*k],[230,91,12,19,33*k]],.82);
  shell(p,lighter,[[15,116,5,5,k*43],[54,96,5,7,k*40],[99,77,4,6,k*36],[157,58,2,4,k*28]],.73);
  shell(p,0x7d9c2c,[[11,114,2,3,48*k],[70,82,3,3,45*k],[131,66,2,4,41*k],[206,64,2,3,36*k]]);
  // Recessed lateral armour under the bright perimeter strip.
  shell(p,ink,[[130,91,6,11,83*k],[146,75,9,14,81*k],[175,60,13,19,68*k],[203,55,14,19,53*k]],.48);
  shell(p,0x72901f,[[127,105,5,12,74*k],[161,97,11,25,67*k],[204,107,13,34,61*k]],.67);
  // High-contrast indexing tabs to either side of the readout.
  box(p,gray,55,91,k*29,28,6,13,1,.46);
  box(p,ivory,55,88,k*29,21,3,10,.7,.46,true);
  wire(p,gray,[[248,54,35*k],[209,33,52*k],[184,40,66*k],[141,69,84*k],[133,82,87*k],[152,99,66*k],[171,123,59*k]],4);
  wire(p,ivory,[[245,52,36*k],[209,30,52*k],[184,37,66*k],[141,66,84*k],[133,79,87*k],[152,96,66*k],[171,120,59*k]],2.5);
 }
 box(p,lighter,55,94,0,76,12,55,4,.46);
 box(p,0x829828,55,92.1,0,70,8,51,3,.46);
 box(p,ink,55,89,0,65,5,47,2,.46);
 for(const k of both)box(p,ivory,55,89,k*23,62,3,1.5,0,.46);
 wire(p,0x9cb630,[[91,76,0],[135,57,0],[156,57,0]],1.3);
}
function arc(r){
 const p=r.core,c=0xbada38,a=0xe5f86b;
 tail(r,0,-113,77,153,38,ink);
 grip(r,192,159,34,138,56,blue);
 tube(p,ink,326,139,0,59,429,24);
 shell(p,0x829b2b,[[11,149,38,28],[66,143,52,49],[121,135,65,57],[238,136,64,58],[289,135,58,57],[377,126,52,56]],.78);
 shell(p,ink,[[172,88,41,29],[201,78,39,26],[281,89,42,34],[351,93,33,31]]);
 cellCover(p);
 // Offset accumulator with an axial lock cap, switch and a parallel return line.
 for(const k of both){
  const left=k<0,x=left?-71:59,y=left?67:101,rad=left?24:22;
  const u=left?117:172;
  tube(p,rubber,298,y,x,rad,2*(289-u),24);
  tube(p,steel,u+25,y,x,rad+.7,9,24);
  tube(p,ink,u+15,y,x,rad,14,24);
  tube(p,0x574940,u+6,y,x,rad-1.8,7,22);
  tube(p,0x373032,u+1,y,x,rad-3.7,5,22);
  tube(p,0x4b4039,u-1,y,x,rad-6.4,3,22);
  for(let j=0;j<4;j++)tube(p,j===1?gold:oxide,u+72+j*21,y,x,rad+1,8,20);
  strut(p,ink,[u+21,y+15,x],[u+43,121,48*k],11);
  shell(p,c,[[248,119,13,22,x],[293,108,22,37,x],[354,103,27,47,59*k],[487,109,22,36,50*k],[599,115,17,25,39*k]],.51);
  shell(p,a,[[280,92,12,12,x],[329,71,26,13,60*k],[389,72,19,11,56*k],[495,90,7,9,50*k]],.54);
  box(p,ink,410,111,84*k,106,42,6,3);
  for(let j=0;j<2;j++)disk(p,0x167fa1,384+j*42,110,88*k,14,6);
  wire(p,ink,[[43,135,35*k],[116,154,63*k],[203,156,66*k],[361,174,59*k],[586,139,41*k]],5);
  wire(p,azure,[[102,161,59*k],[191,161,67*k],[294,183,55*k],[415,154,58*k]],2.1,true);
  cheeksIndex(p,k);
 }
 tube(p,ink,221,55,-43,19,182,20);
 tube(p,rubber,158,61,-48,19,71,20);
 for(let j=0;j<5;j++)tube(p,oxide,161+j*14,55,-43,19.8,2.3,18);
 rail(r,187,331,63,51,ink,8);
 tube(p,rubber,512,130,0,49,331);
 flex(r,530,131,0,7,15,54,azure,steel);
 shell(p,blue,[[354,153,46,36],[414,184,55,48],[550,177,46,40],[609,159,34,21]]);
 gills(p,51,427,174,5,23,44,-.36,glow,true);
 cell(r,342,129,91,117,c,azure,-49);
 const b=bolt(r,'coil',473,93);
 tube(b,ink,0,0,0,33,164);
 for(let i=0;i<5;i++)tube(b,i===3?glow:steel,i*25-63,0,0,35,12,18,i===3);
 barrel(r,619,127,853,29,3,0,c);
 r.rest=v3(484,238,-29);
}
function cheeksIndex(p,k){
 plate(p,ink,63*k,8,[[68,122],[128,117],[204,114],[223,129],[176,147],[96,141]],2);
 plate(p,oxide,68*k,3,[[93,127],[180,119],[200,129],[168,139],[104,137]],1);
 for(let i=0;i<4;i++)box(p,i===0?glow:steel,119+i*14,130,k*70,5,13,3,1,-.25,i===0);
}

function trident(r){
 const p=r.core,c=0x889787,red=0xb53b36;
 tail(r,0,-202,63,133,36,c);grip(r,202,156,47,137,46,blue);
 shell(p,rubber,[[52,121,33,40],[87,120,49,60],[395,121,47,56],[430,127,54,59],[684,117,34,39]]);
 shell(p,c,[[67,94,32,27],[125,89,53,34],[303,75,44,20],[353,93,44,37],[447,109,56,45],[553,116,39,35]]);
 cap(r,68,123,41,48,red);rail(r,129,429,58,42,ink,13);
 cheeks(p,oxide,50,9,[[86,115],[214,114],[316,134],[318,184],[273,164],[218,174],[134,157]],2);
 for(const k of both){
  box(p,red,378,107,k*52,92,13,8,2);
  for(let n=0;n<3;n++)box(p,ivory,351+n*18,107,k*57,8,10,3,0,-.39);
  strut(p,steel,[173,157,54*k],[355,141,k*56],7,8);
 }
 ventCover(r,445,697,47,123,c,10);ribs(p,478,175,0,10,18,78,13,.21,ink);
 rail(r,495,664,72,33,blue,9);pins(p,53,[[131,128],[268,140],[415,144]],4);
 slider(r,230,106,52,82,steel);
 magazine(r,347,176,173,91,52,14,blue,edge);
 barrel(r,652,130,852,22,1,0,red);r.rest=v3(521,193,-24);
}
function relay(r){
 const p=r.core,c=0x596bc0,lit=0x51d9ff;
 tail(r,1,-181,55,123,34,c);grip(r,209,154,41,134,50,indigo);
 shell(p,indigo,[[35,133,34,43],[71,121,56,62],[242,124,61,57],[339,130,54,62],[416,126,65,65],[694,134,35,35]],.51);
 cap(r,48,125,43,51,lit,1);
 rail(r,134,333,61,44,steel,9);
 cheeks(p,c,57,12,[[74,138],[108,86],[192,75],[251,104],[324,93],[356,120],[345,178],[306,143],[161,120],[109,157]],3);
 for(const k of both){
  wire(p,lit,[[84,137,k*65],[132,102,k*65],[230,115,k*67],[270,133,k*66],[300,134,k*65]],2.7,true);
  box(p,edge,387,121,k*62,19,98,8,3,-.39);
  tube(p,steel,565,116,k*42,21,339);
  for(let n=0;n<5;n++){
   tube(p,n%2?c:ink,448+n*43,117,k*43,31,36,8);
   tube(p,lit,470+n*43,117,k*43,26,4,12,true);
  }
  plate(p,c,k*50,18,[[611,79],[716,60],[775,104],[694,100],[665,145],[740,168],[716,189],[625,160]],2);
 }
 tube(p,rubber,530,156,0,43,254);
 ribs(p,409,185,0,9,19,109,37,.31,oxide);
 const b=bolt(r,'rotor',614,123);
 for(let i=0;i<4;i++){
  const v=25*Math.cos(i*half),x=25*Math.sin(i*half);
  tube(b,ink,0,v,x,14,315);tube(b,lit,130,v,x,16,13,10,true);
 }
 cell(r,331,197,92,121,c,lit);pins(p,62,[[104,108],[161,92],[324,117]],4);
 barrel(r,696,126,926,31,3,0,c);r.rest=v3(493,211,-31);
}

function fork(r){
 const p=r.core,c=0xd58f22;
 grip(r,180,147,22,143,54,ink);tail(r,1,-64,80,125,28,c);
 shell(p,oxide,[[32,117,34,40],[84,117,52,57],[173,125,56,60],[272,133,45,61],[359,126,55,56],[443,120,45,52]]);
 cap(r,37,121,44,47,c);
 rail(r,121,260,59,46,rubber,6);
 for(const k of both){
  shell(p,c,[[79,107,14,32,38*k],[139,87,19,35,41*k],[290,105,13,36,43*k],[418,101,24,28,35*k],[467,97,15,17,36*k]]);
  strut(p,ivory,[94,137,52*k],[212,110,62*k],5,4);
  disk(p,ink,125,107,k*60,13,5);disk(p,edge,125,107,k*63,7,5,6);
  barrel(r,413,124,601,18,1,k*25,c);
  wire(p,ink,[[258,150,k*47],[281,221,k*35],[337,230,k*32],[435,155,k*48]],10);
 }
 box(p,rubber,388,163,0,127,47,88,7);
 gills(p,57,314,95,5,19,22,.36,ink);
 magazine(r,160,275,54,56,39,-7,steel,c);
 slider(r,251,128,49,77,oxide,'twin');r.rest=v3(368,205,-24);
}
function vector(r){
 const p=r.core,c=0xc34c39;
 grip(r,176,153,39,134,48,rubber);tail(r,1,-149,72,124,30,steel);
 shell(p,blue,[[28,128,31,39],[68,125,49,61],[253,122,51,53],[318,141,53,71],[391,130,41,47],[557,129,39,33]]);
 cap(r,44,128,36,49,ivory);
 shell(p,c,[[55,115,47,27],[137,82,55,27],[304,97,54,34],[387,100,47,29],[440,100,40,25]]);
 cheeks(p,ivory,55,6,[[77,123],[94,85],[155,73],[159,98],[134,128]],1.4);
 cheeks(p,ink,52,9,[[155,95],[259,105],[334,144],[310,153],[231,117],[166,114]],1);
 rail(r,97,375,62,46,oxide,14);gills(p,52,263,91,6,17,19,-.34,brass);
 pins(p,54,[[112,97],[306,179],[368,142]],4);
 for(const k of both){
  disk(p,steel,293,137,56*k,17,8,8);disk(p,ink,293,137,62*k,12,6);
  box(p,flame,295,137,67*k,15,3,3,1,.46,true);
 }
 ventCover(r,364,539,46,121,rubber,6);
 ribs(p,387,164,0,7,19,92,17,-.18,c);
 magazine(r,324,195,142,72,50,29,rubber,c);
 slider(r,208,97,-49,96,steel);barrel(r,511,123,653,22,0,0,c);
 r.rest=v3(448,190,-23);
}
function mantis(r){
 const p=r.core,c=0x92ab6e,t=0x34483e;
 tail(r,0,-99,39,128,43,t);grip(r,216,148,42,143,51,oxide);
 shell(p,t,[[22,129,45,48],[72,122,58,66],[261,120,56,54],[323,133,45,61],[469,116,53,57],[561,109,31,29]],.61);
 cap(r,41,119,48,49,0xe0c053,1);
 shell(p,c,[[42,112,39,36],[96,96,59,49],[199,89,56,23],[300,104,57,43],[417,97,61,45],[543,106,43,27]],.58);
 rail(r,128,353,61,47,ink,9);
 cheeks(p,ink,57,8,[[100,118],[133,108],[211,132],[289,108],[365,116],[302,151],[253,150],[222,165],[127,151]],2);
 for(const k of both){
  disk(p,c,220,139,k*61,21,10);
  disk(p,brass,220,139,k*69,10,8,8);
  wire(p,ink,[[334,164,k*31],[335,254,k*23],[410,253,k*24],[473,174,k*32]],12);
  wire(p,steel,[[346,190,k*39],[350,241,k*37],[405,235,k*38]],3);
 }
 box(p,t,433,168,0,118,53,101,11,.05);
 gills(p,60,338,92,7,18,31,-.41,t);
 pins(p,59,[[93,92],[169,110],[275,131],[463,117]],4);
 slider(r,143,109,56,76,edge);
 magazine(r,99,187,143,77,63,-23,t,c);
 barrel(r,507,112,650,24,1,0,c);r.rest=v3(412,213,-25);
}
function flux(r){
 const p=r.core,c=0x34999b,l=0x8bffcf;
 tail(r,1,-126,59,120,27,blue);grip(r,182,154,44,131,44,ink);
 shell(p,oxide,[[37,122,33,36],[76,113,47,59],[235,114,49,55],[297,133,55,64],[353,137,47,61],[474,119,43,42],[531,136,30,38]],.51);
 cap(r,54,117,39,52,l,1);
 shell(p,c,[[51,105,27,27],[101,88,49,33],[198,82,53,27],[366,99,51,33],[464,99,49,42],[555,121,29,32]],.71);
 rail(r,138,328,57,37,ink,9);
 cheeks(p,ivory,48,12,[[112,119],[201,102],[324,126],[307,158],[274,140],[184,129],[139,142]],2);
 for(const k of both){
  wire(p,ink,[[57,122,k*38],[121,90,k*51],[203,84,k*59],[278,105,k*53],[403,127,k*54]],7);
  wire(p,l,[[57,120,k*46],[121,90,k*58],[203,84,k*65],[278,105,k*59],[403,127,k*60]],2.1,true);
  box(p,ink,407,131,49*k,125,52,12,4);
  for(let j=0;j<4;j++)disk(p,j===3?glow:c,369+26*j,129,k*58,9,6,12,j===3);
 }
 ribs(p,377,170,0,7,18,98,22,.14);
 cell(r,293,185,81,128,blue,l);
 const b=bolt(r,'coil',304,88);
 tube(b,ink,0,0,0,25,193);flex({core:b},-84,0,0,6,29,29,l,steel);
 barrel(r,522,126,675,22,3,0,ivory);r.rest=v3(439,190,-32);
}
function turbine(r){
 const p=r.core,a=0x63956c,c=0xcdd7bd;
 tail(r,0,-219,53,141,47,a);grip(r,214,169,48,150,61,oxide);
 shell(p,ink,[[20,147,44,56],[89,136,68,75],[373,137,70,77],[466,143,57,69],[638,135,55,61],[741,125,36,33]]);
 cap(r,34,134,50,54,glow,1);
 rail(r,111,346,52,52,steel,9);
 cheeks(p,a,64,18,[[39,109],[119,62],[220,70],[255,92],[423,92],[456,129],[382,179],[245,154],[101,195],[56,157]],4);
 cheeks(p,c,73,8,[[79,121],[118,84],[216,92],[312,126],[276,145],[179,118],[109,146]],2);
 for(const k of both){
  disk(p,ink,150,127,79*k,36,12,16);
  disk(p,steel,150,127,87*k,29,11,16);
  disk(p,rubber,150,127,96*k,20,7,12);
  disk(p,glow,150,127,102*k,9,8,8,true);
  wire(p,rubber,[[213,145,k*58],[336,205,k*87],[479,191,k*69],[603,147,k*54]],9);
  wire(p,glow,[[223,142,k*67],[336,209,k*95],[479,196,k*77],[613,147,k*62]],2,true);
 }
 tube(p,oxide,645,126,0,60,418,18);
 const b=bolt(r,'rotor',657,126);
 for(let j=0;j<6;j++){
  const h=j*Math.PI/3;
  tube(b,j%2?blue:steel,0,58*Math.sin(h),58*Math.cos(h),12,334,10);
  tube(b,glow,148,58*Math.sin(h),58*Math.cos(h),9,15,8,true);
 }
 for(let i=0;i<3;i++)tube(p,i===1?a:rubber,525+i*143,126,0,73,30,18);
 shell(p,c,[[440,171,55,35],[497,180,68,42],[571,178,59,41],[715,168,46,33]]);
 ribs(p,479,215,0,9,22,128,20,.12);
 cell(r,353,163,151,104,a,glow,-57);
 gills(p,73,283,106,6,21,31,-.37,steel);
 pins(p,74,[[101,150],[220,116],[411,118]],5);
 barrel(r,783,126,992,41,3,0,a);r.rest=v3(545,241,-32);
}
function prism(r){
 const p=r.core,c=0xd55634,t=0xffae50;
 tail(r,0,-162,74,143,48,rubber);grip(r,198,167,39,135,52,oxide);
 shell(p,rubber,[[32,142,46,50],[77,132,67,76],[184,132,70,76],[427,142,64,62],[633,128,48,59],[733,128,38,44]],.51);
 cap(r,42,134,54,58,t);
 tube(p,ink,474,132,0,58,644);
 rail(r,152,334,54,50,steel,8);
 shell(p,c,[[48,116,39,49],[114,93,62,40],[244,89,65,35],[316,101,62,36],[435,108,59,38]],.62);
 for(const k of both){
  tube(p,steel,283,136,k*67,22,375,16);
  tube(p,rubber,193,136,k*67,25,171,18);
  tube(p,c,122,136,k*67,26,18);
  tube(p,t,99,136,k*67,15,5,12,true);
  plate(p,c,k*54,17,[[413,90],[564,83],[639,126],[727,114],[743,148],[573,172],[473,157]],3);
  wire(p,t,[[258,141,92*k],[335,164,87*k],[462,157,72*k],[607,156,74*k]],3,true);
 }
 const m=seat(r,'lens',365,116,-55);
 disk(m,ink,0,0,0,55,53,24);disk(m,brass,0,0,-32,51,18,24);
 disk(m,steel,0,0,-44,42,13,24);disk(m,0x7b3131,0,0,-52,34,8,20);
 disk(m,0xff9966,0,0,-58,23,5,18,true);
 r.reach=19;
 const b=bolt(r,'vent',348,68);
 box(b,oxide,0,0,0,133,43,92,9);gills(b,46,-48,0,5,22,31,.35,t,true);
 flex(r,646,126,0,5,23,62,t,rubber);
 ribs(p,462,191,0,9,19,119,24,.25,c);
 barrel(r,731,124,931,39,3,0,t);r.rest=v3(506,222,-24);
}

function bunker(r){
 const p=r.core,c=0xb88d4b,a=0x615a44;
 tail(r,0,-259,78,136,45,a);grip(r,212,172,56,145,59,rubber);
 shell(p,oxide,[[29,140,48,46],[55,128,60,63],[412,138,69,68],[470,148,60,58],[728,135,44,51]]);
 cap(r,43,136,53,56,brass);
 shell(p,c,[[49,97,48,29],[93,78,62,27],[337,91,68,37],[385,83,62,29],[454,101,61,34]]);
 rail(r,103,414,53,56,ink,14);
 cheeks(p,a,63,16,[[45,132],[119,122],[142,133],[241,130],[269,111],[423,115],[443,183],[384,171],[142,177],[89,155]],2);
 pins(p,72,[[107,138],[177,159],[317,127],[405,149]],5);
 gills(p,68,273,93,7,17,28,.32,ink);
 const m=seat(r,'saddle',342,202,-19);r.reach=132;
 shell(m,a,[[-101,85,57,73],[-81,75,77,88],[77,75,77,88],[95,81,65,67]]);
 box(m,c,0,25,0,204,27,160,5);box(m,ink,0,156,0,189,25,164,5);
 for(const k of both){
  for(let j=0;j<4;j++)box(m,oxide,(j-1.5)*36,93,k*77,21,104,12,4,-.19);
  box(m,brass,0,47,78*k,118,9,7);
 }
 wire(m,ink,[[-65,67,-65],[-104,35,-109],[-78,-63,-117],[-45,-75,-85]],24);
 for(let i=0;i<6;i++)tube(m,brass,-74,47-i*21,-104-i*3.2,9,62,8);
 const b=bolt(r,'lid',444,97);
 box(b,a,-73,-1,0,157,35,149,6);ribs(b,-133,-19,0,6,22,138,7);
 disk(b,steel,0,0,0,15,151,14);
 tube(p,steel,707,125,0,31,398);
 ventCover(r,460,773,58,134,a,12);
 ribs(p,495,189,0,9,21,111,21,.03,ink);
 tube(p,ink,701,177,0,22,254);
 barrel(r,731,118,985,26,2,0,c);r.rest=v3(531,217,-31);
}
function furnace(r){
 const p=r.core,c=0xcfc8ac,t=0x96472b;
 tail(r,1,-236,87,127,39,t);grip(r,209,173,31,152,58,blue);
 shell(p,rubber,[[21,138,36,41],[74,127,61,66],[201,133,64,74],[366,144,66,72],[489,131,58,61],[722,127,44,50]]);
 cap(r,38,129,47,55,flame,1);
 shell(p,c,[[58,102,45,24],[115,87,62,39],[252,95,70,42],[337,119,68,41],[443,99,62,33],[513,100,47,31]]);
 rail(r,166,369,56,46,oxide,9);
 cheeks(p,t,66,10,[[67,147],[150,118],[179,130],[238,98],[294,128],[219,186],[137,174]],2);
 cheeks(p,oxide,66,20,[[279,154],[367,89],[445,123],[460,175],[381,199],[340,162]],2);
 for(const k of both){
  tube(p,t,312,143,k*72,26,177,14);
  tube(p,brass,245,143,k*72,28,31,14);
  box(p,flame,337,144,k*99,100,5,3,1,0,true);
  wire(p,ink,[[489,96,k*44],[552,78,k*78],[718,79,k*76],[765,116,k*40]],12);
  wire(p,c,[[482,184,k*43],[541,196,k*73],[690,190,k*66],[805,119,k*37]],9);
 }
 tube(p,ink,693,131,0,60,439,24);
 flex(r,546,131,0,13,19,66,flame,steel);
 for(let j=0;j<3;j++)tube(p,t,511+j*140,131,0,71,31,16);
 const m=seat(r,'saddle',328,218);
 box(m,oxide,0,60,0,162,152,130,13);box(m,rubber,0,128,0,184,30,156,7);
 for(const k of both){
  plate(m,c,k*70,13,[[-74,11],[43,10],[79,52],[69,106],[-75,112]],3);
  box(m,ink,0,48,k*78,101,27,5);
  for(let j=0;j<8;j++)box(m,j>3?steel:flame,j*11-38,49,k*82,6,15,3,0,.29,j<4);
 }
 r.reach=116;
 slider(r,213,94,-67,74,brass,'rack');
 ribs(p,473,209,0,6,17,107,21,.17);
 barrel(r,776,129,1061,35,1,0,t);r.rest=v3(512,231,-32);
}
function survey(r){
 const p=r.core,c=0x849ca6,a=0xb66545;
 grip(r,191,166,54,139,45,ink);tail(r,0,-240,90,134,32,blue);
 shell(p,oxide,[[42,124,34,43],[76,122,44,56],[348,123,45,57],[449,113,46,46],[725,134,30,35]]);
 cap(r,50,120,39,42,edge);
 rail(r,95,483,60,43,ink,17);
 cheeks(p,c,44,10,[[55,106],[114,89],[291,95],[381,134],[409,169],[307,156],[209,118],[83,152]],2.5);
 cheeks(p,a,48,7,[[64,157],[172,118],[264,163],[235,172],[166,147],[96,178]],1);
 slider(r,242,105,48,117,steel);
 magazine(r,345,174,119,86,50,10,steel,a);
 ventCover(r,399,732,42,131,c,13);
 ribs(p,418,176,0,15,18,77,11,-.22);
 for(const k of both){
  box(p,a,661,143,k*43,122,9,4,1);
  tube(p,steel,551,99,k*34,6,310);
 }
 pins(p,50,[[95,114],[194,93],[307,125]],4);
 barrel(r,701,123,946,19,2,0,a);r.rest=v3(488,190,-20);
}
function triad(r){
 const p=r.core,c=0x3996a4,l=0x69e4ef;
 tail(r,0,-153,61,129,42,oxide);
 grip(r,213,164,45,142,51,blue);
 shell(p,indigo,[[41,142,38,43],[97,128,60,63],[219,141,60,64],[395,117,62,49],[613,128,58,44],[738,134,33,32]]);
 cap(r,46,132,48,53,l,1);
 shell(p,c,[[48,109,31,22],[85,97,60,39],[301,104,69,43],[387,83,59,23],[542,106,46,36]]);
 rail(r,150,406,58,44,rubber,10);
 for(const k of both){
  plate(p,ivory,64*k,13,[[82,148],[124,102],[209,91],[239,132],[361,139],[411,161],[233,167],[194,132],[147,129],[125,160]],2);
  wire(p,l,[[88,151,72*k],[119,104,72*k],[212,97,72*k],[307,119,73*k],[387,113,59*k]],2.4,true);
  disk(p,ink,292,132,67*k,26,14,6);
  disk(p,glow,292,132,76*k,15,8,6,true);
  shell(p,c,[[460,132,23,42,44*k],[525,112,28,45,48*k],[726,112,18,39,54*k],[808,126,18,32,51*k]],.53);
  tube(p,oxide,645,112,k*57,14,355);
 }
 const b=bolt(r,'choke',755,122);
 for(const x of [-46,0,46]){
  barrel(r,690,123,x===0?986:927,16,3,x,c);
  tube(b,ink,49,0,x,22,85,10);
  tube(b,l,76,0,x,24,10,14,true);
 }
 r.muzzle=-.986;
 ribs(p,419,179,0,8,22,125,31,.2);
 cell(r,342,175,114,116,c,l);r.rest=v3(496,205,-28);
}
function ranger(r){
 const p=r.core,c=0x975136;
 tail(r,0,-277,130,139,32,c);
 grip(r,167,156,67,119,41,leather);
 shell(p,blue,[[38,125,28,42],[136,118,44,59],[307,121,43,58],[395,121,38,44],[646,132,25,31]]);
 cap(r,57,123,34,38,brass);
 rail(r,141,326,60,35,brass,9);
 cheeks(p,leather,43,9,[[57,138],[131,94],[144,99],[134,139],[211,163],[184,188],[104,171]],2);
 cheeks(p,steel,44,11,[[150,101],[212,82],[359,100],[387,148],[231,165],[185,140]],2);
 pins(p,49,[[180,111],[214,134],[316,111],[361,136]],4,brass);
 box(p,ink,269,125,-52,90,21,5,2,.165);
 box(p,brass,273,125,-55,59,11,3,1,.165);
 tube(p,oxide,691,113,0,22,595,18);
 tube(p,steel,612,162,0,18,489,14);
 shell(p,c,[[361,161,32,24],[410,157,45,39],[667,157,40,33],[707,144,35,27]]);
 for(const k of both){
  wire(p,grain,[[372,161,k*41],[428,146,k*45],[535,148,k*46],[680,150,k*39]],3);
  for(let j=0;j<9;j++)box(p,leather,447+j*18,172,k*42,5,23,5,2,-.43);
 }
 for(let j=0;j<3;j++)box(p,brass,417+j*125,151,0,17,95,88,6);
 const b=bolt(r,'lever',212,152);disk(b,steel,0,0,0,13,102,12);
 wire(b,oxide,[[78,14,0],[107,78,0],[39,107,0],[-78,120,0],[-104,89,0],[-40,22,0]],9);
 strut(b,brass,[-42,84,0],[23,82,0],8);
 shellGate(r,302,143);barrel(r,815,112,1025,20,0,0,brass);r.rest=v3(490,204,-19);
}
export function drawString(r,power=0){
 r.nock.position.z=power*.187;
 for(const line of r.strings){
  const {tip,end,sign,limb}=line.userData;
  limb.rotation.x=-sign*.123*power;
  tip.set(0,-sign*.475,.237).applyQuaternion(limb.quaternion).add(limb.position);
  end.set(.032,-.047,-.123+r.nock.position.z);
  line.position.addVectors(tip,end).multiplyScalar(.5);
  line.scale.y=tip.distanceTo(end);
  line.quaternion.setFromUnitVectors(r.up,r.dir.subVectors(tip,end).normalize());
 }
}
function recurve(r){
 const p=r.core,t=0x37a4bf,c=0xd4aa5c;
 r.bow=true;r.base=-.041;r.muzzle=-.789;
 const nock=r.nock=group(r.chassis);r.strings=[];r.limbs=[];
 r.dir=new T.Vector3();r.up=new T.Vector3(0,1,0);
 shell(p,ink,[[231,91,18,38],[272,91,24,65],[374,107,28,82],[426,119,23,51],[494,94,17,31]],.68);
 for(const k of both){
  const q=group(r.chassis,0,0,-.38);r.limbs.push(q);
  wire(q,t,[[29,12,0],[1,131*k,0],[-81,242*k,0],[-75,314*k,0],[-135,429*k,0],[-191,487*k,0]],19);
  wire(q,rubber,[[6,11,0],[-66,149*k,0],[-91,230*k,0],[-71,320*k,0],[-180,480*k,0]],11);
  for(const s of both){
   wire(q,edge,[[22,76*k,18*s],[-16,148*k,18*s],[-61,237*k,18*s],[-55,309*k,18*s],[-131,435*k,18*s]],3);
   strut(q,brass,[-41,208*k,17*s],[-80,368*k,17*s],7,6);
  }
  disk(q,ink,-184,k*475,0,57,21,26);disk(q,c,-184,k*475,0,46,23,26);
  disk(q,blue,-184,k*475,0,38,25,24);disk(q,glow,-184,k*475,0,12,33,12,true);
  for(let j=0;j<5;j++){
   const a=j*2*Math.PI/5;
   disk(q,ink,-184+Math.cos(a)*27,k*475+Math.sin(a)*27,0,9,28,10);
  }
  const tip=new T.Vector3(0,-k*.475,-.143),end=new T.Vector3(.031,-.048,-.123);
  const line=block(r.chassis,ivory,0,0,0,.002,1,.002);
  line.userData={tip,end,sign:k,limb:q};r.strings.push(line);bake(q,'alloy');
 }
 box(p,blue,302,36,31,77,26,64,3);
 strut(p,t,[309,87,16],[268,-27,48],15,13);
 box(p,ink,258,-27,69,82,16,52,3);
 // Arrow axis and multi-colour vanes follow the draw in three dimensions.
 tube(nock,edge,488,47,32,4,731,10);tube(nock,flame,854,47,32,11,55,8,false,.5);
 for(let j=0;j<3;j++){
  const a=j*2*Math.PI/3;
  const vane=box(nock,j===0?flame:ivory,173,47+8*Math.sin(a),32+8*Math.cos(a),71,4,16,1);
  vane.rotation.z=-a;
 }
 wire(p,steel,[[231,92,-28],[284,179,-27],[377,178,-28],[395,134,-27]],5);
 ribs(p,334,157,0,5,12,58,24,-.2);
 r.rest=v3(369,153,-26);r.hold=v3(126,68,47);
 bake(nock,'alloy');drawString(r);
}

function glacier(r){
 const p=r.core,c=0xd0d8e1,b=0x405aaf;
 tail(r,1,-211,69,126,35,blue);grip(r,182,156,39,147,48,oxide);
 shell(p,oxide,[[34,137,38,39],[90,122,56,65],[174,123,53,65],[425,136,47,55],[541,124,46,50],[770,129,35,36]]);
 cap(r,46,127,43,49,b);
 shell(p,c,[[44,113,37,26],[93,91,54,41],[198,93,54,41],[348,108,53,41],[516,100,47,19]]);
 rail(r,95,542,59,49,blue,20);
 cheeks(p,c,49,13,[[85,135],[142,108],[248,128],[358,116],[489,140],[444,192],[370,151],[307,180],[224,149],[102,180]],2);
 cheeks(p,b,54,10,[[55,101],[93,68],[147,66],[167,124],[126,120],[96,148]],2);
 for(const k of both){
  tube(p,blue,186,119,k*56,19,177);
  tube(p,steel,110,119,k*56,20,22);
  tube(p,ink,93,119,k*56,16,25);
  tube(p,azure,78,119,k*56,10,7,14,true);
  box(p,b,332,138,k*56,83,36,7,4,-.39);
  strut(p,brass,[270,178,k*56],[392,146,k*59],6);
  wire(p,b,[[410,131,k*48],[476,166,k*49],[591,167,k*46],[758,138,k*42]],4);
 }
 shell(p,c,[[449,141,42,35],[525,142,49,57],[686,130,46,43],[796,130,38,42],[827,126,31,26]]);
 gills(p,47,546,138,9,24,41,-.38,blue);
 ribs(p,489,182,0,13,18,89,18,.16,b);
 iceField(p);
 pins(p,54,[[84,100],[187,132],[280,150],[410,161]],4);
 magazine(r,370,180,144,109,57,19,b,ivory);
 slider(r,301,98,-47,113,steel);
 barrel(r,794,126,1138,22,2,0,b);r.rest=v3(488,214,-28);
}
function alpine(r){
 const p=r.core,c=0x8688cc,l=0x97e5fc;
 tail(r,1,-264,87,125,33,c);grip(r,188,164,47,131,49,blue);
 shell(p,ink,[[48,137,32,47],[92,124,53,55],[429,134,50,62],[514,122,41,51],[697,136,34,36]]);
 cap(r,69,134,42,43,l,1);
 tube(p,steel,318,113,0,43,439,16);
 shell(p,c,[[67,129,36,48],[114,127,54,57],[221,142,48,46],[372,129,57,56],[522,139,46,44]]);
 rail(r,127,431,60,44,steel,12);
 cheeks(p,ivory,51,12,[[97,116],[169,98],[227,145],[413,142],[472,169],[341,163],[292,181],[159,162]],2);
 const b=bolt(r,'turn',273,105);
 tube(b,steel,22,0,0,32,238,14);tube(b,ink,-57,0,0,36,35,14);
 disk(b,edge,-45,0,-51,14,45);
 strut(b,steel,[-45,0,-68],[-67,47,-91],15,12);
 tube(b,ink,-69,49,-91,17,43,10);
 tube(b,c,-76,49,-91,19,12,10);
 flex(r,465,115,0,8,18,43,l,ink);
 shell(p,blue,[[490,154,44,47],[584,152,49,46],[756,142,45,43],[864,121,34,32]]);
 gills(p,48,538,142,9,27,36,-.26,c);
 for(const k of both){
  strut(p,c,[539,100,k*46],[867,102,k*37],5);
  wire(p,l,[[161,120,k*59],[207,157,k*61],[321,165,k*48],[423,144,k*54]],2.2,true);
 }
 magazine(r,349,189,109,105,60,4,blue,c);pins(p,56,[[120,148],[268,144],[387,163]],4);
 barrel(r,793,119,1237,21,2,0,ivory);r.rest=v3(496,221,-23);
}
function capacitor(r){
 const p=r.core,c=0x368580,l=0x43f2d2,h=0xe3dcca;
 tail(r,0,-207,91,142,48,steel);
 grip(r,219,175,52,145,58,rubber);
 shell(p,rubber,[[21,143,47,56],[81,123,69,69],[239,141,64,75],[403,129,73,62],[637,135,62,54],[805,126,39,36]]);
 cap(r,39,135,52,57,l,1);
 rail(r,127,361,60,48,blue,9);
 cheeks(p,h,64,17,[[67,111],[143,63],[278,81],[328,117],[381,94],[447,139],[385,181],[298,149],[211,190],[151,179]],4);
 cheeks(p,c,75,8,[[102,120],[163,88],[241,109],[261,132],[211,165],[159,152]],2);
 for(const k of both){
  disk(p,ink,172,124,80*k,32,14,14);disk(p,l,172,124,89*k,20,8,10,true);
  tube(p,c,633,123,55*k,28,389,12);
  wire(p,l,[[251,119,k*80],[333,174,k*86],[413,119,k*80],[527,123,k*77],[724,145,k*73]],4,true);
  shell(p,h,[[454,128,20,53,k*51],[547,132,17,60,k*76],[738,124,14,41,k*71],[886,124,16,28,k*52]],.62);
  gills(p,88,553,128,8,24,45,.21,c);
  strut(p,blue,[686,86,k*41],[893,66,k*57],24,18);
  strut(p,c,[784,174,k*59],[892,166,k*52],21,16);
 }
 const b=bolt(r,'capacitor',712,119);
 for(let j=0;j<8;j++)tube(b,j%2?l:steel,-118+j*43,0,0,48,14,16,j%2===1);
 tube(p,ink,775,122,0,36,478);
 cell(r,339,177,116,122,c,l,-43);ribs(p,467,204,0,9,24,122,14,.13);
 barrel(r,829,126,1070,31,3,0,h);r.rest=v3(520,232,-29);
}
function monolith(r){
 const p=r.core,c=0xbf6236,a=0xe3b36b;
 tail(r,0,-264,92,135,48,oxide);
 grip(r,237,178,56,153,53,rubber);
 shell(p,rubber,[[41,146,53,49],[94,127,74,73],[343,132,65,77],[413,156,76,75],[663,134,56,61],[811,125,36,34]]);
 cap(r,53,135,55,58,a);
 rail(r,140,504,52,57,oxide,16);
 cheeks(p,c,68,18,[[60,147],[94,91],[186,67],[268,92],[359,84],[472,145],[452,192],[365,173],[211,166],[168,183]],3);
 cheeks(p,blue,78,6,[[126,146],[164,104],[239,88],[373,122],[377,155],[206,142]],1);
 pins(p,77,[[97,129],[181,94],[286,110],[416,160]],6);
 box(p,ink,274,127,-80,199,36,5,3);
 const b=bolt(r,'turn',302,124);
 tube(b,steel,-3,0,0,37,302,16);
 tube(b,oxide,-97,0,0,42,37,14);
 disk(b,ink,-44,0,-72,17,72,10);
 strut(b,steel,[-45,0,-96],[-79,46,-117],21,17);
 tube(b,c,-88,49,-117,23,62,12);
 for(let i=0;i<3;i++)tube(b,rubber,-111+i*20,49,-117,24,7,12);
 magazine(r,402,220,136,139,71,-9,steel,c);
 ventCover(r,496,832,61,133,oxide,12);
 for(const k of both){
  for(let j=0;j<3;j++)box(p,c,546+j*113,114,k*61,23,92,9,3,-.38);
  strut(p,blue,[659,156,k*48],[904,171,k*53],27,15);
  strut(p,rubber,[666,160,k*54],[824,227,k*74],17,16);
  tube(p,steel,826,226,k*75,13,34,8);
 }
 ribs(p,524,184,0,8,23,109,21,.16);
 tube(p,rubber,877,119,0,38,251,18);
 for(let j=0;j<7;j++)tube(p,j===4?a:steel,794+j*25,119,0,41,12,16);
 barrel(r,896,119,1298,34,2,0,c);
 box(p,oxide,1252,118,0,112,80,134,12);
 for(const k of both)for(let i=0;i<3;i++)box(p,ink,1223+i*29,119,67*k,16,49,6,2,-.15);
 tube(p,ink,1311,119,0,33,10,18);r.muzzle=-1.316;r.rest=v3(557,219,-31);
}
function rotary(r){
 const p=r.core,a=0xe6a438,b=0x653b2a;
 tail(r,1,-148,70,130,36,oxide);grip(r,173,159,39,140,50,blue);
 shell(p,oxide,[[35,135,34,42],[75,123,49,56],[341,118,54,59],[462,129,51,48],[543,122,37,37]],.56);
 rail(r,126,319,64,47,ink,7);cap(r,43,122,41,43,a);
 shell(p,a,[[57,112,30,31],[129,104,51,48],[274,109,57,46],[401,92,47,26],[462,101,42,31]]);
 cheeks(p,b,51,12,[[74,120],[143,111],[214,125],[273,117],[323,159],[254,184],[158,158],[106,171]],2);
 pins(p,58,[[125,139],[237,143],[282,151]],4);
 drum(r,312,245,91,107,a);
 gills(p,54,131,90,7,22,22,.23,rubber);
 tube(p,rubber,516,158,0,36,281);
 ribs(p,429,180,0,7,23,101,38,.11,b);
 slider(r,245,120,-59,83,steel);
 barrel(r,489,114,755,31,1,0,a);r.rest=v3(496,209,-32);
}
function anvil(r){
 const p=r.core,c=0xd76748,h=0xebe6cd;
 tail(r,0,-184,46,134,42,rubber);
 grip(r,187,167,54,152,55,blue);
 shell(p,oxide,[[25,134,43,53],[59,122,70,66],[242,124,72,61],[353,140,62,59],[612,124,61,49]]);
 cap(r,41,128,52,56,flame);
 shell(p,c,[[55,119,55,38],[121,99,72,50],[296,103,72,47],[439,104,62,38],[544,133,50,42]]);
 rail(r,123,327,53,58,ink,9);
 cheeks(p,ivory,68,15,[[77,139],[109,84],[165,79],[238,137],[293,122],[263,169],[158,135],[121,169]],3);
 for(const k of both){
  disk(p,ink,161,122,k*75,19,9,12);
  disk(p,steel,161,122,k*81,12,8,8);
  tube(p,ink,604,126,k*45,26,354,14);
  shell(p,h,[[434,132,21,41,k*50],[523,119,24,61,k*51],[670,111,21,41,k*48],[764,102,12,22,k*44]]);
  barrel(r,671,108,837,23,1,30*k,c);
 }
 tube(p,ink,570,172,0,30,403);
 box(p,rubber,372,162,-56,147,40,17,4);
 shellGate(r,345,160);
 const b=bolt(r,'pump',522,163);
 box(b,rubber,0,13,0,157,72,141,14);
 ribs(b,-65,36,0,7,21,149,38,-.21,c);r.rest=v3(523,226,-33);
}

function delta(r){
 const p=r.core,c=0xc86c3d,g=0xc4bca2;
 grip(r,132,137,37,139,49,ink);
 shell(p,oxide,[[51,125,33,32],[85,116,48,51],[211,107,49,45],[261,129,53,61],[378,128,47,47]]);
 cap(r,68,119,39,41,c);
 shell(p,c,[[65,107,28,26],[118,92,43,37],[242,88,52,32],[328,96,50,35],[385,111,36,42]]);
 cheeks(p,g,49,8,[[84,112],[159,93],[180,106],[227,117],[207,151],[123,120],[92,146]],1.5);
 for(const [x,y]of [[0,94],[25,133],[-25,133]])barrel(r,323,y,454,16,1,x,steel);
 rail(r,145,285,62,38,ink,6);
 pins(p,53,[[127,111],[222,127]],3);
 gills(p,54,244,115,5,17,34,.35,ink);
 const b=bolt(r,'hinge',324,164);
 box(b,c,-59,-38,0,133,87,115,8);disk(b,ink,0,0,0,16,122);
 for(const k of both){
  plate(b,oxide,k*60,9,[[-113,-61],[-23,-66],[16,-11],[-21,-12],[-48,-29],[-117,-21]],1);
  disk(b,steel,0,0,66*k,9,11,8);
 }
 magazine(r,99,257,33,56,39,-5,blue,c);
 r.rest=v3(142,209,-35);r.base=-.119;
}
function compact(r){
 const p=r.core,c=0x478ba4,g=0xb9c5bc;
 grip(r,131,124,39,142,43,rubber);
 shell(p,ink,[[57,119,24,29],[88,118,35,40],[187,128,38,35],[338,125,31,24]]);
 cap(r,63,112,32,32,glow);
 const b=bolt(r,'slide',209,95);
 shell(b,c,[[-153,3,26,24],[-129,-6,38,35],[-65,-5,37,34],[25,2,38,33],[124,-4,34,29],[154,-1,27,22]],.46);
 cheeks(b,steel,36,7,[[-79,-22],[88,-24],[145,-7],[114,4],[1,-2],[-95,2]],1);
 gills(b,37,-126,5,5,13,29,-.38,g);
 for(const k of both){
  box(b,ink,19,9,k*38,95,21,6);box(b,g,38,9,k*41,43,8,4);
  box(p,c,167,147,35*k,55,11,8,2);
 }
 rail(r,125,228,62,28,ink,5);pins(p,37,[[181,137],[265,135]],3);
 magazine(r,95,249,30,53,39,-6,ink,c);
 barrel(r,331,102,411,14,0,0,steel);r.rest=v3(131,206,-32);
}
function skiff(r){
 const p=r.core,c=0x657ccd;
 grip(r,147,135,33,135,46,indigo);
 shell(p,rubber,[[51,117,26,35],[103,129,39,44],[211,122,41,37],[348,122,41,36],[391,110,32,22]]);
 cap(r,62,116,36,43,azure,1);
 const b=bolt(r,'slide',232,93);
 shell(b,indigo,[[-172,14,34,28],[-134,2,43,39],[5,-4,47,33],[128,13,42,44],[164,18,35,36]]);
 cheeks(b,c,40,12,[[-158,8],[-102,-21],[-22,-6],[51,-21],[92,24],[15,19],[-94,17],[-132,31]],2);
 gills(b,47,-107,2,5,14,26,.31,azure,true);
 for(const k of both){
  box(b,ink,63,4,46*k,86,38,9,3);
  box(b,azure,62,4,51*k,68,5,4,1,0,true);
  wire(p,steel,[[251,144,k*38],[299,201,k*32],[362,153,k*31]],6);
 }
 rail(r,147,265,58,39,steel,5);barrel(r,348,111,453,18,3,0,c);
 box(p,ink,347,152,0,98,35,81,6);
 magazine(r,117,254,49,59,40,-6,indigo,azure);
 r.rest=v3(152,207,-31);
}
export const profiles=Object.freeze([comet,patrol,frontier,spindle,keel,arc,trident,relay,fork,vector,mantis,flux,turbine,prism,
 bunker,furnace,survey,triad,ranger,recurve,glacier,alpine,capacitor,monolith,rotary,anvil,delta,compact,skiff]);

export function assembly(holder,i,dims){
 const [len,rad,tip,col,style,clip]=dims,w=catalog[i];
 const chassis=group(holder),core=group(chassis);
 const small=w.kind==='HG'||i===26;
 const r={chassis,core,front:-len-.148,muzzle:-len-.148-tip,small,bow:false,len,r:rad,
  base:small?-.113:-.13,clip,gun:i,color:col,
  magazine:group(chassis),bolt:group(chassis),rest:v3(439,201,-28),hold:v3(168,226),
  reach:89,feed:'box',cycle:'slide',seat:new T.Vector3(),rail:new T.Vector3()};
 profiles[i](r);
 r.hold=new T.Vector3(...r.hold);r.rest=new T.Vector3(...r.rest);
 if(i===13){
  const bezel=0xbd6837;
  shell(core,bezel,[[5,99,29,33],[47,88,43,37],[107,85,43,49],[143,95,35,54]],.52);
  box(core,steel,72,46,0,71,10,48,3,.24);
  box(core,ink,72,43,0,65,8,42,2,.24);
  for(const k of both)box(core,edge,75,41,k*22,57,3,3,0,.24);
 }
 for(const part of [core,r.magazine,r.bolt])if(part.children.length)bake(part,'alloy');
 r.grab=new T.Vector3(-.047,-r.reach*.001,.019);
 r.chamber=new T.Vector3(-.066,.02,.012);
 if(r.feed==='lens'||r.feed==='cassette')r.grab.set(-.053,-.012,.013);
 if(r.feed==='loader')r.grab.set(-.021,-.028,.055);
 if(r.feed==='shell')r.grab.set(-.029,-.043,.014);
 if(r.feed==='drum')r.grab.set(-.066,-.064,.011);
 if(r.feed==='saddle')r.grab.set(-.082,-.098,.001);
 return r;
}

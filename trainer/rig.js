// Pulse Range | articulated training suit. Local +Z faces the shooter.
// Bind geometry uses millimetres. Runtime transforms use the metres in anatomy.js.
// All four outfits share the target's joint positions and hit volumes.
import * as T from './three.module.min.js';
import {clamp} from './controls.js';
import {group,mat,add,block,panel,cylinder,sweep,shadow,finishMaterial} from './art.js';

const PI=Math.PI,half=PI*.5,twice=PI*2;
const both=[-1,1];
const equipmentCache=[];
const axisX=new T.Vector3(),axisY=new T.Vector3(),axisZ=new T.Vector3();
const up=new T.Vector3(0,1,0),front=new T.Vector3(0,0,1),right=new T.Vector3(1,0,0);
const basis=new T.Matrix4();
// Very thin strips and latches need no bevel rings.
function pad(p,c,x,y,z,w,h,d,edge=2,rx=0,ry=0,rz=0){
 if(edge<1.1||Math.min(w,h,d)<6)return block(p,c,x,y,z,w,h,d,rx,ry,rz);
 return panel(p,c,x,y,z,w,h,d,edge,rx,ry,rz);
}
const bevel=(p,c,rows,chamfer=.37)=>sweep(p,c,rows,chamfer);
const shaped=(x,n)=>Math.sign(x)*Math.pow(Math.abs(x),n);
// Section [height, half-width, aft, fore, lateral offset, rear rise, shade].
// Angular limits give a fitted shield or band with no hidden back panel.
function shell(p,c,rows,n=12,round=.84,start=-PI,end=PI){
 const vertices=[],faces=[],shades=[];
 const full=end-start>=twice-.0001,m=full?n:n+1;
 for(let l=0;l<rows.length;l++){
  const [y,w,back,tip,x=0,tilt=0,shade=1]=rows[l];
  for(let k=0;k<m;k++){
   const a=start+(end-start)*k/n;
   const cs=shaped(Math.cos(a),round),sn=shaped(Math.sin(a),round);
   vertices.push(x+w*sn,y+tilt*(1-cs)*.5,(back+tip+(tip-back)*cs)*.5);
   shades.push(shade);
   if(!l||k===n)continue;
   const i=(l-1)*m+k,j=(l-1)*m+(k+1)%m;
   faces.push(i,j,i+m,j,j+m,i+m);
  }
 }
 if(full){
  // Split cap and wall normals to preserve sharp seams at part boundaries.
  for(const v of [0,rows.length-1]){
   const base=vertices.length/3;
   for(let k=0;k<n;k++){
    const q=(v*m+k)*3;
    vertices.push(vertices[q],vertices[q+1],vertices[q+2]);
    shades.push(shades[v*m+k]);
   }
   for(let k=1;k<n-1;k++){
    if(v)faces.push(base,base+k,base+k+1);
    else faces.push(base,base+k+1,base+k);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('shade',new T.Float32BufferAttribute(shades,1));
 g.setIndex(faces);g.computeVertexNormals();
 return add(p,g,mat(c),0,0,0);
}
// Rounded rails, wrist straps, segmented fingers, cable and boot bindings.
function link(p,c,a,b,r,edges=7,top=r){
 const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
 const bit=cylinder(p,c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,top,r,d.length()+r*.37,edges);
 bit.quaternion.setFromUnitVectors(up,d.normalize());
 return bit;
}
// Extrude a beveled plate from a hand-drawn XY outline.
function plate(p,c,outline,z,d,e=1){
 const path=new T.Shape();
 path.moveTo(outline[0],outline[1]);
 for(let k=2;k<outline.length;k+=2)path.lineTo(outline[k],outline[k+1]);
 path.closePath();
 const g=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:e>0,bevelSize:e,bevelThickness:e,bevelSegments:1,steps:1});
 return add(p,g,mat(c),0,0,z);
}
function pivot(p,x,y,z,rx=0,ry=0,rz=0){
 const q=group(p,x,y,z);q.rotation.set(rx,ry,rz);
 return q;
}
function finishes(body,armor){
 const light=body===1,heavy=body===2,plated=armor===1,gold=armor===2;
 return {
  light,heavy,plated,gold,
  shell:gold?0x8c52b8:plated?0xd0d6d4:0xf3f1e9,
  edge:gold?0xbd89ec:0xfffef7,
  trim:gold?0xf6cc71:plated?0x8699a6:0xbcc8ce,
  fabric:gold?0x552f80:plated?0x465462:0xc9d0d1,
  knit:gold?0x342345:plated?0x26323f:0x737f8b,
  web:gold?0x31223e:0x303c48,
  rubber:gold?0x201929:0x17212a,
  rim:gold?0xb38142:0x53626b,
  accent:gold?0xf3ad43:heavy?0xffb231:light?0x0abcd2:0xf05429,
  glass:gold?0x925795:light?0x106471:heavy?0x764124:0x255a75,
  signal:gold?0xffe39b:heavy?0xffce64:light?0x51ffec:0xff8057
 };
}


// Cut the illuminated line to the precise visor profile. Its four tenths
// of a millimetre clearance remains constant around the cheek curvature.
function inlay(p,c,lens,row,from,to,low,high){
 const pos=lens.geometry.attributes.position;
 const shape=[],index=[],a=new T.Vector3(),b=new T.Vector3();
 for(let k=from;k<=to;k++){
  for(const v of [low,high]){
   a.fromBufferAttribute(pos,row*19+k);
   a.lerp(b.fromBufferAttribute(pos,(row+1)*19+k),v);
   shape.push(a.x*1.0036,a.y,a.z*1.0036);
  }
  if(k===from)continue;
  const n=(k-from)*2;
  index.push(n-2,n,n-1,n,n+1,n-1);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(shape,3));
 g.setIndex(index);g.computeVertexNormals();
 return add(p,g,mat(c),0,0,0);
}

// Full-cut sprint helmet, compact runner shell and reinforced impact shell.
// The lens follows the brow around the temples. No billboard face or decals.
function helmet(p,m){
 const {heavy,light,plated,shell:bone,edge,web,trim,rubber,rim,accent,glass,signal}=m;
 const cut=light?-4:heavy?6:0,span=heavy?1.24:light?1.53:1.39;
 shell(p,rubber,[
  [-28,59,-74,55,0,8,.34],[-11,75,-87,89],[24,94,-107,108],
  [75,102,-109,108],[128,99,-102,107],[174,80,-86,73]
 ],16);
 // A real crown with a scooped rear skirt, recessed front seal and peak.
 shell(p,bone,[
  [125,101,-115,111,0,-80,.51],[133,110,-121,118,0,-77,.94],
  [154,112,-122,111,0,-58],[185,101,-116,88,0,-34],
  [211,77,-95,59,0,-20],[224,48,-70,23,0,-6],
  [228,18,-42,-3]
 ],18,heavy?.71:.92);
 shell(p,web,[[119,113,-120,123,0,-32],[126,116,-126,127,0,-33],[135,114,-125,120,0,-32]],
  20,.79,-1.94,1.94);
 shell(p,rubber,[
  [47,82,-88,113,0,25],[66,100,-101,122,0,11],[117,110,-112,120,0,-1],[130,101,-114,113]
 ],18,.77,-span-.15,span+.15);
 const lens=shell(p,glass,[
  [51+cut,88,-94,122,0,30,.17],[65+cut,101,-107,127,0,19,.41],
  [83+cut,108,-113,130,0,8,.81],[105,110,-110,129,0,-8,1.23],
  [121,109,-108,126,0,-13,.6],[125,105,-108,123,0,-16,.32]
 ],18,heavy?.71:.77,-span,span);
 lens.userData.polish=1;
 const spanSlots=heavy?4:light?7:6;
 inlay(p,signal,lens,3,9-spanSlots,9+spanSlots,.21,.48);
 if(heavy){
  inlay(p,signal,lens,2,2,4,.64,.82);
  inlay(p,signal,lens,2,14,16,.64,.82);
 }
 shell(p,bone,[
  [130,110,-110,128,0,-3,.65],[136,112,-113,heavy?135:130,0,-8],
  [144,110,-113,123,0,-10],[151,109,-113,112,0,-10]
 ],18,.83,-1.39,1.39);
 shell(p,edge,[[139,111,-112,132,0,-10],[142,111,-112,129,0,-10]],16,.83,-1.08,1.08);
 // Articulated jaw guard with ceramic cheek plates and a recessed air intake.
 shell(p,bone,[
  [-16,53,-46,94,0,59,.43],[-9,73,-65,111,0,47],
  [16,91,-78,119,0,42],[34,102,-100,117,0,56],[46+cut,108,-111,118,0,53],
  [55+cut,103,-109,114,0,54,.5]
 ],16,.77,-1.94,1.94);
 for(const s of both){
  const cheek=pivot(p,s*57,30,99,.075,s*.51,s*.31);
  plate(cheek,trim,[-28,-13,23,-9,27,19,-22,17],-5,8,2);
  for(let i=0;i<(heavy?3:2);i++)pad(cheek,web,0,9-i*8,5,33-i*4,4,4,1,0,0,s*.06);
  const pod=pivot(p,s*101,80,-4,0,s*half,0);
  cylinder(pod,rubber,0,0,0,42,41,15,14,half);
  cylinder(pod,trim,0,0,8,36,38,9,14,half);
  cylinder(pod,bone,0,0,13,30,33,5,12,half);
  cylinder(pod,web,0,0,16,16,18,5,10,half);
  cylinder(pod,accent,0,0,19,12,13,4,10,half);
  pad(pod,web,0,0,22,16,4,2,.8,0,0,s*.6);
  // Front-inset lamp and two opposing protective ridges.
  const temple=pivot(p,s*98,130,71,.2,s*.977,-s*.14);
  pad(temple,web,0,0,-4,36,24,22,4);
  pad(temple,accent,0,1,7,22,11,5,1.5);
  pad(temple,signal,s*4,1,10,10,4,2,.5);
  const rail=pivot(p,s*(light?51:40),0,-10,-.005,0,s*.029);
  bevel(rail,heavy?web:trim,[
   [-88,145,7,11],[-64,187,11,17],[-21,211,13,18],[26,211,13,17],[68,192,11,16],[100,160,8,11]
  ]);
  bevel(rail,heavy?trim:bone,[
   [-61,191,6,13],[-21,219,8,12],[26,218,8,12],[67,199,6,12],[95,164,4,9]
  ]);
  if(light){
   pad(pod,web,s*31,-11,-1,29,19,14,3,0,0,s*.35);
   pad(pod,trim,s*49,-2,1,28,15,15,3,0,0,s*.47);
  }else if(heavy){
   const flange=pivot(p,s*90,69,-47,0,s*half,.13);
   plate(flange,web,[-29,-38,10,-49,33,-25,26,41,-24,43],-8,16,3);
   plate(flange,bone,[-24,-30,9,-39,22,-27,22,32,-18,36],8,9,2);
   pad(flange,accent,0,22,17,34,8,6,2);
  }
 }
 const mouth=pivot(p,0,21,118,-.13);
 if(light){
  plate(mouth,trim,[-20,24,-31,2,0,-21,31,2,20,24],-6,6,1);
  plate(mouth,web,[-13,17,-18,5,0,-15,18,5,13,17],1,3,1);
  cylinder(mouth,accent,0,6,5,8,9,4,10,half);
 }else{
  plate(mouth,web,[-28,-9,-23,19,-13,26,13,26,23,19,28,-9,10,-21,-10,-21],-5,7,2);
  plate(mouth,trim,[-22,-7,-18,17,18,17,22,-7,8,-15,-8,-15],3,3,1.7);
  for(let n=0;n<3;n++)pad(mouth,rubber,0,11-n*8,8,31-n*4,5,4,.75);
  pad(mouth,accent,0,-11,8,10,3,2,.5);
 }
 const vent=pivot(p,0,185,86,-.67);
 if(light){
  plate(vent,web,[-17,23,17,23,0,-19],-9,17,1.5);
  pad(vent,accent,0,12,9,18,6,3,.8);
 }else{
  pad(vent,web,0,0,1,49,44,12,4);
  for(let i=0;i<3;i++)pad(vent,i===2?accent:rim,0,12-i*13,7,40-i*3,6,6,1.5);
 }
 const latch=pivot(p,0,91,-121,-.12,PI);
 plate(latch,web,[-52,-21,-51,9,-28,33,28,33,51,9,52,-21,31,-31,-31,-31],-17,20,2);
 plate(latch,bone,[-45,-16,-44,5,-27,26,27,26,44,5,45,-16,25,-24,-25,-24],4,5,1.7);
 pad(latch,accent,0,-11,12,58,7,4,1);
 for(let i=0;i<2;i++)pad(latch,web,0,12-i*10,12,49+11*i,6,5,1);
 shell(p,web,[[84,109,-123,117,0,-21],[94,112,-127,116,0,-22]],12,.85,1.95,twice-1.95);
 if(heavy||plated){
  const visor=pivot(p,0,152,117,.13);
  plate(visor,web,[-40,-13,40,-13,27,18,-27,18],-13,13,2);
  pad(visor,bone,0,2,3,52,20,7,2);
  for(const s of both)pad(visor,rubber,s*15,1,7,6,10,3,1);
 }
}


// Mobility collar, contoured breast plate and floating rib sections.
function neck(p,m){
 const {rubber,web,rim,trim,accent}=m;
 shell(p,rubber,[
  [-63,82,-79,82,0,4],[-28,95,-77,101],[5,86,-70,96],
  [40,73,-54,103],[82,79,-47,111],[106,70,-40,116,0,0,.52]
 ],14);
 shell(p,web,[
  [-26,98,-93,117,0,15],[-12,103,-94,112,0,21],[12,100,-88,102,0,26],
  [23,91,-78,91,0,17]
 ],16,.76);
 shell(p,trim,[[-13,104,-96,115,0,22],[-2,105,-94,111,0,23],[8,102,-91,106,0,25]],16,.76);
 shell(p,accent,[[4,104,-94,109,0,23],[11,102,-91,107,0,24]],16,.76,-1.54,1.54);
 for(const s of both){
  const seal=pivot(p,s*74,8,80,-.1,s*.81,-s*.23);
  pad(seal,web,0,0,0,40,56,14,4);
  pad(seal,rim,0,0,6,24,41,9,2);
  pad(seal,accent,0,-6,11,16,17,5,2);
 }
}

function torso(p,m){
 const {light,heavy,plated,shell:bone,trim,edge,web,knit,fabric,rubber,rim,accent,signal}=m;
 const w=light?.917:1;
 const core=pivot(p,0,0,0);core.scale.x=w;
 shell(core,fabric,[
  [-108,144,-122,112,0,-8,.55],[-66,163,-142,132,0,-5,.83],
  [21,187,-160,153],[92,196,-160,159],[135,190,-137,142],
  [159,175,-130,105],[184,133,-111,93],[193,94,-89,69]
 ],16,.83);
 shell(p,rubber,[
  [149,96,-87,88,0,9],[168,105,-95,94],[206,86,-77,84,0,16]
 ],14);
 shell(p,web,[[147,110,-112,111,0,17],[157,119,-122,112,0,21],[168,115,-112,103,0,34]],14);
 shell(p,plated?trim:bone,[
  [149,120,-115,118,0,19,.64],[155,124,-126,119,0,23],
  [169,122,-122,106,0,43],[177,117,-118,102,0,39]
 ],16,.82);
 shell(p,accent,[[166,123,-125,109,0,39],[172,121,-122,107,0,40]],16,.82,-1.98,1.98);
 shell(core,web,[
  [-88,155,-140,133,0,-7],[-21,186,-161,156],[67,197,-166,161],
  [124,189,-148,148],[159,151,-129,117]
 ],14,.75);
 shell(core,trim,[
  [-81,148,-104,140,0,52,.63],[-59,173,-107,155,0,43],
  [16,198,-145,171,0,21],[91,197,-148,168,0,7],[130,171,-130,146,0,-5]
 ],14,.79,-1.45,1.45);
 shell(core,bone,[
  [-48,173,-118,161,0,43,.65],[-36,182,-124,165,0,41],
  [21,200,-143,174,0,31],[87,200,-137,170,0,8],[119,184,-128,157,0,8],
  [136,152,-120,141,0,4]
 ],16,.84,-1.36,1.36);
 for(const s of both){
  // Over-shoulder webbing terminates in a hinged rectangular clasp.
  const strap=pivot(core,s*114,118,129,-.32,s*.46,-s*.09);
  pad(strap,web,0,-15,1,47,103,16,4);
  pad(strap,knit,0,12,10,29,42,8,2);
  pad(strap,rubber,0,-9,13,56,42,10,2);
  pad(strap,trim,0,-7,19,45,28,6,1);
  pad(strap,web,0,-6,22,29,13,4,1);
  pad(strap,accent,0,-7,25,18,6,3,.8);
  const top=pivot(core,s*111,177,28,0,-s*.1,-s*.08);
  bevel(top,web,[[-158,-45,24,12],[-92,2,24,10],[28,7,24,9],[68,-6,24,10],[101,-32,22,11]]);
  bevel(top,plated?trim:bone,[[-76,9,21,11],[35,14,21,9],[66,-.5,21,7]]);
  // Slanted lateral ribs leave a flexible underarm.
  const flank=pivot(core,s*177,-33,-24,0,s*half,s*.15);
  pad(flank,web,0,0,0,137,108,17,6);
  for(let k=0;k<3;k++)pad(flank,plated?rim:trim,0,31-k*29,11,108-k*3,20,15,4,.16);
  if(light){
   const marker=pivot(core,s*150,83,104,-.15,s*.88,s*.22);
   pad(marker,web,0,-10,-3,42,67,13,3);
   pad(marker,accent,0,2,5,19,28,7,2);
  }
  if(heavy||plated){
   const cover=pivot(core,s*104,38,147,-.035,s*.4,-s*.06);
   plate(cover,web,[-51,-30,-45,27,-26,48,42,36,53,7,47,-26,-29,-47],-8,13,2);
   plate(cover,bone,[-45,-26,-39,24,-24,39,37,27,45,3,40,-21,-25,-40],7,5,2);
   for(let i=0;i<2;i++)pad(cover,rim,-7,11-i*10,14,49,5,4,1,0,0,s*.15);
  }else{
   const chevron=pivot(core,s*100,30,154,0,s*.43,s*.18);
   pad(chevron,trim,0,8,-1,90,9,6,1,0,0,s*.12);
   pad(chevron,accent,0,-7,1,87,13,7,1,0,0,s*.12);
  }
 }
 const tag=pivot(core,0,62,171,-.055);
 plate(tag,web,[-34,52,34,52,47,13,26,-47,0,-64,-26,-47,-47,13],-9,10,2);
 plate(tag,rim,[-29,46,29,46,38,10,20,-42,0,-54,-20,-42,-38,10],2,4,1);
 plate(tag,rubber,[-25,43,25,43,30,7,12,-28,0,-37,-12,-28,-30,7],6,2,1);
 cylinder(tag,accent,0,13,10,23,24,6,8,half);
 cylinder(tag,rubber,0,13,14,16,18,4,8,half);
 for(const s of both)pad(tag,signal,s*5,13,17,7,21,4,.6,0,0,-s*.39);
 pad(tag,trim,0,-21,10,13,6,4,1);
 if(heavy){
  const badge=pivot(core,0,-42,168,.19);
  plate(badge,web,[-75,15,-30,24,0,14,30,24,75,15,71,-9,0,-27,-71,-9],-13,11,3);
  pad(badge,trim,0,-1,1,67,15,9,2);
  pad(badge,accent,0,-1,6,43,6,4,1);
 }
 if(light){
  const band=pivot(core,-77,-11,166,.1,-.29,-.21);
  pad(band,edge,0,0,0,69,18,5,1);pad(band,web,13,0,3,29,5,3,.5);
 }
 // Curved dorsal plate and a narrow coupling channel. The heavy fit uses
 // twin dampers, the light fit a compact spine protector.
 const pack=pivot(core,0,12,-148,0,PI);pack.scale.x=light?.8:1;
 plate(pack,rubber,[-135,-83,-145,-9,-111,134,-67,156,67,156,111,134,145,-9,135,-83,64,-110,-64,-110],-36,56,5);
 for(const s of both){
  const blade=pivot(pack,s*113,39,6,0,s*.51,s*.11);
  pad(blade,rim,0,12,-5,50,159,31,6);
  pad(blade,web,0,14,10,36,129,19,4);
  for(let a=0;a<3;a++)pad(blade,trim,0,45-a*34,21,29,14,8,2);
  const side=pivot(pack,s*70,16,20,0,s*.22,-s*.1);
  plate(side,bone,[-38,-76,-46,76,-27,109,18,108,42,88,45,-61,21,-97,-24,-97],-8,22,4);
  pad(side,trim,0,24,16,66,116,7,2);
  pad(side,accent,0,49,21,65,17,7,2);
  for(let k=0;k<3;k++)pad(side,web,0,-12-k*13,21,42,6,6,1);
  if(heavy||plated){
   const damper=pivot(pack,s*118,20,9,-.09,0,-s*.12);
   cylinder(damper,web,0,3,8,31,28,190,10);
   cylinder(damper,trim,0,13,8,29,31,136,10);
   cylinder(damper,accent,0,53,8,31,31,17,10);
   cylinder(damper,rim,0,106,8,20,28,21,10);
  }
 }
 pad(pack,web,0,1,26,56,238,39,6);
 for(let k=0;k<4;k++){
  const z=50-Math.abs(2-k)*4;
  pad(pack,k===0?accent:bone,0,86-k*51,z,47,38,18,5,-.19);
 }
 pad(pack,edge,0,-95,39,78,18,9,2);
}

function midriff(p,m){
 const {light,plated,shell:bone,fabric,web,trim,knit,rubber,rim,accent}=m;
 p.scale.x=light?.922:1;
 shell(p,knit,[
  [-126,152,-122,121],[-62,146,-121,122],[19,156,-138,129],[112,162,-144,132]
 ],14,.81);
 for(let r=0;r<3;r++){
  const y=-94+r*55,d=129+r*5;
  shell(p,r===0?web:plated?rim:fabric,[
   [y,142+r*5,-117,d,0,15,.55],[y+9,151+r*5,-127,d+11,0,13],
   [y+39,154+r*5,-128,d+17,0,12],[y+48,154+r*5,-122,d+9,0,14]
  ],14,.76);
  const bar=pivot(p,0,y+18,d+13,-.13);
  pad(bar,plated?web:trim,0,0,0,147,20,6,2);
  pad(bar,r===2?accent:rubber,0,0,5,58,8,4,1);
 }
 for(const s of both){
  const strut=pivot(p,s*129,-20,96,0,s*.79,-s*.1);
  pad(strut,web,0,0,0,42,174,21,4);
  for(let n=0;n<3;n++)pad(strut,n===2?trim:bone,0,47-n*55,14,32,38,10,3);
 }
}

function waist(p,m){
 const {light,heavy,shell:bone,fabric,trim,web,rubber,rim,accent}=m;
 shell(p,web,[
  [-56,135,-102,108,0,3,.55],[-6,158,-136,134,0,43],
  [52,166,-123,151,0,23],[118,148,-119,133]
 ],14,.75);
 shell(p,rubber,[
  [51,156,-123,147,0,31],[63,168,-125,157,0,23],
  [114,169,-131,153,0,19],[126,159,-127,149,0,16]
 ],14,.68);
 shell(p,trim,[[110,171,-133,156,0,20],[121,167,-131,154,0,19]],14,.68);
 const buckle=pivot(p,0,88,157,-.08);
 plate(buckle,rim,[-50,-21,-50,15,-35,30,35,30,50,15,50,-21,34,-35,-34,-35],-7,14,3);
 pad(buckle,bone,0,-2,8,85,48,9,3);
 pad(buckle,web,0,0,14,47,28,5,2);
 pad(buckle,accent,0,-1,18,31,8,4,1);
 for(const s of both){
  const pouch=pivot(p,s*128,83,113,-.1,s*.65,-s*.095);
  pad(pouch,web,0,0,-4,80,94,55,8);
  pad(pouch,fabric,0,0,9,69,84,38,5);
  pad(pouch,rubber,0,15,20,74,49,25,5);
  pad(pouch,trim,0,18,33,65,31,8,2);
  pad(pouch,web,0,0,38,16,42,8,2);
  pad(pouch,accent,0,-8,43,9,11,4,1);
  const latch=pivot(p,s*141,94,-63,.01,s*2.28,-s*.08);
  pad(latch,web,0,0,0,59,80,30,6);
  if(s===1&&!light){
   cylinder(latch,rubber,0,13,18,27,31,113,10);
   cylinder(latch,bone,0,37,18,28,29,61,10);
   cylinder(latch,accent,0,51,18,29,30,9,10);
   cylinder(latch,rim,0,74,18,15,26,17,10);
  }else{
   pad(latch,trim,0,5,15,49,48,14,3);
   for(let k=0;k<2;k++)pad(latch,web,0,14-15*k,23,34,7,6,1);
  }
 }
 if(heavy){
  for(const s of both){
   const flap=pivot(p,s*81,28,135,-.08,s*.36,-s*.24);
   plate(flap,rubber,[-33,28,28,22,34,-33,0,-59,-32,-41],-16,17,3);
   plate(flap,bone,[-27,22,21,18,26,-29,0,-46,-26,-38],2,8,2);
   pad(flap,web,0,1,11,34,8,5,1);
  }
 }
 const back=pivot(p,0,82,-133,0,PI);
 pad(back,web,0,0,-8,164,85,54,9);
 pad(back,bone,0,14,15,154,48,21,5);
 for(const s of both)pad(back,heavy?accent:rubber,s*43,2,28,18,53,8,2);
}


// Limb shells run down local -Y. Cuffs stop short of the joint centres.
function arm(upper,fore,s,m){
 const {light,heavy,plated,shell:bone,edge,trim,fabric,knit,web,rubber,rim,accent,signal}=m;
 shell(upper,fabric,[
  [-241,60,-58,62,0,-4,.55],[-213,68,-69,68],[-165,77,-76,79],
  [-124,77,-82,81],[-101,82,-81,79],[-34,88,-90,89],[9,89,-84,78]
 ],12);
 shell(upper,web,[[-213,70,-72,70],[-177,78,-78,78]],12);
 shell(upper,plated?trim:knit,[[-201,74,-75,74],[-191,76,-76,77]],12);
 shell(upper,rubber,[
  [-103,79,-82,82,0,-5],[-83,89,-88,89],[7,84,-84,86],
  [41,74,-79,68],[67,31,-26,33]
 ],12);
 const crown=pivot(upper,s*7,6,0,-.06,0,-s*.1);
 crown.scale.setScalar(light?.99:heavy?1.02:1);
 shell(crown,bone,[
  [-76,91,-91,95,0,-4,.69],[-60,102,-102,102,0,-8],
  [6,99,-99,100,0,5],[53,84,-85,85],[77,51,-49,49],[83,23,-22,18]
 ],14,heavy?.7:.84);
 shell(crown,trim,[[-72,101,-103,105,0,-8],[-58,106,-106,107,0,-7]],14,.77);
 if(heavy){
  shell(crown,web,[
   [-91,95,-101,99,0,-3],[-74,103,-105,106],[11,108,-105,109],[61,90,-92,92],[85,53,-59,58]
  ],14,.71,-1.91,1.91);
  shell(crown,bone,[
   [-73,104,-104,109,0,11],[-35,110,-113,113,0,11],[23,109,-108,110],[63,93,-93,94],[84,64,-64,63]
  ],14,.71,-1.87,1.87);
  shell(crown,trim,[[-70,106,-108,111,0,11],[-56,110,-113,115,0,11]],14,.7,-1.85,1.85);
 }else if(light){
  shell(crown,web,[[-10,104,-103,104,0,-19],[25,104,-105,106,0,-22]],14,.8,-1.75,1.75);
  shell(crown,accent,[[5,106,-104,106,0,-19],[13,106,-107,109,0,-22]],14,.8,-1.74,1.74);
 }
 const insignia=pivot(crown,s*(heavy?86:78),-3,heavy?76:68,-.2,s*.9,s*.11);
 plate(insignia,web,[-40,-35,-42,14,-29,38,25,38,42,18,39,-35],-10,15,2.5);
 plate(insignia,accent,[-34,-22,-31,12,-19,31,19,31,33,12,34,-22],6,4,1);
 for(const t of both)pad(insignia,edge,t*9,4,12,10,28,3,.6,0,0,-t*.5);
 pad(insignia,trim,0,-28,8,49,6,5,1);
 if(plated||heavy){
  const flange=pivot(crown,s*(heavy?109:99),-16,-8,0,s*half,.18);
  plate(flange,web,[-44,-64,-55,2,-31,49,37,45,52,-34,38,-71],-7,14,2);
  plate(flange,bone,[-37,-51,-46,0,-29,41,31,36,41,-29,33,-56],7,9,2);
  for(let n=0;n<2;n++)pad(flange,rim,0,-21+n*15,17,52,7,5,1);
 }
 // Protective elbow cup and compression seam.
 const elbow=pivot(upper,0,-251,-6,.15);
 shell(elbow,web,[[-56,39,-31,37],[-32,63,-68,62],[0,73,-76,67],[44,61,-65,65]],10);
 const disc=pivot(elbow,s*62,-2,-7,0,s*half);
 cylinder(disc,rubber,0,0,0,46,46,13,10,half);
 cylinder(disc,trim,0,0,9,34,40,10,10,half);
 cylinder(disc,web,0,0,15,17,22,6,8,half);
 shell(fore,knit,[
  [-274,45,-49,45],[-217,52,-50,51],[-145,64,-61,64],
  [-89,68,-68,69],[-55,71,-67,69],[-10,59,-60,60]
 ],12);
 shell(fore,web,[
  [-252,48,-49,53],[-228,55,-56,59],[-87,72,-71,71],[-57,71,-69,72]
 ],12,.78);
 shell(fore,bone,[
  [-235,48,-52,60,0,43,.51],[-226,53,-55,66,0,37],
  [-110,71,-71,81,0,23],[-73,72,-70,79,0,13],[-65,66,-64,72]
 ],12,.78,-2.14,2.14);
 shell(fore,trim,[[-117,72,-72,81,0,23],[-92,74,-73,83,0,16]],12,.77,-2.07,2.07);
 shell(fore,accent,[[-98,75,-74,84,0,18],[-89,75,-74,84,0,17]],12,.77,-2.12,2.12);
 shell(fore,rubber,[[-284,48,-54,52],[-273,51,-54,55],[-244,51,-55,54]],10);
 if(s===1){
  const deck=pivot(fore,0,-169,73,.104);
  pad(deck,web,0,0,0,61,98,14,4);
  pad(deck,rubber,0,-2,8,49,82,7,2);
  for(let k=0;k<3;k++)block(deck,k===2?rim:signal,0,22-k*13,12,32,6,3);
  cylinder(deck,rim,0,-24,12,10,11,4,8,half);
 }else{
  const vent=pivot(fore,0,-157,77,.13);
  for(let k=0;k<3;k++)pad(vent,k===2?trim:rim,0,16-k*16,-1,49-k*3,9,6,1,0,0,-.18);
 }
}


function leg(thigh,shin,knee,foot,s,m){
 const {heavy,plated,light,shell:bone,trim,fabric,knit,web,rubber,rim,accent}=m;
 // Tailored trouser legs. The inner surface tapers through the stance.
 shell(thigh,fabric,[
  [-404,68,-69,72,0,10,.52],[-377,73,-78,78,0,12],
  [-351,81,-80,81,0,14],[-325,79,-83,86],[-301,84,-86,92],
  [-252,88,-91,97],[-143,99,-103,110],[-63,106,-106,123],
  [-36,106,-105,122,0,-5],[-11,98,-99,116,0,-6,.81],[8,83,-89,98,0,-12,.7]
 ],12,.91);
 shell(thigh,web,[[-338,83,-87,88,0,7],[-307,87,-92,96,0,5]],12);
 shell(thigh,knit,[[-330,84,-88,91,0,6],[-316,87,-93,96,0,6]],12);
 shell(thigh,rubber,[[-155,102,-107,111],[-119,106,-108,119]],12);
 shell(thigh,trim,[[-144,104,-108,116],[-134,105,-109,119]],12);
 shell(thigh,bone,[
  [-288,77,-89,99,0,63,.6],[-271,89,-89,104,0,46],
  [-198,95,-98,112,0,17],[-161,94,-104,116,0,3]
 ],10,.85,-1.16,1.16);
 if(heavy||plated){
  shell(thigh,web,[[-298,91,-86,102,0,17],[-246,96,-93,111,0,11],[-158,108,-102,121,0,8]],12,.76,-1.42,1.42);
  shell(thigh,bone,[[-288,92,-88,109,0,31],[-256,99,-90,118,0,21],[-175,107,-98,128,0,6]],12,.76,-1.38,1.38);
 }
 const dash=pivot(thigh,-s*7,-212,heavy||plated?124:110,.11,-s*.076,-s*.21);
 pad(dash,accent,0,8,0,54,14,7,2);
 pad(dash,trim,0,-11,0,40,7,6,1);
 if(heavy||plated)pad(dash,web,0,-26,0,37,7,6,1);
 const outer=pivot(thigh,s*69,-192,60,0,s*.944,s*.07);
 outer.scale.set(.85,.99,.675);
 if(s===-1&&!heavy){
  // Flat trainer holster with offset retention clasp.
  plate(outer,web,[-53,99,-54,58,-40,-76,-23,-114,25,-111,43,-63,50,90],-10,28,4);
  pad(outer,rubber,-9,40,17,77,123,29,5,-.041);
  pad(outer,trim,0,63,30,79,16,12,3);
  plate(outer,bone,[-41,22,-30,-63,-18,-89,23,-88,39,-52,38,17],20,12,3);
  pad(outer,web,0,-20,34,23,65,9,3);
  pad(outer,accent,0,-11,41,12,21,7,1.5);
 }else{
  const bag=pivot(outer,0,-4,0,.04,0,s*.11);
  pad(bag,web,0,0,8,130,170,36,8);
  pad(bag,plated?trim:knit,0,-9,24,120,146,31,8);
  plate(bag,bone,[-54,65,-55,21,-30,0,30,0,55,21,54,65],35,14,4);
  pad(bag,rubber,0,0,47,24,48,12,2);
  pad(bag,accent,0,-2,55,17,12,8,2);
  for(const side of both)pad(bag,web,side*38,-22,42,12,82,8,2);
 }
 // The knee shell follows the sagittal bisector, separately from the shin.
 shell(knee,web,[
  [-76,58,-60,67],[-51,74,-70,74],[0,76,-76,79],[48,74,-72,76],[76,65,-66,71]
 ],12,.87);
 const guard=pivot(knee,s*2,0,0,0,s*.11);
 shell(guard,rubber,[
  [-91,48,-44,76,0,29],[-54,69,-58,92,0,26],
  [4,82,-73,102,0,4],[61,72,-64,86,0,-9],[88,58,-49,64,0,-28]
 ],12,.75,-1.82,1.82);
 shell(guard,bone,[
  [-71,48,-34,84,0,29,.6],[-51,65,-49,98,0,24],
  [5,82,-68,112,0,5],[55,71,-54,101,0,-5],[70,63,-43,91,0,-13]
 ],12,.72,-1.58,1.58);
 plate(guard,plated?web:trim,[-37,30,-40,-13,0,-42,40,-13,37,30],96,13,2);
 pad(guard,plated?trim:web,0,10,110,59,14,7,2);
 pad(guard,accent,0,10,115,37,7,5,1);
 cylinder(guard,rim,s*73,1,0,35,37,12,10,0,0,half);
 cylinder(guard,trim,s*80,1,0,23,21,8,8,0,0,half);
 // Toward the ankle the boot and its lateral flexion blade overlap the shin.
 shell(shin,fabric,[
  [-403,53,-57,62],[-338,56,-61,58],[-239,69,-78,65],
  [-174,77,-91,61],[-112,78,-88,66],[-51,70,-71,69],[-5,55,-54,57]
 ],12,.91);
 shell(shin,web,[
  [-372,58,-64,66],[-289,66,-75,71],[-167,81,-93,72],[-115,83,-91,75]
 ],12,.78);
 shell(shin,trim,[[-171,84,-96,76],[-141,85,-96,77]],12,.78);
 shell(shin,bone,[
  [-342,51,-48,72,0,23,.67],[-320,59,-54,78,0,24],
  [-158,75,-75,85,0,38],[-111,73,-65,88,0,26],[-97,59,-42,79,0,17]
 ],12,.75,-1.5,1.5);
 if(heavy){
  for(const a of both){
   const strap=pivot(shin,a*65,-237,32,0,a*1.09,-a*.121);
   plate(strap,trim,[-19,-63,-25,33,-21,90,23,93,29,-67,9,-83],-9,11,3);
   pad(strap,web,0,10,6,20,106,7,2);
   pad(strap,accent,0,46,10,13,23,5,1);
  }
 }
 const blade=pivot(shin,0,-217,85,.049,0,s*.048);
 plate(blade,trim,[-38,63,-24,-68,0,-95,24,-68,38,63,27,82,-27,82],-11,11,2);
 pad(blade,web,0,16,1,20,108,8,2);
 if(light){
  for(const v of both)pad(blade,accent,v*26,24,2,6,68,6,1,0,0,-v*.084);
 }
 pad(blade,accent,0,51,6,12,31,5,1);
 for(let r=0;r<2;r++)pad(blade,rim,0,-54-13*r,3,42-8*r,6,5,1);
 const ankle=pivot(shin,s*65,-329,-6,0,s*half,s*.15);
 pad(ankle,web,0,0,0,76,133,14,4);
 pad(ankle,trim,0,0,7,35,110,9,3);
 for(let k=0;k<2;k++){
  const y=-375+k*55;
  shell(shin,k?web:rubber,[[y,64,-76,71],[y+27,68,-79,77]],10,.77);
  pad(ankle,k?accent:bone,13,-34+52*k,14,58,21,10,3);
 }
 boot(foot,s,m);
}

function boot(p,s,m){
 const {shell:bone,trim,knit,web,rubber,rim,accent}=m;
 // The sole is 95 mm below the ankle. The rounded toe ends at the same
 // distance as the toe capsule, even when the boot is tipped during a stride.
 bevel(p,rubber,[
  [-88,-62,51,14],[-72,-70,65,22],[-7,-69,67,23],
  [32,-58,59,14],[88,-63,68,26],[156,-61,74,30],
  [196,-52,64,24],[210,-45,43,13]
 ],.47);
 for(const z of [-51,-19,95,128,160])block(p,web,0,-90,z,119,10,17);
 bevel(p,web,[
  [-79,-12,51,39],[-57,-9,63,46],[-6,1,67,54],
  [55,-1,61,50],[102,-18,64,30],[170,-23,71,28],[197,-25,53,18]
 ],.61);
 bevel(p,trim,[
  [80,-51,66,7],[149,-50,76,9],[195,-44,69,10],[210,-38,47,5]
 ]);
 bevel(p,bone,[
  [112,-30,62,16],[129,-16,71,28],[174,-20,74,25],[198,-23,62,18],[204,-26,51,12]
 ],.55);
 shell(p,knit,[[-20,57,-70,80],[21,67,-76,70],[67,60,-57,55],[89,57,-52,52]],10);
 shell(p,rubber,[[46,67,-72,69],[79,67,-66,62]],10,.77);
 const hinge=pivot(p,s*65,0,-5,0,s*half);
 cylinder(hinge,web,0,0,0,43,47,16,10,half);
 cylinder(hinge,bone,0,0,11,30,36,7,10,half);
 cylinder(hinge,rim,0,0,16,15,18,9,8,half);
 pad(hinge,accent,0,0,21,17,7,5,1);
 pad(p,trim,0,-4,-68,112,67,22,8,.08);
 const instep=pivot(p,0,14,86,-.88);
 pad(instep,web,0,0,-3,87,90,28,5);
 for(let k=0;k<3;k++)pad(instep,k===1?accent:trim,0,-23+23*k,10,98,13,9,2,0,0,(k%2?1:-1)*s*.08);
}


// A dedicated instrumented carbine for the target. The two palms share the
// receiver basis but use their own wrist centres, even in the menu stance.
function carbine(receiver,support,m){
 const {accent,signal}=m;
 const steel=0x53616b,alloy=0x8899a4,carbon=0x18222b,ink=0x0b1218;
 const p=pivot(receiver,0,0,0);
 // Shock pad and split tubular stock.
 bevel(p,carbon,[[-296,62,16,52],[-287,58,21,64],[-270,60,21,60],[-246,74,19,37]]);
 bevel(p,steel,[[-274,86,17,29],[-248,101,19,20],[-177,101,19,19],[-166,96,15,13]]);
 for(const s of both){
  link(p,alloy,[s*12,44,-263],[s*12,76,-78],6);
  link(p,carbon,[s*12,48,-246],[s*12,102,-199],6);
 }
 cylinder(p,steel,0,97,-126,12,14,116,10,half);
 cylinder(p,carbon,0,98,-83,20,17,30,10,half);
 // Canted grip, open trigger guard and curved removable feed cassette.
 const handle=pivot(p,0,0,0,.22);
 pad(handle,carbon,0,-2,0,34,129,44,6);
 pad(handle,steel,0,-66,0,37,11,47,3);
 pad(p,steel,0,1,46,16,10,61,2);
 pad(p,steel,0,18,74,14,39,12,2,-.18);
 pad(p,carbon,0,20,43,11,26,8,2,-.21);
 const feed=pivot(p,0,40,104,-.16);
 shell(feed,carbon,[
  [-171,16,-35,49],[-159,19,-37,50],[-98,18,-45,33],[-23,20,-45,34],[24,21,-43,36]
 ],10,.45);
 for(const s of both){
  pad(feed,steel,s*17,-86,-5,6,137,43,2,-.08);
  pad(feed,carbon,s*21,-87,-6,4,106,9,1,-.08);
  pad(feed,accent,s*22,-111,-4,4,16,36,1,-.08);
 }
 pad(feed,alloy,0,-160,8,42,16,88,3);
 // Flared magazine well, port cover and ribbed handguard.
 bevel(p,carbon,[[-76,82,17,24],[-50,80,25,40],[70,75,25,44],[124,74,24,44],[158,81,22,32]]);
 bevel(p,steel,[[-67,96,25,22],[-40,103,27,23],[88,103,27,23],[137,95,25,24],[164,97,20,16]]);
 bevel(p,steel,[[69,49,21,14],[79,45,28,21],[141,45,27,21],[152,49,23,13]]);
 bevel(p,carbon,[[135,89,21,22],[151,88,31,32],[299,87,30,31],[320,87,22,19]]);
 bevel(p,alloy,[[156,100,30,20],[162,102,32,18],[283,102,31,18],[305,99,29,14]]);
 for(const s of both){
  pad(p,carbon,s*27,100,36,8,30,118,2);
  pad(p,alloy,s*31,103,29,6,15,91,2);
  pad(p,ink,s*35,104,44,4,8,51,1);
  pad(p,accent,s*31,89,-38,7,31,17,1);
  pad(p,alloy,s*27,65,0,5,8,57,1);
  pad(p,steel,s*27,58,0,4,6,53,1);
  for(let i=0;i<5;i++)block(p,carbon,s*32,104,176+i*24,6,12,14,-.18);
  cylinder(p,alloy,s*27,63,109,6,6,7,8,0,0,half);
 }
 pad(p,carbon,0,126,91,34,12,298,2);
 for(let k=0;k<9;k++)block(p,steel,0,133,88+k*16,37,7,9);
 // Raised aperture sight with a sealed, recessed blue objective.
 const optic=pivot(p,0,159,18);
 pad(optic,ink,0,-19,0,53,23,100,4);
 cylinder(optic,carbon,0,9,0,31,31,92,10,half);
 cylinder(optic,steel,0,9,37,35,34,29,10,half);
 cylinder(optic,carbon,0,9,53,30,30,6,14,half);
 const lens=cylinder(optic,0x28768a,0,9,56,24,24,3,14,half);
 lens.userData.polish=1;
 cylinder(optic,ink,0,9,-43,34,33,19,10,half);
 cylinder(optic,alloy,34,9,0,13,12,18,10,0,0,half);
 pad(optic,signal,0,14,59,9,3,2,.4);
 // Shrouded barrel and stepped crown.
 for(const [z,r,len,tint] of [[345,14,106,steel],[318,20,25,carbon],[371,17,16,carbon],[394,22,28,alloy],[415,24,36,carbon],[434,21,6,steel],[439,15,4,ink]]){
  cylinder(p,tint,0,87,z,r,r,len,12,half);
 }
 cylinder(p,accent,0,87,374,18,18,7,10,half);
 for(const s of both)for(let i=0;i<2;i++)block(p,ink,s*24,87,407+i*12,4,15,7);
 // Short perpendicular front grip; the mount can slide along the rail.
 const rest=pivot(support,0,0,0,-.12);
 pad(rest,carbon,0,3,0,31,118,37,5);
 pad(rest,steel,0,58,2,41,15,54,4);
 pad(rest,alloy,0,-54,0,34,9,38,2);
 glove(receiver,-1,m);
 glove(support,1,m);
}

function glove(p,s,m){
 const {shell:bone,trim,web,rubber,accent}=m;
 const glove=pivot(p,s*14,-3,-2,s===1?-.08:.18);
 shell(glove,web,[
  [-48,31,-27,17,s*4],[-28,42,-43,26,s*3],
  [22,41,-38,26,s*5],[43,31,-32,15,s*5]
 ],10,.76);
 const back=pivot(glove,s*41,0,-5,0,s*half,s*.1);
 pad(back,rubber,0,0,0,68,79,16,6);
 plate(back,bone,[-24,33,12,34,30,20,30,-24,6,-33,-26,-20],5,6,2);
 pad(back,trim,0,8,13,38,10,5,2);
 pad(back,accent,0,-9,13,21,6,4,1);
 for(let k=0;k<4;k++){
  const y=29-k*18,pointing=s===-1&&k===0,z=pointing?46:25-k*1.2;
  const knuckle=pivot(glove,s*23,y,z-8,0,s*.53,0);
  pad(knuckle,trim,0,0,0,22,15,24,4);
  link(glove,rubber,[s*31,y,2],[s*19,y,z],9);
  link(glove,web,[s*20,y,z],[-s*(pointing?18:26),y-1,z+3],9);
  if(!pointing)link(glove,rubber,[-s*25,y,z+3],[-s*32,y-2,z-9],8,6);
 }
 link(glove,rubber,[-s*11,13,-31],[-s*36,21,-8],15,7,12);
 link(glove,web,[-s*34,20,-9],[-s*34,33,17],12,7,9);
}


// One rigid palette per target, split by surface response, not by part.
// Each article is built once, transformed into its own joint's coordinates
// then shared across all actors with that build and outfit. No CPU vertices
// are regenerated while strafing, bending, playing in slow motion or paused.
function flatten(parts){
 let capacity=0,indexCount=0;
 for(const {mesh} of parts){
  const g=mesh.geometry;
  capacity+=g.attributes.position.count;
  indexCount+=g.index?.count||g.attributes.position.count;
 }
 const vertices=new Float32Array(capacity*3),normals=new Int16Array(capacity*3);
 const color=new Uint8Array(capacity*3),uv=new Float32Array(capacity*2);
 const ids=new Uint8Array(capacity*4),weights=new Uint8Array(capacity*4);
 const index=capacity>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
 const normalMatrix=new T.Matrix3(),point=new T.Vector3(),normal=new T.Vector3();
 let count=0,j=0;
 for(const {mesh,bone} of parts){
  const {position:p,normal:n,shade}=mesh.geometry.attributes;
  const indices=mesh.geometry.index,tint=mesh.material.color,mat=mesh.matrixWorld;
  normalMatrix.getNormalMatrix(mat);
  const start=count;
  for(let i=0;i<p.count;i++){
   point.fromBufferAttribute(p,i).applyMatrix4(mat).multiplyScalar(.001);
   point.toArray(vertices,3*count);
   normal.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix).multiplyScalar(32767).toArray(normals,3*count);
   const light=shade?shade.getX(i):1;
   color[3*count]=Math.min(255,Math.round(tint.r*255*light));
   color[3*count+1]=Math.min(255,Math.round(tint.g*255*light));
   color[3*count+2]=Math.min(255,Math.round(tint.b*255*light));
   uv[count*2]=(point.x+point.z*.68)*2.8;
   uv[count*2+1]=(point.y-point.z*.36)*2.8;
   ids[count*4]=bone;weights[count*4]=255;count++;
  }
  const size=indices?.count||p.count;
  for(let k=0;k<size;k++)index[j++]=start+(indices?indices.getX(k):k);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(vertices,3));
 g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
 g.setAttribute('color',new T.BufferAttribute(color,3,true));
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true));
 g.setIndex(new T.BufferAttribute(index,1));
 return g;
}
// Open-frame training machine. Segmented yokes rotate with the same joints as
// the suits. No visual actuator, shell or weapon changes the scoring volumes.
function rangeMachine(node,m){
 const {light,heavy,rubber:black,shell:red,trim:copper,knit:dark,edge:white,signal:lit}=m;
 const steel=0x748496,silver=0xc4cace,ink=0x111823,hot=0xff8541;
 const ring=(p,c,x,y,z,r,h,side=false,n=16)=>cylinder(p,c,x,y,z,r,r,h,n,side?0:half,0,side?half:0);
 const pivotRing=(p,x,y,z,r,s=1)=>{
  for(const [f,w,c,h] of [[0,1,ink,.99],[.54,.93,steel,.2],[.69,.72,black,.14],[.8,.55,copper,.1],[.87,.41,dark,.08],[.93,.2,lit,.045]]){
   ring(p,c,x+s*f*r,y,z,w*r,h*r,true,12);
  }
 };
 const bull=(p,x,y,z,r,s=1)=>{
  for(const [f,w,c,h] of [[0,1,ink,.37],[.17,.92,copper,.16],[.25,.8,red,.105],[.32,.61,white,.08],[.38,.45,red,.08],[.425,.235,lit,.06]]){
   ring(p,c,x,y,z+s*r*f,r*w,h*r,false,22);
  }
 };
 const head=node[6],neck=node[5],chest=node[4],lumbar=node[3],pelvis=node[1];
 // Chin cradle, crowned shield, recessed sight block and twin temple spindles.
 shell(head,dark,[[0,41,-79,47],[25,68,-99,73],[87,88,-124,81],[150,79,-104,61],[175,57,-89,38],[185,35,-63,20]],16,.69);
 shell(head,red,[[103,90,-126,78],[138,88,-115,66],[171,71,-93,47],[185,48,-74,29],[190,29,-56,13]],14,.8);
 shell(head,copper,[[100,91,-129,82],[109,91,-128,79]],16,.68);
 const visor=shell(head,0x152337,[[42,54,-63,85],[53,81,-91,100],[91,96,-94,105],[102,92,-83,90]],24,.68,-1.51,1.51);
 visor.userData.polish=true;
 shell(head,lit,[[75,90,-90,103],[82,93,-88,105]],16,.73,-1.28,1.28);
 plate(head,ink,[-25,91,25,91,30,74,12,54,-12,54,-30,74],100,5,2);
 ring(head,steel,0,76,106,15,5);ring(head,lit,0,76,110,10,4);
 for(const s of both){
  pivotRing(head,78*s,77,-27,34,s);
  plate(head,red,[s*11,3,s*47,9,s*78,49,s*90,83,s*71,52,s*42,33,s*25,35],61,18,2);
  link(head,white,[s*39,173,36],[s*61,115,73],4.8);
  for(let i=0;i<3;i++)pad(head,black,s*(31+i*7),127+i*8,69-i*4,9,4,4,0,0,0,.38*s);
  link(neck,copper,[s*65,-42,4],[s*43,89,27],10.5);
  link(neck,silver,[s*38,-62,-33],[s*45,73,-40],8.5);
 }
 for(let i=0;i<7;i++)cylinder(neck,i%2===0?dark:steel,0,-37+20*i,0,61-i,58-i,20,12);
 // Angled thorax with a front scoring badge, louvred pack and exposed spine.
 const w=light?.9:heavy?1.09:1;
 const body=pivot(chest,0,0,0);
 body.scale.x=w;
 shell(body,black,[[-98,95,-88,100],[-26,148,-125,129],[83,174,-127,141],[141,159,-103,102],[180,85,-81,67]],14,.76);
 shell(body,red,[[-43,125,-123,133],[2,159,-134,142],[91,187,-138,148],[149,152,-101,106],[168,105,-86,76]],12,.67);
 plate(body,black,[-91,106,-62,132,62,132,91,106,62,-24,0,-64,-62,-24],108,30,4);
 bull(body,0,49,152,77);
 pad(body,dark,0,41,-141,192,196,67,18);
 pad(body,copper,0,45,-177,160,166,19,10);
 pad(body,red,0,45,-187,151,157,18,7);
 bull(body,0,61,-198,53,-1);
 for(let i=0;i<4;i++)pad(body,ink,0,-20+i*8,-199,104,5,5,0);
 for(const s of both){
  const shoulder=pivot(body,s*123,60,94,0,.46*s);
  plate(shoulder,white,[-36,2,-30,57,18,77,48,63,31,-37,-14,-82,-33,-67],0,16,4);
  for(let k=0;k<3;k++)pad(shoulder,dark,-5+k*5,8+k*17,20,53,8,5,1,0,0,.25*s);
  link(chest,steel,[s*88,142,0],[s*211,158,s*43],49,10,35);
  link(body,copper,[s*132,-39,-84],[s*151,78,-97],10);
  pad(body,lit,s*103,55,-148,13,104,8,0);
 }
 cylinder(lumbar,ink,0,-88,0,76,61,247,12);
 for(let k=0;k<5;k++){
  const y=-168+k*43,r=83+k*4;
  shell(lumbar,k%2?steel:dark,[[y-9,r-3,-r+6,r],[y,r,-r,r+3],[y+15,r,-r,r+2],[y+20,r-4,-r+5,r-2]],12);
  if(k%2===0)pad(lumbar,lit,0,y+5,r+3,52,6,6,0);
 }
 for(const s of both){
  link(lumbar,copper,[s*113,-164,-44],[s*124,-10,-55],13);
  link(lumbar,silver,[s*111,-132,38],[s*139,9,81],10);
 }
 shell(pelvis,black,[[-94,57,-68,79],[-21,135,-91,101],[59,149,-103,111],[96,117,-87,94]],12);
 shell(pelvis,red,[[-22,147,-103,105],[33,167,-119,112],[72,131,-111,104]],12,.73);
 pad(pelvis,dark,0,29,111,128,73,18,8);pad(pelvis,copper,0,27,124,91,39,10,4);
 pad(pelvis,lit,0,27,130,54,12,6,1);

 // Exposed telescopic links sit inside the four independently moving guards.
 for(const s of both){
  const a=s>0?8:12,t=s>0?15:18,knee=node[s>0?21:22],foot=node[t+2];
  for(const [index,L,r,S] of [[a,260,69,1],[a+1,290,55,0],[t,451,84,1],[t+1,451,66,0]]){
   const U=node[index],leg=L===451;
   pivotRing(U,0,0,0,r,s);
   const h=(S?.45:.49)*L;
   link(U,ink,[0,-r*.53,0],[0,-L,0],r*.515,10,r*.38);
   for(const d of both){
    const x=d*r*.48;
    link(U,steel,[x,-r*.53,-13],[x,-L*.8,-15],r*.23,10);
    link(U,silver,[x,-h,-13],[x,-L+21,-10],r*.15,10);
    link(U,copper,[x,-r*.66,21],[x,-h-29,9],r*.145,8);
   }
   const guard=pivot(U,0,-h+23,leg?9:0,0,.22*s);
   const len=L*(S?.238:.297);
   shell(guard,dark,[[-len,r*.53,-r*.65,r*.64],[-len*.56,r*.79,-r*.71,r*.78],[len*.52,r*.89,-r*.8,r*.82],[len*.89,r*.76,-r*.62,r*.71]],10,.85);
   shell(guard,S?red:white,[[-len*.87,r*.63,-r*.75,r*.79],[-len*.58,r*.85,-r*.78,r*.99],[len*.5,r*.98,-r*.89,r*1.03],[len,r*.75,-r*.7,r*.76]],12,.68,-1.72,1.72);
   pad(guard,black,0,0,r*1.024,r*.85,len*1.24,12,5);
   pad(guard,S?white:red,0,0,r*1.136,r*.54,len,8,2);
   for(let k=0;k<3;k++)pad(guard,black,0,-len*.32+k*12,r*1.193,r*.55,6,4,0);
   link(U,steel,[0,-L+38,0],[0,-L+6,0],r*.69,10,r*.64);
  }
  shell(node[a],red,[[-66,74,-72,72],[-17,89,-94,88],[37,91,-92,86],[71,69,-71,68],[85,34,-36,39]],12,.85);
  const shoulder=pivot(node[a],s*84,17,0,0,s*half);
  bull(shoulder,0,0,1,44);
  shell(knee,dark,[[-61,37,-48,43],[-24,61,-59,63],[39,59,-52,61],[61,40,-40,53]],12);
  bull(knee,0,3,72,51);
  pivotRing(knee,32*s,0,0,37,s);
  boot(foot,s,m);
 }
}


const jointCount=23;
function equipment(id,armor){
 const key=id+3*armor;
 if(equipmentCache[key])return equipmentCache[key];
 const mounts=Array.from({length:jointCount},()=>new T.Group());
 const m=finishes(id,armor);
 if(armor===3){
  Object.assign(m,{shell:0xc84931,edge:0xebe3ce,knit:0x27333f,web:0x435161,trim:0xd38b59,
   fabric:0x506172,rubber:0x17212c,accent:0xff7846,signal:0xffcb76});
  rangeMachine(mounts,m);
 }else{
 helmet(mounts[6],m);neck(mounts[5],m);torso(mounts[4],m);midriff(mounts[3],m);waist(mounts[1],m);
 for(const s of both){
  const a=s>0?8:12,t=s>0?15:18;
  arm(mounts[a],mounts[a+1],s,m);
  leg(mounts[t],mounts[t+1],mounts[s>0?21:22],mounts[t+2],s,m);
 }
 }
 carbine(mounts[14],mounts[10],m);
 const parts=[[],[],[]];
 mounts.forEach((mount,bone)=>{
  mount.updateMatrixWorld(true);
  mount.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const layer=mesh.userData.polish?1:mesh.material.color.getHex()===m.signal?2:0;
   parts[layer].push({mesh,bone});
  });
 });
 return equipmentCache[key]=parts.map(flatten);
}

// A soft projected silhouette on the lane. Only the joints are uploaded,
// so the scene never needs a second render of the skinned model.
function castShade(scene){
 const links=[[21,22,.124],[5,1,.178],[8,9,.081],[9,10,.064],[12,13,.079],[13,14,.066],
  [15,16,.103],[16,17,.071],[18,19,.103],[19,20,.071],[17,24,.067],[20,25,.067],[10,14,.068]];
 const pieces=links.map(()=>new T.Vector4()),radii=new Float32Array(links.length);
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{pieces:{value:pieces},radii:{value:radii},opacity:{value:.47},air:{value:0}},
  vertexShader:`varying vec2 ground;
   void main(){
    ground=vec2(position.x-.74,-position.y-.43);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 ground;
   uniform vec4 pieces[13];
   uniform float radii[13],opacity,air;
   void main(){
    float gap=9.;
    for(int i=0;i<13;++i){
     vec2 a=ground-pieces[i].xy;
     vec2 b=pieces[i].zw-pieces[i].xy;
     float u=clamp(dot(a,b)/max(dot(b,b),.0001),0.,1.);
     gap=min(gap,length(a-b*u)-radii[i]);
    }
    float softness=.021+.039*clamp(-ground.x,0.,2.)+air*.03;
    float coverage=1.-smoothstep(-softness,softness,gap);
    gl_FragColor=vec4(.017,.028,.046,coverage*opacity);
    #include <colorspace_fragment>
   }`});
 const mesh=new T.Mesh(new T.PlaneGeometry(3.28,2.81),material);
 mesh.rotation.x=-Math.PI*.5;mesh.visible=false;scene.add(mesh);
 const points=new Float32Array(52);
 function pose(t,yaw,camera,j){
  const x=t.x-.75*t.y,z=t.z-.45*t.y;
  const depth=Math.hypot(x-camera.x,z-camera.z);
  mesh.visible=depth<53&&t.y<2.5;
  if(!mesh.visible)return;
  mesh.position.set(x-.74,.016,z-.43);
  material.uniforms.opacity.value=(1-clamp((depth-24)/29,0,1))*.48/(1+.32*t.y);
  material.uniforms.air.value=t.y;
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  for(let n=0;n<26;n++){
   const i=3*n,a=j[i],b=j[i+1],c=j[i+2];
   points[n*2]=a*cs+c*sn-b*.75;points[n*2+1]=-a*sn+c*cs-b*.45;
  }
  for(let n=0;n<links.length;n++){
   const [a,b,r]=links[n];
   pieces[n].set(points[a*2],points[a*2+1],points[b*2],points[b*2+1]);radii[n]=r*t.thick;
  }
 }
 return {mesh,pose};
}


// Build a stable anatomical frame. Keeping a fixed lateral reference for the
// legs prevents guard roll as the shin swings through a deep crouch.
function limb(q,start,end,sx,sy,frontFacing){
 axisY.subVectors(start,end);
 const len=Math.max(.001,axisY.length());
 axisY.multiplyScalar(1/len);
 if(frontFacing){
  axisX.crossVectors(axisY,front).normalize();
  axisZ.crossVectors(axisX,axisY).normalize();
 }else{
  axisZ.crossVectors(right,axisY).normalize();
  axisX.crossVectors(axisY,axisZ).normalize();
 }
 q.position.copy(start);
 q.quaternion.setFromRotationMatrix(basis.makeBasis(axisX,axisY,axisZ));
 q.scale.set(sx,len/sy,sx);
}
function outfitMesh(root,geometry,material){
 const mesh=new T.SkinnedMesh(geometry,material);
 root.add(mesh);mesh.frustumCulled=false;
 return mesh;
}

export function createSuit(scene,id,armor=0){
 const root=group(scene),rig=Array.from({length:21},()=>new T.Vector3());
 const coat=finishMaterial('suit'),visor=finishMaterial('alloy');
 coat.normalScale.setScalar(.18);coat.specular.setHex(0x39404e);coat.shininess=36;
 visor.specular.setHex(0x99ccd9);visor.normalScale.setScalar(.026);visor.shininess=96;
 const signal=new T.MeshBasicMaterial({vertexColors:true});
 const gear=Array.from({length:jointCount},()=>new T.Bone());
 root.add(...gear);root.updateMatrixWorld(true);
 const palette=new T.Skeleton(gear);
 const surfaces=[coat,visor,signal];
 equipment(id,armor).forEach((g,i)=>outfitMesh(root,g,surfaces[i]).bind(palette));
 const lobby=new Float32Array(26*3);
 const smudge=shadow(scene),feet=[shadow(scene,.93),shadow(scene,.93)],cast=castShade(scene);
 let flash=0;
 function show(v){root.visible=smudge.visible=feet[0].visible=feet[1].visible=cast.mesh.visible=v}
 show(false);
 function pose(t,time,camera,menu){
  show(true);
  const w=t.wide,h=t.size,z=t.thick;
  const walk=menu?0:Math.min(1,Math.abs(t.vx||0)*.22);
  const stride=Math.sin(t.phase||0)*walk,load=Math.cos(t.phase||0)*walk;
  const idle=menu?Math.sin(time*1.65):0;
  let j=t.skeleton;
  if(menu){
   // Preview only. Never write the idle animation into a collision skeleton.
   lobby.set(j);j=lobby;
   const y=j[13],breathe=.006*idle;
   j.set([.216*w,y-.080*h,.202,(.007+.005*idle)*w,y-(.102-.006*idle)*h,.425],27);
   j.set([-.254*w,y-.108*h,.005,-.098*w,y-.015*h,.228],39);
   for(let n=3;n<15;n++)j[n*3+1]+=breathe;
   for(let n=21;n<24;n++)j[n*3+1]+=breathe;
  }
  root.position.set(t.x,t.y,t.z);
  root.rotation.y=t.face-(menu?.996:0);
  for(let i=0;i<rig.length;i++)rig[i].fromArray(j,i*3);
  if(t.flash!==flash){
   flash=t.flash||0;
   coat.emissive.setRGB(flash*.59,flash*.177,flash*.035);
   visor.emissive.setRGB(flash*.35,flash*.093,flash*.026);
  }
  gear[5].position.copy(rig[5]);gear[5].scale.set(z,h,z);
  gear[5].rotation.y=-.062+.015*stride;
  const head=gear[6],hips=gear[1],abdomen=gear[3],chest=gear[4];
  head.position.copy(rig[6]);head.scale.set(z,h,z);
  head.rotation.set(-.028+(menu?Math.sin(time*1.125)*.025:.012*load),menu?.74+Math.sin(time*.48)*.097:.015-.023*stride,-t.lean*.38);
  chest.position.copy(rig[4]);chest.scale.set(w,h,z);
  chest.rotation.set(.023+t.duck*.27+.01*idle,-.201-.034*stride,-t.lean*.67+.016*load);
  abdomen.position.copy(rig[3]);abdomen.scale.set(w,h*(1-t.duck*.148),z);
  abdomen.rotation.set(.1+t.duck*.28,-.112+.018*stride,-t.lean*.47+.009*load);
  hips.position.copy(rig[1]);hips.scale.set(w,h,z);
  hips.rotation.set(.012+t.duck*.24,-.047+.056*stride,-t.lean*.18-.035*load);
  for(let k=0;k<2;k++){
   const arm=k?12:8,hip=k?18:15;
   limb(gear[arm],rig[arm],rig[arm+1],z*(id===1?.91:.953),.26,false);
   limb(gear[arm+1],rig[arm+1],rig[arm+2],z*(id===1?.93:.976),.29,true);
   const thigh=rig[hip],knee=rig[hip+1],ankle=rig[hip+2];
   limb(gear[hip],thigh,knee,z,.451,false);
   limb(gear[hip+1],knee,ankle,z,.451,false);
   const guard=gear[21+k];
   guard.position.copy(knee);guard.scale.set(z,h,z);
   guard.quaternion.copy(gear[hip].quaternion).slerp(gear[hip+1].quaternion,.522);
   const boot=gear[hip+2];
   boot.position.copy(ankle);boot.scale.set(z,h,h);
   const swing=clamp((ankle.y/h-.095)*3.16,0,.46);
   boot.rotation.set(swing,(k?-1:1)*(.12+t.duck*.14),0,'YXZ');
  }
  // The sight, trigger hand and foregrip always agree on the aim axis.
  const trigger=gear[14],support=gear[10];
  trigger.position.copy(rig[14]);support.position.copy(rig[10]);
  axisZ.subVectors(support.position,trigger.position).normalize();
  axisX.crossVectors(up,axisZ).normalize();axisY.crossVectors(axisZ,axisX);
  trigger.quaternion.setFromRotationMatrix(basis.makeBasis(axisX,axisY,axisZ));
  trigger.rotateZ(menu?-.13+.018*idle:-.068+.023*stride);
  support.quaternion.copy(trigger.quaternion);
  trigger.scale.setScalar(h);support.scale.setScalar(h);
  cast.pose(t,root.rotation.y,camera,j);
  const sn=Math.sin(root.rotation.y),cs=Math.cos(root.rotation.y);
  for(let i=0;i<2;i++){
   const q=feet[i],p=rig[i?20:17];
   q.position.set(t.x+p.x*cs+(p.z+.041)*sn,.021,t.z-p.x*sn+(p.z+.041)*cs);
   q.scale.set(.516*w,.72*h,1);q.rotation.set(-half,0,root.rotation.y,'YXZ');
   q.material.opacity=.92*clamp(1-(p.y-.105+t.y)*4,0,1);
  }
  smudge.position.set(t.x-.085,.019,t.z+.043);smudge.scale.set(1.66*h,1.15*h,1);
  smudge.material.opacity=.76/(1+t.y);
 }
 function hideShadows(){
  smudge.visible=feet[0].visible=feet[1].visible=cast.mesh.visible=false;
 }
 function dispose(){
  root.removeFromParent();
  // The three skin buffers, ground texture and contact planes are cached globally.
  for(const layer of [smudge,...feet,cast.mesh]){layer.removeFromParent();layer.material.dispose()}
  cast.mesh.geometry.dispose();palette.dispose();
  for(const m of surfaces)m.dispose();
 }
 return {root,show,pose,hideShadows,dispose};
}

import * as T from './three.module.min.js';
import {rad,clamp,mix,viewFov} from './controls.js';
import {weapons} from './simulation.js';

const dark=0x1a2632,metal=0x364958,coal=0x0d1620,cream=0xe4e3d7,hot=0xf45731,mint=0x73ffdc;
const v=new T.Vector3(),dir=new T.Vector3();
const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,12,8);
const geomCache=new Map(),materials=new Map();
function geo(key,create){if(!geomCache.has(key))geomCache.set(key,create());return geomCache.get(key)}
function mat(c,glow=false){
 const key=c+'_'+glow;
 if(!materials.has(key))materials.set(key,glow?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c,flatShading:true}));
 return materials.get(key);
}
function add(parent,shape,m,x,y,z,w=1,h=1,d=1,ax=0,ay=0,az=0){
 const part=new T.Mesh(shape,m);part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(ax,ay,az);parent.add(part);return part;
}
function group(root,x=0,y=0,z=0){const o=new T.Group();o.position.set(x,y,z);root.add(o);return o}
const block=(p,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,g=false)=>add(p,boxGeo,mat(c,g),x,y,z,w,h,d,rx,ry,rz);
const ball=(p,c,x,y,z,w,h,d,g=false)=>add(p,sphereGeo,mat(c,g),x,y,z,w,h,d);
function cylinder(p,c,x,y,z,top,low,h,n=10,rx=0,ry=0,rz=0,g=false){
 const shape=geo('c'+[top,low,n].join(':'),()=>new T.CylinderGeometry(top,low,1,n));
 return add(p,shape,mat(c,g),x,y,z,1,h,1,rx,ry,rz);
}
function hoop(p,c,x,y,z,r,t,rx=0,ry=0,g=false,arc=6.283185307){
 return add(p,geo('h'+[r,t,arc].join(':'),()=>new T.TorusGeometry(r,t,6,44,arc)),mat(c,g),x,y,z,1,1,1,rx,ry);
}
function rod(p,c,a,b,w,d=w,glow=false){
 const q=block(p,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),d,0,0,0,glow);
 q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize());
 return q;
}
// Bake each static building or robot segment into at most two draws.
// Mesh transforms and light normals are retained, including tilted chamfers.
function bake(parent){
 parent.updateMatrixWorld(true);
 const inv=parent.matrixWorld.clone().invert();
 const sets=[[],[]],keep=[];
 for(const obj of parent.children){
  if(obj.isMesh&&!obj.material.map&&obj.material.opacity===1&&!obj.material.transparent)sets[+!!obj.material.isMeshBasicMaterial].push(obj);
  else keep.push(obj);
 }
 for(let k=0;k<2;k++){
  const list=sets[k];if(!list.length)continue;
  const size=list.reduce((a,b)=>a+(b.geometry.index?.count||b.geometry.attributes.position.count),0);
  const positions=new Float32Array(size*3),colors=new Float32Array(size*3),normals=new Float32Array(size*3);
  const local=new T.Matrix4(),matrix=new T.Matrix3();
  let at=0;
  for(const q of list){
   const f=q.geometry,src=f.attributes.position,n=f.attributes.normal,c=q.material.color;
   local.multiplyMatrices(inv,q.matrixWorld);matrix.getNormalMatrix(local);
   for(let i=0;i<(f.index?.count||src.count);i++){
    const j=f.index?f.index.getX(i):i;
    v.fromBufferAttribute(src,j).applyMatrix4(local).toArray(positions,at);
    v.fromBufferAttribute(n,j).applyNormalMatrix(matrix).toArray(normals,at);
    c.toArray(colors,at);at+=3;
   }
   parent.remove(q);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3));geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const obj=new T.Mesh(geo,k?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true}));
  obj.userData.baked=true;parent.add(obj);
 }
 return parent;
}
function shadow(root,alpha=.6){
 const map=geo('shade',()=>{
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,62);
  gr.addColorStop(0,'#04090de8');gr.addColorStop(.43,'#070b10ba');gr.addColorStop(1,'#07101a00');
  g.fillStyle=gr;g.fillRect(0,0,128,128);return new T.CanvasTexture(c);
 });
 return add(root,geo('shadeP',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map,transparent:true,opacity:alpha,depthWrite:false}),0,.017,0,1,1,1,-Math.PI/2);
}
function sign(root,text,x,y,z,w,h,fg='#ffecd3',bg='#182932',ay=0,ax=0){
 const map=geo('placard'+[text,fg,bg].join(','),()=>{
  const c=document.createElement('canvas');c.width=512;c.height=128;
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);g.textAlign='center';g.textBaseline='middle';
  g.font='900 82px Bahnschrift, Arial';g.fillStyle=fg;g.fillText(text,256,72,478);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
 });
 return add(root,geo('signPlane',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z,w,h,1,ax,ay);
}
function sky(scene){
 const dome=new T.Mesh(new T.SphereGeometry(350,40,22),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{},
  vertexShader:'varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 world;
  float hash(vec2 v){return fract(sin(dot(v,vec2(51.65,21.35)))*1537.7123);}
  float noise(vec2 p){vec2 i=floor(p),r=fract(p);r=r*r*(3.-2.*r);return mix(mix(hash(i),hash(i+vec2(1,0)),r.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),r.x),r.y);}
  void main(){
    vec3 d=normalize(world-cameraPosition);
    vec3 c=mix(vec3(1.,.77,.577),vec3(.40,.635,.695),smoothstep(-.03,.42,d.y));
    c=mix(c,vec3(.055,.18,.31),smoothstep(.28,1.,d.y));
    float l=dot(d,normalize(vec3(.64,.34,-1.)));
    c+=vec3(.34,.21,.088)*pow(max(l,0.),11.);
    if(d.y>.02){vec2 wh=d.xz/d.y*vec2(.69,2.5);float n=noise(wh)*.7+noise(wh*4.)*.23+noise(wh*11.)*.07;
     c=mix(c,vec3(.93,.89,.8),smoothstep(.52,.73,n)*.44*smoothstep(.04,.28,d.y));}
    c+=vec3(1.,.81,.48)*smoothstep(.9953,.9959,l);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`}));
 scene.add(dome);
}
function terrain(root){
 let seed=17;const ran=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 for(let layer=0;layer<3;layer++){
  const xs=[],ys=[],zs=[];
  for(let i=0;i<78;i++){
   const ang=i/78*Math.PI*2;
   const radius=148-layer*34+ran()*25;
   xs.push(Math.sin(ang)*radius);zs.push(Math.cos(ang)*radius);
   ys.push((16+ran()*41+14*Math.sin(i*.91))*(1-layer*.27));
  }
  const p=[];
  for(let i=0;i<78;i++){
   const j=(i+1)%78,bx=xs[i]*.72,bz=zs[i]*.72;
   p.push(xs[i],ys[i],zs[i],xs[j],ys[j],zs[j],bx,-16,bz,bx,-16,bz,xs[j],ys[j],zs[j],xs[j]*.72,-16,zs[j]*.72);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,new T.MeshLambertMaterial({color:[0xba9f92,0xa18d85,0x7e7574][layer],flatShading:true,side:T.DoubleSide}));
  root.add(mesh);
 }
}
function runway(scene){
 const p=group(scene);
 block(p,0x41515b,0,-.29,-37,39,.52,104);
 // Broad forward markings, dash spacing and distance plates use world metres.
 for(let j=0;j<22;j++){
  const z=10-j*4.5;
  for(let k=-4;k<=4;k++){
   const c=k===0?0x526573:Math.abs(k)<3?0x4a5c67:0x66727a;
   block(p,c,k*4.16,-.082,z,4.135,.163,4.47);
  }
 }
 for(const s of [-1,1]){
  for(const x of [2.085,6.24,10.43,16.4]){
   block(p,x>15?hot:0xc8ccbd,s*x,.004,-37,x>15?.25:.052,.01,100);
  }
  for(let i=0;i<44;i++){
   const z=7.5-2*i;
   block(p,0x96acb5,s*2.36,.011,z,.24,.012,.044);
   block(p,hot,s*12.2,.01,z,.92,.013,.35,0,-s*.59);
  }
  for(let i=0;i<11;i++){
   const z=6-8*i;
   block(p,0x2f414d,18*s,.93,z,2,1.87,7.9);
   block(p,0x192a38,17.9*s,1.91,z,2.32,.17,7.94);
   block(p,0xf56d31,s*16.94,1.32,z,.15,.45,7.98);
   block(p,cream,s*16.84,1.7,z,.08,.05,4);
  }
  for(let i=0;i<7;i++){
   const z=1-i*13;
   block(p,0x2a404e,s*19,3.7,z,2.2,8.3,2.5,0,0,-s*.11);
   block(p,cream,s*18.73,7.43,z,2.69,3,2.9,0,0,-s*.11);
   block(p,hot,s*17.3,7.47,z,.32,2.2,2.95,0,0,-s*.11);
   block(p,dark,s*19.2,9,z,3.5,.4,4);
   block(p,mint,s*17.18,6.19,z,.14,.105,2.1,0,0,0,true);
   rod(p,metal,[s*17,1,z],[s*20,7,z-6.1],.8,.65);
   if(i%2===1){
    cylinder(p,0x51616b,s*19.8,12.6,z,.115,.24,8,8);
    block(p,hot,s*19.8,16.61,z,.29,.7,.29,0,0,0,true);
   }
  }
 }
 for(const metres of [5,10,15,20,30,40,50,60,70]){
  const z=-metres;
  for(const s of [-1,1]){
   block(p,0x9ab5bd,s*6,.009,z,5.65,.012,.05);
   block(p,0x354852,s*10.75,.012,z,2.65,.014,.95);
   sign(scene,'/ '+String(metres).padStart(2,'0')+' M',s*10.75,.023,z,2.3,.78,'#e9efe7','#364957',0,-Math.PI/2);
  }
 }
 sign(scene,'P U L S E   /   0 1',0,.024,-3.6,3.6,.84,'#d3dbd6','#526573',0,-Math.PI/2);
 for(const s of [-1,1]){
  for(let i=0;i<4;i++)block(p,0xff713d,s*(.55+i*.64),.01,-1.3,.45,.015,.066,0,s*.35);
  block(p,hot,s*3.9,.017,.07,2.1,.012,.12);
 }
 // Walls stop beyond all interactive targets, keeping the sight line honest.
 for(let i=-4;i<=4;i++){
  block(p,0x344957,i*4.25,3.6,-83,4.17,7.3,1.8);
  block(p,0x233440,i*4.25,6,-81.98,3.9,.9,.44);
  block(p,hot,i*4.25,.85,-82,3.6,.34,.7);
 }
 for(const s of [-1,1]){
  const x=s*13.6;
  block(p,metal,x,4.63,-34,2.7,9.5,3.3,0,0,-s*.08);
  block(p,cream,x+.44*s,8.26,-34,2.95,5.4,3.56,0,0,-s*.08);
  block(p,hot,x+.46*s,8.2,-32.12,2.5,5.19,.23,0,0,-s*.08);
  block(p,dark,s*14.41,10.8,-34,3.5,.52,4.3);
  sign(scene,'01',x+.43*s,8.68,-31.94,2.15,1.35,'#fff1dc','#ec512c');
  for(let j=0;j<3;j++)block(p,cream,x-.45*s,6+j*.28,-31.93,1.21,.12,.18);
  rod(p,0x263846,[s*18,2,-22],[s*11,12,-34],.92,.82);
  rod(p,0xd3d5c6,[s*14.9,11,-34],[s*8.55,16,-34],1.38,1.3);
  rod(p,0xe5f1c4,[s*14.43,10.38,-33.12],[s*8.48,15.23,-33.12],.14,.1,true);
 }
 block(p,dark,0,16.17,-34,18.23,1.23,1.9);
 block(p,0xbcbeb6,0,17,-34,18.8,.51,2.55);
 block(p,hot,0,16.18,-32.87,8.1,1.06,.45);
 sign(scene,'P U L S E   /   R A N G E',0,16.22,-32.61,7.6,.87);
 block(p,0x2f4555,0,2.1,11,39,6,1.2);
 for(let k=-8;k<=8;k++)block(p,k%3?dark:hot,k*2.25,2.6,10.32,1.6,4.1,.4);
 sign(scene,'/  RETURN  /',0,2.2,9.88,6,1,'#fff1de','#263544',Math.PI);
 bake(p);
}


function horizon(scene){
 const p=group(scene),wind=[];
 for(const s of [-1,1]){
  for(let n=0;n<3;n++){
   const x=s*(31+24*n),y=19+n*4,z=-43-16*n;
   cylinder(p,cream,x,y/2,z,.4,1.3,y,10);
   cylinder(p,hot,x,y*.57,z,.75,.81,1.4);
   const rotor=group(scene,x,y,z+1);rotor.rotation.y=-s*.38;
   for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3;
    block(rotor,0xb9c5c2,Math.sin(a)*5.4,Math.cos(a)*5.4,0,.68,10.9,.39,.15,.2,-a);
    block(rotor,hot,Math.sin(a)*10.22,Math.cos(a)*10.22,.04,.69,1.15,.42,0,0,-a);
   }
   cylinder(rotor,0xff663c,0,0,.48,.68,1.05,2.4,14,Math.PI*.5);
   rotor.rotation.z=.75*n+s;bake(rotor);wind.push(rotor);
  }
  for(let k=0;k<7;k++){
   const x=s*(30+Math.sin(k*2)*6),z=k*17-78,h=3+Math.cos(k*4)*4+7;
   block(p,metal,x,h*.45-4,z,10,h+8,12);
   block(p,0x8c8a7f,x,h-.6,z,10.18,3.2,13.4);
   block(p,coal,x,h-.02,z,10.4,.65,13.58);
   for(let i=-2;i<=2;i++)block(p,0x9bd2db,x-5.25*s,h,z+i*1.9,.07,.48,.9,0,0,0,true);
   block(p,hot,x,h+1,z,10.5,.44,13.7);
  }
 }
 const arc=group(scene,3.2,3.1,-104);arc.rotation.y=-.13;
 hoop(arc,0x263f50,0,0,0,34.75,2.8,0,0,false,Math.PI);
 hoop(arc,0xcf8667,0,0,3,35.4,.46,0,0,false,Math.PI);
 hoop(arc,0xff9762,0,0,2,32.6,.41,0,0,true,Math.PI);
 for(let i=0;i<21;i++){
  const a=Math.PI*i/20;
  block(arc,i%3?0x8c999c:hot,Math.cos(a)*34.75,Math.sin(a)*34.75,2.56,6.1,1.15,1.5,0,0,a);
 }
 bake(arc);bake(p);return wind;
}
function robot(scene){
 const root=group(scene),torso=group(root),head=group(root),base=group(root);
 const feet=[],arms=[];
 const paint=0xf36436,orange=0xf08b45,shell=0xe1e5dc;
 cylinder(base,dark,0,0,0,.18,.142,.22,8);
 block(base,metal,0,.048,.024,.34,.084,.235);
 for(const s of [-1,1]){
  block(base,shell,.157*s,0,0,.09,.165,.204,0,0,.19*s);
  const thigh=group(root,s*.102,.8),shin=group(thigh,0,-.365,.01);
  ball(thigh,coal,0,-.013,0,.083,.09,.089);
  cylinder(thigh,metal,0,-.184,0,.099,.071,.316,8,.04);
  block(thigh,shell,.013*s,-.163,.033,.159,.237,.152,.08,0,.04*s);
  block(thigh,paint,.016*s,-.18,.112,.091,.143,.025,0,0,-.14*s);
  ball(shin,dark,0,0,.01,.081,.076,.085);
  block(shin,orange,0,-.008,.058,.104,.095,.074,.14);
  cylinder(shin,coal,0,-.177,0,.071,.048,.301,8);
  block(shin,shell,.01*s,-.157,.037,.116,.208,.101,-.10,0,.04*s);
  block(shin,paint,.01*s,-.21,.089,.067,.024,.013);
  block(shin,metal,0,-.311,.035,.154,.109,.226);
  block(shin,dark,0,-.359,.037,.161,.046,.247);
  block(shin,shell,.003*s,-.323,.12,.146,.067,.095,-.27);
  bake(thigh);bake(shin);feet.push({thigh,shin,s});
  const arm=group(torso,s*.239,.248,0);
  cylinder(arm,coal,0,0,0,.106,.106,.112,12,0,0,Math.PI/2);
  ball(arm,paint,s*.019,.022,.02,.104,.094,.11);
  block(arm,shell,0,-.006,.089,.112,.038,.031,0,0,.1*s);
  rod(arm,metal,[0,-.052,0],[.03*s,-.223,.061],.108,.11);
  ball(arm,dark,.027*s,-.226,.058,.066,.062,.069);
  rod(arm,shell,[s*.027,-.234,.067],[-.038*s,-.118,.245],.107,.128);
  rod(arm,paint,[s*.014,-.197,.119],[-.032*s,-.13,.221],.123,.135);
  ball(arm,coal,-.055*s,-.093,.265,.073,.083,.073);
  bake(arm);arms.push({arm,s});
 }
 cylinder(torso,coal,0,-.04,0,.13,.105,.29,10);
 for(let j=0;j<4;j++)block(torso,j%2?metal:dark,0,-.11+j*.066,.015,.249+j*.012,.044,.19);
 cylinder(torso,shell,0,.16,0,.26,.15,.29,8,0,.3927);
 cylinder(torso,paint,0,.221,0,.253,.207,.176,8,0,.3927);
 block(torso,0x26333c,0,.255,-.127,.324,.286,.183);
 block(torso,shell,0,.284,.175,.344,.063,.117,-.18);
 cylinder(torso,coal,0,.164,.225,.104,.112,.056,24,Math.PI/2);
 cylinder(torso,0xff5b27,0,.164,.255,.077,.077,.01,24,Math.PI/2,0,0,true);
 cylinder(torso,cream,0,.164,.265,.042,.042,.015,16,Math.PI/2,0,0,true);
 cylinder(torso,coal,0,.355,0,.088,.097,.127);
 ball(head,dark,0,0,0,.153,.179,.15);
 block(head,shell,0,.07,0,.242,.145,.235,-.14);
 block(head,paint,0,.119,.028,.266,.086,.22,-.1);
 block(head,coal,0,.012,.114,.247,.086,.087,.045);
 block(head,0x7bffe8,0,.018,.16,.158,.021,.012,0,0,0,true);
 block(head,0xdcfff7,0,.019,.17,.044,.027,.014,0,0,0,true);
 block(head,metal,0,-.079,.098,.157,.075,.102,-.42);
 for(const sign of [-1,1]){
  cylinder(head,paint,.125*sign,.001,0,.067,.074,.073,12,0,0,Math.PI/2);
  cylinder(head,coal,.167*sign,.001,0,.047,.047,.01,12,0,0,Math.PI/2);
  block(head,shell,.097*sign,-.072,.112,.037,.098,.059,.094,0,-.42*sign);
 }
 block(head,dark,0,-.126,.051,.116,.049,.105);
 bake(torso);bake(head);bake(base);
 const plate=group(root);
 cylinder(plate,coal,0,0,0,.306,.311,.091,36,Math.PI/2);
 cylinder(plate,hot,0,0,.052,.275,.278,.024,36,Math.PI/2,0,0,true);
 cylinder(plate,coal,0,0,.07,.165,.171,.025,36,Math.PI/2);
 cylinder(plate,cream,0,0,.098,.083,.083,.031,36,Math.PI/2,0,0,true);
 hoop(plate,mint,0,0,-.011,.34,.011,0,0,true);
 bake(plate);
 const smudge=shadow(scene);
 const toon=[base,head,torso,...feet.flatMap(o=>[o.thigh,o.shin]),...arms.map(o=>o.arm)];
 const shiny=toon.flatMap(o=>o.children.filter(m=>m.isMesh&&m.material.isMeshLambertMaterial));
 const pose=(t,time,camera,hero=false)=>{
  root.visible=smudge.visible=!!t?.live;if(!root.visible)return;
  const plateOnly=!!t.plate;
  smudge.position.set(t.x-.13,.031,t.z+.085);
  smudge.scale.set(1.56,1.05,1);smudge.material.opacity=plateOnly?.12:.76/(1+t.y);
  root.position.set(t.x,t.y,t.z);root.scale.setScalar(t.size);
  root.rotation.y=Math.atan2(camera.x-t.x,camera.z-t.z)-(hero?.28:t.lean);
  for(const o of toon)o.visible=!plateOnly;
  plate.visible=plateOnly;plate.position.y=.52;
  if(plateOnly)return;
  const chest=(t.headY-t.y)/t.size-.48;
  torso.position.set(t.lean*.52,chest-.047,0);torso.rotation.z=-t.lean*1.2;
  torso.rotation.x=t.duck*.23+Math.sin(time*2.2)*.027;
  head.position.set(t.lean,(t.headY-t.y)/t.size,.028);
  head.rotation.set(-.035,hero?.34+Math.sin(time)*.17:t.lean*.75,-t.lean*.74);
  const h=.818-t.duck*.404+.016*Math.sin(t.phase*2);
  base.position.set(t.lean*.23,h+.051,0);
  const walk=Math.min(1,Math.abs(t.vx)/4.6);
  for(const {thigh,shin,s} of feet){
   const phase=t.phase+s*Math.PI*.5;
   thigh.position.y=h;
   const bend=Math.acos(clamp((h-.085)/.737,.28,1))+(1+Math.sin(phase))*.19*walk;
   thigh.rotation.set(-bend,0,s*.092+walk*Math.sin(t.phase)*.33);
   shin.rotation.x=bend*2;
  }
  for(const {arm,s} of arms)arm.rotation.x=hero?.34+s*.28:s*.23+Math.sin(t.phase)*.28*s*walk;
  for(const o of shiny)o.material.emissive.setRGB(t.flash*.82,t.flash*.55,t.flash*.39);
 };
 return {root,pose};
}


function weaponModel(scene,g){
 const body=group(scene),c=[0xe96033,0x42b5aa,0xf2ae3f,0xc8d7dd][g],len=[.47,.65,.57,.31][g],w=g===2?.114:.092;
 const barrel=-len-.26;
 const upper=g===3?-.29:-.32;
 block(body,coal,0,-.101,upper,w+.02,.119,len+.1);
 block(body,metal,0,-.073,upper,w,.105,len);
 block(body,c,0,-.089,upper+.024,w+.006,.057,len*.91);
 block(body,dark,0,-.048,upper,w*1.08,.037,len+.02);
 for(const s of [-1,1]){
  block(body,coal,s*(w/2+.008),-.091,-.267,.018,.046,.179);
  block(body,0xd4d5ca,s*(w/2+.019),-.091,-.293,.006,.026,.092);
  for(let j=0;j<4;j++)block(body,dark,s*(w/2+.02),-.088,-.181-j*.018,.012,.046,.007,-.35);
  for(let j=0;j<8;j++)block(body,dark,s*.033,-.024,-.27-j*.029,.028,.018,.012);
 }
 cylinder(body,coal,0,-.078,-len-.04,.031,.032,.395,14,Math.PI/2);
 cylinder(body,metal,0,-.078,barrel+.03,.04,.045,.104,12,Math.PI/2);
 cylinder(body,c,0,-.078,barrel+.028,.043,.046,.026,12,Math.PI/2);
 block(body,metal,0,-.204,-.184,.09,.182,.105,.26);
 block(body,coal,0,-.23,-.32,.091,.232,.13,-.17);
 block(body,dark,0,-.337,-.295,.1,.074,.145,-.17);
 block(body,c,0,-.325,-.29,.104,.022,.149,-.17);
 block(body,coal,0,-.074,-.124,w*1.27,.11,.081);
 block(body,0x649694,0,-.075,-.079,.085,.044,.017);
 block(body,mint,0,-.077,-.067,.082,.009,.012,0,0,0,true);
 const sight=.063;
 for(const s of [-1,1]){
  block(body,dark,s*sight,0,-.277,.012,.103,.077,0,0,.04*s);
  block(body,c,s*sight,0,-.237,.014,.095,.012);
  block(body,cream,s*sight,.023,-.229,.012,.012,.008,0,0,0,true);
  rod(body,dark,[s*sight,.048,-.28],[s*.039,.067,-.28],.012,.067);
 }
 block(body,coal,0,.066,-.28,.084,.011,.066);
 block(body,metal,0,-.039,-.273,.131,.039,.115);
 block(body,c,0,-.021,-.23,.096,.014,.022);
 block(body,0x0d1721,0,-.024,-.182,.083,.024,.043);
 for(const s of [-1,1])block(body,mint,.028*s,-.014,-.157,.006,.008,.009,0,0,0,true);
 if(g===1)for(let i=0;i<6;i++)block(body,dark,0,-.101,-.476-i*.029,.12,.098,.013);
 if(g===2)cylinder(body,metal,0,-.14,-.604,.035,.037,.412,12,Math.PI/2);
 if(g!==3){
  rod(body,0x283744,[-.41,-.51,-.138],[-.087,-.151,-.478],.122,.123);
  rod(body,0x495b61,[-.317,-.421,-.229],[-.105,-.18,-.456],.131,.133);
  rod(body,hot,[-.151,-.228,-.421],[-.138,-.209,-.438],.135,.14);
  ball(body,coal,-.055,-.147,-.491,.078,.068,.087);
  for(let i=0;i<4;i++)block(body,dark,-.069,-.119,-.445-i*.026,.067,.085,.023,-.05,-.09,-.4);
 }
 rod(body,0x263445,[.24,-.474,.092],[.034,-.22,-.13],.14,.119);
 ball(body,coal,.03,-.18,-.147,.076,.082,.082);
 bake(body);
 const flash=group(body,0,-.078,barrel);
 cylinder(flash,0xffe5a4,0,0,-.098,.012,.058,.21,7,-Math.PI/2,0,0,true);
 for(let i=0;i<5;i++){
  const a=i*1.256;
  rod(flash,0xff9924,[0,0,0],[.107*Math.cos(a),.107*Math.sin(a),-.157],.013,.013,true);
 }
 bake(flash);
 return {body,flash};
}
function lamp(scene){
 const sun=new T.DirectionalLight(0xffecd2,2.35);sun.position.set(5,9,4);scene.add(sun);
 const rim=new T.DirectionalLight(0xb4e7ff,1.38);rim.position.set(-4,4,-5);scene.add(rim);
 scene.add(new T.HemisphereLight(0xe3eeff,0x897477,1.6));
}
export class Arena {
 constructor(canvas){
  this.el=canvas;
  this.r=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  this.r.autoClear=false;this.r.setClearColor(0x546978);
  this.s=new T.Scene();this.s.fog=new T.FogExp2(0xe4d0bb,.009);
  this.cam=new T.PerspectiveCamera(72,1,.037,410);
  this.held=new T.Scene();this.hand=new T.PerspectiveCamera(60,1,.015,8);
  lamp(this.s);lamp(this.held);sky(this.s);terrain(this.s);runway(this.s);this.wind=horizon(this.s);
  this.guys=[robot(this.s),robot(this.s),robot(this.s)];
  this.items=weapons.map((w,i)=>weaponModel(this.held,i));
  this.bits=[];this.idx=0;
  for(let i=0;i<60;i++){
   const piece=block(this.s,i%2?0xffc258:0xff723b,0,0,0,.025,.025,.035,0,0,0,true);piece.visible=false;
   this.bits.push({piece,t:0,vel:new T.Vector3()});
  }
  this.scale=1;this.hadZoom=0;
  this.size(1,false);
 }
 size(quality,menu,extra=1){
  this.w=Math.max(1,this.el.clientWidth);this.h=Math.max(1,this.el.clientHeight);const aspect=this.w/this.h;
  const ratio=Math.min(devicePixelRatio,[.73,1,1.25,1.75][quality])*extra;
  const cap=menu?1600:[1440,2048,2560,3840][quality];
  this.scale=Math.min(cap/this.w,ratio);
  this.r.setPixelRatio(this.scale);this.r.setSize(this.w,this.h,false);
  this.cam.aspect=this.hand.aspect=aspect;this.hand.updateProjectionMatrix();this.cam.updateProjectionMatrix();
 }
 project(x,y,z){
  v.set(x,y,z).project(this.cam);
  if(v.z>1||v.z<0||Math.abs(v.x)>1.3||Math.abs(v.y)>1.3)return null;
  return {x:(1+v.x)*this.w*.5,y:(1-v.y)*this.h*.5};
 }
 impact(e){
  for(let i=0;i<(e.kind==='down'?15:4);i++){
   const b=this.bits[this.idx++%this.bits.length];
   b.t=.11+Math.random()*.19;b.piece.visible=true;
   b.piece.position.set(e.x,e.y,e.z);
   b.vel.set((Math.random()-.5)*5,Math.random()*4,(Math.random()-.35)*4);
  }
 }
 draw(game,time,dt){
  const r=this.r,cam=this.cam;
  for(let i=0;i<this.wind.length;i++)this.wind[i].rotation.z+=dt*(.15+.018*i);
  if(game){
   cam.position.set(game.mx,game.eye,game.mz);
   cam.rotation.set(game.pitch,-game.yaw,-game.vx*.0019,'YXZ');
   cam.fov=viewFov(game.c,game.zoom);
   this.guys.forEach((o,i)=>o.pose(game.targets[i],time,cam.position));
  }else{
   const t=time*.42;
   // A live view of the same range and rig at the menu, without a flat image.
   cam.position.set(.42+.11*Math.sin(t),1.27+.035*Math.cos(t*.86),.75);
   cam.fov=44;cam.lookAt(-.64,1.03,-4);
   this.guys.forEach((o,i)=>o.pose(i===0?{live:true,x:.83,y:0,z:-1.87,size:1.045,headY:1.73,lean:.018,phase:t,duck:0,vx:0,flash:0}:null,time,cam.position,true));
  }
  for(const b of this.bits)if(b.piece.visible){
   b.t-=dt;if(b.t<0||!game){b.piece.visible=false;continue}
   b.vel.y-=dt*12;b.piece.position.addScaledVector(b.vel,dt);b.piece.rotation.x+=dt*10;b.piece.rotation.y+=dt*12;
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  r.clear();r.render(this.s,cam);
  if(!game)return;
  for(let i=0;i<4;i++)this.items[i].body.visible=game.gun===i;
  const {body,flash}=this.items[game.gun];
  const z=game.zoom,smooth=z*z*(3-2*z),hip=1-smooth,shake=game.punch;
  const ease=game.reload>0?Math.sin(Math.PI*(1-game.reload/game.weapon.load)):0;
  const sw=game.swapping?Math.sin(Math.PI*game.swapping/.32):0;
  const weight=Math.min(1,game.speedNow/6)*hip;
  body.position.set(.204*hip+Math.sin(game.walk)*weight*.014-ease*.067,-.165*hip-.007*smooth+shake*.012+Math.sin(game.walk*2)*weight*.008-ease*.115-sw*.45,-.156-.093*hip+shake*.022);
  body.rotation.set(.037*hip+shake*.057-ease*.51,.155*hip+ease*.37,-.074*hip-ease*.58+weight*.035*Math.sin(game.walk));
  flash.visible=game.time-game.lastShot<.039;
  if(flash.visible){flash.rotation.z=time*185;flash.scale.setScalar(.65+shake*.75)}
  r.clearDepth();r.render(this.held,this.hand);
 }
}

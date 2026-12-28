import * as T from './three.module.min.js';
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

// Small bevels catch grazing light on the new weapon surfaces.
function panel(p,c,x,y,z,w,h,d,edge=.008,rx=0,ry=0,rz=0,glow=false){
 const e=Math.min(w*.4,h*.4,d*.4,edge),wh=w/2-e,hh=h/2-e;
 if(edge<=0)return block(p,c,x,y,z,w,h,d,rx,ry,rz,glow);
 const g=geo('panel'+[w,h,d,e].join('_'),()=>{
  const a=new T.Shape();
  a.moveTo(-wh,-hh);a.lineTo(wh,-hh);a.lineTo(wh,hh);a.lineTo(-wh,hh);a.closePath();
  const f=new T.ExtrudeGeometry(a,{depth:d-e*2,bevelEnabled:true,bevelSize:e,bevelThickness:e,bevelSegments:1,steps:1});
  f.translate(0,0,-d/2+e);return f;
 });
 return add(p,g,mat(c,glow),x,y,z,1,1,1,rx,ry,rz);
}
export {dark,metal,coal,cream,hot,mint,boxGeo,sphereGeo,geo,mat,add,group,block,ball,cylinder,hoop,rod,bake,shadow,sign,panel};

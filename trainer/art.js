import * as surfaces from './surface.js';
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
// Welding is done once on the CPU at model creation. Retain normal breaks,
// material changes and texture seams. Keep positions and UVs at float precision.
// The scratch table is reused between draws and never points to live attributes.
let lookup=new Uint32Array(1024);
export function indexGear(g){
 const {position:pos,normal:norm,color:tint,uv:coord}=g.attributes;
 const p=pos.array,n=norm.array,c=tint.array,u=coord?.array,size=pos.count;
 if(!size||g.index||size<42)return g;
 const span=2**Math.ceil(Math.log2(size*1.45)),mask=span-1;
 if(lookup.length<span)lookup=new Uint32Array(span);
 else lookup.fill(0,0,span);
 const indices=size<65536?new Uint16Array(size):new Uint32Array(size);
 const bits=new Uint32Array(p.buffer,p.byteOffset,p.length);
 let distinct=0;
 for(let i=0;i<size;i++){
  const a=3*i,b=2*i;
  let h=Math.imul(bits[a],73856093)^Math.imul(bits[a+1],19349663)^Math.imul(bits[a+2],83492791);
  h^=Math.imul((n[a]*511)|0,9337)^Math.imul((n[a+1]*511)|0,3163)^Math.imul((n[a+2]*511)|0,5323);
  let slot=(h^(h>>>15))&mask;
  while(lookup[slot]){
   const j=lookup[slot]-1,d=j*3;
   if(p[a]===p[d]&&p[a+1]===p[d+1]&&p[a+2]===p[d+2]&&
      n[a]===n[d]&&n[a+1]===n[d+1]&&n[a+2]===n[d+2]&&
      c[a]===c[d]&&c[a+1]===c[d+1]&&c[a+2]===c[d+2]&&
      (!u||u[b]===u[2*j]&&u[b+1]===u[2*j+1]))break;
   slot=(slot+1)&mask;
  }
  if(lookup[slot]===0){
   const d=3*distinct;
   if(distinct!==i){
    for(let k=0;k<3;k++){p[d+k]=p[a+k];n[d+k]=n[a+k];c[d+k]=c[a+k]}
    if(u){u[distinct*2]=u[b];u[distinct*2+1]=u[b+1]}
   }
   lookup[slot]=++distinct;
  }
  indices[i]=lookup[slot]-1;
 }
 const q=new Int16Array(distinct*3),rgb=new Uint16Array(distinct*3);
 for(let i=0;i<q.length;i++){
  q[i]=Math.round(Math.max(-1,Math.min(1,n[i]))*32767);
  rgb[i]=Math.round(Math.max(0,Math.min(1,c[i]))*65535);
 }
 g.setAttribute('position',new T.BufferAttribute(p.slice(0,distinct*3),3));
 g.setAttribute('normal',new T.BufferAttribute(q,3,true));
 g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
 if(u)g.setAttribute('uv',new T.BufferAttribute(u.slice(0,distinct*2),2));
 g.setIndex(new T.BufferAttribute(indices,1));
 return g;
}


function bake(parent,finish=null){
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
  if(finish&&!k)geo.setAttribute('uv',tileUV(positions,finish==='field'?.135:finish==='stone'?.065:finish==='suit'?2.25:3.4));
  if(finish==='alloy'||finish==='suit')indexGear(geo);
  const obj=new T.Mesh(geo,k?new T.MeshBasicMaterial({vertexColors:true}):finish?finishMaterial(finish):new T.MeshLambertMaterial({vertexColors:true}));
  obj.userData.baked=true;parent.add(obj);
 }
 return parent;
}
function shadow(root,alpha=.6){
 const map=geo('shade',()=>{
  if(typeof document==='undefined')return new T.Texture();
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
// One set of mipmaps is shared by all parts, including the inspection bench.
export function details(id){
 return geo('tile-'+id,()=>{
  const tile=typeof document==='undefined'?new T.Texture():new T.TextureLoader().load(surfaces[id]);
  tile.wrapS=T.RepeatWrapping;tile.wrapT=id==='day'?T.ClampToEdgeWrapping:T.RepeatWrapping;
  tile.anisotropy=id==='day'?1:4;
  return tile;
 });
}
function finishMaterial(kind){
 const field=kind==='field',stone=kind==='stone',suit=kind==='suit',gear=kind==='alloy';
 const m=new T.MeshPhongMaterial({vertexColors:true,specular:gear?0x8f8778:suit?0x474446:stone?0x292529:0x353435,
  shininess:gear?46:suit?24:11,map:details(stone?'basalt':field?'paving':'alloy')});
 if(gear||suit){
  m.normalMap=details(gear?'brushed':'leather');
  m.normalScale.setScalar(gear?.83:.44);
 }
 m.customProgramCacheKey=()=>kind;
 m.onBeforeCompile=shader=>{
  if(gear)shader.uniforms.panorama={value:details('day')};
  const src=field?`
   float grit=texture2D(map,vMapUv).g;
   diffuseColor.rgb*=clamp(.33+grit*1.42,.56,1.39);
  `:stone?`
   vec3 face=texture2D(map,vMapUv).rgb-.5;
   diffuseColor.rgb*=clamp(1.+dot(face.xy,vec2(.95,1.3)),.53,1.52);
  `:`
   float patina=texture2D(map,vMapUv).g;
   float fleck=texture2D(map,vMapUv*4.2).g;
   float wear=clamp((patina-.72)*.67+(fleck-.72)*.39,-.36,.28);
   diffuseColor.rgb*=1.+wear;
   diffuseColor.rgb+=vec3(.022)*smoothstep(.851,.985,fleck);
  `;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',src);
  if(gear||suit){
   if(gear)shader.fragmentShader='uniform sampler2D panorama;\n'+shader.fragmentShader;
   // Lighting from narrow strips overhead. No extra passes or scene copies.
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eyeDir=normalize(vViewPosition);
    vec3 reflectDir=reflect(-eyeDir,normal);
    float incidence=1.-clamp(dot(normal,eyeDir),0.,1.);
    float band=abs(dot(reflectDir,vec3(.12,.96,-.2)));
    float glint=smoothstep(.68,.84,band)*(1.-smoothstep(.84,.925,band));
    float roughness=clamp(.98-patina,.04,.68);
    float edge=incidence*incidence;
    vec3 finish=mix(vec3(.085,.105,.14),sqrt(diffuseColor.rgb)*vec3(.87,.85,.78),.48);
    vec3 stripe=mix(vec3(.76,.88,1.),vec3(1.,.85,.55),.5+.5*reflectDir.x);
    outgoingLight+=finish*stripe*(.08+edge*.82+glint*.95)*(.53+roughness)*${gear?'1.0':'.54'};
    ${gear?`
    vec3 worldRay=inverseTransformDirection(reflectDir,viewMatrix);
    vec2 skyUV=vec2(.501+atan(worldRay.x,-worldRay.z)*.15915494,.5+asin(clamp(worldRay.y,-1.,1.))*.31830989);
    vec3 reflected=texture2D(panorama,skyUV,3.7).rgb;
    vec3 bounce=mix(vec3(.184,.142,.123),reflected,smoothstep(-.25,.06,worldRay.y));
    float hard=clamp(length(diffuseColor.rgb)*1.55,.18,.90);
    // Select the warm alloy in linear colour. A narrow key and a wide
    // ground band give the bevels depth without extra render passes.
    float gilded=smoothstep(.065,.245,diffuseColor.r-diffuseColor.b)*
      smoothstep(.033,.17,diffuseColor.g-diffuseColor.b)*
      (1.-smoothstep(.44,.74,diffuseColor.r-diffuseColor.g));
    float crown=dot(reflectDir,vec3(-.37,.88,.285));
    float strip=1.-smoothstep(.014,.064,abs(crown-.395));
    float tint=clamp(.52+.55*reflectDir.y,.0,1.);
    vec3 warm=mix(vec3(.18,.078,.028),vec3(1.,.77,.39),tint);
    vec3 glintTint=vec3(1.,.88,.65)*(strip*.97+glint*.52+edge*.64);
    vec3 metalCoat=diffuseColor.rgb*(.27+.94*patina)+warm*.32+glintTint;
    metalCoat*=.42+.74*smoothstep(-.2,.34,crown)+.50*edge;
    outgoingLight=outgoingLight*(.60+.36*roughness)+(.042+finish*.68+diffuseColor.rgb*.74)*bounce*(.39+edge+glint*.7)*hard;
    outgoingLight=mix(outgoingLight,metalCoat,gilded*.88);
    // Preserve hue in the specular rolloff on white enamel and warm trim.
    float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
    float over=max(0.,peak-.62);
    outgoingLight*=(min(peak,.62)+over/(1.+over*2.5))/max(.0001,peak);
    `:''}
    #include <opaque_fragment>
   `);
  }
 };
 return m;
}
// Planar coordinates per triangle. Position and orientation stay in model
// space, even when a whole arm rotates. No per-frame UV or tangent work.
function tileUV(pos,scale){
 const uv=new Float32Array(pos.length*2/3);
 for(let m=0,q=0;m<pos.length;m+=9){
  const x=pos[m+3]-pos[m],y=pos[m+4]-pos[m+1],z=pos[m+5]-pos[m+2],
   u=pos[m+6]-pos[m],v=pos[m+7]-pos[m+1],w=pos[m+8]-pos[m+2];
  const a=Math.abs(y*w-z*v),b=Math.abs(z*u-x*w),c=Math.abs(x*v-y*u);
  const h=a>b&&a>c?2:0,k=b>=a&&b>=c?2:1;
  for(let i=m;i<m+9;i+=3){uv[q++]=pos[i+h]*scale;uv[q++]=pos[i+k]*scale}
 }
 return new T.BufferAttribute(uv,2);
}
// Join chamfered cross-sections along the barrel. The cross-sections use
// [depth, centre height, half-width, half-height, optional centre X].
function sweep(parent,color,rows,corner=.31,lit=false){
 const points=[];
 let last;
 for(const [z,y,w,h,x=0] of rows){
  const cut=Math.min(w,h)*corner;
  const face=[[-w,h-cut],[-w+cut,h],[w-cut,h],[w,h-cut],[w,-h+cut],[w-cut,-h],[-w+cut,-h],[-w,-h+cut]].map(([a,b])=>[x+a,y+b,z]);
  if(!last){
   for(let j=1;j<7;j++)points.push(...face[0],...face[j],...face[j+1]);
  }else for(let j=0;j<8;j++){
   const k=(j+1)%8;
   points.push(...last[j],...face[k],...last[k],...last[j],...face[j],...face[k]);
  }
  last=face;
 }
 for(let j=1;j<7;j++)points.push(...last[0],...last[j+1],...last[j]);
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
 return add(parent,g,mat(color,lit),0,0,0);
}
// Wires, piping and trim become part of the owning mesh during baking.
function pipe(p,c,path,r,lit=false,n=12){
 const spline=new T.CatmullRomCurve3(path.map(x=>new T.Vector3(...x)));
 return add(p,new T.TubeGeometry(spline,n,r,6,false),mat(c,lit),0,0,0);
}

export {sweep,pipe,finishMaterial,dark,metal,coal,cream,hot,mint,boxGeo,sphereGeo,geo,mat,add,group,block,ball,cylinder,hoop,rod,bake,shadow,sign,panel};

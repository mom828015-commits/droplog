// Geometry of the current training target. Both the skinned rig and collision
// volumes use these joint positions in metres. Local +Z faces the player.
import {clamp,mix} from './controls.js';
export const bodyNames=['白模 · 标准','白模 · 轻型','白模 · 重装','白模 · 轮换','旧版机甲'];
export const bodies=[
 {h:1.82,width:1,mass:1,female:false},
 {h:1.67,width:.88,mass:.88,female:true},
 {h:1.98,width:1.21,mass:1.22,female:false},
 null,{h:1.86,width:1,mass:1.03,female:false}
];
// Maps [bone, joint] pairs into anatomical regions. Head, upper body and
// lower body have distinct damage multipliers. The weapon is not a collider.
export const zones=[
 [21,22,.124,2],[5,5,.094,1],[2,4,.155,1],[4,23,.184,1],[1,2,.154,1],
 [1,15,.128,1],[1,18,.128,1],
 [7,8,.094,1],[11,12,.094,1],[8,9,.079,1],[9,10,.066,1],[12,13,.079,1],[13,14,.066,1],
 [15,16,.097,3],[16,17,.072,3],[17,24,.069,3],[18,19,.097,3],[19,20,.072,3],[20,25,.069,3]
];
export function allocate(b,c){
 b.outfit=c.outfit||0;
 b.body=c.body===3?((b.id-1)%3):c.body;
 const form=bodies[b.body]||bodies[0];
 b.build=form;b.size=b.plate?1:form.h/1.82;b.wide=form.width;b.thick=form.mass;
 b.skeleton=new Float32Array(26*3);
 b.face=0;b.cw=1;b.sw=0;b.extra=0;b.lastCenter=0;
}
function joint(j,i,x,y,z){j[3*i]=x;j[3*i+1]=y;j[3*i+2]=z}
export function place(b,eyeX,eyeZ,dt=0){
 // Ignore cosmetic gait bob when deriving the vertical tracking velocity.
 // Only jumping, falling and changing stance move the reference height.
 const old=b.referenceHeight;
 if(b.plate){b.center=b.headY=b.y+.52;b.lean=0;b.headX=0;b.hr=.295;b.halfY=.32;b.halfX=.32;b.mid=b.center;b.cv=0;return}
 const h=b.size,w=b.wide,j=b.skeleton;
 const walking=Math.min(1,Math.abs(b.vx)*.225),phase=b.phase||0;
 const duck=b.duck||0,dip=.495*duck,air=clamp(b.y*2,0,1);
 const bounce=Math.sin(phase*2)*walking*.018-air*.058;
 const lean=clamp(b.vx*.017,-.099,.099)*w;
 const sway=lean*.33+Math.sin(phase)*walking*.018;
 const hips=(.926+bounce-dip*.89)*h;
 const chest=hips+(.378-.057*duck)*h;
 const neck=chest+(.214-.042*duck)*h,skull=neck+.079*h;
 const z=duck*.12,hipZ=-.048-z*.68;
 b.face=Math.atan2(eyeX-b.x,eyeZ-b.z);
 b.cw=Math.cos(b.face);b.sw=Math.sin(b.face);
 b.lean=lean;
 joint(j,0,0,0,0);
 joint(j,1,sway,hips,hipZ);
 joint(j,2,mix(sway,lean,.26),mix(hips,chest,.32),hipZ*.6);
 joint(j,3,mix(sway,lean,.48),mix(hips,chest,.62),hipZ*.18);
 joint(j,4,mix(sway,lean,.73),chest,.002+z*.39);
 joint(j,5,lean,neck,.008+z);
 joint(j,6,lean,skull,.058+z);
 joint(j,21,lean,skull+.051*h,.062+z);
 joint(j,22,lean,skull+.119*h,.039+z);
 joint(j,23,lean*.92,neck-.09*h,.021+z*.78);
 for(let s=-1;s<=1;s+=2){
  const left=s===1,base=left?7:11,leg=left?15:18;
  const wave=Math.sin(phase)*s,roll=Math.cos(phase)*s;
  const shoulderX=lean*.94+s*.203*w,shoulderY=neck-h*(left?.066:.045);
  const shoulderZ=z*.9+(left?.048:-.078);
  joint(j,base,lean*.87+s*.041*w,neck-.035*h,z*.88);
  joint(j,base+1,shoulderX,shoulderY,shoulderZ);
  const elbowX=lean*.8+(left?.252:-.304)*w;
  joint(j,base+2,elbowX,chest+h*(left?-.033:-.06),z+(left?.226:.025)+.021*wave*walking);
  joint(j,base+3,lean+(left?.006:-.102)*w,chest+h*(left?.061:.081),z+(left?.396:.214));
  const hipX=sway+s*.11*w;
  const footX=s*(.153+duck*.057)*w+wave*walking*.196;
  const footY=h*(.095+walking*.125*Math.max(0,roll)+air*(left?.31:.162));
  const footZ=-.04+s*(.147+duck*.053)+walking*roll*.045+air*(left?.09:-.086);
  const hi=hips+.02*h,dx=footX-hipX,dy=footY-hi,dz=footZ-hipZ;
  const L=Math.max(.02,Math.hypot(dx,dy,dz));
  const bend=Math.sqrt(Math.max(.0001,(.451*h)**2-(L*.5)**2));
  const kx=s*.38,ky=.11,kz=1,along=(kx*dx+ky*dy+kz*dz)/(L*L);
  const px=kx-dx*along,py=ky-dy*along,pz=kz-dz*along;
  const ik=bend/Math.max(.03,Math.hypot(px,py,pz));
  joint(j,leg,hipX,hi,hipZ);
  joint(j,leg+1,(hipX+footX)/2+px*ik,(hi+footY)/2+py*ik,(hipZ+footZ)/2+pz*ik);
  joint(j,leg+2,footX,footY,footZ);
  joint(j,left?24:25,footX+.017*s,footY-.024*h,footZ+.14*h);
 }
 b.headX=lean;b.headY=b.y+skull+.09*h;b.hr=.124*b.thick;
 b.center=b.y+chest+.004*h;b.mid=(b.headY+b.hr+b.y)*.5;
 b.halfY=(b.headY+b.hr-b.y)*.5;b.halfX=.323*w;
 b.referenceHeight=b.y+(1.308-(.495*.89+.057)*duck)*h;
 b.cv=dt>.00001&&old!==undefined?clamp((b.referenceHeight-old)/dt,-8,8):0;
}
// Ray-capsule first-entry parameter. Input ray is unit length, returned t is
// physical metres along the ray. This catches fast shots between physics ticks.
function ball(ox,oy,oz,dx,dy,dz,r){
 const b=ox*dx+oy*dy+oz*dz,c=ox*ox+oy*oy+oz*oz-r*r;
 if(c<=0)return 0;
 const h=b*b-c;
 return h<0||b>=0?Infinity:-b-Math.sqrt(h);
}
function capsule(p,i,k,x,y,z,dx,dy,dz,r){
 i*=3;k*=3;
 const a=x-p[i],b=y-p[i+1],c=z-p[i+2];
 const u=p[k]-p[i],v=p[k+1]-p[i+1],w=p[k+2]-p[i+2],l=u*u+v*v+w*w;
 if(l<1e-8)return ball(a,b,c,dx,dy,dz,r);
 const m=dx*u+dy*v+dz*w,n=a*u+b*v+c*w;
 const A=l-m*m,B=l*(a*dx+b*dy+c*dz)-n*m,C=l*(a*a+b*b+c*c-r*r)-n*n;
 let best=Infinity;
 if(n>=0&&n<=l&&C<=0)return 0;
 const H=B*B-A*C;
 if(H>=0&&A>1e-8){
  const t=(-B-Math.sqrt(H))/A,y0=n+t*m;
  if(t>=0&&y0>=0&&y0<=l)best=t;
 }
 if(n<r*Math.sqrt(l)||m<0)best=Math.min(best,ball(a,b,c,dx,dy,dz,r));
 if(n>l-r*Math.sqrt(l)||m>0)best=Math.min(best,ball(a-u,b-v,c-w,dx,dy,dz,r));
 return best;
}
export function ray(b,x,y,z,dx,dy,dz,max=200,padding=0){
 const X=x-b.x,Y=y-b.y,Z=z-b.z;
 if(b.plate){
  const t=ball(X,Y-.52,Z,dx,dy,dz,.295+padding);
  return t<=max?{zone:2,t}:null;
 }
 const px=X*b.cw-Z*b.sw,pz=X*b.sw+Z*b.cw;
 const ux=dx*b.cw-dz*b.sw,uz=dx*b.sw+dz*b.cw;
 if(Math.abs(pz)>max+.72||Y<-.2-max||Y>2.24+max||pz>0&&uz>=0&&pz>.65)return null;
 let best=Infinity,zone=0;
 for(let i=0;i<zones.length;i++){
  const row=zones[i];
  const t=capsule(b.skeleton,row[0],row[1],px,Y,pz,ux,dy,uz,row[2]*b.thick+padding);
  if(t<best&&t<=max){zone=row[3];best=t}
 }
 return zone?{zone,t:best}:null;
}

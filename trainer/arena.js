import * as T from './three.module.min.js';
import {rad,clamp,mix} from './controls.js';
import {defaults} from './controls.js';
import {allocate,place} from './anatomy.js';
import {viewport,projectedFov} from './sights.js';
import {Viewmodel,inspectModel} from './hardware.js';
import {createSuit} from './rig.js';
import {barrier} from './mastery.js';
import {dark,metal,coal,cream,hot,mint,boxGeo,sphereGeo,geo,mat,add,group,block,ball,cylinder,hoop,rod,bake,shadow,sign,panel,pipe,details} from './art.js';
const v=new T.Vector3(),dir=new T.Vector3();
function sightBlock(scene){
 const {half,height:h,depth:d,z}=barrier;
 const cover=group(scene,0,0,z),front=d*.5;
 block(cover,0x1e3540,0,h*.5,0,2*half,h,d);
 for(const s of [-1,1]){
  block(cover,0x344951,s*.355,h*.5,front,.63,h-.15,.006);
  block(cover,hot,s*(half-.04),h*.5,front,.025,h-.1,.01,0,0,0,true);
  for(let i=0;i<7;i++)
   block(cover,metal,s*.355,.18+i*.29,front+.004,.61,.008,.006);
  for(let i=0;i<3;i++)for(const j of [-1,1])
   block(cover,i===2?mint:cream,s*(.29+i*.104),1.39+j*.039,front+.012,.024,.111,.008,0,0,-s*j*.68,true);
 }
 block(cover,mint,0,1.39,front,.012,.49,.008,0,0,0,true);
 return bake(cover);
}
// The dome and the small specular contribution on the view model share one
// offline panorama. A centred dome cannot move or change apparent size on ADS.
function sky(scene){
 const dome=new T.Mesh(new T.SphereGeometry(336,40,22),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{panorama:{value:details('day')}},
  vertexShader:'varying vec3 world;void main(){world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+cameraPosition,1.);}',
  fragmentShader:`varying vec3 world;
   uniform sampler2D panorama;
   void main(){
    vec3 d=normalize(world);
    vec2 p=vec2(.501+atan(d.x,-d.z)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989);
    vec3 c=texture2D(panorama,p).rgb;
    c=mix(c*vec3(.82,1.02,1.06),vec3(.82,.775,.69),1.-smoothstep(-.045,.215,d.y));
    c+=vec3(.042,.058,.062);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}));
 dome.frustumCulled=false;dome.renderOrder=8;scene.add(dome);
}
// The decks, edge inlays, seam shadows, recessed fasteners and anti-slip
// tread use world metres. Filtering by screen footprint avoids distant crawl.
function deck(scene){
 const floor=new T.Mesh(new T.PlaneGeometry(38.3,238),new T.ShaderMaterial({
  uniforms:{dustMap:{value:details('paving')},wearMap:{value:details('alloy')}},
  vertexShader:`varying vec2 xy;
   void main(){
    xy=(modelMatrix*vec4(position,1.)).xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 xy;
   uniform sampler2D dustMap;uniform sampler2D wearMap;
   float edge(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,x);}
   void main(){
    float x=abs(xy.x),z=xy.y,dist=length(xy-cameraPosition.xz);
    float fade=1.-smoothstep(34.,106.,dist);
    float light=texture2D(dustMap,xy*.106).g;
    float wear=texture2D(wearMap,xy*.36).g;
    float haze=1.-exp(-dist*dist*.000027);
    vec2 d=max(fwidth(xy),vec2(.0015));
    float blur=min(.085,d.y+.002);
    vec2 cell=abs(mod(xy+vec2(2.08,1.25),vec2(4.16,4.5))-vec2(2.08,2.25));
    vec2 seam=vec2(2.08,2.25)-cell;
    float outer=smoothstep(1.96,2.07,x);
    float side=smoothstep(6.13,6.27,x);
    vec3 base=mix(vec3(.415,.405,.362),vec3(.17,.204,.218),outer);
    base=mix(base,vec3(.286,.288,.266),side*.74);
    base*=clamp(.535+light*.798+wear*.14,.57,1.35);
    float line=min(seam.x,seam.y);
    float stud=length(seam-vec2(.141,.126));
    float lane=edge(seam.x,.098,d.x);
    vec3 steel=vec3(.091,.111,.114)*(.32+.84*wear);
    base=mix(base,steel,.91*max(lane,edge(seam.y,.08,blur)*fade));
    float rim=max(edge(abs(seam.x-.114),.014,d.x),edge(abs(seam.y-.11),.012,blur)*fade);
    base+=vec3(.205,.169,.112)*rim*fade;
    base*=1.-.61*max(edge(line,.017,blur)*fade,edge(stud,.037,blur)*fade);
    base+=vec3(.26)*edge(stud,.014,blur)*fade;
    float insert=(1.-smoothstep(1.23,1.27,cell.x))*(1.-smoothstep(1.68,1.745,cell.y));
    vec2 grooves=mod(xy*vec2(10.,8.),1.)-.5;
    float dots=(1.-smoothstep(.174,.335,length(grooves)))*(1.-smoothstep(.016,.071,d.y));
    base*=1.-insert*(.161+.226*dots);
    base=mix(base,vec3(.03,.66,.58),edge(abs(x-1.976),.017,d.x)*.73*fade);
    float hazard=step(.55,fract((x+z*.45)*1.75));
    base=mix(base,mix(steel,vec3(.75,.45,.083),hazard),edge(abs(x-5.97),.084,d.x)*.74*fade);
    // Broad shadows from the rail and the overhanging service bays.
    float sideShade=smoothstep(11.93,14.51,x);
    float beam=abs(mod(z+xy.x*.368+3.,13.)-6.5);
    float shade=smoothstep(3.7,5.6,x)*(.45+.43*sideShade)*edge(beam,1.55,.37);
    shade=max(shade,smoothstep(14.82,16.63,x));
    base*=mix(vec3(1.),vec3(.38,.48,.59),shade);
    vec3 c=mix(base,vec3(.676,.67,.626),haze);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`}));
 floor.rotation.x=-Math.PI*.5;floor.position.set(0,-.002,-107);scene.add(floor);
}
function terrain(root){
 let seed=17;const ran=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const mesa=group(root);
 // Stepped, fractured silhouettes. Keep the near rock out of the full 200 m lane.
 for(let layer=0;layer<3;layer++){
  const n=64;
  for(let i=0;i<n;i++){
   const ang=2*Math.PI*i/n,cs=Math.cos(ang),sn=Math.sin(ang);
   const depth=cs<-.65,rad=(depth?283-layer*14:151-layer*33)+ran()*16;
   const t=depth?Math.max(.41,Math.abs(sn)*2.23):1;
   const h=(39+18*Math.cos(i*.69)+ran()*22)*(1-layer*.238)*t;
   const x=sn*rad,z=cs*rad;
   const w=rad*.074+ran()*5;
   const colors=layer===0?[0x697c89,0x788690,0x80929a]:layer===1?[0xa07762,0xa17561,0xb79077]:[0x885b46,0x97593b,0xb4774f];
   const tint=colors[i%3];
   const r=cylinder(mesa,tint,x,h*.44-11,z,w*.75,w*1.49,h*.95+21,6,(ran()-.4)*.2,ang+ran()*.3,(ran()-.4)*.24);
   r.scale.z=.77;
   if(layer===0)continue;
   for(let j=0;j<3;j++){
    const off=7+ran()*6;
    const span=w*(.68-j*.11);
    const edge=cylinder(mesa,j===2?colors[(i+1)%3]:tint,x-cs*j*2-sn*off,h*(.32+j*.17)-6,z+sn*j*2-cs*off,span*.84,span,h*.36,5,(ran()-.48)*.24,ang+.18,(ran()-.5)*.21);
    edge.scale.z=.73;
   }
  }
 }
 bake(mesa,'stone');
}
function truss(p){
 // Paired service bays on both sides. Nothing inside the target travel envelope.
 const brass=0xe39b48;
  // Rail packs and narrow lamp brackets above the line.
  for(let i=-3;i<=3;i++){
   const x=i*2.49;
   block(p,0x40515b,x,17.55,-34,1.87,.5,2.33);
   block(p,coal,x,15.45,-33.87,1.53,.45,1.61);
   if(i%2===0)block(p,0xe4ffea,x,15.17,-33.18,1.2,.19,.34,0,0,0,true);
  }

 for(const k of [-1,1]){
  for(let j=0;j<7;j++){
   const z=.8-j*13;
   block(p,0x454948,k*20,3.13,z-6.26,1.9,6.05,10.55);
   block(p,0x19272f,k*18.98,3.15,z-6.26,.36,4.9,8.91);
   block(p,0x2c383d,k*18.61,3.39,z-6.26,.53,3.06,8.61);
   for(let n=0;n<5;n++){
    block(p,n===4?0xb69a73:0x565656,k*18.32,2.32+n*.47,z-6.26,.092,.284,7.9);
    block(p,coal,k*18.198,2.123+n*.47,z-6.26,.08,.059,8.7);
   }
   for(const s of [-1,1]){
    block(p,dark,k*18.27,3.7,z-6.26+4.27*s,.55,5.17,.47);
    block(p,0xd3ccc0,k*17.955,3.44,z-6.26+4.27*s,.13,4.77,.21);
    block(p,0xffecaf,k*17.81,5.23,z-6.26+3.65*s,.26,.11,1.51,0,0,0,true);
    block(p,0x57626a,k*17.68,6.61,z+s*1.46,.78,2.63,.18,0,0,-.145*k);
    block(p,0x1f272d,k*16.99,5.39,z+s*1.1,.074,3.99,.11);
    for(let m=0;m<4;m++)block(p,m===3?brass:0x697986,k*16.914,2.54+m*.535,z+.71*s,.095,.124,.49);
   }
   block(p,coal,k*18.2,5.967,z-6.26,2.59,.47,12.77);
   block(p,0x93462b,k*16.98,6.36,z-6.26,.262,.37,12.72);
   block(p,trimPaint,k*17.051,4.5,z,1.24,5.95,2.22,0,0,-.083*k);
   block(p,0x314250,k*16.84,4.03,z,.88,4.81,1.62,0,0,-.083*k);
   block(p,coal,k*16.26,3.69,z,.145,2.46,1.34,0,0,-.083*k);
   block(p,0xff8441,k*16.18,4.9,z,.086,.093,1.084,0,0,-.083*k,true);
   for(let m=0;m<6;m++)block(p,metal,k*16.09,2.88+m*.293,z,.19,.124,1.17,0,0,-.083*k);
   for(const y of [6.92,7.34])block(p,0xc3c5bd,k*17.35,y,z-6.51,.056,.056,10.9);
   for(let i=0;i<6;i++)block(p,gunPaint,k*17.35,6.94,z-1.5-i*1.98,.102,.98,.115);
   for(let j=0;j<3;j++)block(p,0x956c4f,k*16.8,6.07+j*.31,z,1.2,.145,1.7);
   if(j<5)for(const h of [8.46,8.89])pipe(p,0x172730,[[18*k,h,z],[17.78*k,h-.89,z-6],[18*k,h,z-13]],.044,false,10);
  }
  for(let n=0;n<10;n++){
   const z=-1.5-n*8.85;
   block(p,0x16252a,k*16.54,1.07,z,.35,1.69,8.66);
   block(p,0x786754,k*16.146,.734,z,.63,1.412,8.49);
   block(p,0x8e8271,k*16.12,1.501,z,.65,.16,8.47);
   block(p,coal,k*15.79,.74,z,.13,1.15,8.21);
   block(p,0x35484d,k*15.65,.77,z,.23,1.01,7.97);
   block(p,0x999684,k*15.48,1.27,z,.12,.085,8.16);
   for(let m=0;m<4;m++)rod(p,metal,[k*15.54,.213,z-4.02+m*2.01],[k*15.54,1.17,z-2.08+m*2.01],.14,.072);
  }
 }
}
const gunPaint=0x2a383f,trimPaint=0x98664c;

function runway(scene){
 const p=group(scene);deck(scene);truss(p);
 block(p,0x41515b,0,-.29,-108,39,.52,254);
 for(let n=0;n<7;n++){
  const z=-95-n*20;
  for(const s of [-1,1]){
   block(p,metal,s*17.8,1.4,z,1.8,3,19.9);
   block(p,hot,s*17.8,2.13,z,1.85,.27,16);
   block(p,n%2?hot:cream,s*10.41,.014,z,.12,.013,19.92);
   block(p,dark,s*16.83,3,z,.46,6,.9);
   block(p,mint,s*16.5,5.6,z,.23,.18,.82,0,0,0,true);
  }
 }
 // Broad forward markings, dash spacing and distance plates use world metres.
 for(const s of [-1,1]){
  for(const x of [6.24,10.43,16.4]){
   block(p,x>15?hot:0xc8ccbd,s*x,.004,-37,x>15?.25:.052,.01,100);
  }
  for(let i=0;i<44;i++){
   const z=7.5-2*i;
   block(p,0xf5ddad,s*2.36,.011,z,.24,.012,.044);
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
 for(const metres of [5,10,15,20,30,40,50,60,70,80,100,120,150,200]){
  const z=-metres;
  for(const s of [-1,1]){
   block(p,0x9ab5bd,s*6,.009,z,5.65,.012,.05);
   block(p,0x354852,s*10.75,.012,z,2.65,.014,.95);
   sign(scene,'/ '+String(metres).padStart(2,'0')+' M',s*10.75,.023,z,2.3,.78,'#e9efe7','#364957',0,-Math.PI/2);
  }
 }
 sign(scene,'P U L S E    /    0 1',0,.024,-3.16,2.2,.49,'#39434a','#0000',0,-Math.PI/2);
 for(const s of [-1,1]){
  for(let i=0;i<4;i++)block(p,0xff713d,s*(.55+i*.64),.01,-1.3,.45,.015,.066,0,s*.35);
  block(p,hot,s*3.9,.017,.07,2.1,.012,.12);
 }
 // Walls stop beyond all interactive targets, keeping the sight line honest.
 for(let i=-4;i<=4;i++){
  block(p,0x344957,i*4.25,3.6,-226,4.17,7.3,1.8);
  block(p,0x233440,i*4.25,6,-224.98,3.9,.9,.44);
  block(p,hot,i*4.25,.85,-225,3.6,.34,.7);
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
 bake(p,'field');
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
 bake(arc,'field');bake(p,'field');return wind;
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


function actor(scene){
 let current=null,legacy=null;
 const variants=[];
 return {pose(t,time,camera,menu=false){
  if(!t?.live){current?.show(false);legacy?.pose(null,time,camera);return}
  if(t.body===4||t.plate){
   current?.show(false);
   legacy=legacy||robot(scene);legacy.pose(t,time,camera,menu);
   return;
  }
  legacy?.pose(null,time,camera);
  const style=t.body+3*t.outfit,next=variants[style]||(variants[style]=createSuit(scene,t.body,t.outfit));
  if(current!==next)current?.show(false);
  current=next;current.pose(t,time,camera,menu);
 }};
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
  this.s=new T.Scene();this.s.fog=new T.FogExp2(0xb9c5cb,.0063);
  this.cam=new T.PerspectiveCamera(72,1,.037,410);
  this.held=new T.Scene();this.hand=new T.PerspectiveCamera(60,1,.015,8);
  lamp(this.s);lamp(this.held);sky(this.s);terrain(this.s);runway(this.s);this.wind=horizon(this.s);
  this.guys=[actor(this.s),actor(this.s),actor(this.s)];
  this.viewModel=new Viewmodel(this.held);this.config=defaults;
  this.preview={id:1,live:true,x:.83,y:0,z:-1.87,phase:0,duck:0,vx:0,flash:0};
  allocate(this.preview,this.config);
  this.bits=[];this.idx=0;
  for(let i=0;i<60;i++){
   const piece=block(this.s,i%2?0xffc258:0xff723b,0,0,0,.025,.025,.035,0,0,0,true);piece.visible=false;
   this.bits.push({piece,t:0,vel:new T.Vector3()});
  }
  this.scale=1;this.hadZoom=0;
  this.size(1,false);
 }
 size(quality,menu,extra=1,config=this.config){
  this.config=config;
  const V=viewport(menu?defaults:config,innerWidth,innerHeight,devicePixelRatio,menu?2800000:9500000);
  this.w=V.w;this.h=V.h;this.box=V;
  Object.assign(this.el.style,{left:V.left+'px',top:V.top+'px',width:V.w+'px',height:V.h+'px'});
  const use=menu?.86:1;
  const q=config.res&&!menu?[.7,1,1,1][quality]:Math.min(1,[.73,1,1.25,1.75][quality]/devicePixelRatio);
  const width=Math.max(2,Math.round(V.rw*extra*q*use)),height=Math.max(2,Math.round(V.rh*extra*q*use));
  this.scale=width/V.w;
  this.r.setPixelRatio(1);this.r.setSize(width,height,false);
  this.cam.aspect=this.hand.aspect=V.aspect;this.hand.updateProjectionMatrix();this.cam.updateProjectionMatrix();
  return V;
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
 releaseInspect(){
  this.display?.dispose();this.display=null;
 }
 inspect(canvas,gun,optic,turn=0){
  if(!this.bench){
   this.bench=new T.Scene();lamp(this.bench);
   this.lens=new T.OrthographicCamera(-1,1,1,-1,.02,20);
   this.lens.position.set(0,0,4);
  }
  if(this.display?.key!==gun+'/'+optic){
   this.releaseInspect();this.display=inspectModel(this.bench,gun,optic);
  }
  const {root,s}=this.display,cam=this.lens;
  root.rotation.set(.095,Math.PI*.5-.36+turn,-.066,'ZXY');
  const r=this.r,asp=canvas.width/canvas.height;
  const height=Math.max(s.y+s.z*.09,(s.z+s.x*.5)/asp)*.55;
  cam.left=-height*asp;cam.right=height*asp;cam.top=height;cam.bottom=-height;
  cam.updateProjectionMatrix();
  r.setClearColor(0x12242e);r.clear();r.render(this.bench,cam);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(this.el,0,0,canvas.width,canvas.height);
  r.setClearColor(0x546978);
 }
 draw(game,time,dt){
  const r=this.r,cam=this.cam;
  const peek=!!game?.lesson?.cover;
  if(peek&&!this.cover)this.cover=sightBlock(this.s);
  if(this.cover)this.cover.visible=peek;
  for(let i=0;i<this.wind.length;i++)this.wind[i].rotation.z+=dt*(.15+.018*i);
  if(game){
   cam.position.set(game.mx,game.eye,game.mz);
   cam.rotation.set(game.pitch,-game.yaw,-game.vx*.0019,'YXZ');
   cam.fov=projectedFov(game.c,game.lens.ratio(game.zoom));
   this.s.fog.density=game.base>72?.00236:.00455;
   this.guys.forEach((o,i)=>o.pose(game.targets[i],time,cam.position));
  }else{
   const t=time*.42;this.s.fog.density=.0072;
   // A live view of the same range and rig at the menu, without a flat image.
   cam.position.set(.42+.11*Math.sin(t),1.27+.035*Math.cos(t*.86),.75);
   cam.fov=44;cam.lookAt(-.64,1.03,-4);
   const f=this.preview,id=this.config.body===3?0:this.config.body;
   if(f.body!==id||f.outfit!==this.config.outfit)allocate(f,this.config);
   f.phase=t;f.x=.78+.03*Math.cos(t);place(f,cam.position.x,cam.position.z);
   this.guys.forEach((o,i)=>o.pose(i===0?f:null,time,cam.position,true));
  }
  for(const b of this.bits)if(b.piece.visible){
   b.t-=dt;if(b.t<0||!game){b.piece.visible=false;continue}
   b.vel.y-=dt*12;b.piece.position.addScaledVector(b.vel,dt);b.piece.rotation.x+=dt*10;b.piece.rotation.y+=dt*12;
  }
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  r.clear();r.render(this.s,cam);
  if(!game)return;
  this.viewModel.draw(game,time);
  r.clearDepth();r.render(this.held,this.hand);
 }
}

import {cladding,hardwareDetail,tooling} from './foundry.js';
// Original range hardware. The display names are training references only.
// No commercial model, texture, sound, animation or silhouette is embedded.
import * as T from './three.module.min.js';
import {add,mat,geo,group,block,ball,hoop,cylinder,panel,rod,bake as merge,pipe,sweep,sign,dark,coal,metal,cream,hot,mint} from './art.js';
import {clamp,mix} from './controls.js';
import {isLong,mag} from './sights.js';
import {catalog} from './catalog.js';
const bake=o=>merge(o,'alloy');
const silver=0x80989c,deep=0x13212c,steel=0x455665,chalk=0xe6e7d8,orange=0xff673c;
const parts=[
// chassis length, receiver half-width, tube, paint, pattern, clip style
 [.395,.046,.11,0xc59a50,1,1],[.53,.049,.148,0x399eac,2,2],[.561,.055,.164,0xcb8745,4,0],[.25,.052,.091,0xf2e7cc,3,3],
 [.519,.058,.175,0xd9a540,5,2],[.556,.061,.16,0xbad933,6,4],[.56,.051,.147,0xa6bcb9,3,1],[.565,.061,.212,0x5878d3,7,4],
 [.362,.051,.094,0xeba339,4,1],[.415,.052,.073,0xc15448,2,2],[.406,.055,.103,0xa6bd7c,6,1],[.411,.047,.098,0x44bcbb,7,4],
 [.604,.067,.22,0x7cbd93,7,5],[.618,.071,.17,0xdf6546,6,4],[.597,.066,.22,0xbb843c,5,5],[.632,.066,.253,0xc4c4b9,2,5],
 [.579,.047,.176,0x778d9b,2,2],[.629,.066,.215,0x40b2b3,7,4],[.572,.043,.276,0xb66742,5,0],[.362,.046,.121,0x50b1c8,6,0],
 [.678,.049,.298,0xcfced4,2,2],[.724,.052,.35,0x8894d3,3,1],[.698,.071,.226,0x46d4c3,7,4],[.739,.068,.394,0xcb6135,5,3],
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
function gauntlet(parent,x,y,z,forward=false,off=false,gun=-1){
 const p=group(parent,x,y,z),s=off?-1:1;
 const v=forward?-1:s;
 limb(p,0x1c2a34,v*.137,-.296,.204,v*.019,-.023,0,.098,.058);
 limb(p,0x36383f,v*.101,-.17,.116,v*.056,-.061,.039,.081,.062);
 limb(p,deep,v*.092,-.14,.094,v*.085,-.128,.087,.084,.081);
 limb(p,0x92745a,v*.075,-.085,.055,v*.064,-.071,.043,.071,.069);
 for(let n=0;n<5;n++){
  const k=n*.011;
  limb(p,n===1?0xa69f93:0x252832,v*(.076+k*.58),-.092-k,.065+k*.53,v*(.079+k*.58),-.096-k,.067+k*.53,.073+k*.16,.073+k*.16);
 }
 if(forward){
  const glove=gun===5||gun===0?0x3c6073:0xb0a89f,patch=gun===5||gun===0?0x1a789c:0x67544f;
  if(gun===5||gun===0){
   for(let i=0;i<4;i++)panel(p,i===2?0x378fcc:0x284561,-.098,-.082+i*.014,.065,.022,.017,.084,.004,.42,.17,-.33);
   limb(p,0x37474e,-.119,-.104,.081,-.104,-.093,.075,.064,.062);
   limb(p,0xa2aab3,-.106,-.099,.079,-.105,-.09,.07,.065,.064);
  }
  // Curved cuff, knuckle guards and tapered thumb on the support hand.
  limb(p,glove,-.132,-.116,.083,-.098,-.059,.051,.05,.041);
  limb(p,glove,-.098,-.059,.051,-.074,.031,.018,.041,.033);
  limb(p,0x5f5650,-.093,-.046,.046,-.089,-.029,.039,.043,.042);
  panel(p,0x584f44,-.088,-.012,.060,.053,.078,.026,.008,.38,-.076,-.24);
  for(let j=0;j<3;j++)panel(p,j===0?0xc78554:0x847463,-.087,-.001-.013*j,.073,.041,.007,.009,.002,.31,0,-.25);
  limb(p,patch,-.074,.03,.017,-.062,.068,-.013,.031,.02);
  ball(p,glove,-.072,.035,.014,.033,.034,.031);
  for(let j=0;j<3;j++)panel(p,j?glove:patch,-.122-j*.008,-.076-j*.023,.077+j*.017,.038,.022,.049,.006,-.34,.055,-.26);
  pipe(p,0xdac7ab,[[-.121,-.052,.061],[-.144,-.105,.113],[-.17,-.152,.146]],.0022);
 }
 ball(p,dark,0,0,0,.056,.067,.055);
 panel(p,0x354957,-.035*v,.011,-.013,.077,.073,.084,.014,-.3,.07,.49*v);
 for(let i=0;i<4;i++){
  const dx=forward?.008:-.029*s;
  panel(p,deep,dx,forward?.043:.039-i*.021,forward?-.043+i*.025:-.054,.088,.017+Number(forward)*.042,.02+Number(!forward)*.011,.006,0,0,forward?.13:0);
  panel(p,steel,forward?-.039:.015,forward?.042:.039-i*.02,forward?-.041+i*.025:-.07,.021,.015,.019,.004);
 }
 panel(p,coal,forward?-.042:.027,.044,.031,.037,.046,.099,.011,-.32,-.17,-.19);
 if(forward){
  panel(p,gun===5?0x328fca:0xb5a393,-.084,-.047,.042,.019,.085,.112,.006,.31,.14,-.52);
  panel(p,gun===5?0x7cd9fb:0x9b504b,-.094,-.037,.061,.006,.009,.07,.001,.31,.14,-.52,true);
 }
 return merge(p,'suit');
}
function receiver(holder,i){
 const [len,r,tip,c,style,clip]=parts[i],w=catalog[i];
 const small=w.kind==='HG'||w.id==='mozambique',long=w.kind==='SR',double=[8,13,17,25,26].includes(i);
 const chassis=group(holder),front=-len-.148,muzzle=front-tip,back=-.061;
 const core=group(chassis),top=-.071,bottom=small?-.155:-.189,base=(top+bottom)*.5;
 const energy=style===6||style===7;
 const tint=energy?0x63ecd1:0xff8856;
 if(i===19){
  // Flexible split bow. String is driven by the draw phase.
  const handle=group(chassis),nock=group(chassis),strings=[];
  panel(handle,deep,.034,-.053,-.294,.142,.031,.064,.007);
  rod(handle,metal,[0,-.103,-.393],[.083,-.056,-.284],.02,.031);
  rod(handle,metal,[0,-.019,-.399],[.016,-.053,-.293],.015,.022);
  panel(handle,steel,.078,-.048,-.246,.088,.014,.095,.003);
  panel(handle,metal,0,-.067,-.394,.047,.286,.063,.013);
  for(const s of [-1,1]){
   rod(handle,coal,[0,.05*s,-.39],[.031,.204*s,-.431],.055,.076);
   rod(handle,c,[.031,.193*s,-.441],[.014,.394*s,-.314],.043,.075);
   rod(handle,silver,[.008,.392*s,-.319],[0,.502*s,-.178],.024,.032);
   cylinder(handle,coal,0,.499*s,-.178,.056,.056,.048,16,0,0,Math.PI/2);
   cylinder(handle,c,.025,.499*s,-.178,.034,.034,.015,16,0,0,Math.PI/2);
   const tip=new T.Vector3(.018,.499*s,-.172),end=new T.Vector3(.039,-.016,-.123);
   const string=rod(chassis,0xd9d1b3,tip.toArray(),end.toArray(),.0032,.0032);
   string.userData={tip,end};strings.push(string);
   for(const n of [-1,1]){
    cylinder(handle,metal,n*.024,.499*s,-.178,.045,.045,.012,20,0,0,Math.PI/2);
    cylinder(handle,0xd3a75d,n*.031,.499*s,-.178,.031,.031,.009,16,0,0,Math.PI/2);
    cylinder(handle,coal,n*.037,.499*s,-.178,.023,.023,.005,12,0,0,Math.PI/2);
    cylinder(handle,silver,n*.041,.499*s,-.178,.009,.009,.006,6,0,0,Math.PI/2);
   }
   for(let j=0;j<5;j++)panel(handle,j===0?c:steel,.028,(.215+j*.036)*s,-.42+j*.021,.088,.015,.072,.004,.42*s);
   pipe(handle,0x172b35,[[-.023,.086*s,-.386],[-.021,.215*s,-.388],[-.011,.361*s,-.28],[0,.494*s,-.155]],.006);
   rod(handle,0x91c9c0,[-.02,.498*s,-.182],[-.018,-.175*s,-.33],.0028);
   if(s===1)panel(nock,0x5a8e7c,.035,-.011,-.155,.007,.027,.061,.003,.026);
   if(s===1)panel(nock,0xd19453,.035,-.011,-.155,.024,.006,.062,.002);

  }
  tube(nock,metal,.036,-.011,-.418,.004,.626,9);
  cylinder(nock,c,.036,-.011,-.735,.018,.002,.078,8,-Math.PI/2);
  bake(handle);bake(nock);return {chassis,nock,strings,up:new T.Vector3(0,1,0),dir:new T.Vector3(),front:-.397,muzzle:-.736,small:false,bow:true,len:.375,r,base:-.093,clip:0};
 }
 const bolt=group(chassis,0,top-.003,-.172);
 cladding(core,bolt,i,r,base,front,small);
 hardwareDetail(core,i,r,base,bottom,front,muzzle,double,small);
 // Grip, trigger guard, magazine well, and moving bolt housing.
 panel(core,dark,0,bottom-.054,-.188,.058,.157,.087,.012,-.27);
 panel(core,coal,0,bottom-.044,-.229,.041,.017,.095,.004);
 panel(core,steel,0,bottom-.019,-.265,.044,.07,.019,.005,.253);
 cylinder(core,hot,-r-.013,base-.029,-.163,.013,.012,.016,12,0,0,Math.PI/2);
 if(clip===3&&small){
  cylinder(core,gunmetal(),0,base-.005,-.23,.083,.083,.121,12,Math.PI/2);
  for(let n=0;n<6;n++)tube(core,0xa48657,.059*Math.sin(n*Math.PI/3),base-.005+.059*Math.cos(n*Math.PI/3),-.22,.014,.111);
 }
 const bull=i===4||i===10;
 const clipZ=small?-.193:bull?-.056:i===18?-.126:i===14?-.308:style===5?-.125:-.334;
 const magazine=group(chassis,0,bottom,clipZ);
 tooling(core,magazine,i,r,base,front,muzzle,clip===5&&i!==14&&i!==15?5:0);
 if(i===14||i===15){
  panel(magazine,deep,0,-.073,0,.171,.192,.177,.017,-.057);
  panel(magazine,c,0,-.156,0,.182,.038,.186,.008);
  for(const k of [-1,1]){
   panel(magazine,metal,.085*k,-.083,0,.011,.113,.143,.003);
   for(let j=-2;j<=2;j++)panel(magazine,j?dark:c,.092*k,-.086,j*.024,.007,.084,.012,.002,.14);
  }
 }else if(clip===5){
  cylinder(magazine,dark,0,-.067,0,.11,.113,.179,16,0,0,Math.PI/2);
  cylinder(magazine,c,0,-.067,.092,.088,.088,.018,16,0,0,Math.PI/2);
  tube(magazine,steel,0,-.067,.105,.066,.023);
 }else if(i!==13&&clip&&(!small||clip===1)){
  const bend=bull?-.211:clip===2?.245:-.082;
  panel(magazine,steel,0,-.089,0,.071,.221,.109,.01,bend);
  panel(magazine,c,0,-.193,-.188*bend,.078,.03,.124,.006,bend);
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)panel(magazine,clip===4?mint:dark,s*.037,-.094,.026*(j-1)-bend*.08,.007,.128,.014,.002,bend,0,0,clip===4);
  }
 }
 if(!small&&clip&&clip!==5&&i!==13){
  panel(core,steel,0,bottom+.006,clipZ,.101,.067,.132,.011);
  for(const k of [-1,1]){
   panel(magazine,gunBlue,.037*k,-.143,-.143*(bull?-.211:clip===2?.245:-.082),.008,.033,.107,.003,.18);
   panel(magazine,c,.041*k,-.139,-.144*(bull?-.211:clip===2?.245:-.082),.003,.009,.067,.001,.18);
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
 bake(core);bake(magazine);bake(bolt);
 return {chassis,front,muzzle,small,bow:false,len,r,base,clip,magazine,bolt};
}
function gunmetal(){return 0x404b55}


// All visible parts are procedural. A depth-only pane keeps the forward rail
// out of the aperture. It affects the separately rendered hand pass only.
const paneMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide});
const ringKey=i=>i===15?8:i===3?9:i===5?10:i===6?11:i===13?12:i;
const riser=i=>[0,.013,.027,.072,.012,.012,.012,0,.030,.072,.012,.012,.012,.012,.016,.030,0][i]||0;
const gunBlue=0x192529,graphite=0x212a30,brass=0xbca476,ice=0x79dfed;
function slab(o,color,pts,z,d,bevel=.002){
 const sh=geo('range-plate/'+pts.flat().join('/')+'/'+d+'/'+bevel,()=>{
  const outline=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
  const q=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:bevel>0,bevelSegments:1,steps:1,bevelThickness:bevel,bevelSize:bevel});
  q.translate(0,0,-d/2);return q;
 });
 return add(o,sh,mat(color),0,0,z);
}
function rim(o,color,cut,glow=false){
 const shape=geo('range-rim/'+cut.flat().join('/'),()=>new T.LatheGeometry(cut.map(([r,z])=>new T.Vector2(r,z)),72));
 const m=add(o,shape,mat(color,glow),0,0,0);
 m.rotation.x=Math.PI/2;
}
function knob(o,x,y,z,r,side=false){
 const s=side?1:0,t=side?0:1;
 for(const [offset,rr,depth,color] of [[0,1.07,.4,coal],[.29,.95,.25,steel],[.67,1,.57,gunBlue],[1,.93,.13,metal],[1.08,.78,.09,graphite]]){
  cylinder(o,color,x+s*offset*r,y+t*offset*r,z,rr*r,rr*r,depth*r,24,0,0,-s*Math.PI/2);
 }
 for(let i=0;i<20;i++){
  const a=Math.PI*i*.1,m=Math.cos(a)*r,n=Math.sin(a)*r;
  panel(o,i===4?brass:metal,x+s*.65*r+t*m,y+t*.65*r+s*m,z+n,side?r*.50:.002,side?.002:r*.50,.003,0,side?a:0,side?0:-a);
 }
}
function sight(o,op,gun){
 const i=ringKey(op),mount=group(o,0,0,-.246);
 if(i===16)return mount;
 let pane=null;
 const circle=(radius,z)=>{pane=new T.Mesh(geo('aperture'+radius,()=>new T.CircleGeometry(radius,80)),paneMaterial);pane.position.z=z};
 const windowPane=(pts,z)=>{
  const shape=geo('pane'+pts.flat().join('/'),()=>new T.ShapeGeometry(new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))));
  pane=new T.Mesh(shape,paneMaterial);pane.position.z=z;
 };
 const pin=(x,y,z,r=.004)=>{
  tube(mount,deep,x,y,z,r*1.28,.003,12);
  tube(mount,silver,x,y,z+.002,r,.003,8);
  tube(mount,coal,x,y,z+.004,r*.54,.002,6);
 };
 if(i===7&&(gun===5||gun===13)){
  // Elevated open notch for the accumulator chassis.
  for(const k of [-1,1]){
   slab(mount,gunBlue,[[.024,-.03],[.028,.008],[.024,.009],[.026,.012],[.035,.011],[.036,-.036]].map(([x,y])=>[k*x,y]),.079,.025,.0015);
   panel(mount,0x828d86,k*.034,-.005,.094,.004,.021,.004,.001);
   panel(mount,ice,k*.027,.004,.094,.0015,.011,.001,.0004,0,0,0,true);
   panel(mount,steel,k*.042,-.019,-.166,.014,.031,.019,.003,0,0,k*-.26);
   pin(k*.031,-.023,.105,.0027);
  }
  panel(mount,coal,0,-.052,.064,.098,.069,.086,.005);
  for(let j=0;j<3;j++)panel(mount,graphite,0,-.027-j*.011,.109,.082,.009,.011,.002);
  panel(mount,0x71817e,0,-.018,.107,.076,.003,.007,.001);
  windowPane([[-.022,.015],[.022,.015],[.022,-.015],[-.022,-.015]],.086);
 }else if(i===7){
  // Rear notch and a separate forward blade.
  for(const s of [-1,1]){
   panel(mount,steel,s*(gun===3?.018:.024),-.018,.08,.015,.061,.022,.004,0,0,s*-.17);
   panel(mount,mint,s*(gun===3?.016:.022),-.001,.093,.009,.006,.003,.001,0,0,0,true);
  }
  panel(mount,metal,0,-.023,-.135,.012,.045,.018,.003);
  panel(mount,orange,0,-.004,-.124,.008,.014,.002,.001,0,0,0,true);
 }else if(i===0){
  // Narrow posts, low pedestal and a completely open upper field.
  for(const side of [-1,1]){
   const mirror=pts=>pts.map(([x,y])=>[side*x,y]);
   slab(mount,gunBlue,mirror([[.028,-.033],[.031,.014],[.027,.020],[.029,.0215],[.035,.017],[.039,-.030]]),.054,.014,.001);
   panel(mount,metal,side*.035,-.024,.041,.009,.016,.042,.002,0,0,-side*.16);
   rod(mount,0x788085,[side*.035,-.017,.063],[side*.033,.015,.063],.0022,.001);
   panel(mount,hot,side*.032,.008,.065,.0022,.007,.002,.0004,0,0,0,true);
   slab(mount,steel,mirror([[.001,-.030],[.030,-.024],[.039,-.031],[.001,-.037]]),.06,.018);
   rod(mount,ice,[side*.022,-.024,.072],[0,-.031,.072],.0015,.002,true);
   pin(side*.03,-.033,.071,.0023);
  }
  panel(mount,coal,0,-.044,.015,.092,.039,.103,.006);
  panel(mount,graphite,0,-.041,.071,.071,.013,.016,.003);
  for(let j=-7;j<=7;j++)panel(mount,j%3?metal:steel,j*.0037,-.042,.081,.0018,.007,.002,.0004);
  windowPane([[-.031,.022],[.031,.022],[.029,-.024],[0,-.03],[-.029,-.024]],.058);
 }else if(i===1||i===2){
  const tall=i===2,black=0x101a21;
  // Ribbed open bridge. The two upright rails sit at different depths.
  const a=tall?.091:.077,b=tall?.055:.041,z=tall?.067:.059,top=tall?.070:.052;
  for(const side of [-1,1]){
   const mirror=pts=>pts.map(([x,y])=>[side*x,y]);
   const points=mirror([[.047,-b],[a-.018,-b],[a,-b+.014],[a+.004,top-.025],[a-.009,top-.008],[a-.004,top],[a+.009,top],[a+.025,top-.028],[a+.026,-b+.008],[a-.008,-b-.019],[.047,-b-.018]]);
   slab(mount,graphite,points,z-.03,.048,.003);
   slab(mount,metal,points,z-.002,.004,.001);
   slab(mount,black,points,z+.003,.006,.001);
   slab(mount,0x35414a,mirror([[a+.009,top-.001],[a+.025,top-.028],[a+.026,-b+.008],[a+.02,-b+.011],[a+.016,top-.03],[a+.005,top-.009]]),z+.007,.001,.0007);
   rod(mount,0x697479,[side*(a+.011),top-.005,z+.009],[side*(a+.022),top-.029,z+.009],.0016,.001);
   const stripe=mirror([[a-.018,-b+.001],[a,-b+.014],[a+.004,top-.024]]);
   for(let j=0;j<2;j++){
    const [x,y]=stripe[j],[X,Y]=stripe[j+1];
    rod(mount,steel,[x,y,z+.007],[X,Y,z+.007],.006,.003);
    rod(mount,ice,[x,y,z+.009],[X,Y,z+.009],.0014,.002,true);
   }
   panel(mount,steel,side*(a+.012),.003,z-.043,.032,.055,.033,.005);
   pin(side*(a+.013),-b+.013,z+.009,.0038);
   pin(side*(a+.012),top-.033,z+.009,.0033);
  }
  if(tall)knob(mount,a+.028,-.016,z-.008,.038,true);
  else tube(mount,steel,-.099,-.012,.008,.019,.044);
  panel(mount,metal,0,-b-.02,.027,.15,.039,.093,.005);
  panel(mount,coal,0,-b-.018,z,.135,.033,.025,.004);
  panel(mount,0x102532,0,-b-.017,z+.015,.114,.02,.007,.003);
  for(let k=-2;k<3;k++)pin(.027*k,-b-.038,z+.01,.0037);
  for(const s of [-1,1]){
   panel(mount,steel,s*.057,-b-.018,z+.02,.003,.013,.003,0);
   panel(mount,tall?ice:orange,s*.045,-b-.019,z+.02,.01,.002,.003,0,0,0,0,true);
  }
  panel(mount,deep,0,-b-.045,.018,.143,.018,.11,.004);
  mount.userData.counter=new T.Vector3(0,-b-.017,z+.021);
  windowPane([[-a,top],[a,top],[a,-b+.014],[a-.018,-b+.001],[-a+.018,-b+.001],[-a,-b+.014]],z+.006);
 }else if(i===14||i===8){
  // Independent window radius for fixed and variable holographic sights.
  const rr=i===14?.059:.076;
  hoop(mount,graphite,0,0,.028,rr+.006,.0085);
  hoop(mount,coal,0,0,.052,rr+.004,.007);
  hoop(mount,steel,0,0,.054,rr+.008,.002);
  hoop(mount,deep,0,0,-.007,rr+.011,.01);
  panel(mount,graphite,0,-rr-.013,.015,.158,.036,.089,.006);
  for(const s of [-1,1]){
   panel(mount,steel,s*(rr+.007),-.013,.021,.013,rr*.76,.075,.003);
   pin(s*(rr+.006),-.008,.062,.004);
  }
  if(i===8)knob(mount,rr+.008,.011,.022,.022,true);
  circle(rr-.001,.048);
 }else if(i===9){
  // Paired power settings share the exact same circular housing.
  const ring=0x303a40;
  rim(mount,gunBlue,[[.111,.001],[.122,.008],[.129,.066],[.124,.085],[.112,.093],[.098,.089],[.096,.082],[.111,.001]]);
  rim(mount,steel,[[.118,.087],[.116,.092],[.113,.094],[.109,.094],[.109,.092],[.118,.087]]);
  rim(mount,coal,[[.112,.09],[.109,.096],[.101,.096],[.098,.09],[.099,.086],[.112,.09]]);
  hoop(mount,metal,0,0,.097,.101,.0018);
  hoop(mount,0x56615d,0,0,.095,.113,.0014);
  hoop(mount,brass,0,0,.088,.098,.0012);
  for(let n=0;n<36;n++){
   const a=n*Math.PI/18,cs=Math.cos(a),sn=Math.sin(a);
   panel(mount,n%3?ring:steel,cs*.103,sn*.103,.096,.004,.009,.002,0,0,0,a);
   if(n%6===2)pin(cs*.118,sn*.118,.087,.0042);
  }
  knob(mount,0,.122,.051,.039);
  hoop(mount,0x5c6267,0,0,.09,.122,.0026);
  for(let n=0;n<24;n++){
   const a=n*Math.PI/12;
   panel(mount,n%4?graphite:0x4c555b,Math.cos(a)*.119,Math.sin(a)*.119,.094,.005,.019,.004,.0008,0,0,a);
  }
  const guard=[[.079,.119],[.1,.129],[.134,.089],[.157,.001],[.143,-.014],[.115,.039]];
  slab(mount,metal,guard,.035,.046,.005);
  slab(mount,graphite,guard,.066,.014,.003);
  rod(mount,graphite,[-.126,.018,.052],[-.142,-.055,.059],.009,.009);
  rod(mount,graphite,[-.142,-.055,.059],[-.124,-.088,.059],.009,.009);
  tube(mount,deep,-.115,-.102,.035,.046,.087,36);
  tube(mount,steel,-.115,-.102,.081,.037,.011,32);
  tube(mount,coal,-.115,-.102,.089,.033,.011,32);
  hoop(mount,brass,-.115,-.102,.096,.025,.0016);
  pin(-.115,-.102,.097,.017);
  panel(mount,coal,0,-.128,.032,.167,.031,.117,.006);
  panel(mount,steel,0,-.116,.077,.094,.01,.024,.002);
  for(const s of [-1,1])panel(mount,brass,s*.065,-.127,.095,.022,.003,.004,0);
  circle(.098,.089);
 }else{
  // Long range eyepiece. Eye relief changes with the final lift of the stock.
  rim(mount,deep,[[.061,-.145],[.074,-.141],[.07,.064],[.097,.1],[.098,.132],[.088,.142],[.081,.140],[.06,.027],[.061,-.145]]);
  for(const z of [.108,.115,.122,.129,.136])hoop(mount,z===.115?metal:coal,0,0,z,.096,.004);
  hoop(mount,steel,0,0,.139,.087,.003);
  hoop(mount,brass,0,0,.14,.084,.0015);
  hoop(mount,coal,0,0,-.14,.075,.01);
  knob(mount,0,.08,.018,.028);
  knob(mount,.069,0,0,.021,true);
  panel(mount,metal,0,-.085,.012,.103,.034,.175,.007);
  circle(.083,.141);
 }
 const foot=i===9?.135:i===2?.112:i===1?.10:i===8?.103:i===14?.084:.059;
 const drop=.085+riser(op);
 if(foot<drop+.012){
  panel(mount,gunBlue,0,-(foot+drop+.012)*.5,0,.073,drop+.012-foot,.095,.003);
  panel(mount,metal,0,-drop,.015,.091,.016,.106,.003);
 }
 bake(mount);
 if(pane){
  pane.renderOrder=-8;pane.visible=false;mount.add(pane);mount.userData.pane=pane;
 }
 return mount;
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
// A 3D panel, not a fixed screen overlay. Updating a single 128 px map when
// the ammunition count changes keeps the digits attached during recoil.
function ammunition(o){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mesh=add(o,geo('ammunition',()=>new T.PlaneGeometry(.037,.052)),new T.MeshBasicMaterial({map}),0,-.0482,.038,1,1,1,-Math.PI/2+.262);
 let current=-1,limit=0;
 return {mesh,dispose(){mesh.material.dispose();map.dispose()},set(n,max){
  if(n===current&&max===limit)return;
  current=n;limit=max;
  ctx.fillStyle='#10161a';ctx.fillRect(0,0,128,128);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 78px Bahnschrift, monospace';
  ctx.fillStyle=n>max*.25?'#bbffff':'#ff773e';
  ctx.fillText(String(n).padStart(2,'0'),64,61,100);
  for(let j=0;j<8;j++){ctx.fillStyle=n*8>max*j?'#a4e8fa':'#394247';ctx.fillRect(13+j*13,111,10,6)}
  map.needsUpdate=true;
 }};
}


function playerHand(root,i,side){
 const o=group(root),r=receiver(o,i);
 const hand=gauntlet(o,0,-.237,-.175,false,side<0);
 const support=gauntlet(o,-.035,-.205,r.front*.75,true,false,i);support.visible=!r.small;
 const flash=makeFlash(o,r);flash.visible=false;
 return {o,r,hand,support,flash,side,optic:-1,sight:null,instrument:i===5||i===13?ammunition(o):null};
}
export class Viewmodel{
 constructor(scene){
  this.scene=scene;this.cache=new Map();this.current=[];this.aim=null;this.id=-1;this.readout=new T.Vector3();this.axis=new T.Vector3();
 }
 model(i,dual=false){
  if(this.id===i&&this.current.length===1+Number(dual))return;
  for(const item of this.current)item.o.visible=false;
  this.id=i;
  const get=side=>{
   const k=i*2+Number(side<0);
   if(!this.cache.has(k))this.cache.set(k,playerHand(this.scene,i,side));
   const m=this.cache.get(k);m.o.visible=true;
   this.cache.delete(k);this.cache.set(k,m);
   while(this.cache.size>5){
    const first=this.cache.keys().next().value,old=this.cache.get(first);
    this.cache.delete(first);old.o.removeFromParent();old.instrument?.dispose();
    old.o.traverse(n=>{if(n.userData.baked){n.geometry.dispose();n.material.dispose()}});
   }
   return m;
  };
  this.current=dual?[get(1),get(-1)]:[get(1)];
 }
 change(m,op){
  if(ringKey(m.optic)===ringKey(op)){m.optic=op;return}
  if(m.sight){
   m.sight.traverse(obj=>{if(obj.userData.baked){obj.geometry.dispose();obj.material.dispose()}});
   m.o.remove(m.sight);
  }
  m.sight=sight(m.o,op,this.id);m.optic=op;
  if(m.r.bow)m.sight.position.x=.079;
 }
 draw(g,time){
  const w=g.weapon,op=g.optic;
  this.model(g.gun,w.dual);
  const z=g.zoom,s=z*z*(3-2*z),hip=1-s,long=isLong(op);
  this.hasCounter=false;
  const reload=clamp(1-g.reload/Math.max(.001,g.loadTotal),0,1),load=g.reload?Math.sin(Math.PI*reload):0;
  const swap=g.swapping?Math.sin(Math.PI*g.swapping/g.swapTotal):0;
  const bob=clamp(g.speedNow/6,0,1)*hip,punch=g.meleeTime?Math.sin(Math.PI*g.meleeTime/.52):0;
  for(const m of this.current){
   const {o,r,side}=m;
   this.change(m,op);
   if(m.instrument){
    m.instrument.mesh.visible=!m.sight.userData.counter||s<.8;
    if(m.instrument.mesh.visible)m.instrument.set(g.ammo,w.capacity);
   }
   const firing=!w.dual||side===(g.stats.shots%2===0?-1:1);
   const recoil=g.punch*(firing?1:.045);
   const reach=clamp((r.len-.405)*3.55,0,1);
   // Frame calibration is separate from the world FOV and sensitivity.
   // Extra relief applies to hip fire only, tapering out before the final zoom.
   const relief=r.bow||w.dual?0:r.small?.028:.086-reach*.025;
   const lift=r.bow?.079:r.small?.05:w.gun===0?.031:.034+reach*.015;
   const y=w.dual?.098:.014+(lift+Math.min(.071,riser(op))*.72)*hip+riser(op)*s;
   const shake=recoil*(w.kind==='SG'||w.kind==='SR'||w.id==='wingman'?1.46:.82);
   const lower=w.dual?.071:0,near=mag[op]>=2&&op!==16||op===8;
   const offsetX=w.dual?.17+.046*hip:r.bow?-.079+.268*hip:(r.small?.169:(w.gun===0?.158:.160)+.017*reach)*hip;
   const distance=w.dual?.31:.168+.082*hip+relief*hip*hip+(near?.044:0)-(long?.194*s*s:0);
   const sway=(long?.0015:.0045)*s*(1-clamp((g.speedNow-5)/2,0,1));
   const lean=clamp(g.vx/6,-1,1);
   const driftX=sway*(Math.sin(g.walk)*Math.min(1,g.speedNow*.34)-lean*.45);
   const driftY=sway*Math.sin(g.walk*2)*Math.min(.42,g.speedNow*.14);
   const bobX=.013*Math.sin(g.walk)*bob,bobY=.008*Math.sin(g.walk*2)*bob;
   o.position.set(side*offsetX+bobX+driftX-.061*load,-y+shake*(.006-.012*s)+bobY+driftY-load*.106-swap*.5-.19*punch-lower,-distance+shake*(.021-.012*s)+load*.081-.128*punch);
   o.rotation.set(.041*hip+shake*(.066-.021*s)-load*.53+.21*punch,(w.dual?.13:r.bow?.12:.129-.035*reach)*hip*side+load*.34*side,(-.118*hip-load*.62+.031*Math.sin(g.walk)*bob)*side);
   o.scale.set(1,1,1);
   if(w.dual){o.rotation.y+=.095*side;o.rotation.z-=.067*side}
   if(r.bow){
    r.chassis.rotation.z=.112+.152*hip;
    r.chassis.position.x=-.009*s;
    r.nock.position.z=g.charge*.187;
    m.hand.position.set(.041,-.125-.034*g.charge,-.139+r.nock.position.z);
    for(const l of r.strings){
     const {tip,end}=l.userData;
     end.z=-.123+r.nock.position.z;
     l.position.addVectors(tip,end).multiplyScalar(.5);
     l.scale.y=tip.distanceTo(end);
     l.quaternion.setFromUnitVectors(r.up,r.dir.subVectors(tip,end).normalize());
    }
   }
   if(r.bolt)r.bolt.position.z=-.172+shake*.074+.036*Math.sin(2*Math.PI*reload)*load;
   if(r.magazine)r.magazine.position.y=-.192-Math.max(0,Math.sin((reload-.1)*Math.PI*1.36))*.346*load*(r.clip!==0);
   m.support.position.y=-.205-.19*load;
   m.support.position.z=(r.bow?-.395:Math.max(-.432,r.front*.69))+.12*load;
   m.support.visible=!r.small;
   m.flash.visible=!r.bow&&firing&&g.time-g.lastShot<.032;
   if(m.flash.visible){m.flash.rotation.z=time*179;m.flash.scale.setScalar((near?.57:.76)+recoil*.36)}
   o.visible=true;
   m.sight.position.y=.014+riser(op);
   m.sight.visible=!w.dual;
   const {counter,pane}=m.sight.userData;
   if(pane){
    pane.visible=!w.dual&&z>.27;
    const k=clamp((z-.27)/.45,0,1);
    pane.scale.setScalar(k*(long?1.06:1));
   }
   if(!w.dual){
    // Reproject the sight display from the same camera as the receiver.
    const project=(dest,local)=>{
     dest.copy(local).add(m.sight.position).applyQuaternion(o.quaternion).add(o.position);
     const k=.8660254037844386/Math.max(.04,-dest.z);
     dest.set(dest.x*k,-dest.y*k,k);
    };
    project(this.axis,this.axis.set(0,0,op===9||op===3?.089:long?.141:.061));
    if(counter){project(this.readout,counter);this.hasCounter=true}
   }
  }
 }
}


// Rotate the in-range meshes on the workbench. Only one preview is resident.
export function inspectModel(scene,i,optic){
 const root=group(scene),center=group(root),model=receiver(center,i);
 const glass=sight(center,optic,i);glass.position.y=.014+riser(optic);
 if(model.bow)glass.position.x=.079;
 const box=new T.Box3().setFromObject(center,true),s=box.getSize(new T.Vector3());
 box.getCenter(center.position).multiplyScalar(-1);
 return {root,s,key:i+'/'+optic,dispose(){
  root.removeFromParent();
  root.traverse(n=>{if(n.userData.baked){n.geometry.dispose();n.material.dispose()}});
 }};
}

import {readAction,poseParts,poseState} from './actions.js';
import {assembly} from './foundry.js';
// Original range hardware. The display names are training references only.
// No commercial model, texture, sound, animation or silhouette is embedded.
import * as T from './three.module.min.js';
import {add,mat,geo,group,block,ball,hoop,cylinder,panel,rod,bake as merge,pipe,sweep,sign,dark,coal,metal,cream,hot,mint} from './art.js';
import {clamp,mix} from './controls.js';
import {isLong,mag} from './sights.js';
import {catalog} from './catalog.js';
import {weaponFor} from './armory.js';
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

function tube(o,c,x,y,z,r,len,n=16,lit=false){
 return cylinder(o,c,x,y,z,r,r,len,n,Math.PI/2,0,0,lit);
}
function limb(p,c,x,y,z,X,Y,Z,r,R){
 const v=new T.Vector3(X-x,Y-y,Z-z);
 const q=cylinder(p,c,(x+X)/2,(y+Y)/2,(z+Z)/2,R,r,v.length(),12);
 q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return q;
}
function receiver(holder,i){return assembly(holder,i,parts[i])}



// All visible parts are procedural. A depth-only pane keeps the forward rail
// out of the aperture. It affects the separately rendered hand pass only.
const paneMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true,side:T.DoubleSide});
const ringKey=i=>i===15?8:i===3?9:i===5?10:i===6?11:i===13?12:i;
const riser=i=>[0,.013,.027,.072,.012,.012,.012,0,.030,.072,.012,.012,.012,.012,.016,.030,0][i]||0;
// The view pass uses a different projection at rest and at full eye relief.
// Scale around the rail saddle so a compact sight never lifts off the receiver.
// The reticle uses the projected pivot, not a second artificial input curve.
export function lensSeat(i,ads=0){
 const mode=ringKey(i);
 const size=mode===7?.51:mode===9?.476:mode===2?.61:mode===1?.718:mode===8?.732:mode===14?.816:isLong(i)?.76:1;
 return size+(1-size)*ads;
}
function setEyeRelief(m,op,s){
 const scale=lensSeat(op,s);
 m.scale.setScalar(scale);
 m.position.y=(.014+riser(op)+.058)*scale-.058;
}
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
  panel(mount,gunBlue,0,-.058,-.166,.093,.065,.037,.004);
  if(gun===5){
   slab(mount,coal,[[-.038,-.052],[-.037,-.017],[-.029,-.011],[.028,-.011],[.037,-.016],[.038,-.052],[.025,-.043],[-.025,-.043]],.071,.05,.002);
   panel(mount,0x68655c,0,-.013,.099,.067,.004,.008,.001);
   panel(mount,gunBlue,0,-.026,.101,.073,.018,.007,.002);
   panel(mount,graphite,0,-.027,.106,.022,.006,.003,.001);
   for(const d of [-1,1]){
    pin(.031*d,-.029,.106,.0024);
    panel(mount,chalk,d*.033,-.011,.096,.004,.007,.003,.0006);
    panel(mount,0x777670,d*.021,-.024,.106,.014,.002,.002,0,0,0,d*.17);
   }
   panel(mount,steel,0,-.036,.1,.059,.002,.004,0);
  }else{
   panel(mount,coal,0,-.052,.064,.098,.069,.086,.005);
   for(let j=0;j<3;j++)panel(mount,graphite,0,-.027-j*.011,.109,.082,.009,.011,.002);
   panel(mount,0x71817e,0,-.018,.107,.076,.003,.007,.001);
  }
  windowPane([[-.022,.015],[.022,.015],[.022,-.015],[-.022,-.015]],.086);
 }else if(i===7){
  // Receiver-specific rear notch, sight rib and dovetailed forward blade.
  const compact=[3,26,27,28].includes(gun);
  const wide=[2,13,24,25].includes(gun),post=compact?-.078:gun===19?-.09:gun===0?-.23:-.194;
  const gap=compact?.016:wide?.031:.022;
  const tone=[1,4,6,10,17,20,22].includes(gun)?mint:orange;
  panel(mount,graphite,0,-.046,.075,.074,.042,.034,.004);
  panel(mount,metal,0,-.029,.082,gap*2+.023,.011,.028,.002);
  for(const s of [-1,1]){
   slab(mount,gunBlue,[[gap-.001,-.026],[gap-.003,.004],[gap+.002,.010],[gap+.010,.009],[gap+.016,-.03]].map(([x,y])=>[s*x,y]),.078,.025,.0015);
   panel(mount,steel,s*(gap+.007),-.011,.09,.011,.034,.005,.001,0,0,s*-.145);
   panel(mount,tone,s*(gap+.002),.001,.094,.0065,.0048,.003,.001,0,0,0,true);
   pin(s*(gap+.006),-.026,.098,.0027);
   if(wide||gun===7||gun===17)rod(mount,metal,[s*(gap+.014),-.023,.073],[s*(gap+.026),-.004,.074],.006,.01);
  }
  if(gun===2||gun===17||gun===23||gun===6||gun===10){
   hoop(mount,graphite,0,-.003,.079,gap+.005,.004,0,0,false,Math.PI);
  }
  // A tapered post with a stepped folding foot.
  slab(mount,gunBlue,[[-.021,-.116],[-.016,-.058],[-.009,-.043],[-.007,-.015],[.007,-.015],[.009,-.043],[.016,-.058],[.021,-.116]],post,.021,.002);
  for(const s of [-1,1]){
   rod(mount,steel,[s*.017,-.084,post-.019],[s*.007,-.028,post+.001],.006,.003);
   pin(s*.013,-.076,post+.024,.0044);
   if(gun===4||gun===20||wide)rod(mount,gunBlue,[s*.017,-.064,post],[s*.027,-.011,post],.005,.0026);
  }
  panel(mount,coal,0,-.091,post-.002,.058,.019,.064,.004);
  panel(mount,graphite,0,-.068,.065,gap*2+.023,.018,.065,.002);
  for(let i=0;i<3;i++)panel(mount,i===0?steel:gunBlue,0,-.048+i*.006,.096,.051,.003,.002,0);
  panel(mount,metal,0,-.018,post,.011,.036,.018,.002);
  panel(mount,tone,0,-.004,post+.011,.006,.012,.002,.0007,0,0,0,true);
  panel(mount,steel,0,-.081,post,.047,.026,.055,.003);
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
  for(const s of [-1,1]){
   const pts=[[-.05,-.057],[-.043,-.036],[-.036,-.027],[-.027,-.024],[-.025,-.034],[-.018,-.038],[-.018,-.059]];
   slab(mount,0x1e2024,pts.map(([x,y])=>[s*x,y]),.041,.069,.0016);
   slab(mount,0x565d5c,pts.slice(0,5).map(([x,y])=>[s*x,y-.003]),.077,.002,.0009);
   pin(.044*s,-.049,.073,.0031);
   for(let j=0;j<3;j++)panel(mount,metal,.039*s,-.05+j*.004,.084,.009,.001,.001,0);
  }
  panel(mount,coal,0,-.049,.015,.092,.037,.103,.006);
  panel(mount,gunBlue,0,-.061,.066,.104,.019,.039,.004);
  tube(mount,metal,.024,-.053,.084,.012,.011);
  panel(mount,0x1d2227,-.021,-.054,.083,.031,.009,.008,.002);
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
  for(let k=0;k<24;k++){
   const a=k*Math.PI/12;
   panel(mount,k%6===0?0xa09988:0x3d4144,-.115+Math.cos(a)*.044,-.102+Math.sin(a)*.044,.071,.009,.007,.039,.001,0,0,a);
  }
  for(const d of [-1,1]){
   slab(mount,0x282d32,[[.054,-.113],[.087,-.084],[.117,-.071],[.108,-.101],[.087,-.116]].map(([x,y])=>[x*d,y]),.064,.058,.002);
   pin(d*.087,-.097,.097,.0041);pin(d*.101,-.085,.097,.0033);
   rod(mount,0x474c4d,[d*.069,-.128,.086],[d*.063,-.111,.085],.006,.005);
  }
  slab(mount,0x373c41,[[.107,.102],[.136,.091],[.164,.005],[.158,-.046],[.141,-.045],[.129,-.014],[.124,.04]],.042,.046,.003);
  tube(mount,metal,-.115,-.102,.086,.044,.017,36);
  tube(mount,steel,-.115,-.102,.094,.037,.009,32);
  tube(mount,coal,-.115,-.102,.099,.033,.009,32);
  hoop(mount,brass,-.115,-.102,.104,.025,.0016);
  tube(mount,0x1c1d20,-.115,-.102,.105,.022,.003,32);
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   panel(mount,0xa29b8a,-.115+.032*Math.cos(a),-.102+.032*Math.sin(a),.105,.009,.0016,.002,0,0,0,a);
  }
  for(const d of [-1,1]){
   slab(mount,graphite,[[.036,-.119],[.049,-.119],[.073,-.137],[.076,-.172],[.049,-.146],[.026,-.143]].map(([x,y])=>[d*x,y]),.069,.073,.004);
   pin(d*.041,-.135,.113,.006);
   for(let j=0;j<3;j++)panel(mount,j===1?metal:gunBlue,d*.023,-.148-j*.006,.103,.05,.003,.01,.0005);
  }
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
 if(i!==7&&i!==0){
  const top=i===9?.135:i===2?.114:i===1?.099:i===8?.104:i===14?.078:isLong(op)?.092:.065;
  const bottom=.105+riser(op);
  if(bottom>top)panel(mount,gunBlue,0,-(top+bottom)/2,0,.057,bottom-top,.112,.004);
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
function ammunition(o,gun){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 const mesh=gun===5?
  add(o,geo('cellLCD',()=>new T.PlaneGeometry(.043,.061)),new T.MeshBasicMaterial({map}),0,-.085,-.055,1,1,1,-Math.PI/2+.46):
  add(o,geo('ammunition',()=>new T.PlaneGeometry(.037,.052)),new T.MeshBasicMaterial({map}),0,-.037,-.072,1,1,1,-Math.PI/2+.24);
 let current=-1,limit=0;
 return {mesh,dispose(){mesh.material.dispose();map.dispose()},set(n,max){
  if(n===current&&max===limit)return;
  current=n;limit=max;
  ctx.fillStyle='#10161a';ctx.fillRect(0,0,128,128);
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=gun===5?'bold 54px Bahnschrift, monospace':'bold 78px Bahnschrift, monospace';
  ctx.fillStyle=n>max*.25?'#bbffff':'#ff773e';
  ctx.fillText(String(n).padStart(2,'0'),64,61,100);
  if(gun===5){
   for(const x of [43,85]){
    ctx.fillRect(x-6,96,12,3);ctx.fillRect(x-6,111,12,3);
    ctx.fillRect(x-8,100,3,10);ctx.fillRect(x+5,100,3,10);
   }
  }else for(let j=0;j<8;j++){ctx.fillStyle=n*8>max*j?'#a4e8fa':'#394247';ctx.fillRect(13+j*13,111,10,6)}
  map.needsUpdate=true;
 }};
}


// Palm, thumb, finger joints, cuff and forearm are separate local pieces.
// Two cached axes keep each sleeve fixed to the wrist through reload arcs.
const oxide=0x344752,rubber=0x272932;
const jointY=new T.Vector3(0,1,0),armVector=new T.Vector3();
function gauntlet(parent,forward,side,gun){
 const dir=forward?-1:side;
 const palm=group(parent),fingers=group(palm),sleeve=group(parent);
 const ref=[0,5,20].includes(gun),cloth=ref?0x174876:0x233441,armor=ref?0x298fc3:0x677887;
 const thumb=ref?0x426d94:0x394751,band=ref?0x64dbdd:0xc39264;
 const thread=ref?0x89c7d2:0x9e947f;
 const wrist=new T.Vector3(dir*.043,-.043,.041),anchor=new T.Vector3();
 const seam=(p,pts,color=thread,w=.0012)=>pipe(p,color,pts,w,false,5);
 // Short gauntlet, fitted knuckle cup, stitched panels and rubber palm.
 limb(palm,deep,dir*.055,-.048,.054,dir*.012,-.008,.005,.042,.05);
 ball(palm,cloth,dir*.018,-.001,.008,.049,.055,.043);
 panel(palm,armor,dir*.044,.002,.007,.023,.081,.071,.009,-.18,.29*dir,.11*dir);
 for(let i=0;i<3;i++){
  panel(palm,i===1?steel:thumb,dir*.049,.029-i*.022,-.017,.026,.017,.044,.005,-.16,.32*dir,-.12*dir);
 }
 seam(palm,[[dir*.051,.043,-.014],[dir*.057,.014,.027],[dir*.058,-.027,.033]]);
 // Thumb lies along the handguard or the top edge of a pistol grip.
 const ht=forward?.065:.049;
 limb(palm,cloth,dir*.047,.003,.014,dir*.055,ht*.57,-.013,.022,.019);
 limb(palm,thumb,dir*.055,ht*.57,-.013,dir*.043,ht,-.043,.020,.012);
 ball(palm,thumb,dir*.044,ht,-.043,.013,.014,.016);
 panel(palm,band,dir*.058,ht*.80,-.028,.007,.021,.012,.002,-.57,-.06,.24*dir);
 for(let i=0;i<4;i++){
  const len=[.056,.064,.060,.048][i],h=.0115-i*.0006;
  if(forward){
   const z=-.039+i*.023;
   // Finger pads turn up on the far side of the fore-end.
   limb(fingers,cloth,-.012,.003,z,.043,.008,z-.009,h+.003,h);
   limb(fingers,thumb,.043,.008,z-.009,.061,len*.53,z-.009,h,h*.9);
   limb(fingers,rubber,.061,len*.53,z-.009,.047,len*.86,z-.007,h,h*.91);
   ball(fingers,thumb,.047,len*.86,z-.007,h*.91,h*.96,h*.92);
   ball(fingers,cloth,.061,len*.53,z-.009,h*1.07,h,h*.95);
   panel(fingers,armor,.057,len*.755,z-.008,.009,.016,.012,.003,0,0,.31);
   ball(fingers,armor,.042,.006,z-.008,h*1.18,h*1.21,h*1.11);
   panel(fingers,thread,.059,len*.5,z-.008,.004,.009,.016,.001,0,0,-.25);
  }else{
   const y=.038-i*.022;
   limb(fingers,cloth,.024*dir,y,-.012,.013*dir,y,-len+.007,h+.002,h);
   limb(fingers,thumb,.013*dir,y,-len+.007,-.013*dir,y-.002,-len,h,h);
   limb(fingers,rubber,-.013*dir,y-.002,-len,-.031*dir,y-.006,-len+.026,h,h*.91);
   panel(fingers,i===0?steel:deep,.021*dir,y,-.044,.027,.018,.024,.004,0,.27*dir);
  }
 }
 merge(palm,'suit');merge(fingers,'suit');
 // Cuff is measured from y=0 at the wrist to y=1 at the screen edge.
 // Bake in physical units once. Only the long axis scales during play.
 const length=.347;
 cylinder(sleeve,deep,0,.172,0,.082,.048,.347,14);
 cylinder(sleeve,cloth,0,.167,0,.082,.061,.227,14);
 cylinder(sleeve,rubber,0,.043,0,.065,.052,.084,16);
 cylinder(sleeve,steel,0,.075,0,.067,.066,.012,16);
 cylinder(sleeve,band,0,.084,0,.068,.068,.004,16);
 for(let j=0;j<3;j++)cylinder(sleeve,j===0?metal:deep,0,.012+j*.015,0,.059+j*.002,.057+j*.002,.009,16);
 for(let j=0;j<5;j++){
  const z=.064+j*.0033;
  panel(sleeve,j===0?armor:cloth,0,.113+.035*j,z,.089,.045,.021,.006,.075,0,.17*dir);
  for(const a of [-1,1])panel(sleeve,a===1?armor:steel,.041*a,.123+.035*j,z,.011,.039,.018,.003,.13,0,.19*dir);
 }
 panel(sleeve,deep,0,.133,.078,.068,.079,.013,.006,.07);
 panel(sleeve,steel,0,.129,.088,.054,.056,.01,.004,.06);
 panel(sleeve,band,0,.129,.094,.042,.033,.004,.001,.08,0,0,true);
 for(let j=0;j<3;j++)panel(sleeve,deep,(j-1)*.009,.128,.097,.004,.019,.002,0,.09,0,-.25);
 cylinder(sleeve,oxide,0,.303,0,.087,.086,.033,12);
 merge(sleeve,'suit');
 return {palm,sleeve,fingers,forward,dir,wrist,anchor,length};
}
function grasp(o,glove,point,curl,wrist,palm,pose,dual=false){
 const {dir,forward,sleeve}=glove;
 const hand=glove.palm;hand.position.copy(point);
 if(!forward)hand.position.x+=dir*.019;
 hand.rotation.set(forward?-.22+curl*.54:-.13-palm*.09,(forward?.065+wrist*.14:.10)*dir,
  forward?-.09+curl*.70:.23*dir,'YXZ');
 glove.fingers.rotation.set(-.068*palm,0,forward?.29*curl-.10*palm:0);
 const a=glove.anchor.copy(glove.wrist).applyQuaternion(hand.quaternion).add(hand.position);
 sleeve.position.copy(a);
 // Elbows stay in camera space. Solve a non-uniformly stretched sleeve
 // instead of rotating the forearm around the receiver like a rigid socket.
 const s=forward?-1:dir;
 const e=pose.elbow.set(s*(forward?.266:dual?.42:.37),forward?-.507:-.497,forward?-.277:-.105);
 e.sub(o.position).applyQuaternion(pose.inv);
 armVector.subVectors(e,a);
 const dist=armVector.length();
 if(dist<1e-6)armVector.set(0,1,0);
 sleeve.scale.y=Math.max(.015,dist)/glove.length;
 sleeve.quaternion.setFromUnitVectors(jointY,armVector.normalize());
 sleeve.rotateY(s*(forward?2.45:1.91));
}
function playerHand(root,i,side){
 const o=group(root),r=receiver(o,i);
 const hand=gauntlet(o,false,side,i);
 const support=gauntlet(o,true,-1,i);
 const flash=makeFlash(o,r);flash.visible=false;
 return {o,r,hand,support,flash,side,optic:-1,sight:null,pose:poseState(),instrument:i===5||i===13?ammunition(o,i):null};
}

export class Viewmodel{
 constructor(scene){
  this.frame={};this.scene=scene;this.cache=new Map();this.current=[];this.aim=null;this.id=-1;this.readout=new T.Vector3();this.axis=new T.Vector3();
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
 prepare(g){
  // Build only the two equipped models during the countdown. Secondary
  // first, so the primary is ready for the next frame. The same bounded
  // cache covers dual wield and the normal view.
  for(const slot of [1,0]){
   const id=g.slots[slot],other=weaponFor(g.c,id,g.slotAlt[slot]);
   this.model(id,other.dual);
   for(const m of this.current)this.change(m,g.slotOptics[slot]);
  }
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
  const frame=readAction(g,this.frame),w=frame.weapon,op=frame.optic;
  this.model(frame.gun,w.dual);
  const z=frame.zoom,s=z*z*(3-2*z),hip=1-s,long=isLong(op);
  this.hasCounter=false;
  const bob=clamp(g.speedNow/6,0,1)*hip;
  for(const m of this.current){
   const {o,r,side,pose}=m;
   this.change(m,op);
   if(m.instrument){
    m.instrument.mesh.visible=!m.sight.userData.counter||s<.8;
    if(m.instrument.mesh.visible)m.instrument.set(frame.ammo,w.capacity);
   }
   const reach=clamp((r.len-.405)*3.55,0,1);
   const relief=r.bow||w.dual?0:r.small?.028:.086-reach*.025;
   const lift=r.bow?.079:r.small?.05:w.gun===0?.031:.034+reach*.015;
   const restLoss=1-lensSeat(op,s);
   const y=w.dual?.098:.014+(lift+Math.min(.071,riser(op))*.72)*hip+riser(op)*s
    -restLoss*(op===7?.054:.143+Math.min(.072,riser(op))*.99);
   const lower=w.dual?.071:0,near=mag[op]>=2&&op!==16||op===8;
   const x=w.dual?.17+.046*hip:r.bow?-.079+.268*hip:(r.small?.169:(w.gun===0?.158:.160)+.017*reach)*hip+restLoss*(ringKey(op)===9?.142:.066);
   const distance=w.dual?.31:.168+.082*hip+relief*hip*hip+(near?.044:0)-(long?.194*s*s:0);
   const sway=(long?.0015:.0045)*s*(1-clamp((g.speedNow-5)/2,0,1));
   const lean=clamp(g.vx/6,-1,1),walk=g.walk;
   const driftX=sway*(Math.sin(walk)*Math.min(1,g.speedNow*.34)-lean*.45);
   const driftY=sway*Math.sin(walk*2)*Math.min(.42,g.speedNow*.14);
   const bobY=.008*Math.sin(walk*2)*bob;
   poseParts(r,g,frame,pose,side);
   const rx=.041*hip,ry=((w.dual?.13:r.bow?.12:.129-.035*reach)*hip+(w.dual?.095:0))*side;
   const rz=(-.118*hip+.031*Math.sin(walk)*bob-(w.dual?.067:0))*side;
   // Rotate at the trigger hand while handling. Pivot about the sight on ADS
   // shots so visual cycling does not nudge the ballistic point a second time.
   const pivot=pose.anchor.set(0,.014+riser(op),op===9||op===3?-.157:long?-.105:-.185);
   pivot.lerp(r.hold,hip);
   o.rotation.set(rx,ry,rz,'YXZ');
   pose.rest.copy(pivot).applyQuaternion(o.quaternion);
   o.rotation.set(rx+pose.ax,ry+pose.ay,rz+pose.az,'YXZ');
   pose.rest.sub(pivot.applyQuaternion(o.quaternion));
   o.position.set(side*x+driftX+pose.tx,-y+bobY+driftY-lower+pose.ty,-distance+pose.tz).add(pose.rest);
   o.scale.set(1,1,1);
   if(r.bow){
    r.chassis.rotation.z=.112+.152*hip;
    r.chassis.position.x=-.009*s;
    pose.grip.applyQuaternion(r.chassis.quaternion).add(r.chassis.position);
    pose.support.applyQuaternion(r.chassis.quaternion).add(r.chassis.position);
   }
   pose.inv.copy(o.quaternion).invert();
   grasp(o,m.hand,pose.grip,0,0,pose.palm,pose,w.dual);
   const visible=!w.dual;
   m.support.palm.visible=m.support.sleeve.visible=visible;
   if(visible){
    grasp(o,m.support,pose.support,pose.curl,pose.wrist,pose.palm,pose);
   }
   const fired=!w.dual||frame.hand===Number(side===-1);
   m.flash.visible=!r.bow&&fired&&frame.age>=0&&frame.age<.032;
   if(m.flash.visible){
    m.flash.rotation.z=time*179;
    m.flash.scale.setScalar(((near?.53:.84)+pose.pulse*.22)*(.44+.63*(1-frame.age/.032)));
   }
   o.visible=true;
   setEyeRelief(m.sight,op,s);m.sight.visible=!w.dual;
   const {counter,pane}=m.sight.userData;
   if(pane){
    pane.visible=!w.dual&&z>.27;
    const k=clamp((z-.27)/.45,0,1);
    pane.scale.setScalar(k*(long?1.06:1));
   }
   if(!w.dual){
    projectOnHand(this.axis,this.axis.set(0,0,op===9||op===3?.089:long?.141:.061),m);
    if(counter){projectOnHand(this.readout,counter,m);this.hasCounter=true}
   }
  }
 }
}
function projectOnHand(dest,local,m){
 dest.copy(local).multiplyScalar(m.sight.scale.x).add(m.sight.position).applyQuaternion(m.o.quaternion).add(m.o.position);
 const k=.8660254037844386/Math.max(.04,-dest.z);
 dest.set(dest.x*k,-dest.y*k,k*m.sight.scale.x);
}


// Rotate the in-range meshes on the workbench. Only one preview is resident.
export function inspectModel(scene,i,optic){
 const root=group(scene),center=group(root),model=receiver(center,i);
 const glass=sight(center,optic,i);setEyeRelief(glass,optic,0);
 if(model.bow)glass.position.x=.079;
 const box=new T.Box3().setFromObject(center,true),s=box.getSize(new T.Vector3());
 box.getCenter(center.position).multiplyScalar(-1);
 return {root,s,key:i+'/'+optic,dispose(){
  root.removeFromParent();
  root.traverse(n=>{if(n.userData.baked){n.geometry.dispose();n.material.dispose()}});
 }};
}

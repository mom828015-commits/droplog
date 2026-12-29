import * as T from './three.module.min.js';
import {forms} from './figure.js';
import {clamp,mix} from './controls.js';
import {dark,metal,coal,cream,hot,mint,group,panel,block,ball,cylinder,hoop,rod,sweep,pipe,bake as merge,shadow} from './art.js';
const bake=o=>merge(o,'suit');
const decoded=[];
function buffer(t,b){return new t(Uint8Array.from(atob(b),ch=>ch.charCodeAt(0)).buffer)}
function figure(type){
 if(decoded[type])return decoded[type];
 const d=forms[type],g=new T.BufferGeometry();
 const xyz=Float32Array.from(buffer(Int16Array,d.v),x=>x*.0001);
 g.setAttribute('position',new T.BufferAttribute(xyz,3));
 g.setAttribute('normal',new T.BufferAttribute(buffer(Int8Array,d.n),3,true));
 g.setAttribute('skinIndex',new T.BufferAttribute(buffer(Uint8Array,d.b),4));
 g.setAttribute('skinWeight',new T.BufferAttribute(buffer(Uint8Array,d.w),4,true));
 g.setIndex(new T.BufferAttribute(buffer(Uint16Array,d.tri),1));
 const colors=new Float32Array(xyz.length),m=new T.Color();
 for(let i=0;i<xyz.length;i+=3){
  const x=Math.abs(xyz[i]),y=xyz[i+1];
  const under=y<.136||x>.66||y>1.555||y>.87&&y<1.061;
  m.setHex(under?0x333e4b:0xe4e5de);m.toArray(colors,i);
 }
 g.setAttribute('color',new T.BufferAttribute(colors,3));
 return decoded[type]=g;
}
const forward=new T.Vector3(0,0,1),a=new T.Vector3(),b=new T.Vector3(),to=new T.Vector3();
const white=0xe5e2d8,pearl=0xf9f7e8,pale=0xa9b8ba,gunmetal=0x314050;
const targets=[-1,2,3,4,5,6,-1,8,9,10,-1,12,13,14,-1,16,17,-1,19,20,-1];
const sgn=i=>i>=11&&i<=14||i>17?-1:1;
function aimAxis(j,i,k,out){out.fromArray(j,k*3);return out.sub(a.fromArray(j,i*3)).normalize()}
function helmet(p,heavy,light,ink){
 const mount=group(p);
 // Continuous ceramic hood and an opaque faceted visor. No portrait textures.
 ball(mount,white,0,.103,-.014,.132,.147,.137);
 ball(mount,gunmetal,0,.062,.032,.123,.108,.129);
 const brow=group(mount,0,.106,.046);
 for(let s of [-1,1]){
  panel(brow,coal,s*.058,-.018,.076,.124,.064,.048,.013,.06,s*.35,s*.12);
  panel(brow,0x315360,s*.059,-.015,.092,.106,.042,.021,.009,-.08,s*.35,s*.12);
  panel(brow,ink,s*.055,-.013,.104,.095,.007,.006,.001,-.08,s*.35,s*.12,true);
  panel(brow,pearl,s*.071,.041,.062,.112,.042,.082,.009,-.32,s*.26,s*.19);
  panel(mount,white,s*.067,.017,.102,.075,.072,.074,.018,.05,s*.24,s*-.46);
  panel(mount,pale,s*.109,.071,.027,.042,.108,.084,.01,-.32,0,s*.15);
  cylinder(mount,gunmetal,s*.132,.083,.011,.049,.046,.021,16,0,0,Math.PI/2);
  cylinder(mount,white,s*.145,.083,.011,.037,.037,.017,12,0,0,Math.PI/2);
  if(heavy)panel(mount,white,s*.13,.073,-.025,.049,.176,.138,.012,.13);
 }
 panel(mount,cream,0,.011,.121,.093,.065,.063,.015,.18);
 panel(mount,metal,0,.005,.154,.039,.016,.009,.002);
 panel(mount,ink,0,.217,-.003,.032,.048,.189,.009,-.05);
 panel(mount,pearl,0,.176,.101,.112,.047,.076,.012,-.4);
 if(light){
  panel(mount,mint,0,.215,-.11,.04,.066,.053,.008,.56);
  panel(mount,pale,0,.177,-.15,.105,.08,.11,.012,-.15);
 }else if(!heavy){
  panel(mount,gunmetal,-.099,.156,-.086,.024,.174,.025,.003,-.31);
  panel(mount,ink,-.099,.236,-.119,.021,.022,.023,.003,-.31,0,0,true);
 }
 bake(mount);return mount;
}
function torso(p,heavy,light,accent){
 const v=group(p);
 cylinder(v,gunmetal,0,.053,.005,.193,.158,.292,10);
 cylinder(v,white,0,.04,.014,.222,.165,.193,10,0,.314);
 panel(v,pale,0,.063,-.121,.342,.321,.129,.039,-.15);
 panel(v,dark,0,.025,-.196,.29,.251,.075,.026,-.15);
 panel(v,white,0,.034,-.231,.179,.215,.045,.015,-.14);
 for(const s of [-1,1]){
  panel(v,white,s*.105,.084,.141,.186,.172,.105,.023,-.09,s*.24,s*.19);
  panel(v,pearl,s*.142,.145,.115,.14,.07,.097,.018,-.15,s*.34,s*.21);
  panel(v,pale,s*.105,-.03,.133,.15,.057,.082,.013,.1,s*.26,s*-.24);
  panel(v,gunmetal,s*.161,.19,.009,.088,.067,.171,.016,-.12,s*.24,s*.1);
  panel(v,accent,s*.114,.117,.199,.084,.019,.011,.004,-.07,s*.24,s*.18);
  cylinder(v,metal,s*.172,.07,-.168,.04,.045,.261);
  cylinder(v,accent,s*.172,.154,-.168,.039,.039,.027);
  if(heavy){
   panel(v,white,s*.106,.02,.155,.205,.23,.145,.032,0,s*.19,s*-.1);
   panel(v,gunmetal,s*.129,-.097,.147,.145,.104,.102,.017);
   panel(v,pale,s*.217,.164,-.135,.128,.352,.149,.026,-.13);
  }
 }
 panel(v,coal,0,.079,.198,.091,.092,.031,.006,0,0,Math.PI/4);
 panel(v,accent,0,.079,.219,.052,.052,.012,.003,0,0,Math.PI/4,true);
 panel(v,cream,0,.079,.23,.017,.017,.008,.002,0,0,Math.PI/4,true);
 for(let k=0;k<3;k++)panel(v,k===2?dark:pale,0,-.078-k*.048,.102,.214,.04,.079,.009);
 bake(v);return v;
}
function belt(p,heavy,accent){
 const m=group(p);
 cylinder(m,dark,0,.061,0,.185,.196,.128,10);
 cylinder(m,pale,0,.107,0,.185,.19,.043,12);
 panel(m,gunmetal,0,.069,.186,.156,.086,.03,.009);
 panel(m,accent,0,.059,.204,.072,.022,.012,.003);
 for(const s of [-1,1]){
  panel(m,white,s*.167,.02,.071,.113,.154,.178,.023,0,.2*s);
  panel(m,metal,s*.142,.045,.139,.103,.093,.094,.01,0,.31*s);
  panel(m,gunmetal,s*.173,.015,.166,.083,.114,.076,.013,.024,.4*s);
  panel(m,pale,s*.179,.037,.196,.083,.047,.036,.008,.012,.4*s);
  panel(m,dark,s*.184,.011,.209,.021,.056,.015,.003,.02,.4*s);
  panel(m,accent,s*.188,.016,.216,.013,.017,.008,.002,.02,.4*s);
  if(heavy)panel(m,pale,s*.233,-.06,-.031,.082,.188,.208,.02);
 }
 bake(m);return m;
}
function sleeve(p,i,heavy,light,accent){
 const s=sgn(i),part=group(p);
 const leg=i>=15,top=i===8||i===12||i===15||i===18;
 const L=leg?.43:.254;
 const radius=leg?(top?.107:.086):(top?(heavy?.122:.094):.077);
 const w=radius;
 cylinder(part,top?white:pale,0,-L*.5,0,w*.97,w*.76,L*.66,12);
 cylinder(part,dark,0,-L*.68,0,w*.96,w*.91,.043,12);
 if(top&&!leg){
  ball(part,pearl,s*.024,0,0,w*1.14,w*.87,w*1.18);
  panel(part,white,s*.06,-.041,.012,w*1.28,w*1.74,w*1.88,.025,0,0,-s*.172);
  panel(part,accent,s*.092,-.043,w*.921,w*.56,.039,.021,.004,.09,.14*s);
  if(heavy)panel(part,pale,s*.091,.001,0,.146,.182,.262,.029,-.091);
 }else if(leg){
  if(top){
   panel(part,white,s*.036,-.187,.046,.159,.234,.136,.024,-.1,.23*s);
   panel(part,metal,s*.099,-.16,.015,.061,.12,.13,.014);
  }else{
   ball(part,gunmetal,0,0,.012,.089,.086,.093);
   panel(part,pearl,0,-.039,.076,.133,.178,.079,.023,.13);
   panel(part,accent,0,-.037,.12,.092,.018,.011,.004,.13);
   panel(part,white,0,-.213,.033,.115,.239,.081,.018,.034);
  }
 }else{
  panel(part,white,0,-.139,.021,.139,.147,.117,.018,.09);
  cylinder(part,accent,0,-.196,0,.07,.067,.026,10);
 }
 bake(part);return part;
}
function carbine(p){
 const root=group(p);
 panel(root,dark,0,-.067,.133,.092,.114,.51,.014);
 panel(root,metal,0,-.052,.136,.108,.068,.36,.012);
 panel(root,pale,0,-.05,.166,.115,.038,.221,.011);
 panel(root,hot,0,-.036,.228,.119,.023,.021,.006);
 panel(root,dark,0,-.16,.051,.069,.167,.108,.011,-.26);
 cylinder(root,metal,0,-.067,.409,.033,.033,.19,12,Math.PI/2);
 cylinder(root,coal,0,-.067,.51,.038,.038,.077,12,Math.PI/2);
 cylinder(root,coal,0,.041,.032,.041,.042,.121,12,Math.PI/2);
 cylinder(root,mint,0,.041,.094,.026,.026,.004,12,Math.PI/2,0,0,true);
 panel(root,coal,0,.002,.026,.034,.05,.051,.005);
 for(const k of [-1,1]){
  panel(root,gunmetal,.059*k,-.068,.239,.019,.067,.216,.005);
  for(let j=0;j<5;j++)panel(root,j===2?hot:coal,.071*k,-.064,.164+j*.034,.007,.045,.019,.002,-.24);
  panel(root,pale,.057*k,-.084,-.051,.017,.065,.164,.006,-.13);
 }
 for(let j=0;j<5;j++)panel(root,metal,0,-.013,.157+j*.03,.075,.014,.019,.003);
 for(let j=0;j<4;j++)cylinder(root,j===3?hot:dark,0,-.067,.427+j*.021,.04,.04,.015,12,Math.PI/2);
 cylinder(root,metal,0,-.067,.545,.038,.038,.014,16,Math.PI/2);
 cylinder(root,coal,0,-.067,.554,.025,.025,.009,16,Math.PI/2);
 cylinder(root,0xffa63b,0,.041,.098,.01,.01,.002,12,Math.PI/2,0,0,true);
 panel(root,coal,0,-.088,-.181,.071,.069,.185,.012);
 panel(root,metal,0,-.114,-.261,.091,.136,.046,.009,.18);
 merge(root,'alloy');return root;
}
// The close-fitting training kit uses an original curved face shield, webbing
// and fabric seams. All three builds share the same pose and collision joints.
function shell(root,rows,color,center=0,start=-Math.PI,arc=2*Math.PI){
 const points=[],idx=[],n=24,loops=rows.length;
 for(let i=0;i<loops;i++){
  const [y,w,d,z=0,tilt=0]=rows[i];
  for(let j=0;j<=n;j++){
   const angle=start+arc*j/n,side=Math.sin(angle),front=Math.cos(angle);
   points.push(center+w*side,y+tilt*front,z+d*front);
   if(i<loops-1&&j<n){const a=i*(n+1)+j,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1)}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(idx);g.computeVertexNormals();
 const surface=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.58,metalness:.19,side:T.DoubleSide}));
 surface.userData.baked=true;root.add(surface);return surface;
}
// Keep the hard pieces attached to the same joints as the jersey and hit zones.
function fieldMask(p,heavy,light,accent){
 const black=0x15242d,warm=0xe8c184;
 sweep(p,gunmetal,[[.078,.023,.058,.041],[.116,.019,.054,.036],[.149,.017,.032,.028]],.72);
 sweep(p,white,[[.115,.009,.05,.034],[.142,.006,.039,.028],[.157,.009,.032,.019]],.82);
 for(let j=0;j<3;j++)panel(p,coal,0,.016-j*.008,.157,.053-j*.007,.004,.004,.001);
 panel(p,pale,0,.036,.149,.023,.026,.015,.003,.34);
 pipe(p,black,[[0,.148,.147],[0,.194,.097],[0,.231,0],[0,.219,-.073],[0,.16,-.122]],.016,false,16);
 pipe(p,accent,[[0,.159,.141],[0,.207,.094],[0,.241,0],[0,.226,-.073]],.004,false,16);
 for(const k of [-1,1]){
  // Angular lower eyelid, rear seam and offset receiver.
  pipe(p,black,[[k*.008,.042,.154],[k*.066,.049,.137],[k*.102,.072,.092],[k*.11,.145,.057],[k*.088,.175,-.05]],.009,false,14);
  pipe(p,pearl,[[k*.026,.002,.138],[k*.079,.03,.106],[k*.103,.049,.071],[k*.11,.081,.042]],.013);
  pipe(p,pale,[[k*.013,.141,.143],[k*.068,.139,.123],[k*.111,.134,.063],[k*.121,.096,.027]],.01);
  pipe(p,pearl,[[k*.017,.156,.133],[k*.067,.154,.114],[k*.106,.145,.053]],.011);
  pipe(p,gunmetal,[[k*.037,.159,.131],[k*.049,.199,.077],[k*.04,.228,-.017],[k*.05,.184,-.103]],.003);
  panel(p,black,k*.058,.05,.124,.027,.02,.019,.005,.17,k*.41,k*.65);
  cylinder(p,gunmetal,k*.062,.024,.13,.016,.018,.034,12,Math.PI/2,k*.45);
  cylinder(p,coal,k*.062,.024,.147,.011,.011,.005,12,Math.PI/2,k*.45);
  cylinder(p,warm,k*.062,.024,.151,.007,.007,.004,8,Math.PI/2,k*.45);
  // Narrow coloured strip set behind a clear visor edge.
  pipe(p,accent,[[k*.009,.073,.156],[k*.047,.081,.148],[k*.094,.103,.102]],.0033,true,8);
  panel(p,coal,k*.115,.074,.003,.05,.089,.087,.012,-.19);
  cylinder(p,gunmetal,k*.141,.074,.003,.042,.042,.012,20,0,0,Math.PI/2);
  cylinder(p,white,k*.148,.074,.003,.034,.034,.008,16,0,0,Math.PI/2);
  cylinder(p,coal,k*.153,.074,.003,.023,.023,.004,16,0,0,Math.PI/2);
  cylinder(p,accent,k*.156,.074,.003,.016,.016,.004,12,0,0,Math.PI/2);
  for(let j=-1;j<2;j++)panel(p,j?gunmetal:accent,k*.116,.071,.062+j*.009,.011,.017,.004,.001,0,k*.3,-k*.2);
  if(heavy){
   panel(p,pale,k*.088,.127,-.071,.094,.123,.154,.018,.13,-k*.21);
   pipe(p,metal,[[k*.133,.062,-.03],[k*.141,.001,-.064],[k*.103,-.041,-.08]],.012);
  }
 }
 if(light){
  cylinder(p,gunmetal,-.109,.127,-.082,.015,.014,.116,10,-.2);
  cylinder(p,accent,-.109,.186,-.094,.016,.016,.021,12,-.2,0,0,true);
 }
}
function webbing(v,heavy,light,accent){
 const stitch=0xc7bc99;
 for(const k of [-1,1]){
  // Padded harness, folded fabric and a double-stitched edge.
  for(const [off,color,r] of [[0,gunmetal,.024],[-.014,stitch,.0024],[.014,pale,.0024]]){
   pipe(v,color,[[k*(.113+off),-.119,.126],[k*(.136+off),.022,.146],[k*(.16+off),.145,.112],[k*(.135+off),.214,.039],[k*(.139+off),.199,-.071],[k*(.125+off),.087,-.138]],r,false,14);
  }
  panel(v,coal,k*.142,.106,.153,.065,.078,.033,.008,-.17,k*.46,.18*k);
  panel(v,pale,k*.146,.111,.164,.048,.046,.023,.004,-.17,k*.46,.18*k);
  block(v,dark,k*.151,.111,.175,.031,.024,.005,-.17,k*.46,.18*k);
  panel(v,white,k*.093,-.005,.141,.147,.115,.057,.017,.081,k*.29,.28*k);
  for(let j=0;j<3;j++){
   panel(v,j===2?gunmetal:pale,k*.056,-.068-j*.043,.139-j*.005,.125,.044,.037,.008,.19,k*.26,.21*k);
   block(v,j===0?accent:gunmetal,k*.057,-.065-j*.043,.158-j*.005,.059,.006,.005,.18,k*.26,.21*k);
  }
  for(let j=0;j<4;j++)panel(v,j===1?accent:metal,k*.142,.056-j*.014,.164,.035,.007,.014,.002,0,k*.38,k*.28);
  if(!light){
   cylinder(v,coal,k*.171,.021,-.141,.046,.041,.234,12,-.12);
   cylinder(v,pale,k*.171,.032,-.142,.047,.047,.149,12,-.12);
   cylinder(v,accent,k*.171,.067,-.151,.049,.048,.018,12,-.12);
  }
 }
 panel(v,dark,0,.088,.162,.138,.112,.042,.019,.06);
 panel(v,white,0,.085,.182,.108,.096,.028,.011,.06);
 panel(v,gunmetal,0,.087,.203,.058,.058,.009,.006,0,0,Math.PI*.25);
 panel(v,accent,0,.087,.21,.034,.034,.007,.003,0,0,Math.PI*.25,true);
 panel(v,pearl,0,.087,.215,.012,.012,.003,.001,0,0,Math.PI*.25,true);
}
function guards(p,i,heavy,light,accent){
 const k=sgn(i);
 const top=i===8||i===12||i===15||i===18;
 if(i>=15&&top){
  panel(p,gunmetal,.078*k,-.164,.03,.068,.177,.141,.013,-.123,k*.18,k*.042);
  panel(p,pale,.082*k,-.17,.045,.071,.16,.139,.017,-.124,k*.18);
  panel(p,white,.043*k,-.145,.091,.121,.166,.057,.018,-.156,k*.31,k*.041);
  panel(p,accent,.049*k,-.177,.12,.096,.022,.008,.004,-.156,k*.31,-k*.39);
  for(let j=0;j<3;j++)panel(p,gunmetal,.048*k,-.112-.013*j,.12,.059,.008,.008,.001,-.14,k*.31,-k*.39);
  cylinder(p,metal,0,-.271,0,.088,.087,.021,16);
 }else if(i>=15){
  panel(p,metal,0,-.029,.051,.136,.157,.074,.025,.15);
  panel(p,pearl,0,-.035,.085,.105,.116,.06,.024,.19);
  panel(p,dark,0,-.028,.115,.062,.046,.009,.006,.2);
  panel(p,accent,0,-.028,.122,.03,.016,.009,.004,.2);
  panel(p,white,0,-.194,.056,.104,.192,.073,.017,.064);
  for(const s of [-1,1])pipe(p,gunmetal,[[s*.066,-.071,.068],[s*.052,-.154,.083],[s*.041,-.263,.074]],.007,false,6);
  for(let j=0;j<3;j++)panel(p,j?gunmetal:accent,0,-.191-j*.02,.093,.07-j*.008,.008,.009,.001,0,0,.24*k);
  cylinder(p,metal,0,-.338,.007,.071,.061,.043,14);
 }else if(top){
  const r=heavy?.115:light?.092:.103;
  ball(p,gunmetal,k*.013,-.012,0,r,r*.92,r*.97);
  panel(p,pale,k*.031,.009,.012,r*1.46,.126,r*1.74,.026,-.01,k*.24,-k*.24);
  panel(p,pearl,k*.027,.034,.014,r*1.43,.117,r*1.76,.029,-.11,k*.27,-k*.17);
  panel(p,gunmetal,k*.055,-.013,.088,.089,.084,.033,.009,-.01,.44*k,-k*.28);
  panel(p,accent,k*.061,-.009,.105,.058,.046,.016,.005,-.01,.44*k,-k*.28);
  panel(p,white,k*.065,-.01,.115,.019,.013,.004,.001,-.01,.44*k,-k*.28,true);
  for(let j=0;j<3;j++)block(p,j?gunmetal:accent,k*.104,.052-j*.019,.028,.005,.01,.067,0,.28*k,-k*.2);
 }else{
  panel(p,gunmetal,0,-.122,.024,.132,.178,.113,.019,.12);
  panel(p,pale,0,-.115,.041,.123,.145,.101,.018,.15);
  panel(p,white,0,-.104,.063,.105,.122,.075,.015,.15);
  for(let j=0;j<3;j++)panel(p,j===0?accent:gunmetal,0,-.089-j*.014,.102,.071,.008,.006,.002,.13,0,.26*k);
  cylinder(p,dark,0,-.206,0,.071,.069,.026,14);
 }
}


function smoothHood(p,heavy,light,accent){
 const m=group(p),shape=group(m);
 shell(shape,[[-.05,.04,.044,.022],[-.027,.078,.085,.033],[-.005,.091,.103,.024],[.049,.108,.136,.005],[.11,.118,.14,-.003],[.157,.115,.127,-.009],[.197,.091,.108,-.014],[.222,.052,.063,-.02],[.232,.001,.002,-.019]],pearl);
 shell(shape,[[.057,.119,.143,.004,-.011],[.083,.12,.148,.003,-.014],[.111,.121,.145,.003],[.137,.119,.14,-.001,.007]],0x233742,0,-1.41,2.82);
 shell(shape,[[.085,.121,.15,.004,-.013],[.095,.122,.15,.004,-.012]],accent,0,-1.33,2.66);
 shell(shape,[[.058,.123,.143,.005,-.011],[.065,.123,.147,.005,-.012]],gunmetal,0,-1.38,2.76);
 for(let s of [-1,1]){
  cylinder(m,coal,s*.114,.077,-.009,.045,.045,.019,16,0,0,Math.PI/2);
  cylinder(m,white,s*.125,.077,-.009,.036,.036,.011,16,0,0,Math.PI/2);
  cylinder(m,accent,s*.132,.077,-.009,.019,.019,.006,16,0,0,Math.PI/2);
  panel(m,gunmetal,s*.061,.024,.118,.021,.021,.012,.005,-.4,s*.55,s*.37);
  if(heavy)panel(m,white,s*.112,.024,-.047,.028,.126,.103,.014,-.19);
 }
 if(light){
  panel(m,dark,0,.088,-.134,.107,.071,.04,.013);
  cylinder(m,accent,0,.084,-.155,.023,.023,.057,14,.28);
  cylinder(m,white,0,.003,-.181,.018,.032,.145,12,.28);
 }else if(heavy){
  panel(m,metal,0,.132,-.135,.154,.064,.044,.012);
  panel(m,accent,0,.183,-.114,.077,.049,.047,.01);
 }
 fieldMask(m,heavy,light,accent);
 if(accent===0xf7c158){
  // Split ceramic brow, cheek sockets and visor frame of the purple training suit.
  for(const k of [-1,1]){
   pipe(m,accent,[[.012*k,.128,.126],[.072*k,.113,.121],[.111*k,.066,.08],[.108*k,.015,.094],[.076*k,-.028,.112]],.008,false,11);
   rod(m,0x8755bf,[k*.097,.055,.117],[k*.074,-.025,.124],.018,.015);
   panel(m,0xe9d5af,k*.075,-.024,.124,.029,.016,.02,.003,0,k*.32,k*.42);
  }
  panel(m,0x51416d,0,.145,.073,.037,.024,.102,.006,-.3);
  panel(m,0xffe1a4,0,.155,.111,.037,.006,.031,.001,-.31);
 }
 // Keep the smooth surfaces separate from the flat seams.
 const detail=group(m);for(const child of [...m.children])if(child.isMesh)detail.add(child);bake(detail);
 return m;
}
function jacket(p,heavy,light,accent){
 const v=group(p),padding=heavy?1.065:1;
 const vest=group(v);
 shell(vest,[[-.184,.132,.113,-.008],[-.151,.156,.131,-.009],[-.08,.177,.14,-.003],[.031,.208,.16,.003],[.091,.212,.157,.004],[.158,.189,.133],[.209,.101,.092],[.249,.087,.093]],white);
 shell(vest,[[.186,.14,.117,-.004],[.219,.115,.103],[.242,.091,.09]],0x3c5361);
 shell(vest,[[.203,.129,.117,-.003],[.214,.121,.114,-.001]],accent);
 shell(vest,[[-.166,.162,.14],[-.14,.168,.144]],gunmetal);
 const sewn=group(v);
 for(const s of [-1,1]){
  rod(sewn,0x9ba8ac,[s*.153,.161,.075],[s*.105,-.115,.119],.034,.026);
  rod(sewn,white,[s*.146,.138,.094],[s*.119,-.013,.124],.022,.017);
  panel(sewn,gunmetal,s*.126,.039,.127,.041,.062,.025,.007,0,.44*s,.19*s);
  panel(sewn,accent,s*.126,.04,.141,.034,.019,.01,.004,.03,.42*s,.2*s);
  panel(sewn,heavy?pearl:pale,s*.101,.005,-.145,.099,.284,.113,.026,-.17,s*.132);
  if(heavy){
   panel(sewn,gunmetal,s*.186,.133,-.101,.071,.226,.119,.018,-.12);
   cylinder(sewn,white,s*.196,.157,-.151,.054,.048,.251,16,-.15);
   cylinder(sewn,accent,s*.196,.185,-.155,.056,.056,.019,16,-.15);
  }
 }
 panel(sewn,0xb8c2c2,0,.031,.161,.023,.216,.019,.006,.07);
 panel(sewn,gunmetal,0,.096,.173,.069,.047,.015,.005,-.06);
 panel(sewn,accent,0,.098,.184,.053,.019,.009,.003,0,0,0,true);
 panel(sewn,white,0,.016,-.175,.128,.246,.064,.026,-.12);
 webbing(sewn,heavy,light,accent);
 bake(sewn);vest.scale.setScalar(padding);return v;
}
function softLeg(p,i,heavy,light,accent){
 const s=sgn(i),part=group(p),leg=i>=15,top=[8,12,15,18].includes(i),h=leg?.43:.254;
 const r=leg?(top?.102:.077):top?.082:.067;
 if(top&&!leg){
  ball(part,pearl,s*.006,.001,.006,r*1.033,r*1.015,r*1.05);
  panel(part,metal,s*.055,-.049,.043,.044,.066,.038,.009,0,s*.58);
  panel(part,accent,s*.061,-.048,.058,.033,.03,.029,.006,0,s*.58);
  if(heavy)cylinder(part,pale,0,-.071,0,.098,.092,.054,14);
 }else if(leg&&!top){
  ball(part,pale,0,-.007,.018,.073,.078,.085);
  panel(part,pearl,0,-.016,.07,.106,.127,.052,.019,.15);
  panel(part,accent,0,-.033,.098,.065,.015,.007,.003,.15);
 }else if(leg){
  panel(part,pale,s*.087,-.173,.017,.056,.113,.092,.016,-.109,0,.065*s);
  panel(part,white,s*.087,-.151,.054,.055,.043,.037,.01);
  if(heavy)panel(part,gunmetal,s*.094,-.187,.024,.062,.143,.129,.011);
 }
 const y=h*(top?.61:.74);
 cylinder(part,gunmetal,0,-y,0,r,r*.97,.035,15);
 cylinder(part,accent,0,.012-y,0,r*1.013,r,.012,15);
 if(!leg&&!top)cylinder(part,pearl,0,-.12,0,.077,.058,.149,16);
 guards(part,i,heavy,light,accent);
 return bake(part);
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
 function pose(t,yaw,camera){
  const x=t.x-.75*t.y,z=t.z-.45*t.y;
  const depth=Math.hypot(x-camera.x,z-camera.z);
  mesh.visible=depth<53&&t.y<2.5;
  if(!mesh.visible)return;
  mesh.position.set(x-.74,.016,z-.43);
  material.uniforms.opacity.value=(1-clamp((depth-24)/29,0,1))*.48/(1+.32*t.y);
  material.uniforms.air.value=t.y;
  const sn=Math.sin(yaw),cs=Math.cos(yaw),j=t.skeleton;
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

export function createSuit(scene,id,armor=0){
 const root=group(scene);
 const light=id===1,heavy=id===2,form=forms[+light],origin=form.origin.map(u=>new T.Vector3(...u));
 const rig=origin.map(p=>{const bone=new T.Bone();bone.position.copy(p);return bone});
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.08,roughness:.67});
 const hero=new T.SkinnedMesh(figure(+light),material);
 hero.add(...rig);root.add(hero);hero.updateMatrixWorld(true);
 const skeleton=new T.Skeleton(rig);hero.bind(skeleton);hero.frustumCulled=false;
 const refs=targets.map((n,i)=>n<0?null:origin[n].clone().sub(origin[i]).normalize());
 const gold=armor===2,plates=armor===1;
 const accent=gold?0xf7c158:heavy?0xfeb537:light?0x12bcae:0xfb592f;
 const suit=group(root),helm=(plates?helmet:smoothHood)(suit,heavy,light,accent),chest=(plates?torso:jacket)(suit,heavy,light,accent),hips=belt(suit,heavy,accent);
 const modules=[8,9,12,13,15,16,18,19].map(i=>({i,m:(plates?sleeve:softLeg)(suit,i,heavy,light,accent)}));
 const hands=[10,14].map(i=>{
  const f=group(suit);ball(f,dark,0,0,0,.065,.068,.085);
  for(let k=0;k<4;k++)panel(f,metal,0,-.038+k*.022,.05,.096,.018,.057,.006);
  return {i,m:bake(f)};
 });
 const boots=[17,20].map(i=>{
  const f=group(suit);
  panel(f,dark,0,-.022,.053,.156,.113,.278,.018);
  panel(f,metal,0,-.062,.055,.16,.051,.285,.013);
  panel(f,pale,0,.019,.046,.154,.095,.15,.022,.179);
  return {i,m:bake(f)};
 });
 // The purple practice suit changes the palette, never the joint radii.
 if(gold){
  material.color.setHex(0x915ccd);
  const pigments=new Map([[white,0x7342aa],[pearl,0xac64e4],[pale,0xf3ca72],
   [gunmetal,0x422965],[metal,0x564670],[dark,0x251d45],[coal,0x211e39]]);
  const tmp=new T.Color();
  suit.traverse(n=>{
   if(!n.isMesh)return;
   if(n.geometry.attributes.color){
    const colors=n.geometry.attributes.color;
    for(let i=0;i<colors.count;i++){
     tmp.fromBufferAttribute(colors,i);
     const code=pigments.get(tmp.getHex());
     if(code)tmp.setHex(code).toArray(colors.array,i*3);
    }
   }else{
    const code=pigments.get(n.material.color.getHex());
    if(code)n.material.color.setHex(code);
   }
  });
 }
 const prop=carbine(suit),smudge=shadow(scene);
 const affected=[];
 suit.traverse(n=>{if(n.isMesh&&n.material.emissive)affected.push(n.material)});
 let flash=0;
 root.visible=false;smudge.visible=false;
 const feet=[shadow(scene,.93),shadow(scene,.93)],cast=castShade(scene);
 const down=new T.Vector3(0,-1,0);
 function show(v){root.visible=smudge.visible=feet[0].visible=feet[1].visible=cast.mesh.visible=v}
 function pose(t,time,camera,menu){
  show(true);
  const j=t.skeleton,w=t.wide,h=t.size,z=t.thick;
  const breathe=menu?.007*Math.sin(time*1.65):0;
  if(menu){
   // Preview only. The simulated target uses the actual collision joints.
   const y=j[13];
   j.set([.216*w,y-.080*h,.202,.007*w,y-.102*h,.425],27);
   j.set([-.254*w,y-.108*h,.005,-.098*w,y-.015*h,.228],39);
  }
  root.position.set(t.x,t.y,t.z);root.rotation.y=t.face-(menu?.996:0);
  for(let i=0;i<rig.length;i++){
   const bone=rig[i];bone.position.fromArray(j,i*3);
   if(i>=3&&i<15)bone.position.y+=breathe;
   if(refs[i]){
    aimAxis(j,i,targets[i],to);
    bone.quaternion.setFromUnitVectors(refs[i],to);
    const src=origin[targets[i]].distanceTo(origin[i]);
    const len=bone.position.distanceTo(b.fromArray(j,targets[i]*3));
    if(i===8||i===9||i===12||i===13)bone.scale.set(clamp(len/src,.72,1.42),z,z);
    else bone.scale.set(z,clamp(len/src,.73,1.32),z);
   }else{
    bone.scale.setScalar(z);
    if(i===10||i===14)bone.quaternion.copy(rig[i-1].quaternion);
   }
  }
  if(t.flash!==flash){
   flash=t.flash;
   material.emissive.setRGB(flash*.76,flash*.214,flash*.043);
   for(const item of affected)item.emissive.setRGB(flash*.59,flash*.177,flash*.035);
  }
  helm.position.copy(rig[6].position);helm.scale.setScalar(z);
  helm.rotation.set(-.086+(menu?Math.sin(time*1.125)*.037:0),menu?.74+Math.sin(time*.48)*.097:.061,-t.lean*.4);
  chest.position.copy(rig[4].position);chest.scale.set(w,h,z);chest.rotation.set(.03+t.duck*.24,-.1,-t.lean*.7);
  hips.position.copy(rig[1].position);hips.scale.set(w,h,z);
  for(const {i,m} of modules){
   m.position.copy(rig[i].position);m.scale.set(z,h,z);
   m.quaternion.setFromUnitVectors(down,aimAxis(j,i,targets[i],to));
  }
  for(const {i,m} of hands){m.position.copy(rig[i].position);m.scale.setScalar(z)}
  for(const {i,m} of boots){m.position.copy(rig[i].position);m.scale.setScalar(z);m.rotation.y=.11*sgn(i)}
  cast.pose(t,root.rotation.y,camera);
  const sn=Math.sin(root.rotation.y),cs=Math.cos(root.rotation.y);
  for(let i=0;i<2;i++){
   const q=feet[i],p=rig[boots[i].i].position;
   q.position.set(t.x+p.x*cs+(p.z+.041)*sn,.021,t.z-p.x*sn+(p.z+.041)*cs);
   q.scale.set(.516*w,.72*h,1);q.rotation.set(-Math.PI/2,0,root.rotation.y,'YXZ');
   q.material.opacity=.92*clamp(1-(p.y-.105+t.y)*4,0,1);
  }
  prop.position.copy(rig[14].position);prop.position.y+=.129*z;
  prop.rotation.set(menu?.336:.075,Math.atan2(j[30]-j[42],j[32]-j[44]),menu?-.12:-.09);
  prop.scale.setScalar(z);
  smudge.position.set(t.x-.085,.019,t.z+.043);smudge.scale.set(1.66*h,1.15*h,1);smudge.material.opacity=.76/(1+t.y);
 }
 return {root,show,pose};
}

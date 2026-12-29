// Sculpted trainer shells. All dimensions are local to the view model.
// The shot origin, collision surfaces and controller response are independent.
import {block,panel,ball,hoop,cylinder,rod,sweep,pipe,dark,metal,coal,cream} from './art.js';
const gun=0x20282d,ink=0x0e161b,black=0x19191e,trim=0x69747b,rim=0xb3b8b3,slate=0x394657,
 gold=0xd39c50,gilt=0xf4d389,bronze=0x79532f,indigo=0x493887,amethyst=0xad8cff,blue=0x1d4573;
const axis=Math.PI/2,sides=[-1,1];
const barrel=(o,c,x,y,z,r,d,n=14,glow=false)=>cylinder(o,c,x,y,z,r,r,d,n,axis,0,0,glow);
function fastener(o,x,y,z,r=.004,k=1){
 cylinder(o,ink,x,y,z,r*1.4,r*1.4,r*.36,10,0,0,axis);
 cylinder(o,trim,x+k*r*.18,y,z,r,r,r*.44,8,0,0,axis);
 cylinder(o,black,x+k*r*.4,y,z,r*.48,r*.48,r*.24,6,0,0,axis);
}
// It is the edge where a head meets the shaft which makes the pin visible at ADS.
function pin(o,x,y,z,r=.004){
 barrel(o,ink,x,y,z,r*1.26,.002,12);
 barrel(o,rim,x,y,z+.0013,r,.0015,10);
 barrel(o,gun,x,y,z+.0023,r*.64,.001,6);
}
function collar(o,x,y,z,r,c,k){
 cylinder(o,c,x,y,z,r,r,.014,18,0,0,axis);
 for(let i=0;i<7;i++){
  const a=i*Math.PI*.25;
  block(o,i?ink:cream,x+k*.0072,y+Math.cos(a)*r*.77,z+Math.sin(a)*r*.77,.0024,.005,.0025,a);
 }
 cylinder(o,ink,x+k*.009,y,z,r*.57,r*.57,.005,14,0,0,axis);
 cylinder(o,trim,x+k*.012,y,z,r*.28,r*.28,.003,6,0,0,axis);
}
// Architecture, stock offset, cheek extension, vent count, charging side, top trim, emitter
// Profiles are deliberately different at the shoulder and along the hand guard.
export const profiles=[
 ['crest',0,1.14,6,-1,gold,amethyst],['relay',0,.94,6,1,0x39697a,0x88eee8],
 ['lever',.03,1.07,4,-1,0xbb7e3a,0xff7952],['wheel',-.055,.67,3,-1,0xb47949,0xffb65e],
 ['bull',.019,1.17,8,-1,0xbd7934,0xff914a],['arc',.001,1.15,6,-1,0xb9d944,0xe4ff70],
 ['ridge',.009,1.12,7,1,0x718486,0xb6dfc3],['prism',.015,1.24,4,-1,0x4660bb,0x7be9ff],
 ['twin',-.034,.92,3,-1,0xc89646,0xff983e],['relay',-.026,.96,5,1,0xba463a,0xffc484],
 ['bull',-.018,1.28,4,1,0x9daa73,0xd8ed76],['prism',-.023,.87,5,-1,0x38b8b4,0x84ffed],
 ['drive',.031,1.17,6,1,0x7db39e,0xb8fcce],['arc',.04,1.24,5,-1,0xc65336,0xff8446],
 ['box',.024,1.3,9,1,0xb78544,0xff9d48],['box',.04,1.17,5,-1,0xa6aeaa,0xff9943],
 ['ridge',.034,.91,7,-1,0x678090,0x6cd7fa],['drive',.046,1.26,4,1,0x399e99,0x9aeafe],
 ['lever',.043,.85,5,1,0xa55432,0xe3b47a],['bow',0,1,0,0,0x47b5c6,0xa4f5ff],
 ['spine',.041,.93,8,1,0xb6bfce,0x355bea],['spine',.062,1.03,6,1,0x777cc3,0x7ac9ff],
 ['drive',.051,1.18,7,-1,0x4ba6a0,0x73fcf2],['box',.085,1.33,8,1,0xb95a41,0xffaf60],
 ['ridge',.009,1.22,6,1,0xd59839,0xff993e],['twin',.001,1.37,5,-1,0xc05c39,0xffa43b],
 ['slide',-.09,1.04,4,-1,0xc17d58,0xe98a65],['slide',-.094,.91,5,1,0x528c9d,0xb8dee1],
 ['slide',-.079,.98,7,1,0x7898bd,0x82ecff]
];

// Geometry measured against three views supplied by the player. The shroud
// has closed ends, separate vent throats, bright bevels and inset panels.
// All parts join the existing material batches before the first draw.
function crestFin(o,k){
 const sapphire=0x282261,amber=0x986022,edge=0xffda84,light=0xff9bc9;
 const outer=(x,y,z,w,h,d,c,angle=0)=>panel(o,c,k*x,y,z,w,h,d,.0018,0,0,k*angle);
 sweep(o,sapphire,[[-.162,-.064,.004,.006,k*.052],[-.124,-.055,.012,.014,k*.056],[-.061,-.051,.013,.017,k*.063],[-.027,-.054,.014,.019,k*.066]],.38);
 outer(.061,-.036,-.075,.017,.004,.083,0x5748a4,-.15);
 // The side shoulder joins the vent rail and continues under the fore grip.
 sweep(o,bronze,[[-.416,-.109,.016,.019,k*.072],[-.33,-.121,.026,.041,k*.073],[-.238,-.108,.026,.044,k*.072],[-.148,-.093,.022,.045,k*.057],[-.113,-.071,.012,.023,k*.056]],.73);
 sweep(o,0x1b4378,[[-.431,-.122,.012,.01,k*.084],[-.331,-.126,.022,.033,k*.087],[-.225,-.124,.023,.028,k*.082],[-.184,-.126,.016,.023,k*.073]],.77);
 for(let j=0;j<8;j++){
  const z=-.394+j*.026;
  const x=.111-.0014*j;
  pipe(o,j%4===1?edge:0x265488,[[k*(x-.011),-.093,z],[k*x,-.11,z+.005],[k*x,-.131,z],[k*(x-.013),-.154,z-.016]],.0018,false,5);
 }
 // Three recessed rectangular outlets facing the camera.
 outer(.066,-.055,-.024,.031,.044,.006,edge,.24);
 outer(.066,-.055,-.020,.028,.041,.004,amber,.24);
 for(let i=0;i<3;i++){
  const y=-.041-i*.013,x=.0627+i*.0034;
  outer(x,y,-.017,.0215,.0112,.003,0x160f19,.24);
  outer(x+.0004,y-.0025,-.015,.017,.002,.001,0x3f3435,.24);
 }
 const move=(v,n)=>v.map(([x,y,z])=>[x*k,y+n,z]);
 const spline=[[.073,-.051,-.318],[.083,-.063,-.267],[.069,-.052,-.22],[.057,-.045,-.147],[.06,-.045,-.115]];
 pipe(o,amber,move(spline,-.003),.0056,false,12);
 pipe(o,edge,move(spline,.0003),.003,false,12);
 pipe(o,light,move(spline,.002),.00125,true,12);
 // Folded cheek with a cutout at the fore end and a blue inset.
 sweep(o,gold,[[-.52,-.063,.019,.012,k*.073],[-.497,-.059,.026,.018,k*.076],[-.459,-.084,.02,.043,k*.078],[-.425,-.125,.012,.023,k*.078],[-.374,-.141,.012,.011,k*.078]],.36);
 sweep(o,blue,[[-.449,-.124,.008,.014,k*.085],[-.417,-.121,.017,.031,k*.083],[-.375,-.122,.019,.034,k*.082],[-.285,-.125,.018,.032,k*.08],[-.236,-.124,.007,.018,k*.077]],.73);
 for(let i=0;i<9;i++){
  const z=-.424+.021*i;
  pipe(o,i%3===0?gold:0x173456,[[k*.08,-.09,z],[k*.098,-.106,z-.008],[k*.1,-.133,z-.006],[k*.086,-.15,z+.004]],.0016,false,5);
 }
 const path=[[.091,-.067,-.506],[.102,-.089,-.485],[.103,-.136,-.452],[.095,-.159,-.417],[.097,-.158,-.32],[.097,-.157,-.25]];
 pipe(o,amber,move(path,0),.007,false,13);
 pipe(o,edge,move(path,.002),.0022,false,13);
 const accents=[[.091,-.148,-.26],[.094,-.143,-.236],[.091,-.124,-.213],[.075,-.097,-.17],[.067,-.065,-.128]];
 pipe(o,amber,move(accents,0),.0048,false,12);
 pipe(o,gilt,move(accents,.003),.0023,false,12);
 pipe(o,light,move(accents,.004),.0012,true,12);
 // Polished layers across the upper surface.
 for(let j=0;j<4;j++){
  const z=-.113+.009*j;
  pipe(o,j===0?bronze:gold,[[.047*k,-.049,z],[.054*k,-.051,z+.006],[.055*k,-.068,z+.008]],.0026,false,5);
 }
 for(let j=0;j<3;j++){
  const x=.039+j*.008;
  const line=[[x,-.049,-.47],[x+.014,-.037,-.423],[x+.011,-.046,-.335],[x,-.045,-.235],[x-.009,-.045,-.157]];
  pipe(o,j===1?0x553497:gold,move(line,.0008),.004,false,11);
  pipe(o,j===1?amethyst:gilt,move(line,.0039),.0012,true,11);
 }
 // Nested bevels around the facet leave a dark seat visible.
 for(let j=0;j<3;j++){
  const z=-.328+j*.023;
  rod(o,j===1?bronze:gilt,[.049*k,-.049,z],[.098*k,-.085,z+.009],.0045,.006);
  rod(o,j===1?light:0xffdf79,[.05*k,-.045,z],[.1*k,-.082,z+.009],.0015,.002,true);
 }
 sweep(o,0x54306a,[[-.375,-.085,.003,.004,k*.094],[-.324,-.079,.014,.027,k*.095],[-.252,-.062,.003,.006,k*.086]],.73);
 sweep(o,0x61bce7,[[-.37,-.086,.002,.004,k*.099],[-.325,-.077,.017,.023,k*.098],[-.266,-.061,.003,.005,k*.09]],.9);
 pipe(o,0xbbf4ff,[[k*.106,-.083,-.347],[k*.112,-.072,-.322],[k*.098,-.072,-.284]],.002,true,5);
 for(let j=0;j<3;j++){
  const z=-.474+j*.009;
  pipe(o,j===1?amber:0x80512a,[[k*.098,-.077,z],[k*.094,-.056,z-.001],[k*.074,-.046,z+.001]],.0013,false,5);
 }
}
function ionHousing(o){
 const skin=0xc4e23a,bez=0xe8f97c,graphite=0x212125,ice=0x45b9e2;
 for(const k of sides){
  sweep(o,skin,[[-.716,-.118,.01,.014,k*.047],[-.645,-.095,.026,.036,k*.065],[-.51,-.096,.031,.047,k*.068],[-.49,-.099,.027,.033,k*.067],[-.461,-.107,.003,.02,k*.065]],.52);
  sweep(o,graphite,[[-.513,-.136,.016,.053,k*.078],[-.482,-.132,.027,.059,k*.079],[-.448,-.127,.023,.048,k*.081]],.46);
  sweep(o,skin,[[-.458,-.112,.012,.028,k*.071],[-.414,-.088,.026,.043,k*.078],[-.249,-.083,.029,.043,k*.076],[-.184,-.093,.027,.032,k*.076],[-.167,-.102,.009,.021,k*.069]],.52);
  sweep(o,skin,[[-.54,-.173,.009,.014,k*.071],[-.435,-.161,.027,.03,k*.084],[-.343,-.183,.021,.027,k*.085],[-.267,-.199,.008,.013,k*.065]],.55);
  for(const x of [[.083,-.469,.075],[.096,-.186,.052]]){
   panel(o,graphite,k*x[0],-.125,x[1],.026,x[2],.022,.004,.2,0,-k*.56);
  }
  pipe(o,bez,[[k*.067,-.053,-.434],[k*.084,-.042,-.387],[k*.083,-.041,-.267],[k*.081,-.052,-.219]],.0021,false,8);
  pipe(o,0x394149,[[k*.074,-.14,-.614],[k*.101,-.131,-.439],[k*.106,-.133,-.315],[k*.106,-.172,-.227]],.006,false,9);
  pipe(o,0x8bbbd6,[[k*.077,-.165,-.576],[k*.104,-.156,-.452],[k*.106,-.183,-.36],[k*.083,-.193,-.303]],.002,false,7);
  for(const z of [-.582,-.293])fastener(o,k*.102,-.091,z,.006,k);
  panel(o,ice,.083*k,-.117,-.657,.02,.024,.071,.004,-.1,.2*k);
 }
 // Enamel bird and split ring on the left clamp.
 cylinder(o,slate,-.098,-.063,-.22,.034,.034,.012,24,0,0,axis);
 cylinder(o,0x302e29,-.106,-.063,-.22,.026,.026,.011,20,0,0,axis);
 hoop(o,bronze,-.114,-.071,-.216,.012,.0024,0,.59);
 pipe(o,gilt,[[-.106,-.056,-.219],[-.118,-.066,-.203],[-.121,-.083,-.208]],.0024,false,6);
 const shell=0xfff0c9,leaf=0x78a628;
 ball(o,shell,-.124,-.102,-.208,.013,.024,.013);
 ball(o,leaf,-.123,-.085,-.207,.013,.012,.013);
 ball(o,leaf,-.129,-.106,-.2,.008,.015,.008);
 ball(o,0x24221a,-.129,-.083,-.196,.0021,.0021,.0022);
 rod(o,0xed6816,[-.132,-.086,-.209],[-.142,-.087,-.209],.005,.001);
 rod(o,0xfb9662,[-.146,-.103,-.212],[-.113,-.098,-.197],.0024,.0035);
 // Recessed rear accumulator, metal clamp and broken lime arc.
 barrel(o,0x191d24,-.054,-.116,-.035,.063,.125,24);
 for(let i=0;i<4;i++)barrel(o,i===2?0x47464b:0x282832,-.054,-.116,-.094+i*.028,.066,.011,22);
 barrel(o,0x0d1419,-.054,-.116,.03,.063,.018,24);
 barrel(o,0x363239,-.054,-.116,.042,.059,.008,24);
 barrel(o,0x161921,-.054,-.116,.048,.048,.008,24);
 hoop(o,skin,-.054,-.116,.054,.054,.004,0,0,false,4.65);
 barrel(o,0x64d7fb,-.054,-.116,.052,.019,.006,18,true);
}
function longRail(o,front){
 const pearl=0xceced1,blue=0x264dca,titan=0x43434e,rail=0x262127;
 const end=front+.009;
 for(const k of sides){
  sweep(o,pearl,[[end-.041,-.113,.007,.029,k*.026],[end+.037,-.103,.019,.063,k*.041],[-.384,-.101,.023,.065,k*.053],[-.251,-.103,.021,.069,k*.052],[-.198,-.115,.013,.058,k*.045],[-.165,-.137,.006,.019,k*.038]],.59);
  pipe(o,blue,[[k*.041,-.094,end-.028],[k*.063,-.069,end+.079],[k*.076,-.068,-.321],[k*.069,-.081,-.237],[k*.055,-.128,-.196]],.004,false,12);
  for(const z of [-.31,-.57]){
   cylinder(o,titan,k*.071,-.091,z,.016,.016,.043,12,0,0,axis);
   cylinder(o,blue,k*.096,-.091,z,.014,.014,.012,12,0,0,axis);
   fastener(o,k*.101,-.091,z,.006,k);
  }
  panel(o,0x65737f,k*.063,-.122,-.41,.009,.056,.245,.003);
  for(let j=0;j<4;j++)panel(o,0x162631,k*.069,-.123,-.479+j*.036,.006,.029,.016,.002,.27);
 }
 panel(o,rail,0,-.048,(front-.278)*.5,.054,.018,-front-.253,.003);
 for(let i=0;i<14;i++){
  const z=front+.025+.038*i;
  panel(o,rail,0,-.033,z,.052,.013,.027,.003);
  panel(o,0x524846,0,-.026,z-.011,.049,.002,.003,.0006);
  if(i%4===1){
   cylinder(o,0x775e55,0,-.026,z,.009,.009,.002,10);
   cylinder(o,0x272329,0,-.024,z,.004,.004,.002,6);
  }
 }
}

function crest(o){
 // Swept split cheeks, a gilded rim and an inset ribbed spine.
 const ice=0x87d9fb;
 sweep(o,bronze,[[-.25,-.097,.045,.036],[-.19,-.095,.062,.042],[-.075,-.089,.059,.039],[.036,-.083,.044,.03],[.084,-.118,.042,.037]],.54);
 sweep(o,gold,[[-.198,-.094,.052,.026],[-.143,-.083,.059,.035],[-.087,-.081,.056,.034],[.016,-.080,.047,.029],[.074,-.109,.045,.035]],.79);
 sweep(o,black,[[-.166,-.052,.035,.006],[-.102,-.05,.032,.007],[-.042,-.052,.034,.006],[.044,-.067,.035,.009]],.59);
 for(let j=0;j<5;j++){
  const z=-.137+j*.010;
  pipe(o,j===0?0xd5e4ff:0x946bff,[[-.029,-.043,z],[0,-.039,z+.004],[.029,-.043,z]],.0017,true,5);
  panel(o,indigo,0,-.045,z,.06-j*.0025,.007,.009,.002);
  panel(o,j===1?ice:amethyst,0,-.041,z+.001,.052-j*.0025,.001,.0016,0,0,0,0,true);
 }
 sweep(o,gilt,[[-.045,-.056,.031,.006],[-.029,-.054,.033,.008],[.012,-.057,.029,.01],[.063,-.081,.026,.01]],.65);
 sweep(o,blue,[[-.032,-.049,.027,.004],[.01,-.054,.024,.008],[.055,-.075,.023,.008]],.54);
 for(let j=0;j<7;j++)panel(o,j%2?0x85b6eb:ice,0,-.045-j*.00065-Math.max(j-3,0)*.0031,-.022+j*.011,.048-.003*j,.002,.0018,.0004,.15,0,0,j%2===0);
 for(const k of sides){
  // Narrow relief along the shoulder.
  for(let i=0;i<4;i++){
   const x=.032+i*.004;
   pipe(o,i===0?gilt:0xf6bc67,[[x*k,-.053,-.051],[(x-.003)*k,-.051,-.035],[(x-.005)*k,-.055,.001],[(x-.006)*k,-.062,.027]],.0012,false,7);
  }
  sweep(o,0x956830,[[-.038,-.083,.01,.012,k*.039],[.014,-.078,.021,.023,k*.04],[.08,-.102,.023,.032,k*.04],[.112,-.129,.013,.024,k*.037]],.52);
  // Embossed trim on the rear cheeks.
  pipe(o,bronze,[[.066*k,-.057,-.149],[.07*k,-.05,-.108],[.067*k,-.05,-.045],[.059*k,-.057,-.002]],.003,false,13);
  pipe(o,gilt,[[.062*k,-.054,-.159],[.068*k,-.048,-.106],[.064*k,-.049,-.047],[.056*k,-.056,.002]],.0018,false,12);
  for(let n=0;n<8;n++){
   const z=-.082+n*.014;
   panel(o,n%4===0?gilt:bronze,k*(.045-n*.0007),-.055+Math.min(n*.0008,.002),z,.01,.002,.002,.0004,0,.4*k);
  }
  const edge=(c,r,offset,up,glow=false)=>pipe(o,c,[[-.24,.041,-.082],[-.143,.054,-.063],[-.099,.047,-.055],[-.075,.042,-.052],[-.05,.036,-.052]].map(([z,x,y])=>[k*(x+offset),y+up,z]),r,glow,13);
  edge(gilt,.004,.002,0);edge(bronze,.002,.006,-.003);edge(amethyst,.0013,.001,.004,true);
  crestFin(o,k);
  sweep(o,gold,[[-.545,-.104,.006,.038,k*.044],[-.512,-.097,.025,.057,k*.057],[-.461,-.103,.018,.063,k*.058],[-.397,-.126,.011,.051,k*.058],[-.289,-.13,.019,.041,k*.056],[-.205,-.127,.012,.053,k*.056]],.5);
  sweep(o,blue,[[-.49,-.121,.01,.033,k*.069],[-.444,-.127,.017,.038,k*.069],[-.328,-.128,.014,.031,k*.066],[-.246,-.135,.006,.026,k*.069]],.62);
  for(let j=0;j<4;j++){
   pipe(o,j===0?gilt:bronze,[[k*(.072-j*.004),-.05-j*.007,-.512],[k*(.073-j*.004),-.052-j*.007,-.486],[k*(.066-j*.004),-.072-j*.007,-.449],[k*(.056-j*.004),-.088-j*.007,-.401]],.0015,false,8);
  }
  for(let i=0;i<8;i++)panel(o,i===0||i===7?gold:0x385f83,k*(.086-.0007*i),-.128,-.445+.023*i,.004,.061,.005,.001,.35,0,-.1*k);
  for(const offset of [0,.011]){
   pipe(o,offset?bronze:gilt,[[.045*k,-.049-offset,-.54],[.073*k,-.051-offset,-.508],[.082*k,-.076-offset,-.485],[.084*k,-.145-offset,-.47],[.086*k,-.167-offset,-.434],[.082*k,-.165-offset,-.339],[.078*k,-.149-offset,-.271]],offset?.002:.004,false,23);
  }
  pipe(o,gilt,[[k*.044,-.078,-.411],[k*.063,-.083,-.346],[k*.077,-.09,-.302],[k*.073,-.077,-.23],[k*.058,-.073,-.184]],.003);
  cylinder(o,bronze,.077*k,-.075,-.504,.015,.015,.005,12,0,0,axis);
  fastener(o,.081*k,-.075,-.504,.0065,k);
  // Cut crystal in the side shield.
  sweep(o,indigo,[[-.312,-.103,.003,.002,k*.073],[-.269,-.098,.012,.023,k*.076],[-.214,-.094,.003,.002,k*.067]],.82);
  sweep(o,ice,[[-.296,-.104,.002,.001,k*.079],[-.269,-.097,.012,.014,k*.081],[-.226,-.095,.004,.001,k*.071]],.86,true);
  pin(o,.043*k,-.073,-.04);
 }
}
function arc(o,paint,signal,main){
 const x=main?.048:.063,h=main?.052:.063;
 // Asymmetric accumulator and the shoulder of the induction chamber.
 barrel(o,gun,-x,-.110,-.221,h,.482,24);
 barrel(o,paint,.015,-.126,-.044,h*1.12,.196,26);
 barrel(o,paint,-.003,-.126,-.074,h*1.12,.213,26);
 for(let j=0;j<6;j++)barrel(o,j===4?signal:j%2?slate:ink,-x,-.110,-.136+j*.026,h+.001,.012,20,j===4);
 barrel(o,black,-x,-.11,.016,h*.98,.018,20);
 barrel(o,trim,-x,-.11,.024,h*.82,.007,20);
 barrel(o,ink,-x,-.11,.03,h*.64,.008,20);
 barrel(o,signal,-x,-.11,.035,h*.55,.005,18,true);
 sweep(o,paint,[[-.188,-.108,.036,.037],[-.148,-.088,.052,.043],[-.081,-.094,.059,.046],[-.034,-.108,.059,.056],[.032,-.123,.052,.056],[.063,-.138,.045,.058]],.59);
 for(const k of sides){
  const edge=[[k*.044,-.043,-.243],[k*.067,-.049,-.211],[k*.099,-.085,-.171],[k*.112,-.12,-.143]];
  pipe(o,ink,edge,.009,false,10);
  pipe(o,rim,edge.map(([a,b,d])=>[a,b+.004,d+.005]),.004,false,10);
  panel(o,black,k*.066,-.058,-.196,.027,.01,.103,.003,-.019,0,-k*.58);
  panel(o,rim,k*.069,-.056,-.197,.022,.002,.095,.001,-.019,0,-k*.58);
  for(let j=0;j<5;j++)panel(o,j===1?signal:gun,k*.08,-.105,-.50+j*.035,.02,.077,.02,.003,.24,0,-k*.21,j===1);
  pipe(o,black,[[.073*k,-.142,-.423],[.098*k,-.134,-.392],[.114*k,-.13,-.196],[.083*k,-.162,-.047]],.006);
 }
 // Flush, inclined ammunition display. Its projected coordinates drive the HUD.
 panel(o,slate,0,-.064,.036,.057,.019,.074,.006,.262);
 panel(o,rim,0,-.055,.037,.048,.006,.065,.002,.262);
 panel(o,ink,0,-.052,.037,.043,.005,.061,.002,.262);
 for(let j=0;j<4;j++)panel(o,signal,.027,-.058+j*.0028,.051-j*.011,.003,.003,.008,0,.26,0,0,true);
 pipe(o,0xd8eb83,[[.001,-.045,-.151],[.001,-.044,-.094],[.001,-.045,-.064]],.0013,false,5);
}

function stock(o,profile,r,base,small){
 const [kind,back,s,,side,c,tint]=profile;
 const heavy=kind==='box'||kind==='drive',marks=kind==='lever'||kind==='spine';
 const end=back+.128;
 if(small){
  sweep(o,gun,[[-.163,base,r,.05],[-.12,base+.004,r*1.18,.049],[-.058,base+.002,r,.045],[-.025,base+.002,r*.77,.04]],.52);
  sweep(o,slate,[[-.236,-.075,r*.92,.027],[-.108,-.067,r,.029],[-.032,-.067,r*.95,.028],[-.017,-.072,r*.8,.021]],.46);
  for(const k of sides){
   for(let j=0;j<6;j++)panel(o,ink,k*r,-.085,-.137+j*.014,.007,.048,.006,0,.36);
   panel(o,c,k*r*.72,-.047,-.091,.015,.01,.10,.003);
   panel(o,tint,k*r*.68,-.061,-.021,.006,.006,.003,.001,0,0,0,true);
   pin(o,k*r*.62,-.086,-.018,.003);
  }
  panel(o,ink,0,-.064,-.014,r,.028,.011,.003);
  panel(o,trim,0,-.062,-.008,r*.8,.017,.002,.001);
  for(let j=-1;j<=1;j++)block(o,j?ink:tint,j*.008,-.064,-.005,.004,.01,.002,0,0,0,!j);
  if(kind==='wheel'){
   barrel(o,bronze,0,base-.005,-.16,.08,.015,20);
   for(let j=0;j<6;j++)barrel(o,brassTrim(j),.061*Math.sin(j*Math.PI/3),base-.005+.061*Math.cos(j*Math.PI/3),-.148,.012,.01);
   panel(o,gun,0,-.047,-.033,.024,.03,.042,.005,-.36);
  }
  return;
 }
 function brassTrim(j){return j%2?gilt:trim}
 const h=heavy?.062:.05;
 if(kind==='lever'||kind==='bull'||heavy){
  sweep(o,kind==='lever'?0x654232:slate,[[-.147,base,r,h],[-.057,base-.017,r*.87,h],[.032,base-.031,r*.78,h*.97],[end,base-.046,r*.94,h*1.55]],.6);
  for(const k of sides){
   panel(o,c,r*k*.87,base-.016,end-.078,.014,.049,.147,.006,.14,.028*k);
   for(let j=0;j<3;j++)panel(o,ink,r*k*.98,base-.019,end-.102+.019*j,.005,.029,.006,.001,.38);
  }
 }else{
  for(const k of sides){
   barrel(o,trim,k*r*.52,base-.005,.018+back*.5,.016,.236+back);
   for(let j=0;j<3;j++)barrel(o,j===1?c:gun,k*r*.52,base-.005,end-.062+.011*j,.018,.008);
   rod(o,dark,[k*r*.49,base-.054,-.056],[k*r*.55,base-.094,end-.012],.028,.022);
  }
  sweep(o,gun,[[-.073,base,r*.96,h],[-.024,base,r*.82,h*.86],[.028,base,r*.67,h*.72],[end-.011,base-.006,r*.69,h*.73]],.58);
 }
 sweep(o,ink,[[end-.029,base-.042,r*.91,.084],[end-.014,base-.042,r*.96,.094],[end+.014,base-.042,r*.82,.093],[end+.024,base-.042,r*.76,.081]],.38);
 for(let j=0;j<6;j++)panel(o,gun,0,base-.095+j*.021,end+.025,r*1.36,.011,.007,.003);
 if(kind==='crest'){crest(o);return}
 if(kind==='arc'){arc(o,c,tint,profile===profiles[5]);if(profile===profiles[5])ionHousing(o);return}
 const wide=r*s,slim=kind==='prism',twin=kind==='twin'||kind==='drive';
 const z0=marks?-.065:-.103;
 const dz=kind==='bull'?.048:heavy?.023:0;
 sweep(o,ink,[[-.285,base,r,.055],[-.19,base,wide,.072],[-.115,base,wide*1.11,.069],[z0+.086,base-.002,wide,.062],[.071+dz,base-.008,wide*.88,.051]],.54);
 sweep(o,kind==='lever'?bronze:kind==='spine'?slate:gun,[[-.18,-.083,wide*.76,.023],[-.14,-.072,wide*.94,.025],[-.07,-.079,wide,.029],[.005+dz,-.076,wide*.98,.023],[.069+dz,-.089,wide*.94,.024]],.72);
 for(const k of sides){
  const edge=k*wide;
  if(twin||slim||kind==='bull'){
   const x=edge*1.13,H=twin?.026:slim?.019:.022;
   barrel(o,ink,x,-.094,z0+.025,H+.003,.248,16);
   barrel(o,kind==='bull'?trim:c,x,-.094,z0+.038,H,.246,18);
   for(let j=0;j<6;j++)barrel(o,j===4?tint:ink,x,-.094,-.042+j*.017,H+.004,.009,16,j===4);
   barrel(o,gun,x,-.094,.062,H*.75,.018);
   pin(o,x,-.094,.072,.006);
   pipe(o,slim?tint:rim,[[x*.47,-.054,-.111],[x*.79,-.054,-.067],[x,-.068,-.022],[x,-.068,.05]],.002,slim);
  }else{
   const angle=k*(marks?.08:heavy?-.37:-.24);
   sweep(o,c,[[-.226,-.086,.008,.012,edge*.91],[-.131,-.083,.019,.027,edge*1.14],[-.066,-.08,.016,.028,edge*1.11],[.006+dz,-.088,.016,.033,edge*1.08],[.074+dz,-.109,.009,.024,edge*.89]],.61);
   panel(o,ink,edge*1.24,-.091,-.078,.017,.041,.126,.003,.053,0,angle);
   for(let j=0;j<(marks?3:5);j++)panel(o,j===1?tint:slate,edge*1.34,-.086,-.11+.018*j,.007,.034,.009,.002,.22,0,angle,j===1);
   if(heavy){
    panel(o,slate,edge*1.43,-.127,-.088,.035,.095,.193,.012,.07,.076*k,-k*.22);
    panel(o,c,edge*1.49,-.090,-.065,.024,.044,.096,.006,.07,.076*k,-k*.22);
    for(let j=0;j<4;j++)barrel(o,j?ink:bronze,edge*1.47,-.078,-.092+.014*j,.011,.013,8);
   }
  }
  const x=edge*(slim?.52:.79);
  sweep(o,marks?trim:c,[[-.159,-.054,.008,.009,x*.75],[-.109,-.053,.009,.008,x],[-.063,-.053,.009,.009,x],[.002+dz,-.053,.01,.007,x*1.04],[.068+dz,-.072,.009,.006,x*.93]],.63);
  pipe(o,marks?rim:tint,[[.84*x,-.045,-.139],[x,-.044,-.091],[x,-.044,-.054],[x,-.045,dz],[x*.94,-.054,dz+.042]],.0014,!marks);
  if(marks||kind==='ridge'){
   barrel(o,k===side?gun:trim,edge*1.32,-.108,-.109,.019,.136);
   barrel(o,ink,edge*1.32,-.108,-.037,.018,.018);
   pin(o,edge*1.32,-.108,-.027,.008);
  }
  pin(o,x,-.074,.068+dz,.0035);
 }
 const width=wide*(slim?.69:marks?1.27:1.16);
 panel(o,ink,0,-.057,-.042+dz,width,.016,.178,.004);
 if(slim||kind==='drive'){
  barrel(o,slate,0,-.065,-.04,.022,.168,12);
  for(let j=-1;j<=1;j++)barrel(o,tint,j*.008,-.044+Math.abs(j)*.003,-.033,.002,.135,8,true);
 }else{
  const teeth=kind==='lever'?4:heavy?6:7;
  for(let j=0;j<teeth;j++){
   const z=-.105+j*.125/(teeth-1)+dz;
   panel(o,j===teeth-2?(marks?bronze:c):kind==='bull'?trim:metal,0,-.049,z,width*.92,.006,.092/teeth,.001);
  }
 }
 panel(o,gun,0,-.063,.032+dz,width*1.14,.029,.026,.006,.16);
 for(let j=-1;j<=1;j++)panel(o,j?tint:rim,j*width*.266,-.056,.046+dz,width*.18,.003,.002,.0004,0,0,0,true);
}

export function cladding(o,bolt,i,r,base,front,small){
 const profile=profiles[i], [kind,back,s,slots,side,c,tint]=profile;
 const electric=['drive','arc','prism'].includes(kind);
 const h=small?.034:.058,mid=front*.56;
 sweep(o,gun,[[front-.012,base,r*.74,h*.74],[front+.022,base,r*.91,h*.82],[mid-.015,base,r*.96,h],[mid+.021,base,r,h*1.03],[-.14,base,r,h],[-.061,base,r*.88,h*.76]],.48);
 sweep(o,slate,[[front+.006,-.089,r*.67,.016],[front+.045,-.075,r*.84,.014],[-.159,-.067,r*.84,.017],[-.129,-.072,r*.72,.012]],.51);
 panel(o,ink,0,-.052,-.226,r*1.82,.019,.181,.006);
 for(let j=0;j<Math.floor((-front-.296)/.021);j++)
  panel(o,j%2===0?gun:slate,0,-.055,-.307-j*.021,r*1.46,.014,.013,.002);
 const last=small?-.164:-.239;
 for(const k of sides){
  if(i!==0){
   const x=r*k;
   const fore=front+.013;
   sweep(o,c,[[fore,base,.009,h*.46,x*.89],[fore+.036,base,.016,h*.85,x*.96],[last-.049,base+.006,.016,h*.8,x],[last,base+.005,.009,h*.37,x]],.68);
   const width=last-fore-.074,step=width/slots;
   panel(o,ink,x+k*.014,base+.004,(fore+last)*.5,.008,h*1.13,width+.024,.002);
   for(let j=0;j<slots;j++){
    const z=fore+.037+step*(j+.5);
    panel(o,j===0?tint:trim,x+k*.019,base+.003,z,.004,h*.87,step*.45,.001,k*side*.32,0,0,j===0&&electric);
   }
   if(electric){
    barrel(o,slate,x*1.24,base-.021,mid-.095,.024,.213);
    barrel(o,tint,x*1.25,base-.021,mid-.095,.025,.156,14,true);
    for(let j=0;j<4;j++)barrel(o,gun,x*1.25,base-.021,mid-.15+.036*j,.028,.015);
   }else if(!small){
    pipe(o,trim,[[x,-.123,fore],[x*1.29,-.082,fore+.051],[x*1.26,-.077,last-.071],[x*1.14,-.096,last]],.003);
    if(kind==='spine'||kind==='lever')barrel(o,gun,x*1.14,base-.057,front*.8,.012,-front*.37,12);
   }
   fastener(o,x+k*.014,base+.01,fore+.016,.004,k);
   fastener(o,x+k*.014,base-.011,last-.019,.004,k);
  }
  if(!small){
   panel(o,kind==='crest'?bronze:slate,k*(r+.013),base-.014,-.209,.027,.062,.119,.006,.05,0,-.14*k);
   fastener(o,k*(r+.029),base-.011,-.236,.006,k);
   collar(o,k*(r+.031),base-.015,-.19,.022,kind==='crest'?gold:c,k);
   for(let j=0;j<3;j++)panel(o,j?rim:tint,k*(r+.03),base+.006,-.218-.009*j,.005,.008,.004,0,.26);
  }
 }
 stock(o,profile,r,base,small);
 if(i===20)longRail(o,front);
 // Reciprocating carrier. Short strokes for sidearms, side lugs for precision frames.
 if(kind==='spine'||i===23){
  barrel(bolt,slate,r*1.43,-.028,0,.017,.16);
  rod(bolt,trim,[r*1.42,-.028,.041],[r*1.89,-.053,.071],.014,.013);
  ball(bolt,gun,r*1.95,-.056,.078,.018,.018,.021);
  pin(bolt,r*1.95,-.056,.097,.006);
 }else{
  const x=side*r*(small?.84:1.12);
  panel(bolt,small?black:trim,x,small?-.04:-.031,.001,.022,.025,small?.068:.109,.004);
  if(!small){
   panel(bolt,ink,x*1.19,-.033,.041,.04,.018,.028,.003,0,.22*side);
   for(let j=0;j<4;j++)panel(bolt,j===3?c:slate,x*1.19+side*(j-1.5)*.008,-.026,.041,.006,.008,.031,.001,0,side*.225);
  }
 }
}
export function hardwareDetail(o,i,r,base,bottom,front,muzzle,dual,small){
 const [kind,,,,,c,tint]=profiles[i];
 const twin=dual?.024:0;
 for(const x of dual?[-twin,twin]:[0]){
  const rad=dual?.027:i>=20&&i<=23?.04:.036;
  barrel(o,i===0?gold:trim,x,base,muzzle-.043,rad,.018,16);
  barrel(o,gun,x,base,muzzle-.05,rad*.85,.015,18);
  barrel(o,ink,x,base,muzzle-.056,rad*.63,.008,18);
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4;
   block(o,j%2?slate:c,x+Math.cos(a)*rad,base+Math.sin(a)*rad,muzzle-.015,.005,.009,.042,0,0,a);
  }
 }
 if(i===26)barrel(o,ink,0,base-.036,muzzle+.012,.024,.125);
 if(kind==='twin'||i===17)barrel(o,trim,0,base+.038,front-.025,.009,.083);
 if(i===23||i===21){
  for(let j=0;j<4;j++)barrel(o,j?ink:c,0,base,muzzle+.082+j*.023,.044,.014);
  for(const k of sides){
   rod(o,ink,[k*.036,base-.021,front],[k*.054,base-.094,front+.202],.018,.019);
   rod(o,trim,[k*.054,base-.094,front+.202],[k*.056,base-.094,front+.257],.02,.024);
  }
 }
 for(const k of sides){
  panel(o,gun,k*.029,bottom-.056,-.178,.011,.123,.065,.004,-.28);
  for(let j=0;j<5;j++)panel(o,ink,k*.035,bottom-.019-.017*j,-.184+.004*j,.003,.008,.057,.001,-.086);
 }
 if(kind==='lever')pipe(o,trim,[[0,bottom-.022,-.264],[0,bottom-.054,-.242],[0,bottom-.071,-.186],[0,bottom-.078,-.144],[0,bottom-.021,-.127]],.006);
 else if(!small)pipe(o,trim,[[0,bottom,-.226],[0,bottom-.021,-.216],[0,bottom-.033,-.228]],.005,false,6);
}


// Secondary fittings break up the silhouette at typical bench zoom. The
// housing can share a manufacturing profile while the feeding gear differs.
export function tooling(o,box,i,r,base,front,muzzle,clip){
 const [kind,,,,,paint,tint]=profiles[i];
 if(clip===5){
  for(const k of sides){
   cylinder(box,ink,.09*k,-.067,0,.102,.102,.018,20,0,0,axis);
   cylinder(box,slate,.101*k,-.067,0,.088,.088,.013,18,0,0,axis);
   cylinder(box,paint,.108*k,-.067,0,.068,.068,.009,16,0,0,axis);
   collar(box,k*.115,-.067,0,.033,gun,k);
   for(let j=0;j<10;j++){
    const a=.62832*j;
    panel(box,gun,k*.115,-.067+.051*Math.cos(a),.051*Math.sin(a),.014,.023,.008,.002,a);
   }
  }
 }
 if(i===2||i===18){
  for(const k of sides){
   // Recessed lever, wooden grip panels, exposed shell loops.
   sweep(o,0x8b4f31,[[front+.01,base-.046,.01,.02,k*r*.86],[front+.076,base-.037,.019,.048,k*r],[front+.235,base-.049,.017,.039,k*r],[front+.27,base-.055,.007,.023,k*r]],.55);
   for(let j=0;j<6;j++)panel(o,0x422e25,k*(r+.018),base-.053,front+.07+j*.025,.007,.043,.006,.001,.32);
   for(let j=0;j<(i===2?4:6);j++){
    const z=-.108-j*.028;
    cylinder(o,i===2?0xc54e36:bronze,k*(r+.046),base-.016,z,.012,.012,.072,8,.14);
    cylinder(o,gilt,k*(r+.046),base+.018,z+.005,.013,.013,.011,10,.14);
   }
   panel(o,gun,k*(r+.052),base-.018,-.156,.022,.028,.162,.005);
   pipe(o,bronze,[[.018*k,-.174,-.313],[.022*k,-.243,-.269],[.026*k,-.293,-.124],[.015*k,-.211,-.091]],.008);
  }
  if(i===18)barrel(o,gun,0,base-.045,front+.051,.023,.396);
 }
 if(i===8||i===17||i===25){
  for(const k of sides){
   const y=base+.007,z=front+.097;
   barrel(o,slate,k*(r+.011),y,z,.032,.29);
   barrel(o,paint,k*(r+.011),y,z,.036,.195,12);
   for(let n=0;n<4;n++)barrel(o,n===3?tint:gun,k*(r+.011),y,z-.066+.034*n,.038,.016,12,n===3&&i===17);
   panel(o,gun,k*r*.86,base-.04,front+.116,.094,.063,.22,.017);
   if(i===17)barrel(o,gun,k*(r+.009),base,front-.102,.019,.19,14);
  }
 }
 if(i===13||i===7){
  for(const k of sides){
   const d=i===7?.124:.16;
   sweep(o,paint,[[front-.051,base,.009,.019,.059*k],[front-.019,base+.012,.018,.056,.077*k],[front+.131,base+.012,.027,.076,d*.59*k],[front+.304,base-.009,.016,.051,d*.64*k]],.86);
   pipe(o,ink,[[k*.086,-.125,front-.018],[k*d,-.118,front+.114],[k*d,-.199,front+.214],[k*.065,-.207,-.195]],.016);
   pipe(o,tint,[[k*.093,-.125,front-.018],[k*(d+.012),-.119,front+.114],[k*(d+.012),-.199,front+.214],[k*.065,-.218,-.195]],.0055,true);
   pillar(o,k*d*.72,base+.015,front+.105,.038,paint,tint,k);
  }
  barrel(o,ink,0,base-.055,front+.07,.036,.211);
  if(i===13)barrel(o,tint,0,base-.055,front+.07,.037,.122,14,true);
 }
 if(i===4||i===10){
  // Bullpup magazine belongs behind the trigger and extends into the stock.
  for(const k of sides){
   sweep(o,i===4?0x7c5838:slate,[[-.155,-.154,.012,.052,k*.065],[-.107,-.145,.021,.073,k*.066],[.044,-.156,.023,.062,k*.061],[.082,-.173,.019,.053,k*.052]],.62);
   panel(o,gun,k*.089,-.164,-.048,.008,.04,.13,.004,.1);
   for(let m=0;m<4;m++)block(o,m?metal:paint,.096*k,-.164,-.093+.026*m,.01,.025,.013,.18);
   pipe(o,rim,[[k*.051,-.089,front+.018],[k*.089,-.093,front+.083],[k*.086,-.094,-.384],[k*.075,-.153,-.331]],.007);
  }
 }
 if(i===12||i===14||i===15){
  const power=i===12;
  if(power){
   for(let j=0;j<6;j++)barrel(o,j===1?tint:gun,0,base,front-.039*j,.047,.026,8,j===1);
   for(const k of sides)pipe(o,slate,[[.095*k,-.139,front],[.114*k,-.134,front+.183],[.128*k,-.221,-.247],[.075*k,-.253,-.123]],.022);
  }else if(i===14){
   panel(o,black,-.071,base-.061,-.251,.147,.06,.105,.014,.08,-.11);
   for(let j=0;j<5;j++){
    const x=-.074-.048*Math.sin(j*.37),y=base-.103+.05*Math.cos(j*.37);
    barrel(o,gold,x,y,-.284,.011,.109,8);
    barrel(o,bronze,x,y,-.236,.013,.015,10);
   }
  }else{
   barrel(o,slate,.082,base-.024,front+.2,.044,.279);
   for(let j=0;j<3;j++)barrel(o,0xd8552b,.082,base-.024,front+.148+.049*j,.045,.037,12);
   for(const k of sides)barrel(o,paint,.082*k,base-.009,front-.038,.013,.191);
  }
  for(const k of sides){
   const x=.084*k;
   panel(o,gun,x,base+.012,front+.174,.047,.123,.284,.018,.021);
   for(let j=0;j<(i===14?8:5);j++)panel(o,j===0?tint:paint,.107*k,base+.012,front+.08+j*(i===14?.027:.042),.013,.081,.014,.002,.24);
  }
 }
 if(i===20||i===21||i===23||i===22||i===16){
  const heavy=i===23||i===22,beam=i===22;
  if(heavy){
   sweep(o,slate,[[muzzle+.117,base,.05,.048],[front+.021,base,.089,.064],[front+.31,base,.092,.067],[front+.359,base-.018,.079,.069]],.48);
   for(const k of sides){
    for(let j=0;j<8;j++)panel(o,j===6?paint:ink,.094*k,base+.004,front+.021+j*.036,.013,.081,.024,.003,.27);
    if(beam){
     barrel(o,gun,.045*k,base,muzzle+.14,.026,.26,12);
     barrel(o,tint,.045*k,base,muzzle+.14,.028,.103,14,true);
    }
   }
  }
  const d=i===23?.139:i===16?.06:.11;
  for(const k of sides){
   if(i===23||i===20){
    panel(o,gun,k*.056,base-.094,-.296,.066,d,.128,.009,.02);
    panel(o,i===23?paint:trim,k*.076,base-.094,-.296,.042,d*.8,.096,.006);
   }
   panel(o,metal,k*r,base-.052,front+.047,.028,.057,.129,.007);
   for(let j=0;j<5;j++)block(o,j?gun:paint,k*(r+.014),base-.052,front+.007+j*.018,.008,.043,.01);
  }
  if(i===21){
   for(let j=0;j<4;j++)barrel(o,j===1?paint:slate,0,base,muzzle+.123+j*.057,.044,.052,8);
   pipe(o,tint,[[-.069,-.174,front+.057],[-.093,-.215,front+.161],[-.08,-.202,-.344]],.006,true);
  }
 }
 if(i===28||i===27||i===26){
  for(const k of sides){
   panel(o,gun,k*(r+.007),base+.004,-.257,.029,.085,.114,.008,-.013);
   for(let j=0;j<4;j++)block(o,trim,k*(r+.022),base+.004,-.299+j*.026,.005,.061,.009,.13);
  }
  if(i===28)barrel(o,paint,0,base-.052,front+.07,.023,.154);
 }
 if(i===1||i===6||i===9||i===11){
  const isLong=i===1||i===6;
  const z=front+(isLong?.189:.113);
  for(const k of sides){
   panel(o,gun,(r+.018)*k,base-.032,z,.031,.068,isLong?.279:.187,.009);
   for(let j=0;j<5;j++){
    const d=z+(j-2)*(isLong?.044:.033);
    panel(o,j===2?paint:slate,(r+.035)*k,base-.037,d,.011,.041,.022,.003,i===6?.16:0);
   }
   if(i===11)pipe(o,tint,[[k*r,-.16,z-.11],[k*(r+.047),-.158,z-.089],[k*(r+.047),-.158,z+.066],[k*r,-.146,z+.114]],.0035,true);
  }
  if(i===6||i===9)panel(o,slate,0,base-.077,z+.051,.081,.112,.063,.009,-.46);
 }
}
function pillar(o,x,y,z,r,c,tint,k){
 cylinder(o,gun,x,y,z,r,r,.028,20,0,0,axis);
 cylinder(o,tint,x+.015*k,y,z,r*.84,r*.84,.006,16,0,0,axis,true);
 cylinder(o,c,x+.019*k,y,z,r*.6,r*.6,.005,14,0,0,axis);
}

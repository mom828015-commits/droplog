// Offline, deterministic tests. No device, game, network or external dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as pad from './controls.js';
import {Drill,weapons,drills,ranges,paceAt} from './simulation.js';
import {timing,sections,display,mapping,blocked,configPage} from './settings.js';
import {weaponFor,recoilStep,trajectory,projectPattern,spreadOffset,loadPath,basis,recoilKey,tunedPaths} from './armory.js';
import {allowed,scopeIndex,groups,zoomSwap,solutions,compatible,resolutionList,matchResolution,viewFov,opticAngle,viewport,isLong,scopeFactor,zoomRatio,extraScale,opticScalar,fov43,rawFov,OpticDrive} from './sights.js';
import {Locker,signature,measure,stepped,steady,equip,keep} from './loadout.js';
import {place,ray} from './anatomy.js';
import {envelope,speedGain,gainText} from './contact.js';
const {blank,defaults,B,advanceInput,mapPlay,turnRate,shape,lookStick,moveStick,layouts,rad,deg,fromProfile,options,sanitize,Input}=pad;
const close=(a,b,t=.0001)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
const no=new Set(),make=(c,props={})=>mapPlay({...blank(),...props},c,no,no);
const play=(g,n,u=make(g.c),hz=120)=>{
 for(let i=0;i<Math.round(n*hz);i++){
  g.advance(1/hz,typeof u==='function'?u(i):u);g.fx.length=0;
 }
 return g;
};
function ring(){
 const buf=new ArrayBuffer(2048),v=new DataView(buf),input=new Input();
 input.setBuffer(buf);
 let serial=0;
 function add({rx=0,ry=0,lx=0,ly=0,lt=0,rt=0,buttons=0,slot=0,micros}={}){
  const n=++serial,i=32+(n&31)*40;
  const write=(d,x)=>v.setInt32(i+d,x,true);
  write(4,slot);write(8,n);write(12,buttons);write(16,lt+rt*256);
  for(const [ix,x] of [lx,ly,rx,ry].entries())v.setInt16(i+20+ix*2,x,true);
  write(28,micros??n*2000);write(32,slot<0?0:1<<slot);write(0,n);v.setInt32(0,n,true);
 }
 return {add,input,v};
}
test('all editable settings have ranges, display labels and valid defaults',()=>{
 const names=new Set();
 for(const [section,info,rows] of sections){
  assert.ok(section&&info);
  for(const [k,l] of rows){
   assert.ok(l);
   if(k.startsWith('@'))continue;
   names.add(k);
   assert.ok(Object.hasOwn(defaults,k),k);
   assert.ok(String(display(k,defaults[k])).length>0);
  }
 }
 const internal=['curve','version','width','height','fovFine','sightRGB',...pad.optics.map((_,i)=>'trim'+i)];
 for(const k in defaults){
  if(!k.includes('Offset')&&!k.startsWith('custom_')&&!internal.includes(k))assert.ok(names.has(k),k);
  assert.ok(pad.bounds[k]&&pad.bounds[k][0]<=defaults[k]&&defaults[k]<=pad.bounds[k][1],k);
 }
 for(const [tab] of sections.entries())assert.doesNotMatch(configPage(defaults,tab,false),/undefined|NaN/);
 assert.deepEqual(sanitize({}),defaults);
 assert.deepEqual(sanitize({look:'5',level:NaN,heading:45,zoom:Infinity}),defaults);
});
test('dead zone, outer threshold, diagonal and adaptive center',()=>{
 assert.equal(shape(0,.055,.06,.01).r,0);
 assert.ok(shape(.989,0,0,.015).edge);
 const d=shape(1,1,.09,.02);close(Math.hypot(d.x,d.y),1);
 assert.ok(shape(.4,0,0,.01,10).x<shape(.4,0,0,.01).x);
 const p={...blank(),rx:.045,ry:-.024,lx:-.013,ly:.043};
 const c={...defaults,rightOffsetX:45,rightOffsetY:-24,leftOffsetX:-13,leftOffsetY:43};
 assert.equal(lookStick(p,c).r+moveStick(p,c).r,0);
 c.stick=1;assert.equal(lookStick(p,c).r+moveStick(p,c).r,0);
});
test('editable presets, scopes and ALC acceleration',()=>{
 const c={...defaults};
 for(let i=0;i<options.length;i++){
  pad.applyPreset(c,i);assert.equal(c.preset,i);
  for(let j=0;j<pad.optics.length;j++){
   c.optic=j;
   assert.ok(pad.viewFov(c,0)>pad.viewFov(c,1));
   const t=turnRate(c,shape(1,0,0,.01),1,2500);
   assert.ok(Number.isFinite(t.x)&&t.x>0);
   close(t.x,(c.ayaw*scopeFactor(c)+c.aextra*extraScale(c))*c.ascale/100);
  }
 }
 pad.applyPreset(c,0);
 c.turnModel=0; // Retain explicit coverage for the linear legacy envelope.
 const st=shape(1,0,0,.01);
 close(turnRate(c,st,0,0).x,240);close(turnRate(c,st,0,150).x,350);close(turnRate(c,st,0,340).x,460);
 c.delay=200;c.ramp=100;
 close(turnRate(c,st,0,199).x,240);close(turnRate(c,st,0,250).x,350);close(turnRate(c,st,0,301).x,460);
 c.invert=1;assert.ok(turnRate(c,shape(0,1,0,.01),1,0).y<0);
 c.optic=0;
 assert.equal(timing(c,false,3,2348).scale,100);
 assert.equal(timing(c,true,3,1080000/steady(c,true)).scale,1000);
 assert.equal(timing(c,true,10,150).capped,true);
 c.useOptic=1;c.o3=234;c.optic=3;c.ascale=102;
 const opt=timing(c,true,1,Math.round(360000/steady(c,true)));
 assert.equal(opt.key,'trim3');assert.equal(opt.scale,1000);
});
test('profile allowlist, scalars, two distinct internal layouts',()=>{
 assert.equal(fromProfile({},defaults),null);
 const a=fromProfile({gamepad_aim_speed:3,gamepad_look_curve:4,gamepad_aim_speed_ads_0:2,gamepad_use_per_scope_sensitivity_scalars:1,gamepad_ads_advanced_sensitivity_scalar_0:2.1,gamepad_ads_advanced_sensitivity_scalar_3:2.3,gamepad_ads_advanced_sensitivity_scalar_7:2.8,cl_fovScale:1.7,username:'never'},defaults);
 assert.deepEqual([a.look,a.curve,a.zoom,a.useOptic,a.o0,a.o3,a.o7,a.fov],[4,0,3,1,210,230,280,119]);
 assert.equal('username' in a,false);
 const b=fromProfile({gamepad_aim_speed:2,gamepad_look_curve:0,gamepad_custom_enabled:1,gamepad_custom_hip_yaw:.75,gamepad_custom_ads_pitch:.4,gamepad_custom_deadzone_in:.05,gamepad_custom_curve:.5,gamepad_custom_assist_on:0},defaults);
 assert.deepEqual([b.yaw,b.apitch,b.dead,b.expo,b.targetComp,b.assist,b.adhere],[375,200,5,15,0,30,30]);
});
test('standard USB button mapping and custom swaps have no duplicates',()=>{
 const p=pad.mapWeb({index:2,axes:[.8,-.7,-.4,.3],buttons:Array.from({length:16},(_,i)=>({pressed:i===0,value:i===6?.7:0}))});
 assert.deepEqual([p.buttons,p.lx,p.ly,p.rx,p.ry,p.lt],[B.a,.8,.7,-.4,-.3,.7]);
 const c={...defaults};
 for(let i=0;i<layouts.length;i++){
  c.layout=i;
  const m=layouts[i];
  const u=make(c,{source:'XInput',buttons:m.fire|m.aim,edge:m.hop|m.slide|m.reload|m.swap});
  assert.ok(u.hasPad&&u.shoot&&u.aim&&u.hop&&u.slideTap&&u.reload&&u.swap);
 }
 pad.updateSetting(c,'bind_aim',c.bind_fire);
 assert.equal(c.layout,4);assert.equal(c.bind_fire,0);assert.equal(mapping(c)[0][1],'RT');
 for(const k of pad.actions)for(let v=0;v<pad.pads.length;v++){
  pad.updateSetting(c,'bind_'+k,v);
  assert.equal(new Set(pad.actions.map(i=>c['bind_'+i])).size,pad.actions.length);
 }
 const broken=sanitize({...defaults,bind_fire:0});
 assert.equal(broken.bind_fire,1);
});
test('native 32-slot ring catches tap down/up and supports reconnects, timer wrap and high polling',()=>{
 const {add,input}=ring(),cfg={...defaults,device:1};
 add({micros:0xffffff40});input.read(cfg);
 add({rt:128,buttons:B.x,micros:1808});add({micros:3808});
 let x=input.read(cfg);assert.ok(x.edge&B.rt&&x.edge&B.x);assert.equal(x.buttons,0);
 assert.equal(input.batch.length,2);close(input.step,2);
 assert.equal(input.read(cfg).edge,0);
 for(let i=0;i<95;i++)add({rx:i===94?32767:10,ly:-32768});
 x=input.read(cfg);assert.ok(input.batch.length<=32);assert.equal(x.ly,-1);assert.equal(x.rx,1);
 add({slot:-1});assert.equal(input.read(cfg).slot,-1);assert.ok(input.changed);
 add({slot:1,rt:244});assert.equal(input.read(cfg).edge,0);assert.ok(input.changed);
});
test('opposite deflections cancel and a quick trigger tap reaches the simulation between repaints',()=>{
 const {input,add}=ring(),c={...defaults,adhere:0,assist:0,kick:0,device:1,drill:2},g=new Drill(c);
 add();input.read(c);
 for(let i=0;i<6;i++)add({rx:i<3?16384:-16384,rt:i===3?170:0});
 const p=input.read(c);assert.equal(input.batch.length,6);
 advanceInput(g,input,p,.012,no,no);
 close(g.time,.012);close(g.yaw,0,.0005);assert.equal(g.stats.shots,1);
 advanceInput(g,input,input.read(c),.012,no,no);
 assert.equal(g.stats.shots,1);
});

test('turn speed and shot rate stay stable across 30, 60, 120, 144, 240, 275 and 360 Hz',()=>{
 const hz=[30,60,120,144,240,275,360],errors=[];
 for(const f of hz)for(const turnModel of [0,1]){
  const c={...defaults,turnModel,drill:2,kick:0,targetComp:0,assist:0,adhere:0,spread:0};
  const g=new Drill(c),u=make(c,{rx:1,source:'XInput',buttons:B.rt});
  play(g,1,u,f);
  const intended=240+220*(1-.3*(turnModel?.615:.5));
  const d=Math.abs(g.yaw*deg+360-intended);
  errors.push(d);assert.ok(d<1e-6,'full turn '+d);
  assert.equal(g.stats.shots,18);assert.ok(g.reload>0);
  const scoped=new Drill(c);scoped.zoom=1;u.aim=true;u.shoot=false;
  play(scoped,1,u,f);
  close(scoped.yaw*deg,110*scopeFactor(c)+30*(turnModel?.181875:.75*.75/2)*extraScale(c),.00001);
 }
 console.log('maximum deviation vs analytic ramp in degrees',Math.max(...errors).toFixed(4));
});
test('all compatible optic endpoints and ADS tiers use independent angular speed and FOV',()=>{
 let count=0;
 for(let i=0;i<options.length;i++)for(const w of weapons){
  const c={...defaults,targetComp:0,assist:0,adhere:0,drill:2,weapon:w.gun};
  pad.applyPreset(c,i);c.targetComp=0; // Measure the empty-field rate even when a preset enables compensation.
  for(const j of allowed(c)){
   pad.updateSetting(c,'optic',j);
   assert.equal(c.optic,j);count++;
   const g=new Drill(c),u=make(c,{rx:1,source:'XInput',buttons:B.lt});
   g.zoom=1;play(g,.5,u);
   // Independently integrate the published knots by trapezoids, including
   // any acceleration delay and the constant tail.
   const rise=(t,r)=>{
    if(t<=0)return 0;
    if(!r)return t;
    const knots=c.alc?[[1,1]]:[[.3,.15],[.6,.4],[1,1]];
    let a=0,x0=0,v0=0;
    for(const [p,v] of knots){
     const x=p*r,d=Math.min(x,t)-x0;
     a+=d*(v0+(v-v0)*.5*d/(x-x0));
     if(x>=t)return a;
     x0=x;v0=v;
    }
    return a+t-r;
   };
   const expected=.5*c.ayaw*scopeFactor(c)+rise(.5-c.adelay/1000,c.aramp/1000)*c.aextra*extraScale(c);
   close(Math.atan2(Math.sin(g.yaw-expected*rad),Math.cos(g.yaw-expected*rad)),0,1e-6);
   assert.ok(viewFov(c,0)>viewFov(c,1));
   assert.ok(zoomRatio(c)>1);
   if(zoomSwap[j]!=null){g.switchOptic();assert.equal(g.optic,zoomSwap[j]);g.switchOptic();assert.equal(g.optic,j)}
  }
 }
 const g=new Drill(defaults);play(g,1,make(g.c,{ry:1,source:'XInput'}));assert.ok(g.pitch<=1.49);
 console.log('preset and compatible gun/optic sweeps',count);
});
function* variants(){
 for(const w of weapons)for(let alt=0;alt<=Number(!!w.alt);alt++)yield pad.syncConfig({...defaults,drill:2,weapon:w.gun,alt,backup:(w.gun+1)%weapons.length,kick:0,spread:0,life:5,duration:3,assist:0,adhere:0});
}
test('all guns and variants hit, fire in the right mode, empty reload, cool or load shells and swap back',()=>{
 const rows=[...variants()];assert.equal(weapons.length,29);assert.equal(rows.length,41);
 assert.equal(new Set(weapons.map(w=>w.name)).size,29);
 for(const c of rows){
  const g=new Drill(c),w=g.weapon;tactical(g);
  const hitInput=make(c,{edge:B.rt,buttons:B.rt|B.lt});
  g.zoom=1;
  for(let i=0;i<1300&&!g.stats.shots;i++){
   const down=!w.manual||i<153;
   g.advance(1/240,{...hitInput,tap:i===0,shoot:down});
  }
  assert.equal(g.stats.shots,1,w.label);assert.equal(g.stats.hits,0,w.label);
  assert.ok(g.shots.length>0,w.label);
  const q=g.shots[0],flight=trajectory(w,32,q.power);
  close(Math.hypot(q.vx,q.vy,q.vz),flight.v,.001);
  play(g,.3,make(c,{buttons:B.lt}));
  assert.ok(g.stats.hits>0&&g.stats.hits<=g.stats.shots,w.label);
  if(w.burst>1)assert.equal(g.stats.shots,w.burst,w.label);
  assert.ok(g.stats.damage>0&&g.stats.bullets>=g.stats.shots);
  g.rounds[g.gun]=0;g.reload=0;g.startReload();
  assert.ok(g.reload>0,w.label);close(g.reload,w.empty);
  play(g,g.reload+(w.shell?(w.capacity-1)*w.load:0)+.18);
  assert.equal(g.ammo,w.capacity,w.label);
  g.swap();assert.equal(g.gun,c.backup);assert.ok(g.swapping>0);
  play(g,g.swapping+.1);g.swap();assert.equal(g.gun,c.weapon);
  assert.equal(g.weapon.variant,w.variant);assert.equal(g.ammo,w.capacity);
 }
 function tactical(g){
  const w=g.weapon;if(w.manual)return;
  g.rounds[g.gun]--;g.startReload();
  if(w.action==='heat'){assert.equal(g.reload,0);play(g,.6);assert.equal(g.ammo,w.capacity)}
  else{close(g.reload,w.load);play(g,w.load+.06);assert.equal(g.ammo,w.capacity,w.label)}
 }
 const c={...defaults,drill:2,weapon:1,spread:0},g=new Drill(c),base=g.pitch;
 g.advance(.002,make(c,{buttons:B.rt}));assert.ok(g.pitch>base);
 play(g,1.25);close(g.pitch,base,.0001);
});
test('semi-auto, crouch, jump, slide, sprint, ADS hold and toggle',()=>{
 const c={...defaults,drill:2,weapon:3,crouch:1,toggle:1};
 const g=new Drill(c);
 play(g,.55,make(c,{source:'XInput',buttons:B.ls,ly:1}));
 assert.ok(g.speedNow>5.4);
 g.advance(.01,make(c,{edge:B.b}));assert.ok(g.sliding>0);
 g.advance(.01,make(c,{edge:B.a}));assert.ok(!g.grounded);
 play(g,1);assert.ok(g.grounded);
 g.advance(.01,make(c,{edge:B.lt|B.rt}));
 play(g,1,make(c,{buttons:B.rt}));assert.equal(g.stats.shots,1);
 assert.equal(g.zoom,1);g.advance(.01,make(c,{edge:B.lt}));play(g,.4);assert.equal(g.zoom,0);
});
test('2.2 comparison | only moving physical controller simulation gets virtual target rotation',()=>{
 const g=new Drill({...defaults,zoneModel:0}),p=make(defaults,{source:'XInput',lx:.9});
 g.targets[0].vx=3;
 g.look(p,.008);assert.ok(g.guided);assert.ok(Math.abs(g.yaw)>0);
 g.look(make(defaults,{source:'XInput'}),.008);assert.ok(!g.guided);
 g.look({...p,pointer:{x:3,y:0}},.008);assert.ok(!g.guided);
 g.look({...p,hasPad:false},.008);assert.ok(!g.guided);
 const off=new Drill({...defaults,zoneModel:0,adhere:0,assist:0});
 off.look(p,.008);assert.ok(!off.guided);close(off.yaw,0);
});
test('6 drills × 4 difficulties, moving targets, bounded state and complete charts',()=>{
 assert.equal(drills.length,6);
 for(let k=0;k<6;k++)for(let level=0;level<4;level++){
  const c={...defaults,drill:k,weapon:drills[k][4],level,duration:0,botStyle:2,spread:0,kick:0};
  const g=new Drill(c,k+level+57),u=make(c,{source:'XInput',buttons:B.rt|B.lt});
  assert.equal(g.targets.length,k===3?3:1);assert.equal(g.targets[0].plate,k===5);
  play(g,31,i=>({...u,hop:i%450===0,tap:i%58===0,move:{x:Math.sin(i/75),y:0,r:1}}),60);
  assert.ok(g.done);
  const r=g.result();assert.equal(r.secs,30);assert.ok(r.shots>0&&r.hits<=r.shots&&r.follow<=100);
  assert.ok(r.streak<=r.hits&&r.score>=0&&r.accuracy<=100&&r.chart.length<=16);
  assert.equal(r.chart.reduce((a,b)=>a+b,0),r.damage);
  assert.ok(g.impacts.length<=48&&g.shots.length<22);
  for(const b of g.targets)assert.ok(Number.isFinite(b.x+b.y+b.z+b.headY));
 }
});
test('free practice and long-session memory caps',()=>{
 const c={...defaults,drill:2,duration:3,kick:0,spread:0,life:1},g=new Drill(c,54321);
 play(g,360,make(c,{source:'XInput',buttons:B.rt|B.lt}),30);
 assert.ok(!g.done&&g.time>359&&g.history.length<=60&&g.latencies.length<=512&&g.impacts.length<=48);
 assert.ok(g.stats.kills>100&&g.stats.damage>10000&&g.result().chart.length<=46);
 assert.equal(g.stats.damage,g.stats.hits*g.weapon.dmg);
});
test('deterministic exercise repeat using same seed and input stream',()=>{
 for(let k=0;k<6;k++){
  const c={...defaults,drill:k},u=make(c,{source:'XInput',buttons:B.rt,rx:.003});
  const a=play(new Drill(c,875428),5,u),b=play(new Drill(c,875428),5,u);
  assert.deepEqual(a.stats,b.stats);assert.deepEqual(a.targets,b.targets);
 }
});

test('repeated load and profile import preserve the two independent look banks',()=>{
 const c=sanitize({});pad.updateSetting(c,'look',6);pad.updateSetting(c,'baseCurve',3);
 pad.updateSetting(c,'alc',1);pad.updateSetting(c,'yaw',382);pad.updateSetting(c,'expo',13);
 pad.updateSetting(c,'ramp',425);pad.updateSetting(c,'aextraY',133);
 const r=sanitize(JSON.parse(JSON.stringify(c)));
 assert.equal(r.yaw,382);assert.equal(r.curve,5);
 pad.updateSetting(r,'alc',0);assert.equal(r.curve,3);assert.equal(r.yaw,450);
 assert.ok(blocked('yaw',r));assert.ok(!blocked('look',r));
 pad.updateSetting(r,'alc',1);assert.ok(!blocked('yaw',r));assert.ok(blocked('look',r));
 assert.deepEqual([r.expo,r.ramp,r.aextraY,r.yaw],[13,425,133,382]);
 const disabled=fromProfile({gamepad_aim_speed:3,gamepad_look_curve:4,gamepad_aim_speed_ads_0:1,
  gamepad_custom_enabled:0,gamepad_custom_hip_yaw:.75,gamepad_custom_assist_on:0,gamepad_custom_assist_melee:1,
  gamepad_use_per_scope_ads_settings:1,gamepad_aim_speed_ads_1:4,screenWidth:1440,screenHeight:1080,
  gamepad_ads_advanced_sensitivity_scalar_1:2.44,gamepad_use_per_scope_sensitivity_scalars:1,cl_fovScale:1.6},r);
 assert.deepEqual([disabled.targetComp,disabled.meleeComp,disabled.aspect,disabled.fit,disabled.fov],[0,1,3,0,112]);
 assert.equal(disabled.ayaw,60);pad.updateSetting(disabled,'optic',1);assert.equal(disabled.ayaw,200);
 assert.equal(disabled.o1,244);pad.updateSetting(disabled,'alc',1);assert.equal(disabled.yaw,375);
 const v1=sanitize({preset:4,yaw:440,curve:5,expo:20,trigger:34,moveDead:3,optic:6,weapon:1});
 assert.equal(v1.version,2);assert.equal(v1.yaw,440);assert.equal(v1.triggerMode,5);assert.equal(v1.moveZone,3);
 assert.ok(allowed(v1).includes(v1.optic));
});
test('stick curves are monotone before and after piecewise calibration at 25%, 50%, 75%',()=>{
 for(let curve=0;curve<6;curve++)for(let expo=0;expo<=30;expo+=3)for(const d of [[100,100,100],[180,35,35],[35,180,35],[180,180,160]]){
  const c={...defaults,curve,expo,responseCal:1,cal25:d[0],cal50:d[1],cal75:d[2]};
  let old=0;for(let p=0;p<=1000;p++){
   const y=pad.response(c,p/1000);assert.ok(y+1e-7>=old&&y<=1.00001&&y>=0,curve+' '+p);old=y;
  }close(old,1);
 }
 for(let stick=0;stick<4;stick++){
  const p={...blank(),rx:.5,ry:.25,lx:-.75,ly:-.2},cfg={...defaults,stick};
  const a=pad.axes(p,cfg,true),b=pad.axes(p,cfg,false);
  assert.deepEqual([a.x,b.x].sort(),[-.75,.5].sort());assert.deepEqual([a.y,b.y].sort(),[-.2,.25].sort());
 }
});
test('all fixed and custom resolutions retain exact optical angles across presentation modes',()=>{
 let total=0;
 for(const [w,h] of [...solutions.slice(1,-1),[1388,976],[3840,1200],[5120,3200]]){
  const c={...defaults};assert.ok(matchResolution(c,w,h));
  assert.ok(resolutionList(c).includes(c.res));
  const angle=viewFov(c,1);
  for(const size of [[1920,1080,1],[1096,607,1.25],[1536,960,2],[2560,1080,1]])for(let fit=0;fit<3;fit++){
   c.fit=fit;const v=viewport(c,...size);total++;
   assert.ok(v.w+v.left*2<=size[0]&&v.h+v.top*2<=size[1]);
   assert.ok(v.rw*v.rh<9510000);close(v.aspect,w/h,1e-10);
   if(fit)close(v.stretch,1,.004);else assert.equal(v.w,size[0]);
   close(viewFov(c,1),angle);
  }
 }
 for(const bad of [[0,350],[440,768],[8000,123],[7680,4320],[1280.1,720],[640,4320],[NaN,1080]]){
  const c={...defaults};assert.ok(!matchResolution(c,...bad));assert.deepEqual(c,defaults);
 }
 const c={...defaults};pad.updateSetting(c,'aspect',3);assert.equal(c.aspect,3);
 const seen=new Set();for(let i=0;i<resolutionList(c).length;i++){seen.add(c.res);pad.updateSetting(c,'res',stepped(c,'res',1))}
 assert.equal(seen.size,resolutionList(c).length);console.log('resolution sweep',total);
});
test('every weapon, model and optic has valid close, medium or long glass and a stable gear memory',()=>{
 const c=sanitize({}),box=new Locker(c);
 box.pick(c,'optic',1);box.follow(c,1);assert.equal(c.weapon,1);assert.equal(c.backup,0);
 box.pick(c,'weapon',4);box.pick(c,'optic',9);box.pick(c,'alt',1);box.pick(c,'optic',3);box.pick(c,'alt',0);
 assert.equal(c.optic,9);box.pick(c,'alt',1);assert.equal(c.optic,3);
 box.follow(c,2);assert.equal(c.weapon,4);
 const other=new Locker(c,box.snapshot());assert.equal(other.manual,true);assert.equal(other.look(c,4).optic,3);
 for(const t of variants()){
  const list=allowed(t);assert.ok(list.length&&new Set(list).size===list.length);
  for(const j of list){
   assert.ok(scopeIndex[j]>=0&&scopeIndex[j]<groups.length);assert.equal(compatible(t,j),j);
   if(zoomSwap[j]!=null)assert.ok(list.includes(zoomSwap[j]));
   const original=signature(t);
   const swap={...t};equip(swap,true,t.weapon,t.alt,j);
   assert.notEqual(t.weapon,swap.weapon);assert.equal(swap.backup,t.weapon);assert.equal(swap.backupOptic,j);
   assert.equal(signature(t),original);
  }
 }
});
test('ballistics at 10–200 m and partial draw use time from launch, not the lens or FPS',()=>{
 let total=0;
 for(const c of variants()){
  const w=weaponFor(c),p=w.manual?[0,.5,1]:[1];
  for(const power of p)for(const distance of [10,25,50,100,150,200]){
   const g=new Drill({...c,spread:0,kick:0});
   g.kind=1;g.targets=[];g.eye=30;g.pitch=0;g.zoom=1;g.time=1;g.fire(power);
   const q=g.shots[0],r=trajectory(w,distance,power);
   assert.ok(q&&r.v>0&&r.fall>=0&&r.time>0);
   for(let i=0;i<23;i++)g.bullets(r.time/23);
   close(q.z,-distance,.00001);close(q.y,g.eye-r.fall,.00001);
   close(q.age,r.time,1e-9);total++;
   for(const optic of allowed(c)){
    const v=trajectory(weaponFor({...c,optic}),distance,power);
    assert.deepEqual(v,r);
   }
  }
 }
 console.log('flat trajectory sweep',total);
});
test('all guns have independent and finite recoil/spread at every attachment tier and after loop rollover',()=>{
 assert.equal(weapons.filter(w=>w.model).length,17);
 let ticks=0;
 for(const c of variants())for(let barrel=0;barrel<=3;barrel++)for(let level=0;level<=3;level++){
  const t={...c,magLevel:level,barrel,kick:100,spread:100},w=weaponFor(t),g=new Drill(t,7770);
  const path=projectPattern(w,t);assert.equal(path[0].x+path[0].y,0);
  assert.ok(w.capacity>0&&w.speed>0&&w.load>0&&w.empty>0&&w.zoom>0&&w.dmg>0);
  assert.ok(Number.isInteger(w.capacity));
  assert.equal(path.length,Math.max(2,Math.ceil(w.capacity/w.consume)));
  assert.ok(path.slice(1).some(p=>Math.abs(p.x)+Math.abs(p.y)>.001));
  for(let j=0;j<112;j++){
   const k=recoilStep(w,j,t,()=>g.random(),j*.08,j/112);
   assert.ok(Number.isFinite(k.x+k.y)&&Math.abs(k.x)<20&&Math.abs(k.y)<20,w.label);ticks++;
   const zero=recoilStep(w,j,{...t,kick:0},()=>g.random());
   assert.ok(!zero.x&&!zero.y);
  }
  for(let j=0;j<w.pellets;j++)assert.ok(spreadOffset(w,j,g,.6,.6,[.1,.3]).every(Number.isFinite),w.label);
 }
 console.log('recoil sweep',ticks);
});


test('joint capsules cover head, upper body and lower leg in three builds and in either suit',()=>{
 for(let body=0;body<3;body++)for(const stance of [0,1]){
  let prior=null;
  for(const outfit of [0,1]){
   const g=new Drill({...defaults,drill:2,body,stance,outfit});
   const b=g.targets[0],j=b.skeleton;
   if(prior)assert.deepEqual(j,prior);
   prior=j;
   const shoot=(x,y)=>ray(b,x,y,0,0,0,-1,40)?.zone;
   assert.equal(shoot(j[21*3],j[21*3+1]),2,body+' head');
   assert.equal(shoot(j[4*3],j[4*3+1]),1,body+' chest');
   assert.equal(shoot((j[16*3]+j[17*3])/2,(j[16*3+1]+j[17*3+1])/2),3,body+' lower leg');
   assert.equal(shoot(1.28,b.center),undefined);
   assert.equal(shoot(0,b.headY+.37),undefined);
   assert.equal(ray(b,0,b.center,0,0,0,-1,5),null);
   assert.equal(ray(b,0,b.center,0,0,0,1,45),null);
  }
 }
});
test('2.2 comparison | aim compensation distinguishes motion, distance, optics, style and mouse ownership',()=>{
 function contact(patch={},zoom=0){
  const g=new Drill({...defaults,zoneModel:0,drill:2,distance:1,...patch});
  g.zoom=zoom;g.targets[0].vx=2;
  g.look(make(g.c,{source:'XInput',lx:.8}),.004);return g;
 }
 const closeTarget=contact();assert.ok(closeTarget.guided&&closeTarget.slow>0&&closeTarget.turnHelp>0);
 assert.ok(!contact({distance:7}).guided);
 assert.ok(!contact({distance:5}).guided);
 assert.ok(contact({distance:5},1).guided);
 assert.ok(!contact({targetComp:0}).guided);
 assert.ok(contact({look:7,zoom:7}).guided);
 assert.ok(!contact({look:8,zoom:7}).guided);
 assert.ok(contact({look:8,zoom:7},1).guided);
 assert.ok(contact({look:7,zoom:8}).guided);
 assert.ok(!contact({look:7,zoom:8},1).guided);
 assert.ok(contact({look:8,zoom:8,alc:1},1).guided);
 assert.ok(!contact({optic:1,standardOptic:1,s1:8},1).guided);
 assert.ok(contact({optic:0,standardOptic:1,s1:8,zoom:8},1).guided);
 assert.ok(!contact({assistHip:0}).guided);
 assert.ok(contact({assistHip:0},1).guided);
 assert.ok(!contact({assistAds:0},1).guided);
 assert.ok(!contact({weapon:23,optic:12,assistHighHip:0}).guided);
 assert.ok(contact({weapon:23,optic:12}).guided);
 assert.ok(!contact({weapon:23,optic:13},1).guided);
 assert.ok(contact({weapon:21,optic:3},1).guided);
 assert.ok(!contact({weapon:21,optic:10},1).guided);
 assert.ok(!contact({drill:5}).guided);
 const a=contact({bubble:50}),b=contact({bubble:150});
 close(b.contact.env.sx/a.contact.env.sx,3);
 assert.ok(contact({assist:45}).slow>contact({assist:20}).slow);
 const g=new Drill({...defaults,zoneModel:0,drill:2});g.targets[0].vx=2;
 advanceInput(g,{batch:[]},{...blank(),source:'XInput',lx:1},.01,no,no,1,0);
 assert.ok(!g.guided);
 const k=new Set(['Mouse0']);assert.equal(mapPlay({...blank(),source:'XInput'},g.c,k,no).hasPad,false);
 assert.equal(g.helpTime+g.helpArc,0);
});
test('scope-only speed calibration is independent per endpoint, respects ALC and the ordinary tier bank',()=>{
 for(const lens of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]){
  const weapon=lens===12||lens===13?23:lens===16?26:21;
  for(const alc of [0,1]){
   const c=sanitize({...defaults,weapon,optic:lens,standardOptic:1,alc,useOptic:1,ascale:113});
   for(let i=0;i<8;i++){pad.updateSetting(c,'s'+i,i+1);pad.updateSetting(c,'o'+i,103+i*15)}
   const group=scopeIndex[lens];
   assert.equal(c.optic,lens);
   if(!alc)assert.equal(c.ayaw,pad.ads[group][0]);
   const measured=timing(c,true,1,360000/steady(c,true));
   assert.deepEqual([measured.key,measured.scale],['trim'+lens,1000]);
   const prev=steady(c,true);pad.updateSetting(c,'o'+((group+1)%8),330);close(steady(c,true),prev);
  }
 }
});
test('pixel calibration works for stretched screenshots; invalid or foreign paths are rejected',()=>{
 const c={...defaults,weapon:1,optic:2};
 assert.ok(matchResolution(c,1440,1080));
 const marks=[[720,540],[729,529],[737,516],[753,509]],stretch=marks.map(([x,y])=>[x*4/3,y]);
 const p=measure(c,marks,1440,1080,true),q=measure(c,stretch,1920,1080,true);
 assert.deepEqual(p,q);assert.ok(p[0][1]>0&&p[0][0]>0);
 assert.notDeepEqual(p,measure(c,stretch,1920,1080,false));
 assert.equal(measure(c,marks.slice(0,2),1440,1080),null);
 assert.equal(measure(c,[[0,0],[720,540],[721,544]],1440,1080),null);
 const w=weaponFor(c),id=recoilKey(w),base=signature(c);
 assert.ok(loadPath(id,p));
 assert.notEqual(signature(c),base);
 assert.equal(basis(w,c),'个人描点');
 assert.equal(basis(w,{...c,calibrated:0}),'趋势拟合');
 assert.notEqual(basis(weaponFor(c,c.weapon,1),c),'个人描点');
 assert.deepEqual(recoilStep(w,0,c),{x:p[0][0],y:p[0][1]});
 assert.ok(!loadPath('unknown.1',p));assert.ok(!loadPath('r-301.x',p));
 assert.ok(!loadPath(id,[p[0],[NaN,0]]));assert.ok(!loadPath(id,[[Infinity,2],p[0]]));
 assert.ok(!loadPath(id,[[1,18],p[0]]));assert.ok(!loadPath(id,Array(83).fill([0,1])));
 assert.deepEqual(tunedPaths.get(id),p);tunedPaths.delete(id);assert.equal(signature(c),base);
});
test('held reload, wind-up, three-shot gate, ADS choke and melee each respect their own trigger rules',()=>{
 const g=new Drill({...defaults,drill:2,modeTap:1});
 g.rounds[0]--;play(g,.21,make(g.c,{buttons:B.x}));assert.equal(g.reload,0);
 play(g,.09,make(g.c,{buttons:B.x}));assert.ok(g.reload>0);
 const r=new Drill({...defaults,weapon:28,drill:2});
 play(r,.375,make(r.c,{buttons:B.rt}));assert.equal(r.stats.shots,0);
 play(r,.05,make(r.c,{buttons:B.rt}));assert.equal(r.stats.shots,1);
 play(r,.3);assert.equal(r.stats.shots,3);
 const pk=new Drill({...defaults,weapon:2,drill:2});
 play(pk,1.5,make(pk.c,{buttons:B.lt}));close(pk.power,1);
 play(pk,.4);assert.equal(pk.power,0);
 const melee=new Drill({...defaults,drill:2,distance:7});
 melee.advance(.01,make(melee.c,{source:'XInput',edge:B.rs}));play(melee,.3);
 assert.equal(melee.stats.damage,30);assert.equal(melee.stats.melee,1);
 assert.equal(melee.stats.shots+melee.stats.hits,0);
});

test('keyboard movement or taps never qualify as controller input, including split samples',()=>{
 const p={...blank(),source:'XInput',lx:.45,span:4800},frame=[];
 const g={c:defaults,advance(dt,u){frame.push(u.hasPad)}};
 for(const key of ['KeyW','KeyA','KeyS','KeyD','KeyF','Mouse2','ShiftLeft']){
  const set=new Set([key]);
  assert.equal(mapPlay(p,defaults,set,no).hasPad,false);
  assert.equal(mapPlay(p,defaults,no,set).hasPad,false);
  advanceInput(g,{batch:[p,{...p,rx:.01}]},p,.0096,no,set);
 }
 assert.equal(frame.length,14);assert.equal(frame.some(Boolean),false);
 advanceInput(g,{batch:[p,{...p,rx:.01}]},p,.0096,no,no);
 assert.deepEqual(frame.slice(-2),[true,true]);
});

// Regression fixtures use only numeric controller settings and aggregate
// angular measurements. No personal recording or extracted frame is needed.
import {Sweep} from './calibration.js';
import {Scene} from './three.module.min.js';
import {Viewmodel} from './hardware.js';
function profile42(){
 const d={gamepad_aim_speed:3,gamepad_look_curve:4,gamepad_deadzone_index_look:0,
  gamepad_deadzone_index_move:1,gamepad_custom_enabled:0,gamepad_custom_deadzone_in:0,
  gamepad_custom_deadzone_out:.01,gamepad_custom_curve:0,gamepad_custom_assist_on:1,gamepad_aim_assist_melee:1,
  gamepad_use_per_scope_ads_settings:0,gamepad_use_per_scope_sensitivity_scalars:1,
  cl_fovScale:1.7,screenWidth:1920,screenHeight:1440,sightRGB:0xff08dd};
 for(let i=0;i<8;i++){
  d['gamepad_aim_speed_ads_'+i]=[1,2,2,2,2,2,3,3][i];
  d['gamepad_ads_advanced_sensitivity_scalar_'+i]=[2.1,2.3,2.3,2.3,2.8,2.8,2.8,2.8][i];
 }
 for(const part of ['hip','ads'])for(const item of ['yaw','pitch','turn_yaw','turn_pitch','turn_delay','turn_time'])
  d['gamepad_custom_'+part+'_'+item]=0;
 return d;
}
const ref42=(optic=0,weapon=20)=>fromProfile(profile42(),{...defaults,weapon,optic});
test('4–2 with regular optic table off and dormant custom bank at zero',()=>{
 const c=ref42(2);
 assert.deepEqual([c.look,c.zoom,c.standardOptic,c.useOptic,c.curve,c.baseDead,c.moveZone,c.invert,c.trigger,c.targetComp,c.meleeComp],[4,2,0,1,0,0,0,0,0,1,1]);
 assert.deepEqual([c.accent,c.sightRGB,c.ayaw,c.outer,c.alc,c.custom_outer],[4,0xff08dd,60,2,0,1]);
 for(let pass=0;pass<3;pass++){
  pad.updateSetting(c,'alc',1);assert.equal(c.outer,1);
  for(const k of ['yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp'])assert.equal(c[k],0,k);
  assert.equal(steady(c,true),0);
  pad.updateSetting(c,'alc',0);
  assert.equal(c.ayaw,60);assert.equal(c.alt,0);assert.equal(c.o7,280);
  assert.equal(c.s7,4);assert.equal(c.o2,230);assert.equal(c.s2,3);
 }
 pad.updateSetting(c,'standardOptic',1);assert.equal(c.ayaw,110);
 pad.updateSetting(c,'standardOptic',0);assert.equal(c.ayaw,60);
 pad.updateSetting(c,'useOptic',0);assert.equal(opticScalar(c),1);
 assert.equal(c.o2,230);
});
test('inert imported bank can be repaired only with exact matching local confirmation',()=>{
 const old=ref42(2);
 for(const k of ['yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp'])old['custom_'+k]=old[k];
 delete old.sightRGB;Object.assign(old,{accent:0,rightOffsetX:21,adhere:26,scale:97,trim2:990,layout:4,fov:120});
 assert.ok(pad.legacyCandidate(old,sanitize(old)));
 for(const changes of [{gamepad_custom_enabled:1},{gamepad_aim_speed:5},{gamepad_custom_ads_turn_delay:undefined},
  {gamepad_ads_advanced_sensitivity_scalar_2:1},{gamepad_custom_hip_yaw:.3},{cl_fovScale:1.2},{gamepad_look_curve:undefined}]){
  const c=sanitize(old),backup={...c};
  assert.equal(pad.repairBank(old,c,{...profile42(),...changes}),false);
  assert.deepEqual(c,backup);
 }
 const c=sanitize(old);assert.ok(pad.repairBank(old,c,profile42()));
 assert.deepEqual([c.custom_yaw,c.custom_ayaw,c.yaw,c.ayaw,c.accent,c.sightRGB,c.rightOffsetX,c.adhere,c.scale,c.trim2,c.layout],[0,0,240,60,4,0xff08dd,21,26,97,990,4]);
 assert.equal(pad.legacyCandidate(c,sanitize(c)),false);
 assert.equal(pad.repairBank({...old,custom_yaw:52},sanitize(old),profile42()),false);
});
test('measured fully accelerated yaw rates and high-FOV projection',()=>{
 const hip=ref42();assert.equal(fov43(hip),115);close(rawFov(hip),119);
 close(steady(hip,false),460);close(steady(hip,false),459.425,1);
 for(const [optic,measured] of [[0,118.717],[9,66.903],[2,42.578],[3,31.379],[10,31.315],[5,18.199]]){
  const c=ref42(optic);assert.equal(c.optic,optic);
  const expected=steady(c,true);
  close(expected,measured,.35);
  const g=new Drill(c);play(g,2,make(c,{rx:1,buttons:B.lt,lt:1}));
  close(g.spin,expected);
  const independent={...c,o7:800,s7:7};close(steady(independent,true),expected);
  const d=sanitize({...c,aspect:1,res:1,fit:1});close(steady(d,true),expected);
 }
 const p=fromProfile({...profile42(),cl_fovScale:1.67892},defaults);
 close(rawFov(p),117.5244,.001);close(fov43(p),115);
 assert.ok(opticAngle(p)<opticAngle(hip));
});
test('endpoint trims never rewrite an optic multiplier, another endpoint or hip settings',()=>{
 const a=ref42(9),b=ref42(1);close(steady(a,true),steady(b,true));
 const rate=steady(a,true);
 const cal=timing(a,true,2,720000/(rate*1.036));
 assert.equal(cal.key,'trim9');assert.equal(cal.scale,1036);
 pad.updateSetting(a,cal.key,cal.scale);
 close(steady(a,true),steady(b,true)*1.036);close(steady(a,false),steady(b,false));
 assert.equal(a.o1,b.o1);assert.equal(a.s1,b.s1);
 pad.updateSetting(a,'optic',1);close(steady(a,true),steady(b,true));
 assert.equal(a.trim9,1036);assert.equal(a.trim1,1000);
 pad.updateSetting(a,'scopeMode',4);close(steady(a,true),95*2.3*zoomRatio(a,0)/zoomRatio(a));
});

test('consistent full-stick laps under changing frame times, drift, reversal, release and zoom',()=>{
 for(const hz of [30,60,120,144,165,240,360]){
  const c=ref42(2),g=new Drill(c);g.startTrial();
  const right=make(c,{source:'XInput',rx:1,rt:1,lx:-1,ly:.7,buttons:B.rt,edge:B.rt|B.y|B.rs|B.x});
  play(g,2,right,hz);
  assert.equal(g.targets.length,0);assert.equal(g.trial.laps,2);assert.equal(g.stats.shots,0);assert.equal(g.stats.melee,0);
  close(g.trial.lap,360/460,1e-8);close(g.mx,0);assert.equal(g.slot,0);
  g.advance(1/hz,make(c,{rx:.967}));assert.ok(g.hold>0);
  g.advance(1/hz,make(c,{rx:-1}));assert.equal(g.trial.arc,0);assert.ok(g.hold<40);
  g.advance(1/hz,make(c));assert.equal(g.hold,0);assert.equal(g.trial.elapsed,0);
  const ads=make(c,{rx:-1,lt:1,buttons:B.lt});
  play(g,.68,ads,hz);assert.equal(g.trial.lap,0);assert.equal(g.trial.laps,0);
  play(g,9,ads,hz);close(g.trial.lap,360/steady(c,true),1e-7);
  assert.equal(g.trial.sign,-1);assert.equal(g.helpTime,0);assert.equal(g.done,false);
  g.startTrial();assert.equal(g.trial.lap,0);
 }
});
test('optical drive stays continuous over rapid reversals without creating a second lens',()=>{
 for(const [i,j] of Object.entries(zoomSwap)){
  const c=ref42(+i,+i===12||+i===13?weapons.findIndex(w=>w.id==='kraber'):20);
  const g=new Drill(c);assert.equal(g.optic,+i);
  g.zoom=1;const before={...g.lens.active};g.switchOptic();
  assert.deepEqual(g.lens.active,before);assert.equal(g.optic,j);
  g.lens.step(.062);const mid={...g.lens.active};
  assert.ok((mid.ratio-before.ratio)*(mid.ratio-g.lens.target.ratio)<0);
  g.switchOptic();assert.deepEqual(g.lens.active,mid);
  g.lens.step(.34);assert.equal(g.lens.from,null);assert.deepEqual(g.lens.active,before);
  let ref=1,rate=0;
  for(let t=0;t<=100;t++){
   const z=t/100,k=g.lens.ratio(z),a=g.lens.response(z);
   assert.ok(k>=ref-1e-6&&a>=rate-1e-6&&a<=1+1e-6);ref=k;rate=a;
  }
  close(ref,zoomRatio(c));close(rate,1);
 }
});
test('offline bench and live training use the same angular response for each zoom endpoint',()=>{
 for(let i=0;i<17;i++){
  const gun=i===12||i===13?weapons.findIndex(w=>w.id==='kraber'):i===16?weapons.findIndex(w=>w.id==='mozambique'):20;
  const c=ref42(i,gun),a=new Drill(c),b=new Drill(c);
  assert.equal(a.optic,i);a.startTrial();b.targets.length=0;b.pitch=0;
  for(let j=0;j<150;j++){
   const u=make(c,{rx:j<100?1:-.43,lt:j>25?1:0,buttons:j>25?B.lt:0,edge:j===95?B.ls:0});
   a.advance(.011,u);b.advance(.011,u);close(a.yaw,b.yaw,1e-8);close(a.spin,b.spin,1e-8);
  }
 }
});
test('all existing layouts survive optical calibration, presets and custom profile preview',()=>{
 for(let i=0;i<layouts.length;i++){
  const c=sanitize({layout:i});
  if(i===4)pad.updateSetting(c,'bind_hop',8);
  const bindings={...pad.layoutFor(c)};
  pad.applyPreset(c,10);
  const d=fromProfile({...profile42(),gamepad_button_layout:6},c);
  pad.updateSetting(d,'trim0',1022);
  assert.equal(d.layout,i);assert.deepEqual(pad.layoutFor(d),bindings);
  assert.deepEqual(pad.layoutFor(sanitize(d)),bindings);
 }
});
test('3D optics mount without invalid transforms or rebuilding glass at each variable step',()=>{
 const scene=new Scene(),vm=new Viewmodel(scene),visited=new Set();
 for(const [i,w] of weapons.entries())for(const alt of [0,...w.alt?[1]:[]]){
  for(const op of allowed({weapon:i,alt})){
   const g=new Drill(sanitize({weapon:i,alt,optic:op}));visited.add(g.optic);
   for(const z of [0,.43,1]){
    g.zoom=z;vm.draw(g,z);scene.updateMatrixWorld(true);
    for(const m of vm.current){
     assert.ok(m.sight&&m.optic===op);
     assert.ok(m.sight.matrixWorld.elements.every(Number.isFinite));
    }
   }
   if(zoomSwap[op]!=null){
    const first=vm.current[0].sight;g.switchOptic();g.lens.step(.04);vm.draw(g,1.04);
    assert.equal(vm.current[0].sight,first);
   }
  }
 }
 assert.equal(visited.size,17);assert.ok(vm.cache.size<=weapons.length*2);
});

test('local sweeps reject missing texture, sustained reversals, short or skipped samples',()=>{
 const c=ref42(2),s=new Sweep(c,true,640,480);
 assert.throws(()=>new Sweep({...c,res:0},false,0,0));
 assert.throws(()=>s.feed(new Uint8Array(4),0));
 const flat=new Uint8Array(s.width*s.height);flat.fill(113);
 for(let k=0;k<87;k++)s.feed(flat,k/60);
 s.feed(flat,.13);assert.equal(s.frames.length,86);
 assert.equal(s.result().ok,false);
 for(const [rate,points,count] of [[0,15,144],[55,28,21],[25,0,144],[32,6,144],[990,20,144]]){
  s.frames=Array.from({length:count},(_,i)=>({points,turn:rate/60,dt:1/60,time:(i+1)/60}));
  assert.equal(s.result().ok,false);
 }
 s.frames=Array.from({length:144},(_,i)=>({points:34,turn:(i<72?-24:24)/60,dt:1/60,time:(i+1)/60}));
 assert.equal(s.result().ok,false);
});
test('pixel estimator independently measures left and right turns with a fixed foreground',()=>{
 // Seeded equirectangular texture. The camera and timings are independent of the gain table.
 const c=ref42(2),w=320,h=240,n=w*h,tex=new Uint8Array(4096*512);
 const f=160/Math.tan(1.7*Math.atan(Math.tan(35*rad)/3));
 const theta=new Float32Array(n),latitude=new Float32Array(n),gray=new Uint8Array(n);
 for(let i=0;i<tex.length;i++){
  const x=i%4096,y=i>>12;
  tex[i]=128+38*Math.sin(.26*x+.91*Math.sin(.31*y))+42*Math.cos(.28*y-.13*x)+28*Math.cos(.22*x+.18*y);
 }
 for(let i=0;i<n;i++){
  const x=i%w-159.5,y=Math.floor(i/w)-119.5;
  theta[i]=Math.atan(x/f)*4096/(2*Math.PI);
  latitude[i]=256+Math.atan2(y,Math.hypot(x,f))*4096/(2*Math.PI);
 }
 for(const speed of [-33.2,49.6]){
  const s=new Sweep(c,true,w,h);close(s.f,f);
  for(let k=0;k<103;k++){
   const shift=2048+speed*k/60*4096/360;
   for(let i=0;i<n;i++){
    const x=theta[i]+shift,y=latitude[i],a=x|0,b=y|0,dx=x-a,dy=y-b,j=b*4096+a;
    gray[i]=i%w>143&&i%w<169&&i>34000?50:
     (tex[j]*(1-dx)+tex[j+1]*dx)*(1-dy)+(tex[j+4096]*(1-dx)+tex[j+4097]*dx)*dy;
   }
   s.feed(gray,20+k/60);
  }
  const fit=s.result();
  assert.ok(fit.ok,fit.reason);assert.equal(fit.direction,speed<0?'左':'右');
  close(fit.rate,Math.abs(speed),.45);assert.ok(fit.seconds>1.25);
 }
});

function crossing(target,self=0,distance=3,zoom=0,options={},stick={lx:.8}){
 const c=sanitize({...defaults,zoneModel:0,drill:2,distance,...options});
 const g=new Drill(c);
 g.zoom=zoom;g.targets[0].vx=target;g.vx=self;
 g.look(make(c,{source:'XInput',...stick}),1/240);
 return g;
}
test('2.2 comparison | PC correction grows smoothly to 0.30 and holds beyond the selected speed, even at close ADS',()=>{
 for(const distance of [1,2,3,4])for(const ads of [0,1]){
  let prev=0;
  for(let i=0;i<=216;i++){
   const speed=i*.05,g=crossing(speed,0,distance,ads),gain=g.followGain;
   close(g.relativeSpeed,speed);
   close(g.turnHelp,gain*speed/ranges[distance]);
   assert.ok(gain>=prev-1e-12&&gain<=.3);
   if(i>=54){close(gain,.3);assert.ok(g.followFull)}
   if(i<54)assert.ok(!g.followFull);
   prev=gain;
  }
 }
 close(crossing(1.35).followGain,.15);
 close(crossing(2.7,0,3,0,{fullSpeed:54}).followGain,.15);
 close(crossing(2.7,0,3,0,{fullSpeed:15}).followGain,.30);
 for(let full=5;full<=100;full++){
  close(speedGain(0,full),0);close(speedGain(full/20,full),.5);close(speedGain(full/10,full),1);
  assert.ok(speedGain(full/10-.0001,full)<1);
 }
});
test('2.2 comparison | tracking uses signed cross motion, never camera speed, depth speed, gait or positional pull',()=>{
 const same=crossing(4.8,4.8),counter=crossing(4.8,-4.8);
 close(same.relativeSpeed,0);close(same.turnHelp,0);close(same.followGain,0);close(same.slow,.3);
 close(counter.relativeSpeed,9.6);close(counter.followGain,.3);
 close(crossing(0,3).turnHelp,-crossing(3).turnHelp);
 close(crossing(-3).turnHelp,-crossing(3).turnHelp);
 const g=crossing(3),b=g.targets[0],u=make(g.c,{source:'XInput',rx:.1});
 b.x=9;b.z=-12;b.vx=3;b.vz=-4;g.yaw=Math.atan2(9,12)-.005;
 g.look(u,.004);close(g.relativeSpeed,0);close(g.turnHelp,0);close(g.tipHelp,0);close(g.slow,.30);
 b.vx=4;b.vz=3;g.look(u,.004);close(g.relativeSpeed,5);close(g.turnHelp,.3*5/15);
 g.vx=4;g.vz=3;
 const strafe=make(g.c,{source:'XInput',lx:.75});
 for(let i=0;i<60;i++){b.phase+=.08;place(b,0,0,1/240);g.look(strafe,1/240);assert.ok(g.contact.err<.5);close(g.tipHelp,0);close(g.turnHelp,0)}
 b.y+=.015;place(b,0,0,.004);g.look(strafe,.004);
 close(g.relativeSpeed,3.75);assert.ok(g.tipHelp>0);close(g.turnHelp,0);
});
test('2.2 comparison | no synthetic activation at rest, on drift, after stick release, or with mouse input',()=>{
 for(const stick of [{},{rx:.02},{lx:.14},{lt:1,rt:1,buttons:B.rt|B.lt}]){
  const g=crossing(5,0,3,0,{},stick);
  close(g.turnHelp,0);close(g.slow,0);assert.ok(!g.guided);
  if(stick.rx)assert.ok(g.yaw>0,'fine manual motion is preserved');
 }
 const g=crossing(5);assert.ok(g.followFull);
 const u=make(g.c,{source:'XInput',rx:.08});
 g.look(u,.004);close(g.followGain,.3);
 for(const v of [make(g.c,{source:'XInput'}),{...u,pointer:{x:.2,y:0}},{...u,hasPad:false}]){
  g.look(v,.004);assert.ok(!g.guided&&!g.followFull);close(g.turnHelp,0);close(g.tipHelp,0);
 }
 g.targets.length=0;g.look(u,.004);close(g.relativeSpeed,0);close(g.followGain,0);
 const opposite=crossing(5,0,3,0,{},{rx:-1});
 close(opposite.turnHelp,0);assert.ok(opposite.yaw<0&&opposite.slow>0);
});
test('2.2 comparison | the motion gate leaves the static brake, settings, and optic eligibility independent',()=>{
 for(const z of [0,1]){
  const fixed=crossing(0,0,2,z,{},{rx:.32}),fast=crossing(9,0,2,z,{},{rx:.32});
  close(fixed.slow,.3);close(fixed.turnHelp,0);close(fixed.slow,fast.slow);
  const disabled=crossing(9,0,1,z,{assist:0,adhere:0});
  assert.ok(!disabled.guided);close(disabled.slow+disabled.followGain,0);
 }
 for(const opt of [4,5,6,10,11]){
  const g=crossing(5,0,2,1,{weapon:21,optic:opt});
  assert.ok(!g.guided&&!g.followFull);close(g.followGain,0);
 }
 const g=crossing(6,0,3,0,{assist:0}),u=make(g.c,{source:'XInput',lx:.9});
 close(g.slow,0);assert.ok(g.followFull);
 g.yaw=Math.atan2(g.contact.env.sx*.8,g.contact.d);g.look(u,1/240);
 assert.ok(g.followGain>0&&g.followGain<.3&&!g.followFull);
 g.yaw=.5;g.look(u,1/240);close(g.followGain,0);assert.ok(!g.guided);
});
test('speed follows the control slot, is clamped on import and separates comparable scores',()=>{
 const legacy={...defaults,layout:4,assistGuide:2};delete legacy.fullSpeed;
 const c=sanitize(legacy);assert.equal(c.fullSpeed,27);assert.equal(c.layout,4);
 assert.ok(keep('fullSpeed'));assert.equal(display('fullSpeed',c.fullSpeed),'2.7 m/s');
 assert.equal(display('adhere',c.adhere),'0.30');
 assert.equal(sanitize({...legacy,fullSpeed:-4}).fullSpeed,5);
 assert.equal(sanitize({...legacy,fullSpeed:1000}).fullSpeed,100);
 assert.equal(sanitize({...legacy,adhere:50}).compStyle,4);
 const id=signature(c);pad.updateSetting(c,'fullSpeed',52);assert.notEqual(signature(c),id);
 pad.updateSetting(c,'compStyle',2);pad.updateSetting(c,'compStyle',0);
 assert.deepEqual([c.assist,c.adhere,c.fullSpeed,c.layout],[30,30,52,4]);
 assert.equal(fromProfile(profile42(),c).fullSpeed,52);
 assert.equal(signature({...c,assistGuide:0}),signature(c));
 for(const [v,label] of [[0,'0.00'],[.001,'<0.01'],[.15,'0.15'],[.297,'<0.30'],[.30,'0.30']])assert.equal(gainText(v,30),label);
});
test('2.2 comparison | three repeatable strafe speeds, smooth turnarounds, and full time are independent of render rate',()=>{
 for(let i=0;i<3;i++){
  const t=i*4;close(paceAt(t).vx,[1.35,3,5.36][i]);close(paceAt(t).x,0);
  close(paceAt(t+1/(1<<i)).vx,0);
  for(let j=1;j<400;j++){
   const a=t+j*.01,h=1e-6;
   close((paceAt(a+h).x-paceAt(a-h).x)/(2*h),paceAt(a).vx,.0001);
  }
 }
 for(const hz of [30,60,120,144,165,240,360]){
  const g=new Drill({...defaults,zoneModel:0,drill:1,distance:3,duration:3,life:5});
  g.pace=paceAt(0);play(g,5,make(g.c),hz);
  assert.ok(!g.guided);close(g.relativeSpeed,3,.002);
  const fresh=new Drill({...defaults,zoneModel:0,drill:2,distance:3}),u=make(g.c,{source:'XInput',lx:.8});
  fresh.targets[0].vx=4;
  for(let i=0;i<hz;i++){fresh.yaw=0;fresh.look(u,1/hz)}
  close(fresh.fullTime,1);close(fresh.result().fullSec,1);close(fresh.helpArc,.3*4/15*deg);
 }
});
test('stationary crossing suppresses extra turn and resets acceleration only on local target contact',()=>{
 for(const [optic,expected] of [[9,37.2],[2,23.7],[3,17.5]]){
  const c=ref42(optic);c.drill=2;c.distance=3;
  const g=new Drill(c),u=make(c,{source:'XInput',rx:1,lt:1,buttons:B.lt});
  g.zoom=1;g.hold=g.adsHold=1200;
  g.look(u,1/240);assert.ok(g.guided);close(g.slow,.30,.001);close(g.spin,expected,.16);
  assert.equal(g.adsHold,0);assert.equal(g.turnHelp,0);
  g.targets.length=0;g.look(u,1/240);
  assert.ok(!g.guided&&g.spin<steady(c,true));
  play(g,.6,u);close(g.spin,steady(c,true));
  const disabled=new Drill({...c,targetComp:0});disabled.zoom=1;disabled.hold=disabled.adsHold=1200;
  disabled.look(u,1/240);close(disabled.spin,steady(c,true));
 }
});

// Practice 2.3. All inputs below go directly to in-memory synthetic scenes.
import {cutoff,zoneWeights,zones,assistStep} from './contact.js';
import {courseFeedback,practiceRun,routeKey,newRoute,courses,labStart,labNames,routeFor,legAt,blocked as coverBlock,recordFire,recordHit,sessionResult,validAttempt,advanceLevel,nextCourse,unitSeconds} from './mastery.js';
function lesson(id,level=0,raw=false,seed=95473,config=ref42(2)){
 const r=practiceRun(config,id,level,raw,seed);
 return new Drill(r.c,r.seed,r);
}
const hand=(g,x=0,y=0,l=0,extras={})=>make(g.c,{source:'XInput',rx:x,ry:y,lx:l,...extras});
test('profile migration retains physical inputs, leaves standard ADS independent of the dormant ALC table',()=>{
 const saved=ref42(2),legacy={...saved};
 for(const k of ['zoneModel','zoneNear','cutoffScale'])delete legacy[k];
 const now=sanitize(legacy);
 assert.deepEqual([now.zoneModel,now.zoneNear,now.cutoffScale],[1,10,100]);
 assert.deepEqual(now,saved);assert.ok([0,1].every(z=>steady(now,z)===steady(legacy,z)));
 for(const k of ['zoneModel','zoneNear','cutoffScale']){
  assert.ok(keep(k));
  assert.notEqual(signature(now),signature({...now,[k]:now[k]+1}));
 }
 for(const [id,s] of courses.entries()){
  const a=practiceRun(now,id),b=practiceRun(now,id,3,true),orig=JSON.stringify(now);
  assert.equal(a.distance,s.distance);assert.equal(b.c.targetComp,0);
  for(const k of Object.keys(now))if(!['drill','botStyle','duration','distance','life','stance','hpLabel','assistGuide'].includes(k))assert.equal(a.c[k],now[k],k);
  assert.equal(orig,JSON.stringify(saved));
 }
 assert.throws(()=>practiceRun(now,-1));assert.throws(()=>practiceRun(now,courses.length+labNames.length));
 assert.throws(()=>practiceRun(now,0,5));assert.throws(()=>practiceRun(now,1.1));
});
test('standard signed thresholds, ADS optic tiers and ALC full braking at all speeds',()=>{
 const base=ref42(2),h=[20,30,50,55,60,60,60,-1],a=[20,20,30,35,50,-1,-1,-1];
 for(let tier=1;tier<=8;tier++){
  const c={...base,look:tier,zoom:tier};
  assert.equal(cutoff(c),h[tier-1]);assert.equal(cutoff(c,1),a[tier-1]);
  assert.equal(cutoff({...c,alc:1},1),-1);
  for(const f of [40,85,100,170,200]){
   c.cutoffScale=f;close(cutoff(c),h[tier-1]>0?h[tier-1]*f/100:-1);
  }
 }
 assert.equal(cutoff(base,1),20);assert.equal(cutoff({...base,standardOptic:1},1),30);
 assert.equal(cutoff({...base,standardOptic:1,optic:9},1),30);
 assert.equal(cutoff({...base,standardOptic:1,optic:0},1),20);
 close(5.36/(20*rad)/(5.36/(30*rad)),1.5);
 for(const sign of [-1,1]){
  for(const rate of [20,55,85,180]){
   const x=.63*sign;
   assert.equal(zoneWeights(x,0,sign*rate,rate).brake,0);
   assert.equal(zoneWeights(-x,0,sign*rate,rate).brake,1);
   assert.equal(zoneWeights(x,0,sign*(rate-.01),rate).brake,1);
   assert.equal(zoneWeights(x,0,sign*rate,-1).brake,1);
   assert.equal(zoneWeights(-x,0,sign*rate,-1).brake,1);
  }
 }
});
test('nested blue, amber and braking ellipses stay mirrored with no unbounded output',()=>{
 const w={},rev={};
 for(let i=-90;i<=90;i++)for(let j=-60;j<=60;j++){
  const x=i/20,y=j/24;
  zoneWeights(x,y,95,55,w);zoneWeights(-x,-y,-95,55,rev);
  assert.ok(w.blue>=w.gold&&w.gold>=w.brake&&w.blue<=1&&w.brake>=0);
  assert.equal(w.blue,rev.blue);assert.equal(w.gold,rev.gold);assert.equal(w.brake,rev.brake);
 }
 assert.equal(zoneWeights(zones.goldX+.1,0,0,-1).blue,1);
 assert.equal(zoneWeights(0,zones.blueY+.1,0,-1).blue,0);
});
function direct3(x,omega,rx,opts={},ry=0,ay=0){
 const c=sanitize({...ref42(9),drill:2,distance:3,...opts}),g=new Drill(c);
 const ct=g.getContact(),u=hand(g,rx,ry,.52),dt=1/240;
 Object.assign(ct,{side:x,signedY:ay,ay:ay*ct.env.sy/ct.d,omega:omega*rad,vomega:0,relativeSpeed:Math.abs(omega)*rad*ct.d});
 return {eff:assistStep(g,u,ct,dt),g,u};
}
test('blue cancels both extra axes independently, yellow responds only to deliberate inward input',()=>{
 for(const d of [-1,1]){
  const blue=direct3(d*2.65,55,d,{assist:0,adhere:0});
  assert.equal(blue.eff.extraFactor,0);assert.equal(blue.eff.x,0);assert.equal(blue.eff.friction,1);
  assert.equal(direct3(d*3.61,80,d).eff.extraFactor,1);
  for(const omega of [0,3,30,120,-120]){
   const inside=direct3(d*1.33,omega,d*.26),away=direct3(d*1.33,omega,-d*.26);
   assert.ok(inside.eff.x*d>0&&inside.g.followGain<=.30);
   close(away.eff.x,0);close(away.g.followGain,0);
   close(direct3(d*1.33,omega,0).eff.x,0);
   assert.ok(direct3(0,omega,0,{},d*.4,d*1.12).eff.y*d>0);
   close(direct3(0,omega,0,{invert:1},d*.4,d*1.12).eff.y,0);
  }
 }
 const slow=direct3(1.3,12,.3,{fullSpeed:100}),fast=direct3(1.3,12,.3,{fullSpeed:15});
 assert.ok(slow.g.followGain<fast.g.followGain&&fast.g.followFull&&!slow.g.followFull);
 for(let adhere=1;adhere<=80;adhere++){
  const {g}=direct3(1.3,12,.3,{fullSpeed:15,adhere});
  assert.equal(g.followGain,adhere/100);assert.ok(g.followFull);
  assert.equal(direct3(1.3,12,.3,{fullSpeed:100,adhere}).g.followFull,false);
 }
 const zero=direct3(.4,80,.8,{targetComp:0});
 assert.deepEqual(zero.eff,{x:0,y:0,friction:1,extraFactor:1});
});
test('no assist without a pad or from horizontal approach in depth, no induced rotation at rest',()=>{
 const c=sanitize({...ref42(9),drill:2,distance:3}),g=new Drill(c),b=g.targets[0];
 const u=hand(g,0,0,.7);b.vz=6;
 g.look(u,1/240);close(g.angularSpeed,0);close(g.turnHelp,0);close(g.tipHelp,0);
 b.vx=4;g.vx=4;g.look(u,1/240);close(g.angularSpeed,0);
 g.vx=-4;g.yaw=-.01;
 for(let i=0;i<120;i++){g.look(u,1/240);close(g.turnHelp,0);close(g.tipHelp,0)}
 close(g.yaw,-.01);
 for(const v of [make(c),{...hand(g,.3),pointer:{x:1,y:1}},hand(g)]){g.look(v,1/240);assert.ok(!g.guided);close(g.slow,0)}
 const l=lesson(2);
 play(l,2,make(l.c,{source:'XInput',lx:.9}),60);close(l.yaw,0);
});
test('per-body zone bounds follow posture, magnification and explicit cutoffs',()=>{
 for(const body of [0,1,2,3,4]){
  const g=lesson(0,0,false,8323,{...ref42(9),body}),b=g.targets[0],c=g.c;
  const a=envelope(c,b,7,0);
  assert.ok(a.fade===1&&a.sy>0&&a.sx>0);
  b.duck=1;place(b,0,0);assert.ok(envelope(c,b,7,0).sy<a.sy);
  assert.equal(envelope(c,b,1,0).fade,0);
  assert.equal(envelope({...c,zoneNear:30},b,2.8,0).fade,0);
  assert.equal(envelope({...c,optic:13},b,7,1).fade,0);
  assert.equal(envelope({...c,assistAds:0},b,7,1).fade,0);
  assert.equal(envelope({...c,look:8},b,7,0).fade,0);
 }
});
test('annular lab remains manual and symmetric at 30–360 Hz, including the high-speed loss case',()=>{
 for(const hz of [30,60,120,144,165,240,275,360])for(const sign of [1,-1]){
  for(const i of [0,1,2,3]){
   const g=lesson(labStart+i,0,false,10,defaults);
   const u=hand(g,-sign,0,sign*(i<2?.63:1),{rt:1,lt:1,buttons:B.rt|B.lt});
   play(g,3.2,u,hz);
   const e=Math.abs(g.lesson.error);
   assert.ok(i===3?e>9.7&&e<10.1:i%2?e>3.5&&e<9.2:e<1,[hz,sign,i,e].join('/'));
   assert.equal(g.zones.direction,i%2?0:-sign);
   assert.equal(g.stats.shots,0);close(g.zoom,0);assert.equal(sessionResult(g),null);
   close(Math.hypot(g.mx,g.mz+g.base),g.base);
  }
 }
 const slow=lesson(labStart+1);play(slow,1,hand(slow,-1,0,1));
 assert.ok(Math.abs(slow.lesson.error)>20);
 const c=ref42(2),a=lesson(labStart+4,0,false,11,c),b=lesson(labStart+5,0,false,11,c);
 assert.ok(!a.c.alc&&b.c.alc&&a.c.yaw===b.c.yaw&&!c.alc&&c.custom_yaw===0);
});

test('fresh and repeated seeds produce stable routes and increasing exercise density across all five levels',()=>{
 assert.equal(unitSeconds,45);assert.equal(courses.length,6);
 for(const id of courses.keys()){
  let count=0;
  for(let level=0;level<5;level++){
   const a=routeFor(practiceRun(defaults,id,level,false,111));
   const b=routeFor(practiceRun(defaults,id,level,true,111));
   const c=routeFor(practiceRun(defaults,id,level,false,915721));
   assert.deepEqual(a,b);assert.notDeepEqual(a,c);
   assert.ok(a.length>count);count=a.length;
   for(let i=0;i<a.length;i++){
    const row=a[i];if(i)close(a[i-1].t+a[i-1].hold,row.t);
    if(id===4&&i)assert.notEqual(row.index,a[i-1].index);
    if(id===5&&i>1)assert.ok(row.sign!==a[i-1].sign||row.sign!==a[i-2].sign);
    if(id>0&&id<4){
     const prev=legAt(row,row.t,{}),end=legAt(row,row.t+row.hold,{});
     close(prev.x,row.x);close(end.x,row.to);close(prev.vx,0);close(end.vx,0);
     assert.ok(Math.abs(legAt(row,row.t+row.hold/2,{}).vx)<=6.42);
    }
   }
   assert.ok(a.at(-1).t+a.at(-1).hold>=44.9999);
  }
 }
});
test('cover is solid to projectiles and masks assistance, including fast hits on the same simulation step',()=>{
 for(const s of [1,-1]){
  assert.ok(coverBlock(0,1.4,0,.1,1.31,-14));
  assert.ok(coverBlock(s*2,1.2,-1.85,-s*2,1.31,-1.87));
  assert.ok(!coverBlock(s*1.6,1.4,0,0,1.31,-14));
  assert.ok(!coverBlock(0,2.8,0,.2,2.51,-14));
  assert.ok(!coverBlock(0,1.3,-1.95,0,1.3,-3));
 }
 for(const hz of [30,60,144,165,240,360]){
  const g=lesson(5,0,false,783,{...defaults,scatter:1});
  const held=hand(g,0,0,0,{buttons:B.rt,rt:1});
  g.look(hand(g,.5),1/hz);assert.ok(!g.guided&&g.lesson.hidden);
  play(g,1,held,hz);
  assert.ok(g.stats.shots>6&&!g.stats.hits&&g.lesson.plan[0].wrong);
  play(g,.53,hand(g,0,0,g.lesson.plan[0].sign),hz);
  assert.ok(!g.lesson.hidden&&g.lesson.ready);
 }
});
test('a wrong switch, missed first shot and late pellet cannot steal credit from the next target',()=>{
 const g=lesson(4),l=g.lesson,a=l.plan[0],b=l.plan[1],other=g.targets[(a.index+1)%3];
 const first={},second={},late={};
 recordFire(g,first);recordHit(g,first,other);
 assert.ok(a.wrong&&!a.hit);
 recordFire(g,second);recordHit(g,second,g.targets[a.index]);
 recordHit(g,second,g.targets[a.index]);
 assert.ok(a.hit&&!a.first&&a.hits===1&&l.correct===1);
 recordFire(g,late);
 play(g,a.hold+.1,hand(g));
 assert.equal(l.leg,1);recordHit(g,late,g.targets[a.index]);
 assert.equal(b.hits,0);assert.equal(a.hits,2);
 const fresh={};recordFire(g,fresh);recordHit(g,fresh,g.targets[b.index]);
 assert.ok(b.first&&l.firsts===1&&l.correct===3);
 assert.equal(g.targets.length,3);assert.equal(l.focusContact.b.i,b.index);
});
test('scored exposure needs a hit from the selected side and a completed return',()=>{
 const g=lesson(5),l=g.lesson,m=l.plan[0],b=g.targets[0];
 const tap=()=>{const r={};recordFire(g,r);recordHit(g,r,b)};
 tap();assert.ok(!m.hit&&m.wrong);
 play(g,.12,hand(g));assert.ok(l.ready);
 play(g,.30,hand(g,0,0,-m.sign));tap();assert.ok(!m.hit);
 play(g,.6,hand(g,0,0,m.sign));tap();assert.ok(m.hit&&!m.back);
 play(g,.32,hand(g,0,0,-m.sign));play(g,.22,hand(g));
 assert.ok(m.back&&l.returns===1&&l.correct===1);
});
test('controller-only scoring, no credit for idle, keyboard or incomplete work, no mutation of settings',()=>{
 for(const id of courses.keys()){
  const g=lesson(id),u=hand(g),before=JSON.stringify(g.c);
  play(g,45.2,u,60);
  const report=sessionResult(g);
  assert.ok(g.done&&!report.valid&&report.reason.length>0&&!report.score);
  assert.equal(sessionResult(g),report);assert.ok(!validAttempt(report));assert.equal(JSON.stringify(g.c),before);
  const k=lesson(id);play(k,.1,hand(k,.4));assert.ok(!sessionResult(k).valid);
 }
 const g=lesson(1);
 play(g,2.4,make(g.c));play(g,43,hand(g,.1));assert.ok(!sessionResult(g).valid);
 const d=lesson(3,0,false,42,defaults);
 play(d,2,hand(d,.1,0,0,{buttons:B.rt}));play(d,43.2,hand(d,.1,0,0));
 assert.ok(d.stats.shots>=8&&!sessionResult(d).valid);
});
test('six 45s reports include real shot and two-stick splits, survive local JSON, reject damaged data',()=>{
 for(const i of courses.keys()){
  const g=lesson(i,2,false,913451,defaults);
  play(g,46,k=>hand(g,.22*Math.cos(k*.073),0,.93*Math.sin(k*.053),{buttons:k%64<21?B.rt:0,rt:k%64<21?1:0}),60);
  const r=sessionResult(g);r.group=signature(g.c);
  assert.ok(r.valid&&validAttempt(JSON.parse(JSON.stringify(r))),r.reason||String(i));
  assert.equal(r.samples.length,180);assert.ok(r.score<=100&&r.score>=0);
  assert.equal(g.stats.shots>0,i>=3);
  if(i===2)assert.ok(r.split.every(v=>Number.isInteger(v)));
  if(i===3){
   assert.equal(g.lesson.series[0]+g.lesson.series[1],g.stats.shots);
   assert.equal(g.lesson.hitSeries[0]+g.lesson.hitSeries[1],g.stats.hits);
  }
  if(i>=4){
   assert.equal(g.lesson.plan.reduce((n,a)=>n+a.shots,0),g.stats.shots);
   assert.ok(r.cue.good<=r.cue.cues&&r.cue.precise<=r.acc);
   assert.ok(!validAttempt({...r,cue:{...r.cue,first:200}}));
  }
  for(const edit of [{group:'x'.repeat(3201)},{samples:[121]},{samples:[NaN]},{id:-1},{score:101},{raw:1},{seed:-42}])
   assert.ok(!validAttempt({...r,...edit}));
 }
});
test('rapid trigger spam and refusing to retreat score lower than timed controlled bursts',()=>{
 for(const id of [4,5]){
  const start=lesson(id),slow=lesson(id),hold=lesson(id);
  for(const [j,g] of [start,slow,hold].entries()){
   const l=g.lesson;
   Object.assign(l,{valid:45,stick:3,events:6,slide:11});
   for(const cue of l.plan){
    Object.assign(cue,{shots:j===2?25:1,hits:j===2?25:1,hit:true,first:true,exposed:.36,hitAt:.29,back:j!==1});
    if(j===1&&id===4)cue.hitAt=1.6;
    g.stats.shots+=cue.shots;
   }
   g.time=45;
  }
  const a=sessionResult(start),b=sessionResult(slow),c=sessionResult(hold);
  assert.equal(a.score,100);assert.ok(b.score<82);assert.ok(c.score<65);
 }
});
test('a repeated route does not promote players or overload one exercise',()=>{
 const items=courses.map((s,id)=>({id,score:s.goal,level:1,seed:1}));
 assert.equal(nextCourse([]),0);assert.equal(nextCourse(items.slice(0,3)),3);
 for(const i of courses.keys()){
  const a=items[i],b={...a,seed:newRoute(a,2)};
  assert.equal(advanceLevel([a,a],i),1);assert.equal(advanceLevel([a,b],i),2);
  assert.equal(advanceLevel([{...a,score:12},{...b,score:8}],i),0);
  assert.equal(advanceLevel([{...a,level:4},{...b,level:4}],i),4);
  assert.equal(nextCourse(items.map(r=>r.id===i?{...r,score:12}:r)),i);
 }
 assert.equal(nextCourse([items[1],items[1],items[1],...items]),5);
});

test('diagonal rim only loses the extra turn while in blue, after exit both axes ramp up again',()=>{
 const c=sanitize({...defaults,alc:1,dead:0,expo:0,drill:2,distance:3,yaw:90,pitch:62,extra:210,extraY:145,delay:0,ramp:300});
 const g=new Drill(c);g.hold=1000;
 const st=hand(g,.8,.8);
 const b=g.targets[0],sx=g.getContact().env.sx;
 g.yaw=-Math.atan2(sx*2.63,g.base);
 g.look(st,1/240);
 close(g.hold,0);close(g.appliedX,90*st.st.x);close(g.appliedY,62*st.st.y);
 b.live=false;b.when=10;
 g.look(st,1/240);assert.ok(g.hold>0&&g.appliedX<96*st.st.x&&g.appliedY<68*st.st.y);
 play(g,.4,st);close(g.appliedX,300*st.st.x);close(g.appliedY,207*st.st.y);
});
test('short and long legs stay reproducible across frame schedules and never lift the feet',()=>{
 const pairs=[60,120,144,165,240,360].map(hz=>{
  const g=lesson(1,4,true),u=hand(g,.074);
  let high=0;
  for(let i=0;i<hz*6;i++){
   g.advance(1/hz,u);
   const b=g.targets[0];close(b.y,0);high=Math.max(b.duck,high);
   assert.ok(Number.isFinite(b.center)&&b.duck>=0&&b.duck<=1);
  }
  assert.ok(high>.99);
  return [g.targets[0].x,g.targets[0].center,g.lesson.leg,g.yaw,g.lesson.on];
 });
 for(const a of pairs)for(const [i,x] of a.entries())close(x,pairs[0][i],.006);
});
test('presets, extreme gate settings and compatible optics do not leak into other exercises',()=>{
 let n=0;
 for(let preset=0;preset<options.length;preset++){
  for(const [k,op] of [[20,2],[1,9],[23,13],[0,0]]){
   const c=sanitize({...defaults,weapon:k,optic:op});pad.applyPreset(c,preset);
   pad.updateSetting(c,'cutoffScale',preset%2?40:200);
   const sig=JSON.stringify(c);
   for(const id of [...courses.keys(),...labNames.map((_,i)=>labStart+i)]){
    const g=lesson(id,preset%5,false,739,c);
    play(g,.1,hand(g,.43,-.56,.7,{buttons:B.lt|B.rt,rt:1,lt:1}),60);n++;
    assert.ok([g.yaw,g.pitch,g.spin,g.appliedX,g.appliedY,g.lesson.error,g.relativeSpeed].every(Number.isFinite));
    assert.equal(c.layout,g.c.layout);
    if(g.lesson.trial||id<3)assert.equal(g.stats.shots,0);
    assert.equal(JSON.stringify(c),sig);
   }
  }
 }
 console.log('independent pad, optic, preset and course combinations',n);
});

// Replay and short manual rehearsal. No synthetic input leaves this test process.
import {traceHz,Playback,readFrame,segments,segmentStats,describeLeg,cloneSegment,spans} from './debrief.js';
const repeatOf=(g,slice,pass=1)=>{
 const l=g.lesson,r=practiceRun(g.c,l.id,l.level,l.raw,l.seed),copy=cloneSegment(r,l,slice,pass);
 return new Drill(copy.c,copy.seed,copy);
};
function exercise(i,k=2,raw=false,seed=369383,hz=120){
 const g=lesson(i,k,raw,seed,defaults);
 play(g,46,n=>hand(g,.16*Math.cos(n*3.7/hz),.018*Math.sin(n*3.1/hz),.82*Math.sin(n*2.64/hz),{
  buttons:(n%hz<hz*.24?B.rt:0)|(n%(hz*3)>hz?B.lt:0),rt:n%hz<hz*.24?1:0}),hz);
 return g;
}
test('post-input angular measurements are aligned with the new reticle without changing the look model',()=>{
 for(const hz of [30,60,120,144,165,240,275,360]){
  const g=lesson(1,2,true,1230);
  for(let i=0;i<2*hz;i++){
   const before=g.yaw;
   g.advance(1/hz,hand(g,.42,.08));
   close(g.lesson.error,g.getContact().ax*deg,1e-6);
   assert.ok(g.yaw!==before);
  }
  assert.equal(g.lesson.trace.n,traceHz*2);
 }
});
test('all pairs of adjacent precision stops require an actual flick, including the short corrections',()=>{
 for(let seed=1;seed<=500;seed++)for(let k=0;k<5;k++){
  const list=routeFor(practiceRun(defaults,0,k,false,seed));
  for(let i=1;i<list.length;i++)assert.ok(Math.abs(list[i].to-list[i-1].to)>=.48-1e-7);
 }
});
test('time statistics and completed leg counts always use the same sample',()=>{
 const g=lesson(0);const l=g.lesson;
 l.elapsed=.18;l.firstStable=true;l.notes[l.leg].settled=58;
 l.times=[101,222];l.events=3;l.fail=1;g.time=45;
 const r=sessionResult(g);
 assert.equal(r.events,3);assert.equal(r.settle,101);assert.equal(r.tail,222);
 for(const id of [0,1,2,3]){
  const item=exercise(id,3,true,30108),report=sessionResult(item);
  assert.equal(item.lesson.times.length,report.events-report.failed);
  assert.ok(item.lesson.times.every(n=>Number.isFinite(n)&&n>=0));
 }
});
test('a held trigger can miss at t=0 and the replay cue stays on the first shot',()=>{
 for(const hz of [30,59,144,240,500]){
  const g=lesson(3,0,false,21739721,defaults);
  play(g,1,i=>hand(g,.155,0,0,{rt:+!i,buttons:i?0:B.rt}),hz);
  const l=g.lesson;
  assert.deepEqual(l.trace.bullets,[{t:0,leg:0,hit:false}]);
  assert.deepEqual([l.notes[0].fire,l.notes[0].hits,g.stats.shots,sessionResult(g).shots],[1,0,1,1]);
  const cue=segments(l)[0];
  assert.equal(cue.pivot,0);assert.equal(cue.at,0);
  assert.equal(readFrame(l.trace,Math.floor(cue.at*traceHz)).i,0);
 }
});
test('finer trace is memory-only, bounded, hand flagged and absent from normal practice and orbit',()=>{
 assert.ok(!new Drill(defaults).lesson);
 assert.equal(lesson(labStart).lesson.trace,undefined);
 const g=exercise(2),tr=g.lesson.trace,r=sessionResult(g);
 r.group=signature(g.c);assert.ok(validAttempt(r));
 assert.equal(traceHz,60);assert.equal(tr.n,2700);assert.ok(tr.data.byteLength<=60000);
 const baked=JSON.stringify(r);
 for(const k of ['trace','notes','bullets','motionX','stickX','cursor','rx','progress','slice'])assert.ok(!baked.includes('"'+k+'":'));
 assert.equal(readFrame(tr,-4).i,0);assert.equal(readFrame(tr,99999).i,2699);
 const a=readFrame(tr,44);
 assert.ok(a.hand&&a.moving&&a.lx!==0);
 const m=lesson(1);
 play(m,.5,make(m.c));assert.ok(!readFrame(m.lesson.trace,12).hand);
 const alt=lesson(1,1,true,914,{...defaults,stick:1,layout:4});
 const u=hand(alt,.46,.19,-.72,{ly:.33});
 play(alt,.32,u);const f=readFrame(alt.lesson.trace,10);
 close(f.rx,u.st.x,.001);close(f.ry,u.st.y,.001);close(f.lx,u.move.x,.001);close(f.ly,u.move.y,.001);
 assert.ok(f.rx<0&&f.lx>0);
});
test('the display uses this step’s simulated brake and gain, including manual mode and ALC',()=>{
 for(const raw of [true,false])for(const alc of [0,1]){
  const g=lesson(1,2,raw,19,{...defaults,alc,zoneModel:1,dead:0,baseDead:0});
  const u=hand(g,.21);
  let count=0;
  for(let i=0;i<105;i++){
   const previous=g.lesson.trace.n;
   g.advance(1/240,u);
   if(g.lesson.trace.n===previous)continue;
   const f=readFrame(g.lesson.trace,previous);
   close(f.gain,g.followGain,.001);close(f.brake,g.slow,.001);
   assert.equal(f.blue,g.influence>.005);
   if(alc)assert.ok(!f.half);
   if(f.brake>0||f.gain>0||f.blue)count++;
  }
  assert.ok(raw?count===0:count>0);
 }
});
test('replaying every clip at three speeds leaves the route and original result intact',()=>{
 for(const id of courses.keys()){
  const g=exercise(id),r=sessionResult(g),l=g.lesson,pb=new Playback(l,r);
  assert.equal(pb.selected,pb.ranked[0]);const original=JSON.stringify([l.plan,r]);
  assert.ok(pb.list.length>=4&&pb.list.length<=9);
  close(pb.list[0].start,0);close(pb.list.at(-1).end,45);
  for(const [i,s] of pb.list.entries()){
   if(i>0)close(pb.list[i-1].end,s.start);
   assert.ok(s.end-s.start<14&&s.end-s.start>=4.39);
   assert.ok(s.pivot>=s.from&&s.pivot<s.to&&s.rank>=0);
   const msg=describeLeg(l,s);assert.ok(msg.title&&msg.action&&!msg.fact.includes('NaN'));
   const z=segmentStats(l,s);close(z.span,s.end-s.start,.009);
   pb.pick(i);assert.ok(pb.position>=pb.lo&&pb.position<=pb.hi);
   pb.seek(pb.lo);pb.togglePlay();
   for(const [rate,step] of [[.5,3],[.25,1.5],[1,6]]){
    const prev=pb.cursor;assert.equal(pb.rate,rate);pb.tick(.1);close(pb.cursor-prev,step);pb.rateNext();
   }
   pb.seek(pb.hi+10);assert.ok(!pb.playing&&pb.position===pb.hi);
   pb.togglePlay();assert.equal(pb.position,pb.lo);
   pb.togglePlay();assert.ok(!pb.playing);
  }
  assert.equal(JSON.stringify([l.plan,r]),original);
 }
});
test('sections use complete original legs, deterministic moving cover and independent fresh attempts',()=>{
 let windows=0;
 for(const id of courses.keys()){
  const g=exercise(id,3,true,31019,60),l=g.lesson,r=sessionResult(g);
  const original=JSON.stringify([l.plan,r]),before=JSON.stringify(g.c);
  for(const s of segments(l)){
   windows++;
   for(const rep of [1,2,3]){
    const copy=repeatOf(g,s,rep),m=copy.lesson;
    assert.equal(m.plan.length,s.to-s.from);assert.equal(m.slice.pass,rep);
    assert.ok(!m.trace&&!copy.stats.shots&&!copy.c.targetComp);
    assert.ok(!copy.mx&&!copy.zoom&&!copy.yaw&&copy.ammo===copy.weapon.capacity);
    for(let n=0;n<m.plan.length;n++){
     const a=m.plan[n],b=l.plan[s.from+n];
     for(const key of ['x','to','duck','nextDuck','rise','hold','sign','index'])assert.equal(a[key],b[key]);
     close(a.t+s.start,b.t);if(id>=4)assert.ok(!a.shots&&!a.hit&&!a.hits);
    }
    play(copy,.12,hand(copy,.18),120);
    if(id===5)close(copy.targets[0].x,.84*Math.sin((s.start+copy.time)*(.74+copy.lesson.level*.21)),1e-6);
    if(rep===1){
     play(copy,copy.duration+1.6,n=>hand(copy,.11,0,.74*Math.sin(n/20),{rt:1,buttons:B.rt}),60);
     assert.ok(copy.done);assert.ok(!sessionResult(copy));const q=segmentStats(copy.lesson);close(q.span,copy.duration,.008);
    }
   }
  }
  assert.equal(JSON.stringify([l.plan,r]),original);
  assert.equal(JSON.stringify(g.c),before);
 }
 assert.ok(windows>=30);
});
test('switch and peek reports credit the original trigger once, not hits on other bodies or late pellets',()=>{
 for(const id of [4,5]){
  const g=lesson(id),l=g.lesson,cue=l.plan[0],body=g.targets[cue.index];
  const shot={};recordFire(g,shot);recordHit(g,shot,id===4?g.targets[(cue.index+1)%3]:body);
  assert.equal(l.notes[0].hits,0);assert.equal(l.trace.bullets[0].hit,false);
  if(id===5){l.ready=true;l.hidden=false;g.mx=cue.sign*1.7}
  const ok={};recordFire(g,ok);play(g,cue.hold+.14,hand(g));
  recordHit(g,ok,body);recordHit(g,ok,body);
  assert.equal(l.notes[0].hits,1);assert.equal(l.notes[1].hits,0);assert.equal(l.trace.bullets[1].hit,true);
  assert.equal(l.notes[0].fire,2);
 }
});
test('invalid slices, repeats of repeats and different seeds cannot be rehearsed',()=>{
 const g=exercise(0),s=segments(g.lesson)[0];
 assert.throws(()=>repeatOf(g,s,4));assert.throws(()=>repeatOf(g,{...s,start:-1}));assert.throws(()=>repeatOf(g,{...s,to:99999}));
 assert.throws(()=>repeatOf(repeatOf(g,s),s));
 assert.throws(()=>cloneSegment(practiceRun(defaults,0),g.lesson,s,1));
});
test('diagnostics choose the largest actionable deviation, never persist an invalid rehearsal',()=>{
 const g=lesson(0,2,true),l=g.lesson;
 for(const [i,a] of l.notes.entries())Object.assign(a,{span:l.plan[i].hold,hand:l.plan[i].hold,on:l.plan[i].hold,settled:100,seen:l.plan[i].hold});
 const a=l.notes[5];Object.assign(a,{settled:null,on:0,lost:.96,offY:.9,above:.86,longest:.82});
 const worst=segments(l)[0];assert.equal(worst.pivot,5);
 assert.equal(describeLeg(l,worst).title,'准星偏高');
 a.above=0;a.below=.91;assert.equal(describeLeg(l,worst).title,'准星偏低');
 a.over=true;assert.equal(describeLeg(l,worst).title,'准星过冲');
 const sample=repeatOf(g,worst);play(sample,12,hand(sample),60);
 assert.equal(sessionResult(sample),null);assert.equal(segmentStats(sample.lesson).primary,null);
});


test('a different random seed does not imply different visible instructions',()=>{
 for(const id of [4,5]){
  const prev={id,level:0,seed:1,score:99,revision:4};
  const seen=new Map();
  let duplicate;
  for(let n=1;n<6000&&!duplicate;n++){
   const row={...prev,seed:n},value=routeKey(row);
   if(seen.has(value))duplicate=[seen.get(value),row];
   seen.set(value,row);
  }
  assert.ok(duplicate);assert.equal(advanceLevel(duplicate,id),0);
  const b={...prev,seed:newRoute(duplicate[0],duplicate[1].seed)};
  assert.notEqual(routeKey(b),routeKey(duplicate[0]));
  assert.equal(advanceLevel([b,duplicate[0]],id),1);
  assert.equal(advanceLevel([b,{...duplicate[0],revision:3}],id),0);
 }
 for(let id=0;id<6;id++)for(let level=0;level<=4;level++)for(let seed=2;seed<85;seed++){
  const a={id,level,seed},b={...a,seed:newRoute(a,seed)};
  assert.notEqual(a.seed,b.seed);assert.notEqual(routeKey(a),routeKey(b));
 }
});

// Audio is measured independently from the physical output device.
import {clips,unpack} from './foley.js';
import {Sound,location,cueLevel,nextFire} from './sound.js';
test('all 29 weapons have separate fast attacks in the embedded 48 kHz bank',()=>{
 const distinct=new Set(),lengths=[];
 for(const [key,[offset,n]] of Object.entries(clips)){
  const pcm=unpack(key);
  assert.equal(pcm.length,n);assert.ok(n>1200&&n<48000);
  assert.ok(pcm.every(f=>Number.isFinite(f)&&Math.abs(f)<=1));
  assert.ok(Math.abs(pcm.at(-1))<.01);
  if(key.startsWith('shot')){
   const attack=pcm.findIndex(f=>Math.abs(f)>.025);
   assert.ok(attack>=0&&attack<144,key+' attack sample '+attack);
   distinct.add(pcm.slice(0,4000).join());lengths.push(n);
  }
 }
 assert.ok(weapons.every((w,i)=>clips['shot'+i]));assert.equal(distinct.size,weapons.length);
 assert.ok(Math.min(...lengths)<Math.max(...lengths)*.5);
 assert.equal(unpack('absent'),null);
});
test('0 master and independent buses, mono, audio defaults and changes keep old scores comparable',()=>{
 const old=sanitize({volume:0});
 assert.equal(cueLevel(old,'gun'),0);assert.equal(cueLevel(old,'foot'),0);
 const c=sanitize({...defaults,sfxHit:0,sfxGun:99,sfxFoot:140,sfxSelf:-5,volume:100});
 assert.equal(c.sfxFoot,100);assert.equal(c.sfxSelf,0);
 assert.equal(cueLevel(c,'hit'),0);assert.ok(cueLevel(c,'gun')>.5);
 assert.equal(signature(c),signature(sanitize({...c,sfxGun:30,volume:0,mix:2,mono:1})));
 const sound=new Sound();sound.configure(old);sound.play({kind:'nav'});
 assert.equal(sound.ac,null);
});
test('steps are listener-relative, never use the HUD axis and fade out at distance',()=>{
 const g={mx:5,mz:1,yaw:0,c:defaults};
 const a=location(g,0,-4),b=location(g,10,-4);
 close(a.pan,-b.pan);close(a.gain,b.gain);assert.ok(a.pan<0);
 g.yaw=Math.PI;assert.ok(location(g,0,-4).pan>0);
 close(location(g,5,4).pan,0);assert.equal(location(g,5,-52).gain,0);
 assert.ok(location(g,5,10).gain>location(g,5,31).gain);
});
test('shooting, reload and dry sound events track actual rounds and cannot repeat from holding empty',()=>{
 const g=new Drill(sanitize({...defaults,autoReload:0,drill:2,weapon:0,duration:3}));
 const u=make(g.c,{buttons:B.rt,rt:1});const events=[];
 for(let i=0;i<150;i++){
  g.advance(1/60,u);events.push(...g.fx);g.fx.length=0;
 }
 const f=events.filter(e=>e.kind==='fire');
 assert.equal(f.length,g.weapon.capacity);assert.equal(g.stats.shots,f.length);
 assert.equal(f.filter(e=>e.first).length,1);assert.ok(f.at(-1).low&&f.at(-1).ammo===0);
 assert.ok(f.every(e=>e.gun===0));
 assert.equal(events.filter(e=>e.kind==='dry').length,0);
 g.advance(1/60,{...u,tap:true});
 assert.equal(g.fx.filter(e=>e.kind==='dry').length,1);
 g.startReload();assert.ok(g.fx.find(e=>e.kind==='load'));
 for(let i=0;i<180;i++)g.advance(1/60,make(g.c));
 assert.equal(g.fx.filter(e=>e.kind==='ready').length,1);
});
test('pellets group by shot, shield break occurs exactly when crossing 100 health',()=>{
 const g=new Drill(sanitize({...defaults,life:3,drill:2,weapon:2}));
 const b=g.targets[0];b.hp=101;
 const q={w:g.weapon,round:{hit:false},sx:0,sy:1,sz:0,pellets:9,power:1};
 g.impact(q,b,1,b.x,b.center,b.z);g.impact(q,b,1,b.x,b.center,b.z);
 const a=g.fx.filter(e=>e.kind==='hit');
 assert.ok(a[0].shield&&a[0].broken&&!a[1].shield&&!a[1].broken);
 const engine=new Sound(),cues=[];
 engine.ac={};engine.configure(defaults);engine.voice=k=>cues.push(k);
 for(const e of a)engine.play(e,g);
 assert.deepEqual(cues,['shield','break']);
 b.hp=b.max=999999;g.impact({...q,round:{hit:false}},b,1,b.x,b.center,b.z);
 assert.ok(!g.fx.at(-1).shield);
});
test('late sound frames never accumulate a queue, old voices stop on blur, paused steps do not carry over',()=>{
 for(const w of weapons){
  const times=[];let when=null;
  for(let i=0;i<20;i++){
   const t=i*w.interval;const now=Math.ceil(t*30)/30;
   const tick=nextFire(when,t,now,1,w.interval);
   assert.ok(tick>=now&&tick<=now+.045001);
   if(when)assert.ok(tick>when.tick);
   when={tick,gun:1,at:t};times.push(tick);
  }
  assert.ok(Math.abs(times.at(-1)-19*w.interval)<.07);
 }
 const audio=new Sound();audio.configure(defaults);
 let stopped=0;audio.ac={currentTime:0,createBuffer:(c,n)=>({duration:n/48000,getChannelData:()=>new Float32Array(n)}),
 createBufferSource:()=>({playbackRate:{},start(){},stop(){stopped++},disconnect(){},connect(){}}),
 createGain:()=>({gain:{},connect(){},disconnect(){}})};
 for(let i=0;i<78;i++)audio.play({kind:'fire',gun:2,at:i/18});
 assert.equal(audio.voices.size,24);assert.equal(audio.cache.size,1);assert.equal(audio.drops,54);
 audio.quiet();assert.equal(audio.voices.size,0);assert.equal(stopped,78);
});


// Geometry and display calibration are independent of hit tests and input.
import {profiles as shellProfiles} from './foundry.js';
import {inspectModel as displayModel} from './hardware.js';
import {createSuit as trainingSuit} from './rig.js';
import {Vector3 as Point3} from './three.module.min.js';
import {describe,numericFactor,visibleSettings} from './settings.js';
import * as surfaceMaps from './surface.js';
test('hip and full 1x stay in the measured 4:3 frame envelope at either stretch',()=>{
 const c=ref42(0,0),g=new Drill(c),vm=new Viewmodel(new Scene());
 const ref=g=>[g.c.look,g.c.zoom,g.c.curve,g.pitch,g.yaw,g.charge,g.time,g.zoom].join('|');
 for(const z of [0,.19,.51,1]){
  g.zoom=z;const state=ref(g);vm.draw(g,0);assert.equal(ref(g),state);
  const u=.5+vm.axis.x*.75,v=.5+vm.axis.y;
  assert.ok(u>=.49&&u<.701&&v>=.48&&v<.576);
  if(z===0){
   close(u,.665,.018);close(v,.528,.02);close(vm.axis.z*.066*.75,.078,.009);
  }
  if(z===1){close(u,.5);close(v,.5);close(vm.axis.z*.066*.75,.128,.013)}
  for(const [W,H] of [[1600,900],[1440,1080],[3440,1440]]){
   const a=viewport(c,W,H);close(.5+vm.axis.x*H*a.stretch/W,u,.002);
  }
 }
});
test('every receiver has a distinct assembled mesh and a finite bound at inspection',()=>{
 const scene=new Scene(),keys=new Set();
 assert.equal(shellProfiles.length,weapons.length);
 for(let i=0;i<weapons.length;i++){
  const op=allowed({weapon:i,alt:0})[0],object=displayModel(scene,i,op);
  const s=object.s;
  assert.ok(s.toArray().every(x=>Number.isFinite(x)&&x>.08&&x<1.8));
  let total=0;
  object.root.traverse(q=>{
   if(!q.userData.baked)return;
   const att=q.geometry.attributes;
   const count=att.position.count;total+=count;
   assert.equal(count,att.normal.count);assert.equal(count,att.color.count);
   if(att.uv){assert.equal(count,att.uv.count);assert.ok(att.uv.array.every(Number.isFinite))}
  });
  keys.add([s.x,s.y,s.z,total].join('/'));
  object.dispose();assert.equal(scene.children.length,0);
 }
 assert.equal(keys.size,weapons.length);
});
test('view model eviction disposes old batches and keeps current dual hands together',()=>{
 const scene=new Scene(),vm=new Viewmodel(scene);
 vm.draw(new Drill(ref42(0,0)),0);
 const original=vm.current[0];let freed=0;
 original.o.traverse(n=>{if(n.userData.baked)n.geometry.addEventListener('dispose',()=>freed++)});
 for(let j=0;j<2;j++)for(let i=0;i<weapons.length;i++){
  const cfg=sanitize({...defaults,weapon:i,alt:j&&[3,27].includes(i)?1:0});
  const g=new Drill(cfg);
  vm.draw(g,0);assert.ok(vm.cache.size<=5&&scene.children.length<=5);
  assert.ok(vm.current.every(x=>x.o.visible&&x.o.parent===scene&&Array.from(vm.cache.values()).includes(x)));
  assert.equal(vm.current.length,g.weapon.dual?2:1);
 }
 assert.ok(freed>0&&original.o.parent===null);
});
test('the draw string moves with the nock while the bow sight stays centered',()=>{
 const scene=new Scene(),vm=new Viewmodel(scene);
 const g=new Drill(ref42(2,19));g.zoom=1;g.charge=0;vm.draw(g,0);
 const r=vm.current[0].r,old=r.strings[0].userData.end.z;
 for(const t of [.1,.82,1,.35,0]){
  g.charge=t;vm.draw(g,0);scene.updateMatrixWorld(true);
  close(vm.axis.x,0);close(vm.axis.y,0);
  for(const part of r.strings){
   const {end,tip}=part.userData;
   close(end.z-old,t*.187);close(tip.distanceTo(end),part.scale.y);
   const projected=part.localToWorld(new Point3(0,-.5,0));
   assert.ok(projected.x<-.042&&projected.z<0);
  }
 }
});
test('white, plated and violet kits follow the same moving joints and hit zones',()=>{
 for(const body of [0,1,2]){
  const g=new Drill(sanitize({...defaults,body,drill:2,stance:0})),target=g.targets[0],scene=new Scene();
  const variants=[0,1,2].map(k=>trainingSuit(scene,body,k));
  for(let j=0;j<4;j++){
   Object.assign(target,{vx:j%2?-5.1:4.2,phase:j*.6,duck:j===1?1:0,y:j===3?.77:0});
   place(target,0,0,.01);
   const original=Array.from(target.skeleton);
   for(const kit of variants){
    kit.pose(target,j,new Point3(0,1.62,0),false);
    scene.updateMatrixWorld(true);
    kit.root.traverse(n=>assert.ok(n.matrixWorld.elements.every(Number.isFinite)));
    assert.deepEqual(Array.from(target.skeleton),original);kit.show(false);
   }
   assert.equal(scene.children.filter(x=>x.visible).length,0);
  }
 }
});
test('six local material maps use bounded WebP data with no external URLs',()=>{
 const entries=Object.values(surfaceMaps);
 assert.equal(entries.length,6);
 for(const s of entries){
  assert.ok(s.startsWith('data:image/webp;base64,'));
  const b=Buffer.from(s.split(',')[1],'base64');
  assert.ok(b.length<160000&&b.length>4096);
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(b.readUInt32LE(4)+8,b.length);
 }
});
test('old configs get audible channels without unmuting master, input and signatures stay intact',()=>{
 const old=ref42(2,7);
 const fresh=sanitize({...old,volume:0,mix:undefined,sfxGun:undefined,wideSettings:undefined,pointerSpeed:undefined});
 assert.equal(fresh.volume,0);assert.equal(cueLevel(fresh,'gun'),0);assert.equal(fresh.sfxGun,defaults.sfxGun);
 assert.equal(fresh.wideSettings,0);assert.equal(fresh.pointerSpeed,defaults.pointerSpeed);
 const mix=sanitize({...old,wideSettings:1,sfxGun:1,sfxSelf:2,mono:1,pointerSpeed:95,mouseAds:155,mouseInvert:1});
 assert.equal(signature(mix),signature(old));assert.deepEqual(layouts[old.layout],layouts[mix.layout]);
 for(const k of pad.actions)assert.equal(old['bind_'+k],mix['bind_'+k]);
 assert.equal(sanitize({...old,outfit:2}).outfit,2);
});
test('separate optical menus, exact decimals and discrete vibration levels',()=>{
 const standard=visibleSettings(4,0).map(x=>x[0]),advanced=visibleSettings(4,1).map(x=>x[0]);
 assert.deepEqual(standard,['look','zoom','standardOptic',...Array.from({length:8},(_,i)=>'s'+i)]);
 assert.deepEqual(advanced,['useOptic',...Array.from({length:8},(_,i)=>'o'+i)]);
 const c=ref42(0,0);assert.equal(numericFactor('o2'),100);
 assert.equal(display('o2',237,c),'2.37');
 assert.ok(configPage({...c,wideSettings:1,o2:237},4,false,1).includes('value="237" step="0.1"'));
 assert.deepEqual([0,1,2,3,4].map(v=>stepped({vibrate:25*v},'vibrate',1,[0,100])),[25,50,75,100,0]);
 assert.equal(stepped({vibrate:36},'vibrate',-1,[0,100]),25);assert.equal(stepped({vibrate:36},'vibrate',1,[0,100]),50);
});


test('focus briefly lowers gun and own movement, never changes master or muted foot channels',()=>{
 const mixer=new Sound(),events=[];
 mixer.ac={currentTime:.7};mixer.configure({...defaults,volume:80,mix:0});
 for(const bus of ['gun','foot','hit','self','menu']){
  mixer.voices.add({bus,level:.5,gain:{gain:{cancelScheduledValues(){},setTargetAtTime(v,t){events.push([bus,v,t])}}}});
 }
 mixer.dipMotion();assert.deepEqual(events.map(x=>x[0]),['gun','gun','self','self']);
 close(events[0][1],.395);close(events[2][1],.32);
 for(const i of [1,3]){close(events[i][1],.5);close(events[i][2],.804)}
 assert.equal(mixer.volume,80);
 mixer.c.sfxFoot=0;mixer.dipMotion();assert.equal(events.length,4);
 mixer.c.mix=1;mixer.c.sfxFoot=80;mixer.dipMotion();assert.equal(events.length,4);
});
test('hit feedback survives bursts and pointing around a menu cannot evict it',()=>{
 const mix=new Sound();mix.configure(defaults);
 mix.ac={currentTime:0,createBuffer:(c,n)=>({duration:n/48000,getChannelData:()=>new Float32Array(n)}),
 createBufferSource:()=>({playbackRate:{},start(){},stop(){},disconnect(){},connect(){}}),
 createGain:()=>({gain:{},connect(){},disconnect(){}})};
 mix.play({kind:'hit',head:true,round:5});
 for(let i=0;i<50;i++)mix.play({kind:'fire',gun:0,at:i/19});
 assert.equal([...mix.voices].filter(v=>v.bus==='hit').length,1);
 mix.play({kind:'nav'});assert.equal([...mix.voices].filter(v=>v.bus==='menu').length,0);
 assert.equal(mix.voices.size,24);mix.quiet();assert.equal(mix.voices.size,0);
});

test('Every control and disabled state has a concise field description without changing the profile',()=>{
 const controls=new Set(sections.flatMap(([, ,rows])=>rows.map(([name])=>name)));
 assert.equal(controls.size,182);
 const available=new Set();
 for(const alc of [0,1])for(const zoneModel of [0,1])for(const bank of [0,1])for(const optic of [0,2,7,15]){
  const c=sanitize({...defaults,optic,weapon:1,backup:7,zoneModel,useOptic:bank,standardOptic:bank,moveZone:3,triggerMode:5,responseCal:1,aspect:1});
  pad.updateSetting(c,'alc',alc);
  const before=JSON.stringify(c);
  for(const key of controls){
   const hint=describe(c,key);
   assert.ok(hint?.trim()&&hint.length<=55,key+' '+hint);
   assert.doesNotMatch(hint,/undefined|NaN|Infinity|[<>]/);
   const lock=blocked(key,c);
   if(lock)assert.equal(hint,lock);else available.add(key);
  }
  assert.equal(JSON.stringify(c),before);
 }
 assert.ok(available.size>=170);
});
test('Optic, compensation and trigger explanations use the current values and units',()=>{
 const c=sanitize({...defaults,weapon:1,optic:2,trigger:19,triggerMode:5});
 pad.applyPreset(c,10);
 assert.match(describe(c,'o2'),/2\.30.*当前瞄具/);
 assert.match(describe(c,'s2'),/需开启普通分镜/);
 assert.match(describe(c,'alc'),/高级分镜倍率仍生效/);
 pad.updateSetting(c,'fullSpeed',39);assert.match(describe(c,'fullSpeed'),/3\.9 m\/s/);
 pad.updateSetting(c,'trigger',17);assert.match(describe(c,'trigger'),/17%/);
 pad.updateSetting(c,'alc',1);
 assert.equal(describe(c,'look'),blocked('look',c));
 assert.match(describe(c,'cutoffScale'),/完整减速区/);
 pad.updateSetting(c,'delay',85);assert.match(describe(c,'delay'),/85 ms/);
});
test('Directional comparisons distinguish no measurement, zero hits and percentage point gaps',()=>{
 const s={valid:true,id:2,move:80,over:0,score:83,track:75,acquire:90};
 assert.match(courseFeedback({...s,split:[93,null]}),/反向横移样本不足 0.5/);
 assert.match(courseFeedback({...s,split:[null,51]}),/同向横移样本不足 0.5/);
 assert.match(courseFeedback({...s,split:[null,null]}),/同向、反向横移样本不足/);
 assert.match(courseFeedback({...s,split:[0,19]}),/同向.*低 19 个百分点/);
 assert.match(courseFeedback({...s,split:[63,50]}),/反向.*低 13 个百分点/);
 assert.doesNotMatch(courseFeedback({...s,split:[62,50]}),/百分点/);
 assert.match(courseFeedback({...s,id:3,split:[75,null]}),/无连续射击样本/);
 assert.match(courseFeedback({...s,id:3,split:[75,45]}),/下降 30 个百分点/);
 assert.equal(courseFeedback({valid:false,reason:'未计分'}),'未计分');
});
test('Practice tips stay local to the measured drill and never attribute errors to unobserved actions',()=>{
 const r={valid:true,id:4,score:23,shots:10,track:22,acquire:0,events:4,failed:4,over:33};
 const cue={good:3,cues:6,wrong:3,trigger:91,first:16,back:50,median:700};
 assert.match(courseFeedback({...r,cue}),/3 轮误击/);
 assert.match(courseFeedback({...r,id:5,cue}),/遮挡/);
 assert.match(courseFeedback({...r,id:5,cue:{...cue,good:0}}),/本轮未命中/);
 assert.match(courseFeedback({...r,cue:{...cue,wrong:0}}),/16%/);
 assert.match(courseFeedback({...r,id:5,cue:{...cue,wrong:0}}),/50%/);
 assert.match(courseFeedback({...r,id:1,cue:null}),/33%/);
 for(let id=0;id<6;id++){
  const data={...r,id,cue:id>=4?cue:null,split:[45,86],move:70};
  const snapshot=JSON.stringify(data),msg=courseFeedback(data);
  assert.equal(JSON.stringify(data),snapshot);
  assert.ok(msg.length>6&&msg.length<68);
  assert.doesNotMatch(msg,/undefined|NaN|Infinity/);
 }
});

// 2.6. The scoreboard is derived from local video counters only.
import {parseCounters,inferHits,difference,periods,checkpoints,readStrip} from './scoreboard.js';
import {programs,validRangeRecord} from './native.js';
import {waveInfo} from './sound.js';
const startBox=[799,7109,31,25,30.54],endBox=[1062,9252,32,35,30.13],nothing=[0,0,0,0,0],tinyBox=[18,30,0,0,11.11];
test('native range | rounded cumulative values have one consistent integer solution',()=>{
 assert.equal(inferHits(0,0),0);assert.equal(inferHits(0,1),null);
 for(const n of [1,3,7,13,14,19,61,200,437,799,895,1001,1062,1400,2277,5881,9999]){
  for(let i=0;i<=n;i++){
   const rate=Math.round(i*10000/n)/100;
   assert.equal(inferHits(n,rate),i);
  }
 }
 assert.equal(inferHits(21000,50),null);
 for(const rate of [NaN,Infinity,1.995,-1,101,null,'33'])assert.equal(inferHits(6,rate),null);
 assert.equal(parseCounters([-1,44,1,0,0]),null);
 assert.equal(parseCounters([1,-1,1,0,0]),null);
 assert.equal(parseCounters([1,125,1.3,0,0]),null);
 assert.equal(parseCounters([1,125,0,0,70]),null);
 assert.equal(parseCounters([0,15,1,0,0]),null);
});
test('native range | calculate interval from shot and hit deltas, not percentage points',()=>{
 assert.deepEqual(difference(startBox,endBox),{shots:263,hits:76,damage:2143,heads:1,kills:10,rate:7600/263});
 assert.deepEqual(difference(nothing,tinyBox),{shots:18,hits:2,damage:30,heads:0,kills:0,rate:200/18});
 for(const [a,b] of [[tinyBox,nothing],[tinyBox,tinyBox],[startBox,[1062,42,32,35,30.13]],[[20,0,0,0,0],[21,1200,0,0,100]],[nothing,[]]]){
  assert.ok(difference(a,b).issue);
 }
});
test('native range | reject single read glitches, break at monotonic resets and show distinct sets',()=>{
 const all=[],pair=(time,raw)=>all.push({time,raw},{time:time+.23,raw});
 pair(1,nothing);all.push({time:4,raw:[70,0,0,0,0]});pair(6,tinyBox);
 pair(8,nothing);pair(18,startBox);pair(25,endBox);
 const out=periods(all.slice().reverse());
 assert.equal(out.length,2);assert.equal(out[0].delta.hits,2);
 assert.equal(out[1].delta.hits,320);assert.equal(out[1].points.length,3);
 for(const mid of [[150,1000,0,0,20],[105,1000,0,0,66.67]]){
  all.length=0;
  pair(0,[100,900,0,0,60]);pair(5,mid);pair(10,[250,1900,0,0,40]);
  const split=periods(all);
  assert.equal(split.length,2);assert.ok(split[0].delta.issue);
  assert.deepEqual(split[1].start.raw,mid);assert.equal(split[1].delta.shots,250-mid[0]);
 }
 assert.deepEqual(periods([{time:0,raw:nothing},{time:.01,raw:nothing}]),[]);
 assert.deepEqual(periods([{time:-1,raw:nothing},{time:0,raw:null}]),[]);
});
test('native range | data are local, coarse seek count is bounded and endpoints are included',()=>{
 for(const d of [1,2.3,95.483667,300.18,3600]){
  const ts=checkpoints(.07,d-.12);
  assert.ok(ts.length<=58&&ts.length>=4);
  close(ts[0],.07);assert.ok(ts.at(-1)>d-.23&&ts.at(-1)<d);
  for(let i=1;i<ts.length;i++)assert.ok(ts[i]>ts[i-1]+.085);
 }
 assert.deepEqual(checkpoints(0,.4),[]);assert.deepEqual(checkpoints(0,Infinity),[]);
 for(const k of [1,1.5,2]){
  const w=k*600,h=k*70,v=new Uint8Array(w*h);
  for(const n of [0,65,195,255])assert.equal(readStrip(v.fill(n),w,h,k),null);
  for(let i=0;i<v.length;i++)v[i]=(i*66593+7517)%251;
  assert.equal(readStrip(v,w,h,k),null);
 }
 assert.equal(readStrip(new Uint8Array(9),4,4,1),null);
});
test('native range | history rejects impossible or mixed sessions and accepts all six independent programs',()=>{
 const record={ts:1000000,id:2,from:1,to:94,timed:true,a:startBox,b:endBox,manual:false};
 assert.equal(programs.length,6);
 for(let id=0;id<6;id++)assert.ok(validRangeRecord({...record,id}));
 for(const edit of [{id:-1},{id:'2'},{ts:NaN},{from:95},{to:0},{from:NaN},{b:nothing},{timed:false},{manual:'x'}])assert.ok(!validRangeRecord({...record,...edit}));
 assert.ok(validRangeRecord({...record,from:null,to:null,timed:false,manual:true}));
});
const rawDevice=(id='054c-0ce6-Pad')=>({id,mapping:'',connected:true,index:2,axes:[.55,-.25,.73,-1,-1,.12,0,0,0,3.29],buttons:Array.from({length:32},()=>({pressed:false,value:0}))});
test('supplemental USB | retain standard mapping and reject unknown, partial or non-finite devices',()=>{
 assert.equal(pad.supportedExtraPads,515);
 const device=rawDevice();
 for(const p of [{...device,connected:false},{...device,id:'Random pad'},{...device,mapping:'standard'},{...device,id:'x (Vendor: 1111 Product: 2222)'},{...device,axes:[0,0]},{...device,buttons:[]},{...device,axes:[0,0,NaN,0,0,0]}])assert.equal(pad.mapExtra(p,{}),null);
});
test('supplemental USB | Sony axes, POV switch, rest-before-trigger and device isolation',()=>{
 const p=rawDevice('Wireless Controller (Vendor: 054C Product: 0ce6)'),guard={};
 p.axes[3]=.55;p.axes[4]=0;p.buttons[1].pressed=true;
 let v=pad.mapExtra(p,guard);assert.equal(v.buttons,B.a);assert.equal(v.lt,0);assert.equal(v.rt,0);
 assert.equal(v.rx,.73);assert.equal(v.ry,-.12);assert.equal(v.ly,.25);
 p.axes[3]=p.axes[4]=-1;pad.mapExtra(p,guard);
 p.axes[3]=p.axes[4]=-.99;v=pad.mapExtra(p,guard);assert.equal(v.lt,0);assert.equal(v.rt,0);
 p.axes[3]=.5;p.axes[4]=1;p.axes[9]=-1;
 v=pad.mapExtra(p,guard);close(v.lt,.75);close(v.rt,1);assert.equal(v.buttons,B.a|B.up);
 p.index=3;v=pad.mapExtra(p,guard);assert.equal(v.lt,0);assert.equal(v.rt,0);
});
test('supplemental USB | digital triggers on two different physical layouts',()=>{
 for(const [id,a,rt] of [['3537-1022-USB',0,9],['37d7-2816-USB',11,4]]){
  const p=rawDevice(id);p.buttons[a].pressed=true;p.buttons[rt].pressed=true;
  const guard={};assert.equal(pad.mapExtra(p,guard).rt,0);
  p.buttons[rt].pressed=false;pad.mapExtra(p,guard);p.buttons[rt].pressed=true;
  const r=pad.mapExtra(p,guard);assert.equal(r.buttons,B.a);assert.equal(r.rt,1);close(r.rx,-1);
 }
});
function impulse(){
 const n=4800,bytes=new ArrayBuffer(44+n*2),v=new DataView(bytes);
 v.setUint32(0,0x52494646);v.setUint32(4,bytes.byteLength-8,true);v.setUint32(8,0x57415645);
 v.setUint32(12,0x666d7420);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
 v.setUint32(24,48000,true);v.setUint32(28,96000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);
 v.setUint32(36,0x64617461);v.setUint32(40,n*2,true);v.setInt16(46,-8192,true);return bytes;
}
test('local audio | bounded WAV grammar and missing file never triggers training audio',()=>{
 const e=new Sound(true);e.configure({...defaults,volume:75});e.play({kind:'nav'});
 assert.equal(e.ac,null);assert.equal(e.cache.size,0);assert.equal(e.voices.size,0);
 const f=impulse();assert.equal(waveInfo(f).frames,4800);
 for(const k of [0,4,8,12,16,20,22,24,28,32,34,36,40]){
  const b=f.slice(0);new DataView(b).setUint32(k,0xffffffff);assert.equal(waveInfo(b),null);
 }
 assert.equal(waveInfo(new ArrayBuffer(44)),null);assert.equal(waveInfo(f.slice(0,65)),null);
 assert.equal(waveInfo(new ArrayBuffer(1599900)),null);assert.equal(waveInfo([]),null);
});
test('local audio | exact PCM, rate 1, no extrapolation, no channel bleed, no replacement clip',()=>{
 const e=new Sound(true),sink={},samples=new Float32Array(4800);
 e.rawOutput=sink;e.local.set('shot0',impulse());e.configure({...defaults,volume:75,sfxGun:80});
 e.ac={currentTime:0,createBuffer:(c,n,h)=>({numberOfChannels:c,duration:n/h,getChannelData:()=>samples}),
 createBufferSource:()=>({playbackRate:{value:0},start(){},stop(){},disconnect(){},connect(){}}),
 createGain:()=>({gain:{},connect(node){assert.equal(node,sink)},disconnect(){}})};
 e.play({kind:'fire',gun:1,first:true});assert.equal(e.voices.size,0);
 e.play({kind:'fire',gun:0,first:true,low:true,ammo:5,alt:true});assert.equal(e.voices.size,1);
 const v=[...e.voices][0];assert.equal(v.src.playbackRate.value,1);assert.equal(samples[1],-.25);close(v.level,.6);
 assert.equal(e.cache.size,0);e.quiet();assert.equal(e.voices.size,0);
 e.local.set('step1',impulse());
 e.configure({...defaults,volume:80,sfxFoot:50,mono:true});
 assert.equal(sink.channelCount,1);
 close(e.directVoice('step1','foot',0,.7,.3).level,.12);
 e.configure({...defaults,volume:80,sfxFoot:50,mono:false});
 assert.equal(sink.channelCount,2);assert.equal(e.voices.size,0);
 close(e.directVoice('step1','foot',0,0,1.1).level,.4);
 e.local.set('break',impulse());e.quiet();
 for(let i=0;i<24;i++)assert.ok(e.directVoice('shot0','gun'));
 assert.ok(e.directVoice('break','hit'));assert.equal(e.voices.size,24);
 assert.equal([...e.voices].filter(v=>v.bus==='hit').length,1);
 assert.equal(e.drops,1);
});

test('amber acceleration points into the displayed ellipse, scoring remains chest-centred',()=>{
 for(const body of [0,1,2,4])for(const stance of [0,1])for(const invert of [0,1])for(const distance of [1.5,2.8,3,7,20]){
  const c=sanitize({...ref42(9),drill:2,distance:7,stance,body,invert,zoneNear:10});
  const g=new Drill(c),b=g.targets[0];
  b.z=-distance;place(b,0,0);
  g.pitch=Math.atan2((b.center+b.mid)/2-g.eye,distance);
  const ct=g.getContact();
  assert.ok(ct.ay>0&&ct.signedY<0);
  const push=y=>assistStep(g,hand(g,0,y*(invert?-1:1)),ct,1/240).y;
  close(push(.35),0);assert.ok(push(-.35)<0);
  g.pitch=Math.atan2(b.mid-g.eye,distance);
  const centred=g.getContact();
  close(centred.signedY,0);assert.ok(centred.ay>0);
 }
});
test('three-zone guide and contact share pinhole projection at close range',async()=>{
 const {PerspectiveCamera,Vector3}=await import('./three.module.min.js');
 for(const stance of [0,1])for(const body of [0,1,2])for(const distance of [1.5,2.8,3,7,20]){
  const c=sanitize({...ref42(9),body,stance,drill:2,distance:7});
  const g=new Drill(c),b=g.targets[0];
  b.z=-distance;b.vx=2.6;place(b,0,0);
  const cam=new PerspectiveCamera(78,16/9,.01,1000);
  cam.position.set(g.mx,g.eye,g.mz);
  for(const lateral of [-.85,0,.55])for(const vertical of [-.48,.2,.72]){
   g.yaw=Math.atan2(lateral,distance);g.pitch=Math.atan2(b.mid-g.eye+vertical,distance);
   cam.rotation.set(g.pitch,-g.yaw,0,'YXZ');cam.updateMatrixWorld();
   const ct=g.getContact(),a=Math.atan2(b.lean*.68,distance);
   const v=new Vector3(distance*Math.sin(a),b.mid,-distance*Math.cos(a)).project(cam);
   close(ct.side,v.x*distance/(ct.env.sx*cam.projectionMatrix.elements[0]),1e-8);
   close(ct.signedY,v.y*distance/(ct.env.sy*cam.projectionMatrix.elements[5]),1e-8);
  }
  g.yaw=Math.PI;g.pitch=0;
  const ct=g.getContact();assert.ok(Number.isFinite(ct.err)&&ct.err>3.55);
 }
});

import {cycleTrace,resetImpulse,impulse as applyImpulse,impulseStep,steer,effectivePan} from './dynamics.js';
import {trackingRelief,projectileRadius,sprayCone,spreadStep,arrowDrop,travelFactor} from './armory.js';
import {handlingFor,swapTiming,reloadTiming,feedEvents,markers} from './handling.js';
import {readAction} from './actions.js';
import {reference,wall,demo,poseDemo,BurstBook} from './proof.js';
const states=weapons.flatMap(w=>(w.alt?[0,1]:[0]).map(alt=>({
 ...defaults,drill:2,weapon:w.gun,alt,magLevel:3,barrel:0,kick:100,scatter:1,spread:100,
 assist:0,adhere:0,targetComp:0,smoothing:0,autoReload:0,calibrated:0,toggle:0,duration:3
})));
test('the buzzer locks fire and equipment while the last projectile can still score',()=>{
 for(const hz of [30,60,144,240,500])for(const miss of [false,true]){
  const g=new Drill({...defaults,weapon:0,drill:2,backup:1,kick:0,spread:0,assist:0,distance:7},42);
  g.duration=g.left=.001;
  if(miss)g.yaw=.12;
  const trigger=hand(g,0,0,0,{buttons:B.rt,rt:1});
  g.advance(.001,trigger);
  assert.ok(!g.done&&g.shots.length&&g.left===0);
  const ammo=g.ammo,heading=g.yaw;
  const jam={...trigger,tap:true,melee:true,swap:true,reload:true,switchMode:true,adsTap:true,pointer:{x:51,y:17}};
  for(let i=0;!g.done&&i<2*hz;i++)g.advance(1/hz,i%2?trigger:jam);
  assert.ok(g.done&&!g.shots.length);
  assert.deepEqual([g.stats.shots,g.stats.hits,g.gun,g.ammo,g.stats.melee,g.yaw,g.reload],[1,+!miss,0,ammo,0,heading,0]);
  const p=new Drill({...defaults,weapon:0,drill:2,spread:0,kick:0},17);
  p.duration=p.left=p.weapon.interval;
  play(p,1,hand(p,0,0,0,{buttons:B.rt,rt:1}),hz);
  assert.ok(p.done);assert.equal(p.stats.shots,1);
 }
});
test('launch impulse has no pre-shot displacement and integrates independently of the render interval',()=>{
 const w=weapons.find(w=>w.id==='havoc');
 for(const hz of [30,60,120,144,240,500]){
  const g={time:0,yaw:0,pitch:0};
  resetImpulse(g);applyImpulse(g,w,w.interval,{x:-.5,y:1},0);
  close(g.pitch,0);close(g.yaw,0);close(g.riseTime,.028);
  const dt=1/hz;
  g.time=dt;impulseStep(g,dt);
  close(g.pitch*deg,1-Math.exp(-dt/.028),1e-8);
  close(g.yaw,g.pitch*-.5,1e-8);
  for(let k=1;k<hz*2;k++){g.time+=dt;impulseStep(g,dt)}
  close(g.pitch,0,1e-7);close(g.yaw,0,1e-7);
 }
});
test('input which already offset the displayed kick is not followed by a second correction',()=>{
 const g={time:0,yaw:0,pitch:0};resetImpulse(g);
 applyImpulse(g,weapons[0],.08,{x:.35,y:.52},0);
 for(let i=0;i<120;i++){
  g.time+=.005;impulseStep(g,.005);
  if(i<35){steer(g,-g.yaw,-g.pitch);g.pitch=g.yaw=0}
 }
 close(g.yaw,0,1e-6);close(g.pitch,0,1e-6);
 g.recoilY=.04;steer(g,0,.02);close(g.recoilY,.04);
 steer(g,0,-.064);close(g.recoilY,0);
 resetImpulse(g);g.pitch=1.49;
 applyImpulse(g,weapons[4],.08,{x:0,y:1.5},0);
 for(let i=0;i<300;i++){g.time+=.005;impulseStep(g,.005)}
 close(g.pitch,1.49,1e-8);
});
test('manual camera turn relief transitions smoothly and has no credit after reversal',()=>{
 const g={pan:0};
 close(trackingRelief(0),0);close(trackingRelief(-3.75),.5);close(trackingRelief(5.75),1);
 for(let i=0;i<30;i++)effectivePan(g,12,.004);
 assert.ok(g.pan>10);
 assert.ok(effectivePan(g,-1,.004)<0);
 const c={...defaults,kick:100,smoothing:1};
 for(const cfg of states){
  const w=weaponFor(cfg),a=recoilStep(w,0,c),b=recoilStep(w,0,c,null,7);
  if(w.semi||w.manual)assert.deepEqual(a,b);
  else {close(b.x,a.x*.12);close(b.y,a.y*.24)}
 }
});
test('all configured projectile widths interpolate continuously and the arrow falls through three phases',()=>{
 let staged=0;
 for(const c of states){
  const w=weaponFor(c);
  for(const d of [3,7,15,50,100,150,200]){
   const t=trajectory(w,d);
   assert.ok(t.time+1e-12>=d/t.v&&t.arrival<=t.v);
   close(t.v*travelFactor(t.time,t.rate),d,1e-9);
   assert.ok(Number.isFinite(t.fall)&&t.fall>=0);
   if(w.manual)close(t.fall,arrowDrop(t.time,1),1e-9);
   else if(!w.drag)close(t.fall,.5*t.gravity*t.time**2,1e-9);
   else {
    assert.ok(t.arrival<t.v&&t.fall<.5*t.gravity*t.time**2);
    // Independent midpoint quadrature of the downward velocity.
    const n=120,h=t.time/n;let sum=0;
    for(let f=0;f<n;f++){
     const stamp=(f+.5)*h;
     sum+=t.gravity*stamp*(1+t.rate*stamp/2)/(1+t.rate*stamp)*h;
    }
    close(t.fall,sum,.00002);
   }
  }
  if(!w.profile){close(projectileRadius(w,1),0);continue}
  staged++;
  let prev=0,v=w.profile[0];close(projectileRadius(w,0),v*.0254);
  for(let i=1;i<w.profile.length;i+=2){
   const t=w.profile[i]*.001,next=w.profile[i+1];
   assert.ok(t>prev&&next>=0,w.id);
   close(projectileRadius(w,(prev+t)/2),(next+v)*.0127,1e-9);
   close(projectileRadius(w,t),next*.0254,1e-9);
   prev=t;v=next;
  }
 }
 assert.ok(staged>=20);
 for(const p of [0,.5,1]){
  const h=.00001;
  for(const t of [.05+.05*p,.15+.05*p])
   close((arrowDrop(t+h,p)-arrowDrop(t,p))/h,(arrowDrop(t,p)-arrowDrop(t-h,p))/h,.001);
 }
});
test('each view shows the same horizontal line of fire, pellet count, drop and trigger times as the drill',()=>{
 let count=0;
 for(const c of states)for(let level=0;level<4;level++){
  const cfg={...c,magLevel:level},b=reference(cfg),w=b.weapon,rows=b.rows;
  assert.equal(rows.length,Math.ceil(w.capacity/w.consume),w.label);
  const line=cycleTrace(w,cfg);
  for(const [i,row]of rows.entries()){
   close(row.at,line[i].time,.00002);
   assert.ok(row.points.length>0&&row.points.length<=16);
  }
  for(const d of [3,32,200]){
   const a=wall(b,d);
   assert.equal(a.omitted,0);
   assert.equal(a.nodes.length,rows.reduce((s,r)=>s+r.points.length,0));
   const f=a.nodes[0];
   if(rows[0].points.length===1){
    const ref=trajectory(w,d);
    close(f.x,0,1e-7);close(-f.y,ref.fall,1e-5);close(f.flight,ref.time,1e-6);
   }
  }
  if(!level){
   const a=reference(cfg,true),b=reference(cfg,true);
   assert.deepEqual(a.rows,b.rows);
  }
  count++;
 }
 assert.equal(count,164);
});
test('39 full magazine sequences match the analytical timing and recoil at nine display rates',()=>{
 let groups=0;
 for(const c of states){
  if(weaponFor(c).manual)continue;
  for(const hz of [30,60,72,120,144,165,240,360,500]){
   const g=new Drill(c),w=g.weapon;
   g.targets=[];g.kind=1;g.pitch=g.yaw=0;g.zoom=g.accuracy=1;
   const path=cycleTrace(w,c);let base=null,n=0;
   g.onLaunch=(weapon,round,start)=>{
    base??=g.time;
    assert.ok(g.shots[start]?.round===round&&weapon===g.weapon);
    close(g.time-base,path[n].time,1e-6);
    close(g.yaw*deg,path[n].x,1e-6);close(g.pitch*deg,path[n].y,1e-6);
    n++;
   };
   const u={...make(c),tap:true,shoot:true,aim:true};
   for(let i=0;i<hz*35&&n<path.length;i++){
    u.tap=i===0||w.semi&&g.nextShot-g.time<.07;g.advance(1/hz,u);g.fx.length=0;
   }
   assert.equal(n,path.length,w.label+'/'+hz);groups++;
  }
 }
 assert.equal(groups,351);
});


test('handling clocks cover both directions, public full draw and separate ready times for every configuration',()=>{
 for(const c of states){
  const a=weaponFor(c),h=handlingFor(a);
  assert.equal(h.id,a.id);assert.ok(a.ready<=a.deploy&&a.ready>0);
  for(const d of states){
   const b=weaponFor(d),q=swapTiming(a,b);
   close(q.readyAt,a.holster+b.ready,1e-8);close(q.total,a.holster+b.deploy,1e-8);
   assert.ok(q.total>=q.readyAt);
   if(d.weapon===c.weapon)continue;
   const g=new Drill({...c,backup:d.weapon,backupAlt:d.alt});g.swap();
   close(g.swapping,q.readyAt);
   g.time=q.holster-.0001;assert.equal(readAction(g).gun,a.gun);
   g.time=q.holster;assert.equal(readAction(g).gun,b.gun);
   assert.equal(g.weapon.variant,b.variant);
   g.time=q.readyAt;close(readAction(g).raise,0);
  }
 }
 close(swapTiming(1,0).readyAt,.72);close(swapTiming(0,1).readyAt,.59);
});
test('unlock and animation completion are separate even when a button remains down during a swap',()=>{
 for(const hz of [30,60,144,240,360,500]){
  const g=new Drill({...states[0],weapon:1,backup:0,alt:0,backupAlt:0});
  g.swap();const u={...make(g.c),shoot:true};
  let fired=null;
  g.onLaunch=()=>{fired??=g.time};
  for(let i=0;i<hz;i++)g.advance(1/hz,u);
  close(fired,.72,.000001);
  assert.equal(g.swapping,0);assert.ok(!g.swapView);
 }
});
test('reloading, cooling and staged insertions preserve reserves, hand events and slot state',()=>{
 for(const c of states){
  const g=new Drill(c),w=g.weapon;
  assert.equal(reloadTiming(w,w.capacity).add,0);
  for(const ammo of new Set([0,1,Math.floor(w.capacity*.66),w.capacity-1])){
   const timing=reloadTiming(w,ammo);
   if(w.action==='heat'&&ammo||ammo>=w.capacity){assert.equal(timing.add,0);continue}
   assert.ok(timing.duration>0&&timing.add>0&&ammo+timing.add<=w.capacity);
   const load={empty:ammo===0,continued:false};load.beats=markers(w,load);
   const cues=feedEvents(w,load);
   for(const [i,[at,name,side]]of cues.entries()){
    assert.ok(at>=0&&at<=1&&name&&side<=Number(w.dual));
    if(i)assert.ok(at>=cues[i-1][0]);
   }
  }
  g.rounds[g.gun]=0;g.startReload();
  const events=g.loadState.cues.slice();g.prepare(g.loadTotal,make(g.c),false);
  assert.ok(g.ammo>0&&g.ammo<=w.capacity);
  assert.deepEqual(g.fx.filter(e=>e.kind==='mechanism').map(e=>[e.cue,e.hand]),events.map(e=>e.slice(1)));
  if(w.shell){
   const first=g.ammo;assert.ok(g.reload>0&&g.loadState.continued);
   close(g.loadTotal,w.handling.step);
   g.prepare(.003,{...make(g.c),tap:true},false);
   assert.equal(g.reload,0);assert.equal(g.ammo,first);assert.equal(g.loadState,null);
  }else assert.equal(g.ammo,w.capacity);
  if(g.overheat){
   g.rounds[g.gun]=1;g.lastShot=g.time;g.startReload();close(g.reload,0);
   g.swap();g.time+=5;g.prepare(5,make(g.c),false);g.swap();assert.equal(g.ammo,w.capacity);
  }
 }
});
test('live sample book is bounded, contains only local launch values and handles interrupted strings',()=>{
 const b=new BurstBook();
 const cfg={...states[0],duration:3,magLevel:3},g=new Drill(cfg),w=g.weapon;
 g.onLaunch=(v,r,s)=>b.add(g,v,r,s);
 const held={...make(cfg),shoot:true};
 play(g,.37,held);const previous=b.get(w);
 assert.ok(previous.rows.length>=5);
 const initial=structuredClone(previous.rows);
 play(g,.5);play(g,.01,held);
 assert.strictEqual(previous,b.get(w));assert.deepEqual(initial,previous.rows);
 play(g,.08,held);assert.notEqual(previous,b.get(w));assert.deepEqual(initial,previous.rows);
 for(const r of previous.rows)for(const p of r.points){
  assert.ok(Object.values(p).every(Number.isFinite));
  assert.ok(!('target' in p)&&!('round' in p));
 }
 b.clear();assert.equal(b.get(w),undefined);assert.equal(b.live,null);
});
test('preloaded equipment survives both directions, articulated replay is seekable and finite in each state',()=>{
 const scene=new Scene(),vm=new Viewmodel(scene);
 const finite=v=>[v.x,v.y,v.z].every(Number.isFinite);
 for(const c of states){
  const cfg={...c,backup:c.weapon===27?3:27,backupAlt:1,backupOptic:16},g=new Drill(cfg);
  vm.prepare(g);const cached=new Set(vm.cache.values());
  for(let i=0;i<2;i++){
   g.swap();g.time+=g.swapView.total;g.prepare(g.swapView.total,make(g.c),false);vm.draw(g,g.time);
   assert.ok(vm.current.every(m=>cached.has(m)));
  }
  for(const mode of [0,1,2,3]){
   const r=demo(cfg,mode);
   assert.ok(r.total>0&&r.ready>0&&r.total>=r.ready);
   for(let n=0;n<=30;n++){
    const time=r.total*n/30;
    const phase=poseDemo(r,time);
    vm.draw(r.g,r.g.time);
    assert.ok(phase&&vm.cache.size<=5&&scene.children.length<=5);
    for(const m of vm.current){
     const {r:parts,o,pose,hand,support}=m;
     assert.ok(finite(o.position)&&finite(o.rotation)&&finite(pose.grip)&&finite(pose.support));
     assert.ok(finite(hand.palm.position)&&finite(support.sleeve.position));
     assert.ok(finite(parts.bolt.position)&&finite(parts.magazine.position));
     if(!parts.bow&&vm.current.length===1)close(support.palm.position.distanceTo(pose.support),0);
    }
   }
   const stamp=r.total*.29;
   const go=()=>{poseDemo(r,stamp);vm.draw(r.g,stamp);const m=vm.current[0];return [...m.o.position,...m.pose.grip,...m.pose.support,...m.r.magazine.position]};
   const initial=go();
   poseDemo(r,.57*r.total);vm.draw(r.g,r.g.time);
   assert.deepEqual(initial,go());
  }
 }
});


import {crossing as turnRoute,CrossingTest} from './proof.js';
test('paired course uses the identical timed path, suppresses fire, and never changes the player configuration',()=>{
 const c={...defaults,layout:1,targetComp:0,autoSprint:1,weapon:0,optic:0};
 const initial=JSON.stringify(c);
 const v=make(c,{source:'XInput',rx:.22,lx:.93,rt:1,buttons:B.lt|B.rb|B.y});
 for(const enabled of [0,1])for(const i of [0,1,2,3])for(const ads of [0,1]){
  const t=new CrossingTest(c,i,ads,enabled,0),g=t.g;
  assert.equal(g.c.targetComp,enabled);
  close(g.base,[5,7,10,15][i]);
  play(g,12.1,v,120);
  close(g.zoom,ads);close(g.time,12);close(g.mx,0);close(g.mz,0);
  assert.equal(g.gun,0);assert.equal(g.stats.shots,0);assert.ok(g.done);
  const r=t.result();
  assert.ok(r.valid&&r.track.length===360&&Number.isFinite(r.mae));
  assert.equal(r.lag,null);assert.equal(r.turns,0);assert.equal(r.early,0);
  if(!enabled)close(r.coverage,0);
 }
 assert.equal(JSON.stringify(c),initial);
 const idle=new CrossingTest(c,1,0,0,0);play(idle.g,12.1);assert.equal(idle.result().valid,false);
});
test('reversal clock reports actual opposing input onset, separating anticipation, misses and steady pressure',()=>{
 const c={...defaults,targetComp:1},dt=1/500;
 const trial=(delay,duration=.5)=>{
  const t=new CrossingTest(c,0,0,0,1);
  const g=t.g,u=make(c,{source:'XInput',rx:.55});
  for(let n=0;n<6050;n++){
   const p=turnRoute(n*dt-delay);
   u.st.x=p.sign*(p.turn>=0&&n*dt-delay-p.t0>duration&&duration<.024?0:.4);
   g.advance(dt,u);
  }
  return t.result();
 };
 const r=trial(.155);assert.equal(r.turns,12);close(r.lag,.155,.003);assert.equal(r.early,0);
 const early=trial(-.075);assert.equal(early.early,12);assert.equal(early.lag,null);
 const late=trial(.492);assert.equal(late.turns,0);
 const spike=trial(.113,.007);assert.equal(spike.turns,0);
 for(const c of [0,1,2,6,8,11,12]){
  const p=turnRoute(c);assert.ok(Math.abs(p.vx)<=5.36&&Math.abs(p.x)<=3.5);
  if(!c||c===12)close(p.x,0);
 }
});
test('spread transition uses measured timing, smooth movement, and a delay before bloom recovery',()=>{
 for(const c of states){
  const g=new Drill(c),w=g.weapon;
  g.bloom=w.maximum[0];g.lastShot=0;g.time=w.settle;
  const start=g.bloom;
  spreadStep(g,.002);close(g.bloom,start);
  g.time+=.001;spreadStep(g,.002);
  close(g.bloom,Math.max(0,start-.001*w.recovery));
  g.speedNow=5.36;g.zoom=1;spreadStep(g,.01);
  assert.ok(Number.isFinite(sprayCone(w,g))&&g.walkBloom>=0&&g.walkBloom<=1);
  g.zoom=0;spreadStep(g,.015);assert.ok(g.accuracy>0&&g.accuracy<1);
 }
});
test('projection handles non-level sightlines, strafe, yaw wrapping and a projectile going behind the board',()=>{
 const b=reference({...states[0],toggle:1});
 assert.ok(b.rows.every(row=>row.zoom>.99));
 const g=structuredClone(b);
 g.yaw=Math.PI;g.pitch=.125;
 const p=g.rows[0].points[0],v=trajectory(g.weapon,32/Math.cos(g.pitch));
 p.vx=0;p.vy=v.v*Math.sin(g.pitch);p.vz=v.v*Math.cos(g.pitch);
 const node=wall(g,32);close(node.nodes[0].x,0);
 close(node.nodes[0].y,-v.fall);close(node.nodes[0].flight,v.time);
 assert.equal(node.omitted,b.rows.length-1);
 g.rows=[{...g.rows[0],x:.4}];
 close(wall(g,32).nodes[0].x,-.4);
});

import {Stage as ModelBay,views as inspectionAngles,faces as suitAngles,sampleTarget as modelTarget,volumes as drawVolumes,frameBox as panelFrame,fit as fitBox} from './exhibit.js';
import {zones as bodyCaps} from './anatomy.js';
import {lensSeat as reliefSize} from './hardware.js';
import {indexGear as weld} from './art.js';
import {BufferGeometry as BufferShape,BufferAttribute as Channel} from './three.module.min.js';

test('skeletal inspection reports every live damage capsule at its own joint and radius',()=>{
 const original=[...bodyCaps];
 for(let id=0;id<3;id++)for(let j=0;j<5;j++){
  const b=modelTarget(id,0,j),s=b.skeleton;
  assert.equal(s.length,78);assert.ok(s.every(Number.isFinite));
  for(let k=1;k<4;k++)assert.deepEqual(modelTarget(id,k,j).skeleton,s);
  const regions=drawVolumes(b);
  assert.equal(regions.root.children.length,19);
  assert.deepEqual(regions.root.position.toArray(),[b.x,b.y,b.z]);
  close(regions.root.rotation.y,b.face);
  const types=new Set();
  for(const [i,[a,z,r,type]] of bodyCaps.entries()){
   const mesh=regions.root.children[i],p=new Point3().fromArray(s,a*3),q=new Point3().fromArray(s,z*3);
   const {radius,height:length=0}=mesh.geometry.parameters;
   close(radius,r*b.thick,1e-7);close(length,p.distanceTo(q),1e-7);
   types.add(mesh.material);
   close(mesh.position.distanceTo(p.clone().lerp(q,.5)),0,1e-7);
   close(mesh.localToWorld(new Point3(0,length*.5,0)).distanceTo(q.add(regions.root.position)),0,1e-6);
   assert.equal(mesh.material.color.getHex(),[0,0x6ce6d4,0xffa66f,0x9aabff][type]);
  }
  assert.equal(types.size,3);regions.dispose();
 }
 assert.deepEqual(original,bodyCaps);
});
test('the mechanical rig is reachable through settings with zero changes to older layouts',()=>{
 for(const outfit of [0,1,2,3]){
  const c=sanitize({...defaults,outfit});
  assert.equal(c.outfit,outfit);assert.equal(sanitize(JSON.parse(JSON.stringify(c))).outfit,outfit);
  const copy=sanitize({...c,outfit:0});
  for(const k of Object.keys(copy))if(k!=='outfit')assert.equal(copy[k],c[k]);
 }
 assert.equal(sanitize({...defaults,outfit:15}).outfit,3);
});
test('every body, stance and kit keeps the framing of its collision view and releases private buffers',()=>{
 const bay=new ModelBay({r:{renderLists:{dispose(){}}}}),lights=bay.scene.children.length;
 let checks=0;
 for(let body=0;body<3;body++)for(let outfit=0;outfit<4;outfit++)for(let pose=0;pose<5;pose++){
  const cfg={...defaults,body,outfit},saved=JSON.stringify(cfg);
  bay.select(cfg,true,pose,false);
  const center=bay.center.clone(),ext=bay.span.clone(),obj=bay.asset.root;
  let skins=0,disposed=0;
  obj.traverse(m=>{
   if(!m.isSkinnedMesh)return;
   skins++;assert.ok(m.geometry.index.count>0);m.material.addEventListener('dispose',()=>disposed++);
   assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
  });
  assert.equal(skins,3);
  assert.ok(center.toArray().every(Number.isFinite)&&ext.x>.29&&ext.y>.8&&ext.z>.35);
  bay.select(cfg,true,pose,false);assert.equal(bay.asset.root,obj);
  bay.select(cfg,true,pose,true);assert.equal(disposed,3);assert.equal(obj.parent,null);
  assert.equal(bay.scene.children.length,lights+1);
  assert.deepEqual(bay.center,center);assert.deepEqual(bay.span,ext);
  for(const [,az,el] of suitAngles){
   assert.ok(fitBox(ext,az,el,1.25)>.05);checks++;
  }
  assert.equal(JSON.stringify(cfg),saved);bay.clear();assert.equal(bay.scene.children.length,lights);
 }
 assert.equal(checks,360);bay.dispose();
});
test('all gun angles and compatible optics have finite extents on square, wide and compact panels',()=>{
 const bay=new ModelBay({r:{renderLists:{dispose(){}}}}),lights=bay.scene.children.length;
 let views=0;
 for(const w of weapons)for(const alt of w.alt?[0,1]:[0]){
  const cfg={...defaults,weapon:w.gun,alt};
  for(const op of allowed(cfg)){
   cfg.optic=op;bay.select(cfg);
   assert.ok(bay.span.toArray().every(e=>Number.isFinite(e)&&e>.075&&e<1.9));
   for(const [,az,el] of inspectionAngles)for(const a of [.7,1,1.25,16/9,2.5]){
    const scale=fitBox(bay.span,az,el,a);
    close(scale,2*fitBox(bay.span,az,el,a,2));
    assert.ok(scale>.01);views++;
   }
  }
  bay.clear();assert.equal(bay.scene.children.length,lights);
 }
 assert.ok(views>5000);bay.dispose();
});
test('projection matches the display profile in stills and motion previews',()=>{
 for(const aspect of [4/3,16/9,21/9])for(const fit of [0,1,2]){
  const c={...ref42(3,5),fit};
  const A=panelFrame(c,1077,578,aspect),B=panelFrame(c,753,965,aspect);
  for(const [g,w,h] of [[A,1077,578],[B,753,965]]){
   close(g.aspect,4/3);
   assert.ok(g.left>=0&&g.top>=0&&g.left+g.w<=w&&g.top+g.h<=h);
   assert.ok(Math.abs(w-2*g.left-g.w)<=2&&Math.abs(h-2*g.top-g.h)<=2);
   close(g.stretch,fit?1:aspect*.75,.004);
  }
 }
});
test('lens presentation never changes turn speed, eye axis or the effective recoil input',()=>{
 const vm=new Viewmodel(new Scene());
 for(const gun of [0,5,19,20,23,26])for(const op of allowed({weapon:gun,alt:0})){
  const c=ref42(op,gun),g=new Drill(c),keep=JSON.stringify(g.c);
  let prev=0;
  for(const z of [0,.1,.25,.3,.4,.6,.75,.85,.95,1]){
   g.zoom=z;const yaw=g.yaw,pitch=g.pitch,t=g.time;
   vm.draw(g,0);const m=vm.current[0];
   const k=reliefSize(op,z*z*(3-2*z));close(m.sight.scale.x,k);
   assert.ok(k>=.45&&k>=prev&&k<=1);prev=k;
   assert.equal(g.yaw,yaw);assert.equal(g.pitch,pitch);assert.equal(g.time,t);assert.equal(g.zoom,z);
   assert.equal(JSON.stringify(g.c),keep);
   if(z===1&&op!==16){close(m.sight.scale.x,1);close(vm.axis.x,0,1e-5);close(vm.axis.y,0,1e-5)}
  }
 }
});
test('indexed gear preserves face order, hard edges, seams and very dark panel paint',()=>{
 const g=new BufferShape();
 const size=270;
 for(const [k,dim] of Object.entries({position:3,normal:3,color:3,uv:2})){
  const d=new Float32Array(size*dim);
  for(let j=0;j<size;j++)for(let i=0;i<dim;i++){
   const at=j*dim+i;
   d[at]=k==='position'?(i===j%3?.03:.01):k==='normal'?(j%11===0?-1:1):k==='color'?(j%7===0?.004:.32):(i===0&&j%9===0?.594:.511);
  }
  g.setAttribute(k,new Channel(d,dim));
 }
 const ref=g.clone();weld(g);
 assert.ok(g.index.count===size&&g.attributes.position.count<size/2);
 for(let i=0;i<size;i++){
  const j=g.index.getX(i);
  for(const [k,a] of Object.entries(ref.attributes)){
   const b=g.attributes[k];
   for(let n=0;n<a.itemSize;n++)close(b.getComponent(j,n),a.getComponent(i,n),k==='uv'||k==='position'?1e-9:.000031);
  }
 }
 const index=g.index;
 weld(g);assert.equal(g.index,index);g.dispose();ref.dispose();
});
test('all 29 assembled weapons keep the index range and stay within the memory budget',()=>{
 const scene=new Scene();
 let size=0,plain=0,count=0;
 for(const gun of weapons){
  const m=displayModel(scene,gun.gun,allowed({weapon:gun.gun,alt:0})[0]);
  m.root.traverse(n=>{
   if(!n.userData.baked)return;
   const {index,attributes:a}=n.geometry;
   plain+=(index?.count||a.position.count)*(a.uv?44:36);
   size+=Object.values(a).reduce((s,d)=>s+d.array.byteLength,0)+(index?.array.byteLength||0);
   if(index)assert.ok(index.array.every(v=>v<a.position.count));
   assert.equal((index?.count||a.position.count)%3,0);
  });
  m.dispose();count++;
 }
 assert.equal(count,29);assert.ok(size<plain*.56&&size<20*1024*1024);
});


test('head guides compare true world elevation, even in a crouch or off the ground',async()=>{
 const {headCenter,stanceDelta,alignFloor}=await import('./exhibit.js');
 for(const body of [0,1,2])for(const outfit of [0,1,2,3]){
  const stage=new ModelBay({r:{renderLists:{dispose(){}}}});
  let reference;
  for(let i=0;i<5;i++){
   stage.select({body,outfit},true,i,!!(i%2));alignFloor(stage);
   const frame=[...stage.center.toArray(),...stage.span.toArray()];
   if(!reference)reference=frame;
   assert.deepEqual(reference,frame);
   const b=stage.target,p=headCenter(b);
   close(p.y,b.y+(b.skeleton[64]+b.skeleton[67])*.5);
   if(!i)close(stanceDelta(b),0);
   if(i===1)assert.ok(stanceDelta(b)<-.45);
   if(i===4)assert.ok(stanceDelta(b)>.32);
   assert.ok(p.y+.124*b.thick<stage.span.y);
  }
  stage.dispose();
 }
});

test('standard turning progression is continuous and integrates through delay, ramp and saturation',()=>{
 for(const [u,y,a] of [[0,0,0],[.3,.15,.0225],[.6,.4,.105],[1,1,.385],[1.5,1,.885]]){
  close(pad.rampRate(u),y,1e-12);close(pad.rampArea(u),a,1e-12);
 }
 for(const staged of [true,false])for(let i=1;i<=1050;i++){
  const x=i/1000,d=.000001;
  close((pad.rampArea(x+d,staged)-pad.rampArea(x-d,staged))/(2*d),pad.rampRate(x,staged),.000001);
 }
 const max={x:1,y:0,edge:true};
 const u={...defaults,delay:40,ramp:0};
 close(turnRate(u,max,0,70,60).x,u.yaw+u.extra*.5);
 close(turnRate(u,max,0,20,20).x,u.yaw);
 close(turnRate({...u,ramp:200,alc:1},max,0,140).x,u.yaw+u.extra*.5);
 close(turnRate({...u,ramp:200,turnModel:0},max,0,140).x,u.yaw+u.extra*.5);
 close(turnRate({...u,ramp:200},max,0,140).x,u.yaw+u.extra*19/60);
});

test('neutral launch stopwatch covers every applicable tier, optic and zero-speed ALC',()=>{
 for(const mode of [0,1])for(let look=1;look<=8;look++)for(const gun of [0,7,20]){
  const c=sanitize({...defaults,look,zoom:9-look,weapon:gun,turnModel:mode,useOptic:1,o0:201.5});
  for(const idx of allowed(c))for(const zoom of [false,true]){
   const d=pad.syncConfig({...c,optic:idx});
   for(const target of [45,90,180,360]){
    const seconds=pad.launchTime(d,zoom,target),ms=seconds*1000;
    assert.ok(seconds>0&&Number.isFinite(seconds));
    close(turnRate(d,{x:1,y:0,edge:true},+zoom,ms,ms).x*seconds,target,1e-6);
   }
  }
 }
 const z={...defaults,alc:1,yaw:0,extra:0};
 assert.equal(pad.launchTime(z,false,180),null);assert.equal(pad.launchTime(defaults,false,0),null);
 close(pad.launchTime(defaults,false,180),(180+40.59)/460,1e-8);
});

test('half-turn from rest measured by the actual drill agrees across cadences and signs',()=>{
 for(const hz of [30,60,75,120,144,165,240,275,360,500])for(const dir of [-1,1]){
  const c=sanitize({...defaults,look:4}),g=new Drill(c);g.startTrial();
  play(g,.55,make(c,{rx:dir}),hz);
  const v=g.trial.flick;
  close(v.at90,pad.launchTime(c,false,90),.00002);
  close(v.at180,pad.launchTime(c,false,180),.00002);
  close(v.arc,460*v.time-40.59,1e-6);
  play(g,.09,make(c),hz);
  const r=v.result;assert.equal(r.target,180);assert.equal(r.dir,dir);close(r.angle,v.arc);close(r.error,r.angle-180);
  play(g,.11,make(c,{rx:-dir}),hz);assert.equal(v.result,null);
  play(g,.05,make(c,{ry:.6}),hz);assert.equal(v.dir,0);
  g.startTrial();assert.equal(g.trial.flick.result,null);
 }
});

test('turn meter leaves raw drift alone and discards mixed-zoom or diagonal attempts',()=>{
 const g=new Drill(defaults);g.startTrial();
 const c=g.c;
 play(g,.25,make(c,{rx:.02}));assert.ok(g.yaw>0);assert.equal(g.trial.flick.dir,0);
 play(g,.3,make(c,{rx:.8,ry:.32}));play(g,.2,make(c));assert.equal(g.trial.flick.result,null);
 play(g,.15,make(c,{rx:1}));play(g,.26,make(c,{rx:1,buttons:B.lt}));play(g,.1,make(c,{buttons:B.lt}));
 assert.equal(g.trial.flick.result,null);
 play(g,.25,make(c,{rx:-1,buttons:B.lt}));play(g,.1,make(c,{buttons:B.lt}));
 assert.equal(g.trial.flick.result.dir,-1);assert.equal(g.trial.flick.at180,0);
});

test('full ADS releases to base hip response before the glass finishes lowering',()=>{
 for(const hz of [30,59.94,120,240,360])for(const [weapon,optic] of [[0,0],[7,2],[5,3],[20,5]]){
  const c=sanitize({...defaults,weapon,optic});pad.applyPreset(c,10);
  const g=new Drill(c),look=make(c,{rx:1}),aim=make(c,{rx:1,buttons:B.lt});
  g.startTrial();play(g,.9,look,hz);play(g,1.4,aim,hz);
  assert.equal(g.zoom,1);assert.equal(g.hold,0);close(g.appliedX,steady(g.c,true),1e-6);
  const dt=1/hz,before=g.yaw;g.advance(dt,look);
  const turn=Math.atan2(Math.sin(g.yaw-before),Math.cos(g.yaw-before))*deg;
  assert.ok(g.zoom>0);assert.equal(g.adsHold,0);close(g.hold,dt*1000);
  close(turn,240*dt+220*dt*dt/.3*.25,1e-6);
  assert.equal(g.manualZoom,0);
 }
});

test('a short trigger tap cannot reset a charged stick or leak hip boost across a fully raised sight',()=>{
 for(const hz of [60,144,275,500]){
  const c=sanitize({...defaults,optic:0,weapon:7}),g=new Drill(c);g.startTrial();
  const aim=make(c,{rx:1,buttons:B.lt}),look=make(c,{rx:1});
  play(g,.7,look,hz);g.advance(.008,aim);g.advance(.001,look);close(g.appliedX,460);
  while(g.zoom<1)g.advance(1/hz,aim);
  assert.equal(g.hold,0);g.advance(.001,look);assert.ok(g.appliedX<241);
  for(let k=1;k<=97;k++){
   g.advance((k%13+1)/2000,k%3?aim:look);
   assert.ok(g.hold>=0&&g.adsHold>=0&&g.appliedX>0&&g.appliedX<=460.00001);
  }
 }
});

test('stick reversal, outer-limit chatter and stick release follow distinct paths',()=>{
 const c=sanitize(defaults),g=new Drill(c);g.startTrial();
 play(g,.45,make(c,{rx:1}));close(g.appliedX,460);
 play(g,.02,make(c,{rx:.97}));assert.ok(g.hold>450);
 g.advance(.002,make(c,{rx:-1}));close(g.hold,2);assert.ok(g.appliedX< -240&&g.appliedX> -241);
 g.advance(.002,make(c,{rx:-.95}));assert.equal(g.hold,0);
 g.advance(.002,make(c));close(g.appliedX,0);close(g.appliedY,0);
});

test('timed XInput uses a poll clock through unsteady display frames, wrap and fast countersteering',()=>{
 for(const hz of [30,60,100,144,165,240,275,360]){
  const c=sanitize({...defaults,device:1,targetComp:0});
  const g=new Drill(c);g.startTrial();
  const {input,add}=ring(),origin=0xfffe2000,period=2000;
  add({micros:origin});input.read(c);
  let due=period,us=0,i=0;
  while(us<810000){
   const dt=Math.min(810000-us,Math.round([1,.85,.95,1.1,1.15][i++%5]*1e6/hz));us+=dt;
   while(due<=us){
    const rx=due<200000||due>=600000?0:(due%50000<25000?16384:-16384);
    add({micros:(origin+due)>>>0,rx});due+=period;
   }
   advanceInput(g,input,input.read(c),dt*1e-6,no,no);
  }
  close(g.time,.81,1e-7);
  const x=lookStick({...blank(),rx:16384/32767},c).x,y=lookStick({...blank(),rx:-.5},c).x;
  close(g.yaw*deg,240*(.208*x+.192*y),.038);
 }
});

test('short high-poll taps fire once, held input is never replayed after stalls or a slot change',()=>{
 const c=sanitize({...defaults,device:1}),{input,add}=ring(),events=[];
 const g={c,advance(dt,u){events.push({dt,...u})}};
 const one=(dt=.008)=>advanceInput(g,input,input.read(c),dt,no,no);
 for(let frame=0;frame<3;frame++){for(let k=0;k<4;k++)add();one()}
 add({rt:220,lt:185,rx:9000});add();add({buttons:B.y});add();one();one(.0005);
 assert.equal(events.filter(v=>v.tap).length,1);
 assert.equal(events.filter(v=>v.adsTap).length,1);
 assert.equal(events.filter(v=>v.swap).length,1);
 assert.ok(events.every(v=>v.dt>0));
 close(events.reduce((a,v)=>a+v.dt,0),.0325,1e-8);
 events.length=0;
 add({rt:230});add({slot:-1});add({slot:1});one();
 assert.ok(input.changed);assert.ok(!events.some(v=>v.tap||v.swap||v.shoot));
 add({slot:1,micros:230000});one(.075);assert.equal(g.lastNative,null);
});

test('no old edge repeats after a poll at a frame boundary, even with a held button',()=>{
 const {input,add}=ring(),events=[];
 const c=sanitize({...defaults,device:1});
 const g={c,advance(dt,u){events.push({dt,...u})}};
 for(let i=0;i<36;i++){
  add({rt:i>=6?240:0,rx:i<10?12000:12001});
  advanceInput(g,input,input.read(c),.002,no,no);
 }
 assert.equal(events.filter(v=>v.tap).length,1);
 close(events.reduce((s,v)=>s+v.dt,0),.072,1e-10);
 assert.equal(events.at(-1).shoot,true);
});

function testAimProfile(){
 const data={cl_fovScale:1.55,gamepad_trigger_threshold:0,gamepad_aim_speed:3,gamepad_look_curve:4,gamepad_deadzone_index_look:0,
  gamepad_deadzone_index_move:1,gamepad_use_per_scope_ads_settings:0,gamepad_use_per_scope_sensitivity_scalars:1,
  gamepad_custom_enabled:0,gamepad_stick_layout:3,gamepad_toggle_ads:1,gamepad_button_layout:5,gamepad_togglecrouch_hold:0,
  gamepad_custom_assist_on:1,player_setting_autosprint:1,gamepad_custom_deadzone_out:.01,screenWidth:1920,screenHeight:1440};
 for(let i=0;i<8;i++){
  data['gamepad_aim_speed_ads_'+i]=i?-1:1;
  data['gamepad_ads_advanced_sensitivity_scalar_'+i]=[2.055,2.37,2.365,2.65,2.615,2.615,2.79,2.825][i];
 }
 return data;
}
test('profile comparison preserves layout, toggle, physical calibration, trainer options and gear',()=>{
 const data=testAimProfile();
 const c=sanitize({...defaults,layout:4,scopeMode:2,device:2,turnModel:0,trim2:901,cal75:120,scale:95,ascale:107,
  leftOffsetX:33,rightOffsetY:-17,weapon:7,optic:2,backup:5,assist:31,adhere:28});
 const d=pad.aimProfile(data,c);
 for(const k of ['layout','stick','toggle','crouch','device','autoSprint','scopeMode','turnModel','trim2','cal75','scale','ascale',
 'leftOffsetX','rightOffsetY','weapon','backup','optic','assist','adhere',...pad.actions.map(x=>'bind_'+x)])assert.equal(d[k],c[k],k);
 assert.equal(d.look,4);assert.equal(d.zoom,2);assert.equal(d.alc,0);assert.equal(d.trigger,0);assert.equal(d.s2,2);
 assert.equal(d.o0,205.5);assert.equal(d.o2,236.5);close(rawFov(d),108.5);assert.equal(fov43(d),109);
 assert.ok(pad.sameAim(d,sanitize(JSON.parse(JSON.stringify(d)))));
 assert.equal(display('o0',d.o0,d),'2.055');
});
test('all thousandth scalars round-trip numeric storage, display and per-optic adjustment',()=>{
 const data=testAimProfile(),c=pad.aimProfile(data,defaults);
 for(let i=200;i<=10000;i+=5){
  pad.updateSetting(c,'o0',i/10);close(c.o0,i/10);
  const d=sanitize(JSON.parse(JSON.stringify(c)));
  close(+display('o0',d.o0,d),i/1000,1e-10);
 }
 for(let i=0;i<8;i++)assert.equal(pad.aimProfile(data,defaults)['s'+i],2);
});
test('opt-in startup sync stops on manual edits, missing fields and invalid ALC banks',()=>{
 const data=testAimProfile(),c=sanitize(defaults),d=pad.aimProfile(data,c);
 assert.equal(pad.syncDecision(null,c,{}),'unavailable');
 assert.equal(pad.syncDecision(data,c,{}),'offer');assert.equal(pad.syncDecision(data,d,{}),'matched');
 const rule={follow:true,applied:pad.aimSnapshot(d)};
 data.gamepad_ads_advanced_sensitivity_scalar_0=2.185;
 assert.equal(pad.syncDecision(data,d,rule),'sync');
 assert.equal(pad.syncDecision(data,{...d,o0:217},rule),'manual');
 assert.equal(pad.syncDecision(data,{...d,scale:102,trim0:1120},rule),'sync');
 assert.equal(pad.syncDecision(data,d,{...rule,follow:'1'}),'offer');
 for(const key of ['gamepad_trigger_threshold','gamepad_deadzone_index_look','cl_fovScale','gamepad_ads_advanced_sensitivity_scalar_4']){
  const partial={...data};delete partial[key];assert.equal(pad.syncDecision(partial,d,rule),'partial',key);
 }
 assert.equal(pad.syncDecision({...data,gamepad_aim_speed:99},d,rule),'partial');
 data.gamepad_custom_enabled=1;
 for(const part of ['hip','ads'])for(const k of ['yaw','pitch','turn_yaw','turn_pitch','turn_delay','turn_time'])data['gamepad_custom_'+part+'_'+k]=0;
 data.gamepad_custom_deadzone_in=0;data.gamepad_custom_curve=0;
 assert.equal(pad.syncDecision(data,d,rule),'partial');
 data.gamepad_custom_hip_yaw=.53;data.gamepad_custom_ads_yaw=.31;
 assert.equal(pad.syncDecision(data,d,rule),'sync');
 assert.equal(pad.aimProfile(data,d).yaw,265);
});
test('local undo restores only validated numeric settings, accepting an optic change without losing a new trim',()=>{
 const data=testAimProfile();data.gamepad_use_per_scope_ads_settings=1;data.gamepad_aim_speed_ads_2=4;
 const c=sanitize({...defaults,weapon:7,optic:0}),d=pad.aimProfile(data,c),saved=pad.aimSnapshot(d);
 const next=pad.syncConfig({...d,optic:2,trim2:900});
 assert.notEqual(next.ayaw,d.ayaw);assert.ok(pad.sameAim(next,d));
 const restored=pad.restoreAim(next,{...saved,layout:9,trim2:1});
 assert.equal(restored.trim2,900);assert.equal(restored.layout,c.layout);
 assert.equal(pad.restoreAim(c,{...saved,look:555}),null);assert.equal(pad.restoreAim(c,{...saved,o2:'200'}),null);
 assert.equal(pad.restoreAim(c,{}),null);
 const minimal=pad.aimProfile({gamepad_aim_speed:1,gamepad_look_curve:4},d);
 assert.equal(minimal.o0,d.o0);assert.equal(minimal.useOptic,1);assert.equal(minimal.zoom,d.zoom);
 assert.equal(minimal.standardOptic,1);
});

test('timestamped input matches independent short-turn, reversal, sweep and countersteer integrals',()=>{
 const p=pad;
 function round(hz,gap,seed,cmd,wiggle){
  const buf=new ArrayBuffer(2048),v=new DataView(buf),input=new p.Input();
  input.setBuffer(buf);
  let serial=0,idx=seed,now=0,due=0,ref=0,last=0,ticks=0,snap=0;
  const pr=()=>{idx=(Math.imul(idx,1664525)+1013904223)>>>0;return idx/2**32};
  const c=p.sanitize({...p.defaults,targetComp:0,device:1}),g=new Drill(c);
  g.startTrial();
  function add(us){
   const n=++serial,i=32+(n&31)*40,rx=cmd(us/1e6);
   const write=(d,x)=>v.setInt32(i+d,x,true);
   write(4,0);write(8,n);write(12,0);write(16,0);
   const val=rx<0?Math.round(rx*32768):Math.round(rx*32767),norm=val/(val<0?32768:32767);
   v.setInt16(i+24,val,true);
   ref+=last*(us-snap)/1e6;last=p.lookStick({...p.blank(),rx:norm},c).x*c.yaw;snap=us;
   write(28,us);write(32,1);write(0,n);v.setInt32(0,n,true);
  }
  add(0);input.read(c);due=gap;
  const end=1350000;
  while(now<end){
   const dt=Math.min(end-now,Math.round((wiggle?.75+.5*pr():1)*1e6/hz));
   now+=dt;ticks++;
   while(due<=now){add(due);due+=Math.round(gap*(wiggle?.86+.28*pr():1))}
   const sample=input.read(c);
   p.advanceInput(g,input,sample,dt/1e6,no,no);
  }
  ref+=last*(end-snap)/1e6;
  assert.ok(Math.abs(g.time-end/1e6)<1e-7);
  return Math.abs(g.yaw*p.deg-ref);
 }
 const values=[];
 const hzs=[30,59.94,75,120,144,165,240,275,360];

 for(const hz of hzs)for(const gap of [2000,4000])for(const jitter of [false,true])for(let seed=1;seed<=6;seed++){
  const wait=.239+seed*.001;
  for(const [i,cmd] of [
  t=>t<wait||t>=wait+.221?0:.64,
  t=>t<wait||t>=wait+.200?0:t<wait+.10?.90:-.90,
  t=>t<wait||t>=wait+.744?0:Math.sin((t-wait)*32)*.85,
  t=>t<wait||t>=wait+.344?0:((t-wait)%.043<.022?.68:-.62)
  ].entries()){
   const mag=round(hz,gap,seed,cmd,jitter);
   values.push({hz,gap,jitter,seed,i,error:mag});
  }
 }
 const errors=values.map(v=>v.error).sort((a,b)=>a-b);
 const mean=errors.reduce((sum,v)=>sum+v,0)/errors.length;
 assert.equal(errors.length,864);assert.ok(mean<.01);
 assert.ok(errors[Math.floor(.95*errors.length)]<.05);assert.ok(errors.at(-1)<.25);
 console.info('timestamp sweep',errors.length,'mean',mean.toFixed(5),'max',errors.at(-1).toFixed(5));
});

// Physical travel, optical transitions, zone crossings and free-turn practice.
import {StopSeries,stopCount,stopGroups} from './simulation.js';
const durationPlay=(g,seconds,u,hz=144)=>{
 for(let t=0;t<seconds-1e-10;){
  const dt=Math.min(1/hz,seconds-t);g.advance(dt,u);t+=dt;
 }
 return g;
};
function inspectGate(c,right=true,short=.86,high=.945,rounds=2.2,rate=120){
 const g=new pad.GateSweep(c,right);
 for(let i=0;i<=rounds*rate;i++){
  const a=i/rate*Math.PI*2,x=Math.cos(a)*short,y=Math.sin(a)*high;
  g.sample({...blank(),rx:x+c.rightOffsetX*.001,ry:y+c.rightOffsetY*.001,lx:x+c.leftOffsetX*.001,ly:y+c.leftOffsetY*.001});
 }
 return g;
}
test('centre subtraction preserves both rim speeds without suppressing small linear corrections',()=>{
 for(const turnModel of [0,1])for(const offset of [-150,-77,-30,-5,0,5,27,87,150]){
  const c=sanitize({...defaults,rightOffsetX:offset,turnModel,baseDead:0,baseCurve:0}),g=new Drill(c);g.startTrial();
  for(const side of [-1,1]){
   const full=make(c,{rx:side,source:'XInput'});assert.ok(full.st.edge);
   durationPlay(g,.6,full);close(g.appliedX*side,460);
   durationPlay(g,.05,make(c,{rx:offset*.001}));
   for(const raw of [.0002,.01,.1,.32,.499,.5]){
    const s=make(c,{rx:side*raw+offset*.001}).st;
    close(s.x,side*raw/.98,1e-9);assert.equal(s.edge,false);
   }
  }
 }
});
test('outer travel is continuous, monotonic and direction preserving through diagonals',()=>{
 for(const [ox,oy] of [[0,0],[96,44],[-120,75],[150,-150]]){
  const c=sanitize({...defaults,rightOffsetX:ox,rightOffsetY:oy});
  c[pad.gateKey]={right:{limits:[780,870,910,940,990,900,870,890,900,940,950,960,980,970,950,890],center:[ox,oy]}};
  for(let i=0;i<360;i+=3){
   const cs=Math.cos(i*rad),sn=Math.sin(i*rad);
   let last=0;
   for(let k=0;k<=200;k++){
    const x=cs*k/200,y=sn*k/200;
    const st=lookStick({...blank(),rx:x+ox*.001,ry:y+oy*.001},c);
    assert.ok(st.r>=last-1e-10&&st.r<=1&&st.r-last<.02);
    close(st.x*sn,st.y*cs,1e-8);last=st.r;
    if(k<=100)close(st.r,k/196,1e-9);
   }
   close(last,1);
  }
 }
});
test('travel requires two independent visits to all sectors and rejects single samples or isolated spikes',()=>{
 const c=sanitize({...defaults,leftOffsetY:-9,rightOffsetX:19});
 assert.equal(inspectGate(c,true,.93,.9,1.1).result(),null);
 assert.equal(inspectGate(c,false,.6,.91,6).result(),null);
 const repeated=new pad.GateSweep(c);for(let i=0;i<500;i++)repeated.sample({rx:1,ry:0});
 assert.equal(repeated.count,0);assert.equal(repeated.result(),null);
 const noisy=new pad.GateSweep(c);
 for(let j=0;j<2;j++)for(let i=0;i<128;i++){
  const a=i*Math.PI/64;
  noisy.sample({rx:Math.cos(a)*(j===0?.8:.96)+.019,ry:Math.sin(a)*.97});
 }
 assert.equal(noisy.result(),null);
 const g=inspectGate(c);assert.ok(g.locked);const snap=g.result();
 assert.equal(snap.limits.length,16);assert.ok(snap.limits[0]>=860&&snap.limits[0]<=864);
 g.sample({...blank(),rx:.019});assert.ok(g.tip.r<1e-6);assert.deepEqual(g.result(),snap);
});
test('physical gates do not leak to an unrelated axis, manual profile, saved slot or game sync',()=>{
 const c=sanitize({...defaults,rightOffsetX:35,leftOffsetY:-9}),r=inspectGate(c).result(),l=inspectGate(c,false,.9,.85).result();
 c[pad.gateKey]=pad.gateProfile({right:r,left:l},c);
 assert.equal(pad.gateProfile({right:r},{...c,rightOffsetX:34}),null);
 for(const bad of [Array(16),[780],['900',...r.limits.slice(1)],r.limits.map(()=>1001),r.limits.map(()=>779)])
  assert.equal(pad.gateProfile({right:{...r,limits:bad}},c),null);
 const saved=JSON.stringify(c);assert.ok(!saved.includes('limits')&&!saved.includes('center'));
 const current=pad.aimProfile(profile42(),c);
 assert.deepEqual(current[pad.gateKey],c[pad.gateKey]);assert.deepEqual(pad.aimSnapshot(current),pad.aimSnapshot({...current,[pad.gateKey]:null}));
 for(const stick of [0,1,2,3]){
  const d={...c,stick},right=stick===0||stick===3;
  const h=make(d,{rx:right?.895:.035,lx:right?0:.90,ly:-.009});
  assert.ok(h.st.edge);close(h.st.x,1);close(h.st.y,0);close(h.move.r,0);
  assert.deepEqual(practiceRun(d,1).c[pad.gateKey],c[pad.gateKey]);
 }
});
test('every variable optic integrates both orientations consistently, including rapid reversals',()=>{
 const empty=(weapon,optic,repeat,hz,dir)=>{
  const c=ref42(optic,weapon),g=new Drill(c);g.startTrial();
  const u=make(c,{rx:.69*dir,ry:.21,buttons:B.lt});
  durationPlay(g,.8,u,hz);g.yaw=g.pitch=0;
  for(const time of repeat?[.026,.051,.034,.067,.029]:[.21]){g.switchOptic();durationPlay(g,time,u,hz)}
  durationPlay(g,.201,u,hz);
  assert.equal(g.lens.from,null);assert.equal(g.lens.active,g.lens.target);
  return [g.yaw*deg,g.pitch*deg];
 };
 for(const w of [0,5,20,23])for(const i of allowed({...defaults,weapon:w}).filter(x=>zoomSwap[x]!=null)){
  for(const dir of [-1,1])for(const rapid of [false,true]){
   const known=empty(w,i,rapid,1800,dir);
   for(const hz of [30,59,144,360])empty(w,i,rapid,hz,dir).forEach((v,j)=>close(v,known[j],.002));
  }
 }
});
test('ADS timer starts at optical engagement with no turn-rate jump on release',()=>{
 for(const [w,i] of [[0,0],[5,3],[20,6]]){
  const transfer=hz=>{
   const c=ref42(i,w),g=new Drill(c);g.startTrial();
   const aim=make(c,{rx:1,buttons:B.lt});
   durationPlay(g,.51,make(c,{rx:1}),hz);g.yaw=0;
   durationPlay(g,.53,aim,hz);
   close(g.adsHold,1000*(.53-g.weapon.zoom*g.lens.first),1e-6);
   const x=g.yaw*deg;g.advance(.001,make(c,{rx:1}));
   assert.ok(g.appliedX>=240&&g.appliedX<241&&g.zoom>0);
   return x;
  };
  const known=transfer(4000);for(const hz of [30,60,135,165,240,360])close(transfer(hz),known,.001);
 }
});
test('zone crossings from 3 m to 200 m do not skip the brake at different frame cadences',()=>{
 for(const distance of [7,2,3,4,5,6,10,11,12])for(const [rx,ads] of [[.3,false],[1,false],[.6,true],[1,true]]){
  const c=ref42(0,0);Object.assign(c,{distance,drill:2,duration:3,fov:109,fovFine:-500,o0:205.5});
  const sweep=(hz,dir)=>{
   const g=new Drill(c),buttons=ads?B.lt:0;
   durationPlay(g,.55,make(c,{source:'XInput',buttons}),hz);
   const arc=Math.atan(1.9/g.base)*deg;
   g.yaw=-arc*rad*dir;g.pitch=Math.atan2(g.targets[0].mid-g.eye,g.base);
   durationPlay(g,Math.min(1.5,(ads?.1:.07)+arc*3/(rx*(ads?90:240))),make(c,{rx:rx*dir,buttons,source:'XInput'}),hz);
   return g.yaw*dir*deg;
  };
  const ref=sweep(12000,1);
  for(const dir of [-1,1])for(const hz of [30,50,60,75,90,120,144,165,240,300,360])close(sweep(hz,dir),ref,.02);
 }
});
test('live-fire scatter cannot consume the movement sequence of any surviving target',()=>{
 for(const drill of [0,1,3,4]){
  const c=sanitize({...defaults,weapon:0,drill,life:5,level:3,botStyle:2,duration:3}),a=new Drill(c,11269347),b=new Drill(c,11269347);
  for(let i=0;i<24;i++){
   durationPlay(a,.5,make(c,{buttons:B.rt,source:'XInput'}),60);
   durationPlay(b,.5,make(c,{source:'XInput'}),60);
   assert.deepEqual(a.lanes.map(l=>l.randomState),b.lanes.map(l=>l.randomState));
   for(const t of a.targets){
    const f=b.targets[t.i];assert.equal(t.dir,f.dir);
    for(const k of ['x','y','z','duck','turn'])close(t[k],f[k],.000002);
   }
  }
  assert.ok(a.stats.shots>10&&b.stats.shots===0);
 }
});
test('target lanes preserve position under irregular substeps and identical seeds',()=>{
 for(const drill of [0,1,3,4])for(const level of [0,1,2,3]){
  const c={...defaults,drill,level,duration:3,life:5},a=new Drill(c,4415),b=new Drill(c,4415),u=make(c);
  for(let i=0;i<12;i++){
   durationPlay(a,.75,u,60);durationPlay(b,.75,u,i%2?165:37);
   for(let k=0;k<a.targets.length;k++){
    const t=a.targets[k],f=b.targets[k];
    assert.ok(Math.abs(t.x-f.x)<.00012);close(t.z,f.z,.0001);close(t.y,f.y,.0001);
    assert.equal(t.dir,f.dir);
   }
  }
 }
});
test('strafe, reverse, stop and timed orbit integrate travel even across the first millisecond',()=>{
 const c={...defaults,drill:2,distance:3,duration:3,targetComp:0};
 for(const hz of [30,59,144,165,240,360]){
  const g=new Drill(c),r=practiceRun(c,labStart+4),a=new Drill(r.c,1223,r);
  for(const [x,t] of [[1,.272],[-1,.168],[0,.32]]){
   const u=make(c,{lx:x,source:'XInput'});
   const v=g.vx,target=5.36*x,pos=g.mx;
   durationPlay(g,t,u,hz);durationPlay(a,t,u,hz);
   close(g.mx,pos+target*t+(v-g.vx)/25,1e-7);close(g.mx,a.lesson.turn*a.base,1e-7);
  }
 }
});
test('stop cue sequence balances three distances in both directions and has no score or target',()=>{
 assert.equal(stopGroups.length,3);
 for(const [index,group] of stopGroups.entries())for(const hz of [30,144,360]){
  const g=new Drill(defaults);g.startTrial(index);
  const rep=g.trial.series;assert.equal(rep.summary(),null);assert.equal(g.targets.length,0);
  for(let i=0;i<stopCount;i++){
   durationPlay(g,.69,make(defaults),hz);
   const x=rep.dir*.45,u=make(defaults,{rx:x,source:'XInput',buttons:B.rt});
   durationPlay(g,rep.target/Math.abs(u.st.x*240),u,hz);
   durationPlay(g,.12,make(defaults),hz);
   assert.equal(rep.results.length,i+1);assert.ok(rep.results[i].ok);close(rep.results[i].error,0,1e-7);
  }
  durationPlay(g,.6,make(defaults),hz);
  assert.ok(rep.done);assert.equal(rep.summary().all.hit,12);
  for(const dir of [-1,1])for(const k of group.angles)assert.equal(rep.results.filter(v=>v.dir===dir&&v.target===k).length,2);
  close(g.stats.shots,0);close(g.helpTime,0);
 }
});
test('stop detector keeps a real post-release displacement and measures exactly the first 100 ms',()=>{
 const s=new StopSeries(0);
 const tick=(r,rate,dt,key=-1,switching=false)=>s.step({r},rate,dt,switching,key,0);
 tick(0,0,.13);tick(.6,100,.032);tick(0,0,.001);
 tick(.2,-20,.021);tick(.2,5,.09);
 assert.equal(s.results.length,1);const v=s.results[0];
 close(v.drift,.42);close(v.angle,3.2-.42+.078*5);close(v.release,3.2);close(v.seconds,.032);
 tick(0,0,.6);tick(0,0,.2);tick(.3,-70,.02);tick(0,0,.01,3,true);
 tick(0,0,.4,3);assert.ok(s.blocked);assert.equal(s.results.length,1);
 tick(0,0,.2);assert.equal(s.phase,'ready');assert.equal(s.target,6);
});
test('zero-dead-zone motion still rotates the camera while the stop detector ignores slow drift',()=>{
 const g=new Drill(defaults);g.startTrial(1);
 durationPlay(g,.35,make(defaults,{rx:.01}),240);
 assert.ok(g.yaw>0);assert.equal(g.trial.series.results.length,0);
 const aim=make(defaults,{buttons:B.lt});
 durationPlay(g,.8,aim);durationPlay(g,.15,make(defaults,{rx:.4,buttons:B.lt}));
 durationPlay(g,.11,aim);assert.equal(g.trial.series.results.length,1);assert.equal(g.trial.series.key,g.optic);
 durationPlay(g,1,make(defaults));assert.ok(g.trial.series.blocked);
 g.startTrial(1);assert.equal(g.trial.series.results.length,0);
});

// 2.10.0. Direct synthetic input for the local simulation only.
import {stopOutlier,stopReadout} from './simulation.js';
test('combined strafe and camera turn follow the analytic rotating velocity solution',()=>{
 // v' = k(U exp(i wt) - v). Check position and velocity independently.
 for(const hz of [30,59.94,144,360])for(const sign of [-1,1])for(const forward of [0,.51]){
  const c={...defaults,drill:2,duration:3,targetComp:0};
  const g=new Drill(c),u=make(c,{source:'XInput',lx:.67,ly:forward,rx:sign*.74});
  const t=.674,k=25,w=turnRate(g.c,u.st,0,0).x*rad;
  const x=u.move.x*5.36,z=-u.move.y*5.36,a=Math.cos(w*t)-Math.exp(-k*t),b=Math.sin(w*t);
  const p=k*(k*a+w*b)/(k*k+w*w),q=k*(k*b-w*a)/(k*k+w*w);
  const vx=p*x-q*z,vz=p*z+q*x;
  const px=(x*Math.sin(w*t)-z*(1-Math.cos(w*t)))/w-vx/k,pz=(z*Math.sin(w*t)+x*(1-Math.cos(w*t)))/w-vz/k;
  durationPlay(g,t,u,hz);
  close(g.mx,px,.000002);close(g.mz,pz,.000002);
  close(g.vx,vx,.000002);close(g.vz,vz,.000002);
 }
});
test('diagonal movement during repeated ADS transitions has the same endpoint across render schedules',()=>{
 for(const optic of [0,1,3])for(const d of [-1,1]){
  const c=ref42(optic,5);Object.assign(c,{targetComp:0,drill:2,duration:3});
  const run=hz=>{
   const g=new Drill(c);
   for(const [t,l,r,z] of [[.134,.8,-1,0],[.312,-1,.65,1],[.172,1,-1,0],[.143,-.9,.74,1],[.157,.61,-.52,0]]){
    durationPlay(g,t,make(g.c,{lx:d*l,ly:.19,rx:d*r,buttons:z?B.lt:0,source:'XInput'}),hz);
   }
   return g;
  };
  const ref=run(4000);
  for(const hz of [30,60,120,144,165,275,360]){
   const g=run(hz);close(g.mx,ref.mx,.0001);close(g.mz,ref.mz,.0001);
   close(g.vx,ref.vx,.0001);close(g.vz,ref.vz,.0001);close(g.yaw,ref.yaw,1e-5);
  }
 }
});
test('double-stick contact at three metres resolves turns without a stale gate or positional lock',()=>{
 const c=ref42(0,0);Object.assign(c,{drill:2,duration:3,distance:7,targetComp:1});
 for(const ads of [false,true])for(const side of [-1,1]){
  const run=hz=>{
   const g=new Drill(c);
   assert.equal(g.base,3);
   for(const [t,l,r] of [[.12,-1,.2],[.185,1,-.28],[.142,-.93,.36],[.164,1,-.41],[.131,-1,.30],[.115,.52,-.17]]){
    durationPlay(g,t,make(c,{lx:side*l,rx:side*r,buttons:ads?B.lt:0,source:'XInput'}),hz);
    assert.ok(g.contact&&!g.contact.sampleZoom&&Number.isFinite(g.contact.omega));
   }
   const y=g.yaw;
   durationPlay(g,.075,make(c,{lx:side,source:'XInput'}),hz);
   close(g.yaw,y,1e-8);
   return y*deg;
  };
  const ref=run(5000);
  for(const hz of [30,60,120,144,165,240,360])close(run(hz),ref,.012);
 }
});
test('holding ADS across draw, reload and melee waits for the entire action',()=>{
 for(const hz of [30,60,144,240,360])for(const which of ['swap','reload','melee']){
  const g=new Drill({...defaults,duration:3,targetComp:0,drill:2});
  const aim=make(g.c,{source:'XInput',buttons:B.lt});
  durationPlay(g,.25,aim,hz);
  if(which==='swap')g.swap();
  else if(which==='reload'){g.rounds[g.gun]--;g.startReload()}
  else g.melee(make(g.c));
  const t=g.swapping||g.reload||g.meleeTime;assert.ok(t>.1);
  durationPlay(g,t,aim,hz);close(g.zoom,0,1e-9);
  assert.equal(g.swapping+g.reload+g.meleeTime,0);
  g.advance(.002,aim);close(g.zoom,.002/g.weapon.zoom,1e-8);
 }
});
test('movement keeps the original timing option and cannot cross physical course bounds',()=>{
 for(const flag of [0,1]){
  const g=new Drill({...defaults,turnModel:flag,duration:3,drill:2,distance:7});
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]]){
   durationPlay(g,4,make(g.c,{lx:x,ly:y}),75);
   assert.ok(g.mx>=-7.7&&g.mx<=7.7&&g.mz>=-1.55&&g.mz<=5.95);
   if(x){close(g.mx,7.7*x);close(g.vx,0)}else close(g.vz,0);
  }
 }
});
test('release diagnostic separates saved offset from noise without changing calibration',()=>{
 const c={...defaults,leftOffsetX:10,rightOffsetX:40,rightOffsetY:-20},before=JSON.stringify(c);
 for(const right of [false,true]){
  const a=new pad.ReturnProbe(c,right);
  for(let i=0;i<1000;i++)a.sample((right?.052:.022)+(i%2?.003:-.003),right?-.02:0,.002);
  close(a.offset,.012,1e-9);close(a.noise,.003,1e-9);assert.equal(a.phase,'ready');
 }
 assert.equal(JSON.stringify(c),before);
});
test('short flicks and motion gaps cannot arm or fake a release reading',()=>{
 const p=new pad.ReturnProbe(defaults);
 for(let n=0;n<450;n++)p.sample(.02,0,.004);
 p.sample(.14,.04,.004);assert.equal(p.span,0);
 for(let n=0;n<500;n++)p.sample(.01,0,.004);
 p.sample(.95,0,.02);p.sample(.01,0,.02);assert.equal(p.phase,'ready');
 p.sample(.95,0,.061);assert.equal(p.phase,'ready');p.sample(.95,0,.061);assert.equal(p.phase,'held');
 p.sample(.01,0,.201);assert.equal(p.turns.length,0);assert.equal(p.phase,'ready');
 p.sample(.95,0,.004);p.sample(.95,0,.061);p.sample(-.80,0,.005);assert.equal(p.phase,'ready');
 p.sample(.95,0,.004);p.sample(.95,0,.061);p.sample(.03,0,.01);p.sample(.11,.65,.01);assert.equal(p.phase,'ready');
 p.sample(1,0,.004);p.sample(1,0,.061);p.sample(.01,0,.02);p.sample(.01,0,.065);p.sample(.01,0,.065);
 assert.equal(p.phase,'ready');assert.equal(p.turns.length,0);
});
test('native release samples keep a brief reverse peak between repaints, including a clock wrap',()=>{
 const p=new pad.ReturnProbe(defaults),o=0xffe1f200;
 let index=0;
 const item=(rx=0,ry=0)=>({source:'XInput',micros:(o+index++*2000)>>>0,rx,ry});
 const start=item();p.feed(start,[],0);
 for(let i=0;i<100;i++){const a=Array.from({length:10},()=>item());p.feed(a.at(-1),a,1);p.feed(a.at(-1),[],1)}
 assert.equal(p.count,1000);assert.equal(p.phase,'ready');
 for(const [x,y]of [[1,0],[-1,0],[0,1],[0,-1]]){
  for(let i=0;i<35;i++)p.feed(item(.9*x,.9*y),[],0);
  const batch=[item(.06*x,.06*y),item(-.082*x,-.082*y),item()];
  p.feed(batch[2],batch,0);
  for(let i=0;i<50;i++)p.feed(item(),[],0);
  close(p.turns.at(-1).peak,.082);assert.equal(p.turns.at(-1).count,51);
 }
 assert.equal(p.phase,'done');assert.equal(p.turns.length,4);
});
test('USB fallback measures from visible frames and cannot double-count duplicate observations',()=>{
 const p=new pad.ReturnProbe(defaults,false),frame={source:'USB',lx:.03,ly:.01};
 for(let i=0;i<121;i++){p.feed(frame,[],i*1000/60);p.feed(frame,[],i*1000/60)}
 assert.equal(p.phase,'ready');assert.equal(p.count,120);close(p.offset,Math.hypot(.03,.01),1e-8);
});
test('a focused stop set alternates sides, retains the chosen angle and omits live fire',()=>{
 for(const [i,group] of stopGroups.entries()){
  for(const angle of group.angles){
   const g=new Drill(defaults);g.startTrial(i,angle);
   const s=g.trial.series;
   assert.equal(s.single,angle);
   for(let n=0;n<12;n++){
    durationPlay(g,.78,make(g.c),60);
    assert.equal(s.target,angle);
    durationPlay(g,.1,make(g.c,{rx:.33*s.dir,buttons:B.rt}),144);
    durationPlay(g,.101,make(g.c),144);
   }
   assert.equal(s.results.filter(v=>v.dir<0).length,6);
   assert.equal(g.stats.shots,0);assert.equal(g.helpTime,0);
  }
  assert.equal(new StopSeries(i,777).single,0);
 }
});
test('review trace is bounded and retains release and 100 ms anchors even on long holds',()=>{
 for(const t of [.001,.346,1.985,1.99,2,4.021,129.03]){
  const s=new StopSeries();
  const step=(r,speed,dt)=>s.step({r:Math.abs(r),x:r},speed,dt,false,-1,0);
  step(0,0,.13);
  for(let left=t;left>1e-8;left-=.003)step(.4,96,Math.min(left,.003));
  step(0,0,.003);step(-.2,-38,.035);step(0,0,.064);
  const v=s.results[0],a=v.trace;
  assert.ok(a.length<=3*255&&a.length>=9&&a.length%3===0&&a.every(Number.isFinite));
  for(let i=3;i<a.length;i+=3)assert.ok(a[i]>a[i-3]);
  close(a[0],0);close(a.at(-3),t+.1,1e-6);close(a.at(-2),v.angle);
  assert.ok(a.some((x,i)=>i%3===0&&Math.abs(x-t)<1e-7&&Math.abs(a[i+1]-v.release)<1e-6));
  close(v.drift,1.33);
 }
});
test('a mixed-lens retry discards its incomplete graph, not prior attempts',()=>{
 const s=new StopSeries(),step=(r,t,zoom=-1,change=false)=>s.step({r:Math.abs(r),x:r},r*120,t,change,zoom,0);
 step(0,.13);step(.5,.05);step(0,.1);step(0,.67);
 const v=s.results[0];assert.ok(v.trace.length);step(-.4,.093);step(0,.01,1,true);
 assert.equal(s.trace,null);assert.equal(s.results.length,1);assert.ok(s.blocked);
 step(0,.2);step(-.4,.1);step(0,.101);assert.equal(s.results.length,2);
 close(s.results[1].trace.at(-3),.2);assert.equal(s.results[0],v);
});
test('stop review compares tolerance-normalized misses and distinguishes late displacement',()=>{
 assert.equal(stopOutlier([{target:90,error:5.4},{target:3,error:-1.1},{target:180,error:-7.3}]),1);
 const v={target:3,release:3,angle:3.56,ok:false,error:.56,over:.14};
 assert.match(stopReadout(v),/回中/);
 assert.match(stopReadout({...v,release:3.56}),/越线/);
 assert.match(stopReadout({...v,release:4,angle:3,ok:true,error:0}),/回中/);
 assert.match(stopReadout({...v,release:2,angle:2.3,error:-.7}),/稍晚/);
});

test('native centre calibration rejects a hidden tap inside an otherwise quiet repaint',()=>{
 const a=new pad.CenterWindow(),s={...blank(),source:'XInput',slot:0,ry:-.02,lx:.01};
 for(let n=0;n<=100;n++){
  const batch=Array.from({length:10},(_,j)=>({...s,rx:n===16&&j===4?.085:0,micros:(n*10+j)*2000}));
  a.feed(batch.at(-1),batch,0);
 }
 assert.equal(a.count,1010);assert.equal(a.result(),null);
});
test('centre calibration measures elapsed time across 32 bit wrap and variable native polling',()=>{
 const a=new pad.CenterWindow(),s={...blank(),source:'XInput',lx:.032,ry:-.02};
 let us=0;
 while(us<=2000000){
  const v={...s,rx:.004+us/100000000,micros:(0xfffe3765+us)>>>0};
  a.feed(v,[],0);a.feed(v,[],0);us+=us<1000000?2000:8000;
 }
 assert.equal(a.count,626);assert.deepEqual(a.result(),[32,0,14,-20]);
 assert.equal(a.elapsed,2000000);
});
test('centre calibration refuses stale input, extended gaps, invalid values and cross-source samples',()=>{
 const a=new pad.CenterWindow(),v={...blank(),source:'USB',lx:.0345,ly:.018,rx:-.0345,ry:-.0002};
 for(let n=0;n<=120;n++)a.feed(v,[{rx:1}],n*1000/60);
 assert.deepEqual(a.result(),[35,18,-35,0]);
 a.feed(v,[],2312);assert.equal(a.result(),null);
 for(const rx of [NaN,Infinity,.16]){
  const b=new pad.CenterWindow();b.feed({...v,rx},[],1);assert.equal(b.failure,'moved');
 }
 const c=new pad.CenterWindow();
 for(let n=0;n<1024;n++)c.feed({...v,source:'XInput',micros:1000},[],n*4);
 assert.equal(c.count,1);assert.equal(c.result(),null);
});

test('diagnostics detect an overwritten packet even when the time gap fits under 80 ms',()=>{
 const {input,add}=ring(),c={...defaults,device:1};
 add();input.read(c);for(let n=0;n<32;n++)add();
 input.read(c);assert.equal(input.lost,false);
 add({rx:24000});for(let n=0;n<32;n++)add();
 const state=input.read(c);assert.equal(input.lost,true);assert.equal(state.rx,0);
 const a=new pad.CenterWindow(),p=new pad.ReturnProbe(c);
 for(let i=0;i<520;i++)p.sample(0,0,.004);
 p.sample(.85,0,.01);p.sample(.85,0,.061);assert.equal(p.phase,'held');
 for(const d of [a,p])d.feed(state,input.batch,0,input.lost);
 assert.equal(a.failure,'gap');assert.equal(p.phase,'ready');assert.ok(p.interrupted);
 assert.equal(p.turns.length,0);
 add();input.read(c);assert.equal(input.lost,false);
 add({slot:-1});add();input.read(c);assert.equal(input.lost,true);
});
test('elapsed hold starts at first aligned observation, not a previous low-rate frame',()=>{
 for(const dt of [.002,.004,.016,.033,.061,.078]){
  const p=new pad.ReturnProbe(defaults);
  for(let i=0;i<500;i++)p.sample(0,0,.004);
  p.sample(.9,0,dt);assert.equal(p.phase,'ready');
  p.sample(0,0,.002);p.sample(.9,0,dt);p.sample(.9,0,.059);
  assert.equal(p.phase,'ready');p.sample(.9,0,.001);assert.equal(p.phase,'held');
 }
});

// 2.11.0. Release timing uses the same integrated speed as the simulation.
import {zoneFade} from './contact.js';
test('stop timing follows the per-optic launch curve on all eight target angles',()=>{
 for(const [optic,weapon] of [[0,0],[1,1],[2,5],[3,5],[4,20],[5,20],[6,20]]){
  const c=ref42(optic,weapon);
  assert.equal(c.optic,optic);
  for(const ads of [false,true])for(const a of [3,6,12,15,30,45,90,180]){
   const w=pad.stopTiming(c,ads,a,1);assert.ok(w);
   close(w.ms,1000*pad.launchTime(c,ads,a),1e-6);
   assert.ok(w.from<w.ms&&w.ms<w.until);
   close(w.speed,steady(c,ads),1e-6);
   close(w.margin,Math.max(.30,a*.05));
  }
 }
});
test('fixed travel window predicts early, on-target and late stops with staged and custom acceleration',()=>{
 for(const preset of [3,4,6,10]){
  const c=ref42(2,5);pad.applyPreset(c,preset);
  if(c.alc)Object.assign(c,{dead:9,expo:9,outer:8,yaw:240,ayaw:82,extra:208,aextra:56,ramp:94,aramp:121,delay:16,adelay:8});
  for(const ads of [false,true])for(const level of [.25,.5,.75,1]){
   const a=level<.6?3:30,w=pad.stopTiming(c,ads,a,level);
   assert.ok(w);
   const st=lookStick({...blank(),rx:level},c);
   const at=t=>turnRate(c,st,+ads,t,t).x*t*.001;
   close(at(w.from),a-w.margin,1e-6);close(at(w.until),a+w.margin,1e-6);
   close(at(w.ms),a,1e-6);
   close(w.early,a-at(Math.max(0,w.ms-20)),1e-6);
   close(w.late,at(w.ms+20)-a,1e-6);
  }
 }
});
test('release timing and actual camera movement agree in either direction',()=>{
 for(const level of [.25,.5,.75,1])for(const dir of [-1,1])for(const ads of [false,true]){
  const c=ref42(2,5),g=new Drill(c),w=pad.stopTiming(c,ads,6,level);
  g.startTrial();
  const base={source:'XInput',buttons:ads?B.lt:0};
  durationPlay(g,.51,make(c,base),120);
  durationPlay(g,.001*w.ms,make(c,{...base,rx:level*dir}),59.94);
  close(g.yaw*deg*dir,6,1e-6);
 }
});
test('stop clock uses corrected travel without reapplying device centres or rim data',()=>{
 const c=ref42();
 const p=pad.stopTiming(c,false,30,.75);
 const withTrim={...c,stick:3,leftOffsetX:33,rightOffsetY:-21,[pad.gateKey]:{right:Array(16).fill(.89)}};
 const snapshot=JSON.stringify(withTrim);
 assert.deepEqual(pad.stopTiming(withTrim,false,30,.75),p);
 assert.equal(JSON.stringify(withTrim),snapshot);
});
test('stop timing accepts valid near-zero durations and rejects a disabled axis or bad range',()=>{
 const c=ref42(0,0);
 assert.equal(pad.stopTiming({...c,dead:30},false,6,.25),null);
 assert.equal(pad.stopTiming({...c,yaw:0,extra:0},false,3,1),null);
 for(const x of [NaN,Infinity,-1,0,182])assert.equal(pad.stopTiming(c,false,x,.5),null);
 for(const x of [NaN,Infinity,-1,0,1.01])assert.equal(pad.stopTiming(c,true,6,x),null);
 const tiny=pad.stopTiming(c,false,3,1);
 assert.ok(tiny.ms<20);close(tiny.early,3,1e-8);assert.ok(tiny.late>tiny.margin);
 const extraOnly=pad.stopTiming({...c,yaw:0,extra:180,delay:80,ramp:50},false,6,1);
 assert.ok(extraOnly.ms>80);
});
test('time reference responds independently to the chosen glass and small-stick curve',()=>{
 const c=ref42(2,5),d={...c,o2:265};
 const run=(cfg,z,l=.5)=>pad.stopTiming(cfg,z,12,l);
 assert.deepEqual(run(c,false),run(d,false));assert.ok(run(d,true).ms<run(c,true).ms);
 const curve={...d,curve:1};
 assert.ok(run(curve,true).ms>run(d,true).ms);
 close(run(curve,true,1).ms,run(d,true,1).ms,1e-8);
});
test('fade at angular sample time agrees with the existing displayed contact',()=>{
 const b={halfX:.29,halfY:.86,plate:false,thick:1,size:1};
 for(const optic of [0,1,3,4,6])for(const dist of [1,3,3.25,5,32,33,40,60,120,240,252])for(const zoom of [0,.01,.05,.1,.18,.34,.7,.88,1]){
  const c={...defaults,optic,zoneNear:30,standardOptic:1};
  const env=envelope(c,b,dist,zoom);
  close(zoneFade(c,dist,zoom),env.fade,1e-12);
  assert.ok(env.fade>=0&&env.fade<=1&&env.sx>0&&env.sy>0);
 }
});
test('range fade moves with ADS and honours disabled hip, disabled scoped and level eight rules',()=>{
 const c=ref42(0,0);
 assert.equal(zoneFade(c,40,0),0);
 assert.ok(zoneFade(c,40,.038)>0&&zoneFade(c,40,.038)<1);
 close(zoneFade(c,40,.06),1);
 close(zoneFade({...c,assistHip:0},7,.36),.36);
 close(zoneFade({...c,assistAds:0},7,.36),.64);
 close(zoneFade({...c,standardOptic:1,s0:8},7,.36),.64);
 close(zoneFade({...c,look:8},7,.36),.36);
 close(zoneFade({...c,alc:1,look:8},7,.36),1);
});
test('ADS toggles at forty metres integrate the reachable part of the frame',()=>{
 for(const [optic,weapon]of [[1,1],[2,5],[3,5],[5,20]])for(const side of [-1,1]){
  const c={...ref42(optic,weapon),distance:ranges.indexOf(40),duration:3,drill:2,life:5};
  const run=hz=>{
   const g=new Drill(c,347272);
   for(const [t,r,l,z,y]of [[.074,.068,0,1,.025],[.088,-.15,.84,0,-.032],[.087,.048,-.4,1,.01]]){
    durationPlay(g,t,make(g.c,{source:'XInput',rx:r*side,ry:y,lx:l*side,buttons:z?B.lt:0}),hz);
    assert.equal(g.contact?.sampleFade,undefined);assert.equal(g.contact?.sampleZoom,undefined);
    const ct=g.contact;assert.ok(ct&&Number.isFinite(ct.env.fade));
    close(ct.env.fade,zoneFade(g.c,ct.d,g.zoom),1e-12);
   }
   return g;
  };
  const high=run(8000);
  for(const hz of [30,50,59.94,144,240,360]){
   const g=run(hz);
   assert.ok(Math.hypot(g.yaw-high.yaw,g.pitch-high.pitch)*deg<.006);
  }
 }
});
test('high-power scopes lose their transition contribution at full aim without retaining a target',()=>{
 const c={...ref42(5,20),drill:2,distance:5,duration:3,life:5},g=new Drill(c);
 durationPlay(g,.83,make(g.c,{source:'XInput',buttons:B.lt}),60);
 assert.equal(g.zoom,1);assert.equal(g.contact.env.fade,0);
 const u=make(g.c,{source:'XInput',buttons:B.lt,rx:.065});
 durationPlay(g,.08,u,30);
 assert.equal(g.guided,false);assert.equal(g.followGain,0);
 const yaw=g.yaw;
 durationPlay(g,.14,make(g.c,{source:'XInput',lx:1}),60);
 close(g.yaw,yaw,1e-9);
});
test('no target compensation during glass transitions when it is switched off',()=>{
 const c={...ref42(1,1),drill:2,distance:5,targetComp:0,life:5,duration:3};
 for(const hz of [30,120,360]){
  const plain=new Drill(c),withTarget=new Drill(c);
  plain.targets.length=0;
  for(const ads of [true,false,true,false]){
   const u=make(c,{source:'XInput',buttons:ads?B.lt:0,rx:.09,ry:.012,lx:-.43});
   for(const g of [plain,withTarget])durationPlay(g,.092,u,hz);
   close(plain.yaw,withTarget.yaw,1e-9);close(plain.pitch,withTarget.pitch,1e-9);
   assert.equal(withTarget.guided,false);
  }
 }
});

// Directional gain and the fixed-speed manual comparison use the same units.
import * as benchMath from './simulation.js';
import * as zoneMath from './contact.js';
function crossGame(mode=1,ads=true,d=12,speed=5.36,extra={}){
 const c=benchMath.benchProfile(sanitize({...defaults,...extra}),mode);
 const g=new Drill(c,874);g.startBench(d,speed,ads);return g;
}
function movingSample(g,u,lateral,lift,side=1.35,up=.21,base={x:67,y:31},fields={}){
 const ct=g.getContact();
 Object.assign(ct,{side,signedY:up,omega:lateral/ct.d,vomega:lift/ct.d,relativeSpeed:Math.hypot(lateral,lift),verticalSpeed:lift},fields);
 return assistStep(g,u,ct,1/240,base);
}
test('each axis ramps up from rest to its own limit at the selected speed',()=>{
 for(const cap of [0,1,10,30,45,80])for(const fullSpeed of [5,27,41,100]){
  const g=crossGame(0,false,12,0,{adhere:cap,fullSpeed}),u=hand(g,.62,.32);
  for(const [k,part] of [[0,.60],[.5,.8],[1,1],[1.5,1]])for(const sign of [-1,1]){
   const v=k*sign*fullSpeed/10,r=movingSample(g,u,v,0);
   close(r.x*deg/67,cap*.01*part,1e-10);close(r.y*deg/31,cap*.006,1e-10);
   close(g.zones.gainX,r.x*deg/67);close(g.zones.gainY,r.y*deg/31);
   assert.equal(g.followFull,!!cap&&k>=1);
   const t=movingSample(g,u,0,v);
   close(t.x*deg/67,cap*.006);close(t.y*deg/31,cap*.01*part);
  }
 }
});
test('the gain multiplies only the deliberate inward components, before braking',()=>{
 const g=crossGame(0,false),u=hand(g,.31,.16);
 for(const x of [-60,0,60])for(const y of [-30,0,30])for(const side of [-.4,0,.4])for(const up of [-.22,0,.22]){
  const r=movingSample(g,u,0,0,side,up,{x,y});
  close(r.friction,.7);close(r.x*deg,x*side>0?x*.18*.7:0);close(r.y*deg,y*up>0?y*.18*.7:0);
  assert.equal(g.followFull,false);
 }
});
test('walking cannot inflate idle look drift, gate blend does not alter raw manual axes',()=>{
 const g=crossGame(0,false),u=hand(g,.1,0,1);
 for(const [r,w] of [[0,0],[.02,0],[.03,0],[.045,.5],[.06,1],[.9,1]]){
  const v={...u,st:{x:r,y:0,r,edge:false}},copy=JSON.stringify(v.st);
  const a=movingSample(g,v,9,0,1.5,0,{x:80*r,y:0});
  close(a.x*deg,80*r*.30*w);close(a.y,0);assert.equal(copy,JSON.stringify(v.st));
 }
 for(const option of [{hasPad:false},{pointer:{x:3,y:-2}}]){
  const a=movingSample(g,{...u,...option},5,5);close(a.x,0);close(a.y,0);close(a.friction,1);close(a.extraFactor,1);
 }
});
test('horizontal speed uses the same distance sample as its angular velocity',()=>{
 const g=crossGame(0,false),u=hand(g,.6,-.3);
 const p=movingSample(g,u,5.4,0,1.4,0,{x:90,y:0},{sampleDistance:3});
 close(g.zones.horizontal,1.35);close(p.x*deg,90*.24);close(p.y,0);
 const high=movingSample(g,u,0,0,1.4,.13,{x:90,y:40},{vomega:9});
 close(high.x*deg,90*.18);close(high.y*deg,40*.18);
});
test('matching lateral motion cancels, opposing motion adds, forward-only motion stays at rest share',()=>{
 const g=crossGame(0,false),b=g.targets[0],u=hand(g,.27),slope=1.35;
 for(const [bot,user,raw] of [[slope,slope,0],[slope,-slope,2.7],[0,0,0],[0,-slope,slope]]){
  b.vx=bot;g.vx=user;g.vz=5.36;
  const ct=g.getContact();ct.side=1.4;ct.signedY=0;
  const p=assistStep(g,u,ct,.002,{x:25,y:0});
  close(g.zones.horizontal,raw);close(p.x*deg,25*.3*zoneMath.inwardShare(raw,27));
 }
});
test('ALC hip width is opt-in, goes back to baseline at ADS, and stays inside amber and blue',()=>{
 assert.equal(sanitize({}).alcWidth,100);
 assert.equal(sanitize({alcWidth:33}).alcWidth,75);assert.equal(sanitize({alcWidth:500}).alcWidth,260);
 for(const factor of [75,100,170,230,260])for(const zoom of [0,.15,.36,.63,.87,1]){
  const c={...defaults,alc:1,alcWidth:factor},w=zoneMath.brakeWidth(c,zoom);
  close(w,zoom+(1-zoom)*factor*.01);close(zoneMath.brakeWidth({...c,alc:0},zoom),1);
  close(zoneMath.brakeWidth({...c,zoneModel:0},zoom),1);
  for(let x=0;x<3.65;x+=.047)for(let y=0;y<2;y+=.073){
   const a=zoneWeights(x,y,180,-1,{},w),b=zoneWeights(-x,-y,-180,-1);
   assert.ok(a.brake<=a.gold+1e-10&&a.gold<=a.blue+1e-10);
   close(a.blue,b.blue);if(zoom===1||!x)close(a.brake,b.brake);
  }
 }
});
test('inactive ALC width and its default do not fork existing saved personal best groups',()=>{
 const a=sanitize({...defaults}),b=sanitize({...a,alcWidth:230});
 assert.equal(signature(a),signature(b));
 a.alc=b.alc=1;
 assert.notEqual(signature(a),signature(b));
 assert.equal(signature(a),signature({...a,alcWidth:undefined}));
 a.zoneModel=b.zoneModel=0;assert.equal(signature(a),signature(b));
});
test('both ALC orbit widths are exercised on the same 5.36 m/s path',()=>{
 for(const hz of [30,60,144,240,360])for(const sign of [-1,1]){
  const g=lesson(labStart+3,0,false,10,defaults);
  assert.equal(g.c.alcWidth,230);g.c.alcWidth=100;
  play(g,3.2,hand(g,-sign,0,sign),hz);
  const e=Math.abs(g.lesson.error);assert.ok(e>3.5&&e<9.2,[hz,sign,e].join('/'));
  assert.equal(g.zones.direction,0);
 }
});
test('fixed-speed preview predicts 4–2 vs 4–3 and follows manual cutoff adjustment',()=>{
 const {benchProfile:p,benchReadout:r}=benchMath;
 for(const [mode,gate] of [[1,20],[2,30]]){
  const a=p(defaults,mode),v=r(a,true,12,5.36);
  close(v.gate,gate);close(v.edge,5.36*deg/gate);close(v.angular,5.36*deg/12);close(v.share,.30);
  assert.equal(v.half,mode===1);
  assert.equal(r(a,false,12,5.36).half,false);close(r(a,false,12,5.36).gate,55);
  for(const d of benchMath.benchDistances)for(const s of benchMath.benchSpeeds){
   const t=r({...a,cutoffScale:130},true,d,s);
   close(t.gate,gate*1.30);assert.equal(t.half,s*deg/d>=gate*1.30);
   assert.equal(t.half,!!zoneWeights(0,0,s*deg/d,t.gate).direction);
   if(!s)close(t.share,.18);
  }
 }
});
test('preview reports disabled conditions separately from whole-brake and legacy runs',()=>{
 const r=(c,ads=true,d=12)=>benchMath.benchReadout({...defaults,...c},ads,d,5.36);
 for(const t of [r({targetComp:0}),r({assistAds:0}),r({zoom:8}),r({optic:13}),r({},false,40),r({zoneNear:40},false,3)]){
  assert.ok(!t.enabled&&t.reason&&!t.half);close(t.share,0);
 }
 for(const t of [r({zoneModel:0}),r({alc:1}),r({benchWhole:true})]){
  assert.ok(t.enabled&&!t.reason&&!t.half);close(t.edge,0);
 }
});
test('same-rate whole-brake run changes only the directional cut, without changing settings or optical scalars',()=>{
 const original=ref42(2),frozen=JSON.stringify(original);
 for(const mode of [0,1,2,3,4]){
  const copy=benchMath.benchProfile(original,mode);
  assert.equal(copy.record,0);assert.equal(copy.optic,original.optic);assert.equal(JSON.stringify(original),frozen);
  if(mode===3){
   assert.equal(cutoff(copy,0),-1);assert.equal(cutoff(copy,1),-1);
   const ref=benchMath.benchProfile(original,0);
   delete copy.benchWhole;assert.deepEqual(copy,ref);
  }
  if(mode===4)assert.equal(copy.targetComp,0);
 }
 assert.ok(!Object.hasOwn(sanitize(benchMath.benchProfile(original,3)),'benchWhole'));
});
test('line motion has no jump at the reversal, signed speed agrees with the derivative',()=>{
 for(const d of benchMath.benchDistances)for(const v of benchMath.benchSpeeds){
  const f=t=>benchMath.traverseAt(t,d,v);
  close(f(0).x,0);close(f(0).vx,v);
  if(!v){close(f(42).x,0);continue}
  const leg=Math.max(.35,Math.min(.88,d*.62/v));
  close(f(leg).vx,0);close(f(2*leg).x,0);close(f(2*leg).vx,-v);
  for(let i=1;i<=150;i++){
   const t=leg*i/37,r=f(t),epsilon=.000001;
   close(f(t+2*leg).x,-r.x);close(f(t+2*leg).vx,-r.vx);
   close((f(t+epsilon).x-f(t-epsilon).x)/(2*epsilon),r.vx,.0001);
  }
 }
});
test('crossing selector rejects invalid combinations before starting a trial',()=>{
 for(const [d,v] of [[0,1.35],[12,-3],[28,5.36],[12,NaN]]){
  const g=new Drill(benchMath.benchProfile(defaults,1));
  assert.throws(()=>g.startBench(d,v,true),RangeError);assert.ok(!g.bench);
 }
 const g=new Drill(defaults);
 assert.throws(()=>g.startBench(12,5.36,true),RangeError);
});
test('an unready, disconnected or mouse-controlled pass consumes no time and does not move the target',()=>{
 for(const ads of [false,true]){
  const g=crossGame(1,ads),u=hand(g,.2,0,.6,{lt:+ads,buttons:ads?B.lt:0});
  play(g,.4,{...u,hasPad:false});play(g,.5,{...u,pointer:{x:1,y:0}});
  close(g.bench.sampled,0);close(g.targets[0].x,0);
  play(g,.6,u);assert.ok(g.bench.sampled>.23);const t=g.bench.sampled,x=g.targets[0].x;
  play(g,.4,{...u,hasPad:false});play(g,.4,{...u,aim:!ads});
  close(g.bench.sampled,t);close(g.targets[0].x,x);
  play(g,.5,u);assert.ok(g.bench.sampled>t+.1);
  close(g.targets[0].x,benchMath.traverseAt(g.bench.sampled,12,5.36).x);
 }
});
test('crossing clock starts on a fully stable sight and ignores trigger spam, firing, movement and swap',()=>{
 const g=crossGame(),u=hand(g,.14,0,1,{lt:1,rt:1,buttons:B.lt|B.rt}),old=g.c.weapon;
 let at=0;
 for(;at<100&&g.zoom<1;at++)g.advance(1/360,u);
 assert.equal(g.zoom,1);const ready=at/360-g.weapon.zoom;close(g.bench.sampled,ready,1e-8);
 play(g,1,{...u,swap:true,tap:true,reload:true,melee:true,zoomTap:true,switchMode:true},360);
 close(g.bench.sampled,1+ready);close(g.bench.active,1+ready);
 assert.equal(g.stats.shots,0);assert.equal(g.c.weapon,old);assert.equal(g.stats.kills,0);
 close(g.mx,0);close(g.mz,0);close(g.meleeTime,0);
});
test('twelve valid seconds always end on the same target position, even with a partial last frame',()=>{
 for(const hz of [30,59.94,120,144,240,360]){
  const g=crossGame(4,false),u=hand(g,.17);
  play(g,12.15,u,hz);
  assert.ok(g.done);assert.equal(g.bench.sampled,benchMath.benchLength);close(g.bench.active,12);
  close(g.targets[0].x,benchMath.traverseAt(12,12,5.36).x,1e-8);
  assert.ok(!g.bench.brake&&!g.bench.inward&&!g.bench.half);
  const end=g.time;play(g,.15,u,hz);close(g.time,end);
 }
});
test('a stationary, centred target stays centred with no generated view rotation',()=>{
 for(const mode of [0,1,2,3,4]){
  const g=crossGame(mode,false,12,0),yaw=g.yaw,pitch=g.pitch;
  play(g,1,hand(g,0,0,-1));close(g.yaw,yaw);close(g.pitch,pitch);
  close(g.bench.active,0);close(g.bench.on,1);close(g.bench.inward,0);
 }
});

function rimPass(hz,near,side){
 const c={...defaults,distance:near?7:1,drill:0,duration:3,level:2,optic:1,weapon:1,life:5};
 pad.applyPreset(c,6);
 const path=near?
  [[.11,.91,.19,.12],[.158,-1,-.18,.08],[.134,1,-.33,-.09],[.195,-.78,.26,.07],[.172,.74,-.22,-.17],[.106,-.83,.35,.18],[.15,0,.075,-.12]]:
  [[.084,1,.08,.04],[.182,-.82,.19,-.03],[.093,1,-.51,.06],[.159,-.9,.48,-.08],[.243,1,-.3,0],[.12,-1,.185,0],[.18,0,.04,0]];
 const g=new Drill(c,near?3917701:1533847);
 let dip=0,brakes=0;
 for(const [secs,lx,rx,ry] of path){
  const u=hand(g,rx*side,ry,lx*side);
  for(let left=secs;left>1e-9;){
   const dt=Math.min(left,1/hz);left-=dt;g.advance(dt,u);
   dip=Math.max(dip,g.targets[0].duck);if(g.slow>0)brakes+=dt;
  }
 }
 const b=g.targets[0],z=g.mz-b.z,x=b.x-g.mx;
 return {dip,brakes,x:Math.atan2(x,z)-g.yaw,y:Math.atan2(b.mid-g.eye,Math.hypot(x,z))-g.pitch};
}
test('close crouching pass samples the changing height and the centre on one clock',()=>{
 const ref=rimPass(7200,true,1);
 assert.ok(ref.dip>.7&&ref.brakes>.02);
 for(const hz of [31,50,75,105,128,156,186,245,300]){
  const p=rimPass(hz,true,1);
  assert.ok(Math.hypot(p.x-ref.x,p.y-ref.y)*deg<.005,[hz,p.x,p.y].join('/'));
 }
});
test('five-metre stick reversals hold their exit angle at the steep inner brake edge',()=>{
 const ref=rimPass(4000,false,-1);
 for(const hz of [30,59.94,120,144,165,240,360]){
  const p=rimPass(hz,false,-1);
  assert.ok(Math.hypot(p.x-ref.x,p.y-ref.y)*deg<.007,[hz,p.x,p.y].join('/'));
 }
});

// Reversal analysis observes only a dry, local, fixed-speed lane.
import * as overlapMath from './contact.js';
function cueRun(delay=0,hz=120,d=12,v=5.36,seconds=12){
 const g=crossGame(1,false,d,v);
 const leg=g.bench.tape.leg,one=hand(g,.22),other=hand(g,-.22);
 play(g,seconds,i=>Math.floor(((i/hz-delay)/leg+1+1e-8)*.5)%2?other:one,hz);
 return {g,r:benchMath.turnReport(g.bench)};
}
test('stationary passes and ordinary lessons retain no reversal tape',()=>{
 const g=crossGame(1,false,5,0);
 play(g,2,hand(g,.2));
 assert.equal(g.bench.tape,null);assert.equal(benchMath.turnReport(g.bench),null);
 assert.ok(!new Drill(defaults,1903).bench);
});
test('tracking timing storage is fixed and no button, device or aim state is retained',()=>{
 const {g,r}=cueRun();
 assert.ok(g.done);assert.equal(r.tape.n,1440);
 assert.equal(r.tape.stick.byteLength+r.tape.flags.byteLength,4320);
 const copy=r.tape.flags.slice();
 play(g,.5,hand(g,-.9));
 assert.deepEqual(r.tape.flags,copy);assert.equal(r.marks.length,7);
 assert.deepEqual(Object.keys(r.tape).sort(),['edge','flags','gap','leg','n','sign','stick']);
});
test('report rejects fragments until both 300 ms sides of a cue are present',()=>{
 const g=crossGame(1,false),u=hand(g,.15);
 durationPlay(g,1.179,u);
 assert.equal(benchMath.turnReport(g.bench),null);
 durationPlay(g,.001,u);
 assert.equal(benchMath.turnReport(g.bench).marks.length,1);
});
test('maximum cadence counts 17 distinct cues, alternating with the target velocity',()=>{
 const {r}=cueRun(-.05,120,3,6.28);
 assert.equal(r.valid,17);assert.equal(r.early,17);
 for(const m of r.marks){
  assert.equal(m.dir,Math.sign(benchMath.traverseAt(m.at+.05,3,6.28).vx));
  assert.equal(m.delta,-50);assert.equal(m.end-m.start,72);
 }
 assert.equal(r.delta,-50);assert.equal(r.absolute,50);
});
test('signed response is bounded by the arrival cadence across common refresh rates',()=>{
 for(const rate of [30,60,144,240,360])for(const delta of [-.18,.077,.22]){
  const {r}=cueRun(delta,rate,12,5.36,3.5);
  assert.equal(r.valid,2);
  for(const mark of r.marks){
   assert.ok(mark.delta>=delta*1000-1&&mark.delta<=delta*1000+1000/rate+1);
  }
 }
});
test('an actual substep timestamp survives a high frequency packet within a tape bin',()=>{
 const g=crossGame(1,false);
 durationPlay(g,.9173,hand(g,.16),120);
 durationPlay(g,.31,hand(g,-.13),144);
 const m=benchMath.turnReport(g.bench).marks[0];
 assert.equal(m.delta,37);assert.equal(m.kind,'ready');
});
test('oscillation below 4% and a vertical push cannot establish a horizontal turn',()=>{
 for(const [x,y]of [[.028,0],[0,.78]]){
  const g=crossGame(1,false);
  play(g,1.4,i=>hand(g,i%2?x:-x,y));
  const r=benchMath.turnReport(g.bench);
  assert.equal(r.valid,0);assert.equal(r.absolute,null);assert.equal(r.delta,null);
  assert.equal(r.marks[0].kind,'unsteady');
 }
});
test('a horizontal stick reversal shorter than five sample centres is ignored',()=>{
 const g=crossGame(1,false);
 play(g,1.36,i=>hand(g,i>105&&i<110?-.18:.28));
 const m=benchMath.turnReport(g.bench).marks[0];
 assert.equal(m.kind,'miss');assert.equal(m.delta,null);
});
test('a false start followed by steady original motion does not replace the real turn',()=>{
 const g=crossGame(1,false);
 play(g,1.45,i=>hand(g,i>=114||i>=86&&i<94?-.22:.22));
 assert.equal(benchMath.turnReport(g.bench).marks[0].delta,70);
});
test('disconnected pad during recovery excludes just the interrupted turn including hit rate',()=>{
 const g=crossGame(1,false);
 play(g,.95,hand(g,.22));
 play(g,.5,make(g.c));
 play(g,1.75,hand(g,-.15));play(g,.47,hand(g,.21));
 const r=benchMath.turnReport(g.bench),m=r.marks[0];
 assert.equal(m.kind,'gap');
 for(const key of ['delta','stable','coverage','slow'])assert.equal(m[key],null);
 assert.equal(r.usable,1);assert.equal(r.valid,1);assert.equal(r.late,1);
 assert.equal(r.coverage,r.marks[1].coverage);
});
test('a stance change inside a cue is distinct from a valid trial with no hit',()=>{
 const g=crossGame(1,false);
 play(g,.71,hand(g,.2));play(g,.41,hand(g,-.16,0,0,{buttons:B.lt,lt:1}));play(g,1.2,hand(g,-.22));
 const r=benchMath.turnReport(g.bench);
 assert.equal(r.usable,0);assert.equal(r.coverage,null);assert.equal(r.marks[0].kind,'gap');
});
test('continuous reacquisition begins at the first of five consecutive on-body samples',()=>{
 const {g,r}=cueRun(.1,120,12,5.36,1.3);
 const m=r.marks[0],flags=r.tape.flags;
 for(let i=m.mid;i<m.end;i++)flags[i]&=~5;
 const read=()=>benchMath.turnReport(g.bench).marks[0];
 assert.equal(read().stable,null);assert.equal(read().coverage,0);
 for(let i=m.mid;i<m.mid+4;i++)flags[i]|=1;
 assert.equal(read().stable,null);
 for(let i=m.mid+8;i<m.mid+13;i++)flags[i]|=5;
 const a=read();
 assert.equal(a.stable,Math.round(((m.mid+8.5)/120-m.at)*1000));
 assert.equal(a.coverage,25);assert.equal(a.slow,14);
 flags[m.mid+4]|=1;assert.equal(read().stable,0);
 flags[m.end-1]|=2;assert.equal(read().stable,null);
});
test('analysis and tape collection cannot change aim, zone contact or lane motion',()=>{
 const one=crossGame(1,false),two=crossGame(1,false);two.bench.tape=null;
 for(let i=0;i<720;i++){
  const u=hand(one,.35*Math.sin(i/36),.05*Math.cos(i/23));
  one.advance(1/144,u);two.advance(1/144,u);
  if(i%11===0)benchMath.turnReport(one.bench);
  assert.equal(one.yaw,two.yaw);assert.equal(one.pitch,two.pitch);assert.equal(one.slow,two.slow);
  assert.equal(one.bench.on,two.bench.on);assert.equal(one.targets[0].x,two.targets[0].x);
 }
});
test('measurement depends on calibrated stick travel, not on nonlinear angular speed',()=>{
 const a=crossGame(0,false,12,5.36,{curve:0}),b=crossGame(0,false,12,5.36,{curve:4});
 for(const g of [a,b])play(g,1.5,i=>hand(g,i>=120?-.23:.22,.17));
 assert.deepEqual(a.bench.tape.stick,b.bench.tape.stick);
 assert.equal(benchMath.turnReport(a.bench).delta,benchMath.turnReport(b.bench).delta);
});
function layeredDummies(){
 const c=sanitize({...defaults,body:0,drill:3,life:5,distance:3,botStyle:3});
 const g=new Drill(c,4368),[front,rear,spare]=g.targets;
 spare.live=false;
 Object.assign(g,{mx:0,mz:0,eye:1.22,yaw:0,pitch:0,current:rear});
 for(const [b,z] of [[front,-6],[rear,-13]]){
  Object.assign(b,{x:0,y:0,z,live:true,duck:0,vx:0,vz:0,phase:0});
  place(b,0,0);
 }
 return {g,front,rear};
}
test('both legacy and three-zone displays select the nearest visible body even with rear retention',()=>{
 for(const mode of [0,1]){
  const {g,front,rear}=layeredDummies();g.c.zoneModel=mode;
  for(const b of [front,rear])assert.ok(ray(b,0,g.eye,0,0,0,-1));
  for(let n=0;n<2;n++){
   g.targets.reverse();g.current=rear;
   const c=g.getContact();
   assert.equal(c.b,front);assert.equal(c.on,true);
  }
 }
});
test('a front plate occludes a rear dummy and does not borrow any of its compensation',()=>{
 const {g,front,rear}=layeredDummies();
 front.plate=true;front.y=g.eye-.52;place(front,0,0);
 const c=g.getContact();
 assert.equal(c.b,front);assert.equal(c.on,true);
 overlapMath.assistStep(g,hand(g,.41),c,1/120);
 assert.equal(g.guided,false);assert.equal(g.followGain,0);assert.equal(g.slow,0);
 front.live=false;assert.equal(g.getContact().b,rear);
});
test('a missed plate does not suppress an eligible off-body guide',()=>{
 const {g,front,rear}=layeredDummies();
 front.plate=true;front.y=g.eye-.52;front.x=.32;place(front,0,0);
 rear.x=.51;place(rear,0,0);
 g.current=front;
 const c=g.getContact();
 assert.ok(!ray(front,0,g.eye,0,0,0,-1)&&!ray(rear,0,g.eye,0,0,0,-1));
 assert.equal(c.b,rear);assert.equal(c.on,false);
 overlapMath.assistStep(g,hand(g,.3),c,1/120);
 assert.ok(g.guided);
});
test('switching tracks the requested cue but an intervening figure removes its visible hit',()=>{
 const {g,front,rear}=layeredDummies();
 g.lesson={switching:true,focus:rear.i};
 for(let n=0;n<2;n++){
  g.targets.reverse();assert.equal(g.getContact().b,front);
  assert.equal(g.lesson.focusContact.b,rear);assert.equal(g.lesson.focusContact.on,false);
 }
 front.live=false;
 assert.equal(g.getContact(),g.lesson.focusContact);assert.equal(g.lesson.focusContact.on,true);
 rear.live=false;assert.equal(g.getContact(),null);assert.equal(g.lesson.focusContact,null);
});
test('hidden figures do not count as on-target or grant correction',()=>{
 const {g,rear}=layeredDummies();
 g.lesson={hidden:true,switching:true,focus:rear.i};
 const c=g.getContact();
 assert.equal(c.env.fade,0);assert.equal(c.on,false);assert.equal(g.lesson.focusContact.on,false);
 overlapMath.assistStep(g,hand(g,.4),c,1/144);
 assert.equal(g.guided,false);
});
test('overlapping bodies contribute no more correction than the first visible one alone',()=>{
 const {g,front,rear}=layeredDummies();
 front.x=.088;front.vx=2.45;rear.vx=-5;place(front,0,0);place(rear,0,0);
 const u=hand(g,.26,.012);
 function rate(){
  const c=g.getContact();assert.equal(c.b,front);assert.equal(c.on,true);
  return overlapMath.assistStep(g,u,c,1/165);
 }
 const both=rate();rear.live=false;assert.deepEqual(rate(),both);
});
test('nearest visible contact matches a full ray query through alternating body and limb crossings',()=>{
 const {g,front,rear}=layeredDummies();
 let compared=0,overlaps=0;
 for(const d of [3,10,18])for(const crouch of [0,.45,.95])for(let i=-24;i<=24;i++){
  front.z=-d;rear.z=-d*1.7;front.x=i*.023;rear.x=-front.x*.67;
  front.duck=crouch;front.phase=i*.15;front.vx=4.2;rear.vx=-4.2;
  place(front,0,0);place(rear,0,0);g.pitch=Math.atan2(rear.mid-g.eye,-rear.z);
  const hits=g.targets.filter(b=>b.live).map(b=>[b,ray(b,0,g.eye,0,0,Math.sin(g.pitch),-Math.cos(g.pitch))])
   .filter(p=>p[1]).sort((a,b)=>a[1].t-b[1].t);
  const c=g.getContact();
  assert.equal(c.on,!!hits.length);
  if(hits.length){compared++;assert.equal(c.b,hits[0][0])}
  if(hits.length>1)overlaps++;
 }
 assert.ok(compared>130&&overlaps>30);
});
test('an interrupted lane preserves earlier marks and excludes an unfinished recovery',()=>{
 const {g,r}=cueRun(.088,144,12,5.36,2.73);
 const end=benchMath.turnReport(g.bench,true);
 assert.equal(r.marks.length,1);assert.equal(end.marks.length,2);
 assert.equal(end.valid,1);assert.equal(end.usable,1);
 assert.deepEqual(end.marks[0],r.marks[0]);assert.equal(end.marks[1].kind,'gap');
 assert.equal(end.marks[1].coverage,null);assert.equal(end.marks[1].stable,null);
 assert.equal(end.delta,r.delta);assert.equal(end.coverage,r.coverage);
});
test('ending before a direction change never invents an interrupted event',()=>{
 const {g}=cueRun(0,120,12,5.36,.79);
 assert.equal(benchMath.turnReport(g.bench,true),null);
});
test('measured early and late turns cannot cancel in the median absolute timing error',()=>{
 const g=crossGame(1,false),a=hand(g,.18),b=hand(g,-.19);
 durationPlay(g,.79,a);durationPlay(g,1.94,b);durationPlay(g,.36,a);
 const r=benchMath.turnReport(g.bench);
 assert.equal(r.early,1);assert.equal(r.late,1);assert.equal(r.delta,0);assert.equal(r.absolute,90);
});

// The callback may refer to the previous image by the time the decoder is sampled.
import {takeFrame} from './calibration.js';
function frameProbe(stamp,mediaTime=1,fail=''){
 const src={},events=[];
 class MockFrame{
  constructor(v){events.push(v===src?'open':'invalid');this.timestamp=stamp;if(fail==='open')throw Error('source')}
  close(){events.push('close')}
 }
 const paint=image=>{
  const kind=image===src?'video':'frame';
  events.push(kind);
  if(fail===kind||fail==='both')throw Error('paint');
 };
 return {events,sample:()=>takeFrame(src,{mediaTime},paint,MockFrame)};
}
test('clip timing uses the decoded frame even when the callback arrives one picture late',()=>{
 const p=frameProbe(1016667);
 assert.deepEqual(p.sample(),{time:1.016667,fixed:true});
 assert.deepEqual(p.events,['open','frame','close']);
});
test('clip timing accepts the first zero stamp and fractional frame intervals',()=>{
 const p=frameProbe(0,.016667);
 assert.deepEqual(p.sample(),{time:0,fixed:true});
 assert.deepEqual(p.events,['open','frame','close']);
});
test('clip timing drops native frames immediately, including unsupported canvas sources',()=>{
 const p=frameProbe(1000000,1,'frame');
 assert.deepEqual(p.sample(),{time:1,fixed:false});
 assert.deepEqual(p.events,['open','frame','close','video']);
});
test('clip timing releases a frame even when both picture readers fail',()=>{
 const p=frameProbe(1000000,1,'both');
 assert.throws(p.sample,/paint/);
 assert.deepEqual(p.events,['open','frame','close','video']);
});
test('clip timing uses a video element when construction is unsupported',()=>{
 const p=frameProbe(1000000,1,'open');
 assert.deepEqual(p.sample(),{time:1,fixed:false});
 assert.deepEqual(p.events,['open','video']);
});
test('clip timing keeps the callback time on legacy readers without a constructor',()=>{
 const v={},seen=[];
 assert.deepEqual(takeFrame(v,{mediaTime:1.04},image=>seen.push(image),null),{time:1.04,fixed:false});
 assert.deepEqual(seen,[v]);
});
test('clip timing refuses invalid decoded stamps and releases the unused frame',()=>{
 for(const stamp of [NaN,undefined,null,Infinity,-1]){
  const p=frameProbe(stamp,.02);
  assert.deepEqual(p.sample(),{time:.02,fixed:false});
  assert.deepEqual(p.events,['open','close','video']);
 }
});
test('clip timing rejects a stale picture on either side of a seek',()=>{
 for(const stamp of [899000,1101000]){
  const p=frameProbe(stamp);
  assert.deepEqual(p.sample(),{time:1,fixed:false});
  assert.deepEqual(p.events,['open','close','video']);
 }
});

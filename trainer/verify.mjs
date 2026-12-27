// Offline, deterministic tests. No device, game, network or external dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as pad from './controls.js';
import {Drill,weapons,drills} from './simulation.js';
import {timing,sections,display,mapping} from './settings.js';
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
 for(const k in defaults)if(!k.includes('Offset'))assert.ok(names.has(k),k);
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
  for(let j=0;j<8;j++){
   c.optic=j;
   assert.ok(pad.viewFov(c,0)>pad.viewFov(c,1));
   const t=turnRate(c,shape(1,0,0,.01),1,800);
   assert.ok(Number.isFinite(t.x)&&t.x>0);
   close(t.x,(c.ayaw+c.aextra)*pad.scopeFactor(c)*c.ascale/100);
  }
 }
 pad.applyPreset(c,0);
 const st=shape(1,0,0,.01);
 close(turnRate(c,st,0,0).x,240);close(turnRate(c,st,0,165).x,350);close(turnRate(c,st,0,340).x,460);
 c.delay=200;c.ramp=100;
 close(turnRate(c,st,0,199).x,240);close(turnRate(c,st,0,250).x,350);close(turnRate(c,st,0,301).x,460);
 c.invert=1;assert.ok(turnRate(c,shape(0,1,0,.01),1,0).y<0);
 c.optic=0;
 assert.equal(timing(c,false,3,2348).scale,100);
 assert.equal(timing(c,true,3,9818).scale,100);
 assert.equal(timing(c,true,10,150).capped,true);
 c.useOptic=1;c.o3=234;c.optic=3;c.ascale=102;
 const opt=timing(c,true,1,Math.round(360000/(c.ayaw*2.34/4*1.02)));
 assert.equal(opt.key,'o3');assert.equal(opt.scale,234);
});
test('profile allowlist, scalars, two distinct internal layouts',()=>{
 assert.equal(fromProfile({},defaults),null);
 const a=fromProfile({gamepad_aim_speed:3,gamepad_look_curve:4,gamepad_aim_speed_ads_0:2,gamepad_use_per_scope_sensitivity_scalars:1,gamepad_ads_advanced_sensitivity_scalar_0:2.1,gamepad_ads_advanced_sensitivity_scalar_3:2.3,gamepad_ads_advanced_sensitivity_scalar_7:2.8,cl_fovScale:1.7,username:'never'},defaults);
 assert.deepEqual([a.look,a.curve,a.zoom,a.useOptic,a.o0,a.o3,a.o7,a.fov],[4,0,3,1,210,230,280,119]);
 assert.equal('username' in a,false);
 const b=fromProfile({gamepad_aim_speed:2,gamepad_look_curve:0,gamepad_custom_enabled:1,gamepad_custom_hip_yaw:.75,gamepad_custom_ads_pitch:.4,gamepad_custom_deadzone_in:.05,gamepad_custom_curve:.5,gamepad_custom_assist_on:0},defaults);
 assert.deepEqual([b.yaw,b.apitch,b.dead,b.expo,b.assist,b.adhere],[375,200,5,15,0,0]);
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
 for(const f of hz){
  const c={...defaults,drill:2,kick:0,assist:0,adhere:0,spread:0};
  const g=new Drill(c),u=make(c,{rx:1,source:'XInput',buttons:B.rt});
  play(g,1,u,f);
  const intended=240+220*(1-.33/2);
  const d=Math.abs(g.yaw*deg+360-intended);
  errors.push(d);assert.ok(d<1e-6,'full turn '+d);
  assert.equal(g.stats.shots,17);
  g.zoom=1;g.yaw=0;u.aim=true;u.shoot=false;
  play(g,1,u,f);
  close(g.yaw*deg,110,.001);
 }
 console.log('maximum deviation vs analytic ramp in degrees',Math.max(...errors).toFixed(4));
});
test('scope turn-rate sweep, FOV and vertical pitch limits',()=>{
 for(let i=0;i<5;i++)for(let j=0;j<8;j++){
  const c={...defaults,assist:0,adhere:0,drill:2,optic:j};
  pad.applyPreset(c,i);
  const g=new Drill(c),u=make(c,{rx:1,source:'XInput',buttons:B.lt});
  g.zoom=1;play(g,.5,u);
  close(g.yaw*deg,.5*c.ayaw*pad.scopeFactor(c),.01);
  play(g,1,make(c,{ry:1,source:'XInput'}));assert.ok(g.pitch<=1.49);
 }
});
test('all four weapons hit, reload and swap, projectile time and recoil reset',()=>{
 for(let i=0;i<weapons.length;i++){
  const c={...defaults,drill:2,weapon:i,kick:0,spread:0};
  const g=new Drill(c),u=make(c,{edge:B.rt});
  g.advance(.001,u);assert.equal(g.stats.shots,1);assert.equal(g.stats.hits,0);
  play(g,.2);assert.equal(g.stats.hits,1);
  g.startReload();assert.ok(g.reload>0);play(g,2.55);
  assert.equal(g.ammo,g.weapon.capacity);
  g.rounds[g.gun]=1;g.nextShot=0;g.advance(.01,u);
  assert.equal(g.ammo,0);assert.ok(g.reload>0);
  play(g,2.55);assert.equal(g.ammo,g.weapon.capacity);
  g.swap();assert.equal(g.gun,(i+1)%4);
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
test('only moving physical controller simulation gets virtual target rotation',()=>{
 const g=new Drill(defaults),p=make(defaults,{source:'XInput',lx:.9});
 g.targets[0].vx=3;
 g.look(p,.008);assert.ok(g.guided);assert.ok(Math.abs(g.yaw)>0);
 g.look(make(defaults,{source:'XInput'}),.008);assert.ok(!g.guided);
 g.look({...p,pointer:{x:3,y:0}},.008);assert.ok(!g.guided);
 g.look({...p,hasPad:false},.008);assert.ok(!g.guided);
 const off=new Drill({...defaults,adhere:0,assist:0});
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
 play(g,180,make(c,{source:'XInput',buttons:B.rt|B.lt}),30);
 assert.ok(!g.done&&g.time>179&&g.history.length<=60&&g.latencies.length<=512&&g.impacts.length<=48);
 assert.ok(g.stats.kills>20&&g.stats.damage>10000&&g.result().chart.length<=46);
});
test('deterministic exercise repeat using same seed and input stream',()=>{
 for(let k=0;k<6;k++){
  const c={...defaults,drill:k},u=make(c,{source:'XInput',buttons:B.rt,rx:.003});
  const a=play(new Drill(c,875428),5,u),b=play(new Drill(c,875428),5,u);
  assert.deepEqual(a.stats,b.stats);assert.deepEqual(a.targets,b.targets);
 }
});

import {clamp,mag,optics,layoutFor,labelKey} from './controls.js';
import {drills} from './simulation.js';

export const clock=s=>Math.floor(s/60).toString().padStart(2,'0')+' : '+Math.floor(s%60).toString().padStart(2,'0');
const white='#fff7e7',teal='#8bf5db',hot='#ff7845',coal='rgba(8,20,28,.83)';

export class Sound {
 constructor(){this.volume=0;this.ac=null}
 open(){
  if(!this.volume)return;
  try{
   if(!this.ac){
    const a=this.ac=new AudioContext({latencyHint:'interactive'});
    this.noise=a.createBuffer(1,Math.floor(a.sampleRate*.27),a.sampleRate);
    const samples=this.noise.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1);
    this.gain=a.createGain();this.gain.gain.value=.235;this.gain.connect(a.destination);
   }
   if(this.ac.state==='suspended')this.ac.resume().catch(()=>{});
  }catch{}
 }
 pop(f,d,vol,filter=0,lag=0){
  const a=this.ac;if(!a||!this.volume||a.state!=='running')return;
  const s=filter?a.createBufferSource():a.createOscillator(),g=a.createGain(),t=a.currentTime+lag;
  if(filter){
   s.buffer=this.noise;
   const eq=a.createBiquadFilter();eq.frequency.value=filter;eq.type='lowpass';eq.Q.value=.3;
   s.connect(eq);eq.connect(g);
  }else{
   s.type='sine';s.frequency.setValueAtTime(f,t);s.frequency.exponentialRampToValueAtTime(Math.max(46,f*.52),t+d);
   s.connect(g);
  }
  g.connect(this.gain);g.gain.setValueAtTime(.0001,t);
  g.gain.exponentialRampToValueAtTime(Math.max(.001,vol*this.volume/100),t+.002);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  s.start(t);s.stop(t+d+.002);
 }
 play(e){
  if(!this.volume)return;
  if(!this.ac)this.open();
  switch(e.kind){
   case 'fire':
    this.pop(80+e.gain*83,.19,1.4);this.pop(0,.22,1.75,1700+3600*e.gain);this.pop(0,.074,.8,8100);break;
   case 'hit':this.pop(e.head?2450:1460,.065,.53);this.pop(0,.042,.45,4490);break;
   case 'down':this.pop(590,.17,.78);this.pop(175,.26,1.2,0,.035);break;
   case 'jump':case 'land':this.pop(0,.16,.75,615);break;
   case 'swap':case 'ready':case 'load':
    this.pop(0,.058,.73,5500);this.pop(0,.12,.81,1790,.061);break;
   case 'tick':this.pop(720,.095,.6);break;
   case 'go':this.pop(1420,.18,.8);break;
   case 'end':this.pop(240,.32,.95);this.pop(920,.1,.55,0,.064);break;
   default:this.pop(0,.073,.32,4360);
  }
 }
}
export class Hud {
 constructor(el){
  this.el=el;this.ctx=el.getContext('2d');
  this.resize();this.reset();
 }
 resize(){
  this.w=innerWidth;this.h=innerHeight;
  const r=Math.min(devicePixelRatio,2);
  this.el.width=this.w*r;this.el.height=this.h*r;
  this.ctx.setTransform(r,0,0,r,0,0);
  this.u=clamp(Math.min(this.w/1360,this.h/755),.74,1.89);
 }
 reset(){this.digits=[];this.last=null;this.hitAt=-10;this.downAt=-20;this.clear()}
 clear(){this.ctx.clearRect(0,0,this.w,this.h)}
 accept(e,game){
  if(e.kind==='hit'){
   this.hitAt=game.time;
   if(!this.last||e.id!==this.last.id||game.time-this.last.t>.32){
    this.last={...e,t:game.time};
    this.digits.push(this.last);
   }else{
    Object.assign(this.last,{x:e.x,y:e.y,z:e.z,t:game.time,head:e.head||this.last.head,amount:e.amount+this.last.amount});
   }
  }
  if(e.kind==='down')this.downAt=game.time;
 }
 draw(g,arena,count,fps){
  const c=this.ctx,w=this.w,h=this.h,u=this.u,x=w/2,y=h/2;
  this.clear();
  const text=(s,x,y,n,color=white,align='left',weight=650)=>{
   c.textBaseline='middle';c.textAlign=align;c.fillStyle=color;
   c.font=weight+' '+(n*u)+'px Bahnschrift, "Microsoft YaHei UI",sans-serif';c.fillText(s,x,y);
  };
  const line=(x1,y1,x2,y2,color,l=2)=>{
   c.strokeStyle=color;c.lineWidth=l*u;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  };
  const rect=(x,y,w,h,color=coal,r=6)=>{
   c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r*u);c.fill();
  };
  const circle=(x,y,r,color,weight=1)=>{
   c.strokeStyle=color;c.lineWidth=u*weight;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
  };
  const s=g.stats,dotColor=[teal,'#ff6544','#fcff7e'][g.c.accent],rt=g.c.reticle,layout=layoutFor(g.c);
  if(g.zoom>.9&&g.optic>0&&g.optic!==7){
   c.save();c.globalAlpha=clamp((g.zoom-.9)*10,0,1);
   const r=Math.min(x,y)*.87;
   c.beginPath();c.rect(0,0,w,h);c.arc(x,y,r,0,Math.PI*2,true);
   c.fillStyle='rgba(8,16,21,.79)';c.fill('evenodd');
   circle(x,y,r,'#14242b',6);circle(x,y,r-5*u,'#9bb6ba',1.4);
   for(let i=1;i<=4;i++)for(const sign of [-1,1]){
    line(x+sign*r*i*.17,y-4*u,x+sign*r*i*.17,y+4*u,'#15202f',1.15);
   }
   c.restore();
  }
  // Impact clouds are small, bounded and use the same camera as the targets.
  for(const b of g.targets){
   if(!b.live||b.plate)continue;
   const p=arena.project(b.x,b.headY+.42*b.size,b.z);
   if(!p||p.y<85*u||p.y>h-90*u)continue;
   const bar=clamp(90/Math.sqrt(Math.max(1,g.distance/6)),30,86)*u;
   const ox=p.x-bar*.5;
   if(b.max<10000){
    rect(ox-2*u,p.y-2*u,bar+4*u,8*u,coal,2);
    rect(ox,p.y,bar*clamp(b.hp/b.max,0,1),4*u,b.flash>0?white:hot,1);
    for(let i=1;i<Math.ceil(b.max/50);i++){
     const z=ox+i*50*bar/b.max;
     line(z,p.y,z,p.y+4*u,'#131f26a8',1.5);
    }
   }
  }
  this.digits=this.digits.filter(d=>g.time-d.t<.58);
  c.save();c.shadowColor='#091418';c.shadowBlur=4*u;
  if(g.c.shotDisplay)for(const d of this.digits){
   const t=g.time-d.t,p=arena.project(d.x,d.y,d.z);
   if(p){
    c.globalAlpha=clamp(1.5-2.59*t,0,1);
    text(d.amount,p.x+32*u,p.y-(52+t*62)*u,21+6*Math.max(0,1-t*13),d.head?'#ffe572':white);
   }
  }
  c.restore();
  // Bearing tick when the closest target has left the view.
  if(g.current?.live){
   const b=g.current,delta=Math.atan2(b.x-g.mx,g.mz-b.z)-g.yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta));
   const pitch=Math.atan2(b.center-g.eye,Math.max(.1,g.distance))-g.pitch;
   const p=arena.project(b.x,b.center,b.z);
   if(!p||p.x<10||p.x>w-10||p.y<10||p.y>h-10){
    c.save();c.translate(x,y);c.rotate(Math.atan2(-pitch,a));
    const d=147*u;
    c.fillStyle=hot;c.beginPath();c.moveTo(d+13*u,0);c.lineTo(d,-9*u);c.lineTo(d,9*u);c.closePath();c.fill();c.restore();
   }
  }
  const spread=(7+(g.bloom*9+g.speedNow*.56)*(1-g.zoom))*u;
  const dt=g.time-this.hitAt;
  if(rt===2)circle(x,y,spread+7*u,'#faf5decc',1.55);
  if((rt===0&&g.zoom<.86)||rt===3){
   for(let i=0;i<4;i++){
    const a=i*Math.PI*.5,s=Math.sin(a),k=Math.cos(a);
    line(x+spread*k,y+spread*s,x+(spread+7*u)*k,y+(spread+7*u)*s,'#13292dbb',3.74);
    line(x+spread*k,y+spread*s,x+(spread+7*u)*k,y+(spread+7*u)*s,white,1.72);
   }
  }
  if(rt!==3){circle(x,y,2.08*u,'#091019',1.6);rect(x-u*1.72,y-u*1.72,u*3.44,u*3.44,dotColor,1.72)}
  if(dt<.155){
   const d=(10+dt*32)*u;
   for(const a of [-1,1])for(const b of [-1,1]){
    line(x+d*a,y+d*b,x+(d+6*u)*a,y+(d+6*u)*b,this.downAt===this.hitAt?hot:this.last?.head?'#ffe26c':white,2.56);
   }
  }
  if(g.time-this.downAt<.7){
   rect(x-u*46,y+u*73,92*u,29*u,coal);
   text('击破  +1',x,y+u*88,14,hot,'center');
  }
  if(g.reload>0){
   const f=1-g.reload/g.weapon.load;
   rect(x-58*u,y+105*u,116*u,23*u);rect(x-55*u,y+125*u,110*u*f,3*u,teal,1);
   text('换弹  '+g.reload.toFixed(1)+'s',x,y+116*u,12,white,'center');
  }
  const pad=24*u;
  rect(x-173*u,pad,346*u,60*u);
  text('命中率',x-116*u,pad+16*u,12,'#b9cece','center');
  text(s.shots?Math.round(100*s.hits/s.shots)+'%':'—',x-116*u,pad+40*u,22,teal,'center');
  text(clock(g.duration?Math.ceil(g.left):g.left),x,pad+31*u,32,g.duration&&g.left<=10?hot:white,'center');
  text('伤害',x+116*u,pad+16*u,12,'#b9cece','center');text(s.damage,x+116*u,pad+40*u,22,white,'center');
  for(const i of [-1,1])line(x+i*68*u,pad+14*u,x+i*68*u,pad+46*u,'#45616b',1);
  if(g.duration>0)rect(x-166*u,pad+58*u,332*u*(g.left/g.duration),3*u,hot,2);
  rect(pad,pad,176*u,37*u);
  text(drills[g.kind][0],pad+14*u,pad+19*u,15);
  text(g.distance+' m',pad+161*u,pad+19*u,14,teal,'right');
  const t=h-pad;
  rect(w-pad-228*u,t-78*u,228*u,78*u);
  text(g.weapon.name,w-pad-209*u,t-52*u,15);
  text(optics[g.optic]+'    '+labelKey(layout.reload)+'  换弹',w-pad-209*u,t-25*u,13,'#acbcc4');
  text(g.ammo,w-pad-53*u,t-41*u,38,g.ammo<g.weapon.capacity*.27?hot:white,'right');
  text('/ '+g.weapon.capacity,w-pad-46*u,t-34*u,15,'#b4c8cc');
  const ax=w-pad-209*u;
  for(let i=0;i<g.weapon.capacity;i++){
   const each=190/g.weapon.capacity;
   rect(ax+i*each*u,t-9*u,(each-1.6)*u,3*u,i<g.ammo?teal:'#344653',1);
  }
  rect(pad,t-62*u,212*u,62*u);
  text('击破  '+s.kills+'       连中  '+g.streak,pad+15*u,t-42*u,15);
  text((g.sliding?'滑行':!g.grounded?'腾空':g.crouch>.52?'蹲伏':'移动')+'   '+g.speedNow.toFixed(1)+' m/s',pad+15*u,t-19*u,13,teal);
  rect(w-pad-187*u,pad,187*u,34*u);
  text('菜单 / Esc  暂停',w-pad-172*u,pad+18*u,13);
  text((fps||'—')+' FPS',w-pad-13*u,pad+18*u,13,teal,'right');
  if(g.kind===2){
   const X=pad+79*u,Y=t-164*u;
   rect(pad,Y-78*u,158*u,158*u);
   for(const r of [12,30,48])circle(X,Y, r*u,'#b9d0d54d');
   for(const m of g.impacts){
    const l=clamp(m.x*34,-71,71),j=clamp(-m.y*34,-61,61);
    c.globalAlpha=clamp(1-(g.time-m.t)*.095,.22,1);
    rect(X+(l-2)*u,Y+(j-2)*u,4.1*u,4.1*u,m.hit?teal:hot,3);
   }
   c.globalAlpha=1;text('最近弹着',X,Y+67*u,12,'#c7d7d8','center');
  }
  if(count>0){
   rect(0,0,w,h,'#0d1a265e',0);
   const n=Math.ceil(count);
   circle(x,y,59*u,'#eff8f1a4',2);
   c.beginPath();c.arc(x,y,59*u,-Math.PI*.5,2*Math.PI*(1+count-n)-Math.PI*.5);c.lineWidth=4*u;c.strokeStyle=hot;c.stroke();
   text(n,x,y+3*u,55,white,'center');
   rect(x-304*u,y+97*u,608*u,43*u);
   text([['aim','开镜'],['fire','开火'],['hop','跳跃'],['slide','滑铲'],['swap','换枪']].map(([k,s])=>labelKey(layout[k])+'  '+s).join('        '),x,y+119*u,15,white,'center');
  }
 }
}

import {shown} from './actions.js';
import {clamp,mag,optics,layoutFor,labelKey} from './controls.js';
import {drills,stopCount} from './simulation.js';
import {gainText,zones,brakeWidth,amberWidth} from './contact.js';
import {isLong,zoomSwap} from './sights.js';
import {sprayCone,trajectory} from './armory.js';
import {cycleTrace} from './dynamics.js';
import {deg,rad} from './controls.js';

export const clock=s=>Math.floor(s/60).toString().padStart(2,'0')+' : '+Math.floor(s%60).toString().padStart(2,'0');
function markerAt(ctx,x,y,r,color,width){
 ctx.strokeStyle=color;ctx.lineWidth=width;
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
}
const white='#fff7e7',teal='#8bf5db',hot='#ff7845',coal='rgba(8,20,28,.83)';

export {Sound} from './sound.js';
export class Hud {
 constructor(el){
  this.el=el;this.ctx=el.getContext('2d');
  this.resize();this.reset();
 }
 resize(v){
  this.w=v?.w||innerWidth;this.h=v?.h||innerHeight;
  Object.assign(this.el.style,{left:(v?.left||0)+'px',top:(v?.top||0)+'px',width:this.w+'px',height:this.h+'px'});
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
 draw(g,arena,count,fps,reticleOnly=false){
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
  const s=g.stats,rt=g.c.reticle,layout=layoutFor(g.c);
  const dotColor=g.c.accent===4?'#'+g.c.sightRGB.toString(16).padStart(6,'0'):[teal,'#ff6544','#fcff7e','#ff08dd'][g.c.accent];
  const op=g.optic,magnification=mag[op],long=isLong(op);
  const stretch=arena.box?.stretch||1,fy=y/Math.tan(arena.cam.fov*rad*.5),fx=x/(Math.tan(arena.cam.fov*rad*.5)*arena.cam.aspect);
  const ads=op===16?0:clamp((g.zoom-.62)/.33,0,1);
  if(ads>0){
   const vm=arena.viewModel,axis=vm.axis;
   // Render at the dimensions of the *unstretched* frame. Only the final
   // horizontal transform changes when playing 4:3 on a wider display.
   const H=h/900,ink='#07141ec7';
   c.save();c.translate(x,y);c.scale(stretch,1);
   c.globalAlpha=ads;
   const arc=(r,from,to,color,px)=>{
    c.beginPath();c.strokeStyle=color;c.lineWidth=px;c.arc(0,0,r,from,to);c.stroke();
   };
   if(long){
    const r=Math.min(h*.581,x/stretch*.978),size=r*(.62+.38*g.lens.engage(g.zoom));
    c.save();
    c.globalAlpha=clamp((g.zoom-.74)/.22,0,1);
    c.beginPath();c.rect(-x/stretch,-y,w/stretch,h);c.moveTo(size,0);c.arc(0,0,size,0,Math.PI*2);
    c.fillStyle='#080c12';c.fill('evenodd');
    for(const [m,col,d] of [[1.01,'#0d1015',.028],[1.027,'#353637',.006],[1.05,'#161a1c',.033],[1.075,'#34383c',.006],[1.099,'#111419',.036],[1.119,'#28292c',.005]]){
     arc(size*m,0,Math.PI*2,col,Math.max(1,size*d));
    }
    for(let i=0;i<36;i++){
     const a=i*Math.PI/18;
     arc(size*1.057,a-.018,a+.018,i%3?'#232a2e':'#666665',size*.02);
     if(i%3===0)arc(size*1.119,a-.065,a+.065,'#424343',size*.007);
    }
    arc(size*1.006,2.72,3.68,'#667072',size*.004);
    arc(size*1.01,-.72,.48,'#4a433b',size*.005);
    c.restore();
    // Marks are laid out in original-frame units, before horizontal stretch.
    // Keep the graduated upper scale separate from the lower drop marks.
    const ruler=(str,a,b,size,color=white,align='center')=>text(str,a,b,size*H/u,color,align,620);
    if(rt===0){
     c.save();c.globalAlpha=ads*.72;
     const unit=Math.max(.66,1.13*H),step=h*.0362,first=h*.0249;
     const marker=(px,py)=>markerAt(c,px,py,h*.00455,dotColor,unit);
     for(const sign of [-1,1]){
      const end=sign*r*.58;
      line(sign*5*H,0,end,0,dotColor,unit/u);
      line(0,sign*5*H,0,sign*r*.36,dotColor,unit/u);
      for(let i=0;i<6;i++){
       const at=first+step*i;
       marker(sign*at,0);if(sign<0&&i<4)marker(0,-at);
      }
      for(const a of [0,Math.PI*.5]){
       const px=sign*r*.589*Math.cos(a),py=sign*r*.385*Math.sin(a);
       c.beginPath();c.arc(px,py,Math.max(.85,2*H),0,Math.PI*2);c.fillStyle=dotColor;c.fill();
      }
     }
     c.restore();
     c.save();c.shadowColor='#080b17';c.shadowBlur=Math.max(1,H*2);
     for(let i=0;i<4;i++){
      const at=h*(.0066+.0068*i);
      markerAt(c,0,at,h*.0023,dotColor,Math.max(.6,1.05*H));
      ruler(String(i+2),-10*H,at,7,white,'right');
     }
     c.restore();
    }
    c.shadowColor='#08121f';c.shadowBlur=3;
    ruler(magnification+'×',-r*.47,r*.045,22);
    ruler(g.trial?'—':String(g.distance),r*.49,-12*H,17);
    ruler('米',r*.49,14*H,14);
    if(op===5||op===10||op===6||op===11||op===12||op===13){
     ruler('弹药  '+g.ammo,r*.30,r*.52,15,dotColor,'left');
     ruler('弹匣  '+g.weapon.capacity,r*.30,r*.57,15,dotColor,'left');
    }
   }else{
    const ring=op===9||op===3;
    if(ring){
     // The range and power labels move with the physical glass. They do
     // not follow the crosshair out of the aperture during recoil.
     const r=axis.z*h*.097;
     c.save();c.translate(axis.x*h,axis.y*h);
     circle(0,0,r*.988,'#b6dacc38',1.1);
     arc(r*.972,3.29,4.14,'#b5eef49c',Math.max(1,1.65*H));
     arc(r*.975,.36,1.18,'#bbdce264',1.5*H);
     c.shadowColor='#102027';c.shadowBlur=3;
     text(magnification+'×',r*.80,-r*.045,15.8*H/u,white,'center',550);
     c.restore();
    }
    if(vm.hasCounter){
     const p=vm.readout;
     c.save();c.translate(p.x*h,p.y*h);c.rotate(-vm.current[0].o.rotation.z);
     text(String(g.ammo).padStart(2,'0'),0,0,16.8,g.ammo>g.weapon.capacity*.26?'#7ce5fa':'#ff8e50','center',750);
     c.restore();
    }
    if(rt===0){
     const size=op===14?.018:op===8||op===15?.025:.0298;
     const r=size*h;
     if(op===14||op===8||op===15||ring){
      // Segmented illuminated ring. The center stays on the projection ray.
      for(const [col,t] of [[ink,2.85],[dotColor,1.36]]){
       if(!ring)arc(r,0,Math.PI*2,col,t*H);
       else for(const [a,b] of [[3.82,5.61],[2.69,3.54],[-.40,.46]])arc(r,a,b,col,t*H);
      }
     }
     if(op===2){
      const thin=Math.max(.7,1.15*H),dot=h*.00214;
      for(const side of [-1,1]){
       const x=side*h;
       line(.0198*x,0,.124*x,0,dotColor,thin/u);
       line(.075*x,0,.111*x,0,dotColor,3.13*H/u);
       for(let k=0;k<4;k++){
        const at=h*(.0198+.01346*k);
        markerAt(c,side*at,0,dot,dotColor,thin);
        if(side>0)markerAt(c,0,at,dot,dotColor,thin);
       }
      }
      line(0,.020*h,0,.074*h,dotColor,thin/u);
     }
     if(op===1)for(const side of [-1,1]){
      const edge=side*.083*h;
      line(side*9*H,0,edge,0,ink,2.5);
      line(side*9*H,0,edge,0,dotColor,1.03);
      line(edge*.72,0,edge,0,dotColor,1.65);
     }
     if(op===1||ring||op===8||op===15){
      const len=ring?.042*h:.039*h;
      line(0,8*H,0,len,ink,2.32);line(0,8*H,0,len,dotColor,1);
      for(let k=1;k<=2;k++){
       const v=k/2,j=(3.4+7*v)*H;
       line(-j,len*v,j,len*v,dotColor,1);
      }
     }
    }
   }
   c.restore();
  }
  if(!reticleOnly){
  const ct=g.contact;
  if(g.c.assistGuide&&g.c.targetComp&&ct?.b.live&&!ct.b.plate&&ct.env.fade>.002&&Math.abs(ct.ax)<1.42){
   const target=ct.b,e=ct.env;
   const yaw=Math.atan2(target.x-g.mx,g.mz-target.z)+Math.atan2(target.lean*.68,ct.d);
   const P=arena.project(g.mx+Math.sin(yaw)*ct.d,target.mid,g.mz-Math.cos(yaw)*ct.d);
   if(P){
    const rx=fx*e.sx/ct.d,ry=fy*e.sy/ct.d,cap=fy*e.cap/ct.d;
    if(g.c.zoneModel){
     const z=g.zones||{},dir=z.direction;
     const outline=(a,b,color,on,side=0)=>{
      c.beginPath();c.ellipse(P.x,P.y,rx*a,ry*b,0,side?(side>0?-.5:.5)*Math.PI:0,side?(side>0?.5:1.5)*Math.PI:2*Math.PI);
      c.closePath();c.fillStyle=color+(on?'20':'08');c.fill();
      c.lineWidth=on?1.9*u:1.24*u;c.strokeStyle=color;c.stroke();
     };
     c.save();c.globalAlpha=.42+.50*e.fade;
     outline(zones.blueX,zones.blueY,'#58beff',g.influence>.005);
     const width=brakeWidth(g.c,g.zoom);
     outline(amberWidth(width),zones.goldY,'#ffd158',g.followGain>0);
     outline(width,1,g.c.alc?'#ff615e':'#82ef94',g.slow>.001,dir);
     c.restore();
    }else{
    c.save();c.translate(P.x,P.y);c.scale(rx,ry);
    const j=cap/ry;
    c.beginPath();c.moveTo(1,-j);c.arc(0,-j,1,0,Math.PI,true);c.lineTo(-1,j);c.arc(0,j,1,Math.PI,0,true);c.closePath();
    c.restore();
    c.save();c.globalAlpha=.52+.35*e.fade;
    c.strokeStyle=g.guided?teal:'#fff6cc';c.lineWidth=1.33*u;
    if(!g.guided)c.setLineDash([4*u,4*u]);
    c.stroke();c.fillStyle=g.guided?'#6ceeed13':'#fffadc08';c.fill();c.restore();
    }
   }
  }
  // Impact clouds are small, bounded and use the same camera as the targets.
  const work=g.lesson,mark=work?.switching?g.targets[work.focus]:null;
  for(const b of g.targets){
   if(!b.live||b.plate)continue;
   const p=arena.project(b.x,b.headY+.42*b.size,b.z);
   if(!p||p.y<85*u||p.y>h-90*u)continue;
   const bar=clamp(90/Math.sqrt(Math.max(1,g.distance/6)),30,86)*u;
   const ox=p.x-bar*.5;
   if(b===mark){
    const clr=work.plan[work.leg].hit?teal:'#ffe270';
    const xx=p.x,yy=p.y+8*u;
    for(const sign of [-1,1]){
     line(xx+sign*13*u,yy-9*u,xx,yy+2*u,'#15282c',7);
     line(xx+sign*13*u,yy-9*u,xx,yy+2*u,clr,3.6);
    }
   }
   if(g.c.hpLabel&&b.max<10000){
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
  if((mark||g.current)?.live&&!work?.hidden){
   const b=mark||g.current,delta=Math.atan2(b.x-g.mx,g.mz-b.z)-g.yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta));
   const pitch=Math.atan2(b.center-g.eye,Math.max(.1,Math.hypot(b.x-g.mx,g.mz-b.z)))-g.pitch;
   const p=arena.project(b.x,b.center,b.z);
   if(!p||p.x<10||p.x>w-10||p.y<10||p.y>h-10){
    c.save();c.translate(x,y);c.rotate(Math.atan2(-pitch,a));
    const d=147*u;
    c.fillStyle=hot;c.beginPath();c.moveTo(d+13*u,0);c.lineTo(d,-9*u);c.lineTo(d,9*u);c.closePath();c.fill();c.restore();
   }
  }
  }
  const spread=clamp(6*u+Math.tan(sprayCone(g.weapon,g)*rad)*fy,6*u,49*u);
  const dt=g.time-this.hitAt;
  if(rt===2)circle(x,y,spread+7*u,'#faf5decc',1.55);
  if((rt===0&&ads<1)||rt===3){
   c.save();if(!rt)c.globalAlpha=1-ads;
   for(let i=0;i<4;i++){
    const a=i*Math.PI*.5,s=Math.sin(a),k=Math.cos(a);
    line(x+spread*k,y+spread*s,x+(spread+7*u)*k,y+(spread+7*u)*s,'#13292dbb',3.74);
    line(x+spread*k,y+spread*s,x+(spread+7*u)*k,y+(spread+7*u)*s,white,1.72);
   }
   c.restore();
  }
  if(rt!==3){
   const r=Math.max(.92,rt===0?u*1.76*(1-ads)+h*(long?.00152:.00203)*ads:u*1.76);
   c.save();c.translate(x,y);c.scale(stretch,1);
   c.beginPath();c.arc(0,0,r,0,Math.PI*2);
   c.strokeStyle='#040d15c4';c.lineWidth=Math.max(1,u*1.18);c.stroke();
   c.fillStyle=dotColor;c.fill();c.restore();
  }
  if(reticleOnly)return;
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
  if(g.swapping>0&&g.swapView){
   const change=g.swapView,old=shown(g)!==g;
   const f=clamp(1-g.swapping/g.swapTotal,0,1);
   const step=change.mode?(g.weapon.handling.prime?'充能':'切换模式'):old?'收枪':'拔枪';
   rect(x-61*u,y+105*u,122*u,23*u);rect(x-57*u,y+125*u,114*u*f,3*u,teal,1);
   text(step+'  '+g.swapping.toFixed(2)+' s',x,y+116*u,12,white,'center');
  }else if(g.reload>0){
   const f=clamp(1-g.reload/g.loadTotal,0,1);
   rect(x-58*u,y+105*u,116*u,23*u);rect(x-55*u,y+125*u,110*u*f,3*u,teal,1);
   text((g.overheat?'换镜片  ':g.weapon.manual?'上箭  ':g.weapon.shell?'装填  ':'换弹  ')+g.reload.toFixed(1)+'s',x,y+116*u,12,white,'center');
  }
  const pad=24*u;
  if(g.trial?.series){
   const v=g.trial.series,phase=v.phase,hint=phase==='show',rest=phase==='rest';
   const prior=v.results.at(-1),lens=v.key??(g.zoom>.5?op:-1);
   const label=lens<0?'腰射':optics[lens];
   const last=hint&&prior,sign=v.dir<0?'← 左':'右 →';
   const inside=Math.abs(v.target-v.moved)<=v.tolerance;
   const accent=last?(last.ok?teal:'#ffbe83'):inside?teal:'#ffcb82';
   const number=Math.min(stopCount,v.results.length+(hint?0:1));
   const margin=Math.min(260*u,x-20*u),left=x-margin,bar=margin*2;
   rect(left,pad,bar,88*u,coal,9);
   text((v.single?'加练 '+v.single+'°':v.group.name)+'　'+number+' / '+stopCount,x-margin+17*u,pad+24*u,16,white);
   text(label,x+margin-17*u,pad+24*u,15,teal,'right');
   const prompt=rest?(v.blocked?'恢复'+label:'视角杆回中'):phase==='settle'?'保持回中':last?(last.ok?'到位':last.error>0?'过冲':'未到位'):sign+'　'+v.target+'°';
   text(prompt,x,pad+42*u,21,accent,'center');
   const width=(bar-34*u)/stopCount;
   for(let i=0;i<stopCount;i++){
    const done=v.results[i],ink=done?(done.ok?teal:hot):i===number-1?'#d8e5e9':'#41575f';
    rect(left+17*u+i*width,pad+68*u,width-4*u,4*u,ink,1);
   }
   if(!rest){
    const delta=(v.target-v.moved)*v.dir,insideView=Math.abs(delta)<86;
    const px=insideView?x+Math.tan(delta*rad)*Math.cos(g.pitch)*fx:-1;
    if(insideView&&px>25*u&&px<w-25*u){
     const tolerance=Math.max(2*u,Math.tan(v.tolerance*rad)*fx);
     rect(px-tolerance,y-60*u,tolerance*2,120*u,inside?'#47efbd52':'#ffb05b44',2);
     rect(px-24*u,y-93*u,48*u,24*u,'rgba(5,17,22,.94)',5);
     text(v.target+'°',px,y-81*u,14,accent,'center');
     for(let i=-1;i<=1;i+=2){
      line(px,y+13*i*u,px,y+60*i*u,coal,7);
      line(px-8*u,y+55*i*u,px+8*u,y+55*i*u,coal,6);
      line(px,y+13*i*u,px,y+60*i*u,accent,3);
      line(px-8*u,y+55*i*u,px+8*u,y+55*i*u,accent,2.5);
     }
    }else{
     const right=delta>0,dx=right?w-54*u:54*u;
     rect(dx-20*u,y-22*u,40*u,44*u,coal,7);
     text(right?'→':'←',dx,y,26,accent,'center');
    }
   }
   const n=h-111*u-pad;
   rect(left,n,bar,111*u,coal,9);
   const error=v.moved-v.target;
   const cue=last?'落点 '+(last.error>=0?'+':'')+last.error.toFixed(2)+'°　·　回中位移 '+last.drift.toFixed(2)+'°':
    rest?(v.key===null?'选好腰射或开镜，第一杆确定本组倍率':'本组 '+label+'　·　保持同一倍率'):
    '目标 '+v.target+'°　·　'+(error>0?'多':'还差')+' '+Math.abs(error).toFixed(2)+'°';
   text(cue,x,n+24*u,17,accent,'center');
   text('到位 '+v.correct+' 次　/　容差 ±'+v.tolerance.toFixed(2)+'°　/　推杆 '+(g.trial.r*100).toFixed(0)+'%',x,n+56*u,15,white,'center');
   text('单次水平推杆后松开　　查看键 / V 重开　　菜单 / Esc 返回',x,n+88*u,13,'#c0d3dc','center');
   return;
  }
  if(g.trial){
   const v=g.trial,ready=v.ready,tag=g.zoom>.5?optics[g.optic]:'腰射';
   const hint=v.flick.result?'回中完成　·　再次推杆开始下一次':ready?(v.x>0?'右转':'左转')+'　'+v.arc.toFixed(0)+'° / 360°':v.hint||'水平推满视角摇杆';
   const y0=pad+20*u,edge=x-282*u;
   rect(edge,pad,564*u,86*u,coal,10);
   for(const [dx,label,value,col] of [
    [-211,tag,'空场试转',white],[-75,'有效推杆',(v.r*100).toFixed(1)+'%',white],
    [64,'水平转速',Math.abs(v.x).toFixed(1)+'°/s',teal],[206,'上一圈',v.lap?v.lap.toFixed(3)+' s':'—',white]
   ]){
    text(label,x+dx*u,y0,13,'#bad2d7','center');
    text(value,x+dx*u,y0+30*u,22,col,'center');
   }
   for(const m of [-143,-4,136])line(x+m*u,y0-6*u,x+m*u,y0+41*u,'#52656b');
   rect(edge+16*u,pad+74*u,532*u,4*u,'#42525a',2);
   if(v.arc>.1)rect(edge+16*u,pad+74*u,532*u*(v.arc/360),4*u,teal,2);
   rect(x-183*u,pad+96*u,366*u,35*u);
   text(hint,x,pad+114*u,15,ready?teal:white,'center');
   const f=v.flick,shot=f.result,ms=x=>x?Math.round(x*1000)+' ms':'—';
   // Angle guides live in the empty trial only. Project their world bearing
   // through the actual camera, including non-square / stretched canvases.
   const post=(mark,dir)=>{
    const origin=shot||f.dir?f.origin:g.yaw;
    const delta=origin+mark*dir*rad-g.yaw;
    if(Math.cos(delta)<.05)return;
    const px=x+Math.tan(delta)*Math.cos(g.pitch)*fx;
    if(px<36*u||px>w-36*u)return;
    const ink=shot&&Math.abs(shot.error)>3?'#ffc68a':teal;
    rect(px-27*u,y-98*u,54*u,24*u,coal,5);
    text(mark+'°',px,y-86*u,14,ink,'center');
    for(let k=-1;k<=1;k+=2){
     line(px,y-70*u,px+k*5*u,y-63*u,coal,5);
     line(px,y-70*u,px+k*5*u,y-63*u,ink,2);
     line(px,y+k*16*u,px,y+k*50*u,coal,4);
     line(px,y+k*16*u,px,y+k*50*u,ink,1.6);
    }
   };
   if(shot)post(shot.target,shot.dir);
   else if(f.dir&&f.arc<420){
    for(const mark of [45,90,180,360])if(Math.abs(f.arc-mark)<85)post(mark,f.dir);
   }else if(f.armed){post(45,-1);post(45,1)}
   let info='水平转过 45°、90° 或 180° 后回中，查看落点偏差。';
   if(shot){
    const err=Math.abs(shot.error)<.05?'到位':(shot.error>0?'多':'少')+Math.abs(shot.error).toFixed(1)+'°';
    info=(shot.dir>0?'右':'左')+'转 '+shot.angle.toFixed(1)+'°　/　目标 '+shot.target+'°　'+err+'　/　'+ms(shot.time);
   }else if(f.dir)info='起步 '+Math.min(9999,f.arc).toFixed(1)+'°　　90°  '+ms(f.at90)+'　　 180°  '+ms(f.at180);
   else if(!f.armed)info='保持水平，回中后再试';
   rect(edge,h-pad-93*u,564*u,36*u,coal,7);
   text(info,x,h-pad-75*u,15,shot&&Math.abs(shot.error)<=3?teal:white,'center');
   const controls=labelKey(layout.aim)+' 瞄准　'+(zoomSwap[op]!=null?labelKey(layout.sprint)+' 切倍率　':'')+'Back 归零　菜单 / Esc 返回';
   rect(edge,h-pad-52*u,564*u,52*u,coal,8);
   text(controls,x,h-pad-25*u,15,white,'center');
   return;
  }
  const lab=g.lesson;
  if(lab){
   const span=lab.trial?lab.paired:Math.max(g.time,.01),lock=lab.trial?lab.mid:lab.on;
   rect(x-174*u,pad,348*u,64*u);
   const stats=lab.trial?[['中线内',span?(100*lock/span).toFixed(0)+'%':'—'],['偏差',Math.abs(lab.error).toFixed(1)+'°'],['绕靶',lab.laps.toFixed(1)+' 圈']]:
    [['胸线内',(100*lock/span).toFixed(0)+'%'],['剩余',clock(Math.ceil(g.left))],[lab.id===2?'横移':lab.id===3?'命中':'过冲',lab.id===2?Math.round(100*lab.slide/span)+'%':lab.id===3?(s.shots?Math.round(100*s.hits/s.shots)+'%':'—'):String(lab.overshot+Number(lab.passed||0))+' 次']];
   if(lab.switching||lab.cover){
    const cue=lab.plan[lab.leg],back=lab.cover;
    stats[0]=[back?'探身方向':'目标',back?(cue.back?'回掩':cue.sign<0?'← 左':'右 →'):['左 ①','中 ②','右 ③'][lab.focus]];
    stats[2]=[back?'本次露头':'第一发',back?cue.exposed.toFixed(2)+' s':cue.first?'命中':cue.shots?'—':'待发'];
    const done=back?cue.back:cue.hit;
    const left=clamp(1-lab.elapsed/cue.hold,0,1);
    rect(x-107*u,pad+71*u,214*u,22*u,coal,4);
    rect(x-105*u,pad+90*u,210*u*left,3*u,done?teal:'#ffe270',1);
    text((lab.leg+1)+' / '+lab.plan.length+'  ·  '+(done?back?'已回掩':'已命中':back?lab.hidden?'掩体内':'暴露中':'仅射击黄标靶'),x,pad+81*u,12,done?teal:'#ffe270','center');
    if(back){
     const py=h-pad-65*u;
     rect(x-93*u,py-7*u,186*u,14*u,coal,6);
     rect(x-21*u,py-4*u,42*u,8*u,'#6be8ce9a',3);
     rect(x+g.mx*38*u-2*u,py-5*u,4*u,10*u,white,1);
    }
   }
   for(const [i,pair] of stats.entries()){
    const dx=x+(i-1)*114*u;
    text(pair[0],dx,pad+16*u,12,'#b4ced0','center');
    text(pair[1],dx,pad+41*u,20,i===1?white:teal,'center');
   }
   if(!lab.trial)rect(x-169*u,pad+60*u,338*u*g.left/g.duration,3*u,hot,2);
   if(!count){
    const tip=lab.tip||'对准胸部，逐渐增加推量';
    const ty=h-pad-25*u,half=Math.min((w-20)/2,Math.max(148*u,(tip.length*7.1+15)*u));
    rect(x-half,ty-18*u,half*2,36*u);
    text(tip,x,ty,14,white,'center');
   }
  }else if(g.study){
   const a=g.study;
   rect(x-161*u,pad,322*u,60*u);
   text('第 '+(a.index+1)+' / 2 轮　·　补偿'+(a.withAssist?'开启':'关闭'),x,pad+17*u,16,a.withAssist?teal:hot,'center');
   text((a.ads?'开镜':'腰射')+'　·　'+g.base+' m　·　'+Math.ceil(g.left)+' s',x,pad+42*u,14,white,'center');
   rect(x-156*u,pad+58*u,312*u*g.left/g.duration,3*u,a.withAssist?teal:hot,2);
   rect(x-161*u,h-pad-44*u,322*u,44*u);
   text('只用右摇杆，跟住胸部中线',x,h-pad-22*u,15,white,'center');
  }else if(g.bench){
   const b=g.bench,matching=g.zoom===+b.ads;
   rect(x-158*u,pad,316*u,60*u);
   text('补偿校验　'+b.distance+' m　·　'+b.speed.toFixed(2)+' m/s',x,pad+19*u,16,white,'center');
   text(!b.hand?'等待手柄':matching?(b.ads?'开镜':'腰射')+'　·　'+b.sampled.toFixed(1)+' / 12 s':b.ads?'开镜稳定后采样':'退镜后采样',x,pad+42*u,14,matching?teal:hot,'center');
   rect(x-161*u,h-pad-44*u,322*u,44*u);
   const label=!b.hand?'接入手柄，使用右杆跟靶':b.active<.5?'只用右杆跟靶，按菜单结束':
    '在靶 '+Math.round(b.on/b.sampled*100)+'%　·　减速 '+Math.round(b.brake/b.sampled*100)+'%';
   text(label,x,h-pad-22*u,14,white,'center');
  }else if(g.pace){
   const p=g.pace;
   rect(x-173*u,pad,346*u,60*u);
   text(['慢移','横移','快速变向'][p.stage]+'　'+p.speed.toFixed(2)+' m/s',x,pad+20*u,17,white,'center');
   text('每 4 秒换速　·　试跟不计成绩',x,pad+43*u,13,'#bdd3d5','center');
   rect(x-154*u,h-pad-44*u,308*u,44*u);
   text('交替练习同向和反向横移',x,h-pad-22*u,15,white,'center');
  }else{
  rect(x-173*u,pad,346*u,60*u);
  text('命中率',x-116*u,pad+16*u,12,'#b9cece','center');
  text(s.shots?Math.round(100*s.hits/s.shots)+'%':'—',x-116*u,pad+40*u,22,teal,'center');
  text(clock(g.duration?Math.ceil(g.left):g.left),x,pad+31*u,32,g.duration&&g.left<=10?hot:white,'center');
  text('伤害',x+116*u,pad+16*u,12,'#b9cece','center');text(s.damage,x+116*u,pad+40*u,22,white,'center');
  for(const i of [-1,1])line(x+i*68*u,pad+14*u,x+i*68*u,pad+46*u,'#45616b',1);
  if(g.duration>0)rect(x-166*u,pad+58*u,332*u*(g.left/g.duration),3*u,hot,2);
  }
  if(lab){
   rect(pad,pad,235*u,37*u);
   text(lab.slice?'短练 '+lab.slice.pass+'/3  '+lab.name:lab.name,pad+12*u,pad+19*u,14);
   text(lab.trial?lab.distance+' m':'Lv.'+(lab.level+1)+'  '+(lab.raw?'无补偿':'实练'),pad+221*u,pad+19*u,13,teal,'right');
  }else{
  rect(pad,pad,176*u,37*u);
  text(g.bench?'定速横移':g.study?'变向对照':g.pace?'横移试跟':drills[g.kind][0],pad+14*u,pad+19*u,15);
  text((g.study?g.base:g.distance)+' m',pad+161*u,pad+19*u,14,teal,'right');
  }
  const t=h-pad;
  const shownGun=shown(g),wep=shownGun.weapon;
  const mode=wep.variant?wep.alt:wep.mode;
  const canZoom=!lab&&zoomSwap[shownGun.optic]!=null;
  if(lab&&!lab.liveFire){
   rect(w-pad-189*u,t-62*u,189*u,62*u);
   text(lab.trial?'腰射 · 不开火':(g.zoom>.5?optics[shownGun.optic]:'腰射')+' · 不开火',w-pad-175*u,t-42*u,14);
   text(lab.trial?'查看 / V  重新起步':'仅跟踪，不计分',w-pad-175*u,t-19*u,13,teal);
  }else{
  rect(w-pad-277*u,t-94*u,277*u,94*u);
  text(wep.name,w-pad-262*u,t-73*u,15);
  text(mode+(wep.alt&&!lab?'　'+labelKey(layout.switchMode)+' 切模式':''),w-pad-262*u,t-50*u,12.5,teal);
  text(optics[shownGun.optic]+(canZoom?'　'+labelKey(layout.sprint)+' 切倍率':wep.manual?'　松开射击':shownGun.overheat?'　停火散热':'　'+labelKey(layout.reload)+' '+(g.c.modeTap?'长按':'')+'换弹'),w-pad-262*u,t-27*u,12.5,'#c4d4d5');
  text(shownGun.ammo,w-pad-54*u,t-54*u,35,shownGun.ammo<wep.capacity*.27?hot:white,'right');
  text('/ '+wep.capacity,w-pad-48*u,t-46*u,14,'#b4c8cc');
  const ax=w-pad-262*u;
  for(let i=0;i<wep.capacity;i++){
   const each=247/wep.capacity;
   rect(ax+i*each*u,t-10*u,(each-1.4)*u,3*u,i<shownGun.ammo?teal:'#344653',1);
  }
  const meter=wep.id==='nemesis'?['加速',shownGun.savedEnergy]:shownGun.overheat?['热量',1-shownGun.ammo/wep.capacity]:
    wep.action==='wind'?['转速',shownGun.wind]:wep.manual?['拉弓',g.charge]:
    wep.action==='spin'||wep.action==='charge'||wep.id==='re-45'&&wep.charge?['蓄能',g.charge]:g.power>0?[wep.id==='30-30'?'蓄力':'收束',g.power]:null;
  if(meter&&meter[1]>.005&&!g.reload&&!g.swapping){
   const left=w-pad-165*u,m=clamp(meter[1],0,1);
   rect(left,t-128*u,165*u,28*u);
   text(meter[0]+' '+Math.round(m*100)+'%',left+9*u,t-113*u,12,white);
   rect(left+80*u,t-116*u,73*u,5*u,'#42525a',1);
   rect(left+80*u,t-116*u,73*u*m,5*u,shownGun.overheat?hot:teal,1);
  }
  }
  if(g.c.assistGuide===2&&g.c.zoneModel){
   const z=g.zones||{},inner=g.c.alc?'#ff9390':'#96eda3';
   const threshold=g.cutoff>0?Number(g.cutoff.toFixed(1))+'°/s':'整区';
   rect(pad,pad+44*u,235*u,146*u);
   text(g.helpState||'等待输入',pad+13*u,pad+62*u,15,white);
   text(!g.c.targetComp?'—':g.c.alc?'ALC '+Math.round(brakeWidth(g.c,g.zoom)*100)+'%':z.direction?(z.direction>0?'右半区':'左半区'):'完整区',pad+221*u,pad+62*u,14,inner,'right');
   line(pad+12*u,pad+79*u,pad+222*u,pad+79*u,'#57717b',1);
   text('角速度 / 门槛',pad+13*u,pad+96*u,12.3,'#c4d5d9');
   text(Math.abs(g.angularSpeed||0).toFixed(1)+' / '+threshold,pad+221*u,pad+96*u,13,white,'right');
   text('蓝 · 额外转向',pad+13*u,pad+119*u,13,'#78cbff');
   text(g.influence>.005?'停用':'保留',pad+221*u,pad+119*u,13,white,'right');
   text('黄 · 水平 / 垂直',pad+13*u,pad+143*u,13,'#ffdd88');
   text(gainText(z.gainX||0,g.c.adhere)+' / '+gainText(z.gainY||0,g.c.adhere),pad+221*u,pad+143*u,13,white,'right');
   text((g.c.alc?'红':'绿')+' · 内圈减速',pad+13*u,pad+167*u,13,inner);
   text(Math.round(g.slow*100)+'%',pad+221*u,pad+167*u,13,white,'right');
  }else if(g.c.assistGuide===2){
   const gain=g.followGain,ratio=g.c.adhere?clamp(gain*100/g.c.adhere,0,1):0;
   const tint=g.followFull?teal:'#ffd292';
   rect(pad,pad+44*u,220*u,96*u);
   text(g.helpState||'等待输入',pad+13*u,pad+62*u,14,gain?tint:white);
   const level=gainText(gain,g.c.adhere);
   text('跟随 '+level,pad+207*u,pad+62*u,14,tint,'right');
   rect(pad+13*u,pad+77*u,194*u,4*u,'#3f5760',2);
   if(ratio)rect(pad+13*u,pad+77*u,194*u*ratio,4*u,tint,2);
   text('相对速度',pad+13*u,pad+99*u,13,white);
   text(g.relativeSpeed.toFixed(2)+' / '+(g.c.fullSpeed/10).toFixed(1)+' m/s',pad+207*u,pad+99*u,13,white,'right');
   text('减速 '+Math.round(g.slow*100)+'%',pad+13*u,pad+122*u,12,'#c5d7da');
   text('跟随 '+(Math.hypot(g.turnHelp,g.tipHelp)*deg).toFixed(1)+'°/s',pad+207*u,pad+122*u,12,'#c5d7da','right');
  }
  if(g.c.stickGuide){
   const px=w-pad-53*u,py=pad+100*u;
   rect(px-52*u,py-56*u,105*u,127*u);
   circle(px,py,41*u,'#acc4d6aa',1.25);
   line(px-41*u,py,px+41*u,py,'#72838acc',1);line(px,py-41*u,px,py+41*u,'#72838acc',1);
   const sx=px+g.stickX*41*u,sy=py-g.stickY*41*u;
   line(px,py,sx,sy,teal,1.65);rect(sx-4*u,sy-4*u,8*u,8*u,hot,4);
   text(Math.round(g.spin)+'°/s',px,py+55*u,13,white,'center');
  }
  rect(pad,t-62*u,212*u,62*u);
  if(lab?.switching||lab?.cover){
   text(lab.cover?'回掩  '+lab.returns+' 次':'首发命中  '+lab.firsts+' 次',pad+15*u,t-42*u,14);
   text('有效命中  '+lab.correct+' / '+s.shots+' 发',pad+15*u,t-19*u,13,teal);
  }else if(lab){
   text(lab.trial?'移动 '+(100*g.speedNow/5.36).toFixed(0)+'%   视角 '+(100*Math.hypot(g.stickX,g.stickY)).toFixed(0)+'%':'回正  '+(lab.times.length?lab.times[lab.times.length-1]+' ms':'—'),pad+15*u,t-42*u,14);
   text(lab.trial?'相对速度  '+g.relativeSpeed.toFixed(2)+' m/s':'已停稳  '+lab.times.length+' 段',pad+15*u,t-19*u,13,teal);
  }else{
  text('击破  '+s.kills+'       连中  '+g.streak,pad+15*u,t-42*u,15);
  text((g.sliding?'滑行':!g.grounded?'腾空':g.crouch>.52?'蹲伏':'移动')+'   '+g.speedNow.toFixed(1)+' m/s',pad+15*u,t-19*u,13,teal);
  }
  rect(w-pad-187*u,pad,187*u,34*u);
  text(g.pace||lab?.trial?'菜单 / Esc  返回':'菜单 / Esc  暂停',w-pad-172*u,pad+18*u,13);
  text((fps||'—')+' FPS',w-pad-13*u,pad+18*u,13,teal,'right');
  if(g.kind===2){
   const X=pad+79*u,Y=t-164*u;
   rect(pad,Y-78*u,158*u,158*u);
   for(const r of [12,30,48])circle(X,Y, r*u,'#b9d0d54d');
   let scale=34;
   if(g.c.drawTrace){
    if(this.traced!==g.weapon||this.range!==g.base){
     // Match the range calibration: show the point at launch, including
     // return between shots. Fit the entire path at a constant scale.
     this.range=g.base;this.traced=g.weapon;
     this.trace=cycleTrace(g.weapon,g.c).map(p=>{
      const z=g.base/Math.cos(p.x*rad),travel=z/Math.cos(p.y*rad);
      return {x:Math.tan(p.x*rad)*g.base,y:Math.tan(p.y*rad)*z-trajectory(g.weapon,travel).fall};
     });
     this.scale=34;
     for(const p of this.trace)this.scale=Math.min(this.scale,68/(Math.abs(p.x)+.001),51/(Math.abs(p.y)+.001));
    }
    scale=this.scale;
    c.save();c.beginPath();c.rect(pad+4*u,Y-65*u,150*u,118*u);c.clip();
    c.beginPath();c.strokeStyle='#f4f1d977';c.lineWidth=1.1*u;
    for(const p of this.trace)c.lineTo(X+p.x*scale*u,Y-p.y*scale*u);
    c.stroke();c.restore();
   }
   for(const m of g.impacts){
    const l=clamp(m.x*scale,-71,71),j=clamp(-m.y*scale,-61,61);
    c.globalAlpha=clamp(1-(g.time-m.t)*.095,.22,1);
    rect(X+(l-2)*u,Y+(j-2)*u,4.1*u,4.1*u,m.hit?teal:hot,3);
   }
   c.globalAlpha=1;text(g.c.drawTrace?'弹着 · 参考走势':'最近弹着',X,Y+67*u,12,'#c7d7d8','center');
  }
  if(count>0){
   rect(0,0,w,h,'#0d1a265e',0);
   const n=Math.ceil(count);
   circle(x,y,59*u,'#eff8f1a4',2);
   c.beginPath();c.arc(x,y,59*u,-Math.PI*.5,2*Math.PI*(1+count-n)-Math.PI*.5);c.lineWidth=4*u;c.strokeStyle=hot;c.stroke();
   text(n,x,y+3*u,55,white,'center');
   rect(x-304*u,y+97*u,608*u,43*u);
   text(lab?.slice?lab.progress:lab?(lab.name+'　/　'+['瞄准胸部，提前收杆','变向时收杆，再反推','横移时修正准星','跟枪并控制后坐','瞄准黄标靶后点射','按提示探身，命中后回掩'][lab.id]):[['aim','开镜'],['fire','开火'],['hop','跳跃'],['slide','滑铲'],['swap','换枪']].map(([k,s])=>labelKey(layout[k])+'  '+s).join('        '),x,y+119*u,15,white,'center');
  }
 }
}

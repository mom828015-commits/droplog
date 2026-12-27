import {options,optics,curves,bounds,layoutFor,actions,pads,B,defaults,lookStick,exponent,labelKey,clamp,shape,turnRate,scopeFactor} from './controls.js';
import {drills,weapons,lengths,ranges,lives} from './simulation.js';

const on=['关','开'],hold=['按住','切换'];
export const levels=['入门','标准','进阶','极限'],caps=[0,60,120,144,240];
export const fmt={
 preset:options,curve:curves,optic:optics,weapon:weapons.map(w=>w.name),drill:drills.map(d=>d[0]),
 duration:lengths.map(t=>t?t+' 秒':'自由练习'),level:levels,life:lives.map(l=>l?l+' HP':'项目默认'),
 distance:ranges.map(r=>r?r+' 米':'项目默认'),botStyle:['标准变向','缓速横移','多蹲跳'],
 toggle:hold,crouch:hold,stick:['常规','交换左右'],layout:['标准','肩键跳 · 右杆蹲','肩键开火','肩键跳蹲','自定义'],
 quality:['省电','均衡','高清','超清'],fps:caps.map(v=>v?v+' FPS':'跟随显示器'),
 reticle:['动态','圆点','环形','十字'],accent:['薄荷绿','橙红','亮黄'],
 device:['自动选择','XInput 1','XInput 2','XInput 3','XInput 4','标准 USB / 蓝牙'],
 dynamic:on,autoReload:on,autoNext:on,shotDisplay:on,useOptic:on,invert:on,record:on
};
for(const k of actions)fmt['bind_'+k]=pads.map(s=>s.toUpperCase());
const suf=k=>k==='fov'?'°':/delay|ramp/.test(k)?' ms':/^(a?(yaw|pitch|extraY?))$/.test(k)?'°/s':/^(?:dead|outer|moveDead|trigger|assist|adhere|kick|spread|volume|speed|scale|ascale|mouse)$/.test(k)?'%':'';
export const display=(k,v)=>fmt[k]?.[v]??(/^o\d$/.test(k)?(v/100).toFixed(2)+'×':v+suf(k));
export const sections=[
 ['快速上手','选预设就能开始。改动会保存在本机。想贴近自己的习惯，可以先读取本地设置，再按实际转身速度校准。',[
  ['@profile','预览本机 Apex 设置'],['preset','手感预设'],['look','腰射灵敏度'],['zoom','开镜灵敏度'],['curve','响应曲线'],['dead','视角死区'],['fov','视野 FOV'],['@turn','整圈计时校准'],['@save','保存到个人方案'],['@load','切换个人方案'],['@reset','恢复训练器默认设置']
 ]],
 ['手柄与按键','使用方向键选择，左右调整。若连接了多个设备，可指定控制器槽位。按一下非 Xbox 手柄上的任意键，帮助系统识别。',[
  ['device','手柄来源'],['@center','摇杆中心校准'],['@zero','清除当前中心校准'],['layout','按键布局'],['stick','摇杆布局'],['invert','垂直反转'],['toggle','瞄准模式'],['crouch','下蹲模式'],['trigger','扳机阈值'],['moveDead','移动死区'],['mouse','鼠标速度'],['@help','查看全部操作']
 ]],
 ['自定义按键','选择自定义布局后可逐项换键。重复的按键会自动对调。菜单和回正键始终保留。',[
  ['layout','按键布局'],...actions.map((k,i)=>['bind_'+k,['开镜','开火','跳跃','下蹲 / 滑铲','换弹','换枪','冲刺'][i]]),['@help','查看全部操作']
 ]],
 ['高级视角','角速度单位为度每秒。额外速度只在摇杆推到边缘时介入，斜坡决定加速所需的时间。修改基础档位会重新计算角速度。',[
  ['curve','响应曲线'],['expo','自定曲线强度'],['dead','内死区'],['outer','外圈阈值'],['yaw','水平速度'],['pitch','垂直速度'],['extra','额外水平速度'],['extraY','额外垂直速度'],['delay','加速延迟'],['ramp','加速斜坡'],['scale','整体倍率'],['@hip','腰射整圈校准']
 ]],
 ['开镜与倍镜','开镜速度可独立调节。开启分镜后，每个倍率都以当前开镜速度为基础，可在首页随时切换。',[
  ['optic','当前瞄具'],['ayaw','开镜水平速度'],['apitch','开镜垂直速度'],['aextra','额外水平速度'],['aextraY','额外垂直速度'],['adelay','加速延迟'],['aramp','加速斜坡'],['ascale','开镜总倍率'],['@ads','开镜整圈校准'],['useOptic','分镜倍率'],...optics.map((s,i)=>['o'+i,s+' 灵敏度'])
 ]],
 ['训练设置','减速与跟随只对本训练场的虚拟靶生效。两项调到零就可以练习纯手动跟枪。',[
  ['drill','训练项目'],['level','难度'],['duration','训练时间'],['weapon','起始武器'],['distance','靶距'],['speed','移动速度'],['botStyle','移动方式'],['life','目标生命'],['assist','目标附近减速'],['adhere','移动跟随'],['kick','后坐力'],['spread','散布'],['autoReload','空仓自动换弹'],['autoNext','结束后自动再练']
 ]],
 ['画面和声音','训练时优先保持显示器刷新率。动态分辨率只调整 3D 场景，文字和准星始终保持清晰。',[
  ['quality','画质'],['dynamic','动态分辨率'],['fps','帧率上限'],['reticle','准星形状'],['accent','准星颜色'],['shotDisplay','伤害数字'],['volume','音效音量'],['record','本机保存成绩'],['@full','切换全屏'],['@history','查看本机成绩']
 ]]
];
export const key=(s,round=false)=>`<span class="key${round?' round':''}">${s}</span>`;
export function button(cmd,text,icon='',main=false){
 return `<button class="${main?'mainbtn':'smallbtn'}" data-cmd="${cmd}"><span>${icon?key(icon,icon.length===1):''}${text}</span>${main?'<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>':''}</button>`;
}
const row=(k,label,c,i)=>{
 if(k[0]==='@')return `<button class="line action" data-row="${i}" data-cmd="${k.slice(1)}"><b>${label}</b><span>↗</span></button>`;
 const [a,b]=bounds[k],v=c[k],wide=!!fmt[k];
 return `<div class="line${wide?' wide':''}" data-row="${i}" data-setting="${k}">
   <b>${label}</b>${wide?'':`<input type="range" min="${a}" max="${b}" value="${v}" data-slider="${k}" aria-label="${label}">`}
   <div class="adjust"><button class="arrow" aria-label="减少${label}" data-cmd="prev:${k}">‹</button>
    <span class="value">${display(k,v)}</span><button class="arrow" aria-label="增加${label}" data-cmd="next:${k}">›</button></div>
 </div>`;
};
export function configPage(c,tab,fromGame){
 const [title,info,rows]=sections[tab];
 return `<section class="panel sheet"><div class="sheethead split"><div class="row"><h2>手感调校</h2><span class="pill">${title}</span></div>${button('back',fromGame?'回到暂停':'返回训练场','B')}</div>
  <div class="panelgrid"><nav class="rail">${sections.map(([s],i)=>`<button class="${tab===i?'on':''}" data-cmd="tab:${i}">${s}</button>`).join('')}</nav>
  <div class="tabs"><p class="sub">${info}</p>${rows.map(([k,l],i)=>row(k,l,c,i)).join('')}</div>
  <aside class="padbox"><b>实时输入</b><canvas width="536" height="490" id="meter"></canvas><div class="sub" id="reading"></div><div class="sub" id="keys"></div></aside></div>
  <div class="foot"><span>${key('LB')+key('RB')}切换分类</span><span>${key('↑ ↓')}选项</span><span>${key('← →')}微调</span><span>${key('RT')}按住加速</span><span class="spacer"></span><span>${fromGame?'训练设置下局生效':'自动保存到本机'}</span></div></section>`;
}
export function mapping(c){
 const m=layoutFor(c);
 return [['瞄准','aim','右键'],['开火','fire','左键'],['跳跃','hop','空格'],['下蹲 / 滑铲','slide','C / Ctrl'],['换弹','reload','R'],['切换武器','swap','Q']].map(([l,p,k])=>[l,labelKey(m[p]),k]).concat([['移动 / 视角',c.stick?'右杆 / 左杆':'左杆 / 右杆','WASD / 鼠标'],['冲刺',labelKey(m.sprint||B.ls),'Shift'],['暂停','菜单键','Esc'],['回正视角','查看键','V']]);
}
export function meter(c,p,step){
 const canvas=document.getElementById('meter');if(!canvas)return;
 const ctx=canvas.getContext('2d');
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,268,245);
 const ring=(x,y,r,color,fill=false)=>{
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.strokeStyle=color;ctx.fillStyle=color;fill?ctx.fill():ctx.stroke();
 };
 const line=(x1,y1,x2,y2,col='#7793a677')=>{ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()};
 const label=(s,x,y,color='#bfcdd2')=>{ctx.fillStyle=color;ctx.font='14px Bahnschrift, "Microsoft YaHei UI"';ctx.fillText(s,x,y)};
 const teal='#80efde',hot='#ff794f';
 const st=lookStick(p,c);
 for(let i=0;i<2;i++){
  const x=61+i*146,y=60,k=i?'r':'l',isEye=!!i!==!!c.stick;
  ring(x,y,51,'#253b45',true);ring(x,y,51,'#577077');
  ring(x,y,51*(isEye?c.dead:c.moveDead)*.01,'#fc714960',true);
  line(x-51,y,x+51,y);line(x,y-51,x,y+51);
  const pt=shape(p[k+'x'],p[k+'y'],0,0);
  ring(x+pt.x*51,y-pt.y*51,5,teal,true);
  if(isEye)ring(x+st.x*51,y-st.y*51,8,hot);
  const t=i?p.rt:p.lt;
  label(i?'RT':'LT',x-51,137);ctx.fillStyle='#2e434b';ctx.fillRect(x-23,128,74,8);ctx.fillStyle=teal;ctx.fillRect(x-23,128,74*t,8);
 }
 line(9,232,259,232);line(9,156,9,232);line(9,232,259,156,'#ffffff25');
 let a=9,b=232;
 for(let n=1;n<=65;n++){
  const t=n/65,x=9+250*t,y=232-76*shape(t,0,c.dead/100,c.outer/100,exponent(c)).x;
  line(a,b,x,y,hot);a=x;b=y;
 }
 const input=(c.stick?Math.hypot(p.lx,p.ly):Math.hypot(p.rx,p.ry));
 ring(9+250*Math.min(input,1),232-76*Math.hypot(st.x,st.y),4,teal,true);
 label('响应曲线',20,171);
 const rate=turnRate(c,{edge:true,x:1,y:0},0,9999).x,
 ads=turnRate(c,{edge:true,x:1,y:0},1,9999).x;
 document.getElementById('reading').innerHTML=`${p.source?(p.source==='XInput'&&step?'采样间隔 '+step.toFixed(1)+' ms':'手柄已连接'):'等待连接手柄'}<br>满杆腰射 ${Math.round(rate)}°/s · 开镜 ${Math.round(ads)}°/s<br>${optics[c.optic]} · ${curves[c.curve]} · FOV ${c.fov}`;
 const keyInfo=mapping(c).slice(0,6).map(([l,k])=>k+' '+l).join('　');
 const el=document.getElementById('keys');if(el.textContent!==keyInfo)el.textContent=keyInfo;
}
export function timing(c,ads,turns,ms){
 const speed=ads?(c.ayaw+c.aextra)*scopeFactor(c):c.yaw+c.extra;
 const per=ads&&c.useOptic;
 const key=per?'o'+c.optic:ads?'ascale':'scale';
 const percent=360000*turns/(Math.max(100,ms)*speed)*100;
 const factor=Math.round(per?percent*c[key]/c.ascale:percent),scale=clamp(factor,...bounds[key]);
 return {key,scale,capped:scale!==factor,rate:360000*turns/ms};
}

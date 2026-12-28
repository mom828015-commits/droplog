import {options,optics,curves,bounds,layoutFor,actions,pads,B,defaults,lookStick,labelKey,clamp,shape,response,axes,turnRate,scopeFactor} from './controls.js';
import {drills,weapons,lengths,ranges,lives,paces} from './simulation.js';
import {solutions,ratios,scopeIndex,groups,zoomRatio,rawFov,fov43,describeScreen,allowed} from './sights.js';
import {bodyNames} from './anatomy.js';
import {weaponFor,basis} from './armory.js';
import {speedGain,gainText,cutoff} from './contact.js';

const on=['关闭','开启'],hold=['按住','切换'];
export const levels=['入门','标准','进阶','极限'],caps=[0,60,120,144,240,165,360];
export const fmt={
 preset:options,curve:curves,baseCurve:curves.slice(0,5),optic:optics,backupOptic:optics,weapon:weapons.map(w=>w.name),backup:weapons.map(w=>w.name),drill:drills.map(d=>d[0]),
 duration:lengths.map(t=>t?t+' 秒':'自由练习'),level:levels,life:lives.map(l=>l===999999?'无限':l?l+' HP':'项目默认'),
 distance:ranges.map(r=>r?r+' 米':'项目默认'),botStyle:['标准变向','缓速横移','多蹲跳','静止','加速变向'],
 toggle:hold,crouch:hold,stick:['默认','左撇子','经典布局','经典左撇子'],layout:['默认','进化 · 旧方案','肩键开火','肩键跳蹲','自定义','按键跳跃者','按键拳手','进化','忍者','右肩跳跃','掷弹兵 · 射击键'],
 quality:['省电','均衡','高清','超清'],fps:caps.map(v=>v?v+' FPS':'跟随显示器'),
 reticle:['动态','圆点','环形','十字'],accent:['薄荷绿','橙红','亮黄','玫红','本机准星'],modeTap:['按一下换弹','按住换弹'],
 device:['自动选择','XInput 1','XInput 2','XInput 3','XInput 4','标准 USB / 蓝牙'],
 triggerMode:['无','默认','中','高','最大','自定义'],baseDead:['无','小','大'],moveZone:['小','大','无','自定义'],
 dynamic:on,autoReload:on,autoNext:on,shotDisplay:on,useOptic:on,invert:['关闭','反转'],record:on,alc:on,targetComp:on,meleeComp:on,standardOptic:on,
 zoneModel:['2.2 跟随对照','三区 · 按档位'],compStyle:['PC · 0.30','主机训练','跨平台训练','轻量','自定义'],assistGuide:['关闭','显示范围','范围和读数'],grip:['标准','首发练习','空弹匣练习'],
 scopeMode:['录像标定','屏幕速度一致','转角一致','按标称倍率','旧版相对 1×'],body:bodyNames,outfit:['白色训练服','分片护甲'],alt:['基础','备用'],backupAlt:['基础','备用'],magLevel:['基础','白','蓝','紫'],barrel:['无','白','蓝','紫'],
 aspect:ratios,res:solutions.map(([w,h])=>w>0?w+' × '+h:w===0?'跟随窗口':'自定义'),fit:['拉伸铺满','保持比例','居中原大'],fovType:['游戏菜单','实际 4∶3 角度'],
 autoSprint:on,sprintHold:['按一下','按住'],assistHip:on,assistAds:on,assistHighHip:on,assistHighAds:on,responseCal:on,stickGuide:on,preview:on,smoothing:on,scatter:['正常随机','仅中心走势'],hpLabel:on,barrelHeat:on,coaching:on,opticTracking:on,
 stance:['自然','蹲下','反复蹲起','站立不动'],drawTrace:on,calibrated:on
};
for(const k of actions)fmt['bind_'+k]=pads.map(s=>s.toUpperCase());
const suf=k=>k==='fov'?'°':k==='hipReach'?' m':/delay|ramp/.test(k)?' ms':/^(a?(yaw|pitch|extraY?))$/.test(k)?'°/s':/^(?:dead|outer|moveDead|trigger|assist|adhere|kick|spread|volume|speed|scale|ascale|mouse|vertical|verticalAds|bubble|vibrate|cal25|cal50|cal75)$/.test(k)?'%':'';
export function display(k,v,c){
 if(c&&k.startsWith('bind_'))return labelKey(layoutFor(c)[k.slice(5)]);
 if(c&&(k==='alt'||k==='backupAlt')){
  const w=weapons[k==='alt'?c.weapon:c.backup];
  return !w.alt?'无备用模式':v?w.alt:w.mode;
 }
 if(c&&k==='res'&&c.aspect===8)return c.width+' × '+c.height;
 if(k==='cutoffScale')return v+'%';
 if(k==='near'||k==='zoneNear')return (v/10).toFixed(1)+' m';
 if(k==='fullSpeed')return (v/10).toFixed(1)+' m/s';
 if(k==='adhere')return (v/100).toFixed(2);
 if(k==='accent'&&v===4&&c)return '#'+c.sightRGB.toString(16).padStart(6,'0').toUpperCase();
 if(k==='aim'||k==='zoom'||k==='look'||/^s\d$/.test(k))return ['', '极低','低','预设','高','很高','超高','极高','疯狂'][v]+' ('+v+')';
 if(k==='preset'&&c?.preset===4&&!c.alc)return c.look+'–'+c.zoom+' '+curves[c.baseCurve]+(c.useOptic?' · 分镜':'');
 if(k==='vibrate'&&v===0)return '关闭';
 if(c&&k==='fov'&&c.fovFine)return +(c.fov+c.fovFine*.001).toFixed(3)+'°';
 if(/delay|ramp/.test(k))return +(v/10).toFixed(1)+'%';
 if(/^o\d$/.test(k))return (v/100).toFixed(v%10===0?1:2)+'×';
 return fmt[k]?.[v]??v+suf(k);
}
const scopeLabel=i=>i===0?'1× 光学缩放 / 瞄具':i===7?'希尔被动':groups[i]+' 光学缩放';
export const sections=[
 ['控制器','先核对视角灵敏度。使用自定义视角后，普通档位会暂时停用。',[
  ['@profile','预览本机 Apex 设置'],['preset','手感预设'],['@tab:2','按键布局'],['stick','摇杆布局'],['modeTap','互动 / 装填按钮'],['crouch','蹲下按钮'],['toggle','瞄准按钮'],['triggerMode','扳机键盲区'],['trigger','扳机激活位置'],['autoSprint','自动冲刺'],['sprintHold','冲刺按钮'],
  ['look','视线灵敏度'],['zoom','视线灵敏度 (ADS)'],['@scopes:0','每项视觉设置…'],['baseCurve','响应曲线'],['baseDead','视野死角'],['moveZone','移动死角'],['moveDead','移动激活位置'],['invert','反向视角'],['vibrate','振动'],['@tab:3','高级视角控制…']
 ]],
 ['校准与方案','在靶场对着远处标记测腰射和开镜转速，再填入测量结果。中心偏移按设备槽位保存。',[
  ['device','控制器来源'],['@center','摇杆中心校准'],['@zero','清除当前中心校准'],['@spin','空场试转'],['@film:0','用靶场录像测转速'],['@turn','整圈计时校准'],['@audit','核对各镜转速'],['@trimzero','重置当前瞄具校正'],['scale','腰射速度校正'],['ascale','开镜速度校正'],['vertical','腰射纵向校正'],['verticalAds','开镜纵向校正'],
  ['responseCal','分段手感校正'],['cal25','微调 · 输出 25%'],['cal50','中段 · 输出 50%'],['cal75','大转身 · 输出 75%'],['@save','保存到个人方案'],['@load','切换个人方案'],['@reset','恢复训练器默认设置']
 ]],
 ['按键布局','选择布局，也可直接改键。分配已占用的按键时，两项动作会自动对调。瞄准时用冲刺键切换可变倍率。',[
  ['@bindwizard','用手柄依次录入按键'],['layout','按键布局'],...actions.map((k,i)=>['bind_'+k,['瞄准','开火','跳跃','蹲下 / 滑铲','装填弹药','切换武器','冲刺 / 切换倍率','近战攻击','切换射击模式'][i]]),['@help','按键说明']
 ]],
 ['高级视角控制','开启自定义视角控制后，使用这里的参数。关闭时恢复普通灵敏度，已设数值会保留。',[
  ['alc','自定义视角控制'],['dead','死角'],['outer','外部阈值'],['expo','响应曲线'],['@scopes:1','每项视觉设置…'],['yaw','左右移动速度'],['pitch','上下移动速度'],['extra','转向额外左右移动'],['extraY','转向额外上下移动'],['ramp','转向启动时间'],['delay','转向启动延迟'],
  ['ayaw','ADS 左右移动速度'],['apitch','ADS 上下移动速度'],['aextra','ADS 转向额外左右移动'],['aextraY','ADS 转向额外上下移动'],['aramp','ADS 转向启动时间'],['adelay','ADS 转向启动延迟'],['targetComp','目标补偿'],['meleeComp','近战目标补偿'],['@tab:5','目标补偿训练参数']
 ]],
 ['瞄准镜','普通分镜设档位，高级分镜设倍率。关闭自定义视角控制后，高级倍率仍可生效。',[
  ['optic','当前瞄准镜'],['@spin','空场试转'],['@audit','核对各镜转速'],['@film:1','用靶场录像测转速'],['@ads','单镜整圈计时'],['scopeMode','镜间换算'],['standardOptic','每个光学变焦等级的 ADS 灵敏度'],...groups.map((s,i)=>['s'+i,scopeLabel(i)]),
  ['useOptic','每个光学变焦等级的 ADS 灵敏度'],...groups.map((s,i)=>['o'+i,scopeLabel(i)])
 ]],
 ['目标补偿','蓝圈停用满杆额外转向，黄圈向内加速，内圈减速。只影响脉场白模，无 RC 滤波。',[
  ['targetComp','目标补偿'],['zoneModel','补偿模型'],['compStyle','训练预设'],['@orbit','绕靶对照 · 标准与 ALC'],['@pace','横移试跟 · 不计成绩'],['assistGuide','气泡可视化'],['stickGuide','训练时显示摇杆'],
  ['cutoffScale','半区角速度门槛（估算）'],['fullSpeed','相对速度满效值（估算）'],['assist','内圈减速强度'],['adhere','加速 / 跟随系数上限'],['bubble','范围尺寸'],['zoneNear','三区近距离截止'],['near','2.2 对照近距离截止'],['hipReach','腰射最远距离'],['meleeComp','近战目标补偿'],
  ['assistHip','低倍镜 · 腰射补偿'],['assistAds','低倍镜 · 开镜补偿'],['assistHighHip','狙击镜 · 腰射补偿'],['assistHighAds','狙击镜 · 开镜补偿许可']
 ]],
 ['武器与弹道','在武器库查看射击模式、后坐走势、飞行时间和参考来源。切换瞄具只影响观察和瞄准，子弹沿同一世界弹道运动。',[
  ['@armory','打开武器库'],['@recommend','恢复按项目推荐主武器'],['weapon','主武器'],['alt','开火模式'],['optic','主武器瞄具'],['backup','副武器'],['backupAlt','副武器模式'],['backupOptic','副武器瞄具'],['magLevel','扩容弹匣 / 散热'],['barrel','枪管稳定器'],['kick','后坐力'],['spread','散布'],['smoothing','移动追枪时缓和后坐'],['scatter','射击随机性'],['calibrated','使用个人描点'],['@trace','从靶场截图校准'],['drawTrace','弹着图显示参考走势'],['autoReload','空仓自动换弹']
 ]],
 ['靶场','选择身材、动作和距离。头、胸、四肢分别判定。单发抢点保留圆盘靶，圆盘不参与目标补偿。',[
  ['drill','训练项目'],['level','难度'],['duration','训练时间'],['body','移动靶体型'],['outfit','训练服'], ['distance','靶距'],['speed','移动速度'],['botStyle','移动方式'],['stance','姿态'],['life','生命值'],['hpLabel','目标血条'],['shotDisplay','伤害数字'],['autoNext','结束后自动再练'],['record','本机保存成绩'],['@history','查看训练记录']
 ]],
 ['视频','画面设置只在训练场内生效。保持比例会填黑边，拉伸铺满会改变外观宽度。桌面分辨率不变。',[
  ['@full','切换全屏'],['aspect','纵横比'],['res','分辨率'],['@resolution','输入自定义分辨率'],['fit','显示缩放'],['fov','视野（FOV）'],['fovType','视野数值来源'],['fps','帧率上限'],['quality','画面质量'],['dynamic','动态分辨率'],['reticle','准星形状'],['accent','准星颜色'],['mouse','鼠标速度'],['volume','音效音量']
 ]]
];
const advanced=['dead','outer','expo','yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp'];
export function blocked(k,c){
 if(k==='near'&&c.zoneModel)return '仅在 2.2 跟随对照中使用';
 if((k==='cutoffScale'||k==='zoneNear')&&!c.zoneModel)return '请选择三区模型';
 if(k==='cutoffScale'&&c.alc)return 'ALC 保留完整减速区，不切半边';
 if(advanced.includes(k)&&!c.alc)return '先开启本页顶部的自定义视角控制';
 if((['look','zoom','baseCurve','baseDead','standardOptic'].includes(k)||/^s\d$/.test(k))&&c.alc)return '先关闭高级视角控制，恢复普通档位';
 if(k==='moveDead'&&c.moveZone!==3)return '先把移动死角切到自定义';
 if(k==='trigger'&&c.triggerMode!==5)return '先把扳机键盲区切到自定义';
 if(/^s\d$/.test(k)&&!c.standardOptic)return '开启普通档位后可调';
 if(/^o\d$/.test(k)&&!c.useOptic)return '开启高级倍率后可调';
 if(k==='zoom'&&c.standardOptic)return '普通分镜档位正在生效';
 if(/^cal\d/.test(k)&&!c.responseCal)return '先开启分段手感校正';
 if(k==='alt'&&!weapons[c.weapon].alt||k==='backupAlt'&&!weapons[c.backup].alt)return '这件武器只有一种模式';
 if(k==='res'&&(c.aspect===0||c.aspect===8))return c.aspect===0?'先选择纵横比':'请使用下方的自定义分辨率';
 if(k==='outfit'&&c.body===4)return '旧版机甲使用固定外观';
 if(k==='barrel'&&!weaponFor({...c,barrel:1}).barrel)return '主武器不支持稳定器，可在武器库为适用枪械设置';
 return '';
}
export function describe(c,k){
 const n=blocked(k,c);
 if(n)return n;
 if(k.startsWith('@film'))return '从本机选择录像。用稳定的水平转动估算，确认后才应用到训练器。';
 if(k==='@spin')return '接上手柄，在空场用当前武器测试腰射、开镜和变倍。水平满杆自动计圈，不保存成绩。';
 if(k==='@pace')return '15 米白模每 4 秒换速。对着白模做同向与反向横移，菜单键或 Esc 返回。';
 if(k==='@orbit')return '选择 2.8 米近身对照或视频中的两组参数。临时套用，不改原有键位和方案。';
 if(k==='zoneModel')return '三区模型按相对角速度改变减速范围。选 2.2 可对照之前的手感。';
 if(k==='cutoffScale')return '按腰射与开镜档位计算。100% 沿用参考表，调小会更早切为半区。';
 if(k==='zoneNear')return '三区模型独立调节。默认 1.0 米，允许近身绕靶练习。';
 if(k==='compStyle')return 'PC 系数上限 0.30。切换预设时保留两项速度设置。';
 if(k==='fullSpeed')return '默认 2.7 m/s，调低会更快进入动态响应。减速区切半用另一项角速度门槛。';
 if(k==='assistGuide')return '选择「范围和读数」查看相对角速度和减速区。绿为标准，红为 ALC。';
 if(k==='adhere')return 'PC 预设系数为 0.30。三区模型只放大朝向中心的手动输入，松开视角杆不会追靶。';
 if(k==='@audit')return '查看 25%、50% 和满杆时每种瞄具的水平转速。';
 if(k==='@trimzero')return optics[c.optic]+' 当前校正 '+(c['trim'+c.optic]/10).toFixed(1)+'%。只影响这支瞄具。';
 if(k==='alc'&&c.alc&&!c.yaw&&!c.extra&&!c.ayaw&&!c.aextra)return '高级速度全为零。关闭自定义视角控制即可回到普通档位。';
 if(k==='o7'||k==='s7')return '只保存希尔被动的设置，不参与枪械和双持的换算。';
 if(k==='scopeMode'&&c.scopeMode===0)return '按录像换算，分镜倍率只缩放基础开镜速度，额外转向单独计算。';
 if(k==='@recommend')return '立即装备本项目的推荐武器。以后切换项目会跟着换枪，手动选择主武器后停止跟随。';
 if(k==='look'||k==='zoom'||/^s\d$/.test(k))return '普通 8 档与 7 档最高转速相同，选 8 档时对应的腰射或开镜关闭目标补偿（训练估算）。';
 if(['ascale','useOptic','optic','scopeMode'].includes(k)||/^[os]\d$/.test(k))return '当前变焦比 '+zoomRatio(c).toFixed(2)+'×　·　瞄准倍率组 '+groups[scopeIndex[c.optic]];
 if(k==='outer')return '在 '+(100-c.outer)+'% 推杆时达到最高输出。继续推到边缘会触发额外转向。';
 if(k==='baseDead'||k==='dead')return '中间 '+c.dead+'% 的微小偏移会被忽略。死区越小，越早开始转动。';
 if(k==='triggerMode'||k==='trigger')return '超过 '+c.trigger+'% 行程时识别为按下。';
 if(/ramp|delay/.test(k))return c[k]+' 毫秒。延迟决定何时开始加速，渐进时间决定多久达到最大值。';
 if(k==='bubble'||k==='assist')return '减速在内圈生效。标准档达到角速度门槛时会移除迎靶侧，ALC 始终保留两侧。';
 if(k==='targetComp')return '使用手柄时生效。按下开火键不会自动把准星拉向目标。';
 if(k==='assistHighAds')return '保留本机的高倍补偿许可。狙击类瞄具在完全开镜时仍按无补偿练习。';
 if(k==='sprintHold')return '开启自动冲刺后，向前推杆即会冲刺。按一下模式松杆后停止冲刺。';
 if(k==='layout'&&c.layout===10)return '本训练场没有投掷物，掷弹兵仅使用对应的射击与移动键。';
 if(k==='dynamic')return '仅在帧率持续降低时减少 3D 像素，角速度与准星位置保持不变。';
 if(k==='fovType'||k==='fov')return '4∶3 腰射视角 '+fov43(c)+'°，开镜按 '+(+rawFov(c).toFixed(3))+'° 换算。';
 if(k==='weapon'||k==='kick')return weapons[c.weapon].code+'　·　'+basis(weaponFor(c),c);
 return '';
}

export const key=(s,round=false)=>`<span class="key${round?' round':''}">${s}</span>`;
export function button(cmd,text,icon='',main=false){
 return `<button class="${main?'mainbtn':'smallbtn'}" data-cmd="${cmd}"><span>${icon?key(icon,icon.length===1):''}${text}</span>${main?'<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>':''}</button>`;
}
export const shownValue=(k,c)=>advanced.includes(k)&&!c.alc?c['custom_'+k]:c[k];
const row=(k,label,c,i)=>{
 if(k[0]==='@')return `<button class="line action" data-row="${i}" data-cmd="${k.slice(1)}"><b>${label}</b><span>↗</span></button>`;
 const [a,b]=bounds[k],v=shownValue(k,c),wide=!!fmt[k]||/^s\d$/.test(k),lock=blocked(k,c);
 return `<div aria-disabled="${!!lock}" class="line${lock?' locked':''}${wide?' wide':''}" data-row="${i}" data-setting="${k}">
   <b>${label}</b>${wide?'':`<input type="range" min="${a}" max="${b}" value="${v}" ${lock?'disabled':''} data-slider="${k}" aria-label="${label}">`}
   <div class="adjust"><button class="arrow" aria-label="减少${label}" data-cmd="prev:${k}">‹</button>
    <span class="value">${display(k,v,c)}</span><button class="arrow" aria-label="增加${label}" data-cmd="next:${k}">›</button></div>
 </div>`;
};
export function configPage(c,tab,fromGame){
 const [title,info,rows]=sections[tab];
 return `<section class="panel sheet settingsV2"><div class="sheethead split"><div class="row"><h2>手感调校</h2><span class="pill">${title}</span></div>${button('back',fromGame?'回到暂停':'返回训练场','B')}</div>
  <div class="panelgrid"><nav class="rail">${sections.map(([s],i)=>`<button class="${tab===i?'on':''}" data-cmd="tab:${i}">${s}</button>`).join('')}</nav>
  <div class="tabs"><p class="sub">${info}</p>${rows.map(([k,l],i)=>((k==='standardOptic'||k==='useOptic')?'<h3 class="lensbank">自定义 ADS 控制　·　'+(k==='standardOptic'?'普通档位':'高级倍率')+'</h3>':'')+row(k,l,c,i)).join('')}</div>
  <aside class="padbox"><b>实时输入</b><div id="notice" class="sub"></div><canvas width="536" height="490" id="meter"></canvas><div class="sub" id="reading"></div><div class="sub" id="keys"></div></aside></div>
  <div class="foot"><span>${key('LB')+key('RB')}切换分类</span><span>${key('↑ ↓')}选项</span><span>${key('← →')}微调</span><span>${key('RT')}按住加速</span><span class="spacer"></span><span>${fromGame?'训练设置下局生效':'自动保存到本机'}</span></div></section>`;
}
export function mapping(c){
 const m=layoutFor(c);
 return [['瞄准','aim','右键'],['开火','fire','左键'],['跳跃','hop','空格'],['下蹲 / 滑铲','slide','C / Ctrl'],['换弹','reload','R'],['切换武器','swap','Q'],['近战攻击','melee','F'],['切换射击模式','switchMode','B']].map(([l,p,k])=>[l,labelKey(m[p]),k]).concat([['移动 / 视角',fmt.stick[c.stick],'WASD / 鼠标'],['冲刺 / 开镜切倍率',labelKey(m.sprint||B.ls),'Shift'],['暂停','菜单键','Esc'],['回正视角','查看键','V']]);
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
 const st=lookStick(p,c),raw=axes(p,c,true);
 for(let i=0;i<2;i++){
  const x=61+i*146,y=60,k=i?'r':'l',isEye=i===1;
  ring(x,y,51,'#253b45',true);ring(x,y,51,'#577077');
  ring(x,y,51*(isEye?c.dead:c.moveDead)*.01,'#fc714960',true);
  line(x-51,y,x+51,y);line(x,y-51,x,y+51);
  const local=axes(p,c,isEye),pt=shape(local.x,local.y,0,0);
  ring(x+pt.x*51,y-pt.y*51,5,teal,true);
  if(isEye)ring(x+st.x*51,y-st.y*51,8,hot);
  label(i?'视角':'移动',x-12,16);const t=i?p.rt:p.lt;
  label(i?'RT':'LT',x-51,137);ctx.fillStyle='#2e434b';ctx.fillRect(x-23,128,74,8);ctx.fillStyle=teal;ctx.fillRect(x-23,128,74*t,8);
 }
 const category=document.querySelector('.rail .on')?.dataset.cmd,follow=category==='tab:5';
 const plateau=c.fullSpeed/10,axis=Math.max(6,Math.ceil(plateau*1.16));
 const cap=c.targetComp?c.adhere:0;
 const limit=v=>v<0?'整区':Number(v.toFixed(1))+'°/s';
 if(follow&&c.zoneModel){
  const half=!c.alc&&cutoff(c)>0;
  const ellipse=(a,b,color,partial=false)=>{
   ctx.beginPath();ctx.ellipse(61,195,a,b,0,partial?-Math.PI*.5:0,partial?Math.PI*.5:Math.PI*2);ctx.closePath();
   ctx.fillStyle=color+'1b';ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.stroke();ctx.lineWidth=1;
  };
  ellipse(48,44,'#6dcaff');ellipse(29.3,29,'#ffd36d');ellipse(13.52,23.53,c.alc?'#ff6864':'#83e8ae',half);
  label('蓝   停用额外转向',119,167,'#79cbff');label('黄   向内加速',119,197,'#ffda80');
  label(c.alc?'红   整区减速':half?'绿   右移过门槛':'绿   整区减速',119,226,c.alc?'#ff8682':'#96edba');
 }else if(follow){
  label('跟随曲线',9,163);
  label('上限 '+(cap/100).toFixed(2),187,163,teal);
  const end=9+250*plateau/axis;
  line(9,232,259,232);line(9,179,9,232);
  line(end,175,end,232,'#ffffff50');
  ctx.beginPath();ctx.moveTo(9,232);
  for(let i=1;i<=80;i++)ctx.lineTo(9+250*i/80,232-53*(cap?speedGain(axis*i/80,c.fullSpeed):0));
  ctx.lineWidth=2;ctx.strokeStyle=hot;ctx.stroke();ctx.lineWidth=1;
  ring(end,cap?179:232,4,teal,true);
  label(plateau.toFixed(1)+' m/s',clamp(end-20,14,199),211,teal);
 }else{
 line(9,232,259,232);line(9,156,9,232);line(9,232,259,156,'#ffffff25');
 let a=9,b=232;
 for(let n=1;n<=65;n++){
  const t=n/65,x=9+250*t,y=232-76*response(c,shape(t,0,c.dead/100,c.outer/100).r);
  line(a,b,x,y,hot);a=x;b=y;
 }
 const input=Math.hypot(raw.x,raw.y);
 ring(9+250*Math.min(input,1),232-76*Math.hypot(st.x,st.y),4,teal,true);
 label('响应曲线',20,171);
 }
 const rate=turnRate(c,{edge:true,x:1,y:0},0,9999).x,
 ads=turnRate(c,{edge:true,x:1,y:0},1,9999).x;
 document.getElementById('reading').innerHTML=`${p.source?(p.source==='XInput'&&step?'采样间隔 '+step.toFixed(1)+' ms':'手柄已连接'):'等待连接手柄'}<br>满杆腰射 ${+rate.toFixed(1)}°/s · 开镜 ${+ads.toFixed(1)}°/s<br>${optics[c.optic]} · ${curves[c.curve]} · 腰射 ${fov43(c)}°`;
 const d=describeScreen(c,innerWidth,innerHeight,devicePixelRatio);
 const keyInfo=follow&&c.zoneModel?(c.targetComp?'切半门槛　腰射 '+limit(cutoff(c))+' · 开镜 '+limit(cutoff(c,1))+'　/　系数上限 '+(cap/100).toFixed(2):'目标补偿已关闭，试跟时仍可看相对速度。'):follow?(c.targetComp?'相对速度（m/s）→ 跟随系数　'+paces.map(v=>v+' → '+gainText(speedGain(v,c.fullSpeed)*(cap/100),cap)).join('　'):'目标补偿已关闭，试跟时仍可看相对速度。'):category==='tab:8'
  ?'水平视角 '+d.horizontal.toFixed(1)+'° · 垂直 '+d.vertical.toFixed(1)+'° · 拉伸 '+d.stretch.toFixed(3)+'×'+(d.capped?' · 已限制像素数':'')
  :mapping(c).slice(0,6).map(([l,k])=>k+' '+l).join('　');
 const el=document.getElementById('keys');if(el.textContent!==keyInfo)el.textContent=keyInfo;
}
export function timing(c,ads,turns,ms){
 const key=ads?'trim'+c.optic:'scale';
 const speed=turnRate(c,{edge:true,x:1,y:0},ads?1:0,9999).x;
 const rate=360000*turns/Math.max(100,ms);
 const factor=Math.round(rate*c[key]/Math.max(.0001,speed)),scale=clamp(factor,...bounds[key]);
 return {key,scale,capped:scale!==factor,rate,percent:ads?scale/10:scale};
}

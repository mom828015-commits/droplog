import {options,optics,curves,bounds,layoutFor,actions,pads,B,defaults,lookStick,labelKey,clamp,shape,response,axes,turnRate,scopeFactor} from './controls.js';
import {drills,weapons,lengths,ranges,lives,paces} from './simulation.js';
import {solutions,ratios,scopeIndex,groups,zoomRatio,rawFov,fov43,describeScreen,allowed} from './sights.js';
import {bodyNames} from './anatomy.js';
import {weaponFor,basis} from './armory.js';
import {speedGain,gainText,cutoff,brakeWidth,amberWidth,zones} from './contact.js';

const on=['关闭','开启'],hold=['按住','切换'];
export const levels=['入门','标准','进阶','极限'],caps=[0,60,120,144,240,165,360];
export const fmt={
 turnModel:['旧版','分段'],preset:options,curve:curves,baseCurve:curves.slice(0,5),optic:optics,backupOptic:optics,weapon:weapons.map(w=>w.name),backup:weapons.map(w=>w.name),drill:drills.map(d=>d[0]),
 duration:lengths.map(t=>t?t+' 秒':'自由练习'),level:levels,life:lives.map(l=>l===999999?'无限':l?l+' HP':'项目默认'),
 distance:ranges.map(r=>r?r+' 米':'项目默认'),botStyle:['标准变向','缓速横移','多蹲跳','静止','加速变向'],
 toggle:hold,crouch:hold,stick:['默认','左撇子','经典布局','经典左撇子'],layout:['默认','进化 · 旧方案','肩键开火','肩键跳蹲','自定义','按键跳跃者','按键拳手','进化','忍者','右肩跳跃','掷弹兵 · 射击键'],
 quality:['省电','均衡','高清','超清'],fps:caps.map(v=>v?v+' FPS':'跟随显示器'),
 reticle:['动态','圆点','环形','十字'],accent:['薄荷绿','橙红','亮黄','玫红','本机准星'],modeTap:['按一下换弹','按住换弹'],
 device:['自动选择','XInput 1','XInput 2','XInput 3','XInput 4','USB / 蓝牙'],
 triggerMode:['无','默认','中','高','最大','自定义'],baseDead:['无','小','大'],moveZone:['小','大','无','自定义'],
 wideSettings:['显示说明','整页列表'],mouseInvert:on,mix:['专注','均衡','轻声'],mono:on,dynamic:on,autoReload:on,autoNext:on,shotDisplay:on,useOptic:on,invert:['关闭','反转'],record:on,alc:on,targetComp:on,meleeComp:on,standardOptic:on,
 zoneModel:['2.2 跟随对照','三区 · 按档位'],compStyle:['PC · 0.30','主机训练','跨平台训练','轻量','自定义'],assistGuide:['关闭','显示范围','范围和读数'],grip:['标准','首发练习','空弹匣练习'],
 scopeMode:['录像标定','屏幕速度一致','转角一致','按标称倍率','旧版相对 1×'],body:bodyNames,outfit:['白色训练服','分片护甲','紫金训练服','赤铜靶机'],alt:['基础','备用'],backupAlt:['基础','备用'],magLevel:['基础','白','蓝','紫'],barrel:['无','白','蓝','紫'],
 aspect:ratios,res:solutions.map(([w,h])=>w>0?w+' × '+h:w===0?'跟随窗口':'自定义'),fit:['拉伸铺满','保持比例','居中原大'],fovType:['游戏菜单','实际 4∶3 角度'],
 autoSprint:on,sprintHold:['按一下','按住'],assistHip:on,assistAds:on,assistHighHip:on,assistHighAds:on,responseCal:on,stickGuide:on,preview:on,smoothing:on,scatter:['正常随机','仅中心走势'],hpLabel:on,barrelHeat:on,coaching:on,opticTracking:on,
 stance:['自然','蹲下','反复蹲起','站立不动'],drawTrace:on,calibrated:on
};
for(const k of actions)fmt['bind_'+k]=pads.map(s=>s.toUpperCase());
const suf=k=>(k.startsWith('sfx')||k==='pointerSpeed'||k==='mouseAds')?'%':k==='fov'?'°':k==='hipReach'?' m':/delay|ramp/.test(k)?' ms':/^(a?(yaw|pitch|extraY?))$/.test(k)?'°/s':/^(?:dead|outer|moveDead|trigger|assist|adhere|kick|spread|volume|speed|scale|ascale|mouse|vertical|verticalAds|bubble|vibrate|cal25|cal50|cal75)$/.test(k)?'%':'';
export function display(k,v,c){
 if(c&&k.startsWith('bind_'))return labelKey(layoutFor(c)[k.slice(5)]);
 if(c&&(k==='alt'||k==='backupAlt')){
  const w=weapons[k==='alt'?c.weapon:c.backup];
  return !w.alt?'无备用模式':v?w.alt:w.mode;
 }
 if(c&&k==='res'&&c.aspect===8)return c.width+' × '+c.height;
 if(k==='cutoffScale'||k==='alcWidth')return v+'%';
 if(k==='near'||k==='zoneNear')return (v/10).toFixed(1)+' m';
 if(k==='fullSpeed')return (v/10).toFixed(1)+' m/s';
 if(k==='adhere')return (v/100).toFixed(2);
 if(k==='accent'&&v===4&&c)return '#'+c.sightRGB.toString(16).padStart(6,'0').toUpperCase();
 if(k==='aim'||k==='zoom'||k==='look'||/^s\d$/.test(k))return ['', '极低','低','预设','高','很高','超高','极高','疯狂'][v]+' ('+v+')';
 if(k==='preset'&&c?.preset===4&&!c.alc)return c.look+'–'+c.zoom+' '+curves[c.baseCurve]+(c.useOptic?' · 分镜':'');
 if(k==='vibrate'&&v===0)return '关闭';
 if(c&&k==='fov'&&c.fovFine)return +(c.fov+c.fovFine*.001).toFixed(3)+'°';
 if(/delay|ramp/.test(k))return +(v/10).toFixed(1)+'%';
 if(/^o\d$/.test(k))return (v/100).toFixed(!Number.isInteger(v)?3:v%10===0?1:2);
 return fmt[k]?.[v]??v+suf(k);
}
const scopeLabel=i=>i===0?'1× 光学缩放 / 瞄具':i===7?'希尔被动':groups[i]+' 光学缩放';
export const sections=[
 ['控制器','设置视角灵敏度、响应曲线与按键。自定义视角控制优先于普通档位。',[
  ['@branch:2','按键布局…'],['stick','摇杆布局'],['modeTap','互动 / 装填按钮'],['crouch','蹲下按钮'],['toggle','瞄准按钮'],['vibrate','振动'],['triggerMode','扳机键盲区'],['pointerSpeed','菜单指针速度'],
  ['look','视线灵敏度'],['zoom','视线灵敏度 (ADS)'],['@scopes:0','每项视觉设置…'],['baseCurve','响应曲线'],['baseDead','视野死角'],['moveZone','移动死角'],['invert','反向视角'],['@branch:3','高级视角控制…'],
  ['@profile','同步本机手感'],['preset','手感预设'],['trigger','扳机激活位置'],['moveDead','移动激活位置'],['autoSprint','自动冲刺'],['sprintHold','冲刺按钮'],['@branch:1','校准与方案…']
 ]],
 ['校准与方案','分别校准腰射与开镜转速。摇杆中心偏移按设备槽位保存。',[
  ['device','控制器来源'],['@center','摇杆中心校准'],['@probe','摇杆回中检测'],['@gate','摇杆行程检测'],['@zero','清除当前中心校准'],['turnModel','满杆转向'],['@spin','空场试转'],['@stops','定角急停'],['@film:0','用靶场录像测转速'],['@turn','整圈计时校准'],['@audit','核对各镜转速'],['@trimzero','重置当前瞄具校正'],['scale','腰射速度校正'],['ascale','开镜速度校正'],['vertical','腰射纵向校正'],['verticalAds','开镜纵向校正'],
  ['responseCal','分段手感校正'],['cal25','微调 · 输出 25%'],['cal50','中段 · 输出 50%'],['cal75','大转身 · 输出 75%'],['@save','保存到个人方案'],['@load','切换个人方案'],['@reset','恢复训练器默认设置']
 ]],
 ['按键布局','自定义按键或选择预设。瞄准时使用冲刺键切换倍率。',[
  ['@bindwizard','用手柄依次录入按键'],['layout','按键布局'],...actions.map((k,i)=>['bind_'+k,['瞄准','开火','跳跃','蹲下 / 滑铲','装填弹药','切换武器','冲刺 / 切换倍率','近战攻击','切换射击模式'][i]]),['@help','按键说明']
 ]],
 ['高级视角控制','高级视角控制单独保存。关闭后恢复普通灵敏度。',[
  ['alc','自定义视角控制'],['dead','死角'],['outer','外部阈值'],['expo','响应曲线'],['@scopes:1','每项视觉设置…'],['yaw','左右移动速度'],['pitch','上下移动速度'],['extra','转向额外左右移动'],['extraY','转向额外上下移动'],['ramp','转向启动时间'],['delay','转向启动延迟'],
  ['ayaw','ADS 左右移动速度'],['apitch','ADS 上下移动速度'],['aextra','ADS 转向额外左右移动'],['aextraY','ADS 转向额外上下移动'],['aramp','ADS 转向启动时间'],['adelay','ADS 转向启动延迟'],['targetComp','目标补偿'],['meleeComp','近战目标补偿'],['@branch:5','目标补偿训练参数…']
 ]],
 ['瞄准镜','普通分镜调整档位，高级分镜调整倍率。两套参数独立保存。',[
  ['optic','当前瞄准镜'],['@scopes:0','普通分镜…'],['@scopes:1','高级分镜…'],['@spin','空场试转'],['@audit','核对各镜转速'],['@film:1','用靶场录像测转速'],['@ads','单镜整圈计时'],['scopeMode','镜间换算'],['standardOptic','每个光学变焦等级的 ADS 灵敏度'],...groups.map((s,i)=>['s'+i,scopeLabel(i)]),
  ['useOptic','每个光学变焦等级的 ADS 灵敏度'],...groups.map((s,i)=>['o'+i,scopeLabel(i)])
 ]],
 ['目标补偿','蓝圈抑制额外转向，黄圈向内加速，内圈减速。仅对训练场人形靶生效。',[
  ['targetComp','目标补偿'],['zoneModel','补偿模型'],['compStyle','训练预设'],['@orbit','绕靶对照 · 标准与 ALC'],['@zoneBench','补偿校验 · 定速横移'],['@pace','横移试跟 · 不计成绩'],['assistGuide','气泡可视化'],['stickGuide','训练时显示摇杆'],
  ['cutoffScale','半区角速度门槛（估算）'],['fullSpeed','相对速度满效值（估算）'],['assist','内圈减速强度'],['adhere','加速 / 跟随系数上限'],['bubble','范围尺寸'],['alcWidth','ALC 腰射减速区宽度'],['zoneNear','三区近距离截止'],['near','2.2 对照近距离截止'],['hipReach','腰射最远距离'],['meleeComp','近战目标补偿'],
  ['assistHip','低倍镜 · 腰射补偿'],['assistAds','低倍镜 · 开镜补偿'],['assistHighHip','狙击镜 · 腰射补偿'],['assistHighAds','狙击镜 · 开镜补偿许可']
 ]],
 ['武器与弹道','武器库提供射击模式、后坐轨迹与弹道数据。切换倍率不改变弹道。',[
  ['@armory','打开武器库'],['@recommend','恢复按项目推荐主武器'],['weapon','主武器'],['alt','开火模式'],['optic','主武器瞄具'],['backup','副武器'],['backupAlt','副武器模式'],['backupOptic','副武器瞄具'],['magLevel','扩容弹匣 / 散热'],['barrel','枪管稳定器'],['kick','后坐力'],['spread','散布'],['smoothing','移动追枪时缓和后坐'],['scatter','射击随机性'],['calibrated','使用个人描点'],['@trace','从靶场截图校准'],['drawTrace','弹着图显示参考走势'],['autoReload','空仓自动换弹']
 ]],
 ['靶场','调整靶型、动作和起始距离。人形靶按部位判定，圆靶不启用目标补偿。',[
  ['drill','训练项目'],['level','难度'],['duration','训练时间'],['body','移动靶体型'],['outfit','训练服'], ['distance','靶距'],['speed','移动速度'],['botStyle','移动方式'],['stance','姿态'],['life','生命值'],['hpLabel','目标血条'],['shotDisplay','伤害数字'],['autoNext','结束后自动再练'],['record','本机保存成绩'],['@history','查看训练记录']
 ]],
 ['视频','调整训练画面的比例和渲染质量。桌面分辨率保持不变。',[
  ['@full','切换全屏'],['aspect','纵横比'],['res','分辨率'],['@resolution','输入自定义分辨率'],['fit','显示缩放'],['fov','视野（FOV）'],['fovType','视野数值来源'],['fps','帧率上限'],['quality','画面质量'],['dynamic','动态分辨率'],['reticle','准星形状'],['accent','准星颜色'],['mouse','鼠标速度'],['wideSettings','设置页布局'],['@tab:9','调整音频…']
 ]],
 ['音频','仅控制训练器音频。分项音量设为 0 时静音。',[
  ['@soundBank','离线声源'],['volume','主音量'],['mix','混音模式'],['mono','单声道音频'],
  ['sfxGun','武器音量'],['sfxGear','换弹与开镜'],['@listen:gun','试听当前武器'],
  ['sfxHit','命中与破盾'],['@listen:hit','试听命中反馈'],
  ['sfxFoot','目标脚步声'],['sfxSelf','自身移动声'],['@listen:foot','试听左右脚步'],
  ['sfxMenu','菜单与倒计时']
 ]],
 ['鼠标/键盘','键鼠可用于常规训练。猎杀专项仅统计手柄输入。',[
  ['mouse','鼠标灵敏度'],['mouseAds','鼠标灵敏度 (ADS)'],['mouseInvert','反转鼠标'],['toggle','瞄准按钮'],['crouch','蹲下按钮'],['autoSprint','自动冲刺'],['modeTap','互动 / 装填按钮'],['reticle','准星形状'],['accent','准星颜色'],['@help','按键说明']
 ]]
];
const advanced=['dead','outer','expo','yaw','pitch','extra','extraY','delay','ramp','ayaw','apitch','aextra','aextraY','adelay','aramp'];
export function blocked(k,c){
 if(k==='near'&&c.zoneModel)return '仅在 2.2 跟随对照中使用';
 if((k==='cutoffScale'||k==='zoneNear')&&!c.zoneModel)return '请选择三区模型';
 if(k==='alcWidth'&&(!c.zoneModel||!c.alc))return '仅供高级视角控制的三区模型使用。';
 if(k==='cutoffScale'&&c.alc)return 'ALC 使用完整减速区，此项仅适用于标准档。';
 if(advanced.includes(k)&&!c.alc)return '需开启「自定义视角控制」。';
 if((['look','zoom','baseCurve','baseDead','standardOptic'].includes(k)||/^s\d$/.test(k))&&c.alc)return '关闭「自定义视角控制」后可调整普通档位。';
 if(k==='moveDead'&&c.moveZone!==3)return '将「移动死角」设为「自定义」后可调整。';
 if(k==='trigger'&&c.triggerMode!==5)return '将「扳机键盲区」设为「自定义」后可调整。';
 if(/^s\d$/.test(k)&&!c.standardOptic)return '需开启普通分镜。';
 if(/^o\d$/.test(k)&&!c.useOptic)return '需开启高级分镜。';
 if(k==='zoom'&&c.standardOptic)return '普通分镜已启用，全局 ADS 档位暂不生效。';
 if(/^cal\d/.test(k)&&!c.responseCal)return '需开启「分段手感校正」。';
 if(k==='alt'&&!weapons[c.weapon].alt||k==='backupAlt'&&!weapons[c.backup].alt)return '当前武器仅支持一种射击模式。';
 if(k==='res'&&(c.aspect===0||c.aspect===8))return c.aspect===0?'选择固定纵横比后可调整分辨率。':'可通过「输入自定义分辨率」设置画面尺寸。';
 if(k==='outfit'&&c.body===4)return '旧版机甲使用固定外观';
 if(k==='barrel'&&!weaponFor({...c,barrel:1}).barrel)return '当前主武器不支持枪管稳定器。';
 return '';
}
// Contextual help is generated from the effective configuration, including disabled states.
const fieldHelp={
 '@branch:2':'选择按键预设或为单个动作改键。分配已占用的按键会交换两个动作。',
 '@branch:3':'分别设置腰射与开镜的基础转速、额外转向和加速时间。',
 '@branch:1':'校准摇杆中心、腰射转速和单镜转速，或管理个人方案。',
 '@branch:5':'配置目标补偿的生效范围、相对速度和角速度门槛。',
 '@profile':'对照本机设置。可单次应用或启动时跟随。保留键位与校准，支持撤销。',
 '@probe':'静置两秒，按四个方向推杆后松手。查看中心偏差、静置抖动与回摆峰值。不会改动校准。',
 '@center':'平放手柄并松开双杆。中心偏移按手柄槽位独立保存。',
 '@gate':'贴住外圈慢转两圈，检查能否推满。内半圈响应不变，完成后可选择应用校正。',
 '@zero':'清除本槽位的中心偏移。仅当中心发生变化时清除对应的外圈校正。',
 '@stops':'练习一次推杆停到目标角度。按 X 对照收杆时机，完成 12 杆后可逐杆复盘或单练选中的角度。',
 '@spin':'水平转过 45°、90° 或 180° 后回中，显示偏差。持续满杆可测匀速圈。',
 '@turn':'按完整圈数和总用时校准。腰射与开镜可分别测量。',
 '@audit':'对比各瞄具在 25%、50% 和满杆输入下的水平转速。',
 '@ads':'仅校准当前瞄具和倍率。变倍镜的不同倍率分别保存。',
 '@save':'保存按键、视角、分镜、准星和补偿参数。摇杆中心按设备另存。',
 '@load':'载入个人方案。当前项目、武器、音频和分辨率保持不变。',
 '@reset':'恢复默认配置并清除配枪记忆。保留训练记录、个人方案、摇杆中心和弹孔描点。',
 '@bindwizard':'逐项录入控制器按键。完成后可核对全部映射再应用。',
 '@help':'查看当前按键映射和菜单快捷键。',
 '@pace':'15 米横移靶每 4 秒切换速度。用于对照相对速度变化，不计分。',
 '@zoneBench':'定速跟靶 12 秒。可切换当前方案、标准 4–2、4–3、同速整区和关闭补偿。',
 '@orbit':'对比标准档与 ALC 的减速区域。测试配置仅在本次绕靶时生效。',
 '@armory':'查看武器参数、瞄具兼容性、后坐轨迹和弹道参考。',
 '@recommend':'主武器随训练项目切换。手动选择主武器后停止自动切换。',
 '@trace':'按射击顺序标记弹孔，校正当前武器和模式的后坐轨迹。仅保存角度。',
 '@history':'查看最近 120 次常规训练记录。专项成绩在「猎杀专项」中查看。',
 '@full':'切换窗口与全屏显示。快捷键 F11。',
 '@resolution':'自定义内部渲染尺寸。系统桌面分辨率保持不变。',
 '@tab:9':'设置混音和分项音量，试听当前武器、命中反馈及目标脚步。',
 stick:'调整移动和视角在左右摇杆上的分配。按键布局独立设置。',
 modeTap:'控制轻按或按住换弹。按住模式需持续按键约 260 ms。',
 crouch:'按住时松键起身。切换模式下再次按键起身。',
 toggle:'按住时松键退出瞄准。切换模式下再次按键退出瞄准。',
 vibrate:'调整开火振动强度。需要设备和驱动支持，不控制自适应扳机阻力。',
 pointerSpeed:'右杆移动设置指针。按 A 选择，按住 A 拖动滑块。十字键逐项调整。',
 baseCurve:'控制摇杆推量与视角转速的关系。线性模式下基础输出随推量等比例变化。',
 invert:'反转手柄视角的垂直方向。鼠标反转单独设置。',
 preset:'应用一组灵敏度、曲线和分镜参数。切换前可在「校准与方案」保存当前设置。',
 autoSprint:'前推移动杆超过 80% 时自动冲刺。瞄准与蹲伏会影响移动速度。',
 sprintHold:'设置冲刺键为按住或轻按。使用变倍镜瞄准时，该键切换倍率。',
 device:'按输入接口或设备槽位选择手柄。切换后载入对应的摇杆中心校准。',
 scale:'按比例校正腰射水平和垂直转速。100% 保持原转速。',
 ascale:'按比例校正所有开镜转速。单个瞄具的误差可用「单镜整圈计时」校正。',
 vertical:'仅校正腰射垂直转速，水平转速保持不变。',
 verticalAds:'仅校正开镜垂直转速，水平转速保持不变。',
 turnModel:'标准档分三段加速，退镜后从腰射基础速度起转。高级视角用直线加速。旧版转速跟随镜头动画。',
 responseCal:'在 25%、50%、75% 三处分别校正摇杆响应，满杆端点保持不变。',
 layout:'切换控制器按键布局。手动调整单个按键时自动切换为自定义布局。',
 expo:'数值越高，小幅推杆时的基础转速越低。0 对应线性响应。',
 yaw:'腰射时的水平基础转速，单位为度每秒。额外转向单独计算。',
 pitch:'腰射时的垂直基础转速，单位为度每秒。额外转向单独计算。',
 ayaw:'开镜时的水平基础转速，实际转速还受瞄具和校准值影响。',
 apitch:'开镜时的垂直基础转速，实际转速还受瞄具和校准值影响。',
 extra:'腰射满杆时附加的水平转速。进入蓝色区域后，三区模型停用额外转向。',
 extraY:'腰射满杆时附加的垂直转速。设为 0 可取消此项加速。',
 aextra:'开镜满杆时附加的水平转速。录像标定模式下独立换算。',
 aextraY:'开镜满杆时附加的垂直转速。设为 0 可取消此项加速。',
 meleeComp:'仅在近战动作期间对有效目标启用近战补偿，与枪械补偿独立设置。',
 targetComp:'仅对手柄输入和有效人形靶生效。圆靶及纯键鼠输入不参与补偿。',
 zoneModel:'三区模型分别计算额外转向抑制、向内加速和减速。2.2 模式用于跟随对照。',
 assistGuide:'显示补偿范围和实时读数。蓝色抑制额外转向，黄色向内加速，绿色或红色减速。',
 stickGuide:'训练画面显示双杆输入，便于对照推量和移动方向。',
 cutoffScale:'以对应灵敏度档位的角速度为基准。调低百分比可提前切换至半区减速。',
 alcWidth:'ALC 腰射水平宽度。常规 100%，录像对照 230%。黄区可随之扩宽，蓝区和开镜稳定后不变。',
 bubble:'按比例调整目标周围的补偿区域。命中判定范围保持不变。',
 hipReach:'腰射补偿的最远距离，接近上限时强度逐渐衰减。',
 assistHip:'控制低倍镜和机瞄在腰射状态下的目标补偿。',
 assistAds:'控制低倍镜和机瞄在开镜状态下的目标补偿。',
 assistHighHip:'控制装备狙击镜时的腰射补偿。',
 assistHighAds:'保留本机高倍镜补偿设置。狙击镜完全开镜后，训练模型停用补偿。',
 alt:'切换主武器的射击模式或练习变体。可用模式取决于武器。',
 backup:'选择训练中的副武器。主副武器分别保存瞄具设置。',
 backupAlt:'切换副武器的射击模式或练习变体。',
 backupOptic:'仅显示副武器支持的瞄具及倍率。',
 magLevel:'为适用武器设置弹匣或散热等级。固定容量武器不受影响。',
 barrel:'调整适用武器的枪管稳定器等级，影响后坐幅度。',
 kick:'调整后坐幅度。100% 使用当前训练模型或个人描点的原始幅度。',
 spread:'调整弹着散布。与后坐幅度分开计算。',
 smoothing:'按水平转速渐进缓和连射后坐。只推移动杆或只向下压枪不会触发。',
 scatter:'正常随机包含散布和后坐波动。仅中心走势适合对照连续射击轨迹。',
 calibrated:'优先使用当前武器和射击模式的个人描点。缺失部分沿用内置轨迹。',
 drawTrace:'在弹着图中叠加参考轨迹，便于比较实际弹着与后坐方向。',
 autoReload:'弹匣耗尽后自动换弹。关闭后需手动装填。',
 drill:'切换常规训练项目。猎杀专项单独计分。',
 level:'调整常规训练难度。猎杀专项使用独立的五档难度。',
 duration:'设置单轮时长。自由练习可在暂停菜单手动结算。',
 body:'更换移动靶体型，命中区域随体型调整。圆靶不受影响。',
 outfit:'仅改变人形靶外观。命中区域、移动方式和得分规则保持不变。',
 distance:'设置训练起始距离。移动过程中，实际距离随双方位置变化。',
 speed:'以项目默认移动速度为基准。100% 使用原速。',
 botStyle:'设置目标的变向、横移或静止方式。',
 stance:'设置人形靶的站立和蹲伏动作。圆靶不受影响。',
 life:'设置目标耐久。有限生命值的人形靶超过 100 点的部分计为护盾。',
 hpLabel:'在训练画面显示目标剩余生命值。',
 shotDisplay:'命中时显示伤害数值。关闭显示仍会统计伤害。',
 autoNext:'常规训练结算后约 7.5 秒自动开始下一轮。',
 record:'将训练成绩保存到本机。关闭后不再写入新成绩，已有记录保留。',
 aspect:'设置训练画面的纵横比。显示缩放决定是否拉伸或保留黑边。',
 res:'选择当前纵横比下的训练分辨率。不会更改系统桌面分辨率。',
 fit:'拉伸铺满会改变画面比例。保持比例会在多余区域显示黑边。',
 fps:'设置训练画面的帧率上限。实际帧率取决于设备性能和刷新率。',
 quality:'调整内部渲染精度。降低画质可减少显卡负载。',
 dynamic:'帧率持续下降时降低内部渲染分辨率，保持转速和准星位置不变。',
 reticle:'设置训练准星的形状。瞄具分划由所选瞄具决定。',
 accent:'设置准星颜色。读取本机设置后可使用导入的准星颜色。',
 mouse:'设置鼠标转向灵敏度。开镜倍率可在「鼠标/键盘」单独调整。',
 wideSettings:'按 Y 切换说明栏。窄窗口自动隐藏右侧说明。',
 mouseAds:'按比例调整鼠标开镜灵敏度，手柄 ADS 档位保持不变。',
 mouseInvert:'反转鼠标视角的垂直方向。手柄反转单独设置。',
 volume:'控制训练器总音量。0 为静音，系统音量保持不变。',
 mix:'仅适用于训练音效。专注优先保留脚步，均衡突出枪声，轻声降低响度。',
 mono:'开启后左右声道输出相同。训练听声定位时请关闭。',
 sfxGun:'控制开火声和低弹量提示音。试听使用当前武器和射击模式。',
 sfxGear:'控制换弹、上膛、开镜、切换倍率和收枪的音量。',
 sfxFoot:'目标脚步音量随距离和方位变化。试听按从左到右的顺序播放。',
 sfxSelf:'控制自身脚步、起跳、落地和滑铲的音量。',
 sfxHit:'控制护盾命中、破盾、躯干命中、爆头和击倒提示音。',
 sfxMenu:'仅适用于训练音效。控制菜单、倒计时和结算提示音。',
 '@soundBank':'按事件导入本机 WAV，缺失时静音。也可手动启用脉场训练音效。',
 '@listen:foot':'按顺序试听可用的脚步声。单声道开启时左右声道相同。',
 '@listen:hit':'按护盾命中、破盾、躯干命中、爆头和击倒的顺序播放。'
};
export function describe(c,k){
 const lock=blocked(k,c);
 if(lock)return lock;
 if(k.startsWith('@film:'))return '选取水平满杆匀速转动的录像片段。仅在本机测量，确认后应用校正值。';
 if(k.startsWith('bind_'))return '当前按键为 '+labelKey(layoutFor(c)[k.slice(5)])+'。选择已分配的按键会交换两个动作。';
 if(k==='@scopes:0'||k==='standardOptic')return '普通分镜按 1 至 8 档设置。关闭后使用全局 ADS 档位。';
 if(k==='@scopes:1'||k==='useOptic')return '高级分镜按倍率调整 ADS 转速。关闭自定义视角控制后，已启用的倍率仍生效。';
 if(k==='alc')return c.alc?
  (!c.yaw&&!c.extra&&!c.ayaw&&!c.aextra?'水平转速均为 0。请设置基础转速，或关闭自定义视角控制。':'使用高级转速和响应曲线。关闭后恢复普通档位，保留高级参数。'):
  '当前使用普通灵敏度。'+(c.useOptic?'高级分镜倍率仍生效。':'开启后可分别调整各方向的转速和加速。');
 if(k==='layout'&&c.layout===10)return '掷弹兵布局仅映射射击和移动操作。训练场未提供投掷物。';
 if(k==='look'||k==='zoom'||/^s\d$/.test(k)){
  if(k==='s7')return '仅保存希尔被动档位，不参与枪械转速换算。';
  const name=k==='look'?'腰射':k==='zoom'?'开镜':groups[+k[1]];
  return name+'使用 '+c[k]+' 档。'+(c[k]===8?'训练模型中，8 档转速与 7 档相同，目标补偿关闭。':k==='look'?'调整水平和垂直基础转速。':'实际开镜转速还受瞄具和校正值影响。');
 }
 if(/^o\d$/.test(k)){
  if(k==='o7')return '仅保存希尔被动倍率，不参与枪械转速换算。';
  const i=+k[1],matching=scopeIndex[c.optic]===i;
  return groups[i]+' 的 ADS 系数为 '+(c[k]/100).toFixed(Number.isInteger(c[k])?2:3)+'。'+(matching?'当前瞄具使用该系数。':'仅对该倍率组生效。');
 }
 if(k==='scopeMode')return [
  '按录像标定换算，分镜倍率仅作用于基础开镜转速。额外转向单独计算。',
  '按画面实际放大比例反向缩放转速，使视野中心的相对移动速度接近一致。',
  '各镜使用相同的角速度基准，仍应用分镜倍率和单镜校正。',
  '按标称倍率的倒数缩放开镜转速。',
  '以 1× 的实际变焦比为参照，保留旧版镜间换算方式。'
 ][c.scopeMode];
 if(k==='optic')return '所属倍率组 '+groups[scopeIndex[c.optic]]+'。当前画面放大 '+zoomRatio(c).toFixed(2)+' 倍。';
 if(k==='@trimzero')return optics[c.optic]+' 的转速校正为 '+(c['trim'+c.optic]/10).toFixed(1)+'%。重置仅影响当前倍率。';
 if(k==='triggerMode'||k==='trigger')return '扳机行程超过 '+c.trigger+'% 时触发。数值越低，触发所需行程越短。';
 if(k==='moveZone'||k==='moveDead')return '移动杆中心 '+c.moveDead+'% 为死区。调高可减少静止时的漂移。';
 if(k==='baseDead'||k==='dead')return '视角杆中心 '+c.dead+'% 为死区。调低可识别更小的推杆动作。';
 if(k==='outer')return '摇杆推量达到 '+(100-c.outer)+'% 时输出最大基础转速，额外转向另计。';
 if(/^(a?delay|a?ramp)$/.test(k))return c[k]+' ms。'+(k.endsWith('delay')?'达到外部阈值后，等待该时长再开始额外加速。':'额外转速从 0 增至最大值所需的时间。');
 if(/^cal\d+$/.test(k))return '将 '+k.slice(3)+'% 响应点的输出按 '+c[k]+'% 缩放。相邻区间平滑过渡。';
 if(k==='compStyle')return '减速强度 '+c.assist+'%，系数上限 '+(c.adhere*.01).toFixed(2)+'。切换训练预设会保留两项速度门槛。';
 if(k==='fullSpeed')return (c.zoneModel?'该轴相对速度达到 ':'相对速度达到 ')+(c.fullSpeed/10).toFixed(1)+' m/s 时，速度权重达到上限。减速区切换另按角速度计算。';
 if(k==='near'||k==='zoneNear')return '距离不超过 '+(c[k]/10).toFixed(1)+' 米时停用补偿。仅作用于当前模型。';
 if(k==='adhere')return c.zoneModel?'分轴限制向内加速。0.30 表示该轴基础转速最多增加 30%，再计算减速。松杆即停止加速。':'跟随系数上限。实际值随相对速度和距离变化。';
 if(k==='assist')return !c.zoneModel?'控制跟随对照模式下的减速幅度。':c.alc?'ALC 在整个内圈减速，强度由此项设置。':'标准档达到角速度门槛后，仅保留目标一侧的减速区域。';
 if(k==='fov'||k==='fovType')return '4∶3 水平视野 '+fov43(c)+'°。开镜换算采用 '+Number(rawFov(c).toFixed(3))+'°。';
 if(k==='weapon')return weapons[c.weapon].code+'　·　'+basis(weaponFor(c),c);
 if(k==='@listen:gun')return '试听 '+weaponFor(c).label+' 的当前射击模式。音量由主音量与武器音量共同控制。';
 return fieldHelp[k]||'';
}


export const key=(s,round=false)=>`<span class="key${round?' round':''}">${s}</span>`;
export function button(cmd,text,icon='',main=false){
 return `<button class="${main?'mainbtn':'smallbtn'}" data-cmd="${cmd}"><span>${icon?key(icon,icon.length===1):''}${text}</span>${main?'<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>':''}</button>`;
}
export const shownValue=(k,c)=>advanced.includes(k)&&!c.alc?c['custom_'+k]:c[k];
// Two views of the same controller state. The ordinary tier bank and the
// advanced multiplier bank never share a switch or overwrite each other.
export const tabOrder=[7,6,10,0,2,3,4,5,1,8,9];
const families=[
 ['游戏设置',[7,6]],['鼠标/键盘',[10]],['控制器',[0,2,3,4,5,1]],['视频',[8]],['音频',[9]]
];
export function visibleSettings(tab,bank=-1){
 const rows=sections[tab][2];
 if(tab!==4||bank<0)return rows;
 if(bank===1)return rows.filter(([k])=>k==='useOptic'||/^o\d$/.test(k));
 return [['look','视线灵敏度'],['zoom','视线灵敏度 (ADS)'],...rows.filter(([k])=>k==='standardOptic'||/^s\d$/.test(k))];
}
const dividers=[
 {'look':'移动 / 瞄准','@profile':'个人设置','autoSprint':'冲刺与移动'},
 {'@spin':'转速校准','scale':'手感微调','responseCal':'响应曲线校正','@save':'个人方案'},
 {bind_aim:'按键分配'},
 {dead:'', '@scopes:1':'',yaw:'',ayaw:'',targetComp:'目标补偿'},
 {standardOptic:'自定义 ADS 控制',useOptic:'自定义 ADS 控制','@scopes:0':'分镜设置','scopeMode':'校准'},
 {'@orbit':'训练对照',cutoffScale:'范围与速度',assistHip:'镜头开关'},
 {weapon:'主武器',backup:'副武器',magLevel:'配件与弹道'},
 {body:'训练目标',hpLabel:'反馈与成绩'},
 {fov:'视野',fps:'性能',reticle:'准星'},
 {sfxGun:'效果音量',sfxFoot:'走位与提示'},
 {toggle:'按键操作',reticle:'准星'}
];
const tickKeys=new Set(['look','zoom','triggerMode','baseCurve','baseDead','curve','level','stick','quality','sprintHold','vibrate','magLevel','barrel','mix','compStyle','reticle','accent']);
const steps=k=>k==='vibrate'?5:bounds[k][1]-bounds[k][0]+1;
export const meterValue=(k,n)=>Math.max(0,Math.min(100,(n-bounds[k][0])*100/(bounds[k][1]-bounds[k][0])));
export const isTier=k=>['look','zoom'].includes(k)||/^s\d$/.test(k);
export const numericFactor=k=>/^o\d$/.test(k)?100:/ramp|delay/.test(k)||['near','zoneNear','fullSpeed'].includes(k)?10:k==='adhere'?100:1;
export const valueStep=k=>k==='vibrate'?25:/^o\d$/.test(k)?10:1;
const refTick={dead:15,outer:2,expo:10,yaw:160,pitch:120,extra:132,extraY:0,ramp:300,delay:0,ayaw:110,apitch:75,aextra:30,aextraY:30,aramp:1000,adelay:250};
export function syncRow(el,k,v,c){
 const lock=blocked(k,c);
 el.classList.toggle('locked',!!lock);el.setAttribute('aria-disabled',!!lock);
 const label=el.querySelector('.value');
 if(label)label.textContent=display(k,v,c);
 const r=el.querySelector('input[type=range]');
 if(r){r.value=v;r.disabled=!!lock}
 el.style.setProperty('--pct',meterValue(k,v)+'%');
 for(const node of el.querySelectorAll('[data-chosen]')){
  const yes=+node.dataset.chosen===v;
  node.classList.toggle('lit',yes);node.setAttribute('aria-pressed',yes);
 }
 for(const p of el.querySelectorAll('[data-meter-notch]'))p.classList.toggle('lit',+p.dataset.meterNotch===(k==='vibrate'?Math.round(v/25):v-bounds[k][0]));
 for(const b of el.querySelectorAll('button'))b.disabled=!!lock;
}
function dataRow(k,label,c,i){
 if(k[0]==='@')return `<button type="button" class="line action" data-row="${i}" data-cmd="${k.slice(1)}"><b>${label}</b><span aria-hidden="true">›</span></button>`;
 const [min,max]=bounds[k],v=shownValue(k,c),locked=!!blocked(k,c),off=locked?' disabled':'';
 const binary=min===0&&max===1&&fmt[k]?.length===2;
 const choice=binary||!!fmt[k]||isTier(k)||k==='vibrate',notch=choice&&!binary&&(tickKeys.has(k)||isTier(k));
 const ref=/^o\d$/.test(k)?100:refTick[k]??defaults[k];
 const caption=display(k,v,c);
 const arr=dir=>`<button type="button" class="chev ${dir>0?'right':'left'}" aria-label="${dir>0?'增加':'减少'}${label}" data-cmd="${dir>0?'next':'prev'}:${k}"${off}><i></i></button>`;
 const unit=binary?`<div class="choicePair">${fmt[k].map((name,n)=>`<button type="button" data-cmd="pick:${k}:${n}" data-chosen="${n}" aria-label="${label} ${name}" aria-pressed="${v===n}" class="${v===n?'lit':''}"${off}>${name}</button>`).join('')}</div>`:
 choice?`<div class="choiceStrip">${arr(-1)}<button type="button" aria-label="${label}" data-cmd="next:${k}" class="currentChoice"${off}><span class="value">${caption}</span>${notch?`<span class="notches">${Array.from({length:steps(k)},(_,j)=>`<i data-meter-notch="${j}" class="${(k==='vibrate'?Math.round(v/25):v-min)===j?'lit':''}"></i>`).join('')}</span>`:''}</button>${arr(1)}</div>`:
 `<div class="analog"><label class="track" style="--reference:${meterValue(k,ref)}%"><input type="range" min="${min}" max="${max}" value="${v}" step="${/^o\d$/.test(k)?.1:1}" aria-label="${label}" data-slider="${k}"${off}></label><button type="button" class="value numberBox" data-cmd="number:${k}" aria-label="输入${label}" title="直接输入数值"${off}>${caption}</button></div>`;
 return `<div class="line ${choice?'wide':''}${locked?' locked':''}" data-row="${i}" data-setting="${k}" aria-disabled="${locked}" style="--pct:${meterValue(k,v)}%"><b>${label}</b>${unit}</div>`;
}
export function configPage(c,tab,fromGame,bank=-1){
 const [title,info]=sections[tab],rows=visibleSettings(tab,bank);
 const cat=families.findIndex(([,ids])=>ids.includes(tab)),ids=families[cat][1];
 const ocular=tab===4&&bank!==-1;
 const edition=ocular?(bank?'高级分镜':'普通分镜'):title;
 const pageRows=rows.map(([k,label],i)=>{
  const text=dividers[tab]?.[k];
  const gap=text==null?'':text?`<h3 class="deskTitle${ocular?' lensbank':''}">${text}</h3>`:'<div class="deskGap"></div>';
  return gap+dataRow(k,label,c,i);
 }).join('');
 const banner=tab===10?`<div class="deskKeys">${mapping(c).map(([s,k,m])=>`<div><span>${s}</span><b>${m}</b></div>`).join('')}</div>`:'';
 const sub=ids.map(i=>`<button type="button" data-cmd="tab:${i}" class="${tab===i?'on':''}">${i===0?'基础设置':sections[i][0]}</button>`).join('');
 return `<section class="settingsV2 controlDesk" data-screen="${tab}" data-wide="${c.wideSettings}" data-closed="${tab===3&&!c.alc}">
 <nav class="deskTop" aria-label="设置分类">
  <div class="deskBrand"><button data-cmd="back" aria-label="返回"><i></i>设置</button></div>
  <div class="deskNav">${families.map(([name,group],i)=>`<button type="button" class="${cat===i?'chosen':''}" data-cmd="tab:${group[0]}">${name}</button>`).join('')}</div>
  <button type="button" class="deskFull" data-cmd="full" title="切换全屏 F11" aria-label="全屏">⛶</button>
 </nav>
 <div class="branchRow"><div class="rail" aria-label="当前分类">${sub}</div>
  <div class="deskTag">${ocular?`<button class="${bank?'':'tagOn'}" data-cmd="scopes:0">普通分镜</button><button class="${bank?'tagOn':''}" data-cmd="scopes:1">高级分镜</button>`:`<button data-cmd="profile">同步手感</button>`}</div>
 </div>
 <div class="deskBody">
  <div class="tabs" data-scale="${bank}" aria-label="${edition}">${pageRows}${banner}</div>
  <aside class="padbox"><div class="deskGroup">${edition}</div>
   <strong id="fieldName">${rows[0][1]}</strong>
   <p id="notice" class="sub">${info}</p>
   <div class="liveDeck"><div class="deskRead">${tab===9?'输出电平':'实时输入'}</div>
    <canvas width="536" height="490" id="meter" data-mode="${tab===9?'mix':'pad'}"></canvas>
    <div class="sub" id="reading"></div><div class="sub" id="keys"></div>
   </div>
  </aside>
 </div>
 <div class="deskFoot"><button class="exitKey" data-cmd="back">${key('B',true)} ${ocular?'上一级':fromGame?'回到暂停':'返回'}</button><span>${key('LB')+key('RB')}切换分类</span><span>${key('↑ ↓')}选择</span><span>${key('← →')}调整</span><span>${key('RT')}快调</span><button type="button" class="widen" data-cmd="wideSettings" aria-pressed="${!!c.wideSettings}">${key('Y')}${c.wideSettings?'显示说明':'收起说明'}</button><span class="tinyControl">右杆移动指针</span>
 <b>${fromGame?'训练规则下局生效':'自动保存'}</b></div>
 <i id="padPointer" hidden></i>
 </section>`;
}

export function mapping(c){
 const m=layoutFor(c);
 return [['瞄准','aim','右键'],['开火','fire','左键'],['跳跃','hop','空格'],['下蹲 / 滑铲','slide','C / Ctrl'],['换弹','reload','R'],['切换武器','swap','Q'],['近战攻击','melee','F'],['切换射击模式','switchMode','B']].map(([l,p,k])=>[l,labelKey(m[p]),k]).concat([['移动 / 视角',fmt.stick[c.stick],'WASD / 鼠标'],['冲刺 / 开镜切倍率',labelKey(m.sprint||B.ls),'Shift'],['暂停','菜单键','Esc'],['回正视角','查看键','V']]);
}
function monitorPage(c,sound,ctx){
 const pair=sound?.readLevels();
 const speaker=c.mono?'单声道':'立体声',rate=sound?.ac?.sampleRate;
 const reading=document.getElementById('reading');
 const keys=document.getElementById('keys');
 const method=sound?.personalOnly&&c.volume?'本机原声 · '+sound.local.size+' 项':c.volume===0?'静音':speaker+'　'+(rate?(rate/1000)+' kHz':'等待试听');
 if(reading.textContent!==method){
  reading.textContent=method;
  keys.textContent=sound?.personalOnly?'未导入的声音静音。选择「离线声源」管理文件。':'脉场训练音效 · 脚步试听从左到右。';
 }
 const stripe=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
 const label=(s,x,y,color='#a6b7bf',align='left')=>{
  ctx.fillStyle=color;ctx.font='15px Bahnschrift, "Microsoft YaHei UI"';ctx.textAlign=align;ctx.fillText(s,x,y);
 };
 const curve=['#87e4c3','#ffb676'];
 for(let i=0;i<2;i++){
  const p=pair?.[i],level=20*Math.log10(Math.max(1e-4,p?.peak||0));
  const y=6+i*46;
  label(i?'右  R':'左  L',5,y+13,'#ecf4ef');
  label(level<-59.96?'— dB':level.toFixed(1)+' dB',264,y+13,curve[i],'right');
  for(let j=0;j<32;j++){
   const lit=level>-60+j*60/32;
   stripe(6+j*8,y+22,6,13,lit?(j>28?'#ff6e3a':curve[i]):'#404a4d');
  }
 }
 for(let j=0;j<5;j++)label(String(-60+j*15),8+j*62,113,'#98a7ae',j===0?'left':'center');
 stripe(5,128,257,106,'#182328');
 for(let i=0;i<2;i++){
  const y=154+i*52,p=pair?.[i];
  for(let j=0;j<8;j++)stripe(5+j*32,y-25,1,52,'#263437');
  stripe(5,y,257,1,'#476063');
  ctx.beginPath();
  for(let j=0;j<256;j++){
   const v=p?p.samples[j*8]:0;
   ctx.lineTo(6+j,y-24*clamp(v*4,-1,1));
  }
  ctx.strokeStyle=curve[i];ctx.lineWidth=1.3;ctx.stroke();
 }
 ctx.textAlign='left';
}


export function meter(c,p,step,sound){
 const canvas=document.getElementById('meter');if(!canvas)return;
 if(!canvas.offsetWidth){if(canvas.dataset.mode==='mix')sound?.monitor(false);return}
 const ctx=canvas.getContext('2d');
 ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,268,245);
 if(canvas.dataset.mode==='mix'){monitorPage(c,sound,ctx);return}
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
  const width=brakeWidth(c,0);
  ellipse(48,44,'#6dcaff');ellipse(48*amberWidth(width)/zones.blueX,29,'#ffd36d');ellipse(48*width/zones.blueX,23.53,c.alc?'#ff6864':'#83e8ae',half);
  label('蓝   停用额外转向',119,167,'#79cbff');label('黄   向内加速',119,197,'#ffda80');
  label(c.alc?'红   整区减速':half?'绿   右移超阈值':'绿   整区减速',119,226,c.alc?'#ff8682':'#96edba');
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
 const keyInfo=follow&&c.zoneModel?(c.targetComp?'半区门槛　腰射 '+limit(cutoff(c))+' · 开镜 '+limit(cutoff(c,1))+'　/　系数上限 '+(cap/100).toFixed(2):'目标补偿已关闭。横移试跟仍显示相对速度。'):follow?(c.targetComp?'相对速度（m/s）→ 跟随系数　'+paces.map(v=>v+' → '+gainText(speedGain(v,c.fullSpeed)*(cap/100),cap)).join('　'):'目标补偿已关闭。横移试跟仍显示相对速度。'):category==='tab:8'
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

// XInput may arrive through a native path. Let the focused browser observe
// the same physical press when a file dialog needs transient activation.
export function pickFile(input,onBlocked){
 try{
  if(navigator.userActivation?.isActive===false){
   try{navigator.getGamepads?.()}catch{}
  }
  if(typeof input.showPicker==='function')input.showPicker();
  else if(navigator.userActivation?.isActive===false)throw Error('activation');
  else input.click();
 }catch{onBlocked('请用鼠标点击文件选择按钮，或按回车确认。')}
}

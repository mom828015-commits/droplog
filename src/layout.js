// The rail follows the window width until the user chooses a layout for this session.
Object.assign(icons,{
 route:'M5 16a3 3 0 1 0 .01 0H5M19 2a3 3 0 1 0 .01 0H19M19 8a4 4 0 0 1-4 4H9a4 4 0 0 0-4 4M4 3l5 5M4 8l5-5',
 pack:'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5V13',
 film:'M3 4h18v16H3z M7 4v16m10-16v16M3 9h4m10 0h4M3 15h4m10 0h4M10 9l4 3-4 3Z',
 tv:'M8 2l4 4 4-4M4 6h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM10 10l5 3-5 3Z',
 play:'M6 4 19 12 6 20Z',
 rail:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1 M9 3v18',
 find:'M17.6 17.6L22 22M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
 trend:'M3 4v16h18M7 15l5-6 4 3 5-8m-5 0h5v5',
 rotate:'M21 10a9 9 0 0 0-16-4l-2 3m0-5v5h5M3 14a9 9 0 0 0 16 4l2-3m0 5v-5h-5',
 copy:'M8 8h13v13H8ZM16 4V3H3v13h1',
 arrowUp:'M5 19 19 5M6 5h13v13',
 game:'M7 7h10c3 0 4 3 5 10 0 4-3 4-6 0H8c-3 4-6 4-6 0 1-7 2-10 5-10M6 12h4M8 10v4m7-1h.1M18 11h.1',
 bars:'M5 20v-7m7 7V4m7 16V9'
});
const sceneMap=m=>atlasOrigin+'scene'+maps.indexOf(m)+'.jpg';
const narrowWindow=matchMedia('(max-width: 995px)');
let manualRail=null;
function paintRail(){
 const fold=manualRail??narrowWindow.matches;
 document.body.classList.toggle('folded',fold);
 const el=$('#rail');el.innerHTML=icon('rail',19);
 el.setAttribute('aria-expanded',String(!fold));el.title=fold?'展开导航':'收起导航';
 el.setAttribute('aria-label',el.title);
}
function toggleRail(){manualRail=!document.body.classList.contains('folded');paintRail()}
narrowWindow.addEventListener('change',paintRail);
let navMark=-1;
function renderNavigation(){
 if(navMark===tab)return;
 navMark=tab;paintRail();document.body.dataset.tab=tab;
 $('#findPage').innerHTML=icon('find',16)+'<span>查找功能</span><kbd>Ctrl K</kbd>';
 deskTabs();
}
const routes=()=>{
 const hints=['首页 总览 地图','地图 轮换 外卡 人机 机器人 bot 混合模式 死斗 控制 武器竞赛 冬季特快 wildcard mixtape','对局 记录 战绩 复盘','统计 分析 比赛 数据 kd','英雄 传奇','数据 管理 备份 导出','id uid 排位 段位 查询','ocr 自动 记录 同步 秒匹','大师 底分 猎杀 排行榜','猜圈 视频 训练 练习','algs 观赛 直播 回放 赛程 多视角 比赛 冠军赛 twitch youtube','精彩操作 下饭 高光片段 失误片段 倒地 录像 录制 回放 视频 剪辑 片段 高光','开箱 抽包 抽了多少 组合包 传家宝 碎片 保底 红装 计算器 自动追踪 开包记录 EA数据 packs heirloom','落点制 闪击 被闪击 进化收割器 钱 刷新点 标点 截图 地图 evo poi '+maps.join(' ')];
 return [
  ...[0,9,13,10,7,11,2,3,12,6,8,1,4,5].map(i=>[tabs[i],navicons[i],()=>go(i),hints[i]]),
  ['纸鹤路书','route',()=>paperOpen(),'路线 集合 标点 分享 组队 约点 落点 小队计划'],
  ['约点娘 · 领航室','compass',()=>go(14),'约点娘 跃点娘 智能教练 排位建议 冲分 复盘 今日计划'],
  ['同题约战','game',()=>duetDialog(),'双人 联机 朋友 题码 约点 组队 猜圈 练习 队友 挑战'],
  ['五题热身','target',()=>navStart(false),'盲测 训练 5 猜圈 收藏'],
  ['重练错题','refresh',()=>navStart(true),'错题本 猜圈 复习 入圈'],
  ['数据核对','shield',navSources,'来源 可信度 过期 数据质量 估算 校验'],
  ['战报分享卡','arrowUp',navShare,'战绩 近7天 30天 匿名 复盘 导出 图片'],
  ['截图猜圈','photo',()=>{go(9);ringAction('ring-auto')},'地图 识别 图片'],
  ['手动标圈','target',()=>{if(tab===9)ringLeave();atlasAction('ring-open',practiceBase())},'地图 校准'],
  ['转移计划','clock',()=>{go(9);ringAction('ring-mode',2)},'倒计时'],
  ['记录对局','plus',()=>record(),'手动 新建 添加'],
  ['识别结算截图','photo',()=>action('scan'),'导入 截图 ocr'],
  ['赛季与结束时间','clock',seasonDialog,'排位 倒计时 赛段 换季 切换赛季'],
  ['性能与网络','trend',performancePanel,'流畅 低配 保帧 测试 连接 直连 代理'],
  ['游戏悬浮窗','tv',hudDialog,'悬浮窗 透明度 热键 overlay HUD'],
  ['换图提醒','bell',reminderDialog,'地图 切换 通知 排期 订阅'],
  ['排位小结','bars',runReport,'本次 连续掉分 休息 跨天 rp'],
  ['AMD 录像自检','chip',amdTest,'显卡 Radeon 硬件 AMF 编码'],
  ['安全与更新','shield',centerDialog,'GitHub 版本 开源 反馈 邮箱 联系 仅限复盘 游戏联动'],
  ['社区插件','tools',communityDialog,'插件 清单 指南 训练 AI 扩展 JSON'],
  ['内测反馈','chat',feedbackDialog,'建议 问题 诊断 beta'],
  ['自定义常用工具','edit',pickPins,'快捷方式 首页 收藏'],
  ['脉场 · 手柄练枪','target',()=>betaAction('beta-trainer'),'训练 摇杆 准星 练枪 开镜 ALC 跟枪 压枪 手柄 Pulse Range 武器库 练习 白模 准星 分镜 气泡 双持 射击 控制器 后坐力 弹道'],
  ['识别截图','photo',()=>deskAction('desk-open'),'智能 导入 地图 礼包 复盘 截图'],
  ['截图收件箱','tray',intakePanel,'截图 智能 自动 图片 文件夹 导入 历史 批量'],
  ['本次小结','trend',sessionReport,'下机 总结 对局 时间轴 高光 复盘'],
  ['智能记录','circlePlay',sessionSetup,'自动记录 自动录像 开启 设置 等待游戏'],
  ['待核对','note',reviewPending,'确认 核实 漏记 修复'],
  ['切换账号','swap',accountHub,'切换玩家 本机 本地档案 大小号 账号管理 快切 换号 置顶'],
  ['Steam 换号','client',()=>accClient('steam'),'游戏账号 打开客户端 登录 steam'],
  ['EA app 换号','client',()=>accClient('ea'),'游戏账号 打开客户端 登录 EA'],
  ['重置与恢复','resetBack',accReset,'重置 撤销 恢复默认 清空 档案'],
  ['档案对比','compare',accCompare,'对比 账号比较 战绩比较 小号'],
  ['使用记忆','clock',memoPanel,'上次操作 继续 草稿 恢复上次 记住页面 记忆 清空最近'],
  ['设置','tune',prefsPanel,'偏好 选项 切换 版本'],
  ['冲分目标','trend',editPlan,'rp 计划 上分'],
  ['逐局 RP','bars',()=>rpBook(1),'排位 缺分 加减分 历史 趋势 曲线 每局 涨分 扣分'],
  ['界面动效','motion',motionPanel,'动画 启动 开场 关闭 轻量 动效 设置 外观'],
  ['开局检查','shield',flightPanel,'自检 录制 缺少 组件 检测 磁盘 空间 识别语言 OCR 漏分'],
  ['识别自检','flash',()=>selfCheck(),'试读分数 本机 OCR 加减分 负号 结算 诊断 识别测试'],
  ...(flightAvailable?[['试飞回放','play',studioSample,'试飞样片 纸鹤回航 练习 演示 截取 选段 视频']]:[])
 ];
};
function jumpTo(index){const target=routes()[index];if(target){shut();target[2]()}}
function palette(){
 if(modal.open||busy)return;
 dialog('查找功能',`<label class="quickSearch">${icon('find')}<input id="queryPage" placeholder="搜索页面或操作，例如「猜圈」「底分」" autocomplete="off" maxlength="60" aria-label="查找功能"></label>
 <div id="quickList"></div><div class="quickHelp"><span>↑ ↓ 选择</span><span>Enter 打开</span><span>Esc 取消</span></div>`);
 const inp=$('#queryPage'),list=$('#quickList');let pos=0;
 const draw=()=>{
  const q=inp.value.trim().toLowerCase().split(/\s+/);pos=0;
  list.innerHTML=routes().map(([label,k,run,aliases],i)=>q.every(w=>(label+' '+aliases).toLowerCase().includes(w))?btn('jump',label,k,'quickItem',i):'').join('')||'<p class="hint">没有找到匹配的功能</p>';
  list.querySelector('button')?.classList.add('picked');list.scrollTop=0;
 };
 inp.oninput=draw;inp.onkeydown=e=>{
  if(e.isComposing||!['Enter','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();const a=[...list.querySelectorAll('button')];if(!a.length)return;
  if(e.key==='Enter')return a[pos].click();
  a[pos].classList.remove('picked');pos=(pos+(e.key==='ArrowUp'?-1:1)+a.length)%a.length;
  a[pos].classList.add('picked');a[pos].scrollIntoView({block:'nearest'});
 };
 draw();inp.focus();
}
document.addEventListener('keydown',e=>{
 if(!e.isComposing&&e.ctrlKey&&e.key.toLowerCase()==='k'&&!modal.open){e.preventDefault();palette()}
});
// Original faceted marks for the two ranked metrics.
function crest(master=false){
 const a=master?'#c397ff':'#ff624d',b=master?'#733ec5':'#c03227',c=master?'#f0deff':'#ffe2b6',d=master?'#36196a':'#591e25';
 return `<svg aria-hidden="true" class="crest" viewBox="0 0 90 78">
 <path fill="${d}" d="M4 23 25 29 14 7 39 18 45 6 51 18 76 7 65 29 86 23 73 50 63 50 45 74 27 50 17 50Z"/>
 <path fill="${a}" d="m4 23 20 9 6 15-13-4zm82 0-20 9-6 15 13-4Z M15 9l20 13-4 13zm60 0L55 22l4 13Z"/>
 <path fill="${b}" d="m6 25 15 13 9 9-13-4zm78 0L69 38l-9 9 13-4ZM20 49l12 3 13 18 13-18 12-3-25 26Z"/>
 <path d="M45 6 65 36 45 66 25 36Z" fill="${b}" stroke="${a}" stroke-width="2"/>
 <path fill="${a}" d="M45 7 64 36H26Zm0 58L26 36h19Z"/>
 <path fill="${c}" d="m45 8 2 13-20 15zM5 24l17 9 3 6zm80 0-17 9-3 6Z"/>
 <path fill="${d}" d="m45 19 14 17-14 20-14-20Z"/>
 <path fill="${c}" d="${master?'M45 24 49 34 56 36 49 39 45 50 41 39 34 36 41 34Z':'M35 39 45 25 55 39 45 34ZM39 40 45 38 51 40 45 49Z'}"/>
 </svg>`;
}

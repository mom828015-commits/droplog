let users={active:0,list:[]},draft=null,pendingQuery=false;
const platforms={PC:'PC · EA / Steam',PS4:'PlayStation',X1:'Xbox',SWITCH:'Switch'};
const currentUser=()=>users.list.find(u=>u.slot===users.active);
const profileLabel=()=>currentUser()?currentUser().player+' · '+currentUser().platform+' · '+(currentUser().kind==='uid'?'UID':'ID'):'默认档案';
function applyAccount(bundle){
 forgetChange();
 resetDeskSession();lastRecovery=bundle.backup||null;accountSerial++;accountIntent=null;previewImport=null;
 ringCleanup();dropLeave();dzReset();dz.resources=null;stopFeed();resetAuto(bundle.service||'');
 users=bundle.users;db=bundle.data;db.cfg=validCfg(db.cfg);
 ladderPlatform=currentUser()?.platform||'PC';
 draft=currentUser()||{platform:'PC',kind:'name',player:''};memoApply(bundle);
}
function normalizePlayer(platform,kind,player){
 player=player.trim();
 if(/^https?:\/\//i.test(player)){
  let url;
  try{url=new URL(player)}catch(e){throw new Error('请检查战绩链接。')}
  const seg=url.pathname.split('/').filter(Boolean);
  if(url.hostname==='apexlegendsstatus.com'&&seg[0]==='profile'){
   kind=seg[1]==='uid'?'uid':'name';
   platform=(seg[kind==='uid'?2:1]||'').toUpperCase();
   player=decodeURIComponent(seg[kind==='uid'?3:2]||'');
  }else if(url.hostname==='apex.tracker.gg'&&seg[0]==='apex'&&seg[1]==='profile'){
   kind='name';platform=({origin:'PC',xbl:'X1',psn:'PS4'})[seg[2]];
   player=decodeURIComponent(seg[3]||'');
  }else throw new Error('只支持 Apex Legends Status 和 Apex Tracker 的玩家主页链接。');
 }
 check(Object.hasOwn(platforms,platform),'链接中的平台不受支持。');
 check(platform!=='SWITCH'||kind==='uid','Switch 请用数字 UID 查询。');
 if(kind==='uid')check(/^\d{1,24}$/.test(player),'请填写数字 UID，保留所有数字。');
 else check(/^[\p{L}\p{N}\p{M}_.#-][\p{L}\p{N}\p{M}_.# -]{0,47}$/u.test(player)&&!/^[. ]+$/.test(player),'请填游戏关联的玩家名或战绩主页链接，请勿填邮箱。');
 return {platform,kind,player};
}
function fromPlayerForm(){
 draft=normalizePlayer(get('platform'),get('idType'),get('playerName'));
 $('#platform').value=draft.platform;$('#idType').value=draft.kind;$('#playerName').value=draft.player;
 idHint();return {...draft};
}
function idHint(){
 const uid=get('idType')==='uid',p=get('platform');
 $('#playerName').placeholder=uid?'数字 UID 或玩家主页链接':p==='PC'?'EA 公开 ID 或玩家主页链接':'平台玩家名或玩家主页链接';
 $('#queryHint').textContent=uid?'按数字 UID 打开 Apex Legends Status。在页面中查看 Match History，受限记录可能不可见。':(p==='PC'?'Steam 玩家请填绑定的 EA 公开 ID，Steam 昵称可能查不到。':'请使用对应平台的玩家名。')+'可粘贴 ALS 或 Apex Tracker 主页链接。';
 $('#recentBtn').hidden=uid;
}
function playerPage(){
 if(real){view.innerHTML='<div class="panel">'+empty('当前为演示模式','请先退出演示，再查询真实玩家或切换档案。',btn('demo','退出演示','close'))+'</div>';return}
 const p=draft||{platform:'PC',kind:'name',player:''},snaps=db.cfg.ranks||[];
 const playerOpts=accOrder(true);
 view.innerHTML=`<div class="panel lookup"><div class="between wrap"><h2>${icon('profile')}查段位与战绩</h2><span class="pill positive">${icon('shield',15)} 无需登录游戏账号</span></div>
 <form class="top" id="queryForm" autocomplete="off"><div class="idFields">
 <label>游戏平台<select id="platform">${Object.entries(platforms).map(([v,s])=>`<option value="${v}" ${v===p.platform?'selected':''}>${s}</option>`).join('')}</select></label>
 <label>查询方式<select id="idType"><option value="name">玩家 ID</option><option value="uid" ${p.kind==='uid'?'selected':''}>数字 UID</option></select></label>
 <label>玩家信息<input id="playerName" maxlength="420" spellcheck="false" value="${esc(p.player)}"></label></div>
 <p id="queryHint" class="hint top"></p>
 <div class="row wrap top"><button class="primary" type="submit">${icon('link',17)}查公开段位</button><button type="button" id="recentBtn" data-act="id-recent" class="soft">${icon('link',17)}查近期对局</button>${btn('id-add','新建或切换档案','plus','text')}</div></form>
 <p class="hint top">使用独立直连窗口打开公开数据。若未收录或直连失败，可查看下方的本地对局和段位记录。</p><details class="howItWorks"><summary>查不到近期对局？</summary><p class="hint">若 Apex Tracker 停在验证页，可点「查公开段位」，查看 Apex Legends Status 的 Match History 栏。部分历史需额外权限。</p></details></div>
 <details class="panel" id="advanced"><summary>应用内查询　<span class="muted small">可选 · 需自备付费 API 密钥</span></summary>
 <p class="hint top">Apex Ban Tracker 支持按玩家名搜索或按 UID 查询，最多显示最近 25 条已收录的排位记录。姓名查询需选中搜索结果再查详情。密钥仅本次使用，不写入数据库和备份。请勿填入 EA 密码或验证码。</p>
 <div class="row wrap top"><input type="password" style="flex:1;min-width:175px" id="token" autocomplete="off" maxlength="256" aria-label="ABT 密钥" placeholder="Apex Ban Tracker 密钥 bp_…">${btn('id-api','查询','profile','soft')}${btn('id-info','接口说明','link','text',1)}</div><div class="top" id="remote" aria-live="polite"></div></details>
 <div class="split"><div class="panel"><div class="between wrap"><h2>当前档案</h2>${btn('acct-open','切换账号','swap','soft sm')}</div>
 <select class="top" id="owner" aria-label="切换本地档案">${playerOpts.map(x=>`<option value="${x.slot}" ${x.slot===users.active?'selected':''}>${esc(accName(x))}${x.label&&x.slot?' · '+esc(x.identity):''}</option>`).join('')}</select>
 <p class="hint top">录入、统计和备份按档案隔离。旧版对局在默认档案中。切换档案不会下载历史。数字 UID 档案可在「自动记录」开启 ABT 逐局补录。</p>
 <div class="row wrap top">${btn('go','秒匹补录','refresh','soft sm',7)+btn('go','本地对局','list','soft sm',2)}${btn('id-snapshot','记录当前段位','plus','soft sm')+btn('new','记一局','edit','text')}</div>
 ${snaps.length?`<div class="scroll top"><table><thead><tr><th>记录时间</th><th>段位</th><th>总 RP</th><th>较上次</th><th></th></tr></thead><tbody>${snaps.map((s,i)=>`<tr><td>${fmt(s.at)}</td><td>${esc(s.tier)||(s.source==='screen'?'画面识别':'—')}</td><td>${nfmt(s.rp)}</td><td>${i+1<snaps.length?amount(s.rp-snaps[i+1].rp):'—'}</td><td>${btn('id-delete','','close','icon',i,'移除此条段位记录')}</td></tr>`).join('')}</tbody></table></div>`:''}</div>
 <div class="panel"><h2>${icon('lock')}查询范围</h2><p class="hint top">不读取游戏进程、文件或网络流量，不接管键鼠。手动查询或启用启动同步后，会向所选服务提供平台或玩家标识。</p>
 <p class="hint top">两次段位记录间的总分变化可能跨多局，单独展示。完整复盘请用结算截图补录。</p>
 <div class="row wrap top">${btn('id-info','EA 规则','link','text',2)}${btn('id-info','数据限制','link','text',0)}</div></div></div>`;
 idHint();
 $('#platform').onchange=()=>{if(get('platform')==='SWITCH')$('#idType').value='uid';idHint()};
 $('#idType').onchange=()=>{if(get('platform')==='SWITCH')$('#idType').value='uid';idHint()};
 $('#owner').onchange=()=>{const slot=+get('owner');$('#owner').value=users.active;chooseProfile('switch',{slot}).catch(e=>toast(e.message))};
 $('#queryForm').oninput=()=>{if(!pendingQuery)$('#remote').replaceChildren()};
}
async function activate(cmd,data){
 if(pendingQuery||busy||real||syncing||feed.pending||watch.lock)throw new Error('请等当前操作完成。');
 if(watch.live)await stopWatch();
 if(watch.readings?.length){await endReadings(watch);check(!watch.readings.length,"请等待当前档案的结算写入完成。")}
 busy=true;
 try{const bundle=await api(cmd,data);applyAccount(bundle);memoReturn(false);shut();render();toast('已切换至 '+accName(accProfile()));if(rankService)queueMicrotask(()=>syncRank())}finally{busy=false}
}
function snapshot(tier='',rp=''){
 dialog('记录当前段位',form('snapshotForm','确认保存',`<p class="hint">保存到「${esc(profileLabel())}」，最多保留最近 120 条。请核对总 RP，不要输入单局加减分。</p>
 <label class="top">粘贴网页中的段位文字（可选）<textarea id="rankText" placeholder="例如 BR Rank 12,345 RP" maxlength="1500"></textarea></label>
 <div class="twocol top">${input('tier','段位（选填）',tier,'text','maxlength="32" placeholder="例如 钻石 IV"')}${input('overall','当前总 RP',rp,'number','required min="0" max="10000000"')}</div>`));
 $('#rankText').oninput=()=>{
  const t=get('rankText').normalize('NFKC');
  const val=t.match(/(?:^|[^\d+\-.,])(\d{1,3}(?:,\d{3})+|\d{1,8})\s*RP\b/i);
  const level=t.match(/(?:Apex Predator|Master|Diamond|Platinum|Gold|Silver|Bronze|Rookie|顶尖猎杀者|猎杀者|大师|钻石|白金|铂金|黄金|白银|青铜|菜鸟)(?:\s*(?:IV|III|II|I|[1-4]))?/i);
  $('#overall').value=val?val[1].replaceAll(',',''):'';
  $('#tier').value=level?.[0]||'';
 };
}
async function saveSnapshot(){
 const ranks=[{at:Date.now(),tier:get('tier').trim(),rp:num('overall')},...(db.cfg.ranks||[])].slice(0,120);
 await save({cfg:{...db.cfg,ranks}},'段位记录已保存');
}

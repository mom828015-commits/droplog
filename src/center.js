// A local user gesture is required every session. The master control is enforced by the native host.
const contactEmail='3569162221@qq.com';
function markChannel(result){
 const mark=$('.brand');
 mark.classList.toggle('hasRelease',result.newer);
 mark.title=result.newer?'发现新版本 '+result.latest+' · 查看更新':'安全与更新';
}
function scheduleReleases(){
 let last=0;
 const check=async()=>{
  if(gamePresent!==false||inGame||watch.live||document.hidden||Date.now()-last<3600000)return;
  last=Date.now();
  try{
   const s=await api('updateSettings');
   if(!s.repo||!s.automatic)return;
   const current=await api('updateCheck',{silent:true});
   markChannel(current);
   if(current.newer&&!gamePresent&&!modal.open&&!document.hidden)toast('发现 '+current.latest+' · 点击左上角跃点查看更新');
  }catch{} // Leave network failures to manual checks.
 };
 setTimeout(check,7500);
 setInterval(check,3600000);
 window.chrome.webview.addEventListener('message',({data})=>{if(data.evt==='gamePresent'&&!data.active)setTimeout(check,4000)});
 document.addEventListener('visibilitychange',check);
}
$('.brand').addEventListener('keydown',e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.click()}
});
async function centerDialog(){
 const [allowed,s]=await Promise.all([api('liveAccess'),api('updateSettings')]);
 markChannel(s);
 dialog('安全与更新',`
 <div id="centerPanel">
 <section><div class="between wrap"><div class="row">${icon('shield',20)}<b>${allowed?'已允许本次游戏联动':'仅限复盘'}</b></div><small>${allowed?'退出软件后自动关闭':'默认开启'}</small></div>
 <p>${allowed?'可手动开始识别和录制，悬浮窗按已保存的设置显示。切回仅限复盘会立即停止这些功能。':'已关闭悬浮窗、游戏快捷键、画面采集和录制。仍可查战绩、导入旧截图和回看片段。'}</p>
 <p>检测到 Apex 窗口时，战术训练和社区插件会暂停。游戏联动未经 EA 认证，可能带来账号风险。</p>
 <div class="row wrap">${btn('hud','悬浮窗设置','tv','text sm')}<span class="grow"></span><button class="soft sm" id="changeAccess">${allowed?'停止联动，切回仅限复盘':'了解并开启联动'}</button></div>
 <div id="liveConfirm" hidden><p>允许本次运行使用悬浮窗及游戏快捷键。识别、录制和麦克风仍需单独开启。请遵守 EA 和赛事规则。如有账号安全顾虑，请保持关闭。</p><div class="row end"><button class="text sm" id="keepReview">保持关闭</button><button id="enableLive" class="primary sm">仅本次允许</button></div></div>
 </section>
 <section><div class="between"><div class="row">${icon('refresh',18)}<b>版本更新</b></div><small>当前 v${esc(s.version)}</small></div>
 <label for="releaseRepo">GitHub 发布仓库</label>
 <input id="releaseRepo" type="text" autocomplete="off" spellcheck="false" placeholder="用户名/仓库名" maxlength="140" value="${esc(s.repo)}" ${s.pinned?'readonly':''}>
 <p>${s.pinned?'本版本只接收以上仓库的更新。':'仅填写作者确认过的仓库，留空可取消订阅。'}仅查询公开版本信息。下载和安装前需手动确认。</p>
 <label class="row"><input class="replayToggle" type="checkbox" role="switch" id="releaseAuto" ${s.automatic?'checked':''}>每天在游戏外检查一次</label>
 <div class="row wrap top"><button id="saveRepo" class="soft sm">保存订阅</button><button id="releaseCheck" class="primary sm">检查更新</button><button id="openRelease" class="text sm">查看发布页</button><button id="openProject" class="text sm">源码</button></div>
 <div id="releaseResult" role="status"></div></section>
 <div class="between wrap"><button id="copyContact" class="text sm" title="复制邮箱">${icon('copy',15)} ${contactEmail}</button>${btn('community','社区插件','tools','soft sm')}</div>
 <small>This project is not endorsed by or affiliated with EA or its licensors.</small></div>`);
 const panel=$('#centerPanel'),msg=$('#releaseResult'),repo=$('#releaseRepo'),automatic=$('#releaseAuto');
 const bind=(name,fn)=>{$('#'+name).onclick=async e=>{
  const node=e.currentTarget;node.disabled=true;
  try{await fn()}catch(err){if(panel.isConnected)msg.textContent=err.message}
  finally{node.disabled=false;if(panel.isConnected)availability()}
 }};
 function availability(){
  const saved=s.repo===repo.value.trim();
  $('#openProject').disabled=$('#openRelease').disabled=!s.repo||!saved;
  $('#releaseCheck').disabled=!saved||!s.repo||panel.classList.contains('checking');
  $('#saveRepo').disabled=saved&&s.automatic===automatic.checked||panel.classList.contains('checking');
 }
 function report(){
  markChannel(s);availability();
  msg.textContent=!s.repo?'暂未绑定仓库，可离线使用。':!s.latest?'已绑定，尚未检查。':
    (s.newer?'有新版本 '+s.latest+'，可以到发布页下载。':'已是最新版本。')+'  '+s.checkedAt;
 }
 async function access(enabled){
  await api('liveAccess',{enabled});if(panel.isConnected)await centerDialog();
 }
 bind('changeAccess',()=>{if(allowed)return access(false);$('#liveConfirm').hidden=false;$('#enableLive').focus()});
 bind('enableLive',()=>access(true));
 bind('keepReview',()=>{$('#liveConfirm').hidden=true});
 bind('copyContact',async()=>{await api('betaCopy',{text:contactEmail});toast('已复制联系邮箱')});
 repo.oninput=automatic.onchange=()=>{availability();msg.textContent='请保存订阅后再检查更新。'};
 bind('saveRepo',async()=>{
  const next=await api('updateSettings',{repo:repo.value.trim(),automatic:automatic.checked});
  Object.assign(s,next);automatic.checked=s.automatic;if(panel.isConnected)report();
 });
 bind('releaseCheck',async()=>{
  panel.classList.add('checking');repo.disabled=automatic.disabled=true;availability();msg.textContent='正在查询 GitHub Releases…';
  try{
   const current=await api('updateCheck',{silent:false});
   Object.assign(s,current);if(panel.isConnected)report();
  }finally{panel.classList.remove('checking');repo.disabled=automatic.disabled=false}
 });
 bind('openProject',()=>api('updateOpen',{project:true}));
 bind('openRelease',()=>api('updateOpen',{project:false}));
 report();
}

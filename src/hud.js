let inGame=false,redrawPending=false;
function backgroundMode(on){
 if(on===inGame)return;
 inGame=on;syncUiPulse();
 if(on){
  document.querySelectorAll('.replayVideo').forEach(v=>v.pause());
  return;
 }
 resumeDashboard();scheduleIntake();paintSession();
}
function resumeDashboard(){
 if(document.hidden||inGame)return;
 if(redrawPending&&!modal.open&&[0,1,2,3].includes(tab)){redrawPending=false;render()}
 else {tick();updateAuto();if(tab===11&&!real)loadClips()}
 if(!real){armAlarm();ladderPulse();calendarPulse()}
}
window.chrome.webview.addEventListener('message',({data:e})=>{if(e.evt==='gameFocus')backgroundMode(e.active)});
// Daily data is pushed on changes and local midnight. The floating window runs without WebView timers.
let overlayDay='',overlayRows=null,overlayUser=-1,overlayDemo=null;
function publishDaily(){
 const stamp=day();
 if(overlayDay===stamp&&overlayRows===db.rows&&overlayUser===users.active&&overlayDemo===!!real)return;
 overlayDay=stamp;overlayRows=db.rows;overlayUser=users.active;overlayDemo=!!real;
 const midnight=new Date();midnight.setHours(0,0,0,0);
 const start=+midnight,end=midnight.setDate(midnight.getDate()+1);
 let games=0,kills=0,rp=null;
 if(!real)for(const r of db.rows){
  if(r.at<start)break;
  if(r.at>=end||r.review)continue;
  games++;kills+=r.kills||0;
  if(r.mode===modes[0]&&r.rp!=null)rp=(rp||0)+r.rp;
 }
 api('hudStats',{slot:users.active,games,kills,rp}).catch(()=>{overlayDay=''});
}
async function hudDialog(){
 const [o,samples]=await Promise.all([api('hudConfig'),api('hudPreview')]);
 const labels=['左上','右上','左侧','右侧','左下','右下'];
 const styles=['迷你','紧凑','完整'],notes=['状态灯 · 场次、击杀、净 RP','状态文字 · 场次、击杀、净 RP','完整状态、录制采样和今日战绩'];
 let mode=o.layout;
 dialog('游戏悬浮窗',`${o.restricted?`<div class="between centerAlert"><span>仅限复盘 · 可预览和保存，游戏内不显示</span>${btn("center","安全与更新","shield","text sm")}</div>`:""}<div class="hudExample" style="--scene:url('${sceneMap(maps[1])}')"><span>录制示例</span><img alt="游戏内悬浮窗示例"></div>
 <div class="hudSizes" role="group" aria-label="悬浮窗大小">${styles.map((name,i)=>`<button type="button" data-hud-size="${i}">${name}</button>`).join('')}</div>
 <div class="hudNote" aria-live="polite"><span id="hudSummary"></span><span id="hudPixels"></span></div>
 <div class="between wrap hudSwitch"><label class="row"><input id="hudOn" type="checkbox" class="replayToggle" role="switch" ${o.restricted?'disabled':o.enabled?'checked':''}>游戏时自动显示</label><small class="muted">含待核对提示 · 仅累计已核对对局</small></div>
 <div class="hudForm"><label>显示位置<select id="hudPin">${labels.map((x,i)=>`<option value="${i}" ${o.anchor===i?'selected':''}>${x}</option>`).join('')}</select></label>
 <label><span class="between">不透明度 <b id="hudValue"></b></span><input type="range" min="45" max="100" value="${o.opacity}" id="hudAlpha"></label></div>
 <label class="row top"><input id="hudSecond" type="checkbox" class="replayToggle" role="switch" ${o.secondary?'checked':''}>优先显示在副屏 <small class="muted">${o.displays>1?'已检测到 '+o.displays+' 块屏幕':'单屏时跟随游戏'}</small></label>
 <div class="hudShortcuts"><span>临时显示或隐藏</span><kbd>Ctrl + Shift + F8</kbd><span>保留刚才的录像</span><kbd>Ctrl + Shift + F9</kbd></div>
 <p class="hint">灰灯待机，绿灯识别，黄灯等待画面，红灯录制。独占全屏可能遮挡，可选无边框或副屏。快捷键仅在启用悬浮窗且游戏在前台时生效。保留录像需先开启录制。</p>
 <div class="row end top">${btn('close','取消','','text')}${btn('hud-save','保存设置','','primary')}</div>`);
 const paint=()=>{
  const pin=+get('hudPin'),img=$('.hudExample img');
  img.style.left=pin%2?'auto':'3%';img.style.right=pin%2?'3%':'auto';
  img.style.top=['8%','34%','auto'][Math.floor(pin/2)];img.style.bottom=pin>=4?'8%':'auto';
  img.style.opacity=+get('hudAlpha')/100;$('#hudValue').textContent=get('hudAlpha')+'%';
  $('.hudExample span').style.left=pin%2?'3%':'auto';$('.hudExample span').style.right=pin%2?'auto':'3%';
 };
 const choose=i=>{
  mode=i;const sample=samples[i],img=$('.hudExample img');
  for(const b of $$('.hudSizes button'))b.setAttribute('aria-pressed',String(+b.dataset.hudSize===i));
  img.src='data:image/png;base64,'+sample.png;
  img.style.width=sample.width+'px';
  $('#hudSummary').textContent=notes[i];$('#hudPixels').textContent='1080p 下 '+sample.width+' × '+sample.height;
  paint();
 };
 for(const b of $$('.hudSizes button'))b.onclick=()=>choose(+b.dataset.hudSize);
 $('#hudPin').onchange=$('#hudAlpha').oninput=paint;choose(mode);
}
async function saveHud(){
 const enabled=$('#hudOn').checked;
 const layout=+$('.hudSizes [aria-pressed="true"]').dataset.hudSize;
 await api('hudConfig',{enabled,onlyLayout:$('#hudOn').disabled,anchor:+get('hudPin'),opacity:+get('hudAlpha'),secondary:$('#hudSecond').checked,layout});
 const locked=$('#hudOn').disabled;shut();toast(locked?'布局已保存 · 当前仍为仅限复盘':enabled?'悬浮窗已开启 · 切回 Apex 后显示':'悬浮窗已关闭');
}
window.chrome.webview.addEventListener('message',({data})=>{
 if(data.evt==='hud'&&watch.live)watch.clipText=data.notice;
});
function launchIntro(){
 const layer=$('#launch');
 if(!layer)return;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){layer.remove();return}
 layer.querySelector('.markIn').innerHTML=$('.brand svg').outerHTML;
 layer.classList.add('playing');
 const done=()=>{layer.remove();window.removeEventListener('keydown',done);};
 layer.addEventListener('pointerdown',done,{once:true});window.addEventListener('keydown',done,{once:true});
 layer.addEventListener('animationend',e=>{if(e.target===layer)done()});
 setTimeout(done,1600);
}

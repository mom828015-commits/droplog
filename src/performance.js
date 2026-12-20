// Only poll counters while the dialog is open. Public reachability tests are user initiated.
let latestCheck=0,probing=false;
const directPaths=['地图与赛季','猎杀排行榜','大师人数','虎牙赛事','EA 赛程'];
const directNames=['Skycraft','ApexRanked','Apex Legends Status','虎牙 APEX 赛事','ALGS'];
const directResults=Array(5).fill(null);
function paintProbes(){
 const table=$('#directList');
 if(!table)return;
 table.innerHTML=directPaths.map((label,i)=>{
  const r=directResults[i],state=r===1?'检查中':!r?'待检查':r.ok?'可用':'未能验证';
  return `<div class="pcRoute"><div><b>${label}</b><small>${directNames[i]}</small></div><span>${r?.ok?r.ms+' ms':'—'}</span><strong class="${r?.ok?'positive':r&&r!==1?'negative':'muted'}">${state}</strong></div>`
 }).join('');
 const b=$('[data-act="direct-check"]');if(b)b.disabled=probing;
}
async function testDirect(){
 if(probing)return;
 if(Date.now()-latestCheck<30000)return toast('刚刚检查过，请在 30 秒后重试。');
 if(inGame)return toast('请切回助手后再检查。');
 latestCheck=Date.now();probing=true;
 directResults.fill(null);
 let n=0;
 async function next(){
  while(n<5&&$('#directList')&&modal.open&&!inGame){
   const i=n++;directResults[i]=1;paintProbes();
   try{directResults[i]=await api('directTest',{index:i})}catch{directResults[i]={ok:false}}
   paintProbes();
  }
 }
 try{await Promise.all([next(),next()])}finally{probing=false;paintProbes()}
}
function showMetrics(node,r){
 const gb=n=>(n/1024).toFixed(1)+' GB';
 const pc=(n,unit)=>n<0?'采样中':n+unit;
 $('#pcFlag').textContent=!r.enabled?'手动模式':r.reduced?'正在减载':'保护已开启';
 $('#pcFlag').classList.toggle('positive',r.enabled);
 const metric=(title,t,small,v)=>`<div><small>${title}</small><b>${t}</b><span class="pcTrack"><i style="width:${Math.max(0,Math.min(100,v||0))}%"></i></span><small>${small}</small></div>`;
 node.innerHTML=metric('全机 CPU',pc(r.cpu,' %'),r.cores+' 个逻辑处理器',r.cpu)+metric('可用内存',gb(r.available),'共 '+gb(r.total),100*r.available/r.total)+metric('助手 CPU',pc(r.app,' %'),'私有内存 '+r.memory+' MiB',r.app);
 $('#pcScope').textContent=r.views?'含跃点、'+r.views+' 个界面子进程和活动录像编码器。不含显存。仅打开此页时汇总，每两秒更新。':'当前只统计跃点主进程和录像编码器，不含界面子进程与显存。';
 $('#pcEncoder').textContent=r.engine==='未录制'?(r.ff?'录像组件已就绪':'未找到 FFmpeg'):r.engine+' · 1080p60';
 $('#pcStatus').textContent=r.reduced?'已降频识别，回看上限为 8 秒':r.watch?'结算识别运行中':'未启动窗口识别';
}
async function performancePanel(){
 const r=await api('budget');
 dialog('性能与网络',`<div class="pcHero"><div class="between wrap"><h2>游戏优先</h2><span class="pill" id="pcFlag"></span></div><div id="pcMetrics"></div></div>
 <div class="pcGrid"><section><h2>性能保护</h2><label class="row pcToggle"><input type="checkbox" class="replayToggle" role="switch" id="pcGuard" ${r.enabled?'checked':''}>高负载时自动减载</label>
 <div class="pcFeature"><span>${icon('film')}<b id="pcEncoder"></b></span><span>${icon('photo')}<b id="pcStatus"></b></span></div>
 <p class="hint">持续高负载时降低识别频率，缩短回看缓存。CPU 或内存持续告急时停止录像，结算识别继续。恢复后可重新开启录像。</p>
 <p class="hint" id="pcScope"></p>
 <div class="row wrap top">${btn('flight-panel','开局检查','shield','soft sm')}${btn('hud','游戏悬浮窗','tv','soft sm')}${btn('open-video','录像设置','film','soft sm')+btn('beta-amd','AMD 自检','chip','soft sm')}</div>
 </section><section><div class="between"><h2>直连状态</h2>${btn('direct-check','检查连接','refresh','primary sm')}</div>
 <div id="directList"></div>
 <div class="hint">检查公开页面的请求耗时及数据格式，不使用代理，不提交 ID 或密钥。流媒体和授权接口的实际可用性以平台为准。</div>
 </section></div>`,true);
 const el=$('#pcMetrics');showMetrics(el,r);paintProbes();
 $('#pcGuard').onchange=async e=>{
  const flag=e.target;flag.disabled=true;
  try{
   const state=await api('budget',{enabled:flag.checked});
   if(el.isConnected)showMetrics(el,state);
  }catch(err){flag.checked=!flag.checked;toast(err.message)}finally{flag.disabled=false}
 };
 async function sample(){
  if(!el.isConnected||!modal.open)return;
  if(!inGame&&!document.hidden)try{const s=await api('budget');if(el.isConnected)showMetrics(el,s)}catch{}
  if(el.isConnected&&modal.open)setTimeout(sample,2000);
 }
 setTimeout(sample,2000);
}

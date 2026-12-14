// A running game still counts when the assistant has focus or Apex is minimized.
// Never unlock training until the host has confirmed there is no game window.
let gamePresent=null,presenceRevision=0;
function allowReview(){
 if(gamePresent===false)return true;
 toast(gamePresent?'请退出 Apex 后再使用地图、训练和社区插件。':'暂时无法确认游戏状态，复盘工具已暂停。');
 return false;
}
function showReviewPause(){
 $('#actions').replaceChildren();
 $('#sub').textContent='仅供赛后复盘';
 view.innerHTML=`<section class="panel"><div class="empty" id="reviewPause" role="status">
 ${icon('lock',30)}<h3>${gamePresent?'Apex 正在运行，复盘已暂停':'暂时无法确认游戏状态'}</h3>
 <p>请完全退出游戏后再使用猜圈、转移计划、落点地图和纸鹤路书。切到桌面或最小化游戏时仍会暂停。</p>
 <div class="row">${btn('go','返回首页','home','soft',0)}${btn('review-recheck','重新检查','refresh','primary')}</div>
 </div></section>`;
}
function applyGamePresence(active){
 presenceRevision++;
 const next=typeof active==='boolean'?active:null;
 if(next===gamePresent)return;
 gamePresent=next;
 onDeskPresence(next);
 const training=tab===9||tab===13;
 if(gamePresent!==false){
  // Retire pending decodes and timers as well as the visible canvases. Preserve
  // unrelated open forms, including an unsaved match opened via Ctrl+N.
  if(modal.open&&(modal.querySelector('#communityRoot')||paperDraft||modal.querySelector('.duetCard,.arenaImage')||training&&!modal.querySelector('form'))){
   shut();
   modal.replaceChildren();
  }
  ringCleanup();
  dropLeave();
  if(training){
   toastBox.classList.remove('on');
   showReviewPause();
  }
 }else if(training)render();
}
async function refreshGamePresence(){
 // A newer push must win over a stale reply to a focus/visibility check.
 const revision=++presenceRevision;
 let active=null;
 try{active=await api('gamePresent')}catch{}
 if(revision===presenceRevision)applyGamePresence(active);
}
window.chrome.webview.addEventListener('message',({data})=>{
 if(data.evt==='gamePresent')applyGamePresence(data.active);
});
window.addEventListener('focus',refreshGamePresence);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshGamePresence()});

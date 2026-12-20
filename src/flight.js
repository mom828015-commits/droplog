// Advisory checks do not arm live access or start any capture.
function flightReadings(info,wantsVideo,opt={}){
 const results=[],{window:w,ocr,chinese,language,freeMiB:space,libraryMiB:library,ffmpeg}=info||{};
 const line=(key,title,status,label,note)=>results.push({key,title,status,label,note});
 line('frame','窗口采集',w===true?1:w===false?-1:0,w?'支持':w===false?'不支持':'暂无法确认',
 w?'游戏启动后会等待可见窗口。窗口最小化时无法读取。':'可先用手动记录，或在赛后导入结算截图。');
 const zh=typeof language==='string'&&/^zh(?:-|$)/i.test(language);
 line('ocr','文字识别',ocr?1:ocr===false?-1:0,ocr?(zh?'中文':language||'可用'):ocr===false?'未就绪':'暂无法确认',ocr?
  (zh?'已找到中文识别组件。请让净 RP 页面至少停留两秒。':chinese?'系统首选识别语言为 '+language+'，中文结算可将简体中文设为首选。':'中文结算建议在 Windows 语言选项中补装简体中文文字识别。'):
  '检查 Windows 的语言选项和文字识别组件。可先手动记分。');
 if(wantsVideo){
  line('video','录像组件',ffmpeg?1:ffmpeg===false?-1:0,ffmpeg?'已找到':ffmpeg===false?'未找到':'暂无法确认',ffmpeg?
    '已找到 FFmpeg。显卡编码、声音需要在首次试录时确认。':'完整解压内测包，确保 ffmpeg.exe 与跃点在同一文件夹。');
  const known=Number.isFinite(space)&&space>=0;
  line('space','可用空间',!known?0:space<512?-1:space<2048?0:1,known?(space<1024?Math.floor(space)+' MiB':(space/1024).toFixed(1)+' GiB'):'暂无法确认',
    !known?'先检查录像盘的剩余容量。':space<512?'不足 512 MiB，无法启动录像。请先腾出空间。':space<2048?'剩余空间较少，请及时转存录像。':'录像存在本机。回看缓存仅在保存片段时写入磁盘。');
  if(library>=5120)line('library','档案录像',-1,'已满','本档案录像达到 5 GiB，请先在精彩时刻转存或整理片段。');
  else if(library===-1)line('library','档案录像',0,'目录待检查','检查录像文件夹是否可用。');
  else if(library>=4608)line('library','档案录像',0,'接近 5 GiB','建议先转存较早的片段，腾出回存空间。');
  if(opt.good===false&&opt.bad===false)line('events','自动回存',0,'仅手动','精彩操作和下饭操作均已关闭。要自动回存，请到精彩时刻打开至少一种。');
 }
 return results;
}
function flightDetails(items){
 return items.map(r=>`<div class="flightLine" data-grade="${r.status}">${icon(r.status===1?'check':r.status===-1?'close':'clock',17)}<div><b>${esc(r.title)}</b><small>${esc(r.note)}</small></div><strong>${esc(r.label)}</strong></div>`).join('');
}
function flightLead(found,packOnly){
 return `<details id="flightStrip" class="flightStrip" data-found="${found.length}">
 <summary><span>${icon('shield',19)}<b>开局检查</b></span><small id="flightResult" role="status">正在检查本机组件…</small>${icon('next',15)}</summary>
 <div class="flightBody"><div class="flightMessage">${found.length?'已检测到 Apex。':'可先开启，游戏启动后再连接。'}${packOnly?'本次只追踪礼包。':'分数不确定时请到待核对查看。'}</div><div id="flightList"></div>
 <div class="between wrap"><small>只检查本机，不采集画面和声音</small><div class="row">${packOnly?'':btn('flight-read','试读分数','flash','text sm')}${btn('flight-refresh','重新检查','refresh','text sm')}</div></div><div class="trialSlot"></div></div></details>`;
}
async function flightProbe(strip,opt){
 if(!strip||!strip.isConnected||strip._pending)return;
 strip._pending=true;
 const key=strip.querySelector('[data-act="flight-refresh"]');
 if(key)key.disabled=true;
 try{
  const data=await api('recordingSetup').catch(()=>null);
  if(!strip.isConnected||!modal.open)return;
  const paint=()=>{
   if(!strip.isConnected||!modal.open)return;
   const more=strip.id==='flightFull'||$('#deskVideo')?.checked;
   const items=flightReadings(data,more,opt);
   const issue=items.filter(i=>i.status!==1);
   const text=strip.querySelector('#flightResult');
   text.textContent=issue.length?issue[0].title+' · '+issue[0].label+(issue.length>1?' 等 '+issue.length+' 项':''):
    (+strip.dataset.found>0?'已找到 Apex · ':'')+(more?'采集、识别和录像组件已就绪':'窗口采集和文字识别已就绪');
   text.dataset.grade=issue.length?Math.min(...issue.map(i=>i.status)):1;
   strip.querySelector('#flightList').innerHTML=flightDetails(items);
  };
  strip._paint=paint;paint();
 }finally{strip._pending=false;if(key)key.disabled=false}
}
function flightPanel(){
 dialog('开局检查',`<section id="flightFull">
 <div class="between"><b id="flightResult" role="status">正在检查本机组件…</b>${btn('flight-refresh','重新检查','refresh','soft sm')}</div>
 <div id="flightList"></div>
 <p class="hint">检查本机组件，不启动录像、不读取游戏和麦克风。进游戏后先试录一段，再检查是否有声音。</p>
 <div class="trialSlot"></div><div class="row end wrap top">${!watch.live&&!sessionState.armed?btn('flight-read','试读分数','flash','soft sm'):''}${btn('performance','性能与网络','trend','soft sm')+btn('go','录像设置','film','soft sm',11)}
 ${!real&&!watch.live&&!sessionState.armed?btn('desk-link','开启自动记录','circlePlay','primary sm'):''}</div></section>`);
 const panel=$('#flightFull');panel._opt=clipOptions(db.cfg.clipPrefs);
 return flightProbe(panel,panel._opt);
}
function flightAction(a,v,el){
 if(a==='flight-panel')return flightPanel();
 if(a==='flight-read')return selfCheck(el?.closest('#flightFull,#flightStrip'));
 if(a==='flight-card')return showTrial(+v);
 if(a==='flight-refresh'){
  const panel=el?.closest('#flightFull,#flightStrip');
  if(panel)return flightProbe(panel,panel._opt);
 }
}


// These three cards exercise the same Windows OCR and parser as still images.
// No recording, account token, name, saved screenshot or database write is used.
function trialSheet(index){
 const canvas=document.createElement('canvas');
 canvas.width=index===2?880:720;canvas.height=index===2?530:320;
 const g=canvas.getContext('2d');
 g.fillStyle=index===2?'#171c27':'#161c29';g.fillRect(0,0,canvas.width,canvas.height);
 if(index===2){
  g.fillStyle='#fff';g.font='42px Microsoft YaHei';
  ['小队排名 #3','击杀 / 助攻 / 击倒','5 / 2 / 6','造成伤害 1234','死亡 1','+75 RP'].forEach((t,i)=>g.fillText(t,48,60+i*76));
 }else{
  g.fillStyle='#bbbcc6';g.font='34px Microsoft YaHei';g.fillText('排名得分',48,64);
  g.fillStyle='#fff';g.font='bold 54px Microsoft YaHei';g.fillText('总计 RP',48,152);
  g.font='bold 74px Arial';g.fillText(index===0?'+128 RP':'-48 RP',48,256);
 }
 const url=canvas.toDataURL();
 const sheet={width:canvas.width,height:canvas.height,url};
 canvas.width=canvas.height=1;
 return sheet;
}
function showTrial(i){
 const panel=$('#scoreTrial'),b=panel?.querySelector('[data-v="'+i+'"]'),item=b?._sheet;
 if(!item)return;
 panel.querySelectorAll('.trialScore').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
 const view=panel.querySelector('.trialPicture');
 if(!view){
  const detail=panel.querySelector('.trialDetail');
  detail.hidden=false;detail.textContent=b._explain;fxChange(detail);return;
 }
 view.firstElementChild.src=item.url;
 view.firstElementChild.alt='内置'+['加分','扣分','个人战绩'][i]+'样张';
 view.lastElementChild.textContent=b._explain;
 fxChange(view);
}
function trialGrade(i,result){
 const goals=[128,-48,75],got=result?.rp;
 const fields=[['排名',3,result?.place],['击杀',5,result?.kills],['伤害',1234,result?.damage],['死亡',1,result?.deaths]];
 const score=Number.isInteger(got)?signed(got)+' RP':'没有读到';
 const good=got===goals[i]&&(i===2?result?.type==='game'&&fields.every(([,want,n])=>want===n):result?.type==='rp');
 const text='应为 '+signed(goals[i])+' RP，读到 '+(Number.isInteger(got)?score:'空值')+'。';
 return {good,score,explain:text+(i===2?fields.map(([k,n,g])=>k+' '+(g??'空')+(n===g?'':'（应为 '+n+'）')).join(' · '):'')};
}
async function selfCheck(container=null){
 if(inGame||watch.live||sessionState.armed)return toast('请先停止联动和等待，再试读样张。');
 if($('#scoreTrial')?._reading)return;
 const inline=!!container;
 if(!inline)dialog('本地识别自检',`<div class="trialSlot"></div><div class="between wrap top">
 ${btn('flight-panel','开局检查','shield','text sm')}<div class="row">${btn('flight-read','重新试读','refresh','soft sm')}${btn('close','完成','check','primary sm')}</div></div>`);
 const host=container||modal,slot=host.querySelector('.trialSlot'),key=host.querySelector('[data-act="flight-read"]');
 if(!slot||!slot.isConnected)return;
 slot.innerHTML=`<section id="scoreTrial" class="${inline?'trialCompact':''}">
 <div class="between"><b role="status" id="trialStatus">正在试读内置图片…</b><small class="muted" id="trialCount">0 / 3</small></div>
 <div class="trialBar"><i></i></div>
 <div class="trialCards">${['加分　+128','扣分　-48','结算　+75'].map((label,i)=>`<button type="button" class="trialScore" data-act="flight-card" data-v="${i}" disabled><small>${label}</small><span>等待</span></button>`).join('')}</div>
 ${inline?'<div class="trialDetail" hidden></div>':'<div class="trialPicture" hidden><img alt=""><p></p></div>'}
 <p class="hint trialTip">只检查本机图片识别。不会采集游戏画面、写入对局或联网。</p></section>`;
 const panel=slot.firstElementChild,status=$('#trialStatus'),tip=panel.querySelector('.trialTip'),count=$('#trialCount');
 const buttons=panel.querySelectorAll('.trialScore');
 let firstWeak=-1,passed=0,shown=false;
 const owner=db,started=performance.now(),valid=()=>panel.isConnected&&modal.open&&owner===db;
 panel._reading=true;if(key)key.disabled=true;
 try{
  for(let i=0;i<3;i++){
   if(!valid())return;
   if(inGame||watch.live||sessionState.armed){status.textContent='已暂停，可稍后重试';return}
   const button=buttons[i],field=button.lastElementChild,sheet=trialSheet(i);
   button._sheet=sheet;field.textContent='试读中';
   const lines=await api('ocr',{image:sheet.url.split(',')[1]});
   if(!valid())return;
   const result=evaluateFrame({width:sheet.width,height:sheet.height,lines},{nickname:'',position:'auto',mode:modes[0]});
   const grade=trialGrade(i,result);
   if(grade.good)passed++;else if(firstWeak===-1)firstWeak=i;
   button._explain=grade.explain;button.disabled=false;
   button.classList.add(grade.good?'readGood':'readWeak');
   field.innerHTML=icon(grade.good?'check':'note',16)+'<b>'+esc(grade.score)+'</b>';
   button.title=grade.explain;fxChange(field);
   count.textContent=(i+1)+' / 3';panel.querySelector('.trialBar i').style.transform='scaleX('+((i+1)/3)+')';
   if(!inline&&!shown){panel.querySelector('.trialPicture').hidden=false;showTrial(0);shown=true}
  }
  status.textContent=passed===3?'3 张样图识别通过':passed+' / 3 张通过，请人工核对';
  status.classList.add(passed===3?'positive':'negative');
  count.textContent='共 '+Math.round(performance.now()-started)+' ms';
  tip.textContent=passed===3?'仅代表样图结果。实战请在净 RP 页面停留约 2 秒，省资源模式约 4 秒。没记上时先看「待核对」。':'检查 Windows 的简体中文文字识别组件。分数不明确时，可在「对局记录」手动补记。';
  if(firstWeak>=0)showTrial(firstWeak);
 }catch(e){
  if(valid()){
   status.textContent='未能完成试读';status.classList.add('negative');
   tip.textContent=e.message||'请检查 Windows 文字识别组件。';
  }
 }finally{
  panel._reading=false;
  if(valid()){
   if(key)key.disabled=false;
   for(const b of buttons)if(b.disabled)b.lastElementChild.textContent='未测试';
  }
 }
}

// A local video editor. Event-driven, with at most one wakeup at a selected boundary.
var replayDesk=null;
const flightAvailable=document.body.dataset.sample==='1';
const flightDemo={sample:true,name:'flight.mp4',resolution:'1920 × 1080',
 thumb:'https://sample.droplog.invalid/flight.jpg',url:'https://sample.droplog.invalid/flight.mp4'};
function studioSample(){
 if(!flightAvailable)return toast('试飞样片未安装。');
 return studioOpen(flightDemo);
}
Object.assign(icons,{
  flagMark:'M5 21V4m0 1q4-4 8-1t7 0v10q-3 2-7 0t-8 1',
  frameL:'M5 5v14M19 5v14L9 12z',frameR:'M19 5v14M5 5v14l10-7z',
  scissors:'M8 8a3 3 0 1 1-.1-4.2A3 3 0 0 1 8 8zm0 8a3 3 0 1 0-.1 4.2A3 3 0 0 0 8 16zM8 8l12 12M8 16 20 4',
  loop:'M19 9l3-3-3-3M3 11V9q0-3 3-3h16M5 15l-3 3 3 3m16-10v4q0 3-3 3H2',
  radar:'M4 12a8 8 0 1 0 8-8m0 4a4 4 0 1 0 4 4m-4 0L4 4m0 0h5M4 4v5'
});
function studioPause(){
 const s=replayDesk;if(!s)return;
 studioReleaseDrag(s,false);studioStill(s);studioDisarm(s);s.video.pause();
}
function studioDispose(){
 const s=replayDesk;if(!s)return;
 replayDesk=null;
 studioReleaseDrag(s,false);s.bind.abort();studioStill(s);studioDisarm(s);s.video.pause();
 if(s.saving||s.readRank)api('clipSliceCancel').catch(()=>{});
 if(s.video.hasAttribute('src')){s.video.removeAttribute('src');s.video.load()}
}
function studioActive(s){
 return !!s&&s===replayDesk&&s.root.isConnected&&modal.open&&(s.x.sample||!real&&clipOwner===s.slot)&&users.active===s.slot;
}
function studioDisarm(s){clearTimeout(s.alarm);s.alarm=0}
function studioTime(n){
 const t=Math.max(0,Math.round(n*10));
 return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10;
}
function studioCues(data,duration){
 if(!Array.isArray(data))return [];
 return data.filter(p=>Array.isArray(p)&&Number.isInteger(p[0])&&p[0]>=0&&p[0]<clipReasons.length&&Number.isInteger(p[1])&&p[1]>=0&&p[1]<=duration*1000+50)
  .map(([reason,ms])=>({reason,ms,t:Math.min(duration,ms/1000),fight:reason===4||reason>=6}))
  .sort((a,b)=>a.t-b.t).slice(0,16);
}
function studioSpan(t,d){return [Math.max(0,t-3),Math.min(d,t+4.25)]}
function studioFights(cues,total){
 const out=[];
 for(const cue of cues){
  if(!cue.fight)continue;
  const next=studioSpan(cue.t,total),last=out.at(-1);
  if(last&&last[1]+.25>=next[0])last[1]=Math.max(last[1],next[1]);
  else out.push(next);
 }
 return out;
}
function studioBody(x){
 const step=(dir,label,k,key)=>btn('studio-step','',k,'icon sm',dir,label+' · '+key);
 const rates=[.25,.5,.75,1,1.25,1.5,2].map(n=>`<option value="${n}" ${n===1?'selected':''}>${n}×</option>`).join('');
 return `<section id="studio">
 <div class="studioLayout"><div class="studioScreen"><video class="replayVideo" playsinline autoplay controls preload="metadata" aria-label="${x.sample?'纸鹤回航试飞样片':'本地录像'}" src="${x.url}" poster="${x.thumb}"></video>
 <div id="studioMissing" hidden>画面未能载入，请刷新录像列表或尝试系统播放器。</div></div>
 <div class="studioSide">
 <div id="cuePanel">
 <div class="between"><b>事件标记</b><div class="row">${btn('studio-cue','','back','icon sm',-1,'上一标记 · [')}${btn('studio-cue','','next','icon sm',1,'下一标记 · ]')}</div></div>
 <small class="muted">点击从标记前 3 秒回看</small>
 <button type="button" data-act="studio-pin" class="soft sm" disabled title="在当前画面添加${x.sample?'临时':''}标记 · M">${icon('flagMark',15)}<span>标记此刻</span><kbd>M</kbd></button>
 <div id="clipMoments"></div>
 <div id="noCue" hidden>这段没有标记。拖动下方进度条，选中想重看的位置。</div>
 ${x.sample?'':`<div id="clipRank">${btn('studio-rp','查看回放 RP','bars','soft sm','','只读本机录像中的局中分数，不写入战绩')}</div>`}
 <div class="studioEyes">${btn('studio-quick',x.sample?'只看穿环':'只看交火','bolt','soft sm','','跳过标记以外的空档')}${btn('studio-loop','循环这波','loop','soft sm','','循环当前标记前 3 秒至后 4.25 秒')}</div></div>
 <div id="cutPanel" hidden>
 <div class="between"><b>选段</b>${btn('studio-back','返回标记','back','text sm')}</div>
 <div class="studioFields">
 ${['起点','终点'].map((label,i)=>`<div><button type="button" title="用播放位置设置${label} · ${i?'O':'I'}" class="soft sm" data-act="studio-edge" data-v="${i}">${i?'B':'A'} · 设为${label}</button><label for="edge${i}"><input type="number" min="0" step="0.01" id="edge${i}" aria-label="${label}秒数">秒</label></div>`).join('')}
 </div>
 <div class="between"><small id="cutSpan"></small>${btn('studio-repeat','循环预览','loop','soft sm')}</div>
 <label class="muteExport">静音导出<input type="checkbox" role="switch" id="cutMute" class="replayToggle"></label>
 <div id="cutHint" role="status"></div>
 <div id="studioSave">${btn('studio-save','另存 MP4','download','primary sm')+btn('studio-cancel','取消导出','close','soft sm')}</div>
 </div>
 </div></div>
 <div class="studioRail"><time id="studioAt">0:00.0</time>
 <div class="studioScrub"><div class="trackBase"></div><div id="rangeArt"></div><i id="scrubDone"></i>
 <div class="studioMask" aria-hidden="true"><i id="studioHead"></i></div>
 ${['起点','终点'].map((label,i)=>`<button type="button" hidden id="grip${i}" class="cutGrip" role="slider" aria-label="选段${label}" aria-orientation="horizontal" title="拖动调整${label}，方向键微调">${i?'B':'A'}</button>`).join('')}
 <input id="scrub" type="range" min="0" max="1000" step="1" value="0" aria-label="按时间定位"></div><time id="studioLength"></time></div>
 <div class="studioTools"><div class="row">${step(-1,'上一帧', 'frameL',',')}${step(1,'下一帧','frameR','.')}
 <select id="studioSpeed" title="回放速度" aria-label="回放速度">${rates}</select>
 ${btn('studio-edit','截取片段','scissors','soft sm','','另存选段，保留原片')}</div>
 ${x.sample?'<small class="sampleNote">试飞样片　·　不计入你的战绩和录像</small>':`<div class="row"><span id="playerStar">${bookmarkButton(x,true)}</span>${btn('clip-trash','删除','replayTrash','warn sm',x.name)}${btn('clip-external','系统播放器','link','soft sm',x.name)}</div>`}</div>
 </section>`;
}
function studioModes(s){
 if(!studioActive(s))return;
 for(const [key,on] of [['quick',s.quick],['loop',!!s.loop],['repeat',s.edit&&!!s.loop],['edit',s.edit]]){
  const b=s.root.querySelector('[data-act="studio-'+key+'"]');
  b.setAttribute('aria-pressed',String(on));
  if(key==='quick')b.disabled=s.fights.length===0||s.failed;
  if(key==='loop')b.disabled=!s.cues.length||s.failed;
  if(key==='edit')b.disabled=s.saving||s.readRank||s.failed||!s.canEdit;
 }
 s.root.querySelectorAll('[data-act="studio-cue"]').forEach(b=>b.disabled=!s.cues.length||s.failed);
 s.root.classList.toggle('editing',s.edit);
 $('#cutPanel').hidden=!s.edit;$('#cuePanel').hidden=s.edit;
 studioTrack(s);
}
function studioTrack(s){
 const percent=t=>Math.min(100,Math.max(0,t*100/s.duration)).toFixed(4)+'%';
 const windows=s.edit?[s.edges]:s.loop?[s.loop]:s.fights;
 studioGrips(s);
 const art=$('#rangeArt');
 if(s.cueCache!==s.cues||s.cachedDuration!==s.duration){
  s.cueCache=s.cues;s.cachedDuration=s.duration;
  art.innerHTML=s.cues.map(c=>`<em class="${c.manual?'handMark':c.fight?'fightMark':''}" style="left:${percent(c.t)}"></em>`).join('');
 }
 const bands=art.querySelectorAll('i');
 for(let i=0;i<windows.length;i++){
  const [a,b]=windows[i],band=bands[i]||art.appendChild(document.createElement('i'));
  band.style.left=percent(a);band.style.width=percent(b-a);
 }
 for(let i=windows.length;i<bands.length;i++)bands[i].remove();
}
function studioCursor(s,i,bring=false){
 if(i===s.current&&!bring)return;
 s.current=i;
 const buttons=$$('#clipMoments button[data-index]');
 for(let n=0;n<buttons.length;n++)buttons[n].setAttribute('aria-current',i===n?'true':'false');
 const b=buttons[i],rail=$('#clipMoments');
 if(b&&!s.edit&&rail.scrollHeight>rail.clientHeight){
  if(b.offsetTop<rail.scrollTop||b.offsetTop+b.offsetHeight>rail.scrollTop+rail.clientHeight)
   rail.scrollTop=b.offsetTop-Math.max(0,(rail.clientHeight-b.offsetHeight)/2);
 }
}
function studioPaint(s){
 if(!studioActive(s))return;
 const t=Math.max(0,Math.min(s.duration,s.video.currentTime));
 const slider=$('#scrub');slider.value=Math.round(t*1000);
 const stamp=studioTime(t);
 if($('#studioAt').textContent!==stamp){
  $('#studioAt').textContent=stamp;slider.setAttribute('aria-valuetext',stamp);
 }
 $('#scrubDone').style.transform=`scaleX(${t/s.duration})`;
 studioMotion(s,t);
 if(s.cues.length&&!s.loop){
  let i=0;
  for(;i+1<s.cues.length&&s.cues[i+1].t<=t+.04;i++){}
  if(i>0&&s.cues[i-1].manual&&s.cues[i-1].t===s.cues[i].t)i--;
  if(i+1<s.cues.length&&t>s.cues[i].t+4.25&&t>=s.cues[i+1].t-3)i++;
  if(s.pinned!=null){
   const cue=s.cues[s.pinned];
   if(cue&&t>=cue.t-3.15&&t<=cue.t+.1)i=s.pinned;else s.pinned=null;
  }
  studioCursor(s,i);
 }
}
function studioPlay(s){
 if(!studioActive(s)||document.hidden||inGame||s.saving||s.failed)return;
 s.video.play().catch(e=>{if(studioActive(s)&&e.name!=='AbortError')toast('请点播放继续')});
}
function studioGoto(s,t,play=false){
 if(!studioActive(s)||!Number.isFinite(t)||s.failed||s.saving)return;
 studioDisarm(s);
 const pos=Math.max(0,Math.min(t,s.duration));
 if(!s.video.readyState){s.deferred={t:pos,play};return}
 s.video.currentTime=pos;studioPaint(s);
 if(play)studioPlay(s);
}
function studioFollow(s){
 if(!studioActive(s))return;
 studioDisarm(s);studioPaint(s);
 const v=s.video;
 if(s.failed||s.saving||v.seeking||inGame||document.hidden||v.paused&&!v.ended)return;
 const t=v.currentTime;
 let end;
 if(s.loop){
  const [a,b]=s.loop;
  if(t>=b-.012||v.ended||t<a-.07){studioGoto(s,a,true);return}
  end=b;
 }else if(s.quick){
  const segment=s.fights.find(([,b])=>b>t+.012);
  if(!segment||v.ended){v.pause();s.quick=false;studioModes(s);return}
  if(t<segment[0]-.07){studioGoto(s,segment[0],true);return}
  end=segment[1];
 }else return;
 if(!v.paused&&!v.ended&&!v.seeking&&v.readyState>=2)
  s.alarm=setTimeout(()=>studioFollow(s),Math.max(24,1000*(end-t)/Math.max(.25,v.playbackRate)));
}
function studioCutInfo(s){
 if(!s.edit)return;
 const a=Number($('#edge0').value),b=Number($('#edge1').value);
 const good=$('#edge0').value!==''&&$('#edge1').value!==''&&Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=s.duration+.0001&&b-a>=.49999;
 s.cutValid=good;
 if(good)s.edges=[a,b];
 for(const id of ['edge0','edge1','cutMute'])$('#'+id).disabled=s.saving;
 for(const el of $$('#cutPanel button:not([data-act="studio-cancel"])'))el.disabled=s.saving;
 for(const key of ['save','repeat'])$('[data-act="studio-'+key+'"]').disabled=!good||s.saving;
 $('#studioSave [data-act="studio-save"]').hidden=s.saving;
 $('#studioSave [data-act="studio-cancel"]').hidden=!s.saving;
 $('#cutSpan').textContent=good?(b-a).toFixed(2)+' 秒':'检查时间';
 $('#cutHint').textContent=s.saving?'正在另存，关闭回放将取消。':!good?'起点不能为负，时长至少 0.5 秒且不能超过原片。':$('#cutMute').checked?'导出无声副本，保留原片。':'保留原片声音，可能含语音。';
 studioTrack(s);
}
function studioEdit(s,on){
 if(!studioActive(s)||s.saving||on&&!s.canEdit)return;
 studioReleaseDrag(s,false);s.video.pause();s.edit=on;s.quick=false;s.loop=null;s.pinned=null;studioDisarm(s);
 if(on){
  const t=s.cues[s.current]?.t??s.video.currentTime;
  const [a,b]=s.cues.length?studioSpan(t,s.duration):[0,s.duration];
  s.edges=[a,b];$('#edge0').value=a.toFixed(2);$('#edge1').value=(Math.floor((b+.000001)*100)/100).toFixed(2);
  studioCutInfo(s);
 }
 studioModes(s);fxChange(on?$('#cutPanel'):$('#cuePanel'));
}
async function studioSave(s){
 if(!studioActive(s)||!s.edit||!s.canEdit||s.saving||s.failed||s.drag)return;
 studioCutInfo(s);
 if(!s.cutValid)return;
 if(gamePresent!==false||watch.live||sessionState.armed||inGame){$('#cutHint').textContent='请退出游戏并停止自动记录，再另存选段。';return}
 s.video.pause();s.loop=null;s.quick=false;s.saving=true;
 studioDisarm(s);studioCutInfo(s);studioModes(s);
 let note;
 try{
  const r=await api('clipSlice',{slot:s.slot,name:s.x.name,sample:!!s.x.sample,start:Math.round(s.edges[0]*1000),end:Math.round(s.edges[1]*1000),muted:$('#cutMute').checked});
  if(!studioActive(s))return;
  note=r?.saved?'已保存 '+r.title+' · '+(r.size<104858?Math.max(1,Math.round(r.size/1024))+' KB':(r.size/1048576).toFixed(1)+' MB'):r?.stopped?'导出已取消。':'已取消另存。';
 }catch(e){note=e.message||'未能导出，请检查原片。'}
 finally{
  s.saving=false;
  if(studioActive(s)){
   studioCutInfo(s);studioModes(s);
   $('#cutHint').textContent=note;
   if(note?.startsWith('已保存'))toast('选段已另存，原录像未改动');
  }
 }
}
function studioPick(s,index){
 if(!studioActive(s)||s.failed||s.saving||s.edit||!s.cues[index])return;
 const cue=s.cues[index];s.quick=false;s.pinned=index;
 if(s.loop)s.loop=studioSpan(cue.t,s.duration);
 studioCursor(s,index,true);studioModes(s);
 studioGoto(s,cue.t-3,true);
}
function studioAction(a,v){
 if(a==='studio-sample')return studioSample();
 const s=replayDesk;
 if(!studioActive(s))return;
 if(a==='studio-cancel'&&s.saving){
  const key=$('[data-act="studio-cancel"]');key.disabled=true;
  return api('clipSliceCancel').finally(()=>{if(key.isConnected)key.disabled=false});
 }
 if(s.saving||s.failed||s.drag)return;
 const movie=s.video;
 switch(a){
  case 'studio-rp':return studioRanks(s);
  case 'studio-rp-at':{
   const cue=s.rankPoints?.[Number(v)];if(!cue||s.edit)return;
   s.quick=false;s.loop=null;studioModes(s);s.video.pause();studioGoto(s,cue[0]/1000);return;
  }
  case 'studio-pin':return studioPin(s);
  case 'studio-unpin':return studioPin(s,+v);
  case 'studio-save':return studioSave(s);
  case 'studio-back':return studioEdit(s,false);
  case 'studio-edit':return studioEdit(s,!s.edit);
  case 'studio-cue':
   if(!s.edit&&s.cues.length)return studioPick(s,(s.current+(+v<0?-1:1)+s.cues.length)%s.cues.length);
   break;
  case 'studio-quick':
   if(!s.fights.length||s.edit)return;
   s.quick=!s.quick;s.loop=null;s.pinned=null;studioModes(s);studioDisarm(s);
   if(s.quick)studioGoto(s,s.fights[0][0],true);
   break;
  case 'studio-repeat':
  case 'studio-loop':{
   if(s.edit){studioCutInfo(s);if(!s.cutValid)return}
   else if(!s.cues[s.current])return;
   s.quick=false;s.pinned=null;
   s.loop=s.loop?null:s.edit?[...s.edges]:studioSpan(s.cues[s.current].t,s.duration);
   studioModes(s);studioDisarm(s);
   if(s.loop)studioGoto(s,s.loop[0],true);
   break;
  }
  case 'studio-step':{
   movie.pause();s.loop=null;s.quick=false;s.pinned=null;studioModes(s);
   const index=Math.round(movie.currentTime*60)+(+v<0?-1:1);
   studioGoto(s,Math.min(index/60,Math.max(0,s.duration-1/60)));break;
  }
  case 'studio-edge':
   if(!s.edit||!(v==='0'||v==='1'))return;
   movie.pause();s.loop=null;studioDisarm(s);
   $('#edge'+v).value=Math.min(Math.floor(s.duration*100)/100,movie.currentTime).toFixed(2);
   studioCutInfo(s);studioModes(s);fxChange($('#edge'+v));break;
 }
}
function studioPrepare(s){
 const v=s.video;
 const ms=s.x.sample?18:Number(s.x.name.split('_')[2])/1000;
 const duration=Number.isFinite(v.duration)&&v.duration>0?Math.min(ms,v.duration):ms;
 s.duration=Math.max(.01,duration);s.canEdit=s.duration>=.5&&ms<=120&&s.x.resolution==='1920 × 1080';
 $('#studioLength').textContent=studioTime(s.duration);
 $('#scrub').max=Math.round(s.duration*1000);
 $('#edge0').max=$('#edge1').max=s.duration;
 const key=$('[data-act="studio-edit"]');
 if(!s.canEdit)key.title='仅支持长度 0.5 至 120 秒的 1080p 原片';
}
async function studioOpen(x){
 dialog(x.sample?'纸鹤回航 · 回放练习':clipTypes[x.kind]+' · '+clipReasons[x.why],studioBody(x),true);
 modal.classList.add('studioModal');
 modal.querySelector('.dialoghead h2').insertAdjacentHTML('afterend',`<span class="studioMeta">${x.sample?'试飞样片　·　1080p60　·　18 秒':`${seasonDate(x.at)}　·　${x.resolution}　·　${x.size}`}</span>`);
 const s=replayDesk={x,slot:x.sample?users.active:clipOwner,root:$('#studio'),video:$('.replayVideo'),cues:[],current:-1,fights:[],alarm:0,bind:new AbortController(),quick:false,edit:false,pinned:null,loop:null,edges:[0,0],failed:false,saving:false};
 const v=s.video;
 const on=(el,ev,fn)=>el.addEventListener(ev,fn,{signal:s.bind.signal});
 studioPrepare(s);studioModes(s);studioPaint(s);
 studioGripEvents(s,on);
 if(typeof ResizeObserver!=='undefined'){
  const listSize=new ResizeObserver(()=>{
   if(studioActive(s)&&s.current>=0&&!s.edit)studioCursor(s,s.current,true);
  });
  listSize.observe($('#clipMoments'));
  s.bind.signal.addEventListener('abort',()=>listSize.disconnect(),{once:true});
 }
 on(v,'loadedmetadata',()=>{
  if(!studioActive(s))return;
  studioPrepare(s);studioModes(s);
  if(s.deferred){const {t,play}=s.deferred;s.deferred=null;studioGoto(s,t,play)}
 });
 const failed=()=>{
  if(!studioActive(s))return;
  s.failed=true;studioStill(s);studioDisarm(s);s.video.pause();$('#studioMissing').hidden=false;
  if(s.edit)studioEdit(s,false);
  for(const ctrl of $$('#studio button[data-act^="studio-"],#studioSpeed,#scrub'))ctrl.disabled=true;
 };
 on(v,'error',failed);
 if(v.error)failed();
 on(v,'play',()=>{if(document.hidden||inGame||s.saving||!studioActive(s))v.pause()});
 for(const ev of ['pause','seeking','waiting'])on(v,ev,()=>{studioDisarm(s);studioStill(s)});
 for(const ev of ['playing','timeupdate','seeked','ratechange','ended'])on(v,ev,()=>studioFollow(s));
 on($('#scrub'),'input',e=>{
  s.quick=false;s.loop=null;s.pinned=null;studioModes(s);
  studioGoto(s,+e.currentTarget.value/1000);
 });
 on($('#studioSpeed'),'change',e=>{const n=+e.currentTarget.value;if([.25,.5,.75,1,1.25,1.5,2].includes(n))v.playbackRate=n});
 on(v,'ratechange',()=>{if(studioActive(s))$('#studioSpeed').value=String(v.playbackRate)});
 for(const key of ['#edge0','#edge1','#cutMute'])on($(key),'input',()=>{
  s.loop=null;studioDisarm(s);studioCutInfo(s);studioModes(s);
 });
 on(document,'keydown',e=>{
  if(!studioActive(s)||s.drag||e.isComposing||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||s.saving||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
  const k=(s.edit&&{i:['studio-edge','0'],o:['studio-edge','1']}[e.key])||{m:['studio-pin'],',':['studio-step','-1'],'.':['studio-step','1'],'[':['studio-cue','-1'],']':['studio-cue','1']}[e.key];
  if(!k)return;
  e.preventDefault();if(e.key!=='m'||!e.repeat)studioAction(...k);
 });
 if(inGame||document.hidden)v.pause();
 const src={slot:s.slot,name:x.name};
 const [data,pins]=x.sample?[[[4,4000],[7,7250],[8,15800]],[]]:
  await Promise.all([api('clipCues',src).catch(()=>[]),api('clipPins',src).catch(()=>null)]);
 if(!studioActive(s))return;
 s.recorded=studioCues(data,s.duration);
 s.pins=pins;s.pinBusy=false;
 studioRenderMarkers(s);
}
function studioRenderMarkers(s){
 const manual=(s.pins||[]).filter(ms=>ms>=0&&ms<s.duration*1000).map(ms=>({ms,t:ms/1000,fight:true,manual:true}));
 s.cues=s.recorded.concat(manual).sort((a,b)=>a.t-b.t||Number(!!b.manual)-Number(!!a.manual));
 s.fights=studioFights(s.cues,s.duration);
 const key=$('[data-act="studio-pin"]');
 key.disabled=s.failed||!s.pins||s.pinBusy;
 if(!s.pins){
  key.title='请检查片段和标记文件后重新打开。';key.querySelector('span').textContent='标记不可用';
 }else key.querySelector('span').textContent=s.pins.length?'标记此刻 · '+s.pins.length+'/8':'标记此刻';
 s.current=-1;
 $('#clipMoments').innerHTML=s.cues.map((c,i)=>{
  const label=c.manual?(s.x.sample?'临时标记':'手动标记'):s.x.sample?['第一道环','连续穿环','终点'][s.recorded.indexOf(c)]:clipReasons[c.reason];
  const jump=`<button type="button" data-index="${i}" data-act="clip-seek" data-v="${c.ms}" title="从 ${studioTime(Math.max(0,c.t-3))} 开始回放">
   <i></i><span>${label}</span><time>${studioTime(c.t)}</time></button>`;
  return c.manual?`<div class="handCue">${jump}${btn('studio-unpin','','close','icon sm',c.ms,'移除这个标记 · '+studioTime(c.t))}</div>`:jump;
 }).join('');
 $('#noCue').hidden=!!s.cues.length;
 $('#clipMoments').hidden=!s.cues.length;
 studioModes(s);studioPaint(s);
}
function seekMoment(ms,el){
 const s=replayDesk;
 if(!studioActive(s)||!Number.isFinite(ms))return;
 const i=el&&el.dataset.index!=null?+el.dataset.index:s.cues.findIndex(c=>c.ms===ms);
 if(i>=0&&s.cues[i]?.ms===ms)return studioPick(s,i);
 studioGoto(s,ms/1000-3,true);
}

// Interpolate the playhead on the compositor between media events. Pausing,
// seeking, minimizing, low motion or leaving the player releases both effects.
function studioStill(s){
 if(!s?.motion)return;
 for(const a of s.motion)a.cancel();
 s.motion=null;s.root.classList.remove('studioSmooth');
}
function studioMotion(s,t){
 const video=s.video;
 if(flightFx.level!==2||s.failed||s.saving||s.drag||document.hidden||inGame||video.paused||video.ended||video.seeking||video.readyState<3||t>=s.duration){
  studioStill(s);return;
 }
 if(!s.motion){
  const head=$('#studioHead'),bar=$('#scrubDone');
  if(!head?.animate||!bar)return;
  s.motion=[];
  try{
   const opt={duration:s.duration*1000,easing:'linear',fill:'forwards'};
   s.motion.push(head.animate([{transform:'translateX(0)'},{transform:'translateX(100%)'}],opt));
   s.motion.push(bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],opt));
   for(const a of s.motion){a.playbackRate=video.playbackRate;a.currentTime=t*1000}
   s.root.classList.add('studioSmooth');
  }catch{studioStill(s)}
  return;
 }
 for(const a of s.motion){
  if(a.playbackRate!==video.playbackRate)a.playbackRate=video.playbackRate;
  if(Math.abs(a.currentTime-t*1000)>85)a.currentTime=t*1000;
 }
}
function studioGrips(s){
 for(let i=0;i<2;i++){
  const grip=$('#grip'+i);
  grip.hidden=!s.edit||!s.cutValid;
  if(grip.hidden)continue;
  const t=s.edges[i];
  grip.disabled=s.saving||s.failed;
  grip.style.left=t*100/s.duration+'%';
  grip.setAttribute('aria-valuenow',String(t));
  grip.setAttribute('aria-valuemin',String(i?Math.round((s.edges[0]+.5)*100)/100:0));
  grip.setAttribute('aria-valuemax',String(i?Math.floor(s.duration*100)/100:Math.round((s.edges[1]-.5)*100)/100));
  grip.setAttribute('aria-valuetext',t.toFixed(2)+' 秒');
 }
}
function studioTrimAt(s,i,seconds,final=false){
 if(!studioActive(s)||!s.edit||!s.cutValid||!Number.isFinite(seconds)||s.saving||s.failed)return;
 const min=i?Math.round(s.edges[0]*100)+50:0;
 const max=i?Math.floor((s.duration+.000001)*100):Math.round(s.edges[1]*100)-50;
 const next=Math.max(min,Math.min(max,Math.round(seconds*100)))/100;
 if(!final&&next===s.edges[i])return;
 const hadLoop=!!s.loop;
 s.video.pause();s.loop=null;studioDisarm(s);
 $('#edge'+i).value=next.toFixed(2);
 studioCutInfo(s);if(hadLoop)studioModes(s);
 if(final||!s.video.seeking)studioGoto(s,i?Math.max(s.edges[0],next-1/60):next);
}
function studioReleaseDrag(s,apply){
 const drag=s.drag;if(!drag)return;
 s.drag=null;cancelAnimationFrame(drag.frame);
 const el=drag.grip;el.classList.remove('dragging');
 if(el.hasPointerCapture(drag.id))el.releasePointerCapture(drag.id);
 if(apply)studioTrimAt(s,drag.i,drag.t,true);
}
function studioGripEvents(s,on){
 for(let i=0;i<2;i++){
  const grip=$('#grip'+i);
  on(grip,'pointerdown',e=>{
   if(!studioActive(s)||!s.edit||!s.cutValid||s.saving||s.drag||s.failed||e.button!==0)return;
   const track=$('.studioScrub').getBoundingClientRect();if(!track.width)return;
   grip.setPointerCapture(e.pointerId);grip.focus({preventScroll:true});
   s.drag={i,grip,id:e.pointerId,origin:e.clientX,start:s.edges[i],t:s.edges[i],scale:s.duration/track.width,frame:0};
   grip.classList.add('dragging');s.video.pause();s.loop=null;
   studioDisarm(s);studioModes(s);e.preventDefault();
  });
  on(grip,'pointermove',e=>{
   const d=s.drag;if(!d||d.id!==e.pointerId||d.i!==i)return;
   d.t=d.start+(e.clientX-d.origin)*d.scale;
   if(!d.frame)d.frame=requestAnimationFrame(()=>{d.frame=0;if(s.drag===d)studioTrimAt(s,i,d.t)});
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])on(grip,name,e=>{
   const d=s.drag;if(!d||d.id!==e.pointerId||d.i!==i)return;
   if(name==='pointerup')d.t=d.start+(e.clientX-d.origin)*d.scale;
   studioReleaseDrag(s,true);
  });
  on(grip,'keydown',e=>{
   if(!s.edit||s.saving||s.drag||e.altKey||e.metaKey||e.ctrlKey)return;
   const step=e.shiftKey ? .5 : .01;
   const offsets={ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step,PageUp:1,PageDown:-1,Home:-s.duration,End:s.duration};
   if(!Object.hasOwn(offsets,e.key))return;
   e.preventDefault();e.stopPropagation();studioTrimAt(s,i,s.edges[i]+offsets[e.key],true);
  });
 }
}


async function studioPin(s,remove){
 if(!studioActive(s)||!s.pins||s.edit||s.failed||s.pinBusy||s.saving||inGame||!s.video.readyState)return;
 const add=remove===undefined;
 const at=add?Math.max(0,Math.min(Math.floor(s.duration*1000)-1,Math.round(s.video.currentTime*1000))):remove;
 if(add&&s.pins.length>=8)return toast('一段最多标 8 处，可先移除较早的标记。');
 if(add&&s.pins.some(n=>Math.abs(n-at)<250))return toast('这里已有手动标记。');
 if(!add&&!s.pins.includes(at))return;
 const button=$('[data-act="studio-pin"]');
 s.pinBusy=true;button.disabled=true;
 try{
  const pins=s.x.sample?(add?[...s.pins,at].sort((a,b)=>a-b):s.pins.filter(x=>x!==at)):
   await api('clipPins',{slot:s.slot,name:s.x.name,at,add,expected:s.pins.join(',')});
  if(!studioActive(s))return;
  s.pinBusy=false;s.pins=pins;s.quick=false;s.loop=null;s.pinned=null;studioDisarm(s);
  studioRenderMarkers(s);
  if(add){
   const i=s.cues.findIndex(c=>c.manual&&c.ms===at);
   if(i>=0){
    studioCursor(s,i,true);fxFlag($('#clipMoments button[data-index="'+i+'"] i'));
   }
  }
  toast(add?(s.x.sample?'已在样片临时标记，关闭后清除':'已标记 '+studioTime(at/1000)+'，原片未改动'):'手动标记已移除');
 }catch(e){
  if(studioActive(s))toast(e.message||'未能保存标记，请重新打开片段。');
 }finally{
  s.pinBusy=false;if(button.isConnected)button.disabled=s.failed||!s.pins;
 }
}

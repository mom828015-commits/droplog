// A flight path drawn once. No animation loop, frame polling or idle WebView timers.
Object.assign(icons,{
 motion:'M2 9h6M4 13h3m-1 4h3M9 7l12-4-4 17-4-6-5-2 13-9m-8 11-2 6 5-3',
 feather:'M3 21 16 8M6 18 7 11 13 5a4.5 4.5 0 0 1 7 6l-7 6-7 1m4-5h7',
 flash:'M3 6v-2h4m10 0h4v3M3 17v3h4m10 0h4v-3M7 13l3-3 3 3 4-5m-3 0h3v3',
 backTo:'M4 11h11a5 5 0 0 1 0 10H9M9 5l-6 6 6 6'
});
const fxPref=matchMedia('(prefers-reduced-motion: reduce)');
const flightFx={value:/^[012][01]$/.test(document.body.dataset.appearance)?document.body.dataset.appearance:'21',
 level:0,open:false,pending:false,halt:null,active:new Set(),lastPage:-1,profile:null,scoreKey:null,entry:null};
const fxEasing='cubic-bezier(.18,.79,.24,1)';
function fxState(){
 const f=flightFx;
 const blocked=document.hidden||inGame||fxPref.matches;
 const level=blocked?0:watch.live?Math.min(+f.value[0],1):+f.value[0];
 if(level!==f.level||String(level)!==document.body.dataset.fx){
  f.level=level;document.body.dataset.fx=level;
  for(const x of f.active)x.cancel();
  f.active.clear();
  if(level!==2)f.halt?.(false);
 }
 if(document.hidden||inGame)studioPause();
 else if(typeof replayDesk!=='undefined'&&replayDesk&&level!==2)studioStill(replayDesk);
}
function fxTween(node,frames,duration=210,delay=0,easing=fxEasing){
 if(!node||!node.isConnected||!flightFx.level||!node.animate||inGame||document.hidden||fxPref.matches)return;
 const light=flightFx.level===1;
 const opts=light?{duration:95,easing:'ease-out'}:{duration,delay,easing,fill:'backwards'};
 try{
  const anim=node.animate(light?[{opacity:.72},{opacity:1}]:frames,opts);
  const forget=()=>flightFx.active.delete(anim);
  anim.onfinish=anim.oncancel=forget;
  flightFx.active.add(anim);
  return anim;
 }catch{} // Older runtimes can use the fully styled static state.
}
function fxLift(node,i=0,h=9){
 return fxTween(node,[{opacity:.22,transform:`translateY(${h}px)`},{opacity:1,transform:'none'}],248,Math.min(4,i)*28);
}
function fxChange(node){
 if(!node||!flightFx.level)return;
 fxTween(node,[{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],185);
}
function fxCrest(){
 return `<svg class="paperBird" width="320" height="280" viewBox="-172 -155 344 298" fill="none" aria-hidden="true">
 <g class="birdAssembly">
  <g class="foldBack"><path fill="#df814c" d="M-43 3 -74 -124 58 -18 12 23Z"/><path fill="#fcb072" d="M-74 -124 5 -24 -13 12Z"/><path fill="#a94030" d="M-32 -53 -74 -124 58 -18Z"/></g>
  <g class="foldTail"><path fill="#f49056" d="M13 -14 167 -78 72 9 -10 47Z"/><path fill="#ffca85" d="M167 -78 38 -5 59 0Z"/><path fill="#c34c32" d="M167 -78 67 14 29 17Z"/></g>
  <g class="foldNeck"><path fill="#f7c48a" d="M-99 -97 -62 -51 3 -9 -34 53 -71 -13Z"/><path fill="#fff0c9" d="M-99 -97 -71 -13 -54 4Z"/><path fill="#d17342" d="M-99 -97 -55 4 -34 53Z"/>
   <path fill="#feae6a" d="M-99 -97 -121 -91 -152 -53 -88 -79Z"/><path fill="#fb643d" d="M-152 -53 -99 -97 -88 -79Z"/><path fill="#fbc585" d="M-152 -53 -97 -86 -88 -79Z"/></g>
  <g class="foldWing"><path fill="#fff1d0" d="M-56 -17 85 -149 43 6 -22 24Z"/><path fill="#ffc07d" d="M-56 -17 85 -149 8 -4Z"/><path fill="#f5864b" d="M85 -149 8 -4 -24 18Z"/><path fill="#f86440" d="M-24 18 8 -4 44 -5Z"/><path fill="#ffe3ad" d="M85 -149 31 -11 43 6Z"/></g>
  <path fill="#b54333" d="M-71 -13 6 -32 69 8 13 64 -34 53Z"/>
  <path fill="#f67644" d="M-71 -13 6 -32 -34 53Z"/><path fill="#ffbe78" d="M6 -32 69 8 9 30Z"/>
  <path fill="#e35332" d="M9 30 69 8 13 64Z"/><path fill="#fc8850" d="M-34 53 6 -32 13 64Z"/>
  <g class="foldFront"><path fill="#fdd092" d="M-71 -13 69 8 -111 102Z"/><path fill="#ffefd1" d="M-71 -13 -20 10 -111 102Z"/><path fill="#ffa766" d="M-20 10 69 8 -111 102Z"/>
   <path fill="#e56a3c" d="M69 8 -7 43 -111 102Z"/><path fill="#fff9da" d="M-70 -13 2 -6 -20 10Z"/></g>
  <path d="M-71 -13 69 8M-20 10 -71 -13M-20 10 -111 102M-71 -13 -99 -97 -152 -53" stroke="#fff7df" stroke-width=".9" opacity=".72"/>
 </g></svg>`;
}
function fxFlightArt(){
 const ticks=Array.from({length:60},(_,i)=>`<path d="M0 -186v${i%5?4:13}" stroke-width="${i%5?.9:1.5}" transform="rotate(${6*i})"/>`).join('');
 return `<div class="flightScene" aria-hidden="true">
 <svg class="flightChart" viewBox="0 0 920 510" fill="none">
  <g stroke="#ffc88d" opacity=".28" stroke-width=".75">
  <path d="M35 52H885M35 458H885M76 23V486M844 23V486M35 256H885M646 26V481" stroke-dasharray="3 6"/>
  <path d="M62 52H90M76 38V66M62 458H90M76 444V472M830 52H858M844 38V66M830 458H858M844 444V472"/>
  <path d="M92 72H155M92 78H116M768 432H831M806 438H831"/>
  </g>
  <g transform="translate(646 256)">
   <g class="dialTurn" stroke="#f4b479"><g opacity=".58">${ticks}</g>
    <circle r="169" opacity=".32"/><circle r="150" opacity=".28" stroke-dasharray="2 5"/>
    <path d="M-169 0a169 169 0 0 1 169 -169m169 169a169 169 0 0 1-169 169" stroke-width="2"/>
    <circle r="119" opacity=".28"/><path d="M0-199l-5-8h10ZM199 0l8-5v10Z" fill="#ffb972"/>
   </g>
   <path d="M-131 -131 131 131M131 -131 -131 131" stroke="#f7b678" opacity=".18"/>
  </g>
  <path d="M-75 396Q105 412 200 380C310 344 399 409 502 336C553 300 540 249 605 239" class="flightRoute" stroke="#f1865a" stroke-width="1.6" stroke-linecap="round" pathLength="1"/>
  <g fill="#ffbd83"><circle cx="200" cy="380" r="3"/><circle cx="502" cy="336" r="4"/></g>
  <g stroke="#ffbd83" opacity=".68"><circle cx="200" cy="380" r="8"/><circle cx="502" cy="336" r="10"/></g>
 </svg>
 <div class="paperWing">${fxCrest()}</div>
 <div class="flightType"><div class="launchBrand">${$('.brand svg').outerHTML}<span>跃点</span></div>
 <div class="flightName">DROPLOG</div><div class="flightSlogan">战绩记录 <i></i> 高光回放</div></div>
 </div>`;
}
function launchIntro(){
 const f=flightFx,layer=$('#launch');if(!layer)return;
 if(f.level!==2||f.value[1]==='0'||document.hidden||inGame){layer.remove();return}
 layer.innerHTML=fxFlightArt();
 let guard=0,closed=false;
 const done=(enter=true)=>{
  if(closed)return;
  closed=true;clearTimeout(guard);window.removeEventListener('keydown',skip);
  layer.remove();f.halt=null;
  if(enter&&f.lastPage===tab&&f.level===2&&!modal.open)fxLanding(true);
 };
 const skip=()=>done(false);
 f.halt=done;
 layer.addEventListener('pointerdown',skip,{once:true});
 window.addEventListener('keydown',skip,{once:true});
 layer.addEventListener('animationend',e=>{if(e.target===layer)done()});
 layer.classList.add('takeoff');
 guard=setTimeout(()=>done(),1500);
}
function fxMenuTop(){
 return flightFx.level===2?$('#nav .on')?.getBoundingClientRect().top:null;
}
function fxLanding(boot=false){
 if(!flightFx.level||document.hidden||inGame)return;
 if(boot){fxTrail();return}
 const parts=tab===0?$$('.deskHero,.deskMap,.deskLaunch>.deskCard,.deskToday,.deskBottom'):
  [...view.children].filter(el=>!el.hidden&&!['STYLE','SCRIPT'].includes(el.tagName)).slice(0,5);
 if(flightFx.level===1){fxLift(view);return}
 fxTween($('#title'),[{opacity:.45,transform:'translateX(-6px)'},{opacity:1,transform:'none'}],174);
 // Avoid transforming a whole scroll surface, map editor or atlas. Only reveal the controls.
 if([9,13].includes(tab)){fxChange($('#actions'));return}
 parts.forEach((el,i)=>fxLift(el,Math.min(4,i),tab===0&&i<2?6:10));
 fxGraph();if(tab===0)fxTrail();
}
function fxRendered(prevTop){
 const f=flightFx,changed=f.lastPage!==tab||f.profile!==db||f.demo!==!!real;
 f.lastPage=tab;f.profile=db;f.demo=!!real;
 if(changed&&f.level&&(!$('#launch')||!f.halt)){
  if(f.level===2){
   const current=$('#nav button.on'),marker=current?.querySelector('.navInk');
   if(marker&&Number.isFinite(prevTop)){
    const delta=prevTop-current.getBoundingClientRect().top;
    if(delta)fxTween(marker,[{transform:`translateY(${delta}px) scaleY(.65)`},{transform:'translateY(0) scaleY(1)'}],249);
   }
  }
  fxLanding();
 }
 const score=$('.deskToday .stats .stat:nth-child(2) .num');
 if(score){
  if(!changed&&f.scoreKey!==null&&f.scoreKey!==score.textContent)fxChange(score);
  f.scoreKey=score.textContent;
 }else f.scoreKey=null;
}
function fxGraph(){
 if(flightFx.level!==2)return;
 const plot=$('.chart svg');
 if(!plot)return;
 const line=plot.querySelector('polyline, path[fill="none"]');
 if(line)fxTween(line,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],412,15);
 const dots=plot.querySelectorAll('circle[data-v]');
 for(let i=0;i<dots.length&&i<32;i++)fxTween(dots[i],[{opacity:.1},{opacity:1}],145,Math.round(247*i/dots.length));
}
function fxPanel(wasOpen){
 if(!flightFx.level)return;
 if(wasOpen){fxChange(modal.firstElementChild);return}
 fxTween(modal,[{opacity:.28,transform:'translateY(12px) scale(.99)'},{opacity:1,transform:'translateY(0) scale(1)'}],192);
}
function fxSegmentBefore(button){
 if(flightFx.level!==2||!button.matches('.seg button:not(.on)'))return;
 const node=button.parentElement.querySelector('button.on');
 return node?{left:node.getBoundingClientRect().left,width:node.offsetWidth,act:button.dataset.act,v:button.dataset.v}:null;
}
function fxSegmentAfter(rect){
 if(!rect||flightFx.level!==2)return;
 const el=$$('.seg button.on').find(b=>b.dataset.act===rect.act&&b.dataset.v===rect.v&&!!b.offsetWidth);
 if(!el||!el.parentElement.classList.contains('seg'))return;
 const dx=rect.left-el.getBoundingClientRect().left;
 if(!dx||Math.abs(dx)>el.parentElement.offsetWidth)return;
 const slide=document.createElement('i');slide.className='fxSlider';slide.setAttribute('aria-hidden','true');
 el.append(slide);el.classList.add('fxMoving');
 const anim=fxTween(slide,[{transform:`translateX(${dx}px) scaleX(${rect.width/el.offsetWidth})`},{transform:'none'}],195);
 const done=()=>{slide.remove();if(!el.querySelector('.fxSlider'))el.classList.remove('fxMoving')};
 if(anim)anim.finished.then(done,done);else done();
}
function fxSample(){
 const demo=$('#flightDemo');if(!demo)return;
 demo.innerHTML=fxFlightArt();
 demo.classList.toggle('takeoff',flightFx.level===2);
 if(flightFx.level===1)fxChange(demo);
}
function motionPanel(){
 dialog('界面动效',`<div class="flightOptions">
 <div class="miniSky"><div id="flightDemo"></div>${btn('fx-try','重播','rotate','soft sm')}</div>
 <div class="between"><b>动效强度</b><span id="flightReason" class="muted"></span></div>
 <div class="flightChoices" role="group" aria-label="动效强度">${[['标准','切页、图表和操作反馈'],['轻量','只保留短暂的淡入'],['关闭','直接显示结果']].map(([title,tip],i)=>`<button data-act="fx-pick" type="button" data-v="${2-i}">${icon(['motion','feather','focus'][i],21)}<span>${title}</span><small>${tip}</small></button>`).join('')}</div>
 ${sessionToggle('flightIntro','启动动画','标准模式下播放，可按任意键跳过')}
 <p class="hint">本机所有档案共用。识别运行时自动减弱，游戏在前台或窗口隐藏时停用。跟随 Windows 的减少动态效果设置。</p>
 <div class="between"><span class="hint" id="fxSaveState" role="status">更改会自动保存</span>${btn('desk-prefs','返回设置','back','soft sm')}</div></div>`);
 const input=$('#flightIntro');input.onchange=()=>fxSave(flightFx.value[0]+(input.checked?'1':'0'));
 fxPaint();fxSample();
}
function fxPaint(){
 if(!$('#flightIntro'))return;
 const f=flightFx;
 for(const b of $$('.flightChoices button')){
  b.disabled=f.pending;b.setAttribute('aria-pressed',String(b.dataset.v===f.value[0]));
 }
 $('#flightIntro').checked=f.value[1]==='1';
 $('#flightIntro').disabled=f.pending||f.value[0]!=='2';
 $('#flightReason').textContent=fxPref.matches?'系统已减少动画':inGame?'游戏中暂停':watch.live&&f.value[0]==='2'?'识别中已减弱':'';
 $('[data-act="fx-try"]').disabled=f.pending||!f.level;
}
async function fxSave(value){
 const f=flightFx,area=$('#fxSaveState');
 if(f.pending||!area||!/^([012][01])$/.test(value))return;
 f.pending=true;fxPaint();
 try{
  const stored=await api('motionSave',{value});if(stored!==value)throw Error('保存校验失败');
  f.value=value;document.body.dataset.appearance=value;fxState();
  if(area.isConnected){area.textContent='已保存到本机';fxSample()}
 }catch{if(area.isConnected)area.textContent='保存失败，已保留之前的设置'}
 finally{f.pending=false;fxPaint()}
}
function motionAction(a,v){
 if(a==='fx-panel')return motionPanel();
 if(a==='fx-try')return fxSample();
 if(a==='fx-pick')return fxSave(v+flightFx.value[1]);
}
fxPref.addEventListener('change',()=>{fxState();fxPaint()});
document.addEventListener('visibilitychange',()=>{fxState();fxPaint()});
fxState();

function fxRouteOrnament(){
 if(db.cfg.hideGuide)return '';
 return `<svg aria-hidden="true" class="flightContour" viewBox="0 0 760 245" preserveAspectRatio="none" fill="none">
 <g stroke="#ffbf81" stroke-width=".8" opacity=".18">
 <path d="M12 15H215M0 197H286M395 -2V246" stroke-dasharray="2 6"/>
 <path d="M15 23v-9h9M744 23v-9h-9M15 222v9h9M744 222v9h-9"/>
 <path d="M226 277a217 215 0 1 1 425 -20m-348 -32a140 140 0 1 1 273 -7" stroke-dasharray="4 9"/></g>
 <g opacity=".5" stroke="#e8ae71"><path d="M234 265C418 211 257 136 368 90Q401 77 385 44Q380 28 404 19Q430 7 498 -8" stroke-dasharray="4 6" class="heroTrail"/><circle cx="368" cy="90" r="4"/><path d="M361 90h14M368 83v14"/></g>
 <path stroke="#fcb072" stroke-width="1.7" d="M0 244H92M95 244H106M110 244H117"/></svg>`;
}
function fxTrail(){
 const trail=$('.heroTrail');
 if(flightFx.level===2&&trail)fxTween(trail,[{strokeDashoffset:65},{strokeDashoffset:0}],700);
}

// A short vector overlay traces the result. The chart and the underlying maps are painted once.
function fxUntrace(canvas){
 const prev=canvas?._fx;
 if(!prev)return;
 prev.anim?.cancel();prev.svg.remove();canvas._fx=null;
}
function fxMap(canvas,points,w,h,color,answerRadius=0){
 if(flightFx.level!==2||!canvas?.isConnected||!points.length||gamePresent!==false||
    points.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1]))||w<=0||h<=0)return;
 fxUntrace(canvas);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.classList.add('fxMap');svg.setAttribute('aria-hidden','true');svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
 svg.setAttribute('preserveAspectRatio','none');
 const host=canvas.parentElement;
 const add=(tag,props)=>{
  const p=document.createElementNS(ns,tag);for(const k in props)p.setAttribute(k,props[k]);svg.append(p);return p;
 };
 svg.style.cssText=`left:${canvas.offsetLeft}px;top:${canvas.offsetTop}px;width:${canvas.clientWidth}px;height:${canvas.clientHeight}px;color:${color};`;
 const line=points.length>1?add('polyline',{points:points.map(p=>p.slice(0,2).join(',')).join(' '),pathLength:1,'stroke-dasharray':1,'stroke-linecap':'round','stroke-width':3}):null;
 const [cx,cy]=points.at(-1);
 const circle=add('circle',{cx,cy,r:answerRadius||14,pathLength:1,'stroke-width':answerRadius?2:1.8,'stroke-dasharray':1});
 host.append(svg);
 if(line)fxTween(line,[{strokeDashoffset:1},{strokeDashoffset:0}],360);
 fxTween(circle,[{strokeDashoffset:1},{strokeDashoffset:0}],360,line?125:0);
 const anim=fxTween(svg,[{opacity:.9,offset:0},{opacity:.93,offset:.5},{opacity:0,offset:1}],680,0,'linear');
 const item=canvas._fx={svg,anim};
 const finish=()=>{svg.remove();if(canvas._fx===item)canvas._fx=null};
 if(anim)anim.finished.then(finish,finish);else finish();
}
function fxRing(solved=false){
 if(flightFx.level!==2||tab!==9||ring.mode||!ring.pick||!ring.proj||gamePresent!==false)return;
 const [x,y,scale]=ring.proj,xy=p=>[x+p[0]*scale,y+p[1]*scale];
 const result=solved&&ring.answer?ringData[ring.game]?.[ring.step+3]:null;
 fxMap($('#rnCanvas'),[xy(ring.pick),...(result?[xy(result)]:[])],600,500,result?'#b2ffe4':'#ffbe90',result?result[2]*scale:0);
 if(result)fxChange($('#rnSide .rnTitle'));
}
function fxBoxMove(node,from){
 if(!from||!node||flightFx.level!==2)return;
 const to=node.getBoundingClientRect(),dx=from.left-to.left,dy=from.top-to.top;
 if(Math.abs(dx)+Math.abs(dy)<2||!isFinite(dx+dy))return;
 node._relocate?.cancel();
 node._relocate=fxTween(node,[{translate:`${dx}px ${dy}px`},{translate:'0 0'}],235);
}
function fxMeasureQueue(){
 if(flightFx.level!==2||!$('#reviewQueue'))return null;
 return new Map($$('#reviewQueue .deskReviewLine').map(el=>[el.firstElementChild.dataset.v,el.getBoundingClientRect().top]));
}
function fxSettleQueue(before){
 if(!before||flightFx.level!==2)return;
 for(const el of $$('#reviewQueue .deskReviewLine').slice(0,12)){
  const y=before.get(el.firstElementChild.dataset.v);
  if(y==null)continue;
  const dy=y-el.getBoundingClientRect().top;
  if(Math.abs(dy)>1&&Math.abs(dy)<130)fxTween(el,[{translate:`0 ${dy}px`},{translate:'0 0'}],217);
 }
}


function fxFlag(node){
 if(!node||flightFx.level!==2)return;
 fxTween(node,[{scale:.72,rotate:'-9deg'},{scale:1.36,rotate:'9deg',offset:.45},{scale:1,rotate:'0deg'}],306,0,'cubic-bezier(.22,.68,.36,1)');
}

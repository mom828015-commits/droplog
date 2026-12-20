// Coordinates follow the 16384 x 16384 historical atlas. Never read or poll game state.
const ringMaps=[0,1,2,3,4],ringSize=16384;
const videoLinks={1:13,2:14,4:15};
const isVideo=i=>ringData[i]?.[1].includes('@');
const hasStep=(i,s)=>!!(ringData[i]?.[s+2]&&ringData[i]?.[s+3]);
const ringStages=m=>videoLinks[m]?4:3;
const ringIndices=maps.map((_,m)=>ringData.flatMap((a,i)=>a[0]===m?[i]:[]));
function videoTime(i){
 const sec=Number(ringData[i][1].split('@')[1])*1001/30000;
 return Math.floor(sec/60)+':'+(sec%60).toFixed(2).padStart(5,'0');
}
const ringDist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const ringInside=p=>p&&p[0]>=0&&p[0]<=ringSize&&p[1]>=0&&p[1]<=ringSize;
function ringDirection(a,b){
 if(ringDist(a,b)<(a[2]||1000)*.08)return '中心附近';
 return ['东','东南','南','西南','西','西北','北','东北'][(Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*4/Math.PI)+8)%8]+'侧';
}
function ringConfig(c,out){
 if(c.ringLog==null)return;
 check(Array.isArray(c.ringLog)&&c.ringLog.length<=120,'猜圈练习记录过多。');
 out.ringLog=c.ringLog.map(({game,step,x,y,hint,at})=>{
  check(integer(game,0,ringData.length-1)&&integer(step,0,3)&&hasStep(game,step)&&integer(x,0,ringSize)&&integer(y,0,ringSize)&&integer(at,1548979200000,4102444800000)&&typeof hint==='boolean','猜圈练习数据格式异常。');
  return {game,step,x,y,hint,at};
 });
}
function ringScore(record){
 const {game,step,x,y}=record,r=ringData[game][3+step],d=ringDist([x,y],r);
 return {hit:d<=r[2],offset:Math.round(100*d/r[2])};
}
let ring=ringInit(),ringImageJob=0;
function ringInit(){return {mode:0,map:0,step:0,game:-1,pick:null,answer:null,show:false,helped:false,custom:null,editing:false,zoom:true,photo:null,crop:null,budget:[100,420,17,25],timer:0}}
function ringCleanup(){
 navSequence=null;
 atlasRelease();ringImageJob++;clearInterval(ring.timer);ring.photo?.close();ring.crop?.img?.close();ring=ringInit();
}
function ringPool(m,step=-1,source=0){
 return ringIndices[m].filter(i=>(step<0||hasStep(i,step))&&(!source||(source===3?!isVideo(i):isVideo(i))));
}
function ringNew(step=0,nextGame=true,first=false){
 navSequence=null;
 const t=ring;
 if(step>=ringStages(t.map))step=0;
 if(nextGame){
  if(t.source===3&&step===3)t.source=0;
  let pool=ringPool(t.map,step,t.source);
  if(!pool.length){t.source=0;pool=ringPool(t.map,step)}
  const recent=new Set([t.game,...(db.cfg.ringLog||[]).slice(0,15).map(v=>v.game)]);
  let choices=pool.filter(i=>!recent.has(i));if(!choices.length)choices=pool;
  t.game=t.source===1?(first?pool[0]:pool.find(i=>i>t.game)??pool[0]):choices[Math.floor(Math.random()*choices.length)];
 }
 Object.assign(t,{step,free:null,pick:null,answer:null,show:false,helped:false,custom:null,editing:false,zoom:t.mode===0,readout:null});
}
function ringCurrent(){return ring.mode===0?ringData[ring.game][ring.step+2]:ring.custom}
function ringBaseSize(m,step){
 const values=ringPool(m).map(i=>ringData[i][step+2]?.[2]).filter(Boolean).sort((a,b)=>a-b);
 return values.length?values[Math.floor(values.length/2)]:[4800,2400,1300,650][step];
}
// Each neighbouring match contributes one relative movement, independent of absolute map shifts.
function ringLook(m,step,cur,exclude=-1){
 if(!cur)return [];
 return ringPool(m,step).filter(i=>i!==exclude).map(i=>{
  const a=ringData[i][step+2],b=ringData[i][step+3],ratio=cur[2]/a[2];
  return {i,dist:ringDist(a,cur)/a[2],p:[cur[0]+(b[0]-a[0])*ratio,cur[1]+(b[1]-a[1])*ratio,b[2]*ratio]};
 }).filter(o=>o.dist<=.95&&ringInside(o.p)).sort((a,b)=>a.dist-b.dist).slice(0,12);
}
const ringCover=(loc,group)=>group.filter(g=>ringDist(loc,g.p)<=g.p[2]).length;
function ringGuide(cur,group){
 if(group.length<3)return null;
 let best=null;
 for(let j=-12;j<=12;j++)for(let i=-12;i<=12;i++){
  const p=[cur[0]+i*cur[2]/20,cur[1]+j*cur[2]/20];
  if(!ringInside(p)||ringDist(p,cur)>cur[2]*.6)continue;
  const hits=ringCover(p,group),cost=group.reduce((s,g)=>s+ringDist(p,g.p)**2,0);
  if(!best||hits>best.hits||hits===best.hits&&cost<best.cost)best={p,hits,cost};
 }
 return best;
}
function ringExplore(skip=ring.mode===0?ring.game:-1){
 const cur=ringCurrent();
 ring.similar=ringLook(ring.map,ring.step,cur,skip);
 ring.guide=cur?ringGuide(cur,ring.similar):null;
 ring.forecast=ring.mode===1&&ring.guide?historicalCenter(cur,ring.similar):null;
}
// Both the map and screenshot comparison use identical, unrounded predictions.
function historicalCenter(cur,similar){
 if(!cur||similar.length<3)return null;
 const totals=[0,0,0];let sum=0;
 for(const {p,dist} of similar){
  const w=1/(.08+dist);sum+=w;
  p.forEach((x,j)=>totals[j]+=w*x);
 }
 const q=totals.map(x=>x/sum),d=ringDist(cur,q),f=Math.min(1,(cur[2]-q[2])/(d||1));
 return [cur[0]+f*(q[0]-cur[0]),cur[1]+f*(q[1]-cur[1]),q[2]];
}
function ringInfo(){
 dialog('看懂你的第一张圈图',`<div class="stack"><div><h3>① 先看白圈</h3><p class="hint">白线是本轮安全区。点一个你想提前站的位置，揭晓后，绿圈内的点就算入圈，不要求正中圆心。图上的上方为北。</p></div>
 <div><h3>② 用历史样本作参考</h3><p class="hint">默认使用 S31 实图。滚轮缩放，拖动平移。地名是辅助译名，EN 可切换原名。探圈台仅显示可能位置。可选热图表示历史第 4 圈圆心分布。金点把同地图、同轮次、起点相近的圈心偏移按半径缩放后移到当前圈。蓝色菱形选自中心附近的网格，优先覆盖较多样本。练习时会排除本题。</p></div>
 <div><h3>③ 截图猜圈</h3><p class="hint">在本页按 Ctrl + V，或点「截图猜圈」选择北向朝上、未缩放的大地图。多圈截图从收件箱打开时默认看最新一圈，也可切换轮次。蓝色虚线为相似样本加权估计，越近的样本权重越高。看错了可在图上点圆心，再修正圈边。截图只在本机内存中处理。</p></div>
 <div><h3>④ 再看能不能走</h3><p class="hint">样本来自往期赛事和视频，蓝点未排除水面和障碍。站点要能到达、有遮挡，并且留有第二个出口。地形改版或比例不一致时，请以游戏内地图为准。</p></div>
 <div class="hint">ALGS 历史研究样本 · 460 场记录去掉 9 条重复轨迹和 2 条异常轨迹，保留 449 场。数据来源为 Apex Legends Status，经 Ge1sT0327 整理。视频作者 PLB_258 · 另加入 546 组视频圈型，按画面估算坐标，缺失轮次自动跳过。覆盖次数不代表预测概率。</div>
 <div class="row wrap">${btn('link','地图来源','link','soft sm',12)}${btn('link','样本来源','link','soft sm',10)}${[1,2,4].map(m=>btn('link',maps[m]+'视频','link','soft sm',videoLinks[m])).join('')}${btn('close','知道了','','primary sm')}</div></div>`);
}
function ringTabs(){
 return `<div class="between wrap rnTabs"><div class="rnNav">${['猜下一圈','截图与标圈','转移计划'].map((s,i)=>btn('ring-mode',s,['target','map','clock'][i],i===ring.mode?'on':'',i)).join('')}</div><div class="row">${btn('dz-jump','落点战术','route','text',ring.map)+btn('ring-info','新手说明','note','text')}</div></div>`;
}
function ringPage(){
 if(gamePresent!==false)return showReviewPause();
 if(ring.game<0&&ring.mode===0)ringNew();
 if(ring.mode===2)return ringPlanner();
 ringExplore();
 const t=ring,training=t.mode===0,cur=ringCurrent(),sampled=ringMaps.includes(t.map);
 const mapMenu=(training?ringMaps:[0,1,3,2,4,5]).map(m=>`<option value="${m}" ${t.map===m?'selected':''}>${maps[m]} · ${ringPool(m).length||'仅地图'}${ringMaps.includes(m)?' 组':''}</option>`).join('');
 view.innerHTML=navRibbon()+ringTabs()+`<div class="rnGrid" data-study="${training}"><section class="panel rnPlot${t.wide?' wideAtlas':''}">
 <div class="between wrap rnControls"><select id="rnMap" aria-label="训练地图">${mapMenu}</select>
 <div class="row wrap">${btn('ring-photo',t.photo?'换底图':'手动底图','photo','text')}${t.photo?btn('ring-clear','','close','icon sm','','清除底图'):''}${cur?btn('ring-zoom',t.zoom||t.free?'看全图':'放大圈','target','soft sm'):''}${btn('ring-wide',t.wide?'退出大图':'大图',t.wide?'close':'arrowUp','soft sm')}</div></div>
 <div class="rnScreen"><canvas id="rnCanvas" width="1200" height="1000" tabindex="0" aria-label="${training?'点选圈内站点，也可用方向键移动，回车揭晓':'点击设置当前圈心或圈边'}"></canvas></div>
 ${atlasTools(t,sampled)}<div class="rnKey">${cur?'<span><i></i>当前圈</span>':''}${t.forecast?'<span><i class="rnForecast"></i>预估下一圈</span>':''}${t.consoles?'<span><i class="real"></i>可能的探圈台</span>':''}${training?'<span><i class="guess"></i>你的点</span>':''}${(t.show||t.answer||!training)&&t.similar.length?'<span><i class="move"></i>历史偏移</span>':''}${t.guide&&(t.show||t.answer||!training)?'<span><i class="best"></i>参考点</span>':''}${t.answer?'<span><i class="real"></i>下一圈</span>':''}</div>
 <small class="muted">${t.photo?'自选截图 · 本机临时显示':'S31 实图 · 来源 Apex Legends Status'}　滚轮缩放 · 拖动平移</small></section>
 <div class="stack rnRight"><section class="panel" id="rnSide"></section><section class="panel" id="rnBelow">${training?ringStats():ringAdvice()}</section></div></div>`;
 $('#rnMap').onchange=e=>{
  const m=+e.target.value;ringImageJob++;t.photo?.close();t.photo=null;t.map=m;t.source=0;
  ringNew(t.step,training,true);ringPage();
 };
 if($('#rnOrder'))$('#rnOrder').onchange=e=>{t.source=+e.target.value;t.startStep=t.source===3&&t.step===3?0:t.step;ringNew(t.startStep,true,true);ringPage()};
 if($('#rnClip'))$('#rnClip').onchange=e=>{t.source=1;t.startStep=t.step;t.game=+e.target.value;ringNew(t.step,false);ringPage()};
 const canvas=$('#rnCanvas');
 atlasGestures(canvas,t);
 canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),p=t.proj;
  ringChoose([(e.clientX-rect.left)/rect.width*600,(e.clientY-rect.top)/rect.height*500].map((v,i)=>Math.round((v-p[i])/p[2])));
 };
 canvas.onkeydown=e=>{
  if(!training||t.answer||busy)return;
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(dir){e.preventDefault();ringChoose(dir.map((a,i)=>Math.round((t.pick||cur)[i]+a*cur[2]/(e.shiftKey?5:20))))}
  if(e.key==='Enter'&&t.pick){e.preventDefault();ringAction('ring-submit').catch(e=>toast(e.message))}
 };
 ringPanel();
 guideRing();
}
function ringChoose(p){
 const t=ring,cur=ringCurrent();
 if(!ringInside(p))return toast('请在地图范围内选点。');
 if(t.mode===0){
  if(t.answer)return;
  if(ringDist(p,cur)>cur[2])return toast('请点白圈里面，选一个能提前到达的位置。');
  t.pick=p;ringPanel();fxRing();
 }else if(t.mode===1){
  if(t.editing){
   const r=Math.round(ringDist(cur,p));
   if(r<240||r>8500)return toast('半径过大或过小，请重新点击圈边。');
   t.custom=[cur[0],cur[1],r];t.editing=false;
  }else t.custom=[...p,t.custom?.[2]||ringBaseSize(t.map,t.step)];
  t.readout=null;
  ringPage();
 }
}
function ringSources(){
 const t=ring,m=t.map;
 if(!videoLinks[m])return '';
 const ids=ringPool(m,t.step,1),pos=ids.indexOf(t.game);
 const opts=m===1?['全部随机','视频顺序','视频随机','仅 ALGS']:['随机练习','视频顺序'];
 return `<div class="rnSource"><div class="between"><b>视频题库</b>${btn('link','PLB_258','link','text',videoLinks[m])}</div>
 <div class="row"><select id="rnOrder" aria-label="练习顺序">${opts.map((n,i)=>'<option value="'+i+'" '+(i===(t.source||0)?'selected':'')+'>'+n+'</option>').join('')}</select>
 <select id="rnClip" aria-label="跳转视频题目">${pos<0?'<option selected disabled>选视频题目</option>':''}${ids.map((i,j)=>'<option value="'+i+'" '+(i===t.game?'selected':'')+'>第 '+(j+1)+' 组 · '+videoTime(i)+'</option>').join('')}</select></div>
 <small class="muted">第 ${t.step+1} → ${t.step+2} 圈 · 视频可练 ${ids.length} 组${t.source===1?' · 按顺序出题':''}</small></div>`;
}
function ringStats(){
 const log=db.cfg.ringLog||[],last=log.slice(0,10),n=last.filter(x=>ringScore(x).hit).length;
 return `<div class="between wrap"><h2>最近 10 题</h2>${log.length?btn('ring-log','练习记录','arrow','text'):'<span class="pill">仅存本机</span>'}</div>
 <div class="rnTicks">${Array.from({length:10},(_,i)=>`<i class="${last[i]?ringScore(last[i]).hit?'yes':'no':''}"></i>`).join('')}</div>
 <small class="muted">${last.length?'<b class="ringHit">入圈 '+n+' / '+last.length+'</b>'+'　·　独立入圈 '+last.filter(v=>!v.hint&&ringScore(v).hit).length+' 次':'选一个站点，留在下一圈内就算成功。'}</small>${ringSources()}`;
}
function ringAdvice(){
 const cur=ringCurrent(),s=ring.similar,n=s.length,g=ring.guide;
 const dir=g?ringDirection(cur,g.p):'';
 return `<h2>怎么选站点？</h2><p class="hint top">${g?'蓝色菱形在当前圈'+dir+'，落入 '+g.hits+' / '+n+' 个平移后的样本圈。先看地形，避开水面和山体，在附近找两个出口。':cur?'没有足够相近的样本，先找队友都能抵达的集合点，再留一条绕行路线。':'先看白圈和队友的位置。地图更新或截图比例不一致时，优先核对游戏内信息。'}</p>
 <div class="top row wrap">${btn('ring-mode','转移计划','clock','soft sm',2)}${ringMaps.includes(ring.map)?btn('ring-review','历史回测','trend','text'):''}</div>`;
}
function ringReview(){
 const m=ring.map;
 if(!ringChecks[m])return;
 dialog(maps[m]+' · 历史回测',`<p class="hint">每道题先排除本题，再用其余圈型推算。相近样本不足 3 组时跳过。下表检验一个点是否落入真实下一圈，不能说明整个圈重合。</p>
 <div class="scroll top"><table><thead><tr><th>轮次</th><th>可推算 / 总题数</th><th>预估圈心入圈</th><th>原圈心入圈</th></tr></thead><tbody>
 ${ringChecks[m].map(([count,used,center,base],j)=>`<tr><td>${j+1} → ${j+2}</td><td>${used} / ${count}</td><td>${center} 次</td><td>${base} 次</td></tr>`).join('')}</tbody></table></div>
 <p class="hint top">原圈心是当前白圈的中心。受圈位和半径约束，原圈心也常会留在下一圈。回测直接使用历史坐标，未计入截图误差、赛季变化和地形，不能当作本局概率。</p>
 <div class="row end top">${btn('close','知道了','','primary sm')}</div>`);
}
function ringPanel(){
 const t=ring,cur=ringCurrent(),s=t.similar,g=t.guide,rn=t.step+1,training=t.mode===0;
 const steps=segment('ring-step',['1 → 2','2 → 3','3 → 4','4 → 5'].slice(0,ringStages(t.map)),t.step);
 const sampleText=!ringMaps.includes(t.map)?'这张图没有历史样本。白圈大小仅作示意，按实际画面修正圈边。':!cur?'在实图上点当前安全区的圆心。半径先按同轮次历史中位数显示，再点「修正圈边」调整。':s.length<3?'相近样本不足 3 场，不给出参考点。':'以同图同轮次最接近的 '+s.length+' 场作参考，金点表示换算后的下一圈圆心。';
 let side=`<div class="between wrap rnHead"><b class="rnLabel">${icon(training?'compass':'target',16)} ${training?(isVideo(t.game)?'视频练习':'ALGS 练习'):t.readout?'截图识别':'手动标圈'}</b><span class="rnStageId">${training?'NO. '+String(t.game+1).padStart(3,'0'):'ROUND 0'+rn}</span></div>${steps}`;
 if(!training){
  const read=t.readout,est=t.forecast;
  const tips=read?(cur?'已识别'+maps[t.map]+'第 '+rn+' 圈。'+(read.multiple?'画面有多个白圈，请核对上方轮次。':'请核对白线位置，偏差较大时可手动修正。'):'已定位'+maps[t.map]+'，未找到清晰的第 '+rn+' 圈。请点圆心，再修正圈边。'):sampleText;
  side+=`<h2 class="rnTitle">${t.editing?'点一下白圈的实际边缘':est?'预估第 '+(rn+1)+' 圈 · '+ringDirection(cur,est):cur?'第 '+rn+' 圈 · '+maps[t.map]:'先标出第 '+rn+' 圈'}</h2>
  <p class="hint">${t.editing?'根据你的截图点选圈边，软件会重新计算半径。':tips}</p>
  ${est&&!t.editing?`<div class="rnPredict"><span>预估圈心</span><b>${nearestPoi(est)||ringDirection(cur,est)}</b><small>蓝色虚线 · 参考同图同轮 ${s.length} 组圈型</small></div>`:''}
  ${cur?`<div class="row wrap top">${btn('ring-radius',t.editing?'取消校准':'修正圈边','edit','soft sm')}${btn('ring-reset','重标圆心','refresh','text')}</div>`:`<div class="top">${btn('ring-layer',t.consoles?'隐藏探圈台':'查看探圈台','compass','soft sm','consoles')}</div>`}
  <div class="rnTip">${cur?(!ringMaps.includes(t.map)?sampleText:!g?sampleText:'历史推算仅供参考。地形、可达性和实际圈位以游戏为准。'):'按 Ctrl + V 粘贴大地图，或点击「截图猜圈」。请保留完整地图和清晰的白线。'}</div>`;
 }else if(!t.answer){
  const tip=!t.show?'先选一个集合点。如果圈往相反方向走，还有第二条路吗？':!g?sampleText:'金点是相近的 '+s.length+' 个历史圈心偏移。蓝色菱形能落在其中 '+g.hits+' 个样本圈内。';
  side+=`<h2 class="rnTitle">第 ${rn+1} 圈，你会站在哪？</h2><p class="hint">点击白圈内的站点，揭晓后查看它是否在下一圈内。</p>
  <div class="rnPick"><span>${icon('target',17)} ${t.pick?'已选 · '+(nearestPoi(t.pick)||ringDirection(cur,t.pick)):'等待在地图上选点'}</span>${t.pick?btn('ring-reset','撤销','','text'):''}</div>
  <div class="rnAct"><button type="button" class="primary" data-act="ring-submit" ${!t.pick?'disabled':''}>揭晓下一圈</button>${btn('ring-help',t.show?'收起提示':'看提示','compass','soft sm')}</div>
  <div class="rnTip">${tip}</div>`;
 }else{
  const actual=ringData[t.game][t.step+3],result=ringScore(t.answer);
  const heading=result.hit?'站点在下一圈内':'站点在圈外，还要转移';
  const hint=result.hit?(result.offset>80?'你选的点靠近下一圈边缘。提前标一个更靠里的备选位置。':'这个点还有转移余地。先等队友集合，别急着一直往圆心走。'):'从你选的位置往'+ringDirection(t.pick,actual)+'看，先找进圈途中可以停靠的地方，再标第二个集合点。';
  const more=hasStep(t.game,t.step+1);
  side+=`<h2 class="rnTitle ${result.hit?'positive':'negative'}">${heading}</h2>
  <p class="hint">第 ${rn+1} 圈偏向${ringDirection(cur,actual)}${nearestPoi(actual)?'，圆心在'+nearestPoi(actual):''}。你的站点距新圆心约为新圈半径的 ${result.offset}%。</p>
  <div class="rnTip">${hint}</div>
  <div class="row wrap top">${btn('ring-next',navSequence?navNextLabel():more?'继续猜第 '+(rn+2)+' 圈':'下一组','arrow','primary sm')}${more&&!navSequence?btn('ring-other','换一组','shuffle','text'):''}</div>
  <p class="hint top">${t.helped?'用过提示':'独立作答'}${g?' · 蓝点覆盖 '+g.hits+' / '+s.length+' 个相似样本':''}</p>`;
 }
 $('#rnSide').innerHTML=side;ringDraw();
}
function ringHistory(){
 const data=db.cfg.ringLog||[],blind=data.filter(a=>!a.hint);
 dialog('练习记录',`<p class="hint">最多保留最近 120 题。独立作答 ${blind.length} 题，入圈 ${blind.filter(a=>ringScore(a).hit).length} 次。偏差是选点到新圆心的距离与新圈半径之比。</p><div class="scroll top" style="max-height:46vh"><table><thead><tr><th>时间</th><th>地图</th><th>轮次</th><th>偏差</th><th>结果</th><th></th></tr></thead><tbody>${data.map((r,i)=>{
  const sc=ringScore(r);
  return `<tr><td>${fmt(r.at)}</td><td>${maps[ringData[r.game][0]]}</td><td>${r.step+1} → ${r.step+2}</td><td>${sc.offset}%</td><td class="${sc.hit?'positive':'negative'}">${sc.hit?'入圈':'圈外'}${r.hint?' · 提示':''}</td><td>${btn('ring-replay','回看','','text',i)}</td></tr>`}).join('')}</tbody></table></div><div class="row end top">${btn('close','关闭','','soft sm')}</div>`);
}
async function ringAction(a,v){
 if(!allowReview())return;
 const t=ring;
 switch(a){
 case 'ring-open':navSequence=null;return atlasAction(a,v);
 case 'ring-wide':case 'ring-mag':case 'ring-layer':return atlasAction(a,v);
 case 'ring-info':return ringInfo();
 case 'ring-review':return ringReview();
 case 'ring-log':return ringHistory();
 case 'ring-auto':return $('#ringAutoFile').click();
 case 'ring-photo':return $('#ringFile').click();
 case 'ring-clear':ringImageJob++;t.photo?.close();t.photo=null;t.readout=null;break;
 case 'ring-recrop':if(t.crop){t.crop.points=[];paintCrop()}return;
 case 'ring-use':return finishCrop();
 case 'ring-replay':{
  navSequence=null;
  const r=db.cfg.ringLog[+v],m=ringData[r.game][0];
  if(t.map!==m){t.photo?.close();t.photo=null}
  Object.assign(t,{mode:0,map:m,source:0,readout:null,free:null,game:r.game,step:r.step,answer:r,helped:r.hint,pick:[r.x,r.y],zoom:true,show:false});
  shut();break;
 }
 case 'ring-mode':
  if(t.mode===+v)return;navSequence=null;ringLeave();
  if(t.autoPhoto){t.photo?.close();t.photo=null;t.autoPhoto=false;t.readout=null}
  t.mode=+v;t.source=0;
  if(t.mode===0&&!ringMaps.includes(t.map)){t.map=0;t.photo?.close();t.photo=null}
  if(t.mode!==2)ringNew(0,t.mode===0);
  break;
 case 'ring-step':
  if(+v===t.step)return;
  t.startStep=+v;
  if(t.mode===1&&t.readout){
   const scan=t.readout;
   ringNew(+v,false);applyReadout(scan);
  }else if(t.mode===0&&hasStep(t.game,+v))ringNew(+v,false);
  else ringNew(+v,t.mode===0,true);
  break;
 case 'ring-help':t.show=!t.show;t.helped=true;break;
 case 'ring-reset':t.readout=null;t.free=null;t.pick=null;t.custom=null;t.editing=false;if(t.mode===1)t.zoom=false;break;
 case 'ring-radius':t.editing=!t.editing;break;
 case 'ring-zoom':t.zoom=!(t.zoom||t.free);t.free=null;break;
 case 'ring-next':if(navSequence)return navAdvance();if(hasStep(t.game,t.step+1))ringNew(t.step+1,false);else ringNew(t.source===1?t.startStep:0);break;
 case 'ring-other':ringNew(t.source===1?t.startStep:0);break;
 case 'ring-submit':{
  if(t.mode||t.answer||!t.pick||busy)return;
  const r={game:t.game,step:t.step,x:t.pick[0],y:t.pick[1],hint:t.helped,at:Date.now()};
  await save({cfg:{...db.cfg,ringLog:[r,...db.cfg.ringLog||[]].slice(0,120)}},'',true);
  if(t!==ring)return;
  t.answer=r;t.wide=false;navAnswered(r);break;
 }
 case 'ring-plan':return ringCountdown();
 default:return;
 }
 if(tab===9){ringPage();if(a==='ring-submit')fxRing(true);else if(a==='ring-next'||a==='ring-other')fxChange($('#rnSide'))}
}


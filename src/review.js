// A visit ends after an hour away, including across midnight. Only confirmed
// results contribute to comparisons. A missing value always stays missing.
function visitRows(rows,now=Date.now()){
 const out=[];
 for(const row of rows){
  if(row.at>now)continue;
  if(out.length&&out.at(-1).at-row.at>=3600000)break;
  out.push(row);
 }
 return out;
}
function reviewTrend(today){
 const s=summary(today);
 if(!s.n)return '<span>开启自动记录，或拖入一张结算截图。</span>';
 const prev=db.rows.filter(r=>!r.review&&r.at<today.at(-1).at&&r.mode===modes[0]&&r.rp!=null).slice(0,s.ranked);
 if(s.ranked>=3&&prev.length===s.ranked){
  const d=s.rp-sum(prev,'rp');
  return `<span>今天 ${s.ranked} 局有分数的排位，净 RP 比此前 ${prev.length} 局${d===0?'持平':d>0?'多 '+d:'少 '+(-d)}。</span>`;
 }
 const best=today.filter(r=>r.damage!=null).sort((a,b)=>b.damage-a.damage)[0];
 if(best)return `<button data-act="desk-digest" data-v="${best.id}" class="plain">今日最高伤害 ${nfmt(best.damage)}　·　${esc(best.legend)} ${icon('next',14)}</button>`;
 return `<span>${s.win?'今天已拿下 '+s.win+' 场胜利。':s.ranked?'今天有 '+s.ranked+' 局排位记录了净 RP。':'已记录 '+s.n+' 局，可以打开小结看看。'}</span>`;
}
function rpOnly(r){
 return r.origin==='auto'&&r.mode===modes[0]&&r.rp!=null&&['place','kills','assists','damage','deaths'].every(k=>r[k]==null);
}
function replayTitle(r){
 if(rpOnly(r))return '排位净分';
 return [r.legend,r.map].filter(n=>n&&n!=='待确认').map(esc).join(' · ')||'个人战绩';
}
function reviewRow(r,confirm=false){
 const missing=r.legend==='待确认'||r.map==='待确认';
 const action=confirm&&(!missing||rpOnly(r))?btn('desk-next-review',rpOnly(r)?'确认净分':'确认','check','soft sm',r.id):'';
 return `<div class="deskReviewLine"><button data-act="desk-digest" data-v="${r.id}">
 <b class="${r.place===1?'deskChampion':''}">${r.place?'#'+r.place:'—'}</b>
 <span><b>${replayTitle(r)}</b><small>${fmt(r.at)}　${esc(r.mode)}${r.review?' · 待核对':''}</small></span>
 <span>${rpOnly(r)?'仅记录场次和 RP':`${nfmt(r.kills)} 击杀 · ${nfmt(r.damage)} 伤害<small>${nfmt(r.assists)} 助攻 · ${nfmt(r.deaths)} 死亡</small>`}</span>
 <strong>${r.mode===modes[0]?amount(r.rp)+' RP':'—'}</strong>${icon('next',15)}</button>
 ${confirm?`<div class="row">${btn('edit',missing?'补全':'修改','edit','text sm',r.id)}${action}</div>`:''}</div>`;
}
function renderReviewDock(){
 const pending=rankAttention();
 const sub=tab===2?'上方统计只含已确认对局。点一行看详情，点铅笔修改。':'仅统计已确认的对局。';
 $('#sub').textContent=sub;
 view.insertAdjacentHTML('afterbegin',`<section id="reviewDock" class="between wrap"><div class="row">${btn('desk-session','本次小结','trend','soft sm')}${btn('rp-book','逐局 RP','bars','soft sm',1)}
 ${btn('desk-pending','待核对 '+pending,'note',pending?'soft sm deskPending':'text sm')}</div>
 <div class="row">${!real?btn('desk-open','批量识别','photo','text sm'):''}${btn('nav-share','战报分享卡','arrowUp','text sm')}</div></section>${rankStrip()}`);
}
function reviewPending(){
 memoTask(23);
 const rows=db.rows.filter(r=>r.review),inbox=db.cfg.inbox||[];
 dialog('待核对对局',`<section id="reviewQueue"><p class="hint">${rows.length?'有 '+rows.length+' 局尚未计入统计。先核对数字和所属玩家，缺少的项目可以留空。':inbox.length?'结算只短暂出现或与附近记录重叠。请核对后合并或单独保存。':rankDrafts().length?'局中暂存只代表当时的分数，确认净分后才计入统计。':'没有需要核对的对局。'}</p>
 ${rankStrip()}
 ${inbox.slice(0,8).map(x=>`<div class="between wrap top"><span>${esc(matchBrief(x.row))}<small class="muted">　${esc(x.reason)}</small></span>${btn('fusion-cue','核对','note','soft sm',x.row.id)}</div>`).join('')}
 <div class="deskReviewList">${rows.slice(0,30).map(r=>reviewRow(r,true)).join('')}</div>
 <div class="between wrap top"><small class="muted">${rows.length>30?'先显示最近 30 局，确认后自动补入。':'只有你确认后才会计入统计。'}</small>${btn('close','完成','','soft sm')}</div></section>`,true);
}
async function acceptPending(id,el){
 const r=db.rows.find(x=>x.id===id);
 if(!r?.review||busy||!el?.isConnected||!modal.open)return;
 if((r.legend==='待确认'||r.map==='待确认')&&!rpOnly(r))return record(id);
 const more=$('#reviewQueue')||db.rows.filter(v=>v.review).length>1;
 el.disabled=true;
 try{
  const before=fxMeasureQueue(),profile=db,after={...r,review:false};
  const scroll=modal.scrollTop;
  await save({rows:[after]},real?'已核对，计入统计':'');
  if(profile!==db)return;
  if(more&&(db.rows.some(v=>v.review)||db.cfg.inbox?.length||rankDrafts().length)){
   reviewPending();modal.scrollTop=scroll;fxSettleQueue(before);
  }
  if(!real&&db.rows.includes(after))offerReverse(r,'accept',after);
 }finally{el.disabled=false}
}
function rpChart(rows){
 let total=0;
 const data=rows.filter(r=>!r.review&&r.rp!=null&&r.mode===modes[0]).reverse()
  .map(r=>({r,v:total+=r.rp}));
 if(data.length<2)return '';
 const values=[0,...data.map(a=>a.v)],hi=Math.max(...values),lo=Math.min(...values),range=(hi-lo)||1;
 const x=i=>12+616*i/data.length,y=n=>hi===lo?60:13+91*(hi-n)/range,points=values.map((v,i)=>[x(i),y(v)].join(',')).join(' ');
 return `<section class="deskChart">
 <div class="between"><b>累计净 RP　${amount(total)}</b><small>按对局时间 · ${data.length} 局有分数的排位</small></div>
 <svg viewBox="0 0 640 118" role="img" aria-label="累计净 RP 走势，最高 ${hi}，最低 ${lo}">
 <path class="chartBase" d="M10 ${y(0)}H630"/><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/>
 ${data.map(({r,v},i)=>`<circle tabindex="0" role="button" aria-label="第 ${i+1} 局，净 ${signed(r.rp)}，累计 ${v}" data-act="desk-digest" data-v="${r.id}" cx="${x(i+1)}" cy="${y(v)}" r="${data.length>60?2:4}"><title>${hour(r.at)} · ${esc(r.map)} · ${signed(r.rp)} RP · 累计 ${signed(v)}</title></circle>`).join('')}</svg>
 <div class="between"><small>最低 ${signed(lo)}　·　最高 ${signed(hi)}</small><small>点击圆点查看对应对局</small></div></section>`;
}
function sessionReport(limit=0){
 memoTask(20,limit);
 const now=Date.now(),drafts=!limit&&!real?rankDrafts():[];
 const recent=drafts.length?visitRows([...db.rows,...drafts].sort((a,b)=>b.at-a.at),now):null;
 const rows=limit?db.rows.filter(r=>r.at<=now).slice(0,limit):recent?recent.filter(r=>!r.key):visitRows(db.rows,now);
 const staged=recent?recent.filter(r=>r.key):[];
 const confirmed=rows.filter(r=>!r.review),n=rows.length-confirmed.length;
 const label=limit?'最近 '+rows.length+' 局':(recent||rows).length&&now-(recent||rows)[0].at>=3600000?'上次小结':'本次小结';
 const period=recent||rows;
 const time=period.length?fmt(period.at(-1).at)+' 至 '+fmt(period[0].at):'还没有记录';
 dialog(label,`<section id="visitDiary"><div class="between wrap">
 ${segment('desk-range',['最近一次','近 10 局','近 30 局'],[0,10,30].indexOf(limit))}<small class="muted">${time}</small></div>
 ${rankStrip(false,staged)}
 ${rows.length?`${stats(confirmed)}${rpChart(rows)}
 <div class="between wrap"><p class="hint">${limit?'只统计已确认对局。':'对局间隔达到一小时就另算一次。'}点击一局查看录像和详细数据。</p>
 ${n?btn('desk-pending',n+' 局待核对','next','soft sm'):''}</div>
 <div class="deskReviewList">${rows.map(r=>reviewRow(r)).join('')}</div>`:
 staged.length?'<p class="hint">目前只读到局中 RP。点上方分数核对结算值，确认后会出现在战绩里。</p>':empty('打完第一局再来看','可以先试试示例数据，也可以录入已有战绩。',btn('new','手动记录','plus','primary')+(real?'':btn('demo','看看示例','play','soft')))}</section>`,true);
 const chart=$('.deskChart');
 if(chart&&flightFx.level===2)fxTween(chart.querySelector('polyline'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0)'}],380);
 if(!real&&rows.length)showClipLinks(rows,$('#visitDiary')).catch(()=>{});
 if(chart)chart.onkeydown=e=>{
  if(e.target.tagName==='circle'&&['Enter',' '].includes(e.key)){e.preventDefault();detailReview(e.target.dataset.v)}
 };
}
async function showClipLinks(rows,diary){
 const slot=users.active,dbRef=db;
 const clips=(await api('clipList')).map(parseClip).filter(Boolean);
 if(!diary.isConnected||!modal.open||slot!==users.active||real||db!==dbRef)return;
 if(!clips.length)return;
 const lines=diary.querySelectorAll('.deskReviewLine');
 let total=0;
 const nearby=db.rows.filter(v=>v.at>=rows.at(-1).at-24*60000&&v.at<=rows[0].at+90000);
 for(const [i,r] of rows.entries()){
  const list=nearbyVideos(r,nearby,clips);
  if(!list.length)continue;
  total+=list.length;
  lines[i]?.insertAdjacentHTML('beforeend',btn('desk-clips',list.length+' 段','film','soft sm',r.id,'按结算时间查找附近片段'));
 }
 if(total)diary.querySelector('.hint')?.insertAdjacentHTML('afterend','<small class="muted">附近有 '+total+' 段录像 · 按时间估计</small>');
}
function detailReview(id){
 const row=db.rows.find(r=>r.id===id);if(!row)return;
 memoTask(21,row);
 const r=row,a=mapArt(r.map),confirmed=!r.review;
 const sameMaps=db.rows.filter(x=>!x.review&&x.at<r.at&&x.map===r.map&&x.mode===r.mode&&x.damage!=null).slice(0,10);
 const d=sameMaps.length>=3&&r.damage!=null?Math.round(r.damage-avg(sameMaps,'damage')):null;
 const fields=[['击杀',r.kills],['助攻',r.assists],['伤害',r.damage],['死亡',r.deaths]];
 const missing=r.legend==='待确认'||r.map==='待确认',tentative=draftFor(r);
 dialog(confirmed?'对局详情':'请核对这一局',`<section id="deskMatch">
 <div class="deskMatchBanner" ${a.art?`style="--match-art:url('${a.art}')"`:''}>
 <div><small>${fmt(r.at)}　·　${esc(r.mode)}　·　${r.origin==='auto'?sourceLabel(r):'自行记录'}</small>
 <h2>${replayTitle(r)}</h2></div>
 <strong>${r.place?'#'+r.place:'—'}</strong>${r.mode===modes[0]?`<b>${amount(r.rp)} RP</b>`:''}</div>
 <div class="deskNumbers">${fields.map(([k,v])=>`<div><span>${k}</span><b>${nfmt(v)}</b></div>`).join('')}</div>
 ${tentative?`<div class="between wrap top"><small>局中读到 ${signed(tentative.rp)} RP · 尚未确认净分</small>${btn('draft-edit','核对净分','next','soft sm',tentative.key)}</div>`:''}
 ${confirmed&&d!=null?`<p class="hint">与此前同地图同模式 ${sameMaps.length} 局的平均伤害相比，${d===0?'本局持平':d>0?'本局高 '+d:'本局低 '+(-d)}。</p>`:''}
 ${r.tag||r.note?`<p class="deskNote">${r.tag?`<b>${esc(r.tag)}　</b>`:''}${esc(r.note)}</p>`:''}
 ${confirmed?'':`<p class="hint">${rpOnly(r)?'确认后只计入场次和净 RP，击杀、伤害等保持空白。':missing?'先补全地图与传奇，再确认这局。':'确认玩家和数值无误后再计入统计。'}</p>`}
 <div class="between wrap top"><div class="row">${real?'':btn('desk-clips','查找录像','film','soft sm',id)}${canReassignResult(r)?btn('acct-move','改归属','swap','text sm',id,'把这局移到另一个本机档案'):''}${confirmed?btn('desk-share','生成战报','photo','soft sm',id):''}</div>
 <div class="row">${btn('edit',missing?'补全':'修改','edit',missing&&!rpOnly(r)?'primary sm':'text sm',id)}${!confirmed&&(!missing||rpOnly(r))?btn('desk-next-review',rpOnly(r)?'确认净分':'确认无误','check','primary sm',id):''}</div></div></section>`,true);
}
function nearbyVideos(r,rows,clips){
 const prior=rows.find(o=>o.at<r.at),next=rows.findLast(o=>o.at>r.at);
 // Give end-screen triggers a grace period without ever assigning a clip to
 // both of two neighbouring rounds. A tie at the same second is ambiguous.
 if(rows.some(o=>o.id!==r.id&&o.at===r.at))return [];
 const from=Math.max(prior?prior.at+Math.min(90000,(r.at-prior.at)/2):0,r.at-23*60000);
 const end=Math.min(next?(r.at+next.at)/2:Infinity,r.at+90000);
 return clips.filter(c=>c.at>from&&c.at<=end);
}
async function openMatchVideos(id){
 const r=db.rows.find(x=>x.id===id),slot=users.active;
 if(!r||real)return;
 const start=$('#deskMatch')||$('#visitDiary');
 const clips=(await api('clipList')).map(parseClip).filter(Boolean);
 if(slot!==users.active||real||start&&!start.isConnected||!modal.open)return;
 const list=nearbyVideos(r,db.rows,clips);
 dialog('对局附近的录像',`<p class="hint">${fmt(r.at)}　·　${esc(r.map)}　·　${esc(r.legend)}</p>
 <div class="stack top">${list.map(x=>deskCard('desk-play-video','circlePlay',clipReasons[x.why],hour(x.at)+' · '+x.duration+' · '+x.resolution,x.name)).join('')||'<p>附近没有已保存的录像。</p>'}</div>
 <p class="hint top">按时间估计，查找结算前 23 分钟到结束后 90 秒的片段，遇到相邻结算就截断。请以录像内容为准。</p>
 <div class="between top">${btn(start?.id==='visitDiary'?'desk-session':'desk-digest',start?.id==='visitDiary'?'返回小结':'返回对局','back','text sm',id)}${btn('go','全部录像','film','soft sm',11)}</div>`);
}
async function playLinkedVideo(name){
 const slot=users.active;
 go(11);await loadClips();
 if(tab!==11||slot!==users.active||real)return;
 if(!clipRows.find(r=>r.name===name))return toast('此片段已移走，请刷新录像列表。');
 return clipsAction('clip-play',name);
}
function shareOne(id){
 const r=db.rows.find(x=>x.id===id&&!x.review);if(!r)return;
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=560;
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,1080,560);g.addColorStop(0,'#1f222b');g.addColorStop(1,'#111319');
 c.fillStyle=g;c.fillRect(0,0,1080,560);
 c.save();c.translate(922,122);c.rotate(-.23);c.lineWidth=1.4;c.strokeStyle='#ff9c6638';
 for(let i=0;i<12;i++){c.beginPath();c.ellipse(i*-5,0,114+i*15,92+i*11,.2,0,2*Math.PI);c.stroke()}
 c.restore();c.fillStyle='#ff644e';c.fillRect(58,54,8,29);
 const text=(s,x,y,px,color='#fff5ea',w=600)=>{c.fillStyle=color;c.font=w+' '+px+'px "Microsoft YaHei UI",sans-serif';c.fillText(s,x,y)};
 text(real?'跃点  /  示例战报':'跃点  /  对局战报',82,80,28);
 text(r.place?'#'+r.place:'—',54,224,118,r.place===1?'#ffc45b':'#ff745c',800);
 text(r.legend+'   '+r.map,60,298,44);
 text(r.mode,60,344,26,'#b6bac3');
 if(r.mode===modes[0])text((r.rp==null?'—':signed(r.rp))+' RP',675,221,62);
 c.fillStyle='#353940';c.fillRect(60,388,960,2);
 for(const [i,[k,v]] of [['击杀',r.kills],['助攻',r.assists],['伤害',r.damage],['死亡',r.deaths]].entries()){
  text(k,62+i*240,439,24,'#b6bac3');text(nfmt(v),60+i*240,508,50);
 }
 dialog('这一局的战报',`<div id="navCard"></div><div class="between wrap top"><small class="muted">不含玩家名、笔记、时间或原图。只复制到剪贴板。</small>${btn('nav-copy','复制图片','photo','primary')}</div>`,true);
 $('#navCard').append(canvas);
}


function adaptiveStart(){
 if(!allowReview())return;
 if(deskAssetFree)return toast('本版本未装入历史题库');
 const log=db.cfg.ringLog||[],wrong=navMistakes(log),q=[];
 const push=a=>{if(q.length<5&&hasStep(a.game,a.step)&&!q.some(v=>v.game===a.game))q.push({game:a.game,step:a.step})};
 wrong.slice(0,3).forEach(push);
 // Prefer maps with repeat mistakes. With sparse practice history use a weak
 // ranked map only if there are enough matches, otherwise mix maps.
 const stats=ringMaps.map(m=>{
  const last=log.filter(l=>!l.hint&&ringData[l.game]?.[0]===m).slice(0,12);
  return {m,n:last.length,hit:last.filter(l=>ringScore(l).hit).length};
 }).filter(a=>a.n>=3).sort((a,b)=>a.hit/a.n-b.hit/b.n||b.n-a.n);
 const weak=navStats(db.rows).weak;
 const pref=stats[0]?.m??(weak?.n>=3&&weak.avg<0?maps.indexOf(weak.label):-1);
 navQueue(false,ringMaps.includes(pref)?pref:-1).forEach(push);
 if(!q.length)return toast('暂无可练习的圈型');
 shut();ringCleanup();navSequence={repeat:false,q,index:0,answers:[]};navLoad();
}
function guideRing(){
 const t=ring,box=$('#rnSide');
 if(!box||t.mode!==1||t.editing)return;
 if(t.readout){
  const note=box.querySelector('.rnTitle + p');
  if(note&&t.custom)note.textContent=`已定位${maps[t.map]}，${t.readout.multiple?'画面有多个白圈，可在上方切换。':'请核对白线位置，偏差较大时可手动修正。'}`;
 }
 const check=ringChecks[t.map]?.[t.step];
 if(t.forecast&&check){
  const [,used,center,base]=check;
  const show=used>0?`<div class="reviewEvidence"><span>历史回测 · 第 ${t.step+1} → ${t.step+2} 圈</span><b>${center} / ${used} 次估计圈心在下一圈内</b>
  <small>${base>=center?'这一轮原圈心的历史表现也很好。':''}直接用原圈心为 ${base} / ${used}。截图误差未计入，不能当成本局概率。</small></div>`:'';
  const below=$('#rnBelow');if(below)below.insertAdjacentHTML('afterbegin',show);
 }
 if(t.readout&&intakeState.items.some(x=>x.scan?.choices?.length)){
  box.insertAdjacentHTML('beforeend',`<div class="row wrap top">${btn('desk-intake','返回收件箱','tray','text sm')}${ringPairs(intakeState.items).length?btn('desk-past','连圈回看','route','soft sm'):''}</div>`);
 }
}
// These are hypotheses, not saved match links. A next circle must be nested
// in its predecessor and one step later. Resolve ambiguous pairs by time.
function ringPairs(items){
 const pairs=[],seen=new Set();
 const choices=items.filter(a=>a.type==='map').flatMap(item=>item.scan.choices.map(circle=>({
  ...circle,map:item.scan.map,file:item.file,id:item.id,at:item.file.lastModified||0
 }))).sort((a,b)=>a.at-b.at||a.id-b.id||a.step-b.step);
 const used=new Set();
 for(const a of choices){
  const matches=choices.filter(b=>b.map===a.map&&b.step===a.step+1&&b.at-a.at>=0&&b.at-a.at<=15*60000&&
   b.p[2]<a.p[2]*.82&&ringDist(a.p,b.p)+b.p[2]<=a.p[2]*1.055&&!used.has(b));
  const b=matches.find(c=>c.id===a.id)||matches[0];
  if(!b)continue;
  const key=[a.map,a.step,...a.p.map(x=>Math.round(x/100)),...b.p.map(x=>Math.round(x/100))].join('/');
  if(seen.has(key))continue;
  seen.add(key);used.add(b);pairs.push({a,b});
 }
 return pairs;
}
function practiceReplay(){
 if(!allowReview()||real||deskAssetFree)return;
 const pairs=ringPairs(intakeState.items);
 const list=pairs.map(({a,b})=>{
  const n=ringLook(a.map,a.step,a.p),p=historicalCenter(a.p,n);
  const hit=p&&ringDist(p,b.p)<=b.p[2];
  const side=93*ringSize/a.p[2];
  const point=v=>[110+v[0]/a.p[2]*93-93*a.p[0]/a.p[2],110+v[1]/a.p[2]*93-93*a.p[1]/a.p[2]];
  const draw=(v,color,dot)=>{const [x,y]=point(v);return `<circle cx="${x}" cy="${y}" r="${93*v[2]/a.p[2]}" stroke="${color}" fill="${color}18" stroke-width="2.5" ${dot?'stroke-dasharray="7 4"':''}/><circle cx="${x}" cy="${y}" r="3" fill="${color}"/>`};
  return `<article class="circlePair">
   <svg viewBox="0 0 220 220" aria-label="白色为上一圈，绿色为下一圈，蓝色虚线为历史估计" role="img"><image href="${thumbMap(maps[a.map])}" x="${point([0,0])[0]}" y="${point([0,0])[1]}" width="${side}" height="${side}" opacity=".43"/><circle cx="110" cy="110" r="93" fill="#ffffff08" stroke="#eee" stroke-width="2"/>${draw(b.p,'#74ddbd')}${p?draw(p,'#76bbff',true):''}</svg>
   <div><h3>${maps[a.map]} · 第 ${a.step+1} → ${b.step+1} 圈</h3>
   <p>${p?`估计圈心${hit?'在':'不在'}下一圈内　·　参考 ${n.length} 组历史样本`:'相近样本不足，只对照识别到的两个白圈'}</p>
   <small>下一圈向${ringDirection(a.p,b.p)}移动${p?'，估计偏差为下圈半径的 '+Math.round(100*ringDist(p,b.p)/b.p[2])+'%':''}。</small>
   <small>${esc(a.file.name)}${a.id!==b.id?' → '+esc(b.file.name):'　·　同图'}</small>
   <div class="row wrap">${btn('desk-smart','看第 '+(a.step+1)+' 圈','map','soft sm',a.id+'|'+a.step)}${btn('desk-smart','看第 '+(b.step+1)+' 圈','next','text sm',b.id+'|'+b.step)}</div></div></article>`;
 }).join('');
 dialog('连圈回看',`<div id="deskPick"><p class="hint">按地图、相邻轮次、包含关系和 15 分钟内的文件时间配对。请核对是否同一局，结果不计入训练成绩。</p>
 ${list?`<div class="row circleKey"><span>○ 上一圈</span><span>○ 下一圈</span><span>◌ 历史估计</span></div>${list}`:'<p>没有找到连续的两圈。试试同一局、按顺序截取的大地图。</p>'}
 <div class="between wrap top">${btn('desk-intake','回收件箱','tray','soft sm')}${btn('desk-open','继续添加','plus','primary sm')}</div></div>`,true);
}


function lossProfile(rows,now=Date.now()){
 const bands=['第 12 名及以后','第 6 至 11 名','前五名','未记录名次'].map((title,n)=>({n,title,loss:0,rows:[]}));
 let total=0;
 for(const r of rows){
  if(r.at>now||r.review||r.mode!==modes[0]||r.rp==null||r.rp>=0)continue;
  const group=bands[r.place==null?3:r.place>=12?0:r.place>5?1:2];
  group.loss-=r.rp;group.rows.push(r);total-=r.rp;
 }
 return {bands,total,worst:bands.slice().sort((a,b)=>b.loss-a.loss)[0]};
}
function lossPanel(rows){
 const {bands,total,worst}=lossProfile(rows);
 if(!total)return planCard();
 return `<section class="panel lossPanel"><div class="between wrap"><h2>分掉在哪些局？</h2>${btn('plan','冲分目标','target','text sm')}</div>
 <p>共损失 ${nfmt(total)} RP，${esc(worst.title)}占 ${Math.round(100*worst.loss/total)}%。</p>
 <div class="lossBars">${bands.filter(b=>b.n!==3||b.loss).map(b=>`<button type="button" data-act="desk-loss" data-v="${b.n}" ${b.loss?'':'disabled'}><span>${b.title} · ${b.rows.length} 局</span><span class="lossTrack"><i style="width:${100*b.loss/total}%"></i></span><b>${b.loss?'−'+nfmt(b.loss):'0'}</b>${icon('next',14)}</button>`).join('')}</div>
 <small>仅统计筛选范围内已确认的掉分局。点一行看明细。</small></section>`;
}
function lossDetails(value){
 const {bands}=lossProfile(filtered(analysis)),b=bands[value];
 if(!b||!b.rows.length)return;
 const ordered=b.rows.slice().sort((a,z)=>a.rp-z.rp);
 dialog('掉分复盘 · '+b.title,`<p class="hint">${b.rows.length} 局共损失 ${nfmt(b.loss)} RP，场均 ${signed(+avg(b.rows,'rp').toFixed(1))} RP。按掉分从多到少排列，最多显示 30 局。</p>
 <div class="deskReviewList top">${ordered.slice(0,30).map(r=>reviewRow(r)).join('')}</div>
 <div class="row end top">${btn('close','完成','','soft')}</div>`,true);
}

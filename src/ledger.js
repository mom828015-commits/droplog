// Rows are newest-first in the store. Display them chronologically, keeping missing RP as a gap.
const rpScopes=[0,10,30,50];
function rpSeries(rows,limit,now=Date.now()){
 const start=new Date(now).setHours(0,0,0,0),list=[];
 let review=0;
 for(const r of rows){
  if(!limit&&r.at<start)break;
  if(r.mode!==modes[0]||r.at>now)continue;
  if(r.review){review++;continue}
  list.push(r);if(limit&&list.length===limit)break;
 }
 list.reverse();
 let net=0,n=0,best=-1,worst=-1;
 const points=list.map((row,i)=>{
  const delta=Number.isFinite(row.rp)?row.rp:null;
  if(delta!==null){
   n++;net+=delta;
   if(best===-1||delta>=list[best].rp)best=i;
   if(worst===-1||delta<=list[worst].rp)worst=i;
  }
  return {row,delta,net,known:n};
 });
 return {points,n,net:n?net:null,review,best,worst};
}
function rpColor(delta){return delta==null?'gap':delta>0?'upScore':delta<0?'downScore':'evenScore'}
function rpChips(today){
 const rows=today.filter(r=>r.mode===modes[0]).slice(0,9).reverse();
 if(!rows.length)return '';
 return `<div class="scoreChips"><div class="scoreChipsHead">${icon('bars',16)}逐局 RP</div>
 <div class="scoreDots">${rows.map((r,i)=>{
  const text=r.rp==null?'缺分':signed(r.rp);
  return `<button type="button" data-act="desk-digest" data-v="${esc(r.id)}" class="scoreChip ${rpColor(r.rp)}" title="${esc(hour(r.at)+' · '+r.map+' · '+text+(r.rp==null?'':' RP'))}" aria-label="${esc(hour(r.at)+'，'+text+'，查看对局')}">${text}</button>`;
 }).join('')}</div>
 ${btn('rp-book','看走势','arrow','text sm',0,'打开今天的逐局 RP')}</div>`;
}
function rpNewDay(count){
 if(count)return `<div class="firstFlight">${icon('note',28)}<div><b>结算记录待核对</b><p>待核对的对局不计入统计。仅识别到净分时，可单独确认。</p></div>${btn('desk-pending','核对记录','arrow','soft sm')}</div>`;
 const current=watch.live||!!sessionState.armed,has=db.rows.length>0;
 const label=watch.live?'等待本局结算':current?'等待游戏窗口':has?'今日暂无已确认对局':'暂无逐局 RP 记录';
 const tip=current?'建议在结算页停留 2 秒。识别存疑的分数将列入待核对。':has?'可查看近期排位记录，或补录今日战绩。':'开启自动记录后，逐局显示排位净分。已结束的对局可导入结算截图或手动补录。';
 return `<div class="firstFlight"><div class="startWing">${fxCrest()}</div><div><b>${label}</b><p>${tip}</p></div>
 <div class="row">${has?btn('rp-book','最近排位','trend','soft sm',1):btn('flight-panel','开局检查','shield','soft sm')}${btn('new','手动记录','plus','text sm')}</div></div>`;
}
function rpGraph(d,chosen){
 if(!d.points.length)return '';
 const offset=rpWindow(d,chosen),slice=d.points.slice(offset,offset+50);
 const n=slice.length,dx=826/n,vals=[offset?d.points[offset-1].net:0,...slice.map(p=>p.net)],hi=Math.max(0,...vals),lo=Math.min(0,...vals);
 const y=v=>hi===lo?81:17+124*(hi-v)/(hi-lo),x=i=>62+dx*i;
 const grid=(hi===lo?[0]:[hi,0,lo]).filter((v,i,a)=>a.indexOf(v)===i);
 let path='',area='',dots='';
 const x0=x(0);
 slice.forEach(({row,delta,net},i)=>{
  const start=x(i),px=x(i+1),old=y(vals[i]),py=y(net);
  if(delta!==null){
   path+=`M${start} ${old}L${px} ${py}`;
   area+=`M${start} ${old}L${px} ${py}V153H${start}Z`;
  }
  const r=delta==null?4:n>28?3:4;
  dots+=`<g class="rpPoint ${rpColor(delta)}${i+offset===chosen?' selected':''}" data-rp-pos="${i+offset}">
   ${delta===null?`<path d="M${start} ${old}H${px}" stroke="#9fa4b5" stroke-dasharray="3 6" fill="none"/>`:''}
   <circle cx="${px}" cy="${py}" r="${r+5}" class="rpHalo"/><circle cx="${px}" cy="${py}" r="${r}" class="rpCore"/>
   <rect x="${px-dx*.5}" y="0" width="${i===n-1?dx*.5+16:dx}" height="156" fill="transparent"/>
   <title>${fmt(row.at)}　${delta===null?'缺分':signed(delta)+' RP'}</title></g>`;
 });
 return `<svg class="rpGraph" viewBox="0 0 914 181" aria-hidden="true">
 <defs><linearGradient id="rpFade" x2="0" y2="1"><stop stop-color="#ff925f" stop-opacity=".26"/><stop offset="1" stop-color="#ff764d" stop-opacity=".01"/></linearGradient></defs>
 ${grid.map(v=>`<path d="M${x0} ${y(v)}H892" fill="none" stroke="${v===0?'#56535b':'#3c3c47'}" stroke-dasharray="${v===0?'0':'3 6'}"/>${v!==0&&Math.abs(y(v)-y(0))<16?'':`<text x="51" y="${y(v)+4}" text-anchor="end">${signed(v)}</text>`}`).join('')}
 <path class="rpWash" fill="url(#rpFade)" d="${area}"/>
 <path class="rpPath" d="${path}" fill="none" stroke="#ff9970" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"/>
 <circle cx="62" cy="${y(vals[0])}" r="3" fill="#d3d4dc"/><text x="62" y="175">${offset?'此前累计 '+signed(vals[0]):'累计起点 0'}</text><text x="889" y="175" text-anchor="end">${fmt(slice.at(-1).row.at)}</text>${dots}</svg>`;
}
function rpWindow(d,i){return Math.max(0,Math.min(d.points.length-50,Math.floor(i/50)*50))}
function rpSelect(el,i,animate=true){
 if(!el||!modal.open)return;
 const d=el._d;if(!Number.isInteger(i)||!d?.points[i])return;
 const {row:r,net,delta}=d.points[i],focus=el.querySelector('#rpLine');
 if(el._selected!=null&&rpWindow(d,i)!==rpWindow(d,el._selected))el.querySelector('.rpPlot').innerHTML=rpGraph(d,i);
 el._selected=i;
 for(const p of el.querySelectorAll('.rpPoint'))p.classList.toggle('selected',+p.dataset.rpPos===i);
 const info=`第 ${i+1} 局 · ${fmt(r.at)}`;
 focus.innerHTML=`<div><small>${esc(info)}</small><b>${replayTitle(r)}</b></div>
 <div><small>本局 RP</small><b>${delta===null?'缺分':amount(delta)}</b></div>
 <div><small>累计净分</small><b>${d.points[i].known?amount(net):'—'}</b></div>
 <div><small>名次</small><b>${r.place?'#'+r.place:'—'}</b></div>
 ${btn('rp-detail','对局详情','next','soft sm',r.id)}`;
 el.querySelector('[data-act="rp-prev"]').disabled=i===0;
 el.querySelector('[data-act="rp-next"]').disabled=i>=d.points.length-1;
 const slider=el.querySelector('#rpSlider');
 slider.value=i;slider.setAttribute('aria-valuetext',info+'，'+(delta==null?'缺分':signed(delta)+' RP'));
 if(animate)fxChange(focus);
}
function rpBook(scope=1,selected){
 scope=Number.isInteger(scope)&&scope>=0&&scope<rpScopes.length?scope:1;
 const d=rpSeries(db.rows,rpScopes[scope]);
 const num=d.points.length,sel=selected!=null&&d.points[selected]?selected:num-1;
 const stat=(k,label)=>{
  const i=d[k],p=d.points[i];if(!p)return '';
  return `<button class="rpExtreme" type="button" data-act="rp-index" data-v="${i}">${label} ${amount(p.delta)} ${icon('next',13)}</button>`;
 };
 const title=scope?'已知净分':'今日净分';
 dialog('逐局 RP',`<div id="scoreBook">
 <div class="between wrap">${segment('rp-range',['今天','近 10 局','近 30 局','近 50 局'],scope)}
 <small>只看已确认的排位</small></div>
 ${num?`<div class="rpSummary"><span>${title} <b>${amount(d.net)}</b></span>
 <small>${d.n} / ${num} 局有分数</small><div class="grow"></div>${stat('best','最高单局')}${d.worst!==d.best?stat('worst','最低单局'):''}</div>
 <div class="rpStage"><div class="rpPlot">${rpGraph(d,sel)}</div>
 <div class="rpController">${btn('rp-prev','','back','icon','','上一局')}<input type="range" id="rpSlider" min="0" max="${num-1}" value="${sel}" step="1" aria-label="逐局查看排位">${btn('rp-next','','next','icon','','下一局')}</div>
 <div class="rpLine" id="rpLine" aria-live="polite"></div></div>`:
 `<div class="firstFlight"><div class="startWing">${fxCrest()}</div><div><b>${scope?'暂无已确认的排位记录':'今日暂无已确认的排位记录'}</b><p>${scope?'可手动补录或核对现有记录。':'可查看最近 10 局，或切换统计范围。'}</p></div>${scope?btn('new','手动记录','plus','soft sm'):btn('rp-range','最近 10 局','trend','soft sm',1)}</div>`}
 <div class="between wrap"><p class="hint">${num?((num>50?'每次显示 50 局，滑动查看其他区间。':'')+'已知净分从 0 开始累计，与账号总分分开统计。虚线表示净分缺失。点击圆点或拖动滑块查看单局详情。'):''}</p>${!real&&(db.cfg.inbox?.length||db.rows.some(r=>r.review))?btn('desk-pending','待核对','note','soft sm'):''}</div></div>`,true);
 const el=$('#scoreBook');el._d=d;el._scope=scope;
 if(!num)return;
 const input=$('#rpSlider');input.oninput=()=>rpSelect(el,+input.value,false);
 const graph=el.querySelector('.rpPlot');
 graph.onclick=e=>{const point=e.target.closest('[data-rp-pos]');if(point)rpSelect(el,+point.dataset.rpPos)};
 rpSelect(el,sel,false);
 if(flightFx.level===2){
  fxTween(el.querySelector('.rpPath'),[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],390);
  fxTween(el.querySelector('.rpWash'),[{opacity:0},{opacity:1}],350);
 }
}
function ledgerAction(a,v){
 if(a==='rp-undo')return undoRecent();
 if(a==='rp-book'||a==='rp-range')return rpBook(+v);
 const el=$('#scoreBook');if(!el||!modal.open)return;
 if(a==='rp-index')return rpSelect(el,+v);
 if(a==='rp-prev'||a==='rp-next')return rpSelect(el,el._selected+(a==='rp-next'?1:-1));
 if(a==='rp-detail'&&db.rows.some(r=>r.id===v)){
  const scope=el._scope;detailReview(v);
  const box=$('#deskMatch');
  if(box){
   box.insertAdjacentHTML('afterbegin',btn('rp-return','返回逐局 RP','back','text sm'));
   box.querySelector('[data-act="rp-return"]').onclick=()=>{const data=rpSeries(db.rows,rpScopes[scope]).points;rpBook(scope,data.findIndex(p=>p.row.id===v))};
  }
 }
}
// One short, in-memory undo action. Never apply a stale row to another revision or profile.
let recentChange=null;
function forgetChange(){
 if(!recentChange)return;
 clearTimeout(recentChange.timer);
 const button=recentChange.button;
 if(button?.isConnected){button.remove();toastBox.classList.remove('on')}
 recentChange=null;
}
function canReverse(change){
 if(!change||change!==recentChange||performance.now()>change.expire||change.owner!==db||change.slot!==users.active||
  change.rev!==db.rev||real||memo.epoch!==change.epoch||busy||modal.open&&!$('#reviewQueue'))return false;
 const current=db.rows.find(r=>r.id===change.before.id);
 return change.kind==='remove'?!current:current===change.after;
}
function offerReverse(row,kind,after){
 if(!row||real||modal.open&&!$('#reviewQueue'))return;
 toast(kind==='remove'?'已删除对局':'已核对，计入统计');
 clearTimeout(toastId);
 toastBox.insertAdjacentHTML('beforeend',btn('rp-undo','撤销','backTo','undoRecent'));
 const change=recentChange={kind,owner:db,slot:users.active,rev:db.rev,epoch:memo.epoch,expire:performance.now()+9000,
  before:{...row},after,button:toastBox.querySelector('.undoRecent')};
 change.timer=setTimeout(()=>{if(change===recentChange)forgetChange()},9000);
}
async function undoRecent(){
 const change=recentChange;
 if(!change)return;
 if(!canReverse(change)){forgetChange();toast('记录或档案已经变化，未执行撤销。');return}
 const queue=modal.open&&!!$('#reviewQueue');
 const item={...change.before};forgetChange();
 await save({rows:[item]},'');
 if(change.owner!==db||change.slot!==users.active||real)return;
 if(queue)reviewPending();
 toast(change.kind==='remove'?'已恢复对局':'已放回待核对，统计已更新');
}
async function removeLoggedGame(id){
 const item=db.rows.find(r=>r.id===id),profile=db;
 if(!item)return toast('这条记录已不在当前档案中。');
 await save({del:id},real?'演示中已删除对局':'');
 if(db===profile&&!real&&!db.rows.some(r=>r.id===id))offerReverse(item,'remove');
}

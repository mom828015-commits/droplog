function rotationBudget([seconds,meters,pace,reserve]){
 if(![seconds,meters,pace,reserve].every(Number.isFinite)||seconds<0||seconds>1800||meters<0||meters>10000||pace<1||pace>300||reserve<0||reserve>1200)return null;
 const travel=Math.ceil(meters*pace/100);
 return {travel,leave:Math.floor(seconds-travel-reserve)};
}
function ringPaintPlan(){
 const t=ring,box=$('#rnTiming');
 if(!box||tab!==9||t.mode!==2)return;
 const plan=rotationBudget(t.budget);
 const start=$('[data-act="ring-plan"]');
 if(!plan){start.disabled=true;start.textContent='开始倒计时';box.innerHTML='<p class="hint">请填写各项数据，并检查输入范围。</p>';return}
 const elapsed=t.started?Math.floor((Date.now()-t.started)/1000):0,rest=plan.leave-elapsed;
 start.disabled=!t.started&&rest<=0;
 start.innerHTML=icon('clock',16)+(t.started?'停止计时':'开始倒计时');
 box.innerHTML=`<div class="rnLabel">${rest>0?'距建议出发时间':'转移时机'}</div><div class="num ${rest>0?'positive':'accent'}">${rest>0?remaining(rest*1000).slice(3):'立即转移'}</div>
 <div class="row wrap"><span>预计用时 ${plan.travel} 秒</span><span class="muted">预留 ${t.budget[3]} 秒</span></div>
 <div class="rnTip">${rest>0?'出发前标记集合点。路线经过狭窄路口或需要绕行时，适当增加预留时间。':rest===0?'剩余时间与计划用时相同，建议立即集合。':'按当前路线还差 '+(-rest)+' 秒。建议停止搜集物资，选择全队可通行的较短路线。'}</div>`;
 if(t.started&&rest<=0){clearInterval(t.timer);t.timer=0;if(!t.notified){toast('转移计划 · 已到建议出发时间');t.notified=true}}
}
function ringCountdown(){
 const t=ring;clearInterval(t.timer);t.timer=0;
 if(t.started){t.started=0}else{
  if(!(rotationBudget(t.budget)?.leave>0))return;
  t.started=Date.now();t.notified=false;t.timer=setInterval(ringPaintPlan,1000);
 }
 ringPaintPlan();
}
function beginnerNotes(){
 const rows=db.rows.slice(0,10),labels=rows.filter(r=>r.tag);
 const patterns=[
 ['转移太晚','提前确定转移时间','进入新区域后标记下一个集合点，预留集合与绕行时间。'],
 ['队伍脱节','转移前确认队友位置','通过路口前确认队友位置。队友仍在搜集物资时，提前报出转移方向和集合点。'],
 ['落地过早出局','固定落点练习','分散搜索视野相通的相邻建筑，提前确定备用撤离路线。'],
 ['被劝架','预留撤离路线','进入建筑时确认备用出口。第三支队伍接近时，及时沟通守点或转移。'],
 ['资源不足','同步物资需求','完成首个区域的搜索后，向队友说明补给需求。离开前检查队友标记。']
 ];
 const tips=patterns.map(([tag,title,body])=>({tag,title,body,n:labels.filter(r=>r.tag===tag).length})).sort((a,b)=>b.n-a.n);
 const item=tips[0],known=rows.filter(r=>r.place!=null),early=known.filter(r=>r.place>10).length;
 const lead=item.n?item:known.length>=3&&early*2>=known.length?tips.find(x=>x.tag==='落地过早出局'):tips[0];
 return `<h2>下局训练重点</h2><div class="rnTip">${item.n?'最近 '+rows.length+' 局中，共标记 '+item.n+' 次「'+item.tag+'」。':known.length>=3&&early*2>=known.length?'最近有名次的 '+known.length+' 局中，'+early+' 局未进入前十，建议优先练习落点选择。':'添加复盘标签后，将根据最近 10 局记录推荐练习。'}</div>
 <h3 class="top positive">${lead.title}</h3><p class="hint top">${lead.body}</p><div class="top">${btn('go','查看对局','arrow','text',2)}</div>`;
}
function ringPlanner(){
 view.innerHTML=ringTabs()+`<div class="rnGrid"><section class="panel">
 <div class="between wrap"><h2>${icon('clock')}转移时间估算</h2><span class="pill">手动估算</span></div>
 <p class="hint top">复盘时输入录像中的标点距离和剩余时间。每 100 米用时可按实测移动速度调整。</p>
 <div class="twocol top" id="rnFields">${['距缩圈还有（秒）','预计路线（米）','每 100 米用时（秒）','绕路与集合预留（秒）'].map((label,i)=>input('rnF'+i,label,ring.budget[i],'number','required min="'+(i===2?1:0)+'" max="'+[1800,10000,300,1200][i]+'"')).join('')}</div>
 <div class="top" id="rnTiming"></div><div class="row top wrap">${btn('ring-plan','开始倒计时','clock','primary sm')}<small class="muted">仅本页计时，离开页面即停止。</small></div></section>
 <div class="stack"><section class="panel">${beginnerNotes()}</section>
 <section class="panel"><h2>常用说法</h2>
 ${[['弱侧','周边队伍相对较少的方向。仅凭声音无法确认是否安全。'],['卡口','山口、桥头等通行路线有限的位置。通过前应确认绕行路线。'],['拉圈','安全区中心向某个方向偏移。连续两圈的偏移方向可能不同。'],['转点','从当前位置转移至下一处站点。标记终点，并与队友确认沿途集合点。']].map(([term,desc])=>`<details class="rnWord"><summary>${term}</summary><p class="hint">${desc}</p></details>`).join('')}</section></div></div>`;
 $('#rnFields').oninput=()=>{
  clearInterval(ring.timer);ring.timer=0;ring.started=0;
  ring.budget=$$('#rnFields input').map(e=>e.valueAsNumber);ringPaintPlan();
 };
 ringPaintPlan();
}
function ringLeave(){
 ring.wide=false;atlasRelease();
 clearInterval(ring.timer);ring.timer=0;ring.started=0;ringImageJob++;
}

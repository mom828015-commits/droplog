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
 box.innerHTML=`<div class="rnLabel">${rest>0?'建议最晚出发倒计时':'现在就可以出发'}</div><div class="num ${rest>0?'positive':'accent'}">${rest>0?remaining(rest*1000).slice(3):'立即转移'}</div>
 <div class="row wrap"><span>预计用时 ${plan.travel} 秒</span><span class="muted">预留 ${t.budget[3]} 秒</span></div>
 <div class="rnTip">${rest>0?'先让队友看到集合点，再出发。要经过狭窄路口或绕远时，给自己多留一点时间。':rest===0?'预留时间刚好用完，先和队友集合。':'按当前计划少了 '+(-rest)+' 秒。暂时停止搜集，优先找路程短、队友能跟上的路线。'}</div>`;
 if(t.started&&rest<=0){clearInterval(t.timer);t.timer=0;if(!t.notified){toast('转移计划 · 该集合出发了');t.notified=true}}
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
 ['转移太晚','提前约好出发时间','到达一个新区域后，先标下一个集合点。把等队友和绕路的时间也算进去。'],
 ['队伍脱节','每次移动先看队友','过路口前回头确认一次。队友还在搜物资时，先报方向和集合点。'],
 ['落地过早出局','先熟悉一个落点','选队友能互相看到、又能分开找物资的相邻建筑。提前看好第二条出路。'],
 ['被劝架','给队伍留一个出口','进入建筑时看清另一扇门。附近出现新的队伍时，先和队友确认是留下还是换位置。'],
 ['资源不足','先说缺什么','搜完第一个区域，就告诉队友还缺的补给。离开前再看一次队友标记。']
 ];
 const tips=patterns.map(([tag,title,body])=>({tag,title,body,n:labels.filter(r=>r.tag===tag).length})).sort((a,b)=>b.n-a.n);
 const item=tips[0],known=rows.filter(r=>r.place!=null),early=known.filter(r=>r.place>10).length;
 const lead=item.n?item:known.length>=3&&early*2>=known.length?tips.find(x=>x.tag==='落地过早出局'):tips[0];
 return `<h2>下一局只练一件事</h2><div class="rnTip">${item.n?'最近 '+rows.length+' 局中，你标记了 '+item.n+' 次「'+item.tag+'」。':known.length>=3&&early*2>=known.length?'最近有名次的 '+known.length+' 局中，'+early+' 局没进前十，可以先从落点练起。':'补上复盘标签后，这里会按最近 10 局的记录推荐练习。'}</div>
 <h3 class="top positive">${lead.title}</h3><p class="hint top">${lead.body}</p><div class="top">${btn('go','查看对局','arrow','text',2)}</div>`;
}
function ringPlanner(){
 view.innerHTML=ringTabs()+`<div class="rnGrid"><section class="panel">
 <div class="between wrap"><h2>${icon('clock')}什么时候该走？</h2><span class="pill">手动估算</span></div>
 <p class="hint top">赛后用录像里的标点距离和剩余时间练习转移。每 100 米的用时可按自己的节奏调整。</p>
 <div class="twocol top" id="rnFields">${['距缩圈还有（秒）','预计路线（米）','每 100 米用时（秒）','绕路与集合预留（秒）'].map((label,i)=>input('rnF'+i,label,ring.budget[i],'number','required min="'+(i===2?1:0)+'" max="'+[1800,10000,300,1200][i]+'"')).join('')}</div>
 <div class="top" id="rnTiming"></div><div class="row top wrap">${btn('ring-plan','开始倒计时','clock','primary sm')}<small class="muted">仅本页计时，离开页面即停止。</small></div></section>
 <div class="stack"><section class="panel">${beginnerNotes()}</section>
 <section class="panel"><h2>常用说法</h2>
 ${[['弱侧','附近队伍相对少的方向。不确定时先观察，别把安静当成没人。'],['卡口','山口、桥头等可选路线很少的位置。出发前先确认有没有绕行路线。'],['拉圈','下一圈向某个方向偏移。上一圈偏东，下一圈仍可能换方向。'],['转点','从当前位置移到下一处落脚点。先标终点，再和队友约好中途在哪里等。']].map(([term,desc])=>`<details class="rnWord"><summary>${term}</summary><p class="hint">${desc}</p></details>`).join('')}</section></div></div>`;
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

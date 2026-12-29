// Offline pack ledger. Persist only the inputs, never a derived guarantee or probability.
const packDefaults=()=>({manual:false,level:1,pass:0,bought:0,other:0,stock:0,excluded:0,pausedOpens:0,direct:0,history:0,base:0,paused:false});
const packExample=()=>({...packDefaults(),level:888,pass:83,bought:40,other:29,stock:7,excluded:18,history:1,base:94});
const packFields={level:'账号等级',pass:'通行证',bought:'直接购买',other:'其他赠送',stock:'未开库存',excluded:'不计数活动包',pausedOpens:'暂停期间已开',direct:'累计有效包',base:'上次出碎片时的累计有效包'};
const packStages=['总等级','基础等级','一转','二转','三转'];
function levelPacks(level){
 if(level<=500)return Math.min(19,level-1)+Math.floor(Math.max(0,Math.min(level,300)-20)/2)+Math.floor(Math.max(0,level-300)/5);
 // Community-reported prestige cadence. Each completed tier grants 115.
 const extra=level-501,stage=extra%500+1;
 return 199+115*Math.floor(extra/500)+[10,8,6,4,2].reduce((sum,gap,i)=>{
  const offset=Math.min(100,stage-i*100)-2;
  return sum+(offset<0?0:1+Math.floor(offset/gap));
 },0);
}
function packTotals(p){
 const earned=levelPacks(p.level),received=earned+p.pass+p.bought+p.other;
 const eligible=p.manual?p.direct:received-p.stock-p.pausedOpens;
 check(eligible>=0,'库存和暂停期间已开的包数之和，不能超过普通包领取总数。');
 const opened=eligible+p.pausedOpens+p.excluded;
 check(p.history!==1||p.base<=eligible,'上次出碎片时的包数不能超过累计有效包，请核对输入。');
 const round=p.history===2?null:eligible-(p.history===1?p.base:0);
 const remaining=p.paused||round===null||round>=500?null:500-round;
 return {earned,received,eligible,opened,round,remaining};
}
function validPacks(src){
 check(src&&typeof src==='object'&&!Array.isArray(src),'礼包档案格式错误。');
 const p=packDefaults();
 for(const k in p){
  const n=src[k];
  if(k==='manual'||k==='paused')check(typeof n==='boolean','请检查礼包模式。');
  else if(k==='history')check(integer(n,0,2),'请检查碎片记录。');
  else if(k==='level')check(integer(n,1,2000),'账号总等级应为 1 到 2000 的整数。');
  else check(integer(n,0,k==='base'||k==='direct'?4000000:999999),packFields[k]+'须为有效的非负整数。');
  p[k]=n;
 }
 if(p.history!==1)p.base=0;
 packTotals(p);
 return p;
}
// Drafts survive a dashboard refresh or tab change. A different profile has its own db object.
const packDrafts=new WeakMap();
function packDraft(){
 let d=packDrafts.get(db);
 const source=JSON.stringify(db.cfg.packs);
 if(!d||d.source!==source){
  const p={...(db.cfg.packs||packDefaults())};
  d={source,p,stage:0,dirty:false};packDrafts.set(db,d);
 }
 return d;
}
function readPacks(d){
 const p={...d.p};
 for(const k in packFields){
  if((k==='base'&&p.history!==1)||(k==='direct'&&!p.manual))p[k]=0;
  if(k!=='level'&&k!=='base'&&k!=='direct'&&p[k]==='')p[k]=0;
  check(/^[0-9]+$/.test(String(p[k])),'请为「'+packFields[k]+'」填写整数。');
  p[k]=Number(p[k]);
 }
 if(d.stage&&!p.manual){
  check(integer(p.level,1,500),'请填 1 到 500 的当前等级，也可以切换到总等级。');
  p.level+=500*(d.stage-1);
 }
 return validPacks(p);
}
function packNumber(key,label,v,placeholder='0'){
 return `<label class="pkNumber">${label}<input id="pk_${key}" data-pk="${key}" type="text" inputmode="numeric" autocorrect="off" autocomplete="off" value="${esc(v===0&&key!=='base'&&key!=='direct'?'':v)}" placeholder="${placeholder}"></label>`;
}
function packArt(){
 return `<svg class="pkArt" viewBox="0 0 186 164" aria-hidden="true">
 <defs><linearGradient id="pkRuby" x1=".2" y1="0" x2=".85" y2="1"><stop stop-color="#ffb3a0"/><stop offset=".37" stop-color="#ff404f"/><stop offset=".8" stop-color="#bc123e"/><stop offset="1" stop-color="#4a0d29"/></linearGradient>
 <g id="pkGem"><path fill="url(#pkRuby)" stroke="#ff6974" stroke-width="1" d="M0-63 22-23 15 27 0 57-18 21-22-18Z"/>
 <path fill="#ff304e" d="M0-63 3-20-22-18Z"/><path fill="#ffd6bd" d="M0-63-12-21-22-18Z"/>
 <path fill="#ffa197" d="m0-63 22 40-12 3Z"/><path fill="#ad0d38" d="M3-20 22-23 15 27Z"/>
 <path fill="#ed143c" d="M3-20 15 27 0 57Z"/><path fill="#7d0735" d="M-18 21 3-20 0 57Z"/>
 <path fill="#ff7085" d="M-18 21-22-18 3-20Z"/><path fill="#ff315a" d="m-18 21 6-38 15-3Z"/>
 <path fill="none" stroke="#fff3e2" stroke-width=".85" d="m-22-18 25-2 19-3M0-63 3-20 0 57"/></g></defs>
 <g fill="none" stroke="#ff6478"><circle opacity=".19" cx="93" cy="82" r="73"/><path opacity=".3" d="M4 82h17m144 0h17M93 0v12m0 140v12M93 9l63 36v74l-63 36-63-36V45Z"/><circle opacity=".5" cx="93" cy="82" r="66" stroke-dasharray="1 7"/></g>
 <use href="#pkGem" transform="translate(49 92) rotate(-32) scale(.54)"/><use href="#pkGem" transform="translate(137 92) rotate(32) scale(.54)"/>
 <use href="#pkGem" transform="translate(93 82)"/><path fill="#ffc6c3" d="M48 27l2 7 7 2-7 1-2 7-2-7-7-1 7-2Zm87 83 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM134 42l3 4-3 5-3-5Zm-75 85 3 4-3 5-3-5Z"/></svg>`;
}
function packsPage(){
 const d=packDraft(),p=d.p,field=(key,label,placeholder)=>packNumber(key,label,p[key],placeholder);
 view.innerHTML=`<div class="pkWrap">
 <section class="pkHero">${packArt()}
 <div class="pkFocus"><div class="pkCaption">传家宝碎片保底 <span id="pkStatus"></span></div>
 <div class="pkCounts"><div><small>本轮有效开包</small><b id="pkRound"></b><em> / 500</em></div><div><small>距保底最多还需</small><b id="pkLeft"></b><em> 包</em></div></div>
 <div class="pkMeter"><i id="pkFill"></i></div>
 <div id="pkHint" role="status"></div></div>
 <div class="pkStats">${[['Opened','累计已开','pack'],['Eligible','累计有效包','shield'],['Stock','未开库存','clock']].map(([id,name,i])=>`<div>${icon(i,16)}${name}<b id="pk${id}"></b></div>`).join('')}</div></section>
 <div id="ptTools"></div>
 <div class="pkGrid">
 <section class="panel"><div class="between wrap"><h2>${icon('pack')}礼包来源</h2>${segment('pack-mode',['按等级估算','直接填写'],+p.manual)}</div>
 ${p.manual?`<div class="pkInputs pkDirect">${field('direct','累计已开的有效包','填已开包数')}<p>只填已开且计入保底的包。库存和不计数包单独填写，不会再次扣除。</p></div>`:
 `<div class="pkInputs"><label>等级显示<select id="pkStage">${packStages.map((s,i)=>`<option value="${i}" ${i===d.stage?'selected':''}>${s}</option>`).join('')}</select></label>
 ${field('level',d.stage?'当前等级 · 1–500':'账号等级 · 1–2000',d.stage?'1–500':'1–2000')}
 <div class="pkEarned">升级奖励估算<b id="pkEarned"></b></div>
 ${field('pass','通行证领取')}${field('bought','直接购买')}${field('other','赠送及其他')}</div>`}
 <div class="pkInputs pkDeduct">${field('stock','普通包未开库存')}${field('excluded','已开特殊活动包')}${field('pausedOpens','暂停期间已开')}</div>
 <p class="pkNote">${p.manual?'累计已开包含有效包、特殊活动包和暂停期间开的普通包。':'通行证、购买和赠送填领取总数，含未开的普通包。特殊活动包仅计入累计已开。'}</p>
 </section>
 <section class="panel pkCycle"><div class="between wrap"><h2>${icon('clock')}上次开出碎片</h2>${btn('pack-drop','刚开出碎片','star','soft sm')}</div>
 ${segment('pack-history',['从未开出','记得上次','记不清'],p.history)}
 ${p.history===1?`<div class="pkAnchor">${field('base','当时的累计有效包','含出碎片的那次')}${btn('pack-infer','按本轮反推','','soft sm')}</div>`:`<p class="pkNote">${p.history===0?'从第一包开始统计。直接购买或兑换传家宝、活动赠送传家宝，都不用重置。':'先保存累计开包数，暂不估算剩余。记得本轮已开多少包时，选「记得上次」即可反推。'}</p>`}
 <label class="pkCheck"><input type="checkbox" id="pkPaused" ${p.paused?'checked':''}>已集齐或碎片足够兑换全部基础神话物品</label>
 <div class="pkQuick"><b>快捷记账</b>${btn('pack-open','开库存 1 包','','soft sm',1)}${btn('pack-open','开 10 包','','soft sm',10)}${btn('pack-extra','补记 1 包','plus','soft sm',1,'新增已开普通包，不扣库存。已算入升级等来源的包请勿补记。')}</div>
 <p class="pkNote" id="pkQuickNote"></p></section>
 </div>
 <div class="pkFoot"><span>${icon('lock',15)} 本机估算 · 不读取 EA 账号开包历史</span><div class="row"><small id="pkSaved"></small>${btn('pack-revert','撤销未保存修改','back','text sm')}</div></div>
 </div>`;
 $('.pkWrap').oninput=e=>{
  const t=e.target;
  if(t.id==='pkStage'){
   const n=Number(t.value),old=d.stage,l=+p.level;
   if(integer(l,1,old?500:2000)){
    if(old===0&&n)p.level=(l-1)%500+1;
    if(old&&n===0)p.level=l+500*(old-1);
   }
   d.stage=n;d.dirty=true;packsPage();$('#pkStage').focus();return;
  }
  if(t.id==='pkPaused')p.paused=t.checked;
  else if(t.dataset.pk)p[t.dataset.pk]=t.value.trim();
  else return;
  d.dirty=true;paintPacks();
 };
 paintPacks();paintTrack();
}
function paintPacks(){
 const d=packDraft();
 let p,r,err='';
 try{p=readPacks(d);r=packTotals(p)}catch(e){err=e.message}
 const put=(k,value)=>{const el=$('#pk'+k);if(el)el.textContent=value??'—'};
 put('Earned',r?r.earned+' 包':null);put('Opened',r?.opened);put('Eligible',r?.eligible);put('Stock',p?.stock);
 put('Round',r?.round);put('Left',r?.remaining);
 $('#pkFill').style.width=Math.min(100,(r?.round||0)/5)+'%';
 let status='估算',hint='碎片可能提前掉落，进度条仅表示包数。';
 if(err){status='请检查';hint=err}
 else if(p.paused){status='暂停计数';hint='暂停期间开的普通包请单列，恢复资格后取消勾选。'}
 else if(p.history===2){status='缺少记录';hint='上次掉落位置未知，无法推算本轮进度。'}
 else if(r.round>=500){status='请核对';hint='已达 500 包。请核对上次掉落、特殊活动包和未开库存。'}
 else if(!p.manual&&p.level===1&&!r.opened&&!p.stock)hint='填入账号等级和其他来源，即可估算开包进度。';
 else if(p.stock)hint=p.stock>=r.remaining?'按当前估算，库存已覆盖剩余包数。碎片可能提前掉落。':'若开完库存仍未掉落，距保底最多还需 '+(r.remaining-p.stock)+' 包。';
 put('Status',status);put('Hint',hint);
 $('#pkStatus').classList.toggle('pkCaution',status!=='估算');
 put('QuickNote',p?.paused?'快捷记账会计入暂停期间，不增加有效包。':'补记用于新增已开的普通包，不扣库存。已填入来源的包无需补记。');
 put('Saved',d.dirty?'修改未保存':real?'演示数据':db.cfg.packs?'已保存到本机档案':'尚未记录');
 $('#pkSaved').classList.toggle('pkCaution',d.dirty);
 for(const el of $$('[data-act="pack-open"]'))el.disabled=!!err||p.stock<+el.dataset.v;
 $('[data-act="pack-drop"]').disabled=!!err||p.paused||!r.eligible||r.round===0;
 $('[data-act="pack-extra"]').disabled=!!err;
 $('[data-act="pack-revert"]').disabled=!d.dirty;
 $('[data-act="pack-save"]').disabled=!!err||!d.dirty;
}
function packGuide(){
 dialog('礼包与传家宝碎片估算规则',`<div class="pkRules">
 <h3>只计算实际开过的有效包</h3><p>按等级估算时，升级奖励加通行证、购买和赠送的普通包，扣掉未开库存和暂停期间开的普通包。活动送的普通 Apex 包归到「赠送及其他」。同一个包只填一次。</p>
 <h3>不计入保底的礼包</h3><p>收集活动包、主题活动包、里程碑活动包、复刻收集包和可能给出替代物品的包，统一填到「已开特殊活动包」。集齐或持有足够碎片兑换所有基础神话物品时，勾选暂停，联动物品除外。</p>
 <h3>保底进度与重置条件</h3><p>符合条件时，每轮最多 500 个有效包，可能提前掉落。若累计 420 包，上次在第 120 包随机开出碎片，则本轮 300 包，距保底最多 200 包。直接购买、兑换和活动直送的传家宝不重置。额外掉落的碎片不消耗库存，无需重复扣减礼包。</p>
 <h3>估算会有偏差</h3><p>基础 500 级共 199 包，此后三次转生各 115 包。转生中途按社区记录的分段间隔估算。漏记、旧版奖励或账号合并可能影响结果，有准确记录可直接填写。进度条不表示掉落概率。</p>
 <small>依据 EA《Apex Legends FAQ》及 EA 论坛资料，链接见使用说明。</small></div>`);
}
async function packAction(a,v){
 if(tab!==12)return;
 const d=packDraft(),p=d.p;
 if(a==='pack-guide')return packGuide();
 if(a==='pack-revert'){packDrafts.delete(db);return packsPage()}
 if(a==='pack-save'){
  const data=readPacks(d);
  const cfg={...db.cfg,packs:data};
  if(cfg.packLog){cfg.packLog={...cfg.packLog};delete cfg.packLog.undo}
  await save({cfg},'礼包进度已保存到当前档案');
  packDrafts.delete(db);packsPage();return;
 }
 if(a==='pack-mode'){
  if(+p.manual===+v)return;
  if(+v){
   let valid;
   try{valid=readPacks(d)}catch{}
   const keep={history:p.history,base:p.base,stock:p.stock,excluded:p.excluded,pausedOpens:p.pausedOpens,paused:p.paused};
   d.p={...(valid||packDefaults()),...keep,manual:true,direct:d.lastDirect??(valid?packTotals(valid).eligible:'')};
   d.stage=0;
  }else{d.lastDirect=p.direct;p.manual=false;p.direct=0}
 }else if(a==='pack-history'){
  if(p.history===+v)return;
  p.history=+v;if(+v===1&&!p.base)p.base='';
 }else if(a==='pack-infer'||a==='pack-inferred'){
  const total=packTotals(readPacks({...d,p:{...p,history:0}})).eligible;
  if(a==='pack-infer')return dialog('按本轮已开包数反推',`<p>累计有效 ${total} 包。只填上次随机开出碎片后，又开了多少个有效包。</p>${packNumber('since','本轮已开','','例如 80')}<div class="row bottom end">${btn('close','取消','','text')}${btn('pack-inferred','填入结果','','primary')}</div>`);
  const val=$('#pk_since').value.trim();
  check(/^\d+$/.test(val)&&integer(+val,0,total),'请输入 0 到 '+total+' 之间的整数。');
  p.base=total-(+val);shut();
 }else{
  const data=readPacks(d),r=packTotals(data);
  if(a==='pack-open'||a==='pack-extra'){
   const n=a==='pack-open'?+v:1;
   if(a==='pack-open'){check(data.stock>=n,'库存不足。');data.stock-=n}
   else if(!data.manual)data.other+=n;
   if(data.paused)data.pausedOpens+=n;
   else if(data.manual)data.direct+=n;
   d.p=validPacks(data);
   if(d.stage)d.p.level-=500*(d.stage-1);
   if(!data.manual)delete d.lastDirect;
  }else if(a==='pack-drop'||a==='pack-confirm'){
   check(!data.paused&&r.eligible>0&&r.round!==0,'请先核对有效包数和掉落资格。');
   if(a==='pack-drop')return dialog('记录一次碎片掉落',`<p>将以当前累计 <b>${r.eligible} 个有效包</b> 作为新起点，本轮进度回到 0。累计开包和库存保持不变。</p><p class="hint">仅适用于刚从有效包随机开出的碎片。确认后请点击「保存到档案」。</p><div class="row bottom end">${btn('close','取消','','text')}${btn('pack-confirm','开始新一轮','star','primary')}</div>`);
   p.history=1;p.base=r.eligible;shut();
  }else return;
 }
 d.dirty=true;packsPage();
}

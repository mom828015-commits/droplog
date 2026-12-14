// Work on the same OCR lines as match logging. Never persist images, player names or raw OCR.
const trackKinds={open:'普通包',special:'特殊活动包',shard:'碎片掉落',align:'核对库存',extra:'补记普通包'};
const trackStates={check:'待核对',auto:'已自动记录',ok:'已确认',no:'已忽略',undo:'已撤销'};
const trackReasons={
 late:'后续库存与先前结果相符，已合并为一条',
 paired:'连续读到相同库存，开包结果与扣减相符',receipt:'明确的特殊活动包结算',bonus:'普通包结算出现三份碎片奖励',
 first:'首次读到库存，从这里开始记录',different:'画面库存与已保存的库存不同',increase:'库存增加，可能是领取或购买',
 missing:'只有开包结果，未能核实前后库存',change:'库存减少，未能核实开包结果',conflict:'开包数量与库存变化不符',
 unclear:'掉落类型或本轮起点需要确认',busy:'有未保存的修改或更早的记录待核对',limit:'请核对本轮 500 包边界或暂停状态',
 image:'手动导入的截图',mixed:'同屏出现多种礼包，需确认类型',gap:'跨页面或间隔过长，需确认是否开包'
};
const trackNames=o=>Object.hasOwn(trackKinds,o.type)&&Object.hasOwn(trackStates,o.state)&&Object.hasOwn(trackReasons,o.why);
const tracked=()=>!!(watch.live&&watch.tracker);
const trackLog=()=>db.cfg.packLog||{follow:false,items:[]};
const trackPending=()=>trackLog().items.filter(x=>x.state==='check');
function validPackLog(v){
 check(v&&typeof v.follow==='boolean'&&Array.isArray(v.items)&&v.items.length<=120,'礼包流水格式不正确。');
 const ids=new Set(),items=v.items.map(o=>{
  check(o&&[o.type,o.state,o.why].every(x=>typeof x==='string')&&trackNames(o)&&integer(o.id,1,8640000000000000)&&!ids.has(o.id)&&integer(o.n,0,999999)&&[o.from,o.to].every(x=>x===null||integer(x,0,999999)),'请检查礼包记录。');
  ids.add(o.id);
  const {id,type,n,from,to,state,why}=o;
  return {id,type,n,from,to,state,why};
 });
 const out={follow:v.follow,items};
 if(v.undo&&items.some(e=>e.id===v.undo.id&&['ok','auto'].includes(e.state))){
  out.undo={id:v.undo.id,before:validPacks(v.undo.before),after:validPacks(v.undo.after)};
 }
 return out;
}
function newPackTracker(){
 return {status:'等待大厅或开包画面',stock:null,time:0,match:false,seen:null,last:'',reward:0,drop:false,receipt:0,handled:false};
}
const normalPack='(?:APEX(?:英雄)?(?:PACKS?|组合包|組合包|补给包|補給包|箱子|礼包|禮包)|普通(?:组合包|組合包|礼包|禮包))';
const stockPatterns=[
 new RegExp('^(?:剩余|剩餘|还剩|還剩|库存|庫存|拥有|擁有|OWNED|REMAINING|AVAILABLE)?[:：]?(\\d{1,5})(?:个|個|X|×)?'+normalPack+'(?:剩余|剩餘|REMAINING|AVAILABLE|OWNED|LEFT)?$'),
 new RegExp('^'+normalPack+'(?:(?:剩余|剩餘|还剩|還剩|库存|庫存|拥有|擁有|OWNED|REMAINING|AVAILABLE|LEFT|COUNT))?[:：X×]?(\\d{1,5})(?:个|個|REMAINING|LEFT)?$'),
 /^(?:剩余|剩餘|库存|庫存|REMAINING|OWNED)[:：]?(\d{1,5})(?:个|個|包|PACKS?)?$/
];
const plainPack=new RegExp('^'+normalPack+'$');
const plainReceipt=new RegExp('^(?:已(?:开启|打开|開啟|打開)|成功开出|OPENED|YOUOPENED)\\d{1,4}(?:个|個|X|×)?'+normalPack+'$');
const specialPack=/(?:收集|收藏|主题|主題|里程碑|复刻|復刻|活动|活動|聯動|联动|COLLECTION|RETRO|THEMATIC|MILESTONE|EVENT).{0,13}(?:组合包|組合包|礼包|禮包|PACKS?)/;
const trackText=v=>compactText(v).replace(/[•·_()[\]【】]/g,'').replace(/(?<=\d),(?=\d{3}\b)/g,'');
function inspectPackScreen(raw,asleep=false){
 const lines=raw.lines||[],words=lines.map(l=>trackText(l.text)),text=words.join('\n');
 if(/(?:剩余|剩餘|存活)\d*(?:支)?(?:小队|小隊|队伍)|(?:小队|小隊|队伍)(?:剩余|剩餘)|SQUADS?(?:LEFT|REMAINING)|(?:RING|ROUND)\d*(?:CLOSING|SHRINKING)|第?\d+回合.{0,5}缩圈|小队排名|小隊排名|比赛总结|SQUADPLACED|MATCHSUMMARY|ELIMINATED|KNOCKEDDOWN|正在跳伞|跳伞指挥官|观战中/.test(text))return {scene:'match'};
 if(!/PACK|组合包|組合包|礼包|禮包|补给包|補給包|箱子|传家宝碎片|傳家寶碎片|HEIRLOOMSHARD|剩余\d+包|剩餘\d+包/.test(text)){
  if(asleep&&/准备就绪|準備就緒|(?:^|\n)READY(?:\n|$)/.test(text)&&/每日挑战|每日挑戰|通行证|通行證|BATTLEPASS|DAILYCHALLENGES/.test(text))return {scene:'lobby'};
  return {scene:'other'};
 }
 const special=specialPack.test(text),plain=words.some(t=>plainPack.test(t)||plainReceipt.test(t)||stockPatterns[0].test(t)||stockPatterns[1].test(t));
 const lobby=/准备就绪|準備就緒|就绪|READY|PLAYAPEX|开始匹配|寻找比赛|匹配中|大逃杀|BATTLEPASS|通行证|每日挑战|每日挑戰/.test(text);
 const shop=/购买确认|確認購買|确认购买|购买组合包|BUY(?:NOW|PACKS?)|CONFIRMPURCHASE|PURCHASEPACK|商店报价|预览奖池|奖励预览|PREVIEWREWARDS|DROPRATES|掉落概率|解锁全部|PRICE:|售价|售價|限时优惠|限時優惠|(?:^|\n)(?:购买|購買|PURCHASE|BUY)(?:\d|$|\n)/.test(text);
 if(shop||/购买APEX|購買APEX|GETAPEXPACKS|(?:BUY|PURCHASE)(?:\d+)?APEXPACKS?|LOOTPOOL|奖池预览|掉落率/.test(text))return {scene:'store'};
 const found=new Set();
 const counts=[];
 let typed=false;
 for(let i=0;i<words.length;i++){
  const t=words[i];
  for(let j=0;j<stockPatterns.length;j++){
   const m=t.match(stockPatterns[j]);
   if(m&&(j<2||plain)){
    found.add(+m[1]);if(j<2)typed=true;
   }
  }
  // A label and a number split by OCR must be spatial neighbours.
  if(plainPack.test(t)){
   const a=lines[i],width=raw.width||1920,height=raw.height||1080;
   for(let k=Math.max(0,i-3);k<=Math.min(words.length-1,i+3);k++){
    const num=words[k].match(/^(?:X|×)?(\d{1,5})(?:个|個)?$/),b=lines[k];
    if(num&&Math.abs((a.x+a.right-b.x-b.right)/2)<width*.115&&Math.abs(b.y-a.y)<height*.065){found.add(+num[1]);typed=true}
   }
  }
  const done=t.match(/^(?:已(?:开启|打开|開啟|打開)|成功开出|OPENED|YOUOPENED|PACKSOPENED[:：]?)(\d{1,4})(?:个|個|X|×)?(?:APEX)?(?:普通|特殊|收集|主题|主題|里程碑|复刻|復刻|活动|活動|COLLECTION|THEMATIC|MILESTONE|EVENT)*(?:组合包|組合包|禮包|礼包|PACKS?)?$/);
  if(done&&+done[1]>0)counts.push(+done[1]);
 }
 const stock=found.size===1?[...found][0]:null;
 const shards=(text.match(/传家宝碎片|傳家寶碎片|HEIRLOOMSHARDS?/g)||[]).length;
 const tiers=(text.match(/神话|神話|传说|傳說|史诗|史詩|稀有|普通品质|MYTHIC|LEGENDARY|EPIC|RARE|COMMON/g)||[]).length;
 const receive=/开包结果|開包結果|获得以下物品|獲得以下物品|获得奖励|獲得獎勵|你获得了|YOU(?:RECEIVED|GOT)|ITEMSRECEIVED|PACKRESULTS|PACKOPENINGRESULTS|PACKSOPENED|開啟結果|开启结果/.test(text);
 const result=counts.length>0||receive||tiers>=2||/再开一包|再開一包|OPENANOTHER|装备物品|EQUIPITEM/.test(text);
 const drop=shards>0&&(result||shards>=3);
 const scene=drop?'shard':result?'result':typed||plain||special?'menu':'other';
 if(asleep&&!lobby&&!typed&&!receive&&!counts.length)return {scene:'other'};
 const openKind=special&&plain?'mixed':special?'special':plain?'open':'unknown';
 return {scene,kind:openKind,stock:special?null:stock,n:counts.length===1?counts[0]:null,
  triple:shards>=3&&(tiers>=2||receive),ambiguous:found.size>1||counts.length>1,typed};
}
// Events are based on transitions, not animation frames. An offer to open N is not a receipt.
function packTransition(t,f,now){
 const events=[];
 const emit=(type,n,why,auto=false,from=null,to=null)=>events.push({type,n,why,auto,from,to});
 const recent=t.stock!==null&&t.time>0&&now-t.time<90000;
 const old=t.stock,stock=f.stock,normal=f.kind==='open',delta=old!==null&&stock!==null?old-stock:null;
 if(f.scene==='shard'){
  if(!t.drop){
   const strong=f.triple&&normal&&!f.ambiguous&&recent&&delta===0;
   emit('shard',0,strong?'bonus':'unclear',strong,old,stock);
   t.drop=true;
  }
  t.reward=0;t.receipt=0;
 }else{
  if(f.scene==='menu'||(f.scene==='result'&&normal))t.drop=false;
  if(f.scene==='result'&&f.kind==='special'){
   if(!t.special)emit('special',f.n||1,f.n&&!f.ambiguous?'receipt':'missing',!!f.n&&!f.ambiguous);
   t.special=true;t.reward=0;t.receipt=0;
  }else if(f.scene==='result'&&(!normal||f.ambiguous)){
   if(!t.mixed)emit(normal?'open':'special',f.n||1,'mixed');
   t.mixed=true;t.reward=0;t.receipt=0;
  }else if(normal){
   t.special=false;t.mixed=false;
   if(f.scene==='result'&&(!t.handled||delta>0)){
    t.reward=now;
    if(f.n)t.receipt=f.n;
   }
   if(delta>0){
    const evidence=now-t.reward<16000&&!!t.reward;
    const agrees=!t.receipt||t.receipt===delta;
    const strong=recent&&evidence&&agrees&&!f.ambiguous&&(delta===1||delta===10||t.receipt===delta);
    emit('open',delta,!recent?'gap':!agrees?'conflict':strong?'paired':'change',strong,old,stock);
    t.reward=0;t.receipt=0;t.handled=true;
   }else if(f.scene==='result'&&!t.handled&&!recent){
    emit('open',f.n||1,'missing',false,old,stock);
    t.reward=0;t.receipt=0;t.handled=true;
   }else if(stock!==null&&(old===null||delta<0)){
    emit('align',stock,old===null?'first':'increase',old===null,old,stock);
    t.reward=0;t.receipt=0;
   }
   if(f.scene==='menu'){
    if(t.reward&&t.receipt)emit('open',t.receipt,'missing',false,old,stock);
    t.reward=0;t.receipt=0;t.handled=false;
   }
  }else if(f.scene==='menu'){t.special=false;t.mixed=false}
 }
 if(stock!==null&&normal&&!f.ambiguous){t.stock=stock;t.time=now}
 return events;
}
function packReading(t,raw,now){
 const f=inspectPackScreen(raw,t.match);
 if(['match','store','other','lobby'].includes(f.scene)){
  t.seen=null;
  if(f.scene==='lobby')t.match=false;
  if(f.scene==='match'||f.scene==='store'){
   if(f.scene==='match')t.match=true;
   t.reward=0;t.receipt=0;t.time=0;t.last='';t.handled=false;
  }
  t.status=t.match?'对局中 · 已暂停开包计数':f.scene==='store'?'商店预览 · 已跳过':'等待明确的礼包文字';
  return {};
 }
 t.match=false;
 const sig=JSON.stringify(f);
 if(t.last===sig){
  t.seen=null;
  if(t.reward&&t.receipt&&!t.handled&&now-t.reward>4500){
   const n=t.receipt;t.receipt=0;t.reward=0;t.handled=true;
   return {events:[{type:'open',n,why:'missing',auto:false,from:t.stock,to:null}]};
  }
  t.status='画面已核对 · 等待变化';
  if(f.stock!==null&&f.stock===t.stock)t.time=now;
  return {};
 }
 if(!t.seen||t.seen.sig!==sig||now-t.seen.at>6500){
  t.seen={sig,at:now};t.status='已发现礼包 · 正在复核下一帧';return {confirm:true};
 }
 t.seen=null;t.last=sig;
 const events=packTransition(t,f,now);
 t.status=events.length?'已核对开包画面':f.kind==='special'?'活动包页面 · 单独统计':'库存已核对';
 return {events};
}
function applyPackEvent(data,event){
 const p={...data},n=event.n;
 if(event.type==='shard'){
  check(!p.paused,'当前暂停计数，无法重置。');
  p.base=packTotals(p).eligible;p.history=1;
 }else if(event.type==='align'){
  if(!p.manual)p.other+=n-p.stock;
  check(p.other>=0,'请先在「礼包来源」中校准领取数和库存，保存后忽略这条提示。');
  p.stock=n;
 }else{
  check(n>0,'请填写正整数。');
  if(event.type==='special')p.excluded+=n;
  else{
   if(event.type==='open'){check(p.stock>=n,'库存不足。可以改为补记普通包，或先校准库存。');p.stock-=n}
   else if(!p.manual)p.other+=n;
   if(p.paused)p.pausedOpens+=n;
   else if(p.manual)p.direct+=n;
  }
 }
 return validPacks(p);
}
const unknownPacks=()=>({...packDefaults(),manual:true,history:2});
function changedPackLog(log,item,before,after){
 const items=[item,...log.items.filter(x=>x.id!==item.id)].sort((a,b)=>b.id-a.id);
 if(items.length>120){
  const i=items.findLastIndex(x=>x.state!=='check'&&x.id!==item.id);
  check(i>=0,'请先处理待核对的礼包记录。');items.splice(i,1);
 }
 const out={...log,items};
 if(after)out.undo={id:item.id,before,after};
 return out;
}
async function logPackEvent(w,event,at){
 const log=trackLog(),before=db.cfg.packs||unknownPacks();
 if(event.type==='align'&&event.n===before.stock&&db.cfg.packs)return;
 const duplicate=log.items.find(x=>x.type===event.type&&x.n===event.n&&x.from===event.from&&x.to===event.to&&Math.abs(at-x.id)<30000);
 if(duplicate)return;
 // A receipt can outlive the result screen. Associate the later inventory delta with
 // that one outstanding receipt rather than creating two actionable debits.
 const prior=log.items[0];
 if(event.type==='open'&&event.to!==null&&prior?.state==='check'&&prior.why==='missing'&&prior.type==='open'&&
   prior.from===event.from&&prior.n===event.n&&Math.abs(at-prior.id)<30000){
  const merged={...prior,to:event.to,why:'late'};
  await save({cfg:{...db.cfg,packLog:changedPackLog(log,merged)}},'',true);return;
 }
 let {auto,why}=event,after=null;
 if(event.type==='align'&&db.cfg.packs){auto=false;why=event.from===null?'different':why}
 if(event.type==='shard'&&packTotals(before).round===0&&before.history===1)return;
 if((event.type==='open'||event.type==='shard')&&auto&&before.stock!==event.from){auto=false;why='different'}
 if(auto&&(packDrafts.get(db)?.dirty||log.items.some(i=>i.state==='check')||modal.open)){auto=false;why='busy'}
 if(auto){
  try{
   after=applyPackEvent(before,event);
   const c=packTotals(after);
   if((event.type==='open'&&c.round>=500)||(event.type==='shard'&&before.paused)){after=null;why='limit'}
  }catch{after=null;why='limit'}
 }
 const item={id:Math.max(at,(log.items[0]?.id||0)+1),state:after?'auto':'check',type:event.type,n:event.n,from:event.from,to:event.to,why};
 const cfg={...db.cfg,packLog:changedPackLog(log,item,before,after)};
 if(after)cfg.packs=after;
 await save({cfg},'',true);
 w.tracker.status=after?'已自动记录 · '+trackKinds[item.type]:'发现一条待核对记录';
}
async function observePacks(w,raw,now){
 const t=w.tracker;
 if(!t||busy)return;
 const prev=t.match,read=packReading(t,raw,now);
 if(w.packOnly&&prev!==t.match)await api('packSleep',{slot:users.active,run:w.run,sleep:t.match});
 if(read.confirm)await api('confirmNext',{run:w.run,slot:users.active});
 if(read.events)for(const event of read.events){
  if(w!==watch||!w.live||t!==w.tracker)return;
  await logPackEvent(w,event,now);
 }
}


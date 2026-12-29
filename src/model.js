'use strict';
const roles=['突击','游击','侦察','支援','控制'];
const colors=['#ff896a','#77b6ff','#d59dff','#57dec7','#f8c879'];
const legends=[
 ['班加罗尔','Bangalore',0,'烟幕掩护队伍横穿开阔地，先标出集合位置。'],
 ['暴雷','Fuse',0,'利用范围技能限制通道，给队伍留出转移时间。'],
 ['亡灵','Revenant',0,'用攀爬寻找侧面路线，保持与队伍的支援距离。'],
 ['疯玛吉','Mad Maggie',0,'借助加速垫带队穿过空地，提前标出路线。'],
 ['弹道','Ballistic',0,'把全队增益留给队友都能参与的时机。'],
 ['艾克赛尔','Axle',1,'提前选好滑行路线，提醒队友一起通过加速门。'],
 ['动力小子','Octane',1,'把跳板放在全队都能抵达的位置，先约定落点。'],
 ['探路者','Pathfinder',1,'用滑索帮全队上高点，留意终点是否有遮挡。'],
 ['恶灵','Wraith',1,'用双向传送门接回落后的队友，入口尽量靠近掩体。'],
 ['艾许','Ash',1,'开单向传送前确认落点，让队友知道何时跟进。'],
 ['地平线','Horizon',1,'升降装置可以带队上楼，提前说好下落方向。'],
 ['变幻','Alter',1,'设置回撤点后向全队报位，穿墙前先标方向。'],
 ['寻血猎犬','Bloodhound',2,'扫到信息后报人数和方向，方便队伍决定是否绕行。'],
 ['密客','Crypto',2,'把无人机视野放在转移方向，及时回到队伍身边。'],
 ['瓦尔基里','Valkyrie',2,'全队起飞前规划主落点和备选落点。'],
 ['希尔','Seer',2,'结合心跳信息和队友标记，确认附近还有几支队伍。'],
 ['万蒂奇','Vantage',2,'先观察远处小队的情况，移动前安排好回撤路线。'],
 ['琉雀','Sparrow',2,'利用二段跳改变观察高度，持续向队友更新位置。'],
 ['直布罗陀','Gibraltar',3,'在队友需要恢复或复活时留出防护罩。'],
 ['命脉','Lifeline',3,'先让倒地队友移到遮挡后，再用无人机救援。'],
 ['幻象','Mirage',3,'用诱饵试探视野，给队友创造安全转移的机会。'],
 ['罗芭','Loba',3,'提前沟通缺少的物资，统一搜集完再转移。'],
 ['纽卡斯尔','Newcastle',3,'先确定安全方向，再利用移动防护和救援转移队友。'],
 ['导线管','Conduit',3,'留意队友护盾缺口，临时护盾结束前提醒队友。'],
 ['侵蚀','Caustic',4,'用气罐管理入口，给队友保留进出路线。'],
 ['沃特森','Wattson',4,'优先布置侧门和楼梯口，再把拦截塔放在遮挡后。'],
 ['兰伯特','Rampart',4,'先确保侧面安全，再用掩体补齐空缺方向。'],
 ['卡特莉丝','Catalyst',4,'用黑幕隔开不同方向的视野，提前说清集合点。']
];
const names=legends.map(l=>l[0]);
const maps=['风暴点','电力区域','残月','世界尽头','奥林匹斯','诸王峡谷'];
const english=['STORM POINT','E-DISTRICT','BROKEN MOON',"WORLD’S EDGE",'OLYMPUS','KINGS CANYON'];
const tags=['落地过早出局','转移太晚','队伍脱节','被劝架','资源不足','优势没守住','配合到位','决赛圈处理好'];
const modes=['排位','匹配','外卡','混合模式','人机'];
// Name, playlist, parent map (or arena resource), public schedule label.
const mixItems=[
 ['纪念碑','武器竞赛',3,'Monument - Gun Run'],
 ['雷霆擂台','团队死斗',6,'Thunderdome - TDM'],
 ['生产厂','控制',2,'Production Yard - Control'],
 ['骷髅镇','武器竞赛',7,'Skulltown - Gun Run'],
 ['碎片城','团队死斗',3,'Fragment - TDM'],
 ['气压计','控制',0,'Barometer - Control'],
 ['沃特森电塔','武器竞赛',0,"Wattson's Pylon - Gun Run"],
 ['骷髅镇','团队死斗',7,'Skulltown - TDM'],
 ['雷霆擂台','控制',6,'Thunderdome - Control']
];
const mixMaps=mixItems.map(x=>x[0]+' · '+x[1]);
const modeMaps=m=>m===3?mixMaps:maps;
const recordMaps=[...maps,...mixMaps];
const earlyTables=[
 {order:maps.slice(0,3),mins:270,start:Date.parse('2026-12-12T01:30Z')},
 {order:maps.slice(0,3),mins:90,start:Date.parse('2026-12-12T01:30Z')},
 {order:[maps[4],maps[1],maps[2]],mins:90,start:Date.parse('2026-12-12T15:00Z')},
 {order:mixMaps,mins:15,start:Date.parse('2026-12-12T17:45Z')},
 {order:maps.slice(0,3),mins:270,start:Date.parse('2026-12-12T13:30Z')}
];
// 12 月 29 日的公开轮换表。远端缓存和个人排期优先，过期后停止推算。
const presets=[
 {order:[maps[1],maps[3],maps[0]],mins:270,start:Date.parse('2026-12-29T10:30Z')},
 {order:[maps[3],maps[0],maps[1]],mins:90,start:Date.parse('2026-12-29T13:30Z')},
 {order:[maps[1],maps[2],maps[4]],mins:90,start:Date.parse('2026-12-29T13:30Z')},
 {order:[...mixMaps.slice(6),...mixMaps.slice(0,6)],mins:15,start:Date.parse('2026-12-29T14:00Z')},
 {order:maps.slice(0,3),mins:270,start:Date.parse('2026-12-29T10:30Z')}
];
const expires=Date.parse('2027-01-05T18:00Z');
const pad=n=>String(n).padStart(2,'0');
function day(t=Date.now()){const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function hour(t=Date.now()){const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())}
const datetime=t=>day(t)+'T'+hour(t);
const fmt=t=>day(t).slice(5).replace('-','/')+' '+hour(t);
const signed=n=>n>0?'+'+n:String(n);
const nfmt=n=>n==null?'—':n.toLocaleString('zh-CN',{maximumFractionDigits:1});
function remaining(ms){const s=Math.max(0,Math.ceil(ms/1000));return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')}
function slot(cfg,mode,t=Date.now(),offset=0){
 const season=currentSeason(cfg),custom=customSchedule(cfg,mode,season);
 const remote=calendar.slots[mode];
 if(!custom&&remote?.season===season.id&&(!season.end||t<season.end||remote.stamp>=season.end)){
  const i=remote.rows.findIndex(r=>r.start<=t&&t<r.end);
  if(i>=0){
   const row=remote.rows[i+offset];
   return row&&(!season.end||row.start<season.end||remote.stamp>=season.end)?{...row,via:remote.via,online:true,custom:false,stale:false}:{stale:true,map:'',start:0,end:0};
  }
 }
 const spec=custom||(t<presets[mode].start?earlyTables:presets)[mode],len=spec.mins*60000,k=Math.floor((t-spec.start)/len)+offset,n=spec.order.length;
 const start=spec.start+k*len;
 const limit=custom?season.end:Math.min(expires,season.end||Infinity);
 const stale=!!(limit&&(t>=limit||start>=limit))||!custom&&(season.id!==31||t<Date.parse(mode>=2?'2026-12-01T18:00Z':'2026-11-25T18:00Z'));
 return {map:stale?'':spec.order[(k%n+n)%n],start,end:Math.min(start+len,limit||Infinity),custom:!!custom,stale};
}
function sum(rows,field){return rows.reduce((v,r)=>v+(r[field]??0),0)}
function avg(rows,field){let a=rows.filter(r=>r[field]!=null);return a.length?sum(a,field)/a.length:null}
function summary(rows){
 const ranked=rows.filter(r=>r.mode===modes[0]&&r.rp!=null);
 const placed=rows.filter(r=>r.place!=null);
 const top=placed.filter(r=>r.place<=5).length;
 const win=placed.filter(r=>r.place===1).length;
 return {n:rows.length,rp:ranked.length?sum(ranked,'rp'):null,ranked:ranked.length,avg:avg(ranked,'rp'),damage:avg(rows,'damage'),kills:avg(rows,'kills'),placed:placed.length,top,win,rate:placed.length?Math.round(100*top/placed.length):null};
}
function group(rows,key){
 const entries=new Map();
 for(const r of rows){const val=r[key];if(!val)continue;if(!entries.has(val))entries.set(val,[]);entries.get(val).push(r)}
 return [...entries.entries()].map(([label,a])=>({label,...summary(a)})).sort((a,b)=>b.n-a.n||(b.avg??-1e6)-(a.avg??-1e6));
}
function progress(rows,plan){
 if(!plan)return null;
 const today=day(),until=Date.now();
 const counted=rows.filter(r=>r.mode===modes[0]&&!r.review&&r.rp!=null&&r.at<=until&&day(r.at)>=plan.from&&day(r.at)<=today);
 const now=plan.base+sum(counted,'rp'),left=Math.max(0,plan.goal-now);
 const daily=Math.round((Date.parse(plan.to)-Date.parse(day()))/86400000)+1;
 const mean=avg(counted.slice(0,20),'rp');
 return {now,left,daily,pace:daily>0?Math.ceil(left/daily):null,n:counted.length,mean,games:mean>0?Math.ceil(left/mean):null,pct:Math.min(100,Math.max(0,Math.round(100*(now-plan.base)/(plan.goal-plan.base))))};
}
function check(ok,msg='备份格式不正确'){if(!ok)throw new Error(msg)}
const integer=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const realDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&day(new Date(s+'T12:00'))===s;
function validRow(r){
 check(r&&typeof r.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(r.id));
 check(integer(r.at,1548979200000,4102444800000)&&r.at<=Date.now()+60000,'请选择有效的对局时间，不能晚于现在。');
 r.origin=r.origin==='auto'?'auto':'manual';r.review=r.review===true;
 r.deaths=r.deaths??null;
 check(r.deaths===null||integer(r.deaths,0,99),'死亡次数需为 0 到 99 的整数。');
 check(modes.includes(r.mode)&&(names.includes(r.legend)||r.origin==='auto'&&r.legend==='待确认')&&(modeMaps(modes.indexOf(r.mode)).includes(r.map)||r.origin==='auto'&&r.map==='待确认'),'请确认模式、传奇和地图。');
 for(const [k,a,b] of [['place',1,30],['kills',0,999],['assists',0,999],['damage',0,99999],['rp',-9999,9999]])check(r[k]===null||integer(r[k],a,b),'请检查数字范围，名次须从 1 开始。');
 check(r.mode===modes[0]||r.rp===null,'仅排位模式计入 RP。');
 check([r.place,r.kills,r.assists,r.damage,r.rp].some(v=>v!==null),'名次、击杀、助攻、伤害、RP 至少填一项。');
 check((r.tag===''||tags.includes(r.tag))&&typeof r.note==='string'&&r.note.length<=300&&!r.note.includes('\0'));
 return r;
}
function validCfg(c){
 check(c&&typeof c==='object'&&!Array.isArray(c));
 const out={};
 betaConfig(c,out);paperConfig(c,out);ringConfig(c,out);fusionConfig(c,out);rankDraftConfig(c,out);
 if(c.season!=null)out.season=validSeason(c.season);
 if(c.s31!=null){
  const {split,end}=c.s31;
  check([split,end].every(t=>integer(t,Date.parse('2026-11-03T18:00Z'),Date.parse('2028-01-01T00:00Z'))&&t%60000===0),'请检查 S31 的日期和时间。');
  check(split<end,'第一赛段结束时间必须早于赛季结束时间。');
  out.s31={split,end};
 }
 if(c.evoMarks!=null)out.evoMarks=validEvoMarks(c.evoMarks);
 if(c.packLog!=null)out.packLog=validPackLog(c.packLog);
 if(c.packs!=null)out.packs=validPacks(c.packs);
 if(c.clipPrefs!=null)out.clipPrefs=clipOptions(c.clipPrefs);
 if(c.capture){
  const {nickname,position,mode,legend}=c.capture;
  check(typeof nickname==='string'&&nickname.length<=48&&['auto','left','middle','right'].includes(position)&&modes.includes(mode)&&(legend===''||names.includes(legend)),'请检查自动识别设置。');
  out.capture={nickname,position,mode,legend,economy:c.capture.economy===true,verify:c.capture.verify===true};
 }
 if(c.ranks!=null){
  check(Array.isArray(c.ranks)&&c.ranks.length<=120,'段位记录格式不正确。');
  out.ranks=c.ranks.map(({at,rp,tier,source})=>{
   check(integer(at,1548979200000,4102444800000)&&integer(rp,0,10000000)&&typeof tier==='string'&&tier.length<=32,'段位记录格式不正确。');
   return {at,rp,tier,source:['als','abt','screen'].includes(source)?source:'manual'};
  });
 }
 if(c.plan!=null){
  const {base,goal,from,to}=c.plan;
  check(integer(base,0,999999)&&integer(goal,1,1000000)&&goal>base&&realDay(from)&&realDay(to)&&from<=to&&from<=day(),'检查起始日期和截止日期，目标分须高于起点。');
  out.plan={base,goal,from,to};
 }
 if(c.rotation){
  out.rotation={};
  for(const m of [0,1,2,3,4]){
   if(!c.rotation[m])continue;
   const {order,mins,start,season=31}=c.rotation[m];
   check(Array.isArray(order)&&order.length>=1&&order.length<=modeMaps(m).length&&integer(season,31,999)&&new Set(order).size===order.length&&order.every(v=>modeMaps(m).includes(v))&&integer(mins,1,1440)&&integer(start,1548979200000,4102444800000),'请检查轮换时间、地图和间隔，地图不能重复。');
   out.rotation[m]={order,mins,start,season};
  }
 }
 if(c.fav!=null){check(Array.isArray(c.fav)&&c.fav.length<=28&&c.fav.every(n=>names.includes(n)));out.fav=[...new Set(c.fav)]}
 return out;
}
function unpack(text,rows){
 const obj=JSON.parse(text.replace(/^\uFEFF/,''));
 check(obj.type==='droplog-apex-v1'&&Array.isArray(obj.rows)&&obj.rows.length<=30000,'请选择跃点导出的 JSON 备份（最多 3 万局）。');
 const ids=new Set(rows.map(r=>r.id)),add=[];
 for(const r of obj.rows){
  validRow(r);if(ids.has(r.id))continue;
  ids.add(r.id);const {id,at,mode,legend,map,place,kills,assists,damage,rp,tag,note}=r;
  add.push({id,at,mode,legend,map,place,kills,assists,damage,rp,tag,note,deaths:r.deaths,origin:r.origin,review:r.review});
 }
 return {add,cfg:validCfg(obj.cfg),skipped:obj.rows.length-add.length};
}
function csv(rows){
 const cell=v=>typeof v==='string'?'"'+(/^[\s\u0000-\u001f]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(v)?"'":"")+v.replaceAll('"','""')+'"':v??'';
 return ['时间,模式,地图,传奇,名次,击杀,助攻,死亡,伤害,净RP,标签,笔记,来源,待复核',...rows.map(r=>[datetime(r.at).replace('T',' '),r.mode,r.map,r.legend,r.place,r.kills,r.assists,r.deaths,r.damage,r.rp,r.tag,r.note,r.origin==='auto'?'自动':'手动',r.review?'是':'否'].map(cell).join(','))].join('\r\n');
}
// Join a separated value only when the geometry and the value grammar agree.
// No replacement of look-alike digits or inference from another player's row.
function ocrNearby(label,values,pattern){
 const h=+label.h,center=(label.x+label.right)/2;
 if(!h||!(h>0)||label.right<label.x)return '';
 let score=Infinity,choice='',tie=false;
 for(const q of values){
  if(q===label||!pattern.test(q.s))continue;
  const dx=(q.x-label.right)/h,dy=(q.y-label.y)/h;
  let d=Infinity;
  if(Math.abs(dy)<=.6&&dx>=-.2&&dx<=5.5)d=dx*.18+Math.abs(dy);
  else if(dy>=.55&&dy<=3.45&&q.right>=label.x-h&&q.x<=label.right+h){
   const off=Math.min(Math.abs(q.x-label.x),Math.abs((q.x+q.right)/2-center))/h;
   if(off<=2.5)d=dy+off*.62;
  }
  if(!Number.isFinite(d))continue;
  if(d<score-.26){choice=q.s;score=d;tie=false}
  else if(d<score+.26&&q.s!==choice)tie=true;
 }
 return tie?'':choice;
}
const ocrClean=s=>String(s||'').normalize('NFKC').replace(/[\s,:，：]/g,'').replace(/[–—−]/g,'-').replace(/[|\\]/g,'/').toUpperCase()
 .replace(/^[一·•_~《》〈〉\u201c\u201d"]{1,2}(?=死亡|DEATHS|造成伤害|造成傷害|DAMAGE)/,'').replace(/([总總])(?:讠十|言十)/g,'$1计').replace(/[总總][计計]/g,'总计').replace(/^[《〈<>~·•]+(?=总计RP)/,'').replace(/[淨凈]/g,'净').replace(/^[氵冫][争爭]RP/,'净RP').replace(/積分/g,'积分').replace(/總共/g,'总计').replace(/ASS[1L/|]STS/g,'ASSISTS').replace(/K[1L/|]LLS/g,'KILLS');
const resultTriple=/(?:^|击倒|擊倒|KNOCKS|KNOCKDOWNS|ASSISTS|助攻)(\d{1,2})\/(\d{1,2})\/\d{1,2}(?![\/\d])/;
const statChallenge=/(?:上赛季|上賽季|每过挑战|每過挑戰|累计|累計|(?:每日|每周|本周|本週|今日|本日|每週)(?:任务|任務|挑战|挑戰)|完成挑战|DAILYCHALLENGES|WEEKLYCHALLENGES|BATTLEPASS|LIFETIME(?:STATS|KILLS)|生涯数据|生涯數據|生涯統計|生涯统计|总击杀|總擊殺|总伤害|總傷害|TOTALKILLS|TOTALDAMAGE|好友列表|好友清單|FRIENDSLIST)/;
// A ranked breakdown contains individual awards, costs and progress bars.
// Read only the signed total attached to the score caption. Never reconstruct
// the result from components, which vary with mode and season.
const cardCaption=/^(?:RANKEDP[O0][I1L]NTSEA(?:RN|M)ED|RPEARNED|RANKEDPOINTSCHANGE|MATCHRPEARNED|(?:已?获得|已?獲得|得到|赢得|贏得|本局获得|本场获得|本場獲得)(?:的)?(?:排位|排名)(?:积分|積分|点数|點數|分數|分数|RP)|(?:排位|排名)(?:积分|積分|点数|點數|分數|分数)(?:变化|變化|变动|變動|调整|調整)|得分调整|得分調整|SCOREADJUSTMENT)$/;
const rpComponent=/^(?:入场费|入場費|参赛费|參賽費|入场消耗|入場消耗|ENTRY|C[O0][S5]T[O0]FENTRY|KILLRP|PLACEMENTRP|COMBATRP|MATCHPLACEMENTRP|击杀积分|擊殺积分|战斗积分|戰鬥积分|排名积分(?!变化|變化|变动|變動|调整|調整)|排位奖励|奖励RP|击杀奖励|积分加成|淘汰积分|ASSISTRP|BONUSRP|战斗RP|戰鬥RP|排名RP|加成RP)/;
function readRankCard(lines){
 const scores=new Set(),t=lines.map(l=>l.s).join('\n');
 const context=/(?:得分[报報]告|SCOREREPORT|(?:比赛|比賽)(?:总结|總結|摘要|结算|結算)|MATCHSUMMARY|RANKED|排位|RP(?:$|\n))/.test(t);
 // A Chinese rank summary can show the XP navigation tab above the
 // earned RP card. An XP caption in the card itself still vetoes it.
 const xp=lines.filter(l=>/^(?:经验值|經驗值)$/.test(l.s));
 const restored=lines.some(l=>l.restored&&Number.isInteger(l.card)&&Math.abs(l.card)<=2500);
 const xpTab=xp.length===1&&xp[0].h>0&&(restored||lines.some(l=>l.h>0&&cardCaption.test(l.s)&&
   /排位|排名|RANKED/.test(l.s)&&l.y-xp[0].y-xp[0].h>=2*l.h&&Math.abs(l.x-xp[0].x)<12*l.h)&&
   /(?:战斗RP|戰鬥RP|奖励RP|獎勵RP|定级RP|定級RP|比赛定级|比賽定級|基础战斗值|基礎戰鬥值|参赛花费|參賽花費)/.test(t));
 const blocked=xp.length>0&&!xpTab||/(?:^|\n)(?:XPEARNED|BONUSXP|LPEARNED|RANKPROGRESS|通行证等级|MATCHMAKING|READY|大厅|大廳|正在匹配|准备就绪|商店|STORE|FIRINGRANGE|靶场)(?:$|\n)/.test(t);
 let active=false;
 for(const l of lines){
  if(!blocked&&(context||restored)&&Number.isInteger(l.card)&&Math.abs(l.card)<=2500){
   active=true;scores.add(l.card);
  }
  const match=l.s.match(/^([+\-]\d{1,4}|0)(?:RP)?(.+)$/)||l.s.match(/([+\-]\d{1,4}|0)(?:RP)?$/);
  const caption=match?.[2]||l.s.slice(0,match?-match[0].length:undefined);
  if(!cardCaption.test(caption))continue;
  const old=/^(?:得分|SCORE)/.test(caption);
  if(old&&!context)continue;
  active=true;
  if(blocked)continue;
  if(match){if(Math.abs(+match[1])<=2500)scores.add(+match[1]);continue}
  if(!(l.h>0))continue;
  for(const n of lines){
   if(!/^(?:[+\-]\d{1,4}|0)(?:RP)?$/.test(n.s)||!(n.h>0))continue;
   const val=Number(n.s.replace(/RP$/,''));
   if(Math.abs(val)>2500||n.h<l.h*.72||n.h>l.h*4.8)continue;
   const gap=(n.x-l.right)/l.h;
   const aligned=Math.min(Math.abs(l.x-n.x),Math.abs(l.right-n.right),Math.abs(l.x+l.right-n.x-n.right)/2)<=l.h*2.5;
   const above=l.y-n.y-n.h,below=n.y-l.y-l.h;
   const close=old?below>=-.32*l.h&&below<2.55*l.h:above>=-.35*l.h&&above<2.85*l.h;
   const side=Math.abs(n.y+n.h/2-l.y-l.h/2)<=.53*l.h&&gap>=-.18&&gap<=4.8;
   // A small 0 in the rank emblem to the left is not the signed total.
   if(!old&&n.s==='0'&&n.x<l.x-l.h*.55)continue;
   if((close&&aligned||side)&&(!old||n.s.endsWith('RP')||/得分[报報]告|SCOREREPORT/.test(t)))scores.add(val);
  }
 }
 return {active,scores,blocked};
}
const netLabel=/^(?:净(?:排位分|积分|RP)|总计RP|本局(?:RP|得分|排位分)|TOTALRP|NETRP|RPCHANGE|TOTALRPEARNED|RPNETCHANGE|MATCHRP|TOTALRPCHANGE|NETRPEARNED|MATCHRPTOTAL|RPNETGAIN|本局净RP|RP[变變][化動]|本局排位积分|本局积分[变變]化)$/;
function parseLines(lines){
 const list=lines.map(t=>{
  const value=String(t.text||'').normalize('NFKC').replace(/\s+/g,'');
  // A truncated thousands group (for example "1,2?" in a 1,2xx damage
  // number) must not quietly turn into the much smaller 12.
  const malformed=/\d,(?!\d{3}(?:\D|$))|\d[.·•。~?…]\d/.test(value);
  let s=ocrClean(value).replace(/^[。·•]{1,2}(?=(?:净RP|总计RP|本局RP|TOTALRP|RPCHANGE|NETRP))/,'');
  if(t.netGlyph&&/^[浮澤]RP$/.test(s))s='净RP';
  if(t.dash)s=s.replace(/^(.*)[一·•.、](?=\d{1,4}(?:RP)?$)/,(word,label)=>
   !label||netLabel.test(label)||cardCaption.test(label)?label+'-':word);
  return {...t,s:malformed||t.clipped?s.replace(/\d/g,'?'):s};
 }).filter(t=>t.s);
 const recovered=adjacentTotal(list)||regroupTotals(list),disputed=list.some(l=>l.disputed);
 const numbers=list.filter(t=>/^[#\d+\-]/.test(t.s));
 const netNumbers=numbers.filter(t=>!/^0(?:RP)?$/.test(t.s)||!list.some(n=>/^[+-]$/.test(n.s)&&t.h>0&&Math.abs(n.y-t.y)<=t.h&&t.x-n.right>=-.2*t.h&&t.x-n.right<1.3*t.h));
 const card=readRankCard(list),explicit=new Set(card.scores);
 let breakdown=card.active||card.blocked,netMissing=false,directNet=false;
 const data={},ambiguous=new Set(),set=(k,v,min,max)=>{
  if(v==null||!integer(+v,min,max))return;
  if(data[k]!=null&&data[k]!==+v)ambiguous.add(k);
  data[k]=+v;
 };
 // A standalone date can look like a K/A/KD row. Require a second piece
 // of scoreboard evidence before treating a bare triple as two stats.
 const scoreboard=list.some(l=>/(?:击杀|擊殺|KILLS|助攻|ASSISTS|击倒|擊倒|KNOCKS|伤害|傷害|DAMAGE|小队排名|小隊排名|SQUADPLAC|MATCHSUMMARY|比赛总结)/.test(l.s));
 const triples=scoreboard?list.filter(l=>resultTriple.test(l.s)):[];
 const multi=triples.length>1||list.filter(l=>/(?:伤害|傷害|DAMAGE)/.test(l.s)).length>1;
 for(const l of list){
  if(statChallenge.test(l.s))continue;
  const s=l.s.replace(/(击杀|擊殺|助攻|击倒|擊倒|伤害|傷害|死亡)[数數]/g,'$1');
  const label=s.replace(/(?:([+-]\d{1,4}|0)(?:RP)?)$/,'');
  if(netLabel.test(label)||/^总计(?:[+\-]\d{1,4}|0)RP$/.test(s)){
   const direct=s.match(/([+\-]\d{1,4}|0)(?:RP)?$/)?.[1];
   const signedVal=direct||ocrNearby(l,netNumbers,/^(?:[+\-]\d{1,4}|0)(?:RP)?$/).replace(/RP$/,'');
   if(direct&&!l.dash)directNet=true;
   const native=Number.isInteger(l.below)&&Math.abs(l.below)<=2500&&netLabel.test(s)&&!l.clipped;
   if(native)explicit.add(l.below);
   if(signedVal)explicit.add(+signedVal);else if(!native)netMissing=true;
  }
  else if(/^(?:净(?:排位分|积分|RP)|总计RP|本局(?:RP|得分|排位分)|TOTALRP|NETRP|RPCHANGE|MATCHRP)[一·•.\d]/.test(s))netMissing=true;
  if(rpComponent.test(s))breakdown=true;
  if(card.active)continue;
  const hasLabel=/(?:死亡|DEATHS|排名|名次|PLACED|PLACEMENT|#|击杀|擊殺|KILLS|助攻|ASSISTS|击倒|擊倒|KNOCKS|KNOCKDOWNS|伤害|傷害|DAMAGE|DAMAGEDEALT|消灭|淘汰)$/.test(s);
  const pattern=/击倒|擊倒|KNOCKS|KNOCKDOWNS/.test(s)?/^\d{1,2}\/\d{1,2}\/\d{1,2}$/:/伤害|傷害|DAMAGE/.test(s)?/^\d{1,5}$/:/排名|PLACED|PLACEMENT|名次|#$/.test(s)?/^#?\d{1,2}$/:/^\d{1,2}$/;
  const s2=hasLabel?s+ocrNearby(l,numbers,pattern):s;
  const died=s2.match(/^(?:死亡(?:次数|次數)?|DEATHS)(\d{1,2})(?!\d)/);
  if(died)set('deaths',died[1],0,99);
  const triple=scoreboard&&s2.match(resultTriple);
  if(triple){set('kills',triple[1],0,99);set('assists',triple[2],0,99)}
  const rank=s2.match(/(?:排名|名次第?|PLACED|PLACEMENT|^小[队隊]排|^#|^第)#?(\d{1,2})(?!\d|赛季|賽季|章|天|周)/)||s2.match(/^小.{1,3}名#(\d{1,2})$/);
  if(rank)set('place',rank[1],1,30);
  for(const [key,re] of [['kills',/(?:击杀|擊殺|KILLS|消灭|淘汰)(\d{1,2})(?![\d.?/%]|[A-Z](?!SSISTS))/],['assists',/(?:助攻|ASSISTS)(\d{1,2})(?![\d.?/%]|[A-Z](?!AMAGE|EATHS|NOCK))/],['damage',/(?:伤害|傷害|DAMAGE(?:DEALT)?)(\d{1,5})(?=$|死亡|击杀|擊殺|助攻|DEATHS|KILLS|ASSISTS|NETRP|TOTALRP)/]]){
   const match=s2.match(re);if(match)set(key,match[1],0,key==='damage'?99999:99);
  }
  // Require a complete field. A corrupted digit inside "+1厶1" must
  // never turn into an apparently valid "+1" from the fallback parser.
  const rp=s.match(/(?:([+-]\d{1,4})RP|(?:RP|排位分|积分|積分)([+-]\d{1,4}))(?=$|死亡|击杀|擊殺|助攻|DEATHS|KILLS|ASSISTS|DAMAGE|造成伤害|造成傷害)/);
  if(rp)set('rp',rp[1]||rp[2],-9999,9999);
 }
 if(card.active&&!explicit.size)netMissing=true;
 if(multi)for(const k of ['kills','assists','damage','deaths'])ambiguous.add(k);
 if(explicit.size===1&&!netMissing&&!card.blocked){data.rp=[...explicit][0];ambiguous.delete('rp')}
 else if(breakdown||netMissing||explicit.size>1)ambiguous.add('rp');
 for(const k of ambiguous)delete data[k];
 if(disputed){delete data.rp;ambiguous.add('rp')}
 return {data,recovered,multi:!card.active&&multi,rankCard:card.active,labelledRP:!card.blocked&&!netMissing&&explicit.size===1&&data.rp!=null,needsNet:netMissing&&explicit.size===0,explicitRP:directNet&&!disputed&&!recovered&&!card.active&&!card.blocked&&explicit.size===1&&!netMissing,conflicts:[...ambiguous]};
}
// Repair spacing only, never a missing sign or unknown digit. Keep all
// recovery out of automatic filing, including agreement on a single capture.
function regroupTotals(list){
 const safe=list.filter(l=>!l.clipped&&l.h>0&&l.right>l.x&&Number.isFinite(l.y)),
       header=safe.filter(l=>netLabel.test(l.s));
 if(header.length!==1||list.some(l=>statChallenge.test(l.s)||cardCaption.test(l.s)||rpComponent.test(l.s)||
  /^(?:商店|STORE|挑战|挑戰|正在匹配|READY|大厅|大廳|靶场|FIRINGRANGE|XP|MATCHMAKING|SPECTATING)$/.test(l.s)))return false;
 const head=header[0],h=head.h;
 if(head.below!=null||safe.some(l=>l.card!=null))return false;
 if(!safe.some(l=>/^(?:比赛总结|比賽總結|比赛摘要|比賽摘要|战局结算|小[队隊]排名|SQUADPLACED|SQUADSUMMARY|MATCHSUMMARY|排位[赛賽]?|RANKED|RANKEDLEAGUES)/.test(l.s)))return false;
 const signs=safe.filter(l=>/^[+-]$/.test(l.s)&&l.right-l.x>=h*.12&&l.right-l.x<=h*1.32&&l.h<=h*1.52);
 if(signs.length!==1)return false;
 const sign=signs[0];
 const digits=safe.filter(l=>/^[1-9]\d{0,3}(?:RP)?$/.test(l.s)&&l.h>=h*.65&&l.h<=h*2.4&&
  l.x-sign.right>=-l.h*.1&&l.x-sign.right<=l.h*.61&&Math.abs((l.y+l.h*.5)-(sign.y+sign.h*.5))<=l.h*.26&&
  (l.right-l.x)/l.h>=.18);
 if(digits.length!==1)return false;
 const num=digits[0];
 const amount=Number(sign.s+num.s.replace(/RP$/,''));
 if(Math.abs(amount)>2500)return false;
 const side=Math.abs(num.y+num.h*.5-head.y-head.h*.5)<h*.55&&(sign.x-head.right)/h>=-.15&&(sign.x-head.right)/h<=3.2;
 const under=(num.y-head.y-head.h)/h>=-.12&&(num.y-head.y-head.h)/h<=2.25&&
  Math.min(Math.abs(sign.x-head.x),Math.abs(num.right-head.right),Math.abs((sign.x+num.right-head.x-head.right)*.5))<h*1.28;
 if(!under&&!side)return false;
 if(list.some(l=>l!==head&&l!==sign&&l!==num&&(l.clipped||/\d|[+\-]/.test(l.s))&&Math.abs(l.y-num.y)<num.h*.78&&l.x<num.right+num.h*1.5&&l.right>sign.x-num.h))return false;
 if(list.some(l=>l!==head&&l!==num&&l!==sign&&/^[+\-]\d{1,4}(?:RP)?$/.test(l.s)))return false;
 head.below=amount;head.joined=true;
 return true;
}
function adjacentTotal(list){
 if(!list.some(l=>l.alt))return false;
 let restored=false;
 for(const row of list){
  if(row.clipped||row.card!=null||row.below!=null||!row.alt)continue;
  const a=row.s.match(/^(.+?)([+\-]\d{1,4}|0)(?:RP)?$/),b=ocrClean(row.alt).match(/^(.+?)([+\-]\d{1,4}|0)(?:RP)?$/);
  if(!b||!netLabel.test(b[1])||Math.abs(+b[2])>2500)continue;
  if(a&&netLabel.test(a[1])){
   if(a[1]===b[1]&&a[2]!==b[2])row.disputed=true;
   continue;
  }
  if(row.s.startsWith(b[1])&&row.s.length>b[1].length){
   const suffix=row.s.slice(b[1].length).replace(/RP$/,'');
   // The original image must already contain the same sign and the same
   // count of character positions, with at least one legible digit.
   if(!/^[+-](?=[0-9OIL?]{1,4}$)(?=.*\d)[0-9OIL?]+$/.test(suffix)||suffix.length!==b[2].length||suffix[0]!==b[2][0])continue;
   if([...suffix].some((c,i)=>/\d/.test(c)&&c!==b[2][i]))continue;
   if(!list.some(l=>/^(?:MATCHSUMMARY|比赛总结|比賽總結|小[队隊]排名|SQUADPLACED|RANKED|排位[赛賽])/.test(l.s)))continue;
   if(list.some(l=>statChallenge.test(l.s)||rpComponent.test(l.s)))continue;
   row.s=b[1];row.below=+b[2];row.joined=true;restored=true;
  }
 }
 return restored;
}

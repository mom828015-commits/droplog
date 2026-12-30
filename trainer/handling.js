// Offline range, seconds. Unmodified stock. See SOURCES.md for origins and uncertainty.
// deploy = whole presentation. ready = earliest trigger/ADS input after holstering.
// ready excludes charge, burst intervals, rechambering and prior weapon holster time.
function motionRow(id,load,empty,deploy,holster,raiseTime,lowerTime,ready,extra={}){
 return Object.freeze({
  id,kind:'mag',load,empty,deploy,holster,raiseTime,lowerTime,ready,
  feed:0,step:0,charge:0,cycle:0,prime:0,ramp:0,
  reloadSource:'database',readySource:'trial23',...extra
 });
}

const wingPair=motionRow('wingman',2.6,2.6,1,.30,.315,.27,.38,{readySource:'fit'});
const mozSingle=motionRow('mozambique',2.1,2.6,.25,.20,.25,.20,.21,{reloadSource:'legacy'});
const pPair=motionRow('p2020',2.1,2.6,1,.30,.225,.18,.42,{readySource:'paired25'});
const reAuto=motionRow('re-45',1.5,1.95,.315,.27,.27,.225,.28);
const bowTiming=Object.freeze({kind:'arrow',feed:1,step:.16,charge:.45,cycle:.45,reloadSource:'fit',readySource:'fit'});

// Index follows the training catalog. Unchanged alternate trigger modes share their row.
// Columns: id, tactical, empty, deploy, holster, raise, lower, ready, overrides.
export const motionData=Object.freeze([
 /* 00 */ motionRow('r-99',1.8,2.45,.35,.30,.30,.25,.17),
 /* 01 */ motionRow('r-301',2.4,3.2,.60,.55,.50,.40,.29),
 /* 02 */ motionRow('peacekeeper',2.5,3.5,.45,.40,.30,.25,.31,{cycle:1.10}),
 /* 03 */ motionRow('wingman',2.1,2.1,.40,.36,.315,.27,.28,{alt:wingPair}),
 /* 04 */ motionRow('flatline',2.4,3.1,.60,.55,.50,.40,.30),
 /* 05 */ motionRow('havoc',3.2,3.2,.60,.55,.50,.40,.38,{charge:.42}),
 /* 06 */ motionRow('hemlok',2.4,2.85,.60,.55,.50,.40,.35),
 /* 07 */ motionRow('nemesis',2.7,3,.60,.55,.50,.40,.57),
 /* 08 */ motionRow('alternator',1.9,2.23,.35,.30,.30,.25,.22),
 /* 09 */ motionRow('car',1.8,2.2,.40,.30,.30,.25,.27,{reloadSource:'fit'}),
 /* 10 */ motionRow('prowler',2,2.6,.35,.30,.30,.25,.18),
 /* 11 */ motionRow('volt',2,2.5,.40,.40,.30,.25,.40),
 /* 12 */ motionRow('devotion',3.2,4.1,.80,.75,.65,.60,.48,{ramp:1.5}),
 /* 13 */ motionRow('l-star',2.45,2.45,.80,.75,.65,.60,.46,
   {kind:'heat',cool:1.15,coolDelay:.28,reloadSource:'ea-heat'}),
 /* 14 */ motionRow('spitfire',3.4,4.2,.80,.75,.65,.60,.46),
 /* 15 */ motionRow('rampage',3.1,4,.80,.75,.65,.60,.38,
   {alt:motionRow('rampage',3.1,4,.80,.75,.65,.60,.38,{prime:3.7})}),
 /* 16 */ motionRow('g7-scout',2.4,3,.60,.50,.40,.35,.35),
 /* 17 */ motionRow('triple-take',2.6,3.4,.65,.55,.50,.40,.36),
 /* 18 */ motionRow('30-30',.33,.75,.60,.50,.40,.35,.42,
   {kind:'shell',feed:1,step:.33,charge:.25,cycle:.685}),
 /* 19 */ motionRow('bocek',.16,.16,1,.50,.50,.40,.60,
   {...bowTiming,alt:motionRow('bocek',.16,.16,1,.50,.50,.40,.60,{...bowTiming,prime:2.5})}),
 /* 20 */ motionRow('longbow',2.66,3.66,.70,.60,.55,.50,.43),
 /* 21 */ motionRow('sentinel',3,4,1,.70,.65,.55,.40,
   {cycle:1.60,alt:motionRow('sentinel',3,4,1,.70,.65,.55,.40,{cycle:1.28,prime:5})}),
 /* 22 */ motionRow('charge-rifle',3.5,4.6,.80,.50,.70,.40,.48,
   {charge:.85,alt:motionRow('charge-rifle',3.5,4.6,.80,.50,.70,.40,.48,{charge:.30})}),
 /* 23 */ motionRow('kraber',3.2,4.3,1.20,.80,.80,.55,.59,{cycle:1.60}),
 /* 24 */ motionRow('eva-8',2.3,2.5,.45,.40,.27,.23,.28),
 /* 25 */ motionRow('mastiff',.90,1.60,.50,.60,.30,.25,.32,
   {kind:'shell',feed:1,step:.51,readySource:'ratio'}),
 /* 26 */ motionRow('mozambique',1.84,2.16,1,.30,.23,.18,.34,{readySource:'paired25',alt:mozSingle}),
 /* 27 */ motionRow('p2020',1.25,1.25,.225,.18,.225,.18,.20,{alt:pPair}),
 /* 28 */ motionRow('re-45',1.90,2.30,.315,.27,.27,.225,.28,{charge:.40,alt:reAuto})
]);
const motionsById=new Map(motionData.map(row=>[row.id,row]));

export function handlingFor(w,variant=w?.variant){
 const id=typeof w==='string'?w:w?.id;
 const index=typeof w==='number'?w:w?.gun;
 const direct=Number.isInteger(index)?motionData[index]:undefined;
 const row=direct&&(id==null||direct.id===id)?direct:motionsById.get(id);
 if(!row)throw new RangeError('Unknown range weapon '+String(id??index));
 return variant&&row.alt?row.alt:row;
}

export function swapTiming(from,to){
 const {holster}=handlingFor(from),{deploy,ready}=handlingFor(to);
 return {holster,deploy,ready,readyAt:Math.round((holster+ready)*1000)/1000,total:Math.round((holster+deploy)*1000)/1000};
}

// Each call plans ONE insert. Pass continued=true only after a successful insert,
// reset it on cancel or swap. Call with the actual weapon from weaponFor (capacity).
export function reloadTiming(w,ammo,continued=false){
 const {kind,feed,step,load,empty}=handlingFor(w);
 if(!Number.isInteger(w.capacity)||w.capacity<=0||!Number.isFinite(ammo))throw new RangeError('Invalid reload state');
 const count=Math.max(0,Math.trunc(ammo)),missing=w.capacity-count;
 if(missing<=0||(kind==='heat'&&count>0))return {kind,duration:0,add:0};
 const duration=count===0?empty:continued&&kind==='shell'?step:load;
 return {kind,duration,add:feed?Math.min(feed,missing):missing};
}

export const actions=Object.freeze([
 //   out   lift  yaw   cant    y    out  in  rack  slide
 [ .28, .36, .27,-.61,.095,.19,.69,.82,.047], // 99
 [ .17, .24, .22,-.53,.082,.24,.66,.81,.068],
 [-.23, .38, .19,-.74,.118,.24,.63,.76,.104],
 [ .21, .28, .45,-.79,.151,.18,.61,.78,.094],
 [ .37, .44, .38,-.93,.137,.22,.64,.78,.077],
 [-.29,1.27,-.13,-.57,.034,.18,.64,.77,.063], // energy pack
 [ .23, .34, .27,-.57,.103,.21,.63,.79,.073],
 [-.34, .59, .16,-.87,.094,.22,.71,.84,.071],
 [ .22, .31, .13,-.44,.107,.22,.66,.78,.045],
 [-.27, .33, .32,-.50,.094,.21,.63,.79,.054],
 [ .38, .41, .37,-.96,.130,.21,.64,.84,.064],
 [-.31, .46, .29,-.69,.102,.22,.66,.79,.069],
 [ .39, .32, .38,-.88,.079,.23,.68,.81,.082],
 [-.36, .59, .47,-.98,.094,.19,.64,.81,.061],
 [ .35, .22, .34,-.93,.124,.28,.61,.80,.076],
 [-.33, .31, .38,-.71,.113,.24,.66,.79,.082],
 [ .23, .29, .21,-.57,.081,.22,.65,.80,.067],
 [-.34, .45, .22,-.78,.114,.24,.67,.84,.085],
 [ .29, .24, .23,-.91,.121,.19,.62,.74,.086],
 [-.17, .13, .09, .17,.048,.16,.64,.84,.007],
 [ .36, .29, .24,-.61,.103,.20,.67,.79,.096],
 [ .42, .26, .26,-.79,.115,.24,.65,.81,.132],
 [-.39, .63, .37,-.83,.098,.26,.62,.82,.091],
 [ .48, .18, .29,-.80,.132,.27,.64,.8,.147],
 [-.27, .45, .27,-.89,.137,.22,.68,.83,.058],
 [ .31, .32, .25,-.96,.143,.21,.63,.77,.125],
 [-.13, .47, .27,-.72,.137,.18,.66,.79,.061],
 [ .12, .41, .19,-.50,.120,.22,.69,.81,.042],
 [-.19, .35, .23,-.63,.141,.19,.62,.77,.049]
]);
export function markers(w,load){
 const a=actions[w.gun],cont=load?.continued;
 const strip=cont?.07:a[5];
 const seat=w.shell?(cont?.55:load.empty?.42:.65):a[6]+(load.empty?-.037:.018);
 // Initial chambering is visible on empty loads, not tactical top-ups.
 const finish=w.shell?seat+.18:a[7];
 return {strip,seat,finish};
}

export function feedEvents(w,load){
 const {strip,seat,finish}=load.beats;
 const cues=[];
 if(w.manual)return cues;
 for(let hand=0;hand<=(w.dual?1:0);hand++){
  const at=phase=>w.dual?(hand?.39:0)+phase*.61:phase;
  if(!w.shell)cues.push([at(strip),w.action==='heat'?'lower':'eject',hand]);
  cues.push([at(seat),w.action==='heat'?'pre':'insert',hand]);
  if(load.empty||[3,5,12,13,14,22].includes(w.gun))cues.push([at(finish),'bolt',hand]);
 }
 return cues.sort((a,b)=>a[0]-b[0]);
}

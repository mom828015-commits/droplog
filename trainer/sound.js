// All sources belong to the offline trainer. No microphone, media capture or network.
import {clips,unpack} from './foley.js';
const sat=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const mixKeys=['volume','sfxGun','sfxGear','sfxHit','sfxFoot','sfxSelf','sfxMenu','mono','mix'];
const vocal={gun:'sfxGun',hit:'sfxHit',gear:'sfxGear',foot:'sfxFoot',self:'sfxSelf',menu:'sfxMenu'};
// Preserve directional and confirmation cues when several actions coincide.
const precedence={hit:6,foot:5,gun:4,gear:3,self:2,menu:1};
const presets=[
 {gun:.81,hit:1,gear:.75,foot:1,self:.68,menu:1}, // target clarity
 {gun:1,hit:.88,gear:1,foot:.88,self:1,menu:1},
 {gun:.55,hit:.85,gear:.67,foot:.79,self:.74,menu:.78}
];
export function cueLevel(c,bus){
 const mix=presets[c.mix]||presets[0],key=vocal[bus];
 if(!key||!c.volume)return 0;
 return sat(c.volume/100)*mix[bus]*sat((c[key]??100)/100);
}
export function location(g,x,z,focus=g.c.mix===0){
 const dx=x-g.mx,dz=z-g.mz,d=Math.max(.2,Math.hypot(dx,dz));
 const cs=Math.cos(g.yaw),sn=Math.sin(g.yaw);
 const side=(dx*cs+dz*sn)/d,f=(dx*sn-dz*cs)/d;
 return {pan:sat(side*1.45,-.93,.93),gain:Math.min(1,7.5/(d+1.8))*sat((49-d)/14)*(f<0&&focus?1.11:1)};
}
const steps=['step0','step1','step2','step3'];
const roundPitch=[1.003,.989,1.012,.998,.979,1.007,.992,1.017];
// Firing is timed by the simulation. Preserve sub-frame spacing without waiting for another repaint.
export function nextFire(previous,at,now,gun,rate){
 if(!previous||gun!==previous.gun||at<=previous.at||at-previous.at>Math.max(.23,rate*1.2))return now;
 return sat(previous.tick+(at-previous.at),now,now+Math.min(.045,rate*.86));
}

// Private library of single-event PCM WAV files. These never enter a profile,
// the installer, a history record, a developer log or the network.
export function waveInfo(bytes){
 if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<44||bytes.byteLength>1536*1024)return null;
 const d=new DataView(bytes),tag=i=>d.getUint32(i,false),u=i=>d.getUint32(i,true);
 if(tag(0)!==0x52494646||tag(8)!==0x57415645||u(4)+8!==bytes.byteLength)return null;
 let channels=0,hz=0,step=0,offset=0,size=0;
 for(let i=12;i+8<=d.byteLength;){
  const key=tag(i),n=u(i+4),p=i+8;
  if(p+n>d.byteLength)return null;
  if(key===0x666d7420){
   if(channels||n<16||d.getUint16(p,true)!==1||d.getUint16(p+14,true)!==16)return null;
   channels=d.getUint16(p+2,true);hz=u(p+4);step=d.getUint16(p+12,true);
   if((channels!==1&&channels!==2)||hz<16000||hz>96000||step!==channels*2||u(p+8)!==hz*step)return null;
  }
  if(key===0x64617461){
   if(offset)return null;
   offset=p;size=n;
  }
  i=p+n+(n&1);
 }
 if(!offset||!step||size%step||size<step*hz*.012||size>step*hz*4)return null;
 return {channels,hz,step,offset,frames:size/step};
}
function originalBuffer(ac,bytes){
 const meta=waveInfo(bytes);if(!meta)return null;
 const {channels,hz,step,offset,frames}=meta,buf=ac.createBuffer(channels,frames,hz),view=new DataView(bytes);
 for(let ch=0;ch<channels;ch++){
  const dest=buf.getChannelData(ch);
  for(let i=0;i<frames;i++)dest[i]=view.getInt16(offset+ch*2+i*step,true)/32768;
 }
 return buf;
}
const permittedCue=k=>typeof k==='string'&&Object.hasOwn(clips,k);
function localSamples(action,name,bytes){
 return new Promise((resolve,reject)=>{
  if(action!=='read'&&(!permittedCue(name)||action==='put'&&!waveInfo(bytes)))return reject(Error('Unsupported cue'));
  const req=indexedDB.open('PulseLocalAudio',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('sounds');
  req.onerror=req.onblocked=()=>reject(Error('Local audio store unavailable'));
  req.onsuccess=()=>{
   const db=req.result;let rows=[];
   try{
    const tx=db.transaction('sounds',action==='read'?'readonly':'readwrite'),store=tx.objectStore('sounds');
    tx.oncomplete=()=>{db.close();resolve(rows)};
    tx.onabort=()=>{db.close();reject(Error('Local audio storage failed'))};
    if(action==='read'){
     const cursor=store.openCursor();
     cursor.onsuccess=()=>{
      const c=cursor.result;
      if(c){if(permittedCue(c.key)&&waveInfo(c.value))rows.push([c.key,c.value]);c.continue()}
     };
    }else if(action==='put')store.put(bytes,name);
    else if(action==='remove')store.delete(name);
    else tx.abort();
   }catch(e){db.close();reject(e)}
  };
 });
}


export class Sound{
 constructor(personalOnly=false){
  this.personalOnly=personalOnly;this.local=new Map();this.direct=new Map();
  this.ac=null;this.c={volume:0};this.cache=new Map();this.voices=new Set();
  this.shots=0;this.drops=0;this.generation=0;this.resetMotion();
 }
 choosePersonal(enabled){
  if(this.personalOnly===enabled)return;
  this.quiet();this.leaveMonitor();this.personalOnly=enabled;
  if(this.ac)this.out=enabled?this.rawOutput:this.ceiling;
 }
 async loadLocal(){
  if(!this.loaded)this.loaded=localSamples('read').then(rows=>{
   for(const [name,bytes] of rows)this.local.set(name,bytes);
  }).catch(e=>{this.loaded=null;throw e});
  return this.loaded;
 }
 async changeLocal(name,bytes){
  await this.loadLocal();
  await localSamples(bytes?'put':'remove',name,bytes);
  this.quiet();this.direct.delete(name);
  if(bytes)this.local.set(name,bytes);else this.local.delete(name);
 }
 directVoice(key,bus,late=0,pan=0,spatial=1){
  const a=this.ac;
  if(!a||a.state==='closed'||!this.local.has(key)||!vocal[bus])return;
  const level=sat(this.volume/100)*sat((this.c[vocal[bus]]??100)/100)*sat(spatial);
  if(!(level>0))return;
  if(!this.direct.has(key))this.direct.set(key,originalBuffer(a,this.local.get(key)));
  const buf=this.direct.get(key);if(!buf||!this.room(bus))return;
  const src=a.createBufferSource(),gain=a.createGain(),when=a.currentTime+Math.max(0,late);
  const v={src,bus,gain,level,end:when+buf.duration};
  src.buffer=buf;src.playbackRate.value=1;gain.gain.value=level;src.connect(gain);
  if(bus==='foot'&&pan&&!this.c.mono&&a.createStereoPanner&&buf.numberOfChannels===1){
   v.pan=a.createStereoPanner();v.pan.pan.value=sat(pan,-1,1);gain.connect(v.pan);v.pan.connect(this.rawOutput);
  }else gain.connect(this.rawOutput);
  this.voices.add(v);src.onended=()=>this.release(v);src.start(when);return v;
 }
 previewLocal(key,bus){
  this.quiet();this.open();this.preview=!!this.directVoice(key,bus);return this.preview;
 }


 get volume(){return this.c.volume}
 set volume(n){this.configure({...this.c,volume:n})}
 configure(c){
  const changes=mixKeys.some(k=>this.c[k]!==c[k]);
  this.c=Object.fromEntries(mixKeys.map(k=>[k,c[k]]));
  if(this.rawOutput)this.rawOutput.channelCount=c.mono?1:2;
  if(changes&&this.voices.size)this.quiet();
  if(this.ac&&!this.volume&&this.ac.state==='running')this.ac.suspend?.().catch(()=>{});
 }
 resetMotion(){
  this.preview=false;this.world=null;this.foot=null;this.foes=new Map();this.ads=false;this.slide=false;
  this.lowerUntil=-1;this.prev=null;this.marker=null;this.lastGear=-1;this.prefire=0;this.racking=false;
 }
 quiet(keepMenu=false){
  for(const v of this.voices)if(!keepMenu||v.bus!=='menu')this.release(v,true);
  this.resetMotion();this.generation++;
 }
 release(v,stop=false){
  if(!this.voices.delete(v))return;
  if(!this.voices.size)this.preview=false;
  v.src.onended=null;
  if(stop)try{v.src.stop()}catch{}
  v.src.disconnect();v.gain.disconnect();v.pan?.disconnect();
 }
 open(){
  if(!this.volume||this.personalOnly&&!this.local.size)return;
  try{
   if(!this.ac){
    this.attach(new AudioContext({latencyHint:'interactive'}));
   }
   if(this.ac.state==='suspended'&&this.ac.resume&&!this.ac.startRendering)this.ac.resume().catch(()=>{});
  }catch{}
 }
 attach(a){
    // One zero-lookahead soft ceiling across all channels. Never change system audio.
    const ceiling=a.createWaveShaper();
    ceiling.curve=Float32Array.from({length:4097},(_,i)=>.955*Math.tanh(((i-2048)/2048)*1.15));
    ceiling.connect(a.destination);
    this.ceiling=ceiling;this.ac=a;
    this.rawOutput=a.createGain();this.rawOutput.channelCountMode='explicit';
    this.rawOutput.channelCount=this.c.mono?1:2;this.rawOutput.connect(a.destination);
    this.out=this.personalOnly?this.rawOutput:ceiling;
 }
 sample(k){
  if(!this.cache.has(k)){
   const pcm=unpack(k);
   if(!pcm)return;
   const buf=this.ac.createBuffer(1,pcm.length,48000);
   buf.getChannelData(0).set(pcm);this.cache.set(k,buf);
  }
  return this.cache.get(k);
 }
 // The focus preset makes a small gap for a nearby moving target. Only
 // existing trainer voices are affected. No compression lookahead or timer.
 dipMotion(){
  const a=this.ac;
  if(this.personalOnly||!a||this.c.mix!==0||!cueLevel(this.c,'foot'))return;
  this.lowerUntil=a.currentTime+.104;
  for(const v of this.voices)if(v.bus==='gun'||v.bus==='self')this.duck(v);
 }
 duck(v){
  const p=v.gain.gain,time=this.ac.currentTime;
  if(time>=this.lowerUntil||!p.setTargetAtTime||!p.cancelScheduledValues)return;
  p.cancelScheduledValues(time);
  p.setTargetAtTime(v.level*(v.bus==='gun'?.79:.64),time,.009);
  p.setTargetAtTime(v.level,this.lowerUntil,.035);
 }
 room(bus){
  // Drop the least important tail first and never emit one voice per pellet.
  if(this.voices.size>=24){
   let old=null;
   for(const v of this.voices)if(!old||precedence[v.bus]<precedence[old.bus]||
    v.bus===old.bus&&(v.end<old.end||v.end===old.end&&v.level<old.level))old=v;
   this.drops++;
   if(precedence[old.bus]>precedence[bus])return false;
   this.release(old,true);
  }
  return true;
 }
 voice(key,bus,gain=1,pan=0,speed=1,late=0){
  if(this.personalOnly)return this.directVoice(key,bus,late,pan);
  const a=this.ac,level=cueLevel(this.c,bus)*gain;
  if(!(level>.0001)||!a||!Object.hasOwn(clips,key)||a.state==='closed')return;
  if(!this.room(bus))return;
  const buf=this.sample(key),src=a.createBufferSource(),v={src,bus,level,gain:a.createGain()};
  src.buffer=buf;src.playbackRate.value=sat(speed,.5,2.25);
  v.gain.gain.value=level;src.connect(v.gain);
  if(bus==='gun'||bus==='self')this.duck(v);
  if(!this.c.mono&&pan&&a.createStereoPanner){
   v.pan=a.createStereoPanner();v.pan.pan.value=sat(pan,-1,1);
   v.gain.connect(v.pan);v.pan.connect(this.out);
  }else v.gain.connect(this.out);
  const t=a.currentTime+Math.max(0,late);
  v.end=t+buf.duration/src.playbackRate.value;
  this.voices.add(v);src.onended=()=>this.release(v);src.start(t);
  return v;
 }
 event(e,g){
  const a=this.ac;
  switch(e.kind){
   case 'fire':{
    const gun=e.gun??g?.gun??0,t=e.at??g?.time??0;
    const cycle=e.interval||g?.weapon.interval||.1;
    const when=nextFire(this.prev,t,a.currentTime,gun,cycle);
    this.prev={gun,at:t,tick:when};
    const pan=e.dual?(e.hand?.29:-.29):0;
    const late=when-a.currentTime,ads=g?.zoom>.65,low=e.low?1.034:1;
    const speed=roundPitch[this.shots++&7]*low*(e.alt?1.035:1);
    const power=(cycle<.077?.73:cycle<.18?.83:.94)*(ads?.95:1)*(e.first?1.06:1);
    this.voice('shot'+gun,'gun',power,pan,speed,late);
    if(e.low&&e.ammo>0)this.voice('empty','gun',.23,pan,1.18-.044*e.ammo,late+.019);
    if(e.cycle&&e.ammo>0)this.voice('rack','gear',.32,.16,e.cycle===1?.82:1.14,late+Math.min(.24,cycle*.38));
    break;
   }
   case 'hit':{
    const id=e.round??e;
    if(this.marker?.id!==id){
     this.marker={id,broken:false,head:!!e.head};
     this.voice(e.head?'head':e.shield?'shield':'body','hit',.55,0,e.head?1:.996);
    }else if(e.head&&!this.marker.head){
     this.marker.head=true;this.voice('head','hit',.29);
    }
    if(e.broken&&!this.marker.broken){
     this.marker.broken=true;this.voice('break','hit',.64,0,1,.007);
    }
    break;
   }
   case 'down':this.voice('down','hit',.62,0,1,.023);break;
   case 'jump':case 'land':case 'slide':this.voice(e.kind,'self',.32);break;
   case 'load':
    this.racking=true;this.voice(e.shell?'insert':e.heat?'lower':'eject','gear',.48,.13);break;
   case 'ready':this.voice(e.shell?'eject':'bolt','gear',e.shell?.21:.48,.04,e.shell?1.35:1);this.racking=false;break;
   case 'swap':this.racking=false;this.voice('draw','gear',.46,.22);break;
   case 'zoom':case 'punch':case 'dry':this.voice(e.kind,'gear',.45);break;
   case 'nav':case 'click':this.voice(e.kind,'menu',.22);break;
   case 'tick':case 'go':case 'end':this.voice(e.kind,'menu',.44);break;
  }
 }
 play(e,g){
  if(!this.volume)return;
  if(!this.ac)this.open();
  if(this.ac)this.event(e,g);
 }
 motion(g){
  if(!this.volume||!this.ac||this.personalOnly&&!this.local.size)return;
  if(g!==this.world){
   this.resetMotion();this.world=g;this.stepSeq=0;
   this.foot={x:g.mx,z:g.mz,travel:0};this.clock=g.time;
  }
  if(g.trial||g.done)return;
  const elapsed=sat(g.time-this.clock,0,.085);this.clock=g.time;
  if((!this.ads&&g.zoom>.16)||(this.ads&&g.zoom<.09)){
   this.ads=!this.ads;
   if(g.time>this.lastGear+.09&&!g.reload&&!g.swapping)this.voice(this.ads?'aim':'lower','gear',.28,.08);
   this.lastGear=g.time;
  }
  if(g.reload>0&&this.racking&&!g.weapon.shell&&g.reload<g.loadTotal*.43){
   this.voice(g.overheat?'pre':'insert','gear',.54,.12);
   this.racking=false;
  }
  if(g.charge>.05&&!this.prefire&&!g.reload){
   this.voice(g.weapon.action==='charge'?'charge':g.weapon.manual?'draw':'pre','gear',.28,.09);
  }
  this.prefire=g.charge>.05||this.prefire&&g.charge>.01;
  if(g.sliding&&!this.slide)this.voice('slide','self',.32);
  this.slide=!!g.sliding;
  const m=this.foot,travel=Math.hypot(g.mx-m.x,g.mz-m.z);
  m.x=g.mx;m.z=g.mz;
  if(g.grounded&&!this.slide&&travel<.9&&travel>elapsed*.6){
   m.travel+=travel;
   if(m.travel>=(g.crouch>.48?.86:1.42)){
    m.travel=0;this.stepSeq++;
    this.voice(steps[this.stepSeq%4],'self',g.crouch>.48?.115:.258,this.stepSeq%2?.16:-.16,.92+sat(g.speedNow/10)*.24);
   }
  }else m.travel=0;
  for(const b of g.targets){
   if(b.plate)continue;
   let q=this.foes.get(b.i);
   if(!q||q.id!==b.id){q={id:b.id,phase:b.phase,index:0};this.foes.set(b.i,q)}
   const phase=b.phase-q.phase;
   if(!b.live||b.y>.04||g.lesson?.hidden||b.duck>.88){q.phase=b.phase;continue}
   if(phase>=Math.PI){
    q.phase=b.phase-(phase%Math.PI);q.index++;
    const focus=!this.personalOnly&&this.c.mix===0;
    const place=location(g,b.x,b.z,focus);
    if(place.gain>.03){
     if(focus&&place.gain>.42)this.dipMotion();
     const step=steps[(q.index+b.i+1)%4];
     if(this.personalOnly)this.directVoice(step,'foot',0,place.pan,place.gain);
     else this.voice(step,'foot',.435*place.gain,place.pan,1.02+.03*(q.index%3));
     if(focus&&g.time-g.lastShot<.17)this.voice('plate'+q.index%3,'foot',.136*place.gain,place.pan,1.16);
    }
   }
  }
 }
 // A temporary stereo tap is created only for the audio page. The source
 // is the trainer's own final bus, never an input device or a system mixer.
 monitor(open){
  if(open){
   const a=this.ac;
   if(!a||this.tap||!a.createChannelSplitter||!a.createAnalyser)return;
   const bridge=a.createGain();bridge.channelCount=2;bridge.channelCountMode='explicit';
   const splitter=a.createChannelSplitter(2),pair=[];
   for(let i=0;i<2;i++){
    const scope=a.createAnalyser();scope.fftSize=2048;
    pair.push({scope,samples:new Float32Array(scope.fftSize),peak:0});
    splitter.connect(scope,i);
   }
   bridge.connect(splitter);this.out.connect(bridge);
   this.tap={bridge,splitter,pair};
  }else if(this.tap){
   const {bridge,splitter,pair}=this.tap;
   this.out.disconnect(bridge);bridge.disconnect();splitter.disconnect();
   for(const p of pair)p.scope.disconnect();
   this.tap=null;
  }
 }
 readLevels(){
  this.monitor(true);
  if(!this.tap)return null;
  for(const p of this.tap.pair){
   p.scope.getFloatTimeDomainData(p.samples);
   let top=0;for(let i=0;i<p.samples.length;i++)top=Math.max(top,Math.abs(p.samples[i]));
   p.peak=Math.max(top,p.peak*.82);
  }
  return this.tap.pair;
 }
 leaveMonitor(){
  if(this.preview)this.quiet(true);
  this.monitor(false);
 }


 audition(mode,gun){
  this.quiet();this.open();
  if(!this.ac||!this.volume||!['foot','hit','gun'].includes(mode))return false;
  this.preview=true;
  if(this.personalOnly){
   const sets={gun:['shot'+gun.gun],foot:steps,hit:['shield','break','body','head','down']};
   let n=0;
   const keys=sets[mode].filter(k=>this.local.has(k));
   for(const k of keys){
    if(this.directVoice(k,mode,.4*n,mode==='foot'&&keys.length>1?(2*n/(keys.length-1)-1)*.88:0))n++;
   }
   return this.preview=n>0;
  }
  if(mode==='gun'){
   if(!cueLevel(this.c,'gun'))return false;
   const n=gun.interval<.23?Math.min(5,gun.burst>1?gun.burst:4):1;
   for(let i=0;i<n;i++)this.voice('shot'+gun.gun,'gun',.76,0,roundPitch[i],i*gun.interval);
  }else if(mode==='foot'){
   if(!cueLevel(this.c,'foot'))return false;
   for(let i=0;i<5;i++)this.voice(steps[i%4],'foot',.45,(i-2)*.41,1,i*.26);
  }else if(mode==='hit'){
   if(!cueLevel(this.c,'hit'))return false;
   for(const [i,k] of ['shield','break','body','head','down'].entries())this.voice(k,'hit',.51,0,1,i*.375);
  }
  return true;
 }
}

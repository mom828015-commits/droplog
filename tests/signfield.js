(async()=>{
 const log=line=>api('trace',{line:String(line)}),opt={nickname:'',position:'auto',mode:modes[0]};
 try{
  await ready;flightFx.halt?.(false);
  const caps=['NET RP','净 RP','总计 RP','TOTAL RP','本局 RP','RP CHANGE'];
  const heads=['排名得分','排位得分','RANKED SCORE','RANKED SUMMARY'];
  const fonts=['Arial','Segoe UI','Microsoft YaHei','Bahnschrift'];
  let seed=0x5d2a46f3;
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const stats={valid:0,correct:0,missing:0,wrong:0,negative:0,rejected:0,accepted:0,verified:0,unsafe:0};
  for(let i=0;i<480;i++){
   const k=i%12,isValid=k<5,negative=k<3,v=7+Math.floor(next()*(negative?102:241)),rp=negative?-v:v;
   const label=k===11?(i%24===11?'入场费':'ENTRY COST'):caps[Math.floor(next()*caps.length)];
   const c=document.createElement('canvas');c.width=768;c.height=386;
   const g=c.getContext('2d',{alpha:false}),light=next()>.6;
   const em=34+Math.floor(next()*21),left=Math.round(47+next()*135);
   const heading=heads[Math.floor(next()*heads.length)],face=fonts[Math.floor(next()*fonts.length)];
   const size=Math.round(em*(1+next()*.52));
   g.fillStyle=light?'#e8e8dc':'#151821';g.fillRect(0,0,c.width,c.height);
   const rot=(next()-.5)*.092;g.translate(384,193);g.rotate(rot);g.translate(-384,-193);
   g.fillStyle=light?'#3b3741':'#c5c6d8';g.font='32px Microsoft YaHei';g.fillText(heading,left,70);
   g.fillStyle=light?'#15141b':'#fff';g.font=(next()<.55?'bold ':'')+em+'px Microsoft YaHei';g.fillText(label,left,179);
   const sign=isValid?(negative?(i%5===1?'−':'-'):'+'):['','·','•','．','、','', '-'][k-5];
   g.font=(next()<.55?'bold ':'')+size+'px "'+face+'"';
   g.fillText(sign+v+(k===10?' XP':' RP'),left,Math.round(180+size*1.53));
   const quality=.63+next()*.35;
   const lines=await api('ocr',{image:c.toDataURL('image/jpeg',quality).split(',')[1]});
   c.width=c.height=1;
   const got=evaluateFrame({width:768,height:386,lines},opt)?.rp??null;
   if(lines.some(l=>l.below!=null)){stats.verified++;if(parseLines(lines).explicitRP)stats.unsafe++}
   if(isValid){
    stats.valid++;
    if(got===rp)stats.correct++;else if(got==null)stats.missing++;else stats.wrong++;
   }else{
    stats.negative++;
    if(got==null)stats.rejected++;else stats.accepted++;
   }
   if(got!==null&&got!==(isValid?rp:null))await log('MISMATCH '+JSON.stringify({i,k,v,face,size,em,rot,label,sign,got,lines}));
  }
  await log('SIGNFIELD '+JSON.stringify(stats));
  if(stats.correct<stats.valid*.6||stats.accepted||stats.wrong||stats.unsafe)throw Error('Signed score hold-out validation');
  await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

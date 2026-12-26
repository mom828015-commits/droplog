// CHECK-only. All images are rendered in memory. No game or player data.
(async()=>{
 const log=line=>api('trace',{line}),options={nickname:'TestLane',position:'auto',mode:'排位',legend:'',verify:true};
 const stats={valid:0,read:0,wrong:0,blank:0,controls:0,falsePositive:0,glyphChecks:0};
 const sample=async(cv,expected,desc,quality)=>{
  const lines=await api('ocr',{image:cv.toDataURL('image/jpeg',quality).split(',')[1]});
  const got=evaluateFrame({width:cv.width,height:cv.height,lines},options)?.rp??parseLines(lines).data.rp??null;
  const restored=lines.some(l=>l.netGlyph);
  if(restored)stats.glyphChecks++;
  if(expected==null){
   stats.controls++;
   if(got!=null||restored)stats.falsePositive++;
  }else{
   stats.valid++;
   if(got==null)stats.blank++;
   else if(got===expected)stats.read++;
   else stats.wrong++;
  }
  if(got!==expected||restored&&expected==null)await log('CASE '+JSON.stringify({desc,expected,got,restored,t:lines.map(l=>l.text)}));
  cv.width=cv.height=1;
 };
 try{
  await ready;$('#launch')?.remove();go(0);
  // These previously exposed digit loss, garbled fee labels and a dot
  // interpreted as a plus. Deterministic geometry independent of system DPI.
  for(const [initial,indices] of [[251107,[312,335,527,568]],[18359,[184,448,506,582,807,1159,1384]]]){
   const caps=['NET RP','净 RP','总计 RP','TOTAL RP','本局 RP','RP CHANGE'];
   const heads=['排名得分','排位得分','RANKED SCORE','RANKED SUMMARY'];
   const fonts=['Arial','Segoe UI','Microsoft YaHei','Bahnschrift'];
   let seed=initial;
   const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
   for(let i=0;i<=indices[indices.length-1];i++){
    const k=i%12,valid=k<5,negative=k<3,v=7+Math.floor(next()*(negative?102:241)),rp=negative?-v:v;
    const label=k===11?(i%24===11?'入场费':'ENTRY COST'):caps[Math.floor(next()*caps.length)];
    const light=next()>.6,em=34+Math.floor(next()*21),left=Math.round(47+next()*135);
    const heading=heads[Math.floor(next()*heads.length)],face=fonts[Math.floor(next()*fonts.length)];
    const size=Math.round(em*(1+next()*.52)),rot=(next()-.5)*.092,bold=next()<.55,heavy=next()<.55,quality=.63+next()*.35;
    if(!indices.includes(i))continue;
    const cv=document.createElement('canvas');cv.width=768;cv.height=386;
    const g=cv.getContext('2d',{alpha:false});
    g.fillStyle=light?'#e8e8dc':'#151821';g.fillRect(0,0,cv.width,cv.height);
    g.translate(384,193);g.rotate(rot);g.translate(-384,-193);
    g.fillStyle=light?'#3b3741':'#c5c6d8';g.font='32px Microsoft YaHei';g.fillText(heading,left,70);
    g.fillStyle=light?'#15141b':'#fff';g.font=(bold?'bold ':'')+em+'px Microsoft YaHei';g.fillText(label,left,179);
    const sign=valid?(negative?(i%5===1?'−':'-'):'+'):['','·','•','．','、','', '-'][k-5];
    g.font=(heavy?'bold ':'')+size+'px "'+face+'"';g.fillText(sign+v+' RP',left,Math.round(180+size*1.53));
    await sample(cv,valid?rp:null,initial+'-'+i,quality);
   }
  }
  // Similar characters must not be accepted as RP labels simply because
  // they have the water radical. A round bullet must never supply a sign.
  for(const [j,em] of [19,23,28,31,36,44,50,57].entries())for(const family of ['Microsoft YaHei UI','Microsoft JhengHei']){
   for(const bold of [false,true])for(const [label,token,expected] of [['淨 RP','+143',143],['淨 RP','-48',-48],['浮 RP','+143',null],['澤 RP','-48',null],['净 RP','•243',null],['總計 RP','·73',null],['總計 RP','•79',null],['净 RP','148',null]]){
    const cv=document.createElement('canvas');cv.width=1024;cv.height=544;
    const g=cv.getContext('2d',{alpha:false}),dark=(j%2===0)!==bold;
    g.fillStyle=dark?'#171927':'#f3f0eb';g.fillRect(0,0,cv.width,cv.height);
    g.fillStyle=dark?'#fcfcfc':'#1e1b18';g.font='32px Segoe UI';g.fillText('MATCH SUMMARY',146,90);g.fillText('SQUAD PLACED #8',146,165);
    g.font=(bold?'bold ':'')+em+'px "'+family+'"';g.fillText(label,146,307);g.fillText(token,146,Math.round(307+em*1.82));
    await sample(cv,expected,[label,token,family,bold,em].join(' '),.71+j*.036);
   }
  }
  await log('CLARITY '+JSON.stringify(stats));
  if(stats.falsePositive||stats.wrong||stats.read<stats.valid*.75)throw Error('unsafe or incomplete score evidence');
  await log('PASS');
 }catch(err){await log('ERROR '+err+' '+err.stack)}
 await api('finish');
})();

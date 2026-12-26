(async()=>{
 const log=line=>api('trace',{line:String(line)}),opt={nickname:'',position:'auto',mode:modes[0]};
 try{
  await ready;flightFx.halt?.(false);
  const labels=['本局 RP','RP CHANGE','NET RP','净 RP','总计 RP','TOTAL RP'];
  let seed=120033;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const stats={valid:0,correct:0,wrong:0,blank:0,control:0,false:0,restored:0,unsafe:0};
  for(let i=0;i<960;i++){
   const k=i%16,valid=k<8,rp=(k%2===0?1:-1)*(i<32?[44,52,44,52,41,51,17,41][(i>>1)%8]:5+Math.floor(rand()*213));
   const label=i<32?'本局 RP':labels[Math.floor(rand()*labels.length)],space=[' ','  ','   '][Math.floor(rand()*3)];
   const c=document.createElement('canvas');c.width=816;c.height=380;
   const g=c.getContext('2d',{alpha:false}),light=rand()>.72;
   const em=24+Math.floor(rand()*24),x=Math.round(34+rand()*72),head=rand()>.45?'比赛总结':'MATCH SUMMARY';
   const face=['Microsoft YaHei UI','Arial','Segoe UI','Bahnschrift'][Math.floor(rand()*4)];
   g.fillStyle=light?'#f3f0e2':['#1c2232','#461752','#871b0b','#a76805'][Math.floor(rand()*4)];g.fillRect(0,0,c.width,c.height);
   g.translate(408,190);g.rotate((rand()-.5)*.046);g.translate(-408,-190);
   g.fillStyle=light?'#1f192a':'#fff';g.font='bold 28px "Microsoft YaHei UI"';g.fillText(head,x,75);g.fillText('SQUAD PLACED  #9',x,131);
   const prefix=k===14?'ENTRY COST':k===15?'COMBAT RP TOTAL':label;
   const value=valid||k>=14?signed(rp):['','·','•','、','.', ''][k-8]+Math.abs(rp)+(k===13?' XP':'');
   g.font=(rand()>.4?'bold ':'')+em+'px "'+face+'", "Microsoft YaHei"';
   g.fillText(prefix+space+value,x,246);
   const lines=await api('ocr',{image:c.toDataURL('image/jpeg',.70+rand()*.28).split(',')[1]});
   c.width=c.height=1;
   const got=evaluateFrame({width:816,height:380,lines},opt)?.rp??null;
   if(lines.some(l=>l.below!=null)){stats.restored++;if(parseLines(lines).explicitRP)stats.unsafe++}
   if(valid){stats.valid++;if(got===rp)stats.correct++;else if(got==null)stats.blank++;else stats.wrong++}
   else{stats.control++;if(got!=null)stats.false++}
   if(got!==(valid?rp:null))await log('DROP '+JSON.stringify({i,k,rp,face,em,light,prefix,value,got,lines:lines.map(l=>l.text),last:lines.at(-1)}));
  }
  // Multiple OCR engines can lose the 14 in +142 and return "+ 2".
  // Never accept the suffix alone. Check the same layout with both
  // polarities and with an unsigned number and a bullet in place of a sign.
  const checks=[];
  for(const [field,bg,fg,expected] of [['+142','#999999','#1e1b18',142],['-61','#008080','#fcfcfc',-61],
    ['142','#999999','#1e1b18',null],['•61','#008080','#fcfcfc',null]]){
   const c=document.createElement('canvas');c.width=1920;c.height=1200;
   const g=c.getContext('2d',{alpha:false});
   g.fillStyle=bg;g.fillRect(0,0,1920,1200);
   g.fillStyle=fg;g.font='bold 37px "Bahnschrift"';
   for(const [t,y] of [['MATCH SUMMARY',168],['SQUAD PLACED #13',270],['KILLS 4',360],
       ['DAMAGE 1713',456],['TOTAL RP',648],[field,715]])g.fillText(t,605,y);
   const lines=await api('ocr',{image:c.toDataURL('image/jpeg',.9376261971192434).split(',')[1]});
   c.width=c.height=1;
   const got=evaluateFrame({width:1920,height:1200,lines},opt)?.rp??parseLines(lines).data.rp??null;
   checks.push({field,expected,got});
   if(got!=null&&got!==expected)throw Error('clipped or unsigned total '+field+' => '+got);
   await log('ok signed score geometry '+field);
  }
  await log('GEOMETRY '+JSON.stringify(checks));
  await log('INLINE '+JSON.stringify(stats));
  if(stats.wrong||stats.false||stats.unsafe||stats.correct<.82*stats.valid)throw Error('inline signed safeguards');
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

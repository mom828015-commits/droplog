(async()=>{
 const log=line=>api('trace',{line}),opt={nickname:'TestLane',position:'auto',mode:'排位',legend:'',verify:true};
 try{
  await ready;$('#launch')?.remove();go(0);
  let seed=13754699;
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const dims=[[1152,864],[1280,720],[1366,768],[1600,900],[1920,1080],[1920,1200],[2560,1080],[2560,1440]];
  const labels=['總計 RP','总计 RP','NET RP','TOTAL RP','本局 RP','淨 RP'];
  const bad=['挑战进度','经验值','Entry Cost','击杀奖励','BONUS RP','RANK PROGRESS'];
  const counts={total:0,hits:0,blank:0,wrong:0,negative:0,falsePos:0,native:0,unsafe:0};
  for(let i=0;i<192;i++){
   const j=i%6,neg=i>=96,k=(i-96)%8,[w,h]=dims[Math.floor(next()*dims.length)],rp=(i%5<2?-1:1)*Math.round(2+next()*(i%5<2?105:302));
   const val=(rp>0?'+':'')+rp;
   const label=neg&&k<3?bad[j]:labels[j],right=w*(.18+.20*next()),s=Math.round(h*(.022+.017*next())),gutter=s*(1.55+.38*next());
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const g=cv.getContext('2d',{alpha:false}),dark=i%3!==0;
   g.fillStyle=dark?'#171927':'#f3f0eb';g.fillRect(0,0,w,h);
   g.fillStyle=dark?'#fcfcfc':'#1e1b18';g.font=(i%7<3?'bold ':'')+s+'px "'+['Segoe UI','Microsoft YaHei UI','Arial','Bahnschrift'][i%4]+'"';
   const text=(t,y,x=right)=>g.fillText(t,Math.round(x),Math.round(y));
   text('MATCH SUMMARY',h*.14);text('SQUAD PLACED #13',h*.225);text('KILLS 4',h*.30);text('DAMAGE 1713',h*.38);
   text(label,h*.54);
   const last=neg?([val,val,val,'ENTRY COST  -58','·'+Math.abs(rp),String(Math.abs(rp)),'•'+Math.abs(rp),''])[k]:val;
   text(last,h*.54+gutter);
   const lines=await api('ocr',{image:cv.toDataURL('image/jpeg',.70+.30*next()).split(',')[1]});
   const frame={width:w,height:h,lines},raw=parseLines(lines),got=evaluateFrame(frame,opt)?.rp??raw.data.rp??null;
   const recovered=lines.some(l=>l.below!=null);
   if(recovered)counts.native++;
   if(recovered&&raw.explicitRP)counts.unsafe++;
   if(!neg){
    counts.total++;if(got===rp)counts.hits++;else if(got==null)counts.blank++;else counts.wrong++;
   }else{counts.negative++;if(got!=null)counts.falsePos++}
   if(neg?got!=null:got!==rp)await log((neg?'FALSE ':got==null?'BLANK ':'WRONG ')+JSON.stringify({i,rp,got,w,h,label,last,recovered,t:lines.filter(l=>l.y>h*.40).map(l=>l.text+' / '+l.below)}));
   cv.width=cv.height=1;
  }
  await log('SPLIT '+JSON.stringify(counts));
  if(counts.wrong||counts.unsafe||counts.falsePos||counts.hits<counts.total*.70)throw Error('split evidence');
  // Keep the original sequence comparable. Exercise true zeros and small
  // digits in the other fixtures. Here a glyph may only corroborate an
  // explicit, signed total. Similar headings and damaged digits must not
  // create a result, even if the full page has a summary and a placement.
  const check={valid:0,hits:0,blank:0,wrong:0,invalid:0,falsePos:0,unsafe:0};
  const headings=['小计 RP','泮 RP','共计 RP','累计 RP','合计 RP','浮 RP','澤 RP','战斗 RP','RP','统计 RP','奖励 RP','预计 RP','BONUS RP'];
  for(let i=0;i<88;i++){
   const positive=i<24,j=i%4,size=[19,27,32,37][j],w=1280,h=720;
   const value=[194,249,104,44,-44,-14,111,142][Math.floor(i/4)%8];
   const label=positive?['总计 RP','淨 RP','TOTAL RP','本局 RP','NET RP','净 RP'][Math.floor(i/4)]:
    i<76?headings[Math.floor((i-24)/4)]:'TOTAL RP';
   const text=i<76?(value>0?'+':'')+value:['+1厶1','•44','ENTRY COST -44'][Math.floor((i-76)/4)];
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const g=cv.getContext('2d',{alpha:false});
   g.fillStyle=j===1?'#e6e3df':'#171927';g.fillRect(0,0,w,h);
   g.fillStyle=j===1?'#141212':'#fefefe';
   g.font=(j===3?'bold ':'')+size+'px "'+['Microsoft YaHei UI','Segoe UI','Bahnschrift','Arial'][j]+'"';
   g.fillText('MATCH SUMMARY',300,100);g.fillText('SQUAD PLACED #9',300,185);
   g.fillText(label,300,386);g.fillText(text,300,386+Math.round(1.70*size));
   const lines=await api('ocr',{image:cv.toDataURL('image/jpeg',.88).split(',')[1]});
   const raw=parseLines(lines),actual=evaluateFrame({width:w,height:h,lines},opt)?.rp??raw.data.rp??null;
   if(raw.explicitRP&&lines.some(l=>l.below!=null))check.unsafe++;
   if(positive){
    check.valid++;
    if(actual===value)check.hits++;else if(actual==null)check.blank++;else check.wrong++;
   }else{check.invalid++;if(actual!=null)check.falsePos++}
   if(actual!=null&&(!positive||actual!==value))await log('UNEXPECTED '+JSON.stringify({i,label,text,actual}));
   cv.width=cv.height=1;
  }
  await log('SPLITGUARD '+JSON.stringify(check));
  if(check.hits<16||check.wrong||check.falsePos||check.unsafe)throw Error('split label or digit not verified');

  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

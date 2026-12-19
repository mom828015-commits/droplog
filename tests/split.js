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
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

(async()=>{
 const trace=line=>api('trace',{line});
 const settings={position:'auto',mode:'排位',legend:'',nickname:'ScreenTest',verify:true};
 let seed=372691,random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const sizes=[[1280,720],[1600,900],[1920,1080],[1920,1200],[1440,1080],[2560,1080],[2560,1440],[1366,768]];
 const texts=[
 ['RANKED LEAGUES','XP EARNED','Bonus XP','Time Survived'],
 ['MATCHMAKING','Cost of Entry','KILL RP','RP BREAKDOWN'],
 ['RANKED','COMBAT RP TOTAL','Cost of Entry','BONUS RP'],
 ['RANKED','LP EARNED','Ranked Leagues','Daily Challenges'],
 ['排位赛','经验值','每日挑战','通行证等级'],
 ['RANKED','ENTRY COST','RP Breakdown','Cost of Entry'],
 ['RANKED','POINTS EARNED','RANK PROGRESS','NEXT RANK'],
 ['RANKED','Ranked Points Earned','Combat RP Total','MATCH PLACEMENT']
 ];
 try{
  await ready;$('#launch')?.remove();go(0);
  let count=0,blank=0,wrong=0,bad=0,negative=0,seen=0;
  for(let k=0;k<104;k++){
   const ix=k%sizes.length,[w,h]=sizes[ix];
   const positive=k>=32,reason=k%8;
   const val=positive?Math.round(random()*411)-99:-42;
   const sign=(val>0?'+':'')+val;
   const [lbl,caption,lo,hi]=texts[positive?7:reason];
   const c=document.createElement('canvas');c.width=w;c.height=h;
   const g=c.getContext('2d',{alpha:false});
   const gradient=g.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'rgb(11,14,32)');gradient.addColorStop(1,'rgb(68,37,44)');
   g.fillStyle=gradient;g.fillRect(0,0,w,h);
   const x=.443+(random()-.5)*.008,y=.248+(random()-.5)*.029;
   const font=['"Segoe UI"','Arial','"Microsoft YaHei UI"','"Bahnschrift"'][Math.floor(random()*4)];
   const draw=(s,x,y,r,b='bold',color='white')=>{g.font=b+' '+Math.round(h*r)+'px '+font;g.fillStyle=color;g.fillText(s,x*w,y*h)};
   draw('MATCH SUMMARY',.04,.061,.03);draw(lbl,.369,.161,.019);
   draw('EXPERIENCE',.46,.056,.018);draw('PASSES',.62,.056,.017);
   draw(sign,x,y,.030+random()*.008,k%5===1?'normal':'bold',k%3===0?'#d9dedc':'#fff');
   if(!positive&&reason===7){g.fillStyle='#262437';g.fillRect((x+.012)*w,(y-.046)*h,w*.08,.063*h)}
   draw(caption,x,y+.031,.017);draw('0 RP                420 RP           1000 RP',.399,.341,.016);
   draw(lo,.041,.475,.024);draw(hi,.704,.475,.024);
   draw('Entry Cost     -71 RP',.697,.732,.018);
   const lines=await api('ocr',{image:c.toDataURL('image/jpeg',.74+random()*.24).split(',')[1]});
   const got=evaluateFrame({width:w,height:h,lines},settings)?.rp??null;
   const kind=(positive?(got==null?'MISS':got===val?'OK':'WRONG'):got==null?'BLOCK':'FALSE');
   if(positive){count++;if(got==null)blank++;else if(got===val)seen++;else wrong++}
   else{negative++;if(got!=null)bad++}
   if(!['OK','BLOCK'].includes(kind))await trace(kind+' '+JSON.stringify({k,reason,font,w,h,val,got,card:lines[0]?.card,labels:lines.map(l=>l.text.replace(/\s/g,'')).join('|')}));
  }
  await trace('BLIND '+JSON.stringify({count,seen,wrong,blank,negative,bad}));
  if(wrong||bad||blank)throw Error('discrepancy in scores');
  await trace('PASS');
 }catch(e){await trace('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

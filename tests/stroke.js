(async()=>{
 const log=line=>api('trace',{line}),opt={nickname:'Anon',position:'auto',mode:'排位',legend:'',verify:true};
 try{
  await ready;$('#launch')?.remove();go(0);
  const dims=[[1280,720],[1920,1080],[1440,1080],[1600,900],[1920,1200],[2560,1080]];
  const labels=['RP CHANGE','NET RP','本局 RP','总计 RP','總計 RP','TOTAL RP'];
  let seen=0,positive=0,wrong=0,blank=0,negative=0,accepted=0;
  for(let i=0;i<144;i++){
   const j=i%6,[w,h]=dims[(Math.floor(i/6)+j*3)%6],f=Math.floor(i/36),valid=f<2;
   const mark=['-','+','·','•'][f],v=11+(i*71%123);
   const black=i%7===3||i%11===4;
   const cv=document.createElement('canvas');cv.width=w;cv.height=h;
   const g=cv.getContext('2d',{alpha:false});
   g.fillStyle=black?'#f8f5ed':'#151519';g.fillRect(0,0,w,h);
   g.fillStyle=black?'#151519':'#f4f4f2';g.font=(i%4===2?'bold ':'')+Math.round(h*.039)+'px "'+['Segoe UI','Microsoft YaHei UI','Arial'][i%3]+'"';
   const put=(txt,top)=>g.fillText(txt,Math.round(w*.21),Math.round(h*top));
   put('MATCH SUMMARY',.14);put('SQUAD PLACED #12',.225);put('KILLS 3',.31);put('ASSISTS 0',.395);put('DAMAGE 1567',.48);
   const fee=f===3&&Math.floor(i/6)%2===1;
   put((fee?'ENTRY COST':labels[j])+'   '+(fee?'-':mark)+v,.61);
   const lines=await api('ocr',{image:cv.toDataURL('image/jpeg',.72+.04*(i%7)).split(',')[1]});
   const raw={width:w,height:h,lines};const hit=evaluateFrame(raw,opt),got=hit?.rp??parseLines(lines).data.rp??null;
   const ok=valid?got===(f?v:-v):got==null;
   if(valid){positive++;if(ok)seen++;else if(got==null)blank++;else wrong++}else{negative++;if(!ok)accepted++}
   if(!ok)await log((valid?'MISREAD ':'FALSE ')+JSON.stringify({i,w,h,label:fee?'fee':labels[j],mark,v,got,line:lines.filter(l=>l.y>h*.52)}));
   cv.width=cv.height=1;
  }
  await log('STROKE '+JSON.stringify({positive,seen,wrong,blank,negative,accepted}));
  if(wrong||accepted||seen<positive*.65)throw Error('Check inline totals');
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

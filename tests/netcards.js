(async()=>{
 const log=line=>api('trace',{line:String(line)}),opt={nickname:'',position:'auto',mode:modes[0]};
 try{
  await ready;flightFx.halt?.(false);
  const caps=['净 RP','总计 RP','TOTAL RP','本局 RP','本局得分'];
  const scenarios=['+128','-48','−48','·48','•48','48','-48'];
  let correct=0,wrong=0,missing=0,rejected=0,falseScore=0;
  let layouts=[];
  for(let group=0;group<3;group++){
   const stats={};
   for (let head of caps){
    for(let i=0;i<scenarios.length;i++){
     for(let layout=0;layout<2;layout++){
      const value=scenarios[i],label=i===6?'入场费':head;
      const want=i<3?(i? -48:128):null;
      const c=document.createElement('canvas');c.width=720;c.height=320;
      const g=c.getContext('2d'),light=group===1;
      g.fillStyle=light?'#fbefe1':'#161c29';g.fillRect(0,0,720,320);
      if(group){g.translate(360,160);g.rotate((layout===1?1:-1)*(group===1?.03:.042));g.translate(-360,-160)}
      g.fillStyle=light?'#393c47':'#bbbcc6';g.font='34px Microsoft YaHei';g.fillText('排名得分',48,64);
      g.fillStyle=light?'#12141a':'#fff';g.font='bold 54px Microsoft YaHei';
      if(layout){g.fillText(label,48,152);g.font='bold 74px Arial';g.fillText(value+' RP',48,256)}
      else g.fillText(label+'  '+value+' RP',48,196);
      const lines=await api('ocr',{image:(group===2?c.toDataURL('image/jpeg',.8):c.toDataURL()).split(',')[1]});
      const got=evaluateFrame({width:c.width,height:c.height,lines},opt)?.rp??null;
      const cat=i===6?'fee':value;
      const stat=(stats[cat]??= {correct:0,miss:0,falseScore:0,wrong:0});
      if(want===got){
       stat.correct++;if(want==null)rejected++;else correct++;
      }else{
       if(got==null){missing++;stat.miss++}else if(want==null){falseScore++;stat.falseScore++}else{stat.wrong++;wrong++}
       await log((got==null?'MISS ':'ERROR ')+JSON.stringify({group,label,value,layout,got,lines:lines.map(l=>l.text+' '+l.dash)}));
      }
      c.width=c.height=1;
     }
    }
   }
   layouts.push(stats);await log('GROUP '+group+' '+JSON.stringify(stats));
  }
  await log('NETCARDS '+JSON.stringify({correct,missing,wrong,rejected,falseScore}));
  if(wrong||falseScore||correct<65)throw Error('Net score validation failed');
  await log('PASS');
 }catch(e){await log(String(e)+' '+e.stack)}
 await api('finish');
})();

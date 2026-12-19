(async()=>{
 const log=line=>api('trace',{line});
 try{
  await ready;$('#launch')?.remove();go(0);
  const opts={position:'auto',nickname:'Test',verify:true,mode:'排位',legend:''};
  let correct=0,blank=0,wrong=0,i=0,read=[],twice=0;
  const dims=[[1152,864],[1600,900],[1920,1200],[2304,1296],[3440,1440],[1920,1080]];
  for(const [w,h] of dims){
   for(const rp of [0,2,6,29,88,96,151,308,-14,-28,-32,-46,-50,-61,-72,-90]){
    const cn=i%3===0,lang=i%3;
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const g=c.getContext('2d',{alpha:false});
    const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#0d0f23');grad.addColorStop(1,'#5c1a0f');g.fillStyle=grad;g.fillRect(0,0,w,h);
    const draw=(s,x,y,size)=>{g.font='bold '+Math.round(h*size*(.93+(i%6)*.022))+'px '+(cn?'"Microsoft YaHei UI"':lang===1?'Arial':'"Segoe UI"');g.fillStyle='#fff';g.fillText(s,x*w,y*h)};
    draw(cn?'比赛总结':'MATCH SUMMARY',.035,.057,.031);
    draw(cn?'排位赛':'RANKED',.457,.138,.022);
    draw((rp>0?'+':'')+rp,.445,.242+(i%5)*.002,.034);
    draw(cn?'获得的排位积分':'Ranked Points Earned',.443,.27,.018);
    draw('0 RP                 110 RP                   1000 RP',.382,.327,.018);
    draw(cn?'战斗积分':'Combat RP Total',.034,.484,.022);
    draw('120 RP',.209,.484,.019);
    draw(cn?'击杀  2  60 RP':'Kills 2   60 RP',.034,.692,.017);
    draw(cn?'对局排名':'MATCH PLACEMENT',.698,.484,.022);
    draw(cn?'入场费  -65 RP':'Cost of Entry  -65 RP',.698,.693,.017);
    const t=performance.now(),lines=await api('ocr',{image:c.toDataURL('image/jpeg',.78+(i%4)*.045).split(',')[1]});
    const ms=Math.round(performance.now()-t);
    const d=evaluateFrame({width:w,height:h,lines},opts);const got=d?.rp;
    read.push(ms);
    if(got===rp)correct++;else{if(got==null)blank++;else wrong++;
      await log('MISS '+JSON.stringify({i,w,h,lang,rp,got,card:lines[0]?.card,words:lines.map(l=>l.text).join('|')}))}
    if(lines[0]?.card===rp)twice++;
    i++;
   }
  }
  read.sort((a,b)=>a-b);
  await log('COUNT '+JSON.stringify({i,correct,blank,wrong,twice,median:read[Math.floor(i/2)],max:read.at(-1)}));
  if(wrong||blank)throw Error('wrong score '+wrong+' missing '+blank);
  await log('PASS');
 }catch(e){await log('ERROR '+e+' '+e.stack)}
 await api('finish');
})();

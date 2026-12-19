(async()=>{
 const trace=line=>api('trace',{line});
 const test=async(ok,label)=>{if(!ok)throw Error(label);await trace('ok '+label)};
 const edit=(key,value,type='input')=>{
  const t=$('#'+key);t.value=value;t.dispatchEvent(new Event(type,{bubbles:true}));
 };
 const rejected=async f=>{try{await f()}catch{return true}return false};
 try{
  await ready;$('#launch')?.remove();
  await test(!real&&!watch.live&&!await api('liveAccess')&&!sessionState.armed,'restart without permissions');
  if(!users.list.length){
   await chooseProfile('register',{platform:'PC',kind:'name',player:'MorningStar'});
   await test(users.active>0&&memo.enabled,'local account and history enabled');
   go(2);edit('fmode','排位','change');await Promise.resolve();
   record();edit('kills','0');edit('assists','4');edit('damage','941');edit('note','do not persist');shut();
   await test(!JSON.stringify(memo.state).includes('persist')&&memoDraft().numbers[4]===941,'draft numbers without notes');
   await test(!db.rows.length&&memo.state.page[0]===2,'draft excluded from statistics');
   await trace('START 1');
  }else{
   await test(tab===2&&filters.mode==='排位'&&memoDraft()?.numbers[1]===0,'page, filter and draft across restart');
   memoFill();await test(get('assists')==='4'&&get('note')==='','resume without note');shut();
   const slot=users.active,epoch=memo.epoch;
   await chooseProfile('register',{platform:'PC',kind:'name',player:'EveningStar'});
   await test(tab===0&&!memoDraft()&&!filters.mode,'fresh second account');
   await chooseProfile('switch',{slot});
   await test(tab===2&&memoDraft()?.numbers[4]===941,'return to first account');
   await test(await rejected(()=>api('rememberView',{slot,epoch,state:{page:[3]}})),'stale request rejected');
   await test(await rejected(()=>api('rememberView',{slot,epoch:memo.epoch,state:{bad:[3]}})),'unknown fields rejected');
   await memoSetEnabled(false);shut();go(3);go(0);
   await test(!memoDraft()&&!memo.enabled&&$('#memoStrip').hidden,'history disabled and erased');
   await trace('START 2');
  }
  await trace('PASS');
 }catch(err){await trace('ERROR '+String(err)+' '+err.stack)}
 await api('finish');
})();

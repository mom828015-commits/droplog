const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'src')
const read=n=>fs.readFileSync(fs.existsSync(path.join(root,'.public',n+'.js'))?path.join(root,'.public',n+'.js'):path.join(root,n+'.js'),'utf8')
for(const n of fs.readdirSync(path.join(root,'.public'))){new vm.Script(read(n.slice(0,-3)),{filename:n})}
for(const file of fs.readdirSync(root).filter(n=>n.endsWith('.js')))new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file})
const source=['model','rankhud','atlasData','atlas','ringData','ringChecks','rings','ringPlot','ringVision','ringPlan','dropData','drop','dropScan','paper','navigator','duet','fairplay'].map(read).join('\n')
const input={window:{chrome:{webview:{addEventListener(){}}},addEventListener(){}},document:{addEventListener(){}},clearInterval(){},onDeskPresence(){},console,assert,trace:[],view:{innerHTML:''},tab:0,icon:()=>'',btn:()=>'',toast(m){input.trace.push(m)},$:()=>({replaceChildren(){},textContent:''}),modal:{open:false,addEventListener(){}},db:{cfg:{},rows:[]}}
vm.runInNewContext(source+'\n'+`
(async()=>{
const label=(text,x,y,h=20)=>({text,x,y,h,right:x+120});
const panel=[label('排位',700,170),label('经验值',910,102),label('赢得的排位点数',850,265),label('定级 RP 总计',1280,600),label('参赛花费 -48 RP',1260,720)];
for(const rp of [-73,0,99,301]){
 const source=[...panel,label(rp>0?'+'+rp:String(rp),850,233,26)];
 assert.equal(parseLines(source).data.rp,rp);
 assert.equal(parseLines([...source,label('商店',45,12)]).data.rp,undefined);
}
assert.equal(parseLines([...panel,label('0',802,235,17)]).data.rp,undefined);
assert.equal(parseLines(panel).data.rp,undefined);
assert.equal(squadNumber([{text:'19 剩余小队数量'}]),19);
assert.equal(squadNumber([{text:'9 SQUADS LEFT'},{text:'20 SQUADS LEFT'}]),null);
const demoDraft={key:'round_123_9',rp:-31,from:Date.now()-1000,at:Date.now(),link:'',squads:13},state={};
rankDraftConfig({rankDrafts:[demoDraft]},state);
assert.equal(state.rankDrafts[0].rp,-31);
assert.throws(()=>rankDraftConfig({rankDrafts:[demoDraft,demoDraft]},{}));
console.log('PASS rank summary tabs, ambiguous scores, squad counter and draft validation');
assert.equal(ringData.length,0);assert.equal(dropData.every(d=>!d.evo.length),true);
const sample={ringLog:[{game:17,step:2,hint:false,x:200,y:200,at:Date.now()}]},out={};
ringConfig(sample,out);assert.deepEqual(out,sample);db.cfg=out;
assert.throws(()=>ringConfig({ringLog:[{...sample.ringLog[0],x:-1}]},{}))
assert.equal(navMistakes().length,0);assert.equal(navIdea({checkList:[],period:[]})[3],'new')
for(const state of [null,true,false]){
 gamePresent=state
 for(const which of [9,13]){
  tab=which;view.innerHTML='';(which===9?ringPage:dropPage)()
  assert(view.innerHTML.includes(state===false?'mapDataMissing':'reviewPause'))
 }
 trace.length=0
 tab=9;await ringAction('ring-auto');await loadRingImage({},true);duetStart(false);duetDialog();navStart(false);atlasAction('ring-open',0)
 tab=13;await dropImport({});paperOpen(1);await dropAction('dz-shot')
 assert.equal(trace.length,9)
 assert(trace.every(s=>s.includes(state===null?'无法确认':state?'退出 Apex':'开源构建')))
}
console.log('PASS syntax, empty assets, old profile validation, map tabs, 9 shortcuts and 3 fair-play states');
})()`,input)

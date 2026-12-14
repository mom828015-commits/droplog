const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname,'src')
const read=n=>fs.readFileSync(fs.existsSync(path.join(root,'.public',n+'.js'))?path.join(root,'.public',n+'.js'):path.join(root,n+'.js'),'utf8')
for(const n of fs.readdirSync(path.join(root,'.public'))){new vm.Script(read(n.slice(0,-3)),{filename:n})}
for(const file of fs.readdirSync(root).filter(n=>n.endsWith('.js')))new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file})
const source=['model','atlasData','atlas','ringData','ringChecks','rings','ringPlot','ringVision','ringPlan','dropData','drop','dropScan','paper','navigator','duet','fairplay'].map(read).join('\n')
const input={window:{chrome:{webview:{addEventListener(){}}},addEventListener(){}},document:{addEventListener(){}},clearInterval(){},onDeskPresence(){},console,assert,trace:[],view:{innerHTML:''},tab:0,icon:()=>'',btn:()=>'',toast(m){input.trace.push(m)},$:()=>({replaceChildren(){},textContent:''}),modal:{open:false,addEventListener(){}},db:{cfg:{},rows:[]}}
vm.runInNewContext(source+'\n'+`
(async()=>{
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


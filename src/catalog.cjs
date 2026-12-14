/* Rebuild the companion reference database with Node 24. No network required. */
const {DatabaseSync}=require('node:sqlite');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(path.join(__dirname,'model.js'),'utf8');
const {legends,maps,roles,modes,english,presets,expires,mixMaps,mixItems}=vm.runInNewContext(code+'\n;({legends,maps,roles,modes,english,presets,expires,mixMaps,mixItems})');
const file=path.join(__dirname,'..','S31.sqlite3');
if(fs.existsSync(file))throw new Error('S31.sqlite3 already exists. Choose an empty output directory.');
const db=new DatabaseSync(file);
db.exec(`BEGIN;
CREATE TABLE legends(name_zh TEXT PRIMARY KEY, name_en TEXT NOT NULL UNIQUE, role_zh TEXT NOT NULL, team_tip TEXT NOT NULL);
CREATE TABLE maps(name_zh TEXT PRIMARY KEY, name_en TEXT NOT NULL UNIQUE);
CREATE TABLE schedule(mode TEXT NOT NULL, position INTEGER NOT NULL, map TEXT REFERENCES maps(name_zh), duration_minutes INTEGER NOT NULL, cycle_anchor_utc TEXT NOT NULL, estimate_cutoff_utc TEXT NOT NULL, PRIMARY KEY(mode,position));
CREATE TABLE sources(label TEXT PRIMARY KEY, url TEXT NOT NULL, checked_on TEXT NOT NULL);`);
const addLegend=db.prepare('INSERT INTO legends VALUES (?,?,?,?)');
for(const [cn,en,role,tip] of legends)addLegend.run(cn,en,roles[role],tip);
const addMap=db.prepare('INSERT INTO maps VALUES (?,?)');
maps.forEach((m,i)=>addMap.run(m,english[i]));
mixMaps.forEach((m,i)=>addMap.run(m,mixItems[i][3]));
const addSlot=db.prepare('INSERT INTO schedule VALUES (?,?,?,?,?,?)');
presets.forEach((s,i)=>s.order.forEach((m,k)=>addSlot.run(modes[i],k+1,m,s.mins,new Date(s.start).toISOString(),new Date(expires).toISOString())));
const addSource=db.prepare('INSERT INTO sources VALUES (?,?,?)');
const links=[...new Set(fs.readFileSync(path.join(__dirname,'App.cs'),'utf8').match(/https:\/\/[^"]+/g))]
 .filter(url=>new URL(url).hostname!=='maps.droplog.invalid');
const labels=['EA 赛季公告','EA 传奇指南','EA 排位规则','ApexDB 排期','排位轮换','匹配轮换','Pley 时间表','简中名称与 S31 职业','S31 赛季参考','S31 赛段参考','ALGS 圈型研究资料','ALS 猜圈练习','ALS 实图与地点','PLB_258 电力区','PLB_258 残月','PLB_258 奥林匹斯','Apex Legends Status','ALS 开发者门户','ABT 接口说明','ALS 接口说明','EA 游戏规则'];
if(links.length!==labels.length)throw new Error('Check reference URLs and labels before exporting');
links.forEach((s,i)=>addSource.run(labels[i],s,'2026-12-12'));
addSource.run('外卡轮换','https://apexlegendsstatus.com/current-map/wildcard/pubs','2026-12-13');
addSource.run('混合模式轮换','https://apexlegendsstatus.com/current-map/mixtape/pubs','2026-12-13');
addSource.run('人机轮换与赛季排期','https://tools.skycraft.cn/apex/en-US/maprotation','2026-12-13');
const ringData=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'ringData.js'),'utf8')+'\n;ringData');
db.exec('CREATE TABLE study_rings(game_no INTEGER, match_id TEXT NOT NULL, map TEXT REFERENCES maps(name_zh), stage INTEGER NOT NULL, x INTEGER, y INTEGER, radius INTEGER, PRIMARY KEY(game_no,stage))');
const addRing=db.prepare('INSERT INTO study_rings VALUES(?,?,?,?,?,?,?)');
ringData.forEach(([m,id,...rings],i)=>rings.forEach((p,j)=>{if(p)addRing.run(i+1,id,maps[m],j+1,...p)}));
const atlasData=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'atlasData.js'),'utf8')+'\n;atlasData');
db.exec('CREATE TABLE atlas_locations(map TEXT REFERENCES maps(name_zh),category TEXT,name_zh TEXT,name_en TEXT,x INTEGER,y INTEGER)');
const addMark=db.prepare('INSERT INTO atlas_locations VALUES(?,?,?,?,?,?)');
atlasData.forEach(({places,consoles},i)=>{
 places.forEach(([x,y,cn,en])=>addMark.run(maps[i],'place',cn,en,x,y));
 consoles.forEach(([x,y])=>addMark.run(maps[i],'ring_console',null,null,x,y));
});
const dropData=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'dropData.js'),'utf8')+'\n;dropData');
const refs=[
 ['风暴点分配池调整','https://steamcommunity.com/games/1172470/announcements/detail/507357499795439623'],
 ['风暴点分配图','https://x.com/ApexLiveComms/status/2037336946305892466'],
 ['EA 落点制与进化收割器调整','https://www.ea.com/games/apex-legends/apex-legends/news/showdown-patch-notes'],
 ['SenseOS 地标','https://senseos.gg/wiki/apex-legends/interactive-map/'],
 ['风暴点社区范围','https://www.reddit.com/r/apexlegends/comments/1sbqewi/evo_harvester_on_storm_point/'],
 ['电力区域 TheGr33nB3an 样本','https://pbs.twimg.com/media/GzZw1tcWkAAE-Cq.jpg'],
 ['残月 Kikurage 样本','https://note.com/kikurage_gamiing/n/n47579b9ddc6c'],
 ['世界尽头社区范围','https://www.reddit.com/r/apexlegends/comments/1x83my8/unfair_evo_harvester_placement_in_ranked/'],
 ['奥林匹斯局部截图','https://i.redd.it/pbl4gris7zvh1.jpeg']
];
for(const ref of refs)addSource.run(...ref,'2026-12-13');
for(const [name,url] of dropData.flatMap(d=>d.refs)){
 const prior=db.prepare('SELECT url FROM sources WHERE label=?').get(name);
 if(!prior)addSource.run(name,url,'2026-12-13');
 else if(prior.url!==url)throw Error('Conflicting source '+name);
}
db.exec(`CREATE TABLE drop_places(map TEXT REFERENCES maps(name_zh),id INTEGER,name_zh TEXT,name_en TEXT,x INTEGER,y INTEGER,extended INTEGER NOT NULL,PRIMARY KEY(map,id));
CREATE TABLE drop_routes(map TEXT,origin INTEGER,destination INTEGER,via_name TEXT NOT NULL,via_xy_json TEXT NOT NULL,PRIMARY KEY(map,origin,destination),FOREIGN KEY(map,origin) REFERENCES drop_places(map,id),FOREIGN KEY(map,destination) REFERENCES drop_places(map,id));
CREATE TABLE evo_reference(map TEXT REFERENCES maps(name_zh),kind TEXT CHECK(kind IN ('historical','reported_area')),x INTEGER,y INTEGER,area_name TEXT,source TEXT REFERENCES sources(label),PRIMARY KEY(map,kind,x,y));
CREATE TABLE evo_sources(map TEXT,kind TEXT,x INTEGER,y INTEGER,source TEXT REFERENCES sources(label),PRIMARY KEY(map,kind,x,y,source),FOREIGN KEY(map,kind,x,y) REFERENCES evo_reference(map,kind,x,y));
CREATE TABLE drop_boundaries(map TEXT,id INTEGER,vertices_xy_json TEXT NOT NULL,source TEXT REFERENCES sources(label),PRIMARY KEY(map,id),FOREIGN KEY(map,id) REFERENCES drop_places(map,id));`);
const place=db.prepare('INSERT INTO drop_places VALUES(?,?,?,?,?,?,?)');
const route=db.prepare('INSERT INTO drop_routes VALUES(?,?,?,?,?)');
const resource=db.prepare('INSERT INTO evo_reference VALUES(?,?,?,?,?,?)');
const evidence=db.prepare('INSERT INTO evo_sources VALUES(?,?,?,?,?)');
const boundary=db.prepare('INSERT INTO drop_boundaries VALUES(?,?,?,?)');
dropData.forEach(({extra,landmarks,routes,evo,zones,refs:local,origins,borders},i)=>{
 const map=maps[i];
 atlasData[i].places.concat(extra).forEach(([x,y,cn,en],id)=>place.run(map,id,cn,en,x,y,Number(landmarks.includes(id))));
 for(const [a,b,name,via] of routes)route.run(map,a,b,name,JSON.stringify(via));
 borders.forEach((points,id)=>boundary.run(map,id,JSON.stringify(points),'ALS 实图与地点'));
 evo.forEach(([x,y],id)=>{
  const labels=origins[id].map(index=>local[index][0]);
  resource.run(map,'historical',x,y,null,labels[0]);
  for(const label of labels)evidence.run(map,'historical',x,y,label);
 });
 for(const [x,y,label] of zones){
  const source=refs[i===0?4:7][0];
  resource.run(map,'reported_area',x,y,label,source);
  evidence.run(map,'reported_area',x,y,source);
 }
});
if(db.prepare('PRAGMA foreign_key_check').get())throw Error('Broken catalog reference');
db.exec('COMMIT;');
console.log(db.prepare('PRAGMA integrity_check').get(),db.prepare('SELECT role_zh,count(*) AS total FROM legends GROUP BY role_zh').all());
db.close();


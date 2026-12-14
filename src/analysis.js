function plot(rows){
 const key=metric?'damage':'rp',a=rows.filter(r=>r[key]!=null).slice(0,30).reverse();
 if(!a.length)return empty(metric?'还没有伤害数据':'还没有排位净分','记录对局后，这里会显示最近 30 局有效数据。',btn('new','记一局','plus','soft sm'));
 let total=0;
 const vals=a.map(r=>metric?r.damage:total+=r.rp);
 if(!metric)vals.unshift(0);
 const low=Math.min(...vals,0),high=Math.max(...vals,1),range=high-low;
 const X=i=>60+620*i/Math.max(1,vals.length-1),Y=v=>152-130*(v-low)/range;
 const pts=vals.map((v,i)=>X(i)+','+Y(v)).join(' ');
 return `<div class="chart"><svg viewBox="0 0 730 190" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#ff4355" stop-opacity=".27"/><stop offset="1" stop-color="#ff4355" stop-opacity="0"/></linearGradient></defs>
 ${[0,.5,1].map(f=>`<path d="M60 ${Y(low+range*f)}h620" stroke="#313949" stroke-dasharray="4 4"/><text x="48" y="${Y(low+range*f)+4}" text-anchor="end">${Math.round(low+range*f)}</text>`).join('')}
 <path d="M60 152 L${pts} L${X(vals.length-1)} 152 Z" fill="url(#fill)"/><path d="M60 ${Y(0)}h620" stroke="#536077"/>
 <polyline fill="none" points="${pts}" stroke="#ff4355" stroke-linejoin="round" stroke-width="2.6"/>
 ${vals.map((v,i)=>{const r=a[i-(metric?0:1)];return `<circle ${r?`data-act="desk-digest" data-v="${r.id}" tabindex="0" role="button" aria-label="${fmt(r.at)} ${esc(r.legend)} ${metric?v+' 伤害':signed(r.rp)+' RP'}"`:''} cx="${X(i)}" cy="${Y(v)}" r="3.7" fill="#ff9099" stroke="#181924"><title>${r?fmt(r.at)+' · '+r.legend+' · '+r.map+'　'+(metric?v+' 伤害':'本局 '+signed(r.rp)+' / 累计 '+signed(v)+' RP'):'起点'}</title></circle>`}).join('')}
 <text x="60" y="177">${fmt(a[0].at)}</text><text x="680" y="177" text-anchor="end">${fmt(a.at(-1).at)}</text></svg></div><p class="hint">${metric?'每个点代表单局伤害。':'以 0 为起点累加每局净 RP，不代表账号总分。'}图中共 ${a.length} 局，点击圆点打开那一局。</p>`;
}
function groupTable(rows,key,title){
 const groups=group(rows,key);
 return `<div class="panel"><h2>${title}</h2><div class="scroll top"><table><thead><tr><th>名称</th><th>场次</th><th>前五率</th><th>场均伤害</th><th>场均 RP</th></tr></thead><tbody>
 ${groups.map(g=>`<tr class="trow" data-act="drill" data-v="${key}|${g.label}"><td>${g.label}</td><td>${g.n}</td><td>${pct(g.rate)}</td><td>${nfmt(g.damage)}</td><td title="已记录净 RP 的排位共 ${g.ranked} 局">${amount(g.avg)}</td></tr>`).join('')}</tbody></table></div>${groups.length?'':'<p class="hint top">暂无数据</p>'}</div>`;
}
function insights(){
 const source=filtered(analysis),now=Date.now(),rows=source.filter(r=>!r.review&&r.at<=now);
 const labels=group(rows,'tag');
 const best=['legend','map'].map(k=>group(rows,k).filter(g=>g.label!=='待确认'&&g.ranked>=3).sort((a,b)=>b.avg-a.avg)[0]).filter(Boolean);
 view.innerHTML=`<div class="panel">${filterBar(analysis,'analysis')}</div>${stats(rows)}${source.length===rows.length?"":"<div class=\"navNote\">统计和走势已排除 "+(source.length-rows.length)+" 局待核对或时间异常的对局。展开加减分明细可以查看原始记录。</div>"}
 <div class="split deskTrendRow"><div class="panel"><div class="between wrap"><h2>近期走势</h2>${segment('metric',['累计净 RP','伤害'],metric)}</div>${plot(rows)}</div>${db.cfg.plan?planCard():lossPanel(rows)}</div>${rpAnalysis(source)}${db.cfg.plan&&lossProfile(rows).total?lossPanel(rows):''}${dailyCard(rows)}
 <div class="panel"><div class="between"><h2>复盘线索</h2><small class="muted">点击标签或下方表格查看对局</small></div>
 <p class="hint top">${best.length?'已记净分至少 3 局的分组中，场均 RP 最高的是 '+best.map(g=>g.label+'（'+g.ranked+' 局，场均 '+signed(+g.avg.toFixed(1))+'）').join('、')+'。小样本仅供回看。':'同一传奇或地图记满 3 局排位净分后，这里会对比各组表现。'}</p>
 <div class="row wrap top">${labels.length?labels.map(g=>btn('drill',g.label+' · '+g.n+' 局','','soft sm','tag|'+g.label)).join(''):'<span class="muted small">记录时选一个复盘标签，就能在此查看出现次数。</span>'}</div></div>
 <div class="twocol">${groupTable(rows,'legend','传奇表现')}${groupTable(rows,'map','地图表现')}</div>`;
}
function shortlist(){
 return legends.filter(([n,en,r])=>(!focusRole||roles[r]===focusRole)&&(!onlyFav||db.cfg.fav?.includes(n))&&(!search||(n+' '+en).toLowerCase().includes(search.trim().toLowerCase())));
}
function legendList(){
 const list=shortlist();
 $('#legendCards').innerHTML=list.map(([n,en,r,t])=>{
 const star=db.cfg.fav?.includes(n);
 return `<div class="panel legend"><div class="between"><div class="row"><div class="lgmark" style="background:${colors[r]}1c;color:${colors[r]}">${icon(['bolt','compass','target','heart','shield'][r],21)}</div><div><h3>${n}</h3><div class="eyebrow">${en.toUpperCase()}</div></div></div>
 <button class="icon ${star?'star':''}" data-act="star" data-v="${n}" title="${star?'取消收藏':'加入常用'}">${icon('star',17,star?'currentColor':'none')}</button></div>
 <span class="pill" style="color:${colors[r]};background:${colors[r]}15">${roles[r]}</span><p>${t}</p></div>`;
 }).join('')||'<div class="muted">当前条件下没有传奇。</div>';
 $('#total').textContent=list.length+' 位';
}
function handbook(){
 view.innerHTML=`<div class="panel"><div class="filter"><input id="search" placeholder="搜索中文或英文名" value="${esc(search)}" maxlength="55">${select('role',roles,focusRole,'全部定位')}${btn('onlyFav','仅看常用','star',onlyFav?'soft accent':'soft')}${btn('pick','随机选一位','shuffle','soft')}</div>
 <div class="between top"><div class="hint">点星标加入常用，记录对局时会排在前面。定位参考 S31 名单，配合提示为自编。</div><b class="nowrap" id="total"></b></div></div><div class="legendGrid" id="legendCards"></div>`;
 legendList();
}
function settings(){
 view.innerHTML=`<div class="panel stack"><div class="between wrap"><h2>${icon('data')}个人数据库</h2><span class="pill positive">${db.rows.length} 局 · ${real?'演示中':'SQLite'}</span></div>
 <div class="hint">当前档案位置　%LOCALAPPDATA%\\DroplogApex-Beta\\${users.active?"player-"+users.active+".sqlite3":"matches.sqlite3"}<br>不连接 EA 账号，不读取游戏进程。识别截图仅在本机处理。手动开启录像后，视频与封面单独保存在本机。每个档案单独导出 JSON 备份，CSV 用于表格分析。</div>
 <div class="row wrap">${real?'':btn('backup','导出备份','download')+btn('restore','合并备份','upload')+btn('csv','全部 CSV','download')+btn('folder','打开文件夹','folder','text')}${btn('demo',real?'退出演示':'查看演示','trend','text')}</div></div>
 <div class="panel stack"><h2>数据来源与时效</h2>
 <p class="hint">排位、匹配、外卡、混合模式和人机排期取自 Apex Legends Status 与 Skycraft。赛季编号和倒计时可随公开数据更新。S31 离线预设在 2027-01-05 18:00 UTC 停用。地图图片、传奇和训练题库按内置版本提供。以下链接会在外部浏览器打开。</p>
 <div class="row wrap">${['S31 公告','EA 传奇指南','EA 排位规则','ApexDB 排期','排位轮换','匹配轮换','Pley 时间表','传奇简中名'].map((s,i)=>btn('link',s,'link','soft sm',i)).join('')}</div></div>
 <div class="panel stack"><h2>操作提示</h2><div class="hint">Ctrl + K　查找功能　　 Ctrl + N　新建对局　　 Ctrl + V　粘贴截图　　 Esc　关闭弹窗<br>只填已知数据即可，留空的数值不参加对应均值。排位分按结算页显示的单局净变化记录，掉分时请填负数。所有日期均按本地时间显示。</div><div class="between wrap"><small class="muted">跃点 3.9 内测版 01　独立制作的非官方工具，与 EA 或 Respawn 无隶属关系。</small>${btn('license','第三方许可','','text')}</div></div>`;
}





// Content packs are data only. The host supplies dialog(), esc(), icon() and api().
;(() => {
  const kinds = {guide: '攻略', checklist: '复盘清单', training: '训练题'};
  const sample = {
    version: 1, id: 'squad-review', kind: 'checklist', title: '散队前的三分钟',
    author: '跃点示例', description: '挑一段走散的录像，三个人各说一句，下次换个做法。',
    items: [
      {title: '找到分开的那一刻', detail: '把录像停在第一名队友离开时。谁还在搜物资？谁已经走到下一栋楼？'},
      {title: '听清最后一句报点', detail: '回放前十秒。大家听见的是同一个地名吗？有人回应吗？'},
      {title: '约好一个改动', detail: '下次换点时，领路的人先标集合位置。队尾的人到齐后说一声。下一局结束再看有没有做到。'}
    ]
  };
  const maxPacks = 12, maxFile = 32768, maxLibrary = 262144;
  const prompt = [
    '请按下面的示例制作一个跃点内容包，主题是【填入主题】。只输出 UTF-8 JSON，不要解释、代码围栏和额外字段。',
    'version 固定为 1。id 以小写字母开头，用小写字母、数字及短横线，共 3 到 40 位。请使用新编号。',
    'kind 选 guide 攻略、checklist 复盘清单或 training 训练题。title 最多 36 字，author 用 24 字内的笔名，description 最多 120 字。',
    'items 包含 1 到 32 条。每条 title 最多 56 字，detail 最多 240 字。训练题的标题写问题，正文写参考回答。',
    '正文至少含一个汉字、英文字母或数字。只用简繁汉字、英文字母、数字、空格及标点 ，。！？、：；…—「」“”《》（）%＋+-',
    '只写赛后复盘和离线练习。不要链接、隐私、脚本、按键自动化、实时提示或编造的赛季数据。'
  ].join('\n');
  const byteSize = s => new TextEncoder().encode(s).length;
  const count = entry => entry.done.filter(Boolean).length;
  const assert = (ok, message) => { if (!ok) throw new Error(message); };

  function fields(value, keys, label) {
    assert(value && typeof value === 'object' && !Array.isArray(value), label + '需要是一个 JSON 对象。');
    for (const key of keys) assert(Object.hasOwn(value, key), label + '缺少 ' + key + ' 字段。');
    assert(Object.keys(value).length === keys.length, label + '含有多余字段，请对照示例删除。');
  }
  function plain(value, limit, label) {
    assert(typeof value === 'string' && /[A-Za-z0-9㐀-鿿]/.test(value), label + '至少要有一个汉字、字母或数字。');
    assert(value.length <= limit, label + '最多 ' + limit + ' 个字。');
    assert(!/[^ A-Za-z0-9㐀-鿿，。！？、：；…—「」“”《》（）%＋+-]/.test(value),
      label + '只支持中英文、数字、空格和常用中文标点，请去掉链接、特殊符号和换行。');
  }
  function validate(pack) {
    fields(pack, ['version', 'id', 'kind', 'title', 'author', 'description', 'items'], '内容包');
    assert(pack.version === 1, '当前只接受 version 为数字 1 的内容包。');
    assert(typeof pack.id === 'string' && /^[a-z][a-z0-9-]{2,39}$/.test(pack.id),
      'id 需要用小写字母开头，共 3 到 40 位，只能包含小写字母、数字和短横线。');
    assert(typeof pack.kind === 'string' && Object.hasOwn(kinds, pack.kind), 'kind 只能填 guide、checklist 或 training。');
    plain(pack.title, 36, '标题');
    plain(pack.author, 24, '署名');
    plain(pack.description, 120, '简介');
    assert(Array.isArray(pack.items) && pack.items.length >= 1 && pack.items.length <= 32, 'items 需要包含 1 到 32 条内容。');
    pack.items.forEach((item, i) => {
      const label = '第 ' + (i + 1) + ' 条';
      fields(item, ['title', 'detail'], label);
      plain(item.title, 56, label + '的标题');
      plain(item.detail, 240, label + '的正文');
    });
    return pack;
  }
  function parseFile(bytes) {
    assert(bytes.byteLength > 0 && bytes.byteLength <= maxFile, '文件不能为空，大小不能超过 32 KiB。');
    let text, pack;
    try { text = new TextDecoder('utf-8', {fatal: true}).decode(bytes); }
    catch { throw new Error('文件编码有误。请另存为 UTF-8 后导入。'); }
    try { pack = JSON.parse(text); }
    catch { throw new Error('JSON 格式有误。请用双引号包住字段名，去掉注释、代码围栏和最后一个多余的逗号。'); }
    validate(pack);
    // Count keys in the original JSON. JSON.parse silently keeps the last duplicate.
    const keys = text.match(/"(?:[^"\\]|\\.)*"\s*:?/g).filter(token => token.endsWith(':'));
    assert(keys.length === 7 + 2 * pack.items.length, '发现重复字段，请只保留一份。');
    return pack;
  }
  function readLibrary(raw) {
    assert(typeof raw === 'string' && raw.length <= maxLibrary && byteSize(raw) <= maxLibrary, '存储格式错误');
    const entries = JSON.parse(raw || '[]'), ids = new Set();
    assert(Array.isArray(entries) && entries.length <= maxPacks, '内容包数量错误');
    for (const entry of entries) {
      fields(entry, ['pack', 'done'], '本机记录');
      const pack = validate(entry.pack);
      assert(!ids.has(pack.id), '内容包编号重复');
      ids.add(pack.id);
      assert(Array.isArray(entry.done) && entry.done.length === (pack.kind === 'checklist' ? pack.items.length : 0)
        && entry.done.every(v => typeof v === 'boolean'), '勾选记录错误');
    }
    return entries;
  }
  // Allow the offline Node checker to use the very same validation rules.
  if (typeof window === 'undefined' && typeof module === 'object') {
    module.exports = {parseFile, readLibrary, sample};
    return;
  }
  const control = (name, label, style = 'soft', symbol = '') =>
    `<button type="button" id="community${name}" class="${style}">${symbol ? icon(symbol) : ''}${label}</button>`;
  const back = () => control('Back', '返回列表', 'soft', 'back');
  const badge = pack => `<span class="communityBadge">${kinds[pack.kind]}</span>`;
  const byline = pack => `<span class="communityByline">署名 · ${esc(pack.author)}　/　${esc(pack.id)}</span>`;
  const heading = pack => `<div class="communityMeta">${badge(pack)}${byline(pack)}</div>
    <h3>${esc(pack.title)}</h3><p>${esc(pack.description)}</p>`;
  function contents(pack, done) {
    return '<div class="communityItems">' + pack.items.map(({title, detail}, i) => {
      const question = `<b>${i + 1}. ${esc(title)}</b>`, body = `<p>${esc(detail)}</p>`;
      if (done && pack.kind === 'training')
        return `<details class="communityItem"><summary>${question}<span>参考回答</span></summary>${body}</details>`;
      if (done && pack.kind === 'checklist')
        return `<label class="communityItem"><input type="checkbox" ${done[i] ? 'checked' : ''}><span>${question}${body}</span></label>`;
      return `<div class="communityItem">${question}${body}</div>`;
    }).join('') + '</div>';
  }

  window.communityDialog = async function communityDialog() {
    if (typeof allowReview === 'function' && !allowReview()) return;
    dialog('社区插件', '<div id="communityRoot">正在读取本机内容…</div>');
    const root = modal.querySelector('#communityRoot');
    const find = name => root.querySelector('#community' + name);
    const active = () => root.isConnected && modal.open;
    let library, writing = false;
    function show(html) {
      root.innerHTML = html + '<div id="communityNotice" role="alert"></div>';
      modal.scrollTop = 0;
    }
    function notice(text) {
      find('Notice').textContent = text;
      find('Notice').scrollIntoView({block: 'nearest'});
    }
    async function commit(next, success, rollback) {
      if (writing || !active()) return;
      const raw = JSON.stringify(next);
      if (next.length > maxPacks || byteSize(raw) > maxLibrary) {
        notice('本机最多保存 12 个包，合计 256 KiB。请先移除不用的内容。');
        return;
      }
      writing = true;
      root.inert = true;
      try {
        await api('communitySave', {raw});
      } catch {
        if (active()) {
          if (rollback) rollback();
          notice('保存失败，修改没有写入。请检查本机存储空间后重试。');
        }
        return;
      } finally {
        writing = false;
        root.inert = false;
      }
      library = next;
      if (active()) { find('Notice').textContent = ''; success(); }
    }
    function confirmChange(message, action, cancel, apply) {
      show(`<p>${esc(message)}</p><div class="communityBar">${control('Cancel', '取消')}${control('Confirm', action, 'primary')}</div>`);
      find('Cancel').onclick = cancel;
      find('Confirm').onclick = apply;
      find('Cancel').focus();
    }
    function open(index) {
      const {pack, done} = library[index], checklist = pack.kind === 'checklist';
      show(`<div class="communityBar">${back()}${control('Delete', '移除', 'text negative')}</div>
        ${heading(pack)}
        ${checklist ? `<div class="communityBar"><span id="communityProgress" role="status"></span>${control('Reset', '重置清单', 'soft', 'refresh')}</div>` : ''}
        ${contents(pack, done)}`);
      find('Back').onclick = list;
      find('Delete').onclick = () => confirmChange('移除《' + pack.title + '》及本机进度？原始 JSON 文件会保留。', '确认移除',
        () => open(index), () => commit(library.filter((_, i) => i !== index), list));
      if (!checklist) return;
      function update() {
        const total = count(library[index]);
        find('Progress').textContent = '已完成 ' + total + ' / ' + pack.items.length;
        find('Reset').disabled = total === 0;
      }
      update();
      function saveChecks(checks, success, rollback) {
        const next = library.slice();
        next[index] = {pack, done: checks};
        return commit(next, success, rollback);
      }
      root.querySelectorAll('.communityItem input').forEach((box, i) => {
        box.onchange = () => {
          const checks = library[index].done.slice();
          checks[i] = box.checked;
          return saveChecks(checks, update, () => { box.checked = !checks[i]; });
        };
      });
      find('Reset').onclick = () => confirmChange('清空《' + pack.title + '》的全部勾选？', '确认重置',
        () => open(index), () => saveChecks(done.map(() => false), () => open(index)));
    }
    function preview(pack) {
      const index = library.findIndex(entry => entry.pack.id === pack.id);
      const warning = index < 0 ? '请先核对署名和内容。署名由作者填写，来源未经核实。'
        : '编号与《' + library[index].pack.title + '》相同。确认替换会清空这份旧内容和进度。';
      show(`<div class="communityBar">${back()}<strong>导入预览</strong></div>${heading(pack)}
        ${contents(pack)}<p class="communityWarn">${esc(warning)}</p>
        <div class="communityBar">${control('Cancel', '取消')}${control('Install', index < 0 ? '确认导入' : '确认替换并重置', 'primary')}</div>`);
      find('Back').onclick = find('Cancel').onclick = list;
      find('Install').onclick = () => {
        const next = library.slice();
        const target = index < 0 ? next.length : index;
        next[target] = {pack, done: pack.kind === 'checklist' ? pack.items.map(() => false) : []};
        return commit(next, () => open(target));
      };
    }
    function list() {
      const cards = library.map(entry => {
        const pack = entry.pack, progress = pack.kind === 'checklist' ? '已完成 ' + count(entry) + ' / ' + pack.items.length : pack.items.length + ' 条';
        return `<button type="button" class="communityCard">${badge(pack)}<span><b>${esc(pack.title)}</b>
          ${byline(pack)}</span><small>${progress}</small>${icon('next')}</button>`;
      }).join('');
      show(`<div class="communityBar"><span class="communityLocal">${icon('shield')}仅在本机使用</span>
        ${control('Import', '导入 JSON', 'primary', 'upload')}</div>
        <input type="file" id="communityFile" accept=".json" aria-label="选择内容包" hidden>
        <p>只展示文字和清单，不执行插件代码，不连接游戏。可用 AI 按示例制作攻略、复盘清单和训练题。</p>
        <div class="communityBar"><strong>我的内容　${library.length} / ${maxPacks}</strong>${control('Sample', '预览示例', 'soft', 'note')}</div>
        ${cards || '<div class="communityEmpty">暂无已导入内容。可查看示例「三分钟复盘清单」。</div>'}
        <p class="communityHint">每个 JSON 文件最多 32 KiB · 最多 32 条 · 本机总限额 256 KiB</p>
        <details class="communityCreate"><summary>使用 AI 创建内容包</summary>
          <p>选择下方模板，按 Ctrl + C 复制到 AI 对话中。修改主题后，将生成的内容保存为 .json 文件并导入。</p>
          <textarea id="communityPrompt" readonly aria-label="给 AI 的制作要求和示例"></textarea>
        </details>`);
      const template = find('Prompt');
      template.value = prompt + '\n' + JSON.stringify(sample, null, 2);
      template.onclick = () => template.select();
      root.querySelectorAll('.communityCard').forEach((node, i) => { node.onclick = () => open(i); });
      find('Sample').onclick = () => preview(sample);
      const input = find('File');
      find('Import').onclick = () => input.click();
      input.onchange = async () => {
        const file = input.files[0];
        input.value = '';
        if (!file) return;
        if (!/\.json$/i.test(file.name) || file.size < 1 || file.size > maxFile) {
          notice('请选择非空的 .json 文件，大小不能超过 32 KiB。');
          return;
        }
        find('Import').disabled = true;
        let bytes;
        try { bytes = await file.arrayBuffer(); }
        catch {
          if (input.isConnected && active()) notice('文件无法读取。请检查文件是否可用，并另存为 UTF-8。');
          return;
        } finally {
          if (input.isConnected) find('Import').disabled = false;
        }
        if (!input.isConnected || !active()) return;
        try { preview(parseFile(bytes)); } catch (error) { notice(error.message); }
      };
    }
    let saved;
    try { saved = await api('communityLoad'); }
    catch {
      if (active()) show('<p>无法读取本机插件，请关闭窗口后重试。已有内容会保留。</p>');
      return;
    }
    if (!active()) return;
    try { library = readLibrary(saved.raw); }
    catch {
      const damaged = () => {
        show(`<p>本机插件数据无法通过检查，已停止载入。可以先关闭窗口，或清空插件后重新导入。不会改动对局记录。</p>
          <div class="communityBar">${control('Clear', '清空插件数据', 'soft')}</div>`);
        find('Clear').onclick = () => confirmChange('所有已导入的内容和勾选记录都将删除，无法恢复。', '确认清空', damaged, () => commit([], list));
      };
      damaged();
      return;
    }
    list();
  };
})();

function stats(rows) {
  return (
    '<div class="statline">' +
    rows
      .map(
        ([label, n]) =>
          '<div class="panel pad"><small>' + label + '</small><b class="num">' + n + '</b></div>',
      )
      .join('') +
    '</div>'
  );
}
function table(cols, rows) {
  return rows.length
    ? '<div class="scroll"><table><thead><tr>' +
        cols.map((c) => '<th>' + c + '</th>').join('') +
        '</tr></thead><tbody>' +
        rows.join('') +
        '</tbody></table></div>'
    : '<div class="empty">暂无符合条件的记录</div>';
}
function radar() {
  let { found, count, cut } = radarData;
  window.ranked = found;
  let filtered = found.filter((r) => !radarFilter || r.path.some((e) => e.a === radarFilter));
  if (order) filtered.sort((a, b) => a.path.length - b.path.length || b.net - a.net);
  return (
    '<div class="stack">' +
    stats([
      ['盈利简单环', radarData.total],
      ['最高净收益率', found.length ? pct(found[0].net) : '—'],
      ['已扫描边次数', count],
      ['强连通分量', components().length],
    ]) +
    '<div class="notice">' +
    radarHint() +
    scopeMenu() +
    ' 最多 ' +
    g.k +
    ' 步，每笔额外费率 ' +
    g.fee +
    '%。不同币种的净收益金额不可直接相加。</div>' +
    radarStrip(found) +
    '<section class="panel"><div class="between cap bar"><h2>' +
    I('radar') +
    '盈利路线 · ' +
    filtered.length +
    '</h2><div class="group"><select aria-label="筛选币种" onchange="radarFilter=this.value;render()"><option value="">全部币种</option>' +
    opts(g.nodes, radarFilter) +
    '</select><select aria-label="排序" onchange="order=+this.value;render()"><option value="0">收益率从高到低</option><option value="1" ' +
    (order ? 'selected' : '') +
    '>步数从少到多</option></select></div></div>' +
    table(
      ['排名', '简单闭环', '步数', '净收益率', '盈亏平衡费率', ''],
      filtered.map(
        (r, i) =>
          '<tr><td>' +
          String(i + 1).padStart(2, '0') +
          '</td><td class="break num">' +
          routeName(r.path) +
          '</td><td>' +
          r.path.length +
          '</td><td class="green num">' +
          pct(r.net) +
          '</td><td>' +
          digits(r.limit, 3) +
          '%</td><td><button class="link" onclick="inspect(' +
          found.indexOf(r) +
          ')">查看路径 ' +
          I('right') +
          '</button></td></tr>',
      ),
    ) +
    '<div class="info">按原生检索排名显示。' +
    (found.length <= 1
      ? '可切换到「综合示例 · 多币种网络」，对比多条盈利路径。'
      : '点击查看路径，在工作台逐步回放该环。') +
    '</div></section></div>'
  );
}
function inspect(i) {
  let r = window.ranked[i];
  g = { ...g, method: 'search', start: r.path[0].a, all: radarAll };
  selected = r;
  mode = simulation(g) ? 2 : 0;
  go(0);
}
function saveEdit(edit, reset = false) {
  let old = g;
  g = copy(old);
  try {
    edit(g);
    g.edited = !reset;
    g = checkGraph(g);
  } catch (e) {
    g = old;
    throw e;
  }
  prev.push(old);
  if (prev.length > 20) prev.shift();
  future = [];
  afterEdit();
}
function afterEdit() {
  mode = 0;
  quotePage = 0;
  routeOnly = false;
  readError = '';
  panX = panY = 0;
  zoom = 1;
  selected = null;
  radarFilter = search = '';
  render().then((ok) => {
    if (ok) notify('已更新数据并重新计算');
  });
}
function undo(redo = false) {
  let a = redo ? future : prev,
    b = redo ? prev : future;
  if (!a.length) return;
  b.push(g);
  g = a.pop();
  afterEdit();
}
function manage() {
  let groups = components(),
    pairs = new Set(g.edges.map((e) => e.a + ':' + e.b)),
    single = g.edges.filter((e) => !pairs.has(e.b + ':' + e.a)).length,
    isolated = g.nodes.filter((n) => !g.edges.some((e) => e.a === n || e.b === n)),
    self = g.edges.filter((e) => e.a === e.b).length;
  return (
    '<div class="stack">' +
    fileTools() +
    stats([
      ['币种 / 账户', g.nodes.length],
      ['有向报价', g.edges.length],
      ['仅单向报价', single],
      ['强连通分量', groups.length],
    ]) +
    '<section class="panel pad"><div class="between bar"><h2>' +
    I('net') +
    '网络体检</h2><div class="group"><button class="mini" onclick="undo()" ' +
    (!prev.length ? 'disabled' : '') +
    '>' +
    I('undo') +
    '撤销</button><button class="mini" onclick="undo(true)" ' +
    (!future.length ? 'disabled' : '') +
    '>' +
    I('redo') +
    '重做</button><button class="mini" onclick="resetScene()">恢复样例</button></div></div><p style="margin:14px 0 7px">同组内的节点互相可达，跨组无法组成闭环。孤立节点 ' +
    (isolated.join('、') || '0 个') +
    '，自环 ' +
    self +
    ' 条。</p>' +
    groups
      .map((a, i) => '<span class="capsule">分量 ' + (i + 1) + '　' + a.join(' · ') + '</span>')
      .join('') +
    '<div class="between bar" style="margin-top:16px"><div class="group"><select id="node" aria-label="待管理币种">' +
    opts(g.nodes, g.start) +
    '</select><button onclick="editNode(true)">改名</button><button class="red" onclick="delNode()">删除币种</button></div><button onclick="editNode(false)">' +
    I('plus') +
    '新增币种</button></div></section>' +
    '<section class="panel"><div class="between cap bar"><h2>' +
    I('data') +
    '汇率表</h2><div class="group"><input placeholder="搜索币种或账户" id="search" oninput="search=this.value;quotePage=0;refreshTable()"><select aria-label="报价排序" onchange="sort=+this.value;refreshTable()">' +
    ['录入顺序', '汇率从高到低', '汇率从低到高', '专属费率从高到低', '转出币种', '转入币种']
      .map((t, i) => '<option value="' + i + '" ' + (sort === i ? 'selected' : '') + '>' + t + '</option>')
      .join('') +
    '</select><label><input type="checkbox" style="width:auto;height:auto" onchange="routeOnly=this.checked;quotePage=0;refreshTable()" ' +
    (routeOnly ? 'checked' : '') +
    '> 仅结果边</label><button class="primary" onclick="editEdge(-1)">' +
    I('plus') +
    '新增报价</button></div></div><div id="quotes">' +
    quoteTable() +
    '</div></section></div>'
  );
}
function refreshTable() {
  $('quotes').innerHTML = quoteTable();
}
let quotePage = 0,
  routeOnly = false;
function quoteTable() {
  let ids = new Map(g.edges.map((e, i) => [e, i])),
    routeIds = new Set(result.ids);
  let edges = g.edges.filter(
    (e) =>
      (!routeOnly || routeIds.has(ids.get(e))) &&
      (e.a + ' ' + e.b).toUpperCase().includes(search.trim().toUpperCase()),
  );
  if (sort)
    edges.sort((a, b) =>
      sort === 1
        ? logDecimal(b.r) - logDecimal(a.r)
        : sort === 2
          ? logDecimal(a.r) - logDecimal(b.r)
          : sort === 3
            ? b.f - a.f
            : sort === 4
              ? a.a.localeCompare(b.a)
              : a.b.localeCompare(b.b),
    );
  let pages = Math.max(1, Math.ceil(edges.length / 50));
  quotePage = Math.min(pages - 1, Math.max(0, quotePage));
  let pager =
    '<div class="between pad"><span>共 ' +
    edges.length +
    ' 条 · 第 ' +
    (quotePage + 1) +
    ' / ' +
    pages +
    ' 页</span><div class="group"><button onclick="quotePage--;refreshTable()" ' +
    (!quotePage ? 'disabled' : '') +
    '>上一页</button><button onclick="quotePage++;refreshTable()" ' +
    (quotePage === pages - 1 ? 'disabled' : '') +
    '>下一页</button></div></div>';
  return (
    pager +
    table(
      ['兑换方向', '原始汇率', '专属费率', '扣专属费后倍率', '操作'],
      edges.slice(50 * quotePage, 50 * quotePage + 50).map((e) => {
        let i = ids.get(e);
        return (
          '<tr><td>' +
          pair(e) +
          '</td><td>' +
          e.r +
          '</td><td>' +
          e.f +
          '%</td><td>' +
          netRate(e) +
          '</td><td><div class="row" style="justify-content:end;gap:20px"><button class="link" onclick="editEdge(' +
          i +
          ')">修改</button><button class="link red" onclick="delEdge(' +
          i +
          ')">删除</button></div></td></tr>'
        );
      }),
    )
  );
}
function editNode(rename) {
  let old = $('node').value;
  popup(
    rename ? '修改币种代码' : '新增币种',
    '<p>支持中文、字母、数字等，区分大小写，不能含空格或 HTML 特殊符号。' +
      (rename ? '所有关联报价会同步更新。' : '新增后可直接在报价中选择。') +
      '</p><input id="code" placeholder="如 CNY" value="' +
      (rename ? old : '') +
      '">',
    () => {
      let code = $('code').value.trim();
      if (!validName(code)) throw Error('币种代码格式不正确。');
      if (g.nodes.includes(code)) throw Error('该币种已存在。');
      if (!rename && g.nodes.length >= 100) throw Error('最多支持 100 个节点。');
      saveEdit((m) => {
        if (!rename) {
          m.nodes.push(code);
          return;
        }
        m.nodes[m.nodes.indexOf(old)] = code;
        if (m.start === old) m.start = code;
        m.edges.forEach((e) => {
          if (e.a === old) e.a = code;
          if (e.b === old) e.b = code;
        });
      });
    },
    '保存',
  );
}
function delNode() {
  let n = $('node').value,
    keep = (e) => e.a !== n && e.b !== n;
  if (g.nodes.length === 1) return notify('至少保留一个币种。');
  popup(
    '删除 ' + n + '？',
    '<p>同时移除 ' + (g.edges.length - g.edges.filter(keep).length) + ' 条关联报价。此操作可撤销。</p>',
    () =>
      saveEdit((m) => {
        m.nodes = m.nodes.filter((x) => x !== n);
        m.edges = m.edges.filter(keep);
        if (m.start === n) m.start = m.nodes[0];
      }),
    '确认删除',
  );
}
function editEdge(i) {
  let e = g.edges[i] || { a: g.start, b: g.nodes.find((n) => n !== g.start), r: '', f: 0 };
  popup(
    i >= 0 ? '修改报价' : '新增报价',
    '<div class="fields">' +
      field('转出币种', '<select id="from">' + opts(g.nodes, e.a) + '</select>') +
      field('转入币种', '<select id="to">' + opts(g.nodes, e.b) + '</select>') +
      field('汇率', amount('ex', e.r)) +
      field('该方向专属费率', amount('ef', e.f, '%')) +
      '</div><p class="muted">两个方向可分别定价。更新只影响这条报价，之前的实验记录仍保留当时的价格。</p>',
    async () => {
      let a = $('from').value,
        b = $('to').value,
        r = decimalInput('ex', '汇率'),
        f = numberInput('ef', 0, 99.99999999999999, '专属费率应大于等于 0 且小于 100。');
      if (g.edges.some((x, j) => j !== i && x.a === a && x.b === b))
        throw Error('此方向已有报价，请修改已有记录。');
      if (i < 0 && g.edges.length >= 10000) throw Error('最多支持 10,000 条报价。');
      let model = copy(g);
      model.edges[i < 0 ? model.edges.length : i] = { a, b, r, f };
      await validateModel(model);
      saveEdit((m) => {
        m.edges = model.edges;
      });
    },
    '保存报价',
  );
}
function delEdge(i) {
  let e = g.edges[i];
  popup(
    '删除这条报价？',
    '<p>' + pair(e) + '　× ' + e.r + '</p>',
    () => saveEdit((m) => m.edges.splice(i, 1)),
    '确认删除',
  );
}
function resetScene() {
  popup(
    '恢复内置样例？',
    '<p>本组报价和检测参数将恢复到初始状态。此操作可撤销。</p>',
    () => saveEdit((m) => Object.assign(m, copy(examples[scene])), true),
    '恢复样例',
  );
}
function historyView() {
  return (
    '<div class="stack">' +
    comparison() +
    '<section class="panel"><div class="between cap"><h2>' +
    I('history') +
    '历史快照 · ' +
    records.length +
    ' 条</h2><div class="group"><button class="mini" onclick="csvExport()" ' +
    (records.length ? '' : 'disabled') +
    '>导出 CSV</button><button class="mini" onclick="clearRecords()" ' +
    (records.length ? '' : 'disabled') +
    '>清空记录</button></div></div><div class="info">每次运行检测都保存独立的报价与参数快照，最多保留 30 条。可恢复旧报价复算，本机自动保存，换设备前请导出备份。</div>' +
    table(
      ['时间', '实验与路径', '本金', '步数上限', '每笔费率', '净收益率', ''],
      records.map(
        (r, i) =>
          '<tr><td>' +
          r.time +
          '</td><td class="break">' +
          r.snap.title +
          ' · ' +
          methodsUI[r.snap.method] +
          '<br><small>' +
          r.path +
          '</small></td><td>' +
          r.snap.amt +
          ' ' +
          r.snap.start +
          '</td><td>' +
          (r.snap.method === 'analyze' ? '不限' : r.snap.k) +
          '</td><td>' +
          (r.snap.method === 'analyze' ? '原始报价' : r.snap.fee + '%') +
          '</td><td class="num ' +
          (r.net > 0 ? 'green' : 'red') +
          '">' +
          (r.net === null ? '—' : pct(r.net)) +
          '</td><td><button class="link" onclick="restore(' +
          i +
          ')">恢复并复算 ' +
          I('right') +
          '</button></td></tr>',
      ),
    ) +
    (!records.length
      ? '<div class="empty"><button class="primary" onclick="go(0)">前往工作台</button></div>'
      : '') +
    '</section></div>'
  );
}
function restore(i) {
  popup(
    '恢复实验快照？',
    '<p>将替换当前数据和参数，清空撤销历史，实验记录会保留。</p>',
    () => {
      scene = records[i].scene;
      g = copy(records[i].snap);
      prev = [];
      future = [];
      zoom = 1;
      selected = null;
      radarFilter = search = '';
      go(0);
    },
    '恢复并复算',
  );
}
function clearRecords() {
  popup(
    '清空本机实验记录？',
    '<p>操作后无法恢复，当前报价及参数将保留。</p>',
    () => {
      records = [];
      viewA = 1;
      viewB = 0;
      render();
    },
    '清空',
  );
}
document.addEventListener('keydown', (e) => {
  if ($('modal').open || !ready) return;
  if (e.key === 'Escape' && full) redrawGraph(mode, false);
  if (e.ctrlKey || e.metaKey) {
    let k = e.key.toLowerCase();
    if (k === 'enter' && page === 0) {
      e.preventDefault();
      run();
    }
    if ((k === 'y' || k === 'z') && !e.target.matches('input,select')) {
      e.preventDefault();
      undo(k === 'y' || e.shiftKey);
    }
  }
});

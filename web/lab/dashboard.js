const fmt = (v) => digits(v, Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? 2 : 4),
  sg = (v) => (v > 0 ? '+' : '') + fmt(v);
function dashboard() {
  let r = result,
    ok = r.hasCandidate,
    yes = r.net !== null,
    clr = ok ? 'green' : 'red',
    status = ok
      ? '存在套汇'
      : yes
        ? r.net < 0
          ? g.fee || r.path.some((e) => e.f)
            ? '扣费后亏损'
            : '回程亏损'
          : r.net === 0
            ? '盈亏平衡'
            : '未达盈利阈值'
        : r.statusText || '未找到盈利环';
  let waves =
    '<svg class="waves" viewBox="0 0 250 170" preserveAspectRatio="none">' +
    Array.from(
      { length: 24 },
      (_, i) =>
        '<path d="M-4 ' +
        (104 + i * 2) +
        ' C90 ' +
        (1 + i * 7) +
        ' 140 ' +
        (167 - i * 3) +
        ' 259 ' +
        (10 + i * 4) +
        '" fill="none" stroke="#78dbbe" stroke-width=".8"/>',
    ).join('') +
    '</svg>';
  let detail =
    r.error ||
    contextHint() ||
    (selected
      ? '当前为雷达选中的简单闭环。运行检测可重新求解限步最优路线。'
      : g.embedded
        ? '此样例的倍率已计入内嵌成本，额外费率只用于追加成本实验。'
        : '');
  return (
    caseBanner() +
    (detail ? '<div class="notice" style="margin-bottom:16px">' + detail + '</div>' : '') +
    '<div class="grid">' +
    graphPanel() +
    '<section class="panel calc"><div class="summary">' +
    waves +
    '<div class="between"><b>' +
    routeLabel() +
    '净收益率</b><span class="tag ' +
    (ok ? '' : 'loss') +
    '">' +
    (ok ? '<i class="dot"></i>' : '') +
    status +
    '</span></div><div class="hero ' +
    clr +
    '">' +
    (yes ? percentText(r) + '<span>%</span>' : '—') +
    '</div><div class="values"><div><small>回程金额</small><strong>' +
    (yes ? fmt(r.value) + '<em>' + g.start + '</em>' : '—') +
    '</strong></div><div><small>净收益</small><strong class="' +
    clr +
    '">' +
    (yes ? sg(r.profit) + '<em>' + g.start + '</em>' : '—') +
    '</strong></div></div></div>' +
    '<form class="controls" id="params" onsubmit="event.preventDefault();run()"><div class="between"><h2>' +
    I('sliders') +
    '检测参数</h2><button type="button" class="link" onclick="solverHelp()">算法说明 ' +
    I('help') +
    '</button></div>' +
    methodList() +
    '<div class="fields">' +
    field(
      '起始币种',
      '<select id="start"><option value="">全部起点</option>' +
        opts(g.nodes, g.all ? '' : g.start) +
        '</select>',
    ) +
    field('初始本金', amount('amt', g.amt)) +
    field(
      '最多兑换次数',
      '<div class="step"><button type="button" aria-label="减少步数" onclick="bump(-1)">' +
        I('minus') +
        '</button><input id="steps" inputmode="numeric" value="' +
        g.k +
        '"><button type="button" aria-label="增加步数" onclick="bump(1)">' +
        I('plus') +
        '</button></div>',
    ) +
    field('每笔额外手续费', amount('fee', g.fee, '%')) +
    '</div>' +
    quickMenu() +
    '<div id="issue" class="issue" role="alert"></div><button class="primary run">' +
    I('scan') +
    '运行检测</button></form></section>' +
    '<section class="panel"><div class="between cap"><h2>' +
    I('list') +
    '逐笔兑换明细</h2>' +
    (scene === 0 && !g.edited
      ? '<button class="link" onclick="original()">原题复现 · 1 USD ' + I('right') + '</button>'
      : '<button class="link" onclick="go(1)">查看机会雷达 ' + I('right') + '</button>') +
    '</div>' +
    (yes
      ? '<div class="scroll"><table><thead><tr><th>步骤</th><th>兑换路径</th><th class="hideSmall">' +
        (simulation(g)?.states ? '环节倍率' : '汇率') +
        '</th><th class="hideSmall">扣费率</th><th>到账金额</th></tr></thead><tbody>' +
        r.steps
          .map(
            (e, i) =>
              '<tr data-step="' +
              i +
              '"><td class="muted">' +
              String(i + 1).padStart(2, '0') +
              '</td><td>' +
              pair(e) +
              (simulation(g)?.edgeNames?.[r.ids[i]]
                ? ' <small>' + simulation(g).edgeNames[r.ids[i]] + '</small>'
                : '') +
              '</td><td class="hideSmall num">' +
              rate(e.r) +
              '</td><td class="hideSmall">' +
              digits(g.method === 'analyze' ? 0 : 100 - (100 - e.f) * (1 - g.fee / 100), 3) +
              '%</td><td class="num ' +
              (i === r.steps.length - 1 ? clr : '') +
              '">' +
              fmt(e.value) +
              ' ' +
              e.b +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="empty">' + emptyHint() + '</div>') +
    '</section>' +
    pressure() +
    '</div>' +
    narrative()
  );
}
function pair(e) {
  function token(n) {
    return (
      '<span class="coin ' + ['', 'blue', 'purple'][g.nodes.indexOf(n) % 3] + '">' + coin(n) + '</span>' + n
    );
  }
  return '<span class="path">' + token(e.a) + I('right') + token(e.b) + '</span>';
}
function pressure() {
  let r = result,
    s =
      '<section class="panel pressure"><div class="between"><h2>' +
      I('chart') +
      '手续费压力测试</h2><button class="plain" onclick="costInfo()" aria-label="费率说明">' +
      I('help') +
      '</button></div>';
  if (g.method === 'analyze')
    return (
      s +
      '<p>Bellman–Ford 检查原始报价。要验证当前起点扣费后是否仍能盈利，请用分层 DAG 重新计算。</p><button onclick="dagHere()">切换到分层 DAG</button></section>'
    );
  if (!Number.isFinite(r.net) && r.path.length)
    return s + '<p>收益超出绘图精度，请导出原始报告。</p></section>';
  if (!r.path.length) return s + '<div class="empty">找到回程后可分析手续费影响</div></section>';
  if (simulation(g)?.states)
    return (
      s +
      '<p>当前模型已计入转账费或借款成本，避免再次扣费。点击上方「切换对照报价」可比较成本或远期价格变化。</p><button onclick="togglePair()">切换对照报价</button></section>'
    );
  let limit = r.limit,
    top = Math.min(99.999999, Math.max(1, Math.ceil(limit * 1.8), g.fee)),
    rates = Array.from({ length: 5 }, (_, i) => (i * top) / 4);
  if (!isFinite(Math.exp(r.path.reduce((s, e) => s + gain(e, 0), 0)) * 100))
    return s + '<p>超出曲线显示精度。请查看导出报告。</p></section>';
  let netAt = (f) => 100 * Math.expm1(r.path.reduce((s, e) => s + gain(e, f), 0)),
    vals = rates.map(netAt),
    hi = Math.max(0.001, ...vals),
    lo = Math.min(-0.001, ...vals),
    X = (i) => 18 + 82 * i,
    Y = (v) => 31 + (80 * (hi - v)) / (hi - lo),
    zero = Y(0);
  let curve = Array.from({ length: 81 }, (_, i) => [X(i / 20), Y(netAt((i * top) / 80))]);
  s +=
    '<p class="muted">每笔盈亏平衡费率<b class="green">' +
    (limit >= -1e-10 ? digits(Math.max(0, limit), 3) + '%' : '零费也亏损') +
    '</b></p><svg class="chart" viewBox="0 0 364 151"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#0cc99c" stop-opacity=".24"/><stop offset="1" stop-color="#0cc99c" stop-opacity=".025"/></linearGradient></defs><path d="M18 ' +
    zero +
    'H346" stroke="#95a7b7" stroke-dasharray="4 4"/><path d="M' +
    curve.join(' L') +
    'L346 ' +
    zero +
    ' H18Z" fill="url(#area)"/><path d="M' +
    curve.join(' L') +
    '" stroke="var(--c)" stroke-width="2.5" fill="none"/>';
  rates.forEach((f, i) => {
    let x = X(i),
      y = Y(vals[i]),
      color = vals[i] > 1e-8 ? 'var(--c)' : 'var(--bad)';
    s +=
      '<g class="costbtn" tabindex="0" role="button" onkeydown="if(event.key===\'Enter\')this.click()" onclick="testFee(' +
      f +
      ')"><title>按 ' +
      f +
      '% 重新检测</title><rect x="' +
      (x - 26) +
      '" y="0" width="54" height="150" rx="8" fill="transparent"/><circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="4.5" stroke-width="2.5" stroke="var(--paper)" fill="' +
      color +
      '"/>' +
      txt(x, y - 12, signed(vals[i]) + '%', 12, color, 650) +
      txt(x, 144, +f.toFixed(3) + '%', 12, 'var(--muted)', 500) +
      '</g>';
  });
  return s + '</svg></section>';
}
function explain() {
  popup(
    '分层 DAG 怎样求解',
    '<p>原始报价可以成环。把同一币种按兑换次数复制成多个状态，每条边只从第 k 层指向第 k+1 层，因此不可能走回较早的层。</p><p>教学演示先用 Tarjan 算法划分强连通分量。当前起点能往返的节点有 <b>' +
      result.group.join('、') +
      '</b>。只需在这组节点内求解。</p><p>第 0 层只有起点持有本金。每一层按净倍率更新各币种可得的最大金额，并记录前驱。在第 1 至 ' +
      g.k +
      ' 层比较回到起点的金额，排除零步，回溯最佳路线。</p><p class="muted"> C++ 核心使用 STL 的 vector 存边与前驱、unordered_map 索引币种。分层递推用对数累加避免连乘误差，工作台额外显示未盈利回程供讲解。</p>',
    () => {
      setView(4);
    },
    '进入算法演示',
  );
}
function costInfo() {
  popup(
    '手续费如何影响收益',
    '<p>每笔净倍率 = 报价 × (1 − 专属费率) × (1 − 额外费率)。专属费率可以在数据管理中逐条设置。</p><p>设这条路线扣完专属费用后的倍率乘积为 P，共 k 步。盈亏平衡的额外费率为 1 − P<sup>−1/k</sup>。</p><p>曲线固定当前路径，横轴为每笔额外费率，纵向标注净收益率。点击任一档位会重新求解，最优路线可能随之变化。</p>',
  );
}
function dirty() {
  stopPlay();
  paintGraph();
  $('issue').textContent = '参数已修改，当前结果仍对应上次检测。';
  $('play').disabled = true;
  document.querySelector('.summary').style.opacity = '.53';
  document.querySelector('.exportBtn').disabled = true;
  syncParams();
}
function bump(d) {
  $('steps').value = Math.min(
    simulation(g)?.maxSteps || 100,
    Math.max(1, (Number($('steps').value) || 0) + d),
  );
  dirty();
}
function useNode(i) {
  if ($('solver').value === 'analyze') $('solver').value = 'dag';
  if (simulation(g)?.maxSteps === 4 && g.nodes[i] !== 'USD0') return notify('一期模型固定从 USD0 出发。');
  $('start').value = g.nodes[i];
  run();
}
function testFee(f) {
  if (simulation(g)?.states) return notify('此场景已内嵌成本，编辑为自定义报价后可追加费用。');
  if (g.method === 'analyze') $('solver').value = 'dag';
  $('fee').value = f;
  run();
}
function original() {
  $('solver').value = 'dag';
  $('start').value = 'USD';
  $('amt').value = 1;
  $('steps').value = 3;
  $('fee').value = 0;
  run();
}

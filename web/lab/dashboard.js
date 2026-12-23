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
  let detail =
    r.error ||
    contextHint() ||
    (selected
      ? '当前为雷达选中的简单闭环。运行检测可重新求解限步最优路线。'
      : g.embedded
        ? '此样例的倍率已计入内嵌成本，额外费率只用于追加成本实验。'
        : '');
  const fields =
    field(
      '起始币种',
      '<select id="start"><option value="">全部起点</option>' +
        opts(g.nodes, g.all ? '' : g.start) +
        '</select>',
    ) +
    field('本金', amount('amt', Number.isInteger(g.amt) && g.amt < 1e12 ? g.amt.toFixed(2) : g.amt)) +
    field(
      '步数上限',
      '<div class="step"><button type="button" aria-label="减少步数" onclick="bump(-1)">' +
        I('minus') +
        '</button><input id="steps" inputmode="numeric" value="' +
        g.k +
        '"><button type="button" aria-label="增加步数" onclick="bump(1)">' +
        I('plus') +
        '</button></div>',
    ) +
    field('额外手续费', amount('fee', g.fee, '%'));
  const ledger =
    (yes
      ? '<div class="scroll"><table><thead><tr><th aria-label="步骤"></th><th>兑换路径</th><th>' +
        (simulation(g)?.states ? '环节倍率' : '汇率') +
        '</th><th>扣费率</th><th>到账金额</th></tr></thead><tbody>' +
        r.steps
          .map(
            (e, i) =>
              '<tr data-step="' +
              i +
              '"><td class="muted">' +
              String(i + 1) +
              '</td><td>' +
              pair(e) +
              (simulation(g)?.edgeNames?.[r.ids[i]]
                ? ' <small>' + simulation(g).edgeNames[r.ids[i]] + '</small>'
                : '') +
              '</td><td class="num">' +
              quoteText(e.r) +
              '</td><td>' +
              feeText(e) +
              '%</td><td class="num ' +
              (i === r.steps.length - 1 ? clr : '') +
              '">' +
              balanceText(e.value) +
              ' ' +
              e.b +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="empty">' + emptyHint() + '</div>');
  return softDashboard(r, status, detail, fields, ledger);
}
function pair(e) {
  function token(n) {
    if (Object.hasOwn(softFlags, n)) return '<img alt="" class="flag" src="' + softFlags[n] + '">' + n;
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
    top = Math.min(99.999999, Math.max(3, Math.ceil(limit * 1.4), g.fee));
  if (!isFinite(Math.exp(r.path.reduce((s, e) => s + gain(e, 0), 0)) * 100))
    return s + '<p>超出曲线显示精度。请查看导出报告。</p></section>';
  return s + softChart(r, limit, top) + '</section>';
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

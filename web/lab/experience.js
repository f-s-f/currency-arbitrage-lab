function quickMenu() {
  const cases = sampleInfo(g)?.cases;
  if (cases && scene !== 0)
    return (
      '<div class="fast"><span>课堂对照</span>' +
      cases
        .map(
          ([t, a, k, f], i) =>
            '<button type="button" onclick="classCase(' +
            i +
            ')" class="' +
            (g.k === k && g.fee === f && (g.all ? '' : g.start) === a ? 'chosen' : '') +
            '">' +
            t +
            '</button>',
        )
        .join('') +
      '</div>'
    );
  const options =
    scene === 0 && !g.edited
      ? [
          ['2 步', 2, 0],
          ['3 步', 3, 0],
          ['6 步', 6, 0],
          ['每笔 3%', 3, 3],
        ]
      : [
          ['2 步', 2, g.fee],
          ['3 步', 3, g.fee],
          ['6 步', 6, g.fee],
          ['零费率', g.k, 0],
        ];
  return (
    '<div class="fast"><span>快速对照</span>' +
    options
      .map(
        ([t, k, f]) =>
          '<button type="button" class="' +
          (k === g.k && f === g.fee ? 'chosen' : '') +
          '" onclick="preset(' +
          k +
          ',' +
          f +
          ')">' +
          t +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function preset(k, f) {
  $('solver').value = 'dag';
  $('steps').value = k;
  $('fee').value = f;
  run();
}
function narrative() {
  if (result.error || g.all || g.method !== 'dag')
    return (
      '<section class="insight panel"><div>' +
      (result.error || contextHint() || emptyHint()) +
      '</div><button onclick="solverHelp()">查看判定依据</button></section>'
    );
  let r = result;
  let amount = r.net === null ? '' : money(r.value, g.start),
    msg = '';
  if (!r.path.length) {
    const adj = adjacency(),
      q = [[g.start, 0]],
      seen = new Set([g.start]);
    let d = 0;
    for (let [n, k] of q) {
      for (let e of adj.get(n)) {
        if (e.b === g.start && !d) d = k + 1;
        if (!seen.has(e.b)) {
          seen.add(e.b);
          q.push([e.b, k + 1]);
        }
      }
    }
    msg = d
      ? '至少需要 ' + d + ' 步才能回到 ' + g.start + '，当前上限为 ' + g.k + ' 步。'
      : '从 ' + g.start + ' 出发没有回程。请检查报价方向，或切换起点。';
  } else if (r.net <= 1e-10) {
    let noFee = withGraph({ ...g, fee: 0 }, solve);
    msg =
      noFee.net > 1e-10
        ? '当前每笔额外费用抵消了利润。取消额外费率后，最优收益率可达 ' + pct(noFee.net) + '。'
        : '所选条件下没有盈利闭环。即使取消额外费用，也无法超过盈利阈值。';
  } else {
    let len = r.path.findIndex((e) => e.b === g.start) + 1;
    let reps =
      len > 0 &&
      r.path.length % len === 0 &&
      r.path.every((e, i) => e.a === r.path[i % len].a && e.b === r.path[i % len].b)
        ? r.path.length / len
        : 1;
    msg =
      (reps > 1
        ? '同一闭环重复 ' + reps + ' 圈，单圈收益率 ' + pct(evaluate(r.path.slice(0, len)).net) + '。'
        : '') +
      '从 ' +
      money(g.amt, g.start) +
      ' 出发，' +
      r.path.length +
      ' 步回到 ' +
      amount +
      '。';
  }
  return (
    '<section class="insight panel"><div class="row"><span class="roundIcon">' +
    I('layers') +
    '</span><div><b>' +
    (selected ? '所选简单环' : r.net === null ? '回程诊断' : r.net > 1e-10 ? '路径解析' : '成本诊断') +
    '</b><p>' +
    msg +
    '</p></div></div><button onclick="go(4)">逐层看算法 ' +
    I('right') +
    '</button></section>'
  );
}
function guide() {
  popup(
    '课堂演示指南',
    '<p><b>01　复现原题</b><br>工作台选原题，点击「原题复现 · 1 USD」。对比 2、3、6 步和每笔 3% 的结果。</p><p><b>02　演示算法</b><br>进入算法演示，播放或拖动进度，点击表头看任意层。这里按当前参数求最优回程，雷达选择的简单环可能不同。</p><p><b>03　解释起点限制</b><br>非连通图中美元无法参与其他分量的盈利环。用机会雷达扫描所有起点，再对照数据管理的网络体检。</p><p><b>04　保存与比较</b><br>在实验记录选择 A、B 两次检测。浏览器保留最近 30 条，可通过数据管理备份到 JSON。换浏览器、端口或文件位置需重新导入。</p><p class="muted">Ctrl + Enter 检测，Ctrl + Z / Y 撤销或重做。支持 100 个节点、10,000 条有向边和 100 步。工作台和雷达统一调用本机 C++，课堂演示仅用于说明过程。</p>',
    null,
    '知道了',
  );
}
function keepDraft() {
  if (page !== 0 || !$('issue') || !$('issue').textContent) return null;
  return ['amt', 'start', 'fee', 'steps', 'solver'].map((i) => $(i).value);
}
function redrawGraph(newMode = mode, isFull = full) {
  let draft = keepDraft();
  mode = newMode;
  full = isFull;
  zoom = 1;
  panX = panY = 0;
  render();
  if (draft) {
    ['amt', 'start', 'fee', 'steps', 'solver'].forEach((id, i) => ($(id).value = draft[i]));
    dirty();
    syncParams();
  }
}
let panX = 0,
  panY = 0;
function dragGraph() {
  const el = $('canvas');
  if (!el || useCanvas()) return;
  let anchor = null;
  el.onpointerdown = (e) => {
    if (e.target.closest('.target') || e.button !== 0) return;
    anchor = [e.clientX, e.clientY, panX, panY];
    el.setPointerCapture(e.pointerId);
  };
  el.onpointerup = el.onpointercancel = () => (anchor = null);
  el.onpointermove = (e) => {
    if (!anchor) return;
    let rect = el.getBoundingClientRect(),
      small = rect.width < 550,
      ratio = Math.max((small ? 475 : 760) / rect.width, (small ? 340 : 356) / rect.height);
    panX = Math.max(-280, Math.min(280, anchor[2] + (e.clientX - anchor[0]) * ratio));
    panY = Math.max(-140, Math.min(140, anchor[3] + (e.clientY - anchor[1]) * ratio));
    paintGraph();
  };
  el.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      scale(e.deltaY > 0 ? 0.9 : 1.1);
    }
  };
}
function radarStrip(found) {
  if (!found.length)
    return '<div class="panel pad between bar"><div><b>当前没有达标的简单环</b><p class="muted">尝试增加步数或降低额外手续费。</p></div><button onclick="go(0)">调整检测条件</button></div>';
  let max = found[0].net;
  return (
    '<section class="panel radarBars"><div class="between"><h2>' +
    I('chart') +
    '净收益率排名</h2><small>结果前 ' +
    Math.min(found.length, 5) +
    ' 条 · 点击查看</small></div>' +
    found
      .slice(0, 5)
      .map(
        (r, i) =>
          "<button onclick=\"radarFilter='';inspect(" +
          i +
          ')" title="' +
          routeName(r.path) +
          '"><span>' +
          routeName(r.path) +
          '</span><div><i style="width:' +
          (isFinite(max) ? (100 * r.net) / max : r.net === max ? 100 : 0) +
          '%"></i></div><b>' +
          pct(r.net) +
          '</b></button>',
      )
      .join('') +
    '</section>'
  );
}
function setView(n) {
  $('toast').textContent = '';
  level = 0;
  page = n;
  panX = panY = 0;
  zoom = 1;
  stopLesson();
  if (n === 4) selected = null;
  render();
  window.scrollTo(0, 0);
}
function go(n) {
  if (keepDraft() && n !== page) {
    popup(
      '参数尚未运行',
      '<p>切换页面将放弃未运行的输入，保留上一次检测结果。</p>',
      () => setView(n),
      '放弃输入并切换',
    );
    return;
  }
  if (n !== page) setView(n);
}

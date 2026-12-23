// One row per exact step count. The interactive trace is independent of the native result.
function solve() {
  const group = components().find((a) => a.includes(g.start)),
    out = adjacency();
  const inside = new Set(group),
    gains = new Map(g.edges.map((e) => [e, gain(e, g.fee)]));
  const dist = new Map([[g.start, 0]]),
    q = [g.start];
  for (let v of q)
    for (let e of g.edges)
      if (e.b === v && !dist.has(e.a)) {
        dist.set(e.a, dist.get(v) + 1);
        q.push(e.a);
      }
  let rows = [new Map([[g.start, { score: 0 }]])],
    best = null,
    bestK = 0,
    stats = [{ tried: 0, removed: 0, updates: 0 }],
    total = 0,
    skips = 0,
    updates = 0;
  for (let k = 1; k <= g.k; k++) {
    const row = new Map(),
      counter = { tried: 0, removed: 0, updates: 0 };
    for (let [u, p] of rows[k - 1])
      for (let e of out.get(u)) {
        counter.tried++;
        total++;
        if (!inside.has(e.b) || (dist.get(e.b) ?? Infinity) > g.k - k) {
          counter.removed++;
          skips++;
          continue;
        }
        let score = p.score + gains.get(e);
        if (!row.has(e.b) || row.get(e.b).score < score) {
          row.set(e.b, { score, e });
          counter.updates++;
          updates++;
        }
      }
    stats.push(counter);
    rows.push(row);
    let ret = row.get(g.start);
    if (ret && (!best || ret.score > best.score + 1e-14)) {
      best = ret;
      bestK = k;
    }
  }
  const path = [];
  let v = g.start;
  for (let t = bestK; t > 0; t--) {
    let e = rows[t].get(v).e;
    path.unshift(e);
    v = e.a;
  }
  const r = {
    rows,
    group,
    stats,
    total,
    skips,
    updates,
    bestK,
    ...(path.length ? evaluate(path) : { path, steps: [], net: null }),
  };
  return r;
}
function rawGraph(m) {
  return [
    m.nodes.length + ' ' + m.edges.length,
    ...m.nodes,
    ...m.edges.map((e) => [e.a, e.b, e.r].join(' ')),
  ].join('\n');
}
let level = 0,
  lessonTimer,
  lessonView = 0;
function stopLesson() {
  clearInterval(lessonTimer);
  lessonTimer = null;
}
function teachAt(v) {
  level = Math.max(0, Math.min(g.k, v));
  let holder = $('lesson');
  if (holder) {
    holder.innerHTML = lessonContents();
    let col = holder.querySelector('th.now');
    if (col) {
      let sc = col.closest('.scroll');
      sc.scrollLeft = Math.max(0, col.offsetLeft - sc.clientWidth * 0.65);
    }
  }
}
function lessonAuto() {
  if (lessonTimer) {
    stopLesson();
    teachAt(level);
    return;
  }
  if (level === g.k) level = 0;
  lessonTimer = setInterval(() => {
    if (level + 1 >= g.k) stopLesson();
    teachAt(level + 1);
  }, 1300);
  teachAt(level);
}
function lesson() {
  level = Math.min(g.k, level);
  return '<div id="lesson">' + lessonContents() + '</div>';
}
function stateText(item) {
  if (!item) return '—';
  let x = Math.exp(item.score) * g.amt;
  return x > 0 && isFinite(x) ? fmt(x) : '10^' + ((item.score + logDecimal(g.amt)) / Math.LN10).toFixed(2);
}
function lessonContents() {
  const r = result,
    k = level,
    row = r.rows[k],
    counter = r.stats[k],
    top = k === 0 ? '初始化本金' : k === g.k ? '核对最优回程' : '从第 ' + (k - 1) + ' 层向右兑换';
  let candidates = Array.from(row.entries()),
    primary = row.get(g.start) || candidates[0]?.[1],
    edge = primary?.e;
  let math = !k
    ? money(g.amt, g.start)
    : edge
      ? stateText(r.rows[k - 1].get(edge.a)) +
        ' ' +
        edge.a +
        ' × ' +
        rate(edge.r) +
        (edge.f ? ' × ' + (1 - edge.f / 100).toFixed(5) : '') +
        (g.fee ? ' × ' + (1 - g.fee / 100).toFixed(5) : '') +
        ' ≈ ' +
        stateText(primary) +
        ' ' +
        edge.b
      : '没有可保留的状态';
  let msg =
    k === 0
      ? '第 0 层只有起点持有本金。每条边严格向右跨一层，同一币种再次出现时，已处在不同状态。'
      : k === g.k
        ? r.net === null
          ? '在步数上限内找不到回程。'
          : '比较第 1 至 ' + g.k + ' 层的回程，最佳为第 ' + r.bestK + ' 层，净收益率 ' + pct(r.net) + '。'
        : '对同一目标币种，只记录当前层金额最大的方案和它的前驱。灰色节点代表本层未保留的状态。';
  let rows = g.nodes
    .map(
      (n) =>
        '<tr><td><b>' +
        n +
        '</b></td>' +
        r.rows
          .map(
            (m, i) =>
              '<td class="' +
              (k === i ? 'now ' : '') +
              (n === g.start && i === r.bestK && i && k >= i ? 'best' : '') +
              '" title="' +
              (i <= k && m.get(n)?.e ? '前驱 ' + m.get(n).e.a : '') +
              '">' +
              (i <= k ? stateText(m.get(n)) : '·') +
              '</td>',
          )
          .join('') +
        '</tr>',
    )
    .join('');
  let path = traceView(r, k);
  return (
    '<div class="grid tutor"><section class="panel graph">' +
    world +
    '<div class="between graphTop"><h2>' +
    I('layers') +
    '分层有向无环图</h2><span class="lessonBadge">第 ' +
    k +
    ' / ' +
    g.k +
    ' 层</span></div><div class="sceneBox">' +
    path +
    '</div><div class="lessonControls"><button onclick="stopLesson();teachAt(0)" title="回到初始层">' +
    I('reset') +
    '</button><button onclick="stopLesson();teachAt(level-1)" ' +
    (!k ? 'disabled' : '') +
    '>上一步</button><input type="range" aria-label="演示层数" min="0" max="' +
    g.k +
    '" value="' +
    k +
    '" onchange="stopLesson();teachAt(+this.value)"><button onclick="stopLesson();teachAt(level+1)" ' +
    (k === g.k ? 'disabled' : '') +
    '>下一步</button><button class="play" onclick="lessonAuto()">' +
    I(lessonTimer ? 'stop' : 'play') +
    (lessonTimer ? '暂停' : '播放') +
    '</button></div></section>' +
    '<section class="panel pad explain"><div class="between"><h2>' +
    I('list') +
    '计算过程</h2><button class="link" onclick="go(0)">调整条件 ' +
    I('right') +
    '</button></div><p class="muted">' +
    g.start +
    ' 起步　·　本金 ' +
    g.amt +
    '　·　每笔额外费率 ' +
    g.fee +
    '%</p><div class="formula"><small>第 ' +
    k +
    ' 层</small><h3>' +
    top +
    '</h3><strong>' +
    math +
    '</strong></div><p>' +
    msg +
    '</p><div class="lessonStats">' +
    [
      ['检查边', counter.tried],
      ['剪枝', counter.removed],
      ['更新', counter.updates],
    ]
      .map(([t, n]) => '<div><small>' + t + '</small><b>' + n + '</b></div>')
      .join('') +
    '</div><button class="primary" onclick="stopLesson();teachAt(g.k)">查看最终回程 ' +
    I('right') +
    '</button></section>' +
    '<section class="panel matrix"><div class="between cap"><h2>' +
    I('data') +
    '动态规划状态表</h2><span class="muted">点击列标题跳转</span></div><div class="scroll"><table><thead><tr><th>币种</th>' +
    r.rows
      .map(
        (m, i) =>
          '<th class="' +
          (k === i ? 'now' : '') +
          '"><button class="plain" onclick="stopLesson();teachAt(' +
          i +
          ')">第 ' +
          i +
          ' 层</button></th>',
      )
      .join('') +
    '</tr></thead><tbody>' +
    rows +
    '</tbody></table></div><div class="info">每格表示恰好兑换该次数后的最大保留金额。横线表示不可达或已剪枝，圆点表示尚未演示。' +
    (k === g.k && r.bestK ? '<br><b class="green">最优路径　' + routeName(r.path) + '</b>' : '') +
    '</div></section>' +
    '<section class="panel pad bench"><div class="between"><h2>' +
    I('chart') +
    '剪枝效果</h2><button class="link" onclick="complexity()">原理 ' +
    I('help') +
    '</button></div>' +
    meter('逐层扫描全部边', g.edges.length * g.k, g.edges.length * g.k, '#8da1bd') +
    meter('仅检查可达状态的出边', r.total, g.edges.length * g.k, '#3887e6') +
    meter('剪枝后参与计算的边', r.total - r.skips, g.edges.length * g.k, '#00b18a') +
    '<p class="muted" id="proof">' +
    '按当前起点演示分层递推，不含预处理。正式判定以工作台 C++ 结果为准。' +
    '</p></section></div>'
  );
}
function meter(t, n, max, col) {
  return (
    '<div class="meter"><div class="between"><span>' +
    t +
    '</span><b>' +
    n +
    ' 次</b></div><div><i style="background:' +
    col +
    ';width:' +
    (max ? (n / max) * 100 : 0) +
    '%"></i></div></div>'
  );
}
function complexity() {
  popup(
    '剪枝怎样减少计算',
    '<p>先用 Tarjan 找到起点所在的强连通分量，再沿反向边做广度优先搜索，计算各节点返回起点所需的最少步数。</p><p>若所需步数超过剩余次数，就跳过这个候选。统计只计递推阶段的边检查次数，预处理另需 O(V + E) 时间。</p><p>完整求解时间为 O(K(V + E))，保存全部层的金额与前驱需要 O(KV + E) 空间。K 是步数上限。</p>',
  );
}
function traceView(r, k) {
  const compact = innerWidth < 600,
    w = compact ? 465 : 760,
    h = 326,
    cols = compact ? 3 : 5;
  let end = Math.min(g.k, Math.max(cols - 1, k + 1)),
    beg = Math.max(0, end - cols + 1),
    names = [g.start, ...r.path.map((e) => e.b)];
  let ns = [...new Set([...names.slice(beg, end + 1), ...r.rows[k].keys(), ...g.nodes])].slice(0, 5);
  let X = (i) => 65 + ((w - 130) * (i - beg)) / (end - beg),
    Y = (n) => 159 + (ns.indexOf(n) - (ns.length - 1) / 2) * Math.min(78, 230 / Math.max(1, ns.length - 1));
  let svg = '<svg class="net" viewBox="0 0 ' + w + ' ' + h + '">';
  for (let i = beg; i <= end; i++) {
    let x = X(i);
    if (i === k)
      svg +=
        '<rect x="' +
        (x - 55) +
        '" y="1" width="110" height="302" rx="14" fill="#4785ee10" stroke="#4785ee4d"/>';
    svg += txt(x, 23, '第 ' + i + ' 层', 14, i === k ? '#194acc' : '#455e88');
    if (i === end) continue;
    for (let e of g.edges) {
      if (!ns.includes(e.a) || !ns.includes(e.b)) continue;
      let on = i < k && r.rows[i + 1].get(e.b)?.e === e,
        win = on && k === g.k && r.path[i] === e,
        col = win ? '#009370' : on ? '#4576de' : '#6485b93b';
      let y = Y(e.a),
        z = Y(e.b);
      svg +=
        '<path d="M' +
        x +
        ' ' +
        y +
        'L' +
        X(i + 1) +
        ' ' +
        z +
        '" stroke="' +
        col +
        '" stroke-width="' +
        (on ? 2.8 : 1) +
        '"/><path transform="translate(' +
        (x + X(i + 1)) / 2 +
        ' ' +
        (y + z) / 2 +
        ') rotate(' +
        (Math.atan2(z - y, X(i + 1) - x) * 180) / Math.PI +
        ')" d="M6 0 -5 -5 -3 0 -5 5Z" fill="' +
        col +
        '"/>';
    }
  }
  for (let i = beg; i <= end; i++)
    for (let n of ns) {
      let cell = i <= k ? r.rows[i].get(n) : null,
        win = k === g.k && names[i] === n && r.path.length,
        col = win ? '#8ce6ca' : cell ? '#bbd6ff' : '#f8fbff',
        ink = cell ? '#102f60' : '#516a91';
      let text = cell ? stateText(cell) : '';
      svg +=
        '<g transform="translate(' +
        X(i) +
        ' ' +
        Y(n) +
        ')"><rect x="-44" y="-22" width="88" height="44" rx="10" fill="' +
        col +
        '" stroke="#4e7fc733"/>' +
        txt(0, cell ? -2 : 5, n, 14, ink, 650) +
        (cell ? txt(0, 15, text, Math.min(12, 123 / text.length), ink) : '') +
        '</g>';
    }
  return (
    svg +
    txt(
      w / 2,
      322,
      (g.nodes.length > 5 || g.k >= cols ? '局部视图 · ' : '') + '每向右一层，完成一次兑换',
      13,
      '#435d82',
    ) +
    '</svg>'
  );
}

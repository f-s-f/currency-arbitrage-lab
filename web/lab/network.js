let network = null;
function releaseView() {
  network?.dispose();
  network = null;
}
function useCanvas() {
  return (
    mode === 2 ||
    (mode === 0 && (g.nodes.length > 6 || g.edges.length > 16 || g.nodes.some((n) => n.length > 7)))
  );
}
function drawNetwork(wrap) {
  const path = result.path;
  if (!network) {
    wrap.innerHTML =
      '<canvas class="net" id="free"></canvas><div id="networkBlank"></div><div class="floating" id="focusInfo"></div><span class="layoutNote">' +
      (g.edges.length > 500
        ? '背景抽样 · 计算使用全部 ' + g.edges.length + ' 条边'
        : '拖动节点 · 点击查看关联报价') +
      '</span>';
    network = lib.createGraphView($('free'), $('networkBlank'), focusNode);
    network.setGraph(asGraph(g), '', false, simulation(g));
  }
  network.setCycle(frame < 0 ? result.ids : [result.ids[frame]]);
  $('play').innerHTML =
    frame < 0 ? I('play') + '路径回放' : I('stop') + (frame + 1) + ' / ' + path.length + '　停止';
  document.querySelectorAll('[data-step]').forEach((el, i) => el.classList.toggle('selrow', frame === i));
}
function focusNode(n) {
  network.focusCurrency(n);
  const enter = g.edges.filter((e) => e.b === n).length,
    leave = g.edges.filter((e) => e.a === n).length;
  $('focusInfo').innerHTML = !n
    ? ''
    : '<b>' +
      n +
      '</b>　入 ' +
      enter +
      ' / 出 ' +
      leave +
      '　<button onclick="useNode(' +
      g.nodes.indexOf(n) +
      ')">设为起点</button><button onclick="search=g.nodes[' +
      g.nodes.indexOf(n) +
      '];routeOnly=false;go(2)">关联报价</button>';
}
async function exportPNG() {
  if (keepDraft()) return notify('请先运行检测。');
  try {
    let img = network?.snapshot();
    if (!img) {
      const svg = $('canvas').querySelector('svg').cloneNode(true);
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svg.setAttribute('width', svg.viewBox.baseVal.width * 2);
      svg.setAttribute('height', svg.viewBox.baseVal.height * 2);
      const url = URL.createObjectURL(new Blob([svg.outerHTML], { type: 'image/svg+xml' }));
      img = new Image();
      img.src = url;
      try {
        await img.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const c = document.createElement('canvas');
    c.width = 1800;
    const segments = [],
      sim = simulation(g) && lib.simulationDetails(g.key, asGraph(g));
    let line = '';
    for (const name of [g.start, ...result.path.map((e) => e.b)]) {
      if (line.length + name.length > 73) {
        segments.push(line);
        line = '→ ' + name;
      } else line += (line ? ' → ' : '') + name;
    }
    if (line) segments.push(line);
    c.height = 1180 + Math.max(segments.length - 1, 0) * 50 + (sim ? 62 : 0);
    const ctx = c.getContext('2d'),
      scale = Math.min(1660 / img.width, 810 / img.height);
    let bg = ctx.createLinearGradient(0, 0, 1800, 1180);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(1, '#e9f2ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1800, c.height);
    ctx.drawImage(
      img,
      (1800 - img.width * scale) / 2,
      565 - (img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    );
    function label(y, t, color = '#1e3760', size = 33) {
      ctx.font = '600 ' + size + 'px "Microsoft YaHei"';
      ctx.fillStyle = color;
      ctx.fillText(t, 65, y, 1670);
    }
    label(78, '汇环实验室    /    ' + g.title + '    ·    ' + methodsUI[g.method], '#2357c7', 46);
    label(
      139,
      '本金 ' +
        g.amt +
        ' ' +
        g.start +
        '    ' +
        (g.method === 'analyze'
          ? '原始报价全图检测，不另扣费'
          : (g.all ? '全部起点' : '指定起点') + '   ≤ ' + g.k + ' 步    额外费率 ' + g.fee + '%') +
        '    ' +
        g.nodes.length +
        ' 个节点   ' +
        g.edges.length +
        ' 条边',
      '#53698e',
    );
    if (result.path.length) segments.forEach((line, i) => label(1030 + i * 50, line));
    else label(1030, emptyHint());
    if (sim)
      label(
        c.height - 134,
        sim.path + '　变动边 ' + sim.quote + '　固定一圈 ' + sim.change + '%（未另扣费）',
        '#3b577b',
        30,
      );
    label(
      c.height - 67,
      result.path.length
        ? routeLabel() +
            '    ' +
            percentText(result) +
            '%    回程 ' +
            fmt(result.value) +
            ' ' +
            g.start +
            '    收益 ' +
            sg(result.profit)
        : '未检出达标路线',
      result.hasCandidate ? '#2357c7' : '#c44931',
      45,
    );
    const a = document.createElement('a');
    a.download = '汇环实验-' + g.start + '.png';
    a.href = c.toDataURL();
    a.click();
  } catch (e) {
    notify('导出失败，请重试。' + e.message);
  }
}

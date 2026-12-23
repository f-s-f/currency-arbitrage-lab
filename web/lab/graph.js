const world =
  '<svg class="world" viewBox="0 0 900 500" preserveAspectRatio="xMidYMid slice"><defs><pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle r="1.25" cx="2" cy="2" fill="#6394a2" opacity=".66"/></pattern></defs><path fill="url(#dots)" d="M12 117 57 96 112 90 145 57 203 65 235 48 258 74 241 87 281 103 301 139 262 157 225 197 190 210 199 235 221 250 238 243 266 254 288 279 340 300 319 342 292 365 278 406 258 445 244 409 246 354 224 329 217 294 229 266 180 246 145 231 112 191 107 146 73 133 32 147Z M259 53 315 30 389 45 362 83 310 119 300 73Z M400 189 432 162 422 138 467 121 474 80 492 68 517 91 552 80 580 87 621 60 700 61 747 81 797 73 889 111 855 131 809 136 797 165 774 189 762 226 724 245 719 280 697 268 671 224 650 221 624 269 598 231 570 211 549 224 574 250 535 283 516 322 502 378 469 395 446 332 442 288 409 291 375 256 381 222 412 202 460 209 473 184 440 164 424 193Z M745 342 791 315 814 331 825 303 850 360 840 395 811 414 784 380 739 396 727 370Z M409 132 398 143 407 160 419 144ZM536 334 543 316 551 311 546 343 533 351ZM687 281 715 307 769 316 736 292ZM794 179 801 204 783 214ZM859 435 880 398 880 418Z"/></svg>';
function txt(x, y, s, size = 14, color = '#243a61', weight = 550) {
  return (
    '<text text-anchor="middle" x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    color +
    '" font-size="' +
    size +
    '" font-weight="' +
    weight +
    '">' +
    s +
    '</text>'
  );
}
function graphPanel() {
  return (
    '<section class="panel graph ' +
    (full ? 'full' : '') +
    '" id="graph">' +
    world +
    '<div class="between graphTop"><h2>' +
    I('net') +
    '汇率网络<span>' +
    g.nodes.length +
    ' 个节点　/　' +
    g.edges.length +
    ' 条报价</span></h2><div class="row seg">' +
    ['有向图', '分层 DAG', '自由布局']
      .map(
        (s, i) =>
          '<button class="' +
          (i === mode ? 'on' : '') +
          '" onclick="redrawGraph(' +
          i +
          ')">' +
          s +
          '</button>',
      )
      .join('') +
    '</div></div><div class="sceneBox" id="canvas"></div><div class="between graphBottom"><div class="row"><button title="缩小" onclick="scale(.85)">' +
    I('minus') +
    '</button><button title="放大" onclick="scale(1.2)">' +
    I('plus') +
    '</button><button title="还原" onclick="panX=panY=0;zoom=1;network?.reset();paintGraph()">' +
    I('reset') +
    '</button><button title="切换全屏" onclick="redrawGraph(mode,!full)">' +
    I('expand') +
    '</button><button title="导出 PNG 图片" onclick="exportPNG()">' +
    I('export') +
    '</button></div><button class="play"  id="play" ' +
    (!result.path.length ? 'disabled' : '') +
    ' onclick="replay()">' +
    I('play') +
    '路径回放</button></div></section>'
  );
}
function scale(k) {
  if (network) return network.zoomBy(k);
  zoom = Math.max(0.6, Math.min(2.5, zoom * k));
  paintGraph();
}
function stopPlay() {
  clearInterval(playTimer);
  playTimer = null;
  frame = -1;
}
function replay() {
  if (playTimer) {
    stopPlay();
    paintGraph();
    return;
  }
  frame = 0;
  paintGraph();
  playTimer = setInterval(() => {
    if (++frame >= result.path.length) stopPlay();
    paintGraph();
  }, 1400);
}
function paintGraph() {
  let wrap = $('canvas');
  if (!wrap) return;
  if (useCanvas()) return drawNetwork(wrap);
  let small = wrap.clientWidth < 550,
    w = small ? 475 : 760,
    h = small ? 340 : 356;
  let path = result.path,
    current = path[frame],
    green = result.net > 1e-10 ? '#057f68' : '#bd492e';
  let svg =
    '<defs><filter id="halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter><linearGradient id="mint" x2="0.75" y2="1"><stop stop-color="#eff8ff"/><stop offset="1" stop-color="#8ebdff"/></linearGradient><linearGradient id="silver" x2="0.4" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#abcffb"/></linearGradient></defs>';
  if (mode) {
    svg += layerGraph(w, h, green);
  } else {
    let list = g.nodes.slice();
    if (list.length === 3 && path.length >= 3 && new Set([path[0].a, path[0].b, path[1].b]).size === 3) {
      list = [path[0].a, path[0].b, path[1].b];
    }
    let n = list.length,
      x = w / 2,
      y = h / 2,
      r = n <= 3 ? 34 : n < 7 ? 25 : n < 12 ? 19 : 13,
      coords = list.map((v, i) => {
        if (n === 3)
          return [
            [x, 55],
            [w - (small ? 75 : 154), h - 83],
            [small ? 75 : 154, h - 83],
          ][i];
        if (n === 1) return [x, y - 15];
        let a = (i * 2 * Math.PI) / n - (n === 2 ? 0 : Math.PI / 2);
        return [x + Math.cos(a) * w * 0.365, y - 10 + Math.sin(a) * (h * 0.33)];
      });
    let labels = '',
      active = path.map((e) => e.a + ':' + e.b),
      highlight = (e) =>
        frame >= 0 ? e.a === current.a && e.b === current.b : active.includes(e.a + ':' + e.b);
    if (n === 3)
      svg +=
        '<g class="orbits" transform="translate(' +
        x +
        ' ' +
        (h / 2 + 13) +
        ')"><circle class="orbit" fill="none" r="129" stroke="#467bc742" stroke-dasharray="2 8"/><circle class="orbit" fill="none" r="150" stroke="#5b8eda1f" stroke-dasharray="58 19"/><circle fill="none" r="106" stroke="#5b8eda1c"/></g>';
    if (n === 3)
      svg +=
        '<path d="M' + coords.join(' L') + 'Z" fill="#729ff408" stroke="#4978d53b" stroke-dasharray="4 7"/>';
    [...g.edges]
      .sort((a, b) => +highlight(a) - highlight(b))
      .forEach((e) => {
        let [x1, y1] = coords[list.indexOf(e.a)],
          [x2, y2] = coords[list.indexOf(e.b)],
          on = highlight(e),
          color = on ? green : '#637fae',
          dx = x2 - x1,
          dy = y2 - y1,
          d = Math.hypot(dx, dy);
        if (!d) {
          svg +=
            '<path d="M' +
            (x1 - r) +
            ' ' +
            y1 +
            'c-48 -52 48 -52 ' +
            r * 2 +
            ' 0" stroke="' +
            color +
            '" fill="none" stroke-width="2"/>';
          return;
        }
        let nx = dy / d,
          ny = -dx / d,
          bend =
            n === 3
              ? list.indexOf(e.b) === (list.indexOf(e.a) + 1) % 3
                ? small
                  ? 41
                  : 58
                : 8
              : n > 8
                ? 12
                : n === 2
                  ? 50
                  : 30,
          mx = (x1 + x2) / 2 + nx * bend,
          my = (y1 + y2) / 2 + ny * bend;
        let control = [mx + nx * bend, my + ny * bend],
          curve = (t) => [
            (1 - t) ** 2 * x1 + 2 * t * (1 - t) * control[0] + t * t * x2,
            (1 - t) ** 2 * y1 + 2 * t * (1 - t) * control[1] + t * t * y2,
          ];
        let t = Math.min(0.35, (r + 10) / Math.hypot(d, 4 * bend)),
          aa = curve(t),
          bb = curve(1 - t),
          cc = curve(0.5),
          q = [2 * cc[0] - (aa[0] + bb[0]) / 2, 2 * cc[1] - (aa[1] + bb[1]) / 2];
        let line = 'M' + aa + ' Q' + q + ' ' + bb,
          angle = (Math.atan2(bb[1] - q[1], bb[0] - q[0]) * 180) / Math.PI;
        if (on)
          svg +=
            '<path d="' +
            line +
            '" stroke="' +
            color +
            '" stroke-width="6" opacity=".42" fill="none" filter="url(#halo)"/>';
        svg +=
          '<path d="' +
          line +
          '" fill="none" stroke="' +
          color +
          '" opacity="' +
          (on ? 1 : 0.62) +
          '" stroke-width="' +
          (on ? 2.6 : 1.35) +
          '"/><path transform="translate(' +
          bb +
          ') rotate(' +
          angle +
          ')" d="M3 0 -11 -6 -8 0 -11 6Z" fill="' +
          color +
          '"/>';
        if (on)
          svg +=
            '<path class="trail" d="' +
            line +
            '" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 73" fill="none"/>';
        if (n <= 2 || (n === 3 && (g.edges.length <= 3 || on) && bend !== 8) || (n >= 4 && n <= 6 && on)) {
          let s = '× ' + rate(e.r),
            ww = Math.max(88, s.length * 9 + 15);
          labels +=
            '<g class="target" onclick="editEdge(' +
            g.edges.indexOf(e) +
            ')" transform="translate(' +
            mx +
            ' ' +
            my +
            ')"><title>修改 ' +
            e.a +
            ' → ' +
            e.b +
            ' 的报价</title><rect x="' +
            -ww / 2 +
            '" y="-15" width="' +
            ww +
            '" height="30" rx="9" fill="#ffffff" stroke="' +
            color +
            '" stroke-opacity=".6"/>' +
            txt(0, 5, s, 15, color, 650) +
            '</g>';
        }
      });
    svg += labels;
    list.forEach((v, i) => {
      let [cx, cy] = coords[i],
        start = v === g.start,
        focus = current && current.b === v;
      svg +=
        '<g transform="translate(' +
        cx +
        ' ' +
        cy +
        ')" class="target currency" onclick="useNode(' +
        g.nodes.indexOf(v) +
        ')"><title>设 ' +
        v +
        ' 为起点</title><circle r="' +
        (r + 8) +
        '" fill="' +
        (start ? '#5d9cfc28' : '#8aaaf312') +
        '" stroke="' +
        (focus ? green : start ? '#057f6887' : '#90b4ec45') +
        '" stroke-width="' +
        (focus ? 4 : 1) +
        '"/><circle r="' +
        r +
        '" fill="' +
        (start ? 'url(#mint)' : 'url(#silver)') +
        '" stroke="' +
        (start ? '#4c8ef7' : '#ffffff') +
        '" stroke-width="2"/>' +
        txt(0, r * 0.36, n > 8 ? v : coin(v), n > 8 ? Math.min(11, 41 / v.length) : r * 1.12, '#173968', 700);
      if (n <= 8) {
        let label = v + (start && n <= 3 ? ' · 起点' : '');
        svg += txt(0, r + 30, label, n <= 3 ? 18 : 15, start ? '#1b4ac4' : '#264371', 650).replace(
          '<text ',
          '<text stroke="#eff6ff" stroke-width="4" paint-order="stroke" ',
        );
      }
      svg += '</g>';
    });
    if (n === 3 && g.edges.length <= 3 && g.edges.every((e) => e.a !== e.b)) {
      let cy = small ? 200 : 193;
      svg +=
        '<circle cx="' +
        x +
        '" cy="' +
        cy +
        '" r="54" fill="#ffffffcc" stroke="#5b8ee133"/>' +
        txt(
          x,
          cy - 8,
          frame >= 0 ? '第 ' + (frame + 1) + ' 笔兑换' : path.length ? routeLabel() : '未形成回程',
          small ? 15 : 14,
          '#516b92',
          500,
        ) +
        txt(
          x,
          cy + 21,
          frame >= 0
            ? money(result.steps[frame].value, current.b)
            : path.length
              ? path.length + ' 步闭环'
              : '—',
          frame >= 0 ? 14 : small ? 20 : 22,
          '#173a74',
          650,
        );
    }
  }
  wrap.innerHTML =
    '<svg class="net" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" aria-label="套汇路径"><g transform="translate(' +
    (w / 2 + panX) +
    ' ' +
    (h / 2 + panY) +
    ') scale(' +
    zoom +
    ') translate(' +
    -w / 2 +
    ' ' +
    -h / 2 +
    ')">' +
    svg +
    '</g></svg>';
  $('play').innerHTML =
    frame < 0 ? I('play') + '路径回放' : I('stop') + (frame + 1) + ' / ' + path.length + '　停止';
  document.querySelectorAll('[data-step]').forEach((el, i) => el.classList.toggle('selrow', frame === i));
}
function layerGraph(w, h, green) {
  let path = result.path,
    cols = w < 550 ? 4 : 7,
    from = Math.max(0, (frame < 0 ? path.length : frame + 1) - cols + 1),
    end = Math.min(Math.max(g.k, path.length), from + cols - 1);
  let keys = [g.start, ...path.map((e) => e.b)],
    ns = [...new Set([...keys.slice(from, end + 1), ...g.nodes])].slice(0, 5),
    dx = (w - 118) / (end - from),
    dy = Math.min(65, 239 / Math.max(1, ns.length - 1)),
    X = (k) => 59 + dx * (k - from),
    Y = (n) => h * 0.51 + (ns.indexOf(n) - (ns.length - 1) / 2) * dy;
  let s = '';
  for (let k = from; k <= end; k++) {
    s += txt(X(k), 22, '第 ' + k + ' 层', 15, '#486287');
    if (k === end) continue;
    for (let e of g.edges) {
      if (!ns.includes(e.a) || !ns.includes(e.b)) continue;
      let on = path[k]?.a === e.a && path[k]?.b === e.b;
      s +=
        '<path d="M' +
        X(k) +
        ' ' +
        Y(e.a) +
        'L' +
        X(k + 1) +
        ' ' +
        Y(e.b) +
        '" stroke="' +
        (on ? green : '#6386bd44') +
        '" stroke-width="' +
        (on ? 3 : 1.2) +
        '"/>';
      if (on)
        s +=
          '<path transform="translate(' +
          (X(k) + dx * 0.55) +
          ' ' +
          (Y(e.a) * 0.45 + Y(e.b) * 0.55) +
          ') rotate(' +
          (Math.atan2(Y(e.b) - Y(e.a), dx) * 180) / Math.PI +
          ')" d="M6 0 -6 -6 -4 0 -6 6Z" fill="' +
          green +
          '"/>';
    }
  }
  for (let k = from; k <= end; k++) {
    for (let n of ns) {
      let on = keys[k] === n;
      s +=
        '<g transform="translate(' +
        X(k) +
        ' ' +
        Y(n) +
        ')"><rect x="-38" y="-21" width="76" height="42" rx="9" fill="' +
        (on ? (k === frame + 1 && frame >= 0 ? '#9fc7ff' : (green === '#057f68' ? '#a9ebdc' : '#ffd4c8')) : '#ffffff') +
        '" stroke="#497ed94a"/>' +
        txt(0, on ? 0 : 5, n, 14, on ? '#123565' : '#516a90') +
        (on ? txt(0, 15, fmt(k === 0 ? g.amt : result.steps[k - 1].value), 11, '#103460') : '') +
        '</g>';
    }
  }
  return (
    s +
    txt(
      w / 2,
      h - 7,
      '每向右一层兑换一次' + (g.nodes.length > 5 || g.k >= cols ? ' · 仅展示部分层或节点' : '') + '　→',
      14,
      '#425e87',
      400,
    )
  );
}
window.addEventListener('resize', () => {
  if (page === 0) paintGraph();
  if (page === 4) teachAt(level);
});

const $ = (id) => document.getElementById(id),
  copy = (v) => JSON.parse(JSON.stringify(v)),
  icons = {
    home: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    radar: 'M21 12a9 9 0 1 1-9-9m0 4a5 5 0 1 0 5 5m-5 0 8-8M12 12h.01',
    data: 'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
    history: 'M3 5v5h5M3 10a9 9 0 1 1 1.5 7M12 7v5l4 2',
    moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
    sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    help: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9.5 9a2.5 2.5 0 1 1 3.6 2.2Q12 12 12 13.5M12 17h.01',
    down: 'm6 9 6 6 6-6',
    export: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    layers: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    net: 'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M10 8l-4 7m8-7 4 7M8 18h8',
    play: 'M7 4 20 12 7 20Z',
    stop: 'M6 5h4v14H6zM15 5h4v14h-4z',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    expand: 'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
    check: 'm5 12 4 4 10-10',
    sliders: 'M3 7h5m4 0h9M3 17h10m4 0h4M8 5h4v4H8zM13 15h4v4h-4z',
    list: 'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1',
    chart: 'M3 3v17h18M6 8l5 4 4-2 6 6',
    right: 'M4 12h16m-6-6 6 6-6 6',
    cross: 'M6 6l12 12M6 18 18 6',
    undo: 'M4 5v6h6M4 11q5-7 12-4t3 12',
    redo: 'M20 5v6h-6M20 11q-5-7-12-4T5 19',
    scan: 'M9 3H4v5m11-5h5v5M9 21H4v-5m11 5h5v-5M3 12h18',
    reset: 'M4 5v5h5M4 10a8.5 8.5 0 1 1 1 7',
  };
function I(k) {
  return (
    '<svg aria-hidden="true" class="i" viewBox="0 0 24 24" fill="' +
    (['play', 'stop'].includes(k) ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[k] +
    '"/></svg>'
  );
}
const tabs = ['分析工作台', '机会雷达', '数据管理', '实验记录', '算法演示'],
  digits = (v, p = 2) => formatDecimal(v, p),
  signed = (v, p = 2) => (v > 0 ? '+' : '') + digits(v, p),
  pct = (v) => signed(v * 100) + '%',
  rate = (v) =>
    !isFinite(+v) || +v === 0
      ? String(v)
      : +v >= 1e6 || +v < 0.0001
        ? (+v).toExponential(3)
        : (+v).toFixed(8).replace(/(\.\d{4,}?)0+$/, '$1');
let scene = 0,
  g = copy(examples[0]),
  page = 0,
  mode = 0,
  zoom = 1,
  prev = [],
  future = [],
  records = [],
  result,
  selected = null,
  playTimer,
  frame = -1,
  full = false,
  radarFilter = '',
  order = 0,
  search = '',
  sort = 0,
  toastTimer;
const sym = {
  USD: '$',
  GBP: '£',
  FRF: '₣',
  EUR: '€',
  JPY: '¥',
  CNY: '¥',
  HKD: '$',
  SGD: '$',
  CAD: '$',
  AUD: '$',
  KRW: '₩',
  CHF: '₣',
};
const coin = (n) => sym[n.slice(0, 3)] || n[0],
  money = (n, c) => fmt(n) + ' ' + c,
  routeName = (path) => [path[0].a, ...path.map((e) => e.b)].join(' → '),
  gain = (e, f) => logDecimal(e.r) + Math.log1p(-e.f / 100) + Math.log1p(-f / 100);
function evaluate(path, amt = g.amt, f = g.fee) {
  let value = +amt,
    log = 0,
    steps = path.map((e) => {
      let before = value;
      log += gain(e, f);
      value = Math.exp(logDecimal(amt) + log);
      return { ...e, before, value };
    });
  if (steps.some((e) => !Number.isFinite(e.value) || e.value <= 0)) {
    value = '超出图示范围';
  }
  return {
    path,
    steps,
    value,
    profit: Math.abs(log) < 1e-15 ? 0 : value - amt,
    net: Math.abs(log) < 1e-15 ? 0 : Math.expm1(log),
    limit: -100 * Math.expm1(-path.reduce((s, e) => s + gain(e, 0), 0) / path.length),
  };
}
function adjacency() {
  let out = new Map(g.nodes.map((n) => [n, []]));
  for (let e of g.edges) out.get(e.a).push(e);
  return out;
}
function components() {
  let adj = adjacency(),
    idx = new Map(),
    low = new Map(),
    stack = [],
    open = new Set(),
    groups = [];
  function visit(v) {
    idx.set(v, idx.size);
    low.set(v, idx.get(v));
    stack.push(v);
    open.add(v);
    for (let { b } of adj.get(v)) {
      if (!idx.has(b)) {
        visit(b);
        low.set(v, Math.min(low.get(v), low.get(b)));
      } else if (open.has(b)) low.set(v, Math.min(low.get(v), idx.get(b)));
    }
    if (low.get(v) === idx.get(v)) {
      let part = [],
        x;
      do {
        x = stack.pop();
        open.delete(x);
        part.push(x);
      } while (x !== v);
      groups.push(part.reverse());
    }
  }
  g.nodes.forEach((v) => {
    if (!idx.has(v)) visit(v);
  });
  return groups;
}
function notify(t) {
  clearTimeout(toastTimer);
  $('toast').textContent = t;
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 3000);
}
function theme() {
  document.body.classList.toggle('night');
  $('theme').innerHTML = I(document.body.classList.contains('night') ? 'sun' : 'moon');
  saveLocal();
}
function opts(list, v) {
  return list.map((n) => '<option ' + (n === v ? 'selected' : '') + '>' + n + '</option>').join('');
}
function field(name, inner) {
  return '<label><span>' + name + '</span>' + inner + '</label>';
}
function amount(id, v, suffix = '') {
  return (
    '<div class="suff"><input id="' +
    id +
    '" inputmode="decimal" autocomplete="off" value="' +
    v +
    '"><b>' +
    suffix +
    '</b></div>'
  );
}
function numberInput(id, min, max, name, integer = false) {
  let s = $(id).value.trim(),
    n = Number(s);
  if (
    !/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) ||
    !Number.isFinite(n) ||
    n < min ||
    n > max ||
    (integer && !Number.isInteger(n))
  ) {
    $(id).focus();
    throw Error(name);
  }
  return n;
}
function popup(title, body, submit, ok = '确定') {
  $('modal').innerHTML =
    '<form id="popup"><div class="between"><h2>' +
    title +
    '</h2><button type="button" class="plain" title="关闭" onclick="closePop()">' +
    I('cross') +
    '</button></div>' +
    body +
    '<div class="issue" id="err" role="alert"></div><div class="end">' +
    (submit ? '<button type="button" onclick="closePop()">取消</button>' : '') +
    '<button class="primary">' +
    ok +
    '</button></div></form>';
  $('popup').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const button = e.target.querySelector('.primary');
      if (button.disabled) return;
      button.disabled = true;
      try {
        if (submit) await submit();
        if (e.target.isConnected) closePop();
      } finally {
        button.disabled = false;
      }
    } catch (e) {
      if ($('err')) $('err').textContent = e.message;
    }
  };
  $('modal').showModal();
}
function closePop() {
  $('modal').close();
}
function paint() {
  releaseView();
  stopPlay();
  stopLesson();
  if (page !== 0) full = false;
  $('nav').innerHTML = [0, 4, 1, 2, 3]
    .map(
      (i) =>
        '<button class="' +
        (i === page ? 'active' : '') +
        '" onclick="go(' +
        i +
        ')">' +
        I(['home', 'radar', 'data', 'history', 'layers'][i]) +
        tabs[i] +
        '</button>',
    )
    .join('');
  let title =
    '<div class="between title"><h1>' +
    ['套汇分析工作台', '套汇机会雷达', '数据管理', '实验记录', '分层 DAG 演示'][page] +
    '</h1><div class="row titleOps"><div class="scene">' +
    I('layers') +
    '<select aria-label="选择教学样例" onchange="changeScene(+this.value)">' +
    sceneOptions() +
    '</select>' +
    I('down') +
    '</div><button class="filmOpen" onclick="movie()">' +
    I('play') +
    '手续费演示</button><button class="exportBtn" title="导出检测报告" onclick="download()">' +
    I('export') +
    '<span>导出报告</span></button><button class="allData" onclick="exportEverything()" title="导出全部数据 ZIP">' +
    I('layers') +
    '导出全部</button></div></div>';
  result = page === 4 ? solve() : selected || nativeResult;
  if (!readError && !nativeResult.error) saveLocal();
  document.body.dataset.page = page;
  $('main').innerHTML =
    (page ? title : '') +
    [dashboard, radar, manage, historyView, lesson][page]() +
    '<div class="between foot"><span>B13　套汇问题　 /　 数据结构课程设计</span><span>教学模拟数据　 ·　 ' +
    (stored ? '已保存在本机' : '请导出备份') +
    '　 ·　 ' +
    'C++ / STL' +
    '</span></div>';
  if (page === 2) $('search').value = search;
  if (page === 0) {
    paintGraph();
    dragGraph();
    $('params').oninput = dirty;
    $('params').onchange = dirty;
    syncParams();
    fitRoute();
  }
}
function changeScene(n) {
  if (n === -1) {
    document.querySelector('.scene select').value = scene;
    return rawEditor(invalidExample);
  }
  let apply = () => {
    $('toast').textContent = '';
    level = 0;
    panX = panY = 0;
    scene = n;
    g = copy(examples[n]);
    prev = [];
    future = [];
    zoom = 1;
    selected = null;
    routeOnly = false;
    quotePage = 0;
    search = radarFilter = '';
    mode = simulation(g) ? 2 : 0;
    if (page === 3) page = 0;
    render();
  };
  if (g.edited || keepDraft()) {
    document.querySelector('.scene select').value = scene;
    popup(
      '切换样例',
      '<p>切换会丢弃未运行的参数与当前编辑历史。可先运行检测，在实验记录中保留快照。</p>',
      apply,
      '继续切换',
    );
  } else apply();
}

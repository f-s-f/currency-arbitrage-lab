// 单一求解入口。所有正式判断及实验快照均使用 C++ 的边编号和原始数值文本。
const methodsUI = { dag: '分层 DAG', analyze: 'Bellman–Ford', search: '简单环检索' };
let nativeResult,
  cacheKey = '',
  requestId = 0,
  radarData,
  radarAll = true,
  radarKey = '',
  ready = false;
function validName(v) {
  return lib.validCurrency(v) && !/[<>&"':]/u.test(v);
}
function positive(v) {
  return (
    ['string', 'number'].includes(typeof v) && String(v).length <= 512 && lib.isPositiveDecimal(String(v))
  );
}
function decimalInput(id, label) {
  const x = $(id).value.trim();
  if (!positive(x)) throw Error(label + '必须为正数，支持科学计数法。');
  return x;
}
function logDecimal(v) {
  if (+v > 0 && isFinite(+v)) return Math.log(+v);
  const [mant, ex = '0'] = String(v).replace(/^\+/, '').toLowerCase().split('e'),
    ds = mant.replace('.', ''),
    p = ds.search(/[1-9]/);
  return (
    Math.log(Number(ds[p] + '.' + ds.slice(p + 1, p + 16))) +
    Math.LN10 * (Number(ex) + (mant.includes('.') ? mant.indexOf('.') : mant.length) - p - 1)
  );
}
function formatDecimal(v, p) {
  const n = Number(v);
  if (!isFinite(n) || (n === 0 && /[1-9]/.test(String(v)))) return typeof v === 'string' ? v : '超出图示范围';
  return Math.abs(n) >= 1e10 || (n !== 0 && Math.abs(n) < 10 ** -p)
    ? n.toExponential(3)
    : n.toLocaleString('en-US', { minimumFractionDigits: p, maximumFractionDigits: p });
}
function netRate(e) {
  if (+e.r > 0 && isFinite(+e.r)) return rate(e.r * (1 - e.f / 100));
  const t = logDecimal(e.r) / Math.LN10 + Math.log10(1 - e.f / 100);
  return (10 ** (t - Math.floor(t))).toFixed(4) + 'e' + Math.floor(t);
}
function percentText(r) {
  return isFinite(r.net * 100) ? signed(r.net * 100) : r.raw.profitPercent || '超出范围';
}
function methodList() {
  return (
    '<select aria-label="求解算法" id="solver" onchange="syncParams()">' +
    Object.entries(methodsUI)
      .map(
        ([k, v]) => '<option value="' + k + '" ' + (g.method === k ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select><div class="switches">' +
    Object.entries(methodsUI)
      .map(
        ([k, v]) =>
          '<button data-solver="' + k + '" type="button" onclick="pickSolver(this)">' + v + '</button>',
      )
      .join('') +
    '</div>'
  );
}
function pickSolver(el) {
  $('solver').value = el.dataset.solver;
  dirty();
  syncParams();
}
function syncParams() {
  let raw = $('solver').value === 'analyze',
    spec = simulation(g);
  for (const el of document.querySelectorAll('[data-solver]')) {
    const on = el.dataset.solver === $('solver').value;
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', String(on));
  }
  for (let id of ['steps', 'start', 'fee']) $(id).disabled = raw;
  if (spec?.states) $('fee').disabled = true;
  if (spec?.maxSteps === 4) $('start').disabled = true;
  for (let el of document.querySelectorAll('.step button')) el.disabled = raw;
  if (raw && $('issue').textContent)
    $('issue').textContent = '全图检测原始报价，不限步、不另扣费。请运行检测。';
}
function solverHelp() {
  popup(
    '选择求解方式',
    '<p><b>分层 DAG</b>　限定最多 K 步，允许重复兑换。指定起点可查看未达标的可行回程，全部起点模式返回盈利最优解。</p><p><b>Bellman–Ford</b>　将原始报价变为负对数边权，在全图寻找一个盈利环。忽略起点、步数及两种外加费用，结果不保证最优。</p><p><b>简单环检索</b>　按步数和费用检索不重复经过中间节点的盈利环，去除起点旋转重复。可在机会雷达查看多个结果。</p><p>费用按每笔依次扣除。判断依据是 C++ 未经界面舍入的收益率，阈值为 10⁻¹⁰。</p>',
    () => setView(4),
    '查看分层过程',
  );
}
function routeLabel() {
  return selected
    ? '所选路线'
    : g.method === 'analyze'
      ? '原始闭环'
      : g.method === 'search'
        ? '首条简单环'
        : '最优回程';
}
function emptyHint() {
  if (result.error) return result.error;
  if (g.method === 'analyze')
    return result.raw?.below ? '检测到负环候选，但复核收益未超过阈值。' : '全图原始报价未检测到盈利环。';
  if (g.method === 'search') return searchHint(result.search);
  let n = result.raw?.minimumSteps;
  return (
    (result.raw?.feeBlocked ? '取消额外费后存在盈利回程。' : '') +
    (n > g.k
      ? '至少需要 ' + n + ' 步才能闭合，当前上限 ' + g.k + ' 步。'
      : g.all
        ? '全部起点在当前条件下均未找到达标回程。'
        : '当前起点没有可行回程，请检查报价方向或更换起点。')
  );
}
function searchHint(r) {
  return r
    ? '已发现 ' +
        r.found +
        ' 条盈利简单环，保留 ' +
        r.routes.length +
        ' 条。' +
        (r.truncated ? '已触及扫描上限，结果可能不完整。' : '') +
        (r.numericSkipped ? '数值越界跳过 ' + r.numericSkipped + ' 条。' : '')
    : '检索未完成。';
}
function contextHint() {
  if (g.method === 'analyze')
    return (
      'Bellman–Ford · 原始报价全图检测，不限步、不另扣费。' +
      (result.path.length ? '显示一个通过复核的盈利环，未作最优保证。' : emptyHint())
    );
  if (selected) return '已选中雷达中的简单环。重新运行可查看当前条件下的首条路线。';
  if (g.method === 'search') return searchHint(result.search) + ' 在「机会雷达」查看排名。';
  if (g.all)
    return (
      '分层 DAG · 比较所有起点的限步回程。' +
      (result.path.length ? '当前最佳起点为 ' + g.start + '。' : emptyHint())
    );
  return '';
}
function makeBody(action, m) {
  const ids = new Map(m.nodes.map((v, i) => [v, i])),
    raw = ['analyze', 'weights'].includes(action);
  let options = ['dag', 'search'].includes(action)
    ? [(m.all ? -1 : ids.get(m.start)) + ' ' + m.k + ' ' + m.fee]
    : [];
  return [
    ...options,
    'FEES ' + m.nodes.length + ' ' + m.edges.length,
    ...m.nodes,
    ...m.edges.map((e) => [ids.get(e.a), ids.get(e.b), e.r, raw ? 0 : e.f].join(' ')),
    '',
  ].join('\n');
}
async function requestAPI(action, m = g, source, signal) {
  const res = await fetch('/api/' + action + '?amount=' + encodeURIComponent(m.amt), {
    method: 'POST',
    body: source ?? makeBody(action, m),
    signal: signal || AbortSignal.timeout(30000),
  });
  const r = await res.json();
  if (action === 'analyze' && r.status === 'BelowProfitThreshold')
    return { hasCandidate: false, below: true };
  if (!res.ok || r.status !== 'Ok') {
    const reason = {
      InvalidInput: '输入有误，请检查金额、报价精度及参数范围',
      NumericError: '金额超出原生精度，请调整报价、本金或步数',
      InputTooLarge: '单次图数据不能超过 2 MiB',
      EngineUnavailable: '本机求解器不可用，请完整解压后重启',
      EmptyGraph: '图为空',
      BelowProfitThreshold: '收益未超过阈值',
    }[r.status];
    throw Error((reason || '求解未完成') + '（' + r.status + (r.stage ? ' · ' + r.stage : '') + '）');
  }
  return r;
}
async function validateModel(m) {
  await requestAPI('validate', m);
  return m;
}
function convert(r, m) {
  let ids = r?.edgeIds || [],
    path = ids.map((i) => m.edges[i]),
    group = withGraph(m, components).find((c) => c.includes(path[0]?.a || m.start));
  if (!ids.length)
    return {
      statusText: m.method === 'dag' && !m.all ? '无可行回程' : '未检出盈利环',
      ids,
      path,
      group,
      steps: [],
      net: null,
      hasCandidate: false,
      raw: r,
    };
  if (
    path.at(-1).b !== path[0].a ||
    ids.length !== r.steps.length ||
    path.some((e, i) => i && path[i - 1].b !== e.a)
  )
    throw Error('求解器返回的路径不连续。');
  const limit = -100 * Math.expm1(-path.reduce((s, e) => s + gain(e, 0), 0) / path.length);
  return {
    ids,
    path,
    group,
    limit,
    net: Number(r.profitRate),
    value: r.finalAmount,
    profit: r.profit,
    raw: r,
    hasCandidate: r.hasCandidate,
    steps: path.map((e, i) => ({
      ...e,
      before: r.steps[i].before,
      value: r.steps[i].after,
      actualRate: r.steps[i].rate,
    })),
  };
}
async function compute(m) {
  const out = await requestAPI(m.method || 'dag', m);
  if (out.routes) return { ...convert(out.routes[0], m), search: out };
  return convert(out, m);
}
function radarHint() {
  return (
    radarData.error || (radarAll ? '全图去重。' : '限定起点 ' + g.start + '。') + searchHint(radarData.raw)
  );
}
function scopeMenu() {
  if (simulation(g)?.maxSteps === 4) return '';
  return (
    '<button class="mini" onclick="radarAll=!radarAll;radarFilter=&#39;&#39;;render()">' +
    (radarAll ? '只查 ' + g.start : '查询全部起点') +
    '</button> '
  );
}
function badge(t) {
  document.querySelector('.system').innerHTML = '<i class="dot"></i>' + t;
}
async function render(save = false) {
  const id = ++requestId;
  let key = JSON.stringify(g);
  stopPlay();
  stopLesson();
  ready = false;
  try {
    if (
      key !== cacheKey ||
      save ||
      (!selected && nativeResult?.path.length && nativeResult.path[0].a !== g.start)
    ) {
      badge('计算中');
      $('main').inert = true;
      const r = await compute(g);
      if (id !== requestId) return false;
      nativeResult = r;
      if (!selected && r.path.length && (g.all || g.method === 'analyze')) g.start = r.path[0].a;

      cacheKey = JSON.stringify(g);
    }
    if (page === 1 && simulation(g)?.maxSteps === 4) radarAll = false;
    if (page === 1 && radarKey !== cacheKey + radarAll) {
      $('main').inert = true;
      const raw =
        g.method === 'search' && g.all === radarAll
          ? nativeResult.search
          : await requestAPI('search', { ...g, all: radarAll });
      if (id !== requestId) return false;
      radarData = {
        raw,
        total: raw.found,
        found: raw.routes.map((x) => convert(x, g)),
        count: raw.scanned,
        cut: raw.truncated,
      };
      radarKey = cacheKey + radarAll;
    }
    if (save) {
      records.unshift(record(g, scene, timeStamp(), nativeResult));
      viewA = 1;
      viewB = 0;
      readError = '';
      records = records.slice(0, 30);
    }
    badge('C++ 就绪');
  } catch (e) {
    if (id !== requestId) return false;
    let error = e.message.replace(/[<>&'"]/g, '');
    cacheKey = radarKey = '';
    selected = null;
    nativeResult = { ...convert(null, g), error, statusText: '未完成' };
    radarData = { error, total: 0, found: [], count: 0 };
    badge('需检查');
    notify(error);
  } finally {
    if (id === requestId) $('main').inert = false;
  }
  if (id !== requestId) return false;
  paint();
  ready = true;
  if (save && !nativeResult.error)
    notify(stored ? '检测完成，实验已保存' : '检测完成。本地存储空间不足，请导出备份。');
  return !nativeResult.error;
}
async function run() {
  try {
    const method = $('solver').value,
      raw = method === 'analyze',
      start = $('start').value;
    const spec = simulation(g),
      cap = spec?.maxSteps || 100;
    const amt = decimalInput('amt', '本金'),
      k = raw ? g.k : numberInput('steps', 1, cap, '本场景步数应为 1 至 ' + cap + ' 的整数。', true),
      fee = spec?.states
        ? 0
        : raw
          ? g.fee
          : numberInput('fee', 0, 99.99999999999999, '费率应大于等于 0 且小于 100。');
    if (!Number.isFinite(logDecimal(amt)) || Math.abs(logDecimal(amt)) > 11356.5)
      throw Error('本金超出运算范围。');
    g = {
      ...g,
      start: spec?.maxSteps === 4 && !raw ? 'USD0' : start || g.start,
      all: raw || (!start && spec?.maxSteps !== 4),
      amt,
      k,
      fee,
      method,
    };
    if (method === 'search') radarAll = g.all;
    selected = null;
    panX = panY = 0;
    return await render(true);
  } catch (e) {
    $('issue').textContent = e.message;
    return false;
  }
}
function dagHere() {
  $('solver').value = 'dag';
  $('start').value = simulation(g)?.maxSteps === 4 ? 'USD0' : g.start;
  run();
}
async function compareFilm(f) {
  const m = { ...g, method: 'dag', all: false, k: Math.max(f.N, g.k), fee: f.fee };
  const [a, b] = await Promise.all([
    compute({ ...m, edges: m.edges.map((e) => ({ ...e, f: 0 })), fee: 0 }),
    compute(m),
  ]);
  if (f !== film || !$('movieBest')) return;
  $('movieBest').textContent =
    'C++ 分层 DAG · ' +
    m.start +
    ' / ' +
    m.k +
    ' 步内，' +
    (String(a.ids) === String(b.ids) ? '最优路线未改变。' : '扣费后最优路线改变。') +
    '当前最优回程为 ' +
    money(b.value, m.start) +
    '，' +
    routeName(b.path) +
    '。';
}
function download() {
  let r = selected || nativeResult;
  const raw = g.method === 'analyze',
    sim = simulation(g) && lib.simulationDetails(g.key, asGraph(g));
  fileSave(
    '套汇实验记录-' + g.start + '.txt',
    '\ufeff' +
      [
        '汇环实验室 · B13 套汇分析',
        g.title,
        sim
          ? sim.note + '\n' + sim.reference + '　' + sim.path + '　' + sim.change + '%　变动边 ' + sim.quote
          : '',
        methodsUI[g.method] + ' · ' + routeLabel(),
        raw
          ? '全图原始报价，不限步，不另扣费'
          : (g.all ? '全部起点' : g.start) + '　上限 ' + g.k + ' 步　额外费率 ' + g.fee + '%',
        '本金 ' + g.amt + ' ' + g.start,
        r.error ||
          (r.path.length
            ? routeName(r.path) +
              '　收益率 ' +
              r.raw.profitPercent +
              '%　回程 ' +
              r.value +
              '　收益 ' +
              r.profit
            : emptyHint()),
        g.method === 'search' ? searchHint(nativeResult.search) : '',
        ...(nativeResult.search?.routes || []).map(
          (q, i) => i + 1 + ' ' + routeName(q.edgeIds.map((j) => g.edges[j])) + '　' + q.profitPercent + '%',
        ),
        ...r.steps.map(
          (e, i) => i + 1 + '. ' + e.before + ' ' + e.a + ' × ' + e.actualRate + ' → ' + e.value + ' ' + e.b,
        ),
        '',
        '原始报价',
        rawGraph(g),
        '',
        '单边专属费率（%）',
        ...g.edges.filter((e) => e.f).map((e) => e.a + ' ' + e.b + ' ' + e.f),
      ].join('\r\n'),
  );
}

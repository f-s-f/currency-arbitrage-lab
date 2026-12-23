let lib,
  invalidExample = '',
  batch = [],
  feed,
  lastSnapshot;
const escapeText = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
function fromGraph(m) {
  return {
    nodes: m.currencies,
    edges: m.edges.map((e) => ({ a: e.from, b: e.to, r: String(e.rate), f: 0 })),
  };
}
function asGraph(m) {
  return { currencies: m.nodes, edges: m.edges.map((e) => ({ from: e.a, to: e.b, rate: String(e.r) })) };
}
function sampleInfo(m) {
  return m.edited ? undefined : lib.samples[m.key];
}
function simulation(m) {
  return m.edited ? undefined : lib.simulationFor(m.key);
}
function sceneOptions() {
  let groups = [
    ['常用实验', []],
    ['六类模拟与对照', []],
    ['课堂练习', []],
    ['边界与网络', []],
  ];
  examples.forEach((e, i) => {
    let index = i < 4 ? 0 : lib.simulations[e.key] ? 1 : /^\d/.test(e.key) ? 2 : 3;
    groups[index][1].push(
      '<option value="' +
        i +
        '" ' +
        (i === scene ? 'selected' : '') +
        '>' +
        (i === scene ? g.title : e.title) +
        (i === scene && g.edited ? ' · 已修改' : '') +
        '</option>',
    );
  });
  groups[3][1].push('<option value="-1">非法汇率 · 检查示例</option>');
  return groups
    .map(([name, items]) => '<optgroup label="' + name + '">' + items.join('') + '</optgroup>')
    .join('');
}
function classCase(i) {
  const [, a, k, f] = sampleInfo(g).cases[i];
  $('solver').value = 'dag';
  $('start').value = a;
  $('amt').value = 100;
  $('steps').value = k;
  $('fee').value = f;
  run();
}
function caseBanner() {
  const s = sampleInfo(g);
  if (!s || scene === 0) return '';
  const info = lib.simulationDetails(g.key, asGraph(g));
  let extra = info
    ? '<button class="mini" onclick="togglePair()">切换对照报价 ' + I('right') + '</button>'
    : '';
  let preset = s.cases?.find(([, a, k, f]) => a === (g.all ? '' : g.start) && k === g.k && f === g.fee);
  return (
    '<section class="context panel"><div class="between bar"><b>' +
    s.label +
    '</b>' +
    extra +
    '</div><div>' +
    s.note +
    '</div>' +
    (info
      ? '<small>' +
        info.path +
        '　·　变动边 ' +
        info.quote +
        '　·　固定一圈 ' +
        signed(info.change, 4) +
        '%（未另扣费）</small>'
      : '') +
    (preset && g.method === 'dag' && +g.amt === 100
      ? '<div class="green">课堂预期　' + (preset[4] === null ? '无达标回程' : '回程 ' + preset[4]) + '</div>'
      : '') +
    '</section>'
  );
}
function togglePair() {
  if (keepDraft()) return notify('请先运行检测，保存参数。');
  const key = g.key.endsWith('_control') ? g.key.slice(0, -8) : g.key + '_control';
  scene = examples.findIndex((m) => m.key === key);
  const { start, amt, fee, k, method, all } = g;
  g = { ...copy(examples[scene]), start, amt, fee, k, method, all };
  prev = [];
  future = [];
  selected = null;
  render();
}
function sources() {
  if (keepDraft()) {
    popup(
      '参数尚未运行',
      '<p>运行当前参数后再打开数据源，可以保留本次检测记录。</p>',
      async () => {
        if (await run()) sources();
      },
      '运行并继续',
    );
    return;
  }
  popup(
    '数据源与教学实验',
    '<p>六类套汇模拟</p><div id="models"></div><p>本地数据</p><div class="group"><button type="button" onclick="batchDialog()">批量导入</button><button type="button" onclick="importDialog()">单图 / 备份</button><button type="button" onclick="rawEditor()">文本编辑与检查</button><button type="button" onclick="newGraph()">新建空图</button><button type="button" onclick="saveDraft()">保存为草稿</button><button type="button" onclick="loadDraft()">恢复草稿</button></div><p>联网参考</p><button type="button" onclick="online()">ECB 参考汇率 ' +
      I('right') +
      '</button><p class="muted">仅在打开联网参考时请求外部汇率。当前报价和记录留在本机。</p>',
    null,
    '关闭',
  );
  lib.createMethodPicker($('models'), (key) => {
    closePop();
    changeScene(examples.findIndex((m) => m.key === key));
  })(g.key);
}
function saveDraft() {
  try {
    localStorage.setItem('b13-draft-v3', JSON.stringify(g));
    $('err').textContent = '已保存当前报价及已运行的参数。';
  } catch {
    $('err').textContent = '本机空间不足，请导出备份。';
  }
}
function loadDraft() {
  try {
    const m = checkGraph(JSON.parse(localStorage.getItem('b13-draft-v3')));
    closePop();
    saveEdit((x) => Object.assign(x, m));
  } catch {
    $('err').textContent = '没有可恢复的草稿。';
  }
}
function newGraph() {
  popup(
    '新建空图',
    '<p>输入首个币种，创建无报价的图。原图可撤销恢复。</p><input id="firstNode" value="USD">',
    () => {
      const n = $('firstNode').value.trim();
      if (!validName(n)) throw Error('请输入有效币种名。');
      page = 2;
      saveEdit((m) =>
        Object.assign(m, {
          key: null,
          title: '自定义报价',
          nodes: [n],
          edges: [],
          start: n,
          all: false,
          k: 3,
          method: 'dag',
          fee: 0,
          embedded: false,
        }),
      );
    },
    '创建',
  );
}
function fullText(m) {
  return [
    m.nodes.length + ' ' + m.edges.length,
    ...m.nodes,
    ...m.edges.map((e) => e.a + ' ' + e.b + ' ' + e.r + (e.f ? ' ' + e.f : '')),
  ].join('\n');
}
function rawEditor(source = fullText(g)) {
  popup(
    '文本编辑与 C++ 检查',
    '<p>首行填写节点数与边数。逐行列出节点，再列出转出、转入、汇率和可选专属费率。检查不会覆盖当前图。</p><textarea id="raw" spellcheck="false" oninput="$(\'audit\').textContent=\'\'"></textarea><div class="group"><button type="button" onclick="auditGraph(0)">解析 TXT</button><button type="button" onclick="auditGraph(1)">校验结构</button><button type="button" onclick="auditGraph(2)">原始权重</button><button type="button" onclick="$(\'raw\').value=fullText(g);$(\'audit\').textContent=\'\'">撤销文本</button></div><pre id="audit"></pre>',
    async () => {
      const m = parseText($('raw').value);
      await validateModel(m);
      Object.assign(m, { fee: g.fee, k: g.k, method: g.method, all: g.all });
      saveEdit((x) => Object.assign(x, m));
    },
    '应用文本',
  );
  $('raw').value = source;
}
async function auditGraph(i) {
  const el = $('audit'),
    s = $('raw').value;
  try {
    let m;
    if (i === 0) {
      try {
        lib.parseDraft(s);
      } catch (e) {
        try {
          m = parseText(s);
        } catch {
          await requestAPI('parse', g, s).catch((err) => {
            throw Error(e.message + ' ' + err.message);
          });
          throw e;
        }
      }
      await requestAPI('parse', g, m ? rawGraph(m) : s);
      el.textContent = 'D1 · C++ 解析通过' + (m ? '（扩展费率已单独校验）' : '');
      return;
    }
    m = parseText(s);
    const r = await requestAPI(i === 1 ? 'validate' : 'weights', m);
    el.textContent =
      i === 1
        ? 'A4 · 结构合法，' + m.nodes.length + ' 个节点，' + m.edges.length + ' 条报价。'
        : 'B1 · 原始权重 −ln(r)\n' +
          r.weights.map((v, j) => m.edges[j].a + ' → ' + m.edges[j].b + '   ' + v).join('\n');
  } catch (e) {
    el.textContent = e.message;
  }
}
function batchDialog() {
  const controller = new AbortController();
  popup(
    '批量导入 TXT',
    '<p>每次最多 20 个 UTF-8 文件，单文件不超过 2 MiB，合计不超过 10 MiB。逐个检查，错误文件不影响其余文件。临时列表刷新后清空。</p><input id="batchFiles" type="file" multiple accept=".txt"><div class="between pad"><button type="button" onclick="batch=[];batchDialog()">清理列表</button><span id="batchStatus"></span></div><div id="fileList"></div><pre id="badFiles"></pre>',
    null,
    '关闭',
  );
  const list = $('fileList'),
    status = $('batchStatus'),
    bad = $('badFiles');
  function draw() {
    status.textContent = '可用 ' + batch.length + ' / 20';
    list.innerHTML = batch
      .map(
        (e, i) =>
          '<div class="between"><span class="long">' +
          escapeText(e.name) +
          '</span><button type="button" onclick="loadBatch(' +
          i +
          ')">载入</button></div>',
      )
      .join('');
  }
  draw();
  $('modal').addEventListener('close', () => controller.abort(), { once: true });
  $('batchFiles').onchange = async function () {
    this.disabled = true;
    status.textContent = '正在检查…';
    try {
      const r = await lib.readBatch(
        [...this.files],
        async (text, signal) => {
          const m = parseText(text);
          await requestAPI('parse', m, rawGraph(m), signal);
          await requestAPI('validate', m, undefined, signal);
        },
        20 - batch.length,
        controller.signal,
        parseText,
      );
      if (!list.isConnected) return;
      batch.push(...r.entries);
      draw();
      bad.textContent = r.failures.map((f) => f.name + '　' + f.error).join('\n');
    } catch (e) {
      draw();
      bad.textContent = e.message;
    } finally {
      this.disabled = false;
      this.value = '';
    }
  };
}
function loadBatch(i) {
  let m = parseText(batch[i].source);
  closePop();
  saveEdit((x) => Object.assign(x, m));
}
function online() {
  feed?.stop();
  popup(
    '联网参考汇率',
    '<p>ECB 日参考汇率 · 通过 Frankfurter 获取。窗口打开期间每 60 秒检查一次。交叉价由同一基准推算，不代表可成交的买卖价。</p><div id="reference" class="notice"></div><div class="refGrid"><div id="refStage" hidden><canvas id="liveMap"></canvas><span id="liveEmpty"></span></div><div id="onlineTable"></div></div><div class="group"><button type="button" onclick="feed.refresh()">检查更新</button><button id="freeze" type="button" disabled>导出快照</button></div>',
    () => {
      if (!lastSnapshot) throw Error('尚无可用参考报价。');
      let m = fromGraph(lastSnapshot.graph);
      saveEdit((x) =>
        Object.assign(x, m, {
          method: 'dag',
          start: 'USD',
          k: 4,
          all: false,
          fee: 0,
          embedded: false,
          key: null,
          title: 'ECB · ' + lastSnapshot.date,
        }),
      );
    },
    '载入副本',
  );
  const state = $('reference'),
    holder = $('onlineTable'),
    freeze = $('freeze');
  lastSnapshot = null;
  const graph = lib.createGraphView($('liveMap'), $('liveEmpty'), (n) => graph.focusCurrency(n));
  const current = (feed = lib.createReferenceFeed({
    onChecking() {
      state.textContent = '正在请求参考报价…';
    },
    onFailure() {
      state.textContent = '无法联网。' + (lastSnapshot ? '保留上一份参考数据。' : '当前工作台数据未改变。');
    },
    onSnapshot(data) {
      const old = lastSnapshot;
      lastSnapshot = data;
      $('refStage').hidden = false;
      if (old) graph.updateRates(data.graph);
      else graph.setGraph(data.graph, '');
      freeze.disabled = false;
      freeze.onclick = () => fileSave('ECB-' + data.date + '.txt', rawGraph(fromGraph(data.graph)));
      state.textContent =
        (data.stale ? '缓存 · ' : '参考日 · ') +
        data.date +
        '　获取于 ' +
        new Date(data.fetchedAt).toLocaleTimeString();
      holder.innerHTML = table(
        ['兑换方向', '参考价', '较上次'],
        data.graph.edges.map((e, i) => {
          let delta = e.rate - old?.graph.edges[i]?.rate;
          return (
            '<tr><td>' +
            e.from +
            ' → ' +
            e.to +
            '</td><td>' +
            rate(e.rate) +
            '</td><td class="' +
            (delta > 0 ? 'green' : 'red') +
            '">' +
            (delta ? signed(delta, 6) : '—') +
            '</td></tr>'
          );
        }),
      );
    },
  }));
  $('modal').addEventListener(
    'close',
    () => {
      current.stop();
      graph.dispose();
    },
    { once: true },
  );
  current.start();
}
async function init() {
  try {
    $('main').innerHTML = '<div class="empty">正在载入本机求解器与课堂样例…</div>';
    lib = Object.assign(
      {},
      ...(await Promise.all(
        ['samples', 'simulations', 'draft', 'batch-import', 'graph-view', 'reference-feed'].map(
          (n) => import('/' + n + '.js'),
        ),
      )),
    );
    const keys = [
      ...new Set([
        'profitable',
        '04_competing_routes',
        '05_disconnected',
        'network_routes',
        ...Object.keys(lib.methods),
        ...Object.keys(lib.samples),
      ]),
    ];
    const list = await Promise.all(
      keys.map(async (key, i) => {
        const res = await fetch('/' + lib.samplePath(key));
        if (!res.ok) throw Error('缺少样例 ' + key);
        const text = await res.text();
        if (key === 'invalid_rate') {
          invalidExample = text;
          return;
        }
        const spec = lib.samples[key],
          data = fromGraph(lib.parseDraft(text)),
          preset = spec.cases?.[spec.preferred || 0];
        const start = preset?.[1] ?? data.nodes[0];
        return {
          ...data,
          title: i < 4 ? examples[i].title : spec.label,
          key,
          method: 'dag',
          start: start || data.nodes[0],
          all: !start,
          amt: i === 0 ? 1 : 100,
          k: preset?.[2] || data.nodes.length,
          fee: preset?.[3] || 0,
          embedded: !!lib.simulationFor(key)?.states,
        };
      }),
    );
    examples.splice(0, examples.length, ...list.filter(Boolean));
    g = copy(examples[0]);
    document.querySelector('.classicEntry').innerHTML = I('data') + '数据源';
    $('theme').innerHTML = I('moon');
    $('help').innerHTML = I('help');
    restoreLocal();
    const query = new URLSearchParams(location.search),
      requested = query.get('method') || query.get('sample'),
      i = examples.findIndex((m) => m.key === requested);
    if (i >= 0) {
      scene = i;
      g = copy(examples[i]);
    }
    if (simulation(g)) mode = 2;
    await render();
    if (readError) notify(readError);
    if (query.get('rates') === 'online') online();
  } catch (e) {
    $('main').textContent = '启动失败，请完整解压后重试。' + e.message;
    console.error(e);
  }
}

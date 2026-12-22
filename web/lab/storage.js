const storeKey = 'b13.lab.2026.unified.v3';
let stored = true,
  viewA = 1,
  viewB = 0,
  importVersion = 0,
  readError = '';
function checkGraph(m) {
  const ok = (c, msg) => {
      if (!c) throw Error(msg);
    },
    bounded = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  ok(
    m &&
      Array.isArray(m.nodes) &&
      Array.isArray(m.edges) &&
      m.nodes.length &&
      m.nodes.length <= 100 &&
      m.edges.length <= 10000,
    '需要 1 至 100 个节点，最多 10,000 条报价。',
  );
  let names = new Set(),
    pairs = new Set();
  for (let n of m.nodes) {
    ok(validName(n), '币种名称不能含空白、控制字符及 HTML 特殊符号。');
    ok(!names.has(n), '币种重复：' + n);
    names.add(n);
  }
  let edges = m.edges.map((e, i) => {
    let label = '第 ' + (i + 1) + ' 条报价';
    ok(e && names.has(e.a) && names.has(e.b), label + '含未登记的币种。');
    ok(!pairs.has(e.a + ':' + e.b), label + '与前面的兑换方向重复。');
    pairs.add(e.a + ':' + e.b);
    ok(positive(e.r), label + '的汇率须为可表示的正数。');
    ok(bounded(e.f, 0, 99.99999999999999), label + '的费率无效。');
    return { a: e.a, b: e.b, r: e.r, f: e.f };
  });
  ok(
    names.has(m.start) &&
      positive(m.amt) &&
      bounded(m.fee, 0, 99.99999999999999) &&
      Number.isInteger(m.k) &&
      bounded(m.k, 1, 100),
    '起点、本金、步数或费率不合法。',
  );
  let title =
    examples.some((x) => x.title === m.title) ||
    (typeof m.title === 'string' && /^ECB · \d{4}-\d\d-\d\d$/.test(m.title))
      ? m.title
      : '自定义报价';
  if (!m.edited && typeof m.key === 'string' && Object.hasOwn(lib.simulations, m.key)) {
    let base = examples.find((x) => x.key === m.key);
    ok(
      base && JSON.stringify(nodesForTest(base)) === JSON.stringify(nodesForTest({ nodes: m.nodes, edges })),
      '模拟报价与对应样例不一致。',
    );
  }
  function nodesForTest(x) {
    return [x.nodes, x.edges.map((e) => [e.a, e.b, String(e.r), e.f])];
  }
  return {
    title,
    key: examples.find((x) => x.key === m.key)?.key,
    method: Object.hasOwn(methodsUI, m.method) ? String(m.method) : 'dag',
    all: !!m.all,
    nodes: [...names],
    edges,
    start: m.start,
    amt: m.amt,
    k: m.k,
    fee: m.fee,
    edited: !!m.edited,
    embedded: !!m.embedded,
  };
}
function pack() {
  return {
    version: 3,
    scene,
    g,
    records: records.map((t) => ({
      scene: t.scene,
      snap: t.snap,
      time: t.time,
      net: t.net,
      value: t.value,
      ids: t.ids,
    })),
    night: document.body.classList.contains('night'),
  };
}
function saveLocal() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(pack()));
    stored = true;
  } catch {
    stored = false;
  }
}
function withGraph(m, action) {
  let tmp = g;
  try {
    g = m;
    return action();
  } finally {
    g = tmp;
  }
}
function record(m, s, t, r) {
  return {
    scene: s,
    snap: copy(m),
    time: t,
    ids: r.ids,
    net: r.raw?.profitRate ?? r.net,
    value: r.value,
    path: r.path.length ? routeName(r.path) : m.method === 'dag' && !m.all ? '无可行回程' : '未检出达标路线',
  };
}
function unpack(data) {
  if (!data || ![2, 3].includes(data.version) || !Array.isArray(data.records) || data.records.length > 30)
    throw Error('只支持本版本导出的完整备份。');
  function index(n) {
    if (!Number.isInteger(n) || !examples[n]) throw Error('样例编号无效。');
    return n;
  }
  const snap = checkGraph(data.g);
  let imported;
  if (data.batch !== undefined) {
    if (!Array.isArray(data.batch) || data.batch.length > 20) throw Error('临时导入列表格式错误。');
    let bytes = 0;
    imported = data.batch.map(({ name, source }) => {
      if (typeof name !== 'string' || typeof source !== 'string' || name.length > 512)
        throw Error('批量文件格式错误。');
      bytes += new TextEncoder().encode(source).length;
      if (bytes > 10 * 1024 * 1024) throw Error('临时导入数据超过 10 MiB。');
      parseText(source);
      return { name, source };
    });
  }
  if (!snap.key && !snap.edited) snap.key = examples[index(data.scene)].key;
  return {
    scene: index(data.scene),
    imported,
    snap,
    night: !!data.night,
    records: data.records.map((t) => {
      let m = checkGraph(t.snap);
      if (typeof t.time !== 'string' || !/^[0-9/: .-]{1,30}$/.test(t.time)) throw Error('实验时间格式异常。');
      if (data.version === 2 && !t.ids) {
        let r = withGraph(m, solve);
        return record(m, index(t.scene), t.time, { ...r, ids: r.path.map((e) => m.edges.indexOf(e)) });
      }
      if (
        !Array.isArray(t.ids) ||
        t.ids.length > 100 ||
        !t.ids.every((i) => Number.isInteger(i) && m.edges[i]) ||
        (t.ids.length && (!positive(t.value) || !/^[-+0-9eE.]+$/.test(String(t.net))))
      )
        throw Error('历史结果字段不合法。');
      return record(m, index(t.scene), t.time, {
        ids: t.ids,
        path: t.ids.map((i) => m.edges[i]),
        net: t.ids.length ? String(t.net) : null,
        value: t.ids.length ? String(t.value) : null,
      });
    }),
  };
}
function install(data) {
  if (data.imported) batch = data.imported;
  g = data.snap;
  scene = data.scene;
  records = data.records;
  selected = null;
  prev = [];
  future = [];
  mode = 0;
  level = 0;
  radarFilter = search = '';
  zoom = 1;
  viewA = 1;
  viewB = 0;
  document.body.classList.toggle('night', data.night);
  $('theme').innerHTML = I(data.night ? 'sun' : 'moon');
}
function restoreLocal() {
  try {
    let raw = localStorage.getItem(storeKey) || localStorage.getItem('b13.lab.2026.preview.v2');
    if (raw) install(unpack(JSON.parse(raw)));
  } catch {
    readError = '本地记录无法读取。已使用默认样例，可从备份恢复。';
    stored = false;
  }
}
function fileSave(name, text, mime = 'text/plain') {
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2500);
}
function backup() {
  fileSave('汇环实验室-完整备份.json', JSON.stringify(pack()), 'application/json');
}
function graphExport() {
  let run = () => fileSave('课程报价-' + g.start + '.txt', rawGraph(g) + '\n');
  if (g.edges.some((e) => e.f))
    popup(
      '选择导出格式',
      '<p>原项目 TXT 包含币种和原始汇率，不含方向专属费率、检测参数与记录。可选扩展 TXT 保留专属费率，或完整备份全部内容。</p><button type="button" onclick="saveExtended()">导出含专属费率的 TXT</button>',
      run,
      '仅原始报价',
    );
  else run();
}
function parseText(text) {
  if (new TextEncoder().encode(text).length > 2097152) throw Error('文件超过 2 MiB。');
  let data;
  try {
    data = fromGraph(lib.parseDraft(text));
  } catch (error) {
    const lines = text
      .trim()
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const [n, m] = lines[0].split(/\s+/).map(Number);
    if (
      !Number.isInteger(n) ||
      !Number.isInteger(m) ||
      lines[0].split(/\s+/).length !== 2 ||
      n < 1 ||
      m < 1 ||
      lines.length !== 1 + n + m ||
      !lines.slice(n + 1).some((x) => x.split(/\s+/).length === 4)
    )
      throw error;
    const nodes = lines.slice(1, 1 + n),
      edges = lines.slice(n + 1).map((line, i) => {
        const [a, b, r, f = '0', extra] = line.split(/\s+/);
        if (extra !== undefined || !/^\+?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(f))
          throw Error('第 ' + (i + n + 2) + ' 行费率或字段数错误。');
        return { a, b, r, f: +f };
      });
    data = { nodes, edges };
  }
  const { nodes, edges } = data;
  return checkGraph({
    nodes,
    edges,
    start: nodes.includes(g.start) ? g.start : nodes[0],
    amt: g.amt,
    k: Math.max(1, nodes.length),
    fee: 0,
    edited: true,
  });
}
function importDialog() {
  importVersion++;
  popup(
    '导入报价或恢复备份',
    '<p class="muted">选择原项目 TXT 文件或本版 JSON 备份，也可以粘贴文本。TXT 首行填节点数和报价数，随后逐行写币种及单向报价，可在末列追加专属费率（%）。</p><input type="file" id="pick" accept=".txt,.json" onchange="readImport(this)"><textarea id="paste" spellcheck="false" placeholder="3 3&#10;USD&#10;GBP&#10;FRF&#10;USD GBP 0.7&#10;GBP FRF 9.5&#10;FRF USD 0.16" oninput="reviewText()"></textarea><div id="review" class="notice">TXT 将替换当前报价，可撤销。JSON 会同时替换所有记录，建议先导出完整备份。</div>',
    async () => {
      let str = $('paste').value.trim();
      if (!str) throw Error('请选择文件或粘贴数据。');
      if (str.startsWith('{')) {
        let data = unpack(JSON.parse(str));
        await validateModel(data.snap);
        install(data);
        readError = '';
        render();
        notify('已从备份恢复全部实验');
      } else {
        let data = parseText(str);
        await validateModel(data);
        saveEdit((m) => Object.assign(m, data));
      }
    },
    '确认导入',
  );
}
function reviewText() {
  let s = $('paste').value.trim();
  $('err').textContent = '';
  try {
    let save = s.startsWith('{') ? unpack(JSON.parse(s)) : null;
    let data = save ? save.snap : parseText(s);
    $('review').textContent =
      '校验通过 · ' +
      data.nodes.length +
      ' 个节点，' +
      data.edges.length +
      ' 条报价。' +
      (save
        ? '恢复 ' +
          save.records.length +
          ' 条记录，覆盖当前数据。' +
          (save.imported ? '临时列表将替换为 ' + save.imported.length + ' 个文件。' : '')
        : '起点 ' + data.start + '，额外费率归零。可撤销。');
  } catch (e) {
    $('review').textContent = '原数据保持不变。';
    $('err').textContent = e.message;
  }
}
async function readImport(el) {
  let f = el.files[0],
    id = ++importVersion;
  if (!f) return;
  try {
    if (f.size > 67108864) throw Error('文件超过 64 MiB。');
    let str = new TextDecoder('utf-8', { fatal: true }).decode(await f.arrayBuffer());
    if (id !== importVersion || !el.isConnected) return;
    $('paste').value = str;
    reviewText();
  } catch (e) {
    $('paste').value = '';
    $('err').textContent = e.message;
  }
}
function fileTools() {
  return (
    '<div class="between panel transfer"><div><h2>' +
    I('data') +
    '数据维护</h2><small>' +
    (stored ? '数据与实验记录保存在当前浏览器' : '浏览器存储不可用，请及时备份') +
    ' · 撤销历史仅当前页面有效</small></div><div class="group"><button onclick="importDialog()">' +
    I('export') +
    '导入 / 恢复</button><button onclick="rawEditor()">文本编辑 / 检查</button><button onclick="sources()">批量与联网</button><button onclick="graphExport()">导出 TXT</button><button class="primary" onclick="backup()">' +
    I('history') +
    '完整备份</button><button class="allData" onclick="exportEverything()">导出全部 ZIP</button></div></div>'
  );
}
function comparison() {
  if (records.length < 2)
    return (
      '<section class="panel pad between bar"><div><h2>' +
      I('chart') +
      '对照实验</h2><p class="muted">保存两次检测后可逐项比较报价、路线与净收益率。</p></div><button class="primary" onclick="sampleRun()">生成原题四组实验</button></section>'
    );
  viewA = Math.min(viewA, records.length - 1);
  viewB = Math.min(viewB, records.length - 1);
  if (viewA === viewB) viewA = viewB === 0 ? 1 : 0;
  let a = records[viewA],
    b = records[viewB],
    ok = a.net !== null && b.net !== null,
    same = a.snap.start === b.snap.start;
  let delta = ok ? signed((b.net - a.net) * 100, 3) + ' 个百分点' : '有一组未能回程';
  let make = (r, i, t) =>
    '<div class="testCard"><div class="row"><b class="letter">' +
    t +
    '</b><select aria-label="实验 ' +
    t +
    '" onchange="chooseRecord(' +
    i +
    ',+this.value)">' +
    records
      .map(
        (x, j) =>
          '<option value="' +
          j +
          '" ' +
          (r === x ? 'selected' : '') +
          '>#' +
          (records.length - j) +
          '　' +
          x.snap.title +
          ' · ' +
          (x.snap.method === 'analyze'
            ? 'Bellman–Ford'
            : methodsUI[x.snap.method] + ' · ' + x.snap.k + ' 步 · ' + x.snap.fee + '%') +
          '</option>',
      )
      .join('') +
    '</select></div><div class="hero ' +
    (r.net > 1e-10 ? 'green' : 'red') +
    '">' +
    (r.net === null ? '—' : pct(r.net)) +
    '</div><p>' +
    r.snap.amt +
    ' ' +
    r.snap.start +
    '　→　' +
    (r.net === null ? '无回程' : money(r.value, r.snap.start)) +
    '</p><small class="long">' +
    r.path +
    '</small></div>';
  let changes = new Set(),
    edges = new Map(a.snap.edges.map((e) => [e.a + ' → ' + e.b, e]));
  for (let e of b.snap.edges) {
    let key = e.a + ' → ' + e.b,
      old = edges.get(key);
    if (!old || e.f !== old.f || e.r !== old.r) changes.add(key);
    edges.delete(key);
  }
  for (let key of edges.keys()) changes.add(key);
  return (
    '<section class="panel pad"><div class="between bar"><h2>' +
    I('chart') +
    '对照实验</h2><button class="link" onclick="sampleRun()">生成原题四组实验 ' +
    I('right') +
    '</button></div><div class="duo">' +
    make(a, 0, 'A') +
    make(b, 1, 'B') +
    '</div><div class="notice">B 相对 A 的收益率变化　<b>' +
    delta +
    '</b>　·　' +
    (changes.size
      ? changes.size + ' 条报价有变化（' + [...changes].slice(0, 3).join('、') + '）'
      : '两组报价相同') +
    (same ? '' : '。起始币种不同，请勿直接比较金额。') +
    '</div></section>'
  );
}
function chooseRecord(i, v) {
  if (!i) {
    if (v === viewB) viewB = viewA;
    viewA = v;
  } else {
    if (v === viewA) viewA = viewB;
    viewB = v;
  }
  render();
}
function sampleRun() {
  let append = async () => {
    for (let [k, fee] of [
      [2, 0],
      [6, 0],
      [3, 0],
      [3, 3],
    ]) {
      let sample = { ...copy(examples[0]), k, fee };
      records.unshift(record(sample, 0, timeStamp(), await compute(sample)));
    }
    records = records.slice(0, 30);
    viewA = 1;
    viewB = 0;
    render();
    notify('已生成 2、3、6 步及每笔 3% 费率的四组对照');
  };
  if (records.length > 26)
    popup(
      '将保留最新 30 条实验',
      '<p>增加这四组会替换最早的记录。可先在数据管理中备份。</p>',
      append,
      '继续生成',
    );
  else append();
}
function timeStamp() {
  return new Date().toLocaleString('sv-SE').replace('T', ' ');
}
function csvExport() {
  let rows = [
    ['时间', '样例', '算法', '起点', '本金', '最多步数', '每笔费率(%)', '净收益率(%)', '回程金额', '路径'],
    ...records.map((r) => [
      r.time,
      r.snap.title,
      methodsUI[r.snap.method],
      r.snap.start,
      r.snap.amt,
      r.snap.method === 'analyze' ? '不限' : r.snap.k,
      r.snap.method === 'analyze' ? '原始报价' : r.snap.fee,
      r.net === null ? '' : 100 * r.net,
      r.value ?? '',
      r.path,
    ]),
  ];
  fileSave(
    '套汇实验对比.csv',
    '\ufeff' +
      rows
        .map((a) =>
          a
            .map(
              (c) =>
                '"' +
                String(c)
                  .replace(/^[=+@-](?!\d)/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(','),
        )
        .join('\r\n'),
    'text/csv',
  );
}

function saveExtended() {
  fileSave('含费报价-' + g.start + '.txt', fullText(g) + '\n');
  closePop();
}

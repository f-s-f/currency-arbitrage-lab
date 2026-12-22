// 在本机生成标准 UTF-8 ZIP，旧浏览器不支持 deflate-raw 时使用无压缩模式。
class DataZip {
  constructor() {
    this.bytes = 0;
    this.parts = [];
    this.index = [];
    this.encoder = new TextEncoder();
    this.crc = Uint32Array.from({ length: 256 }, (_, n) => {
      for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
      return n;
    });
    const d = new Date();
    this.time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    this.date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  }
  // 正数表示两字节字段，四字节值包在数组里。所有数值均为小端序。
  header(...fields) {
    const bytes = new Uint8Array(fields.reduce((n, x) => n + (Array.isArray(x) ? 4 : 2), 0));
    const view = new DataView(bytes.buffer);
    let pos = 0;
    for (const x of fields) {
      if (Array.isArray(x)) {
        view.setUint32(pos, x[0], true);
        pos += 4;
      } else {
        view.setUint16(pos, x, true);
        pos += 2;
      }
    }
    return bytes;
  }
  async add(path, text) {
    const name = this.encoder.encode(path),
      original = this.encoder.encode(text);
    let crc = -1;
    for (const byte of original) crc = (crc >>> 8) ^ this.crc[(crc ^ byte) & 255];
    let data = original;
    if (original.length > 512 && typeof CompressionStream !== 'undefined') {
      try {
        let stream = new Blob([original]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        const shorter = new Uint8Array(await new Response(stream).arrayBuffer());
        if (shorter.length < original.length) data = shorter;
      } catch {
        /* 浏览器仅支持带 zlib 头的 DEFLATE 时，保留原文。 */
      }
    }
    const fields = [
      20,
      0x800,
      data === original ? 0 : 8,
      this.time,
      this.date,
      [~crc],
      [data.length],
      [original.length],
      name.length,
      0,
    ];
    const header = this.header([0x04034b50], ...fields);
    this.index.push(this.header([0x02014b50], 20, ...fields, 0, 0, 0, [0], [this.bytes]), name);
    this.parts.push(header, name, data);
    this.bytes += header.length + name.length + data.length;
    if (this.bytes >= 0xffffffff) throw Error('文件超过 ZIP 容量，请分批导出。');
  }
  blob() {
    const size = this.index.reduce((n, b) => n + b.length, 0),
      count = this.index.length / 2;
    return new Blob(
      [...this.parts, ...this.index, this.header([0x06054b50], 0, 0, count, count, [size], [this.bytes], 0)],
      { type: 'application/zip' },
    );
  }
}
function sheetText(rows) {
  const cell = (x) => {
    let s = String(x ?? '');
    // 防止名称或文件名在电子表格中被解释为公式。原始值完整保存在 JSON 和 TXT。
    if (/^\s*[=+@-]/.test(s) && !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return '\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
function collectData() {
  const state = pack();
  state.batch = batch.map(({ name, source }) => ({ name, source }));
  const warnings = [];
  let draft;
  try {
    const text = localStorage.getItem('b13-draft-v3');
    if (text) draft = checkGraph(JSON.parse(text));
  } catch {
    warnings.push('浏览器草稿不可读取。');
  }
  return {
    state,
    draft,
    reference: lastSnapshot,
    current: selected || nativeResult,
    selectedRoute: !!selected,
    radar: radarKey === cacheKey + radarAll ? radarData?.raw : null,
    radarAll,
    warnings,
  };
}
async function makeDataZip(snapshot, progress = () => {}, signal) {
  const { state, draft, reference, current, selectedRoute, radar, warnings } = snapshot;
  const zip = new DataZip(),
    json = (path, x) => zip.add(path, JSON.stringify(x)),
    csv = (path, x) => zip.add(path, sheetText(x));
  const summary = [
    [
      '编号',
      '数据集',
      '条件',
      '算法',
      '起点范围',
      '本金',
      '步数上限',
      '每笔额外费率(%)',
      '判定',
      '实际起点',
      '回程金额',
      '利润',
      '收益率(%)',
      '兑换路线',
      '课堂预期回程',
      '核对',
    ],
  ];
  const quotes = [['数据集', '序号', '转出', '转入', '原始汇率', '专属费率(%)']];
  const ledger = [
    [
      '编号',
      '步骤',
      '报价序号',
      '转出',
      '转入',
      '兑换前',
      '原始汇率',
      '实际专属费率(%)',
      '实际额外费率(%)',
      '净倍率',
      '到账金额',
    ],
  ];
  const history = [
    [
      '编号',
      '记录时间',
      '数据集',
      '算法',
      '起点',
      '本金',
      '步数上限',
      '统一费率(%)',
      '原始回程金额',
      '原始收益率(小数)',
      '原始路线',
    ],
  ];
  const routes = [['排名', '起点', '步数', '路径', '回程金额', '利润', '收益率(%)']];
  const details = [],
    samples = [];
  const route = (m, ids) => (ids?.length ? routeName(ids.map((i) => m.edges[i])) : '');
  const id = (i) => String(i + 1).padStart(2, '0');
  function quoteRows(key, m) {
    return m.edges.map((e, i) => [key, i + 1, e.a, e.b, e.r, e.f]);
  }
  function addResult(key, m, condition, r, expected) {
    const raw = m.method === 'analyze',
      ids = r?.edgeIds || [],
      goal = expected !== undefined;
    const status = r?.error
      ? '未完成'
      : r?.hasCandidate
        ? '达标'
        : ids.length
          ? '可回程但未达标'
          : '无达标路线';
    const matches =
      goal &&
      !r?.error &&
      (expected === null
        ? !r?.hasCandidate
        : r?.hasCandidate && Math.abs(Number(r.finalAmount) - expected) < 1e-7);
    const label = m.key && !m.edited ? m.key : m.title;
    summary.push([
      key,
      label,
      condition,
      methodsUI[m.method],
      raw || m.all ? '全部' : m.start,
      m.amt,
      raw ? '不限' : m.k,
      raw ? 0 : m.fee,
      status,
      ids.length ? m.edges[ids[0]].a : '',
      r?.finalAmount,
      r?.profit,
      r?.profitPercent,
      route(m, ids),
      goal ? (expected ?? '不达标') : '',
      goal ? (matches ? '一致' : '需复核') : '',
    ]);
    details.push({
      id: key,
      dataset: label,
      condition,
      method: m.method,
      start: raw || m.all ? null : m.start,
      amount: m.amt,
      steps: raw ? null : m.k,
      fee: raw ? 0 : m.fee,
      expected,
      result: r,
    });
    for (const [i, step] of (r?.steps || []).entries()) {
      const e = m.edges[ids[i]];
      ledger.push([
        key,
        i + 1,
        ids[i] + 1,
        e.a,
        e.b,
        step.before,
        e.r,
        raw ? 0 : e.f,
        raw ? 0 : m.fee,
        step.rate,
        step.after,
      ]);
    }
  }
  async function solveForExport(key, m, condition, expected) {
    signal?.throwIfAborted();
    let reply;
    try {
      const out = await requestAPI(m.method, m, undefined, signal);
      reply = out.routes ? { ...(out.routes[0] || { hasCandidate: false }), search: out } : out;
    } catch (e) {
      signal?.throwIfAborted();
      reply = { error: e.message };
      warnings.push(key + ' ' + e.message);
    }
    addResult(key, m, condition, reply, expected);
  }
  progress('保存工作台与历史快照');
  await json('工作台备份.json', state);
  if (draft)
    await json('已保存草稿.json', {
      version: 3,
      g: draft,
      scene: Math.max(
        0,
        examples.findIndex((x) => x.key === draft.key),
      ),
      records: [],
      night: state.night,
    });
  if (reference) await json('联网参考/最近快照.json', reference);
  if (reference?.graph)
    await csv('联网参考/参考价.csv', [quotes[0], ...quoteRows(reference.date, fromGraph(reference.graph))]);
  const m = state.g;
  await zip.add('当前实验/原始报价.txt', rawGraph(m) + '\n');
  await zip.add('当前实验/含专属费率.txt', fullText(m) + '\n');
  await csv('当前实验/报价.csv', [quotes[0], ...quoteRows(m.title, m)]);
  await csv('当前实验/节点.csv', [['编号', '币种或账户'], ...m.nodes.map((n, i) => [i + 1, n])]);
  await json('当前实验/参数及报价.json', m);
  if (current.error) warnings.push('当前实验 ' + current.error);
  addResult(
    '当前',
    m,
    selectedRoute ? '雷达所选路线' : '工作台',
    current.error ? { error: current.error } : current.raw || { hasCandidate: false },
  );
  try {
    const scope = simulation(m)?.maxSteps === 4 ? false : snapshot.radarAll;
    const report = radar || (await requestAPI('search', { ...m, all: scope }, undefined, signal));
    await json('当前实验/机会雷达.json', {
      scope: scope ? '全部' : m.start,
      fee: m.fee,
      k: m.k,
      amount: m.amt,
      ...report,
    });
    report.routes.forEach((x, i) =>
      routes.push([
        i + 1,
        m.edges[x.edgeIds[0]].a,
        x.edgeIds.length,
        route(m, x.edgeIds),
        x.finalAmount,
        x.profit,
        x.profitPercent,
      ]),
    );
    await csv('当前实验/盈利简单环.csv', routes);
  } catch (e) {
    signal?.throwIfAborted();
    warnings.push('机会雷达 ' + e.message);
  }
  const imports = [['编号', '原文件名']];
  for (const [i, b] of state.batch.entries()) {
    imports.push([id(i), b.name]);
    await zip.add('批量导入/' + id(i) + '.txt', b.source);
  }
  await csv('批量导入/文件清单.csv', imports);
  for (const [i, h] of state.records.entries()) {
    const code = 'H' + id(i),
      x = h.snap;
    progress('复算历史快照 ' + (i + 1) + ' / ' + state.records.length);
    history.push([
      code,
      h.time,
      x.title,
      methodsUI[x.method],
      x.start,
      x.amt,
      x.method === 'analyze' ? '不限' : x.k,
      x.method === 'analyze' ? 0 : x.fee,
      h.value,
      h.net,
      route(x, h.ids),
    ]);
    await zip.add('实验记录/' + code + '.txt', fullText(x) + '\n');
    await solveForExport(code, x, '按快照复算');
  }
  await csv('实验记录/原始记录.csv', history);
  let cases = 0;
  for (const [i, x] of examples.entries()) {
    progress('导出教学数据 ' + (i + 1) + ' / ' + examples.length);
    const spec = lib.samples[x.key];
    await zip.add('内置样例/' + x.key + '.txt', rawGraph(x) + '\n');
    samples.push({ key: x.key, ...spec });
    quotes.push(...quoteRows(x.key, x));
    for (const [title, start, k, fee, value] of spec.cases || []) {
      await solveForExport(
        'C' + id(cases++),
        { ...x, start: start || x.nodes[0], all: !start, k, fee },
        title,
        value,
      );
    }
    for (const method of ['dag', 'analyze', 'search']) {
      await solveForExport('S' + id(i) + '-' + method, { ...x, method }, '样例默认条件');
    }
  }
  samples.push({ key: 'invalid_rate', ...lib.samples.invalid_rate });
  await zip.add('内置样例/invalid_rate.txt', invalidExample);
  await json('内置样例/样例索引.json', samples);
  await csv('内置样例/报价汇总.csv', quotes);
  if (snapshot.extra) {
    for (const [key, x] of Object.entries(snapshot.extra)) {
      await zip.add('补充实测/' + key + '.txt', fullText(x) + '\n');
      await json('补充实测/' + key + '.json', x);
      await solveForExport(key, x, '复现测试参数');
    }
  }
  progress('整理结果与逐笔明细');
  await csv('计算结果.csv', summary);
  await csv('逐笔明细.csv', ledger);
  await json('原生计算结果.json', details);
  await zip.add(
    '数据清单.txt',
    '\ufeff' +
      [
        '汇环实验室 · 本机导出　' + timeStamp(),
        '工作台备份.json 可通过数据管理的「导入 / 恢复」载入。导入会替换当前图、实验记录和临时批量列表。',
        '历史快照 ' +
          state.records.length +
          ' 条，批量文件 ' +
          state.batch.length +
          ' 个，教学样例 ' +
          samples.length +
          ' 组（含 1 组非法输入），课堂参数 ' +
          cases +
          ' 组。',
        '计算结果.csv 包含当前结果、历史复算、课堂参数及三种算法的默认条件结果。逐笔明细以编号关联，报价序号从 1 开始，原生 JSON 边编号从 0 开始。',
        '原始记录采用保存时的数值。复算使用本版 C++ 求解器。Bellman–Ford 对原始报价做全图检测，不另扣费。简单环明细以保留的排名为准，完整扫描标志见 JSON。',
        '含费 TXT 的第四列是方向专属费率百分数，缺省为零。原始精度以 TXT、JSON 为准。',
        '浏览器草稿和最近参考价若存在则单独保存。未保存的输入、撤销栈及未成功导入的文件不属于实验快照。',
        warnings.length ? '部分结果不可用\n' + warnings.join('\n') : '计算请求均已完成。',
      ].join('\r\n'),
  );
  signal?.throwIfAborted();
  return zip.blob();
}
async function exportEverything() {
  if (!ready || $('modal').open) return;
  if (keepDraft() && !(await run())) return;
  const controller = new AbortController(),
    snapshot = collectData();
  const dlg = $('modal');
  dlg.innerHTML =
    '<div class="between"><h2>' +
    I('export') +
    '导出全部数据</h2><button onclick="closePop()">取消</button></div><p id="zipProgress" role="status">正在整理数据…</p><div class="notice">本机打包 · ' +
    snapshot.state.records.length +
    ' 条历史实验 · ' +
    snapshot.state.batch.length +
    ' 个批量文件 · ' +
    (examples.length + 1) +
    ' 组样例</div>';
  dlg.addEventListener('close', () => controller.abort(), { once: true });
  dlg.showModal();
  try {
    const blob = await makeDataZip(
      snapshot,
      (t) => {
        $('zipProgress').textContent = t;
      },
      controller.signal,
    );
    if (!dlg.open || controller.signal.aborted) return;
    const a = document.createElement('a');
    a.download = '汇环实验室-全部数据-' + timeStamp().replace(/\D/g, '') + '.zip';
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    closePop();
    notify(
      snapshot.warnings.length
        ? '部分结果不可用，请检查压缩包中的数据清单。'
        : '已生成全部数据 ZIP，包含 CSV、TXT 和 JSON',
    );
  } catch (e) {
    if (!controller.signal.aborted && $('zipProgress'))
      $('zipProgress').textContent = '未完成导出。' + e.message;
  }
}

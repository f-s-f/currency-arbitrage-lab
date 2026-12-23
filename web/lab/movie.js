const currencies = { USD: '美元', GBP: '英镑', FRF: '法郎', EUR: '欧元', JPY: '日元', CNY: '人民币' };
const shortPct = (f) => Number(f.toPrecision(6)),
  rateFilm = (v) => (+v < 0.00001 || +v >= 1e6 ? (+v).toExponential(4) : Number((+v).toPrecision(7)));
function drawFilm(canvas, time, m) {
  const { cols, rates, base, net, fee, N, custom, cuts, duration } = m,
    symbols = cols.map(coin);
  const c = canvas.getContext('2d'),
    W = 1600,
    H = 900,
    t = Math.min(time, duration),
    mint = '#00856c',
    peach = '#2a59cf',
    soft = '#50678c',
    white = '#172f56';
  const step = t < 2.5 ? 0 : Math.floor((t - 2.5) / 4) + 1,
    first = Math.max(0, Math.min(step, N) - 3),
    last = Math.min(N, first + 3);

  c.save();
  c.scale(canvas.width / W, canvas.height / H);
  const clamp = (x) => Math.max(0, Math.min(x, 1)),
    ease = (x) => {
      x = clamp(x);
      return x * x * (3 - 2 * x);
    };
  const price = (x) => fmt(x);
  function rect(x, y, w, h, r, fill, line) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.lineWidth = 1.5;
      c.strokeStyle = line;
      c.stroke();
    }
  }
  function label(str, x, y, size, color, weight = 500, align = 'left') {
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px "Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    c.fillText(str, x, y);
  }
  function stroke(x, y, u, v, color, w = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function dot(x, y, r, color, strokeColor, lw = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (strokeColor) {
      c.strokeStyle = strokeColor;
      c.lineWidth = lw;
      c.stroke();
    }
  }
  function glow(x, y, r, col) {
    let gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col + '42');
    gr.addColorStop(1, col + '00');
    c.fillStyle = gr;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  let bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#fafdff');
  bg.addColorStop(0.52, '#eff5ff');
  bg.addColorStop(1, '#e2efff');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  glow(1280, 50, 720, '#8fbeff');
  glow(70, 280, 530, '#adcaff');
  for (let i = 0; i < 70; i++) for (let j = 0; j < 36; j++) dot(8 + 24 * i, 12 + j * 26, 1, '#76a2e415');
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(910, -60);
    c.bezierCurveTo(1150, 80 + i * 10, 1440, 190 + 30 * Math.sin(t * 0.42) + i * 8, 1640, -120 + i * 14);
    c.strokeStyle = '#6baeff18';
    c.lineWidth = 1.3;
    c.stroke();
  }
  rect(74, 53, 9, 70, 4, mint);
  label('手续费如何改变套汇结果？', 107, 87, 52, white, 700);
  label('B13   /   汇环实验室', 1526, 70, 22, mint, 650, 'right');
  label(
    '初始本金 ' + money(m.amt, m.start) + '   ·   共 ' + N + ' 笔',
    1526,
    111,
    21,
    '#415a81',
    500,
    'right',
  );
  const X = Array.from({ length: N + 1 }, (_, i) => 355 + ((i - first) * 1020) / (last - first)),
    Y = [308, 537],
    times = X.map((_, i) => (i ? 2.5 + (i - 1) * 4 : 0)),
    arrive = (i) => (i ? times[i] + 2.3 : 0);
  for (let i = first; i <= last; i++) {
    let active = t >= times[i] && t < (times[i + 1] ?? duration + 1);
    label(
      (i ? '第 ' + i + ' 笔' : '起点') + ' · ' + (currencies[cols[i]] || cols[i]),
      X[i],
      187,
      23,
      active ? white : soft,
      600,
      'center',
    );
    if (active) rect(X[i] - 25, 208, 50, 4, 2, mint);
  }
  for (let lane = 0; lane < 2; lane++) {
    let y = Y[lane],
      tone = lane ? peach : mint,
      values = lane ? net : base;
    let fill = c.createLinearGradient(68, y, 1532, y);
    fill.addColorStop(0, lane ? '#e9f1ff' : '#e5f7f6');
    fill.addColorStop(1, '#ffffff');
    rect(68, y - 78, 1464, 207, 24, fill, tone + '42');
    label(lane ? '实验组 B' : '对照组 A', 102, y - 20, 23, tone, 650);
    label(
      lane ? (custom ? '含专属费' : '每笔 ' + fee + '%') : '不另扣费',
      102,
      y + 27,
      fee >= 10 || String(fee).length > 5 ? 19 : 26,
      white,
      650,
    );
    for (let j = first + 1; j <= last; j++) {
      let a = X[j - 1] + 53,
        b = X[j] - 53,
        progress = ease((t - times[j]) / 2.3),
        end = a + (b - a) * progress;
      stroke(a, y, b, y, '#bdcde8', 3);
      for (let x = a + 7; x < b; x += 14) dot(x, y, 1.5, '#8ca6cc');
      if (progress > 0) stroke(a, y, end, y, tone, 3);
      if (progress > 0 && progress < 1) {
        glow(end, y, 56, tone);
        for (let h = 0; h < 8; h++) dot(end - h * 4, y, 6 - h * 0.6, tone);
        dot(end, y, 5, white);
      }
      stroke(b - 10, y - 7, b, y, progress === 1 ? tone : soft, 2.5);
      stroke(b - 10, y + 7, b, y, progress === 1 ? tone : soft, 2.5);
      label(
        '× ' + rateFilm(rates[j - 1]),
        (a + b) / 2,
        y - 29,
        25,
        t >= times[j] ? tone : soft,
        650,
        'center',
      );
      if (lane)
        label(
          '扣 ' + shortPct(cuts[j - 1]) + '%',
          (a + b) / 2,
          y + 29,
          20,
          t >= times[j] ? tone : soft,
          500,
          'center',
        );
    }
    for (let i = first; i <= last; i++) {
      let x = X[i],
        done = t >= arrive(i),
        u = ease((t - arrive(i)) / 0.4),
        pulse = done ? Math.sin(Math.PI * u) : 0;
      if (done) {
        glow(x, y, 85 + 35 * pulse, tone);
        dot(x, y, 48 + 4 * pulse, tone + '0e', tone + '55', 1.5);
      }
      dot(x, y, 39 + 4 * pulse, done ? tone : '#f7faff', done ? tone : '#a8bfde', 2);
      label(symbols[i], x, y - 1, 42, done ? '#ffffff' : '#6079a2', 700, 'center');
      let str = done ? price(values[i]) : '—';
      label(
        str + ' ' + cols[i],
        x,
        y + 83,
        done ? Math.min(29, 440 / (str.length + cols[i].length + 1)) : 24,
        done ? white : '#556e93',
        650,
        'center',
      );
    }
  }
  const final = ease((t - (duration - 6.5)) / 0.6),
    x = Math.max(0, Math.min(N - 1, step - 1));
  if (step <= N) {
    label(step ? '第 ' + step + ' 笔兑换' : '实验条件', 77, 727, 24, mint, 650);
    label(
      !step
        ? '两组沿同一条路线兑换，唯一变化是每笔手续费。'
        : cols[x] +
            ' → ' +
            cols[x + 1] +
            '　' +
            price(net[x]) +
            ' × ' +
            rateFilm(rates[x]) +
            ' × ' +
            rateFilm(1 - cuts[x] / 100) +
            ' ≈ ' +
            price(net[x + 1]) +
            ' ' +
            cols[x + 1],
      77,
      782,
      25,
      white,
      600,
    );
    label('手续费按每笔兑换后的金额扣除', 1524, 726, 21, soft, 500, 'right');
    label('共 ' + N + ' 笔    ·    逐笔复合计算', 1524, 776, 23, peach, 600, 'right');
  } else {
    c.save();
    c.globalAlpha = final;
    c.translate(0, 14 * (1 - final));
    label('不另扣费的收益率', 78, 720, 22, soft, 500);
    label(pct(m.a.net), 78, 777, 42, m.a.net > 1e-10 ? mint : '#c44b37', 700);
    stroke(411, 710, 411, 803, '#b4c7e5', 2);
    label('扣费后的净收益率', 465, 720, 22, soft);
    label(pct(m.b.net), 465, 777, 42, m.b.net > 1e-10 ? mint : '#c44b37', 700);
    stroke(884, 710, 884, 803, '#b4c7e5', 2);
    label('回程金额相差 ' + money(Math.abs(m.a.value - m.b.value), m.start), 940, 728, 31, white, 650);
    label(
      m.b.limit < -1e-10
        ? '不收额外费率也会亏损'
        : '额外费率的盈亏平衡点约 ' + digits(Math.max(0, m.b.limit), 3) + '%',
      940,
      779,
      23,
      peach,
      550,
    );
    c.restore();
  }
  rect(75, 850, 1450, 5, 3, '#c4d6ed');
  rect(75, 850, Math.max(1, (1450 * t) / duration), 5, 3, mint);
  c.restore();
}
let movieFrame = 0,
  filmTime = 0,
  playing = false,
  filmStart = 0,
  film = null;
function buildFilm(path, fee) {
  const N = path.length,
    a = evaluate(
      path.map((e) => ({ ...e, f: 0 })),
      g.amt,
      0,
    ),
    b = evaluate(path, g.amt, fee);
  if (!Number.isFinite(a.net) || !Number.isFinite(b.net) || !isFinite(+a.value) || !isFinite(+b.value))
    throw Error('金额超过动画精度，请导出 C++ 报告查看。');
  const custom = path.some((e) => e.f > 0),
    base = [g.amt, ...a.steps.map((e) => e.value)],
    net = [g.amt, ...b.steps.map((e) => e.value)];
  return {
    a,
    b,
    N,
    path,
    fee,
    custom,
    base,
    net,
    amt: g.amt,
    start: g.start,
    duration: 9 + N * 4,
    cols: [g.start, ...path.map((e) => e.b)],
    rates: path.map((e) => e.r),
    cuts: path.map((e) => 100 - (100 - fee) * (1 - e.f / 100)),
  };
}
function filmRate(f) {
  try {
    let n = buildFilm(film.path, f);
    film = n;
    filmDetails();
    updateFilm();
  } catch (e) {
    $('movieText').textContent = e.message;
  }
}
function filmDetails() {
  const f = film;
  $('movieText').textContent =
    '同一路线对照，A 不另扣费，B 每笔额外扣 ' +
    f.fee +
    '%' +
    (f.custom ? '，并计入各方向专属费率' : '') +
    '。' +
    (g.embedded ? '两组均保留报价内嵌成本。' : '') +
    'B 回程 ' +
    money(f.b.value, g.start) +
    '（' +
    pct(f.b.net) +
    '）。';
  $('movieBest').textContent = '正在复算指定起点的限步最优回程…';
  compareFilm(f).catch((e) => {
    if (film === f && $('movieBest')) $('movieBest').textContent = e.message;
  });
  $('applyFilm').disabled = !!simulation(g)?.states || (film.fee === g.fee && g.method === 'dag' && !g.all);
}
async function movie() {
  if (keepDraft() && !(await run())) return;
  if (page === 4 && g.method !== 'dag') {
    notify('此处演示当前起点的分层 DAG 回程。');
  }

  if (!result.path.length) {
    popup(
      '当前条件下没有回程',
      '<p>演示需要一条能回到起点的路线。可提高兑换步数，或检查数据管理中的报价方向。</p>',
      () => setView(0),
      '调整参数',
    );
    return;
  }
  stopPlay();
  stopLesson();
  if (page === 0) paintGraph();
  // Start from the actual parameters. The unedited classroom preset includes a 3% comparison.
  const initial = scene === 0 && !g.edited && g.fee === 0 ? 3 : g.fee;
  try {
    film = buildFilm(result.path, initial);
  } catch (e) {
    notify(e.message);
    return;
  }
  let dlg = $('modal');
  dlg.classList.add('movie');
  filmTime = 0;
  playing = false;
  dlg.innerHTML =
    '<div class="between"><h2>' +
    I('play') +
    '手续费对照演示</h2><button class="plain" title="关闭动画" onclick="closePop()">' +
    I('cross') +
    '</button></div><canvas id="movie" width="1600" height="900" aria-label="同一路线扣费前后的逐笔对比"></canvas><div class="group filmbar"><button id="motion" onclick="filmToggle()"></button><button onclick="seekFilm(0)" title="重新开始">' +
    I('reset') +
    '</button><input type="range" aria-label="动画进度" id="scrub" value="0" min="0" max="' +
    film.duration +
    '" step=".05" oninput="seekFilm(+this.value)"><small id="clock"></small><select aria-label="演示手续费" onchange="filmRate(+this.value)">' +
    [...new Set([0, 0.5, 1, 2, 2.05, 3, 4, 5, g.fee])]
      .sort((a, b) => a - b)
      .map(
        (f) =>
          '<option value="' +
          f +
          '" ' +
          (f === initial ? 'selected' : '') +
          '>额外 ' +
          f +
          '%' +
          (f === g.fee ? ' · 当前' : '') +
          '</option>',
      )
      .join('') +
    '</select><button id="applyFilm" onclick="applyFilmFee()">应用并重算</button></div><p class="muted" id="movieText"></p><p class="muted" id="movieBest"></p>';
  dlg
    .querySelector('.filmbar')
    .insertAdjacentHTML('beforeend', '<button id="saveFilm" onclick="recordFilm()">导出动画</button>');
  dlg.onclose = () => {
    cancelAnimationFrame(movieFrame);
    playing = false;
    cancelRecording();
    dlg.classList.remove('movie');
    dlg.onclose = null;
  };
  dlg.showModal();
  filmDetails();
  filmToggle();
}
function applyFilmFee() {
  let f = film.fee;
  closePop();
  page = 0;
  g = { ...g, method: 'dag', all: false, k: Math.max(g.k, film.N), fee: f };
  selected = null;
  render(true);
}
function seekFilm(v) {
  filmTime = v;
  filmStart = performance.now() - v * 1000;
  updateFilm();
}
function updateFilm() {
  if (!$('movie')) return;
  drawFilm($('movie'), filmTime, film);
  $('scrub').value = filmTime;
  $('clock').textContent = Math.floor(filmTime) + ' / ' + film.duration + ' s';
  $('motion').innerHTML = playing
    ? I('stop') + '暂停'
    : I('play') + (filmTime >= film.duration ? '重播' : '播放');
}
function filmToggle() {
  cancelAnimationFrame(movieFrame);
  playing = !playing;
  if (filmTime >= film.duration && playing) filmTime = 0;
  filmStart = performance.now() - filmTime * 1000;
  function tick() {
    if (playing) filmTime = Math.min(film.duration, (performance.now() - filmStart) / 1000);
    if (filmTime >= film.duration) playing = false;
    updateFilm();
    if (playing) movieFrame = requestAnimationFrame(tick);
    else if (activeMovie?.state === 'recording' && filmTime >= film.duration) activeMovie.stop();
  }
  tick();
}
let activeMovie = null;
function cancelRecording() {
  const r = activeMovie;
  if (!r) return;
  activeMovie = null;
  if (r.state === 'recording') r.stop();
  r.stream.getTracks().forEach((t) => t.stop());
}
function recordFilm() {
  const controls = (disabled) =>
    document
      .querySelectorAll('.filmbar button,.filmbar input,.filmbar select')
      .forEach((el) => (el.disabled = disabled));
  if (!window.MediaRecorder || !$('movie').captureStream) {
    $('movieText').textContent = '此浏览器无法导出动画，请使用新版 Edge 或 Chrome。';
    return;
  }
  const mime = ['video/mp4;codecs=avc1.42E028', 'video/webm;codecs=vp9', 'video/webm'].find((x) =>
    MediaRecorder.isTypeSupported(x),
  );
  if (!mime) {
    $('movieText').textContent = '当前浏览器没有可用的视频编码器。';
    return;
  }
  const type = mime.startsWith('video/mp4') ? 'mp4' : 'webm',
    parts = [];
  try {
    if (playing) filmToggle();
    seekFilm(0);
    const stream = $('movie').captureStream(24);
    let r;
    try {
      r = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5000000 });
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      throw e;
    }
    activeMovie = r;
    controls(true);
    $('movieText').textContent = '正在导出 ' + type.toUpperCase() + '，请保持页面可见。关闭动画会取消导出。';
    r.ondataavailable = (e) => {
      if (e.data.size) parts.push(e.data);
    };
    r.onerror = () => {
      if (activeMovie !== r) return;
      cancelRecording();
      controls(false);
      filmDetails();
      $('movieText').textContent = '导出中断，请确认浏览器支持视频编码。';
    };
    r.onstop = () => {
      if (activeMovie !== r) return;
      cancelRecording();
      controls(false);
      filmDetails();
      if (!parts.length) {
        $('movieText').textContent = '没有录制到帧，请保持窗口可见后重试。';
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(parts, { type: r.mimeType }));
      a.download = '套汇对照-' + g.start + '-额外费率' + film.fee + '.' + type;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    };
    r.start(1000);
    filmToggle();
  } catch (e) {
    cancelRecording();
    controls(false);
    filmDetails();
    $('movieText').textContent = '无法启动编码器，请换用新版 Edge 或 Chrome。';
  }
}

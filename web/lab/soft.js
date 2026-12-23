// Use the solver's unrounded step values. Formatting never feeds back into a quote.
function quoteText(v) {
  const s = rate(v);
  return /^\d+\.\d+$/.test(s) ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
}
function balanceText(v) {
  const n = Number(v);
  return digits(v, Math.abs(n - Math.round(n * 1000) / 1000) < 1e-12 ? 3 : 6);
}
function feeText(e) {
  const f = g.method === 'analyze' ? 0 : Number(e.f) + g.fee * (1 - e.f / 100);
  return !f ? '0' : quoteText(f);
}
function softRoute(r) {
  if (!r.steps.length) return '<div class="routeBlank">' + I('net') + emptyHint() + '</div>';
  const node = (name, value) => {
    const label = escapeText(name), amount = balanceText(value);
    return `<div class="stop"><div class="orb" title="${label}"><span class="${Array.from(name).length>8?'verbose':Array.from(name).length>3?'extended':''}">${label}</span></div>
      <strong title="${escapeText(value)}">${amount}</strong></div>`;
  };
  return `<div class="journey" role="region" aria-label="逐步兑换路径" tabindex="0">
    <div class="track">${node(r.steps[0].a, r.steps[0].before)}${r.steps.map(e =>
      `<div class="arrow"><span title="原始汇率 ${e.r}">× ${quoteText(e.r)}</span><i></i>
       <small>${feeText(e) === '0' ? '' : '扣费 ' + feeText(e) + '%'}</small></div>` + node(e.b,e.value)
    ).join('')}</div></div>`;
}
function fitRoute() {
  const rail = document.querySelector('.journey');
  if (!rail) return;
  rail.classList.remove('long');
  rail.classList.toggle('long',rail.scrollWidth > rail.clientWidth + 2);
}
window.addEventListener('resize', fitRoute);
matchMedia('(max-width: 580px)').addEventListener('change', () => {
  const plot = document.querySelector('.pressure');
  if (page === 0 && plot && ready) plot.outerHTML = pressure();
});
function softDashboard(r, status, detail, fields, ledger) {
  const yes = r.net !== null, profit = yes ? (r.profit > 0 ? '+' : '') + balanceText(r.profit) : '—';
  const headline = scene === 0 && !g.edited ? '三角套汇分析' : '套汇分析工作台';
  const net = yes ? percentText(r) + '%' : '—';
  return `<div class="sky">
    <svg class="tide" aria-hidden="true" viewBox="0 0 1500 120" preserveAspectRatio="none">
      <defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#75afff" stop-opacity=".24"/><stop offset="1" stop-color="#75afff" stop-opacity="0"/></linearGradient></defs>
      <path d="M-1 56 C298 12 331 115 631 63 S1029 94 1266 58 Q1430 33 1510 22 V121 H-1"/>
      <path d="M-1 70 C331 14 401 73 594 57 S1102 80 1353 54 Q1453 43 1510 0 V121 H-1"/>
      <path d="M-1 79 C405 33 556 86 786 65 S1302 67 1510 41 V121 H-1"/>
    </svg>
    <div class="skyHead">
      <h1>${headline}</h1><button class="algoTag" onclick="solverHelp()">${methodsUI[g.method]}</button>
      <div class="scene">${I('layers')}<select aria-label="选择教学样例" onchange="changeScene(+this.value)">${sceneOptions()}</select>${I('down')}</div>
      <button class="filmOpen" onclick="movie()">${I('play')}动态演示</button>
    </div>
    <div class="summary">
      <div class="pnl">
        <div class="pnlLabel" title="${routeLabel()}">净收益率 <span class="outcome ${r.net < 0 ? 'red':''}">${status}</span></div>
        <strong class="bigRate ${net.length>8 ? 'compact':''} ${r.net < 0 ? 'red':''}">${net}</strong>
        <div class="profit">净利润 <b class="${r.net < 0 ? 'red':'green'}">${profit}${yes ? ' ' + g.start : ''}</b></div>
      </div>${softRoute(r)}
    </div>
  </div>
  <form id="params" onsubmit="event.preventDefault();run()">
    <div class="fields panel">${fields}<button class="primary run">运行检测 ${I('right')}</button></div>
    <div id="issue" class="issue" role="alert"></div>
    <div class="options">${methodList()}${quickMenu()}
      <button type="button" class="link netLink" onclick="$('graph').scrollIntoView({block:'center'})">${I('net')}汇率网络</button>
      <button type="button" class="allData link" onclick="exportEverything()" title="导出全部数据 ZIP">${I('export')}导出全部</button>
    </div>
  </form>
  ${caseBanner()}${detail ? '<div class="notice" style="margin-block:12px">' + detail + '</div>' : ''}
  <div class="analysisPair">
    <section class="panel ledger">
      <div class="between"><h2>逐笔兑换</h2><button class="link exportBtn" title="导出检测报告" onclick="download()">${I('export')}导出报告</button></div>
      ${ledger}
      ${yes ? '<div class="returnSum"><span>' + routeLabel() + ' · 回程金额</span><strong>' + balanceText(r.value) + ' ' + g.start + '</strong></div>':''}
    </section>${pressure()}
  </div>
  <div class="extraLinks">
    ${scene === 0 && !g.edited ? '<button onclick="original()">原题复现 · 1 USD</button>' : ''}
    <button onclick="go(1)">${I('radar')}查看机会雷达</button>
    <button onclick="solverHelp()">${I('help')}算法说明</button>
  </div>
  ${narrative()}${graphPanel()}`;
}
// Fixed route sensitivity, with an exact break-even split and independent re-solve controls.
function softChart(r, limit, top) {
  const netAt = f => 100 * Math.expm1(r.path.reduce((s,e) => s + gain(e,f),0));
  const first = netAt(0), last = netAt(top), hasBreak = limit >= -1e-10 && limit <= top;
  const range = Math.max(Math.abs(first),Math.abs(last),1);
  if (!Number.isFinite(range) || range > 1e300)
    return '<p>超出曲线显示精度。请查看导出报告。</p>';
  const good = 'var(--good)', bad = 'var(--bad)', ink = 'var(--muted)';
  const small = matchMedia('(max-width: 580px)').matches;
  const W = small ? 368 : 680, left = range > 999 ? 85 : 51, right = W - 26;
  const count = small ? 3 : 6, H = 248;
  const lo = Math.min(last,0), hi = Math.max(first,0);
  const step = Math.max(0.01,(hi - lo) / 5);
  const unit = 10 ** Math.floor(Math.log10(step));
  const tick = Math.ceil(step / unit) * unit;
  const low = (Math.floor(lo/tick)-1)*tick, high = Math.max(1, Math.ceil(hi/tick))*tick;
  const X = f => left + (right - left)*f/top;
  const Y = y => 24 + (high - y)/(high - low)*(H - 65);
  const zero = Y(0);
  const line = (x,y,u,v,color) => `<path d="M${x} ${y} L${u} ${v}" stroke="${color}" stroke-dasharray="4 4"/>`;
  const label = (x,y,v,col,anchor='middle',weight=450,size=14) =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${col}" font-size="${size}" font-weight="${weight}">${v}</text>`;
  const dot = (x,y,col,size=5) => `<circle cx="${x}" cy="${y}" r="${size}" fill="${col}" stroke="var(--paper)" stroke-width="1.6"/>`;
  let grid = '';
  for(let i = Math.round(low/tick);i<=Math.round(high/tick);i++){
    const v = i*tick, y = Y(v);
    grid += line(left,y,right,y,i?'var(--line)':'#98accd') +
      label(left-11,y+5,(v>0?'+':'')+(Math.abs(v)>9999?v.toExponential(1):+v.toFixed(2))+'%',ink,'end');
  }
  function segment(a,b,col) {
    if (b<=a) return '';
    const d = Array.from({length:81},(_,i)=>{
      const f = a+(b-a)*i/80;
      return (i?'L':'M') + X(f).toFixed(2) + ' ' + Y(netAt(f)).toFixed(2);
    }).join('');
    return `<path d="${d} L${X(b)} ${zero} H${X(a)}Z" fill="${col}" opacity=".065"/>
      <path d="${d}" stroke="${col}" stroke-width="2.6" fill="none"/>`;
  }
  const split = Math.max(0,Math.min(top,limit));
  const text = hasBreak ? '保本点 ' + digits(split,4) + '%' : limit<0 ? '零费也亏损' : '保本点超出范围';
  const bx = X(split), tx = Math.max(left+72,Math.min(right-74,bx));
  const ty = zero >= 116 ? zero-57 : zero+48;
  const marker = hasBreak ? line(bx,zero,tx,ty,'var(--c)') + dot(bx,zero,'var(--c)',6) +
    `<rect x="${tx-72}" y="${ty-17}" width="144" height="32" rx="7" fill="var(--wash)" stroke="var(--line)"/>` +
    label(tx,ty+4,text,'var(--c)','middle',600) : '';
  const tests = Array.from({length:count+1},(_,i)=>{
    const f = +(i*top/count).toFixed(6), x = X(f), v = netAt(f), y = Y(v);
    const w = (right-left)/count, desc = '按 ' + f + '% 重新检测，当前路径净收益率 ' + signed(v) + '%';
    const cap = i===0||i===count;
    const near = hasBreak && Math.abs(bx-x)<7;
    return `<g class="costbtn" role="button" tabindex="0" aria-label="${desc}" onclick="testFee(${f})" onkeydown="if(event.key==='Enter')this.click()">
      <title>${desc}</title><rect x="${i ? x-w/2 : x-12}" y="0" width="${cap ? w/2+12 : w}" height="${H}" fill="transparent"/>
      ${dot(x,y,v>0?good:bad,cap?5.9:3.1)}
      ${cap && !near ? label(x+(i?-5:7),y+(i?21:-10),signed(v)+'%',v>0?good:bad,i?'end':'start',600,16):''}
      ${label(x,H-9,(Number.isInteger(top)?f.toFixed(1):+f.toFixed(2))+'%',ink)}
    </g>`;
  }).join('');
  const current = g.fee > 0 && g.fee < top ? dot(X(g.fee),Y(netAt(g.fee)),'var(--c)',6) : '';
  return `<svg class="feePlot" viewBox="0 0 ${W} ${H}" aria-label="横轴为每笔额外手续费，纵轴为净收益率，${text}">
    ${grid}${segment(0,split,good)}${segment(split,top,bad)}${tests}${marker}${current}</svg>
    <div class="plotNote">${hasBreak ? '点击费率可重新检测' : text} <span>每笔额外手续费（%）</span></div>`;
}


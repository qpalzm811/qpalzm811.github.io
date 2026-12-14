/* 指挥中心：首页固定展示，讲解时临时查看同一份 Excel 快照的分项。 */
function createBriefOverview({ ovMeta, ovRow, ovQty, ovYoy, ovBlank, ovLabel, num, yoyText, yoyClass, escapeHtml, period, periods, year }) {
  const related = {
    10: [11, 12], 6: [7, 8, 9], 13: [14, 15, 16, 17, 18],
    19: [20, 21], 22: [23, 24], 25: [],
    31: [32, 33, 28, 34], 26: [27, 28], 27: [26, 28],
    42: [43, 44, 45, 46], 41: [42, 45, 46], 53: [54, 55],
  };
  const pairs = { 10: [11, 12], 6: [7, 8], 13: [14, 15], 31: [32, 33], 42: [43, 44] };
  function selectModules(modules) {
    return modules.map(module => {
      const result = { ...module, minors: [], charts: [] };
      switch (module.id) {
        case 'trade':
          result.kpis = [10, 6, 13];
          result.charts = [{ ...module.charts[0], title: '进出口货值对比', type: 'comparison' }];
          break;
        case 'new':
          result.kpis = [31, 26, 27];
          result.charts = [module.charts[0]];
          break;
        case 'vehicle': result.kpis = [22, 19]; break;
        case 'bond': result.kpis = [42, 41]; break;
        case 'tax': result.charts = [{ ...module.charts[0], type: 'comparison' }]; break;
      }
      return result;
    });
  }

  const details = createOverviewDetails({ ovMeta, ovRow, ovBlank, ovLabel, num, yoyText, yoyClass, escapeHtml, period, periods, year });
  const { expand } = details;
  const amount = (r, value = ovQty(r)) => `${num(value, ovMeta(r).dec)} ${ovMeta(r).u}`;
  const trend = value => `<span class="${yoyClass(value)}">${yoyText(value)}</span>`;

  function updateComparison(instance, { items }) {
    instance.setOption({ series: [{ type: 'bar', data: items.map(([r]) => ovQty(r)) }] });
  }

  function mountComparison(host, chart) {
    const instance = echarts.init(host, null, { renderer: 'svg' });
    const palette = theme.palette();
    const row = p => chart.items[p.dataIndex][0];
    const labels = chart.items.map(([, name]) => name);
    instance.setOption({
      animation: false, grid: { top: 0, bottom: 0, left: Math.max(...labels.map(s => s.length)) * 17 + 12, right: 110 },
      tooltip: { ...chartTools.tooltip(host), trigger: 'axis', formatter: ([p]) =>
        `${p.name}　${amount(row(p))}<br>同比 ${yoyText(ovYoy(row(p)))}` },
      xAxis: { type: 'value', show: false },
      yAxis: { type: 'category', inverse: true, data: labels, axisTick: { show: false }, axisLine: { show: false },
        axisLabel: { interval: 0, color: theme.color('chart-axis'), fontSize: 17 } },
      series: [{ type: 'bar', barWidth: 12, showBackground: true, backgroundStyle: { color: theme.alpha('chart-axis', .12) },
        itemStyle: { color: p => palette[p.dataIndex], borderRadius: 2 },
        label: { show: true, position: 'right', distance: 8, color: theme.color('chart-title'), fontSize: 18,
          formatter: p => num(p.value, ovMeta(row(p)).dec) } }],
    });
    updateComparison(instance, chart);
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(host);
    return () => { observer.disconnect(); instance.dispose(); };
  }

  let preview, events, anchor, delay, leaving, idle, restoringFocus;
  const stage = document.querySelector('#screen');
  function hide() {
    clearTimeout(idle);
    clearTimeout(delay);
    clearTimeout(leaving);
    anchor?.removeAttribute('aria-describedby');
    anchor = null;
    if (preview) preview.hidden = true;
  }
  function resetIdle() {
    clearTimeout(idle);
    if (!preview.hidden) idle = setTimeout(hide, 120000);
  }
  function previewContent(r) {
    const values = related[r].filter(i => ovQty(i) != null || ovYoy(i) != null);
    const rows = values.map(i => `<div class="brief-part"><span>${ovMeta(i).n.replace(/^其中：/, '')}</span><b>${amount(i)}</b>${trend(ovYoy(i))}</div>`).join('');
    const other = period() === 1 ? 2 : 0;
    const data = ovRow(r);
    const compare = data?.[other] == null && data?.[other + 1] == null ? '' :
      `<div class="brief-part"><span>${periods()[1 - period()]}</span><b>${amount(r, data[other])}</b>${trend(data[other + 1])}</div>`;
    const parts = pairs[r]?.map(i => ovQty(i));
    let split = '';
    if (parts?.every(v => v != null && v >= 0) && parts[0] + parts[1] > 0) {
      const percent = 100 * parts[0] / (parts[0] + parts[1]);
      split = `<div class="brief-shares"><span>进口 ${num(percent, 1)}%</span><span>出口 ${num(100 - percent, 1)}%</span></div>
        <div class="brief-rail"><i style="width:${percent}%"></i></div>`;
    }
    return `<header><strong>${ovLabel(r)}</strong><span>${periods()[period()]}</span></header>
      <div class="brief-total"><b>${amount(r)}</b><span>同比 ${trend(ovYoy(r))}</span></div>${split}${rows || compare}`;
  }

  function show(card) {
    if (!card.isConnected || document.querySelector('dialog[open]')) return;
    preview.innerHTML = previewContent(Number(card.dataset.ovRow));
    preview.hidden = false;
    card.setAttribute('aria-describedby', preview.id);
    // 卡片坐标是视口像素，浮层在缩放舞台内，先换回设计坐标。
    const screen = stage.getBoundingClientRect(), box = card.getBoundingClientRect();
    const scale = screen.width / stage.offsetWidth;
    const w = preview.offsetWidth, h = preview.offsetHeight;
    // 在中间区域靠近触发项展开，避免挡住两侧的下一项和展开按钮。
    const map = stage.querySelector('.ov-map-panel').getBoundingClientRect();
    const left = (map.left - screen.left) / scale, right = (map.right - screen.left) / scale;
    const top = (map.top - screen.top) / scale, bottom = (map.bottom - screen.top) / scale;
    const x = (box.left - screen.left + box.width / 2) / scale - w / 2;
    const y = (box.top - screen.top + box.height / 2) / scale - h / 2;
    preview.style.left = `${Math.max(left, Math.min(x, right - w))}px`;
    preview.style.top = `${Math.max(top, Math.min(y, bottom - h))}px`;
    resetIdle();
  }
  function schedule(card, wait) {
    clearTimeout(leaving);
    if ((anchor === card && !preview.hidden) || !matchMedia('(min-width: 1001px)').matches) return;
    hide();
    anchor = card;
    delay = setTimeout(() => show(card), wait);
  }

  function openDetails(module, selected) {
    hide();
    restoringFocus = true;
    details.open(module, selected);
  }

  function refresh() {
    hide();
    const status = stage.querySelector('.brief-bond');
    status.innerHTML = [[47, '综保区'], [50, 'B保']].filter(([r]) => ovQty(r) != null)
      .map(([r, name]) => `<span>${name}<b>${amount(r)}</b></span>`).join('');
    status.hidden = !status.childElementCount;
  }

  function mount(modules) {
    events = new AbortController();
    const on = (node, name, fn) => node.addEventListener(name, fn, { signal: events.signal });
    preview = document.createElement('aside');
    preview.id = 'brief-preview';
    preview.setAttribute('role', 'tooltip');
    stage.append(preview);
    details.mount();
    restoringFocus = false;
    refresh();
    const leave = () => { clearTimeout(delay); leaving = setTimeout(hide, 300); };
    on(preview, 'mouseenter', () => clearTimeout(leaving));
    on(preview, 'mouseleave', leave);
    on(preview, 'pointermove', resetIdle);
    on(window, 'resize', hide);
    on(window, 'blur', hide);
    on(document, 'keydown', e => { if (e.key === 'Escape') hide(); });
    on(document, 'pointerdown', e => { if (!preview.contains(e.target)) hide(); });
    on(document.getElementById('brief-details'), 'close', () => { restoringFocus = false; });
    for (const module of modules) {
      const panel = stage.querySelector(`[data-module="${module.id}"]`);
      on(panel.querySelector('.brief-expand'), 'click', () => openDetails(module));
      for (const card of panel.querySelectorAll('.ov-kpi')) {
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-haspopup', 'dialog');
        on(card, 'pointerenter', e => { if (e.pointerType === 'mouse' && !restoringFocus) schedule(card, 300); });
        on(card, 'pointerleave', leave);
        on(card, 'focus', () => { if (card.matches(':focus-visible') && !restoringFocus) schedule(card, 0); });
        on(card, 'blur', hide);
        on(card, 'keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
        });
        on(card, 'click', () => openDetails(module, Number(card.dataset.ovRow)));
      }
    }
  }
  function dispose() {
    events?.abort();
    hide();
    details.dispose();
    preview?.remove();
  }
  return { selectModules, expand, mountComparison, updateComparison, mount, refresh, dispose };
}

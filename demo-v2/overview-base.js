/* 当前版：只轮换业务分组，顶栏、地图、排行及专题入口保持不动。 */
function createTourOverview(context) {
  const { ovQty, ovYoy, escapeHtml } = context;
  const details = createOverviewDetails(context);
  const groups = {
    trade: [
      { name: '货值结构', rows: [11, 12], chart: 0 },
      { name: '货运量', rows: [], chart: 1 },
      { name: '集装箱', rows: [17, 18, 9] },
      { name: '报关单', rows: [7, 8] },
    ],
    new: [
      { name: '跨境电商', rows: [31, 28, 34] },
      { name: '邮递与快件', rows: [26, 27] },
      { name: '市场采购', rows: [35, 38], chart: 0 },
    ],
    bond: [
      { name: '加工贸易', rows: [42, 41, 45, 46], chart: 0 },
      { name: '综保区', rows: [47, 48, 49] },
      { name: 'B保', rows: [50, 51, 52] },
    ],
    vehicle: [{ rows: [22, 19, 23, 20, 24, 21] }],
    unit: [{ rows: [25] }],
    tax: [{ rows: [54, 55] }],
  };
  const labels = {
    7: '进口报关单', 8: '出口报关单', 11: '进口货值', 12: '出口货值', 14: '进口货运量', 15: '出口货运量',
    19: '进出境运输工具', 20: '船舶', 21: '飞机', 23: '旅客', 35: '申报货值', 38: '申报报关单',
    41: '进出口企业数', 42: '进出口货值', 45: '内销货值', 46: '内销征税额',
    47: '综保区进出口货值', 50: 'B保进出口货值',
  };
  const hasData = r => ovQty(r) != null || ovYoy(r) != null;
  const selectModules = modules => modules.map(module => {
    const charts = ['trade', 'new', 'bond'].includes(module.id)
      ? module.charts.slice(0, module.id === 'trade' ? 2 : 1).map(chart => chart.type === 'donut'
        ? { ...chart, shareLabel: `${chart.items[0][1]}占比` } : chart) : [];
    return { ...module, charts };
  });

  // Lucide pause / play，授权见 assets/icons/LUCIDE-LICENSE.txt。
  const control = `<button type="button" class="tour-control"><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
    <g class="tour-pause"><rect x="5" y="3" width="4" height="18" rx="1"/><rect x="15" y="3" width="4" height="18" rx="1"/></g>
    <path class="tour-play" d="M6 3 20 12 6 21Z"/></svg></button>`;
  const totals = card => `<div class="tour-totals">${[10, 6, 13, 53].map(r => card(r)).join('')}</div>`;

  function panel(module, card, chartBlock) {
    const pages = groups[module.id];
    const buttons = pages.length > 1 ? pages.map(({ name }, i) =>
      `<button type="button" data-page="${i}" title="${name}" aria-label="${name}"><i aria-hidden="true"></i></button>`).join('') : '';
    const slides = pages.map(({ rows, chart: index }, i) => {
      const chart = module.charts[index];
      // 图表无法完整比较时仍能显示单独填报的行，不把另一项当作零。
      const fallback = chart?.items.map(([r]) => r).filter(r => !rows.includes(r)) ?? [];
      const cards = [...rows, ...fallback].map(r => card(r, module.hero, labels[r])).join('');
      return `<div class="tour-page" data-page="${i}" inert>
        <div class="tour-values">${cards}</div>${chart ? chartBlock(module, chart, index) : ''}</div>`;
    }).join('');
    return `<section class="panel ov-panel" data-module="${module.id}">
      <div class="section-title"><h2>${escapeHtml(module.title)}</h2>
        <div class="tour-nav"><span></span>${buttons}</div>${details.expand(module)}</div>
      <div class="tour-stack">${slides}<p class="tour-none" hidden>本期暂无数据</p></div>${motion.frame}</section>`;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 1000px)');
  let paused = reduce.matches || mobile.matches;
  let events, toggle;
  const decks = [];
  const listen = (node, type, handler) => node.addEventListener(type, handler, { signal: events.signal });

  function createDeck(panel, module, offset) {
    const nav = panel.querySelector('.tour-nav');
    const buttons = [...nav.querySelectorAll('button')];
    const pages = [...panel.querySelectorAll('.tour-page')];
    const groupsForPanel = groups[module.id];
    let available = [], current = 0, timer, idle, progress, hovering = false;

    function show(index) {
      const changed = current !== index;
      current = index;
      pages.forEach((page, i) => {
        page.inert = i !== index;
        buttons[i]?.setAttribute('aria-pressed', String(i === index));
      });
      nav.querySelector('span').textContent = groupsForPanel[index]?.name ?? '';
      if (changed) motion.reveal(pages[index]);
    }
    function stop() {
      clearTimeout(timer);
      progress?.cancel();
      progress = null;
    }
    function schedule(delay = 15000) {
      stop();
      if (available.length < 2 || paused || document.hidden || hovering || panel.querySelector(':focus-visible')) return;
      // 与实际翻页共用时长，悬停恢复的 5 秒和首轮错峰也保持同步。
      if (!reduce.matches) {
        progress = buttons[current].querySelector('i').animate(
          [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], delay);
      }
      timer = setTimeout(() => {
        if (!document.querySelector('dialog[open]')) show(available[(available.indexOf(current) + 1) % available.length]);
        schedule();
      }, delay);
    }
    function refresh() {
      available = [];
      pages.forEach((page, i) => {
        const group = groupsForPanel[i];
        const chart = module.charts[group.chart];
        const values = chart?.items.map(([r]) => ovQty(r));
        const complete = values?.every(v => v != null && v >= 0) && values.some(v => v > 0);
        if (chart) page.querySelector('.ov-chart').inert = !complete;
        let count = 0;
        for (const card of page.querySelectorAll('[data-ov-row]')) {
          const r = Number(card.dataset.ovRow);
          card.hidden = !hasData(r) || (complete && !group.rows.includes(r));
          if (!card.hidden) count++;
        }
        page.classList.toggle('with-chart', !!complete);
        page.querySelector('.tour-values').hidden = count === 0;
        page.classList.toggle('is-list', !complete && count > 1);
        if (count || complete) available.push(i);
      });
      panel.querySelector('.tour-none').hidden = !!available.length;
      buttons.forEach((button, i) => { button.hidden = available.length < 2 || !available.includes(i); });
      show(available.includes(current) ? current : available[0] ?? -1);
      schedule(15000 + offset);
    }
    if (buttons.length) {
      const hold = () => {
        hovering = true;
        stop();
        clearTimeout(idle);
        // 讲解结束后即使鼠标留在屏幕上，也不会永久停播。
        idle = setTimeout(() => { hovering = false; schedule(5000); }, 120000);
      };
      listen(panel, 'pointermove', e => { if (e.pointerType === 'mouse') hold(); });
      listen(panel, 'pointerleave', () => { clearTimeout(idle); hovering = false; schedule(5000); });
      listen(panel, 'focusin', () => schedule());
      listen(panel, 'focusout', () => queueMicrotask(() => { if (!events?.signal.aborted && panel.isConnected) schedule(5000); }));
      buttons.forEach((button, i) => listen(button, 'click', () => { show(i); schedule(); }));
    }
    return { refresh, restart: () => schedule(15000 + offset), dispose: () => { stop(); clearTimeout(idle); } };
  }

  function updatePlay() {
    toggle.title = paused ? '开始自动巡展' : '暂停自动巡展';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.classList.toggle('is-paused', paused);
    decks.forEach(deck => deck.restart());
  }
  function refresh() {
    decks.forEach(deck => deck.refresh());
    const strip = document.querySelector('.tour-totals');
    for (const card of strip.children) card.hidden = !hasData(Number(card.dataset.ovRow));
    strip.hidden = !strip.querySelector('.ov-kpi:not([hidden])');
    const max = ovQty(54) != null && ovQty(55) != null ? Math.max(ovQty(54), ovQty(55)) : 0;
    for (const card of document.querySelectorAll('[data-module="tax"] .ov-kpi')) {
      const value = ovQty(Number(card.dataset.ovRow));
      card.classList.toggle('comparable', max > 0);
      card.style.setProperty('--tax-share', `${max > 0 && value > 0 ? 100 * value / max : 0}%`);
    }
  }
  function mount(modules) {
    events = new AbortController();
    details.mount();
    toggle = document.querySelector('.tour-control');
    listen(toggle, 'click', () => { paused = !paused; updatePlay(); });
    for (const query of [reduce, mobile]) listen(query, 'change', () => {
      paused = reduce.matches || mobile.matches;
      updatePlay();
    });
    listen(document, 'visibilitychange', updatePlay);
    for (const module of modules) {
      const panel = document.querySelector(`.home [data-module="${module.id}"]`);
      const offset = { trade: 0, new: 5000, bond: 10000 }[module.id] ?? 0;
      decks.push(createDeck(panel, module, offset));
      listen(panel.querySelector('.brief-expand'), 'click', () => details.open(module));
    }
    for (const card of document.querySelectorAll('.home .ov-kpi')) {
      const row = Number(card.dataset.ovRow);
      const id = card.closest('[data-module]')?.dataset.module ?? (row === 53 ? 'tax' : 'trade');
      const module = modules.find(m => m.id === id);
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');
      listen(card, 'click', () => details.open(module, row));
      listen(card, 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); card.click(); }
      });
    }
    updatePlay();
    refresh();
  }
  function dispose() {
    events?.abort();
    decks.splice(0).forEach(deck => deck.dispose());
    details.dispose();
  }
  return { selectModules, control, totals, panel, mount, refresh, dispose };
}

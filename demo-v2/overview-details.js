function createOverviewDetails({ ovMeta, ovRow, ovBlank, ovLabel, num, yoyText, yoyClass, escapeHtml, period, periods, year }) {
  // Lucide maximize-2 / x，授权见 assets/icons/LUCIDE-LICENSE.txt。
  const icon = paths => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  const maximize = icon('<path d="M15 3h6v6"/><path d="m21 3-7 7"/><path d="m3 21 7-7"/><path d="M9 21H3v-6"/>');
  const close = icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');
  const expand = module => `<button class="brief-expand" type="button" aria-haspopup="dialog" aria-label="查看${module.title}明细" title="查看${module.title}明细">${maximize}</button>`;
  const trend = value => `<span class="${yoyClass(value)}">${yoyText(value)}</span>`;
  let dialog, idle;

  function resetIdle() {
    clearTimeout(idle);
    if (dialog.open) idle = setTimeout(() => dialog.close(), 120000);
  }

  function mount() {
    if (dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'brief-details';
    dialog.setAttribute('aria-labelledby', 'brief-title');
    document.body.append(dialog);
    dialog.addEventListener('close', () => { if (!dialog?.open) clearTimeout(idle); });
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove']) {
      dialog.addEventListener(type, resetIdle);
    }
  }

  function open(module, selectedRowNumber) {
    // 先识别原表父项，再跳过全空行，避免独立填报的“进口值”被误归到前一组。
    const group = ovMeta(module.kpis[0]).m;
    const rows = [];
    let parent;
    for (const { r, m, n, u, lv } of overviewData.OVERVIEW_ROWS) {
      if (m !== group) continue;
      if (lv === 1) parent = r;
      if (ovBlank(r)) continue;
      const orphan = lv === 2 && ovBlank(parent);
      const label = orphan ? `${ovLabel(parent)} · ${n.replace(/^其中：/, '')}` : lv === 2 ? n : ovLabel(r);
      rows.push({ r, u, label, sub: lv === 2 && !orphan });
    }
    const cells = (r, offset) => {
      const data = ovRow(r);
      return `<td>${num(data?.[offset], ovMeta(r).dec)}</td><td>${trend(data?.[offset + 1])}</td>`;
    };
    const body = rows.map(({ r, u, label, sub }) => `<tr class="brief-line${sub ? ' sub' : ''}${selectedRowNumber === r ? ' chosen' : ''}" data-row="${r}">
      <th scope="row">${escapeHtml(label)}</th><td>${u}</td>${cells(r, 0)}${cells(r, 2)}</tr>`).join('');
    dialog.dataset.highlight = period() === 1 ? 'month' : 'total';
    const content = body ? `<div class="brief-scroll" tabindex="0" role="region" aria-labelledby="brief-title"><table aria-labelledby="brief-title"><thead><tr>
        <th>指标</th><th>单位</th><th>${periods()[1]}</th><th>同比</th><th>${periods()[0]}</th><th>同比</th>
      </tr></thead><tbody>${body}</tbody></table></div>` : '<p class="brief-empty">本期暂无数据</p>';
    dialog.innerHTML = `<header><h2 id="brief-title">${module.title}</h2><span>${escapeHtml(year())}年</span>
      <form method="dialog"><button autofocus title="关闭明细" aria-label="关闭明细">${close}</button></form></header>${content}`;
    dialog.showModal();
    dialog.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
    resetIdle();
  }

  function dispose() {
    clearTimeout(idle);
    dialog?.close();
    dialog?.remove();
    dialog = null;
  }
  return { expand, mount, open, dispose };
}

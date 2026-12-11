// 布局 / 可达性自检脚本（在页面里执行）
// 返回 JSON：溢出元素、滚动条、17 指标覆盖、Tab 站数量、纵向/横向预算
(() => {
  const out = { errors: [], overflow: [], budget: {}, tabs: 0, metrics: {}, misc: {} };
  const screen = document.getElementById('screen');
  const content = document.getElementById('content');
  const sr = screen.getBoundingClientRect();

  // 1) 滚动条
  out.misc.docScroll =
    document.documentElement.scrollHeight > document.documentElement.clientHeight + 1 ||
    document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
  out.misc.bodyScroll =
    document.body.scrollHeight > document.body.clientHeight + 1 ||
    document.body.scrollWidth > document.body.clientWidth + 1;
  out.misc.contentScroll =
    content.scrollHeight > content.clientHeight + 1 || content.scrollWidth > content.clientWidth + 1;

  // 2) 溢出 #screen 的可见元素
  const all = document.querySelectorAll('#screen *');
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (el.closest('.sr-only')) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const tol = 1.5;
    if (
      r.left < sr.left - tol || r.right > sr.right + tol ||
      r.top < sr.top - tol || r.bottom > sr.bottom + tol
    ) {
      out.overflow.push({
        sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''),
        text: (el.textContent || '').trim().slice(0, 26),
        box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
      });
    }
  }

  // 3) 纵向 / 横向预算（设计单位，scale=1 时）
  const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
  const un = (v) => v / scale;
  const rows = [...content.children].map((c) => ({
    cls: c.className, h: Math.round(un(c.getBoundingClientRect().height)),
  }));
  out.budget.contentH = Math.round(un(content.getBoundingClientRect().height));
  out.budget.rows = rows;
  out.budget.titleH = Math.round(un(document.querySelector('.ov-title, .ov-head').getBoundingClientRect().height));
  out.budget.footerH = Math.round(un(document.querySelector('footer').getBoundingClientRect().height));
  out.budget.screenH = Math.round(un(sr.height));
  out.budget.contentW = Math.round(un(content.getBoundingClientRect().width));

  // 4) 17 个模块指标是否各出现一次
  const labels = [];
  for (const [, fields] of overviewDemo) for (const [label] of fields) labels.push(label);
  const bodyText = content.innerText;
  out.metrics.missing = labels.filter((l) => !bodyText.includes(l));
  out.metrics.count = labels.length;
  // 重复出现（排除表头/标题里的正常重复）
  out.metrics.dup = labels.filter((l) => (bodyText.split(l).length - 1) > 1);

  // 5) Tab 站
  const focusables = [...document.querySelectorAll(
    'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )].filter((el) => !el.closest('.sr-only') && el.offsetParent !== null);
  out.tabs = focusables.length;
  out.misc.tabList = focusables.map((el) =>
    (el.tagName.toLowerCase()) + ':' + (el.dataset.period ?? el.dataset.scheme ?? el.dataset.county ?? el.className ?? el.id ?? '')
  );

  // 6) 切换组是否与标题重叠
  const sw = document.querySelector('.ov-switch');
  const h1 = document.querySelector('.ov-plate h1, .ov-head h1');
  if (sw && h1) {
    const a = sw.getBoundingClientRect(), b = h1.getBoundingClientRect();
    out.misc.switchOverlap = !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    out.misc.switchBox = [Math.round(un(a.left)), Math.round(un(a.top)), Math.round(un(a.right)), Math.round(un(a.bottom))];
    out.misc.h1Box = [Math.round(un(b.left)), Math.round(un(b.top)), Math.round(un(b.right)), Math.round(un(b.bottom))];
  }

  // 7) 数值文本是否被容器裁掉（scrollWidth > clientWidth）
  out.misc.clipped = [];
  for (const el of content.querySelectorAll('strong, span, td, th, small, h3, em, b')) {
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
      out.misc.clipped.push(el.tagName + ':' + (el.textContent || '').trim().slice(0, 20));
    }
  }

  // 8) 触控行高（窄屏）
  const tr = content.querySelector('.county-table tbody tr, .rank-row');
  if (tr) out.misc.countyRowH = Math.round(un(tr.getBoundingClientRect().height));
  const sb = document.querySelector('.seg button');
  if (sb) out.misc.segBtnH = Math.round(un(sb.getBoundingClientRect().height));

  return out;
})()

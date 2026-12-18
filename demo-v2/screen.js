(function () {
  const live = window.qzLive;
  const $ = (s) => document.querySelector(s);
  const ports = {
    petro: ["惠安石化", "船舶、货运与码头作业"],
    land: ["陆地港非贸业务", "进境快件流向与监管作业"],
    air: ["空港旅检", "旅客、航班与行李查验"],
  };
  let period = 0,
    selected = "晋江市",
    day = 13;
  try {
    const savedPeriod = localStorage.getItem("qz-period");
    if (savedPeriod === "0" || savedPeriod === "1") period = Number(savedPeriod);
  } catch {

  }
  function announce(text) {
    const live = $("#ov-live");
    if (live) live.textContent = text;
  }

  const SCHEME_BASE = document.body.dataset.appRoot || "./";
  const SCHEME_URLS = {
    base: SCHEME_BASE + "index.html",
    one: SCHEME_BASE + "新排版方案/方案一_切角梯形.html",
    two: SCHEME_BASE + "新排版方案/方案二_错列网格.html",
    three: SCHEME_BASE + "新排版方案/方案三_精简交互.html",
  };

  let snapshot;
  let archive = {}, viewing = "", currentMonth = "";
  let countyRows = [];
  let periods = ["", ""];
  function loadSnapshot(month = "") {
    if (live) {
      const release = live.data.overview;
      snapshot = release?.data ?? {};
      currentMonth = release?.currentPeriod ?? release?.period ?? "";
      viewing = release?.period ?? "";
    } else {
      archive = overviewData.history?.() ?? {};
      const current = overviewData.current();
      const { summary: a, counties: b } = current;
      currentMonth = a && b && a.year === b.year && a.month === b.monthEnd && a.totalEnd === b.totalEnd
        && current.sources?.summary === current.sources?.counties
        ? `${a.year}-${String(a.month).padStart(2, '0')}` : "";
      viewing = Object.hasOwn(archive, month) ? month : currentMonth;
      snapshot = archive[viewing] ?? current;
    }
    const data = snapshot.counties;
    const blank = () => Array(12).fill(null);
    countyRows = [
      ...overviewData.OVERVIEW_COUNTIES.map((name) => ({ name, values: data?.rows?.[name] ?? blank() })),
      { name: overviewData.OVERVIEW_CITY, values: data?.city ?? blank(), isCity: true },
    ];
    periods = data
      ? [`${data.totalStart} 至 ${data.totalEnd} 月累计`, `${data.monthEnd} 月当月`]
      : ["", ""];
  }
  loadSnapshot();
  const num = (n, d = 2) =>
    n == null
      ? "—"
      : n.toLocaleString("zh-CN", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });

  const landIconNames = {
    在库数: "stock", 当日过机数: "scanDay", 累计过机数: "scanTotal",
    "15 天未过机": "overdue", 待查验: "pending", 查验异常: "alert",
  };
  const landIcon = (name) => ICONS[landIconNames[name]]
    ? `<span class="land-business-icon" aria-hidden="true"><svg class="glyph-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[landIconNames[name]]}</svg></span>`
    : "";
  const panel = (title, html, aside = "") =>
    `<section class="panel"><div class="section-title"><h2>${title}</h2><small>${aside}</small></div>${html}</section>`;
  const items = (a) =>
    a
      .map(([k, v]) => `<div class="item"><span>${k}</span><b>${v}</b></div>`)
      .join("");
  const bars = (a) =>
    a
      .map(
        ([k, v, u]) =>
          `<div class="split" style="justify-content:space-between"><span>${k}</span><b>${v} ${u}</b></div><div class="rail"><i style="width:${(100 * v) / Math.max(...a.map((x) => x[1]))}%"></i></div>`,
      )
      .join("");
  const table = (head, body) =>
    `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

  const slotOf = (dir, yoy) => dir * 4 + (period === 1 ? 2 : 0) + (yoy ? 1 : 0);
  const countyValue = (row, dir) => row?.values?.[slotOf(dir, false)] ?? null;
  const countyYoy = (row, dir) => row?.values?.[slotOf(dir, true)] ?? null;


  const yoyText = (value) => {
    if (value == null) return "—";
    const sign = value > 0 ? "+" : value < 0 ? "\u2212" : "";
    return `${sign}${num(Math.abs(value), 2)}%`;
  };
  const yoyClass = (value) =>
    value == null ? "is-empty" : value > 0 ? "positive" : value < 0 ? "negative" : "";
  const yoyLabel = (value) =>
    value == null ? "无数据"
      : value > 0 ? `同比上升 ${num(Math.abs(value), 2)}%`
      : value < 0 ? `同比下降 ${num(Math.abs(value), 2)}%`
      : "同比持平";

  const MAP_COUNTIES = new Set(source.county.map(([name]) => name));
  const COUNTY_LABELS = ["进出口", "出口", "进口"];
  const hasData = (row) => !!row && row.values.some((value) => value != null);
  const showMissingNotice = (name) => name !== "金门县";

  function countyInfo(name) {
    const row = countyRows.find((item) => item.name === name);
    const head = `<h3>${name}</h3>`;
    if (!hasData(row)) {
      const notice = showMissingNotice(name) ? '<p class="county-status">本期无数据，该县区不在 13 县区外贸数据表内</p>' : '';
      return head + notice +
        COUNTY_LABELS.map((label) =>
          `<div class="county-value is-empty"><small>${label}</small><strong>—</strong></div>`).join("");
    }
    const status = MAP_COUNTIES.has(name)
      ? ""
      : `<p class="county-status is-nomap">地图无对应区块</p>`;
    return `${head}${status}` + COUNTY_LABELS.map((label, i) => {
      const value = countyValue(row, i);
      const yoy = countyYoy(row, i);
      const trend = yoy == null
        ? ""
        : `<span class="yoy ${yoyClass(yoy)}" aria-label="${yoyLabel(yoy)}">${yoyText(yoy)}</span>`;
      return `<div class="county-value"><small>${label}${trend}</small><strong>${value == null ? "—" : num(value)}</strong></div>`;
    }).join("");
  }

  function selectCounty(name, speak = true) {
    const row = countyRows.find((item) => item.name === name);
    if (!row && !MAP_COUNTIES.has(name)) return;
    const changed = selected !== name;
    selected = name;
    const info = document.querySelector(".county-info");
    if (info) info.innerHTML = countyInfo(name);
    if (changed) motion.reveal(info);
    for (const el of document.querySelectorAll(".home [data-county]")) {
      const active = el.dataset.county === name;
      el.setAttribute("aria-pressed", String(active));
      if (!el.matches("button")) el.classList.toggle("selected", active);
    }
    if (changed) syncCountyTrace();
    if (!speak) return;
    if (!hasData(row)) {
      announce(`已选中 ${name}${showMissingNotice(name) ? '，本期无数据' : ''}。`);
      return;
    }
    const parts = COUNTY_LABELS.map((label, i) => {
      const value = countyValue(row, i);
      const yoy = countyYoy(row, i);
      const trend = yoy == null
        ? ""
        : `，同比${yoy > 0 ? "上升" : yoy < 0 ? "下降" : "持平"} ${num(Math.abs(yoy), 2)}%`;
      return `${label} ${value == null ? "无数据" : `${num(value)} 亿元`}${trend}`;
    });
    announce(`已选中 ${name}，${parts.join("，")}。${MAP_COUNTIES.has(name) ? "" : "该县区在地图上没有对应区块。"}`);
  }
  function parseSvgPolygons(d) {
    return d
      .split("M")
      .slice(1)
      .map((part) =>
        part
          .replace(/Z$/i, "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .map((token) => token.split(",").map(Number)),
      )
      .filter((ring) => ring.length >= 3);
  }
  function polygonArea(ring) {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    }
    return Math.abs(area) * 0.5;
  }
  function pointToSegmentDist(px, py, ax, ay, bx, by) {
    let x = ax;
    let y = ay;
    const dx = bx - ax;
    const dy = by - ay;
    if (dx !== 0 || dy !== 0) {
      const t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = bx;
        y = by;
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    return Math.hypot(px - x, py - y);
  }
  function pointToPolygonDist(x, y, rings) {
    let inside = false;
    let minDistSq = Infinity;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i];
        const [bx, by] = ring[j];
        if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) {
          inside = !inside;
        }
        const d = pointToSegmentDist(x, y, ax, ay, bx, by);
        if (d * d < minDistSq) minDistSq = d * d;
      }
    }
    return (inside ? 1 : -1) * Math.sqrt(minDistSq);
  }
  function polylabel(rings, precision = 0.25) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of rings[0]) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    const width = maxX - minX;
    const height = maxY - minY;
    const cellSize = Math.min(width, height);
    if (!cellSize) return [minX, minY, 0];
    const h = cellSize / 2;
    const queue = [];
    const makeCell = (x, y, half) => {
      const d = pointToPolygonDist(x, y, rings);
      return { x, y, h: half, d, max: d + half * Math.SQRT2 };
    };
    for (let x = minX; x < maxX; x += cellSize) {
      for (let y = minY; y < maxY; y += cellSize) {
        queue.push(makeCell(x + h, y + h, h));
      }
    }
    let area = 0, cx = 0, cy = 0;
    const pts = rings[0];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[j];
      const f = ax * by - bx * ay;
      cx += (ax + bx) * f;
      cy += (ay + by) * f;
      area += f * 3;
    }
    let best = area ? makeCell(cx / area, cy / area, 0) : makeCell(pts[0][0], pts[0][1], 0);
    const bboxCell = makeCell(minX + width / 2, minY + height / 2, 0);
    if (bboxCell.d > best.d) best = bboxCell;
    while (queue.length) {
      queue.sort((a, b) => a.max - b.max);
      const cell = queue.pop();
      if (cell.d > best.d) best = cell;
      if (cell.max - best.d <= precision) continue;
      const h2 = cell.h / 2;
      queue.push(
        makeCell(cell.x - h2, cell.y - h2, h2),
        makeCell(cell.x + h2, cell.y - h2, h2),
        makeCell(cell.x - h2, cell.y + h2, h2),
        makeCell(cell.x + h2, cell.y + h2, h2),
      );
    }
    return [best.x, best.y, best.d];
  }
  const countyLayout = (() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const labels = source.county.map(([name, d]) => {
      const rings = parseSvgPolygons(d);
      for (const ring of rings) {
        for (const [x, y] of ring) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
      const mainRing = rings.reduce((a, b) => (polygonArea(b) > polygonArea(a) ? b : a));
      const [x, y, r] = polylabel([mainRing]);
      return { name, x, y, r, outline: `M${mainRing.join(' ')}Z` };
    });
    const pad = 3;
    return {
      viewBox: `${(minX - pad).toFixed(1)} ${(minY - pad).toFixed(1)} ${(maxX - minX + pad * 2).toFixed(1)} ${(maxY - minY + pad * 2).toFixed(1)}`,
      labels,
    };
  })();

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"]/g, (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);


  const mapLabelSize = (r) =>
    Math.min(matchMedia("(max-width: 600px)").matches ? 18 : 15, Math.max(9, r * 0.9));


  function heatFill(strength) {
    const from = theme.rgb("county-scale-from").split(" ").map(Number);
    const to = theme.rgb("county-scale-to").split(" ").map(Number);
    return `rgb(${from.map((value, i) => Math.round(value + (to[i] - value) * strength)).join(", ")})`;
  }

  const cityRow = () => countyRows.find((row) => row.isCity);
  const sortedCounties = () => {
    const amount = (row) => countyValue(row, 0);
    return countyRows
      .filter((row) => !row.isCity)
      .sort((a, b) => (amount(b) ?? -Infinity) - (amount(a) ?? -Infinity));
  };
  const topAmount = () => {
    const values = countyRows.filter((row) => !row.isCity).map((row) => countyValue(row, 0)).filter(Number.isFinite);
    return values.length ? Math.max(...values) : null;
  };

  function mapPaths() {
    const top = topAmount();
    return source.county
      .map(([name, d]) => {
        const row = countyRows.find((item) => item.name === name);
        const value = countyValue(row, 0);
        const empty = !hasData(row);
        const strength = value != null && top ? Math.sqrt(value / top) : 0;
        const label = empty
          ? (showMissingNotice(name) ? `${name}，本期无数据` : name)
          : `${name}，进出口 ${num(value)} 亿元，同比 ${yoyText(countyYoy(row, 0))}`;
        const title = empty ? (showMissingNotice(name) ? `${name} · 无数据` : name) : `${name} · ${num(value)} 亿元`;
        return `<path class="region${selected === name ? " selected" : ""}" data-county="${name}"${empty ? " data-empty" : ""} role="button" tabindex="0" aria-pressed="${selected === name}" aria-label="${label}" style="--region-fill:${heatFill(strength)}" d="${d}"><title>${title}</title></path>`;
      })
      .join("");
  }

  // 只沿选区主体描边，避免离岛各自重复一段高光。
  function syncCountyTrace() {
    const trace = $('.home .county-trace');
    const row = countyRows.find(item => item.name === selected);
    const outline = countyValue(row, 0) == null ? '' : countyLayout.labels.find(item => item.name === selected)?.outline;
    if (!outline) {
      trace.removeAttribute('d');
    } else if (trace.getAttribute('d') !== outline) {
      trace.setAttribute('d', outline);
      for (const animation of trace.getAnimations()) animation.currentTime = 0;
    }
  }


  function applyMapFills() {
    const top = topAmount();
    for (const path of document.querySelectorAll(".home .region[data-county]")) {
      const name = path.dataset.county;
      const row = countyRows.find((item) => item.name === name);
      if (!hasData(row)) continue;
      const value = countyValue(row, 0);
      path.style.setProperty("--region-fill", heatFill(value != null && top ? Math.sqrt(value / top) : 0));
      path.setAttribute("aria-label", `${name}，进出口 ${num(value)} 亿元，同比 ${yoyText(countyYoy(row, 0))}`);
      const title = path.querySelector("title");
      if (title) title.textContent = `${name} · ${num(value)} 亿元`;
    }
  }

  function monthPicker() {
    const months = live ? live.data.overview?.periods ?? [] : Object.keys(archive);
    const label = key => key ? `${key.slice(0, 4)}年${key.slice(5)}月` : '分表数据';
    const option = key => `<option value="${escapeHtml(key)}"${key === viewing ? ' selected' : ''}>${escapeHtml(label(key))}</option>`;
    const groups = new Map();
    for (const key of months.filter(k => k !== currentMonth).sort().reverse()) {
      const year = key.slice(0, 4);
      if (!groups.has(year)) groups.set(year, []);
      groups.get(year).push(key);
    }
    const history = [...groups].map(([year, keys]) =>
      `<optgroup label="${escapeHtml(year)}年">${keys.map(option).join('')}</optgroup>`).join('');
    return `<select class="ov-month" aria-label="统计年月" title="${history ? '选择统计年月' : '暂无其他月份'}"${history ? '' : ' disabled'}>
      <optgroup label="当前">${option(currentMonth)}</optgroup>${history}</select>`;
  }

  function periodSeg() {
    return `<div class="seg" role="group" aria-label="统计周期" aria-describedby="ov-period-desc">
          <button type="button" data-period="0" aria-pressed="${period === 0}">${escapeHtml(periods[0])}</button>
          <button type="button" data-period="1" aria-pressed="${period === 1}">${escapeHtml(periods[1])}</button>
        </div>`;
  }
  const PERIOD_DESC = `<p id="ov-period-desc" class="sr-only">切换统计周期，所有模块的数值、图表和地图一起换成该周期的数据。</p>`;


  const OV_ROWS = overviewData.OVERVIEW_ROWS;
  const ovMeta = (r) => OV_ROWS.find((row) => row.r === r) ?? { n: "", u: "", dec: 2 };
  const ovRow = (r) => snapshot.summary?.rows?.[String(r)] ?? null;

  const ovQty = (r) => { const v = ovRow(r); return v ? v[period === 1 ? 0 : 2] : null; };
  const ovYoy = (r) => { const v = ovRow(r); return v ? v[period === 1 ? 1 : 3] : null; };
  const ovBlank = (r) => { const v = ovRow(r); return !v || v.every((item) => item == null); };

  const ovLabel = (r) => {
    const meta = ovMeta(r);
    return meta.g && /^(合计|进口|出口|进口值|出口值)$/.test(meta.n) ? meta.g : meta.n;
  };


  const overviewModules = [
    {
      id: "trade", title: "进出口业务",
      kpis: [6, 10, 13],
      charts: [
        { type: "donut", title: "货值结构", items: [[11, "进口"], [12, "出口"]] },
        { type: "bar", title: "货运量对比", items: [[14, "进口"], [15, "出口"], [16, "其中：对金门供水"]] },
      ],
      minors: [9, 17, 18],
    },
    {
      id: "vehicle", title: "进出境旅客及运输工具",
      kpis: [19, 22],
      charts: [
        { type: "donut", title: "运输工具", items: [[20, "船舶"], [21, "飞机"]] },
        { type: "donut", title: "旅客与船员", items: [[23, "旅客"], [24, "船员"]] },
      ],
      minors: [],
    },
    { id: "unit", title: "报关单位备案", hero: true, kpis: [25], charts: [], minors: [] },
    {
      id: "new", title: "新兴业态",
      kpis: [26, 27, 31],

      charts: [
        { type: "donut", title: "市场采购货值", items: [[36, "石狮试点"], [37, "晋江试点"]] },
        { type: "bar", title: "市场采购报关单", items: [[39, "石狮试点"], [40, "晋江试点"]] },
      ],
      minors: [28, 34],
    },
    {
      id: "bond", title: "加贸保税",
      kpis: [41, 42, 45],
      charts: [{ type: "donut", title: "加工贸易货值", items: [[43, "进口"], [44, "出口"]] }],
      minors: [46],
      empty: [47, 50],
    },
    {
      id: "tax", title: "税收入库及减免税",
      kpis: [53],
      charts: [{ type: "bar", title: "减免税", items: [[54, "审批减免税"], [55, "实际减免税"]] }],
      minors: [],
    },
  ];

  const overviewContext = {
    ovMeta, ovRow, ovQty, ovYoy, ovBlank, ovLabel, num, yoyText, yoyClass, escapeHtml,
    period: () => period, periods: () => periods, year: () => snapshot.summary?.year,
  };
  const brief = document.body.dataset.layout === "three" ? createBriefOverview(overviewContext) : null;
  const tour = document.body.dataset.layout === "base" ? createTourOverview(overviewContext) : null;
  const OV_MODULES = (brief || tour)?.selectModules(overviewModules) ?? overviewModules;
  if (tour) selected = sortedCounties()[0].name;

  const kpiCard = (r, hero = false, label = ovLabel(r)) => {
    const meta = ovMeta(r);
    const qty = ovQty(r);
    const yoy = ovYoy(r);
    const blank = ovBlank(r);
    return `<div class="ov-kpi${hero ? " is-hero" : ""}${blank ? " is-blank" : ""}" data-ov-row="${r}">
      <p class="ov-kpi-name">${escapeHtml(label)}</p>
      <p class="ov-kpi-value"><b${qty == null ? "" : " data-count"}>${qty == null ? "—" : num(qty, meta.dec)}</b><small>${escapeHtml(meta.u)}</small></p>
      <p class="ov-kpi-yoy yoy ${yoyClass(yoy)}" aria-label="${yoyLabel(yoy)}">同比 ${yoyText(yoy)}</p>
    </div>`;
  };

  const minorCard = (r) => {
    const meta = ovMeta(r);
    const qty = ovQty(r);
    const yoy = ovYoy(r);
    return `<div class="ov-minor${ovBlank(r) ? " is-blank" : ""}" data-ov-row="${r}">
      <p class="ov-minor-name">${escapeHtml(ovLabel(r))}</p>
      <p class="ov-minor-value"><b>${qty == null ? "—" : num(qty, meta.dec)}</b><small>${escapeHtml(meta.u)}</small></p>
      <p class="ov-minor-yoy yoy ${yoyClass(yoy)}" aria-label="${yoyLabel(yoy)}">${yoyText(yoy)}</p>
    </div>`;
  };


  function legendOf(chart) {
    if (chart.type !== "donut") return "";
    return `<ul class="ov-legend">${chart.items.map(([, name]) =>
      `<li tabindex="0">${escapeHtml(name)}<b></b></li>`).join("")}</ul>`;
  }

  const chartUnit = ({ items }) => [...new Set(items.map(([r]) => ovMeta(r).u))].join(" / ");


  function donutValues(host, chart) {
    const data = chart.items.map(([r, name]) => ({
      name, value: ovQty(r) ?? 0, unit: ovMeta(r).u,
    }));
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const decimals = ovMeta(chart.items[0][0]).dec;
    const shares = host.closest(".ov-chart").querySelectorAll(".ov-legend b");
    shares.forEach((node, i) => {
      const qty = ovQty(chart.items[i][0]);
      node.textContent = total && qty != null ? `${num(100 * qty / total, 1)}%` : "—";
    });
    if (chart.shareLabel) {
      return { data, total: shares[0].textContent, unit: chart.shareLabel };
    }
    return { data, total: num(total, decimals), unit: chartUnit(chart) };
  }

  const chartBlock = (module, chart, index) => {
    const unit = chartUnit(chart);

    return `<div class="ov-chart${chart.type === "donut" ? " is-donut" : ""}" data-chart="${module.id}-${index}">
      <p class="ov-chart-title">${escapeHtml(chart.title)}<small>${escapeHtml(unit)}</small></p>
      <div class="ov-chart-body">
        <div class="ov-canvas" id="ov-canvas-${module.id}-${index}"></div>
        ${legendOf(chart)}
      </div>
    </div>`;
  };

  function ovPanel(module) {
    if (tour) return tour.panel(module, kpiCard, chartBlock);
    const head = `<div class="section-title"><h2>${escapeHtml(module.title)}</h2>${brief?.expand(module) ?? ""}</div>`;
    const solo = module.kpis.length === 1 && !module.hero ? " is-solo" : "";
    const kpis = `<div class="ov-kpis${module.hero ? " is-single" : ""}${solo}">${module.kpis.map((r) => kpiCard(r, module.hero)).join("")}</div>`;
    const charts = module.charts.length
      ? `<div class="ov-charts">${module.charts.map((chart, index) => chartBlock(module, chart, index)).join("")}</div>`
      : "";
    const minors = module.minors.length
      ? `<div class="ov-minors">${module.minors.map(minorCard).join("")}</div>`
      : "";

    const blankRows = (module.empty ?? []).filter((r) => ovBlank(r));
    const empty = blankRows.length
      ? `<p class="ov-empty">${blankRows.map((r) => escapeHtml(ovLabel(r))).join("、")}：本期暂无数据</p>`
      : "";
    const status = brief && module.id === "bond" ? '<p class="brief-bond"></p>' : empty;
    return `<section class="panel ov-panel" data-module="${module.id}">${head}${kpis}${charts}${minors}${status}${motion.frame}</section>`;
  }


  const rankCaption = () =>
    `泉州市 13 县区进出口总值排行，当前显示 ${periods[period]}。点击县区可在地图上定位。`;

  function rankRows() {
    const top = topAmount();
    const city = cityRow();
    const line = (row, extra = "") => {
      const value = countyValue(row, 0);
      const yoy = countyYoy(row, 0);
      const width = top && value != null ? Math.min(100, Math.max(2, (value / top) * 100)) : 0;
      return `<li${extra}>
        <button type="button" class="ov-rank-row" data-county="${row.name}" aria-pressed="${selected === row.name}">
          <span class="ov-rank-name">${row.name}</span>
          <span class="ov-rank-rail" aria-hidden="true"><i style="width:${width.toFixed(1)}%"></i></span>
          <span class="ov-rank-value">${value == null ? "—" : num(value)}</span>
          <span class="ov-rank-yoy yoy ${yoyClass(yoy)}" aria-label="${yoyLabel(yoy)}">${yoyText(yoy)}</span>
        </button>
      </li>`;
    };
    return `${sortedCounties().map((row) => line(row)).join("")}${city ? line(city, ' class="is-city"') : ""}`;
  }

  function rankList() {
    return `<div class="ov-rank-wrap">
      <p class="ov-rank-title">县区排行<small>进出口总值 · 亿元</small></p>
      <p class="sr-only">${rankCaption()}</p>
      <ol class="ov-rank">${rankRows()}</ol>
    </div>`;
  }




  let ovCharts = [];
  const disposeOverviewCharts = () => {
    for (const dispose of ovCharts) dispose?.();
    ovCharts = [];
  };

  function mountOvBar(host, { items, unit }) {
    const chart = echarts.init(host, null, { renderer: "svg" });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const palette = theme.palette();

    const short = (host.clientHeight || 0) < 120;
    const narrow = (host.clientWidth || 0) < 200;
    const fs = short || narrow ? 12 : 14;
    const longCategory = items.some(([, name]) => name.length > 6);
    chart.setOption({
      animation: !reduced, animationDuration: 420, animationDurationUpdate: 200,
      grid: { top: short ? 18 : 22, left: 4, right: longCategory ? 18 : 4, bottom: 2, containLabel: true },
      tooltip: {
        ...chartTools.tooltip(host), trigger: "axis",
        formatter: (params) => `${params[0].name}<br>${num(params[0].value, 2)} ${unit}`,
      },
      xAxis: {
        type: "category", data: items.map(([, name]) => name),
        axisLine: { lineStyle: { color: theme.color("chart-axis-line") } },
        axisTick: { show: false },

        axisLabel: {
          color: theme.color("chart-axis"), fontSize: longCategory ? 12 : fs, interval: 0,
          formatter: name => host.clientWidth < 250 ? name.replace("其中：", "其中：\n") : name,
        },
      },

      yAxis: { type: "value", show: false },
      series: [{
        type: "bar", barMaxWidth: 30,
        itemStyle: { borderRadius: [4, 4, 0, 0], color: (p) => palette[p.dataIndex % palette.length] },
        label: { show: true, position: "top", color: theme.color("chart-title"), fontSize: fs, formatter: (p) => num(p.value, tour ? ovMeta(items[p.dataIndex][0]).dec : 0) },
        data: items.map(([r]) => ovQty(r) ?? 0),
      }],
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(host);
    return () => { observer.disconnect(); chart.dispose(); };
  }


  const OV_FIT = [1, 0.87, 0.73, 0.6];
  function fitOvValues(root = document) {
    for (const line of root.querySelectorAll(".ov-kpi-value, .ov-minor-value")) {
      const card = line.closest(".ov-kpi, .ov-minor");
      if (!card) continue;
      for (const fit of OV_FIT) {
        card.style.setProperty("--ov-fit", String(fit));
        if (line.scrollWidth <= line.clientWidth + 1) break;
      }
    }
  }


  function donutTitleSize(host) {
    const raw = getComputedStyle(host).getPropertyValue("--ov-donut-title").trim();
    const size = parseFloat(raw);
    return Number.isFinite(size) && size > 0 ? size : 20;
  }

  function mountOverviewCharts() {
    for (const module of OV_MODULES) {
      module.charts.forEach((chart, index) => {
        const host = document.getElementById(`ov-canvas-${module.id}-${index}`);
        if (!host) return;
        const unit = chartUnit(chart);
        if (chart.type === "comparison") {
          ovCharts.push(brief.mountComparison(host, chart));
          return;
        }
        if (chart.type === "bar") {
          ovCharts.push(mountOvBar(host, { items: chart.items, unit }));
          return;
        }
        const { data, total, unit: centerUnit } = donutValues(host, chart);
        const legend = host.closest(".ov-chart").querySelectorAll(".ov-legend li");
        ovCharts.push(chartTools.mountDonut(host, {
          data,
          colors: data.map((_, i) => theme.palette()[i % 6]),
          legend: Array.from(legend),
          total,
          unit: centerUnit,
          formatValue: (value) => num(value, ovMeta(chart.items[0][0]).dec),
          radius: ["68%", "88%"],
          titleSize: donutTitleSize(host),
        }));

      });
    }
  }

  const narrowQuery = matchMedia("(max-width: 600px)");


  function citySummary() {
    return COUNTY_LABELS.map((label, i) => `<span>${i === 0 ? "泉州市" : ""}${label}
      <b>${num(countyValue(cityRow(), i))}</b> 亿元</span>`).join("");
  }

  function mapPanel() {
    const labels = countyLayout.labels
      .map(({ name, x, y, r }) =>
        `<text class="map-label" x="${x.toFixed(1)}" y="${y.toFixed(1)}" style="font-size:${mapLabelSize(r).toFixed(1)}px">${name}</text>`)
      .join("");
    return `<section class="panel mapbox ov-map-panel">
      ${motion.frame}
      <div class="section-title"><h2>各县区外贸数据</h2><div class="city-summary">${citySummary()}</div></div>
      ${PERIOD_DESC}
      <div class="map-body">
        <div class="map-figure">
          <svg class="map" viewBox="${countyLayout.viewBox}" role="img" aria-label="泉州市县区外贸分布">
            ${mapPaths()}<path class="county-trace" pathLength="100" aria-hidden="true"/>${labels}
          </svg>
          <div class="legend">低<span class="scale"></span>高</div>
        </div>
        <div class="map-side">
          <div class="county-info">${countyInfo(selected)}</div>
          ${rankList()}
        </div>
      </div>
    </section>`;
  }


  // Lucide ship / truck / plane-takeoff / chevrons-right，授权见 assets/icons/LUCIDE-LICENSE.txt。
  const topicIcons = {
    petro: '<path d="M12 10.189V14"/><path d="M12 2v3"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76"/><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
    land: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    air: '<path d="M2 22h20"/><path d="M6.36 17.4 4 17l-2-4 1.1-.55a2 2 0 0 1 1.8 0l.17.1a2 2 0 0 0 1.8 0L8 12 5 6l.9-.45a2 2 0 0 1 2.09.2l4.02 3a2 2 0 0 0 2.1.2l4.19-2.06a2.41 2.41 0 0 1 1.73-.17L21 7a1.4 1.4 0 0 1 .87 1.99l-.38.76c-.23.46-.6.84-1.07 1.08L7.58 17.2a2 2 0 0 1-1.22.18Z"/>',
  };
  function topicLinks() {
    return Object.entries(ports)
      .map(([id, [title]]) =>
        `<a class="port" href="#${id}">
          <img src="${SCHEME_BASE}assets/${id}-preview.webp" alt="" />
          <strong><svg class="port-icon" aria-hidden="true" viewBox="0 0 24 24">${topicIcons[id]}</svg>${title}</strong>
          <svg class="port-arrow" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/></svg>
        </a>`
      )
      .join("");
  }
  function overview() {
    disposeOverviewCharts();
    const topics = topicLinks();
    const [trade, vehicle, unit, fresh, bond, tax] = OV_MODULES;
    $("#content").innerHTML =
      `<div class="home">
      <div class="overview-period">${monthPicker()}${periodSeg()}${tour?.control ?? ""}</div>
      ${tour?.totals(kpiCard) ?? ""}
      <div class="workspace">
        ${ovPanel(trade)}${mapPanel()}${ovPanel(fresh)}
        ${[vehicle, unit, bond, tax].map(ovPanel).join("")}
      </div>
      <nav class="ports" aria-label="业务专题">${topics}</nav></div>`;
    syncCountyTrace();
    tour?.mount(OV_MODULES);
    mountOverviewCharts();
    brief?.mount(OV_MODULES);
    fitOvValues();
  }


  function updateOverviewCharts() {
    for (const module of OV_MODULES) {
      module.charts.forEach((chart, index) => {
        const host = document.getElementById(`ov-canvas-${module.id}-${index}`);
        const instance = host && echarts.getInstanceByDom(host);
        if (!instance) return;
        if (chart.type === "comparison") {
          brief.updateComparison(instance, chart);
          return;
        }
        if (chart.type === "bar") {
          instance.setOption({ series: [{ type: "bar", data: chart.items.map(([r]) => ovQty(r) ?? 0) }] });
          return;
        }

        const { data, total, unit } = donutValues(host, chart);
        instance.setOption({ title: { text: total, subtext: unit }, series: [{ type: "pie", data }] });

        chartTools.refitDonut(host);
      });
    }
  }

  function patchPeriod() {
    if (!$(".home")) {
      overview();
      return;
    }

    for (const card of document.querySelectorAll(".home [data-ov-row]")) {
      const r = Number(card.dataset.ovRow);
      const qty = ovQty(r);
      const yoy = ovYoy(r);
      const value = card.querySelector("b");
      if (value) value.textContent = qty == null ? "—" : num(qty, ovMeta(r).dec);
      const trend = card.querySelector(".yoy");
      if (!trend) continue;
      trend.classList.remove("positive", "negative", "is-empty");
      const tone = yoyClass(yoy);
      if (tone) trend.classList.add(tone);
      trend.setAttribute("aria-label", yoyLabel(yoy));
      trend.textContent = `${card.classList.contains("ov-kpi") ? "同比 " : ""}${yoyText(yoy)}`;
    }
    updateOverviewCharts();
    brief?.refresh();
    tour?.refresh();


    for (const button of document.querySelectorAll(".home .seg button[data-period]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.period) === period));
    }
    $(".city-summary").innerHTML = citySummary();
    const info = document.querySelector(".county-info");
    if (info) info.innerHTML = countyInfo(selected);
    applyMapFills();
    syncCountyTrace();

    const wrap = document.querySelector(".ov-rank-wrap");
    const list = wrap?.querySelector(".ov-rank");
    if (list) {

      const keep = document.activeElement?.closest?.(".ov-rank [data-county]")?.dataset?.county;
      const top = list.scrollTop;
      list.innerHTML = rankRows();
      list.scrollTop = top;
      const caption = wrap.querySelector(".sr-only");
      if (caption) caption.textContent = rankCaption();
      if (keep) list.querySelector(`[data-county="${CSS.escape(keep)}"]`)?.focus();
    }
    fitOvValues();
  }

  function setPeriod(next) {
    if (period === next) return;
    period = next;
    try {
      if (!viewport.isPreview) localStorage.setItem("qz-period", String(next));
    } catch {

    }
    patchPeriod();
    announce(`已切换到${periods[next]}，所有模块显示${periods[next]}数据。`);
  }

  function ring(title, data) {
    let total = data.reduce((n, r) => n + r[1], 0),
      end = 0;

    const colors = [theme.color("acc"), theme.color("blue"), theme.color("gold")];
    const stops = data.map((r, i) => {
      let start = end;
      end += (r[1] / total) * 100;
      return colors[i] + " " + start + "% " + end + "%";
    });
    return panel(
      title,
      `<div class="ring-layout"><div class="ring" style="background:conic-gradient(${stops})"></div><div>` +
        items(
          data.map(([k, v], i) => [
            `<span style="color:${colors[i]}">●</span>　${k}`,
            num(v, 0) + " / " + num((v / total) * 100, 1) + "%",
          ]),
        ) +
        "</div></div>",
    );
  }
  const petroSchedule = {
    3: "09:00　一号码头 · 装船",
    8: "10:30　二号码头 · 靠泊",
    13: "08:30　二号码头 · 卸货",
    21: "14:00　四号码头 · 装卸",
    26: "15:00　三号码头 · 靠泊",
  };
  const petroDayText = () =>
    `10 月 ${day} 日　${petroSchedule[day] || "无作业安排"}`;
  let disposePetro;
  let panelOpacity = 58;
  function petroSections() {
    if (live) {
      const {voyages,cargo,unlinked,sites,totals} = live.data.petro;
      const figures = rows => `<div class="live-figures">${rows.map(([name,value,digits]) =>
        `<div>${name}<strong data-count>${num(value,digits ?? 0)}</strong></div>`).join('')}</div>`;
      return [panel('有效申报', figures([['船舶申报（条）',voyages],['货物申报（条）',cargo],
        ['已关联货单（条）',cargo-unlinked],['待关联货单（条）',unlinked]]), '当前在库'),
        panel('货物申报合计', figures([['申报货重',totals.HWSB_HZH,2],['实际装卸量',totals.HWSB_SJZXL,2],
          ['申报货值',totals.HWSB_HZ,2]]), '原始单位 · 待核定') +
        panel('场所与泊位', figures([['场所与泊位组合（组）',sites]]))];
    }
    const weekdays = [..."一二三四五六日"]
      .map((name) => `<small>${name}</small>`)
      .join("");
    const days = Array.from({ length: 31 }, (_, index) => {
      const date = index + 1;
      return `<button data-day="${date}" aria-pressed="${day === date}" class="${petroSchedule[date] ? "scheduled" : ""}">${date}</button>`;
    }).join("");
    const cal = `<div class="calendar">${weekdays}${"<i></i>".repeat(3)}${days}</div><p class="item" data-petro-day aria-live="polite">${petroDayText()}</p>`;
    const cargo = `<div class="petro-kpis">
      <div class="petro-primary"><span>辖区进出口船次</span><strong data-count>1,286 <small>艘次</small></strong></div>
      <div><span>货运总量</span><strong data-count>3,482.6 <small>万吨</small></strong></div>
      <div><span>货值总量</span><strong data-count>218.4 <small>亿元</small></strong></div>
    </div>`;
    return [
      panel("辖区业务总量", cargo, "2026 年 10 月") +
        panel(
          "各码头船次",
          bars([
            ["一号码头", 486, "艘次"],
            ["二号码头", 358, "艘次"],
            ["三号码头", 274, "艘次"],
            ["四号码头", 168, "艘次"],
          ]),
        ) +
        ring("船舶靠港状态", [
          ["在港", 46],
          ["靠泊", 31],
          ["离港", 23],
        ]),
      ring("进出口船次占比", [
        ["进口", 865],
        ["出口", 421],
      ]) + panel("码头作业日历", cal, "2026 年 10 月"),
    ];
  }
  function renderPetro() {
    const [left, right] = petroSections();
    const berths = [..."一二三四"]
      .map(
        (name, index) =>
          `<span class="petro-berth" data-berth="${index}">${name}号码头</span>`,
      )
      .join("");
    $("#content").innerHTML =
      `<div class="detail petro" style="--panel-opacity:${panelOpacity / 100}">
      <div class="petro-stage" role="img" aria-label="石化港区三维示意，包含烟囱、罐区和四座码头">${berths}</div>
      <div class="petro-hud">
        <aside class="petro-rail petro-left" aria-label="船舶与货运统计">${left}</aside>
        <aside class="petro-rail petro-right" aria-label="进出口占比与码头作业">${right}</aside>
      </div>
      <div class="petro-controls">
        <span class="petro-site">港区总览</span>
        <label>面板不透明度 <input type="range" min="39" max="93" value="${panelOpacity}" aria-label="面板不透明度"><output>${panelOpacity}%</output></label>
      </div>
    </div>`;
    const input = $(".petro-controls input");
    input.addEventListener("input", () => {
      panelOpacity = Number(input.value);
      $(".detail.petro").style.setProperty(
        "--panel-opacity",
        panelOpacity / 100,
      );
      $(".petro-controls output").value = `${panelOpacity}%`;
    });
    disposePetro = mountPetroScene($(".petro-stage"));
  }
  const landSeries = [
    { color: "#67D5FF", symbol: "circle", stroke: "solid" },
    { color: "#FFBF58", symbol: "rect", stroke: "dashed" },
    { color: "#F3A5D5", symbol: "diamond", stroke: "dotted" },
  ];
  let landMap;
  let disposeLandTrend;
  let disposeLandShare;

  function renderLandMap() {
    const regions = source.china.map(([name, d]) => `<path data-province="${name}" d="${d}"/>`).join("");
    const routes = landDestinations.map(([name, lon, lat]) => {
      const x = (lon - 73) * 10;
      const y = (54 - lat) * 11;
      const bend = Math.min(35, Math.hypot(456.8 - x, 320.4 - y) * 0.15);
      const d = `M456.8 320.4 Q${(456.8 + x) / 2 - bend} ${(320.4 + y) / 2} ${x} ${y}`;
      return `<g class="fallback-lane" data-lane="${name}"><path class="fallback-route" d="${d}"/>
        <path class="land-route-trace" pathLength="100" d="${d}"/></g>`;
    }).join("");
    const options = landDestinations.map(([name]) => `<option>${name}</option>`).join("");
    return `<section class="flow-scene" aria-label="进境快件流向">
      ${motion.frame}
      <div class="section-title"><h2>进境快件流向</h2><small>近 365 天 · 每月一次</small></div>
      <div class="land-stage">
        <svg class="land-fallback" viewBox="0 0 626 410" aria-hidden="true">
          ${regions}<g class="fallback-overlay">${routes}<text x="464" y="334">泉州</text></g>
        </svg>
        <span class="map-label-3d" data-map-label="泉州" aria-hidden="true">泉州</span>
        <div class="land-tooltip" aria-hidden="true" hidden><strong></strong><span>进境快件运单 <b></b> 票</span></div>
      </div>
      <div class="flow-selection">
        <label>目的地 <select data-land-province>${options}</select></label>
        <div class="flow-count"><span id="land-count-label">进境快件运单数</span><output data-land-count aria-labelledby="land-count-label" aria-live="polite"></output></div>
      </div>
    </section>`;
  }

  function bindLandMap(section) {
    const provinceCounts = new Map(landDestinations.map(([name, , , count]) => {
      const key = name.replace(/(壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区|省|市)$/, '');
      return [name, live ? live.data.land.flow[key] : count];
    }));
    const initialProvince = [...provinceCounts].sort((a,b) => (b[1] ?? -1) - (a[1] ?? -1))[0][0];
    const stage = section.querySelector(".land-stage");
    const picker = section.querySelector("[data-land-province]");
    const count = section.querySelector("[data-land-count]");
    const tooltip = stage.querySelector(".land-tooltip");
    const tooltipName = tooltip.querySelector("strong");
    const tooltipCount = tooltip.querySelector("b");
    const outlines = new Map(Array.from(stage.querySelectorAll("[data-province]"),
      (element) => [element.dataset.province, element]));
    const lanes = new Map(Array.from(stage.querySelectorAll("[data-lane]"),
      (element) => [element.dataset.lane, element]));
    const map = mountLandMap(stage, source.china, landDestinations, initialProvince);
    let selected;
    let hovered;

    function select(name) {
      if (name === selected) return;
      const initial = selected == null;
      outlines.get(selected)?.classList.remove("is-selected");
      lanes.get(selected)?.classList.remove("is-selected");
      selected = name;
      picker.value = name;
      count.textContent = num(provinceCounts.get(name), 0);
      if (!initial) motion.reveal(count);
      outlines.get(name)?.classList.add("is-selected");
      lanes.get(name)?.classList.add("is-selected");
      map?.select(name);
    }

    function provinceAt(event, rect) {
      if (!map) return event.target.closest("[data-province]")?.dataset.province;
      return map.provinceAt(
        (event.clientX - rect.left) / rect.width,
        (event.clientY - rect.top) / rect.height,
      );
    }

    function hover(name) {
      if (name === hovered) return;
      outlines.get(hovered)?.classList.remove("is-hovered");
      hovered = name;
      map?.hover(name);
      tooltip.hidden = !name;
      if (!name) return;
      outlines.get(name)?.classList.add("is-hovered");
      tooltipName.textContent = name;
      tooltipCount.textContent = num(provinceCounts.get(name), 0);
    }

    stage.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const rect = stage.getBoundingClientRect();
      const name = provinceAt(event, rect);
      hover(name);
      if (!name) return;
      const x = (event.clientX - rect.left) * stage.clientWidth / rect.width;
      const y = (event.clientY - rect.top) * stage.clientHeight / rect.height;
      const maxLeft = stage.clientWidth - tooltip.offsetWidth - 8;
      const maxTop = stage.clientHeight - tooltip.offsetHeight - 8;
      tooltip.style.left = `${Math.max(8, Math.min(x + 16, maxLeft))}px`;
      tooltip.style.top = `${Math.max(8, Math.min(y + 16, maxTop))}px`;
    });
    stage.addEventListener("pointerleave", () => hover());
    stage.addEventListener("click", (event) => {
      const name = provinceAt(event, stage.getBoundingClientRect());
      if (name) select(name);
    });
    picker.addEventListener("change", () => select(picker.value));
    select(initialProvince);
    return map;
  }
  function landTypes() {
    if (live) return live.data.land.businesses;
    const { months, businesses } = landDemo;
    const year = months.at(-1).slice(0, 4);
    return businesses.map((business) => ({
      ...business,
      annual: business.monthly.reduce((sum, amount, i) =>
        months[i].startsWith(year) ? sum + amount : sum, 0),
    }));
  }

  function land(types) {
    const landPanel = (title, body, aside) => panel(title, body + motion.frame, aside);
    const { monitoring, vehicles, dates } = live ? live.data.land : landDemo;
    const dayTimes = "12:00、18:00";
    const shares = types.map(t => live ? t.ratio : t.annual);
    const total = shares.every(v => v != null) ? shares.reduce((a,b) => a+b,0) : null;
    const share = landPanel("业务占比", `<div class="land-share">
      <div class="land-donut" role="img" aria-label="业务占比环形图，合计 ${num(total)} 万票"></div>
      <ul class="land-breakdown">${types.map(({ name, tone },i) => `<li tabindex="0">
        <span class="land-series" style="--series:var(--${tone})">${name}</span>
        <strong>${num(shares[i])}</strong><span>${total ? `${num(shares[i] / total * 100, 1)}%` : "—"}</span>
      </li>`).join("")}</ul>
    </div>`, live ? dates.bizRatioPush || '暂无数据' : "当前自然年 · 每月一次");
    const stats = landPanel("各监控项统计", `<dl class="land-stats">${monitoring.map(([name, count]) => `
      <div class="land-stat"><dt>${landIcon(name)}${name}</dt><dd data-count>${num(count, 0)}<small>件</small></dd></div>`).join("")}
    </dl>`, live ? dates.monitorStatsPush || '暂无数据' : `每日 ${dayTimes}`);
    const kpis = `<section class="land-kpis" aria-label="分类业务统计">${types.map(({ name, tone, today, annual }) => `
      <article class="panel land-kpi" style="--series:var(--${tone})">
        <h2 class="land-series">${name}</h2>
        <dl><div><dt>当日累计</dt><dd data-count>${num(today, 0)}<small>票</small></dd></div>
          <div><dt>本年累计</dt><dd data-count>${num(annual)}<small>万票</small></dd></div></dl>
      </article>`).join("")}</section>`;
    const trend = landPanel("各业务趋势", `<ul class="land-trend-legend">${types.map(({ name }, index) => {
      const { color, symbol, stroke } = landSeries[index];
      return `<li style="--series:${color};--line-style:${stroke}"><i class="${symbol}" aria-hidden="true"></i>${name}</li>`;
    }).join("")}</ul>
      <div class="land-trend" role="img" aria-label="出口邮件、进口快件、出口跨境月度票数走势"></div>`, live ? dates.bizTrendPush || '暂无数据' : "近 12 个完整月");
    const vehicleTable = landPanel("当日转关车辆监控", `<div class="land-vehicles" tabindex="0" aria-label="当日转关车辆列表">${table(
      ["车牌号", "始发地", "票数", live ? '是否进出' : '状态'],
      vehicles.map(([plate, origin, count, normal]) => [escapeHtml(plate), escapeHtml(origin), num(count, 0),
        live ? escapeHtml(normal) : normal ? '<span class="land-status is-normal">正常</span>' : '<span class="land-status is-alert">异常</span>']),
    )}</div>`, live ? dates.transferVehiclePush || '暂无数据' : `每日 ${dayTimes}`);
    return `<div class="detail land">
      <div class="heading"><strong>${ports.land[1]}</strong><div class="land-meta">
        <span class="muted">${live ? `流向统计期：${dates.goodsFlowPush || '暂无数据'}` : '模拟演示'}</span>
        <details class="land-rules">
          <summary><span aria-hidden="true">!</span>刷新规则</summary>
          <div class="land-rules-note">
            <dl>
              <div><dt>每日 ${dayTimes}</dt><dd>分类业务当日累计、各监控项统计、当日转关车辆。</dd></div>
              <div><dt>每月一次</dt><dd>分类业务本年累计与业务占比（当年 1 月 1 日起）、进境快件流向（滚动 365 天）、业务趋势（截至上月的 12 个完整月）。</dd></div>
            </dl>
            ${live ? '' : '<p>以上为平台推送规则，当前展示模拟演示数据。</p>'}
          </div>
        </details>
      </div></div>
      <div class="topic-grid">
        <div class="stack land-left">${share}${stats}</div>
        <div class="land-middle">${kpis}${renderLandMap()}</div>
        <div class="stack land-right">${trend}${vehicleTable}</div>
      </div>
    </div>`;
  }

  function mountLandTrend(host) {
    const { months, businesses } = live ? live.data.land : landDemo;
    if (!months.length) return;
    const chart = echarts.init(host, null, { renderer: "svg" });
    chart.setOption({
      animation: false,
      color: landSeries.map(({ color }) => color),
      textStyle: { fontFamily: getComputedStyle(host).fontFamily },
      grid: { top: 30, right: 15, bottom: 34, left: 6, containLabel: true },
      tooltip: {
        ...chartTools.tooltip(host), trigger: "axis",
        valueFormatter: (value) => `${num(value)} 万票`,
      },
      xAxis: {
        type: "category", data: months, name: "月份", nameLocation: "middle", nameGap: 25,
        nameTextStyle: { color: theme.color("chart-axis"), fontSize: 13 },
        axisLabel: { color: theme.color("chart-axis"), interval: 0, hideOverlap: true,
          formatter: (month) => String(Number(month.slice(5))) },
        axisLine: { lineStyle: { color: theme.color("chart-axis-line") } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value", splitNumber: 4, min: 0, name: "票数（万票）", nameGap: 12,
        nameTextStyle: { color: theme.color("chart-axis"), fontSize: 13, align: "left", padding: [0, 0, 0, -25] },
        axisLabel: { color: theme.color("chart-axis") },
        splitLine: { lineStyle: { color: theme.alpha("chart-split", 0.28), type: "dashed" } },
      },
      series: businesses.map(({ name, monthly }, index) => ({
        name, type: "line", data: monthly, symbol: landSeries[index].symbol, symbolSize: 6,
        lineStyle: { width: 2, type: landSeries[index].stroke },
      })),
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(host);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }
  function render(soft) {
    brief?.dispose();
    tour?.dispose();
    airport.dispose();
    disposeOverviewCharts();
    const id = location.hash.slice(1),
      topic = Object.hasOwn(ports, id);
    const content = $("#content");
    content.classList.remove("is-leaving");
    const back = $("#back");
    back.hidden = !topic;
    const from = new URLSearchParams(location.search).get("from");
    if (["one", "two", "three"].includes(from)) {
      back.href = SCHEME_URLS[from];
      back.textContent = `‹ 返回方案${({ one: "一", two: "二", three: "三" })[from]}`;
    } else {
      back.href = "#overview";
      back.textContent = "‹ 返回总览";
    }
    $("#screen").classList.toggle("is-petro", id === "petro");
    landMap?.dispose();
    landMap = null;
    disposeLandTrend?.();
    disposeLandTrend = null;
    disposeLandShare?.();
    disposeLandShare = null;
    disposePetro?.();
    disposePetro = null;
    $("h1").textContent = topic
      ? ports[id][0] + "运行监控"
      : "泉州海关业务运行监控中心";
    if (live && !live.data[topic ? id : 'overview']) {
      $("#screen").classList.remove('is-petro');
      content.innerHTML = `<div class="live-empty"><h2>${topic ? ports[id][0] : '业务总览'}<small>暂无数据</small></h2>
        ${topic ? '' : `<nav class="ports" aria-label="业务专题">${topicLinks()}</nav>`}</div>`;
      return;
    }
    if (!topic) {
      if (live) {
        const first = !snapshot.summary;
        loadSnapshot();
        if (first && tour) selected = sortedCounties()[0].name;
      }
      overview();
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    if (id === "petro") {
      $("h1").textContent = "惠安石化港区运行监控";
      renderPetro();
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    if (id === "air") {
      $("h1").textContent = "晋江机场空港旅检运行监控";
      airport.render(content);
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    const types = landTypes();
    content.innerHTML = land(types);
    const rules = $(".land-rules");
    $(".detail.land").addEventListener("click", (event) => {
      if (!rules.contains(event.target)) rules.open = false;
    });
    rules.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && rules.open) rules.open = false;
    });
    landMap = bindLandMap($(".flow-scene"));
    disposeLandTrend = mountLandTrend($(".land-trend"));
    const shares = types.map(t => ({name:t.name,value:live ? t.ratio : t.annual}));
    if (shares.some(({value}) => value == null)) $(".land-donut").textContent = '分项未齐';
    else disposeLandShare = chartTools.mountDonut($(".land-donut"), {
      data: shares,
      colors: types.map(({ tone }) => theme.color(tone)),
      legend: content.querySelectorAll(".land-breakdown li"),
      total: num(shares.reduce((sum, { value }) => sum + value, 0)), unit: "万票", formatValue: num,
    });
    soft ? motion.countNumbers(content) : motion.enter(content);
  }

  let switching = false;
  async function navigate() {
    if (switching) return;
    switching = true;
    try {
      await motion.leave($("#content"));
      render();
    } finally {
      switching = false;
    }
  }
  $("#screen").addEventListener("change", async event => {
    const picker = event.target;
    if (!picker.matches('.ov-month')) return;
    const month = picker.value;
    if (live) {
      picker.value = viewing;
      picker.disabled = true;
      const ok = await live.selectMonth(month === currentMonth ? '' : month);
      picker.disabled = false;
      if (!ok) {
        announce('该月报暂时无法读取');
        return;
      }
    } else {
      loadSnapshot(month);
      render(true);
    }
    const active = $('.ov-month');
    if (active) {
      active.focus({preventScroll:true});
      announce(`已切换到${active.selectedOptions[0].textContent}，${periods[period]}`);
    }
  });

  $("#screen").addEventListener("click", (e) => {
    const scheme = e.target.closest("[data-scheme]");
    if (scheme) {

      if (scheme.dataset.scheme === "base") {
        if (SCHEME_BASE !== "./") {
          location.href = SCHEME_BASE + "index.html";
          return;
        }
        const h = location.hash;
        if (h && h !== "#overview") {
          location.href = "index.html#overview";
        }
        return;
      }
      if (scheme.getAttribute("aria-pressed") === "true") return;
      const target = SCHEME_URLS[scheme.dataset.scheme];
      if (target) location.href = target;
      return;
    }
    const t = e.target.closest("[data-period],[data-county],[data-day]");
    if (!t) return;
    if (t.dataset.county) {
      selectCounty(t.dataset.county);
      return;
    }
    if (t.dataset.period != null) {
      setPeriod(Number(t.dataset.period));
      return;
    }
    if (t.dataset.day) {
      day = Number(t.dataset.day);
      $(".calendar button[aria-pressed='true']")?.setAttribute(
        "aria-pressed",
        "false",
      );
      t.setAttribute("aria-pressed", "true");
      $("[data-petro-day]").textContent = petroDayText();
      return;
    }
  });


  $("#screen").addEventListener("keydown", (e) => {
    const region = e.target.closest?.(".region[data-county]");
    if (region && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      selectCounty(region.dataset.county);
      return;
    }
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
    const home = e.key === "Home";
    const end = e.key === "End";
    if (!(e.key in step) && !home && !end) return;

    const segButton = e.target.closest?.(".overview-period button[data-period]");
    if (segButton) {
      const buttons = [...segButton.parentElement.querySelectorAll("button[data-period]")];
      const index = buttons.indexOf(segButton);
      const target = buttons[home ? 0 : end ? buttons.length - 1
        : Math.max(0, Math.min(buttons.length - 1, index + step[e.key]))];
      e.preventDefault();
      target.focus();
      target.click();
      return;
    }
    const countyButton = e.target.closest?.(".ov-rank [data-county]");
    if (countyButton) {
      const buttons = [...countyButton.closest(".ov-rank").querySelectorAll("[data-county]")];
      const index = buttons.indexOf(countyButton);
      const target = buttons[home ? 0 : end ? buttons.length - 1
        : Math.max(0, Math.min(buttons.length - 1, index + step[e.key]))];
      e.preventDefault();
      target.focus();
      selectCounty(target.dataset.county);
    }
  });
  $("#full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();


  const THEMES = ["a", "c"];
  const THEME_KEY = "qz-theme";
  function applyTheme(name) {
    document.documentElement.dataset.theme = name;
    $("#theme").textContent = name.toUpperCase();
    theme.invalidate();
    dispatchEvent(new Event("qz-theme"));
  }
  try {
    const saved = viewport.forcedTheme || localStorage.getItem(THEME_KEY);
    if (THEMES.includes(saved)) applyTheme(saved);
    else $("#theme").textContent = "A";
  } catch {
    $("#theme").textContent = "A";
  }
  $("#theme").onclick = () => {
    const now = document.documentElement.dataset.theme;
    const next = THEMES[(THEMES.indexOf(now) + 1) % THEMES.length];
    applyTheme(next);
    try {
      if (!viewport.isPreview) localStorage.setItem(THEME_KEY, next);
    } catch {

    }
    render(true);
  };
  function clock() {
    $("time").textContent = new Date().toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour12: false,
    });
  }
  addEventListener("hashchange", navigate);
  if (live) addEventListener('qz-live', () => render(true));

  addEventListener("qz-overview-data", () => {
    loadSnapshot();
    if (tour) selected = sortedCounties()[0].name;
    if (location.hash && location.hash !== "#overview") {
      location.hash = "#overview";
      return;
    }
    render(true);
  });

  narrowQuery.addEventListener("change", () => {
    if (!Object.hasOwn(ports, location.hash.slice(1))) render(true);
  });

  addEventListener("resize", () => fitOvValues());
  document.fonts?.ready?.then(() => fitOvValues());
  viewport.start();
  clock();
  setInterval(clock, 1000);
  render();
  motion.enter($("#content"));
})();

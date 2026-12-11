const airport = (() => {
  const uploaded = airportData.stored();
  let data = uploaded || airportData.demo;
  let source = uploaded ? "本机导入数据" : "演示数据";
  let selectedMonth = Number(data.period.slice(5));
  let selectedYear = Number(data.period.slice(0, 4));
  let overviewYear = selectedYear;
  let passengerCharts = [];
  let disposeRoutes;
  /* 图表颜色全部从 CSS 变量读，跟 data-theme 走，不在 JS 里写死 */
  const format = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });
  const compact = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });
  const number = value => value == null ? "—" : format.format(value);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const monthLabel = period => `${period.slice(0, 4)} 年 ${Number(period.slice(5))} 月`;
  const iconNames = { 航班数: "flight", 旅客人数: "passenger", 托运行李数: "baggage", 查验数: "inspection", 查获数: "detection", 案件数: "case", 征税票数: "tax", 截留物批次: "goods", 卫生检出量: "health", 总数: "device" };
  /* 图标：纯图形，形状来自 assets/icons/manifest.js（tools/build-icons.py 生成）。
     内联成 <svg>，fill 走 CSS 变量，A / C 两版换色不用重画图标。
     图形按 24×24 画满整个盒子，不套外框，大屏上才看得清。
     名字对不上就不出图标，不留破图。 */
  const glyphSvg = (body, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const icon = label => {
    const body = ICONS[iconNames[label]];
    if (!body) return "";
    return `<span class="air-business-icon" aria-hidden="true">${glyphSvg(body, "glyph-icon")}${glyphSvg(body, "glyph-icon air-icon-shine")}</span>`;
  };

  function panel(title, details, body, controls = "") {
    return `<section class="panel air-panel"><div class="section-title"><h2>${title}</h2><div class="air-title-tools">${details ? `<small>${details}</small>` : ""}${controls}</div></div>${body}</section>`;
  }

  function comparison(current, prior, label = "同比", reference = "上年同期") {
    if (current == null || prior == null) return [`${label} —`, "", `缺少本期或${reference}数据`];
    if (prior === 0) return [`${label} —`, "", `${reference}基数为 0`];
    const change = 100 * (current - prior) / prior;
    const trend = change > 0 ? "↑" : change < 0 ? "↓" : "";
    const value = Math.abs(change);
    const percent = value > 0 && value < 0.1 ? "<0.1" : compact.format(Math.round(value * 10) / 10);
    return [`${trend}${percent}%`, change > 0 ? "up" : change < 0 ? "down" : "", `${reference} ${number(prior)}`];
  }

  function overviewPanel() {
    const reportYear = Number(data.period.slice(0, 4));
    const years = [reportYear, reportYear - 1];
    if (!years.includes(overviewYear)) overviewYear = reportYear;
    const isReportYear = overviewYear === reportYear;
    /* 指标直接遍历 airportMetrics.overview，加指标只改数据层；同比跟数字同行，单位跟在标签后。
       选统计年：本期对上年同期；选上年：显示上年同期的值，没有更早年份，同比留空。 */
    const cards = Object.entries(airportMetrics.overview).map(([label, unit]) => {
      const [current, prior] = data.overview[label] || [];
      const value = isReportYear ? current : prior;
      const [change, trend, hint] = isReportYear ? comparison(current, prior) : ["同比 —", "", "没有更早年份的数据"];
      return `<div class="air-stat"><dt>${icon(label)}${label}${unit ? `<small>${unit}</small>` : ""}</dt>
        <dd data-count>${number(value)}<span class="air-change ${trend}" title="${hint}">${escape(change)}</span></dd></div>`;
    }).join("");
    const picker = `<select class="air-select" data-air-overview-year aria-label="总体数据概览年份">${years.map(year =>
      `<option value="${year}" ${year === overviewYear ? "selected" : ""}>${year} 年</option>`).join("")}</select>`;
    return panel("总体数据概览", "同比", `<dl class="air-stats">${cards}</dl>`, picker);
  }

  /* 只做月度同比：横轴 12 个月，本年实心柱 + 上年同月虚化柱。
     入境、出境拆成上下两张图，各自一条 y 轴但共用同一上限，两边高度可以直接比。 */
  function passengerModel() {
    const [reportYear, cutoff] = data.period.split("-").map(Number);
    const years = [...new Set(data.passengers
      .filter(([year, month, inbound, outbound]) => (year < reportYear || (year === reportYear && month <= cutoff)) &&
        (inbound != null || outbound != null)).map(([year]) => year))].sort((a, b) => b - a);
    if (years.length && !years.includes(selectedYear)) selectedYear = years[0];
    const pairs = new Map(data.passengers.map(row => [`${row[0]}-${row[1]}`, row.slice(2)]));
    const month = (year, monthNumber) => ({
      key: monthNumber, label: `${year} 年 ${monthNumber} 月`, tick: `${monthNumber}月`,
      values: year === reportYear && monthNumber > cutoff ? [null, null] : pairs.get(`${year}-${monthNumber}`) || [null, null],
    });
    const months = Array.from({ length: 12 }, (_, i) => month(selectedYear, i + 1)).filter(item => item.values.some(value => value != null))
      .map(item => ({ ...item, prior: month(selectedYear - 1, item.key).values }));
    if (months.length && !months.some(item => item.key === selectedMonth)) selectedMonth = months[months.length - 1].key;
    return { years, months, current: month(selectedYear, selectedMonth), prior: month(selectedYear - 1, selectedMonth) };
  }

  function passengerPanel() {
    const { years, months, current, prior } = passengerModel();
    const legend = `<div class="air-legend"><span><i></i>本年</span><span><i class="is-prior"></i>上年同期</span><span>单位：人次</span></div>`;
    const controls = `<select aria-label="旅客统计年份" data-air-year ${years.length ? "" : "disabled"}>${years.length ? years.map(value => `<option value="${value}" ${value === selectedYear ? "selected" : ""}>${value} 年</option>`).join("") : '<option>暂无数据</option>'}</select>
      <select data-air-period aria-label="旅客统计月份" ${months.length ? "" : "disabled"}>${months.map(item => `<option value="${item.key}" ${item.key === selectedMonth ? "selected" : ""}>${item.tick}</option>`).join("")}</select>`;
    /* 每张图自带方向名和所选月份的同比，看图不用再翻下面的说明 */
    const head = (name, i) => {
      const [change, trend, hint] = comparison(current.values[i], prior.values[i], "同比", "上年同期");
      return `<div class="air-dir-head"><b>${name}</b><span>${number(prior.values[i])} → ${number(current.values[i])}
        <em class="air-change ${trend}" title="${hint}">${escape(change)}</em></span></div>`;
    };
    const plot = (name, key, i) => `<div class="air-dir">${head(name, i)}
      <div class="air-plot" data-air-dir="${key}" role="img" aria-label="${name}旅客月度同比柱状图"></div></div>`;
    return panel("进出境旅客对比", `${prior.label} → ${current.label}`,
      `<div class="air-compare-controls">${controls}${legend}</div>${plot("入境", "in", 0)}${plot("出境", "out", 1)}`);
  }

  function routesPanel() {
    const routes = data.routes.filter(([, count]) => count != null).sort((a, b) => b[1] - a[1]);
    const total = routes.reduce((sum, [, count]) => sum + count, 0);
    const palette = theme.palette();
    const list = routes.map(([name, count], i) => `<li data-route-index="${i}" tabindex="0"><i style="--route:${palette[i % palette.length]}"></i>
      <span title="${escape(name)}">${escape(name)}</span><b>${number(count)}</b><small>${total ? `${(100 * count / total).toFixed(1)}%` : "—"}</small></li>`).join("");
    const donut = `<div class="air-donut" role="img" aria-label="航线来源占比环形图"></div>`;
    return panel("航线来源占比", "按国家或地区", `<div class="air-routes">${donut}${list ? `<ul class="air-route-list" tabindex="0">${list}</ul>` : `<p class="air-empty">暂无航线数据</p>`}</div>`);
  }

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* y 轴上限取整：0 到 max 分 4~5 档，顶部留出空间，柱子不会顶满。 */
  function niceScale(max) {
    if (!(max > 0)) return { max: null, interval: null };
    const pow = 10 ** Math.floor(Math.log10(max / 4));
    const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].flatMap(factor => [factor * pow, factor * pow * 10]);
    const step = steps.find(candidate => [4, 5].includes(Math.ceil(max / candidate)))
      ?? steps.find(candidate => Math.ceil(max / candidate) >= 4) ?? steps[steps.length - 1];
    return { max: Math.ceil(max / step) * step, interval: step };
  }

  function mountPassenger(root) {
    const model = passengerModel();
    const periods = model.months;
    const axisText = { color: theme.color("chart-axis"), fontSize: 12 };
    const directions = [
      { key: "in", name: "入境", from: theme.color("chart-in-from"), to: theme.color("chart-in-to"), glow: theme.alpha("acc", 0.53) },
      { key: "out", name: "出境", from: theme.color("chart-out-from"), to: theme.color("chart-out-to"), glow: theme.alpha("blue", 0.53) },
    ];
    /* 两张图共用 y 轴上限：同一比例下入境、出境的高度可以直接比 */
    const values = periods.flatMap(item => [...item.values, ...item.prior]).filter(value => value != null);
    const scale = niceScale(values.length ? Math.max(...values) : 0);
    const selectedIndex = periods.findIndex(item => item.key === selectedMonth);
    passengerCharts = directions.map((direction, index) => {
      const host = root.querySelector(`.air-plot[data-air-dir="${direction.key}"]`);
      const chart = echarts.init(host, null, { renderer: "svg" });
      const bar = prior => ({
        name: prior ? "上年同期" : "本年",
        type: "bar", barMaxWidth: 15, barGap: "14%",
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: direction.from },
            { offset: 1, color: direction.to },
          ]),
          borderRadius: [2, 2, 0, 0],
          opacity: prior ? 0.34 : 1,
        },
        emphasis: { itemStyle: { shadowBlur: 9, shadowColor: direction.glow } },
        data: periods.map(item => {
          const value = (prior ? item.prior : item.values)[index];
          return value == null ? "-" : value;
        }),
        /* 所选月份画一条竖线：换月份在图上看得见，不只是头部同比变 */
        markLine: prior ? undefined : {
          silent: true, symbol: "none", animation: false,
          lineStyle: { color: theme.alpha("acc", 0.55), width: 1, type: "dashed" },
          label: { show: false },
          data: selectedIndex < 0 ? [] : [{ xAxis: selectedIndex }],
        },
      });
      chart.setOption({
        animation: !reducedMotion, animationDuration: 420, animationDurationUpdate: 250,
        /* 上面那张不重复画月份刻度，月份看下面那张就够，省下的高度留给柱子 */
        grid: { top: 8, bottom: index ? 22 : 6, left: 46, right: 8 },
        tooltip: { ...chartTools.tooltip(host), trigger: "axis",
          axisPointer: { type: "shadow" }, formatter: items => {
            const item = periods[items[0]?.dataIndex];
            if (!item) return "";
            return `${item.label}<br>${direction.name} 本年 ${number(item.values[index])} · 上年 ${number(item.prior[index])} 人次`;
          } },
        xAxis: { type: "category", data: periods.map(item => item.tick), axisLabel: index ? { ...axisText, interval: 0 } : { show: false }, axisTick: { show: false }, axisLine: { lineStyle: { color: theme.color("chart-axis-line") } } },
        yAxis: { type: "value", min: 0, max: scale.max ?? undefined, interval: scale.interval ?? undefined, minInterval: 1, axisLabel: { ...axisText, formatter: value => compact.format(value) }, splitLine: { lineStyle: { color: theme.color("chart-split"), type: "dashed" } } },
        series: [bar(true), bar(false)],
        graphic: periods.length ? [] : [{ type: "text", left: "center", top: "middle", style: { text: "暂无旅客数据", fill: theme.color("chart-axis"), fontSize: 14 } }],
      });
      chart.on("click", event => {
        const period = periods[event.dataIndex];
        if (!period) return;
        selectedMonth = period.key;
        refreshPassenger(root, false);
      });
      return chart;
    });
  }

  function refreshPassenger(root, redraw = true) {
    if (!redraw) {
      /* 只换两张图头部的同比、选择器和所选月份的竖线，图表本身不动，避免整图重播动画 */
      const fragment = document.createElement("template");
      fragment.innerHTML = passengerPanel();
      const fresh = fragment.content;
      root.querySelector(".section-title small").replaceWith(fresh.querySelector(".section-title small"));
      const heads = [...fresh.querySelectorAll(".air-dir-head")];
      root.querySelectorAll(".air-dir-head").forEach((node, i) => node.replaceWith(heads[i]));
      root.querySelector("[data-air-year]").value = String(selectedYear);
      const month = root.querySelector("[data-air-period]");
      if (month) month.value = String(selectedMonth);
      const index = passengerModel().months.findIndex(item => item.key === selectedMonth);
      passengerCharts.forEach(chart => chart.setOption({ series: [{}, { markLine: { data: index < 0 ? [] : [{ xAxis: index }] } }] }));
      return;
    }
    passengerCharts.forEach(chart => chart.dispose());
    passengerCharts = [];
    root.innerHTML = passengerPanel();
    mountPassenger(root);
  }

  function mountRoutes(root) {
    const routes = data.routes.filter(([, count]) => count != null).sort((a, b) => b[1] - a[1]);
    const total = routes.reduce((sum, [, count]) => sum + count, 0);
    disposeRoutes = chartTools.mountDonut(root.querySelector(".air-donut"), {
      data: routes.map(([name, value]) => ({ name, value })),
      colors: theme.palette(), legend: root.querySelectorAll("[data-route-index]"),
      total: routes.length ? compact.format(total) : "—", unit: "架次", formatValue: number,
    });
  }

  /* 画布高度随视口比例变，图表容器像素不再恒定，需要在舞台尺寸变化时重绘 */
  let stageObserver = null;
  function watchStage() {
    stageObserver?.disconnect();
    const stage = document.getElementById("screen");
    if (!stage || typeof ResizeObserver === "undefined") return;
    stageObserver = new ResizeObserver(() => {
      passengerCharts.forEach(chart => chart.resize());
    });
    stageObserver.observe(stage);
  }

  function dispose() {
    stageObserver?.disconnect();
    stageObserver = null;
    passengerCharts.forEach(chart => chart.dispose());
    disposeRoutes?.();
    passengerCharts = [];
    disposeRoutes = null;
  }

  function riskPanel() {
    /* 案件数与概览共用，其余遍历 airportMetrics.risk；没有单位的指标不显示单位 */
    const metrics = [["案件数", data.overview.案件数?.[0], "件"],
      ...Object.entries(airportMetrics.risk).map(([label, unit]) => [label, data.risk[label]?.[0], data.risk[label]?.[1] || unit])];
    return panel("风险态势分析", "", `<dl class="air-risk">${metrics.map(([label, value, unit]) =>
      `<div><dt>${icon(label)}${label}</dt><dd data-count>${number(value)}${unit ? `<small>${escape(unit)}</small>` : ""}</dd></div>`).join("")}</dl>`);
  }

  function devicesPanel() {
    const online = data.devices.filter(([, value]) => value === "在线").length;
    const offline = data.devices.filter(([, value]) => value === "离线").length;
    const statuses = { 在线: "up", 离线: "down", 检修: "maintenance" };
    const rows = data.devices.map(([name, status]) => `<tr><td title="${escape(name)}">${escape(name)}</td>
      <td class="air-device-status ${Object.hasOwn(statuses, status) ? statuses[status] : ""}">${escape(status)}</td></tr>`).join("");
    const count = value => data.devices.length ? number(value) : "—";
    const summary = `<dl class="air-device-summary"><div><dt>${icon("总数")}总数</dt><dd data-count>${count(data.devices.length)}</dd></div>
      <div><dt>在线</dt><dd class="up" data-count>${count(online)}</dd></div><div><dt>离线</dt><dd class="down" data-count>${count(offline)}</dd></div></dl>`;
    const list = rows ? `<div class="air-device-list" tabindex="0"><table><thead><tr><th scope="col">设备名称</th><th scope="col">运行状态</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="air-empty">暂无设备数据</p>`;
    return panel("设备运行情况", "", `${summary}${list}`);
  }

  function scene() {
    const kpis = Object.entries(airportMetrics.daily).map(([label, unit]) =>
      `<div>${icon(label)}<dt>${label}</dt><dd data-count>${number(data.daily[label])}<small>${unit}</small></dd></div>`).join("");
    return `<section class="air-scene" aria-label="旅检现场">
      <dl class="air-daily" aria-label="当日现场数据">${kpis}</dl>
      <figure class="air-figure"><img src="assets/air-scene.webp" alt="空港旅检现场"></figure></section>`;
  }

  function render(root, footer) {
    dispose();
    root.innerHTML = `<div class="detail air"><div class="air-toolbar"><strong>晋江机场</strong><span>${monthLabel(data.period)}</span>
      <span class="air-source">${source}</span><a class="air-action" href="assets/空港旅检数据填报模板.xlsx" download>下载 Excel 模板</a><button type="button" class="air-action" data-air-upload>导入 Excel</button></div>
      <div class="air-grid"><div class="air-left">${overviewPanel()}<div class="air-passengers">${passengerPanel()}</div></div>
      ${scene()}<div class="air-right">${riskPanel()}${devicesPanel()}${routesPanel()}</div></div>
      <dialog class="air-dialog" aria-labelledby="air-dialog-title"><form><h2 id="air-dialog-title">导入空港数据</h2>
      <label for="air-file">Excel 数据文件（.xlsx）</label><input id="air-file" type="file" accept=".xlsx" required>
      <p>导入成功后将更新本机大屏的整份空港数据。</p><p class="air-error" role="alert"></p>
      <div><button type="button" data-air-cancel>取消</button><button type="submit">导入并更新</button></div></form></dialog></div>`;
    footer.textContent = `${monthLabel(data.period)} · ${source}`;
    const passenger = root.querySelector(".air-passengers");
    mountPassenger(passenger);
    mountRoutes(root);
    watchStage();
    passenger.addEventListener("change", event => {
      const field = event.target;
      if (field.matches("[data-air-year]")) {
        selectedYear = Number(field.value);
        const [year, cutoff] = data.period.split("-").map(Number);
        if (selectedYear === year) selectedMonth = Math.min(selectedMonth, cutoff);
        refreshPassenger(passenger);
        passenger.querySelector("[data-air-year]").focus();
      } else if (field.matches("[data-air-period]")) {
        selectedMonth = Number(field.value);
        refreshPassenger(passenger, false);
      }
    });
    /* 概览换年份：只换概览这一块，旅客图和环形图不动 */
    root.querySelector(".air-left").addEventListener("change", event => {
      const field = event.target;
      if (!field.matches("[data-air-overview-year]")) return;
      overviewYear = Number(field.value);
      const fragment = document.createElement("template");
      fragment.innerHTML = overviewPanel();
      const panel = root.querySelector(".air-left > .air-panel");
      panel.replaceWith(fragment.content.firstElementChild);
      motion.countNumbers(root.querySelector(".air-left > .air-panel"));
      root.querySelector("[data-air-overview-year]").focus();
    });
    bindImport(root, footer);
  }

  function bindImport(root, footer) {
    const dialog = root.querySelector(".air-dialog");
    const form = dialog.querySelector("form");
    const input = dialog.querySelector("input");
    const error = dialog.querySelector(".air-error");
    const confirm = dialog.querySelector('[type="submit"]');
    root.querySelector("[data-air-upload]").addEventListener("click", () => {
      form.reset();
      error.textContent = "";
      dialog.showModal();
    });
    dialog.querySelector("[data-air-cancel]").addEventListener("click", () => dialog.close());
    input.addEventListener("change", () => { error.textContent = ""; });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      confirm.disabled = true;
      error.textContent = "";
      try {
        const file = input.files[0];
        if (!file || !/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
          throw new Error("请选择 5 MB 以内的 .xlsx 文件。");
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!dialog.open || !dialog.isConnected) return;
        if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) {
          throw new Error("文件格式无法识别，请用 Excel 另存为 .xlsx 后重试。");
        }
        const next = airportData.read(bytes);
        const saved = airportData.save(next);
        data = next;
        source = saved ? "本机导入数据" : "本次导入数据 · 未能保存";
        selectedMonth = Number(data.period.slice(5));
        selectedYear = Number(data.period.slice(0, 4));
        dialog.close();
        render(root, footer);
        root.querySelector("[data-air-upload]").focus();
      } catch (exception) {
        error.textContent = /[\u4e00-\u9fff]/.test(exception.message) ? exception.message : "读取失败，请用 Excel 模板另存为 .xlsx 后重试。";
      } finally {
        confirm.disabled = false;
      }
    });
  }

  return { render, dispose };
})();

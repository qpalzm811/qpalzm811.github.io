const airport = (() => {
  const uploaded = airportData.stored();
  let data = uploaded || airportData.demo;
  let source = uploaded ? "本机导入数据" : "演示数据";
  let selectedMonth = Number(data.period.slice(5));
  let selectedYear = Number(data.period.slice(0, 4));
  let passengerMode = "month";
  let passengerChart = null;
  let routesChart = null;
  const colors = ["#35d8ed", "#638bff", "#40dbad", "#f4be74", "#ad9de9", "#ed8f91"];
  const format = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 6 });
  const compact = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 });
  const number = value => value == null ? "—" : format.format(value);
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const monthLabel = period => `${period.slice(0, 4)} 年 ${Number(period.slice(5))} 月`;
  const iconNames = { 航班数: "flight", 旅客人数: "passenger", 托运行李数: "baggage", 查验数: "inspection", 查获数: "detection", 案件数: "case", 征税票数: "tax", 截留物资: "goods", 总数: "device" };
  const icon = label => `<span class="air-business-icon" aria-hidden="true"><img src="assets/air-icons/${iconNames[label]}.png" alt=""><img class="air-icon-shine" src="assets/air-icons/${iconNames[label]}.png" alt=""></span>`;

  function panel(title, details, body) {
    return `<section class="panel air-panel"><div class="section-title"><h2>${title}</h2><small>${details}</small></div>${body}</section>`;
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
    const cards = Object.entries(airportMetrics.overview).map(([label, unit]) => {
      const [current, prior] = data.overview[label] || [];
      const [change, trend, hint] = comparison(current, prior);
      return `<div class="air-stat"><dt>${icon(label)}${label}<small>${unit}</small></dt><dd>${number(current)}</dd>
        <span class="air-change ${trend}" title="${hint}">${escape(change)}</span></div>`;
    }).join("");
    return panel("总体数据概览", "同比", `<dl class="air-stats">${cards}</dl>`);
  }

  function passengerModel() {
    const [reportYear, cutoff] = data.period.split("-").map(Number);
    const annual = passengerMode === "year";
    const years = [...new Set(data.passengers
      .filter(([year, month, inbound, outbound]) => (year < reportYear || (year === reportYear && month <= cutoff)) &&
        (inbound != null || outbound != null)).map(([year]) => year))].sort((a, b) => b - a);
    if (years.length && !years.includes(selectedYear)) selectedYear = years[0];
    const pairs = new Map(data.passengers.map(row => [`${row[0]}-${row[1]}`, row.slice(2)]));
    const month = (year, monthNumber) => ({
      key: monthNumber, label: `${year} 年 ${monthNumber} 月`, tick: `${monthNumber}月`,
      values: year === reportYear && monthNumber > cutoff ? [null, null] : pairs.get(`${year}-${monthNumber}`) || [null, null],
    });
    const year = (yearNumber, limit = yearNumber === reportYear ? cutoff : 12) => ({
      key: yearNumber, label: `${yearNumber} 年`, tick: `${yearNumber}${yearNumber === reportYear && cutoff < 12 ? "*" : ""}`,
      values: [0, 1].map(direction => {
        const values = Array.from({ length: limit }, (_, i) => pairs.get(`${yearNumber}-${i + 1}`)?.[direction]);
        return values.some(value => value == null) ? null : values.reduce((total, value) => total + value, 0);
      }),
    });
    const months = Array.from({ length: 12 }, (_, i) => month(selectedYear, i + 1)).filter(item => item.values.some(value => value != null));
    if (months.length && !months.some(item => item.key === selectedMonth)) selectedMonth = months[months.length - 1].key;
    const active = annual ? selectedYear : selectedMonth;
    const comparisonLimit = selectedYear === reportYear ? cutoff : 12;
    const current = annual ? year(active, comparisonLimit) : month(selectedYear, active);
    const prior = annual ? year(active - 1, comparisonLimit) : active === 1 ? month(selectedYear - 1, 12) : month(selectedYear, active - 1);
    const periods = annual ? [...years].reverse().map(value => {
      const limit = value === reportYear ? cutoff : 12;
      const recorded = [0, 1].map(direction => Array.from({ length: limit }, (_, i) => pairs.get(`${value}-${i + 1}`)?.[direction]).filter(amount => amount != null));
      return { key: value, tick: `${value}${recorded.some(items => items.length < 12) ? "*" : ""}`, label: `${value} 年`,
        values: recorded.map(items => items.length ? items.reduce((sum, amount) => sum + amount, 0) : null),
        coverage: recorded.map(items => items.length) };
    }) : months;
    return { annual, years, periods, months, current, prior, monthLimit: comparisonLimit, reportYear, cutoff };
  }

  function passengerPanel() {
    const { annual, years, months, periods, current, prior, monthLimit } = passengerModel();
    const legend = `<div class="air-legend"><span><i></i>入境</span><span><i></i>出境</span><span>单位：人次</span></div>`;
    const stats = ["入境", "出境"].map((direction, i) => {
      const [change, trend, hint] = comparison(current.values[i], prior.values[i], annual ? "同比" : "环比", annual ? "上一年" : "上月");
      return `<span><b>${direction}</b> ${number(prior.values[i])} → ${number(current.values[i])}
        <em class="air-change ${trend}" title="${hint}">${escape(change)}</em></span>`;
    }).join("");
    const toolbar = `<div class="air-compare-controls"><div role="group" aria-label="对比周期">
      <button type="button" data-air-mode="month" aria-pressed="${!annual}">月度</button>
      <button type="button" data-air-mode="year" aria-pressed="${annual}">年度</button></div>
      <select aria-label="旅客统计年份" data-air-year ${years.length ? "" : "disabled"}>${years.length ? years.map(value => `<option value="${value}" ${value === selectedYear ? "selected" : ""}>${value} 年</option>`).join("") : '<option>暂无数据</option>'}</select>
      ${annual ? "" : `<select data-air-period aria-label="旅客统计月份" ${months.length ? "" : "disabled"}>${months.map(item => `<option value="${item.key}" ${item.key === selectedMonth ? "selected" : ""}>${item.tick}</option>`).join("")}</select>`}</div>`;
    const note = `<small>${prior.label} → ${current.label}${annual ? (monthLimit < 12 ? ` · 均累计至 ${monthLimit} 月` : " · 全年累计") : ""}${annual && periods.some(item => item.tick.endsWith("*")) ? " · *非完整年度" : ""}</small>`;
    return panel("进出境旅客对比", annual ? "年度同比" : "月度环比", `${toolbar}${legend}
      <div class="air-plot" role="img" aria-label="进出境旅客对比柱状图"></div>
      <div class="air-period-detail" aria-live="polite">${note}${stats}</div>`);
  }

  function routesPanel() {
    const routes = data.routes.filter(([, count]) => count != null).sort((a, b) => b[1] - a[1]);
    const total = routes.reduce((sum, [, count]) => sum + count, 0);
    const list = routes.map(([name, count], i) => `<li data-route-index="${i}" tabindex="0"><i style="--route:${colors[i % colors.length]}"></i>
      <span title="${escape(name)}">${escape(name)}</span><b>${number(count)}</b><small>${total ? `${(100 * count / total).toFixed(1)}%` : "—"}</small></li>`).join("");
    const donut = `<div class="air-donut" role="img" aria-label="航线来源占比环形图"></div>`;
    return panel("航线来源占比", "按国家或地区", `<div class="air-routes">${donut}${list ? `<ul class="air-route-list" tabindex="0">${list}</ul>` : `<p class="air-empty">暂无航线数据</p>`}</div>`);
  }

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mountPassenger(root) {
    const model = passengerModel();
    const node = root.querySelector(".air-plot");
    passengerChart = echarts.init(node, null, { renderer: "svg" });
    const periods = model.periods;
    const axisText = { color: "#a9c5d8", fontSize: 13 };
    passengerChart.setOption({
      animation: !reducedMotion, animationDuration: 420, animationDurationUpdate: 250,
      grid: { top: 16, bottom: periods.length > 12 ? 47 : 27, left: 50, right: 10 },
      tooltip: { trigger: "axis", confine: true, backgroundColor: "#0b263d", borderColor: "#327c9f", textStyle: { color: "#d9eff8" },
        axisPointer: { type: "shadow" }, formatter: items => {
          const item = periods[items[0]?.dataIndex];
          if (!item) return "";
          return `${item.label}<br>${["入境", "出境"].map((name, i) => `${name} ${number(item.values[i])} 人次${model.annual ? `（${item.coverage[i]}个月）` : ""}`).join("<br>")}`;
        } },
      xAxis: { type: "category", data: periods.map(item => item.tick), axisLabel: { ...axisText, interval: 0 }, axisTick: { show: false }, axisLine: { lineStyle: { color: "#33586f" } } },
      yAxis: { type: "value", min: 0, minInterval: 1, splitNumber: 4, axisLabel: { ...axisText, formatter: value => compact.format(value) }, splitLine: { lineStyle: { color: "#254158", type: "dashed" } } },
      dataZoom: periods.length > 12 ? [{ type: "slider", show: true, height: 14, bottom: 5, startValue: Math.max(0, periods.length - 12), endValue: periods.length - 1, borderColor: "#24445c", fillerColor: "#3ed9ee22", textStyle: { color: "#b6d2e5" } }, { type: "inside", zoomOnMouseWheel: false }] : [],
      series: ["入境", "出境"].map((name, direction) => ({ name, type: "bar", barMaxWidth: 34, barGap: "28%",
        itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: direction ? "#8da9ff" : "#60e7fa" }, { offset: 1, color: direction ? "#375ba5" : "#187b9c" }]), borderRadius: [2, 2, 0, 0] },
        emphasis: { itemStyle: { shadowBlur: 9, shadowColor: direction ? "#658bfb88" : "#3ed9ee88" } },
        data: periods.map(item => item.values[direction] == null ? "-" : item.values[direction]) })),
      graphic: periods.length ? [] : [{ type: "text", left: "center", top: "middle", style: { text: "暂无旅客数据", fill: "#a9c5d8", fontSize: 16 } }],
    });
    passengerChart.on("click", event => {
      const period = periods[event.dataIndex];
      if (!period) return;
      if (model.annual) selectedYear = period.key;
      else selectedMonth = period.key;
      refreshPassenger(root, false);
    });
  }

  function refreshPassenger(root, redraw = true) {
    if (!redraw) {
      const fragment = document.createElement("template");
      fragment.innerHTML = passengerPanel();
      root.querySelector(".air-period-detail").replaceWith(fragment.content.querySelector(".air-period-detail"));
      root.querySelector("[data-air-year]").value = String(selectedYear);
      const month = root.querySelector("[data-air-period]");
      if (month) month.value = String(selectedMonth);
      return;
    }
    passengerChart?.dispose();
    root.innerHTML = passengerPanel();
    mountPassenger(root);
  }

  function mountRoutes(root) {
    const routes = data.routes.filter(([, count]) => count != null).sort((a, b) => b[1] - a[1]);
    const total = routes.reduce((sum, [, count]) => sum + count, 0);
    routesChart = echarts.init(root.querySelector(".air-donut"), null, { renderer: "svg" });
    routesChart.setOption({
      color: colors, animation: !reducedMotion, animationDuration: 420, animationDurationUpdate: 200,
      tooltip: { trigger: "item", confine: false, backgroundColor: "#0b263d", borderColor: "#327c9f", textStyle: { color: "#d9eff8" },
        formatter: item => `${escape(item.name)}<br>${number(item.value)} 架次 · ${item.percent}%` },
      title: { text: routes.length ? compact.format(total) : "—", subtext: "航班架次", left: "center", top: "34%", itemGap: 3, textStyle: { color: "#e3faff", fontSize: 23 }, subtextStyle: { color: "#a9c5d8", fontSize: 12 } },
      series: [{ type: "pie", radius: ["64%", "87%"], center: ["50%", "50%"], label: { show: false }, labelLine: { show: false },
        stillShowZeroSum: false, avoidLabelOverlap: true, emphasis: { scale: true, scaleSize: reducedMotion ? 0 : 4, itemStyle: { shadowBlur: 10, shadowColor: "#57d4ee55" } },
        itemStyle: { borderColor: "#092338", borderWidth: 1 }, data: routes.map(([name, value]) => ({ name, value })) }],
    });
    root.querySelectorAll("[data-route-index]").forEach(item => {
      const index = Number(item.dataset.routeIndex);
      const highlight = () => { routesChart.dispatchAction({ type: "highlight", seriesIndex: 0, dataIndex: index }); routesChart.dispatchAction({ type: "showTip", seriesIndex: 0, dataIndex: index }); };
      const downplay = () => { routesChart.dispatchAction({ type: "downplay", seriesIndex: 0, dataIndex: index }); routesChart.dispatchAction({ type: "hideTip" }); };
      item.addEventListener("mouseenter", highlight);
      item.addEventListener("mouseleave", downplay);
      item.addEventListener("focus", highlight);
      item.addEventListener("blur", downplay);
    });
  }

  function dispose() {
    passengerChart?.dispose();
    routesChart?.dispose();
    passengerChart = null;
    routesChart = null;
  }

  function riskPanel() {
    const metrics = [["案件数", data.overview.案件数?.[0], "件"],
      ...Object.entries(airportMetrics.risk).map(([label, unit]) => [label, data.risk[label]?.[0], data.risk[label]?.[1] || unit])];
    return panel("风险态势分析", "", `<dl class="air-risk">${metrics.map(([label, value, unit]) =>
      `<div><dt>${icon(label)}${label}</dt><dd>${number(value)} <small>${unit ? escape(unit) : ""}</small></dd></div>`).join("")}</dl>`);
  }

  function devicesPanel() {
    const online = data.devices.filter(([, value]) => value === "在线").length;
    const offline = data.devices.filter(([, value]) => value === "离线").length;
    const statuses = { 在线: "up", 离线: "down", 检修: "maintenance" };
    const rows = data.devices.map(([name, status]) => `<tr><td title="${escape(name)}">${escape(name)}</td>
      <td class="air-device-status ${Object.hasOwn(statuses, status) ? statuses[status] : ""}">${escape(status)}</td></tr>`).join("");
    const count = value => data.devices.length ? number(value) : "—";
    const summary = `<dl class="air-device-summary"><div><dt>${icon("总数")}总数</dt><dd>${count(data.devices.length)}</dd></div>
      <div><dt>在线</dt><dd class="up">${count(online)}</dd></div><div><dt>离线</dt><dd class="down">${count(offline)}</dd></div></dl>`;
    const list = rows ? `<div class="air-device-list" tabindex="0"><table><thead><tr><th scope="col">设备名称</th><th scope="col">运行状态</th></tr></thead><tbody>${rows}</tbody></table></div>` : `<p class="air-empty">暂无设备数据</p>`;
    return panel("设备运行情况", "静态填报", `${summary}${list}`);
  }

  function scene() {
    const kpis = Object.entries(airportMetrics.daily).map(([label, unit]) =>
      `<div>${icon(label)}<dt>${label}</dt><dd>${number(data.daily[label])}<small>${unit}</small></dd></div>`).join("");
    return `<section class="air-scene" aria-label="旅检现场">
      <dl class="air-daily" aria-label="当日现场数据">${kpis}</dl>
      <figure class="air-figure"><img src="assets/air-scene.webp" alt="空港旅检现场"></figure></section>`;
  }

  function render(root, footer) {
    dispose();
    root.innerHTML = `<div class="detail air"><div class="air-toolbar"><strong>晋江机场</strong><span>${monthLabel(data.period)}</span>
      <span class="air-source">${source}</span><a class="air-action" href="assets/空港旅检数据填报模板.xlsx" download>下载 Excel 模板</a><button type="button" class="air-action" data-air-upload>导入 Excel</button></div>
      <div class="air-grid"><div class="air-left">${overviewPanel()}<div class="air-passengers">${passengerPanel()}</div>${routesPanel()}</div>
      ${scene()}<div class="air-right">${riskPanel()}${devicesPanel()}</div></div>
      <dialog class="air-dialog" aria-labelledby="air-dialog-title"><form><h2 id="air-dialog-title">导入空港数据</h2>
      <label for="air-file">Excel 数据文件（.xlsx）</label><input id="air-file" type="file" accept=".xlsx" required>
      <p>导入成功后将更新本机大屏的整份空港数据。</p><p class="air-error" role="alert"></p>
      <div><button type="button" data-air-cancel>取消</button><button type="submit">导入并更新</button></div></form></dialog></div>`;
    footer.textContent = `${monthLabel(data.period)} · ${source}`;
    const passenger = root.querySelector(".air-passengers");
    mountPassenger(passenger);
    mountRoutes(root);
    passenger.addEventListener("click", event => {
      const button = event.target.closest("[data-air-mode]");
      if (!button || button.dataset.airMode === passengerMode) return;
      passengerMode = button.dataset.airMode;
      refreshPassenger(passenger);
      passenger.querySelector(`[data-air-mode="${passengerMode}"]`).focus();
    });
    passenger.addEventListener("change", event => {
      const field = event.target;
      if (field.matches("[data-air-year]")) {
        selectedYear = Number(field.value);
        const [year, cutoff] = data.period.split("-").map(Number);
        if (selectedYear === year) selectedMonth = Math.min(selectedMonth, cutoff);
        refreshPassenger(passenger, passengerMode !== "year");
        passenger.querySelector("[data-air-year]").focus();
      } else if (field.matches("[data-air-period]")) {
        selectedMonth = Number(field.value);
        refreshPassenger(passenger, false);
      }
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

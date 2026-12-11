(function () {
  const $ = (s) => document.querySelector(s);
  const ports = {
    petro: ["惠安石化", "船舶、货运与码头作业"],
    land: ["陆地港非贸业务", "进境快件流向与监管作业"],
    air: ["空港旅检", "旅客、航班与行李查验"],
  };
  let period = 0,
    selected = "晋江市",
    day = 13;
  const rows = source.rows.slice(0, 13),
    city = source.rows[13];
  const num = (n, d = 2) =>
    n == null
      ? "—"
      : n.toLocaleString("zh-CN", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  const panel = (title, html, aside = "") =>
    `<section class="panel"><div class="section-title"><h2>${title}</h2><small>${aside}</small></div>${html}</section>`;
  const items = (a) =>
    a
      .map(([k, v]) => `<div class="item"><span>${k}</span><b>${v}</b></div>`)
      .join("");
  const metrics = (a) =>
    `<div class="metrics">${a.map(([k, v, u]) => `<div>${k}<strong>${v}<em>${u}</em></strong></div>`).join("")}</div>`;
  const bars = (a) =>
    a
      .map(
        ([k, v, u]) =>
          `<div class="split" style="justify-content:space-between"><span>${k}</span><b>${v} ${u}</b></div><div class="rail"><i style="width:${(100 * v) / Math.max(...a.map((x) => x[1]))}%"></i></div>`,
      )
      .join("");
  const table = (head, body) =>
    `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const periods = ["1 至 10 月累计", "10 月当月", "第三季度"];
  function overview() {
    const index = period === 1 ? 3 : 1;
    const value = (row, col) => (period === 2 ? null : row[col]);
    const get = (row, col) => num(value(row, col));
    const change = (row, col) => {
      const amount = value(row, col);
      if (amount == null) return "—";
      return `<span class="${amount >= 0 ? "positive" : "negative"}">${amount > 0 ? "+" : ""}${num(amount)}%</span>`;
    };
    const sorted = [...rows].sort((a, b) => b[index] - a[index]);
    const detail = rows.find((row) => row[0] === selected);
    const mapPoints = {
      德化县: [117.97, 25.63],
      永春县: [118.03, 25.38],
      安溪县: [118.03, 25.12],
      南安市: [118.31, 25.04],
      洛江区: [118.57, 25.14],
      泉港区: [118.83, 25.19],
      惠安县: [118.88, 25.02],
      晋江市: [118.56, 24.72],
      石狮市: [118.7, 24.73],
    };
    const paths = source.county
      .map(([name, d]) => {
        const row = rows.find((r) => r[0] === name);
        const strength =
          row && period !== 2 ? Math.sqrt(row[index] / sorted[0][index]) : 0;
        const fill = `rgb(${12 + 10 * strength},${40 + 110 * strength},${72 + 125 * strength})`;
        return `<path class="region ${selected === name ? "selected" : ""}" ${row ? `data-county="${name}"` : ""} fill="${fill}" d="${d}"><title>${name}${row ? " · " + get(row, index) + " 亿元" : ""}</title></path>`;
      })
      .join("");
    const labels = Object.entries(mapPoints)
      .map(
        ([name, [lon, lat]]) =>
          `<text class="map-label" x="${(lon - 117.48) * 245}" y="${(25.96 - lat) * 272}">${name}</text>`,
      )
      .join("");
    const modules = overviewDemo.map(([title, fields]) => {
      const values = fields.map(([label, unit, valuesByPeriod]) => {
        const amount = num(valuesByPeriod[period], unit === "亿元" ? 2 : 0);
        return `<div><dt>${label}</dt><dd>${amount} <small>${unit}</small></dd></div>`;
      }).join("");
      return panel(title, `<dl>${values}</dl>`, "演示数据");
    }).join("");
    const trade = [
      ["进出口总值", index],
      ["出口总值", index + 4],
      ["进口总值", index + 8],
    ];
    const split = value(city, index)
      ? (100 * city[index + 4]) / city[index]
      : 0;
    const tradeSummary = panel(
      "进出口业务",
      `${metrics(trade.map(([name, col]) => [name, get(city, col), "亿元"]))}<div class="trade-mix" ${split ? "" : "hidden"}><span><i></i>出口 <b>${num(split, 1)}%</b></span><div class="mix-rail" style="--share:${split}%"></div><span><i></i>进口 <b>${num(100 - split, 1)}%</b></span></div>`,
      "泉州市",
    );
    const countyMap = `<section class="panel mapbox"><div class="section-title"><h2>县区外贸分布</h2><small>进出口总值 · 亿元</small></div>
      <div class="map-body"><svg class="map" viewBox="5 -6 396 442" role="img" aria-label="泉州市县区外贸分布">${paths}${labels}</svg>
      <div class="county-info"><h3>${selected}</h3>${[
        ["进出口", index],
        ["出口", index + 4],
        ["进口", index + 8],
      ]
        .map(
          ([name, col]) =>
            `<div class="county-value"><small>${name} ${change(detail, col + 1)}</small><strong>${get(detail, col)}</strong></div>`,
        )
        .join("")}</div></div>
      <div class="legend">低<span class="scale"></span>高 <span class="map-note">功能区数据见右侧明细</span></div></section>`;
    const countyDetail = panel(
      "13 县区外贸明细",
      table(
        ["县区", "进出口", "同比", "出口", "进口"],
        sorted.map((row) => [
          `<button data-county="${row[0]}" aria-pressed="${selected === row[0]}">${row[0]}</button>`,
          get(row, index),
          change(row, index + 1),
          get(row, index + 4),
          get(row, index + 8),
        ]),
      ),
      "人民币 · 亿元",
    );
    const topics = Object.entries(ports)
      .map(
        ([id, [title, subtitle]]) =>
          `<a class="port panel" href="#${id}"><div class="port-art ${id}"><img src="assets/${id}-preview.jpg" alt=""></div><div class="port-text"><strong>${title}</strong><small>${subtitle}</small></div><span class="port-arrow" aria-hidden="true">›</span></a>`,
      )
      .join("");
    $("#content").innerHTML =
      `<div class="home"><div class="heading"><strong>静态业务总览</strong><div class="periods">2026 年 <div class="seg" role="group" aria-label="统计周期">${periods.map((name, i) => `<button data-period="${i}" aria-pressed="${period === i}">${name}</button>`).join("")}</div></div></div>
      <div class="workspace"><div class="overview-modules">${modules}</div><div class="overview-core">${tradeSummary}${countyMap}</div>${countyDetail}</div>
      <nav class="ports" aria-label="业务专题">${topics}</nav></div>`;
    $("#source").textContent =
      period === 2
        ? "外贸数据：第三季度实绩待补录 · 左侧业务数据：方案 7 演示数据"
        : "外贸数据：泉州市 13 县区外贸数据表 · 左侧业务数据：方案 7 演示数据";
  }
  function ring(title, data) {
    let total = data.reduce((n, r) => n + r[1], 0),
      end = 0;
    const colors = ["#27dcf4", "#408cff", "#eeaf58"];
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
    const weekdays = [..."一二三四五六日"]
      .map((name) => `<small>${name}</small>`)
      .join("");
    const days = Array.from({ length: 31 }, (_, index) => {
      const date = index + 1;
      return `<button data-day="${date}" aria-pressed="${day === date}" class="${petroSchedule[date] ? "scheduled" : ""}">${date}</button>`;
    }).join("");
    const cal = `<div class="calendar">${weekdays}${"<i></i>".repeat(3)}${days}</div><p class="item" data-petro-day aria-live="polite">${petroDayText()}</p>`;
    const cargo = `<div class="petro-kpis">
      <div class="petro-primary"><span>辖区进出口船次</span><strong>1,286 <small>艘次</small></strong></div>
      <div><span>货运总量</span><strong>3,482.6 <small>万吨</small></strong></div>
      <div><span>货值总量</span><strong>218.4 <small>亿元</small></strong></div>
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
  const provinceCounts = new Map(landDestinations.map(([name, , , count]) => [name, count]));
  const featuredProvinces = [...landDestinations]
    .sort((a, b) => b[3] - a[3])
    .slice(0, 5)
    .map(([name]) => name);
  const provincePins = [
    ["澳门特别行政区", "澳", 112.9, 21.3],
    ["香港特别行政区", "港", 115.1, 21.3],
  ];
  let landMap;

  function renderLandMap() {
    const regions = source.china.map(([name, d]) => `<path data-province="${name}" d="${d}"/>`).join("");
    const routes = landDestinations.map(([name, lon, lat]) => {
      const x = (lon - 73) * 10;
      const y = (54 - lat) * 11;
      const featured = featuredProvinces.includes(name) ? " is-featured" : "";
      return `<g class="fallback-lane${featured}" data-lane="${name}">
        <path class="fallback-route" d="M456.8 320.4 Q${(456.8 + x) / 2 - 22} ${(320.4 + y) / 2 - 25} ${x} ${y}"/>
        <circle cx="${x}" cy="${y}" r="3"/>
      </g>`;
    }).join("");
    const options = landDestinations.map(([name]) => `<option>${name}</option>`).join("");
    const flatPins = provincePins.map(([name, label, lon, lat]) =>
      `<g class="flat-province-pin" data-province-pin="${name}" transform="translate(${(lon - 73) * 10} ${(54 - lat) * 11})"><circle r="7"/><text y=".35em">${label}</text></g>`,
    ).join("");
    const spatialPins = provincePins.map(([name, label]) =>
      `<button type="button" class="spatial-province-pin" data-province-pin="${name}" aria-label="${name}">${label}</button>`,
    ).join("");
    return `<section class="flow-scene" aria-label="进境快件流向">
      <div class="section-title"><h2>进境快件流向</h2><small>${provinceCounts.size} 个省级地区 · 演示数据</small></div>
      <div class="land-stage">
        <svg class="land-fallback" viewBox="0 0 626 410" aria-hidden="true">
          ${regions}<g class="fallback-overlay">${routes}<circle cx="456.8" cy="320.4" r="5"/><text x="464" y="334">泉州</text></g>
          ${flatPins}
        </svg>
        <span class="map-label-3d" data-map-label="泉州" aria-hidden="true">泉州</span>
        ${spatialPins}
        <div class="land-tooltip" aria-hidden="true" hidden><strong></strong><span>进境快件 <b></b> 票</span></div>
      </div>
      <div class="flow-selection">
        <label>目的地 <select data-land-province>${options}</select></label>
        <output data-land-count aria-live="polite"></output>
      </div>
    </section>`;
  }

  function bindLandMap(section) {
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
    const map = mountLandMap(stage, source.china, landDestinations, featuredProvinces, provincePins);
    let selected;
    let hovered;

    function select(name) {
      outlines.get(selected)?.classList.remove("is-selected");
      lanes.get(selected)?.classList.remove("is-selected");
      selected = name;
      picker.value = name;
      count.textContent = `${num(provinceCounts.get(name), 0)} 票`;
      outlines.get(name)?.classList.add("is-selected");
      lanes.get(name)?.classList.add("is-selected");
      map?.select(name);
    }

    function provinceAt(event, rect) {
      const pin = event.target.closest("[data-province-pin]");
      if (pin) return pin.dataset.provincePin;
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
    select(featuredProvinces[0]);
    return map;
  }
  function land() {
    const map = renderLandMap();
    const series = [
      [52, 48, 60, 66, 71, 69, 74, 80, 77, 85],
      [30, 26, 34, 38, 41, 40, 44, 47, 45, 50],
      [12, 10, 13, 15, 17, 16, 18, 19, 18, 21],
    ];
    const trend = `<svg viewBox="0 0 410 123" width="100%">${series.map((v, i) => `<polyline fill="none" stroke="${["#70d8bc", "#669de0", "#e4bd7c"][i]}" stroke-width="3" points="${v.map((n, j) => [8 + j * 43, 102 - n].join(",")).join(" ")}"/>`).join("")}<text x="4" y="122" fill="white">1 月</text><text x="358" y="122" fill="white">10 月</text></svg>`;
    return [
      metrics([
        ["在库数", "12,860", "件"],
        ["当日过机", "4,215", "件"],
        ["累计过机", "1,286,540", "件"],
      ]),
      ring("业务占比", [
        ["跨境电商", 71800],
        ["快件", 46200],
        ["邮件", 18500],
      ]) +
        panel(
          "查验监控",
          items([
            ["15 天未过机", "137 件"],
            ["待查验", "382 件"],
            ["查验异常", "26 件"],
          ]),
        ) +
        panel(
          "高频信息监控",
          items([
            ["样例记录 A", "37 次"],
            ["样例记录 B", "29 次"],
          ]),
        ),
      map,
      panel(
        "本年业务趋势",
        trend + "<small>跨境电商 / 快件 / 邮件（万票）</small>",
      ) +
        panel(
          "当日转关车辆",
          table(
            ["车辆", "始发地", "票数", "进出"],
            [
              ["样车 01", "A 口岸", 12, "进"],
              ["样车 02", "B 口岸", 8, "出"],
              ["样车 03", "C 口岸", 15, "进"],
            ],
          ),
        ),
    ];
  }
  function render(soft) {
    airport.dispose();
    const id = location.hash.slice(1),
      topic = Object.hasOwn(ports, id);
    const content = $("#content");
    content.classList.remove("is-leaving");
    $("#back").hidden = !topic;
    $("#screen").classList.toggle("is-petro", id === "petro");
    landMap?.dispose();
    landMap = null;
    disposePetro?.();
    disposePetro = null;
    $("h1").textContent = topic
      ? ports[id][0] + "运行监控"
      : "泉州海关业务运行监控中心";
    if (!topic) {
      overview();
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    $("#source").textContent = "业务指标与作业记录为演示数据";
    if (id === "petro") {
      $("h1").textContent = "惠安石化港区运行监控";
      renderPetro();
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    if (id === "air") {
      $("h1").textContent = "晋江机场空港旅检运行监控";
      airport.render(content, $("#source"));
      soft ? motion.countNumbers(content) : motion.enter(content);
      return;
    }
    const [top, left, middle, right] = land();
    $("#content").innerHTML =
      `<div class="detail ${id}"><div class="heading"><strong>${ports[id][1]}</strong><span class="muted">演示数据　·　2026 年 10 月</span></div>${top}<div class="topic-grid"><div class="stack">${left}</div>${middle}<div class="stack">${right}</div></div></div>`;

    landMap = bindLandMap($(".flow-scene"));
    soft ? motion.countNumbers(content) : motion.enter(content);
  }
  /* 切页：淡出旧页 → 换内容 → 新页错峰入场 */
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
  $("#content").addEventListener("click", (e) => {
    const t = e.target.closest("[data-period],[data-county],[data-day]");
    if (!t) return;
    if (t.dataset.period != null) period = Number(t.dataset.period);
    if (t.dataset.county) selected = t.dataset.county;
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
    render(true);
    if (t.matches("button")) {
      const key = ["period", "county", "day"].find((name) => name in t.dataset);
      $(`button[data-${key}="${CSS.escape(t.dataset[key])}"]`)?.focus();
    }
  });
  $("#full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  function size() {
    document.documentElement.style.setProperty(
      "--scale",
      Math.min(innerWidth / 1920, innerHeight / 1080),
    );
  }
  function clock() {
    $("time").textContent = new Date().toLocaleString("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour12: false,
    });
  }
  addEventListener("resize", size);
  addEventListener("hashchange", navigate);
  size();
  clock();
  setInterval(clock, 1000);
  render();
  motion.enter($("#content"));
})();

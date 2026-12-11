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
  try {
    const savedPeriod = localStorage.getItem("qz-period");
    if (savedPeriod === "0" || savedPeriod === "1") period = Number(savedPeriod);
  } catch {
    /* 无痕模式读不到，沿用累计 */
  }
  function announce(text) {
    const live = $("#ov-live");
    if (live) live.textContent = text;
  }
  const SCHEME_URLS = {
    base: "./index.html",
    one: "./新排版方案/方案一_切角梯形.html",
    two: "./新排版方案/方案二_错列网格.html",
  };
  const rows = source.rows.slice(0, 13),
    city = source.rows[13];
  const num = (n, d = 2) =>
    n == null
      ? "—"
      : n.toLocaleString("zh-CN", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  /* 陆港六项监控图标：形状取自 assets/icons/manifest.js（tools/build-icons.py 生成），
     fill 走 CSS 变量，A / C 两版换色不用重画图标。图标只在 <dt> 内，
     名字对不上就不出图标、不留破图；两层都 aria-hidden，可访问名仍由 <dt> 文字提供。 */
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
  const metrics = (a) =>
    `<div class="metrics">${a.map(([k, v, u]) => `<div>${k}<strong data-count>${v}<em>${u}</em></strong></div>`).join("")}</div>`;
  const bars = (a) =>
    a
      .map(
        ([k, v, u]) =>
          `<div class="split" style="justify-content:space-between"><span>${k}</span><b>${v} ${u}</b></div><div class="rail"><i style="width:${(100 * v) / Math.max(...a.map((x) => x[1]))}%"></i></div>`,
      )
      .join("");
  const table = (head, body) =>
    `<table><thead><tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  const periods = ["1 至 10 月累计", "10 月当月"];
  const tradeIndex = () => period === 1 ? 3 : 1;
  const get = (row, col) => num(row[col]);
  const change = (row, col) => {
      const amount = row[col];
      if (amount == null) return "—";
      return `<span class="${amount >= 0 ? "positive" : "negative"}">${amount > 0 ? "+" : ""}${num(amount)}%</span>`;
    };
  function countyInfo(row) {
    const index = tradeIndex();
    return `<h3>${row[0]}</h3>${["进出口", "出口", "进口"].map((name, i) => {
      const col = index + 4 * i;
      return `<div class="county-value"><small>${name} ${change(row, col + 1)}</small><strong data-count>${get(row, col)}</strong></div>`;
    }).join("")}`;
  }
  function selectCounty(name) {
    const row = rows.find(r => r[0] === name);
    if (!row || selected === name) return;
    selected = name;
    $(".county-info").innerHTML = countyInfo(row);
    for (const el of document.querySelectorAll(".home [data-county]")) {
      const active = el.dataset.county === name;
      if (el.matches("button")) el.setAttribute("aria-pressed", String(active));
      else el.classList.toggle("selected", active);
    }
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
      const size = Math.min(11, Math.max(6.8, r * 0.9));
      return { name, x, y, size };
    });
    const pad = 3;
    return {
      viewBox: `${(minX - pad).toFixed(1)} ${(minY - pad).toFixed(1)} ${(maxX - minX + pad * 2).toFixed(1)} ${(maxY - minY + pad * 2).toFixed(1)}`,
      labels,
    };
  })();
  function overview() {
    const index = tradeIndex();
    const sorted = [...rows].sort((a, b) => b[index] - a[index]);
    const paths = source.county
      .map(([name, d]) => {
        const row = rows.find((r) => r[0] === name);
        const strength =
          row ? Math.sqrt(row[index] / sorted[0][index]) : 0;
        const fill = `rgb(${12 + 10 * strength},${40 + 110 * strength},${72 + 125 * strength})`;
        return `<path class="region ${selected === name ? "selected" : ""}" ${row ? `data-county="${name}"` : ""} fill="${fill}" d="${d}"><title>${name}${row ? " · " + get(row, index) + " 亿元" : ""}</title></path>`;
      })
      .join("");
    const labels = countyLayout.labels
      .map(
        ({ name, x, y, size }) =>
          `<text class="map-label" x="${x.toFixed(1)}" y="${y.toFixed(1)}" style="font-size:${size.toFixed(1)}px">${name}</text>`,
      )
      .join("");
    const modules = overviewDemo.map(([title, fields]) => {
      const values = fields.map(([label, unit, valuesByPeriod]) => {
        const amount = num(valuesByPeriod[period], unit === "亿元" ? 2 : 0);
        return `<div><dt>${label}</dt><dd data-count>${amount} <small>${unit}</small></dd></div>`;
      }).join("");
      return panel(title, `<dl>${values}</dl>`, "演示数据");
    }).join("");
    const trade = [
      ["进出口总值", index],
      ["出口总值", index + 4],
      ["进口总值", index + 8],
    ];
    const split = city[index]
      ? (100 * city[index + 4]) / city[index]
      : 0;
    const tradeSummary = panel(
      "进出口业务",
      `${metrics(trade.map(([name, col]) => [name, get(city, col), "亿元"]))}<div class="trade-mix" ${split ? "" : "hidden"}><span><i></i>出口 <b>${num(split, 1)}%</b></span><div class="mix-rail" style="--share:${split}%"></div><span><i></i>进口 <b>${num(100 - split, 1)}%</b></span></div>`,
      "泉州市",
    );
    const countyMap = `<section class="panel mapbox"><div class="section-title"><h2>县区外贸分布</h2><small>进出口总值 · 亿元</small></div>
      <div class="map-body"><svg class="map" viewBox="${countyLayout.viewBox}" role="img" aria-label="泉州市县区外贸分布">${paths}${labels}</svg>
      <div class="county-info">${countyInfo(rows.find(r => r[0] === selected))}</div></div>
      <div class="legend">低<span class="scale"></span>高 <span class="map-note">功能区数据见右侧明细</span></div></section>`;
    const countyDetail = panel(
      "县区外贸明细",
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
      `<div class="home"><div class="heading"><strong>静态业务总览</strong><div class="periods">2026 年</div></div>
      <div class="workspace"><div class="overview-modules">${modules}</div><div class="overview-core">${tradeSummary}${countyMap}</div>${countyDetail}</div>
      <nav class="ports" aria-label="业务专题">${topics}</nav></div>`;
    $("#source").textContent =
      "外贸数据：泉州市 13 县区外贸数据表 · 左侧业务数据：方案 7 演示数据";
  }
  function ring(title, data) {
    let total = data.reduce((n, r) => n + r[1], 0),
      end = 0;
    /* 环形图用主强调 / 蓝 / 金三色，跟主题走 */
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
  const provinceCounts = new Map(landDestinations.map(([name, , , count]) => [name, count]));
  const initialProvince = landDestinations.reduce((best, entry) => entry[3] > best[3] ? entry : best)[0];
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
      return `<path class="fallback-lane fallback-route" data-lane="${name}" d="M456.8 320.4 Q${(456.8 + x) / 2 - bend} ${(320.4 + y) / 2} ${x} ${y}"/>`;
    }).join("");
    const options = landDestinations.map(([name]) => `<option>${name}</option>`).join("");
    return `<section class="flow-scene" aria-label="进境快件流向">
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
      outlines.get(selected)?.classList.remove("is-selected");
      lanes.get(selected)?.classList.remove("is-selected");
      selected = name;
      picker.value = name;
      count.textContent = num(provinceCounts.get(name), 0);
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
    const { months, businesses } = landDemo;
    const year = months.at(-1).slice(0, 4);
    return businesses.map((business) => ({
      ...business,
      annual: business.monthly.reduce((sum, amount, i) =>
        months[i].startsWith(year) ? sum + amount : sum, 0),
    }));
  }

  function land(types) {
    const { monitoring, vehicles } = landDemo;
    const dayTimes = "12:00、18:00";
    const total = types.reduce((sum, { annual }) => sum + annual, 0);
    const share = panel("业务占比", `<div class="land-share">
      <div class="land-donut" role="img" aria-label="业务占比环形图，合计 ${num(total)} 万票"></div>
      <ul class="land-breakdown">${types.map(({ name, tone, annual }) => `<li tabindex="0">
        <span class="land-series" style="--series:var(--${tone})">${name}</span>
        <strong>${num(annual)}</strong><span>${total ? `${num(annual / total * 100, 1)}%` : "—"}</span>
      </li>`).join("")}</ul>
    </div>`, "当前自然年 · 每月一次");
    const stats = panel("各监控项统计", `<dl class="land-stats">${monitoring.map(([name, count]) => `
      <div class="land-stat"><dt>${landIcon(name)}${name}</dt><dd data-count>${num(count, 0)}<small>件</small></dd></div>`).join("")}
    </dl>`, `每日 ${dayTimes}`);
    const kpis = `<section class="land-kpis" aria-label="分类业务统计">${types.map(({ name, tone, today, annual }) => `
      <article class="panel land-kpi" style="--series:var(--${tone})">
        <h2 class="land-series">${name}</h2>
        <dl><div><dt>当日累计</dt><dd data-count>${num(today, 0)}<small>票</small></dd></div>
          <div><dt>本年累计</dt><dd data-count>${num(annual)}<small>万票</small></dd></div></dl>
      </article>`).join("")}</section>`;
    const trend = panel("各业务趋势", `<ul class="land-trend-legend">${types.map(({ name }, index) => {
      const { color, symbol, stroke } = landSeries[index];
      return `<li style="--series:${color};--line-style:${stroke}"><i class="${symbol}" aria-hidden="true"></i>${name}</li>`;
    }).join("")}</ul>
      <div class="land-trend" role="img" aria-label="出口邮件、进口快件、出口跨境最近 12 个完整月份的月度票数走势"></div>`, "近 12 个完整月");
    const vehicleTable = panel("当日转关车辆监控", `<div class="land-vehicles" tabindex="0" aria-label="当日转关车辆列表">${table(
      ["车牌号", "始发地", "票数", "状态"],
      vehicles.map(([plate, origin, count, normal]) => [plate, origin, num(count, 0),
        normal ? '<span class="land-status is-normal">正常</span>' : '<span class="land-status is-alert">异常</span>']),
    )}</div>`, `每日 ${dayTimes}`);
    return `<div class="detail land">
      <div class="heading"><strong>${ports.land[1]}</strong><div class="land-meta">
        <span class="muted">离线演示</span>
        <details class="land-rules">
          <summary><span aria-hidden="true">!</span>刷新规则</summary>
          <div class="land-rules-note">
            <dl>
              <div><dt>每日 ${dayTimes}</dt><dd>分类业务当日累计、各监控项统计、当日转关车辆。</dd></div>
              <div><dt>每月一次</dt><dd>分类业务本年累计与业务占比（当年 1 月 1 日起）、进境快件流向（滚动 365 天）、业务趋势（截至上月的 12 个完整月）。</dd></div>
            </dl>
            <p>以上为平台推送规则，当前展示离线演示数据。</p>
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
    const { months, businesses } = landDemo;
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
    airport.dispose();
    const id = location.hash.slice(1),
      topic = Object.hasOwn(ports, id);
    const content = $("#content");
    content.classList.remove("is-leaving");
    const back = $("#back");
    back.hidden = !topic;
    const from = new URLSearchParams(location.search).get("from");
    if (from === "one" || from === "two") {
      back.href = from === "one"
        ? "新排版方案/方案一_切角梯形.html"
        : "新排版方案/方案二_错列网格.html";
      back.textContent = from === "one" ? "‹ 返回方案一" : "‹ 返回方案二";
    } else {
      back.href = "#overview";
      back.textContent = "‹ 返回总览";
    }
    document.querySelectorAll(".ov-switch [data-period]").forEach((b) => {
      b.disabled = topic;
    });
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
    disposeLandShare = chartTools.mountDonut($(".land-donut"), {
      data: types.map(({ name, annual }) => ({ name, value: annual })),
      colors: types.map(({ tone }) => theme.color(tone)),
      legend: content.querySelectorAll(".land-breakdown li"),
      total: num(types.reduce((sum, { annual }) => sum + annual, 0)), unit: "万票", formatValue: num,
    });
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
  /* 委托挂在 #screen：切换组在 masthead 里，#content 重建时碰不到它 */
  $("#screen").addEventListener("click", (e) => {
    const scheme = e.target.closest("[data-scheme]");
    if (scheme) {
      /* 「当前版」在总览页是 no-op；在专题页则回总览并清掉 ?from，让返回键恢复默认 */
      if (scheme.dataset.scheme === "base") {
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
      const next = Number(t.dataset.period);
      if (period === next) return;
      period = next;
      try {
        if (!viewport.isPreview) localStorage.setItem("qz-period", String(next));
      } catch {
        /* 预览 iframe 或无痕模式不写主屏状态 */
      }
      render(true);
      document.querySelectorAll("#screen [data-period]").forEach((b) =>
        b.setAttribute("aria-pressed", String(Number(b.dataset.period) === next)),
      );
      /* 周期组只剩顶栏一处（heading 里的已删），焦点固定回顶栏同值按钮 */
      const focusTarget = $(`.ov-switch [data-period="${next}"]`) || t;
      focusTarget.focus();
      announce(`已切换到${periods[next]}数据`);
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
  $("#full").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();

  /* 视觉版本切换：A 现状深海蓝 / C 政务标准大屏。
     图表和三维场景的颜色在构造时从 CSS 变量读，切版本必须整页重渲染才生效。
     甲方选定后删掉这段、themes.css 和顶栏的 #theme 按钮。 */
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
      /* 无痕模式等场景写不进去，本次会话内仍可切换 */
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
  viewport.start();
  clock();
  setInterval(clock, 1000);
  document.querySelectorAll(".ov-switch [data-period]").forEach((b) =>
    b.setAttribute("aria-pressed", String(Number(b.dataset.period) === period)),
  );
  render();
  motion.enter($("#content"));
})();

const chartTools = (() => {
  /* 提示框定位：默认贴在指针右侧，右侧放不下就翻到左侧；始终收在视口内。
     舞台整体 scale 缩放（4K 下 scale = 2），视口坐标要先除以缩放比才能和画布坐标比。 */
  function tipPosition(host) {
    return (point, params, dom, rect, size) => {
      const bounds = host.getBoundingClientRect();
      const scaleX = bounds.width / host.clientWidth || 1;
      const scaleY = bounds.height / host.clientHeight || 1;
      const [width, height] = size?.contentSize || [dom.offsetWidth, dom.offsetHeight];
      const left = (8 - bounds.left) / scaleX;
      const top = (8 - bounds.top) / scaleY;
      const right = (document.documentElement.clientWidth - 8 - bounds.left) / scaleX;
      const bottom = (document.documentElement.clientHeight - 8 - bounds.top) / scaleY;
      const gap = 14;
      const x = point[0] + gap + width <= right ? point[0] + gap : point[0] - width - gap;
      const y = point[1] - height / 2;
      return [Math.max(left, Math.min(x, right - width)), Math.max(top, Math.min(y, bottom - height))];
    };
  }

  /* 提示框统一入口：全站图表（总览环形 / 柱状、陆港占比 / 趋势、空港旅客 / 航线）
     只从这里取配置 —— 定位、配色、层级都在这一处，专题里不再各写一套。
     「悬浮窗必须在最前面」靠三件事，缺一件就会被裁掉或被隔壁面板盖住：
       1. z-index 抬到最高：提示框可以压住相邻面板；
       2. 宿主链上不能有 overflow 裁切（总览 .ov-panel 已放开）；
       3. 祖先面板不能留层叠上下文（motion.css 入场动画改成 backwards，结束后不留 filter / transform）。 */
  function tooltip(host) {
    return {
      position: tipPosition(host),
      backgroundColor: theme.color("chart-tip-bg"),
      borderColor: theme.color("chart-tip-border"),
      textStyle: { color: theme.color("chart-tip-text") },
      extraCssText: "z-index: 2147483000;",
      /* 悬停时那一条灰白底色（坐标轴指示带 / 指示线）一律不画：甲方 2026-12-11 明确「很丑，删掉」。
         提示框本身已经写明是哪一项，指示带没有额外信息，只会盖住柱子。
         type: "none" 只是不画，按轴触发的提示框照常工作。 */
      axisPointer: { type: "none" },
    };
  }

  /* 环形图中心的合计 + 单位必须落在内圈里 —— 甲方 2026-12-12「这些饼图所有字我都看不到了」。
     之前是写死百分比半径 + 固定字号，画布一小就把「亿美元」「人次」挤出圆外。
     现在：外圈 / 内圈按画布短边换算成像素，字号再按内圈直径逐档缩小（实测文字宽度，不猜）。
     titleSize 只是上限，实际显示由这里实测决定；版式层用 --ov-donut-title 控制上限。 */
  const donutLayouts = new Map();
  const donutMeasure = document.createElement("canvas").getContext("2d");
  const DONUT_FONT = '"Microsoft YaHei","PingFang SC","Source Han Sans SC",sans-serif';

  function fitDonutFont(total, unit, inner, cap) {
    /* 文字块是矩形：只看宽或高都不够，角上会顶到环上。
       用对角线判定 —— 对角线不超过内圈直径，字就整个落在圈里。 */
    const max = inner * 2 - 6;
    let size = cap;
    let subSize = Math.max(11, Math.round(cap * 0.6));
    for (;;) {
      donutMeasure.font = `600 ${size}px ${DONUT_FONT}`;
      const wide = donutMeasure.measureText(String(total ?? "")).width;
      donutMeasure.font = `400 ${subSize}px ${DONUT_FONT}`;
      const sub = donutMeasure.measureText(String(unit ?? "")).width;
      const width = Math.max(wide, sub);
      const height = size * 1.18 + 3 + (unit ? subSize * 1.18 : 0);
      if (Math.hypot(width, height) <= max || size <= 11) break;
      size -= 1;
      if (subSize > 11) subSize -= 1;
    }
    return { size, subSize };
  }

  function mountDonut(host, { data, colors, legend, total, unit, formatValue, radius = ["64%", "87%"], titleSize = 23 }) {
    const chart = echarts.init(host, null, { renderer: "svg" });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const escape = value => String(value).replace(/[&<>]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]);
    chart.setOption({
      color: colors, animation: !reduced, animationDuration: 420, animationDurationUpdate: 200,
      tooltip: {
        ...tooltip(host), trigger: "item",
        formatter: item => `${escape(item.name)}<br>${formatValue(item.value)} ${escape(item.data?.unit ?? unit)} · ${item.percent}%`,
      },
      title: {
        text: total, subtext: unit, left: "center", top: "middle", itemGap: 3,
        textStyle: { color: theme.color("chart-title"), fontSize: titleSize },
        subtextStyle: { color: theme.color("chart-axis"), fontSize: 12 },
      },
      series: [{
        type: "pie", radius, label: { show: false }, labelLine: { show: false },
        stillShowZeroSum: false, avoidLabelOverlap: true,
        emphasis: { scale: true, scaleSize: reduced ? 0 : 4, itemStyle: { shadowBlur: 10, shadowColor: theme.alpha("acc", 0.33) } },
        itemStyle: { borderColor: theme.color("chart-slice-border"), borderWidth: 1 }, data,
      }],
    });

    /* 按画布实际尺寸重排：半径换算成像素，中心文字缩到内圈里放得下为止。
       读的是 chart 里当前的标题文案，所以周期切换换了合计以后重排一次就够。 */
    const layout = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      const base = Math.min(width, height) / 2;
      const outer = base * (parseFloat(radius[1]) / 100);
      const inner = base * (parseFloat(radius[0]) / 100);
      const option = chart.getOption();
      const text = option.title?.[0]?.text ?? total;
      const sub = option.title?.[0]?.subtext ?? unit;
      const { size, subSize } = fitDonutFont(text, sub, inner, titleSize);
      chart.setOption({
        title: {
          text, subtext: sub,
          textStyle: { color: theme.color("chart-title"), fontSize: size },
          subtextStyle: { color: theme.color("chart-axis"), fontSize: subSize },
        },
        series: [{ radius: [inner, outer] }],
      });
    };
    layout();
    donutLayouts.set(host, layout);

    const events = new AbortController();
    const link = (index, active) => legend[index]?.classList.toggle("is-highlighted", active);
    chart.on("mouseover", ({ dataIndex }) => link(dataIndex, true));
    chart.on("mouseout", ({ dataIndex }) => link(dataIndex, false));
    legend.forEach((item, dataIndex) => {
      const select = active => {
        const item = { seriesIndex: 0, dataIndex };
        link(dataIndex, active);
        chart.dispatchAction({ ...item, type: active ? "highlight" : "downplay" });
        chart.dispatchAction({ ...item, type: active ? "showTip" : "hideTip" });
      };
      for (const name of ["mouseenter", "mouseleave", "focus", "blur"]) {
        item.addEventListener(name, () => select(name === "mouseenter" || name === "focus"), { signal: events.signal });
      }
    });
    /* 画布尺寸变了要重排：半径是按像素算的，不重排环会缩在画布一角 */
    const observer = new ResizeObserver(() => {
      chart.resize();
      layout();
    });
    observer.observe(host);
    return () => {
      observer.disconnect();
      events.abort();
      donutLayouts.delete(host);
      chart.dispose();
    };
  }

  /* 周期切换换了合计之后重排一次：中心文字要重新按新的数字缩放 */
  function refitDonut(host) {
    donutLayouts.get(host)?.();
  }

  return { mountDonut, refitDonut, tooltip };
})();

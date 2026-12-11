const chartTools = (() => {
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

  function tooltip(host) {
    return {
      position: tipPosition(host),
      backgroundColor: theme.color("chart-tip-bg"),
      borderColor: theme.color("chart-tip-border"),
      textStyle: { color: theme.color("chart-tip-text") },
    };
  }

  function mountDonut(host, { data, colors, legend, total, unit, formatValue, radius = ["64%", "87%"] }) {
    const chart = echarts.init(host, null, { renderer: "svg" });
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const escape = value => String(value).replace(/[&<>]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character]);
    chart.setOption({
      color: colors, animation: !reduced, animationDuration: 420, animationDurationUpdate: 200,
      tooltip: {
        ...tooltip(host), trigger: "item",
        formatter: item => `${escape(item.name)}<br>${formatValue(item.value)} ${unit} · ${item.percent}%`,
      },
      title: {
        text: total, subtext: unit, left: "center", top: "middle", itemGap: 3,
        textStyle: { color: theme.color("chart-title"), fontSize: 23 },
        subtextStyle: { color: theme.color("chart-axis"), fontSize: 12 },
      },
      series: [{
        type: "pie", radius, label: { show: false }, labelLine: { show: false },
        stillShowZeroSum: false, avoidLabelOverlap: true,
        emphasis: { scale: true, scaleSize: reduced ? 0 : 4, itemStyle: { shadowBlur: 10, shadowColor: theme.alpha("acc", 0.33) } },
        itemStyle: { borderColor: theme.color("chart-slice-border"), borderWidth: 1 }, data,
      }],
    });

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
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(host);
    return () => {
      observer.disconnect();
      events.abort();
      chart.dispose();
    };
  }

  return { mountDonut, tooltip };
})();

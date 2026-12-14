/* 主题色桥：把 CSS 变量暴露给 JS，供 ECharts 和 SVG 使用。
   图表颜色不写死，跟着 data-theme 走——切换 A / C 两版时图表自动换色。 */

const theme = (() => {
  /* 一次性读出全部 --x-rgb 三元组，返回 { 名称: "rgb(r g b)" } */
  function read() {
    const style = getComputedStyle(document.documentElement);
    const names = [
      "bg", "bg-deep", "bg-top", "fg", "muted", "dim", "head",
      "acc", "acc-soft", "acc-glow", "num", "num-acc",
      "blue", "green", "gold", "red",
      "panel", "panel-deep", "ink",
      "stage-glow", "stage-glow2", "grid",
      "chart-axis", "chart-axis-line", "chart-split",
      "chart-tip-bg", "chart-tip-border", "chart-tip-text",
      "chart-title", "chart-zoom-border", "chart-zoom-text",
      "chart-slice-border",
      "chart-in-from", "chart-in-to", "chart-out-from", "chart-out-to",
      "map-top", "map-side", "map-outline", "map-rim", "map-rim2",
      "map-pin", "map-origin", "map-beacon", "map-hover", "map-selected",
      "map-lane", "map-lane-active", "map-layer", "map-layer2",
      /* 总览县区地图色阶：热力插值在 JS 里做，必须能读到这两个端点 */
      "county-scale-from", "county-scale-to", "county-fill", "county-label",
      "county-hover", "county-glow",
    ];
    const out = {};
    for (const name of names) {
      const raw = style.getPropertyValue(`--${name}-rgb`).trim();
      if (raw) out[name] = raw.split(/\s+/).join(" ");
    }
    /* 分类色板按序号读，缺失的用主强调色兜底 */
    out.series = [];
    for (let i = 1; i <= 6; i++) {
      const raw = style.getPropertyValue(`--chart-series-${i}-rgb`).trim();
      out.series.push(raw ? raw.split(/\s+/).join(" ") : out.acc || "0 0 0");
    }
    return out;
  }

  let cache = null;

  return {
    /* 取 rgb 三元组字符串，如 "47 214 240" */
    rgb(name) {
      cache ||= read();
      return cache[name] || "0 0 0";
    },
    /* 取不透明色，如 "rgb(47, 214, 240)"
       用逗号写法：ECharts 5.4.1 解析不了空格的 rgb(47 214 240)，
       渐变柱在悬停做强调动画时会抛错（colorStops 插值拿不到颜色）。 */
    color(name) {
      return `rgb(${this.rgb(name).split(" ").join(", ")})`;
    },
    /* 取带透明度的色，如 "rgba(47, 214, 240, 0.4)" */
    alpha(name, a) {
      return `rgba(${this.rgb(name).split(" ").join(", ")}, ${a})`;
    },
    /* 取十六进制数，供 Three.js 材质用（0x184369 形式） */
    hex(name) {
      const [r, g, b] = this.rgb(name).split(" ").map(Number);
      return (r << 16) | (g << 8) | b;
    },
    /* 分类色板数组，供饼图等按序号取色 */
    palette() {
      cache ||= read();
      return cache.series.map((rgb) => `rgb(${rgb.split(" ").join(", ")})`);
    },
    /* 主题切换后调用，让下次读取重新取变量 */
    invalidate() {
      cache = null;
    },
    /* 监听主题变化，供图表重建 */
    onChange(handler) {
      addEventListener("qz-theme", () => {
        cache = null;
        handler();
      });
    },
  };
})();

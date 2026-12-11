/* 动效引擎：入场编排、数字滚动、切页过渡。
   不改业务逻辑，只在 screen.js 每次 render 之后调用 motion.enter()。 */
const motion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* 面板错峰序号：按视觉顺序（自上而下、自左而右）编号 */
  function stagger(root) {
    const nodes = root.querySelectorAll(
      ".panel, .port, .flow-scene, .air-scene, .petro-rail",
    );
    nodes.forEach((node, index) => {
      node.style.setProperty("--enter-i", Math.min(index, 14));
      node.querySelectorAll("tbody tr, .air-route-list li, .item, .split")
        .forEach((row, rowIndex) => {
          row.style.setProperty("--row-i", Math.min(rowIndex, 16));
        });
    });
  }

  /* 解析带千分位 / 小数 / 负号的数字片段 */
  const pattern = /-?[\d,]*\.?\d+/;
  function parse(text) {
    const match = text.match(pattern);
    if (!match) return null;
    const raw = match[0];
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value) || value === 0) return null;
    return {
      value,
      decimals: (raw.split(".")[1] || "").length,
      grouped: raw.includes(","),
      start: match.index,
      end: match.index + raw.length,
    };
  }

  function format(n, info) {
    const fixed = n.toFixed(info.decimals);
    if (!info.grouped) return fixed;
    const [int, dec] = fixed.split(".");
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return dec ? `${grouped}.${dec}` : grouped;
  }

  /* 滚动一个文本节点里的数字，结束后还原原文（避免精度漂移） */
  function countTextNode(textNode, owner, duration, delay) {
    const original = textNode.data;
    const info = parse(original);
    if (!info) return;
    if (owner.dataset.counted) return;
    owner.dataset.counted = "1";

    const t0 = performance.now() + delay;
    let started = false;
    function frame(now) {
      if (now < t0) {
        requestAnimationFrame(frame);
        return;
      }
      if (!started) {
        started = true;
        owner.setAttribute("data-counting", "");
      }
      const p = Math.min(1, (now - t0) / duration);
      textNode.data =
        original.slice(0, info.start) +
        format(info.value * easeOut(p), info) +
        original.slice(info.end);
      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        textNode.data = original;
        owner.removeAttribute("data-counting");
      }
    }
    requestAnimationFrame(frame);
  }

  /* 找出所有"大数字"并滚动；单位（small / em）保持不动 */
  const numberSelectors = [
    ".metrics strong",
    ".air-stats dd",
    ".air-risk dd",
    ".air-daily dd",
    ".air-device-summary dd",
    ".petro-kpis strong",
    ".county-value strong",
    ".overview-modules dd",
    ".flow-selection output",
  ];
  function countNumbers(root) {
    if (reduced) return;
    root.querySelectorAll(numberSelectors.join(",")).forEach((node) => {
      const target = node.firstChild;
      if (!target || target.nodeType !== Node.TEXT_NODE) return;
      const index = Number(node.closest("[style*='--enter-i']")?.style.getPropertyValue("--enter-i") || 0);
      countTextNode(target, node, 900, 160 + index * 60);
    });
  }

  /* 每次 render 后调用 */
  function enter(root = document) {
    stagger(root);
    countNumbers(root);
  }

  /* 切页：先淡出，再让 screen.js 换内容 */
  function leave(content) {
    if (reduced) return Promise.resolve();
    content.classList.add("is-leaving");
    return new Promise((resolve) => setTimeout(resolve, 170));
  }

  return { enter, leave, stagger, countNumbers, reduced };
})();

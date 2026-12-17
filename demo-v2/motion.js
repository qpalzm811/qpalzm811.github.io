/* 动效引擎：入场编排、数字滚动、切页过渡。
   不改业务逻辑，只在 screen.js 每次 render 之后调用 motion.enter()。 */
const motion = (() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const frame = '<span class="frame-light" aria-hidden="true"></span>';
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // 复用各版顶栏的路径，底线常驻，高光从标题两侧向外走。
  for (const wing of document.querySelectorAll('.ov-wings > path')) {
    const light = wing.cloneNode(false);
    light.classList.add('wing-light');
    light.setAttribute('pathLength', '100');
    wing.after(light);
  }

  // 局部联动直接显示终值；连续选择时只保留最后一次反馈。
  function reveal(element) {
    if (!element || preference.matches) return;
    for (const effect of element.getAnimations()) {
      if (effect.id === 'local-reveal') effect.cancel();
    }
    element.animate([
      { opacity: .64, transform: 'translateY(4px)' },
      { opacity: 1, transform: 'none' },
    ], { id: 'local-reveal', duration: 260, easing: 'cubic-bezier(.22,.7,.26,1)' });
  }

  /* 面板错峰序号：按视觉顺序（自上而下、自左而右）编号 */
  function stagger(root) {
    const nodes = root.querySelectorAll(
      ".panel, .port, .flow-scene, .air-scene, .petro-rail",
    );
    nodes.forEach((node, index) => {
      node.style.setProperty("--enter-i", Math.min(index, 14));
      node.querySelectorAll("tbody tr, .air-route-list li, .land-stat, .item, .split")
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

  /* 数字滚动：所有任务共用一个 requestAnimationFrame 循环。
     以前每个数字各起一个 rAF，总览页几十个数字就是几十个循环并发跑；
     合成一个之后每帧只调度一次，调度开销小很多。 */
  const jobs = new Set();
  let looping = false;

  function tick(now) {
    for (const job of jobs) {
      if (now < job.t0) continue;
      if (!job.started) {
        job.started = true;
        job.owner.setAttribute("data-counting", "");
      }
      const p = Math.min(1, (now - job.t0) / job.duration);
      if (p < 1) {
        job.node.data =
          job.original.slice(0, job.info.start) +
          format(job.info.value * easeOut(p), job.info) +
          job.original.slice(job.info.end);
        continue;
      }
      /* 结束后还原原文，避免累计精度漂移 */
      job.node.data = job.original;
      job.owner.removeAttribute("data-counting");
      jobs.delete(job);
    }
    if (jobs.size) {
      requestAnimationFrame(tick);
    } else {
      looping = false;
    }
  }

  function schedule(job) {
    jobs.add(job);
    if (!looping) {
      looping = true;
      requestAnimationFrame(tick);
    }
  }

  /* 找出所有标了 data-count 的"大数字"并滚动；单位（small / em）保持不动。
     模板里加 data-count 就会滚，不用再维护一串类名选择器——新增数字位置漏改就静默不滚。 */
  function countNumbers(root) {
    if (preference.matches) return;
    root.querySelectorAll("[data-count]").forEach((owner) => {
      const node = owner.firstChild;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      if (owner.dataset.counted) return;
      const original = node.data;
      const info = parse(original);
      if (!info) return;
      owner.dataset.counted = "1";
      const index = Number(owner.closest("[style*='--enter-i']")?.style.getPropertyValue("--enter-i") || 0);
      schedule({ node, owner, original, info, duration: 900, t0: performance.now() + 160 + index * 60, started: false });
    });
  }

  /* 每次 render 后调用 */
  function enter(root = document) {
    stagger(root);
    countNumbers(root);
  }

  /* 切页：先淡出，再让 screen.js 换内容 */
  function leave(content) {
    if (preference.matches) return Promise.resolve();
    content.classList.add("is-leaving");
    return new Promise((resolve) => setTimeout(resolve, 170));
  }

  return { frame, enter, leave, stagger, countNumbers, reveal, get reduced() { return preference.matches; } };
})();

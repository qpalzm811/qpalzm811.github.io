const viewport = (() => {
  const narrow = matchMedia("(max-width: 1000px)");
  const parameters = new URLSearchParams(location.search);
  const isPreview = parameters.has("preview");
  const forcedTheme = parameters.get("theme");

  function sizeStage() {
    const stage = document.documentElement.style;
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const ratio = Math.min(2.2, Math.max(1.6, width / height));
    const stageHeight = 1920 / ratio;
    stage.setProperty("--stage-h", `${stageHeight}px`);
    stage.setProperty("--scale", narrow.matches ? 1 : Math.min(width / 1920, height / stageHeight));
  }

  function bindPreview() {
    const trigger = document.getElementById("preview");
    if (isPreview) {
      trigger.hidden = true;
      return;
    }
    const dialog = document.getElementById("viewport-preview");
    const selector = document.getElementById("viewport-size");
    const area = dialog.querySelector(".viewport-frame-area");
    const box = dialog.querySelector(".viewport-frame-box");
    const frame = dialog.querySelector("iframe");

    function fitFrame() {
      if (!dialog.open) return;
      const [width, height] = selector.value.split("x").map(Number);
      const scale = Math.min(1, (area.clientWidth - 16) / width, (area.clientHeight - 16) / height);
      box.style.width = `${width * scale}px`;
      box.style.height = `${height * scale}px`;
      frame.style.width = `${width}px`;
      frame.style.height = `${height}px`;
      frame.style.transform = `scale(${scale})`;
    }

    const observer = new ResizeObserver(fitFrame);
    trigger.addEventListener("click", () => {
      const url = new URL(location.href);
      url.searchParams.set("preview", "1");
      url.searchParams.set("theme", document.documentElement.dataset.theme);
      frame.src = url.href;
      dialog.showModal();
      fitFrame();
      observer.observe(area);
    });
    dialog.addEventListener("close", () => {
      observer.disconnect();
      frame.removeAttribute("src");
    });
    selector.addEventListener("change", fitFrame);
  }

  function start() {
    addEventListener("resize", sizeStage);
    sizeStage();
    bindPreview();
  }

  return { start, isPreview, forcedTheme };
})();

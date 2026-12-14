const playSceneEntry = (draw) => {
  const duration = 1450;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let progress = motion.matches ? 1 : 0;
  let start, frame;

  const redraw = () => draw(1 - (1 - progress) ** 3, progress);
  const stop = () => {
    cancelAnimationFrame(frame);
    motion.removeEventListener("change", finish);
  };
  const finish = () => {
    stop();
    progress = 1;
    redraw();
  };
  const tick = (now) => {
    progress = Math.max(0, (now - start) / duration);
    if (progress >= 1) {
      finish();
      return;
    }
    redraw();
    frame = requestAnimationFrame(tick);
  };

  redraw();
  if (progress < 1) {
    start = performance.now();
    motion.addEventListener("change", finish);
    frame = requestAnimationFrame(tick);
  }
  return { redraw, dispose: stop };
};

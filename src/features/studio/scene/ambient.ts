// Scene time never seeks, reverses, or speeds up with the operation timeline.
// Limit idle paints to 24 fps and leave active frames to the transition driver.
export function ambientClock(
  host: HTMLElement,
  motion: MediaQueryList,
  paintIdle: () => void,
) {
  let visible = false;
  let frame = 0;
  let elapsed = 0;
  let previous = 0;
  let lastPaint = 0;

  function tick(stamp: number) {
    elapsed += Math.max(0, Math.min(100, stamp - previous));
    previous = stamp;
    frame = requestAnimationFrame(tick);
    if (stamp - lastPaint >= 1000 / 24) {
      lastPaint = stamp;
      paintIdle();
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !motion.matches && !document.hidden) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  });
  observer.observe(host);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  return {
    get seconds() {
      return motion.matches ? 0 : elapsed / 1000;
    },
    dispose() {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      cancelAnimationFrame(frame);
    },
  };
}

import type { Snapshot } from "../liveSnapshot";
import { aqua, createArt, hot, pearl, spectrum, V as vector } from "./art";
import { bindCamera } from "./camera";
import { createCanvasArt } from "./canvas";

export function liveStage(
  host: HTMLElement,
  fail: () => void,
  onCamera?: (adjusted: boolean) => void,
) {
  let art = createArt(host);
  let current: Snapshot | undefined, focus: string | undefined;
  let previous = new Map<string, Snapshot["marks"][number]>();
  let frame = 0;
  let released = false;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = () => art.renderer.domElement as HTMLCanvasElement;
  let progress = 1;
  const camera = onCamera
    ? bindCamera(host, motion, () => draw(progress), onCamera, true)
    : undefined;
  function draw(fraction = 1) {
    progress = fraction;
    if (released || !current || !host.clientWidth || !host.clientHeight) return;
    const { kind, marks, edges, width, height } = current;
    const matrix = kind === "matrix",
      array = kind === "array";
    const span = Math.max(
      width,
      (height * host.clientWidth) / host.clientHeight,
    );
    art.begin(
      matrix ? 2 : array ? 0 : 1,
      0,
      matrix ? 0.48 : array ? 2 : (height - 1) / 2,
      0,
      (matrix ? -0.69 : array ? -0.13 : 0.035) + (camera?.pose.turn ?? 0),
      Math.max(
        0.04,
        Math.min(
          1.43,
          (matrix ? 0.82 : array ? 0.43 : 0.15) + (camera?.pose.lift ?? 0),
        ),
      ),
      span / (camera?.pose.zoom ?? 1),
      camera?.pose.panX ?? 0,
      camera?.pose.panY ?? 0,
      0,
      0,
    );
    // Graph labels use a screen-space minimum so tolls remain legible on phones.
    const graphLabel =
      kind === "graph"
        ? Math.min(2.4, Math.max(1.38, (span * 44) / host.clientWidth))
        : 0;
    const positions = new Map<string, ReturnType<typeof vector>>();
    for (const mark of marks) {
      const from = previous.get(mark.id) ?? mark;
      const point = vector(from.x, from.y, from.z).lerp(
        vector(mark.x, mark.y, mark.z),
        fraction,
      );
      positions.set(mark.id, point);
      const active = focus === mark.id;
      const color = active ? hot : spectrum(mark.level);
      const { size } = mark;
      if (matrix || array) {
        art.blocks.put(
          point.x,
          point.y / 2,
          point.z,
          size,
          point.y,
          size,
          0,
          color,
          2,
          active ? 0.8 : 0,
        );
        if (active) art.light(point.x, point.y, point.z, 1.3, hot, 1);
      } else {
        art.balls.put(
          point.x,
          point.y,
          point.z,
          size,
          size,
          size,
          0,
          color,
          1,
          active ? 0.7 : 0.06,
        );
        art.light(point.x, point.y, point.z, size * 2.7, color, 0.58);
        art.label(
          point.x,
          point.y,
          point.z,
          mark.value,
          graphLabel || size,
          mark.id,
        );
      }
    }
    for (const { from, to, label, highlighted, directed } of edges) {
      const start = positions.get(from),
        end = positions.get(to);
      if (!start || !end) continue;
      const color =
        highlighted === true
          ? pearl
          : highlighted === false
            ? [0.26, 0.42, 0.64]
            : focus === from || focus === to
              ? pearl
              : aqua;
      art.line(start, end, color, highlighted === false ? 0.46 : 0.85);
      if (directed) {
        const direction = end.clone().sub(start).normalize();
        const tip = end.clone().addScaledVector(direction, -0.72);
        const normal = vector(-direction.y, direction.x, 0).normalize();
        for (const side of [-1, 1]) {
          const wing = tip
            .clone()
            .addScaledVector(direction, -0.35)
            .addScaledVector(normal, 0.19 * side);
          art.line(wing, tip, color, 1);
        }
      }
      for (let i = 1; highlighted !== false && i < 20; i++) {
        const point = start.clone().lerp(end, i / 20);
        art.light(point.x, point.y, point.z, 0.22, color, 0.2);
      }
      if (label) {
        const point = start.clone().lerp(end, 0.58);
        art.label(
          point.x,
          point.y + (graphLabel ? graphLabel * 0.28 : 0.13),
          point.z,
          label === "next" ? "›" : label,
          graphLabel || 0.55,
          from + ":" + to + ":" + label,
        );
      }
    }
    art.render();
  }
  function resize() {
    cancelAnimationFrame(frame);
    if (!host.clientWidth || !host.clientHeight) return;
    art.resize(
      host.clientWidth,
      host.clientHeight,
      Math.min(devicePixelRatio, 1.5),
    );
    draw();
  }
  function lose(event: Event) {
    event.preventDefault();
    cancelAnimationFrame(frame);
    canvas().removeEventListener("webglcontextlost", lose);
    art.dispose();
    try {
      art = createCanvasArt(host);
      resize();
    } catch {
      fail();
    }
  }
  canvas().addEventListener("webglcontextlost", lose);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    resetView: camera?.reset,
    update(snapshot: Snapshot, nodeId?: string) {
      cancelAnimationFrame(frame);
      const animate =
        current?.kind === snapshot.kind && !motion.matches && !document.hidden;
      previous = new Map(current?.marks.map((mark) => [mark.id, mark]));
      current = snapshot;
      focus = nodeId;
      if (!animate) {
        draw();
        return;
      }
      const start = performance.now();
      const tick = (stamp: number) => {
        const fraction = Math.min(1, Math.max(0, (stamp - start) / 85));
        draw(fraction * fraction * (3 - 2 * fraction));
        if (fraction < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
    dispose() {
      released = true;
      camera?.dispose();
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas().removeEventListener("webglcontextlost", lose);
      art.dispose();
    },
  };
}

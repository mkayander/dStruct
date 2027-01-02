import {
  type ObservationView,
  sampleScene,
} from "#/features/visualization/transition";

import type { Snapshot } from "../liveSnapshot";
import { networkElevation } from "../networkSnapshot";
import { ambientClock } from "./ambient";
import { aqua, createArt, hot, pearl, spectrum, V as vector } from "./art";
import { bindCamera } from "./camera";
import { createCanvasArt } from "./canvas";
import { liveBars } from "./draw";
import { drawNetwork } from "./network";

export function liveStage(
  host: HTMLElement,
  fail: () => void,
  onCamera?: (adjusted: boolean) => void,
  dedicated = true,
) {
  let art = createArt(host);
  let current: Snapshot | undefined, focus: string | undefined;
  let observation: ObservationView | undefined;
  let widthPx = 0,
    heightPx = 0;
  let priorNetwork: Snapshot | undefined;
  let priorFocus: string | undefined;
  let previous = new Map<string, Snapshot["marks"][number]>();
  let frame = 0;
  let released = false;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = () => art.renderer.domElement as HTMLCanvasElement;
  let progress = 1;
  const ambient = ambientClock(host, motion, () => {
    if (progress === 1) draw();
  });
  const camera = onCamera
    ? bindCamera(host, motion, () => draw(progress), onCamera, dedicated)
    : undefined;
  function draw(fraction = 1) {
    progress = fraction;
    if (released || !current || !widthPx || !heightPx) return;
    const change = observation?.change;
    const { kind, marks, edges, width, height, network, linear } = change
      ? sampleScene(current, change, fraction)
      : current;
    const matrix = kind === "matrix",
      array = kind === "array";
    const aspect = widthPx / heightPx;
    const stretch =
      array && !linear
        ? 1 + Math.max(0, Math.min(1, (1.57 - aspect) / 0.54)) * 0.59
        : 1;
    const span =
      array && !linear
        ? Math.max(16.8, 8.92 * stretch * aspect)
        : Math.max(width, height * aspect);
    const azimuth =
      (matrix ? -0.69 : array ? -0.13 : network ? 0 : 0.035) +
      (camera?.pose.turn ?? 0);
    if (observation) observation.azimuth.current = azimuth;
    art.begin(
      matrix ? 2 : array ? 0 : 1,
      0,
      matrix
        ? 0.48
        : array
          ? linear
            ? 2.54
            : 1.99 + (stretch - 1) * 2.1
          : network
            ? 4
            : (height - 1) / 2,
      array ? -0.53 : 0,
      azimuth,
      Math.max(
        0.04,
        Math.min(
          1.43,
          (matrix ? 0.82 : array ? 0.43 : network ? networkElevation : 0.15) +
            (camera?.pose.lift ?? 0),
        ),
      ),
      span / (camera?.pose.zoom ?? 1),
      camera?.pose.panX ?? 0,
      camera?.pose.panY ?? 0,
      ambient.seconds,
      0,
    );
    if (array) {
      liveBars(
        art,
        marks,
        previous,
        focus,
        observation
          ? fraction < 1
            ? change?.exchange?.[1]
            : undefined
          : priorFocus,
        fraction,
        ambient.seconds,
        motion.matches,
        stretch,
        linear,
        change?.writes,
      );
      render();
      return;
    }
    // Graph labels use a screen-space minimum so tolls remain legible on phones.
    const graphLabel =
      kind === "graph"
        ? Math.min(2.4, Math.max(1.38, (span * 44) / widthPx))
        : 0;
    if (network) {
      drawNetwork(
        art,
        current,
        priorNetwork,
        focus,
        priorFocus,
        fraction,
        ambient.seconds,
        graphLabel,
      );
      render();
      return;
    }
    const positions = new Map<string, ReturnType<typeof vector>>();
    for (const mark of marks) {
      const from = previous.get(mark.id) ?? mark;
      const point = vector(from.x, from.y, from.z).lerp(
        vector(mark.x, mark.y, mark.z),
        fraction,
      );
      if (!matrix && !motion.matches)
        point.y += 0.04 * Math.sin(ambient.seconds * 1.42 + mark.level * 15);
      positions.set(mark.id, point);
      const active =
        focus === mark.id ||
        change?.writes.includes(mark.id) ||
        change?.added.includes(mark.id);
      const color = active ? hot : spectrum(mark.level);
      const { size } = mark;
      if (matrix) {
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
        const glow = motion.matches
          ? 0.58
          : 0.58 + 0.12 * Math.sin(ambient.seconds * 2 + mark.level * 6);
        art.light(point.x, point.y, point.z, size * 2.7, color, glow);
        art.light(
          point.x,
          point.y,
          point.z,
          size * 4.4,
          color,
          active ? 0.34 : 0.14,
        );
        art.light(point.x, 0.035, point.z, 2.1, color, 0.2);
        if (mark.label)
          art.label(
            point.x,
            point.y - 0.94,
            point.z,
            mark.label,
            1.38,
            "key:" + mark.id,
          );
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
    for (const { from, to, label, directed, highlighted } of edges) {
      const start = positions.get(from),
        end = positions.get(to);
      if (!start || !end) continue;
      const color = highlighted
        ? hot
        : focus === from || focus === to
          ? pearl
          : aqua;
      // Opposite directed edges use separate lanes. The line and pulse
      // share the same endpoints even while nodes move or the user orbits.
      const direction = end.clone().sub(start).normalize();
      const normal = vector(-direction.y, direction.x, 0).normalize();
      const offset =
        directed && edges.some((edge) => edge.from === to && edge.to === from)
          ? 0.23
          : 0;
      const origin = start.clone().addScaledVector(normal, offset);
      const target = end.clone().addScaledVector(normal, offset);
      art.line(origin, target, color, 0.85);
      if (highlighted) {
        const rail = normal.clone().multiplyScalar(0.09);
        art.line(origin.clone().add(rail), target.clone().add(rail), color, 1);
      }
      if (directed) {
        const tip = target.clone().addScaledVector(direction, -0.69);
        for (const side of [-1, 1]) {
          const wing = tip
            .clone()
            .addScaledVector(direction, -0.28)
            .addScaledVector(normal, side * 0.18);
          art.line(wing, tip, pearl, 1);
        }
      }
      for (let i = 1; i < 20; i++) {
        const point = origin.clone().lerp(target, i / 20);
        art.light(point.x, point.y, point.z, 0.22, color, 0.2);
      }
      if (!motion.matches) {
        const phase =
          change?.connected.some(
            (edge) => edge.from === from && edge.to === to,
          ) && fraction < 1
            ? Math.max(0, 2 * fraction - 1)
            : (ambient.seconds * 0.54 + origin.x * 0.1 + 10) % 1;
        const spark = origin.clone().lerp(target, phase);
        art.light(spark.x, spark.y, spark.z, 0.22, pearl, 1.5, 1);
        art.light(spark.x, spark.y, spark.z, 0.86, color, 0.74);
      }
      if (label) {
        const point = origin.clone().lerp(target, 0.58);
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
    render();
  }
  function render() {
    art.render();
    if (
      observation &&
      progress === 1 &&
      canvas().dataset.renderedCursor !== String(observation.cursor)
    )
      canvas().dataset.renderedCursor = String(observation.cursor);
  }
  function resize() {
    cancelAnimationFrame(frame);
    widthPx = host.clientWidth;
    heightPx = host.clientHeight;
    if (!widthPx || !heightPx) return;
    art.resize(widthPx, heightPx, Math.min(devicePixelRatio, 1.5));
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
    suspend() {
      cancelAnimationFrame(frame);
      camera?.stop();
      current = undefined;
      previous.clear();
      observation = undefined;
      canvas().remove();
    },
    update(snapshot: Snapshot, nodeId?: string, next?: ObservationView) {
      cancelAnimationFrame(frame);
      if (canvas().parentElement !== host) {
        host.append(canvas());
        resize();
      }
      const animate =
        (next
          ? !!next.change &&
            !next.scrub &&
            observation !== undefined &&
            next.cursor !== observation.cursor
          : current?.kind === snapshot.kind) &&
        !motion.matches &&
        !document.hidden;
      if (!observation && next?.azimuth.saved)
        camera?.restore(next.azimuth.saved);
      observation = next;
      previous = new Map(
        !next && current?.kind === snapshot.kind
          ? current.marks.map((mark) => [mark.id, mark])
          : [],
      );
      priorNetwork = current?.network ? current : undefined;
      if (snapshot.network || focus !== nodeId) priorFocus = focus;
      current = snapshot;
      focus = nodeId;
      if (!animate) {
        draw();
        return;
      }
      progress = 0;
      const start = performance.now();
      const duration = snapshot.network ? 340 : next ? 210 : 85;
      const tick = (stamp: number) => {
        // The motion preference can change while a step is in flight.
        if (motion.matches) {
          draw();
          return;
        }
        const fraction = Math.min(1, Math.max(0, (stamp - start) / duration));
        draw(fraction * fraction * (3 - 2 * fraction));
        if (fraction < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    },
    dispose() {
      released = true;
      ambient.dispose();
      camera?.dispose();
      if (camera && observation) observation.azimuth.saved = { ...camera.pose };
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas().removeEventListener("webglcontextlost", lose);
      art.dispose();
    },
  };
}

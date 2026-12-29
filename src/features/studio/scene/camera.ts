const home = { turn: 0, lift: 0, zoom: 1, panX: 0, panY: 0 };
export type Pose = typeof home;
type Point = { clientX: number; clientY: number };
const limit = (value: number, bound: number) =>
  Math.max(-bound, Math.min(bound, value));
const distance = (first: Point, second: Point) =>
  Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);

// Keep input on the stable host so a replaced GPU canvas retains its camera.
export function bindCamera(
  host: HTMLElement,
  motion: MediaQueryList,
  redraw: () => void,
  changed: (adjusted: boolean) => void,
  dedicated = false,
) {
  const capturesView = () => dedicated || !!host.closest('[data-focus="true"]');
  const events = new AbortController();
  const options = { signal: events.signal };
  const pointers = new Map<number, PointerEvent>();
  const pose = { ...home };
  const target = { ...home };
  const axes = Object.keys(home) as (keyof Pose)[];
  let frame = 0,
    previous = 0,
    adjusted = false;
  let tap: PointerEvent | undefined, down: PointerEvent | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    Object.assign(pose, target);
    pointers.clear();
    tap = down = undefined;
  }
  // Damped follow gives a short, frame-rate independent glide after release.
  function update(time: number) {
    const amount = motion.matches
      ? 1
      : 1 - Math.exp(-Math.max(0, time - previous) / 48);
    previous = time;
    let moving = false;
    for (const axis of axes) {
      const offset = target[axis] - pose[axis];
      if (amount === 1 || Math.abs(offset) < 0.00015) pose[axis] = target[axis];
      else {
        pose[axis] += offset * amount;
        moving = true;
      }
    }
    frame = moving ? requestAnimationFrame(update) : 0;
    redraw();
  }
  function schedule(modified = true) {
    if (adjusted !== modified) {
      adjusted = modified;
      changed(adjusted);
    }
    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(update);
    }
  }
  function reset() {
    // Return by the shortest arc even after several full revolutions.
    pose.turn = Math.atan2(Math.sin(pose.turn), Math.cos(pose.turn));
    Object.assign(target, home);
    schedule(false);
  }
  function pan(dx: number, dy: number) {
    target.panX = limit(target.panX + dx, 0.46);
    target.panY = limit(target.panY + dy, 0.46);
  }
  function orbit(dx: number, dy: number) {
    target.turn -= dx * 3.6;
    target.lift = limit(target.lift + dy * 1.6, 1);
  }
  function zoom(ratio: number, anchor?: Point) {
    const value = Math.min(2.6, Math.max(0.6, target.zoom * ratio));
    const rect = host.getBoundingClientRect();
    const offsetX = anchor
      ? (anchor.clientX - rect.left) / rect.width - 0.5
      : 0;
    const offsetY = anchor
      ? (anchor.clientY - rect.top) / rect.height - 0.5
      : 0;
    // Keep the point between the fingers anchored as the span changes.
    pan(
      (target.panX - offsetX) * (value / target.zoom - 1),
      (target.panY - offsetY) * (value / target.zoom - 1),
    );
    target.zoom = value;
  }
  function start(event: PointerEvent) {
    if (event.button !== 0 || pointers.size >= 2) return;
    host.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    down = pointers.size === 1 ? event : undefined;
    if (!down) tap = undefined;
  }
  function move(event: PointerEvent) {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    if (down) {
      if (distance(down, event) < 5) return;
      if (
        event.pointerType === "touch" &&
        !capturesView() &&
        Math.abs(event.clientY - down.clientY) >
          Math.abs(event.clientX - down.clientX)
      )
        return;
      down = tap = undefined;
    }
    const dx = (event.clientX - before.clientX) / host.clientWidth;
    const dy = (event.clientY - before.clientY) / host.clientHeight;
    pointers.set(event.pointerId, event);
    const other = Array.from(pointers.values()).find(
      (point) => point.pointerId !== event.pointerId,
    );
    if (other) {
      const center = {
        clientX: (before.clientX + other.clientX) / 2,
        clientY: (before.clientY + other.clientY) / 2,
      };
      zoom(
        Math.max(12, distance(event, other)) /
          Math.max(12, distance(before, other)),
        center,
      );
      pan(dx / 2, dy / 2);
    } else if (event.shiftKey) pan(dx, dy);
    else orbit(dx, dy);
    schedule();
  }
  function end(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return;
    if (
      event.type === "pointerup" &&
      down &&
      event.timeStamp - down.timeStamp < 350 &&
      distance(event, down) < 5
    ) {
      if (
        tap &&
        event.timeStamp - tap.timeStamp < 330 &&
        distance(event, tap) < 24
      ) {
        reset();
        tap = undefined;
      } else tap = event;
    } else tap = undefined;
    down = undefined;
  }
  function wheel(event: WheelEvent) {
    if (!capturesView() || event.ctrlKey) return;
    event.preventDefault();
    zoom(
      Math.exp(-limit(event.deltaY * (event.deltaMode ? 16 : 1), 200) * 0.0016),
      event,
    );
    schedule();
  }
  function keyboard(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const drag = event.shiftKey ? pan : orbit;
    switch (event.key) {
      case "ArrowLeft":
        drag(-0.05, 0);
        break;
      case "ArrowRight":
        drag(0.05, 0);
        break;
      case "ArrowUp":
        drag(0, -0.05);
        break;
      case "ArrowDown":
        drag(0, 0.05);
        break;
      case "+":
      case "=":
        zoom(1.15);
        break;
      case "-":
        zoom(1 / 1.15);
        break;
      case "Home":
        event.preventDefault();
        reset();
        return;
      default:
        return;
    }
    event.preventDefault();
    schedule();
  }
  host.addEventListener("pointerdown", start, options);
  host.addEventListener("pointermove", move, options);
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const)
    host.addEventListener(name, end, options);
  // Claim the dedicated viewer's drag from the start. Otherwise Chromium
  // can treat it as a fling and swallow the next button tap (e.g. Reset).
  // Inline, reserve only pinches so one finger can still scroll the page.
  host.addEventListener(
    "touchstart",
    (event) => {
      if ((dedicated || event.touches.length === 2) && event.cancelable)
        event.preventDefault();
    },
    { ...options, passive: false },
  );
  host.addEventListener("wheel", wheel, { ...options, passive: false });
  host.addEventListener("keydown", keyboard, options);
  return {
    pose,
    restore(saved: Pose) {
      Object.assign(target, saved);
      Object.assign(pose, saved);
      adjusted = axes.some((axis) => saved[axis] !== home[axis]);
      changed(adjusted);
    },
    reset,
    stop,
    dispose() {
      events.abort();
      stop();
    },
  };
}

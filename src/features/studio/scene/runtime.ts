import { ambientClock } from "./ambient";
import { createArt } from "./art";
import { bindCamera } from "./camera";
import { createCanvasArt } from "./canvas";
import { createCuePlayer } from "./cuePlayer";
import { paint } from "./draw";
import { sceneAzimuth } from "./math";
import {
  setSoundEnabled,
  soundEnabled,
  subscribeToSound,
} from "./soundPreference";
import {
  type Cue,
  lookup,
  type Recording,
  type VariableUpdate,
} from "./traces";

export type StageState = {
  step: number;
  playing: boolean;
  sound: boolean;
  fallback: boolean;
};
export type RangeInspection = {
  frame: VariableUpdate["frame"];
  caller?: number;
};
export type Stage = ReturnType<typeof mountStage>;

export function mountStage(
  host: HTMLElement,
  trace: Recording,
  initial: number,
  intro: boolean,
  notify: (state: StageState) => void,
  onCamera: (adjusted: boolean) => void,
) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let art = createArt(host);
  let at = trace.steps[initial]?.t ?? 0;
  let frame = 0,
    previous = 0,
    speed = 1,
    lastStep = -1;
  let inspection: RangeInspection | undefined;
  let playing = false,
    visible = false,
    disposed = false,
    sound = soundEnabled();
  let preview = intro && !motion.matches && initial === 0;
  // The controls track the requested operation. Only the renderer needs the
  // fractional position, including when a second tap reverses a move.
  let transition:
    | { index: number; from: number; progress: number; duration: number }
    | undefined;
  const player = createCuePlayer();
  const { silence, unlock } = player;
  const canvas = () => art.renderer.domElement as HTMLCanvasElement;
  const status = () => {
    lastStep = transition?.index ?? lookup(trace, at).idx;
    notify({
      step: lastStep,
      playing,
      sound,
      fallback: canvas().dataset.renderer === "canvas",
    });
  };
  const unsubscribe = subscribeToSound((enabled) => {
    sound = enabled;
    if (!enabled) silence();
    status();
  });

  function resumeSound() {
    if (sound)
      void unlock().catch(() => {
        if (!disposed) setSoundEnabled(false);
      });
  }
  let width = 0,
    height = 0;
  let autoOrbit = true;
  let drift = 0;
  const ambient = ambientClock(host, motion, () => {
    if (!playing && !transition) draw();
  });
  const camera = bindCamera(
    host,
    motion,
    () => {
      if ((!playing && !transition) || motion.matches) draw(true);
    },
    (adjusted) => {
      if (adjusted) autoOrbit = false;
      else drift = 0;
      onCamera(adjusted);
    },
  );
  const azimuth = () => sceneAzimuth(trace.mode, camera.pose.turn + drift);
  function draw(force = false) {
    if (!width || !height || disposed) return;
    const cursor = lookup(trace, at);
    if (force || !motion.matches || cursor.idx !== lastStep || !playing) {
      if (autoOrbit) drift = 0.055 * Math.sin(ambient.seconds * 0.62);
      paint(art, trace, cursor, {
        clock: ambient.seconds,
        mode: trace.mode,
        w: width,
        h: height,
        panel: 0,
        top: 0,
        bottom: 0,
        portrait: width / height < 1.38,
        ...camera.pose,
        turn: camera.pose.turn + drift,
        reduced: motion.matches,
        inspection,
      });
    }
    if ((transition?.index ?? cursor.idx) !== lastStep) status();
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    art.resize(
      width,
      height,
      Math.min(devicePixelRatio, 1.65, Math.sqrt(1500000 / (width * height))),
    );
    lastStep = -1;
    draw();
    if (canvas().dataset.renderer === "webgl2")
      canvas().dataset.webglReady = "true";
  }
  function stopClock() {
    playing = false;
    cancelAnimationFrame(frame);
    silence();
    transition = undefined;
  }
  function pause() {
    const target = transition?.index;
    stopClock();
    if (target !== undefined) {
      at = trace.steps[target]!.t;
      draw();
    }
    status();
  }
  function tick(stamp: number) {
    if (disposed || (!playing && !transition)) return;
    const elapsed = Math.max(0, Math.min(100, stamp - previous));
    previous = stamp;
    if (transition) {
      // Read the same geometry in either direction. A slow frame should
      // never consume an entire swap, even at the highest playback speed.
      transition.progress += Math.min(
        0.25,
        (elapsed * speed) / transition.duration,
      );
      const { from, index, progress } = transition;
      if (progress >= 1) {
        at = trace.steps[index]!.t;
        transition = undefined;
      } else {
        const position = from + (index - from) * progress;
        const lower = Math.min(Math.floor(position), trace.steps.length - 1);
        const operation = trace.steps[lower]!;
        at = operation.t + operation.d * (position - lower);
      }
      draw();
      if (transition) frame = requestAnimationFrame(tick);
      return;
    }
    const before = at;
    const end = preview ? (trace.steps[1]?.t ?? trace.time) : trace.time;
    at = Math.min(end, at + (elapsed * (preview ? 0.25 : speed)) / 1000);
    if (sound && !preview)
      for (const cue of trace.sounds)
        if (cue.t >= before && cue.t < at) player.playCue(cue, azimuth());
    if (at >= end) {
      preview = false;
      pause();
      draw();
      return;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function start() {
    if (!visible || document.hidden || playing) return;
    player.cancelScrub();
    if (transition) stopClock();
    if (at >= trace.time) at = 0;
    previous = performance.now();
    playing = true;
    status();
    frame = requestAnimationFrame(tick);
  }
  // A step plays the operation being performed or undone. A scrub samples
  // the selected frame directly and never plays through skipped operations.
  function manualCue(index: number, direction: -1 | 1, scrubbing: boolean) {
    if (!sound || !visible || document.hidden) return;
    const operation = scrubbing
      ? trace.steps[index]!
      : trace.mode === 2
        ? trace.steps[direction > 0 ? index : index + 1]!
        : trace.steps[direction > 0 ? index - 1 : index]!;
    const matches = (sample: Cue) =>
      sample.t >= operation.t && sample.t < operation.t + operation.d;
    const sample =
      direction > 0 || scrubbing
        ? trace.sounds.find(matches)
        : trace.sounds.filter(matches).at(-1);
    if (!sample) return;
    const cue =
      direction < 0 && sample.wave
        ? {
            ...sample,
            wave: { ...sample.wave, cells: [...sample.wave.cells].reverse() },
          }
        : sample;
    void unlock()
      .then(() => {
        if (
          disposed ||
          playing ||
          !sound ||
          !visible ||
          document.hidden ||
          lastStep !== index
        )
          return;
        if (scrubbing) player.scrub(cue, azimuth());
        else player.playCue(cue, azimuth());
      })
      .catch(() => setSoundEnabled(false));
  }
  function snap(index: number) {
    preview = false;
    at = trace.steps[index]!.t;
    status();
    draw();
  }
  function seek(index: number) {
    if (!trace.steps[index] || disposed) return;
    const before = lastStep;
    autoOrbit = false;
    // Do not silence every input event: that would chop the previous attack.
    if (playing || transition) stopClock();
    snap(index);
    if (before !== index) manualCue(index, index > before ? 1 : -1, true);
  }
  function step(direction: -1 | 1) {
    const cursor = lookup(trace, at);
    const index = (transition?.index ?? cursor.idx) + direction;
    const target = trace.steps[index];
    if (!target || disposed) return;
    autoOrbit = false;
    stopClock();
    manualCue(index, direction, false);
    if (
      motion.matches ||
      document.hidden ||
      !visible ||
      index === cursor.idx + cursor.f ||
      target.t === at
    ) {
      snap(index);
      return;
    }
    preview = false;
    const from = cursor.idx + cursor.f;
    // Keep short maze hops visible and long subtree swaps responsive.
    // Reversing partway through only travels the remaining fraction.
    const distance = Math.abs(index - from);
    const interval = (Math.abs(target.t - at) * 1000) / distance;
    const duration =
      Math.max(trace.mode === 0 ? 540 : 300, Math.min(620, interval)) *
      Math.min(1, distance);
    transition = { index, from, progress: 0, duration };
    previous = performance.now();
    status();
    frame = requestAnimationFrame(tick);
  }
  function onVisibility() {
    if (document.hidden) {
      camera.stop();
      pause();
    }
  }
  function onMotion() {
    preview = false;
    pause();
    draw();
  }
  function release() {
    canvas().removeEventListener("webglcontextlost", recover);
    art.dispose();
  }
  let attempts = 0;
  function recover(event: Event) {
    event.preventDefault();
    preview = false;
    pause();
    release();
    art = ++attempts > 1 ? createCanvasArt(host) : createArt(host);
    canvas().addEventListener("webglcontextlost", recover);
    resize();
  }
  canvas().addEventListener("webglcontextlost", recover);
  const size = new ResizeObserver(resize);
  const intersection = new IntersectionObserver((entries) => {
    visible = !!entries[0]?.isIntersecting;
    if (!visible) {
      camera.stop();
      pause();
    } else if (preview) start();
  });
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener("change", onMotion);
  size.observe(host);
  intersection.observe(host);
  resize();
  return {
    seek,
    step,
    inspectRanges(value?: RangeInspection) {
      inspection = value;
      draw(true);
    },
    resetView: camera.reset,
    pause,
    toggle() {
      preview = false;
      if (playing) pause();
      else {
        resumeSound();
        start();
      }
    },
    rate(value: number) {
      speed = value;
    },
    async audio() {
      if (sound) setSoundEnabled(false);
      else {
        await unlock();
        if (!disposed) setSoundEnabled(true);
      }
    },
    dispose() {
      disposed = true;
      unsubscribe();
      ambient.dispose();
      camera.dispose();
      stopClock();
      player.dispose();
      size.disconnect();
      intersection.disconnect();
      release();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
    },
  };
}

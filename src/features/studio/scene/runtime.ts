import { createArt } from "./art";
import { bindCamera } from "./camera";
import { createCanvasArt } from "./canvas";
import { paint } from "./draw";
import { makeCue } from "./sound";
import { type Cue, lookup, type Recording } from "./traces";

export type StageState = {
  step: number;
  playing: boolean;
  sound: boolean;
  fallback: boolean;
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
  let playing = false,
    visible = false,
    disposed = false,
    sound = false;
  let preview = intro && !motion.matches && initial === 0;
  // The controls track the requested operation. Only the renderer needs the
  // fractional position, including when a second tap reverses a move.
  let transition:
    | { index: number; from: number; progress: number; duration: number }
    | undefined;
  let context: AudioContext | undefined;
  const voices = new Set<AudioBufferSourceNode>();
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
  function silence() {
    for (const source of voices) source.stop();
    voices.clear();
  }
  function playCue(cue: Cue) {
    if (!context || context.state !== "running" || voices.size >= 6) return;
    const samples = makeCue(context.sampleRate, cue.kind, cue.v);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const pan = context.createStereoPanner();
    pan.pan.value = cue.x;
    const gain = context.createGain();
    gain.gain.value = 0.56;
    source.connect(pan).connect(gain).connect(context.destination);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      pan.disconnect();
      gain.disconnect();
    };
    voices.add(source);
    source.start();
  }
  let width = 0,
    height = 0;
  const camera = bindCamera(
    host,
    motion,
    () => {
      if ((!playing && !transition) || motion.matches) draw(true);
    },
    onCamera,
  );
  function draw(force = false) {
    if (!width || !height || disposed) return;
    const cursor = lookup(trace, at);
    if (force || !motion.matches || cursor.idx !== lastStep || !playing) {
      paint(art, trace, cursor, {
        clock: motion.matches ? 0 : at,
        mode: trace.mode,
        w: width,
        h: height,
        panel: 0,
        top: 0,
        bottom: 0,
        portrait: width / height < 1.38,
        ...camera.pose,
        // Tie drift to the recording so pausing freezes the view and a
        // backward step takes the same route as its forward counterpart.
        turn:
          camera.pose.turn + (motion.matches ? 0 : 0.055 * Math.sin(at * 0.62)),
        reduced: motion.matches,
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
        if (cue.t >= before && cue.t < at) playCue(cue);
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
    if (transition) stopClock();
    if (at >= trace.time) at = 0;
    previous = performance.now();
    playing = true;
    status();
    frame = requestAnimationFrame(tick);
  }
  function seek(index: number) {
    preview = false;
    stopClock();
    at = trace.steps[index]?.t ?? 0;
    status();
    draw();
  }
  function step(direction: -1 | 1) {
    const cursor = lookup(trace, at);
    const index = (transition?.index ?? cursor.idx) + direction;
    const target = trace.steps[index];
    if (!target || disposed) return;
    if (
      motion.matches ||
      document.hidden ||
      !visible ||
      index === cursor.idx + cursor.f ||
      target.t === at
    ) {
      seek(index);
      return;
    }
    preview = false;
    stopClock();
    const from = cursor.idx + cursor.f;
    // Keep short maze hops visible and long subtree swaps responsive.
    // Reversing partway through only travels the remaining fraction.
    const distance = Math.abs(index - from);
    const interval = (Math.abs(target.t - at) * 1000) / distance;
    const duration =
      Math.max(300, Math.min(620, interval)) * Math.min(1, distance);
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
    resetView: camera.reset,
    pause,
    toggle() {
      preview = false;
      if (playing) pause();
      else start();
    },
    rate(value: number) {
      speed = value;
    },
    async audio() {
      if (sound) {
        sound = false;
        silence();
        status();
        return;
      }
      context ??= new AudioContext();
      await context.resume();
      if (!disposed) {
        sound = context.state === "running";
        status();
      }
    },
    dispose() {
      disposed = true;
      camera.dispose();
      stopClock();
      void context?.close();
      size.disconnect();
      intersection.disconnect();
      release();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
    },
  };
}

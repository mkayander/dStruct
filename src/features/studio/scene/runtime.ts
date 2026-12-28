import { createArt } from "./art";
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
  let context: AudioContext | undefined;
  const voices = new Set<AudioBufferSourceNode>();
  const canvas = () => art.renderer.domElement as HTMLCanvasElement;
  const status = () => {
    lastStep = lookup(trace, at).idx;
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
  function draw() {
    if (!width || !height || disposed) return;
    const cursor = lookup(trace, at);
    if (!motion.matches || cursor.idx !== lastStep || !playing) {
      paint(art, trace, cursor, {
        clock: motion.matches ? 0 : at,
        mode: trace.mode,
        w: width,
        h: height,
        panel: 0,
        top: 0,
        bottom: 0,
        portrait: width / height < 1.38,
        zoom: 1,
        turn: 0,
        lift: 0,
        reduced: motion.matches,
      });
    }
    if (cursor.idx !== lastStep) status();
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
  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    silence();
    status();
  }
  function tick(stamp: number) {
    if (!playing || disposed) return;
    const elapsed = Math.min(100, stamp - previous);
    previous = stamp;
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
    if (at >= trace.time) at = 0;
    previous = performance.now();
    playing = true;
    status();
    frame = requestAnimationFrame(tick);
  }
  function seek(index: number) {
    preview = false;
    pause();
    at = trace.steps[index]?.t ?? 0;
    draw();
  }
  function onVisibility() {
    if (document.hidden) pause();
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
    if (!visible) pause();
    else if (preview) start();
  });
  document.addEventListener("visibilitychange", onVisibility);
  motion.addEventListener("change", onMotion);
  size.observe(host);
  intersection.observe(host);
  resize();
  return {
    seek,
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
      cancelAnimationFrame(frame);
      silence();
      void context?.close();
      size.disconnect();
      intersection.disconnect();
      release();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
    },
  };
}

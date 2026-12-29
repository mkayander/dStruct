import { renderWave } from "./cells";
import { makeCue } from "./sound";
import type { Cue } from "./traces";

export function createCuePlayer() {
  let context: AudioContext | undefined;
  const voices = new Set<AudioBufferSourceNode>();
  let nextScrub = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  function cancelScrub() {
    clearTimeout(pending);
    pending = undefined;
    nextScrub = 0;
  }
  function silence() {
    cancelScrub();
    for (const source of voices) source.stop();
    voices.clear();
  }
  // Restoring a preference never starts audio. Unlock it on a user gesture.
  async function unlock() {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
  }
  function playCue(cue: Cue, azimuth = 0, preview = false) {
    if (!context || context.state !== "running" || voices.size >= 6) return;
    const channels = cue.wave
      ? renderWave(context.sampleRate, cue.wave, azimuth)
      : ([makeCue(context.sampleRate, cue.kind, cue.v)] as const);
    const buffer = context.createBuffer(
      channels.length,
      channels[0].length,
      context.sampleRate,
    );
    channels.forEach((samples, index) =>
      buffer.getChannelData(index).set(samples),
    );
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
    if (preview) {
      // A scrub previews the attack, even for long finish sounds.
      const now = context.currentTime;
      gain.gain.setValueAtTime(0.56, now + 0.07);
      gain.gain.linearRampToValueAtTime(0, now + 0.12);
      source.start(now, 0, 0.12);
    } else source.start();
  }

  // Emit the first position immediately. During a drag keep only the latest
  // position for the next slot so the last cell is heard even on a quick flick.
  function scrub(cue: Cue, azimuth = 0) {
    clearTimeout(pending);
    function play() {
      pending = undefined;
      nextScrub = performance.now() + 55;
      if (!document.hidden) playCue(cue, azimuth, true);
    }
    const delay = nextScrub - performance.now();
    if (delay > 0) pending = setTimeout(play, delay);
    else play();
  }
  return {
    unlock,
    playCue,
    scrub,
    cancelScrub,
    silence,
    dispose() {
      silence();
      void context?.close();
      context = undefined;
    },
  };
}

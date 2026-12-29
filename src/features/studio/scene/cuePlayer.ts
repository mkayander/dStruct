import { renderWave } from "./cells";
import { makeCue } from "./sound";
import type { Cue } from "./traces";

export function createCuePlayer() {
  let context: AudioContext | undefined;
  const voices = new Set<AudioBufferSourceNode>();
  function silence() {
    for (const source of voices) source.stop();
    voices.clear();
  }
  // Restoring a preference never starts audio. Unlock it on a user gesture.
  async function unlock() {
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
  }
  function playCue(cue: Cue) {
    if (!context || context.state !== "running" || voices.size >= 6) return;
    const channels = cue.wave
      ? renderWave(context.sampleRate, cue.wave)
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
    source.start();
  }
  return {
    unlock,
    playCue,
    silence,
    dispose() {
      silence();
      void context?.close();
      context = undefined;
    },
  };
}

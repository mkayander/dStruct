export const PI = Math.PI,
  TAU = 2 * PI,
  clamp = (x) => Math.min(1, Math.max(0, x)),
  mix = (values, target, time) => values + (target - values) * time,
  ease = (time) => time * time * (3 - 2 * time);
export function randgen(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let time = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    time = (time + Math.imul(time ^ (time >>> 7), 61 | time)) ^ time;
    return ((time ^ (time >>> 14)) >>> 0) / 4294967296;
  };
}

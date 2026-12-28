// Short, deterministic operation cues, rendered in the same way for Web Audio and the demo.
export function makeCue(rate, kind, second) {
  const preset = {
    drop: [305 + second * 605, 0.28, 0.16, 2.13, 0.19],
    lock: [375 + second * 680, 0.24, 0.14, 2.69, 0.13],
    node: [293 + second * 494, 0.59, 0.19, 2.08, 0.12],
    sweep: [330 + second * 888, 0.19, 0.075, 2.27, 0.12],
    tile: [403 + second * 480, 0.22, 0.11, 2.65, 0.17],
    tick: [515 + second * 690, 0.15, 0.075, 2.04, 0.23],
    end: [440 + second * 94, 1.14, 0.2, 2.01, 0.22],
    move: [112 + second * 60, 0.59, 0.15, 1.35, 0.2],
  }[kind];
  const [hz, length, amp, partial, tone] = preset,
    buf = new Float32Array(Math.ceil(rate * length)),
    pi = Math.PI * 2;
  for (let j = 0; j < buf.length; j++) {
    const time = j / rate,
      progress = time / length,
      attack = 1 - Math.exp(-time * (kind === "move" ? 22 : 1150)),
      fall = Math.exp(-progress * 6.4) * (1 - progress);
    let values = pi * (hz * time + 0.18 * (1 - Math.exp(-time * 225)));
    if (kind === "move") values = pi * (hz * time + 104 * time * time);
    let y =
      Math.sin(values) +
      tone * Math.sin(values * partial) * Math.exp(-time * 22) +
      0.08 * Math.sin(values * 3.93) * Math.exp(-time * 80);
    if (kind === "end")
      y += 0.46 * Math.sin(values * 0.5) + 0.2 * Math.sin(values * 1.002);
    if (kind === "lock")
      y += 0.82 * Math.sin(pi * 147 * time) * Math.exp(-time * 54);
    buf[j] = y * amp * attack * fall;
  }
  return buf;
}

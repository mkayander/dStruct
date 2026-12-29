import {
  aqua,
  blend,
  hot,
  pearl,
  ramp,
  rgb,
  spectrum,
  V as vector,
} from "./art.js";
import { clamp, ease, mix, PI, randgen, sceneAzimuth, TAU } from "./math.js";

const white = rgb("fffbe4"),
  sky = rgb("4ebdff"),
  amber = rgb("ffbc5c"),
  orange = rgb("ff6628"),
  cool = rgb("65ffe8"),
  pink = rgb("ff7dac");
let art,
  light,
  now,
  stretch = 1,
  reduced = false;
function dot(point, ...rest) {
  light(point.x, point.y, point.z, ...rest);
}
function sparks(point, value, seed, color, amt = 25, spread = 1, opacity = 1) {
  if (reduced) return;
  const rnd = randgen(seed);
  for (let i = 0; i < amt; i++) {
    const phi = rnd() * TAU,
      radius = (0.17 + rnd() * 1.14) * value * spread,
      height = (0.26 + rnd() * 1.45) * spread;
    let k = rnd();
    light(
      point.x + Math.cos(phi) * radius,
      point.y + height * value * 1.6 - value * value * spread * 0.79,
      point.z + radius * Math.sin(phi),
      0.03 + 0.09 * k,
      blend(color, white, k * k),
      1.85 * (1 - value) * opacity,
      1,
      0.22,
    );
  }
}
function arc(
  start,
  end,
  lift,
  bend,
  tone,
  amount = 1,
  fade = 1,
  particles = true,
  boost = 0.9,
) {
  let duration = end.clone().sub(start),
    norm = vector(-duration.z, 0, duration.x).normalize();
  function point(timeValue) {
    let height = Math.sin(timeValue * PI);
    return start
      .clone()
      .addScaledVector(duration, timeValue)
      .addScaledVector(norm, height * bend)
      .add(vector(0, height * lift, 0));
  }
  let count = Math.floor(53 + start.distanceTo(end) * 16);
  let prev = start;
  for (let k = 1; k <= count; k++) {
    const progress = k / count,
      sample = point(progress);
    art.line(
      prev,
      sample,
      tone,
      fade * (progress <= amount ? 1.02 : 0.28) * boost,
    );
    dot(sample, 0.115, tone, (progress <= amount ? 0.49 : 0.08) * fade * boost);
    if (k % 2 === 0)
      dot(
        sample,
        0.38,
        tone,
        (progress <= amount ? 0.11 : 0.03) * fade * boost,
      );
    if (particles && k % 3 === 0) {
      const dust = sample.clone();
      dust.y += Math.sin(k * 17 + now * 0.9) * 0.18;
      dust.z += Math.cos(k * 26) * 0.23;
      dot(
        dust,
        0.05 + (0.06 * (k % 5)) / 5,
        tone,
        (0.51 + 0.45 * Math.sin(k * 73 + now * 3)) * fade,
        1,
      );
    }
    prev = sample;
  }
  if (particles) {
    let sample = point(amount);
    dot(sample, 0.26, white, 1.9 * fade, 1, 0.05);
    dot(sample, 1.04, tone, 1.32 * fade, 0, 0.03);
    dot(sample, 1.23, pearl, 0.86 * fade, 2, 0.03);
  }
  return point;
}
function band(point, x, z, color, k = 1) {
  for (let progress = 0; progress < 32; progress++) {
    let values = (progress / 32) * TAU,
      target = ((progress + 1) / 32) * TAU;
    art.line(
      vector(
        point.x + x * Math.sin(values),
        point.y,
        point.z + z * Math.cos(values),
      ),
      vector(
        point.x + x * Math.sin(target),
        point.y,
        point.z + z * Math.cos(target),
      ),
      color,
      k,
    );
  }
}
function illuminateBar(
  point,
  height,
  width,
  depth,
  angle,
  col,
  shine,
  hotspot,
  fraction,
  i,
  opacity = 1,
) {
  art.blocks.put(
    point.x,
    point.y + height / 2,
    point.z,
    width,
    height,
    depth,
    angle,
    col,
    0,
    shine,
  );
  art.water.put(
    point.x,
    point.y + height / 2,
    point.z,
    width,
    height,
    depth,
    angle,
    col,
    0,
    shine,
  );
  light(
    point.x,
    point.y + 0.04,
    point.z,
    0.86,
    col,
    0.44 + shine * 0.45,
    0,
    0.32,
  );
  light(
    point.x,
    point.y + height + 0.01,
    point.z,
    0.83,
    col,
    0.23 + shine * 0.33,
    0,
    0.27,
  );
  light(
    point.x,
    point.y + height + 0.02,
    point.z,
    1.9,
    col,
    0.057 + shine * 0.1,
  );
  if (hotspot) {
    light(
      point.x,
      point.y + height,
      point.z,
      1.1,
      pearl,
      0.76 * opacity,
      2,
      0.51,
    );
    light(
      point.x,
      point.y + height * 0.48,
      point.z,
      2.44,
      orange,
      0.54 * opacity,
      0,
      0.32,
    );
    light(point.x, 0.01, point.z, 2.05, hot, 0.72 * opacity, 0, 0.42);
    band(vector(point.x, 0.03, point.z), 0.43, 0.43, amber, 0.67 * opacity);
    sparks(
      vector(point.x, point.y + height, point.z),
      fraction,
      i + 70,
      amber,
      24,
      0.98,
      opacity,
    );
  } else if ((i * 3) % 13 === 1) {
    light(
      point.x,
      point.y + height,
      point.z,
      0.78,
      col,
      0.46 + 0.32 * Math.sin(now * 1.47 + i * 3),
      2,
      0.35,
    );
  }
}

// Live access trails connect consecutive indices. Only actual writes change heights.
export function liveBars(
  renderer,
  marks,
  previous,
  focus,
  priorFocus,
  fraction,
  time,
  still,
  scale,
  linear = false,
  highlights,
) {
  art = renderer;
  light = art.light;
  now = time;
  reduced = still;
  const count = marks.length;
  let start, end;
  for (const [i, mark] of marks.entries()) {
    const from = previous.get(mark.id) ?? mark;
    const theta = count === 1 ? 0 : (i / (count - 1) - 0.5) * 4.5;
    const point = vector(
      mix(from.x, mark.x, fraction),
      0,
      mix(from.z, mark.z, fraction),
    );
    const height = mix(from.y, mark.y, fraction) * scale;
    const active = mark.id === focus || highlights?.includes(mark.id);
    const angle = linear
      ? 0
      : Math.atan2(4.35 * Math.sin(theta), -6.7 * Math.cos(theta));
    const width = linear
      ? mark.size
      : Math.min(
          1.16,
          (Math.hypot(6.7 * Math.cos(theta), 4.35 * Math.sin(theta)) * 3.5) /
            Math.max(1, count - 1),
        );
    const color = active
      ? blend(hot, amber, 0.65)
      : spectrum(mix(from.level, mark.level, fraction));
    illuminateBar(
      point,
      height,
      width,
      Math.min(0.65, mark.size),
      angle,
      color,
      active ? 1 : 0,
      active,
      fraction,
      i,
    );
    if (linear && count <= 10 && mark.value.length <= 4)
      renderer.label(
        point.x,
        height + 0.46,
        point.z,
        mark.value,
        1.08,
        mark.id,
      );
    if (mark.id === focus) end = vector(point.x, height + 0.09, point.z);
    if (mark.id === priorFocus) start = vector(point.x, height + 0.09, point.z);
  }
  if (start && end && priorFocus !== focus) {
    const lift = Math.min(1.65, 0.26 + start.distanceTo(end) * 0.13);
    arc(start, end, lift, 0.23, hot, 0.05 + 0.95 * fraction, 0.9, true, 1.26);
    arc(start, end, lift * 0.89, 0.41, amber, 1, 0.43, false, 0.93);
  }
  art = light = undefined;
}
// Hide the outgoing pair after it lands. Reveal the next pair on the
// identical sorted geometry, so stepping backwards retraces the handoff.
export function pairHandoff(fraction) {
  const incoming = fraction >= 0.8;
  return {
    incoming,
    opacity: ease(clamp(Math.abs(fraction - 0.8) / 0.2)),
    progress: incoming ? 0 : clamp(fraction / 0.8),
  };
}
// Shared by the bars and their floor guides. Half slots put inclusive
// boundaries between neighboring bars, even for a single-element call.
const slotAngle = (slot, size) => mix(-2.234, 2.234, slot / (size - 1));
const waiting = rgb("ae95ef");
const current = rgb("4cecd8");
const guideCache = new WeakMap();

function guides(frame, size) {
  if (
    !frame?.length ||
    size < 2 ||
    frame[0][0] !== 0 ||
    frame[0][1] !== size - 1
  )
    return [];
  let cached = guideCache.get(frame);
  if (cached) return cached;
  const spacing = Math.min(0.041, 0.55 / Math.max(1, frame.length - 1));
  cached = frame.map(([low, high], depth) => {
    if (
      !Number.isInteger(low) ||
      !Number.isInteger(high) ||
      low < 0 ||
      high >= size ||
      high < low
    )
      return [];
    const radius = 0.79 - depth * spacing;
    function point(slot, scale = radius) {
      const angle = slotAngle(slot, size);
      return vector(
        6.7 * scale * Math.sin(angle),
        0.015,
        -4.35 * scale * Math.cos(angle),
      );
    }
    const points = [point(low - 0.5, radius + 0.02)];
    for (let slot = low - 0.5; slot <= high + 0.5; slot++)
      points.push(point(slot));
    points.push(point(high + 0.5, radius + 0.02));
    return points;
  });
  guideCache.set(frame, cached);
  return cached;
}

function drawRanges(renderer, size, frame, opacity, caller) {
  if (!opacity || !frame?.length) return;
  const paths = guides(frame, size);
  paths.forEach((points, depth) => {
    const active = depth === paths.length - 1;
    const emphasis = depth === caller ? 0.84 : active ? 0.68 : 0.25;
    for (let i = 1; i < points.length; i++) {
      renderer.line(
        points[i - 1],
        points[i],
        active ? current : waiting,
        opacity * emphasis,
        true,
      );
    }
  });
}

function bars(tr, op, fraction, next, inspection) {
  const sizeNow = op.a.length;
  const frame = op.updates?.at(-1)?.frame;
  const incoming = next?.updates?.at(-1)?.frame;
  // Only the changed intervals fade. Shared parent strokes add up to their
  // original brightness throughout a forward or backward handoff.
  const blendToNext =
    next && frame !== incoming && !inspection
      ? reduced
        ? Number(fraction >= 0.5)
        : ease(clamp((fraction - 0.62) / 0.38))
      : 0;
  drawRanges(
    art,
    sizeNow,
    inspection?.frame ?? frame,
    1 - blendToNext,
    inspection?.caller,
  );
  drawRanges(art, sizeNow, incoming, blendToNext);

  let opacity = 1;
  if (!reduced && !op.done && next) {
    const handoff = pairHandoff(fraction);
    if (handoff.incoming) op = next;
    opacity = handoff.opacity;
    fraction = handoff.progress;
  }
  let values = op.a,
    size = values.length,
    k = op.i,
    intensity = op.j;
  let progress = ease(clamp((fraction - 0.1) / 0.76)),
    jump = Math.sin(PI * progress);
  let loc = (i) => {
    let theta = slotAngle(i, size);
    return vector(6.7 * Math.sin(theta), 0, -4.35 * Math.cos(theta));
  };
  let heights = (second) => (0.4 + (second / size) * 3.93) * stretch;
  const raised = (i) => {
    let active = i === k || i === intensity,
      target = i === k ? intensity : k;
    let point = loc(i);
    if (active) {
      let gap = Math.abs(k - intensity);
      let other = loc(target),
        offset = point.clone().lerp(other, progress);
      point.copy(offset);
      point.z += jump * (i === k ? 1.18 : 0.21);
      point.x -=
        Math.sign(point.x) *
        Math.min(0.7, Math.abs(point.x) * 0.35) *
        jump *
        (1 - gap / 60);
      point.y += jump * (i === k ? 0.53 : 0.27);
    }
    return point;
  };
  if (!op.done) {
    let origin = raised(k),
      target = raised(intensity);
    origin.y += heights(values[k]) + 0.09;
    target.y += heights(values[intensity]) + 0.09;
    let alpha = (0.76 + 0.24 * jump) * opacity,
      lift = 0.25 + Math.min(1.48, (intensity - k) * 0.063);
    lift *= 1 - 0.76 * jump;
    arc(
      origin,
      target,
      lift,
      0.23,
      hot,
      clamp(0.05 + 0.9 * fraction),
      alpha,
      true,
      1.26,
    );
    arc(
      origin,
      target,
      lift * 0.89,
      0.41,
      amber,
      1,
      0.43 * opacity,
      false,
      0.93,
    );
    for (let point of [origin, target]) {
      dot(point, 1.65, hot, 0.45 * opacity);
      dot(point, 1.14, white, 0.84 * opacity, 2);
      sparks(
        point,
        (fraction + 0.06) % 1,
        k + point.x * 8394,
        hot,
        31,
        0.96,
        opacity,
      );
    }
  }
  for (let i = 0; i < size; i++) {
    let height = heights(values[i]),
      hotspot = k === i || intensity === i,
      first = i;
    let value = hotspot ? Math.sin(PI * clamp((fraction - 0.04) / 0.94)) : 0;
    if (hotspot) {
      first = mix(i, i === k ? intensity : k, progress);
    }
    let theta = slotAngle(first, size);
    let point = raised(i);
    let col = spectrum((values[i] - 1) / (size - 1));
    let shine = 0;
    if (op.done) {
      const sweep = clamp((fraction * 1.67 - i / size) * 9);
      col = blend(col, cool, sweep * 0.68);
      shine = Math.sin(sweep * PI);
      if (shine > 0.2)
        sparks(
          vector(point.x, height, point.z),
          sweep,
          417 + i,
          cool,
          11,
          0.74,
        );
    }
    if (hotspot) {
      col = blend(col, blend(hot, amber, value), opacity);
      shine = (0.7 + 0.5 * value) * opacity;
    }
    const angle = Math.atan2(4.35 * Math.sin(theta), -6.7 * Math.cos(theta));
    const width =
      Math.hypot(6.7 * Math.cos(theta), 4.35 * Math.sin(theta)) * 0.065;
    illuminateBar(
      point,
      height,
      width,
      0.53,
      angle,
      col,
      shine,
      hotspot,
      fraction,
      i,
      opacity,
    );
  }
}
function tree(tr, op, fraction, next) {
  const list = op.a;
  const layer = (i) => Math.floor(Math.log2(1 + i));
  function loc(i) {
    let duration = layer(i),
      idx = i - (2 ** duration - 1);
    return vector(
      (idx - (2 ** duration - 1) / 2) * (12.44 / 2 ** duration),
      0.88 + (3 - duration) * 1.83 * stretch,
      (duration - 1.6) * 1.24,
    );
  }
  const active = op.i,
    origin = loc(active),
    rot = ease(clamp((fraction - 0.115) / 0.77)) * PI;
  let tint = list.map((size) => spectrum(0.04 + (0.89 * ((size - 1) % 8)) / 7));
  function dependent(i) {
    while (i > active) i = Math.floor((i - 1) / 2);
    return i === active;
  }
  const positions = list.map((size, i) => {
    let point = loc(i);
    if (!op.visit && !op.done && i !== active && dependent(i)) {
      let x =
        (Math.sign(point.x - origin.x) * 12.44) / 2 ** (layer(active) + 2);
      point.x += x * (Math.cos(rot) - 1);
      point.z += Math.sin(rot) * x * 0.78;
      point.y += 0.36 * Math.sin(rot) * Math.sign(x);
    }
    point.y += 0.04 * Math.sin(now * 1.42 + list[i]);
    return point;
  });
  for (let i = 1; i < list.length; i++) {
    let parent = Math.floor((i - 1) / 2),
      on = op.visit ? active === i : dependent(i),
      aa = positions[parent],
      bb = positions[i];
    let color = op.done ? aqua : on ? amber : blend(tint[parent], tint[i], 0.6);
    const branch = arc(
      aa,
      bb,
      0.105,
      0,
      color,
      on ? clamp(fraction * 1.4) : 1,
      on ? 0.98 : 0.69,
      false,
      on ? 1.41 : 0.85,
    );
    const pulse = branch((now * 0.54 + i * 0.713) % 1);
    dot(pulse, 0.22, blend(white, color, 0.5), 1.5, 1);
    dot(pulse, 0.86, color, 0.74);
  }
  for (let i = 0; i < list.length; i++) {
    let point = positions[i],
      duration = layer(i);
    let activeN = active === i && !op.done,
      child = !op.visit && Math.floor((i - 1) / 2) === active && !op.done;
    const weight =
      op.visit && next && !reduced
        ? mix(
            Number(activeN),
            Number(next.i === i && !next.done),
            ease(clamp((fraction - 0.1) / 0.8)),
          )
        : Number(activeN);
    const base = child ? amber : op.done ? blend(tint[i], aqua, 0.73) : tint[i];
    const color = blend(base, orange, weight);
    let value = 1.11 - duration * 0.098 + (stretch - 1) * 0.21 + 0.12 * weight;
    let values = mix(child ? 0.31 : 0.04, 0.66, weight);
    art.balls.put(
      point.x,
      point.y,
      point.z,
      value,
      value,
      value,
      0,
      color,
      1,
      values,
    );
    art.label(point.x, point.y, point.z, "" + list[i], value);
    dot(point, value * 2.85, color, 0.64 + values * 0.53);
    dot(point, value * 4.4, color, 0.12 + values * 0.22);
    light(
      point.x,
      point.y - value * 0.4,
      point.z,
      value * 1.46,
      color,
      0.36,
      0,
      0.08,
    );
    light(point.x, 0.035, point.z, 2.1, color, 0.14 + duration * 0.034);
    if (activeN || child || op.done) {
      let pt = vector(point.x, point.y - value * 0.16, point.z);
      band(pt, value * 0.715, value * 0.715, color, 0.79);
      dot(
        point.clone().add(vector(-value * 0.34, value * 0.32, value * 0.22)),
        value * 0.96,
        white,
        0.61,
        2,
        0.31,
      );
      if (!op.visit)
        sparks(
          pt,
          op.done ? fraction : (fraction + 0.1) % 1,
          list[i] * 500,
          color,
          18,
          1.46,
        );
    }
  }
}
function grid(tr, op, fraction, next) {
  let { n: size, walls, dist, start, goal, max, path } = tr.aux;
  const lastVisit = Math.max(...dist);
  let loc = (i) =>
    vector(
      ((i % size) - (size - 1) / 2) * 0.634,
      0,
      (Math.floor(i / size) - (size - 1) / 2) * 0.634,
    );
  const wallColor = rgb("1e2b50"),
    empty = rgb("15203a");
  let count = op.pathAt,
    head = path[max - count];
  const side = size * 0.634 + 0.08;
  for (let [y, th, sz, col, fl] of [
    [-0.49, 0.22, 0.12, "0f192a", 0],
    [-0.335, 0.053, 0.085, "3586d4", 0.85],
    [-0.18, 0.27, 0.12, "10192d", 0],
    [-0.033, 0.043, 0.1, "296cb2", 0.71],
  ]) {
    art.blocks.put(0, y, 0, side + sz, th, side + sz, 0, rgb(col), 2, fl);
  }
  for (let i = 0; i < 36; i++) {
    let z = (i / 35) * side - side / 2;
    for (let x of [-1, 1]) {
      light(z, -0.39, (x * side) / 2, 1.15, sky, 0.18);
      light((x * side) / 2, -0.39, z, 1.15, sky, 0.18);
    }
  }
  let prog = path.slice(max - (count ?? -1));
  for (let i = 0; i < walls.length; i++) {
    let point = loc(i),
      wall = walls[i],
      radius = dist[i],
      value = op.depth - radius;
    let hit = radius >= 0 && value >= 0,
      front = hit && value === 0 && count == null;
    let color = wall ? wallColor : empty,
      height = wall ? 0.66 : 0.198,
      flash = 0;
    if (hit) {
      color = ramp(
        [rgb("af50ff"), rgb("584bff"), rgb("1c74ee"), rgb("06cdd9"), aqua],
        radius / lastVisit,
      );
      if (count == null) {
        color = blend(color, cool, clamp((3.5 - value - fraction) / 3.2));
        flash = 0.09 + clamp(1 - (value + fraction) / 3);
        height += Math.sin(PI * clamp((value + fraction) / 2)) * 0.33;
      } else {
        color = blend(empty, color, 0.71);
        flash = 0.05;
      }
    }
    if (!reduced && radius === next?.depth && radius > op.depth) {
      const incoming = ease(clamp((fraction - 0.25) / 0.75));
      color = blend(color, cool, incoming);
      flash = 1.09 * incoming;
    }
    if (prog.includes(i)) {
      color = i === head ? pearl : amber;
      height += i === head ? 0.21 * Math.sin(fraction * PI) : 0.085;
      flash = 0.6;
    }
    if (i === goal || i === start) {
      color = i === start ? cool : pink;
      flash = 1;
      height = 0.33;
    }
    art.blocks.put(
      point.x,
      height / 2,
      point.z,
      0.584,
      height,
      0.584,
      0,
      color,
      2,
      flash,
    );
    if (front || prog.includes(i) || i === start || i === goal) {
      light(point.x, height + 0.05, point.z, 1.29, color, 0.41 + flash * 0.2);
      if (front || i === head)
        sparks(
          vector(point.x, height, point.z),
          fraction,
          i * 41,
          color,
          11,
          1,
        );
    }
    if ((i % size === size - 1 || i >= size * (size - 1)) && !wall)
      light(point.x, 0.01, point.z, 1.66, color, 0.31);
  }
  for (let i = 1; i < prog.length; i++) {
    let values = loc(prog[i]),
      target = loc(prog[i - 1]);
    values.y = target.y = 0.36;
    art.line(values, target, pearl, 0.95);
  }
  if (!reduced && count != null && next?.pathAt > count) {
    const from = loc(head);
    const tip = from.clone().lerp(loc(path[max - next.pathAt]), ease(fraction));
    from.y = tip.y = 0.36;
    art.line(from, tip, pearl, 0.95);
    dot(tip, 0.78, pearl, 1);
  }
  for (let i of [start, goal]) {
    let point = loc(i),
      color = i === start ? cool : pink;
    point.y = 1.1 + 0.08 * Math.sin(now * 3);
    art.blocks.put(
      point.x,
      point.y,
      point.z,
      0.54,
      0.54,
      0.54,
      now * 1.3,
      color,
      2,
      0.48,
      PI * 0.25,
    );
    dot(point, 2.2, color, 0.94);
    dot(point, 1.58, white, 0.63, 2, 0.35);
    sparks(point, (now * 0.58) % 1, i + 41, color, 24, 1.2);
    for (let k = 0; k < 3; k++) {
      let progress = (now * 0.67 + k / 3) % 1;
      band(
        vector(point.x, 0.42 + 0.45 * progress, point.z),
        0.25 + 0.32 * progress,
        0.25 + 0.32 * progress,
        color,
        1.55 * (1 - progress),
      );
    }
    for (let k = 0; k < 24; k++) {
      let height = k / 12;
      light(
        point.x,
        0.34 + height,
        point.z,
        0.54,
        color,
        0.1 * (1 - height / 2),
      );
    }
  }
}
export function paint(renderer, tr, lookup, view) {
  art = renderer;
  light = art.light;

  now = view.clock;
  const { f: fraction, item } = lookup,
    { w: width, h: height, mode, portrait, cinema, zoom, turn, lift } = view;
  const baseEl = [0.435, 0.245, 0.705][mode];
  let az = sceneAzimuth(mode, turn),
    el = baseEl + lift;
  const availableW = width - view.panel,
    availableH = height - view.top - view.bottom;
  const desiredRatio = availableW / availableH;
  let ww = [16.8, 15.8, 16.3][mode],
    hh = [8.92, 8.34, 10.97][mode];
  if (cinema) {
    ww *= 0.956;
    hh *= 1.11;
  }
  stretch = portrait ? 1 + clamp((1.57 - desiredRatio) / 0.54) * 0.59 : 1;
  reduced = view.reduced;
  if (portrait) {
    ww *= 0.94;
    hh *= 1 + (stretch - 1) * (mode === 1 ? 0.83 : mode === 0 ? 0.55 : 0);
    el += (stretch - 1) * (mode === 2 ? 0.35 : mode === 0 ? 0.13 : 0);
  }
  let scale = Math.min(availableW / ww, availableH / hh) * zoom;
  let center = [1.99 + (stretch - 1) * 2.1, 3.54 + (stretch - 1) * 2.77, 0.22][
      mode
    ],
    z = [-0.53, 0, 0][mode];
  art.begin(
    mode,
    0,
    center,
    z,
    az,
    Math.max(0.06, Math.min(1.43, el)),
    width / scale,
    view.panel / (2 * width) + (view.panX ?? 0),
    (view.top - view.bottom) / (2 * height) + (view.panY ?? 0),
    now,
    item.done ? fraction : 0,
  );
  [bars, tree, grid][mode](
    tr,
    item,
    reduced && !item.done ? (fraction < 0.5 ? 0.03 : 0.985) : fraction,
    tr.steps?.[lookup.idx + 1],
    view.inspection,
  );
  art.render();
  art = light = undefined;
}

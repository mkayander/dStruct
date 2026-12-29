// Orthographic projection for devices without WebGL 2. Consume exactly the same
// world geometry and operation positions as the shader renderer.
const TAU = Math.PI * 2;
const tint = (color, k = 1, white = 0, alpha = 1) =>
  "rgba(" +
  color
    .map((second) =>
      Math.max(0, Math.min(255, Math.round((second * k + white) * 255))),
    )
    .join(",") +
  "," +
  Math.min(1, alpha) +
  ")";
export function createCanvasArt(host) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas context");
  canvas.dataset.renderer = "canvas";
  host.append(canvas);
  let canvasWidth, canvasHeight, k, ox, oy, x0, y0, z0, sa, ca, se, ce, index;
  let solids = [],
    labels = [],
    lights = [],
    guides = [],
    edges = [],
    reflections = [];
  const circle = (x, y, radius, fill, border, thickness = 1) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (border) {
      ctx.lineWidth = thickness;
      ctx.strokeStyle = border;
      ctx.stroke();
    }
  };
  const poly = (ps, fill, stroke, line = 0.75) => {
    ctx.beginPath();
    ps.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  };
  const shade = (x, y, value, color, values) => {
    const geometry = ctx.createRadialGradient(x, y, 0, x, y, value);
    geometry.addColorStop(0, tint(color, 1, 0, values));
    geometry.addColorStop(0.33, tint(color, 1, 0, values * 0.33));
    geometry.addColorStop(1, tint(color, 1, 0, 0));
    ctx.fillStyle = geometry;
    ctx.fillRect(x - value, y - value, 2 * value, 2 * value);
  };
  function project(x, y, z) {
    x -= x0;
    y -= y0;
    z -= z0;
    let duration = x * sa + z * ca;
    return [
      ox + k * (x * ca - z * sa),
      oy + k * (duration * se - y * ce),
      duration,
    ];
  }
  function resize(width, height, dpr) {
    canvasWidth = width;
    canvasHeight = height;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function begin(mode, cx, cy, cz, az, el, span, sx, sy, time, wave) {
    solids = [];
    guides = [];
    edges = [];
    labels = [];
    reflections = [];
    lights = [];
    index = mode;
    x0 = cx;
    y0 = cy;
    z0 = cz;
    k = canvasWidth / span;
    ox = canvasWidth * (0.5 + sx);
    oy = canvasHeight * (0.5 + sy);
    sa = Math.sin(az);
    ca = Math.cos(az);
    se = Math.sin(el);
    ce = Math.cos(el);
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 1; i < 220; i++) {
      let x = canvasWidth * ((i * 0.618034) % 1),
        y = canvasHeight * ((i * i * 0.27149) % 1);
      ctx.fillStyle = tint(
        [0.52, 0.79, 1],
        1,
        0,
        0.26 + 0.16 * Math.cos(time + i),
      );
      ctx.fillRect(x, y, 1, 1);
    }
    for (const size of [
      1,
      1.08,
      1.14,
      1.33,
      ...(wave > 0 ? [1.6 * wave] : []),
    ]) {
      ctx.beginPath();
      for (let j = 0; j <= 144; j++) {
        const values = (TAU * j) / 144,
          radius = 6.7,
          rz = index === 2 ? 6.7 : 4.35;
        const [x, y] = project(
          radius * size * Math.sin(values),
          0,
          rz * size * Math.cos(values),
        );
        if (j) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(99,160,235,.16)";
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  function line(values, target, color, alpha, floor = false) {
    (floor ? guides : edges).push([
      project(values.x, values.y, values.z),
      project(target.x, target.y, target.z),
      color,
      alpha,
    ]);
  }
  function light(x, y, z, value, color, target = 0.8, kind = 0) {
    if (kind || value >= 0.55)
      lights.push([project(x, y, z), value, color, target, kind]);
  }
  function put(
    x,
    y,
    z,
    width,
    height,
    duration,
    az,
    color,
    type,
    flash = 0,
    spin = 0,
  ) {
    const [first, second, dep] = project(x, y, z);
    solids.push({
      x,
      y,
      z,
      w: width,
      h: height,
      d: duration,
      az,
      c: color,
      type,
      flash,
      spin,
      u: first,
      v: second,
      dep: width > 8 ? y - 100 : spin ? 100 : dep,
    });
  }
  function orb({ u: first, v: second, w: width, c: color, flash }) {
    const radius = k * width * 0.5;
    shade(first, second, radius * 2.35, color, 0.55);
    let geometry = ctx.createRadialGradient(
      first - 0.18 * radius,
      second - 0.26 * radius,
      0,
      first,
      second,
      radius,
    );
    geometry.addColorStop(0, tint(color, 0.67 + flash * 0.2, 0.04));
    geometry.addColorStop(0.5, tint(color, 0.18 + flash * 0.18, 0.03));
    geometry.addColorStop(0.79, tint(color, 0.32 + flash * 0.21, 0.04));
    geometry.addColorStop(1, tint(color, 0.98, 0.18));
    circle(first, second, radius, geometry, tint(color, 0.75, 0.35), 1.25);
    shade(
      first - radius * 0.35,
      second - radius * 0.52,
      radius * 0.28,
      [1, 1, 1],
      0.96,
    );
    circle(
      first - radius * 0.35,
      second - radius * 0.52,
      radius * 0.067,
      "#ffffffcd",
    );
    ctx.beginPath();
    ctx.ellipse(
      first,
      second + radius * 0.47,
      radius * 0.67,
      radius * 0.31,
      0,
      0.35,
      Math.PI - 0.35,
    );
    ctx.strokeStyle = tint(color, 1, 0.15, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  function cuboid({
    x,
    y,
    z,
    w: width,
    h: height,
    d: duration,
    az,
    c: color,
    type,
    flash,
    spin,
    u: first,
    v: second,
  }) {
    let values = Math.cos(az),
      target = Math.sin(az);
    if (spin) {
      let radius = k * width * 0.83,
        pts = [
          [first, second - radius],
          [first + radius * 0.77, second],
          [first, second + radius],
          [first - radius * 0.77, second],
        ];
      poly(pts, tint(color, 0.95, 0.1), "white");
      poly([pts[0], pts[1], [first, second]], "#ffffffb0");
      poly([pts[2], pts[3], [first, second]], "#12183177");
      return;
    }
    let bottom = [],
      top = [];
    for (let [i, j] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      let valueX = x + 0.5 * (i * width * values + j * duration * target),
        valueZ = z + 0.5 * (-i * width * target + j * duration * values);
      bottom.push(project(valueX, y - height / 2, valueZ));
      top.push(project(valueX, y + height / 2, valueZ));
    }
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4;
      if (top[j][0] > top[i][0]) continue;
      let cover = (i % 2 ? 0.59 : 0.84) + flash * 0.16;
      let fill = tint(color, cover * 0.55, 0.018);
      if (type === 0) {
        fill = ctx.createLinearGradient(
          0,
          second - (height * k * ce) / 2,
          0,
          second + (height * k * ce) / 2,
        );
        fill.addColorStop(0, tint(color, cover, 0.17));
        fill.addColorStop(0.28, tint(color, cover, 0.04));
        fill.addColorStop(0.91, tint(color, cover * 0.48, 0.02));
        fill.addColorStop(1, tint(color, 1, 0.19));
      }
      poly(
        [bottom[i], bottom[j], top[j], top[i]],
        fill,
        tint(color, 1, 0.12, type === 0 ? 0.68 : 0.16),
      );
    }
    poly(
      top,
      tint(
        color,
        type === 0 ? 1 : 0.76 + flash * 0.53,
        type === 0 ? 0.3 : 0.045 + flash * 0.05,
      ),
      tint(color, 1, 0.23, type === 0 ? 0.9 : 0.34),
    );
  }
  function render() {
    ctx.lineJoin = "round";
    for (let [x, z, width, color] of reflections) {
      let [first, second] = project(x, 0, z),
        geometry = ctx.createLinearGradient(
          first,
          second,
          first,
          second + k * 1.6,
        );
      geometry.addColorStop(0, tint(color, 1, 0, 0.39));
      geometry.addColorStop(1, tint(color, 1, 0, 0));
      ctx.fillStyle = geometry;
      ctx.fillRect(first - width * k * 0.5, second, k * width, k * 1.6);
    }
    function emitEdges(lines = edges) {
      ctx.lineCap = "round";
      for (let [[x, y], [first, second], color, alpha] of lines) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(first, second);
        ctx.lineWidth = 1.38;
        ctx.strokeStyle = tint(color, 1, 0.15, alpha);
        ctx.stroke();
      }
    }
    if (guides.length) emitEdges(guides);
    if (index === 1) emitEdges();
    for (let obj of solids.sort((values, target) => values.dep - target.dep))
      if (obj.type === 1) orb(obj);
      else cuboid(obj);
    if (index !== 1) emitEdges();
    ctx.globalCompositeOperation = "lighter";
    for (let [[first, second], value, color, target, kind] of lights) {
      if (kind === 1)
        circle(
          first,
          second,
          Math.min(4, Math.max(0.5, value * k * 0.24)),
          tint(color, 1, 0.17, target * 0.87),
        );
      else if (kind === 2) {
        shade(first, second, value * k * 0.32, color, target);
        circle(first, second, 1.4, "#ffffee");
      } else if (index !== 1 || value <= 2)
        shade(
          first,
          second,
          value * k * 0.49,
          color,
          target * (index === 1 ? 0.26 : 0.48),
        );
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let [[first, second], val, duration] of labels) {
      ctx.font =
        "600 " + Math.max(10, k * duration * 0.328) + "px Inter, sans-serif";
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#071327aa";
      ctx.strokeText(val, first, second);
      ctx.fillStyle = "#fff";
      ctx.fillText(val, first, second);
    }
  }
  return {
    resize,
    begin,
    line,
    light,
    render,
    blocks: {
      put,
    },
    balls: {
      put,
    },
    water: {
      put(x, y, z, width, height, duration, angle, color) {
        reflections.push([x, z, width, color]);
      },
    },
    label(x, y, z, second, duration, _identity = "") {
      labels.push([project(x, y, z), second, duration]);
    },
    dispose() {
      canvas.remove();
    },
    renderer: {
      domElement: canvas,
    },
  };
}

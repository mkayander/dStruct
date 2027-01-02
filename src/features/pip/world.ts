import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { elevation, heights } from "./levels";

export type Frame = {
  level: number;
  grid: number[][];
  path: number[];
  step: number;
  playing: boolean;
  bad?: number;
  suggested?: number;
  comparison?: boolean;
  reading?: boolean;
  zoom: number;
  success: boolean;
};

export function mount(
  canvas: HTMLCanvasElement,
  read: () => Frame,
  pick: (id: number) => void,
  scale: (factor: number) => void,
  angles: { angle: number; tilt: number }[] = [],
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 80);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tops = new Float32Array(25);
  const toPoint = (id: number) =>
    new THREE.Vector3((id % 5) - 2, tops[id]! + 0.065, Math.floor(id / 5) - 2);
  const block = new RoundedBoxGeometry(0.95, 0.36, 0.95, 2, 0.07);
  const ball = new THREE.SphereGeometry(1, 24, 16);
  function sphere(
    parent: THREE.Object3D,
    color: number,
    width: number,
    height: number,
    depth: number,
    top: number,
    front = 0,
    left = 0,
  ) {
    const mesh = new THREE.Mesh(
      ball,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.18,
      }),
    );
    mesh.scale.set(width, height, depth);
    mesh.position.set(left, top, front);
    parent.add(mesh);
    return mesh;
  }
  const light = new THREE.DirectionalLight(0xfffaff, 2.4);
  light.position.set(-4, 10, 6);
  const rim = new THREE.DirectionalLight(0x67d9ff, 3);
  rim.position.set(1, 4, -6);
  scene.add(light, rim, new THREE.HemisphereLight(0xdaf6ff, 0x7643cf, 1.65));
  const maps: THREE.Texture[] = [];
  function texture(text?: string) {
    const surface = document.createElement("canvas");
    surface.width = surface.height = 128;
    const ctx = surface.getContext("2d")!;
    if (text) {
      // A dark upper lip and a narrow lower catchlight stay on the tile
      // as it rotates. Bake them once rather than adding geometry per digit.
      ctx.font = "500 64px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#09152b";
      ctx.fillText(text, 64, 83);
      ctx.fillStyle = "#fff";
      ctx.fillText(text, 64, 90);
      ctx.fillStyle = "#ededed";
      ctx.fillText(text, 64, 87);
    } else {
      const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      fade.addColorStop(0, "#fff");
      fade.addColorStop(0.28, "#ffffff66");
      fade.addColorStop(1, "#ffffff00");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 128, 128);
    }
    const map = new THREE.CanvasTexture(surface);
    if (text)
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    maps.push(map);
    return map;
  }
  const bloom = texture();
  function glow(parent: THREE.Object3D, color: number, size: number) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: bloom,
        color,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    sprite.scale.setScalar(size);
    parent.add(sprite);
    return sprite;
  }
  const mint = 0x44ffda,
    gold = 0xffb636;
  // A single points draw keeps the environment alive on slower phones.
  const sparks = new THREE.BufferGeometry();
  const positions = Array.from({ length: 320 }, (_, index) => [
    Math.sin(index * 13) * 6,
    -1.4 + (index % 8) * 0.16,
    Math.cos(index * 37) * 6,
  ]).flat();
  sparks.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  const dust = new THREE.Points(
    sparks,
    new THREE.PointsMaterial({
      color: 0x81ceff,
      size: 3,
      map: bloom,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scene.add(dust);
  // A low luminous plane and thin orbital arcs sit underneath the board.
  // They share its perspective but never participate in picking.
  const orbit = new THREE.Group();
  scene.add(orbit);
  orbit.position.y = -0.58;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshBasicMaterial({
      map: bloom,
      color: 0x329dff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  orbit.add(halo);
  for (const [radius, angle, length, color] of [
    [3.8, 0, 4.4, 0x55caff],
    [3.8, 4.7, 1.42, 0xba9aff],
    [4.08, 1.2, 2.1, 0x956bff],
    [4.08, 3.8, 1.8, 0x49eada],
  ] as const) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(radius, radius + 0.013, 160, 1, angle, length),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    arc.rotation.x = -Math.PI / 2;
    orbit.add(arc);
  }
  const rimBase = new THREE.Mesh(
    new RoundedBoxGeometry(5.1, 0.09, 5.1, 2, 0.045),
    new THREE.MeshBasicMaterial({ color: 0x304364 }),
  );
  rimBase.position.y = -0.39;
  const strip = new THREE.Mesh(
    new RoundedBoxGeometry(5.04, 0.04, 5.04, 1, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x50eedd }),
  );
  strip.position.y = -0.45;
  scene.add(strip);
  scene.add(rimBase);
  const ring = new THREE.TorusGeometry(0.44, 0.012, 6, 40);
  const print = new THREE.PlaneGeometry(0.7, 0.7);
  const tiles = Array.from({ length: 25 }, (_, id) => {
    const tile = new THREE.Mesh(
      block,
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.3 }),
    );
    tile.position.copy(toPoint(id));
    scene.add(tile);
    const edge = new THREE.Mesh(ring, new THREE.MeshBasicMaterial());
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.185;
    tile.add(edge);
    const label = new THREE.Mesh(
      print,
      new THREE.MeshBasicMaterial({
        map: texture(String(read().level === 6 ? heights[id] : id)),
        depthWrite: false,
        transparent: true,
      }),
    );
    label.renderOrder = 5;
    label.rotation.x = -Math.PI / 2;
    label.position.y = 0.182;
    tile.add(label);
    return { tile, edge, label };
  });
  const beacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2),
    new THREE.MeshStandardMaterial({
      color: gold,
      emissive: 0xff7510,
      flatShading: true,
    }),
  );
  beacon.position.copy(toPoint(24));
  beacon.scale.y = 1.6;
  scene.add(beacon);
  // The beacon stretches vertically. Keep its bloom circular and composite
  // the light over the scene so the billboard cannot slice through the tile.
  const beaconGlow = glow(beacon, gold, 1.45);
  beaconGlow.scale.y /= beacon.scale.y;
  beaconGlow.material.depthTest = false;
  const pip = new THREE.Group();
  scene.add(pip);
  sphere(pip, 0xf2faff, 0.285, 0.215, 0.23, 0.39);
  sphere(pip, 0x071429, 0.232, 0.15, 0.13, 0.39, 0.122);
  sphere(pip, 0xe0f3ff, 0.175, 0.16, 0.15, 0.17);
  for (const side of [-1, 1]) {
    const eye = sphere(
      pip,
      mint,
      0.028,
      0.052,
      0.025,
      0.42,
      0.246,
      side * 0.084,
    );
    eye.material.emissive.setHex(mint);
    sphere(pip, 0x51dede, 0.055, 0.098, 0.064, 0.18, 0, side * 0.205);
  }
  sphere(pip, 0x567999, 0.014, 0.08, 0.014, 0.64);
  const antenna = sphere(pip, mint, 0.046, 0.046, 0.046, 0.72);
  antenna.material.emissive.setHex(mint);
  glow(antenna, mint, 0.38);
  const core = sphere(pip, gold, 0.06, 0.06, 0.045, 0.155, 0.14);
  core.material.emissive.setHex(gold);
  glow(core, gold, 0.28);
  // Ground light follows the board plane, including during camera orbits.
  function groundGlow(color: number, size: number) {
    const lightPool = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bloom,
        color,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    lightPool.rotation.x = -Math.PI / 2;
    scene.add(lightPool);
    return lightPool;
  }
  const pool = groundGlow(mint, 1.3);
  const link = new THREE.BoxGeometry(1, 0.035, 0.065);
  const trail = Array.from({ length: 59 }, () => {
    const line = new THREE.Mesh(
      link,
      new THREE.MeshBasicMaterial({ color: mint }),
    );
    scene.add(line);
    return line;
  });
  const initialTilt = read().level === 6 ? 1.05 : 0.84;
  // A single canvas serves both mazes, each with its own camera.
  function orientation() {
    const index = read().comparison ? 1 : 0;
    return (angles[index] ??= { angle: 0.57, tilt: initialTilt });
  }
  let drag:
    { left: number; top: number; angle: number; tilt: number } | undefined;
  const ray = new THREE.Raycaster();
  const surfaces = tiles.map((item) => item.tile);
  const pointer = new THREE.Vector2();
  let hovered = -1;
  function tileAt(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((event.clientY - rect.top) * 2) / rect.height,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(surfaces, false)[0];
    return hit ? surfaces.findIndex((tile) => tile === hit.object) : -1;
  }
  function wheel(event: WheelEvent) {
    event.preventDefault();
    const unit =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? canvas.clientHeight
          : 1;
    // Trackpad pinches arrive as control-wheel events with small deltas.
    scale(Math.exp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.0015)));
  }
  canvas.addEventListener("wheel", wheel, { passive: false });
  const contacts = new Map<number, PointerEvent>();
  function distance() {
    const [first, second] = contacts.values();
    return first && second
      ? Math.hypot(
          first.clientX - second.clientX,
          first.clientY - second.clientY,
        )
      : 0;
  }
  canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    contacts.set(event.pointerId, event);
    if (contacts.size > 1) {
      drag = undefined;
      hovered = -1;
      return;
    }
    hovered = tileAt(event);
    drag = { left: event.clientX, top: event.clientY, ...orientation() };
  };
  canvas.onpointermove = (event) => {
    if (contacts.has(event.pointerId)) {
      const before = distance();
      contacts.set(event.pointerId, event);
      if (contacts.size > 1) {
        const after = distance();
        if (before && after) scale(after / before);
        return;
      }
    } else if (contacts.size) return;
    if (!drag) {
      if (event.pointerType !== "touch") hovered = tileAt(event);
      return;
    }
    if (Math.hypot(event.clientX - drag.left, event.clientY - drag.top) < 7)
      return;
    hovered = -1;
    const view = orientation();
    view.angle = drag.angle - (event.clientX - drag.left) * 0.009;
    view.tilt = THREE.MathUtils.clamp(
      drag.tilt + (event.clientY - drag.top) * 0.005,
      0.59,
      1.35,
    );
  };
  canvas.onpointerleave = () => {
    hovered = -1;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (
    event: PointerEvent,
  ) => {
    if (!contacts.delete(event.pointerId)) return;
    drag = undefined;
    hovered = -1;
  };
  canvas.onpointerup = (event) => {
    if (!contacts.delete(event.pointerId)) return;
    if (!drag) return;
    const tap =
      Math.hypot(event.clientX - drag.left, event.clientY - drag.top) < 7;
    drag = undefined;
    if (!tap) return;
    const id = tileAt(event);
    hovered = event.pointerType === "touch" ? -1 : id;
    if (id !== -1) pick(id);
  };
  let aspect = 1,
    canvasHeight = 0;
  // The full scene extends under the editor. Fit the camera to the
  // unobstructed area and use the same projection for pointer picking.
  const viewport = canvas.parentElement!;
  const resize = new ResizeObserver(() => {
    const bounds = viewport.getBoundingClientRect();
    const surface = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height || !surface.width || !surface.height)
      return;
    aspect = bounds.width / bounds.height;
    canvasHeight = bounds.height;
    renderer.setSize(surface.width, surface.height, false);
    camera.setViewOffset(
      bounds.width,
      bounds.height,
      surface.left - bounds.left,
      surface.top - bounds.top,
      surface.width,
      surface.height,
    );
  });
  resize.observe(canvas);
  resize.observe(viewport);
  let last = -1,
    from = 0,
    start = 0,
    previous: number[] | undefined,
    comparing = false,
    request = 0,
    paint = 0;
  const direction = new THREE.Vector3(),
    axis = new THREE.Vector3(1, 0, 0);
  const base = new THREE.Vector3();
  const celebration = groundGlow(gold, 2.4);
  celebration.position.copy(toPoint(24));
  const visited = new Set<number>();
  let visible = true;
  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
  });
  observer.observe(canvas);

  function render(now: number) {
    request = requestAnimationFrame(render);
    if (!visible || document.hidden || now - paint < 30) return;
    const fade =
      reduced.matches || !paint ? 1 : 1 - Math.exp((paint - now) / 75);
    paint = now;
    const {
      grid,
      path,
      step,
      bad,
      reading,
      zoom,
      success,
      level,
      playing,
      suggested,
      comparison = false,
    } = read();
    const { angle, tilt } = orientation();
    const time = reduced.matches ? 0 : now / 1000;
    orbit.rotation.y = -0.035 * time;
    dust.rotation.y = time * 0.035;
    dust.position.y = 0.15 * Math.sin(time * 0.6);
    const span = Math.max(
      3.55 / aspect,
      (3.4 * Math.sin(tilt) + 0.64) / zoom,
      3.55 / (aspect * zoom),
    );
    // Use projected tile height so zoomed-out and low-angle views keep
    // enough contrast, including on narrow screens.
    const projectedHeight = (canvasHeight * Math.sin(tilt)) / (span * 2);
    const scaleFactor = THREE.MathUtils.smoothstep(projectedHeight, 36, 64);
    const size = THREE.MathUtils.lerp(1.02, 0.91, scaleFactor);
    const idle = level === 6 ? 0.83 : 0.56;
    const background = playing ? (level === 6 ? 0.65 : 0.35) : idle;
    const contrast = background + 0.08 * (1 - scaleFactor);
    camera.top = span;
    camera.bottom = -span;
    camera.right = span * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    camera.position.set(
      Math.sin(angle) * 12,
      12 * Math.tan(tilt),
      Math.cos(angle) * 12,
    );
    camera.lookAt(0, 0.22, 0);
    if (comparison !== comparing) {
      comparing = comparison;
      previous = undefined;
      hovered = -1;
      drag = undefined;
    }
    if (last !== step || previous !== path) {
      const adjacentEdit =
        previous &&
        Math.abs(last - step) === 1 &&
        previous
          .slice(0, Math.min(last, step) + 1)
          .every((id, index) => id === path[index]);
      from =
        (previous === path || (adjacentEdit && step > last)) &&
        Math.abs(last - step) === 1
          ? last
          : step;
      visited.clear();
      for (let index = 0; index <= step; index++)
        if (path[index] !== undefined) visited.add(path[index]!);
      last = step;
      start = now;
      previous = path;
    }
    // Anchor each column to the plinth. The mesh, route and actors share one surface.
    for (let id = 0; id < 25; id++) {
      const blocked = !!grid[Math.floor(id / 5)]![id % 5];
      const wet = level === 6 ? !blocked : level === 7 && blocked;
      const top =
        elevation(level, id, blocked, !reading && visited.has(id)) +
        (wet ? Math.sin(time * 2 + id * 0.7) * 0.012 : 0);
      tops[id] = top;
      const tile = tiles[id]!.tile;
      tile.scale.y = (top + 0.36) / 0.36;
      tile.position.y = (top - 0.36) / 2;
    }
    const progress = reduced.matches ? 1 : Math.min(1, (now - start) / 245);
    const fraction = progress * progress * (3 - 2 * progress);
    // Observing a wall or a distant cell never moves Pip or opens the wall.
    if (reading) base.copy(toPoint(0));
    else
      base
        .copy(toPoint(path[from] ?? 0))
        .lerp(toPoint(path[step] ?? 0), fraction);
    pip.position.copy(base);
    pip.position.y +=
      0.08 +
      0.042 * Math.sin(time * 3) +
      (reading || from === step ? 0 : 0.18 * Math.sin(Math.PI * progress));
    pip.rotation.y = angle + 0.13 * Math.sin(time * 2);
    pool.position.copy(base);
    const target = reading ? undefined : level === 7 ? path.at(-1) : 24;
    beacon.visible = target !== undefined && path[step] !== target;
    if (target !== undefined) {
      beacon.position.copy(toPoint(target));
      celebration.position.copy(toPoint(target));
    }
    pip.visible = comparison
      ? !!path.length
      : !!reading || level !== 7 || !!path.length;
    pool.visible = pip.visible && !reading;
    celebration.visible =
      success && step === path.length - 1 && !reading && !beacon.visible;
    celebration.material.opacity = 0.6 + Math.sin(time * 3) * 0.17;
    pip.rotation.order = "YXZ";
    pip.rotation.x = -tilt * 0.55;
    pip.rotation.z =
      celebration.visible && !reduced.matches
        ? Math.sin(progress * Math.PI * 2) * 0.24
        : 0;

    beacon.rotation.y = time * 1.6;
    beacon.position.y += 0.44 + 0.055 * Math.sin(time * 3);
    const end = step === path.length - 1;
    tiles.forEach(({ tile, label, edge }, id) => {
      const blocked = !!grid[Math.floor(id / 5)]![id % 5];
      const wet = level === 6 ? !blocked : level === 7 && blocked;
      const bank = level === 7 && !blocked && (id < 5 || id >= 20);
      const wall =
        blocked && level < 6 && !(level === 5 && !reading && visited.has(id));
      const active = visited.has(id);
      const error = !reading && end && id === bad;
      tile.material.roughness = wet ? 0.15 : 0.38;
      tile.material.emissiveIntensity = wet
        ? 1 + 0.38 * Math.sin(time * 2.7 + (id % 5) + Math.floor(id / 5))
        : 1;
      tile.material.color.setHex(
        error
          ? 0xee325d
          : wet
            ? active
              ? 0x067887
              : 0x0363cc
            : bank
              ? id < 5
                ? 0x07786f
                : 0xbd6e1d
              : wall
                ? 0x6935be
                : id === target
                  ? 0xbd6e1d
                  : active
                    ? 0x065260
                    : 0x19345e,
      );
      tile.material.emissive.setHex(
        error
          ? 0x9a1022
          : wet
            ? 0x003788
            : wall
              ? 0x260d50
              : active
                ? 0x013b40
                : 0x040d22,
      );
      edge.visible = !!(error || id === path[step] || id === target);
      edge.material.color.setHex(
        error ? 0xff839c : id === target ? gold : mint,
      );
      const currentRead = reading && id === path[step];
      if (reading && active) {
        // Keep the inspection cursor distinct from prior reads even on walls.
        tile.material.color.setHex(
          currentRead ? 0xffb636 : wall ? 0xaf59d8 : 0x067887,
        );
        tile.material.emissive.setHex(
          currentRead ? 0x692903 : wall ? 0x411659 : 0x013b40,
        );
        edge.visible = true;
        edge.material.color.setHex(
          currentRead ? 0xfff1a8 : wall ? 0xf0bcff : mint,
        );
      }
      const preview = suggested !== undefined && (id === 0 || id === suggested);
      if (preview) {
        edge.visible = true;
        edge.material.color.setHex(mint);
        tile.material.color.setHex(0x065260);
        tile.material.emissive.setHex(0x013b40);
      }
      const focus = preview || id === hovered || id === path[step] || error;
      // Light ink disappears into the amber exit glow. Deepen its
      // engraving instead, including the dry south bank in Last Crossing.
      const amber =
        currentRead ||
        (!error &&
          !wet &&
          !(reading && active) &&
          ((bank && id >= 20) || (!bank && id === target)));
      const ink = wall ? 0xe7d9ff : active || wet || bank ? 0xcafffa : 0xc3deff;
      label.material.color.setHex(amber ? 0x301806 : focus ? 0xffffff : ink);
      const opacity = focus ? 1 : amber ? Math.max(contrast, 0.69) : contrast;
      label.material.opacity += (opacity - label.material.opacity) * fade;
      label.scale.setScalar(size);
    });
    trail.forEach((line, index) => {
      line.visible = !reading && index < Math.max(from, step);
      if (!line.visible) return;
      const left = toPoint(path[index]!),
        right = toPoint(path[index + 1]!);
      if (index === Math.min(from, step) && from !== step) right.copy(base);
      line.position.copy(left).lerp(right, 0.5);
      direction.subVectors(right, left);
      const length = direction.length();
      line.visible = length > 0.38;
      if (!line.visible) return;
      line.quaternion.setFromUnitVectors(axis, direction.normalize());
      line.scale.x = length - 0.38;
    });
    renderer.render(scene, camera);
  }
  request = requestAnimationFrame(render);
  return {
    reset() {
      const view = orientation();
      view.angle = 0.57;
      view.tilt = initialTilt;
    },
    dispose() {
      cancelAnimationFrame(request);
      resize.disconnect();
      observer.disconnect();
      sparks.dispose();
      dust.material.dispose();
      canvas.removeEventListener("wheel", wheel);
      canvas.onlostpointercapture = null;
      contacts.clear();
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerleave =
        canvas.onpointerup =
        canvas.onpointercancel =
          null;
      scene.traverse((child) => {
        if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
          child.material.dispose();
          if (child instanceof THREE.Mesh) child.geometry.dispose();
        }
      });
      maps.forEach((map) => map.dispose());
      renderer.dispose();
    },
  };
}

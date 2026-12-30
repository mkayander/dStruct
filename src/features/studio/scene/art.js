import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { spectrumStops, tokens } from "#/shared/design-system/tokens/tokens";

import { createCanvasArt } from "./canvas.js";
import { clamp, mix, PI, randgen, TAU } from "./math.js";

export const rgb = (value) =>
    value
      .replace(/^#/, "")
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255),
  blend = (values, target, time) =>
    values.map((x, i) => mix(x, target[i], time));
const vector = (...coordinates) => new THREE.Vector3(...coordinates);
export { vector as V };
export const ramp = (values, time) => {
  let first = clamp(time) * (values.length - 1),
    k = Math.min(values.length - 2, Math.floor(first));
  return blend(values[k], values[k + 1], first - k);
};
// The shader and Canvas paths both consume normalized sRGB components.
export const pearl = rgb(tokens.path),
  hot = rgb(tokens.change),
  aqua = rgb(tokens.frontier),
  blue = rgb(tokens["depth-near"]),
  violet = rgb(tokens["depth-far"]);
const cold = spectrumStops.map(rgb);
export const spectrum = (time) => ramp(cold, time);
const sourceVS = `
attribute vec3 tone;
attribute vec3 info;
varying vec3 vN,vL,vW,vC,vI;
void main(){
 vW=(instanceMatrix*vec4(position,1.)).xyz;
 vN=normalize(mat3(instanceMatrix)*normal);
 vL=position; vC=tone;vI=info;
 gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const materialFS = `
varying vec3 vN,vL,vW,vC,vI;
uniform vec3 eye;
uniform float time;
float pow2(float f){return f*f;}
void main(){
 vec3 N=normalize(vN), L=vL, E=normalize(eye);
 float y=L.y+.5;
 float facing=abs(dot(N,E));
 float kind=vI.x,reflecting=vI.y,flash=vI.z;
 vec3 c=vC;
 vec3 color=vec3(0.);
 float alpha=1.;
 if(kind<.5){
   float side=max(abs(L.z),abs(L.x));
   float corner=min(abs(L.z),abs(L.x));
   float edge=smoothstep(.382,.491,corner);
   float rim=1.-facing;
   float ring=smoothstep(.454,.486,abs(L.y));
   float pat=.5+.5*cos(L.x*13.+L.z*6.+.9*y);
   float gleam=pow(abs(dot(N,normalize(vec3(-.72,.05,.694)))),12.);
   float bright=.19+.58*y+.28*pow(y,4.)+rim*.13;
   color=c*(bright*(.47+.32*facing)+.10*pat+rim*rim*.23);
   color+=vec3(.016,.03,.068)*(.55+.4*y)+pow2(gleam)*(.04+.09*y);
   color+=mix(c,vec3(1.),.38)*edge*(.21+.21*y);
   color+=mix(c,vec3(1.),.27)*pow2(ring)*(.42+.23*y);
   color+=c*(.40*exp(-y*32.)+.23*exp(-7.*(1.-y)));
   color+=.26*vec3(1.)*pow(max(0.,dot(N,normalize(vec3(.32,.54,.78)))),14.);
   color=mix(color,mix(c,vec3(1.),.28+pat*.2),max(N.y,0.)*.83);
   color+=flash*(c*.20+vec3(.073));
   if(reflecting>.5){
     float f=exp(-abs(vW.y)*1.95);
     color*=.40*f;alpha=1.;
   }
 }else if(kind<1.5){
   float rim=pow(1.-facing,1.8);
   vec3 R=reflect(-E,N);
   float top=max(0.,N.y);
   float rim2=smoothstep(.52,.98,1.-facing);
   float light=max(0.,dot(N,normalize(vec3(-.44,.78,.36))));
   color=c*(.105+.27*light+.36*rim+.37*pow(max(0.,-N.y),4.))+vec3(.018,.04,.09);
   float stripe=exp(-pow2((R.y-.51)*8.))*smoothstep(-.15,.85,-R.x);
   float stripe2=exp(-pow2((R.y+.78)*9.));
   color+=c*(stripe*.42+stripe2*.52);
   color+=mix(c,vec3(1.),.7)*pow(max(0.,dot(N,normalize(E+vec3(-.64,1.,.04)))),78.)*.98;
   color+=mix(c,vec3(1.),.34)*pow(max(0.,dot(N,normalize(E+vec3(1.2,.92,.3)))),110.)*.54;
   color+=mix(c,vec3(1.),.11)*rim*1.25+vec3(.34)*rim2;
   color+=c*flash*(.23+.09*light);
 }else{
   float top=max(0.,N.y);
   float corner=max(abs(L.x),abs(L.z));
   float edge=smoothstep(.408,.482,corner);
   float rimTop=smoothstep(.36,.485,L.y);
   float fres=pow2(1.-facing);
   float sh=dot(N,normalize(vec3(-.4,.8,.42)));
   color=c*(.14+.14*y+.46*top+.13*sh)+vec3(.02,.031,.06);
   color+=vec3(.08,.11,.14)*rimTop*edge;
   color+=mix(c,vec3(.55),.45)*.15*max(0.,sh);
   color+=c*fres*.18;
   color+=flash*(c*(.33+.18*top)+mix(c,vec3(1.),.36)*edge*rimTop*.33);
   if(reflecting>.5){color*=.27*exp(-abs(vW.y)*3.);}
 }
 gl_FragColor=vec4(color,alpha);
}`;
const floorFS = `
varying vec3 p;uniform float clock;uniform float mode;uniform float pulse;
float line(float v,float w){return 1.-smoothstep(w,w+fwidth(v)*1.1,abs(v));}
float pt(float d,float v){return abs(fract(d*v+.5)-.5)/v;}
void main(){
 vec2 a=p.xz;
 float d=length(a);
 vec2 e=a/vec2(6.7,4.35);float r=length(e)*6.7;
 float at=atan(e.x,-e.y);
 float fade=exp(-.009*d*d);
 vec3 c=mix(vec3(.017,.05,.072),vec3(.087,.043,.19),smoothstep(-7.,8.,a.x));
 vec3 col=c*.30;
 float grid=min(pt(a.x,1.),pt(a.y,1.));
 float dotg=length(vec2(pt(a.x,1.),pt(a.y,1.)));
 col+=c*line(grid,.001)*.22+c*line(dotg,.013)*2.1;
 float u=mode<.5?r:mode<1.5?length(a/vec2(1.39,.9)):length(a);
 vec3 tint=mix(vec3(.11,.83,.88),vec3(.49,.29,1.),smoothstep(-6.,6.,a.x));
 float ring=0.;
 if(mode<.5){
    float arc=1.-smoothstep(2.22,2.52,abs(at));
    float tick=abs(fract(at*33.1+.5)-.5);
    float major=abs(fract(at*6.62+.5)-.5);
    ring+=line(u-7.5,.008)*.41+line(u-7.68,.005)*.10+line(u-5.96,.008)*.24;
    ring+=line(u-7.25,.075)*line(tick,.011)*arc*.31;
    ring+=line(u-7.24,.15)*line(major,.002)*arc*.42;
    ring+=exp(-abs(u-6.7)*2.)*.26*arc;
    ring+=line(u-5.75,.004)*.20+line(u-8.5,.003)*.07;
    ring+=line(u-7.52,.022)*exp(-pow(abs(at-.94)*2.,2.))*.33;
 }else if(mode<1.5){
    ring+=line(u-5.7,.008)*.17+line(u-6.,.003)*.08+line(u-4.9,.005)*.12;
 }else{
    ring+=line(d-6.8,.008)*.25+line(d-7.,.004)*.12;
 }
 ring+=line(u-9.2,.008)*.09;
 float wave=max(0.,pulse);
 ring+=step(.001,pulse)*exp(-abs(u-11.*wave)*6.)*.77*(1.-wave);
 col+=tint*ring;
 gl_FragColor=vec4(col*fade,1.);
}`;
export function createArt(host) {
  if (process.env.NEXT_PUBLIC_DSTRUCT_RENDERER === "canvas")
    return createCanvasArt(host);
  let renderer;
  try {
    const canvas = document.createElement("canvas");
    const options = {
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    };
    const context = canvas.getContext("webgl2", options);
    if (!context) return createCanvasArt(host);
    renderer = new THREE.WebGLRenderer({
      ...options,
      context,
      canvas,
    });
    canvas.dataset.renderer = "webgl2";
  } catch {
    return createCanvasArt(host);
  }
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 180);
  const eye = {
      value: vector(0, 0.35, 1),
    },
    clock = {
      value: 0,
    },
    mode = {
      value: 0,
    },
    pulse = {
      value: 0,
    };
  const additive = {
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  };
  const background = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}",
      fragmentShader: `
  varying vec2 v;
  float bloom(vec2 ctr,vec2 size){vec2 d=(v-ctr)*size;return exp(-dot(d,d));}
  void main(){
   vec3 c=vec3(.017,.029,.065);
   c+=vec3(.003,.084,.093)*bloom(vec2(.27,.53),vec2(4.,4.7));
   c+=vec3(.08,.027,.154)*bloom(vec2(.72,.54),vec2(3.9,4.8));
   c+=vec3(.016,.03,.075)*bloom(vec2(.51,.68),vec2(4.,4.));
   vec2 px=gl_FragCoord.xy;
   c+=(fract(52.982*fract(dot(px,vec2(.06711056,.00583715))))-.5)*.008;
   gl_FragColor=vec4(c,1.);
  }`,
    }),
  );
  background.frustumCulled = false;
  background.renderOrder = -2;
  scene.add(background);
  const flat = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 72),
    new THREE.ShaderMaterial({
      ...additive,
      vertexShader:
        "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader: floorFS,
      uniforms: {
        clock,
        mode,
        pulse,
      },
    }),
  );
  flat.rotation.x = -PI / 2;
  flat.renderOrder = 1;
  scene.add(flat);
  function batch(geom, max, reflection = false) {
    const attrs = {};
    for (let id of ["tone", "info"]) {
      let values = new THREE.InstancedBufferAttribute(
        new Float32Array(max * 3),
        3,
      );
      attrs[id] = values;
      geom.setAttribute(id, values);
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader: sourceVS,
      fragmentShader: materialFS,
      uniforms: {
        eye,
        time: clock,
      },
      ...(reflection
        ? {
            ...additive,
            side: THREE.DoubleSide,
          }
        : {}),
    });
    let middle = new THREE.InstancedMesh(geom, mat, max);
    middle.frustumCulled = false;
    mat.forceSinglePass = true;
    scene.add(middle);
    middle.count = 0;
    middle.renderOrder = reflection ? 0 : 1;
    const dummy = new THREE.Object3D();
    return {
      reset() {
        middle.count = 0;
      },
      flush() {
        middle.instanceMatrix.needsUpdate =
          attrs.info.needsUpdate =
          attrs.tone.needsUpdate =
            true;
      },
      put(
        x,
        y,
        z,
        widthValue,
        heightValue,
        duration,
        angle,
        color,
        kind,
        flash = 0,
        spin = 0,
      ) {
        dummy.position.set(x, reflection ? -y : y, z);
        dummy.scale.set(widthValue, heightValue, duration);
        dummy.rotation.set(0, angle, spin);
        dummy.updateMatrix();
        middle.setMatrixAt(middle.count, dummy.matrix);
        attrs.tone.setXYZ(middle.count, ...color);
        attrs.info.setXYZ(middle.count++, kind, reflection ? 1 : 0, flash);
      },
    };
  }
  const blocks = batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.066), 480);
  const water = batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.053), 450, true);
  const balls = batch(new THREE.SphereGeometry(0.5, 54, 38), 44);
  let width, height, units;
  // Windows WebKit can stop compositing a WebGL canvas after its backing
  // buffer changes size. Keep that buffer and resize the projection and CSS
  // box instead. Other ports can use the full resolution after every resize.
  const fixedBuffer =
    navigator.platform === "Win32" &&
    navigator.vendor === "Apple Computer, Inc.";
  function opacityPoints() {
    const geo = new THREE.BufferGeometry(),
      attrs = {};
    for (let id of ["position", "shade", "sizeKind"]) {
      let values = new THREE.BufferAttribute(new Float32Array(3 * 6200), 3);
      geo.setAttribute(id, values);
      attrs[id] = values;
    }
    let count = 0;
    const scale = {
      value: 1,
    };
    const shader = new THREE.ShaderMaterial({
      ...additive,
      uniforms: {
        scale,
      },
      vertexShader: `
    attribute vec3 shade;attribute vec3 sizeKind;varying vec3 tint;varying float type;
    uniform float scale;
    void main(){vec4 p=viewMatrix*vec4(position,1.);p.z+=sizeKind.z;
     gl_Position=projectionMatrix*p;gl_PointSize=max(1.,sizeKind.x*scale);tint=shade;type=sizeKind.y;}`,
      fragmentShader: `
     varying vec3 tint;varying float type;
     void main(){vec2 v=gl_PointCoord*2.-1.;float r=dot(v,v);if(r>1.) discard;
       float a=exp(-r*4.8)*.48+exp(-r*19.)*.32+exp(-r*50.)*.2;
       if(type>.5)a=exp(-r*6.)+.6*exp(-r*65.);
       if(type>1.5){vec2 z=abs(v);a=exp(-r*14.)+.8*exp(-z.y*74.-z.x*3.)+.6*exp(-z.x*100.-z.y*5.);}
       gl_FragColor=vec4(tint*a*(1.-r),1.);}`,
    });
    let ps = new THREE.Points(geo, shader);
    ps.frustumCulled = false;
    ps.renderOrder = 4;
    scene.add(ps);
    return {
      reset() {
        count = 0;
      },
      put(x, y, z, value, color, target = 0.8, k = 0, push = 0) {
        if (target <= 0.001 || value < 0.0005 || count >= 6200) return;
        attrs.position.setXYZ(count, x, y, z);
        attrs.shade.setXYZ(
          count,
          color[0] * target,
          color[1] * target,
          color[2] * target,
        );
        attrs.sizeKind.setXYZ(count++, value, k, push);
      },
      flush() {
        scale.value = units;
        geo.setDrawRange(0, count);
        for (let key in attrs) attrs[key].needsUpdate = true;
      },
    };
  }
  const lights = opacityPoints();
  const linesGeo = new THREE.BufferGeometry(),
    lineverts = new Float32Array(63000),
    linecol = new Float32Array(63000);
  linesGeo.setAttribute("position", new THREE.BufferAttribute(lineverts, 3));
  linesGeo.setAttribute("color", new THREE.BufferAttribute(linecol, 3));
  const wires = new THREE.LineSegments(
    linesGeo,
    new THREE.ShaderMaterial({
      ...additive,
      vertexShader:
        "attribute vec3 color;varying vec3 col;void main(){col=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 col;void main(){gl_FragColor=vec4(col,1.);}",
    }),
  );
  wires.frustumCulled = false;
  wires.renderOrder = 3;
  scene.add(wires);
  let li = 0;
  function line(values, target, col, second = 1) {
    for (const point of [values, target]) {
      lineverts[li] = point.x;
      lineverts[li + 1] = point.y;
      lineverts[li + 2] = point.z;
      linecol[li++] = col[0] * second;
      linecol[li++] = col[1] * second;
      linecol[li++] = col[2] * second;
    }
  }
  const textSprites = Object.create(null);
  function label(x, y, z, val, diameter, active = "") {
    let key = "" + val + ":" + active;
    if (!textSprites[key]) {
      // Changing values can create many different labels during a long replay.
      const keys = Object.keys(textSprites);
      if (keys.length >= 128) {
        const expired = keys.find((id) => !textSprites[id].visible);
        if (expired) {
          const sprite = textSprites[expired];
          sprite.material.map.dispose();
          sprite.material.dispose();
          scene.remove(sprite);
          delete textSprites[expired];
        }
      }
      let oc = document.createElement("canvas");
      oc.width = oc.height = 192;
      let ctx = oc.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.font =
        "600 " +
        Math.min(106, Math.floor(248 / Math.max(1, String(val).length))) +
        "px Inter, Arial, sans-serif";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.shadowColor = "#03082b";
      ctx.shadowBlur = 10;
      ctx.fillText(val, 96, 101);
      const tex = new THREE.CanvasTexture(oc);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      let sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          color: 0xffffff,
          depthWrite: false,
          transparent: true,
        }),
      );
      sprite.renderOrder = 6;
      scene.add(sprite);
      textSprites[key] = sprite;
    }
    let value = textSprites[key];
    value.visible = true;
    value.position.set(x, y, z).addScaledVector(eye.value, diameter * 0.55);
    value.scale.setScalar(diameter * 0.61);
  }
  const sky = [],
    rng = randgen(783);
  for (let i = 0; i < 840; i++)
    sky.push([
      (rng() - 0.5) * 36,
      rng() * 13 - 1,
      (rng() - 0.52) * 24,
      rng(),
      rng(),
    ]);
  function begin(index, cx, cy, cz, az, el, span, shiftX, shiftY, time, wave) {
    mode.value = index;
    clock.value = time;
    pulse.value = wave;
    li = 0;
    blocks.reset();
    balls.reset();
    water.reset();
    lights.reset();
    for (let key in textSprites) textSprites[key].visible = false;
    const second = eye.value.set(
      Math.sin(az) * Math.cos(el),
      Math.sin(el),
      Math.cos(az) * Math.cos(el),
    );
    const center = vector(cx, cy, cz);
    camera.position.copy(center).addScaledVector(second, 56);
    camera.lookAt(center);
    let heightValue = (span * height) / width;
    camera.left = -span * (0.5 + shiftX);
    camera.right = span * (0.5 - shiftX);
    camera.top = heightValue * (0.5 + shiftY);
    camera.bottom = -heightValue * (0.5 - shiftY);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    units = renderer.domElement.width / span;
    for (const [x, y, z, sz, phase] of sky) {
      let first = time * 0.46 + phase * TAU;
      let intensity =
        (0.5 + 0.45 * Math.sin(first * 1.7)) *
        (0.12 + 0.78 * sz) *
        (0.43 + 0.6 * phase);
      lights.put(
        x + 0.14 * Math.sin(first),
        y + 0.24 * Math.cos(first),
        z,
        0.024 + sz ** 5 * 0.083,
        phase < 0.52 ? blue : violet,
        intensity,
        1,
      );
      if (sz > 0.973)
        lights.put(
          x + 0.14 * Math.sin(first),
          y + 0.24 * Math.cos(first),
          z,
          0.43,
          phase < 0.52 ? blue : violet,
          intensity * 0.22,
        );
    }
  }
  function render() {
    blocks.flush();
    balls.flush();
    water.flush();
    lights.flush();
    linesGeo.setDrawRange(0, li / 3);
    linesGeo.attributes.position.needsUpdate =
      linesGeo.attributes.color.needsUpdate = true;
    renderer.render(scene, camera);
  }
  let initialized = false;
  function resize(widthValue, heightValue, res) {
    width = widthValue;
    height = heightValue;
    if (fixedBuffer && initialized) return;
    renderer.setDrawingBufferSize(widthValue, heightValue, res);
    initialized = true;
  }
  return {
    begin,
    render,
    resize,
    line,
    blocks,
    water,
    balls,
    light: lights.put,
    label,
    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.map?.dispose();
        object.material?.dispose();
        if (object.isInstancedMesh) object.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
    renderer,
  };
}

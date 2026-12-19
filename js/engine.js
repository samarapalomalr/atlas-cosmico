// Motor 3D mínimo em WebGL2, sem bibliotecas: câmera orbital, nuvens de pontos,
// linhas, corpos esféricos (impostores com iluminação) e rótulos em HTML.

// ------------------------------------------------------------------ matrizes
const M4 = {
  perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  },
  lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]), -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]), 1]);
  },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
};

// ------------------------------------------------------------------ shaders
const POINT_VS = `#version 300 es
in vec3 aPos; in vec4 aColor; in float aSize;
uniform mat4 uViewProj; uniform vec3 uCam; uniform float uMode, uScale, uMin, uMax, uAlpha, uDpr, uSky;
out vec4 vColor;
void main() {
  vec3 p = uMode > 1.5 ? uCam + aPos * uSky : aPos; // modo "céu": só a direção importa
  gl_Position = uViewProj * vec4(p, 1.0);
  float s = (uMode > 0.5 && uMode < 1.5) ? aSize * uScale / max(distance(aPos, uCam), 1e-9) : aSize;
  float a = uAlpha * aColor.a;
  if (s < uMin) { a *= max(s / uMin, 0.0); s = uMin; }
  gl_PointSize = min(s, uMax) * uDpr;
  vColor = vec4(aColor.rgb, a);
}`;
const POINT_FS = `#version 300 es
precision mediump float;
in vec4 vColor; out vec4 frag;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = dot(c, c);
  if (r > 1.0) discard;
  float g = exp(-r * 4.0) + 0.6 * exp(-r * 18.0);
  frag = vec4(vColor.rgb * g * vColor.a, g * vColor.a);
}`;

const LINE_VS = `#version 300 es
in vec3 aPos; in vec4 aColor;
uniform mat4 uViewProj; uniform float uAlpha;
out vec4 vColor;
void main() { gl_Position = uViewProj * vec4(aPos, 1.0); vColor = vec4(aColor.rgb, aColor.a * uAlpha); }`;
const LINE_FS = `#version 300 es
precision mediump float;
in vec4 vColor; out vec4 frag;
void main() { frag = vec4(vColor.rgb * vColor.a, vColor.a); }`;

const BODY_VS = `#version 300 es
in vec2 aCorner;
in vec3 iPos; in vec3 iColor; in vec4 iParams; // raio, emissivo, pixels mínimos, halo
uniform mat4 uView, uProj; uniform vec3 uLight; uniform float uHalfH, uDpr;
out vec2 vUv; out vec3 vColor; out float vEmissive, vHalo; out vec3 vLight;
void main() {
  vec4 vp = uView * vec4(iPos, 1.0);
  float depth = max(-vp.z, 1e-9);
  float minR = iParams.z * uDpr * depth / (uProj[1][1] * uHalfH);
  float R = max(iParams.x, minR);
  float ext = iParams.w > 0.0 ? iParams.w : 1.0;
  vUv = aCorner * ext;
  vec4 p = vp + vec4(aCorner * R * ext, 0.0, 0.0);
  gl_Position = uProj * p;
  vColor = iColor; vEmissive = iParams.y; vHalo = ext;
  vec3 lv = (uView * vec4(uLight, 1.0)).xyz - vp.xyz;
  vLight = normalize(lv + vec3(0.0, 0.0, 1e-12));
}`;
const BODY_FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vColor; in float vEmissive, vHalo; in vec3 vLight;
out vec4 frag;
void main() {
  float r2 = dot(vUv, vUv);
  gl_FragDepth = gl_FragCoord.z;
  if (vEmissive > 0.5) {
    if (r2 <= 1.0) {
      float mu = sqrt(1.0 - r2);
      vec3 c = vColor * (0.55 + 0.45 * pow(mu, 0.6)) + 0.25;
      frag = vec4(c, 1.0);
    } else {
      float r = sqrt(r2);
      float g = exp(-(r - 1.0) * 2.2) * 0.65 * (1.0 - smoothstep(vHalo * 0.85, vHalo, r));
      gl_FragDepth = 0.9999999; // o halo não esconde o que está atrás
      frag = vec4(vColor * g, g);
    }
    return;
  }
  if (r2 > 1.0) discard;
  vec3 n = vec3(vUv, sqrt(1.0 - r2));
  float d = max(dot(n, vLight), 0.0);
  float rim = pow(1.0 - n.z, 3.0) * 0.25;
  vec3 c = vColor * (0.06 + 0.94 * d) + vColor * rim * d;
  frag = vec4(c, 1.0);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const loc = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); loc[u.name] = gl.getUniformLocation(p, u.name); }
  const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < na; i++) { const a = gl.getActiveAttrib(p, i); loc[a.name] = gl.getAttribLocation(p, a.name); }
  return { p, loc };
}

// ------------------------------------------------------------------ visualizador
export class Viewer {
  constructor(canvas, labelLayer, opts = {}) {
    this.canvas = canvas;
    this.labelLayer = labelLayer;
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error("WebGL2 indisponível");
    this.gl = gl;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.progPoints = compile(gl, POINT_VS, POINT_FS);
    this.progLines = compile(gl, LINE_VS, LINE_FS);
    this.progBodies = compile(gl, BODY_VS, BODY_FS);
    this.layers = [];
    this.bodies = [];
    this.labels = [];
    this.labelEls = new Map();
    this.light = [0, 0, 0];
    this.background = opts.background || [0.01, 0.012, 0.025];
    this.fov = 50 * Math.PI / 180;
    this.cam = { target: [0, 0, 0], yaw: 0.6, pitch: 0.5, dist: 10 };
    this.goal = null;
    this.minDist = opts.minDist ?? 1e-6;
    this.maxDist = opts.maxDist ?? 1e7;
    this.onPick = null;
    this._setupBodies();
    this._bindInput();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width); this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  // ---- camadas de pontos e linhas
  _buffer(data) {
    const gl = this.gl, b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    return b;
  }

  /** positions: Float32Array xyz; colors: Float32Array rgba; sizes: Float32Array. */
  addPoints({ positions, colors, sizes, mode = "pixel", scale = 1, min = 0.6, max = 40, alpha = 1, order = 0, depth = false }) {
    const layer = { kind: "points", n: positions.length / 3, mode, scale, min, max, alpha, order, depth, visible: true,
      pos: this._buffer(positions), col: this._buffer(colors), size: this._buffer(sizes) };
    layer.update = (p, c, s) => {
      const gl = this.gl;
      if (p) { gl.bindBuffer(gl.ARRAY_BUFFER, layer.pos); gl.bufferData(gl.ARRAY_BUFFER, p, gl.DYNAMIC_DRAW); layer.n = p.length / 3; }
      if (c) { gl.bindBuffer(gl.ARRAY_BUFFER, layer.col); gl.bufferData(gl.ARRAY_BUFFER, c, gl.DYNAMIC_DRAW); }
      if (s) { gl.bindBuffer(gl.ARRAY_BUFFER, layer.size); gl.bufferData(gl.ARRAY_BUFFER, s, gl.DYNAMIC_DRAW); }
    };
    this.layers.push(layer);
    this.layers.sort((a, b) => a.order - b.order);
    return layer;
  }

  /** Linhas: positions xyz em pares (LINES) ou sequência (LINE_STRIP); colors rgba por vértice. */
  addLines({ positions, colors, strip = false, alpha = 1, order = 1, depth = true, local = false }) {
    const layer = { kind: "lines", n: positions.length / 3, strip, alpha, order, depth, local, visible: true,
      pos: this._buffer(positions), col: this._buffer(colors) };
    layer.update = (p, c) => {
      const gl = this.gl;
      if (p) { gl.bindBuffer(gl.ARRAY_BUFFER, layer.pos); gl.bufferData(gl.ARRAY_BUFFER, p, gl.DYNAMIC_DRAW); layer.n = p.length / 3; }
      if (c) { gl.bindBuffer(gl.ARRAY_BUFFER, layer.col); gl.bufferData(gl.ARRAY_BUFFER, c, gl.DYNAMIC_DRAW); }
    };
    this.layers.push(layer);
    this.layers.sort((a, b) => a.order - b.order);
    return layer;
  }

  _setupBodies() {
    const gl = this.gl;
    this.bodyVAO = gl.createVertexArray();
    this.quad = this._buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.inst = gl.createBuffer();
  }

  /** bodies: [{pos:[x,y,z], radius, color:[r,g,b], emissive, minPx, halo}] */
  setBodies(bodies) { this.bodies = bodies; }

  // ---- câmera
  eye() {
    const { target, yaw, pitch, dist } = this.cam;
    return [target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
      target[1] + dist * Math.sin(pitch),
      target[2] + dist * Math.cos(pitch) * Math.cos(yaw)];
  }

  flyTo({ target, dist, yaw, pitch }, duration = 1.2) {
    this.goal = { from: { ...this.cam, target: [...this.cam.target] },
      to: { target: target || this.cam.target, dist: dist ?? this.cam.dist, yaw: yaw ?? this.cam.yaw, pitch: pitch ?? this.cam.pitch },
      t0: performance.now(), dur: duration * 1000 };
  }

  follow(getTarget) { this.following = getTarget; }

  _animateCamera() {
    if (this.following) {
      const t = this.following();
      if (t && !this.goal) this.cam.target = t;
      if (t && this.goal) this.goal.to.target = t;
    }
    if (!this.goal) return;
    const g = this.goal;
    let k = Math.min(1, (performance.now() - g.t0) / g.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const lerp = (a, b) => a + (b - a) * e;
    this.cam.target = g.from.target.map((v, i) => lerp(v, g.to.target[i]));
    this.cam.dist = Math.exp(lerp(Math.log(g.from.dist), Math.log(g.to.dist)));
    let dy = g.to.yaw - g.from.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.cam.yaw = g.from.yaw + dy * e;
    this.cam.pitch = lerp(g.from.pitch, g.to.pitch);
    if (k >= 1) this.goal = null;
  }

  _bindInput() {
    const c = this.canvas;
    const pointers = new Map();
    let downAt = null, lastPinch = null;
    c.addEventListener("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      this.goal = null;
    });
    c.addEventListener("pointermove", (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      if (pointers.size === 1) {
        const dx = e.clientX - p.x, dy = e.clientY - p.y;
        this.cam.yaw -= dx * 0.005;
        this.cam.pitch = Math.max(-1.5, Math.min(1.5, this.cam.pitch + dy * 0.005));
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinch) this.zoom(lastPinch / d);
        lastPinch = d;
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = null;
      if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5 && performance.now() - downAt.t < 400) {
        const r = c.getBoundingClientRect();
        this._click(e.clientX - r.left, e.clientY - r.top);
      }
      downAt = null;
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", (e) => { e.preventDefault(); this.goal = null; this.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
    c.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }[e.key];
      if (step) { this.cam.yaw += step[0]; this.cam.pitch = Math.max(-1.5, Math.min(1.5, this.cam.pitch + step[1])); e.preventDefault(); }
      if (e.key === "+" || e.key === "=") this.zoom(0.8);
      if (e.key === "-") this.zoom(1.25);
    });
  }

  zoom(f) { this.cam.dist = Math.max(this.minDist, Math.min(this.maxDist, this.cam.dist * f)); }

  // ---- projeção e rótulos
  project(p) {
    const m = this.viewProj;
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    if (w <= 0) return null;
    return [(x / w * 0.5 + 0.5) * this.w, (1 - (y / w * 0.5 + 0.5)) * this.h, w];
  }

  /** labels: [{id, text, pos, cls, priority, pick}] — rótulos com prioridade maior vencem sobreposições. */
  setLabels(labels) { this.labels = labels; }

  _drawLabels() {
    // áreas da interface por cima da cena: rótulos ali ficariam ilegíveis
    const used = [];
    for (const el of document.querySelectorAll(".occluder")) {
      if (el.hidden) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height) used.push([r.left + r.width / 2, r.top + r.height / 2, r.width + 8, r.height]);
    }
    const seen = new Set();
    const sorted = [...this.labels].sort((a, b) => (b.priority || 0) - (a.priority || 0));
    for (const l of sorted) {
      const s = this.project(l.pos);
      let el = this.labelEls.get(l.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "label " + (l.cls || "");
        el.textContent = l.text;
        this.labelLayer.appendChild(el);
        this.labelEls.set(l.id, el);
      }
      if (el.textContent !== l.text) el.textContent = l.text;
      const wpx = l.text.length * 6.5 + 14;
      const ok = s && s[0] > -50 && s[0] < this.w + 50 && s[1] > -20 && s[1] < this.h + 20 && !l.hidden &&
        !used.some((u) => Math.abs(u[0] - (s[0] + wpx / 2)) < (u[2] + wpx) / 2 && Math.abs(u[1] - s[1]) < (u[3] || 0) / 2 + 9);
      if (ok) {
        used.push([s[0] + wpx / 2, s[1], wpx, 12]);
        // empurra o rótulo para fora do disco do corpo quando ele aparece grande
        const rpx = l.radius ? Math.min(400, l.radius / s[2] * (this.h / 2) / Math.tan(this.fov / 2)) : 0;
        el.style.transform = `translate(${(s[0] + rpx * 0.75).toFixed(1)}px, ${(s[1] + rpx * 0.75).toFixed(1)}px)`;
        el.style.display = "";
        l._screen = s;
      } else {
        el.style.display = "none";
        l._screen = null;
      }
      seen.add(l.id);
    }
    for (const [id, el] of this.labelEls) if (!seen.has(id)) { el.remove(); this.labelEls.delete(id); }
  }

  _click(x, y) {
    if (!this.onPick) return;
    this.lastClick = [x, y];
    let best = null, bd = 18;
    for (const l of this.labels) {
      if (!l.pick) continue;
      const s = this.project(l.pos);
      if (!s) continue;
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d < bd) { bd = d; best = l; }
    }
    this.onPick(best, x, y);
  }

  // ---- desenho
  render() {
    const gl = this.gl;
    this._animateCamera();
    const eye = this.eye();
    const near = Math.max(this.cam.dist * 1e-3, 1e-9), far = this.cam.dist * 1e5 + 1;
    const proj = M4.perspective(this.fov, this.w / this.h, near, far);
    const view = M4.lookAt(eye, this.cam.target, [0, 1, 0]);
    const t = this.cam.target;
    // matriz com a origem no alvo da câmera: corpos são enviados já relativos ao alvo
    // (em precisão dupla no JS), o que evita tremedeira ao chegar perto de uma lua.
    this.viewLocal = M4.lookAt([eye[0] - t[0], eye[1] - t[1], eye[2] - t[2]], [0, 0, 0], [0, 1, 0]);
    this.view = view; this.proj = proj; this.viewProj = M4.mul(proj, view); this.eyePos = eye;
    this.viewProjLocal = M4.mul(proj, this.viewLocal);
    if (this.beforeDraw) this.beforeDraw();

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(...this.background, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);

    const drawLayer = (L) => {
      if (!L.visible || !L.n) return;
      if (L.kind === "points") {
        const { p, loc } = this.progPoints;
        gl.useProgram(p);
        if (L.depth) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.uniformMatrix4fv(loc.uViewProj, false, this.viewProj);
        gl.uniform3fv(loc.uCam, eye);
        gl.uniform1f(loc.uMode, L.mode === "world" ? 1 : L.mode === "sky" ? 2 : 0);
        gl.uniform1f(loc.uSky, far * 0.5);
        gl.uniform1f(loc.uScale, L.scale); gl.uniform1f(loc.uMin, L.min); gl.uniform1f(loc.uMax, L.max);
        gl.uniform1f(loc.uAlpha, L.alpha); gl.uniform1f(loc.uDpr, this.dpr);
        this._attr(loc.aPos, L.pos, 3); this._attr(loc.aColor, L.col, 4); this._attr(loc.aSize, L.size, 1);
        gl.drawArrays(gl.POINTS, 0, L.n);
      } else {
        const { p, loc } = this.progLines;
        gl.useProgram(p);
        if (L.depth) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(loc.uViewProj, false, L.local ? this.viewProjLocal : this.viewProj);
        gl.uniform1f(loc.uAlpha, L.alpha);
        this._attr(loc.aPos, L.pos, 3); this._attr(loc.aColor, L.col, 4);
        gl.drawArrays(L.strip ? gl.LINE_STRIP : gl.LINES, 0, L.n);
      }
    };

    for (const L of this.layers) if (L.order < 5) drawLayer(L);
    this._drawBodies();
    for (const L of this.layers) if (L.order >= 5) drawLayer(L);
    this._drawLabels();
  }

  _attr(loc, buf, size) {
    if (loc === undefined || loc < 0) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc, 0);
  }

  _drawBodies() {
    const n = this.bodies.length;
    if (!n) return;
    const gl = this.gl, { p, loc } = this.progBodies;
    const data = new Float32Array(n * 10);
    const tg = this.cam.target;
    this.bodies.forEach((b, i) => {
      data.set([b.pos[0] - tg[0], b.pos[1] - tg[1], b.pos[2] - tg[2], b.color[0], b.color[1], b.color[2],
        b.radius, b.emissive ? 1 : 0, b.minPx ?? 3, b.halo ?? 0], i * 10);
    });
    gl.useProgram(p);
    gl.bindVertexArray(this.bodyVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(loc.aCorner);
    gl.vertexAttribPointer(loc.aCorner, 2, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(loc.aCorner, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    const stride = 40;
    for (const [name, size, off] of [["iPos", 3, 0], ["iColor", 3, 12], ["iParams", 4, 24]]) {
      gl.enableVertexAttribArray(loc[name]);
      gl.vertexAttribPointer(loc[name], size, gl.FLOAT, false, stride, off);
      gl.vertexAttribDivisor(loc[name], 1);
    }
    gl.uniformMatrix4fv(loc.uView, false, this.viewLocal);
    gl.uniformMatrix4fv(loc.uProj, false, this.proj);
    gl.uniform3fv(loc.uLight, this.light.map((v, i) => v - tg[i]));
    gl.uniform1f(loc.uHalfH, this.canvas.height / 2);
    gl.uniform1f(loc.uDpr, this.dpr);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.bindVertexArray(null);
  }

  start(onFrame) {
    const loop = (t) => {
      onFrame && onFrame(t);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/** Cor aproximada de uma estrela a partir do índice de cor B−V. */
export function bvToRgb(bv) {
  const t = Math.max(-0.4, Math.min(2.0, bv ?? 0.6));
  const stops = [[-0.4, [0.61, 0.70, 1.0]], [0.0, [0.79, 0.84, 1.0]], [0.4, [0.97, 0.96, 1.0]],
    [0.8, [1.0, 0.92, 0.80]], [1.2, [1.0, 0.82, 0.62]], [1.6, [1.0, 0.70, 0.45]], [2.0, [1.0, 0.58, 0.35]]];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i];
      const k = (t - a) / (b - a);
      return ca.map((v, j) => v + (cb[j] - v) * k);
    }
  }
  return stops[stops.length - 1][1];
}

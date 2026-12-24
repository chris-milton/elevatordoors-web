'use strict';

// A small WebGL 2 renderer, just what the entrance needs: metals and paints
// under a studio's light, one lamp that casts shadows, parts shown in phantom
// over the rest, and lines. Nothing to download.
const Matrix = {
  identity: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  // Column by column, a after b.
  times(a, b) {
    const m = new Array(16);
    for (let c = 0; c < 4; ++c)
      for (let r = 0; r < 4; ++r)
        m[4 * c + r] = a[r] * b[4 * c] + a[4 + r] * b[4 * c + 1] + a[8 + r] * b[4 * c + 2] + a[12 + r] * b[4 * c + 3];
    return m;
  },
  place(x, y, z, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn);
    return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  },
  // A shape a unit long along x, stretched between two points in a plane
  // square to z, and as it was across.
  between([x0, y0, z], [x1, y1]) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1e-9;
    return [dx, dy, 0, 0, -dy / l, dx / l, 0, 0, 0, 0, 1, 0, x0, y0, z, 1];
  },
  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  },
  ortho(r, near, far) { return [1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, 2 / (near - far), 0, 0, 0, (far + near) / (near - far), 1]; },
  look(eye, at, up) {
    const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
    const times = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = unit(eye.map((v, i) => v - at[i])), x = unit(times(up, z)), y = times(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  },
  apply(m, [x, y, z]) {
    return [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
  },
};

// Part of the scene: shapes by material, moved together, and parts moving
// with it.
class Part {
  constructor(parent = null) {
    this.children = [];
    this.shapes = new Map();
    this.local = Matrix.identity();
    this.world = this.local;
    this.visible = true;
    this.airy = false;  // casts no shadow, nor does what is on it
    if (parent) parent.children.push(this);
  }
  put(material, ...shapes) {
    if (!this.shapes.has(material)) this.shapes.set(material, new Shapes.Shape());
    this.shapes.get(material).add(...shapes);
    return this;
  }
  at(x, y, z = 0, turn = 0) { this.local = Matrix.place(x, y, z, turn); return this; }
  stretch(from, to) { this.local = Matrix.between(from, to); return this; }
}

const Renderer = (() => {
  const Vertex = `#version 300 es
    layout(location = 0) in vec3 aPoint;
    layout(location = 1) in vec3 aNormal;
    uniform mat4 uModel, uView;
    out vec3 vPoint, vLocal;
    centroid out vec3 vNormal;
    void main() {
      vec4 p = uModel * vec4(aPoint, 1.0);
      vPoint = p.xyz;
      vLocal = aPoint;
      vec3 x = uModel[0].xyz, y = uModel[1].xyz, z = uModel[2].xyz;
      vNormal = mat3(cross(y, z), cross(z, x), cross(x, y)) * aNormal;
      gl_Position = uView * p;
    }`;

  // With shadows or without, where a lesser graphics card is to be spared them.
  const Fragment = (shadows) => `#version 300 es
    ${shadows ? '#define SHADOWS' : ''}
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 vPoint, vLocal;
    centroid in vec3 vNormal;
    uniform vec3 uEye, uColor, uSun;
    uniform float uMetal, uRough, uGlow, uTexel, uExposure;
    uniform int uPattern;
    #ifdef SHADOWS
    uniform mat4 uLight;
    uniform sampler2DShadow uShadow;
    #endif
    out vec4 color;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }

    // The room round the entrance: a dim floor, gray walls, a paler ceiling
    // with two long lamps in it, blurred as the surface is rough.
    vec3 room(vec3 d, float rough) {
      float soft = 0.12 + rough;
      vec3 c = mix(vec3(0.10, 0.10, 0.11), vec3(0.34, 0.35, 0.37), smoothstep(-soft, soft, d.y + 0.05));
      c = mix(c, vec3(0.62, 0.65, 0.70), smoothstep(0.25 - soft, 0.75 + 0.5 * soft, d.y));
      float w = 0.03 + 0.45 * rough;
      float a = smoothstep(0.16 + w, 0.16 - w, abs(d.x + 0.35)), b = smoothstep(0.10 + w, 0.10 - w, abs(d.x - 0.55));
      float up = smoothstep(-0.25 - rough, 0.35, d.y);
      c += up * (a * vec3(1.6, 1.55, 1.45) + b * vec3(0.9, 1.0, 1.15)) / (1.0 + 2.5 * rough);
      return c;
    }

    #ifdef SHADOWS
    float lit(vec3 n) {
      vec4 q = uLight * vec4(vPoint + n * uTexel * 1.6, 1.0);
      vec3 s = q.xyz * 0.5 + 0.5;
      if (any(lessThan(s, vec3(0.0))) || any(greaterThan(s, vec3(1.0)))) return 1.0;
      float sum = 0.0, e = 1.0 / float(textureSize(uShadow, 0).x);
      for (int y = -1; y <= 1; ++y)
        for (int x = -1; x <= 1; ++x) sum += texture(uShadow, vec3(s.xy + vec2(x, y) * e * 1.7, s.z - 0.0004));
      return sum / 9.0;
    }
    #else
    float lit(vec3 n) { return 1.0; }
    #endif

    void main() {
      vec3 n = normalize(vNormal), v = normalize(uEye - vPoint);
      if (dot(n, v) < 0.0) n = -n;
      vec3 albedo = uColor;
      float rough = uRough;
      if (uPattern == 1) {
        // Stainless, brushed up and down.
        float wide = length(vec2(dFdx(vLocal.x), dFdy(vLocal.x)));
        float g = (noise(vec2(vLocal.x * 2600.0, vLocal.y * 9.0)) - 0.5) * smoothstep(0.7, 0.15, wide * 2600.0)
                  + 0.5 * (noise(vec2(vLocal.x * 260.0, vLocal.y * 1.5)) - 0.5) * smoothstep(0.7, 0.15, wide * 260.0);
        n = normalize(n + vec3(0.05 * g, 0.0, 0.0));
        albedo *= 1.0 + 0.10 * g;
      } else if (uPattern == 2) {
        // Tile: joints every foot.
        vec2 t = abs(fract(vPoint.xz / 0.3048) - 0.5);
        float joint = smoothstep(0.492, 0.486, max(t.x, t.y));
        albedo *= mix(0.55, 0.92 + 0.12 * hash(floor(vPoint.xz / 0.3048)), joint);
        rough = mix(0.9, rough, joint);
      } else if (uPattern == 3) {
        // Block wall, painted once.
        vec2 b = vPoint.xy / vec2(0.4064, 0.2032);
        b.x += 0.5 * mod(floor(b.y), 2.0);
        vec2 t = abs(fract(b) - 0.5) * vec2(0.4064, 0.2032);
        float joint = smoothstep(0.2032 - 0.006, 0.2032 - 0.009, t.x) * smoothstep(0.1016 - 0.006, 0.1016 - 0.009, t.y);
        bool front = abs(n.z) > 0.5;
        albedo *= (front ? mix(0.72, 1.0, joint) : 1.0) * (0.88 + 0.12 * noise(vPoint.xy * 90.0 + vPoint.z * 40.0) + 0.12 * noise(vPoint.yx * mat2(0.8, 0.6, -0.6, 0.8) * 230.0));
      } else if (uPattern == 4) {
        // Paint on sheet steel, handled for years.
        albedo *= 0.93 + 0.10 * noise(vLocal.xy * 14.0) + 0.05 * mix(0.5, noise(vLocal.xy * 160.0), smoothstep(0.7, 0.15, length(fwidth(vLocal.xy)) * 160.0));
      } else if (uPattern == 5) {
        // Wood, along x.
        albedo *= 0.75 + 0.5 * noise(vec2(vLocal.x * 5.0, vLocal.y * 240.0 + 6.0 * noise(vLocal.xz * 9.0)));
      } else if (uPattern == 6) {
        // Wood-grained laminate, its grain up and down.
        float a = vLocal.x + vLocal.z;
        a += 0.012 * noise(vec2(a * 5.0, vLocal.y * 1.6));
        float fine = smoothstep(0.7, 0.15, fwidth(a) * 420.0);
        albedo *= 0.72 + 0.3 * noise(vec2(a * 34.0, vLocal.y * 0.7)) + 0.2 * noise(vec2(a * 130.0, vLocal.y * 1.4)) + 0.16 * mix(0.5, noise(vec2(a * 420.0, vLocal.y * 5.0)), fine);
      }

      // An edge eased within a pixel or so shines no more sharply than a
      // pixel can show.
      vec3 across = dFdx(vNormal), down = dFdy(vNormal);
      rough = sqrt(min(1.0, rough * rough + min(0.35, 0.5 * (dot(across, across) + dot(down, down)))));

      float nv = max(dot(n, v), 0.001), shade = dot(n, uSun) > 0.0 ? lit(n) : 0.0;
      vec3 f0 = mix(vec3(0.04), albedo, uMetal);
      // What the room gives, and its reflection (Karis's fit).
      vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
      float a004 = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
      vec2 ab = vec2(-1.04, 1.04) * a004 + r.zw;
      vec3 around = room(n, 1.0) * albedo * (1.0 - uMetal) * mix(0.6, 0.9, shade);
      around += room(reflect(-v, n), rough) * (f0 * ab.x + ab.y) * mix(0.62, 1.0, shade);
      // The lamp that casts the shadows, over the car, and a weaker one in
      // the lobby.
      vec3 sum = around;
      for (int k = 0; k < 2; ++k) {
        vec3 l = k == 0 ? uSun : normalize(vec3(0.35, 0.55, -0.8));
        float power = k == 0 ? 2.3 * shade : 0.6;
        float nl = dot(n, l);
        if (nl <= 0.0 || power <= 0.0) continue;
        vec3 h = normalize(l + v);
        float nh = max(dot(n, h), 0.0), vh = max(dot(v, h), 0.0), m = max(rough * rough, 0.02), m2 = m * m;
        float d = nh * nh * (m2 - 1.0) + 1.0;
        float spec = m2 / (3.1416 * d * d) / (4.0 * mix(nl, 1.0, 0.5 * m) * mix(nv, 1.0, 0.5 * m));
        vec3 f = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
        sum += power * nl * (albedo * (1.0 - uMetal) * (1.0 - f) + min(spec, 24.0) * f);
      }
      sum = mix(sum, uColor * 1.15, uGlow) * uExposure;
      // Rolled off like film, then for the screen.
      sum = clamp(sum * (2.51 * sum + 0.03) / (sum * (2.43 * sum + 0.59) + 0.14), 0.0, 1.0);
      sum = pow(sum, vec3(1.0 / 2.2));
      color = vec4(sum, 1.0);
    }`;

  // Parts in phantom: a tint, clear head-on and plainer toward its edges.
  // Many lie one behind another, so they are kept simple.
  const Phantom = `#version 300 es
    precision highp float;
    in vec3 vPoint, vLocal;
    centroid in vec3 vNormal;
    uniform vec3 uEye, uColor, uSun;
    uniform float uAlpha;
    out vec4 color;
    void main() {
      vec3 n = normalize(vNormal), v = normalize(uEye - vPoint);
      if (dot(n, v) < 0.0) n = -n;
      vec3 c = sqrt(uColor * (0.75 + 0.9 * max(dot(n, uSun), 0.0) + 0.2 * n.y));
      float alpha = uAlpha * (1.0 + 3.5 * pow(1.0 - dot(n, v), 3.0));
      color = vec4(min(c, 1.0) * alpha, alpha);
    }`;

  const Shade = `#version 300 es
    precision highp float;
    in vec3 vPoint, vLocal;
    centroid in vec3 vNormal;
    void main() {}`;

  // How far away what is under the pointer is, in four bytes.
  // As far as the pointer can pick a point out.
  const Reach = 64;
  const Range = `#version 300 es
    precision highp float;
    in vec3 vPoint, vLocal;
    centroid in vec3 vNormal;
    uniform vec3 uEye;
    out vec4 color;
    void main() {
      float d = clamp(length(vPoint - uEye) / ${Reach}.0, 0.0, 0.999999);
      vec4 p = fract(d * vec4(1.0, 255.0, 65025.0, 16581375.0));
      color = p - p.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
    }`;

  const Line = `#version 300 es
    precision highp float;
    in vec3 vPoint, vLocal;
    centroid in vec3 vNormal;
    uniform vec4 uInk;
    out vec4 color;
    void main() { color = vec4(uInk.rgb * uInk.a, uInk.a); }`;

  const Backdrop = [`#version 300 es
    out vec2 vAt;
    void main() {
      vAt = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      gl_Position = vec4(vAt, 0.0, 1.0);
    }`, `#version 300 es
    precision highp float;
    in vec2 vAt;
    uniform vec3 uTop, uBottom;
    out vec4 color;
    void main() {
      vec3 c = mix(uBottom, uTop, smoothstep(-1.0, 1.0, vAt.y));
      color = vec4(c + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5) - 0.5) / 255.0, 1.0);
    }`];

  const ShadowSize = 2048;
  const Sun = (() => { const v = [-0.42, 0.72, 0.80], l = Math.hypot(...v); return v.map((c) => c / l); })();

  return class Renderer {
    static FieldOfView = (30 * Math.PI) / 180;
    // What there is to light: its middle, how far the shadows reach from there
    // and through it, how far back the whole of it is seen from, and how far
    // it goes on behind what is looked at. A bigger scene sets its own room.
    static Entrance = { middle: [0, 1.35, 0], radius: 2.6, deep: 6, whole: 3, beyond: 9 };

    constructor(canvas) {
      this.canvas = canvas;
      this.room = Renderer.Entrance;
      this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
      if (!this.gl) throw new Error('WebGL 2 is not available');
      this.start();
    }

    // Everything on the graphics card, made afresh if it was ever lost.
    start() {
      const gl = this.gl;
      const program = (vertex, fragment) => {
        const p = gl.createProgram();
        for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
          const s = gl.createShader(kind);
          gl.shaderSource(s, source);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
          gl.attachShader(p, s);
        }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
        const uniforms = {};
        const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
        for (let i = 0; i < count; ++i) {
          const { name } = gl.getActiveUniform(p, i);
          uniforms[name] = gl.getUniformLocation(p, name);
        }
        return { p, u: uniforms };
      };
      // Made when first drawn with, since most only ever need the one.
      const mains = new Map();
      this.main = (shadows) => {
        if (!mains.has(shadows)) mains.set(shadows, program(Vertex, Fragment(shadows)));
        return mains.get(shadows);
      };
      this.shadowMap = null;
      this.phantom = program(Vertex, Phantom);
      this.shade = program(Vertex, Shade);
      this.range = program(Vertex, Range);
      this.line = program(Vertex, Line);
      this.backdrop = program(...Backdrop);
      this.meshes = new WeakMap();
      this.empty = gl.createVertexArray();

      this.pickBuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickBuffer);
      for (const [format, attachment] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) {
        const b = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, b);
        gl.renderbufferStorage(gl.RENDERBUFFER, format, 1, 1);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attachment, gl.RENDERBUFFER, b);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.DEPTH_TEST);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    // The map the shadows are drawn from, how far from the lamp each thing is.
    mapShadows() {
      const gl = this.gl;
      this.shadowMap = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, ShadowSize, ShadowSize);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
                            [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
                            [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.shadowBuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowMap, 0);
      gl.drawBuffers([gl.NONE]);
    }

    mesh(shape) {
      let mesh = this.meshes.get(shape);
      if (mesh) return mesh;
      const gl = this.gl;
      const buffer = (target, data) => {
        gl.bindBuffer(target, gl.createBuffer());
        gl.bufferData(target, data, gl.STATIC_DRAW);
      };
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      [shape.points, shape.normals].forEach((list, i) => {
        buffer(gl.ARRAY_BUFFER, new Float32Array(list));
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
      });
      buffer(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shape.faces));
      const lines = gl.createVertexArray();
      if (shape.lines.length) {
        gl.bindVertexArray(lines);
        buffer(gl.ARRAY_BUFFER, new Float32Array(shape.lines));
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      }
      gl.bindVertexArray(null);
      // Where it is and how far it reaches along its least side, to order by.
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      shape.points.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3], v); high[i % 3] = Math.max(high[i % 3], v); });
      const middle = shape.points.length ? low.map((v, i) => (v + high[i]) / 2) : [0, 0, 0];
      const reach = shape.points.length ? Math.min(...high.map((v, i) => v - low[i])) / 2 : 0;
      mesh = { vao, count: shape.faces.length, lines, lineCount: shape.lines.length / 3, middle, reach };
      this.meshes.set(shape, mesh);
      return mesh;
    }

    // What there is to draw: solid, in phantom, and lines alone.
    gather(root, phantom) {
      const solid = [], ghost = [], ink = [];
      const visit = (part, world, airy) => {
        if (!part.visible) return;
        airy = airy || part.airy;
        part.world = Matrix.times(world, part.local);
        for (const [material, shape] of part.shapes) {
          const item = { material, shape, world: part.world, airy };
          if (material.ink) ink.push(item);
          else if (material.phantom && phantom) ghost.push(item);
          else solid.push(item);
        }
        for (const child of part.children) visit(child, part.world, airy);
      };
      visit(root, Matrix.identity(), false);
      return { solid, ghost, ink };
    }

    view(camera, width, height) {
      const near = Math.max(0.01, camera.distance * 0.04), far = camera.distance + this.room.beyond;
      return Matrix.times(Matrix.perspective(Renderer.FieldOfView, width / height, near, far), Matrix.look(camera.eye, camera.target, [0, 1, 0]));
    }

    drawAll(program, items, each = () => {}) {
      const gl = this.gl;
      for (const item of items) {
        const mesh = this.mesh(item.shape);
        gl.uniformMatrix4fv(program.u.uModel, false, item.world);
        each(item.material);
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
      }
    }

    // The shadows, over as much of the room as is in view, the map kept to
    // whole texels so they don't crawl as the view turns.
    cast(solid, camera) {
      const { gl, room } = this;
      if (!this.shadowMap) this.mapShadows();
      const radius = Math.min(room.radius, 0.05 * 1.3 ** Math.ceil(Math.log((camera.distance * 0.42) / 0.05) / Math.log(1.3)));
      const whole = Math.min(1, Math.max(0, (camera.distance - room.whole) / 2));
      const middle = camera.target.map((v, i) => v + (room.middle[i] - v) * whole);
      const turn = Matrix.look(Sun, [0, 0, 0], [0, 1, 0]);
      const texel = (2 * radius) / ShadowSize;
      const at = Matrix.apply(turn, middle).slice(0, 2).map((v) => Math.round(v / texel) * texel);
      turn[12] -= at[0];
      turn[13] -= at[1];
      const light = Matrix.times(Matrix.ortho(radius, -room.deep, room.deep), turn);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
      gl.viewport(0, 0, ShadowSize, ShadowSize);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 2);
      gl.useProgram(this.shade.p);
      gl.uniformMatrix4fv(this.shade.u.uView, false, light);
      this.drawAll(this.shade, solid.filter((item) => !item.airy));
      gl.disable(gl.POLYGON_OFFSET_FILL);
      return { light, texel };
    }

    draw(root, camera, { phantom, shadows = true, top, bottom, edge }) {
      const gl = this.gl;
      if (gl.isContextLost()) return;
      const { width, height } = this.canvas;
      const { solid, ghost, ink } = this.gather(root, phantom);
      const main = this.main(shadows), sun = shadows && this.cast(solid, camera);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.depthMask(false);
      gl.useProgram(this.backdrop.p);
      gl.uniform3fv(this.backdrop.u.uTop, top);
      gl.uniform3fv(this.backdrop.u.uBottom, bottom);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);

      const view = this.view(camera, width, height);
      const { u } = main;
      gl.useProgram(main.p);
      gl.uniformMatrix4fv(u.uView, false, view);
      gl.uniform3fv(u.uEye, camera.eye);
      gl.uniform3fv(u.uSun, Sun);
      gl.uniform1f(u.uExposure, 0.72);
      if (shadows) {
        gl.uniformMatrix4fv(u.uLight, false, sun.light);
        gl.uniform1f(u.uTexel, sun.texel);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
        gl.uniform1i(u.uShadow, 0);
      }
      const wear = (m) => {
        gl.uniform3fv(u.uColor, m.color);
        gl.uniform1f(u.uMetal, m.metal || 0);
        gl.uniform1f(u.uRough, m.rough ?? 0.5);
        gl.uniform1f(u.uGlow, m.glow || 0);
        gl.uniform1i(u.uPattern, m.pattern || 0);
      };
      // Nearest first, so what they hide is never shaded.
      const away = ({ shape, world }) => {
        const q = Matrix.apply(world, this.mesh(shape).middle);
        return Math.hypot(q[0] - camera.eye[0], q[1] - camera.eye[1], q[2] - camera.eye[2]) - this.mesh(shape).reach;
      };
      const near = (items) => items.map((item) => [away(item), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);
      this.drawAll(main, near(solid), wear);

      // In phantom, farthest first, then their edges and the lines.
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      // Fainter close up, where they stand before what is being looked at.
      const faint = Math.min(1, Math.max(0.35, camera.distance / 2.5));
      const p = this.phantom;
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u.uView, false, view);
      gl.uniform3fv(p.u.uEye, camera.eye);
      gl.uniform3fv(p.u.uSun, Sun);
      gl.uniform1f(p.u.uAlpha, 0.1 * faint);
      this.drawAll(p, near(ghost).reverse(), (m) => gl.uniform3fv(p.u.uColor, m.color));
      gl.useProgram(this.line.p);
      gl.uniformMatrix4fv(this.line.u.uView, false, view);
      for (const item of [...ghost, ...ink]) {
        const mesh = this.mesh(item.shape);
        if (!mesh.lineCount) continue;
        gl.uniformMatrix4fv(this.line.u.uModel, false, item.world);
        gl.uniform4fv(this.line.u.uInk, item.material.ink || [...edge.slice(0, 3), edge[3] * faint]);
        gl.bindVertexArray(mesh.lines);
        gl.drawArrays(gl.LINES, 0, mesh.lineCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }

    // The point on the solid parts under the pointer (in the canvas's
    // pixels), or null where there is only the room behind.
    pick(root, camera, x, y, phantom) {
      const gl = this.gl;
      if (gl.isContextLost()) return null;
      const { width, height } = this.canvas;
      const { solid } = this.gather(root, phantom);
      const nx = (2 * x) / width - 1, ny = 1 - (2 * y) / height;
      const zoom = [width, 0, 0, 0, 0, height, 0, 0, 0, 0, 1, 0, -nx * width, -ny * height, 0, 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pickBuffer);
      gl.viewport(0, 0, 1, 1);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.range.p);
      gl.uniformMatrix4fv(this.range.u.uView, false, Matrix.times(zoom, this.view(camera, width, height)));
      gl.uniform3fv(this.range.u.uEye, camera.eye);
      this.drawAll(this.range, solid);
      const b = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(null);
      if (b[0] === 255 && b[1] === 255) return null;
      const away = Reach * (b[0] / 255 + b[1] / 255 / 255 + b[2] / 255 / 65025 + b[3] / 255 / 16581375);
      return this.ray(camera, x, y).map((d, i) => camera.eye[i] + away * d);
    }

    // The way the pointer looks from the eye.
    ray(camera, x, y) {
      const { width, height } = this.canvas;
      const t = Math.tan(Renderer.FieldOfView / 2);
      const m = Matrix.look(camera.eye, camera.target, [0, 1, 0]);
      const px = ((2 * x) / width - 1) * t * (width / height), py = (1 - (2 * y) / height) * t;
      const d = [0, 1, 2].map((i) => px * m[4 * i] + py * m[4 * i + 1] - m[4 * i + 2]);
      const l = Math.hypot(...d);
      return d.map((v) => v / l);
    }
  };
})();

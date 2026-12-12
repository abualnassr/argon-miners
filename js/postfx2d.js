// js/postfx2d.js — Zero-Dependency WebGL 2D Post-Processing Compositor (HDR Bloom, Shockwave Warp & Heat Shimmer)
// Keeps 100% razor-sharp orthographic 2D clarity while adding GPU bloom & impact warps!
(function () {
  const VS_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FS_SRC = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform vec2 uPx;
    uniform float uTime;
    uniform float uFlash;
    uniform float uHeat;
    uniform vec4 uShock; // (nx, ny, radius, strength)
    uniform vec3 uTint;  // subtle biome grade
    varying vec2 vUv;

    void main() {
      // Flip Y for canvas upload
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y);

      // 1. Subtle radial shockwave warp & chromatic split on blasts / exit unlock
      float chr = 0.0;
      if (uShock.w > 0.005) {
        vec2 d = uv - uShock.xy;
        float dist = length(d);
        float ring = exp(-pow((dist - uShock.z) * 14.0, 2.0));
        vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
        uv += dir * ring * uShock.w * 0.018;
        chr = ring * uShock.w * 0.006;
      }

      // 2. Subtle heat-shimmer wave when molten magma is active
      if (uHeat > 0.01) {
        float wv = sin(uv.y * 42.0 - uTime * 6.5) * cos(uv.x * 26.0 + uTime * 3.8);
        uv.x += wv * uPx.x * 0.65 * uHeat;
      }

      vec2 clampedUv = clamp(uv, vec2(0.001), vec2(0.999));

      // Crisp base sample (with slight chromatic aberration during blast shockwaves)
      vec3 base;
      if (chr > 0.0004) {
        base.r = texture2D(uTex, clamp(clampedUv + vec2(chr, 0.0), vec2(0.0), vec2(1.0))).r;
        base.g = texture2D(uTex, clampedUv).g;
        base.b = texture2D(uTex, clamp(clampedUv - vec2(chr, 0.0), vec2(0.0), vec2(1.0))).b;
      } else {
        base = texture2D(uTex, clampedUv).rgb;
      }

      // 3. Fast 12-tap dual-ring GPU Bloom on bright glowing pixels (Argon cyan, lasers, magma, combos)
      vec3 bloom = vec3(0.0);
      float r1 = 2.6;
      float r2 = 6.2;
      for (int i = 0; i < 6; i++) {
        float a = float(i) * 1.04719755;
        vec2 o1 = vec2(cos(a), sin(a)) * uPx * r1;
        vec2 o2 = vec2(cos(a + 0.5236), sin(a + 0.5236)) * uPx * r2;
        vec3 s1 = texture2D(uTex, clamp(clampedUv + o1, vec2(0.0), vec2(1.0))).rgb;
        vec3 s2 = texture2D(uTex, clamp(clampedUv + o2, vec2(0.0), vec2(1.0))).rgb;
        float b1 = max(s1.r, max(s1.g, s1.b));
        float b2 = max(s2.r, max(s2.g, s2.b));
        bloom += s1 * smoothstep(0.58, 1.0, b1) * 0.14;
        bloom += s2 * smoothstep(0.62, 1.0, b2) * 0.09;
      }

      vec3 col = base + bloom * (0.58 + uFlash * 0.55);

      // Subtle biome color punch & gentle edge vignette
      col *= mix(vec3(1.0), uTint, 0.07);
      vec2 vc = vUv * 2.0 - 1.0;
      float vig = 1.0 - dot(vc, vc) * 0.11;
      col *= vig;

      // Soft highlight roll-off so bloom never clips harshly
      col = col / (vec3(1.0) + max(vec3(0.0), col - vec3(0.92)) * 0.45);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  const BIOME_TINTS = {
    1: [1.05, 0.99, 0.95],
    2: [0.94, 1.02, 1.08],
    3: [1.08, 0.94, 0.92],
    4: [0.94, 1.07, 0.98],
    5: [1.07, 1.02, 0.92],
    6: [0.92, 1.05, 1.08],
    7: [1.05, 0.94, 1.10]
  };

  class ArgonPostFX2D {
    constructor(srcCanvas, fxCanvas) {
      this.srcCanvas = srcCanvas;
      this.fxCanvas = fxCanvas;
      this.enabled = true;
      this.ready = false;
      this.gl = null;
      this.time = 0;

      if (srcCanvas && fxCanvas) {
        this.init();
      }
    }

    init() {
      try {
        const gl = this.fxCanvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'high-performance'
        });
        if (!gl) return;
        this.gl = gl;

        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile failed');
          }
          return sh;
        };

        const prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_SRC));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_SRC));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
        }
        this.prog = prog;

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        this.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        this.uTex = gl.getUniformLocation(prog, 'uTex');
        this.uPx = gl.getUniformLocation(prog, 'uPx');
        this.uTime = gl.getUniformLocation(prog, 'uTime');
        this.uFlash = gl.getUniformLocation(prog, 'uFlash');
        this.uHeat = gl.getUniformLocation(prog, 'uHeat');
        this.uShock = gl.getUniformLocation(prog, 'uShock');
        this.uTint = gl.getUniformLocation(prog, 'uTint');

        this.ready = true;
      } catch (e) {
        this.ready = false;
      }
    }

    setEnabled(val) {
      this.enabled = Boolean(val);
      this.syncCanvasVisibility(false);
    }

    syncCanvasVisibility(isEditor) {
      const useFx = this.ready && this.enabled && !isEditor;
      if (this.fxCanvas) this.fxCanvas.classList.toggle('hidden', !useFx);
      if (this.srcCanvas) this.srcCanvas.style.opacity = useFx ? '0' : '1';
      return useFx;
    }

    render(engine, dt, isEditor = false) {
      if (!this.syncCanvasVisibility(isEditor)) return false;
      const gl = this.gl;
      const w = this.srcCanvas.width;
      const h = this.srcCanvas.height;
      if (!w || !h) return false;

      if (this.fxCanvas.width !== w || this.fxCanvas.height !== h) {
        this.fxCanvas.width = w;
        this.fxCanvas.height = h;
      }
      this.fxCanvas.style.width = this.srcCanvas.style.width;
      this.fxCanvas.style.height = this.srcCanvas.style.height;

      this.time += Math.min(dt || 0.016, 0.05);

      gl.viewport(0, 0, w, h);
      gl.useProgram(this.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.srcCanvas);
      gl.uniform1i(this.uTex, 0);
      gl.uniform2f(this.uPx, 1 / w, 1 / h);
      gl.uniform1f(this.uTime, this.time);
      gl.uniform1f(this.uFlash, engine ? (engine.screenFlash || 0) : 0);

      // Heat shimmer intensity when lava tiles exist
      let heat = 0;
      if (engine && engine.campaignBiome === 3) heat = 0.7;
      else if (engine && engine.lavaTimer > 0 && engine.terrain) {
        outer: for (let y = 0; y < engine.rows; y++) {
          for (let x = 0; x < engine.cols; x++) {
            if (engine.terrain[y][x] === 'L') { heat = 0.55; break outer; }
          }
        }
      }
      gl.uniform1f(this.uHeat, heat);

      // Latest strong shockwave drives GPU radial screen warp + chromatic split
      let sx = 0.5, sy = 0.5, sr = 0, ss = 0;
      if (engine && engine.shockwaves && engine.shockwaves.length > 0) {
        const sw = engine.shockwaves[engine.shockwaves.length - 1];
        if (sw && sw.alpha > 0.15) {
          sx = sw.x / Math.max(1, engine.cols);
          sy = sw.y / Math.max(1, engine.rows);
          sr = sw.r / Math.max(engine.cols, engine.rows);
          ss = Math.min(1, sw.alpha);
        }
      }
      gl.uniform4f(this.uShock, sx, sy, sr, ss);

      const tint = BIOME_TINTS[(engine && engine.campaignBiome) || 1] || BIOME_TINTS[1];
      gl.uniform3f(this.uTint, tint[0], tint[1], tint[2]);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    }
  }

  window.ArgonPostFX2D = ArgonPostFX2D;
})();

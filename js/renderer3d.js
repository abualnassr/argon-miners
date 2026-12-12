// js/renderer3d.js — 2.5D Miniature Diorama WebGL 2 PBR Renderer + Custom GLSL Shaders + Post-Processing
// Architecture & GLSL techniques adapted from Tiberium Watch (10-gfx.js, 20-post.js, 40-fx.js) for Argon Miners 2.0
(function () {
  const BIOME_3D = {
    1: { name: 'Terracotta', bg: 0x060a14, fog: 0x080e1c, earthA: 0xa65326, earthB: 0x6f3112, rockA: 0x4b5568, rockB: 0x262d3b, accent: 0x00e5ff, sun: 0xfff0d4, hemiSky: 0x6ea8fe, hemiGnd: 0x2a1810, mode: 0 },
    2: { name: 'Cobalt',     bg: 0x050817, fog: 0x09112b, earthA: 0x1e4878, earthB: 0x102744, rockA: 0x3b4d70, rockB: 0x1a243d, accent: 0x38bdf8, sun: 0xdcf4ff, hemiSky: 0x7dd3fc, hemiGnd: 0x0f1c36, mode: 1 },
    3: { name: 'Inferno',    bg: 0x120508, fog: 0x1d090d, earthA: 0x6b262c, earthB: 0x3a1116, rockA: 0x45353a, rockB: 0x21161a, accent: 0xff6d00, sun: 0xffd2a6, hemiSky: 0xff9e64, hemiGnd: 0x2b0b08, mode: 2 },
    4: { name: 'BioSpore',   bg: 0x040f0b, fog: 0x081d15, earthA: 0x1d5c46, earthB: 0x0e3327, rockA: 0x315249, rockB: 0x162b26, accent: 0x00e676, sun: 0xdcffe8, hemiSky: 0x69f0ae, hemiGnd: 0x0b2218, mode: 3 },
    5: { name: 'Foundry',    bg: 0x100b05, fog: 0x1c1308, earthA: 0x7c511f, earthB: 0x472c0e, rockA: 0x635542, rockB: 0x33291d, accent: 0xffd740, sun: 0xfff0c2, hemiSky: 0xffd54f, hemiGnd: 0x291a0a, mode: 4 },
    6: { name: 'Abyssal',    bg: 0x030c16, fog: 0x051828, earthA: 0x11586b, earthB: 0x08313d, rockA: 0x2c4e5e, rockB: 0x122733, accent: 0x18ffff, sun: 0xc2f5ff, hemiSky: 0x4dd0e1, hemiGnd: 0x07202b, mode: 5 },
    7: { name: 'Astral',     bg: 0x090416, fog: 0x14082b, earthA: 0x4d2578, earthB: 0x281145, rockA: 0x4c3f6b, rockB: 0x221a38, accent: 0xea80fc, sun: 0xf3d6ff, hemiSky: 0xd580ff, hemiGnd: 0x19092b, mode: 6 }
  };

  // ==================== CUSTOM GLSL: INSTANCED ENERGY BEAM BATCH (TW 40-fx.js) ====================
  function makeBeamBatch(THREE, cap = 256) {
    const base = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.attributes.position = base.attributes.position;
    geo.attributes.uv = base.attributes.uv;

    const aStart = new Float32Array(cap * 4);
    const aEnd = new Float32Array(cap * 4);
    const aCol = new Float32Array(cap * 4);
    const bStart = new THREE.InstancedBufferAttribute(aStart, 4).setUsage(THREE.DynamicDrawUsage);
    const bEnd = new THREE.InstancedBufferAttribute(aEnd, 4).setUsage(THREE.DynamicDrawUsage);
    const bCol = new THREE.InstancedBufferAttribute(aCol, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aStart', bStart);
    geo.setAttribute('aEnd', bEnd);
    geo.setAttribute('aCol', bCol);
    geo.instanceCount = 0;

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 aStart;
        attribute vec4 aEnd;
        attribute vec4 aCol;
        varying vec4 vCol;
        varying vec2 vUv;
        void main() {
          vCol = aCol;
          vUv = uv;
          vec3 p0 = aStart.xyz;
          vec3 p1 = aEnd.xyz;
          vec3 d = p1 - p0;
          float len = max(length(d), 0.0001);
          vec3 ax = d / len;
          vec3 up = abs(ax.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
          vec3 t1 = normalize(cross(up, ax));
          vec3 t2 = cross(ax, t1);
          float along = position.y + 0.5;
          vec3 wPos = mix(p0, p1, along) + (t1 * position.x + t2 * position.z) * aStart.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(wPos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec4 vCol;
        varying vec2 vUv;
        void main() {
          float edge = sin(vUv.x * 3.14159265);
          float core = 0.55 + 0.45 * edge;
          gl_FragColor = vec4(vCol.rgb * core, vCol.a);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;

    return {
      mesh, geo, cap, aStart, aEnd, aCol, bStart, bEnd, bCol, n: 0,
      begin() { this.n = 0; },
      put(x0, y0, z0, x1, y1, z1, rad, r, g, b, a) {
        if (this.n >= this.cap) return;
        const o = this.n * 4;
        this.aStart[o] = x0; this.aStart[o + 1] = y0; this.aStart[o + 2] = z0; this.aStart[o + 3] = rad;
        this.aEnd[o] = x1;   this.aEnd[o + 1] = y1;   this.aEnd[o + 2] = z1;   this.aEnd[o + 3] = 0;
        this.aCol[o] = r;    this.aCol[o + 1] = g;    this.aCol[o + 2] = b;    this.aCol[o + 3] = a;
        this.n++;
      },
      end() {
        this.geo.instanceCount = this.n;
        if (this.n > 0) {
          this.bStart.clearUpdateRanges(); this.bStart.addUpdateRange(0, this.n * 4); this.bStart.needsUpdate = true;
          this.bEnd.clearUpdateRanges();   this.bEnd.addUpdateRange(0, this.n * 4);   this.bEnd.needsUpdate = true;
          this.bCol.clearUpdateRanges();   this.bCol.addUpdateRange(0, this.n * 4);   this.bCol.needsUpdate = true;
        }
      }
    };
  }

  // ==================== CUSTOM GLSL: INSTANCED SPRITE / FIREBALL / RING BATCH (TW 40-fx.js) ====================
  function makeSpriteBatch(THREE, cap = 512, additive = true) {
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.attributes.position = base.attributes.position;
    geo.attributes.uv = base.attributes.uv;

    const aPos = new Float32Array(cap * 3);
    const aSz = new Float32Array(cap * 4);
    const aCol = new Float32Array(cap * 4);
    const aKind = new Float32Array(cap * 4);
    const bPos = new THREE.InstancedBufferAttribute(aPos, 3).setUsage(THREE.DynamicDrawUsage);
    const bSz = new THREE.InstancedBufferAttribute(aSz, 4).setUsage(THREE.DynamicDrawUsage);
    const bCol = new THREE.InstancedBufferAttribute(aCol, 4).setUsage(THREE.DynamicDrawUsage);
    const bKind = new THREE.InstancedBufferAttribute(aKind, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', bPos);
    geo.setAttribute('aSz', bSz);
    geo.setAttribute('aCol', bCol);
    geo.setAttribute('aKind', bKind);
    geo.instanceCount = 0;

    const uTime = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uTime },
      vertexShader: `
        attribute vec3 aPos;
        attribute vec4 aSz;
        attribute vec4 aCol;
        attribute vec4 aKind;
        varying vec2 vUv;
        varying vec4 vCol;
        varying vec4 vKind;
        varying float vSeed;
        void main() {
          vUv = uv;
          vCol = aCol;
          vKind = aKind;
          vSeed = aSz.z;
          vec3 wPos;
          if (aKind.w > 0.5) {
            float c = cos(aSz.z), s = sin(aSz.z);
            vec2 p = position.xy * aSz.xy;
            wPos = aPos + vec3(p.x * c - p.y * s, 0.0, p.x * s + p.y * c);
          } else {
            vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
            vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            wPos = aPos + right * (position.x * aSz.x) + up * (position.y * aSz.y);
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(wPos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec4 vCol;
        varying vec4 vKind;
        varying float vSeed;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float k = vKind.x;
          if (k < 0.5) {
            // Soft HDR glow spark
            float g = exp(-r * r * 4.4);
            gl_FragColor = vec4(vCol.rgb * (0.8 + g * 1.4), vCol.a * g);
          } else if (k < 1.5) {
            // Shockwave / tactical ring
            float w = max(0.06, vKind.y);
            float ring = smoothstep(w, 0.0, abs(r - (1.0 - w * 1.3)));
            if (vKind.z > 0.5) {
              float ang = atan(p.y, p.x);
              ring *= step(0.0, sin(ang * 12.0 + uTime * 4.0));
            }
            gl_FragColor = vec4(vCol.rgb, vCol.a * ring);
          } else if (k < 2.5) {
            // Self-shadowed dust/smoke puff
            float f = n2(p * 2.6 + vec2(vSeed * 7.1, -uTime * 1.2));
            float a = smoothstep(1.0, 0.25, r + (f - 0.5) * 0.35);
            float lit = 0.65 + 0.35 * clamp(dot(normalize(vec3(p, 0.6)), normalize(vec3(0.4, 0.7, 0.5))), 0.0, 1.0);
            gl_FragColor = vec4(vCol.rgb * lit, vCol.a * a);
          } else {
            // Soot-capped incandescent fireball (Tiberium Watch style)
            float f = n2(p * 3.5 + vec2(vSeed * 11.3, uTime * 2.4)) * 0.6 + n2(p * 7.0 - uTime * 3.1) * 0.4;
            float heat = clamp(1.0 - r * 1.05 + (f - 0.45) * 0.65, 0.0, 1.0);
            vec3 fire = mix(vec3(2.4, 0.36, 0.05), vec3(4.8, 2.4, 0.55), smoothstep(0.25, 0.88, heat));
            vec3 col = mix(vec3(0.09, 0.08, 0.085), fire, smoothstep(0.18, 0.48, heat));
            float a = smoothstep(1.0, 0.4, r) * vCol.a;
            gl_FragColor = vec4(col * vCol.rgb, a);
          }
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = additive ? 9 : 7;

    return {
      mesh, geo, cap, uTime, aPos, aSz, aCol, aKind, bPos, bSz, bCol, bKind, n: 0,
      begin(time) { this.n = 0; this.uTime.value = time; },
      put(x, y, z, w, h, rotSeed, r, g, b, a, kind, param1 = 0.12, dashed = 0, flatGround = 0) {
        if (this.n >= this.cap) return;
        const p3 = this.n * 3;
        const p4 = this.n * 4;
        this.aPos[p3] = x; this.aPos[p3 + 1] = y; this.aPos[p3 + 2] = z;
        this.aSz[p4] = w;  this.aSz[p4 + 1] = h;  this.aSz[p4 + 2] = rotSeed; this.aSz[p4 + 3] = 0;
        this.aCol[p4] = r; this.aCol[p4 + 1] = g; this.aCol[p4 + 2] = b; this.aCol[p4 + 3] = a;
        this.aKind[p4] = kind; this.aKind[p4 + 1] = param1; this.aKind[p4 + 2] = dashed; this.aKind[p4 + 3] = flatGround;
        this.n++;
      },
      end() {
        this.geo.instanceCount = this.n;
        if (this.n > 0) {
          this.bPos.clearUpdateRanges();  this.bPos.addUpdateRange(0, this.n * 3);  this.bPos.needsUpdate = true;
          this.bSz.clearUpdateRanges();   this.bSz.addUpdateRange(0, this.n * 4);   this.bSz.needsUpdate = true;
          this.bCol.clearUpdateRanges();  this.bCol.addUpdateRange(0, this.n * 4);  this.bCol.needsUpdate = true;
          this.bKind.clearUpdateRanges(); this.bKind.addUpdateRange(0, this.n * 4); this.bKind.needsUpdate = true;
        }
      }
    };
  }

  // ==================== CUSTOM GLSL: THIN-FILM OPTICAL SHIELD BATCH (TW 40-fx.js) ====================
  function makeShieldBatch(THREE, cap = 64) {
    const base = new THREE.SphereGeometry(1, 20, 14);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.attributes.position = base.attributes.position;
    geo.attributes.normal = base.attributes.normal;

    const aPos = new Float32Array(cap * 4);
    const aOpt = new Float32Array(cap * 4); // (mode, intensity, seed, squashY)
    const bPos = new THREE.InstancedBufferAttribute(aPos, 4).setUsage(THREE.DynamicDrawUsage);
    const bOpt = new THREE.InstancedBufferAttribute(aOpt, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aPos', bPos);
    geo.setAttribute('aOpt', bOpt);
    geo.instanceCount = 0;

    const uTime = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime },
      vertexShader: `
        attribute vec4 aPos;
        attribute vec4 aOpt;
        varying vec3 vNrm;
        varying vec3 vView;
        varying vec4 vOpt;
        varying vec3 vLocal;
        void main() {
          vOpt = aOpt;
          vLocal = position;
          vec3 scaled = vec3(position.x, position.y * aOpt.w, position.z) * aPos.w;
          vec3 wPos = aPos.xyz + scaled;
          vec4 mv = viewMatrix * vec4(wPos, 1.0);
          vView = normalize(-mv.xyz);
          vNrm = normalize(mat3(viewMatrix) * normalize(vec3(normal.x, normal.y / max(0.2, aOpt.w), normal.z)));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNrm;
        varying vec3 vView;
        varying vec4 vOpt;
        varying vec3 vLocal;
        void main() {
          float ndv = clamp(abs(dot(normalize(vNrm), normalize(vView))), 0.0, 1.0);
          float fres = pow(1.0 - ndv, 2.2);
          float thickNm = 380.0 + 180.0 * sin(vLocal.y * 5.0 + uTime * 2.4 + vOpt.z) + 110.0 * cos(vLocal.x * 6.0 - uTime * 1.7);
          float opd = 2.0 * 1.33 * thickNm * max(0.25, ndv);
          vec3 irid = 0.5 + 0.5 * cos(6.28318 * opd / vec3(650.0, 532.0, 460.0));
          vec3 tint = vOpt.x < 0.5 ? vec3(0.25, 0.9, 1.0) : (vOpt.x < 1.5 ? vec3(1.0, 0.58, 0.15) : vec3(0.85, 0.35, 1.0));
          vec3 col = mix(tint, irid * 1.6, 0.48) * (0.65 + fres * 2.2);
          float alpha = (0.14 + fres * 0.72) * vOpt.y * smoothstep(-0.95, -0.35, vLocal.y);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;

    return {
      mesh, geo, cap, uTime, aPos, aOpt, bPos, bOpt, n: 0,
      begin(time) { this.n = 0; this.uTime.value = time; },
      put(x, y, z, rad, mode = 0, intensity = 1.0, seed = 0, squashY = 1.0) {
        if (this.n >= this.cap) return;
        const o = this.n * 4;
        this.aPos[o] = x; this.aPos[o + 1] = y; this.aPos[o + 2] = z; this.aPos[o + 3] = rad;
        this.aOpt[o] = mode; this.aOpt[o + 1] = intensity; this.aOpt[o + 2] = seed; this.aOpt[o + 3] = squashY;
        this.n++;
      },
      end() {
        this.geo.instanceCount = this.n;
        if (this.n > 0) {
          this.bPos.clearUpdateRanges(); this.bPos.addUpdateRange(0, this.n * 4); this.bPos.needsUpdate = true;
          this.bOpt.clearUpdateRanges(); this.bOpt.addUpdateRange(0, this.n * 4); this.bOpt.needsUpdate = true;
        }
      }
    };
  }

  // ==================== CUSTOM GLSL: REFRACTIVE ARGON CRYSTAL MATERIAL (TW 10-gfx.js) ====================
  function createArgonCrystalMaterial(THREE, uTime) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1eeaff,
      emissive: 0x00c8ff,
      emissiveIntensity: 1.15,
      roughness: 0.08,
      metalness: 0.32,
      flatShading: true
    });
    mat.customProgramCacheKey = () => 'argon-crystal-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vArgWpos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 _aw = modelMatrix * vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n_aw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);\n#endif\nvArgWpos = _aw.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `
          #include <common>
          uniform float uTime;
          varying vec3 vArgWpos;
          float _ah(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float _an(vec2 p){
            vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(_ah(i), _ah(i+vec2(1,0)), f.x), mix(_ah(i+vec2(0,1)), _ah(i+vec2(1,1)), f.x), f.y);
          }
        `)
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec3 _vc = normalize(vViewPosition);
          float _ndv = clamp(abs(dot(_vc, normal)), 0.0, 1.0);
          vec3 _refr = refract(-_vc, normal, 0.66);
          float _vein = _an(vArgWpos.xz * 2.8 + _refr.xy * 0.65 + vec2(0.0, uTime * 0.22));
          float _core = pow(_ndv, 1.55) * (0.45 + 1.35 * _vein);
          float _rim = pow(1.0 - _ndv, 2.6);
          float _pulse = 0.86 + 0.18 * sin(uTime * 2.8 + vArgWpos.x * 1.1 + vArgWpos.z * 0.9);
          vec3 _opal = mix(vec3(0.05, 0.95, 1.0), vec3(0.75, 0.98, 1.0), _rim);
          totalEmissiveRadiance = _opal * (_core * 1.15 + _rim * 1.55 + 0.35) * _pulse;
        `);
    };
    return mat;
  }

  // ==================== CUSTOM GLSL: 7-BIOME PROCEDURAL GEOLOGICAL TERRAIN (TW 10-gfx.js) ====================
  function createBiomeTerrainMaterial(THREE, uTime, uBiomeColorA, uBiomeColorB, uBiomeAccent, uBiomeMode, isRock = false) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: isRock ? 0.82 : 0.9,
      metalness: isRock ? 0.24 : 0.08
    });
    mat.customProgramCacheKey = () => isRock ? 'argon-rock-v1' : 'argon-earth-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.uniforms.uColA = uBiomeColorA;
      shader.uniforms.uColB = uBiomeColorB;
      shader.uniforms.uAccent = uBiomeAccent;
      shader.uniforms.uMode = uBiomeMode;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGeoWpos;\nvarying vec3 vGeoWnrm;')
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          vec4 _gw = vec4(transformed, 1.0);
          vec3 _gn = objectNormal;
          #ifdef USE_INSTANCING
            _gw = instanceMatrix * _gw;
            _gn = mat3(instanceMatrix) * _gn;
          #endif
          _gw = modelMatrix * _gw;
          vGeoWpos = _gw.xyz;
          vGeoWnrm = normalize(mat3(modelMatrix) * _gn);
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `
          #include <common>
          uniform float uTime;
          uniform vec3 uColA;
          uniform vec3 uColB;
          uniform vec3 uAccent;
          uniform float uMode;
          varying vec3 vGeoWpos;
          varying vec3 vGeoWnrm;
          float _gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float _gn(vec2 p){
            vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(_gh(i), _gh(i+vec2(1,0)), f.x), mix(_gh(i+vec2(0,1)), _gh(i+vec2(1,1)), f.x), f.y);
          }
          float _gfbm(vec2 p){
            return _gn(p) * 0.55 + _gn(p * 2.13 + 3.1) * 0.30 + _gn(p * 4.47 + 7.7) * 0.15;
          }
        `)
        .replace('#include <color_fragment>', `
          #include <color_fragment>
          float _strata = sin(vGeoWpos.y * 7.5 + _gfbm(vGeoWpos.xz * 1.45) * 4.2) * 0.5 + 0.5;
          float _grain = _gfbm(vGeoWpos.xz * 3.6 + vGeoWpos.y * 1.2);
          float _topMask = smoothstep(0.45, 0.88, vGeoWnrm.y);
          vec3 _base = mix(uColB, uColA, clamp(_strata * 0.6 + _grain * 0.4 + _topMask * 0.25, 0.0, 1.0));
          // Subtle tile-edge bevel crease for crisp grid readability!
          vec2 _cell = abs(fract(vGeoWpos.xz) - 0.5);
          float _bevel = smoothstep(0.42, 0.50, max(_cell.x, _cell.y));
          _base *= (1.0 - _bevel * ${isRock ? '0.28' : '0.18'});
          diffuseColor.rgb *= _base;
        `)
        .replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          float _vein = smoothstep(0.76, 0.92, _gfbm(vGeoWpos.xz * 2.4 + vec2(uTime * 0.08, 0.0)));
          float _caustic = 0.0;
          if (uMode > 4.5 && uMode < 5.5) {
            // Campaign 6: Underwater sunlight caustics
            float c1 = abs(sin((vGeoWpos.x * 2.3 + vGeoWpos.z * 1.7) + uTime * 1.6));
            float c2 = abs(sin((vGeoWpos.x * 1.5 - vGeoWpos.z * 2.6) - uTime * 1.3));
            _caustic = pow(1.0 - min(c1, c2), 4.0) * smoothstep(0.5, 0.9, vGeoWnrm.y) * 0.45;
          }
          float _veinBoost = (uMode > 1.5 && uMode < 2.5) ? 0.55 : ((uMode > 5.5 || (uMode > 2.5 && uMode < 3.5)) ? 0.35 : 0.12);
          totalEmissiveRadiance += uAccent * (_vein * _veinBoost * ${isRock ? '0.75' : '0.45'} + _caustic);
        `);
    };
    return mat;
  }

  // ==================== CUSTOM GLSL: MOLTEN MAGMA SHADER ====================
  function createLavaMaterial(THREE, uTime) {
    return new THREE.ShaderMaterial({
      uniforms: { uTime },
      vertexShader: `
        varying vec3 vWpos;
        void main() {
          vec4 wp = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          wp = modelMatrix * wp;
          vWpos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWpos;
        float lh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ln(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(lh(i), lh(i+vec2(1,0)), f.x), mix(lh(i+vec2(0,1)), lh(i+vec2(1,1)), f.x), f.y);
        }
        void main() {
          vec2 uv = vWpos.xz * 1.65;
          float n1 = ln(uv + vec2(uTime * 0.42, -uTime * 0.25));
          float n2 = ln(uv * 2.4 - vec2(uTime * 0.31, uTime * 0.52));
          float heat = clamp(n1 * 0.55 + n2 * 0.45, 0.0, 1.0);
          vec3 crust = vec3(0.22, 0.05, 0.03);
          vec3 magma = mix(vec3(1.8, 0.28, 0.02), vec3(3.4, 1.65, 0.28), smoothstep(0.45, 0.88, heat));
          vec3 col = mix(crust, magma, smoothstep(0.28, 0.72, heat));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
  }

  // ==================== DIORAMA POST-PROCESSING PIPELINE (TW 20-post.js) ====================
  class DioramaPost {
    constructor(THREE, renderer) {
      this.THREE = THREE;
      this.renderer = renderer;
      this.enabled = false;
      this.w = 1;
      this.h = 1;

      try {
        const gl = renderer.getContext();
        const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
        const hasHalfFloat = isWebGL2 && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
        if (!hasHalfFloat) return;

        this.fsScene = new THREE.Scene();
        this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const tri = new THREE.BufferGeometry();
        tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
        tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
        this.fsQuad = new THREE.Mesh(tri, null);
        this.fsQuad.frustumCulled = false;
        this.fsScene.add(this.fsQuad);

        const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

        this.mBright = new THREE.ShaderMaterial({
          depthTest: false, depthWrite: false,
          uniforms: { tScene: { value: null }, uPx: { value: new THREE.Vector2(1 / 640, 1 / 480) } },
          vertexShader: vs,
          fragmentShader: `
            uniform sampler2D tScene;
            uniform vec2 uPx;
            varying vec2 vUv;
            void main() {
              vec3 c = (
                texture2D(tScene, vUv + vec2(-0.5, -0.5) * uPx).rgb +
                texture2D(tScene, vUv + vec2( 0.5, -0.5) * uPx).rgb +
                texture2D(tScene, vUv + vec2(-0.5,  0.5) * uPx).rgb +
                texture2D(tScene, vUv + vec2( 0.5,  0.5) * uPx).rgb
              ) * 0.25;
              float mx = max(c.r, max(c.g, c.b));
              float w = smoothstep(0.95, 2.05, mx);
              gl_FragColor = vec4(min(c * w, vec3(18.0)), 1.0);
            }
          `
        });

        this.mBlur = new THREE.ShaderMaterial({
          depthTest: false, depthWrite: false,
          uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2(1 / 320, 0) } },
          vertexShader: vs,
          fragmentShader: `
            uniform sampler2D tSrc;
            uniform vec2 uDir;
            varying vec2 vUv;
            void main() {
              vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
              c += texture2D(tSrc, vUv + uDir * 1.384615).rgb * 0.316216;
              c += texture2D(tSrc, vUv - uDir * 1.384615).rgb * 0.316216;
              c += texture2D(tSrc, vUv + uDir * 3.230769).rgb * 0.070270;
              c += texture2D(tSrc, vUv - uDir * 3.230769).rgb * 0.070270;
              gl_FragColor = vec4(c, 1.0);
            }
          `
        });

        this.mComp = new THREE.ShaderMaterial({
          depthTest: false, depthWrite: false,
          uniforms: {
            tScene: { value: null },
            tDepth: { value: null },
            tBloomA: { value: null },
            tBloomB: { value: null },
            uPx: { value: new THREE.Vector2(1 / 640, 1 / 480) },
            uFlash: { value: 0 },
            uDanger: { value: 0 },
            uNearFar: { value: new THREE.Vector2(1.0, 120.0) }
          },
          vertexShader: vs,
          fragmentShader: `
            uniform sampler2D tScene;
            uniform sampler2D tDepth;
            uniform sampler2D tBloomA;
            uniform sampler2D tBloomB;
            uniform vec2 uPx;
            uniform float uFlash;
            uniform float uDanger;
            uniform vec2 uNearFar;
            varying vec2 vUv;

            float linDepth(float d) {
              float z = d * 2.0 - 1.0;
              return (2.0 * uNearFar.x * uNearFar.y) / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x));
            }

            vec3 aces(vec3 x) {
              return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
            }

            void main() {
              vec3 c = texture2D(tScene, vUv).rgb;
              // Lightweight 8-tap screen-space depth cavity AO for carved cavern corners
              float d0 = linDepth(texture2D(tDepth, vUv).r);
              float occ = 0.0;
              for (int i = 0; i < 8; i++) {
                float a = float(i) * 0.785398 + fract(dot(gl_FragCoord.xy, vec2(0.17, 0.31))) * 3.14;
                vec2 off = vec2(cos(a), sin(a)) * uPx * (2.6 + mod(float(i), 2.0) * 2.2);
                float ds = linDepth(texture2D(tDepth, vUv + off).r);
                float diff = d0 - ds;
                if (diff > 0.08 && diff < 1.35) occ += 1.0;
              }
              float ao = clamp(1.0 - occ * 0.048, 0.62, 1.0);
              c *= ao;

              // Dual-scale HDR Bloom
              vec3 bA = texture2D(tBloomA, vUv).rgb;
              vec3 bB = texture2D(tBloomB, vUv).rgb;
              c += bA * (0.34 + uFlash * 0.35) + bB * (0.24 + uFlash * 0.45);

              // Exposure + subtle vignette
              vec2 vc = vUv * 2.0 - 1.0;
              float vig = 1.0 - dot(vc, vc) * 0.16;
              c *= (1.12 + uFlash * 0.45) * vig;

              // ACES Filmic Tone Mapping + gamma
              c = aces(c);
              c = pow(c, vec3(1.0 / 2.2));

              // Subtle danger vignette when near-miss or softlock active
              if (uDanger > 0.01) {
                float rim = smoothstep(0.35, 1.15, length(vc));
                c = mix(c, vec3(1.0, 0.14, 0.25), rim * uDanger * 0.45);
              }
              gl_FragColor = vec4(c, 1.0);
            }
          `
        });

        this.rt = {};
        this.enabled = true;
      } catch (e) {
        this.enabled = false;
      }
    }

    resize(w, h) {
      if (!this.enabled) return;
      const THREE = this.THREE;
      this.w = Math.max(2, Math.floor(w));
      this.h = Math.max(2, Math.floor(h));
      Object.values(this.rt).forEach(t => { if (t && t.dispose) t.dispose(); });

      const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
      this.rt.scene = new THREE.WebGLRenderTarget(this.w, this.h, {
        type: THREE.HalfFloatType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthTexture: new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType)
      });
      const bw = Math.max(2, this.w >> 1), bh = Math.max(2, this.h >> 1);
      const qw = Math.max(2, this.w >> 2), qh = Math.max(2, this.h >> 2);
      this.rt.bA = new THREE.WebGLRenderTarget(bw, bh, opts);
      this.rt.bA2 = new THREE.WebGLRenderTarget(bw, bh, opts);
      this.rt.bB = new THREE.WebGLRenderTarget(qw, qh, opts);
      this.rt.bB2 = new THREE.WebGLRenderTarget(qw, qh, opts);
    }

    pass(mat, target) {
      this.fsQuad.material = mat;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.fsScene, this.fsCam);
    }

    render(scene, camera, flash = 0, danger = 0) {
      if (!this.enabled || !this.rt.scene) {
        this.renderer.setRenderTarget(null);
        this.renderer.render(scene, camera);
        return;
      }
      const r = this.renderer;
      r.setRenderTarget(this.rt.scene);
      r.render(scene, camera);

      const bw = this.rt.bA.width, bh = this.rt.bA.height;
      const qw = this.rt.bB.width, qh = this.rt.bB.height;

      this.mBright.uniforms.tScene.value = this.rt.scene.texture;
      this.mBright.uniforms.uPx.value.set(1 / this.w, 1 / this.h);
      this.pass(this.mBright, this.rt.bA);

      this.mBlur.uniforms.tSrc.value = this.rt.bA.texture;
      this.mBlur.uniforms.uDir.value.set(1 / bw, 0);
      this.pass(this.mBlur, this.rt.bA2);
      this.mBlur.uniforms.tSrc.value = this.rt.bA2.texture;
      this.mBlur.uniforms.uDir.value.set(0, 1 / bh);
      this.pass(this.mBlur, this.rt.bA);

      this.mBlur.uniforms.tSrc.value = this.rt.bA.texture;
      this.mBlur.uniforms.uDir.value.set(1.5 / qw, 0);
      this.pass(this.mBlur, this.rt.bB2);
      this.mBlur.uniforms.tSrc.value = this.rt.bB2.texture;
      this.mBlur.uniforms.uDir.value.set(0, 1.5 / qh);
      this.pass(this.mBlur, this.rt.bB);

      this.mComp.uniforms.tScene.value = this.rt.scene.texture;
      this.mComp.uniforms.tDepth.value = this.rt.scene.depthTexture;
      this.mComp.uniforms.tBloomA.value = this.rt.bA.texture;
      this.mComp.uniforms.tBloomB.value = this.rt.bB.texture;
      this.mComp.uniforms.uPx.value.set(1 / this.w, 1 / this.h);
      this.mComp.uniforms.uFlash.value = flash;
      this.mComp.uniforms.uDanger.value = danger;
      this.mComp.uniforms.uNearFar.value.set(camera.near || 1, camera.far || 120);
      this.pass(this.mComp, null);
    }
  }

  // ==================== SCULPTED PROCEDURAL PBR MODEL BUILDER (Fallback + Pre-GLB) ====================
  function buildProceduralModel(THREE, key, crystalMat) {
    const g = new THREE.Group();
    const std = (col, r = 0.45, m = 0.55, em = 0x000000, ei = 0) => new THREE.MeshStandardMaterial({
      color: col, roughness: r, metalness: m, emissive: em, emissiveIntensity: ei
    });

    if (key === 'robot1' || key === 'robot2' || key === 'robot3' || key === 'robot4') {
      const cfg = {
        robot1: { body: 0xf59e0b, trim: 0x334155, glow: 0x00e5ff, hat: 0xffd54f },
        robot2: { body: 0x10b981, trim: 0x1e293b, glow: 0x69f0ae, hat: 0x059669 },
        robot3: { body: 0xef4444, trim: 0x27191c, glow: 0xffab00, hat: 0x991b1b },
        robot4: { body: 0x06b6d4, trim: 0x0f172a, glow: 0x38bdf8, hat: 0x0891b2 }
      }[key];
      // Hover / tread chassis
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.2, 12), std(cfg.trim, 0.5, 0.7));
      base.position.y = 0.14;
      g.add(base);
      // Glowing hover thrusters
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 8, 18), std(cfg.glow, 0.2, 0.2, cfg.glow, 1.8));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.07;
      g.add(ring);
      // Armored torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.42), std(cfg.body, 0.36, 0.62));
      torso.position.y = 0.42;
      g.add(torso);
      // Glowing visor (faces +X so facingAngle = 0 aligns!)
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.32), std(cfg.glow, 0.1, 0.2, cfg.glow, 2.2));
      visor.position.set(0.22, 0.48, 0);
      g.add(visor);
      // Distinctive bot silhouette feature
      if (key === 'robot1') {
        // Rusty brass hard-hat + front clamps
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(cfg.hat, 0.3, 0.8));
        dome.position.y = 0.58;
        g.add(dome);
        for (const s of [-0.18, 0.18]) {
          const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), std(0xd97706, 0.35, 0.8));
          clamp.position.set(0.32, 0.28, s);
          g.add(clamp);
        }
      } else if (key === 'robot2') {
        // Sparky nose spiral drill cone
        const drill = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 10), std(0xe2e8f0, 0.22, 0.92));
        drill.rotation.z = -Math.PI / 2;
        drill.position.set(0.4, 0.34, 0);
        g.add(drill);
      } else if (key === 'robot3') {
        // Vulcan magma pauldrons + furnace core
        for (const s of [-0.28, 0.28]) {
          const sh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.16), std(cfg.hat, 0.4, 0.7));
          sh.position.set(0, 0.5, s);
          g.add(sh);
        }
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), std(0xff6d00, 0.15, 0.2, 0xff6d00, 2.5));
        core.position.set(0, 0.72, 0);
        g.add(core);
      } else {
        // Aero sleek wing fins + tractor emitter
        for (const s of [-0.3, 0.3]) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.2), std(0x38bdf8, 0.25, 0.8, 0x00e5ff, 0.4));
          fin.position.set(-0.08, 0.46, s);
          fin.rotation.x = s > 0 ? 0.35 : -0.35;
          g.add(fin);
        }
      }
    } else if (key === 'gem') {
      // Cluster of 3 faceted refractive Argon Crystals
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), crystalMat);
      main.scale.set(0.85, 1.45, 0.85);
      main.position.y = 0.42;
      g.add(main);
      const c2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), crystalMat);
      c2.scale.set(0.8, 1.4, 0.8);
      c2.position.set(0.18, 0.26, 0.12);
      c2.rotation.z = -0.35;
      g.add(c2);
      const c3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), crystalMat);
      c3.scale.set(0.8, 1.3, 0.8);
      c3.position.set(-0.16, 0.24, -0.1);
      c3.rotation.z = 0.4;
      g.add(c3);
    } else if (key === 'boulder') {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.41, 1), std(0x7c8798, 0.88, 0.18));
      m.position.y = 0.42;
      g.add(m);
    } else if (key === 'nitro') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.64, 12), std(0xdc2626, 0.35, 0.55));
      body.position.y = 0.35;
      g.add(body);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 12), std(0xfacc15, 0.3, 0.2, 0xffab00, 1.4));
      band.position.y = 0.35;
      g.add(band);
    } else if (key === 'prism_mirror') {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 8), std(0x475569, 0.4, 0.8));
      ped.position.y = 0.08;
      g.add(ped);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.1), std(0xe0f2fe, 0.05, 0.95, 0x38bdf8, 0.9));
      plate.position.y = 0.42;
      g.add(plate);
    } else if (key === 'wisp') {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), std(0xd946ef, 0.1, 0.2, 0xe879f9, 2.2));
      orb.position.y = 0.46;
      g.add(orb);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 20), std(0xf0abfc, 0.1, 0.2, 0xf0abfc, 2.0));
      halo.position.y = 0.46;
      g.add(halo);
    } else if (key === 'hunter') {
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), std(0x334155, 0.4, 0.8));
      body.scale.set(1.15, 0.75, 0.95);
      body.position.y = 0.4;
      g.add(body);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), std(0xff1744, 0.1, 0.1, 0xff1744, 2.8));
      eye.position.set(0.24, 0.44, 0);
      g.add(eye);
    } else if (key === 'spore_creeper') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x16a34a, 0.5, 0.2, 0x00e676, 1.0));
      cap.position.y = 0.34;
      g.add(cap);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.34, 10), std(0x86efac, 0.65, 0.1));
      stem.position.y = 0.18;
      g.add(stem);
    } else if (key === 'tesla_bot') {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 0.62, 10), std(0x475569, 0.3, 0.85));
      tower.position.y = 0.32;
      g.add(tower);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 16), std(0xfacc15, 0.2, 0.5, 0xffea00, 2.2));
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.56;
      g.add(coil);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), std(0x38bdf8, 0.1, 0.2, 0x00e5ff, 2.8));
      orb.position.y = 0.74;
      g.add(orb);
    } else if (key === 'abyss_angler') {
      const fish = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), std(0x0e7490, 0.35, 0.65));
      fish.scale.set(1.2, 0.85, 0.85);
      fish.position.y = 0.4;
      g.add(fish);
      const lure = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), std(0x18ffff, 0.1, 0.1, 0x18ffff, 3.0));
      lure.position.set(0.36, 0.65, 0);
      g.add(lure);
    } else if (key === 'void_phantom') {
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 8), std(0x581c87, 0.3, 0.4, 0x9333ea, 1.4));
      cloak.position.y = 0.44;
      g.add(cloak);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.22), std(0xf0abfc, 0.1, 0.1, 0xea80fc, 3.0));
      eye.position.set(0.14, 0.56, 0);
      g.add(eye);
    } else if (key === 'boss_mech') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.72), std(0x1e293b, 0.32, 0.85));
      hull.position.y = 0.46;
      g.add(hull);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.24, 6), std(0xb91c1c, 0.3, 0.7, 0xff1744, 0.6));
      crown.position.y = 0.86;
      g.add(crown);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), std(0xff1744, 0.1, 0.2, 0xff1744, 3.2));
      core.position.set(0.36, 0.5, 0);
      g.add(core);
    } else if (key === 'tnt') {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), std(0xb91c1c, 0.5, 0.3, 0xff5252, 0.7));
      box.position.y = 0.26;
      g.add(box);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), std(0xffea00, 0.1, 0.1, 0xffea00, 3.2));
      top.position.y = 0.54;
      g.add(top);
    } else if (key === 'cryo_orb') {
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), std(0x7dd3fc, 0.08, 0.3, 0x38bdf8, 2.2));
      orb.position.y = 0.44;
      g.add(orb);
    } else if (key === 'laser_turret') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.84), std(0x334155, 0.4, 0.82));
      base.position.y = 0.38;
      g.add(base);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), std(0xff1744, 0.1, 0.2, 0xff1744, 2.8));
      lens.position.set(0.42, 0.42, 0);
      g.add(lens);
    } else if (key === 'portal' || key === 'exit_sealed') {
      const isOpen = key === 'portal';
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 22), std(isOpen ? 0x00e676 : 0x94a3b8, 0.3, 0.8, isOpen ? 0x00e676 : 0xef4444, isOpen ? 1.8 : 0.85));
      frame.rotation.x = Math.PI * 0.38;
      frame.position.y = 0.24;
      g.add(frame);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.36, 18), std(isOpen ? 0x00e5ff : 0x450a0a, 0.1, 0.2, isOpen ? 0x00e676 : 0xff1744, isOpen ? 2.4 : 0.7));
      disc.rotation.x = -Math.PI * 0.12;
      disc.position.y = 0.24;
      g.add(disc);
    } else {
      const fallback = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), std(0x64748b, 0.5, 0.5));
      fallback.position.y = 0.3;
      g.add(fallback);
    }

    g.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return g;
  }

  // ==================== MAIN 2.5D MINIATURE DIORAMA RENDERER ====================
  class ArgonRenderer3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.THREE = window.THREE;
      this.ready = false;
      this.tileSize = 40;
      this.userZoom = 1.0;
      this.orbitYaw = 0.0;
      this.targetOrbitYaw = 0.0;
      this.time = 0;
      this.currentBiome = -1;
      this.lastTerrainVersion = -1;
      this.lastCols = 0;
      this.lastRows = 0;
      this.entityNodes = new Map();
      this.bombNodes = new Map();
      this.floorNodes = [];
      this.staticPropNodes = [];
      this.minerNode = null;
      this.minerRobotKey = '';
      this.coopNode = null;
      this.coopRobotKey = '';
      this.titleGroup = null;
      this.isTitleShowcase = false;
      this._camPos = null;
      this._camTarget = null;
      this._portraitsRendered = false;

      if (this.THREE && canvas) {
        this.init();
      }
    }

    init() {
      const THREE = this.THREE;
      if (!THREE || !this.canvas) return;
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: this.canvas,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.NoToneMapping;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x060a14);
        this.scene.fog = new THREE.FogExp2(0x080e1c, 0.022);

        this.camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.5, 160);
        this._camPos = new THREE.Vector3(8, 16, 16);
        this._camTarget = new THREE.Vector3(8, 0, 5.5);

        // Studio + Subterranean Diorama Lighting
        this.hemi = new THREE.HemisphereLight(0x6ea8fe, 0x2a1810, 0.95);
        this.scene.add(this.hemi);

        this.sun = new THREE.DirectionalLight(0xfff0d4, 2.2);
        this.sun.position.set(14, 24, 14);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(1024, 1024);
        this.sun.shadow.camera.near = 2;
        this.sun.shadow.camera.far = 70;
        const d = 16;
        this.sun.shadow.camera.left = -d;
        this.sun.shadow.camera.right = d;
        this.sun.shadow.camera.top = d;
        this.sun.shadow.camera.bottom = -d;
        this.sun.shadow.bias = -0.0008;
        this.scene.add(this.sun);
        this.scene.add(this.sun.target);

        // Dynamic Miner Headlamp & Argon Glow Lights
        this.minerLight = new THREE.PointLight(0x00e5ff, 3.2, 7.5, 1.6);
        this.scene.add(this.minerLight);

        this.exitLight = new THREE.PointLight(0x00e676, 0.0, 6.5, 1.5);
        this.scene.add(this.exitLight);

        // Shared GLSL Uniforms
        this.uTime = { value: 0 };
        this.uEarthA = { value: new THREE.Color(0xa65326) };
        this.uEarthB = { value: new THREE.Color(0x6f3112) };
        this.uRockA = { value: new THREE.Color(0x4b5568) };
        this.uRockB = { value: new THREE.Color(0x262d3b) };
        this.uAccent = { value: new THREE.Color(0x00e5ff) };
        this.uMode = { value: 0 };

        this.crystalMat = createArgonCrystalMaterial(THREE, this.uTime);
        this.earthMat = createBiomeTerrainMaterial(THREE, this.uTime, this.uEarthA, this.uEarthB, this.uAccent, this.uMode, false);
        this.rockMat = createBiomeTerrainMaterial(THREE, this.uTime, this.uRockA, this.uRockB, this.uAccent, this.uMode, true);
        this.crackedMat = new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.9, metalness: 0.15, emissive: 0xffab00, emissiveIntensity: 0.18 });
        this.lavaMat = createLavaMaterial(THREE, this.uTime);
        this.floorMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.94, metalness: 0.12 });

        // Instanced terrain pools (up to 600 cells each -> 1 draw call per terrain type!)
        const boxGeo = new THREE.BoxGeometry(0.98, 0.86, 0.98);
        const rockGeo = new THREE.BoxGeometry(1.0, 1.12, 1.0);
        const lavaGeo = new THREE.BoxGeometry(0.99, 0.24, 0.99);
        this.instEarth = new THREE.InstancedMesh(boxGeo, this.earthMat, 600);
        this.instRock = new THREE.InstancedMesh(rockGeo, this.rockMat, 600);
        this.instCracked = new THREE.InstancedMesh(boxGeo, this.crackedMat, 300);
        this.instLava = new THREE.InstancedMesh(lavaGeo, this.lavaMat, 400);
        for (const im of [this.instEarth, this.instRock, this.instCracked, this.instLava]) {
          im.castShadow = im !== this.instLava;
          im.receiveShadow = true;
          im.frustumCulled = false;
          im.count = 0;
          this.scene.add(im);
        }

        // Cavern floor slab
        this.floorSlab = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 1), this.floorMat);
        this.floorSlab.receiveShadow = true;
        this.scene.add(this.floorSlab);

        // Dynamic entity & prop containers
        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);
        this.floorFxGroup = new THREE.Group();
        this.scene.add(this.floorFxGroup);

        // GPU-Instanced VFX Batches (Tiberium Watch 40-fx.js)
        this.beamBatch = makeBeamBatch(THREE, 256);
        this.spriteAdd = makeSpriteBatch(THREE, 512, true);
        this.spriteNorm = makeSpriteBatch(THREE, 256, false);
        this.shieldBatch = makeShieldBatch(THREE, 64);
        this.scene.add(this.beamBatch.mesh, this.spriteAdd.mesh, this.spriteNorm.mesh, this.shieldBatch.mesh);

        // Diorama Post-Processing Pipeline (Tiberium Watch 20-post.js)
        this.post = new DioramaPost(THREE, this.renderer);
        if (!this.post.enabled) {
          this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
          this.renderer.toneMappingExposure = 1.15;
        }

        // Subscribe to GLB hot-swaps so Meshy-6 models upgrade live as they stream!
        if (window.ArgonGLB) {
          window.ArgonGLB.onModelLoaded((key) => {
            this.onModelUpgraded(key);
          });
          window.ArgonGLB.streamFromManifest();
        }

        this.buildTitleShowcase();
        this.ready = true;
      } catch (err) {
        console.warn('[ArgonRenderer3D] WebGL2 init fallback:', err);
        this.ready = false;
      }
    }

    onModelUpgraded(key) {
      // Force live mesh swap for matching entities, miner, terrain props, title showcase, and portraits
      if (this.minerRobotKey === key && this.minerNode) {
        this.worldGroup.remove(this.minerNode);
        this.minerNode = null;
      }
      if (this.coopRobotKey === key && this.coopNode) {
        this.worldGroup.remove(this.coopNode);
        this.coopNode = null;
      }
      for (const [id, rec] of this.entityNodes.entries()) {
        if (rec.modelKey === key) {
          this.worldGroup.remove(rec.node);
          this.entityNodes.delete(id);
        }
      }
      // Refresh static props (exit_sealed, portal, tnt, cryo_orb, laser_turret)
      if (key === 'exit_sealed' || key === 'portal' || key === 'tnt' || key === 'cryo_orb' || key === 'laser_turret') {
        this.lastTerrainVersion = -1;
      }
      // Upgrade title diorama bots/crystals/boulders live
      if (key.startsWith('robot') || key === 'gem' || key === 'boulder') {
        if (this.titleGroup) {
          const wasVis = this.titleGroup.visible;
          this.scene.remove(this.titleGroup);
          this.buildTitleShowcase();
          this.titleGroup.visible = wasVis;
        }
      }
      if (key.startsWith('robot')) {
        this._portraitsRendered = false;
        this.renderRobotPortraits();
      }
    }

    createModelInstance(key) {
      if (window.ArgonGLB) {
        const glb = window.ArgonGLB.createCloneGroup(key);
        if (glb) return glb;
      }
      return buildProceduralModel(this.THREE, key, this.crystalMat);
    }

    setUserZoom(z) {
      this.userZoom = Math.max(0.65, Math.min(1.85, z));
    }

    nudgeOrbit(delta) {
      this.targetOrbitYaw = Math.max(-0.55, Math.min(0.55, this.targetOrbitYaw + delta));
    }

    resizeToFit(cols, rows, maxW, maxH) {
      if (!this.ready) return;
      const w = Math.max(300, Math.floor(maxW || 800));
      const h = Math.max(220, Math.floor(maxH || 500));
      this.canvas.style.width = `${w}px`;
      this.canvas.style.height = `${h}px`;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this.post) this.post.resize(w * dpr, h * dpr);
    }

    applyBiome(biomeId) {
      if (this.currentBiome === biomeId) return;
      this.currentBiome = biomeId;
      const b = BIOME_3D[biomeId] || BIOME_3D[1];
      this.scene.background.setHex(b.bg);
      this.scene.fog.color.setHex(b.fog);
      this.uEarthA.value.setHex(b.earthA);
      this.uEarthB.value.setHex(b.earthB);
      this.uRockA.value.setHex(b.rockA);
      this.uRockB.value.setHex(b.rockB);
      this.uAccent.value.setHex(b.accent);
      this.uMode.value = b.mode;
      this.sun.color.setHex(b.sun);
      this.hemi.color.setHex(b.hemiSky);
      this.hemi.groundColor.setHex(b.hemiGnd);
    }

    // ==================== LIVE DIORAMA TITLE SHOWCASE (Tiberium Watch Frame-1 Wow) ====================
    buildTitleShowcase() {
      const THREE = this.THREE;
      const grp = new THREE.Group();
      grp.visible = false;

      // Sculpted island cavern slice
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(11, 0.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.15 })
      );
      slab.position.set(0, -0.4, 0);
      slab.receiveShadow = true;
      grp.add(slab);

      // Perimeter rock pillars + glowing Argon veins
      const rockGeo = new THREE.BoxGeometry(0.98, 1.35, 0.98);
      for (let x = -5; x <= 5; x++) {
        for (let z = -3; z <= 3; z++) {
          const isRim = Math.abs(x) === 5 || z === -3;
          const isPillar = (x === -2 && z === -1) || (x === 2 && z === 0) || (x === 0 && z === -2);
          if (isRim || isPillar) {
            const m = new THREE.Mesh(rockGeo, isRim ? this.rockMat : this.earthMat);
            m.position.set(x, isRim ? 0.65 : 0.45, z);
            m.castShadow = true;
            m.receiveShadow = true;
            grp.add(m);
          }
        }
      }

      // Hero Argon Crystal Clusters
      const crystalSpots = [[-2.5, 1.2], [0, 0.4], [2.8, -1.2], [1.4, 1.8], [-0.8, -0.8]];
      this._titleCrystals = [];
      for (const [cx, cz] of crystalSpots) {
        const c = buildProceduralModel(THREE, 'gem', this.crystalMat);
        c.position.set(cx, 0, cz);
        c.scale.setScalar(1.18);
        grp.add(c);
        this._titleCrystals.push(c);
      }

      // All 4 Robotic Miners posed on the excavation floor
      this._titleBots = [];
      const botPos = [
        { k: 'robot1', x: -3.0, z: 0.2, rot: -0.3 },
        { k: 'robot2', x: -1.1, z: 1.5, rot: 0.6 },
        { k: 'robot3', x: 1.4,  z: 0.5, rot: 2.3 },
        { k: 'robot4', x: 3.1,  z: 1.4, rot: 2.7 }
      ];
      for (const bp of botPos) {
        const bot = this.createModelInstance(bp.k);
        bot.position.set(bp.x, 0, bp.z);
        bot.rotation.y = bp.rot;
        bot.scale.setScalar(1.22);
        grp.add(bot);
        this._titleBots.push({ node: bot, baseY: 0, phase: bp.x });
      }

      // Boulders & Prism Mirror for laser refraction showcase
      const bld = buildProceduralModel(THREE, 'boulder', this.crystalMat);
      bld.position.set(-2, 0.9, -1);
      grp.add(bld);
      const prism = buildProceduralModel(THREE, 'prism_mirror', this.crystalMat);
      prism.position.set(0.2, 0, 1.8);
      prism.rotation.y = Math.PI / 4;
      grp.add(prism);

      this.titleGroup = grp;
      this.scene.add(grp);
    }

    renderTitleShowcase(dt) {
      if (!this.ready) return;
      this.time += Math.min(dt || 0.016, 0.05);
      this.uTime.value = this.time;
      this.applyBiome(1);

      this.instEarth.visible = false;
      this.instRock.visible = false;
      this.instCracked.visible = false;
      this.instLava.visible = false;
      this.floorSlab.visible = false;
      this.worldGroup.visible = false;
      this.floorFxGroup.visible = false;
      this.titleGroup.visible = true;

      // Animate crystals & floating bots
      for (let i = 0; i < this._titleCrystals.length; i++) {
        this._titleCrystals[i].rotation.y = this.time * 0.65 + i;
      }
      for (const b of this._titleBots) {
        b.node.position.y = Math.sin(this.time * 2.6 + b.phase) * 0.06;
      }

      // Showcase ruby laser reflecting off prism
      this.beamBatch.begin();
      this.beamBatch.put(-4.4, 0.45, 1.8, 0.2, 0.45, 1.8, 0.09, 2.4, 0.15, 0.35, 0.95);
      this.beamBatch.put(-4.4, 0.45, 1.8, 0.2, 0.45, 1.8, 0.035, 3.0, 2.8, 2.9, 1.0);
      this.beamBatch.put(0.2, 0.45, 1.8, 0.2, 0.45, -2.5, 0.09, 2.4, 0.15, 0.35, 0.95);
      this.beamBatch.put(0.2, 0.45, 1.8, 0.2, 0.45, -2.5, 0.035, 3.0, 2.8, 2.9, 1.0);
      this.beamBatch.end();

      // Floating glowing Argon motes
      this.spriteAdd.begin(this.time);
      for (let i = 0; i < 24; i++) {
        const a = this.time * 0.35 + i * 1.17;
        const r = 1.4 + (i % 5) * 0.9;
        const y = 0.4 + ((this.time * 0.4 + i * 0.37) % 2.4);
        this.spriteAdd.put(Math.cos(a) * r, y, Math.sin(a) * r * 0.7, 0.22, 0.22, i, 0.1, 1.6, 2.2, 0.85, 0);
      }
      this.spriteAdd.end();
      this.spriteNorm.begin(this.time); this.spriteNorm.end();
      this.shieldBatch.begin(this.time);
      this.shieldBatch.put(1.4, 0.45, 0.5, 0.62, 1, 0.85, 1.2, 0.95);
      this.shieldBatch.end();

      const ang = Math.sin(this.time * 0.22) * 0.42;
      this.camera.position.set(Math.sin(ang) * 11.5, 7.2, Math.cos(ang) * 11.5);
      this.camera.lookAt(0, 0.3, 0.4);
      this.minerLight.position.set(Math.sin(this.time) * 2.5, 1.8, Math.cos(this.time * 0.8) * 2.0);
      this.minerLight.color.setHex(0x00e5ff);
      this.minerLight.intensity = 4.2;

      this.post.render(this.scene, this.camera, 0, 0);
    }

    // ==================== SYNC STATIC TERRAIN & FLOOR TILES ====================
    syncTerrain(engine) {
      const THREE = this.THREE;
      const { TILE, FLOOR } = window.ArgonEngine;
      const dummy = new THREE.Object3D();

      let eN = 0, rN = 0, cN = 0, lN = 0;
      let exitPos = null;

      // Clear previous static props (turrets, cryo, exit, floor plates)
      while (this.floorFxGroup.children.length > 0) {
        this.floorFxGroup.remove(this.floorFxGroup.children[0]);
      }

      for (let y = 0; y < engine.rows; y++) {
        for (let x = 0; x < engine.cols; x++) {
          const t = engine.terrain[y][x];
          const fl = engine.floor[y][x];

          if (t === TILE.EARTH) {
            dummy.position.set(x + 0.5, 0.43, y + 0.5);
            dummy.scale.set(1, 1, 1);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            if (eN < 600) this.instEarth.setMatrixAt(eN++, dummy.matrix);
          } else if (t === TILE.ROCK) {
            dummy.position.set(x + 0.5, 0.56, y + 0.5);
            dummy.scale.set(1, 1, 1);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            if (rN < 600) this.instRock.setMatrixAt(rN++, dummy.matrix);
          } else if (t === TILE.CRACKED) {
            dummy.position.set(x + 0.5, 0.43, y + 0.5);
            dummy.scale.set(1, 1, 1);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            if (cN < 300) this.instCracked.setMatrixAt(cN++, dummy.matrix);
          } else if (t === TILE.LAVA) {
            dummy.position.set(x + 0.5, 0.12, y + 0.5);
            dummy.scale.set(1, 1, 1);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            if (lN < 400) this.instLava.setMatrixAt(lN++, dummy.matrix);
          } else if (t === TILE.EXIT) {
            exitPos = { x: x + 0.5, z: y + 0.5 };
            const portal = this.createModelInstance(engine.exitOpen ? 'portal' : 'exit_sealed');
            portal.position.set(x + 0.5, 0, y + 0.5);
            this.floorFxGroup.add(portal);
          } else if (t === TILE.CRYO) {
            const cryo = this.createModelInstance('cryo_orb');
            cryo.position.set(x + 0.5, 0, y + 0.5);
            this.floorFxGroup.add(cryo);
          } else if (t === TILE.CHARGE_PICKUP) {
            const tnt = this.createModelInstance('tnt');
            tnt.position.set(x + 0.5, 0, y + 0.5);
            this.floorFxGroup.add(tnt);
          } else if (t === TILE.LASER_R || t === TILE.LASER_L || t === TILE.LASER_U || t === TILE.LASER_D) {
            const tur = this.createModelInstance('laser_turret');
            tur.position.set(x + 0.5, 0, y + 0.5);
            tur.rotation.y = t === TILE.LASER_R ? 0 : t === TILE.LASER_L ? Math.PI : t === TILE.LASER_D ? -Math.PI / 2 : Math.PI / 2;
            this.floorFxGroup.add(tur);
          }

          // Floor mechanics (Switch, Gate, Warp, Bounce, Geyser, Phase)
          if (fl === FLOOR.SWITCH) {
            const sw = new THREE.Mesh(
              new THREE.BoxGeometry(0.76, 0.08, 0.76),
              new THREE.MeshStandardMaterial({ color: engine.gatesOpen ? 0x00e676 : 0xffab00, emissive: engine.gatesOpen ? 0x00e676 : 0xffab00, emissiveIntensity: 1.3 })
            );
            sw.position.set(x + 0.5, 0.04, y + 0.5);
            this.floorFxGroup.add(sw);
          } else if (fl === FLOOR.WARP) {
            const wp = new THREE.Mesh(
              new THREE.TorusGeometry(0.36, 0.06, 8, 20),
              new THREE.MeshStandardMaterial({ color: 0xd500f9, emissive: 0xd500f9, emissiveIntensity: 2.0 })
            );
            wp.rotation.x = Math.PI / 2;
            wp.position.set(x + 0.5, 0.08, y + 0.5);
            this.floorFxGroup.add(wp);
          } else if (fl === FLOOR.BOUNCE) {
            const bp = new THREE.Mesh(
              new THREE.CylinderGeometry(0.38, 0.28, 0.16, 12),
              new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00c853, emissiveIntensity: 1.2 })
            );
            bp.position.set(x + 0.5, 0.08, y + 0.5);
            this.floorFxGroup.add(bp);
          } else if (fl === FLOOR.GEYSER) {
            const gv = new THREE.Mesh(
              new THREE.CylinderGeometry(0.34, 0.4, 0.12, 12),
              new THREE.MeshStandardMaterial({ color: 0x00b0ff, emissive: 0x18ffff, emissiveIntensity: 1.6 })
            );
            gv.position.set(x + 0.5, 0.06, y + 0.5);
            this.floorFxGroup.add(gv);
          }
        }
      }

      this.instEarth.count = eN;
      this.instRock.count = rN;
      this.instCracked.count = cN;
      this.instLava.count = lN;
      this.instEarth.instanceMatrix.needsUpdate = true;
      this.instRock.instanceMatrix.needsUpdate = true;
      this.instCracked.instanceMatrix.needsUpdate = true;
      this.instLava.instanceMatrix.needsUpdate = true;

      this.floorSlab.scale.set(engine.cols + 0.6, 1, engine.rows + 0.6);
      this.floorSlab.position.set(engine.cols * 0.5, -0.2, engine.rows * 0.5);

      if (exitPos) {
        this.exitLight.position.set(exitPos.x, 1.1, exitPos.z);
        this.exitLight.color.setHex(engine.exitOpen ? 0x00e676 : 0xff1744);
        this.exitLight.intensity = engine.exitOpen ? 4.2 : 1.4;
      } else {
        this.exitLight.intensity = 0;
      }

      this.lastTerrainVersion = engine.terrainVersion;
      this.lastExitOpen = engine.exitOpen;
      this.lastGatesOpen = engine.gatesOpen;
      this.lastCols = engine.cols;
      this.lastRows = engine.rows;
    }

    // ==================== MAIN GAMEPLAY RENDER FRAME ====================
    render(engine, dt) {
      if (!this.ready || !engine) return;
      const THREE = this.THREE;
      const { ENT_TYPE, FLOOR } = window.ArgonEngine;

      this.time += Math.min(dt || 0.016, 0.05);
      this.uTime.value = this.time;

      this.instEarth.visible = true;
      this.instRock.visible = true;
      this.instCracked.visible = true;
      this.instLava.visible = true;
      this.floorSlab.visible = true;
      this.worldGroup.visible = true;
      this.floorFxGroup.visible = true;
      this.titleGroup.visible = false;

      this.applyBiome(engine.campaignBiome || 1);

      if (
        this.lastTerrainVersion !== engine.terrainVersion ||
        this.lastExitOpen !== engine.exitOpen ||
        this.lastGatesOpen !== engine.gatesOpen ||
        this.lastCols !== engine.cols ||
        this.lastRows !== engine.rows
      ) {
        this.syncTerrain(engine);
      }

      // Sync Primary Miner (P1)
      const rKey = (engine.miner && engine.miner.robotId) || 'robot1';
      if (!this.minerNode || this.minerRobotKey !== rKey) {
        if (this.minerNode) this.worldGroup.remove(this.minerNode);
        this.minerNode = this.createModelInstance(rKey);
        this.minerRobotKey = rKey;
        this.worldGroup.add(this.minerNode);
      }
      this.minerNode.visible = Boolean(engine.miner && engine.miner.alive);
      if (engine.miner) {
        const hover = Math.sin(this.time * 5.2) * 0.04;
        this.minerNode.position.set(engine.miner.rx + 0.5, 0.04 + hover, engine.miner.ry + 0.5);
        this.minerNode.rotation.y = -(engine.miner.facingAngle || 0);
        this.minerLight.position.set(engine.miner.rx + 0.5, 1.35, engine.miner.ry + 0.5);
        this.minerLight.intensity = 3.2;
      }

      // Sync Co-op 2nd Miner (P2) when P2P Co-op active
      if (engine.coopMiner && engine.coopMiner.alive) {
        const p2Key = engine.coopMiner.robotId || 'robot2';
        if (!this.coopNode || this.coopRobotKey !== p2Key) {
          if (this.coopNode) this.worldGroup.remove(this.coopNode);
          this.coopNode = this.createModelInstance(p2Key);
          this.coopRobotKey = p2Key;
          this.worldGroup.add(this.coopNode);
        }
        this.coopNode.visible = true;
        this.coopNode.position.set(engine.coopMiner.rx + 0.5, 0.04 + Math.cos(this.time * 5.2) * 0.04, engine.coopMiner.ry + 0.5);
        this.coopNode.rotation.y = -(engine.coopMiner.facingAngle || 0);
      } else if (this.coopNode) {
        this.coopNode.visible = false;
      }

      // Sync dynamic entities (boulders, gems, enemies, nitro, prisms, bosses)
      const TYPE_TO_KEY = {
        BOULDER: 'boulder',
        GEM: 'gem',
        NITRO: 'nitro',
        PRISM: 'prism_mirror',
        WISP: 'wisp',
        HUNTER: 'hunter',
        CREEPER: 'spore_creeper',
        TESLA: 'tesla_bot',
        ANGLER: 'abyss_angler',
        WRAITH: 'void_phantom',
        BOSS: 'boss_mech'
      };
      const aliveIds = new Set();
      for (let i = 0; i < engine.entities.length; i++) {
        const e = engine.entities[i];
        if (e.dead) continue;
        aliveIds.add(e.id);
        let rec = this.entityNodes.get(e.id);
        const mKey = TYPE_TO_KEY[e.type] || 'boulder';
        if (!rec) {
          const node = this.createModelInstance(mKey);
          this.worldGroup.add(node);
          rec = { node, modelKey: mKey };
          this.entityNodes.set(e.id, rec);
        }

        let wobX = 0, wobZ = 0;
        if (e.state === 'WOBBLING') {
          wobX = Math.sin(this.time * 48 + e.id) * 0.07;
          wobZ = Math.cos(this.time * 44 + e.id) * 0.05;
        }
        const bobY = e.type === ENT_TYPE.GEM || e.type === ENT_TYPE.WISP || e.type === ENT_TYPE.WRAITH
          ? 0.08 + Math.sin(this.time * 3.5 + e.id) * 0.06
          : 0;
        rec.node.position.set(e.rx + 0.5 + wobX, bobY, e.ry + 0.5 + wobZ);
        if (e.type === ENT_TYPE.GEM) {
          rec.node.rotation.y = this.time * 1.4 + e.id;
        } else if (e.type === ENT_TYPE.PRISM) {
          rec.node.rotation.y = e.mirrorFlip ? -Math.PI / 4 : Math.PI / 4;
        } else if (e.type === ENT_TYPE.BOULDER) {
          rec.node.rotation.z = -(e.rotation || 0);
        } else if (e.type === ENT_TYPE.WISP || e.type === ENT_TYPE.TESLA) {
          rec.node.rotation.y = this.time * 2.2;
        }
      }
      for (const [id, rec] of this.entityNodes.entries()) {
        if (!aliveIds.has(id)) {
          this.worldGroup.remove(rec.node);
          this.entityNodes.delete(id);
        }
      }

      // GPU-Instanced Beams (Lasers, Prisms, Geyser jets)
      this.beamBatch.begin();
      for (let i = 0; i < engine.laserBeams.length; i++) {
        const seg = engine.laserBeams[i];
        const x0 = seg.x + 0.5 - (seg.dir ? seg.dir.dx * 0.5 : 0);
        const z0 = seg.y + 0.5 - (seg.dir ? seg.dir.dy * 0.5 : 0);
        const x1 = seg.x + 0.5 + (seg.outDir ? seg.outDir.dx * 0.5 : (seg.dir ? seg.dir.dx * 0.5 : 0));
        const z1 = seg.y + 0.5 + (seg.outDir ? seg.outDir.dy * 0.5 : (seg.dir ? seg.dir.dy * 0.5 : 0));
        this.beamBatch.put(x0, 0.44, z0, x1, 0.44, z1, 0.085, 2.6, 0.14, 0.32, 0.92);
        this.beamBatch.put(x0, 0.44, z0, x1, 0.44, z1, 0.032, 3.0, 2.7, 2.8, 1.0);
      }
      this.beamBatch.end();

      // GPU-Instanced Thin-Film Shields (Force Gates, Phase Blocks, Thermal Shield, Cryo Aura)
      this.shieldBatch.begin(this.time);
      for (let y = 0; y < engine.rows; y++) {
        for (let x = 0; x < engine.cols; x++) {
          const fl = engine.floor[y][x];
          if (fl === FLOOR.GATE && !engine.gatesOpen) {
            this.shieldBatch.put(x + 0.5, 0.45, y + 0.5, 0.52, 0, 1.15, x + y, 0.95);
          } else if (fl === FLOOR.PHASE && engine.phaseSolid) {
            this.shieldBatch.put(x + 0.5, 0.45, y + 0.5, 0.52, 2, 1.1, x * 2 + y, 0.95);
          }
        }
      }
      if (engine.miner && engine.miner.alive && engine.miner.shields > 0) {
        this.shieldBatch.put(engine.miner.rx + 0.5, 0.44, engine.miner.ry + 0.5, 0.56, 1, 0.95, 0.5, 0.92);
      }
      this.shieldBatch.end();

      // GPU-Instanced Particles, Fireballs, Shockwaves & P2P Tactical Pings
      this.spriteAdd.begin(this.time);
      this.spriteNorm.begin(this.time);
      const tmpC = new THREE.Color();
      for (let i = 0; i < engine.particles.length; i++) {
        const p = engine.particles[i];
        const ratio = Math.max(0, p.life / (p.maxLife || 0.5));
        tmpC.set(p.color || '#00e5ff');
        const sz = (p.size || 0.1) * 3.4 * (0.5 + 0.5 * ratio);
        const isDirt = p.color === '#b86f3c' || p.color === '#854a24' || p.color === '#cbd5e1';
        if (isDirt) {
          this.spriteNorm.put(p.x, 0.35 + (1 - ratio) * 0.4, p.y, sz * 1.4, sz * 1.4, i, tmpC.r, tmpC.g, tmpC.b, ratio * 0.85, 2);
        } else {
          this.spriteAdd.put(p.x, 0.42 + (1 - ratio) * 0.35, p.y, sz * 1.6, sz * 1.6, i, tmpC.r * 1.8, tmpC.g * 1.8, tmpC.b * 1.8, ratio, 0);
        }
      }
      for (let i = 0; i < engine.shockwaves.length; i++) {
        const sw = engine.shockwaves[i];
        tmpC.set(sw.color || '#00e5ff');
        const diam = Math.max(0.4, sw.r * 2.0);
        const isBlast = sw.color === '#ff5252' || sw.color === '#ff6d00' || sw.color === '#ff2a54';
        if (isBlast && sw.alpha > 0.35) {
          this.spriteAdd.put(sw.x, 0.55, sw.y, diam * 0.72, diam * 0.72, i * 3.1, 1.0, 1.0, 1.0, sw.alpha, 3);
        }
        this.spriteAdd.put(sw.x, 0.16, sw.y, diam, diam, 0, tmpC.r * 2.0, tmpC.g * 2.0, tmpC.b * 2.0, Math.max(0, sw.alpha), 1, 0.12, 0, 1);
      }
      // P2P tactical cavern pings (dashed pulsing ring)
      if (engine.netPings) {
        for (let i = 0; i < engine.netPings.length; i++) {
          const pg = engine.netPings[i];
          tmpC.set(pg.color || '#00e5ff');
          const pulse = 1.2 + Math.sin(this.time * 8) * 0.25;
          this.spriteAdd.put(pg.x + 0.5, 0.22, pg.y + 0.5, pulse * 1.4, pulse * 1.4, 0, tmpC.r * 2.2, tmpC.g * 2.2, tmpC.b * 2.2, Math.min(1, pg.life), 1, 0.14, 1, 1);
        }
      }
      // Active bombs pulsing warning ring
      for (let i = 0; i < engine.placedBombs.length; i++) {
        const b = engine.placedBombs[i];
        const p = 0.7 + 0.4 * Math.abs(Math.sin(this.time * 14));
        this.spriteAdd.put(b.x + 0.5, 0.45, b.y + 0.5, p, p, i, 2.8, 0.5, 0.2, 0.9, 0);
      }
      this.spriteAdd.end();
      this.spriteNorm.end();

      // Tactical 2.5D Diorama Camera Framing (auto-fits full grid cleanly, zooms/tracks on demand)
      this.orbitYaw += (this.targetOrbitYaw - this.orbitYaw) * Math.min(1, (dt || 0.016) * 8);
      const cx = engine.cols * 0.5;
      const cz = engine.rows * 0.5;
      const focusX = this.userZoom > 1.05 && engine.miner ? (cx + (engine.miner.rx + 0.5 - cx) * Math.min(0.65, (this.userZoom - 1.0) * 1.2)) : cx;
      const focusZ = this.userZoom > 1.05 && engine.miner ? (cz + (engine.miner.ry + 0.5 - cz) * Math.min(0.65, (this.userZoom - 1.0) * 1.2)) : cz;

      const fovRad = (this.camera.fov * Math.PI) / 180;
      const aspect = Math.max(0.5, this.camera.aspect);
      const fitH = (engine.rows * 0.55) / Math.tan(fovRad * 0.5);
      const fitW = (engine.cols * 0.52) / (Math.tan(fovRad * 0.5) * aspect);
      const dist = Math.max(fitH, fitW, 10.5) / this.userZoom;

      const shakeX = engine.screenShake > 0 ? (Math.random() - 0.5) * engine.screenShake * 0.45 : 0;
      const shakeZ = engine.screenShake > 0 ? (Math.random() - 0.5) * engine.screenShake * 0.45 : 0;

      const pitch = 1.04; // ~60° tactical diorama pitch — 100% grid-readable + gorgeous 3D depth
      const horiz = Math.cos(pitch) * dist;
      const vert = Math.sin(pitch) * dist;
      const desiredX = focusX + Math.sin(this.orbitYaw) * horiz + shakeX;
      const desiredY = vert;
      const desiredZ = focusZ + Math.cos(this.orbitYaw) * horiz + shakeZ;

      const camLerp = Math.min(1, (dt || 0.016) * 10);
      this._camPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), camLerp);
      this._camTarget.lerp(new THREE.Vector3(focusX, 0.15, focusZ), camLerp);
      this.camera.position.copy(this._camPos);
      this.camera.lookAt(this._camTarget);

      this.sun.position.set(cx + 10, 22, cz + 10);
      this.sun.target.position.set(cx, 0, cz);

      const danger = Math.max(
        engine.nearMissTimer ? Math.min(1, engine.nearMissTimer * 1.2) : 0,
        engine.softlockState && engine.softlockState.softlocked ? (0.45 + 0.25 * Math.sin(this.time * 5)) : 0
      );
      this.post.render(this.scene, this.camera, engine.screenFlash || 0, danger);
    }

    // ==================== LIVE 3D STUDIO PORTRAITS FOR ROBOT CARDS (TW 55-portraits.js) ====================
    renderRobotPortraits() {
      if (!this.ready || this._portraitsRendered || typeof document === 'undefined') return;
      const THREE = this.THREE;
      const canvases = document.querySelectorAll('canvas.robot-preview-canvas[data-preview]');
      if (!canvases.length) return;

      const pScene = new THREE.Scene();
      pScene.background = new THREE.Color(0x0b1222);
      const pCam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
      pCam.position.set(1.35, 1.05, 1.45);
      pCam.lookAt(0, 0.36, 0);
      pScene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 1.1));
      const keyL = new THREE.DirectionalLight(0xfff5e0, 2.4);
      keyL.position.set(2.5, 3.5, 2.5);
      pScene.add(keyL);
      const rimL = new THREE.DirectionalLight(0x00e5ff, 1.5);
      rimL.position.set(-2.5, 1.5, -2.0);
      pScene.add(rimL);

      const rt = new THREE.WebGLRenderTarget(96, 96);
      const pixels = new Uint8Array(96 * 96 * 4);

      const prevTarget = this.renderer.getRenderTarget();
      const mapKey = { ROBOT1: 'robot1', ROBOT2: 'robot2', ROBOT3: 'robot3', ROBOT4: 'robot4' };

      canvases.forEach(c => {
        const k = mapKey[c.dataset.preview];
        if (!k) return;
        const mdl = this.createModelInstance(k);
        mdl.rotation.y = -0.55;
        pScene.add(mdl);

        this.renderer.setRenderTarget(rt);
        this.renderer.render(pScene, pCam);
        this.renderer.readRenderTargetPixels(rt, 0, 0, 96, 96, pixels);
        pScene.remove(mdl);

        const ctx2d = c.getContext('2d');
        if (ctx2d) {
          const tmp = document.createElement('canvas');
          tmp.width = 96; tmp.height = 96;
          const tctx = tmp.getContext('2d');
          const imgData = tctx.createImageData(96, 96);
          // Flip Y from WebGL readPixels
          for (let y = 0; y < 96; y++) {
            const srcRow = (95 - y) * 96 * 4;
            const dstRow = y * 96 * 4;
            imgData.data.set(pixels.subarray(srcRow, srcRow + 96 * 4), dstRow);
          }
          tctx.putImageData(imgData, 0, 0);
          ctx2d.clearRect(0, 0, c.width, c.height);
          ctx2d.drawImage(tmp, 0, 0, c.width, c.height);
        }
      });

      this.renderer.setRenderTarget(prevTarget);
      rt.dispose();
      this._portraitsRendered = true;
    }
  }

  window.ArgonRenderer3D = ArgonRenderer3D;
})();

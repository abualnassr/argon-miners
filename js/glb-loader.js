// js/glb-loader.js — Meshopt + Quantized PBR GLB Parser, Persistent Cache API & 2-Wave Priority Streaming
// Ported from Tiberium Watch src/52-glb.js for Argon Miners 2.0
(function () {
  const CACHE_PREFIX = 'argon-models-v';
  const WAVE1_KEYS = new Set([
    'robot1', 'robot2', 'robot3', 'robot4',
    'gem', 'boulder', 'cracked', 'exit_sealed', 'portal',
    'tnt', 'nitro', 'wisp', 'hunter'
  ]);

  class ArgonGLBLoader {
    constructor() {
      this.models = new Map();       // key -> [{ geo, mat }]
      this.inflight = new Map();     // key -> Promise
      this.manifest = null;
      this.cache = null;
      this.listeners = new Set();
      this.loadedCount = 0;
      this.totalCount = 0;
    }

    onModelLoaded(fn) {
      if (typeof fn === 'function') this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    getModelParts(key) {
      return this.models.get(key) || null;
    }

    createCloneGroup(key) {
      const parts = this.models.get(key);
      if (!parts || !parts.length || !window.THREE) return null;
      const THREE = window.THREE;
      const grp = new THREE.Group();
      for (const p of parts) {
        const mesh = new THREE.Mesh(p.geo, p.mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);
      }
      return grp;
    }

    // ==================== PARSE BINARY GLB -> NORMALIZED PBR PARTS ====================
    async parseGLBToPBRParts(buf, targetSpan = 0.92) {
      const THREE = window.THREE;
      if (!THREE) throw new Error('THREE not loaded');
      const dv = new DataView(buf);
      if (dv.byteLength < 12 || dv.getUint32(0, true) !== 0x46546C67) {
        throw new Error('Invalid GLB header');
      }
      let off = 12;
      let j = null;
      let bin = null;
      while (off + 8 <= dv.byteLength) {
        const len = dv.getUint32(off, true);
        const typ = dv.getUint32(off + 4, true);
        const start = off + 8;
        if (typ === 0x4E4F534A) {
          j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, start, len)));
        } else if (typ === 0x004E4942) {
          bin = new Uint8Array(buf, start, len);
        }
        off = start + ((len + 3) & ~3);
      }
      if (!j || !bin) throw new Error('GLB missing JSON or BIN chunk');

      // BufferView reader with EXT_meshopt_compression support
      const bvCache = new Map();
      const getBV = async (bvIdx) => {
        if (bvCache.has(bvIdx)) return bvCache.get(bvIdx);
        const bv = j.bufferViews[bvIdx];
        const ext = bv && bv.extensions && bv.extensions.EXT_meshopt_compression;
        if (ext) {
          if (typeof window.MeshoptDecoder === 'undefined') {
            throw new Error('MeshoptDecoder required for EXT_meshopt_compression');
          }
          if (window.MeshoptDecoder.ready) await window.MeshoptDecoder.ready;
          const srcOff = ext.byteOffset || 0;
          const src = bin.subarray(srcOff, srcOff + ext.byteLength);
          const dst = new Uint8Array(ext.count * ext.byteStride);
          window.MeshoptDecoder.decodeGltfBuffer(
            dst, ext.count, ext.byteStride, src, ext.mode, ext.filter || 'NONE'
          );
          const entry = { data: dst, byteOffset: 0, byteStride: ext.byteStride || 0 };
          bvCache.set(bvIdx, entry);
          return entry;
        }
        const bOff = bv.byteOffset || 0;
        const entry = {
          data: bin.subarray(bOff, bOff + bv.byteLength),
          byteOffset: 0,
          byteStride: bv.byteStride || 0
        };
        bvCache.set(bvIdx, entry);
        return entry;
      };

      const NUM_COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
      const COMP_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };

      const readAcc = async (accIdx) => {
        const acc = j.accessors[accIdx];
        const bv = await getBV(acc.bufferView);
        const nc = NUM_COMP[acc.type] || 1;
        const ct = acc.componentType;
        const cs = COMP_SIZE[ct] || 4;
        const stride = bv.byteStride || nc * cs;
        const aOff = acc.byteOffset || 0;
        const view = new DataView(bv.data.buffer, bv.data.byteOffset, bv.data.byteLength);
        const out = new Float32Array(acc.count * nc);
        const norm = Boolean(acc.normalized);
        const scale = !norm ? 1 : (
          ct === 5120 ? 1 / 127 :
          ct === 5121 ? 1 / 255 :
          ct === 5122 ? 1 / 32767 :
          ct === 5123 ? 1 / 65535 : 1
        );
        for (let i = 0; i < acc.count; i++) {
          const base = aOff + i * stride;
          for (let c = 0; c < nc; c++) {
            const p = base + c * cs;
            let v = 0;
            if (ct === 5126) v = view.getFloat32(p, true);
            else if (ct === 5120) v = Math.max(-1, view.getInt8(p) * scale);
            else if (ct === 5121) v = view.getUint8(p) * scale;
            else if (ct === 5122) v = Math.max(-1, view.getInt16(p, true) * scale);
            else if (ct === 5123) v = view.getUint16(p, true) * scale;
            else if (ct === 5125) v = view.getUint32(p, true);
            out[i * nc + c] = v;
          }
        }
        return out;
      };

      const readIdx = async (accIdx) => {
        const acc = j.accessors[accIdx];
        const bv = await getBV(acc.bufferView);
        const ct = acc.componentType;
        const cs = COMP_SIZE[ct] || 2;
        const stride = bv.byteStride || cs;
        const aOff = acc.byteOffset || 0;
        const view = new DataView(bv.data.buffer, bv.data.byteOffset, bv.data.byteLength);
        const out = new Uint32Array(acc.count);
        for (let i = 0; i < acc.count; i++) {
          const p = aOff + i * stride;
          if (ct === 5121) out[i] = view.getUint8(p);
          else if (ct === 5123) out[i] = view.getUint16(p, true);
          else out[i] = view.getUint32(p, true);
        }
        return out;
      };

      // Decode embedded images -> THREE.Texture (with KHR_texture_transform)
      const imgCache = new Map();
      const loadImage = async (imgIdx) => {
        if (imgCache.has(imgIdx)) return imgCache.get(imgIdx);
        const im = j.images && j.images[imgIdx];
        if (!im || im.bufferView === undefined) return null;
        const bv = await getBV(im.bufferView);
        const blob = new Blob([bv.data], { type: im.mimeType || 'image/webp' });
        const url = URL.createObjectURL(blob);
        const el = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
          img.onerror = (err) => { URL.revokeObjectURL(url); reject(err); };
          img.src = url;
        });
        imgCache.set(imgIdx, el);
        return el;
      };

      const texCache = new Map();
      const getTex = async (texInfo, srgb) => {
        if (!texInfo || texInfo.index === undefined) return null;
        const tt = texInfo.extensions && texInfo.extensions.KHR_texture_transform;
        const cacheKey = `${texInfo.index}_${srgb ? 's' : 'l'}_${tt ? JSON.stringify(tt) : ''}`;
        if (texCache.has(cacheKey)) return texCache.get(cacheKey);
        const td = j.textures && j.textures[texInfo.index];
        if (!td || td.source === undefined) return null;
        const imgEl = await loadImage(td.source);
        if (!imgEl) return null;
        const tex = new THREE.Texture(imgEl);
        tex.flipY = false;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        if (tt) {
          if (tt.offset) tex.offset.set(tt.offset[0] || 0, tt.offset[1] || 0);
          if (tt.scale) tex.repeat.set(tt.scale[0] !== undefined ? tt.scale[0] : 1, tt.scale[1] !== undefined ? tt.scale[1] : 1);
          if (tt.rotation) tex.rotation = -tt.rotation;
        }
        tex.needsUpdate = true;
        texCache.set(cacheKey, tex);
        return tex;
      };

      // Build Three.js PBR materials
      const mats = [];
      const rawMats = j.materials || [{}];
      for (let mi = 0; mi < rawMats.length; mi++) {
        const m = rawMats[mi] || {};
        const pbr = m.pbrMetallicRoughness || {};
        const baseMap = await getTex(pbr.baseColorTexture, true);
        const mrMap = await getTex(pbr.metallicRoughnessTexture, false);
        const nrmMap = await getTex(m.normalTexture, false);
        const emMap = await getTex(m.emissiveTexture, true);
        const bcf = pbr.baseColorFactor || [1, 1, 1, 1];
        const ef = m.emissiveFactor || [0, 0, 0];

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(bcf[0], bcf[1], bcf[2]),
          map: baseMap,
          roughnessMap: mrMap,
          metalnessMap: mrMap,
          normalMap: nrmMap,
          emissiveMap: emMap,
          emissive: new THREE.Color(emMap ? 1 : ef[0], emMap ? 1 : ef[1], emMap ? 1 : ef[2]),
          emissiveIntensity: emMap ? 1.85 : 0.8,
          roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.72,
          metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.32,
          envMapIntensity: 1.4,
          transparent: m.alphaMode === 'BLEND' || bcf[3] < 0.99,
          opacity: bcf[3] !== undefined ? bcf[3] : 1.0,
          side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide
        });
        mats.push(mat);
      }

      // Walk node hierarchy and collect transformed primitives grouped by material
      const buckets = new Map();
      const gbb = new THREE.Box3();
      const tmpV = new THREE.Vector3();
      const tmpN = new THREE.Vector3();
      const nrmMat = new THREE.Matrix3();

      const walkNode = async (ni, parentMat) => {
        const nd = j.nodes[ni];
        if (!nd) return;
        const local = new THREE.Matrix4();
        if (nd.matrix) {
          local.fromArray(nd.matrix);
        } else {
          const t = nd.translation ? new THREE.Vector3(...nd.translation) : new THREE.Vector3();
          const q = nd.rotation ? new THREE.Quaternion(...nd.rotation) : new THREE.Quaternion();
          const s = nd.scale ? new THREE.Vector3(...nd.scale) : new THREE.Vector3(1, 1, 1);
          local.compose(t, q, s);
        }
        const wm = new THREE.Matrix4().multiplyMatrices(parentMat, local);

        if (nd.mesh !== undefined && j.meshes && j.meshes[nd.mesh]) {
          nrmMat.getNormalMatrix(wm);
          const meshDef = j.meshes[nd.mesh];
          for (const prim of (meshDef.primitives || [])) {
            if (prim.attributes.POSITION === undefined) continue;
            const pos = await readAcc(prim.attributes.POSITION);
            const nrm = prim.attributes.NORMAL !== undefined ? await readAcc(prim.attributes.NORMAL) : null;
            const uv = prim.attributes.TEXCOORD_0 !== undefined ? await readAcc(prim.attributes.TEXCOORD_0) : null;
            const idx = prim.indices !== undefined ? await readIdx(prim.indices) : null;
            const vCount = pos.length / 3;

            const tPos = new Float32Array(pos.length);
            const tNrm = nrm ? new Float32Array(nrm.length) : null;
            for (let i = 0; i < vCount; i++) {
              tmpV.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(wm);
              tPos[i * 3] = tmpV.x;
              tPos[i * 3 + 1] = tmpV.y;
              tPos[i * 3 + 2] = tmpV.z;
              gbb.expandByPoint(tmpV);
              if (tNrm) {
                tmpN.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]).applyMatrix3(nrmMat).normalize();
                tNrm[i * 3] = tmpN.x;
                tNrm[i * 3 + 1] = tmpN.y;
                tNrm[i * 3 + 2] = tmpN.z;
              }
            }

            const mi = prim.material !== undefined ? prim.material : 0;
            if (!buckets.has(mi)) buckets.set(mi, []);
            buckets.get(mi).push({ pos: tPos, nrm: tNrm, uv, idx, vCount });
          }
        }

        if (nd.children) {
          for (const ci of nd.children) {
            await walkNode(ci, wm);
          }
        }
      };

      const sceneDef = j.scenes ? j.scenes[j.scene || 0] : null;
      const roots = (sceneDef && sceneDef.nodes) || (j.nodes ? [0] : []);
      const ident = new THREE.Matrix4();
      for (const r of roots) await walkNode(r, ident);

      const size = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      gbb.getSize(size);
      gbb.getCenter(ctr);
      const maxSpan = Math.max(size.x, size.y, size.z, 0.001);
      const sc = targetSpan / maxSpan;

      const parts = [];
      for (const [mi, list] of buckets.entries()) {
        let vTotal = 0;
        let iTotal = 0;
        let hasNrm = true;
        let hasUV = true;
        for (const p of list) {
          vTotal += p.vCount;
          iTotal += p.idx ? p.idx.length : p.vCount;
          if (!p.nrm) hasNrm = false;
          if (!p.uv) hasUV = false;
        }
        const mPos = new Float32Array(vTotal * 3);
        const mNrm = hasNrm ? new Float32Array(vTotal * 3) : null;
        const mUV = hasUV ? new Float32Array(vTotal * 2) : null;
        const mIdx = vTotal < 65536 ? new Uint16Array(iTotal) : new Uint32Array(iTotal);

        let vOff = 0;
        let iOff = 0;
        for (const p of list) {
          for (let i = 0; i < p.vCount; i++) {
            mPos[(vOff + i) * 3] = (p.pos[i * 3] - ctr.x) * sc;
            mPos[(vOff + i) * 3 + 1] = (p.pos[i * 3 + 1] - gbb.min.y) * sc;
            mPos[(vOff + i) * 3 + 2] = (p.pos[i * 3 + 2] - ctr.z) * sc;
            if (mNrm && p.nrm) {
              mNrm[(vOff + i) * 3] = p.nrm[i * 3];
              mNrm[(vOff + i) * 3 + 1] = p.nrm[i * 3 + 1];
              mNrm[(vOff + i) * 3 + 2] = p.nrm[i * 3 + 2];
            }
            if (mUV && p.uv) {
              mUV[(vOff + i) * 2] = p.uv[i * 2];
              mUV[(vOff + i) * 2 + 1] = p.uv[i * 2 + 1];
            }
          }
          if (p.idx) {
            for (let k = 0; k < p.idx.length; k++) mIdx[iOff + k] = p.idx[k] + vOff;
            iOff += p.idx.length;
          } else {
            for (let k = 0; k < p.vCount; k++) mIdx[iOff + k] = vOff + k;
            iOff += p.vCount;
          }
          vOff += p.vCount;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
        if (mNrm) geo.setAttribute('normal', new THREE.BufferAttribute(mNrm, 3));
        if (mUV) geo.setAttribute('uv', new THREE.BufferAttribute(mUV, 2));
        geo.setIndex(new THREE.BufferAttribute(mIdx, 1));
        if (!mNrm) geo.computeVertexNormals();
        parts.push({ geo, mat: mats[mi] || mats[0] });
      }
      return parts;
    }

    // ==================== PERSISTENT CACHE API + 2-WAVE PRIORITY STREAMING ====================
    async openVersionedCache(version) {
      if (typeof caches === 'undefined') return null;
      const cacheName = `${CACHE_PREFIX}${version || 1}`;
      try {
        const keys = await caches.keys();
        for (const k of keys) {
          if (k.startsWith(CACHE_PREFIX) && k !== cacheName) {
            caches.delete(k).catch(() => {});
          }
        }
        return await caches.open(cacheName);
      } catch (e) {
        return null;
      }
    }

    async fetchGLBCached(relUrl) {
      const fullUrl = new URL(relUrl, window.location.href).href;
      if (this.cache) {
        try {
          const hit = await this.cache.match(fullUrl);
          if (hit && hit.ok) return await hit.arrayBuffer();
        } catch (e) {}
      }
      const res = await fetch(fullUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${relUrl}`);
      if (this.cache) {
        try { await this.cache.put(fullUrl, res.clone()); } catch (e) {}
      }
      return await res.arrayBuffer();
    }

    async loadSingleModel(key, relUrl, span = 0.92) {
      if (this.models.has(key)) return this.models.get(key);
      if (this.inflight.has(key)) return this.inflight.get(key);

      const job = (async () => {
        try {
          const buf = await this.fetchGLBCached(relUrl);
          const parts = await this.parseGLBToPBRParts(buf, span);
          this.models.set(key, parts);
          this.loadedCount++;
          this.listeners.forEach(fn => {
            try { fn(key, parts); } catch (e) {}
          });
          return parts;
        } catch (err) {
          console.warn('[ArgonGLB] Failed loading', key, err);
          return null;
        } finally {
          this.inflight.delete(key);
        }
      })();

      this.inflight.set(key, job);
      return job;
    }

    async streamFromManifest(manifestUrl = 'assets/models/manifest.json') {
      if (typeof window === 'undefined' || window.location.protocol === 'file:') return;
      try {
        const res = await fetch(manifestUrl, { cache: 'no-cache' });
        if (!res.ok) return;
        const man = await res.json();
        this.manifest = man;
        const entries = Object.entries(man.models || {});
        if (!entries.length) return;

        this.totalCount = entries.length;
        this.cache = await this.openVersionedCache(man.version || 1);

        const wave1 = [];
        const wave2 = [];
        for (const [key, cfg] of entries) {
          const file = typeof cfg === 'string' ? cfg : cfg.file;
          const span = (typeof cfg === 'object' && cfg.span) ? cfg.span : 0.92;
          if (!file) continue;
          const item = { key, url: `assets/models/${file}`, span };
          if (WAVE1_KEYS.has(key)) wave1.push(item);
          else wave2.push(item);
        }

        // Wave 1: active bots + core cavern props first
        await Promise.all(wave1.map(it => this.loadSingleModel(it.key, it.url, it.span)));
        // Wave 2: campaign hazards & bosses next
        await Promise.all(wave2.map(it => this.loadSingleModel(it.key, it.url, it.span)));
      } catch (e) {
        console.warn('[ArgonGLB] Manifest stream failed:', e);
      }
    }
  }

  window.ArgonGLB = new ArgonGLBLoader();
})();

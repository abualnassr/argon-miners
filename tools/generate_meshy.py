#!/usr/bin/env python3
"""
tools/generate_meshy.py — Resumable Meshy-6 PBR 3D Model Batch Generator for Argon Miners 2.0
Generates up to 28 diorama-grade PBR .glb models via Meshy API v2 (preview + refine with PBR maps),
then automatically quantizes + WebP-compresses them using tools/quant_glb.py (from Tiberium Watch)
and updates assets/models/manifest.json.

Usage:
  # Set MESHY_API_KEY in environment or d:/Antigravity/argon-miners/.env
  python tools/generate_meshy.py --wave 1        # Generate 13 Wave-1 core models (4 bots + core props)
  python tools/generate_meshy.py --wave all      # Generate all 28 models
  python tools/generate_meshy.py --only robot1 gem boulder
"""
import argparse
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, 'assets', 'models_raw')
OUT_DIR = os.path.join(ROOT, 'assets', 'models')
STATE_FILE = os.path.join(RAW_DIR, 'meshy_state.json')
MANIFEST_FILE = os.path.join(OUT_DIR, 'manifest.json')
API_BASE = 'https://api.meshy.ai/openapi/v2/text-to-3d'

STYLE_SUFFIX = (
    ', stylized sci-fi miniature diorama game asset, chunky readable silhouette, '
    'weathered industrial PBR materials, emissive glowing accents, centered upright, '
    'clean game-ready low-poly geometry, neutral lighting, no base pedestal'
)

MODELS = {
    # Wave 1 — Core Bots & Cavern Props (13)
    'robot1':       {'wave': 1, 'span': 0.94, 'prompt': 'Chunky brass and amber mining hover-robot with yellow hard-hat dome, heavy hydraulic front clamps, glowing cyan visor'},
    'robot2':       {'wave': 1, 'span': 0.94, 'prompt': 'Compact emerald green drill-mole mining robot with huge spinning chrome spiral drill nose, armored treads, neon green visor'},
    'robot3':       {'wave': 1, 'span': 0.96, 'prompt': 'Heavy crimson magma-forge mining mech robot with armored furnace pauldrons, glowing orange lava core on back, blast shield'},
    'robot4':       {'wave': 1, 'span': 0.94, 'prompt': 'Sleek cybernetic cyan hover-drone mining robot with swept energy wings, glowing argon blue thrusters, crystal tractor emitter'},
    'gem':          {'wave': 1, 'span': 0.86, 'prompt': 'Cluster of three sharp faceted glowing cyan-blue argon crystal spires emerging from dark basalt rock'},
    'boulder':      {'wave': 1, 'span': 0.88, 'prompt': 'Heavy rounded subterranean granite mining boulder with chiseled rocky facets and subtle mineral streaks'},
    'cracked':      {'wave': 1, 'span': 0.98, 'prompt': 'Fractured unstable cavern stone block with glowing amber stress cracks ready to shatter'},
    'exit_sealed':  {'wave': 1, 'span': 1.02, 'prompt': 'Heavy industrial sci-fi subterranean blast door gate sealed with red warning hazard lights'},
    'portal':       {'wave': 1, 'span': 1.02, 'prompt': 'Open sci-fi subterranean extraction portal arch glowing with bright emerald and cyan energy vortex'},
    'tnt':          {'wave': 1, 'span': 0.72, 'prompt': 'Industrial mining seismic explosive charge crate with red casing, yellow hazard stripes, glowing fuse beacon'},
    'nitro':        {'wave': 1, 'span': 0.84, 'prompt': 'Pressurized crimson volatile nitroglycerin mining canister barrel with glowing yellow hazard bands'},
    'wisp':         {'wave': 1, 'span': 0.84, 'prompt': 'Floating alien magenta plasma wisp creature with glowing crystalline core and orbiting energy ring'},
    'hunter':       {'wave': 1, 'span': 0.90, 'prompt': 'Menacing spider-like subterranean stalker security drone with dark steel carapace and glowing crimson cyclops eye'},

    # Wave 2 — Campaign 2-7 Hazards, Enemies & Boss (15)
    'boss_mech':    {'wave': 2, 'span': 1.25, 'prompt': 'Colossal subterranean dreadnought emperor boss mech with heavy iron armor, glowing crimson reactor core, twin siege drills'},
    'cryo_orb':     {'wave': 2, 'span': 0.84, 'prompt': 'Glowing frost-blue cryo-stasis containment orb encased in silver cooling fins with icy crystals'},
    'force_gate':   {'wave': 2, 'span': 0.96, 'prompt': 'Sci-fi metallic emitter pylons projecting a glowing blue energy forcefield barrier'},
    'geyser_vent':  {'wave': 2, 'span': 0.88, 'prompt': 'Pressurized deep-sea metallic hydro-geyser floor vent nozzle glowing with cyan steam energy'},
    'laser_turret': {'wave': 2, 'span': 0.96, 'prompt': 'Heavy armored subterranean laser turret cube with glowing ruby emitter lens and heat sinks'},
    'mushroom_pad': {'wave': 2, 'span': 0.88, 'prompt': 'Giant glowing bioluminescent emerald springy cavern mushroom bounce pad'},
    'phase_block':  {'wave': 2, 'span': 0.96, 'prompt': 'Translucent violet quantum phase cube frame with glowing geometric energy core'},
    'prism_mirror': {'wave': 2, 'span': 0.92, 'prompt': 'Rotatable brass and crystal 45-degree optical prism mirror mounted on heavy industrial pedestal'},
    'spore_creeper':{'wave': 2, 'span': 0.88, 'prompt': 'Bioluminescent green fungal cavern creeper creature with glowing spotted mushroom cap and tendril legs'},
    'switch_plate': {'wave': 2, 'span': 0.88, 'prompt': 'Heavy industrial floor pressure switch plate with glowing amber chevron lights'},
    'tesla_bot':    {'wave': 2, 'span': 0.94, 'prompt': 'Armored clockwork tesla sentry robot with copper high-voltage coil tower and crackling blue orb top'},
    'void_phantom': {'wave': 2, 'span': 0.92, 'prompt': 'Spectral violet astral void wraith entity with floating crystal shards and glowing magenta eyes'},
    'warp_pad':     {'wave': 2, 'span': 0.92, 'prompt': 'Circular sci-fi quantum teleporter floor pad with glowing purple concentric energy rings'},
    'abyss_angler': {'wave': 2, 'span': 0.92, 'prompt': 'Armored deep-sea mechanical anglerfish burrower drone with glowing cyan bioluminescent lure'},
    'rock':         {'wave': 2, 'span': 1.00, 'prompt': 'Solid dark subterranean bedrock monolith block with stratified geometric stone faces'}
}


def load_api_key():
    key = os.environ.get('MESHY_API_KEY', '').strip()
    if key:
        return key
    env_path = os.path.join(ROOT, '.env')
    if os.path.exists(env_path):
        with open(env_path, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line.startswith('MESHY_API_KEY='):
                    return line.split('=', 1)[1].strip().strip('"').strip("'")
    return ''


def api_req(method, url, key, body=None, retries=4):
    data = json.dumps(body).encode('utf-8') if body is not None else None
    last_err = None
    for attempt in range(retries):
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header('Authorization', f'Bearer {key}')
        req.add_header('Content-Type', 'application/json')
        req.add_header('User-Agent', 'ArgonMiners-Meshy/2.0')
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as e:
            err_body = ''
            try:
                err_body = e.read().decode('utf-8', errors='replace')[:300]
            except Exception:
                pass
            last_err = RuntimeError(f'HTTP {e.code} {url}: {err_body}')
            if e.code in (429, 500, 502, 503, 504) and attempt + 1 < retries:
                wait = 4 * (attempt + 1)
                print(f'  [retry] HTTP {e.code} on {url}, waiting {wait}s...', flush=True)
                time.sleep(wait)
                continue
            raise last_err
        except Exception as e:
            last_err = e
            if attempt + 1 < retries:
                time.sleep(3 * (attempt + 1))
                continue
            raise
    raise last_err


def download_file(url, dst, retries=3):
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'ArgonMiners-Meshy/2.0'})
            with urllib.request.urlopen(req, timeout=120) as resp, open(dst, 'wb') as out:
                out.write(resp.read())
            return
        except Exception as e:
            if attempt + 1 < retries:
                time.sleep(3 * (attempt + 1))
                continue
            raise


def load_state():
    if os.path.exists(STATE_FILE):
        with open(STATE_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    return {}


def save_state(state):
    os.makedirs(RAW_DIR, exist_ok=True)
    with open(STATE_FILE, 'w', encoding='utf-8') as f:
        json.dump(state, f, indent=2)


def rebuild_manifest():
    os.makedirs(OUT_DIR, exist_ok=True)
    existing = {}
    prev_ver = 1
    if os.path.exists(MANIFEST_FILE):
        try:
            with open(MANIFEST_FILE, 'r', encoding='utf-8') as f:
                prev_ver = int(json.load(f).get('version', 1))
        except Exception:
            pass
    for key, cfg in MODELS.items():
        glb_path = os.path.join(OUT_DIR, f'{key}.glb')
        if os.path.exists(glb_path):
            existing[key] = {
                'file': f'{key}.glb',
                'wave': cfg['wave'],
                'span': cfg['span'],
                'bytes': os.path.getsize(glb_path)
            }
    manifest = {
        'version': prev_ver + (1 if existing else 0),
        'generator': 'meshy-6 + quant_glb.py (512px WebP + INT16/INT8/UINT16)',
        'models': existing
    }
    with open(MANIFEST_FILE, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)
    print(f'Updated {MANIFEST_FILE} with {len(existing)}/{len(MODELS)} models (v{manifest["version"]}).')


def generate_batch(keys, api_key, ai_model='meshy-6', concurrency=6, run_quant=True):
    os.makedirs(RAW_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    state = load_state()

    pending = [k for k in keys if not os.path.exists(os.path.join(RAW_DIR, f'{k}.glb'))]
    if not pending:
        print('All requested raw GLBs already exist in assets/models_raw/.', flush=True)
    else:
        print(f'Submitting/polling {len(pending)} models via {ai_model} (concurrency={concurrency})...', flush=True)
        active = {}
        failed_keys = []

        while pending or active:
            # Fill active slots
            while pending and len(active) < concurrency:
                k = pending.pop(0)
                st = state.get(k, {})
                if st.get('refine_id'):
                    active[k] = {'stage': 'refine', 'id': st['refine_id']}
                elif st.get('preview_id'):
                    active[k] = {'stage': 'preview', 'id': st['preview_id']}
                else:
                    print(f'  [preview] Submitting {k}...', flush=True)
                    try:
                        res = api_req('POST', API_BASE, api_key, {
                            'mode': 'preview',
                            'prompt': MODELS[k]['prompt'] + STYLE_SUFFIX,
                            'ai_model': ai_model,
                            'topology': 'triangle',
                            'target_polycount': 8000,
                            'should_remesh': True
                        })
                        pid = res['result']
                        state[k] = {'preview_id': pid}
                        save_state(state)
                        active[k] = {'stage': 'preview', 'id': pid}
                    except Exception as exc:
                        print(f'  [ERROR] submit {k}: {exc}', flush=True)
                        failed_keys.append(k)
                        if len(failed_keys) >= 3 and not active:
                            raise

            if not active:
                break
            time.sleep(6)
            done_keys = []
            for k, info in list(active.items()):
                try:
                    task = api_req('GET', f"{API_BASE}/{info['id']}", api_key)
                except Exception as exc:
                    print(f'  [warn] poll {k} failed: {exc}', flush=True)
                    continue
                status = task.get('status')
                prog = task.get('progress', 0)
                if status == 'SUCCEEDED':
                    if info['stage'] == 'preview':
                        print(f'  [refine]  {k} preview done -> starting PBR refine...', flush=True)
                        try:
                            res = api_req('POST', API_BASE, api_key, {
                                'mode': 'refine',
                                'preview_task_id': info['id'],
                                'enable_pbr': True
                            })
                            rid = res['result']
                            state[k]['refine_id'] = rid
                            save_state(state)
                            active[k] = {'stage': 'refine', 'id': rid}
                        except Exception as exc:
                            print(f'  [ERROR] refine {k}: {exc}', flush=True)
                            failed_keys.append(k)
                            done_keys.append(k)
                    else:
                        glb_url = (task.get('model_urls') or {}).get('glb')
                        if glb_url:
                            dst = os.path.join(RAW_DIR, f'{k}.glb')
                            print(f'  [download] {k}.glb ...', flush=True)
                            download_file(glb_url, dst)
                            print(f'  [DONE]     {k}.glb ({os.path.getsize(dst) // 1024} KB)', flush=True)
                        done_keys.append(k)
                elif status in ('FAILED', 'EXPIRED'):
                    print(f'  [FAILED]  {k}: {task.get("task_error")}', flush=True)
                    failed_keys.append(k)
                    done_keys.append(k)
                else:
                    print(f'  [{info["stage"]}] {k}: {status} {prog}%', flush=True)
            for k in done_keys:
                active.pop(k, None)

        if failed_keys:
            print(f'Finished with {len(failed_keys)} failed models: {failed_keys}', flush=True)

    # Optimize all raw GLBs with Tiberium Watch quant_glb.py (512px WebP + INT16/INT8/UINT16)
    if run_quant:
        raw_glbs = [f for f in os.listdir(RAW_DIR) if f.endswith('.glb')]
        if raw_glbs:
            print(f'Quantizing {len(raw_glbs)} raw GLBs -> assets/models/ via tools/quant_glb.py ...', flush=True)
            subprocess.check_call([sys.executable, os.path.join(ROOT, 'tools', 'quant_glb.py'), RAW_DIR, OUT_DIR])
        rebuild_manifest()


def main():
    parser = argparse.ArgumentParser(description='Generate & quantize Meshy-6 PBR GLBs for Argon Miners 2.0')
    parser.add_argument('--wave', choices=['1', '2', 'all'], default='1')
    parser.add_argument('--only', nargs='*', help='Specific model keys to generate')
    parser.add_argument('--ai-model', default='meshy-6')
    parser.add_argument('--concurrency', type=int, default=6)
    parser.add_argument('--no-quant', action='store_true')
    parser.add_argument('--manifest-only', action='store_true')
    args = parser.parse_args()

    if args.manifest_only:
        rebuild_manifest()
        return

    api_key = load_api_key()
    if not api_key:
        print('ERROR: MESHY_API_KEY not found in environment or d:/Antigravity/argon-miners/.env', file=sys.stderr)
        sys.exit(2)

    if args.only:
        keys = [k for k in args.only if k in MODELS]
    elif args.wave == 'all':
        keys = list(MODELS.keys())
    else:
        w = int(args.wave)
        keys = [k for k, v in MODELS.items() if v['wave'] == w]

    generate_batch(keys, api_key, ai_model=args.ai_model, concurrency=args.concurrency, run_quant=not args.no_quant)


if __name__ == '__main__':
    main()

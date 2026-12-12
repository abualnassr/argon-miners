// scripts/build.js — Clean production build syncing only used runtime files to dist/
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const ROOT_FILES = ['index.html', 'manifest.json', 'sw.js'];
const CSS_FILES = ['css/style.css'];
const JS_FILES = [
  'js/three-boot.js',
  'js/i18n.js',
  'js/eva.js',
  'js/tutorial.js',
  'js/assets-http.js',
  'js/audio.js',
  'js/levels.js',
  'js/engine.js',
  'js/glb-loader.js',
  'js/renderer.js',
  'js/renderer3d.js',
  'js/net.js',
  'js/editor.js',
  'js/mobile-controls.js',
  'js/main.js'
];
const VENDOR_FILES = [
  'vendor/three.module.min.js',
  'vendor/meshopt_decoder.js',
  'vendor/LICENSE-three.txt'
];
const ICON_FILES = [
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png'
];
const SPRITE_KEYS = [
  'abyss_angler',
  'boss_mech',
  'boulder',
  'cracked',
  'cryo_orb',
  'exit_sealed',
  'force_gate',
  'gem',
  'geyser_vent',
  'hunter',
  'laser_turret',
  'mushroom_pad',
  'nitro',
  'phase_block',
  'portal',
  'prism_mirror',
  'robot1',
  'robot2',
  'robot3',
  'robot4',
  'rock',
  'spore_creeper',
  'switch_plate',
  'tesla_bot',
  'tnt',
  'void_phantom',
  'warp_pad',
  'wisp'
];

const PRODUCTION_FILES = [
  ...ROOT_FILES,
  ...CSS_FILES,
  ...JS_FILES,
  ...VENDOR_FILES,
  ...ICON_FILES,
  ...SPRITE_KEYS.map(k => `assets/sprites/${k}.png`)
];

function copyDirRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return 0;
  let bytes = 0;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      bytes += copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      bytes += fs.statSync(d).size;
    }
  }
  return bytes;
}

function cleanDistPreservingNetlify() {
  fs.mkdirSync(DIST, { recursive: true });
  for (const entry of fs.readdirSync(DIST)) {
    if (entry === '.netlify') continue;
    fs.rmSync(path.join(DIST, entry), { recursive: true, force: true });
  }
}

function build() {
  cleanDistPreservingNetlify();

  let totalBytes = 0;
  for (const rel of PRODUCTION_FILES) {
    const src = path.join(ROOT, rel);
    const dst = path.join(DIST, rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required production file: ${rel}`);
    }
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
    totalBytes += fs.statSync(dst).size;
  }

  // Copy PBR GLB models + manifest and v1/ classic archive
  totalBytes += copyDirRecursive(path.join(ROOT, 'assets', 'models'), path.join(DIST, 'assets', 'models'));
  totalBytes += copyDirRecursive(path.join(ROOT, 'v1'), path.join(DIST, 'v1'));

  const mb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(`Built dist/ Argon Miners 2.0 (${mb} MB, including vendor/, assets/models/, and v1/ archive). Preserved dist/.netlify.`);
}

build();

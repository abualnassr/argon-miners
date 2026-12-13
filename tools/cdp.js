// tools/cdp.js — Self-Contained Headless Chrome CDP Visual QA & Zero-Error Harness for Argon Miners 2.0
// Adapted from Tiberium Watch tools/cdp.js for Windows/macOS/Linux
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { server } = require('../server.js');

const ROOT = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });

function findChrome() {
  if (process.env.CHROME && fs.existsSync(process.env.CHROME)) return process.env.CHROME;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function runQA() {
  const chromeBin = findChrome();
  if (!chromeBin) {
    console.error('ERROR: No Chrome/Edge binary found for CDP Visual QA.');
    process.exit(1);
  }

  // Start embedded HTTP server on ephemeral port (reachable from same process even in sandbox!)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const httpPort = server.address().port;
  const baseUrl = `http://127.0.0.1:${httpPort}`;
  console.log(`[CDP QA] Local server listening on ${baseUrl}`);

  const cdpPort = 9400 + Math.floor(Math.random() * 400);
  const prof = path.join(os.tmpdir(), 'argon-cdp-' + cdpPort);
  const chrome = spawn(chromeBin, [
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--window-size=1280,800',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${prof}`,
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    'about:blank'
  ], { stdio: 'ignore' });

  let ws = null;
  let errors = [];
  try {
    for (let i = 0; i < 60 && !ws; i++) {
      await sleep(200);
      try {
        const r = await fetch(`http://127.0.0.1:${cdpPort}/json`);
        const j = await r.json();
        const pg = j.find(t => t.type === 'page');
        if (pg && pg.webSocketDebuggerUrl) ws = new WebSocket(pg.webSocketDebuggerUrl);
      } catch (e) {}
    }
    if (!ws) throw new Error('Failed to connect to Chrome DevTools Protocol');
    await new Promise(r => ws.addEventListener('open', r));

    let msgId = 0;
    const pend = new Map();
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) {
        pend.get(m.id)(m);
        pend.delete(m.id);
      } else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) {
        const txt = (m.params.args || []).map(a => a.value !== undefined ? a.value : a.description).join(' ');
        if (m.params.type === 'error') errors.push(`[console.error] ${txt}`);
        else console.log(`  [warn] ${txt}`);
      } else if (m.method === 'Runtime.exceptionThrown') {
        const ex = m.params.exceptionDetails;
        errors.push(`[exception] ${ex.text} ${(ex.exception && ex.exception.description) || ''}`);
      }
    });

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++msgId;
      pend.set(id, m => m.error ? reject(new Error(m.error.message)) : resolve(m.result));
      ws.send(JSON.stringify({ id, method, params }));
    });

    const evalJS = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      return r && r.result ? r.result.value : undefined;
    };

    const shot = async (name, w, h, mobile = false) => {
      await send('Emulation.setDeviceMetricsOverride', {
        width: w, height: h, deviceScaleFactor: 1, mobile
      });
      await sleep(450);
      const res = await send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(SHOTS_DIR, `${name}.png`);
      fs.writeFileSync(outPath, Buffer.from(res.data, 'base64'));
      console.log(`  [SHOT] ${name}.png (${w}x${h})`);
    };

    await send('Page.enable');
    await send('Runtime.enable');

    // 1. Desktop Ultra 2D Title Screen
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${baseUrl}/` });
    await sleep(1600);
    const info1 = await evalJS(`({ mode: window.game && window.game.renderMode, postfxReady: Boolean(window.game && window.game.postfx && window.game.postfx.ready), endlessReady: Boolean(window.ArgonEndless) })`);
    console.log('  [STATE]', JSON.stringify(info1));
    await shot('01_title_2d', 1280, 800);
    await shot('01b_title_1080p', 1920, 1080);
    await shot('01c_title_mobile', 390, 844, true);
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await sleep(300);

    // 2. Desktop Ultra 2D Gameplay (2D WebGL Post-FX Bloom + Raycast Headlamp + Danger Telegraphs!)
    await evalJS(`document.getElementById('title-play-btn').click()`);
    await sleep(600);
    await evalJS(`
      const e = window.game.engine;
      e.tryMinerAction('RIGHT', false); e.miner.moveCooldown = 0;
      e.tryMinerAction('RIGHT', false); e.miner.moveCooldown = 0;
      e.tryMinerAction('RIGHT', false); e.miner.moveCooldown = 0;
      e.tryMinerAction('DOWN', false);
    `);
    await sleep(500);
    await shot('02_gameplay_ultra2d', 1280, 800);

    // 3. Vertical Underground Descent Map (Level Select)
    await evalJS(`window.game.openLevelSelect(3)`);
    await sleep(450);
    await shot('03_descent_map', 1280, 800);

    // 4. Rig Mastery Lab (Mk.II Upgrades) & Endless Mutator Setup
    await evalJS(`window.game.openMasteryLab()`);
    await sleep(400);
    await shot('04_mastery_lab', 1280, 800);

    await evalJS(`window.game.openEndlessSetupModal()`);
    await sleep(400);
    await shot('05_endless_setup', 1280, 800);

    // 4b. Global Daily Leaderboard Modal (fetches live data/leaderboard.json + merges local runs)
    await evalJS(`
      (async () => {
        window.ArgonLeaderboard.upsertLocalEntry(window.ArgonLeaderboard.getTodayBoardKey(), {
          playerId: window.ArgonLeaderboard.playerId, callsign: 'Bandar', score: 14850, depth: 7, maxCombo: 6, robotId: 'robot4', mutators: ['volatile', 'glass'], country: 'SA'
        });
        window.ArgonLeaderboard.upsertLocalEntry(window.ArgonLeaderboard.getTodayBoardKey(), {
          playerId: 'rival_demo', callsign: 'CoreAce', score: 11200, depth: 5, maxCombo: 4, robotId: 'robot2', mutators: ['magma'], country: 'JP'
        });
        await window.game.openLeaderboardModal('daily');
      })()
    `);
    await sleep(450);
    await shot('05b_leaderboard', 1280, 800);

    // 5. Endless Descent Boss Depth 5 Arena with Magma + First-Encounter Boss Discovery Card!
    await evalJS(`
      window.game.closeAllModals();
      if (window.ArgonCodex) window.ArgonCodex.resetSeen();
      const bossLvl = window.ArgonEndless.generateDepthLevel(5, 'QA-BOSS', ['magma']);
      window.game.startLevelObject(bossLvl, false);
    `);
    await sleep(500);
    await shot('06_endless_boss_depth5', 1280, 800);

    // 5b. Live Sector Field Guide Modal ("In This Sector" + Monsters + Props)
    await evalJS(`window.game.openFieldGuide()`);
    await sleep(400);
    await shot('06b_field_guide', 1280, 800);

    // 6. Desktop Arabic RTL + P2P Multiplayer Modal
    await evalJS(`window.ArgonI18n.setLang('ar'); window.game.openModal('p2p-overlay');`);
    await sleep(450);
    await shot('07_arabic_rtl_p2p', 1280, 800);

    // 7. Mobile Portrait (390x844) with Floating Thumbstick default (?mobile=1)
    await send('Page.navigate', { url: `${baseUrl}/?mobile=1&lang=en` });
    await sleep(1200);
    await evalJS(`document.getElementById('title-play-btn').click()`);
    await sleep(600);
    await shot('08_mobile_portrait_stick', 390, 844, true);

    // 8. Mobile Portrait switched to Oversized D-Pad + Landscape (844x390)
    await evalJS(`window.game.mobileControls && window.game.mobileControls.setControlMode('pad')`);
    await sleep(450);
    await shot('09_mobile_portrait_pad', 390, 844, true);
    await shot('10_mobile_landscape_pad', 844, 390, true);

    if (errors.length > 0) {
      console.error('\n[CDP QA FAILED] Console/Runtime errors detected:');
      for (const e of errors) console.error(' ', e);
      process.exitCode = 1;
    } else {
      console.log('\n[CDP QA PASSED] 10 screenshots captured, 0 console/runtime errors!');
    }
  } finally {
    try { if (ws) ws.close(); } catch (e) {}
    try { chrome.kill(); } catch (e) {}
    try { server.close(); } catch (e) {}
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {}
  }
}

runQA().catch(err => {
  console.error('[CDP QA ERROR]', err);
  try { server.close(); } catch (e) {}
  process.exit(1);
});

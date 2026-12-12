// js/net.js — Serverless WebRTC P2P Multiplayer (2P Co-op Excavation & 1v1 Crystal Race)
// Ported from Tiberium Watch src/65-net.js (deflate-raw z1_ invite URLs, 0-backend ICE/DataChannel)
(function () {
  const STUN_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
  const ICE_TIMEOUT_MS = 2600;

  function toUrlB64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromUrlB64(str) {
    const pad = str.replace(/-/g, '+').replace(/_/g, '/');
    const b64 = pad + '==='.slice((pad.length + 3) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function encodeSignal(obj) {
    const raw = JSON.stringify(obj);
    if (typeof CompressionStream !== 'undefined' && typeof Response !== 'undefined') {
      try {
        const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        const ab = await new Response(stream).arrayBuffer();
        return 'z1_' + toUrlB64(new Uint8Array(ab));
      } catch (e) {}
    }
    return 'b1_' + toUrlB64(new TextEncoder().encode(raw));
  }

  async function decodeSignal(input) {
    if (!input || typeof input !== 'string') throw new Error('Empty invite code');
    let token = input.trim();
    const m = token.match(/#(?:p2p|p2pans)=([A-Za-z0-9_\-+=]+)/);
    if (m) token = m[1];

    if (token.startsWith('z1_') && typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined') {
      const bytes = fromUrlB64(token.slice(3));
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      const text = await new Response(stream).text();
      return JSON.parse(text);
    }
    if (token.startsWith('b1_')) {
      const bytes = fromUrlB64(token.slice(3));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    // Raw JSON fallback
    return JSON.parse(token);
  }

  function waitIce(pc) {
    return new Promise(resolve => {
      if (pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      };
      const onState = () => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      pc.addEventListener('icegatheringstatechange', onState);
      setTimeout(finish, ICE_TIMEOUT_MS);
    });
  }

  class ArgonNet {
    constructor() {
      this.pc = null;
      this.dc = null;
      this.role = null;          // 'host' | 'guest' | null
      this.mode = 'coop';        // 'coop' | 'race'
      this.connected = false;
      this.app = null;
      this._snapTimer = 0;
      this._raceTimer = 0;
      this._lastGemSabotage = 0;
      this.rivalState = null;    // { gems, req, exitOpen, time, won, alive, robotId }
      this.chatLog = [];
      this.onStatusChange = null;
      this.onChat = null;
    }

    attachApp(app) {
      this.app = app;
    }

    isActive() {
      return this.connected && this.dc && this.dc.readyState === 'open';
    }

    isCoopHost() {
      return this.isActive() && this.mode === 'coop' && this.role === 'host';
    }

    isCoopGuest() {
      return this.isActive() && this.mode === 'coop' && this.role === 'guest';
    }

    isRace() {
      return this.isActive() && this.mode === 'race';
    }

    setStatus(msg, connected = this.connected) {
      this.connected = connected;
      if (this.onStatusChange) this.onStatusChange(msg, connected);
    }

    disconnect() {
      if (this.dc) {
        try { this.dc.close(); } catch (e) {}
        this.dc = null;
      }
      if (this.pc) {
        try { this.pc.close(); } catch (e) {}
        this.pc = null;
      }
      this.role = null;
      this.connected = false;
      this.rivalState = null;
      this._lastGemSabotage = 0;
      if (this.app && this.app.engine) {
        this.app.engine.disableCoopMiner();
      }
      this.setStatus('Disconnected', false);
    }

    bindChannel(dc) {
      this.dc = dc;
      dc.onopen = () => {
        this.setStatus('Connected', true);
        if (window.ArgonEVA) window.ArgonEVA.speak('EVA_P2P_JOIN');
        if (this.role === 'host' && this.app) {
          this.startMultiplayerMatch();
        }
      };
      dc.onclose = () => {
        this.disconnect();
      };
      dc.onerror = () => {
        this.setStatus('Connection error', false);
      };
      dc.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          this.handleMessage(msg);
        } catch (e) {}
      };
    }

    send(obj) {
      if (!this.isActive()) return false;
      try {
        this.dc.send(JSON.stringify(obj));
        return true;
      } catch (e) {
        return false;
      }
    }

    async createOffer(mode = 'coop') {
      this.disconnect();
      this.role = 'host';
      this.mode = mode === 'race' ? 'race' : 'coop';
      this.pc = new RTCPeerConnection({ iceServers: STUN_SERVERS });
      const dc = this.pc.createDataChannel('argon', { ordered: true });
      this.bindChannel(dc);

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await waitIce(this.pc);

      const payload = {
        sdp: this.pc.localDescription,
        mode: this.mode,
        robot: this.app ? this.app.engine.selectedRobot : 'robot1'
      };
      const code = await encodeSignal(payload);
      const base = window.location.href.split('#')[0];
      this.setStatus('Waiting for peer...', false);
      return { code, url: `${base}#p2p=${code}` };
    }

    async acceptOffer(input) {
      this.disconnect();
      this.role = 'guest';
      const parsed = await decodeSignal(input);
      if (!parsed || !parsed.sdp) throw new Error('Invalid offer payload');
      this.mode = parsed.mode === 'race' ? 'race' : 'coop';

      this.pc = new RTCPeerConnection({ iceServers: STUN_SERVERS });
      this.pc.ondatachannel = (ev) => this.bindChannel(ev.channel);

      await this.pc.setRemoteDescription(parsed.sdp);
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await waitIce(this.pc);

      const code = await encodeSignal({
        sdp: this.pc.localDescription,
        robot: this.app ? this.app.engine.selectedRobot : 'robot2'
      });
      const base = window.location.href.split('#')[0];
      this.setStatus('Send reply code to Host...', false);
      return { code, url: `${base}#p2pans=${code}`, mode: this.mode };
    }

    async acceptAnswer(input) {
      if (!this.pc || this.role !== 'host') throw new Error('Create a room first');
      const parsed = await decodeSignal(input);
      if (!parsed || !parsed.sdp) throw new Error('Invalid answer payload');
      this.guestRobot = parsed.robot || 'robot2';
      await this.pc.setRemoteDescription(parsed.sdp);
      this.setStatus('Connecting...', false);
    }

    startMultiplayerMatch() {
      if (!this.app) return;
      const lvl = this.app.currentLevelObj || window.ArgonLevels.CAMPAIGN_LEVELS[0];
      const hostRobot = this.app.engine.selectedRobot || 'robot1';
      const guestRobot = this.guestRobot || (hostRobot === 'robot1' ? 'robot2' : 'robot1');
      this._lastGemSabotage = 0;
      this.rivalState = null;

      this.app.closeAllOverlays();
      this.app.loadLevelObject(lvl, this.app.currentLevelIndex);

      if (this.mode === 'coop') {
        this.app.engine.enableCoopMiner(guestRobot);
      }

      this.send({
        k: 'init',
        mode: this.mode,
        level: lvl,
        hostRobot,
        guestRobot
      });
    }

    sendGuestMove(dir, snap) {
      if (!this.isCoopGuest()) return false;
      return this.send({ k: 'cmd', dir, snap: Boolean(snap) });
    }

    sendPing(x, y) {
      if (!this.isActive() || !this.app) return false;
      const col = this.role === 'host' ? '#00e5ff' : '#00e676';
      this.app.engine.addNetPing(x, y, col, this.role === 'host' ? 'P1' : 'P2');
      return this.send({ k: 'ping', x, y, col });
    }

    sendChat(text) {
      const clean = String(text || '').trim().slice(0, 140);
      if (!clean) return false;
      const from = this.role === 'host' ? 'P1' : 'P2';
      this.pushChat(from, clean);
      return this.send({ k: 'chat', from, text: clean });
    }

    pushChat(from, text) {
      this.chatLog.push({ from, text, ts: Date.now() });
      if (this.chatLog.length > 20) this.chatLog.shift();
      if (this.onChat) this.onChat(from, text);
    }

    handleMessage(msg) {
      if (!msg || !msg.k || !this.app) return;

      if (msg.k === 'init') {
        this.mode = msg.mode === 'race' ? 'race' : 'coop';
        this._lastGemSabotage = 0;
        this.rivalState = null;
        this.app.closeAllOverlays();
        this.app.loadLevelObject(msg.level, -1);
        if (this.mode === 'coop') {
          this.app.engine.enableCoopMiner(msg.guestRobot || 'robot2');
        }
        this.app.showToast(
          this.mode === 'coop' ? '🤝 2P Co-op Excavation started!' : '🏁 1v1 Crystal Race started!',
          'info'
        );
      } else if (msg.k === 'cmd' && this.isCoopHost()) {
        this.app.engine.tryCoopAction(msg.dir, Boolean(msg.snap));
      } else if (msg.k === 'snap' && this.isCoopGuest()) {
        this.app.engine.applyNetSnapshot(msg.s);
      } else if (msg.k === 'race' && this.isRace()) {
        this.rivalState = msg;
        if (msg.won && !this.app.engine.miner.won) {
          this.app.showToast('🏁 Rival reached the Exit first!', 'warn');
        }
      } else if (msg.k === 'sabotage' && this.isRace()) {
        this.app.engine.triggerSabotageTremor();
      } else if (msg.k === 'ping') {
        this.app.engine.addNetPing(msg.x, msg.y, msg.col || '#00e676', 'ALLY');
      } else if (msg.k === 'chat') {
        this.pushChat(msg.from || 'PEER', msg.text || '');
      }
    }

    update(dt) {
      if (!this.isActive() || !this.app || !this.app.engine) return;
      const eng = this.app.engine;

      // Co-op Host streams compact 15 Hz snapshots to Guest
      if (this.isCoopHost()) {
        this._snapTimer += dt;
        if (this._snapTimer >= 0.066) {
          this._snapTimer = 0;
          this.send({ k: 'snap', s: eng.getNetSnapshot() });
        }
      }

      // 1v1 Crystal Race streams live telemetry + Sabotage Seismic Pulses every 3 gems
      if (this.isRace()) {
        if (eng.gemsCollected >= this._lastGemSabotage + 3) {
          this._lastGemSabotage = eng.gemsCollected - (eng.gemsCollected % 3);
          this.send({ k: 'sabotage' });
          this.app.showToast('⚡ Sent Seismic Pulse to Rival!', 'info');
        }
        this._raceTimer += dt;
        if (this._raceTimer >= 0.2) {
          this._raceTimer = 0;
          this.send({
            k: 'race',
            gems: eng.gemsCollected,
            req: eng.gemsRequired,
            exitOpen: eng.exitOpen,
            time: +eng.elapsedTime.toFixed(1),
            won: eng.miner.won,
            alive: eng.miner.alive,
            robotId: eng.miner.robotId
          });
        }
      }
    }

    checkUrlInvite() {
      if (typeof window === 'undefined' || !window.location) return null;
      const hash = window.location.hash || '';
      const m = hash.match(/#p2p=([A-Za-z0-9_\-+=]+)/);
      return m ? m[1] : null;
    }
  }

  window.ArgonNet = {
    ArgonNet,
    encodeSignal,
    decodeSignal,
    instance: new ArgonNet()
  };
})();

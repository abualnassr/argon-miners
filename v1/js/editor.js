// js/editor.js — Interactive Level Workshop & Share System
(function () {
  const PALETTE_ITEMS = [
    { ch: ':', label: 'Earth', color: '#824925' },
    { ch: '.', label: 'Tunnel', color: '#0f172a' },
    { ch: '#', label: 'Rock Wall', color: '#475569' },
    { ch: '%', label: 'Cracked Wall', color: '#ff9100' },
    { ch: 'O', label: 'Boulder', color: '#94a3b8' },
    { ch: '*', label: 'Argon Gem', color: '#00e5ff' },
    { ch: 'M', label: 'Miner Rig', color: '#ffab00' },
    { ch: 'X', label: 'Exit Door', color: '#00e676' },
    { ch: 'L', label: 'Lava', color: '#ff3d00' },
    { ch: '>', label: 'Laser →', color: '#ff1744' },
    { ch: '<', label: 'Laser ←', color: '#ff1744' },
    { ch: 'v', label: 'Laser ↓', color: '#ff1744' },
    { ch: '^', label: 'Laser ↑', color: '#ff1744' },
    { ch: 'W', label: 'Wisp', color: '#d500f9' },
    { ch: 'H', label: 'Hunter', color: '#ff5252' },
    { ch: 'B', label: 'Nitro Barrel', color: '#ffd600' },
    { ch: 'C', label: 'Charge TNT', color: '#ffab00' },
    { ch: 'S', label: 'Switch [S]', color: '#00e676' },
    { ch: 'G', label: 'Gate [G]', color: '#ffab00' },
    { ch: 'T', label: 'Warp Pad [T]', color: '#d500f9' },
    { ch: 'F', label: 'Cryo Core [F]', color: '#00e5ff' },
    { ch: 'U', label: 'Bounce Pad [U]', color: '#00e676' },
    { ch: 'P', label: 'Prism Mirror [P]', color: '#80d8ff' },
    { ch: 'V', label: 'Geyser Vent [V]', color: '#00b0ff' },
    { ch: 'Z', label: 'Phase Block [Z]', color: '#7c4dff' },
    { ch: 'E', label: 'Spore Creeper [E]', color: '#69f0ae' },
    { ch: 'A', label: 'Tesla Sentry [A]', color: '#ffea00' },
    { ch: 'J', label: 'Abyss Angler [J]', color: '#18ffff' },
    { ch: 'Q', label: 'Void Wraith [Q]', color: '#e040fb' },
    { ch: 'K', label: 'Core Boss [K]', color: '#ff1744' }
  ];

  class ArgonEditor {
    constructor(mainApp) {
      this.app = mainApp;
      this.active = false;
      this.isTesting = false;
      this.selectedChar = ':';
      this.isPainting = false;
      this._strokePushed = false;
      this._strokeWarned = false;
      this.draftLevel = this.createDefaultDraft();
      this.undoStack = [];
      this.redoStack = [];
      this.initUI();
    }

    notify(msg, color = '#00e5ff') {
      if (this.app && typeof this.app.showToast === 'function') {
        this.app.showToast(msg, color);
      }
    }

    pushHistory() {
      this.undoStack.push(JSON.stringify(this.draftLevel.grid));
      if (this.undoStack.length > 50) this.undoStack.shift();
      this.redoStack = [];
    }

    syncDimensionInputs() {
      const rowsEl = document.getElementById('ed-rows');
      const colsEl = document.getElementById('ed-cols');
      if (rowsEl && this.draftLevel.grid) rowsEl.value = this.draftLevel.grid.length;
      if (colsEl && this.draftLevel.grid && this.draftLevel.grid[0]) colsEl.value = this.draftLevel.grid[0].length;
    }

    undo() {
      if (this.undoStack.length === 0) return;
      this.redoStack.push(JSON.stringify(this.draftLevel.grid));
      const prev = JSON.parse(this.undoStack.pop());
      this.draftLevel.grid = prev;
      this.syncDimensionInputs();
      this.syncToEngine();
      this.app.handleResize();
      this.notify('↶ Undid last change', '#ffab00');
    }

    redo() {
      if (this.redoStack.length === 0) return;
      this.undoStack.push(JSON.stringify(this.draftLevel.grid));
      const next = JSON.parse(this.redoStack.pop());
      this.draftLevel.grid = next;
      this.syncDimensionInputs();
      this.syncToEngine();
      this.app.handleResize();
      this.notify('↷ Redid change', '#00e5ff');
    }

    validateDraft() {
      let minerCount = 0;
      let exitCount = 0;
      let warpCount = 0;
      const grid = this.draftLevel.grid || [];
      for (let y = 0; y < grid.length; y++) {
        const r = grid[y];
        for (let x = 0; x < r.length; x++) {
          const ch = r[x];
          if (ch === 'M') minerCount++;
          else if (ch === 'X') exitCount++;
          else if (ch === 'T') warpCount++;
        }
      }
      if (minerCount !== 1) {
        return { ok: false, error: 'Place exactly 1 Miner Rig (M) before playing or saving.' };
      }
      if (exitCount < 1) {
        return { ok: false, error: 'Place at least 1 Exit Door (X) before playing or saving.' };
      }
      const warning = warpCount % 2 === 1 ? 'Note: Odd number of Warp Pads (T) — pair them for two-way warps.' : null;
      return { ok: true, warning };
    }

    exportLevelFile() {
      const jsonStr = JSON.stringify(this.draftLevel, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanName = (this.draftLevel.name || 'custom_level').toLowerCase().replace(/[^a-z0-9]/g, '_') || 'custom_level';
      a.download = `${cleanName}.argon`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      this.notify(`📥 Exported ${cleanName}.argon`, '#00e676');
    }

    importLevelFile(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const rawText = String(e.target.result || '');
          let normalized = null;
          if (window.ArgonLevels && typeof window.ArgonLevels.normalizeImportedLevel === 'function') {
            const parsed = JSON.parse(rawText);
            normalized = window.ArgonLevels.normalizeImportedLevel(parsed);
          } else {
            const parsed = JSON.parse(rawText);
            if (parsed && Array.isArray(parsed.grid)) normalized = parsed;
          }
          if (normalized) {
            this.pushHistory();
            this.openEditor(normalized, true);
            this.notify(`📤 Loaded "${normalized.name}"`, '#00e676');
          } else {
            this.notify('Invalid .argon file: grid must be rectangular (3×3 to 32×32).', '#ff2a54');
          }
        } catch (err) {
          this.notify('Could not parse .argon file: ' + err.message, '#ff2a54');
        }
      };
      reader.readAsText(file);
    }

    createDefaultDraft() {
      return {
        id: 901,
        code: 'WORKSHOP',
        name: 'Custom Cavern',
        subtitle: 'Player-created subterranean sector',
        tip: 'WORKSHOP MODE: Click & drag to paint tiles. Click [▶ Test Play] to test your creation!',
        gemsRequired: 5,
        lavaSpeed: 2.0,
        tags: ['Custom'],
        isCustom: true,
        grid: [
          '##################',
          '#M::*::::O::::::*#',
          '#::###:::::::###:#',
          '#:::::O::::*:::::#',
          '#::*:::::O:::::::#',
          '#####:#######:####',
          '#*:::::::*:::::::#',
          '#:::O::::::::O:::#',
          '#:::::*::::*:::::#',
          '#:::::######::::X#',
          '##################'
        ]
      };
    }

    initUI() {
      const palContainer = document.getElementById('editor-palette');
      if (!palContainer) return;
      palContainer.innerHTML = '';

      PALETTE_ITEMS.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'palette-item' + (item.ch === this.selectedChar ? ' selected' : '');
        const swatch = document.createElement('span');
        swatch.className = 'palette-swatch';
        swatch.style.background = item.color;
        const lbl = document.createElement('span');
        lbl.textContent = item.label;
        btn.appendChild(swatch);
        btn.appendChild(lbl);
        btn.addEventListener('click', () => {
          this.selectedChar = item.ch;
          palContainer.querySelectorAll('.palette-item').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
        palContainer.appendChild(btn);
      });

      const titleIn = document.getElementById('ed-title');
      const colsIn = document.getElementById('ed-cols');
      const rowsIn = document.getElementById('ed-rows');
      const gemsIn = document.getElementById('ed-gems');

      titleIn.addEventListener('input', () => {
        this.draftLevel.name = titleIn.value.trim() || 'Custom Cavern';
        document.getElementById('hud-level-name').textContent = this.draftLevel.name;
      });

      const handleResize = () => {
        const newCols = Math.max(12, Math.min(24, Number(colsIn.value) || 18));
        const newRows = Math.max(9, Math.min(15, Number(rowsIn.value) || 11));
        colsIn.value = newCols;
        rowsIn.value = newRows;
        this.resizeDraftGrid(newCols, newRows);
      };

      colsIn.addEventListener('change', handleResize);
      rowsIn.addEventListener('change', handleResize);

      gemsIn.addEventListener('change', () => {
        const clamped = Math.max(1, Math.min(99, Math.floor(Number(gemsIn.value) || 1)));
        gemsIn.value = clamped;
        this.draftLevel.gemsRequired = clamped;
        this.syncToEngine();
      });

      document.getElementById('ed-auto-gems').addEventListener('click', () => {
        const total = this.countPotentialGems();
        this.draftLevel.gemsRequired = Math.max(1, Math.min(99, total));
        gemsIn.value = this.draftLevel.gemsRequired;
        this.syncToEngine();
        this.notify(`💎 Gems Required set to ${this.draftLevel.gemsRequired}`, '#00e5ff');
      });

      document.getElementById('ed-test-btn').addEventListener('click', () => {
        this.startTestPlay();
      });

      document.getElementById('ed-save-btn').addEventListener('click', () => {
        const check = this.validateDraft();
        if (!check.ok) {
          this.notify(check.error, '#ff2a54');
          return;
        }
        const saved = window.ArgonLevels.saveCustomLevel(this.draftLevel);
        this.draftLevel = saved;
        this.notify(`💾 Saved "${saved.name}" to Workshop!`, '#00e676');
      });

      document.getElementById('ed-share-btn').addEventListener('click', () => {
        this.openShareModal();
      });

      document.getElementById('ed-clear-btn').addEventListener('click', () => {
        this.pushHistory();
        this.clearGridToEarth();
        this.notify('Cleared map to Earth (Ctrl+Z to undo)', '#ffab00');
      });

      const undoBtn = document.getElementById('ed-undo-btn');
      if (undoBtn) undoBtn.addEventListener('click', () => this.undo());

      const redoBtn = document.getElementById('ed-redo-btn');
      if (redoBtn) redoBtn.addEventListener('click', () => this.redo());

      const exportBtn = document.getElementById('ed-export-btn');
      if (exportBtn) exportBtn.addEventListener('click', () => this.exportLevelFile());

      const importBtn = document.getElementById('ed-import-btn');
      const importInput = document.getElementById('ed-import-file');
      if (importBtn && importInput) {
        importBtn.addEventListener('click', () => importInput.click());
        importInput.addEventListener('change', e => {
          if (e.target.files && e.target.files[0]) {
            this.importLevelFile(e.target.files[0]);
            e.target.value = '';
          }
        });
      }

      window.addEventListener('keydown', e => {
        if (!this.active || this.isTesting) return;
        if (this.app && typeof this.app.hasOpenModal === 'function' && this.app.hasOpenModal()) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
        } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
          e.preventDefault();
          this.redo();
        }
      });

      // Canvas pointer painting in Editor Mode
      const canvas = document.getElementById('game-canvas');
      canvas.addEventListener('pointerdown', e => {
        if (!this.active || this.isTesting) return;
        if (this.app && typeof this.app.hasOpenModal === 'function' && this.app.hasOpenModal()) return;
        e.preventDefault();
        this.isPainting = true;
        this._strokePushed = false;
        this._strokeWarned = false;
        this.paintAtEvent(e);
      });
      window.addEventListener('pointermove', e => {
        if (!this.active || this.isTesting || !this.isPainting) return;
        this.paintAtEvent(e);
      });
      const endPaint = () => {
        this.isPainting = false;
        this._strokePushed = false;
        this._strokeWarned = false;
      };
      window.addEventListener('pointerup', endPaint);
      window.addEventListener('pointercancel', endPaint);
      window.addEventListener('blur', endPaint);
      canvas.addEventListener('contextmenu', e => {
        if (this.active) e.preventDefault();
      });
    }

    openEditor(levelToEdit = null, preserveHistory = false) {
      this.active = true;
      this.isTesting = false;
      this.isPainting = false;
      this._strokePushed = false;
      if (!preserveHistory) {
        this.undoStack = [];
        this.redoStack = [];
      }
      if (levelToEdit) {
        this.draftLevel = window.ArgonLevels.cloneLevel(levelToEdit);
        this.draftLevel.isCustom = true;
      }

      document.body.classList.add('editor-mode');
      document.body.classList.remove('editor-testing');
      document.getElementById('instant-banner').classList.add('hidden');

      document.getElementById('ed-title').value = this.draftLevel.name || 'Custom Cavern';
      this.syncDimensionInputs();
      document.getElementById('ed-gems').value = this.draftLevel.gemsRequired || 5;

      document.getElementById('editor-bar').classList.remove('hidden');
      document.getElementById('btn-editor').innerHTML = '<span>✕</span><span class="btn-label"> Exit Workshop</span>';
      this.syncToEngine();
      this.app.handleResize();
    }

    closeEditor() {
      this.active = false;
      this.isTesting = false;
      this.isPainting = false;
      this._strokePushed = false;
      document.body.classList.remove('editor-mode', 'editor-testing');
      document.getElementById('editor-bar').classList.add('hidden');
      document.getElementById('btn-editor').innerHTML = '<span>🛠</span><span class="btn-label"> Workshop</span>';
      this.app.handleResize();
    }

    startTestPlay() {
      const check = this.validateDraft();
      if (!check.ok) {
        this.notify(check.error, '#ff2a54');
        return;
      }
      if (check.warning) {
        this.notify(check.warning, '#ffab00');
      }
      this.isTesting = true;
      this.isPainting = false;
      document.body.classList.remove('editor-mode');
      document.body.classList.add('editor-testing');
      document.getElementById('editor-bar').classList.add('hidden');
      document.getElementById('btn-editor').innerHTML = '<span>🛠</span><span class="btn-label"> Back to Editor</span>';
      this.app.startLevelObject(window.ArgonLevels.cloneLevel(this.draftLevel), true);
      this.app.handleResize();
    }

    returnFromTestPlay() {
      this.isTesting = false;
      this.active = true;
      this.isPainting = false;
      document.body.classList.add('editor-mode');
      document.body.classList.remove('editor-testing');
      document.getElementById('editor-bar').classList.remove('hidden');
      document.getElementById('btn-editor').innerHTML = '<span>✕</span><span class="btn-label"> Exit Workshop</span>';
      document.getElementById('instant-banner').classList.add('hidden');
      this.syncToEngine();
      this.app.handleResize();
    }

    syncToEngine() {
      this.app.engine.loadLevel(this.draftLevel);
      this.app.updateHUD(true);
      document.getElementById('hud-level-num').textContent = 'WORKSHOP EDITOR';
      document.getElementById('hud-level-name').textContent = this.draftLevel.name;
      const banner = document.getElementById('tactical-banner');
      if (banner) {
        banner.innerHTML =
          '<strong>WORKSHOP:</strong> Select a tile below and drag on the grid (Right-click erases to tunnel). Click <strong>▶ Test Play</strong> to try your level!';
      }
    }

    paintAtEvent(e) {
      const canvas = document.getElementById('game-canvas');
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const rows = this.draftLevel.grid.length;
      const cols = this.draftLevel.grid[0].length;
      const cellW = rect.width / cols;
      const cellH = rect.height / rows;
      const gx = Math.floor((e.clientX - rect.left) / cellW);
      const gy = Math.floor((e.clientY - rect.top) / cellH);

      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return;

      // Keep outer rock perimeter sealed
      if (gx === 0 || gy === 0 || gx === cols - 1 || gy === rows - 1) {
        if (!this._strokeWarned) {
          this._strokeWarned = true;
          this.notify('Outer rock border (#) stays sealed.', '#94a3b8');
        }
        return;
      }

      const isRightClick = (e.buttons & 2) !== 0 || e.button === 2;
      const ch = isRightClick ? '.' : this.selectedChar;
      const currentCell = this.draftLevel.grid[gy][gx];

      // Early exit if cell already has this tile (avoids erasing unique M/X or pushing no-op history)
      if (currentCell === ch) return;

      // Protect the unique Miner Rig and Exit Door from accidental overwrites
      if ((currentCell === 'M' && ch !== 'M') || (currentCell === 'X' && ch !== 'X')) {
        if (!this._strokeWarned) {
          this._strokeWarned = true;
          this.notify(
            currentCell === 'M'
              ? 'Select Miner Rig to move M to a new tile.'
              : 'Select Exit Door to move X to a new tile.',
            '#ffab00'
          );
        }
        return;
      }

      if (!this._strokePushed) {
        this.pushHistory();
        this._strokePushed = true;
      }

      // Ensure unique Miner ('M') and unique Exit ('X')
      if (ch === 'M' || ch === 'X') {
        for (let y = 0; y < rows; y++) {
          const rowArr = this.draftLevel.grid[y].split('');
          let changed = false;
          for (let x = 0; x < cols; x++) {
            if (rowArr[x] === ch) {
              rowArr[x] = ':';
              changed = true;
            }
          }
          if (changed) this.draftLevel.grid[y] = rowArr.join('');
        }
      }

      const targetRow = this.draftLevel.grid[gy].split('');
      targetRow[gx] = ch;
      this.draftLevel.grid[gy] = targetRow.join('');
      this.syncToEngine();
    }

    resizeDraftGrid(newCols, newRows) {
      const oldGrid = this.draftLevel.grid;
      if (oldGrid.length === newRows && oldGrid[0].length === newCols) return;

      this.pushHistory();
      const newGrid = [];
      let hasMiner = false;
      let hasExit = false;

      for (let y = 0; y < newRows; y++) {
        let row = '';
        for (let x = 0; x < newCols; x++) {
          let cell;
          if (y === 0 || y === newRows - 1 || x === 0 || x === newCols - 1) {
            cell = '#';
          } else if (y < oldGrid.length - 1 && x < oldGrid[0].length - 1) {
            cell = oldGrid[y][x];
          } else {
            cell = ':';
          }
          if (cell === 'M') hasMiner = true;
          if (cell === 'X') hasExit = true;
          row += cell;
        }
        newGrid.push(row);
      }

      // Preserve Miner and Exit inside resized bounds if cropped
      if (!hasMiner) {
        const r = newGrid[1].split('');
        r[1] = 'M';
        newGrid[1] = r.join('');
      }
      if (!hasExit) {
        const ey = newRows - 2;
        const ex = newCols - 2;
        const r = newGrid[ey].split('');
        r[ex] = r[ex] === 'M' ? r[ex] : 'X';
        if (r[ex] === 'M' && ex > 1) r[ex - 1] = 'X';
        newGrid[ey] = r.join('');
      }

      this.draftLevel.grid = newGrid;
      this.syncToEngine();
      this.app.handleResize();
    }

    clearGridToEarth() {
      const rows = this.draftLevel.grid.length;
      const cols = this.draftLevel.grid[0].length;
      const newGrid = [];
      for (let y = 0; y < rows; y++) {
        let row = '';
        for (let x = 0; x < cols; x++) {
          if (y === 0 || y === rows - 1 || x === 0 || x === cols - 1) row += '#';
          else if (x === 1 && y === 1) row += 'M';
          else if (x === cols - 2 && y === rows - 2) row += 'X';
          else row += ':';
        }
        newGrid.push(row);
      }
      this.draftLevel.grid = newGrid;
      this.syncToEngine();
    }

    countPotentialGems() {
      let count = 0;
      for (let y = 0; y < this.draftLevel.grid.length; y++) {
        const r = this.draftLevel.grid[y];
        for (let x = 0; x < r.length; x++) {
          const ch = r[x];
          if (ch === '*') count += 1;
          else if (ch === 'W') count += 6;
          else if (ch === 'H') count += 1;
          else if (ch === 'E') count += 3;
          else if (ch === 'A') count += 4;
          else if (ch === 'J') count += 5;
          else if (ch === 'Q') count += 6;
          else if (ch === 'K') count += 9;
        }
      }
      return Math.max(1, count);
    }

    openShareModal() {
      const textarea = document.getElementById('share-textarea');
      if (this.app && typeof this.app.openModal === 'function') {
        this.app.openModal('share-overlay');
      } else {
        document.getElementById('share-overlay').classList.remove('hidden');
      }
      if (textarea) {
        textarea.value = JSON.stringify(this.draftLevel, null, 2);
      }
    }
  }

  window.ArgonEditor = ArgonEditor;
})();

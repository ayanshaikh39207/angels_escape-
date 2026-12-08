(function (global) {
  'use strict';

  const DEATH_TAUNTS = [
    'Mwahaha! Watch your step, little angel!',
    'Hehehe! Didn’t see that trap coming, did ya?',
    'Bwahaha! Gravity says hello from Hell!',
    'Tch! Too slow! Try harder, halo-head!'
  ];

  const VICTORY_DEVIL_CAPTIONS = [
    'Tch! Pure beginner’s luck!',
    'Wait till the next trap, angel!',
    'Hmph! Next level will roast ya!',
    'Oh please, that was an easy warm-up!'
  ];

  class UIController {
    constructor() {
      this.currentScreen = 'menu';
      this.activeStage = 1;
      this.activeLevel = 1;
      this.deathVariation = 0;
      this.modalRaf = null;
      this.menuRaf = null;
      this.menuBgRenderer = new global.BackgroundRenderer();
      this.tauntTimeout = null;

      this.cacheElements();
      this.engine = new global.GameEngine(
        this.els.gameCanvas,
        this.els.devilCornerCanvas,
        {
          onPlayerDied: () => this.handlePlayerDied(),
          onLevelCompleted: () => this.handleLevelCompleted(),
          onDevilTaunt: (txt) => this.showDevilBubble(txt)
        }
      );

      this.bindEvents();
      this.syncSettingsUI();
      this.updateMenuUI();
      this.checkOrientation();
      this.startMenuLoop();
    }

    cacheElements() {
      const $ = (id) => document.getElementById(id);
      this.els = {
        rotateOverlay: $('rotate-overlay'),
        btnForceLandscape: $('btn-force-landscape'),

        screenMenu: $('screen-menu'),
        screenMap: $('screen-map'),
        screenGame: $('screen-game'),

        menuBgCanvas: $('menu-bg-canvas'),
        menuCharsCanvas: $('menu-characters-canvas'),
        menuProgressPill: $('menu-progress-pill'),
        btnMenuPlay: $('btn-menu-play'),
        btnMenuContinue: $('btn-menu-continue'),
        continueLabel: $('continue-label'),
        btnMenuStages: $('btn-menu-stages'),
        btnMenuSettings: $('btn-menu-settings'),

        btnMapBack: $('btn-map-back'),
        btnMapSettings: $('btn-map-settings'),
        mapProgressText: $('map-progress-text'),
        mapViewport: $('map-viewport'),
        mapTrack: $('map-track'),
        mapPathsSvg: $('map-paths-svg'),
        mapNodes: $('map-nodes'),

        stageDrawer: $('stage-drawer'),
        drawerStageNum: $('drawer-stage-num'),
        drawerStageName: $('drawer-stage-name'),
        drawerLevelsGrid: $('drawer-levels-grid'),
        btnDrawerClose: $('btn-drawer-close'),

        gameCanvas: $('game-canvas'),
        devilCornerCanvas: $('devil-corner-canvas'),
        devilTauntBubble: $('devil-taunt-bubble'),
        hudStageLabel: $('hud-stage-label'),
        hudLevelLabel: $('hud-level-label'),
        btnHudPause: $('btn-hud-pause'),
        btnHudRestart: $('btn-hud-restart'),

        btnLeft: $('btn-ctrl-left'),
        btnRight: $('btn-ctrl-right'),
        btnJump: $('btn-ctrl-jump'),

        modalDeath: $('modal-death'),
        devilDeathCanvas: $('devil-death-canvas'),
        deathTauntText: $('death-taunt-text'),
        btnDeathRetry: $('btn-death-retry'),
        btnDeathMap: $('btn-death-map'),

        modalVictory: $('modal-victory'),
        angelVictoryCanvas: $('angel-victory-canvas'),
        devilVictoryCanvas: $('devil-victory-canvas'),
        victoryDevilCaption: $('victory-devil-caption'),
        victorySubtext: $('victory-subtext'),
        btnVictoryNext: $('btn-victory-next'),
        btnVictoryMap: $('btn-victory-map'),

        modalPause: $('modal-pause'),
        btnPauseResume: $('btn-pause-resume'),
        btnPauseRestart: $('btn-pause-restart'),
        btnPauseSettings: $('btn-pause-settings'),
        btnPauseMap: $('btn-pause-map'),
        btnPauseMenu: $('btn-pause-menu'),

        modalSettings: $('modal-settings'),
        btnSettingsClose: $('btn-settings-close'),
        toggleSound: $('toggle-sound'),
        toggleMusic: $('toggle-music'),
        btnResetSave: $('btn-reset-save')
      };
    }

    bindEvents() {
      // Orientation & Resize
      window.addEventListener('resize', () => {
        this.checkOrientation();
        if (this.currentScreen === 'game') this.engine.resize();
        if (this.currentScreen === 'map') this.renderStageMap();
      });
      window.addEventListener('orientationchange', () => {
        setTimeout(() => {
          this.checkOrientation();
          if (this.currentScreen === 'game') this.engine.resize();
        }, 180);
      });

      this.els.btnForceLandscape.addEventListener('click', () => this.tryEnterLandscapeFullscreen());

      // Main Menu Buttons
      this.els.btnMenuPlay.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.tryEnterLandscapeFullscreen();
        const save = global.SaveManager.data;
        const target = save.hasStartedOnce
          ? global.SaveManager.fromGlobalIndex(save.unlockedLevelIndex)
          : { stage: 1, level: 1 };
        this.startLevel(target.stage, target.level);
      });

      this.els.btnMenuContinue.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.tryEnterLandscapeFullscreen();
        const save = global.SaveManager.data;
        if (save.lastSessionState === 'completed') {
          // Rule: If player closed after completing a level, return to Stage Map
          this.showScreen('map');
        } else if (save.lastSessionState === 'playing') {
          // Rule: If player exited during an unfinished level, resume from its beginning
          this.startLevel(save.currentStage, save.currentLevel);
        } else {
          const target = global.SaveManager.fromGlobalIndex(save.unlockedLevelIndex);
          this.startLevel(target.stage, target.level);
        }
      });

      this.els.btnMenuStages.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.tryEnterLandscapeFullscreen();
        this.showScreen('map');
      });

      this.els.btnMenuSettings.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.els.modalSettings.classList.remove('hidden');
      });

      // Map Screen
      this.els.btnMapBack.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.showScreen('menu');
      });
      this.els.btnMapSettings.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.els.modalSettings.classList.remove('hidden');
      });
      this.els.btnDrawerClose.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.els.stageDrawer.classList.add('hidden');
      });
      this.els.stageDrawer.addEventListener('click', (e) => {
        if (e.target === this.els.stageDrawer) {
          this.els.stageDrawer.classList.add('hidden');
        }
      });

      // Gameplay HUD
      this.els.btnHudPause.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.pauseGame();
      });
      this.els.btnHudRestart.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.restartCurrentLevel();
      });

      // Multi-touch Controls
      this.bindTouchHold(this.els.btnLeft, (down) => {
        this.engine.input.left = down;
      });
      this.bindTouchHold(this.els.btnRight, (down) => {
        this.engine.input.right = down;
      });
      this.bindTouchHold(this.els.btnJump, (down) => {
        if (down) this.engine.triggerJump();
        else this.engine.releaseJump();
      });

      // Keyboard Controls
      window.addEventListener('keydown', (e) => {
        if (this.currentScreen !== 'game') return;
        if (e.repeat) return;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.engine.input.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.engine.input.right = true;
        if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          e.preventDefault();
          this.engine.triggerJump();
        }
        if (e.code === 'KeyR') this.restartCurrentLevel();
        if (e.code === 'Escape') this.togglePause();
      });

      window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.engine.input.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.engine.input.right = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          this.engine.releaseJump();
        }
      });

      // Death Modal
      this.els.btnDeathRetry.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.restartCurrentLevel();
      });
      this.els.btnDeathMap.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.engine.stop();
        global.AudioEngine.stopMusic();
        this.showScreen('map');
      });

      // Victory Modal
      this.els.btnVictoryNext.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        const curIdx = global.SaveManager.toGlobalIndex(this.activeStage, this.activeLevel);
        if (curIdx + 1 < global.SaveManager.TOTAL_LEVELS) {
          const next = global.SaveManager.fromGlobalIndex(curIdx + 1);
          this.startLevel(next.stage, next.level);
        } else {
          this.engine.stop();
          global.AudioEngine.stopMusic();
          this.showScreen('map');
        }
      });
      this.els.btnVictoryMap.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.engine.stop();
        global.AudioEngine.stopMusic();
        this.showScreen('map');
      });

      // Pause Modal
      this.els.btnPauseResume.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.resumeGame();
      });
      this.els.btnPauseRestart.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.restartCurrentLevel();
      });
      this.els.btnPauseSettings.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.els.modalSettings.classList.remove('hidden');
      });
      this.els.btnPauseMap.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.engine.stop();
        global.AudioEngine.stopMusic();
        this.showScreen('map');
      });
      this.els.btnPauseMenu.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.hideAllModals();
        this.engine.stop();
        global.AudioEngine.stopMusic();
        this.showScreen('menu');
      });

      // Settings Modal
      this.els.btnSettingsClose.addEventListener('click', () => {
        global.AudioEngine.playClick();
        this.els.modalSettings.classList.add('hidden');
      });
      this.els.toggleSound.addEventListener('click', () => {
        const next = !global.SaveManager.data.settings.sound;
        global.SaveManager.setSound(next);
        this.syncSettingsUI();
        if (next) global.AudioEngine.playClick();
      });
      this.els.toggleMusic.addEventListener('click', () => {
        const next = !global.SaveManager.data.settings.music;
        global.SaveManager.setMusic(next);
        this.syncSettingsUI();
        global.AudioEngine.playClick();
      });
      this.els.btnResetSave.addEventListener('click', () => {
        global.AudioEngine.playClick();
        if (window.confirm('Reset all 100 levels of progress?')) {
          global.SaveManager.resetAll();
          this.updateMenuUI();
          if (this.currentScreen === 'map') this.renderStageMap();
          this.els.modalSettings.classList.add('hidden');
        }
      });
    }

    bindTouchHold(btn, callback) {
      const activePointers = new Set();

      const updatePressed = (down) => {
        if (down) btn.classList.add('pressed');
        else btn.classList.remove('pressed');
        callback(down);
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        global.AudioEngine.unlock();
        activePointers.add(e.pointerId);
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        if (activePointers.size === 1) updatePressed(true);
      });

      const endPointer = (e) => {
        if (!activePointers.has(e.pointerId)) return;
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) updatePressed(false);
      };

      btn.addEventListener('pointerup', endPointer);
      btn.addEventListener('pointercancel', endPointer);
      btn.addEventListener('lostpointercapture', endPointer);
    }

    checkOrientation() {
      const isPortrait = window.innerHeight > window.innerWidth;
      if (isPortrait) {
        this.els.rotateOverlay.classList.remove('hidden');
        if (this.currentScreen === 'game' && this.engine.state === 'playing') {
          this.engine.setPaused(true);
        }
      } else {
        this.els.rotateOverlay.classList.add('hidden');
        if (this.currentScreen === 'game' && this.els.modalPause.classList.contains('hidden')) {
          this.engine.setPaused(false);
        }
      }
    }

    tryEnterLandscapeFullscreen() {
      const docEl = document.documentElement;
      if (!document.fullscreenElement && docEl.requestFullscreen) {
        docEl.requestFullscreen().catch(() => {});
      }
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    }

    syncSettingsUI() {
      const s = global.SaveManager.data.settings;
      global.AudioEngine.setSoundEnabled(s.sound);
      global.AudioEngine.setMusicEnabled(s.music);

      this.els.toggleSound.textContent = s.sound ? 'ON' : 'OFF';
      this.els.toggleSound.classList.toggle('active', s.sound);
      this.els.toggleSound.setAttribute('aria-pressed', String(s.sound));

      this.els.toggleMusic.textContent = s.music ? 'ON' : 'OFF';
      this.els.toggleMusic.classList.toggle('active', s.music);
      this.els.toggleMusic.setAttribute('aria-pressed', String(s.music));
    }

    updateMenuUI() {
      const save = global.SaveManager.data;
      const done = save.totalProgress.completedCount;
      this.els.menuProgressPill.textContent = `Progress: ${done} / 100 Levels (${save.totalProgress.percent}%)`;

      if (save.lastSessionState === 'completed') {
        this.els.continueLabel.textContent = 'CONTINUE (STAGE MAP)';
      } else if (save.lastSessionState === 'playing' && save.hasStartedOnce) {
        this.els.continueLabel.textContent = `CONTINUE (S${save.currentStage} · L${save.currentLevel})`;
      } else {
        this.els.continueLabel.textContent = 'CONTINUE';
      }
    }

    showScreen(name) {
      this.currentScreen = name;
      this.els.screenMenu.classList.toggle('active', name === 'menu');
      this.els.screenMap.classList.toggle('active', name === 'map');
      this.els.screenGame.classList.toggle('active', name === 'game');

      if (name === 'menu') {
        this.updateMenuUI();
        this.startMenuLoop();
      } else {
        this.stopMenuLoop();
      }

      if (name === 'map') {
        this.renderStageMap();
      }
    }

    startLevel(stageNum, levelNum) {
      this.activeStage = stageNum;
      this.activeLevel = levelNum;
      this.hideAllModals();
      this.els.stageDrawer.classList.add('hidden');
      this.showScreen('game');

      const stage = global.STAGES[stageNum - 1];
      this.els.hudStageLabel.textContent = `STAGE ${stageNum} · ${stage.name}`;
      this.els.hudLevelLabel.textContent = `LEVEL ${levelNum} / 5`;

      global.SaveManager.markLevelStarted(stageNum, levelNum);
      this.engine.loadLevel(stageNum, levelNum);
      global.AudioEngine.startMusic(stageNum);
    }

    restartCurrentLevel() {
      this.engine.input.left = false;
      this.engine.input.right = false;
      this.engine.input.jumpHeld = false;
      global.SaveManager.markLevelStarted(this.activeStage, this.activeLevel);
      this.engine.restartLevel();
    }

    pauseGame() {
      if (this.engine.state !== 'playing') return;
      this.engine.setPaused(true);
      this.els.modalPause.classList.remove('hidden');
    }

    resumeGame() {
      this.els.modalPause.classList.add('hidden');
      this.engine.setPaused(false);
    }

    togglePause() {
      if (!this.els.modalPause.classList.contains('hidden')) {
        this.resumeGame();
      } else {
        this.pauseGame();
      }
    }

    hideAllModals() {
      this.els.modalDeath.classList.add('hidden');
      this.els.modalVictory.classList.add('hidden');
      this.els.modalPause.classList.add('hidden');
      this.els.modalSettings.classList.add('hidden');
      if (this.modalRaf) {
        cancelAnimationFrame(this.modalRaf);
        this.modalRaf = null;
      }
    }

    showDevilBubble(text) {
      const b = this.els.devilTauntBubble;
      b.textContent = text;
      b.classList.remove('hidden');
      if (this.tauntTimeout) clearTimeout(this.tauntTimeout);
      this.tauntTimeout = setTimeout(() => {
        b.classList.add('hidden');
      }, 2200);
    }

    handlePlayerDied() {
      global.SaveManager.incrementDeaths();
      this.engine.input.left = false;
      this.engine.input.right = false;
      this.engine.input.jumpHeld = false;

      // Pick 1 of 4 Devil laughing animations randomly
      this.deathVariation = Math.floor(Math.random() * 4);
      this.els.deathTauntText.textContent = DEATH_TAUNTS[this.deathVariation];
      this.els.modalDeath.classList.remove('hidden');

      global.AudioEngine.playDevilLaugh(this.deathVariation);

      const canvas = this.els.devilDeathCanvas;
      const ctx = canvas.getContext('2d');
      const start = performance.now();

      const anim = (ts) => {
        if (this.els.modalDeath.classList.contains('hidden')) return;
        const t = (ts - start) / 1000;
        global.CharacterRenderer.drawDevilLaugh(ctx, canvas.width, canvas.height, t, this.deathVariation);
        this.modalRaf = requestAnimationFrame(anim);
      };
      this.modalRaf = requestAnimationFrame(anim);
    }

    handleLevelCompleted() {
      this.engine.input.left = false;
      this.engine.input.right = false;
      this.engine.input.jumpHeld = false;

      global.SaveManager.markLevelCompleted(this.activeStage, this.activeLevel);
      global.AudioEngine.playVictory();

      const stage = global.STAGES[this.activeStage - 1];
      const isFinal100 = this.activeStage === 20 && this.activeLevel === 5;
      this.els.victorySubtext.textContent = isFinal100
        ? 'CONGRATULATIONS! YOU ESCAPED ALL 100 LEVELS OF HELL!'
        : `Stage ${this.activeStage} (${stage.name}) · Level ${this.activeLevel} Cleared`;

      this.els.btnVictoryNext.textContent = isFinal100 ? 'VICTORY MAP ▶' : 'NEXT LEVEL ▶';
      this.els.victoryDevilCaption.textContent =
        VICTORY_DEVIL_CAPTIONS[(this.activeStage + this.activeLevel) % VICTORY_DEVIL_CAPTIONS.length];

      this.els.modalVictory.classList.remove('hidden');

      const angelCanvas = this.els.angelVictoryCanvas;
      const angelCtx = angelCanvas.getContext('2d');
      const devilCanvas = this.els.devilVictoryCanvas;
      const devilCtx = devilCanvas.getContext('2d');
      const start = performance.now();

      const anim = (ts) => {
        if (this.els.modalVictory.classList.contains('hidden')) return;
        const t = (ts - start) / 1000;

        angelCtx.clearRect(0, 0, angelCanvas.width, angelCanvas.height);
        global.CharacterRenderer.drawAngel(
          angelCtx,
          angelCanvas.width * 0.5,
          angelCanvas.height * 0.84,
          { state: 'victory', facing: 1, time: t, scale: 1.85 }
        );

        // Devil tapping hip & making funny bullying expressions on victory!
        const devilMood = Math.floor(t / 1.4) % 2 === 0 ? 'hipTap' : 'bully';
        global.CharacterRenderer.drawDevilCorner(
          devilCtx,
          devilCanvas.width,
          devilCanvas.height,
          t,
          { mood: devilMood, lookX: -0.6 }
        );

        this.modalRaf = requestAnimationFrame(anim);
      };
      this.modalRaf = requestAnimationFrame(anim);
    }

    renderStageMap() {
      const save = global.SaveManager.data;
      this.els.mapProgressText.textContent =
        `${save.totalProgress.completedCount} / 100 Levels Completed (${save.totalProgress.percent}%)`;

      const spacingX = 165;
      const padLeft = 100;
      const totalWidth = padLeft * 2 + (global.STAGES.length - 1) * spacingX;
      const trackH = Math.max(250, this.els.mapViewport.clientHeight || 300);

      this.els.mapTrack.style.width = `${totalWidth}px`;
      this.els.mapPathsSvg.setAttribute('viewBox', `0 0 ${totalWidth} ${trackH}`);
      this.els.mapNodes.innerHTML = '';
      this.els.mapPathsSvg.innerHTML = '';

      const coords = [];
      for (let i = 0; i < global.STAGES.length; i++) {
        const x = padLeft + i * spacingX;
        const wave = Math.sin(i * 0.85) * (trackH * 0.22);
        const y = trackH * 0.5 + wave;
        coords.push({ x, y });
      }

      // Draw connected winding paths between tombstones
      for (let i = 0; i < coords.length - 1; i++) {
        const a = coords[i];
        const b = coords[i + 1];
        const midX = (a.x + b.x) * 0.5;
        const d = `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;

        const nextUnlocked = global.SaveManager.isStageUnlocked(i + 2);
        const prevCompleted = global.SaveManager.isStageCompleted(i + 1);

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', d);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', prevCompleted ? '#ffd447' : nextUnlocked ? '#ff6448' : '#3d2834');
        path.setAttribute('stroke-width', prevCompleted || nextUnlocked ? '7' : '5');
        path.setAttribute('stroke-linecap', 'round');
        if (!prevCompleted) {
          path.setAttribute('stroke-dasharray', '12 9');
        }
        this.els.mapPathsSvg.appendChild(path);
      }

      // Build Tombstone Nodes for all 20 Stages
      global.STAGES.forEach((stage, i) => {
        const pos = coords[i];
        const unlocked = global.SaveManager.isStageUnlocked(stage.id);
        const completed = global.SaveManager.isStageCompleted(stage.id);
        const doneCount = global.SaveManager.getStageCompletedCount(stage.id);
        const isCurrent = stage.id === save.unlockedStage && !completed;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tombstone-node ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''} ${isCurrent ? 'current' : ''}`;
        btn.style.left = `${pos.x}px`;
        btn.style.top = `${pos.y}px`;
        btn.style.setProperty('--stage-accent', stage.accent);
        btn.style.setProperty('--stage-glow', stage.accent + '66');

        let pipsHtml = '';
        for (let l = 1; l <= 5; l++) {
          const lvlDone = global.SaveManager.isLevelCompleted(stage.id, l);
          pipsHtml += `<span class="tomb-pip ${lvlDone ? 'done' : ''}"></span>`;
        }

        btn.innerHTML = `
          <div class="tombstone-body">
            ${completed ? '<span class="tomb-completed-badge">✓ DONE</span>' : ''}
            <span class="tomb-top-icon">${unlocked ? stage.icon : '🔒'}</span>
            <span class="tomb-num">STAGE ${stage.id}</span>
            <span class="tomb-name">${stage.name}</span>
            <div class="tomb-pips" aria-label="${doneCount} of 5 completed">${pipsHtml}</div>
          </div>
          <div class="tombstone-base"></div>
        `;

        if (unlocked) {
          btn.addEventListener('click', () => {
            global.AudioEngine.playClick();
            this.openStageDrawer(stage);
          });
        }

        this.els.mapNodes.appendChild(btn);
      });

      // Scroll smoothly to current unlocked stage
      const curIdx = Math.max(0, save.unlockedStage - 1);
      const targetScroll = Math.max(0, coords[curIdx].x - this.els.mapViewport.clientWidth * 0.45);
      this.els.mapViewport.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }

    openStageDrawer(stage) {
      this.els.drawerStageNum.textContent = `STAGE ${stage.id} / 20`;
      this.els.drawerStageName.textContent = `${stage.icon} ${stage.name}`;
      this.els.drawerLevelsGrid.innerHTML = '';

      for (let lvl = 1; lvl <= 5; lvl++) {
        const unlocked = global.SaveManager.isLevelUnlocked(stage.id, lvl);
        const completed = global.SaveManager.isLevelCompleted(stage.id, lvl);

        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = `level-tile ${unlocked ? 'unlocked' : 'locked'} ${completed ? 'completed' : ''}`;
        tile.disabled = !unlocked;

        tile.innerHTML = `
          <span class="level-tile-num">${unlocked ? lvl : '🔒'}</span>
          <span class="level-tile-status">${completed ? '★ CLEARED' : unlocked ? 'PLAY' : 'LOCKED'}</span>
        `;

        if (unlocked) {
          tile.addEventListener('click', () => {
            global.AudioEngine.playClick();
            this.startLevel(stage.id, lvl);
          });
        }
        this.els.drawerLevelsGrid.appendChild(tile);
      }

      this.els.stageDrawer.classList.remove('hidden');
    }

    startMenuLoop() {
      if (this.menuRaf) return;
      const bgCanvas = this.els.menuBgCanvas;
      const bgCtx = bgCanvas.getContext('2d');
      const charsCanvas = this.els.menuCharsCanvas;
      const charsCtx = charsCanvas.getContext('2d');
      const start = performance.now();

      const loop = (ts) => {
        if (this.currentScreen !== 'menu') {
          this.menuRaf = null;
          return;
        }
        const t = (ts - start) / 1000;

        if (bgCanvas.width !== window.innerWidth || bgCanvas.height !== window.innerHeight) {
          bgCanvas.width = window.innerWidth;
          bgCanvas.height = window.innerHeight;
        }
        this.menuBgRenderer.updateAndDraw(
          bgCtx,
          global.STAGES[2], // Burning Hell menu backdrop
          t * 32,
          bgCanvas.width,
          bgCanvas.height,
          t,
          0.016
        );

        // Draw Angel & teasing Devil on Menu showcase
        charsCtx.clearRect(0, 0, charsCanvas.width, charsCanvas.height);
        global.CharacterRenderer.drawAngel(
          charsCtx,
          95,
          126,
          { state: 'idle', facing: 1, time: t, scale: 1.85 }
        );
        charsCtx.save();
        charsCtx.translate(185, 10);
        // Draw Devil on right side of showcase (reuse offscreen canvas)
        if (!this.menuDevilOffscreen) {
          this.menuDevilOffscreen = document.createElement('canvas');
          this.menuDevilOffscreen.width = 120;
          this.menuDevilOffscreen.height = 120;
        }
        const off = this.menuDevilOffscreen;
        const octx = off.getContext('2d');
        global.CharacterRenderer.drawDevilCorner(octx, 120, 120, t, {
          mood: Math.floor(t / 2.2) % 2 === 0 ? 'tease' : 'hipTap',
          lookX: -0.8
        });
        charsCtx.drawImage(off, 0, 0);
        charsCtx.restore();

        this.menuRaf = requestAnimationFrame(loop);
      };
      this.menuRaf = requestAnimationFrame(loop);
    }

    stopMenuLoop() {
      if (this.menuRaf) {
        cancelAnimationFrame(this.menuRaf);
        this.menuRaf = null;
      }
    }
  }

  global.UIController = UIController;
})(window);

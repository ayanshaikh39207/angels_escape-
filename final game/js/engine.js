(function (global) {
  'use strict';

  const PHYSICS = {
    MOVE_SPEED: 290,
    ACCEL: 2400,
    DECEL: 2600,
    GRAVITY: 1550,
    MAX_FALL: 860,
    JUMP_VEL: -620,
    COYOTE_TIME: 0.095,
    JUMP_BUFFER: 0.11,
    PLAYER_W: 26,
    PLAYER_H: 44
  };

  class GameEngine {
    constructor(canvas, devilCornerCanvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.devilCanvas = devilCornerCanvas;
      this.devilCtx = devilCornerCanvas ? devilCornerCanvas.getContext('2d') : null;
      this.callbacks = callbacks || {};

      this.bgRenderer = new global.BackgroundRenderer();
      this.rafId = null;
      this.lastTs = 0;
      this.time = 0;
      this.paused = false;

      this.input = {
        left: false,
        right: false,
        jumpHeld: false,
        jumpBuffer: 0
      };

      this.levelDef = null;
      this.stageTheme = null;
      this.state = 'idle'; // 'playing' | 'dying' | 'dead' | 'won'
      this.stateTimer = 0;

      this.viewWidth = 960;
      this.viewHeight = 540;
      this.camX = 0;

      this.player = null;
      this.platforms = [];
      this.hazards = [];
      this.goal = null;
      this.fxParticles = [];

      this.devilMood = 'watch';
      this.devilMoodTimer = 0;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(200, Math.round(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.viewHeight = 540;
      const aspect = rect.width / Math.max(1, rect.height);
      this.viewWidth = Math.max(480, Math.min(1220, Math.round(this.viewHeight * aspect)));
    }

    loadLevel(stageNum, levelNum) {
      this.resize();
      const def = global.LevelCatalog.getLevel(stageNum, levelNum);
      this.levelDef = def;
      this.stageTheme = global.STAGES[stageNum - 1];

      this.resetWorldObjects();
      this.state = 'playing';
      this.stateTimer = 0;
      this.paused = false;
      this.devilMood = 'watch';
      this.devilMoodTimer = 0;

      this.camX = 0;
      this.startLoop();
    }

    resetWorldObjects() {
      const def = this.levelDef;
      this.player = {
        x: def.spawn.x,
        y: def.spawn.y,
        w: PHYSICS.PLAYER_W,
        h: PHYSICS.PLAYER_H,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: false,
        coyote: 0,
        animState: 'idle',
        animTime: 0,
        landTimer: 0,
        riderPlat: null
      };

      this.platforms = def.platforms.map((p) => ({
        ...p,
        baseX: p.x,
        baseY: p.y,
        curX: p.x,
        curY: p.y,
        prevX: p.x,
        prevY: p.y,
        triggered: false,
        fallTimer: 0,
        fallingNow: false,
        fallVy: 0,
        collapsed: false,
        solidNow: true,
        alpha: 1
      }));

      this.hazards = def.hazards.map((h) => ({
        ...h,
        baseX: h.x,
        baseY: h.y,
        curX: h.x,
        curY: h.y,
        activated: false,
        popProgress: h.kind === 'hiddenSpike' ? 0 : 1,
        crusherState: 'idle', // 'idle' | 'dropping' | 'hold' | 'retracting'
        crusherTimer: 0,
        angle: 0
      }));

      this.goal = {
        ...def.goal,
        curX: def.goal.x,
        curY: def.goal.y,
        trolled: false,
        hopAnim: 0
      };

      this.fxParticles = [];
      this.input.jumpBuffer = 0;
      this.camX = 0;
    }

    restartLevel() {
      if (!this.levelDef) return;
      this.resetWorldObjects();
      this.state = 'playing';
      this.stateTimer = 0;
      this.paused = false;
      this.devilMood = 'watch';
      this.devilMoodTimer = 0;
    }

    setPaused(val) {
      this.paused = Boolean(val);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    startLoop() {
      if (this.rafId) return;
      this.lastTs = performance.now();
      const step = (ts) => {
        const rawDt = (ts - this.lastTs) / 1000;
        this.lastTs = ts;
        const dt = Math.min(0.04, Math.max(0.001, rawDt));

        this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame(step);
      };
      this.rafId = requestAnimationFrame(step);
    }

    triggerJump() {
      this.input.jumpBuffer = PHYSICS.JUMP_BUFFER;
      this.input.jumpHeld = true;
    }

    releaseJump() {
      this.input.jumpHeld = false;
      // Variable jump height for crisp mobile control
      if (this.player && this.player.vy < -220 && this.state === 'playing') {
        this.player.vy *= 0.62;
      }
    }

    setDevilMood(mood, duration = 1.6, tauntText = null) {
      this.devilMood = mood;
      this.devilMoodTimer = duration;
      if (tauntText && this.callbacks.onDevilTaunt) {
        this.callbacks.onDevilTaunt(tauntText);
      }
    }

    spawnDust(x, y, color = 'rgba(255,255,255,0.65)', count = 6) {
      for (let i = 0; i < count; i++) {
        this.fxParticles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 110,
          vy: -20 - Math.random() * 80,
          r: 2 + Math.random() * 3,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color
        });
      }
    }

    update(dt) {
      this.time += dt;

      if (this.devilMoodTimer > 0 && this.state === 'playing') {
        this.devilMoodTimer -= dt;
        if (this.devilMoodTimer <= 0) {
          this.devilMood = 'watch';
        }
      }

      if (this.paused || !this.levelDef) return;

      // Update particles even during dying/won
      for (let i = this.fxParticles.length - 1; i >= 0; i--) {
        const p = this.fxParticles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) this.fxParticles.splice(i, 1);
      }

      if (this.state === 'dying') {
        this.stateTimer += dt;
        this.player.animTime += dt;
        if (this.stateTimer >= 0.42) {
          this.state = 'dead';
          if (this.callbacks.onPlayerDied) {
            this.callbacks.onPlayerDied();
          }
        }
        return;
      }

      if (this.state !== 'playing') return;

      this.updatePlatforms(dt);
      this.updateHazards(dt);
      this.updatePlayer(dt);
      this.checkGoal(dt);
      this.updateCamera(dt);
    }

    updatePlatforms(dt) {
      for (const p of this.platforms) {
        p.prevX = p.curX;
        p.prevY = p.curY;

        if (p.kind === 'moving') {
          const s = (Math.sin(this.time * p.speed + (p.phase || 0)) + 1) * 0.5;
          p.curX = p.baseX + (p.dx || 0) * s;
          p.curY = p.baseY + (p.dy || 0) * s;
          p.solidNow = true;
        } else if (p.kind === 'falling') {
          if (p.triggered && !p.fallingNow) {
            p.fallTimer += dt;
            if (p.fallTimer >= (p.delay || 0.32)) {
              p.fallingNow = true;
            }
          }
          if (p.fallingNow) {
            p.fallVy += 920 * dt;
            p.curY += p.fallVy * dt;
            if (p.curY > this.viewHeight + 80) {
              p.solidNow = false;
            }
          }
        } else if (p.kind === 'fake') {
          if (p.collapsed) {
            p.fallVy += 1100 * dt;
            p.curY += p.fallVy * dt;
            p.alpha = Math.max(0, p.alpha - dt * 2.5);
            p.solidNow = false;
          } else {
            p.solidNow = true;
          }
        } else if (p.kind === 'disappear') {
          const period = p.period || 2.2;
          const phase = ((this.time + (p.offset || 0)) % period) / period;
          const duty = p.duty || 0.58;
          p.solidNow = phase < duty;
          if (phase < duty * 0.72) {
            p.alpha = 1;
          } else if (phase < duty) {
            // Warning blink before disappearing
            p.alpha = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 24));
          } else {
            p.alpha = 0.16;
          }
        }
      }
    }

    updateHazards(dt) {
      const pCenterX = this.player.x + this.player.w * 0.5;
      const pCenterY = this.player.y + this.player.h * 0.5;

      for (const h of this.hazards) {
        if (h.kind === 'saw') {
          h.angle += dt * 9;
          const s = Math.sin(this.time * h.speed);
          h.curX = h.baseX + (h.dx || 0) * s;
          h.curY = h.baseY + (h.dy || 0) * s;
        } else if (h.kind === 'hiddenSpike') {
          const dist = Math.hypot(pCenterX - (h.x + h.w * 0.5), pCenterY - (h.y + h.h * 0.5));
          if (!h.activated && dist <= (h.triggerDist || 76)) {
            h.activated = true;
            global.AudioEngine.playTrap('spike');
            this.setDevilMood('smirk', 1.5, 'Surprise!! 😈');
          }
          if (h.activated && h.popProgress < 1) {
            h.popProgress = Math.min(1, h.popProgress + dt * 9);
          }
        } else if (h.kind === 'crusher') {
          const hMid = h.baseX + h.w * 0.5;
          if (h.crusherState === 'idle') {
            if (Math.abs(pCenterX - hMid) <= (h.triggerDist || 90)) {
              h.crusherState = 'dropping';
              global.AudioEngine.playTrap('crumble');
              this.setDevilMood('smirk', 1.4, 'Watch above!');
            }
          } else if (h.crusherState === 'dropping') {
            h.curY += 560 * dt;
            if (h.curY >= h.baseY + (h.dropDist || 95)) {
              h.curY = h.baseY + (h.dropDist || 95);
              h.crusherState = 'hold';
              h.crusherTimer = 0.42;
              this.spawnDust(h.curX + h.w * 0.5, h.curY + h.h, 'rgba(220,200,190,0.6)', 8);
            }
          } else if (h.crusherState === 'hold') {
            h.crusherTimer -= dt;
            if (h.crusherTimer <= 0) {
              h.crusherState = 'retracting';
            }
          } else if (h.crusherState === 'retracting') {
            h.curY -= 150 * dt;
            if (h.curY <= h.baseY) {
              h.curY = h.baseY;
              h.crusherState = 'idle';
            }
          }
        }
      }
    }

    updatePlayer(dt) {
      const pl = this.player;

      // Ride moving platform from previous frame
      if (pl.onGround && pl.riderPlat && pl.riderPlat.solidNow) {
        pl.x += pl.riderPlat.curX - pl.riderPlat.prevX;
        pl.y += pl.riderPlat.curY - pl.riderPlat.prevY;
      }
      pl.riderPlat = null;

      // Horizontal input
      const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      if (moveDir !== 0) {
        pl.facing = moveDir;
        pl.vx += moveDir * PHYSICS.ACCEL * dt;
        if (Math.abs(pl.vx) > PHYSICS.MOVE_SPEED) {
          pl.vx = moveDir * PHYSICS.MOVE_SPEED;
        }
      } else {
        const drop = PHYSICS.DECEL * dt;
        if (Math.abs(pl.vx) <= drop) pl.vx = 0;
        else pl.vx -= Math.sign(pl.vx) * drop;
      }

      // Coyote time & jump buffer
      if (pl.onGround) {
        pl.coyote = PHYSICS.COYOTE_TIME;
      } else {
        pl.coyote = Math.max(0, pl.coyote - dt);
      }

      if (this.input.jumpBuffer > 0) {
        this.input.jumpBuffer = Math.max(0, this.input.jumpBuffer - dt);
      }

      if (this.input.jumpBuffer > 0 && pl.coyote > 0) {
        pl.vy = PHYSICS.JUMP_VEL;
        pl.onGround = false;
        pl.coyote = 0;
        this.input.jumpBuffer = 0;
        global.AudioEngine.playJump();
        this.spawnDust(pl.x + pl.w * 0.5, pl.y + pl.h, 'rgba(255,245,190,0.75)', 6);
      }

      // Gravity
      pl.vy = Math.min(PHYSICS.MAX_FALL, pl.vy + PHYSICS.GRAVITY * dt);

      // Move X + Solid Collision
      pl.x += pl.vx * dt;
      if (pl.x < 0) {
        pl.x = 0;
        pl.vx = 0;
      }
      if (pl.x + pl.w > this.levelDef.worldWidth) {
        pl.x = this.levelDef.worldWidth - pl.w;
        pl.vx = 0;
      }

      for (const p of this.platforms) {
        if (!p.solidNow || p.kind === 'fake') continue;
        if (this.aabb(pl.x, pl.y, pl.w, pl.h, p.curX, p.curY, p.w, p.h)) {
          if (pl.vx > 0) {
            pl.x = p.curX - pl.w;
          } else if (pl.vx < 0) {
            pl.x = p.curX + p.w;
          }
          pl.vx = 0;
        }
      }

      // Move Y + Solid Collision
      const wasOnGround = pl.onGround;
      pl.onGround = false;
      pl.y += pl.vy * dt;

      for (const p of this.platforms) {
        if (!p.solidNow) continue;
        if (this.aabb(pl.x, pl.y, pl.w, pl.h, p.curX, p.curY, p.w, p.h)) {
          if (p.kind === 'fake') {
            // Fake floor collapses immediately when touched!
            if (!p.collapsed) {
              p.collapsed = true;
              p.solidNow = false;
              global.AudioEngine.playTrap('crumble');
              this.spawnDust(p.curX + p.w * 0.5, p.curY + 8, 'rgba(210,190,180,0.7)', 10);
              this.setDevilMood('tease', 1.8, 'Hahaha! Fake floor!');
            }
            continue;
          }

          if (pl.vy >= 0) {
            pl.y = p.curY - pl.h;
            pl.vy = 0;
            pl.onGround = true;
            pl.riderPlat = p;

            if (p.kind === 'falling' && !p.triggered) {
              p.triggered = true;
              global.AudioEngine.playTrap('crumble');
            }
          } else if (pl.vy < 0) {
            pl.y = p.curY + p.h;
            pl.vy = 0;
          }
        }
      }

      // Landing animation + SFX
      if (!wasOnGround && pl.onGround) {
        pl.landTimer = 0.14;
        global.AudioEngine.playLand();
        this.spawnDust(pl.x + pl.w * 0.5, pl.y + pl.h, 'rgba(255,255,255,0.55)', 5);
      }
      if (pl.landTimer > 0) {
        pl.landTimer = Math.max(0, pl.landTimer - dt);
      }

      // Determine Angel animation state
      if (!pl.onGround) {
        pl.animState = pl.vy < 0 ? 'jump' : 'fall';
      } else if (pl.landTimer > 0) {
        pl.animState = 'land';
      } else if (Math.abs(pl.vx) > 22) {
        pl.animState = 'run';
      } else {
        pl.animState = 'idle';
      }
      pl.animTime += dt;

      // Pit death check
      if (pl.y > this.viewHeight + 35) {
        this.killPlayer();
        return;
      }

      // Hazard collision checks (with forgiving hitbox)
      const px = pl.x + 4;
      const py = pl.y + 5;
      const pw = pl.w - 8;
      const ph = pl.h - 7;

      for (const h of this.hazards) {
        if (h.kind === 'spike') {
          if (this.aabb(px, py, pw, ph, h.x + 4, h.y + 5, h.w - 8, h.h - 5)) {
            this.killPlayer();
            return;
          }
        } else if (h.kind === 'hiddenSpike') {
          if (h.popProgress > 0.38) {
            const curH = h.h * h.popProgress;
            const sy = h.y + (h.h - curH);
            if (this.aabb(px, py, pw, ph, h.x + 4, sy + 4, h.w - 8, curH - 4)) {
              this.killPlayer();
              return;
            }
          }
        } else if (h.kind === 'saw') {
          const cx = pl.x + pl.w * 0.5;
          const cy = pl.y + pl.h * 0.5;
          const dist = Math.hypot(cx - h.curX, cy - h.curY);
          if (dist < h.r + 10) {
            this.killPlayer();
            return;
          }
        } else if (h.kind === 'crusher') {
          if (this.aabb(px, py, pw, ph, h.curX + 3, h.curY + 4, h.w - 6, h.h - 4)) {
            this.killPlayer();
            return;
          }
        }
      }
    }

    checkGoal(dt) {
      const g = this.goal;
      if (!g || this.state !== 'playing') return;

      // Troll goal hop-back surprise!
      if (g.trollType === 'hopBack' && !g.trolled) {
        const dist = Math.hypot(
          (this.player.x + this.player.w * 0.5) - (g.curX + g.w * 0.5),
          (this.player.y + this.player.h * 0.5) - (g.curY + g.h * 0.5)
        );
        if (dist < 66) {
          g.trolled = true;
          g.hopAnim = 1;
          global.AudioEngine.playTrap('troll');
          this.setDevilMood('bully', 2.2, 'Nope! Too slow! 😜');
        }
      }

      if (g.hopAnim > 0) {
        g.hopAnim = Math.max(0, g.hopAnim - dt * 4.5);
        const t = 1 - g.hopAnim;
        g.curX = g.x + g.hopOffsetX * t;
        g.curY = g.y - Math.sin(t * Math.PI) * 38;
      }

      // Check win overlap
      if (this.aabb(this.player.x, this.player.y, this.player.w, this.player.h, g.curX + 8, g.curY + 8, g.w - 16, g.h - 8)) {
        this.state = 'won';
        this.stateTimer = 0;
        // Synchronize Devil corner reaction on level completion: hip-tap & mischievous teasing!
        this.setDevilMood('hipTap', 6.0, 'Ugh, beginners luck! 😈');
        this.spawnDust(g.curX + g.w * 0.5, g.curY + g.h * 0.5, '#ffe77a', 20);
        if (this.callbacks.onLevelCompleted) {
          this.callbacks.onLevelCompleted();
        }
      }
    }

    killPlayer() {
      if (this.state !== 'playing') return;
      this.state = 'dying';
      this.stateTimer = 0;
      this.player.animState = 'death';
      this.player.animTime = 0;
      global.AudioEngine.playDeath();
      this.setDevilMood('bully', 3.0, 'MWAHAHAHA!');
      this.spawnDust(this.player.x + this.player.w * 0.5, this.player.y + this.player.h * 0.5, '#ff4d5a', 18);
    }

    updateCamera(dt) {
      const targetX = (this.player.x + this.player.w * 0.5 + this.player.facing * 55) - this.viewWidth * 0.42;
      const maxCam = Math.max(0, this.levelDef.worldWidth - this.viewWidth);
      const clampedTarget = Math.max(0, Math.min(maxCam, targetX));
      this.camX += (clampedTarget - this.camX) * Math.min(1, dt * 8.5);
    }

    aabb(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    render() {
      if (!this.levelDef || !this.stageTheme) return;

      const ctx = this.ctx;
      const cw = this.canvas.width;
      const ch = this.canvas.height;
      const scale = ch / this.viewHeight;

      ctx.save();
      ctx.scale(scale, scale);

      const logicalW = cw / scale;
      const logicalH = this.viewHeight;

      // 1. Multi-layer Parallax Background
      this.bgRenderer.updateAndDraw(ctx, this.stageTheme, this.camX, logicalW, logicalH, this.time, 0.016);

      // 2. World Space
      ctx.save();
      ctx.translate(-this.camX, 0);

      this.drawGoal(ctx);
      this.drawPlatforms(ctx);
      this.drawHazards(ctx);

      if (this.player) {
        global.CharacterRenderer.drawAngel(
          ctx,
          this.player.x + this.player.w * 0.5,
          this.player.y + this.player.h,
          {
            state: this.player.animState,
            facing: this.player.facing,
            time: this.time,
            stateTime: this.player.animTime
          }
        );
      }

      // World particles
      for (const p of this.fxParticles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      ctx.restore();

      // 3. Render Permanent Corner Devil
      if (this.devilCtx && this.player) {
        const playerRel = ((this.player.x - this.camX) / Math.max(1, this.viewWidth)) * 2 - 1;
        global.CharacterRenderer.drawDevilCorner(
          this.devilCtx,
          this.devilCanvas.width,
          this.devilCanvas.height,
          this.time,
          {
            mood: this.devilMood,
            lookX: playerRel
          }
        );
      }
    }

    drawPlatforms(ctx) {
      const theme = this.stageTheme;
      for (const p of this.platforms) {
        if (p.alpha <= 0.02) continue;
        ctx.save();
        ctx.globalAlpha = p.alpha;

        let x = p.curX;
        let y = p.curY;
        if (p.kind === 'falling' && p.triggered && !p.fallingNow) {
          x += Math.sin(this.time * 65) * 3;
        }

        if (p.kind === 'disappear' && !p.solidNow) {
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.strokeRect(x, y, p.w, p.h);
          ctx.restore();
          continue;
        }

        // Main body
        ctx.fillStyle = p.kind === 'falling' ? '#5e3c36' : theme.platBody;
        ctx.beginPath();
        ctx.roundRect(x, y, p.w, p.h, 5);
        ctx.fill();

        // Top crust
        ctx.fillStyle = p.kind === 'moving' ? theme.accent : theme.platTop;
        ctx.beginPath();
        ctx.roundRect(x, y, p.w, Math.min(10, p.h), [5, 5, 2, 2]);
        ctx.fill();

        // Trim line
        ctx.strokeStyle = theme.platTrim;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(x + 0.5, y + 0.5, p.w - 1, p.h - 1);

        // Subtle crack hint on fake & falling floors
        if (p.kind === 'fake' || p.kind === 'falling') {
          ctx.strokeStyle = p.kind === 'fake' ? 'rgba(255, 110, 90, 0.45)' : 'rgba(255, 220, 150, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + p.w * 0.3, y + 2);
          ctx.lineTo(x + p.w * 0.42, y + 11);
          ctx.lineTo(x + p.w * 0.55, y + 7);
          ctx.lineTo(x + p.w * 0.65, y + 16);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawHazards(ctx) {
      for (const h of this.hazards) {
        if (h.kind === 'spike' || h.kind === 'hiddenSpike') {
          if (h.kind === 'hiddenSpike' && h.popProgress <= 0.02) {
            // Subtle concealed slit in floor
            ctx.fillStyle = 'rgba(255, 70, 80, 0.45)';
            ctx.fillRect(h.x + 2, h.y + h.h - 3, h.w - 4, 3);
            continue;
          }
          const curH = h.h * h.popProgress;
          const topY = h.y + (h.h - curH);
          const count = Math.max(2, Math.floor(h.w / 14));
          const sw = h.w / count;

          ctx.fillStyle = '#e5eef7';
          ctx.strokeStyle = '#240c14';
          ctx.lineWidth = 1.5;
          for (let i = 0; i < count; i++) {
            const sx = h.x + i * sw;
            ctx.beginPath();
            ctx.moveTo(sx, h.y + h.h);
            ctx.lineTo(sx + sw * 0.5, topY);
            ctx.lineTo(sx + sw, h.y + h.h);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Red tip stain
            ctx.fillStyle = '#ff384c';
            ctx.beginPath();
            ctx.moveTo(sx + sw * 0.35, topY + curH * 0.35);
            ctx.lineTo(sx + sw * 0.5, topY);
            ctx.lineTo(sx + sw * 0.65, topY + curH * 0.35);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#e5eef7';
          }
        } else if (h.kind === 'saw') {
          ctx.save();
          ctx.translate(h.curX, h.curY);
          ctx.rotate(h.angle);

          // Glow
          const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, h.r + 8);
          glow.addColorStop(0, 'rgba(255, 90, 50, 0.55)');
          glow.addColorStop(1, 'transparent');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, h.r + 8, 0, Math.PI * 2);
          ctx.fill();

          // Saw teeth
          ctx.fillStyle = '#eef4ff';
          ctx.strokeStyle = '#ff3048';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const teeth = 8;
          for (let i = 0; i < teeth * 2; i++) {
            const rad = i % 2 === 0 ? h.r : h.r * 0.68;
            const ang = (i * Math.PI) / teeth;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ff3048';
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (h.kind === 'crusher') {
          ctx.save();
          ctx.fillStyle = '#47303c';
          ctx.strokeStyle = '#ff5468';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(h.curX, h.curY, h.w, h.h - 8, 5);
          ctx.fill();
          ctx.stroke();

          // Bottom crusher teeth
          ctx.fillStyle = '#f2e8eb';
          const teeth = 4;
          const tw = h.w / teeth;
          for (let i = 0; i < teeth; i++) {
            const tx = h.curX + i * tw;
            ctx.beginPath();
            ctx.moveTo(tx, h.curY + h.h - 8);
            ctx.lineTo(tx + tw * 0.5, h.curY + h.h);
            ctx.lineTo(tx + tw, h.curY + h.h - 8);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    drawGoal(ctx) {
      const g = this.goal;
      if (!g) return;
      const cx = g.curX + g.w * 0.5;
      const cy = g.curY + g.h * 0.5;

      ctx.save();
      // Heavenly golden portal glow
      const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 48);
      glow.addColorStop(0, 'rgba(255, 244, 160, 0.85)');
      glow.addColorStop(0.55, 'rgba(255, 200, 65, 0.35)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fill();

      // Archway Frame
      ctx.fillStyle = '#fff5cc';
      ctx.strokeStyle = '#ffb82e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(g.curX, g.curY, g.w, g.h, [22, 22, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Inner swirling portal
      const pulse = 0.85 + Math.sin(this.time * 5) * 0.12;
      ctx.fillStyle = '#ffdf6b';
      ctx.beginPath();
      ctx.roundRect(g.curX + 7, g.curY + 8, (g.w - 14), (g.h - 12), [16, 16, 2, 2]);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 9 * pulse, 20 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // Floating mini halo above gate
      ctx.strokeStyle = '#ffe570';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, g.curY - 10 + Math.sin(this.time * 4) * 2.5, 13, 4, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  global.GameEngine = GameEngine;
})(window);

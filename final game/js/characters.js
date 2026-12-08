(function (global) {
  'use strict';

  const CharacterRenderer = {
    /**
     * Draws the Angel character centered horizontally at x, feet at bottomY.
     * States: 'idle' | 'run' | 'jump' | 'fall' | 'land' | 'death' | 'victory'
     */
    drawAngel(ctx, x, bottomY, opts = {}) {
      const state = opts.state || 'idle';
      const facing = opts.facing >= 0 ? 1 : -1;
      const time = opts.time || 0;
      const stateTime = opts.stateTime || 0;
      const scale = opts.scale || 1;

      ctx.save();
      ctx.translate(x, bottomY);
      ctx.scale(facing * scale, scale);

      let bobY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let tilt = 0;
      let wingAngle = Math.sin(time * 5) * 0.16;
      let legOffset = 0;
      let armAngle = 0;
      let haloY = -47;
      let haloTilt = 0;
      let alpha = 1;

      if (state === 'idle') {
        bobY = Math.sin(time * 3.2) * 2.2;
        wingAngle = Math.sin(time * 4.5) * 0.2;
      } else if (state === 'run') {
        bobY = -Math.abs(Math.sin(time * 14)) * 3.5;
        tilt = 0.12;
        wingAngle = -0.25 + Math.sin(time * 16) * 0.35;
        legOffset = Math.sin(time * 15) * 7;
        armAngle = Math.sin(time * 15) * 0.5;
      } else if (state === 'jump') {
        scaleX = 0.9;
        scaleY = 1.12;
        wingAngle = -0.55 + Math.sin(time * 18) * 0.28;
        armAngle = -0.6;
        tilt = 0.06;
      } else if (state === 'fall') {
        scaleX = 0.95;
        scaleY = 1.06;
        wingAngle = -0.82 + Math.sin(time * 10) * 0.15;
        armAngle = -1.0;
        tilt = -0.05;
      } else if (state === 'land') {
        const k = Math.max(0, 1 - stateTime * 7);
        scaleX = 1 + 0.24 * k;
        scaleY = 1 - 0.2 * k;
        wingAngle = 0.25 * k;
      } else if (state === 'death') {
        const p = Math.min(1, stateTime * 2.2);
        bobY = -Math.sin(p * Math.PI) * 28 + p * 18;
        tilt = p * 2.4;
        haloY = -47 - p * 26;
        haloTilt = p * 1.3;
        wingAngle = 0.6 + p * 0.8;
        alpha = Math.max(0, 1 - p * 0.85);
      } else if (state === 'victory') {
        // Joyful Angel victory dance!
        const dance = Math.sin(time * 8);
        bobY = -Math.abs(Math.sin(time * 6.5)) * 12;
        tilt = dance * 0.14;
        wingAngle = -0.45 + Math.sin(time * 14) * 0.48;
        armAngle = -1.2 + Math.sin(time * 10) * 0.5;
        legOffset = Math.sin(time * 12) * 5;
        scaleX = Math.cos(time * 4) >= 0 ? 1 : -1;
      }

      ctx.globalAlpha = alpha;
      ctx.translate(0, bobY);
      ctx.rotate(tilt);
      ctx.scale(scaleX, scaleY);

      // Soft angelic aura
      const aura = ctx.createRadialGradient(0, -24, 4, 0, -24, 34);
      aura.addColorStop(0, 'rgba(255, 244, 175, 0.35)');
      aura.addColorStop(1, 'rgba(255, 244, 175, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -24, 34, 0, Math.PI * 2);
      ctx.fill();

      // Back Wing
      this.drawWing(ctx, -5, -26, -0.35 + wingAngle, 0.88, '#e8eefc');

      // Feet / Shoes
      ctx.fillStyle = '#ffd76b';
      ctx.strokeStyle = '#301d28';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-5 - legOffset * 0.6, -3, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(5 + legOffset * 0.6, -3, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flowing Angel Robe
      const robeGrad = ctx.createLinearGradient(0, -30, 0, -4);
      robeGrad.addColorStop(0, '#ffffff');
      robeGrad.addColorStop(1, '#dce7ff');
      ctx.fillStyle = robeGrad;
      ctx.strokeStyle = '#2d2338';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7, -28);
      ctx.lineTo(7, -28);
      ctx.lineTo(12, -5);
      ctx.quadraticCurveTo(0, -2, -12, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden Sash
      ctx.fillStyle = '#ffd447';
      ctx.fillRect(-7.5, -20, 15, 3.5);

      // Front Arm
      ctx.save();
      ctx.translate(3, -24);
      ctx.rotate(armAngle);
      ctx.fillStyle = '#fff5e6';
      ctx.strokeStyle = '#2d2338';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Front Wing
      this.drawWing(ctx, -6, -24, wingAngle, 1.0, '#ffffff');

      // Head & Golden Hair
      ctx.fillStyle = '#ffe9d6';
      ctx.strokeStyle = '#2d2338';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -34, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair crown & bangs
      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath();
      ctx.arc(-1, -36.5, 9.5, Math.PI * 0.95, Math.PI * 2.1);
      ctx.quadraticCurveTo(5, -34, 1, -35);
      ctx.quadraticCurveTo(-4, -33, -9, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Expressive Eyes
      if (state === 'death') {
        ctx.strokeStyle = '#331c24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(1, -36);
        ctx.lineTo(5, -32);
        ctx.moveTo(5, -36);
        ctx.lineTo(1, -32);
        ctx.stroke();
      } else if (state === 'victory') {
        // Happy curved eyes
        ctx.strokeStyle = '#2b1a2e';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(3.5, -33.5, 2.5, Math.PI, 0);
        ctx.stroke();
        // Big smile
        ctx.beginPath();
        ctx.arc(3, -30.5, 2.5, 0.1, Math.PI - 0.1);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#251a38';
        ctx.beginPath();
        ctx.ellipse(4.2, -33.8, 1.7, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(4.8, -34.6, 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rosy cheek
      ctx.fillStyle = 'rgba(255, 130, 150, 0.45)';
      ctx.beginPath();
      ctx.arc(2.5, -30.5, 2, 0, Math.PI * 2);
      ctx.fill();

      // Glowing Halo
      ctx.save();
      ctx.translate(0, haloY);
      ctx.rotate(haloTilt);
      ctx.strokeStyle = '#ffe259';
      ctx.lineWidth = 3.2;
      ctx.shadowColor = '#ffd447';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Victory sparkles
      if (state === 'victory') {
        for (let i = 0; i < 6; i++) {
          const ang = time * 3 + i * (Math.PI / 3);
          const sx = Math.cos(ang) * 24;
          const sy = -28 + Math.sin(ang * 1.4) * 18;
          ctx.fillStyle = i % 2 === 0 ? '#ffe77a' : '#fff';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    },

    drawWing(ctx, x, y, angle, size, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(size, size);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#4e5b7a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-18, -14, -22, -4);
      ctx.quadraticCurveTo(-15, 0, -10, 1);
      ctx.quadraticCurveTo(-17, 5, -18, 9);
      ctx.quadraticCurveTo(-9, 8, -4, 5);
      ctx.quadraticCurveTo(-11, 12, -11, 14);
      ctx.quadraticCurveTo(-2, 11, 1, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },

    /**
     * Permanent animated Devil in the HUD corner & Victory modal.
     * mood: 'watch' | 'smirk' | 'tease' | 'hipTap' | 'bully'
     */
    drawDevilCorner(ctx, w, h, time, opts = {}) {
      const mood = opts.mood || 'watch';
      const lookX = Math.max(-1, Math.min(1, opts.lookX || 0));
      const cx = w * 0.5;
      const cy = h * 0.56;

      ctx.clearRect(0, 0, w, h);

      ctx.save();
      const bounce = mood === 'tease' || mood === 'hipTap' || mood === 'bully'
        ? Math.abs(Math.sin(time * 9)) * 4
        : Math.sin(time * 3) * 1.8;

      ctx.translate(cx, cy - bounce);
      const scale = Math.min(w, h) / 96;
      ctx.scale(scale, scale);

      // Shoulders / Torso (shows hip-tapping arm!)
      ctx.fillStyle = '#b5142b';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, 14, 40, 26, 10);
      ctx.fill();
      ctx.stroke();

      // Left/Right Arms — Hip-Tap animation synchronized with teasing/completion
      const hipTap = mood === 'hipTap' || mood === 'tease' || mood === 'bully';
      const tapAngle = hipTap ? Math.sin(time * 14) * 0.25 : 0;

      // Hip-tapping arm
      ctx.save();
      ctx.translate(18, 18);
      ctx.rotate(0.45 + tapAngle);
      ctx.fillStyle = '#d92138';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-3, 0, 7, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Other arm (pointing / mocking halo / resting on hip)
      ctx.save();
      ctx.translate(-18, 18);
      ctx.rotate(hipTap ? -0.55 - tapAngle * 0.8 : -0.35);
      ctx.fillStyle = '#d92138';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-4, 0, 7, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Head
      const headGrad = ctx.createRadialGradient(-4, -10, 4, 0, -4, 28);
      headGrad.addColorStop(0, '#ff4d5a');
      headGrad.addColorStop(1, '#a80d24');
      ctx.fillStyle = headGrad;
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -4, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horns
      this.drawDevilHorn(ctx, -12, -20, -1);
      this.drawDevilHorn(ctx, 12, -20, 1);

      // Goatee
      ctx.fillStyle = '#24050c';
      ctx.beginPath();
      ctx.moveTo(-4, 15);
      ctx.lineTo(4, 15);
      ctx.lineTo(0, 23);
      ctx.closePath();
      ctx.fill();

      // Blinking & Eyebrows
      const blink = Math.sin(time * 1.9) > 0.96 && mood === 'watch';
      const browTilt = mood === 'smirk' ? 0.35 : mood === 'bully' ? -0.25 + Math.sin(time * 12) * 0.2 : 0.2;

      [-8, 8].forEach((ex, idx) => {
        const side = idx === 0 ? -1 : 1;
        // Eye socket
        if (blink) {
          ctx.strokeStyle = '#24050c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(ex - 4, -6);
          ctx.lineTo(ex + 4, -6);
          ctx.stroke();
        } else if (mood === 'tease' && idx === 1) {
          // Cheeky wink!
          ctx.strokeStyle = '#24050c';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(ex, -5, 4.5, Math.PI, 0);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffe96b';
          ctx.strokeStyle = '#24050c';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(ex, -6, 5.2, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#1b0308';
          ctx.beginPath();
          ctx.arc(ex + lookX * 1.8, -6, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Expressive eyebrow
        ctx.save();
        ctx.translate(ex, -13);
        ctx.rotate(side * browTilt);
        ctx.strokeStyle = '#24050c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
        ctx.restore();
      });

      // Mouth & Bullying Expressions
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2;
      if (mood === 'bully' || mood === 'tease') {
        // Big mischievous grin + sticking out tongue
        ctx.fillStyle = '#33040d';
        ctx.beginPath();
        ctx.arc(0, 3, 11, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Fangs
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(-7, 3);
        ctx.lineTo(-4.5, 8);
        ctx.lineTo(-2, 3);
        ctx.moveTo(2, 3);
        ctx.lineTo(4.5, 8);
        ctx.lineTo(7, 3);
        ctx.fill();

        // Pink teasing tongue wiggling!
        const tongueWiggle = Math.sin(time * 16) * 2;
        ctx.fillStyle = '#ff7aa2';
        ctx.beginPath();
        ctx.ellipse(tongueWiggle, 12, 4.5, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Smirking grin with fangs
        ctx.fillStyle = '#33040d';
        ctx.beginPath();
        ctx.moveTo(-10, 4);
        ctx.quadraticCurveTo(0, mood === 'smirk' ? 14 : 11, 10, 3);
        ctx.quadraticCurveTo(0, 7, -10, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(-6, 5);
        ctx.lineTo(-4, 9);
        ctx.lineTo(-2, 5.5);
        ctx.moveTo(2, 5.5);
        ctx.lineTo(4, 9);
        ctx.lineTo(6, 5);
        ctx.fill();
      }

      // Mocking mini crooked halo when teasing!
      if (mood === 'tease' || mood === 'bully') {
        ctx.strokeStyle = '#ffd447';
        ctx.lineWidth = 2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.ellipse(16, -28 + Math.sin(time * 9) * 2, 7, 2.5, 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    },

    drawDevilHorn(ctx, x, y, dir) {
      ctx.fillStyle = '#ffd76b';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 4 * dir, y + 4);
      ctx.quadraticCurveTo(x + 14 * dir, y - 6, x + 12 * dir, y - 20);
      ctx.quadraticCurveTo(x + 4 * dir, y - 8, x + 3 * dir, y + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },

    /**
     * 4 Distinct Devil Laughing Animations for Death Popup
     * variation: 0 | 1 | 2 | 3
     */
    drawDevilLaugh(ctx, w, h, time, variation = 0) {
      const v = ((variation % 4) + 4) % 4;
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      const cx = w * 0.5;
      const cy = h * 0.56;
      ctx.translate(cx, cy);

      if (v === 0) {
        // VARIATION 0: Belly Laugh Bounce (clutches belly, bouncing hard!)
        const bounce = Math.abs(Math.sin(time * 11)) * 11;
        ctx.translate(0, -bounce);
        ctx.rotate(Math.sin(time * 5.5) * 0.08);
        this.drawFullDevilBody(ctx, time, {
          eyeMode: 'laughSquint',
          mouthOpen: 12 + Math.sin(time * 20) * 4,
          leftArmAngle: 0.9 + Math.sin(time * 16) * 0.2,
          rightArmAngle: -0.9 - Math.sin(time * 16) * 0.2,
          flames: false
        });
      } else if (v === 1) {
        // VARIATION 1: Point & Cackle (leans forward pointing finger + laugh tears!)
        const shakeX = Math.sin(time * 24) * 2.5;
        ctx.translate(shakeX, Math.sin(time * 12) * 4);
        this.drawFullDevilBody(ctx, time, {
          eyeMode: 'tearLaugh',
          mouthOpen: 14 + Math.cos(time * 18) * 3,
          leftArmAngle: 0.5,
          rightArmAngle: -1.8 + Math.sin(time * 14) * 0.15,
          pointing: true
        });
      } else if (v === 2) {
        // VARIATION 2: Infernal Floating Roar (levitates with fire aura & glowing eyes!)
        const hover = Math.sin(time * 5) * 8;
        ctx.translate(0, hover - 6);
        ctx.rotate(Math.sin(time * 7) * 0.14);
        this.drawFullDevilBody(ctx, time, {
          eyeMode: 'glowing',
          mouthOpen: 16 + Math.sin(time * 24) * 4,
          leftArmAngle: -2.2 + Math.sin(time * 12) * 0.3,
          rightArmAngle: 2.2 - Math.sin(time * 12) * 0.3,
          flames: true
        });
      } else {
        // VARIATION 3: Hip-Tap & Tongue-Out Mock (taps hip rhythmically + sticks tongue out!)
        const sway = Math.sin(time * 8) * 6;
        ctx.translate(sway, -Math.abs(Math.sin(time * 10)) * 5);
        this.drawFullDevilBody(ctx, time, {
          eyeMode: 'winkMock',
          mouthOpen: 10,
          tongue: true,
          leftArmAngle: 0.7 + Math.sin(time * 15) * 0.35, // hip tap
          rightArmAngle: -1.4 + Math.sin(time * 10) * 0.35 // wagging finger
        });
      }

      ctx.restore();
    },

    drawFullDevilBody(ctx, time, cfg) {
      // Optional infernal fire ring
      if (cfg.flames) {
        for (let i = 0; i < 8; i++) {
          const ang = time * 4 + i * (Math.PI / 4);
          const fx = Math.cos(ang) * 52;
          const fy = Math.sin(ang) * 38;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 100, 20, 0.7)' : 'rgba(255, 220, 60, 0.7)';
          ctx.beginPath();
          ctx.arc(fx, fy, 7 + Math.sin(time * 10 + i) * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Whipping Devil Tail
      ctx.strokeStyle = '#b5142b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, 28);
      ctx.quadraticCurveTo(44, 24 + Math.sin(time * 10) * 12, 48, 4 + Math.cos(time * 10) * 8);
      ctx.stroke();
      ctx.fillStyle = '#ff384c';
      ctx.beginPath();
      ctx.moveTo(48, 4 + Math.cos(time * 10) * 8);
      ctx.lineTo(42, -3 + Math.cos(time * 10) * 8);
      ctx.lineTo(54, -2 + Math.cos(time * 10) * 8);
      ctx.closePath();
      ctx.fill();

      // Body
      ctx.fillStyle = '#c8162f';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-24, 10, 48, 36, 14);
      ctx.fill();
      ctx.stroke();

      // Left & Right Arms
      [
        { x: -24, ang: cfg.leftArmAngle, point: false },
        { x: 24, ang: cfg.rightArmAngle, point: cfg.pointing }
      ].forEach((arm) => {
        ctx.save();
        ctx.translate(arm.x, 18);
        ctx.rotate(arm.ang);
        ctx.fillStyle = '#e0243d';
        ctx.strokeStyle = '#24050c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-4.5, 0, 9, 24, 4);
        ctx.fill();
        ctx.stroke();
        if (arm.point) {
          ctx.fillStyle = '#ff5266';
          ctx.beginPath();
          ctx.arc(0, 26, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      });

      // Head
      const grad = ctx.createRadialGradient(-6, -24, 5, 0, -16, 32);
      grad.addColorStop(0, '#ff5966');
      grad.addColorStop(1, '#a30c22');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -16, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horns
      this.drawDevilHorn(ctx, -16, -37, -1);
      this.drawDevilHorn(ctx, 16, -37, 1);

      // Eyes
      [-10, 10].forEach((ex, idx) => {
        if (cfg.eyeMode === 'laughSquint' || cfg.eyeMode === 'tearLaugh' || (cfg.eyeMode === 'winkMock' && idx === 1)) {
          ctx.strokeStyle = '#24050c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          if (idx === 0) {
            ctx.moveTo(ex - 5, -23);
            ctx.lineTo(ex + 3, -19);
            ctx.lineTo(ex - 5, -15);
          } else {
            ctx.moveTo(ex + 5, -23);
            ctx.lineTo(ex - 3, -19);
            ctx.lineTo(ex + 5, -15);
          }
          ctx.stroke();

          if (cfg.eyeMode === 'tearLaugh') {
            ctx.fillStyle = '#70e0ff';
            ctx.beginPath();
            ctx.arc(ex + (idx === 0 ? -7 : 7), -12 + Math.abs(Math.sin(time * 8)) * 4, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = cfg.eyeMode === 'glowing' ? '#fff480' : '#ffe866';
          ctx.strokeStyle = '#24050c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(ex, -19, 6.5, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = cfg.eyeMode === 'glowing' ? '#ff2a00' : '#1c0207';
          ctx.beginPath();
          ctx.arc(ex, -19, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Laughing Mouth
      ctx.fillStyle = '#2b030b';
      ctx.strokeStyle = '#24050c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, -2, 14, Math.max(4, cfg.mouthOpen * 0.75), 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fangs
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(-6, 4);
      ctx.lineTo(-3, -2);
      ctx.moveTo(3, -2);
      ctx.lineTo(6, 4);
      ctx.lineTo(9, -2);
      ctx.fill();

      // Wiggling Tongue
      if (cfg.tongue) {
        ctx.fillStyle = '#ff7ca8';
        ctx.beginPath();
        ctx.ellipse(Math.sin(time * 18) * 3, 7, 5.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  };

  global.CharacterRenderer = CharacterRenderer;
})(window);

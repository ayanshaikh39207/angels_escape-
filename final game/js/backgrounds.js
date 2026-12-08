(function (global) {
  'use strict';

  class BackgroundRenderer {
    constructor() {
      this.particles = [];
      this.lastStageId = -1;
    }

    initParticles(stage, width, height) {
      this.lastStageId = stage.id;
      this.particles = [];
      const count = 42;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: 1.5 + Math.random() * 3.5,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 24,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.3 + Math.random() * 0.6
        });
      }
    }

    updateAndDraw(ctx, stage, camX, width, height, time, dt) {
      if (this.lastStageId !== stage.id || this.particles.length === 0) {
        this.initParticles(stage, width, height);
      }

      // Layer 0: Gradient Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, stage.skyTop);
      skyGrad.addColorStop(1, stage.skyBot);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Layer 0.5: Stars / Celestial Backdrop (Parallax 0.05)
      this.drawCelestial(ctx, stage, camX * 0.05, width, height, time);

      // Layer 1: Far Silhouettes (Parallax 0.16)
      this.drawSilhouetteLayer(ctx, stage, stage.farColor, camX * 0.16, width, height, 0.58, 1);

      // Atmospheric Fog Band 1
      ctx.fillStyle = stage.fogColor;
      ctx.fillRect(0, height * 0.52, width, height * 0.25);

      // Layer 2: Mid Silhouettes (Parallax 0.34)
      this.drawSilhouetteLayer(ctx, stage, stage.midColor, camX * 0.34, width, height, 0.72, 2);

      // Layer 3: Near Foreground Framing Silhouettes (Parallax 0.58)
      this.drawSilhouetteLayer(ctx, stage, stage.nearColor, camX * 0.58, width, height, 0.86, 3);

      // Animated Environmental Particles
      this.drawParticles(ctx, stage, camX, width, height, time, dt);
    }

    drawCelestial(ctx, stage, shiftX, width, height, time) {
      const cx = width * 0.75 - (shiftX % (width * 0.4));
      const cy = height * 0.22;

      ctx.save();
      // Subtle twinkling background stars for night/cosmic stages
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 173 + stage.id * 59 - shiftX * 0.4) % width + width) % width;
        const sy = (i * 89 + stage.id * 37) % (height * 0.55);
        const tw = 0.6 + 0.4 * Math.sin(time * 2.5 + i);
        ctx.globalAlpha = 0.2 + tw * 0.45;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;

      switch (stage.celestial) {
        case 'moon':
        case 'bloodmoon':
        case 'sporemoon': {
          const color = stage.celestial === 'bloodmoon' ? '#ff2a3c' :
                        stage.celestial === 'sporemoon' ? '#b8ff5c' : '#eef5ff';
          const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 90);
          glow.addColorStop(0, color);
          glow.addColorStop(0.35, color + '55');
          glow.addColorStop(1, 'transparent');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 90, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(cx, cy, 34, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'crescent': {
          ctx.fillStyle = '#fff3c4';
          ctx.beginPath();
          ctx.arc(cx, cy, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stage.skyTop;
          ctx.beginPath();
          ctx.arc(cx + 12, cy - 6, 26, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'eclipse': {
          ctx.fillStyle = stage.accent;
          ctx.beginPath();
          ctx.arc(cx, cy, 38, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0c0314';
          ctx.beginPath();
          ctx.arc(cx, cy, 32, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'aurora': {
          for (let a = 0; a < 3; a++) {
            const grad = ctx.createLinearGradient(0, height * 0.08, 0, height * 0.42);
            grad.addColorStop(0, 'transparent');
            grad.addColorStop(0.5, a % 2 === 0 ? 'rgba(92, 255, 224, 0.22)' : 'rgba(130, 170, 255, 0.18)');
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, height * 0.28);
            for (let x = 0; x <= width; x += 40) {
              const y = height * (0.16 + a * 0.06) + Math.sin(x * 0.012 + time * 1.1 + a) * 24;
              ctx.lineTo(x, y);
            }
            ctx.lineTo(width, height * 0.45);
            ctx.lineTo(0, height * 0.45);
            ctx.closePath();
            ctx.fill();
          }
          break;
        }
        case 'brokenhalo': {
          ctx.strokeStyle = 'rgba(255, 232, 130, 0.65)';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 56, 18, -0.15, 0.2, Math.PI * 1.65);
          ctx.stroke();
          break;
        }
        case 'vortex':
        case 'apocalypse': {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(time * 0.35);
          for (let r = 18; r <= 78; r += 16) {
            ctx.strokeStyle = stage.accent + '66';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 1.45);
            ctx.stroke();
          }
          ctx.restore();
          break;
        }
        case 'stainedglass': {
          ctx.save();
          ctx.translate(cx, cy + 12);
          ctx.fillStyle = 'rgba(255, 195, 70, 0.18)';
          ctx.beginPath();
          ctx.arc(0, 0, 48, Math.PI, 0);
          ctx.lineTo(48, 55);
          ctx.lineTo(-48, 55);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 220, 120, 0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
          break;
        }
        default: {
          // Sunhell / volcano / demonring / amber / chains
          const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 80);
          g.addColorStop(0, stage.accent + 'aa');
          g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, 80, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = stage.accent;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }

      ctx.restore();
    }

    drawSilhouetteLayer(ctx, stage, color, scrollX, width, height, baseRatio, depth) {
      const span = 180;
      const startTile = Math.floor(scrollX / span) - 1;
      const endTile = Math.ceil((scrollX + width) / span) + 1;
      const baseY = height * baseRatio;

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, height);

      for (let tile = startTile; tile <= endTile; tile++) {
        const x0 = tile * span - scrollX;
        const hSeed = Math.abs(Math.sin(tile * 12.9898 + stage.id * 78.233 + depth * 19));
        const hVar = 32 + hSeed * (depth === 1 ? 85 : depth === 2 ? 64 : 46);

        switch (stage.silhouette) {
          case 'graves':
          case 'mausoleum': {
            ctx.lineTo(x0, baseY);
            ctx.lineTo(x0 + 25, baseY);
            ctx.lineTo(x0 + 25, baseY - hVar * 0.55);
            ctx.arc(x0 + 44, baseY - hVar * 0.55, 19, Math.PI, 0, false);
            ctx.lineTo(x0 + 63, baseY);
            // Cross or pillar
            ctx.lineTo(x0 + 110, baseY);
            ctx.lineTo(x0 + 115, baseY - hVar * 0.75);
            ctx.lineTo(x0 + 135, baseY - hVar * 0.75);
            ctx.lineTo(x0 + 140, baseY);
            ctx.lineTo(x0 + span, baseY);
            break;
          }
          case 'trees': {
            ctx.lineTo(x0, baseY);
            ctx.lineTo(x0 + 35, baseY);
            ctx.lineTo(x0 + 60, baseY - hVar);
            ctx.lineTo(x0 + 85, baseY);
            ctx.lineTo(x0 + 120, baseY - hVar * 0.8);
            ctx.lineTo(x0 + 150, baseY);
            ctx.lineTo(x0 + span, baseY);
            break;
          }
          case 'castles':
          case 'fortress':
          case 'cathedral':
          case 'temples': {
            ctx.lineTo(x0, baseY);
            ctx.lineTo(x0 + 18, baseY - hVar * 0.7);
            ctx.lineTo(x0 + 32, baseY - hVar * 0.7);
            ctx.lineTo(x0 + 32, baseY - hVar * 0.55);
            ctx.lineTo(x0 + 52, baseY - hVar * 0.55);
            ctx.lineTo(x0 + 52, baseY - hVar * 0.75);
            ctx.lineTo(x0 + 78, baseY - hVar * 0.95);
            ctx.lineTo(x0 + 104, baseY - hVar * 0.75);
            ctx.lineTo(x0 + 104, baseY - hVar * 0.45);
            ctx.lineTo(x0 + 148, baseY - hVar * 0.45);
            ctx.lineTo(x0 + 160, baseY);
            ctx.lineTo(x0 + span, baseY);
            break;
          }
          case 'pillars':
          case 'ribs': {
            ctx.lineTo(x0, baseY);
            ctx.lineTo(x0 + 30, baseY);
            ctx.lineTo(x0 + 34, baseY - hVar);
            ctx.lineTo(x0 + 58, baseY - hVar * 0.86);
            ctx.lineTo(x0 + 62, baseY);
            ctx.lineTo(x0 + 115, baseY);
            ctx.lineTo(x0 + 125, baseY - hVar * 0.62);
            ctx.lineTo(x0 + 145, baseY - hVar * 0.52);
            ctx.lineTo(x0 + 150, baseY);
            ctx.lineTo(x0 + span, baseY);
            break;
          }
          case 'crystals':
          case 'glaciers':
          case 'spikesbg': {
            ctx.lineTo(x0, baseY);
            ctx.lineTo(x0 + 40, baseY - hVar);
            ctx.lineTo(x0 + 72, baseY - hVar * 0.25);
            ctx.lineTo(x0 + 108, baseY - hVar * 0.85);
            ctx.lineTo(x0 + 145, baseY - hVar * 0.2);
            ctx.lineTo(x0 + span, baseY);
            break;
          }
          default: {
            // Crags / peaks / hills / cavern / village
            ctx.lineTo(x0, baseY - hVar * 0.2);
            ctx.lineTo(x0 + 55, baseY - hVar * 0.85);
            ctx.lineTo(x0 + 115, baseY - hVar * 0.35);
            ctx.lineTo(x0 + span, baseY - hVar * 0.2);
            break;
          }
        }
      }

      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    }

    drawParticles(ctx, stage, camX, width, height, time, dt) {
      ctx.save();
      for (const p of this.particles) {
        if (stage.particle === 'embers' || stage.particle === 'sparks' || stage.particle === 'lanterns') {
          p.y -= (24 + p.r * 7) * dt;
          p.x += Math.sin(time * 2 + p.phase) * 18 * dt;
        } else if (stage.particle === 'snow' || stage.particle === 'sand' || stage.particle === 'rainred') {
          p.y += (stage.particle === 'rainred' ? 180 : 38 + p.r * 9) * dt;
          p.x += (stage.particle === 'sand' ? 55 : Math.sin(time * 1.5 + p.phase) * 16) * dt;
        } else if (stage.particle === 'bats') {
          p.x -= (48 + p.r * 10) * dt;
          p.y += Math.sin(time * 5 + p.phase) * 24 * dt;
        } else {
          p.x += p.vx * dt;
          p.y += Math.sin(time * 1.4 + p.phase) * 14 * dt;
        }

        if (p.y < -15) p.y = height + 10;
        if (p.y > height + 15) p.y = -10;
        if (p.x < -15) p.x = width + 10;
        if (p.x > width + 15) p.x = -10;

        const screenX = ((p.x - camX * 0.45) % width + width) % width;
        ctx.globalAlpha = p.alpha;

        if (stage.particle === 'bats') {
          ctx.fillStyle = '#09030b';
          const flap = Math.sin(time * 14 + p.phase) * 4;
          ctx.beginPath();
          ctx.moveTo(screenX - 7, p.y + flap);
          ctx.quadraticCurveTo(screenX - 3, p.y - 4, screenX, p.y);
          ctx.quadraticCurveTo(screenX + 3, p.y - 4, screenX + 7, p.y + flap);
          ctx.lineTo(screenX, p.y + 3);
          ctx.closePath();
          ctx.fill();
        } else if (stage.particle === 'rainred') {
          ctx.strokeStyle = '#ff4a5a';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(screenX, p.y);
          ctx.lineTo(screenX - 3, p.y + 11);
          ctx.stroke();
        } else if (stage.particle === 'eyes') {
          ctx.fillStyle = '#ff52e5';
          ctx.beginPath();
          ctx.ellipse(screenX, p.y, 4, 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#120214';
          ctx.fillRect(screenX - 0.8, p.y - 2, 1.6, 4);
        } else {
          ctx.fillStyle = stage.particle === 'snow' ? '#e6fbff' :
                          stage.particle === 'golddust' ? '#ffe885' : stage.accent;
          ctx.beginPath();
          ctx.arc(screenX, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  global.BackgroundRenderer = BackgroundRenderer;
})(window);

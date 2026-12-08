(function (global) {
  'use strict';

  const AudioEngine = {
    ctx: null,
    sfxGain: null,
    musicGain: null,
    soundEnabled: true,
    musicEnabled: true,
    currentStage: 1,
    musicTimer: null,
    stepIndex: 0,
    isPlayingMusic: false,

    init() {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.sfxGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain.gain.value = this.soundEnabled ? 0.55 : 0;
        this.musicGain.gain.value = this.musicEnabled ? 0.24 : 0;
        this.sfxGain.connect(this.ctx.destination);
        this.musicGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    unlock() {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    setSoundEnabled(val) {
      this.soundEnabled = Boolean(val);
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.soundEnabled ? 0.55 : 0, this.ctx.currentTime, 0.02);
      }
    },

    setMusicEnabled(val) {
      this.musicEnabled = Boolean(val);
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.24 : 0, this.ctx.currentTime, 0.04);
      }
      if (!this.musicEnabled) {
        this.stopMusic();
      } else if (this.isPlayingMusic) {
        this.startMusic(this.currentStage);
      }
    },

    tone(freq, dur, type = 'sine', startOffset = 0, vol = 0.25, dest = 'sfx', slideTo = null) {
      if (!this.ctx) return;
      if (dest === 'sfx' && !this.soundEnabled) return;
      if (dest === 'music' && !this.musicEnabled) return;

      const t0 = this.ctx.currentTime + startOffset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), t0);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(gain);
      gain.connect(dest === 'music' ? this.musicGain : this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },

    noise(dur, startOffset = 0, vol = 0.2, filterFreq = 900) {
      if (!this.ctx || !this.soundEnabled) return;
      const sampleRate = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sampleRate * dur));
      const buffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;

      const gain = this.ctx.createGain();
      const t0 = this.ctx.currentTime + startOffset;
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(t0);
    },

    playClick() {
      this.unlock();
      this.tone(620, 0.06, 'triangle', 0, 0.22, 'sfx', 880);
    },

    playJump() {
      this.unlock();
      // Airy angelic upward chirp
      this.tone(330, 0.14, 'triangle', 0, 0.28, 'sfx', 680);
      this.tone(520, 0.12, 'sine', 0.02, 0.16, 'sfx', 980);
    },

    playLand() {
      if (!this.ctx || !this.soundEnabled) return;
      this.tone(140, 0.07, 'sine', 0, 0.16, 'sfx', 65);
    },

    playDeath() {
      this.unlock();
      this.noise(0.28, 0, 0.35, 650);
      this.tone(420, 0.18, 'sawtooth', 0, 0.28, 'sfx', 110);
      this.tone(240, 0.28, 'square', 0.08, 0.22, 'sfx', 58);
    },

    playTrap(kind = 'spike') {
      if (!this.ctx || !this.soundEnabled) return;
      if (kind === 'crumble') {
        this.noise(0.18, 0, 0.26, 420);
        this.tone(160, 0.14, 'triangle', 0, 0.2, 'sfx', 75);
      } else if (kind === 'troll') {
        this.tone(480, 0.12, 'sawtooth', 0, 0.18, 'sfx', 720);
      } else {
        // Sharp metallic snap
        this.tone(860, 0.08, 'sawtooth', 0, 0.22, 'sfx', 240);
        this.noise(0.07, 0, 0.18, 1800);
      }
    },

    // 4 distinct creepy & funny Devil laugh sound variations
    playDevilLaugh(variation = 0) {
      this.unlock();
      const v = ((variation % 4) + 4) % 4;
      if (v === 0) {
        // Variation 0: Classic staccato "Mwa-ha-ha-ha!"
        const notes = [290, 260, 235, 210, 185];
        notes.forEach((f, i) => {
          this.tone(f, 0.11, 'sawtooth', i * 0.12, 0.24, 'sfx', f * 0.78);
          this.tone(f * 1.5, 0.09, 'triangle', i * 0.12, 0.12, 'sfx', f * 1.1);
        });
      } else if (v === 1) {
        // Variation 1: High-pitched cackle "He-he-he-heee!"
        const notes = [520, 580, 540, 620, 490];
        notes.forEach((f, i) => {
          this.tone(f, 0.09, 'square', i * 0.095, 0.16, 'sfx', f * 1.15);
        });
        this.tone(680, 0.22, 'sawtooth', 0.48, 0.18, 'sfx', 380);
      } else if (v === 2) {
        // Variation 2: Deep booming demon chuckle "Bwa-ha-haa!"
        const notes = [175, 160, 145, 130];
        notes.forEach((f, i) => {
          this.tone(f, 0.15, 'sawtooth', i * 0.15, 0.28, 'sfx', f * 0.72);
          this.tone(f * 0.5, 0.15, 'triangle', i * 0.15, 0.22, 'sfx', f * 0.42);
        });
      } else {
        // Variation 3: Mocking snicker & teasing trill
        const notes = [360, 420, 350, 450, 320, 480];
        notes.forEach((f, i) => {
          this.tone(f, 0.08, 'triangle', i * 0.085, 0.24, 'sfx', f * 0.85);
        });
      }
    },

    playVictory() {
      this.unlock();
      // Magical Angelic harp/bell arpeggio + sparkle chord
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => {
        this.tone(f, 0.35, 'triangle', i * 0.075, 0.24, 'sfx');
        this.tone(f * 2, 0.28, 'sine', i * 0.075 + 0.02, 0.1, 'sfx');
      });
      this.tone(1046.5, 0.65, 'sine', 0.45, 0.24, 'sfx');
      this.tone(1318.5, 0.65, 'sine', 0.47, 0.18, 'sfx');
      this.tone(1567.98, 0.65, 'triangle', 0.49, 0.16, 'sfx');
    },

    // Different atmospheric music parameters per stage (1..20)
    getStageMusicProfile(stageNum) {
      const scales = [
        [220, 261.63, 293.66, 329.63, 392.0, 440],     // Minor pentatonic (Haunted)
        [196, 220, 233.08, 293.66, 311.13, 392],       // Harmonic dark (Forest/Hell)
        [164.81, 185, 220, 246.94, 277.18, 329.63],    // Phrygian fire
        [246.94, 293.66, 329.63, 369.99, 440, 493.88], // Mysterious dungeon
        [146.83, 174.61, 196, 207.65, 261.63, 293.66]  // Deep abyssal
      ];
      const idx = (stageNum - 1) % scales.length;
      const tempoMs = Math.max(190, 320 - Math.floor((stageNum - 1) / 3) * 18);
      const leadTypes = ['triangle', 'sine', 'sawtooth', 'square', 'triangle'];
      const bassTypes = ['sine', 'triangle', 'sawtooth', 'triangle', 'sine'];
      return {
        scale: scales[idx],
        tempoMs,
        leadType: leadTypes[(stageNum - 1) % leadTypes.length],
        bassType: bassTypes[(stageNum - 1) % bassTypes.length],
        seed: stageNum * 7
      };
    },

    startMusic(stageNum = 1) {
      this.currentStage = stageNum;
      this.isPlayingMusic = true;
      this.stopMusicTimerOnly();
      if (!this.musicEnabled) return;
      this.unlock();

      const profile = this.getStageMusicProfile(stageNum);
      this.stepIndex = 0;

      const tick = () => {
        if (!this.isPlayingMusic || !this.musicEnabled) return;
        if (!this.ctx || this.ctx.state !== 'running') return;

        const step = this.stepIndex++;
        const s = profile.scale;
        // Deterministic stage melody pattern
        const melIdx = (step * 3 + (profile.seed % 5) + (step % 4 === 0 ? 1 : 0)) % s.length;
        const bassIdx = (Math.floor(step / 2) + profile.seed) % 3;

        if (step % 2 === 0) {
          this.tone(s[bassIdx] * 0.5, (profile.tempoMs / 1000) * 1.6, profile.bassType, 0, 0.16, 'music');
        }
        if (step % 3 !== 2) {
          const octave = step % 8 === 0 ? 1.5 : 1;
          this.tone(s[melIdx] * octave, (profile.tempoMs / 1000) * 0.85, profile.leadType, 0, 0.09, 'music');
        }
        if (step % 4 === 0) {
          this.tone(s[(melIdx + 2) % s.length], (profile.tempoMs / 1000) * 1.4, 'sine', 0, 0.06, 'music');
        }
      };

      tick();
      this.musicTimer = global.setInterval(tick, profile.tempoMs);
    },

    stopMusicTimerOnly() {
      if (this.musicTimer) {
        global.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    },

    stopMusic() {
      this.isPlayingMusic = false;
      this.stopMusicTimerOnly();
    }
  };

  global.AudioEngine = AudioEngine;
})(window);

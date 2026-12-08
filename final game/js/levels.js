(function (global) {
  'use strict';

  const WORLD_HEIGHT = 540;
  const GROUND_Y = 436;

  // Deterministic PRNG per level so every level is 100% consistent across runs/saves
  function makeRng(seed) {
    let s = (seed * 2654435761) >>> 0;
    return function () {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) % 100000) / 100000;
    };
  }

  function createLevelObject(stageNum, levelNum) {
    const globalIdx = (stageNum - 1) * 5 + (levelNum - 1); // 0..99
    const levelNumber = globalIdx + 1; // 1..100
    const rng = makeRng(levelNumber * 977 + stageNum * 131 + levelNum * 17);

    const platforms = [];
    const hazards = [];

    // Safe starting platform
    const startW = levelNumber <= 5 ? 210 : 165;
    platforms.push({ id: 'p_start', x: 0, y: GROUND_Y, w: startW, h: 120, kind: 'solid' });
    const spawn = { x: 56, y: GROUND_Y - 46 };

    let cursorX = startW;
    let cursorY = GROUND_Y;

    // Determine difficulty tier strictly matching specification
    // 1-10: Easy tutorials & basic obstacles
    // 11-25: Moving platforms, spikes, small pits
    // 26-50: Hidden traps, falling platforms, surprise obstacles
    // 51-75: Complex traps, disappearing floors, moving hazards
    // 76-100: Extremely challenging combinations & unpredictable obstacles
    let tier = 1;
    if (levelNumber <= 10) tier = 1;
    else if (levelNumber <= 25) tier = 2;
    else if (levelNumber <= 50) tier = 3;
    else if (levelNumber <= 75) tier = 4;
    else tier = 5;

    // Number of segments grows with difficulty (4 to 7)
    const segCount = tier === 1 ? 4 : tier === 2 ? 5 : tier === 3 ? 5 + (levelNum % 2) : 6 + (levelNum % 2);

    // Choose unique segment recipe per level using globalIdx permutations
    const tierPools = {
      1: ['flatSpike', 'smallPit', 'lowStep', 'doubleHop', 'stairUp', 'stairDown', 'wideGap', 'twinSpikes'],
      2: ['moveH', 'moveV', 'spikePit', 'stepSpikes', 'moveAndSpike', 'narrowPillars', 'highLedge'],
      3: ['fakeBridge', 'fallingSteps', 'hiddenPop', 'crusherHall', 'trollGap', 'fallingOverPit', 'hiddenAndMove'],
      4: ['disappearRun', 'sawCorridor', 'disappearSteps', 'doubleCrusher', 'hiddenSawCombo', 'movingSawLeap', 'fakeAndDisappear'],
      5: ['hellGauntlet', 'trollBridge', 'sawElevator', 'crusherMaze', 'blinkSpikeLeap', 'chaosSteps', 'finalTrial']
    };

    const pool = tierPools[tier];
    const usedCombo = [];

    // Helper to clamp Y within comfortable camera/screen bounds
    const clampY = (y) => Math.max(210, Math.min(448, Math.round(y)));

    for (let s = 0; s < segCount; s++) {
      // Pick distinct segment type using levelNumber + s offset so every level has a unique sequence
      const segIdx = (levelNumber * 3 + s * 5 + Math.floor(rng() * pool.length)) % pool.length;
      const segType = pool[segIdx];
      usedCombo.push(segType);

      // Small level-specific variations so even repeated segment names differ in dimensions/heights
      const deltaY = Math.round((rng() - 0.5) * 44);
      const nextY = clampY(cursorY + deltaY);
      const pid = `s${s}_`;

      switch (segType) {
        /* ===== TIER 1 (Levels 1-10) ===== */
        case 'flatSpike': {
          const w = 220 + Math.round(rng() * 60);
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 140, kind: 'solid' });
          if (levelNumber > 1) {
            hazards.push({
              id: pid + 'sp',
              kind: 'spike',
              x: cursorX + Math.round(w * 0.45),
              y: cursorY - 18,
              w: 36,
              h: 18,
              dir: 'up'
            });
          }
          cursorX += w;
          break;
        }
        case 'smallPit': {
          const gap = 64 + Math.round(rng() * 34);
          const w = 140 + Math.round(rng() * 50);
          cursorX += gap;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 140, kind: 'solid' });
          cursorX += w;
          break;
        }
        case 'lowStep': {
          const gap = 46 + Math.round(rng() * 24);
          const stepY = clampY(cursorY - (48 + Math.round(rng() * 24)));
          const w = 135 + Math.round(rng() * 45);
          cursorX += gap;
          platforms.push({ id: pid + 'p', x: cursorX, y: stepY, w, h: 160, kind: 'solid' });
          cursorX += w;
          cursorY = stepY;
          break;
        }
        case 'doubleHop': {
          const g1 = 68 + Math.round(rng() * 24);
          const g2 = 72 + Math.round(rng() * 26);
          cursorX += g1;
          platforms.push({ id: pid + 'a', x: cursorX, y: cursorY, w: 96, h: 150, kind: 'solid' });
          cursorX += 96 + g2;
          platforms.push({ id: pid + 'b', x: cursorX, y: nextY, w: 120, h: 150, kind: 'solid' });
          cursorX += 120;
          cursorY = nextY;
          break;
        }
        case 'stairUp': {
          const y1 = clampY(cursorY - 46);
          const y2 = clampY(y1 - 46);
          cursorX += 42;
          platforms.push({ id: pid + 'a', x: cursorX, y: y1, w: 105, h: 160, kind: 'solid' });
          cursorX += 105 + 48;
          platforms.push({ id: pid + 'b', x: cursorX, y: y2, w: 125, h: 180, kind: 'solid' });
          cursorX += 125;
          cursorY = y2;
          break;
        }
        case 'stairDown': {
          const y1 = clampY(cursorY + 42);
          cursorX += 68;
          platforms.push({ id: pid + 'a', x: cursorX, y: y1, w: 135, h: 150, kind: 'solid' });
          if (levelNumber >= 4) {
            hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 58, y: y1 - 18, w: 32, h: 18, dir: 'up' });
          }
          cursorX += 135;
          cursorY = y1;
          break;
        }
        case 'wideGap': {
          const gap = 95 + Math.round(rng() * 25);
          cursorX += gap;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w: 145, h: 150, kind: 'solid' });
          cursorX += 145;
          break;
        }
        case 'twinSpikes': {
          const w = 270;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 150, kind: 'solid' });
          hazards.push({ id: pid + 's1', kind: 'spike', x: cursorX + 55, y: cursorY - 18, w: 32, h: 18, dir: 'up' });
          hazards.push({ id: pid + 's2', kind: 'spike', x: cursorX + 175, y: cursorY - 18, w: 32, h: 18, dir: 'up' });
          cursorX += w;
          break;
        }

        /* ===== TIER 2 (Levels 11-25) ===== */
        case 'moveH': {
          cursorX += 68;
          const travel = 95 + Math.round(rng() * 35);
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: cursorY,
            w: 96,
            h: 24,
            kind: 'moving',
            dx: travel,
            dy: 0,
            speed: 1.5 + rng() * 0.6,
            phase: rng() * Math.PI * 2
          });
          cursorX += 96 + travel + 64;
          platforms.push({ id: pid + 'land', x: cursorX, y: nextY, w: 120, h: 150, kind: 'solid' });
          cursorX += 120;
          cursorY = nextY;
          break;
        }
        case 'moveV': {
          cursorX += 64;
          const upY = clampY(cursorY - 65);
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: cursorY,
            w: 96,
            h: 24,
            kind: 'moving',
            dx: 0,
            dy: upY - cursorY,
            speed: 1.7 + rng() * 0.5,
            phase: rng() * Math.PI
          });
          cursorX += 96 + 64;
          platforms.push({ id: pid + 'land', x: cursorX, y: upY, w: 125, h: 170, kind: 'solid' });
          cursorX += 125;
          cursorY = upY;
          break;
        }
        case 'spikePit': {
          cursorX += 64;
          platforms.push({ id: pid + 'a', x: cursorX, y: cursorY, w: 155, h: 150, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 58, y: cursorY - 18, w: 40, h: 18, dir: 'up' });
          cursorX += 155 + 78;
          platforms.push({ id: pid + 'b', x: cursorX, y: nextY, w: 115, h: 150, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'stepSpikes': {
          const y1 = clampY(cursorY - 56);
          cursorX += 56;
          platforms.push({ id: pid + 'a', x: cursorX, y: y1, w: 145, h: 170, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 56, y: y1 - 18, w: 32, h: 18, dir: 'up' });
          cursorX += 145 + 64;
          platforms.push({ id: pid + 'b', x: cursorX, y: cursorY, w: 120, h: 150, kind: 'solid' });
          cursorX += 120;
          break;
        }
        case 'moveAndSpike': {
          const w = 180;
          platforms.push({ id: pid + 'a', x: cursorX, y: cursorY, w, h: 150, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 74, y: cursorY - 18, w: 36, h: 18, dir: 'up' });
          cursorX += w + 64;
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: clampY(cursorY - 20),
            w: 92,
            h: 24,
            kind: 'moving',
            dx: 90,
            dy: 0,
            speed: 1.9,
            phase: 0
          });
          cursorX += 92 + 90 + 60;
          platforms.push({ id: pid + 'b', x: cursorX, y: nextY, w: 120, h: 150, kind: 'solid' });
          cursorX += 120;
          cursorY = nextY;
          break;
        }
        case 'narrowPillars': {
          for (let k = 0; k < 3; k++) {
            cursorX += 72 + Math.round(rng() * 18);
            const py = clampY(cursorY + (k === 1 ? -46 : 0));
            platforms.push({ id: pid + 'p' + k, x: cursorX, y: py, w: 72, h: 180, kind: 'solid' });
            cursorX += 72;
          }
          cursorX += 68;
          platforms.push({ id: pid + 'end', x: cursorX, y: cursorY, w: 110, h: 150, kind: 'solid' });
          cursorX += 110;
          break;
        }
        case 'highLedge': {
          const hY = clampY(cursorY - 76);
          cursorX += 54;
          platforms.push({ id: pid + 'a', x: cursorX, y: hY, w: 125, h: 190, kind: 'solid' });
          cursorX += 125 + 88;
          platforms.push({ id: pid + 'b', x: cursorX, y: nextY, w: 130, h: 150, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 44, y: nextY - 18, w: 32, h: 18, dir: 'up' });
          cursorX += 130;
          cursorY = nextY;
          break;
        }

        /* ===== TIER 3 (Levels 26-50) ===== */
        case 'fakeBridge': {
          // One safe ledge, one fake floor bait in the middle (jumpable!), safe ledge after
          cursorX += 40;
          platforms.push({ id: pid + 'safe1', x: cursorX, y: cursorY, w: 86, h: 160, kind: 'solid' });
          cursorX += 86 + 12;
          platforms.push({ id: pid + 'fake', x: cursorX, y: cursorY, w: 74, h: 24, kind: 'fake' });
          cursorX += 74 + 12;
          platforms.push({ id: pid + 'safe2', x: cursorX, y: cursorY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          break;
        }
        case 'fallingSteps': {
          for (let k = 0; k < 2; k++) {
            cursorX += 64;
            const fy = clampY(cursorY - k * 34);
            platforms.push({ id: pid + 'f' + k, x: cursorX, y: fy, w: 84, h: 24, kind: 'falling', delay: 0.34 });
            cursorX += 84;
          }
          cursorX += 64;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 120, h: 160, kind: 'solid' });
          cursorX += 120;
          cursorY = nextY;
          break;
        }
        case 'hiddenPop': {
          const w = 235;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 102,
            y: cursorY - 20,
            w: 36,
            h: 20,
            dir: 'up',
            triggerDist: 78
          });
          cursorX += w;
          break;
        }
        case 'crusherHall': {
          const w = 230;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'cr',
            kind: 'crusher',
            x: cursorX + 95,
            y: cursorY - 140,
            w: 44,
            h: 46,
            dropDist: 94,
            triggerDist: 95
          });
          cursorX += w;
          break;
        }
        case 'trollGap': {
          // Safe jump, but hidden spike near landing edge that pops up to surprise!
          cursorX += 78;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w: 170, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 76,
            y: cursorY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 70
          });
          cursorX += 170;
          break;
        }
        case 'fallingOverPit': {
          cursorX += 68;
          platforms.push({ id: pid + 'f1', x: cursorX, y: cursorY, w: 78, h: 24, kind: 'falling', delay: 0.3 });
          cursorX += 78 + 76;
          platforms.push({ id: pid + 'f2', x: cursorX, y: clampY(cursorY - 32), w: 78, h: 24, kind: 'falling', delay: 0.3 });
          cursorX += 78 + 68;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'hiddenAndMove': {
          platforms.push({ id: pid + 'a', x: cursorX, y: cursorY, w: 150, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 64,
            y: cursorY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 75
          });
          cursorX += 150 + 62;
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: cursorY,
            w: 88,
            h: 24,
            kind: 'moving',
            dx: 85,
            dy: -25,
            speed: 2.0,
            phase: 0.5
          });
          cursorX += 88 + 85 + 62;
          platforms.push({ id: pid + 'b', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }

        /* ===== TIER 4 (Levels 51-75) ===== */
        case 'disappearRun': {
          cursorX += 62;
          platforms.push({
            id: pid + 'd1',
            x: cursorX,
            y: cursorY,
            w: 86,
            h: 24,
            kind: 'disappear',
            period: 2.4,
            offset: 0,
            duty: 0.58
          });
          cursorX += 86 + 64;
          platforms.push({
            id: pid + 'd2',
            x: cursorX,
            y: cursorY,
            w: 86,
            h: 24,
            kind: 'disappear',
            period: 2.4,
            offset: 1.0,
            duty: 0.58
          });
          cursorX += 86 + 62;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'sawCorridor': {
          const w = 240;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'saw',
            kind: 'saw',
            x: cursorX + 120,
            y: cursorY - 22,
            r: 18,
            dx: 70,
            dy: 0,
            speed: 2.6 + rng() * 0.7
          });
          cursorX += w;
          break;
        }
        case 'disappearSteps': {
          const y1 = clampY(cursorY - 45);
          cursorX += 64;
          platforms.push({
            id: pid + 'd1',
            x: cursorX,
            y: y1,
            w: 88,
            h: 24,
            kind: 'disappear',
            period: 2.2,
            offset: 0.2,
            duty: 0.6
          });
          cursorX += 88 + 68;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 130, h: 160, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 52, y: nextY - 18, w: 32, h: 18, dir: 'up' });
          cursorX += 130;
          cursorY = nextY;
          break;
        }
        case 'doubleCrusher': {
          const w = 270;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'c1',
            kind: 'crusher',
            x: cursorX + 70,
            y: cursorY - 145,
            w: 40,
            h: 44,
            dropDist: 100,
            triggerDist: 85
          });
          hazards.push({
            id: pid + 'c2',
            kind: 'crusher',
            x: cursorX + 175,
            y: cursorY - 145,
            w: 40,
            h: 44,
            dropDist: 100,
            triggerDist: 85
          });
          cursorX += w;
          break;
        }
        case 'hiddenSawCombo': {
          const w = 250;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 66,
            y: cursorY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 75
          });
          hazards.push({
            id: pid + 'saw',
            kind: 'saw',
            x: cursorX + 175,
            y: cursorY - 56,
            r: 17,
            dx: 0,
            dy: 40,
            speed: 2.8
          });
          cursorX += w;
          break;
        }
        case 'movingSawLeap': {
          cursorX += 64;
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: cursorY,
            w: 92,
            h: 24,
            kind: 'moving',
            dx: 90,
            dy: 0,
            speed: 2.1,
            phase: 0
          });
          hazards.push({
            id: pid + 'saw',
            kind: 'saw',
            x: cursorX + 95,
            y: cursorY - 68,
            r: 16,
            dx: 0,
            dy: 36,
            speed: 2.4
          });
          cursorX += 92 + 90 + 64;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'fakeAndDisappear': {
          cursorX += 58;
          platforms.push({ id: pid + 'fake', x: cursorX, y: cursorY + 12, w: 58, h: 22, kind: 'fake' });
          platforms.push({
            id: pid + 'real',
            x: cursorX + 18,
            y: clampY(cursorY - 40),
            w: 84,
            h: 24,
            kind: 'disappear',
            period: 2.3,
            offset: 0,
            duty: 0.62
          });
          cursorX += 120 + 62;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }

        /* ===== TIER 5 (Levels 76-100) ===== */
        case 'hellGauntlet': {
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w: 260, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs1',
            kind: 'hiddenSpike',
            x: cursorX + 55,
            y: cursorY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 75
          });
          hazards.push({
            id: pid + 'cr',
            kind: 'crusher',
            x: cursorX + 130,
            y: cursorY - 145,
            w: 40,
            h: 46,
            dropDist: 100,
            triggerDist: 90
          });
          hazards.push({
            id: pid + 'saw',
            kind: 'saw',
            x: cursorX + 210,
            y: cursorY - 22,
            r: 17,
            dx: 28,
            dy: 0,
            speed: 3.1
          });
          cursorX += 260;
          break;
        }
        case 'trollBridge': {
          cursorX += 64;
          platforms.push({ id: pid + 'f1', x: cursorX, y: cursorY, w: 70, h: 24, kind: 'falling', delay: 0.25 });
          cursorX += 70 + 18;
          platforms.push({ id: pid + 'fake', x: cursorX, y: cursorY, w: 54, h: 22, kind: 'fake' });
          cursorX += 54 + 18;
          platforms.push({
            id: pid + 'd1',
            x: cursorX,
            y: clampY(cursorY - 28),
            w: 78,
            h: 24,
            kind: 'disappear',
            period: 2.0,
            offset: 0.3,
            duty: 0.55
          });
          cursorX += 78 + 64;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'sawElevator': {
          cursorX += 66;
          const topY = clampY(cursorY - 72);
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: cursorY,
            w: 86,
            h: 24,
            kind: 'moving',
            dx: 0,
            dy: topY - cursorY,
            speed: 2.2,
            phase: 0
          });
          hazards.push({
            id: pid + 'saw',
            kind: 'saw',
            x: cursorX + 43,
            y: topY - 62,
            r: 17,
            dx: 54,
            dy: 0,
            speed: 2.7
          });
          cursorX += 86 + 68;
          platforms.push({ id: pid + 'end', x: cursorX, y: topY, w: 120, h: 190, kind: 'solid' });
          cursorX += 120;
          cursorY = topY;
          break;
        }
        case 'crusherMaze': {
          const w = 270;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({ id: pid + 'sp', kind: 'spike', x: cursorX + 45, y: cursorY - 18, w: 30, h: 18, dir: 'up' });
          hazards.push({
            id: pid + 'cr',
            kind: 'crusher',
            x: cursorX + 125,
            y: cursorY - 145,
            w: 44,
            h: 46,
            dropDist: 100,
            triggerDist: 92
          });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 205,
            y: cursorY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 74
          });
          cursorX += w;
          break;
        }
        case 'blinkSpikeLeap': {
          cursorX += 64;
          platforms.push({
            id: pid + 'd1',
            x: cursorX,
            y: cursorY,
            w: 94,
            h: 24,
            kind: 'disappear',
            period: 2.1,
            offset: 0,
            duty: 0.56
          });
          cursorX += 94 + 68;
          platforms.push({ id: pid + 'mid', x: cursorX, y: nextY, w: 135, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 54,
            y: nextY - 20,
            w: 32,
            h: 20,
            dir: 'up',
            triggerDist: 75
          });
          cursorX += 135;
          cursorY = nextY;
          break;
        }
        case 'chaosSteps': {
          cursorX += 64;
          platforms.push({ id: pid + 'f1', x: cursorX, y: cursorY, w: 72, h: 24, kind: 'falling', delay: 0.25 });
          cursorX += 72 + 66;
          platforms.push({
            id: pid + 'm',
            x: cursorX,
            y: clampY(cursorY - 34),
            w: 84,
            h: 24,
            kind: 'moving',
            dx: 85,
            dy: 0,
            speed: 2.5,
            phase: 1.2
          });
          cursorX += 84 + 85 + 64;
          platforms.push({ id: pid + 'end', x: cursorX, y: nextY, w: 115, h: 160, kind: 'solid' });
          cursorX += 115;
          cursorY = nextY;
          break;
        }
        case 'finalTrial': {
          const w = 290;
          platforms.push({ id: pid + 'p', x: cursorX, y: cursorY, w, h: 160, kind: 'solid' });
          hazards.push({
            id: pid + 's1',
            kind: 'saw',
            x: cursorX + 95,
            y: cursorY - 22,
            r: 18,
            dx: 45,
            dy: 0,
            speed: 3.2
          });
          hazards.push({
            id: pid + 'hs',
            kind: 'hiddenSpike',
            x: cursorX + 185,
            y: cursorY - 20,
            w: 34,
            h: 20,
            dir: 'up',
            triggerDist: 80
          });
          hazards.push({
            id: pid + 'cr',
            kind: 'crusher',
            x: cursorX + 235,
            y: cursorY - 145,
            w: 38,
            h: 46,
            dropDist: 100,
            triggerDist: 88
          });
          cursorX += w;
          break;
        }
      }
    }

    // Final Goal Platform (always solid & guaranteed reachable)
    cursorX += 66;
    const goalPlatW = tier >= 3 ? 210 : 170;
    platforms.push({ id: 'p_goal', x: cursorX, y: cursorY, w: goalPlatW, h: 180, kind: 'solid' });

    // Troll Gate mechanic in Tiers 3-5 on select levels!
    let trollGoalType = 'none';
    if (tier >= 3 && levelNumber % 3 === 0) {
      trollGoalType = 'hopBack';
    } else if (tier >= 4 && levelNumber % 4 === 1) {
      // A hidden spike right before the goal on a wide enough platform
      hazards.push({
        id: 'goal_troll_sp',
        kind: 'hiddenSpike',
        x: cursorX + 46,
        y: cursorY - 20,
        w: 30,
        h: 20,
        dir: 'up',
        triggerDist: 70
      });
    }

    const goal = {
      x: cursorX + (trollGoalType === 'hopBack' ? 64 : goalPlatW - 74),
      y: cursorY - 68,
      w: 44,
      h: 68,
      trollType: trollGoalType,
      hopOffsetX: 82
    };

    const worldWidth = cursorX + goalPlatW + 120;

    return {
      stage: stageNum,
      level: levelNum,
      globalIndex: globalIdx,
      levelNumber,
      tier,
      worldWidth,
      worldHeight: WORLD_HEIGHT,
      spawn,
      goal,
      platforms,
      hazards,
      signature: usedCombo.join('|') + `@${worldWidth}`
    };
  }

  // Pre-build all 100 levels at startup and ensure uniqueness
  const ALL_LEVELS = [];
  const seenSignatures = new Set();

  for (let s = 1; s <= 20; s++) {
    for (let l = 1; l <= 5; l++) {
      const lvl = createLevelObject(s, l);
      // Guarantee no two levels have identical layout signature
      if (seenSignatures.has(lvl.signature)) {
        // Add deterministic unique extra platform & gap offset if collision occurred
        const lastPlat = lvl.platforms[lvl.platforms.length - 1];
        const extraX = lastPlat.x + lastPlat.w + 68;
        const extraY = Math.max(240, lastPlat.y - 28);
        lvl.platforms.push({ id: 'p_unique_ext', x: extraX, y: extraY, w: 150, h: 180, kind: 'solid' });
        lvl.goal.x = extraX + 82;
        lvl.goal.y = extraY - 68;
        lvl.worldWidth = extraX + 240;
        lvl.signature += `_u${lvl.levelNumber}`;
      }
      seenSignatures.add(lvl.signature);
      ALL_LEVELS.push(lvl);
    }
  }

  function getLevel(stageNum, levelNum) {
    const idx = (stageNum - 1) * 5 + (levelNum - 1);
    return ALL_LEVELS[Math.max(0, Math.min(99, idx))];
  }

  global.LevelCatalog = {
    WORLD_HEIGHT,
    GROUND_Y,
    ALL_LEVELS,
    getLevel
  };
})(window);

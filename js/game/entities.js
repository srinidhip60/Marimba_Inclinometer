/* ============================================================================
   MARIMBA INCLINOMETER — Game Entities & Level Layout Builder
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const C = MI.CONSTANTS;

  function buildBars(level) {
    const count = level.bars.length;
    const usableHalfW = C.BEAM_HALF_WIDTH - 24;
    const totalW = usableHalfW * 2;
    const gap = Math.max(8, 16 - count * 0.6);
    const barW = (totalW - gap * (count - 1)) / count;
    const mutedSet = new Set(level.mutedBars || []);

    return level.bars.map((meta, idx) => {
      const t = count > 1 ? idx / (count - 1) : 0.5;
      const centerX = -usableHalfW + barW / 2 + idx * (barW + gap);
      // Resonator tubes taper gracefully from deep bass (left) to bright treble (right)
      const resonatorLen = 132 - t * 62;

      return {
        index: idx,
        note: meta.note,
        label: meta.label,
        freq: meta.freq,
        x: centerX,
        width: barW,
        height: C.BEAM_HEIGHT,
        resonatorLen,
        muted: mutedSet.has(idx),
        glow: 0,           // 0..1 strike illumination
        depress: 0,        // 0..1 physical bar bounce displacement
        vibrate: 0,        // 0..1 shimmering resonance
        lastHitTime: -10
      };
    });
  }

  function createBall(startX = 0) {
    return {
      x: startX,         // Beam-local X position
      y: 0,              // Height above top surface of marimba bars (0 = touching)
      vx: 0,
      vy: 0,
      rotation: 0,
      grounded: true,
      radius: C.BALL_RADIUS,
      trail: [],
      squash: 0          // Impact squash-and-stretch factor
    };
  }

  function createAngleGate(level, barIndex, stepIndex) {
    if (!level.angleGateEvery || stepIndex === 0) return null;
    if (stepIndex % level.angleGateEvery !== 0) return null;

    // Pick a gentle tilt band biased slightly toward the bar's side
    const count = level.bars.length;
    const norm = count > 1 ? (barIndex / (count - 1)) * 2 - 1 : 0;
    const maxSafe = Math.max(10, level.maxTiltDeg - 8);
    const center = Math.round(
      Math.max(-maxSafe, Math.min(maxSafe, norm * 14 + (stepIndex % 2 === 0 ? 4 : -4)))
    );
    const halfBand = 5.5;
    return {
      minDeg: Math.max(-level.maxTiltDeg + 2, center - halfBand),
      maxDeg: Math.min(level.maxTiltDeg - 2, center + halfBand),
      centerDeg: center,
      holdTime: 0,
      requiredHold: 0.65,
      completed: false
    };
  }

  function createFloatingGem(bars, targetIndex, stepIndex) {
    // Spawn a luminous golden tuning gem on alternate notes for jump rewards
    if (bars.length < 3 || stepIndex % 2 !== 1) return null;
    const candidates = bars.filter((b) => !b.muted && b.index !== targetIndex);
    if (!candidates.length) return null;
    const pick = candidates[(stepIndex * 3 + targetIndex) % candidates.length];
    return {
      x: pick.x,
      y: 86 + (stepIndex % 2) * 18,
      radius: 13,
      phase: Math.random() * Math.PI * 2,
      collected: false
    };
  }

  function getBarAtX(bars, x) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const half = b.width / 2;
      if (x >= b.x - half && x <= b.x + half) {
        return b;
      }
      const d = Math.abs(x - b.x);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return bestDist < 28 ? best : null;
  }

  MI.entities = {
    buildBars,
    createBall,
    createAngleGate,
    createFloatingGem,
    getBarAtX
  };
})(window);

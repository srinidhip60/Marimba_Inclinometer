/* ============================================================================
   MARIMBA INCLINOMETER — Load Distribution, Rail Capacity & Stability Engine
   Computes per-rail load, capacity, utilization, balance percentage (0–100%),
   overload flags, and network stability gating for level completion.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  const STABILITY_THRESHOLD_PCT = 55;
  const OVERLOAD_RATIO = 1.0;
  const CAUTION_RATIO = 0.82;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function computeRailCapacity(rail, level) {
    const levelFactor = level ? 1 - Math.min(0.22, (level.id - 1) * 0.03) : 1;
    const thicknessBonus = ((rail.thickness || 16) / 16) * 24;
    const lengthFactor = clamp((rail.length || 850) / 920, 0.72, 1.15);
    return Math.round((78 + thicknessBonus) * lengthFactor * levelFactor);
  }

  /**
   * Computes live load distribution across the rail network for a given tilt angle.
   */
  function evaluateNetwork(rails, tiltDeg, maxTiltDeg, level, ballX = 0) {
    const safeMax = Math.max(10, Number(maxTiltDeg) || MI.CONSTANTS.DEFAULT_MAX_TILT_DEG);
    const list = Array.isArray(rails) ? rails : [];
    const tiltNorm = clamp((Number(tiltDeg) || 0) / safeMax, -1.25, 1.25);
    const ballNorm = clamp((Number(ballX) || 0) / (MI.CONSTANTS.BEAM_HALF_WIDTH || 420), -1, 1);

    if (list.length === 0) {
      const balancePct = Math.round(clamp(100 - Math.abs(tiltNorm) * 58, 0, 100));
      return {
        balancePct,
        stable: balancePct >= STABILITY_THRESHOLD_PCT,
        overloaded: Math.abs(tiltNorm) > 0.92,
        caution: Math.abs(tiltNorm) > 0.72,
        maxUtilization: Math.abs(tiltNorm),
        overloadedRails: [],
        rails: []
      };
    }

    const totalStageLoad = list.length * (64 + (level ? (level.id - 1) * 3.5 : 0));
    const weights = [];
    let weightSum = 0;

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const slopeSign = r.displayAngleDeg >= 0 ? 1 : -1;
      // Load shifts downhill along rails aligned with current inclinometer tilt
      const tiltAlignment = tiltNorm * slopeSign;
      const ballBias = ballNorm * slopeSign * 0.28;
      const tierWeight = 0.9 + (i / Math.max(1, list.length - 1)) * 0.22;
      const w = Math.max(0.28, tierWeight + tiltAlignment * 0.56 + ballBias);
      weights.push(w);
      weightSum += w;
    }

    const railMetrics = [];
    const overloadedRails = [];
    let maxUtil = 0;
    let utilSum = 0;

    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      const capacity = computeRailCapacity(r, level);
      const load = (weights[i] / weightSum) * totalStageLoad;
      const utilization = load / Math.max(1, capacity);
      const overloaded = utilization > OVERLOAD_RATIO;
      const caution = !overloaded && utilization > CAUTION_RATIO;

      if (overloaded) overloadedRails.push(r.id);
      if (utilization > maxUtil) maxUtil = utilization;
      utilSum += utilization;

      railMetrics.push({
        id: r.id,
        label: r.label,
        load: Math.round(load * 10) / 10,
        capacity,
        utilization: Math.round(utilization * 1000) / 1000,
        overloaded,
        caution
      });
    }

    const meanUtil = utilSum / list.length;
    let variance = 0;
    for (let i = 0; i < railMetrics.length; i++) {
      const diff = railMetrics[i].utilization - meanUtil;
      variance += diff * diff;
    }
    const spread = Math.sqrt(variance / list.length);

    // Combine tilt, peak utilization, and load imbalance into a crisp 0–100% balance score
    const tiltPenalty = Math.abs(tiltNorm) * 28;
    const peakPenalty = Math.max(0, maxUtil - 0.65) * 78;
    const spreadPenalty = spread * 46;
    const balancePct = Math.round(clamp(100 - tiltPenalty - peakPenalty - spreadPenalty, 0, 100));

    const overloaded = overloadedRails.length > 0;
    const caution = !overloaded && (maxUtil > CAUTION_RATIO || balancePct < 70);
    const stable = balancePct >= STABILITY_THRESHOLD_PCT && !overloaded;

    return {
      balancePct,
      stable,
      overloaded,
      caution,
      maxUtilization: Math.round(maxUtil * 1000) / 1000,
      overloadedRails,
      rails: railMetrics
    };
  }

  MI.stability = {
    STABILITY_THRESHOLD_PCT,
    OVERLOAD_RATIO,
    CAUTION_RATIO,
    computeRailCapacity,
    evaluateNetwork
  };
})(window);

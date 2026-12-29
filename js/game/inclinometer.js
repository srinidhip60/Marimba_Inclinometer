/* ============================================================================
   MARIMBA INCLINOMETER — Interactive Mallet-Pitch Inclinometer Dial
   Dedicated reusable Canvas component with rotating pointer, graduated degree
   markings, safe angle limit bands, and real-time digital angle readout.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const COLORS = MI.CONSTANTS.COLORS;

  function formatPitch(deg) {
    const rounded = Math.abs(deg) < 0.05 ? 0 : deg;
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded.toFixed(1)}°`;
  }

  function getSafetyStatus(deg, safeLimitDeg) {
    const abs = Math.abs(deg);
    if (abs < 1.2) return { label: 'LEVEL', color: COLORS.tealBright };
    if (abs >= safeLimitDeg * 0.96) return { label: 'LIMIT', color: COLORS.danger };
    if (abs >= safeLimitDeg * 0.8) return { label: 'EDGE', color: COLORS.goldBright };
    return { label: 'SAFE', color: COLORS.tealBright };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  /**
   * Draws a precision rotating mallet-pitch inclinometer widget in pivot-relative coords.
   */
  function drawMalletPitchInclinometer(ctx, options = {}) {
    const tiltDeg = Number(options.tiltDeg) || 0;
    const maxTiltDeg = Number(options.maxTiltDeg) || MI.CONSTANTS.DEFAULT_MAX_TILT_DEG;
    const x = Number(options.x) || 0;
    const y = Number(options.y) || 178;
    const radius = Number(options.radius) || 68;
    const clampedDeg = Math.max(-maxTiltDeg, Math.min(maxTiltDeg, tiltDeg));
    const status = getSafetyStatus(clampedDeg, maxTiltDeg);

    const startRad = Math.PI * 1.12;
    const endRad = Math.PI * 1.88;
    const spanRad = endRad - startRad;

    function degToArcRad(deg) {
      const norm = Math.max(-1, Math.min(1, deg / 35));
      return Math.PI * 1.5 + norm * (spanRad * 0.5);
    }

    ctx.save();
    ctx.translate(x, y);

    // 1. Instrument bezel plate
    const plateGrad = ctx.createLinearGradient(0, -radius - 14, 0, 42);
    plateGrad.addColorStop(0, 'rgba(12, 27, 54, 0.92)');
    plateGrad.addColorStop(1, 'rgba(5, 12, 26, 0.96)');
    ctx.fillStyle = plateGrad;
    roundRect(ctx, -radius - 20, -radius - 14, (radius + 20) * 2, radius + 54, 18);
    ctx.fill();

    ctx.strokeStyle = status.label === 'LIMIT'
      ? 'rgba(239, 111, 108, 0.72)'
      : 'rgba(231, 194, 104, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 2. Outer caution band (-35°..+35°) & highlighted safe angle band (-maxTiltDeg..+maxTiltDeg)
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(239, 111, 108, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4, startRad, endRad);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(25, 203, 197, 0.42)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 4, degToArcRad(-maxTiltDeg), degToArcRad(maxTiltDeg));
    ctx.stroke();

    // Safe limit end-stop pins
    [-maxTiltDeg, maxTiltDeg].forEach((lim) => {
      const a = degToArcRad(lim);
      ctx.fillStyle = COLORS.goldBright;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4), 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Graduated degree ticks & labels
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let deg = -30; deg <= 30; deg += 5) {
      const major = deg % 10 === 0;
      const a = degToArcRad(deg);
      const rIn = major ? radius - 17 : radius - 12;
      const rOut = radius - 8;
      ctx.strokeStyle = deg === 0
        ? COLORS.goldBright
        : major
        ? 'rgba(246, 223, 152, 0.8)'
        : 'rgba(188, 200, 220, 0.45)';
      ctx.lineWidth = deg === 0 ? 2 : major ? 1.4 : 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.stroke();

      if (major && Math.abs(deg) <= 30) {
        const lr = radius - 26;
        ctx.fillStyle = deg === 0 ? COLORS.goldBright : 'rgba(188, 200, 220, 0.72)';
        ctx.fillText(deg === 0 ? '0°' : `${deg > 0 ? '+' : ''}${deg}`, Math.cos(a) * lr, Math.sin(a) * lr);
      }
    }

    // 4. Rotating mallet-pitch pointer needle
    const needleRad = degToArcRad(clampedDeg);
    ctx.save();
    ctx.rotate(needleRad + Math.PI / 2);

    ctx.shadowColor = status.color;
    ctx.shadowBlur = 10;
    ctx.fillStyle = status.color;
    ctx.beginPath();
    ctx.moveTo(0, -(radius - 6));
    ctx.lineTo(-4.2, -10);
    ctx.lineTo(4.2, -10);
    ctx.closePath();
    ctx.fill();

    // Counterweight tail
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(0, 7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Center pivot pin
    ctx.fillStyle = COLORS.goldBright;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#060e1f';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 5. Real-time digital angle readout + safety status
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillStyle = status.color;
    ctx.fillText(formatPitch(clampedDeg), 0, 18);

    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(188, 200, 220, 0.72)';
    ctx.fillText(`PITCH · ${status.label} · ±${maxTiltDeg}°`, 0, 31);

    ctx.restore();
  }

  MI.inclinometer = {
    formatPitch,
    getSafetyStatus,
    drawMalletPitchInclinometer
  };
})(window);

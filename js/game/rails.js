/* ============================================================================
   MARIMBA INCLINOMETER — Interconnected Switchback Marimba Rails
   Reusable rail creation, geometry, positioning, angle marking & Canvas
   drawing functions supporting all 5 core levels (and levels 6–8).
   Coordinate Space: Logical 1280 × 720
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  const RAD_TO_DEG = 180 / Math.PI;
  const DEG_TO_RAD = Math.PI / 180;

  // ---------------- Reusable Geometry & Positioning Helpers ----------------
  function computeAngleDeg(start, end) {
    return Math.atan2(end.y - start.y, end.x - start.x) * RAD_TO_DEG;
  }

  function computeDistance(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Math.hypot(dx, dy);
  }

  function normalizeAngleLabel(deg) {
    // Keep display readable in [-90, +90] even when a switchback rail runs right-to-left
    let d = deg;
    while (d > 90) d -= 180;
    while (d < -90) d += 180;
    const sign = d > 0.05 ? '+' : d < -0.05 ? '−' : '';
    return `${sign}${Math.abs(d).toFixed(1)}°`;
  }

  function createRail(config) {
    const start = { x: Number(config.start.x), y: Number(config.start.y) };
    const end = { x: Number(config.end.x), y: Number(config.end.y) };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const angleRad = Math.atan2(dy, dx);
    const angleDeg = angleRad * RAD_TO_DEG;

    return {
      id: String(config.id),
      levelId: Number(config.levelId) || 1,
      order: Number(config.order) || 0,
      label: config.label || String(config.id),
      start,
      end,
      center: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
      length,
      angleRad,
      angleDeg,
      displayAngleDeg: (() => {
        let d = angleDeg;
        while (d > 90) d -= 180;
        while (d < -90) d += 180;
        return d;
      })(),
      tangent: { x: dx / length, y: dy / length },
      normal: { x: -dy / length, y: dx / length },
      thickness: Number(config.thickness) || 18,
      cornerRadius: Number(config.cornerRadius) || 9,
      accent: config.accent === 'gold' ? 'gold' : 'teal',
      prevId: config.prevId || null,
      nextId: config.nextId || null,
      noteTicks: Number(config.noteTicks) || 6,
      switchbackDir: dx >= 0 ? 'ltr' : 'rtl'
    };
  }

  function buildSwitchbackChain(levelId, waypoints, style = {}) {
    const rails = [];
    const count = Math.max(0, waypoints.length - 1);
    for (let i = 0; i < count; i++) {
      const start = waypoints[i];
      const end = waypoints[i + 1];
      const id = `L${levelId}-R${i + 1}`;
      rails.push(
        createRail({
          id,
          levelId,
          order: i,
          label: `R${i + 1}`,
          start,
          end,
          prevId: i > 0 ? `L${levelId}-R${i}` : null,
          nextId: i < count - 1 ? `L${levelId}-R${i + 2}` : null,
          thickness: style.thickness || 16,
          cornerRadius: style.cornerRadius || 8,
          accent: i % 2 === 0 ? 'teal' : 'gold',
          noteTicks: style.noteTicks || 6
        })
      );
    }
    return rails;
  }

  /**
   * Returns a point along a rail at normalized parameter t (0..1),
   * optionally offset perpendicular to the rail surface.
   */
  function pointOnRail(rail, t = 0.5, normalOffset = 0) {
    const clamped = Math.max(0, Math.min(1, t));
    const bx = rail.start.x + (rail.end.x - rail.start.x) * clamped;
    const by = rail.start.y + (rail.end.y - rail.start.y) * clamped;
    return {
      x: bx + rail.normal.x * normalOffset,
      y: by + rail.normal.y * normalOffset
    };
  }

  /**
   * Computes live rail geometry if rotated around its midpoint by an extra angle delta.
   */
  function getTiltedRailMetrics(rail, extraTiltDeg = 0) {
    const deltaRad = extraTiltDeg * DEG_TO_RAD;
    const totalRad = rail.angleRad + deltaRad;
    const half = rail.length / 2;
    const cos = Math.cos(totalRad);
    const sin = Math.sin(totalRad);

    return {
      start: {
        x: rail.center.x - cos * half,
        y: rail.center.y - sin * half
      },
      end: {
        x: rail.center.x + cos * half,
        y: rail.center.y + sin * half
      },
      center: rail.center,
      length: rail.length,
      angleRad: totalRad,
      angleDeg: totalRad * RAD_TO_DEG,
      displayAngleDeg: rail.displayAngleDeg + extraTiltDeg
    };
  }

  /**
   * Projects an arbitrary logical (px, py) point onto a rail segment.
   */
  function projectPointToRail(rail, px, py) {
    const vx = rail.end.x - rail.start.x;
    const vy = rail.end.y - rail.start.y;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - rail.start.x) * vx + (py - rail.start.y) * vy) / lenSq));
    const qx = rail.start.x + vx * t;
    const qy = rail.start.y + vy * t;
    return {
      t,
      point: { x: qx, y: qy },
      distance: Math.hypot(px - qx, py - qy)
    };
  }

  /**
   * Returns the rail map indexed by unique rail ID for quick lookups.
   */
  function indexRailsById(rails) {
    const map = {};
    for (let i = 0; i < rails.length; i++) {
      map[rails[i].id] = rails[i];
    }
    return map;
  }

  // ---------------- Handcrafted Switchback Layouts for All 5 Levels (+ 6–8) ----------------
  // Every rail strictly resides inside the logical 1280×720 stage with ≥ 72px horizontal
  // margin and clean clearance from the top melody ribbon (y ≈ 52).
  const LEVEL_WAYPOINTS = {
    // Level 1: 3 gentle switchback rails — wide, graceful introduction
    1: {
      style: { thickness: 18, cornerRadius: 9, noteTicks: 6 },
      points: [
        { x: 148, y: 162 },
        { x: 1132, y: 226 },
        { x: 176, y: 318 },
        { x: 1104, y: 404 }
      ]
    },
    // Level 2: 4 steeper interconnected switchback rails — increased balancing challenge
    2: {
      style: { thickness: 16, cornerRadius: 8, noteTicks: 7 },
      points: [
        { x: 1138, y: 128 },
        { x: 142, y: 238 },
        { x: 1126, y: 356 },
        { x: 156, y: 472 },
        { x: 1088, y: 558 }
      ]
    },
    // Level 3: 5 interconnected switchback rails — complex mixed-charge puzzle
    3: {
      style: { thickness: 14, cornerRadius: 7, noteTicks: 8 },
      points: [
        { x: 136, y: 126 },
        { x: 1144, y: 186 },
        { x: 158, y: 266 },
        { x: 1122, y: 350 },
        { x: 170, y: 440 },
        { x: 1102, y: 534 }
      ]
    },
    // Level 4: 6 complex switchback rails — demanding load distribution
    4: {
      style: { thickness: 13, cornerRadius: 6.5, noteTicks: 8 },
      points: [
        { x: 146, y: 122 },
        { x: 1142, y: 176 },
        { x: 138, y: 248 },
        { x: 1126, y: 326 },
        { x: 152, y: 404 },
        { x: 1114, y: 484 },
        { x: 168, y: 556 }
      ]
    },
    // Level 5: 6 tight interconnected switchback rails — grand finale virtuoso zigzag
    5: {
      style: { thickness: 12.5, cornerRadius: 6, noteTicks: 9 },
      points: [
        { x: 134, y: 120 },
        { x: 1146, y: 174 },
        { x: 146, y: 248 },
        { x: 1134, y: 326 },
        { x: 154, y: 404 },
        { x: 1118, y: 484 },
        { x: 172, y: 558 }
      ]
    },
    // Bonus stages 6–8 reuse the same switchback builder seamlessly
    6: {
      style: { thickness: 14, cornerRadius: 7, noteTicks: 8 },
      points: [
        { x: 1140, y: 130 },
        { x: 140, y: 206 },
        { x: 1126, y: 300 },
        { x: 164, y: 398 },
        { x: 1106, y: 500 }
      ]
    },
    7: {
      style: { thickness: 13, cornerRadius: 6.5, noteTicks: 9 },
      points: [
        { x: 134, y: 124 },
        { x: 1146, y: 188 },
        { x: 158, y: 274 },
        { x: 1126, y: 364 },
        { x: 168, y: 454 },
        { x: 1102, y: 540 }
      ]
    },
    8: {
      style: { thickness: 13, cornerRadius: 6.5, noteTicks: 9 },
      points: [
        { x: 1144, y: 122 },
        { x: 136, y: 192 },
        { x: 1130, y: 276 },
        { x: 152, y: 366 },
        { x: 1116, y: 456 },
        { x: 178, y: 546 }
      ]
    }
  };

  function buildLevelRails(levelOrId) {
    const id = typeof levelOrId === 'object' && levelOrId ? levelOrId.id : Number(levelOrId) || 1;
    // Allow custom rail definitions directly on a level object if supplied later
    if (typeof levelOrId === 'object' && levelOrId && Array.isArray(levelOrId.railWaypoints)) {
      return buildSwitchbackChain(id, levelOrId.railWaypoints, levelOrId.railStyle || {});
    }
    const spec = LEVEL_WAYPOINTS[id] || LEVEL_WAYPOINTS[((id - 1) % 5) + 1];
    return buildSwitchbackChain(id, spec.points, spec.style);
  }

  // ---------------- Reusable Canvas Drawing Helpers ----------------
  function drawRoundedCapsulePath(ctx, length, thickness) {
    const hw = length / 2;
    const hh = thickness / 2;
    const r = Math.min(hh, hw);
    ctx.beginPath();
    ctx.moveTo(-hw + r, -hh);
    ctx.lineTo(hw - r, -hh);
    ctx.arc(hw - r, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-hw + r, hh);
    ctx.arc(-hw + r, 0, r, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
  }

  function drawSwitchbackConnectors(ctx, rails, activeIndex, time, pulse) {
    ctx.save();
    for (let i = 0; i < rails.length - 1; i++) {
      const a = rails[i];
      const b = rails[i + 1];
      const isLit = i <= activeIndex;
      const turnDir = a.switchbackDir === 'ltr' ? 1 : -1;

      // Graceful curved rounded outer switchback return arc flanking the shared junction node
      const jx = a.end.x;
      const jy = a.end.y;
      const bulge = 26;
      const midY = jy + (b.tangent.y * 20);

      ctx.save();
      ctx.strokeStyle = isLit
        ? `rgba(94, 242, 232, ${0.42 + pulse * 0.2})`
        : 'rgba(231, 194, 104, 0.22)';
      ctx.lineWidth = isLit ? 3.2 : 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(jx - a.tangent.x * 16, jy - a.tangent.y * 16);
      ctx.quadraticCurveTo(jx + turnDir * bulge, midY, b.start.x + b.tangent.x * 16, b.start.y + b.tangent.y * 16);
      ctx.stroke();

      // Inner crisp gold hairline
      ctx.strokeStyle = isLit
        ? 'rgba(249, 229, 166, 0.65)'
        : 'rgba(231, 194, 104, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawRailBody(ctx, rail, isActive, isCompleted, time, pulse) {
    const isTeal = rail.accent === 'teal';
    const glowColor = isTeal ? 'rgba(94, 242, 232,' : 'rgba(249, 229, 166,';
    const baseOpacity = isActive ? 0.68 : isCompleted ? 0.46 : 0.30;

    ctx.save();
    ctx.translate(rail.center.x, rail.center.y);
    ctx.rotate(rail.angleRad);

    // 1. Soft ambient glow beneath the rail
    if (isActive || isCompleted) {
      ctx.save();
      ctx.shadowColor = isTeal ? '#5ef2e8' : '#e7c268';
      ctx.shadowBlur = isActive ? 18 + pulse * 10 : 8;
      ctx.fillStyle = `${glowColor} ${isActive ? 0.12 : 0.05})`;
      drawRoundedCapsulePath(ctx, rail.length + 10, rail.thickness + 6);
      ctx.fill();
      ctx.restore();
    }

    // 2. Rounded navy-rosewood marimba rail body
    const bodyGrad = ctx.createLinearGradient(0, -rail.thickness / 2, 0, rail.thickness / 2);
    if (isActive) {
      bodyGrad.addColorStop(0, isTeal ? 'rgba(25, 168, 164, 0.62)' : 'rgba(182, 134, 48, 0.62)');
      bodyGrad.addColorStop(0.45, 'rgba(16, 36, 70, 0.72)');
      bodyGrad.addColorStop(1, 'rgba(6, 14, 31, 0.84)');
    } else {
      bodyGrad.addColorStop(0, 'rgba(30, 52, 92, 0.44)');
      bodyGrad.addColorStop(0.5, 'rgba(11, 24, 48, 0.56)');
      bodyGrad.addColorStop(1, 'rgba(5, 11, 24, 0.66)');
    }
    ctx.fillStyle = bodyGrad;
    drawRoundedCapsulePath(ctx, rail.length, rail.thickness);
    ctx.fill();

    // 3. Rounded glowing edge stroke
    ctx.strokeStyle = `${glowColor} ${Math.min(0.95, baseOpacity + (isActive ? pulse * 0.25 : 0))})`;
    ctx.lineWidth = isActive ? 2.0 : 1.25;
    ctx.stroke();

    // 4. Subtle inner highlight sheen + miniature marimba slat ticks
    const innerHalf = rail.length / 2 - rail.cornerRadius - 10;
    ctx.strokeStyle = `rgba(255, 250, 232, ${isActive ? 0.34 : 0.14})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-innerHalf, -rail.thickness * 0.26);
    ctx.lineTo(innerHalf, -rail.thickness * 0.26);
    ctx.stroke();

    // Fret/bar inlay markers dividing each rail into harmonic intervals
    ctx.strokeStyle = isTeal
      ? `rgba(94, 242, 232, ${isActive ? 0.34 : 0.14})`
      : `rgba(231, 194, 104, ${isActive ? 0.38 : 0.15})`;
    ctx.lineWidth = 1.1;
    for (let k = 1; k < rail.noteTicks; k++) {
      const tx = -innerHalf + (k / rail.noteTicks) * (innerHalf * 2);
      ctx.beginPath();
      ctx.moveTo(tx, -rail.thickness * 0.32);
      ctx.lineTo(tx, rail.thickness * 0.32);
      ctx.stroke();
    }

    // 5. Traveling glowing highlight bead along active rail
    if (isActive) {
      const travel = (time * 0.42) % 1;
      const beadX = -innerHalf + travel * (innerHalf * 2);
      const beadGrad = ctx.createRadialGradient(beadX, 0, 1, beadX, 0, 32);
      beadGrad.addColorStop(0, isTeal ? 'rgba(195, 255, 250, 0.72)' : 'rgba(255, 245, 200, 0.72)');
      beadGrad.addColorStop(0.45, `${glowColor} 0.22)`);
      beadGrad.addColorStop(1, `${glowColor} 0)`);
      ctx.fillStyle = beadGrad;
      drawRoundedCapsulePath(ctx, rail.length - 4, rail.thickness - 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawRailAngleMarking(ctx, rail, isActive, extraTiltDeg = 0) {
    // Keep angle & ID marking upright above the rail outer side regardless of LTR/RTL direction
    const tPos = rail.switchbackDir === 'ltr' ? 0.13 : 0.87;
    const upOffset = rail.normal.y < 0 ? 22 : -22;
    const anchor = pointOnRail(rail, tPos, upOffset);
    const labelText = `${rail.label} · ${normalizeAngleLabel(rail.displayAngleDeg + extraTiltDeg)}`;
    const isTeal = rail.accent === 'teal';

    ctx.save();
    ctx.translate(anchor.x, anchor.y);

    // Subtle mini protractor tick arc beside the badge
    ctx.strokeStyle = isActive
      ? (isTeal ? 'rgba(94, 242, 232, 0.58)' : 'rgba(249, 229, 166, 0.58)')
      : 'rgba(231, 194, 104, 0.26)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 14, 18, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Recessed monospace angle pill
    const pillW = 78;
    const pillH = 19;
    const px = -pillW / 2;
    const py = -pillH / 2;

    ctx.fillStyle = isActive ? 'rgba(7, 20, 42, 0.88)' : 'rgba(6, 14, 31, 0.62)';
    ctx.strokeStyle = isActive
      ? (isTeal ? 'rgba(94, 242, 232, 0.68)' : 'rgba(249, 229, 166, 0.68)')
      : 'rgba(231, 194, 104, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 9, py);
    ctx.lineTo(px + pillW - 9, py);
    ctx.arc(px + pillW - 9, py + 9.5, 9.5, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(px + 9, py + pillH);
    ctx.arc(px + 9, py + 9.5, 9.5, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isActive
      ? (isTeal ? '#9efaf4' : '#fcf0c7')
      : 'rgba(188, 200, 220, 0.68)';
    ctx.fillText(labelText, 0, 0.5);

    ctx.restore();
  }

  function drawRailJunctionNode(ctx, point, isActive, isStartOrEnd, time) {
    ctx.save();
    ctx.translate(point.x, point.y);

    const outerR = isStartOrEnd ? 11 : 9.5;
    const pulseR = outerR + (isActive ? 3.5 + Math.sin(time * 4.5) * 1.5 : 0);

    // Subtle halo ring
    ctx.strokeStyle = isActive ? 'rgba(94, 242, 232, 0.55)' : 'rgba(231, 194, 104, 0.28)';
    ctx.lineWidth = isActive ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    // Brass rivet cap
    const grad = ctx.createRadialGradient(-2.5, -2.5, 1, 0, 0, outerR);
    grad.addColorStop(0, '#fcf0c7');
    grad.addColorStop(0.55, isActive ? '#5ef2e8' : '#cfa041');
    grad.addColorStop(1, '#102446');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Inner precision pin dot
    ctx.fillStyle = '#060e1f';
    ctx.beginPath();
    ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawRailNetwork(ctx, rails, options = {}) {
    if (!Array.isArray(rails) || rails.length === 0) return;

    const time = Number(options.time) || 0;
    const pulse = Math.max(0, Math.min(1, options.stagePulse || 0));
    const activeIndex = typeof options.activeIndex === 'number' ? options.activeIndex : 0;
    const alpha = typeof options.alpha === 'number' ? options.alpha : 1;
    const showAngleMarkings = options.showAngleMarkings !== false;
    const extraTiltDeg = Number(options.extraTiltDeg) || 0;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Curved switchback connectors bridging end -> next start
    drawSwitchbackConnectors(ctx, rails, activeIndex, time, pulse);

    // 2. Rounded marimba rail bodies
    for (let i = 0; i < rails.length; i++) {
      const isActive = i === activeIndex;
      const isCompleted = i < activeIndex;
      drawRailBody(ctx, rails[i], isActive, isCompleted, time, pulse);
    }

    // 3. Interconnected brass junction nodes (start, turns, end)
    drawRailJunctionNode(ctx, rails[0].start, activeIndex === 0, true, time);
    for (let i = 0; i < rails.length; i++) {
      const isEnd = i === rails.length - 1;
      const nodeActive = i === activeIndex || i + 1 === activeIndex;
      drawRailJunctionNode(ctx, rails[i].end, nodeActive, isEnd, time);
    }

    // 4. Crisp angle & ID markings
    if (showAngleMarkings) {
      for (let i = 0; i < rails.length; i++) {
        drawRailAngleMarking(ctx, rails[i], i === activeIndex, extraTiltDeg);
      }
    }

    ctx.restore();
  }

  MI.rails = {
    createRail,
    buildSwitchbackChain,
    buildLevelRails,
    indexRailsById,
    pointOnRail,
    getTiltedRailMetrics,
    projectPointToRail,
    normalizeAngleLabel,
    drawRoundedCapsulePath,
    drawSwitchbackConnectors,
    drawRailBody,
    drawRailAngleMarking,
    drawRailJunctionNode,
    drawRailNetwork
  };
})(window);

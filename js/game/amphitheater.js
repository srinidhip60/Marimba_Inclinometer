/* ============================================================================
   MARIMBA INCLINOMETER — Percussion Amphitheater Canvas Backdrop
   Layered architectural arches, sweeping teal/gold stage lighting, curved
   musical staff patterns, harmonic waves, and glowing dust particles.
   Tuned strictly to midnight navy, teal & gold with subtle contrast so the
   marimba and inclinometer remain the unmistakable focal center.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  function createBokehSeeds(count) {
    const out = [];
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random spread for balanced symmetry
      const a = Math.sin(i * 12.9898 + 1.3) * 43758.5453;
      const b = Math.sin(i * 78.233 + 4.7) * 43758.5453;
      const fracA = a - Math.floor(a);
      const fracB = b - Math.floor(b);
      out.push({
        x: fracA,
        y: 0.08 + fracB * 0.78,
        r: 1.4 + (i % 4) * 1.1,
        speedY: 0.004 + (i % 5) * 0.0022,
        driftX: (fracA - 0.5) * 0.016,
        phase: fracB * Math.PI * 2,
        gold: i % 2 === 0,
        bokeh: i < 10
      });
    }
    return out;
  }

  function createStaffNotes(count) {
    const notes = [];
    for (let i = 0; i < count; i++) {
      notes.push({
        tOffset: i / count,
        lineIndex: (i * 3) % 5,
        side: i % 2 === 0 ? -1 : 1,
        hasStem: i % 3 !== 0,
        size: 3.2 + (i % 3) * 0.8
      });
    }
    return notes;
  }

  class AmphitheaterBackdrop {
    constructor() {
      this.particles = createBokehSeeds(38);
      this.staffNotes = createStaffNotes(12);
    }

    draw(ctx, width, height, pivotX, pivotY, scale, elapsed, options = {}) {
      const reducedMotion = Boolean(options.reducedMotion);
      const pulse = Math.max(0, Math.min(1, options.stagePulse || 0));
      const t = reducedMotion ? elapsed * 0.25 : elapsed;

      ctx.save();
      this._drawVaultGradient(ctx, width, height, pivotX, pivotY, scale, t);
      this._drawAcousticRibs(ctx, pivotX, pivotY, scale, t, pulse);
      this._drawMusicalStaffPatterns(ctx, width, height, pivotX, pivotY, scale, t);
      this._drawArchitecturalArches(ctx, width, height, pivotX, pivotY, scale, t, pulse);
      this._drawSideGalleries(ctx, width, height, pivotX, pivotY, scale, pulse);
      this._drawAcousticFloor(ctx, width, height, pivotX, pivotY, scale, t, pulse);
      this._drawHarmonicWaves(ctx, width, height, pivotX, pivotY, scale, t, pulse);
      this._drawStageLighting(ctx, width, height, pivotX, pivotY, scale, t, pulse);
      this._drawAmbientParticles(ctx, width, height, pivotX, t, pulse);
      ctx.restore();
    }

    // 1. Deep Midnight Navy Conservatory Dome
    _drawVaultGradient(ctx, w, h, cx, cy) {
      const dome = ctx.createRadialGradient(cx, cy * 0.62, 30, cx, cy * 0.9, Math.max(w, h) * 0.82);
      dome.addColorStop(0, '#132a52');
      dome.addColorStop(0.36, '#0b1b38');
      dome.addColorStop(0.72, '#061024');
      dome.addColorStop(1, '#030812');
      ctx.fillStyle = dome;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm horizon haze directly behind the amphitheater stage
      const horizon = ctx.createRadialGradient(cx, cy + h * 0.2, 16, cx, cy + h * 0.14, w * 0.44);
      horizon.addColorStop(0, 'rgba(231, 194, 104, 0.085)');
      horizon.addColorStop(0.45, 'rgba(25, 203, 197, 0.06)');
      horizon.addColorStop(1, 'rgba(6, 14, 31, 0)');
      ctx.fillStyle = horizon;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Overhead Acoustic Dome Reflector Ribs
    _drawAcousticRibs(ctx, cx, cy, s, t, pulse) {
      ctx.save();
      ctx.translate(cx, cy);

      // Concentric canopy arcs radiating behind the stage
      const radii = [255, 335, 425, 520, 620];
      for (let i = 0; i < radii.length; i++) {
        const r = radii[i] * s;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(231, 194, 104, ${0.048 + pulse * 0.025})`
          : `rgba(94, 242, 232, ${0.036 + pulse * 0.02})`;
        ctx.lineWidth = i === 0 ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.arc(0, 18 * s, r, Math.PI * 1.06, Math.PI * 1.94);
        ctx.stroke();
      }

      // Subtle radial ceiling struts converging softly behind the pivot
      const count = 9;
      for (let i = 0; i < count; i++) {
        const frac = i / (count - 1);
        const angle = Math.PI * (1.1 + frac * 0.8);
        const alpha = 0.028 + 0.012 * Math.sin(t * 0.9 + i * 0.7) + pulse * 0.018;
        ctx.strokeStyle = `rgba(231, 194, 104, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 205 * s, 18 * s + Math.sin(angle) * 205 * s);
        ctx.lineTo(Math.cos(angle) * 680 * s, 18 * s + Math.sin(angle) * 680 * s);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 3. Sweeping Curved Musical Staffs & Subtle Drifting Note Motifs
    _drawMusicalStaffPatterns(ctx, w, h, cx, cy, s, t) {
      ctx.save();
      const baseY = cy - 110 * s;
      const lineGap = 9.5 * s;

      // Left & right undulating 5-line golden musical staffs arching gracefully across the upper hall
      for (let line = 0; line < 5; line++) {
        const yOff = (line - 2) * lineGap;
        ctx.strokeStyle = line === 2
          ? 'rgba(231, 194, 104, 0.11)'
          : 'rgba(94, 242, 232, 0.065)';
        ctx.lineWidth = line === 2 ? 1.15 : 0.85;
        ctx.beginPath();
        const segs = 36;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const x = u * w;
          const arch = Math.sin(u * Math.PI) * -68 * s;
          const ripple = Math.sin(u * Math.PI * 3 + t * 0.42 + line * 0.18) * 6 * s;
          const y = baseY + arch + ripple + yOff;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Delicate drifting notehead silhouettes gliding gently along the staff arcs
      for (let i = 0; i < this.staffNotes.length; i++) {
        const n = this.staffNotes[i];
        const u = (n.tOffset + t * 0.014) % 1;
        // Fade gracefully near screen edges and keep quieter near dead center behind target beacons
        const edgeFade = Math.sin(u * Math.PI);
        const centerDim = 0.42 + 0.58 * Math.min(1, Math.abs(u - 0.5) * 4.2);
        const alpha = edgeFade * centerDim * 0.18;
        if (alpha < 0.02) continue;

        const x = u * w;
        const arch = Math.sin(u * Math.PI) * -68 * s;
        const ripple = Math.sin(u * Math.PI * 3 + t * 0.42 + n.lineIndex * 0.18) * 6 * s;
        const y = baseY + arch + ripple + (n.lineIndex - 2) * lineGap;

        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(246, 223, 152, ${alpha})`
          : `rgba(94, 242, 232, ${alpha})`;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 1.1;

        ctx.beginPath();
        ctx.ellipse(0, 0, n.size * 1.15 * s, n.size * 0.78 * s, -0.35, 0, Math.PI * 2);
        ctx.fill();

        if (n.hasStem) {
          const dir = n.lineIndex >= 2 ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(n.size * s * (dir === -1 ? 1 : -1), 0);
          ctx.lineTo(n.size * s * (dir === -1 ? 1 : -1), dir * 20 * s);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    }

    // 4. Grand Receding Architectural Amphitheater Arches
    _drawArchitecturalArches(ctx, w, h, cx, cy, s, t, pulse) {
      const tiers = [
        { rx: 575, ry: 345, yOff: 155, stroke: 0.22, fill: 0.18, width: 2.2, teal: false },
        { rx: 485, ry: 292, yOff: 148, stroke: 0.17, fill: 0.14, width: 1.5, teal: true },
        { rx: 398, ry: 242, yOff: 142, stroke: 0.13, fill: 0.1, width: 1.2, teal: false }
      ];

      ctx.save();
      ctx.translate(cx, cy);

      for (let i = 0; i < tiers.length; i++) {
        const tier = tiers[i];
        const rx = tier.rx * s;
        const ry = tier.ry * s;
        const baseY = tier.yOff * s;

        // Subtle dark stone arch spandrel shadow band
        ctx.save();
        ctx.strokeStyle = `rgba(3, 9, 20, ${tier.fill + 0.28})`;
        ctx.lineWidth = (24 - i * 4) * s;
        ctx.beginPath();
        ctx.ellipse(0, baseY, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Luminous metallic inner arch trim (gold & teal alternation)
        const shimmer = 0.03 * Math.sin(t * 1.1 + i * 1.4) + pulse * 0.14;
        ctx.strokeStyle = tier.teal
          ? `rgba(94, 242, 232, ${tier.stroke + shimmer})`
          : `rgba(231, 194, 104, ${tier.stroke + shimmer})`;
        ctx.lineWidth = tier.width;
        ctx.beginPath();
        ctx.ellipse(0, baseY, rx - 10 * s, ry - 10 * s, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Fluted outer rim hairline
        ctx.strokeStyle = `rgba(246, 223, 152, ${tier.stroke * 0.55 + pulse * 0.06})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, baseY, rx + 10 * s, ry + 10 * s, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        // Keystone diamond ornament crowning each arch
        if (i < 2) {
          const ky = baseY - ry;
          const ks = (i === 0 ? 7.5 : 5.5) * s;
          ctx.fillStyle = tier.teal
            ? `rgba(94, 242, 232, ${0.36 + pulse * 0.35})`
            : `rgba(246, 223, 152, ${0.42 + pulse * 0.32})`;
          ctx.beginPath();
          ctx.moveTo(0, ky - ks);
          ctx.lineTo(ks * 0.72, ky);
          ctx.lineTo(0, ky + ks);
          ctx.lineTo(-ks * 0.72, ky);
          ctx.closePath();
          ctx.fill();
        }

        // Subtle repeating voussoir tick marks along the outer arch curve
        const tickCount = 18 - i * 2;
        ctx.strokeStyle = `rgba(231, 194, 104, ${0.09 + pulse * 0.05})`;
        ctx.lineWidth = 1;
        for (let k = 1; k < tickCount; k++) {
          const ang = Math.PI + (k / tickCount) * Math.PI;
          const ix = Math.cos(ang) * (rx - 6 * s);
          const iy = baseY + Math.sin(ang) * (ry - 6 * s);
          const ox = Math.cos(ang) * (rx + 6 * s);
          const oy = baseY + Math.sin(ang) * (ry + 6 * s);
          ctx.beginPath();
          ctx.moveTo(ix, iy);
          ctx.lineTo(ox, oy);
          ctx.stroke();
        }

        ctx.restore();
      }

      ctx.restore();
    }

    // 5. Symmetrical Side Balcony Arches & Columns
    _drawSideGalleries(ctx, w, h, cx, cy, s, pulse) {
      ctx.save();
      const sides = [-1, 1];
      const baseFloorY = cy + 205 * s;

      for (let si = 0; si < sides.length; si++) {
        const dir = sides[si];

        // Three receding arched gallery bays along each wing
        for (let bay = 0; bay < 3; bay++) {
          const bx = cx + dir * (445 + bay * 72) * s;
          const bayW = (46 - bay * 6) * s;
          const bayH = (205 - bay * 20) * s;
          const archR = bayW / 2;
          const topY = baseFloorY - bayH;

          // Recessed warm-navy alcove gradient
          const alcove = ctx.createLinearGradient(bx, topY, bx, baseFloorY);
          alcove.addColorStop(0, `rgba(25, 203, 197, ${0.05 + pulse * 0.035})`);
          alcove.addColorStop(0.55, 'rgba(7, 17, 36, 0.36)');
          alcove.addColorStop(1, 'rgba(231, 194, 104, 0.06)');
          ctx.fillStyle = alcove;

          ctx.beginPath();
          ctx.moveTo(bx - archR, baseFloorY);
          ctx.lineTo(bx - archR, topY + archR);
          ctx.arc(bx, topY + archR, archR, Math.PI, Math.PI * 2);
          ctx.lineTo(bx + archR, baseFloorY);
          ctx.closePath();
          ctx.fill();

          // Delicate gold arch frame line
          ctx.strokeStyle = `rgba(231, 194, 104, ${0.14 - bay * 0.028 + pulse * 0.06})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Tiny glowing sconce pearl inside each bay
          const sy = topY + archR + 28 * s;
          const sconce = ctx.createRadialGradient(bx, sy, 0.5, bx, sy, 14 * s);
          sconce.addColorStop(0, `rgba(249, 229, 166, ${0.34 + pulse * 0.2})`);
          sconce.addColorStop(0.4, `rgba(231, 194, 104, ${0.09 + pulse * 0.06})`);
          sconce.addColorStop(1, 'rgba(231, 194, 104, 0)');
          ctx.fillStyle = sconce;
          ctx.beginPath();
          ctx.arc(bx, sy, 14 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Curved amphitheater parapet line tying left and right galleries together
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.12)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, baseFloorY - 82 * s);
      ctx.quadraticCurveTo(cx, baseFloorY - 22 * s, w, baseFloorY - 82 * s);
      ctx.stroke();

      ctx.restore();
    }

    // 6. Tiered Obsidian Amphitheater Stage Floor & Acoustic Rings
    _drawAcousticFloor(ctx, w, h, cx, cy, s, t, pulse) {
      const floorY = cy + 206 * s;
      ctx.save();

      // Polished dark navy stage apron gradient
      const floorGrad = ctx.createLinearGradient(0, floorY - 22 * s, 0, h);
      floorGrad.addColorStop(0, 'rgba(13, 30, 58, 0.52)');
      floorGrad.addColorStop(0.4, 'rgba(7, 16, 33, 0.78)');
      floorGrad.addColorStop(1, 'rgba(3, 8, 18, 0.94)');
      ctx.fillStyle = floorGrad;
      ctx.beginPath();
      ctx.ellipse(cx, floorY + 128 * s, Math.max(w * 0.62, 620 * s), 165 * s, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Glowing gold/teal rim lip tracing the curved stage front
      ctx.strokeStyle = `rgba(231, 194, 104, ${0.18 + pulse * 0.14})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, floorY + 128 * s, Math.max(w * 0.62, 620 * s), 165 * s, 0, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();

      // Perspective elliptical seating/step rings radiating from the marimba pedestal
      const stepRadii = [190, 290, 410, 540];
      for (let i = 0; i < stepRadii.length; i++) {
        const rx = stepRadii[i] * s;
        const ry = rx * 0.22;
        const wave = 0.018 * Math.sin(t * 1.2 - i * 0.8);
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(94, 242, 232, ${0.065 + wave + pulse * 0.04})`
          : `rgba(231, 194, 104, ${0.055 + wave + pulse * 0.03})`;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 236 * s, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 7. Subtle Dual Harmonic Sine Waves Floating Low Behind the Resonators
    _drawHarmonicWaves(ctx, w, h, cx, cy, s, t, pulse) {
      ctx.save();
      const baseY = cy + 68 * s;

      const waves = [
        { amp: 16 * s, freq: 0.0082, speed: 0.75, color: 'rgba(94, 242, 232,', alpha: 0.075 + pulse * 0.06 },
        { amp: 11 * s, freq: 0.0124, speed: -0.55, color: 'rgba(231, 194, 104,', alpha: 0.062 + pulse * 0.05 }
      ];

      for (let wi = 0; wi < waves.length; wi++) {
        const wv = waves[wi];
        ctx.strokeStyle = `${wv.color} ${wv.alpha})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        const segs = 64;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const x = u * w;
          const env = Math.sin(u * Math.PI);
          const y = baseY + Math.sin(x * wv.freq + t * wv.speed) * wv.amp * env;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Volumetric Concert Stage Lighting Beams (Sweeping Teal & Gold Spotlights)
    _drawStageLighting(ctx, w, h, cx, cy, s, t, pulse) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beams = [
        // Outer teal truss beams
        { fx: cx - 440 * s, fy: -20, tx: cx - 120 * s + Math.sin(t * 0.34) * 95 * s, halfW: 115 * s, rgb: '25, 203, 197', alpha: 0.085 + pulse * 0.035 },
        { fx: cx + 440 * s, fy: -20, tx: cx + 120 * s + Math.sin(t * 0.34 + Math.PI) * 95 * s, halfW: 115 * s, rgb: '25, 203, 197', alpha: 0.085 + pulse * 0.035 },
        // Inner warm gold key beams
        { fx: cx - 190 * s, fy: -20, tx: cx + Math.sin(t * 0.28 + 0.8) * 60 * s, halfW: 135 * s, rgb: '231, 194, 104', alpha: 0.068 + pulse * 0.03 },
        { fx: cx + 190 * s, fy: -20, tx: cx - Math.sin(t * 0.28 + 0.8) * 60 * s, halfW: 135 * s, rgb: '246, 223, 152', alpha: 0.058 + pulse * 0.025 }
      ];

      const endY = Math.min(h, cy + 280 * s);
      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        const grad = ctx.createLinearGradient(b.fx, b.fy, b.tx, endY);
        grad.addColorStop(0, `rgba(${b.rgb}, ${b.alpha * 1.4})`);
        grad.addColorStop(0.55, `rgba(${b.rgb}, ${b.alpha * 0.55})`);
        grad.addColorStop(1, `rgba(${b.rgb}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(b.fx - 12 * s, b.fy);
        ctx.lineTo(b.fx + 12 * s, b.fy);
        ctx.lineTo(b.tx + b.halfW, endY);
        ctx.lineTo(b.tx - b.halfW, endY);
        ctx.closePath();
        ctx.fill();

        // Subtle fixture lens glow at top of beam
        const lens = ctx.createRadialGradient(b.fx, 8 * s, 1, b.fx, 8 * s, 26 * s);
        lens.addColorStop(0, `rgba(${b.rgb}, ${0.38 + pulse * 0.2})`);
        lens.addColorStop(1, `rgba(${b.rgb}, 0)`);
        ctx.fillStyle = lens;
        ctx.beginPath();
        ctx.arc(b.fx, 8 * s, 26 * s, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft central stage backlight halo behind the marimba pivot
      const aura = ctx.createRadialGradient(cx, cy - 10 * s, 10, cx, cy - 10 * s, 280 * s);
      aura.addColorStop(0, `rgba(94, 242, 232, ${0.075 + pulse * 0.06})`);
      aura.addColorStop(0.5, `rgba(231, 194, 104, ${0.03 + pulse * 0.025})`);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy - 10 * s, 280 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 9. Subtle Glowing Dust & Distant Bokeh Particles
    _drawAmbientParticles(ctx, w, h, cx, t, pulse) {
      ctx.save();
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const yNorm = ((p.y - t * p.speedY) % 1 + 1) % 1;
        const xNorm = p.x + Math.sin(t * 0.55 + p.phase) * p.driftX;
        const px = xNorm * w;
        const py = yNorm * h;

        // Brighten slightly inside the center stage light column
        const distCenter = Math.abs(px - cx) / Math.max(1, w * 0.5);
        const litBoost = Math.max(0, 1 - distCenter * 1.15);
        const twinkle = 0.52 + 0.48 * Math.sin(t * 1.6 + p.phase * 2);

        if (p.bokeh) {
          const br = p.r * 5.2;
          const alpha = (0.025 + litBoost * 0.02 + pulse * 0.015) * twinkle;
          const orb = ctx.createRadialGradient(px, py, 0.5, px, py, br);
          orb.addColorStop(0, p.gold ? `rgba(249, 229, 166, ${alpha * 1.6})` : `rgba(94, 242, 232, ${alpha * 1.5})`);
          orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = orb;
          ctx.beginPath();
          ctx.arc(px, py, br, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const alpha = (0.14 + litBoost * 0.24 + pulse * 0.1) * twinkle;
          ctx.fillStyle = p.gold
            ? `rgba(249, 229, 166, ${alpha})`
            : `rgba(94, 242, 232, ${alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  MI.AmphitheaterBackdrop = AmphitheaterBackdrop;
})(window);

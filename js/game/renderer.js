/* ============================================================================
   MARIMBA INCLINOMETER — High-DPI HTML5 Canvas Renderer
   Draws the conservatory backdrop, brass & glass inclinometer, rosewood bars,
   resonator tubes, glowing melody sightlines, gems, and mallet resonance pearl.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const C = MI.CONSTANTS;
  const COLORS = C.COLORS;

  class GameRenderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.logicalWidth = options.logicalWidth || null;
      this.logicalHeight = options.logicalHeight || null;
      this.isLogical = Boolean(this.logicalWidth && this.logicalHeight);
      this.width = this.logicalWidth || 1280;
      this.height = this.logicalHeight || 720;
      this.dpr = 1;
      this.scale = 1;
      this.pivotX = this.width / 2;
      this.pivotY = this.isLogical ? 392 : 390;
      this.amphitheater = MI.AmphitheaterBackdrop ? new MI.AmphitheaterBackdrop() : null;
    }

    resize() {
      this.dpr = Math.min(2, global.devicePixelRatio || 1);

      if (this.isLogical) {
        // Fixed 1280x720 logical coordinate space with crisp DPR backing buffer
        this.width = this.logicalWidth;
        this.height = this.logicalHeight;
        this.canvas.width = Math.round(this.width * this.dpr);
        this.canvas.height = Math.round(this.height * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.scale = 0.98;
        this.pivotX = this.width / 2;
        this.pivotY = 392;
        return;
      }

      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, rect.width || global.innerWidth);
      this.height = Math.max(320, rect.height || global.innerHeight);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Fit full marimba beam & inclinometer gracefully across desktop and mobile
      const scaleX = (this.width * 0.88) / (C.BEAM_HALF_WIDTH * 2.15);
      const scaleY = (this.height * 0.84) / 620;
      this.scale = Math.max(0.4, Math.min(1.18, Math.min(scaleX, scaleY)));
      this.pivotX = this.width / 2;
      this.pivotY = this.height * 0.56;
    }

    beamToScreen(bx, by, tiltRad) {
      const cos = Math.cos(tiltRad);
      const sin = Math.sin(tiltRad);
      // In beam-local coords, +Y points UP above the bar surface
      const wx = bx * cos + by * sin;
      const wy = bx * sin - by * cos;
      return {
        x: this.pivotX + wx * this.scale,
        y: this.pivotY + wy * this.scale
      };
    }

    render(state, particles, settings) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      ctx.save();
      if (this.amphitheater) {
        this.amphitheater.draw(
          ctx,
          w,
          h,
          this.pivotX,
          this.pivotY,
          this.scale,
          state.elapsed,
          {
            reducedMotion: Boolean(settings.reducedMotion),
            stagePulse: state.stagePulse || 0
          }
        );
      } else {
        this._drawBackdrop(ctx, w, h, state.elapsed);
      }
      particles.drawAmbient(ctx, w, h, state.elapsed);

      // Subtle impact screen shake
      if (state.shake > 0.01 && !settings.reducedMotion) {
        const sx = (Math.random() - 0.5) * state.shake * 10;
        const sy = (Math.random() - 0.5) * state.shake * 10;
        ctx.translate(sx, sy);
      }

      // Draw interconnected switchback marimba rails in logical 1280x720 space
      if (MI.rails && Array.isArray(state.rails) && state.rails.length > 0) {
        const isMenuBg = state.mode === 'MENU' || state.mode === 'LEVEL_SELECT' || state.mode === 'menu';
        ctx.save();
        if (!this.isLogical) {
          // Map logical 1280x720 rail coordinates cleanly onto responsive menu canvas
          const rx = w / 1280;
          const ry = h / 720;
          const rs = Math.min(rx, ry);
          ctx.translate((w - 1280 * rs) / 2, (h - 720 * rs) / 2);
          ctx.scale(rs, rs);
        }
        MI.rails.drawRailNetwork(ctx, state.rails, {
          time: state.elapsed,
          stagePulse: state.stagePulse || 0,
          activeIndex: state.activeRailIndex || 0,
          alpha: isMenuBg ? 0.42 : 0.72,
          showAngleMarkings: !isMenuBg,
          extraTiltDeg: isMenuBg ? 0 : state.tiltDeg * 0.12
        });
        if (MI.nodes && Array.isArray(state.nodes) && state.nodes.length > 0) {
          // Highlight target rail during node drag
          if (state.dragNode && state.dragNode.hoverRailId && state.railsById) {
            const hr = state.railsById[state.dragNode.hoverRailId];
            if (hr) {
              ctx.save();
              ctx.translate(hr.center.x, hr.center.y);
              ctx.rotate(hr.angleRad);
              ctx.strokeStyle = state.dragNode.valid ? COLORS.tealBright : COLORS.danger;
              ctx.lineWidth = 4;
              ctx.shadowColor = state.dragNode.valid ? COLORS.tealBright : COLORS.danger;
              ctx.shadowBlur = 18;
              MI.rails.drawRoundedCapsulePath(ctx, hr.length + 14, hr.thickness + 12);
              ctx.stroke();
              ctx.restore();
            }
          }
          MI.nodes.drawNodeNetwork(
            ctx,
            state.nodes,
            state.nodeReport,
            state.elapsed,
            isMenuBg ? 0.45 : 0.88
          );
        }
        ctx.restore();
      }

      // Draw phrase ribbon across upper center during active/result gameplay states
      const isMenuView = state.mode === 'MENU' || state.mode === 'LEVEL_SELECT' || state.mode === 'menu';
      if (state.level && !isMenuView) {
        this._drawPhraseRibbon(ctx, w, state);
        if (state.dampener && typeof state.dampener.draw === 'function') {
          state.dampener.draw(ctx, this.pivotX, 92, 260);
        }
        if (state.level.id === 1 && state.mode === 'GAMEPLAY') {
          ctx.save();
          ctx.font = '600 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(246, 223, 152, 0.85)';
          ctx.fillText(
            'STAGE 1 GUIDE: Tilt (A/D or ←/→) when OFF-BEAT is OPEN · Drag (+/−) nodes · Stay Balanced to Win',
            this.pivotX,
            this.height - 20
          );
          ctx.restore();
        }
      }

      // Transform into world scale centered on pivot
      ctx.save();
      ctx.translate(this.pivotX, this.pivotY);
      ctx.scale(this.scale, this.scale);

      // Stationary brass inclinometer dial & stand behind beam
      this._drawInclinometerDial(ctx, state);
      this._drawPedestalStand(ctx);

      // Rotating marimba cradle
      ctx.save();
      ctx.rotate(state.tiltRad);

      this._drawResonators(ctx, state.bars, state.targetBarIndex, state.elapsed);
      this._drawBeamFrame(ctx, state.elapsed, state.level);
      this._drawBars(ctx, state, settings);
      this._drawTrajectory(ctx, state, settings);
      this._drawGem(ctx, state.gem, state.elapsed);
      this._drawBall(ctx, state);

      ctx.restore(); // End beam rotation

      // Center brass pivot jewel & live degree readout plate
      this._drawPivotHub(ctx, state);

      ctx.restore(); // End world scale

      // Foreground soundwave ripples, sparks & popups in screen space
      particles.drawEffects(ctx);

      // Subtle edge vignette glow when resonance is low
      const isActivePlay = state.mode === 'GAMEPLAY' || state.mode === 'playing';
      if (state.resonance < 32 && isActivePlay) {
        const pulse = 0.22 + 0.14 * Math.sin(state.elapsed * 6);
        const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.65);
        vig.addColorStop(0, 'rgba(239, 111, 108, 0)');
        vig.addColorStop(1, `rgba(180, 48, 56, ${pulse})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    }

    _drawBackdrop(ctx, w, h, time) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.34, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      grad.addColorStop(0, '#122952');
      grad.addColorStop(0.45, '#09152c');
      grad.addColorStop(1, '#040914');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Luminous teal spotlight bloom from top
      const topGlow = ctx.createRadialGradient(w * 0.5, h * 0.1, 10, w * 0.5, h * 0.16, Math.max(w, h) * 0.48);
      topGlow.addColorStop(0, 'rgba(25, 203, 197, 0.16)');
      topGlow.addColorStop(0.55, 'rgba(25, 203, 197, 0.04)');
      topGlow.addColorStop(1, 'rgba(25, 203, 197, 0)');
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, w, h);

      // Architectural concentric compass arcs in the background
      ctx.save();
      ctx.translate(this.pivotX, this.pivotY);
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.055)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, (190 + i * 115) * this.scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Faint radial starlines
      const pulse = 0.04 + 0.015 * Math.sin(time * 0.8);
      ctx.strokeStyle = `rgba(94, 242, 232, ${pulse})`;
      for (let deg = -60; deg <= 60; deg += 30) {
        const rad = ((deg - 90) * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * 180 * this.scale, Math.sin(rad) * 180 * this.scale);
        ctx.lineTo(Math.cos(rad) * 560 * this.scale, Math.sin(rad) * 560 * this.scale);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPhraseRibbon(ctx, w, state) {
      const seq = state.level.sequence;
      const count = seq.length;
      const maxSpan = this.isLogical
        ? Math.min(680, Math.max(220, count * 28))
        : Math.min(w * 0.56, Math.max(180, count * 22));
      const startX = w / 2 - maxSpan / 2;
      const step = count > 1 ? maxSpan / (count - 1) : 0;
      const y = this.isLogical ? 52 : Math.max(82, Math.min(112, this.height * 0.14));

      ctx.save();
      if (this.isLogical) {
        // Subtle recessed phrase track pill centered at top of 1280x720 stage
        ctx.fillStyle = 'rgba(6, 14, 31, 0.56)';
        ctx.strokeStyle = 'rgba(231, 194, 104, 0.24)';
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, startX - 28, y - 20, maxSpan + 56, 40, 20);
        ctx.fill();
        ctx.stroke();
      }
      // Connecting brass hairline
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + maxSpan, y);
      ctx.stroke();

      // Completed progress fill
      if (state.stepIndex > 0) {
        const doneX = startX + Math.min(count - 1, state.stepIndex) * step;
        ctx.strokeStyle = COLORS.tealBright;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(doneX, y);
        ctx.stroke();
      }

      for (let i = 0; i < count; i++) {
        const x = startX + i * step;
        const isDone = i < state.stepIndex;
        const isCurrent = i === state.stepIndex;
        const r = isCurrent ? 7.5 : isDone ? 4.8 : 4;

        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (isDone) {
          ctx.fillStyle = COLORS.gold;
        } else if (isCurrent) {
          const glow = 0.8 + 0.2 * Math.sin(state.elapsed * 7);
          ctx.fillStyle = COLORS.tealBright;
          ctx.shadowColor = COLORS.tealBright;
          ctx.shadowBlur = 14 * glow;
        } else {
          ctx.fillStyle = 'rgba(127, 146, 179, 0.42)';
        }
        ctx.fill();
        ctx.shadowBlur = 0;

        if (isCurrent) {
          // Circular countdown ring around current note dot
          const frac = Math.max(0, state.targetTimer / state.level.targetDuration);
          ctx.strokeStyle = frac < 0.28 ? COLORS.danger : COLORS.goldBright;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 12.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawPedestalStand(ctx) {
      ctx.save();
      // Elegant dark brass pedestal descending beneath the pivot
      const grad = ctx.createLinearGradient(-34, 0, 34, 0);
      grad.addColorStop(0, '#0a1830');
      grad.addColorStop(0.32, '#223659');
      grad.addColorStop(0.5, '#7e6026');
      grad.addColorStop(0.68, '#1b2e4d');
      grad.addColorStop(1, '#071124');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-26, 20);
      ctx.lineTo(26, 20);
      ctx.lineTo(52, 240);
      ctx.lineTo(-52, 240);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(231, 194, 104, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Base plinth
      ctx.fillStyle = '#09152b';
      this._roundRect(ctx, -110, 232, 220, 18, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.4)';
      ctx.stroke();
      ctx.restore();
    }

    _drawInclinometerDial(ctx, state) {
      const maxDeg = (state.level && state.level.maxTiltDeg) || C.DEFAULT_MAX_TILT_DEG;
      const arcR = 268;

      ctx.save();

      // Lower brass inclinometer arc housing
      ctx.beginPath();
      ctx.arc(0, 0, arcR + 18, Math.PI * 0.24, Math.PI * 0.76);
      ctx.strokeStyle = 'rgba(11, 24, 48, 0.78)';
      ctx.lineWidth = 30;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, arcR + 33, Math.PI * 0.24, Math.PI * 0.76);
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, arcR + 3, Math.PI * 0.24, Math.PI * 0.76);
      ctx.strokeStyle = 'rgba(25, 203, 197, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Curved glass spirit-level channel
      const tubeR = arcR + 18;
      ctx.beginPath();
      ctx.arc(0, 0, tubeR, Math.PI / 2 - 0.52, Math.PI / 2 + 0.52);
      ctx.strokeStyle = 'rgba(14, 159, 155, 0.24)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Active Angle Gate target zone (if active)
      if (state.angleGate && !state.angleGate.completed) {
        const g = state.angleGate;
        const a1 = Math.PI / 2 - (g.maxDeg * Math.PI) / 180;
        const a2 = Math.PI / 2 - (g.minDeg * Math.PI) / 180;
        const inZone = state.tiltDeg >= g.minDeg && state.tiltDeg <= g.maxDeg;
        ctx.beginPath();
        ctx.arc(0, 0, tubeR, a1, a2);
        ctx.strokeStyle = inZone ? 'rgba(249, 229, 166, 0.9)' : 'rgba(231, 194, 104, 0.52)';
        ctx.lineWidth = inZone ? 16 : 12;
        ctx.lineCap = 'round';
        ctx.shadowColor = COLORS.goldBright;
        ctx.shadowBlur = inZone ? 16 : 6;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Progress arc inside gate when holding steady
        if (g.holdTime > 0) {
          const frac = Math.min(1, g.holdTime / g.requiredHold);
          ctx.beginPath();
          ctx.arc(0, 0, tubeR - 14, a1, a1 + (a2 - a1) * frac);
          ctx.strokeStyle = COLORS.tealBright;
          ctx.lineWidth = 3.5;
          ctx.stroke();
        }
      }

      // Luminous teal spirit bubble inside the glass channel
      const bubbleAngle = Math.PI / 2 - (state.bubblePos * maxDeg * Math.PI) / 180;
      const bx = Math.cos(bubbleAngle) * tubeR;
      const by = Math.sin(bubbleAngle) * tubeR;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(bubbleAngle - Math.PI / 2);
      const bGrad = ctx.createRadialGradient(-4, -2, 1, 0, 0, 14);
      bGrad.addColorStop(0, '#d8fffb');
      bGrad.addColorStop(0.55, '#5ef2e8');
      bGrad.addColorStop(1, 'rgba(14, 159, 155, 0.25)');
      ctx.fillStyle = bGrad;
      ctx.shadowColor = COLORS.tealBright;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Graduated degree tick marks
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let deg = -35; deg <= 35; deg += 5) {
        const major = deg % 10 === 0;
        const rad = Math.PI / 2 - (deg * Math.PI) / 180;
        const inner = major ? arcR - 12 : arcR - 4;
        const outer = major ? arcR + 1 : arcR + 1;
        ctx.strokeStyle = deg === 0
          ? COLORS.goldBright
          : major
          ? 'rgba(246, 223, 152, 0.72)'
          : 'rgba(94, 242, 232, 0.34)';
        ctx.lineWidth = deg === 0 ? 2.4 : major ? 1.6 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * outer, Math.sin(rad) * outer);
        ctx.stroke();

        if (major && Math.abs(deg) <= 30) {
          const lx = Math.cos(rad) * (arcR - 27);
          const ly = Math.sin(rad) * (arcR - 27);
          ctx.fillStyle = deg === 0 ? COLORS.goldBright : 'rgba(188, 200, 220, 0.72)';
          ctx.fillText(deg === 0 ? '0°' : `${deg > 0 ? '+' : ''}${deg}°`, lx, ly);
        }
      }

      // Upper subtle protractor arc framing the melody space
      ctx.beginPath();
      ctx.arc(0, 0, 290, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.strokeStyle = 'rgba(25, 203, 197, 0.14)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Swinging Brass Plumb Bob Pendulum
      ctx.save();
      ctx.rotate(state.pendulumRad + state.tiltRad);
      ctx.strokeStyle = 'rgba(231, 194, 104, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(0, arcR - 36);
      ctx.stroke();

      // Pointer bob tip
      ctx.fillStyle = COLORS.goldBright;
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, arcR - 14);
      ctx.lineTo(-9, arcR - 34);
      ctx.lineTo(0, arcR - 46);
      ctx.lineTo(9, arcR - 34);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();

      ctx.restore();
    }

    _drawResonators(ctx, bars, targetBarIndex, time) {
      ctx.save();
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const tubeW = Math.max(18, b.width * 0.56);
        const x = b.x - tubeW / 2;
        const y = C.BEAM_HEIGHT * 0.5;
        const isTarget = i === targetBarIndex;
        const glow = b.glow;

        const tubeGrad = ctx.createLinearGradient(x, y, x + tubeW, y);
        if (b.muted) {
          tubeGrad.addColorStop(0, '#1e1017');
          tubeGrad.addColorStop(0.5, '#4c2029');
          tubeGrad.addColorStop(1, '#190c11');
        } else {
          tubeGrad.addColorStop(0, '#0a1930');
          tubeGrad.addColorStop(0.32, glow > 0.05 ? '#1b8584' : '#18345e');
          tubeGrad.addColorStop(0.52, glow > 0.05 ? '#f6df98' : '#735825');
          tubeGrad.addColorStop(0.75, '#13284b');
          tubeGrad.addColorStop(1, '#081326');
        }

        ctx.fillStyle = tubeGrad;
        ctx.beginPath();
        ctx.rect(x, y, tubeW, b.resonatorLen);
        ctx.fill();

        // Rounded bottom brass cap
        ctx.beginPath();
        ctx.ellipse(b.x, y + b.resonatorLen, tubeW / 2, 6, 0, 0, Math.PI * 2);
        ctx.fillStyle = isTarget
          ? `rgba(94, 242, 232, ${0.55 + 0.3 * Math.sin(time * 6)})`
          : b.muted
          ? '#6b2a34'
          : '#9e762a';
        ctx.fill();

        // Subtle acoustic glow inside active tube
        if (glow > 0.02) {
          ctx.fillStyle = `rgba(94, 242, 232, ${glow * 0.38})`;
          ctx.fillRect(x + 2, y, tubeW - 4, b.resonatorLen * 0.92);
        }
      }
      ctx.restore();
    }

    _drawBeamFrame(ctx, time, level) {
      const hw = C.BEAM_HALF_WIDTH;
      ctx.save();

      // Main mahogany/navy-brass cradle rail underneath the marimba bars
      const railGrad = ctx.createLinearGradient(0, -4, 0, 32);
      railGrad.addColorStop(0, '#1f3761');
      railGrad.addColorStop(0.35, '#0e1f3e');
      railGrad.addColorStop(1, '#060d1c');
      ctx.fillStyle = railGrad;
      this._roundRect(ctx, -hw - 8, 2, (hw + 8) * 2, 28, 10);
      ctx.fill();

      ctx.strokeStyle = 'rgba(231, 194, 104, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Sway tide indicator lights on outer frame if level sways
      if (level && level.swayAmp > 0) {
        const tideAlpha = 0.35 + 0.3 * Math.sin(time * level.swaySpeed * 2);
        ctx.strokeStyle = `rgba(94, 242, 232, ${tideAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 14, 26);
        ctx.lineTo(hw - 14, 26);
        ctx.stroke();
      }

      // Left & Right Brass End-Stop Bumpers
      [-hw - 8, hw - 8].forEach((bx, idx) => {
        const bumpGrad = ctx.createLinearGradient(bx, -52, bx + 16, 28);
        bumpGrad.addColorStop(0, '#f9e5a6');
        bumpGrad.addColorStop(0.5, '#c99a3b');
        bumpGrad.addColorStop(1, '#6f4e15');
        ctx.fillStyle = bumpGrad;
        this._roundRect(ctx, bx, -48, 16, 78, 7);
        ctx.fill();

        // Cushion teal rim on inner edge
        ctx.fillStyle = COLORS.tealBright;
        const innerX = idx === 0 ? bx + 13 : bx + 1;
        ctx.fillRect(innerX, -42, 2.5, 42);
      });

      ctx.restore();
    }

    _drawBars(ctx, state, settings) {
      const bars = state.bars;
      const targetIdx = state.targetBarIndex;
      const nextIdx = state.nextBarIndex;

      ctx.save();
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const isTarget = i === targetIdx;
        const isNext = i === nextIdx && nextIdx !== targetIdx;
        const depressY = b.depress * 7;
        const vibY = b.vibrate > 0.01 ? Math.sin(state.elapsed * 58 + i) * b.vibrate * 2.2 : 0;

        const left = b.x - b.width / 2;
        const top = -b.height * 0.5 + depressY + vibY;

        // Luminous pillar halo rising above the target bar
        if (isTarget) {
          const pulse = 0.65 + 0.35 * Math.sin(state.elapsed * 6);
          const pillarGrad = ctx.createLinearGradient(b.x, top - 140, b.x, top);
          pillarGrad.addColorStop(0, 'rgba(94, 242, 232, 0)');
          pillarGrad.addColorStop(1, `rgba(94, 242, 232, ${0.28 * pulse})`);
          ctx.fillStyle = pillarGrad;
          ctx.fillRect(left + 2, top - 140, b.width - 4, 140);

          // Floating chevron target beacon
          const bobY = top - 52 + Math.sin(state.elapsed * 5.2) * 5;
          ctx.save();
          ctx.fillStyle = COLORS.tealBright;
          ctx.shadowColor = COLORS.tealBright;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(b.x, bobY + 11);
          ctx.lineTo(b.x - 10, bobY - 4);
          ctx.lineTo(b.x + 10, bobY - 4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Faint next-note hint dot
        if (isNext && settings.showTrajectory) {
          ctx.fillStyle = 'rgba(231, 194, 104, 0.55)';
          ctx.beginPath();
          ctx.arc(b.x, top - 28, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rosewood Bar Body
        const woodGrad = ctx.createLinearGradient(left, top, left, top + b.height);
        if (b.muted) {
          woodGrad.addColorStop(0, '#6c2b35');
          woodGrad.addColorStop(0.45, '#3b151c');
          woodGrad.addColorStop(1, '#200a0e');
        } else if (isTarget) {
          woodGrad.addColorStop(0, '#1aaea9');
          woodGrad.addColorStop(0.35, '#126470');
          woodGrad.addColorStop(1, '#0c2a44');
        } else {
          woodGrad.addColorStop(0, '#8f4f3c');
          woodGrad.addColorStop(0.38, '#5f2f24');
          woodGrad.addColorStop(1, '#321511');
        }

        ctx.fillStyle = woodGrad;
        if (isTarget || b.glow > 0.08) {
          ctx.shadowColor = isTarget ? COLORS.tealBright : COLORS.goldBright;
          ctx.shadowBlur = Math.max(isTarget ? 18 : 0, b.glow * 24);
        }
        this._roundRect(ctx, left, top, b.width, b.height, 8);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Subtle varnished highlight bevel along top edge
        ctx.fillStyle = isTarget
          ? 'rgba(182, 255, 250, 0.55)'
          : b.muted
          ? 'rgba(239, 111, 108, 0.35)'
          : 'rgba(249, 229, 166, 0.22)';
        this._roundRect(ctx, left + 4, top + 2, b.width - 8, 5, 3);
        ctx.fill();

        // Crosshatch warning stripes for muted/dissonant bars
        if (b.muted) {
          ctx.save();
          ctx.beginPath();
          this._roundRect(ctx, left + 3, top + 3, b.width - 6, b.height - 6, 6);
          ctx.clip();
          ctx.strokeStyle = 'rgba(239, 111, 108, 0.45)';
          ctx.lineWidth = 2;
          for (let sx = left - b.height; sx < left + b.width + b.height; sx += 12) {
            ctx.beginPath();
            ctx.moveTo(sx, top + b.height);
            ctx.lineTo(sx + b.height, top);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Border stroke
        ctx.strokeStyle = isTarget
          ? COLORS.tealBright
          : b.muted
          ? 'rgba(239, 111, 108, 0.75)'
          : b.glow > 0.05
          ? COLORS.goldBright
          : 'rgba(231, 194, 104, 0.42)';
        ctx.lineWidth = isTarget ? 2.4 : 1.3;
        this._roundRect(ctx, left, top, b.width, b.height, 8);
        ctx.stroke();

        // Twin brass mounting eyelet pins
        ctx.fillStyle = COLORS.goldBright;
        ctx.beginPath();
        ctx.arc(b.x, top + 8.5, 2.3, 0, Math.PI * 2);
        ctx.arc(b.x, top + b.height - 6.5, 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Note label printed cleanly in the bar center
        if (settings.showNoteNames && !b.muted) {
          ctx.font = '700 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isTarget ? '#f4fffe' : 'rgba(252, 240, 199, 0.88)';
          ctx.fillText(b.label, b.x, top + b.height * 0.56);
        }

        // Auto-strike charging bar when ball hovers inside target sweet spot
        if (isTarget && state.holdProgress > 0.02) {
          ctx.fillStyle = COLORS.goldBright;
          const fillW = (b.width - 12) * Math.min(1, state.holdProgress);
          this._roundRect(ctx, left + 6, top - 9, fillW, 4, 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawTrajectory(ctx, state, settings) {
      if (!settings.showTrajectory || state.targetBarIndex < 0) return;
      const targetBar = state.bars[state.targetBarIndex];
      if (!targetBar) return;

      const bx = state.ball.x;
      const by = -C.BEAM_HEIGHT * 0.5 - state.ball.y - state.ball.radius;
      const tx = targetBar.x;
      const ty = -C.BEAM_HEIGHT * 0.5 - 10;
      const dist = Math.abs(tx - bx);
      if (dist < targetBar.width * 0.52) return;

      const midX = (bx + tx) / 2;
      const midY = Math.min(by, ty) - Math.min(95, dist * 0.22);

      ctx.save();
      ctx.strokeStyle = 'rgba(94, 242, 232, 0.34)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(midX, midY, tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    _drawGem(ctx, gem, time) {
      if (!gem || gem.collected) return;
      const gx = gem.x;
      const gy = -C.BEAM_HEIGHT * 0.5 - gem.y + Math.sin(time * 3.8 + gem.phase) * 7;

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.sin(time * 2.2) * 0.16);

      // Soft golden halo
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      halo.addColorStop(0, 'rgba(249, 229, 166, 0.65)');
      halo.addColorStop(0.55, 'rgba(231, 194, 104, 0.18)');
      halo.addColorStop(1, 'rgba(231, 194, 104, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      // Faceted diamond tuning gem
      ctx.fillStyle = COLORS.goldBright;
      ctx.strokeStyle = '#fff9df';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.tealBright;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    _drawBall(ctx, state) {
      const ball = state.ball;
      const surfaceY = -C.BEAM_HEIGHT * 0.5;

      // Motion ribbon trail
      if (ball.trail.length > 2) {
        ctx.save();
        for (let i = 1; i < ball.trail.length; i++) {
          const p = ball.trail[i];
          const t = i / ball.trail.length;
          ctx.fillStyle = `rgba(94, 242, 232, ${t * 0.24})`;
          ctx.beginPath();
          ctx.arc(p.x, surfaceY - p.y, ball.radius * t * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Soft contact shadow directly on the bar
      const shadowScale = Math.max(0.35, 1 - ball.y / 140);
      ctx.save();
      ctx.fillStyle = `rgba(2, 6, 15, ${0.52 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(ball.x, surfaceY + 2, ball.radius * 0.92 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Mallet Resonance Pearl
      const cy = surfaceY - ball.y - ball.radius;
      ctx.save();
      ctx.translate(ball.x, cy);

      const scaleX = 1 + ball.squash * 0.6;
      const scaleY = 1 - ball.squash * 0.5;
      ctx.scale(scaleX, scaleY);

      // Ambient gold glow
      ctx.shadowColor = 'rgba(249, 229, 166, 0.72)';
      ctx.shadowBlur = 18;

      const sphereGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, ball.radius);
      sphereGrad.addColorStop(0, '#fffbe8');
      sphereGrad.addColorStop(0.32, '#f9e39b');
      sphereGrad.addColorStop(0.72, '#cfa041');
      sphereGrad.addColorStop(1, '#755115');
      ctx.fillStyle = sphereGrad;
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Rotating equatorial teal inlay ring shows rolling spin
      ctx.rotate(ball.rotation);
      ctx.strokeStyle = 'rgba(25, 203, 197, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius * 0.62, 0.2, Math.PI - 0.2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(11, 24, 48, 0.4)';
      ctx.beginPath();
      ctx.arc(0, 0, ball.radius * 0.62, Math.PI + 0.2, Math.PI * 2 - 0.2);
      ctx.stroke();

      ctx.restore();

      // Static specular gloss highlight
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(ball.x - 5.5, cy - 6.2, 4.4, 2.6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawPivotHub(ctx, state) {
      ctx.save();

      // Central brass medallion
      const hubGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 26);
      hubGrad.addColorStop(0, '#fcf0c7');
      hubGrad.addColorStop(0.45, '#d5a846');
      hubGrad.addColorStop(1, '#6d4e16');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(0, 14, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0a162e';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Inner teal cabochon
      ctx.fillStyle = COLORS.tealBright;
      ctx.shadowColor = COLORS.tealBright;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 14, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Interactive mallet-pitch inclinometer dial below central hub
      const maxDeg = (state.level && state.level.maxTiltDeg) || C.DEFAULT_MAX_TILT_DEG;
      if (MI.inclinometer && typeof MI.inclinometer.drawMalletPitchInclinometer === 'function') {
        MI.inclinometer.drawMalletPitchInclinometer(ctx, {
          tiltDeg: state.tiltDeg,
          maxTiltDeg: maxDeg,
          x: 0,
          y: 178,
          radius: 66
        });
      } else {
        const plateY = 172;
        ctx.fillStyle = 'rgba(6, 14, 31, 0.88)';
        this._roundRect(ctx, -64, plateY - 22, 128, 44, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(231, 194, 104, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const sign = state.tiltDeg > 0.04 ? '+' : '';
        const formatted = `${sign}${state.tiltDeg.toFixed(1)}°`;
        ctx.font = '700 20px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = Math.abs(state.tiltDeg) > maxDeg * 0.88
          ? COLORS.goldBright
          : COLORS.tealBright;
        ctx.fillText(formatted, 0, plateY - 1);

        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(188, 200, 220, 0.68)';
        ctx.fillText('INCLINATION', 0, plateY + 15);
      }

      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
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
  }

  MI.GameRenderer = GameRenderer;
})(window);

/* ============================================================================
   MARIMBA INCLINOMETER — Visual Effects (Soundwave Rings, Sparks & Popups)
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  class ParticleSystem {
    constructor() {
      this.ripples = [];
      this.sparks = [];
      this.popups = [];
      this.motes = [];
      this._initMotes();
    }

    _initMotes() {
      this.motes = [];
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.9 + Math.random() * 2.1,
          speedY: 0.008 + Math.random() * 0.018,
          drift: (Math.random() - 0.5) * 0.012,
          phase: Math.random() * Math.PI * 2,
          isGold: Math.random() > 0.45
        });
      }
    }

    clearTransient() {
      this.ripples.length = 0;
      this.sparks.length = 0;
      this.popups.length = 0;
    }

    spawnRipple(x, y, color, maxRadius = 110, lineWidth = 2.6) {
      this.ripples.push({
        x,
        y,
        r: 12,
        maxRadius,
        color,
        lineWidth,
        alpha: 0.95
      });
    }

    spawnSparks(x, y, color, count = 14, speed = 170) {
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI * Math.random() + (Math.random() - 0.5) * 0.45;
        const mag = speed * (0.35 + Math.random() * 0.85);
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 25,
          life: 0.45 + Math.random() * 0.42,
          maxLife: 0.87,
          r: 1.6 + Math.random() * 2.8,
          color
        });
      }
    }

    spawnPopup(x, y, text, color = '#f9e5a6', size = 16) {
      this.popups.push({
        x,
        y,
        vy: -56,
        text,
        color,
        size,
        life: 0.95,
        maxLife: 0.95
      });
    }

    update(dt, reducedMotion = false) {
      // Ambient drifting motes
      const moteScale = reducedMotion ? 0.25 : 1;
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.y -= m.speedY * dt * moteScale;
        m.x += Math.sin(m.phase) * m.drift * dt * moteScale;
        m.phase += dt * 0.9;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = Math.random();
        }
        if (m.x < -0.02) m.x = 1.02;
        if (m.x > 1.02) m.x = -0.02;
      }

      // Expanding acoustic ripples
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += (rp.maxRadius - rp.r) * Math.min(1, dt * 5.2) + 36 * dt;
        rp.alpha = Math.max(0, 1 - rp.r / rp.maxRadius);
        if (rp.alpha <= 0.02) this.ripples.splice(i, 1);
      }

      // Sparks
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 290 * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      // Floating score/judgment popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.y += p.vy * dt;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) this.popups.splice(i, 1);
      }
    }

    drawAmbient(ctx, w, h, time) {
      ctx.save();
      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        const pulse = 0.25 + 0.28 * Math.sin(time * 1.4 + m.phase);
        ctx.fillStyle = m.isGold
          ? `rgba(246, 223, 152, ${pulse * 0.65})`
          : `rgba(94, 242, 232, ${pulse * 0.55})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawEffects(ctx) {
      ctx.save();

      // Acoustic rings
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = rp.alpha * 0.85;
        ctx.lineWidth = rp.lineWidth;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Sparks
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life / s.maxLife));
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Popups
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < this.popups.length; i++) {
        const p = this.popups[i];
        const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.65)));
        ctx.globalAlpha = alpha;
        ctx.font = `700 ${p.size}px "Cinzel", Georgia, serif`;
        ctx.fillStyle = 'rgba(4, 9, 20, 0.72)';
        ctx.fillText(p.text, p.x, p.y + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }

      ctx.restore();
    }
  }

  MI.ParticleSystem = ParticleSystem;
})(window);

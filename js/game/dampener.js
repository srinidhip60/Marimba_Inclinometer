/* ============================================================================
   MARIMBA INCLINOMETER — Off-Beat Acoustic Dampener & Rhythm Window System
   Uses delta-time (dt) phase tracking with animated rhythm indicators,
   valid off-beat timing windows, rhythm accuracy scoring, and feedback.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const COLORS = MI.CONSTANTS.COLORS;

  class AcousticDampener {
    constructor(options = {}) {
      this.bpm = Number(options.bpm) || 92;
      this.windowHalfWidth = Number(options.windowHalfWidth) || 0.2; // Off-beat center at 0.5 (0.30..0.70 open)
      this.phase = 0; // 0..1 within one beat cycle
      this.hits = 0;
      this.misses = 0;
      this.lastFeedback = '';
      this.feedbackTimer = 0;
      this.lastFeedbackOk = true;
      this.attemptCooldown = 0;
    }

    reset(bpm = 92) {
      this.bpm = bpm;
      this.phase = 0.25;
      this.hits = 0;
      this.misses = 0;
      this.lastFeedback = '';
      this.feedbackTimer = 0;
      this.lastFeedbackOk = true;
      this.attemptCooldown = 0;
    }

    update(dt) {
      const beatsPerSec = this.bpm / 60;
      this.phase = (this.phase + dt * beatsPerSec) % 1;
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      this.attemptCooldown = Math.max(0, this.attemptCooldown - dt);
    }

    isWindowOpen() {
      // Valid off-beat window centered at phase = 0.5
      return Math.abs(this.phase - 0.5) <= this.windowHalfWidth;
    }

    recordAttempt(accepted) {
      if (this.attemptCooldown > 0) return;
      this.attemptCooldown = 0.26;
      if (accepted) {
        this.hits += 1;
        this.lastFeedback = 'ON OFF-BEAT';
        this.lastFeedbackOk = true;
      } else {
        this.misses += 1;
        this.lastFeedback = 'DAMPENED';
        this.lastFeedbackOk = false;
      }
      this.feedbackTimer = 0.65;
    }

    getAccuracyPct() {
      const total = this.hits + this.misses;
      if (total === 0) return 100;
      return Math.round((this.hits / total) * 100);
    }

    draw(ctx, x = 640, y = 96, width = 260) {
      const open = this.isWindowOpen();
      const hw = width / 2;
      const winLeft = x - hw + (0.5 - this.windowHalfWidth) * width;
      const winWidth = this.windowHalfWidth * 2 * width;
      const markerX = x - hw + this.phase * width;

      ctx.save();

      // Track pill
      ctx.fillStyle = 'rgba(6, 14, 31, 0.8)';
      ctx.strokeStyle = open ? 'rgba(94, 242, 232, 0.72)' : 'rgba(231, 194, 104, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x - hw, y - 9, width, 18, 9);
      ctx.fill();
      ctx.stroke();

      // Valid off-beat window highlight
      ctx.fillStyle = open ? 'rgba(94, 242, 232, 0.32)' : 'rgba(25, 203, 197, 0.14)';
      ctx.beginPath();
      ctx.roundRect(winLeft, y - 7, winWidth, 14, 7);
      ctx.fill();

      // Moving beat marker
      ctx.fillStyle = open ? COLORS.tealBright : COLORS.goldBright;
      ctx.shadowColor = open ? COLORS.tealBright : COLORS.gold;
      ctx.shadowBlur = open ? 12 : 4;
      ctx.beginPath();
      ctx.arc(markerX, y, open ? 7 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Accuracy & status label
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = this.feedbackTimer > 0
        ? this.lastFeedback
        : `OFF-BEAT ${this.getAccuracyPct()}% · ${open ? 'OPEN' : 'LOCKED'}`;
      ctx.fillStyle = this.feedbackTimer > 0
        ? (this.lastFeedbackOk ? COLORS.tealBright : COLORS.danger)
        : (open ? COLORS.tealBright : 'rgba(188, 200, 220, 0.78)');
      ctx.fillText(label, x, y + 18);

      ctx.restore();
    }
  }

  MI.AcousticDampener = AcousticDampener;
})(window);

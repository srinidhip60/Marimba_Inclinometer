/* ============================================================================
   MARIMBA INCLINOMETER — Procedural Web Audio Marimba Synthesizer
   Models rosewood bar fundamental + 4th harmonic overtone + soft mallet attack
   + warm resonator delay shimmer.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  class MarimbaAudio {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.delayNode = null;
      this.delayFeedback = null;
      this.volume = 0.78;
      this.musicVolume = 0.45;
      this.sfxEnabled = true;
      this.musicTimer = null;
      this.musicStep = 0;
      this.unlocked = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        // Subtle warm hall delay bus
        this.delayNode = this.ctx.createDelay(0.6);
        this.delayNode.delayTime.value = 0.19;
        this.delayFeedback = this.ctx.createGain();
        this.delayFeedback.gain.value = 0.24;
        const delayFilter = this.ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 1800;

        this.delayNode.connect(delayFilter);
        delayFilter.connect(this.delayFeedback);
        this.delayFeedback.connect(this.delayNode);
        delayFilter.connect(this.masterGain);

        // Soft limiter/compressor for clean chords
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        this.masterGain.connect(comp);
        comp.connect(this.ctx.destination);

        this.unlocked = true;
      } catch (err) {
        this.ctx = null;
      }
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, v));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
      }
    }

    setSfxEnabled(enabled) {
      this.sfxEnabled = Boolean(enabled);
      if (!this.sfxEnabled) {
        this.stopMusic();
      } else if (this.unlocked) {
        this.startMusic();
      }
    }

    setMusicVolume(v) {
      this.musicVolume = Math.max(0, Math.min(1, v));
      if (this.musicVolume <= 0.01) {
        this.stopMusic();
      } else if (this.unlocked && this.sfxEnabled && !this.musicTimer) {
        this.startMusic();
      }
    }

    startMusic() {
      if (this.musicTimer || !this.sfxEnabled || this.musicVolume <= 0.01) return;
      // Original gentle marimba & woodblock pentatonic percussion ostinato
      const pattern = [261.63, 329.63, 392.0, 329.63, 440.0, 392.0, 329.63, 293.66];
      this.musicTimer = global.setInterval(() => {
        if (!this.ctx || !this.sfxEnabled || this.musicVolume <= 0.01) return;
        const f = pattern[this.musicStep % pattern.length];
        this.playBar(f, 0.14 * this.musicVolume, {});
        if (this.musicStep % 2 === 0) {
          this.playRhythmPulse(0.18 * this.musicVolume);
        }
        this.musicStep += 1;
      }, 460);
    }

    stopMusic() {
      if (this.musicTimer) {
        global.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    playRhythmPulse(intensity = 0.25) {
      if (!this.sfxEnabled || !this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.22 * intensity, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    playNodePlace() {
      if (!this.sfxEnabled) return;
      this.playGem();
    }

    playWarning() {
      if (!this.sfxEnabled) return;
      this.playMiss();
    }

    playBar(frequency, intensity = 0.85, options = {}) {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;

      const now = this.ctx.currentTime;
      const gainAmt = Math.max(0.08, Math.min(1, intensity));
      const isPerfect = Boolean(options.perfect);
      const isMutedBar = Boolean(options.muted);

      if (isMutedBar) {
        this._playDampedThud(now, frequency * 0.52);
        return;
      }

      // 1. Fundamental woody body tone (sine)
      const oscFund = this.ctx.createOscillator();
      const gFund = this.ctx.createGain();
      oscFund.type = 'sine';
      oscFund.frequency.setValueAtTime(frequency, now);
      gFund.gain.setValueAtTime(0.0001, now);
      gFund.gain.linearRampToValueAtTime(0.46 * gainAmt, now + 0.006);
      gFund.gain.exponentialRampToValueAtTime(0.0008, now + (isPerfect ? 1.45 : 0.95));
      oscFund.connect(gFund);
      gFund.connect(this.masterGain);
      if (this.delayNode) gFund.connect(this.delayNode);
      oscFund.start(now);
      oscFund.stop(now + 1.55);

      // 2. Signature marimba 4th overtone (double octave)
      const oscOvertone = this.ctx.createOscillator();
      const gOver = this.ctx.createGain();
      oscOvertone.type = 'triangle';
      oscOvertone.frequency.setValueAtTime(frequency * 3.98, now);
      gOver.gain.setValueAtTime(0.0001, now);
      gOver.gain.linearRampToValueAtTime(0.16 * gainAmt, now + 0.003);
      gOver.gain.exponentialRampToValueAtTime(0.0006, now + 0.24);
      oscOvertone.connect(gOver);
      gOver.connect(this.masterGain);
      oscOvertone.start(now);
      oscOvertone.stop(now + 0.28);

      // 3. Soft harmonic shimmer for Perfect strikes (gentle 3rd/5th halo)
      if (isPerfect) {
        const oscHalo = this.ctx.createOscillator();
        const gHalo = this.ctx.createGain();
        oscHalo.type = 'sine';
        oscHalo.frequency.setValueAtTime(frequency * 2.0, now);
        gHalo.gain.setValueAtTime(0.0001, now);
        gHalo.gain.linearRampToValueAtTime(0.11 * gainAmt, now + 0.015);
        gHalo.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);
        oscHalo.connect(gHalo);
        gHalo.connect(this.masterGain);
        if (this.delayNode) gHalo.connect(this.delayNode);
        oscHalo.start(now);
        oscHalo.stop(now + 1.0);
      }

      // 4. Short mallet attack knock (filtered noise burst)
      const bufSize = Math.floor(this.ctx.sampleRate * 0.025);
      const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = Math.min(3400, Math.max(600, frequency * 2.6));
      filter.Q.value = 1.8;
      const gNoise = this.ctx.createGain();
      gNoise.gain.value = 0.2 * gainAmt;
      noise.connect(filter);
      filter.connect(gNoise);
      gNoise.connect(this.masterGain);
      noise.start(now);
    }

    _playDampedThud(now, freq) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(Math.max(85, freq), now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    }

    playGem() {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = [880, 1318.5, 1760];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now + idx * 0.035);
        g.gain.linearRampToValueAtTime(0.09, now + idx * 0.035 + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0005, now + idx * 0.035 + 0.42);
        osc.connect(g);
        g.connect(this.masterGain);
        if (this.delayNode) g.connect(this.delayNode);
        osc.start(now + idx * 0.035);
        osc.stop(now + idx * 0.035 + 0.45);
      });
    }

    playWallBounce(strength = 0.5) {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.08);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14 * Math.min(1, strength), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    playUiClick(high = false) {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(high ? 784 : 523.25, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playMiss() {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.28);
    }

    playVictory() {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chord.forEach((f, i) => {
        setTimeout(() => this.playBar(f, 0.72, { perfect: i >= 4 }), i * 95);
      });
    }

    playDefeat() {
      if (!this.sfxEnabled) return;
      this.unlock();
      if (!this.ctx || !this.masterGain) return;
      const tones = [293.66, 261.63, 220.0];
      tones.forEach((f, i) => {
        setTimeout(() => this.playBar(f, 0.45, {}), i * 160);
      });
    }
  }

  MI.audio = new MarimbaAudio();
})(window);

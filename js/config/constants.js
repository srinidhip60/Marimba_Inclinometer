/* ============================================================================
   MARIMBA INCLINOMETER — Constants & Default Configuration
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  MI.CONSTANTS = {
    STORAGE_KEY: 'marimba_inclinometer_v1',
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    DEFAULT_MAX_TILT_DEG: 28,
    MAX_DT: 0.05,

    // Normalized beam coordinate space (world units centered at pivot 0,0)
    BEAM_HALF_WIDTH: 420,
    BEAM_HEIGHT: 36,
    BALL_RADIUS: 18,
    GRAVITY: 1120,
    JUMP_VELOCITY: 465,
    AUTO_HOP_VELOCITY: 240,
    WALL_BOUNCE: 0.56,
    BAR_RESTITUTION: 0.36,
    ROLL_FRICTION: 0.992,
    AIR_DRAG: 0.996,

    // Timing & Scoring
    AUTO_STRIKE_HOLD: 0.22,   // Seconds resting inside target bar for auto-strike
    PERFECT_BONUS: 180,
    GOOD_BONUS: 100,
    GEM_BONUS: 120,
    ANGLE_GATE_BONUS: 200,
    COMBO_STEP: 0.15,
    MAX_COMBO_MULT: 3.0,

    // Resonance Integrity
    MAX_RESONANCE: 100,
    MISS_PENALTY: 14,
    MUTED_BAR_PENALTY: 16,
    WALL_SLAM_PENALTY: 6,
    WALL_SLAM_SPEED: 540,
    GOOD_HEAL: 3.5,
    PERFECT_HEAL: 6,

    // Default User Settings
    DEFAULT_SETTINGS: {
      masterVolume: 0.78,
      musicVolume: 0.45,
      sfxEnabled: true,
      tiltSensitivity: 1.0,
      controlMode: 'hybrid', // 'hybrid' | 'keyboard' | 'pointer'
      invertTilt: false,
      showNoteNames: true,
      showTrajectory: true,
      reducedMotion: false
    },

    // Palette mirrors CSS tokens for Canvas rendering
    COLORS: {
      navyDeep: '#040914',
      navyBase: '#060e1f',
      navyMid: '#0c1d3b',
      navyLight: '#14305e',
      tealDark: '#0a7a78',
      teal: '#19cbc5',
      tealBright: '#5ef2e8',
      goldDark: '#8c641c',
      gold: '#e7c268',
      goldBright: '#f9e5a6',
      woodTop: '#7c4333',
      woodMid: '#592b21',
      woodDeep: '#351713',
      mutedTop: '#562129',
      mutedDeep: '#260d12',
      danger: '#ef6f6c',
      success: '#4de0b2',
      ivory: '#f5efe0'
    }
  };
})(window);

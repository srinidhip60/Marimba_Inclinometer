/* ============================================================================
   MARIMBA INCLINOMETER — Handcrafted Level Definitions (8 Stages)
   Each level pairs an authentic musical scale with unique tilt challenges.
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  // Note frequency helper (A4 = 440Hz)
  const SEMI = {
    C: -9, 'C#': -8, Db: -8, D: -7, 'D#': -6, Eb: -6, E: -5,
    F: -4, 'F#': -3, Gb: -3, G: -2, 'G#': -1, Ab: -1, A: 0,
    'A#': 1, Bb: 1, B: 2
  };

  function freq(note) {
    const match = /^([A-G][#b]?)(-?\d)$/.exec(note);
    if (!match) return 440;
    const semitone = SEMI[match[1]] + (parseInt(match[2], 10) - 4) * 12;
    return 440 * Math.pow(2, semitone / 12);
  }

  function makeBars(notes) {
    return notes.map((note) => ({
      note,
      label: note.replace(/\d/, ''),
      freq: freq(note)
    }));
  }

  MI.LEVELS = [
    {
      id: 1,
      title: 'Dawn Calibration',
      subtitle: 'C Major Pentatonic',
      description: 'Tutorial stage: 3 rails, 2 charged nodes, gentle balancing, and slow off-beat timing.',
      difficulty: 'Apprentice',
      maxTiltDeg: 22,
      targetDuration: 10.5,
      dampenerBpm: 64,
      dampenerWindow: 0.28,
      swayAmp: 0,
      swaySpeed: 0,
      mutedBars: [],
      angleGateEvery: 0,
      bars: makeBars(['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5']),
      sequence: [0, 2, 4, 3, 5, 4, 2, 0],
      starThresholds: [800, 1250, 1750]
    },
    {
      id: 2,
      title: 'Pendulum Waltz',
      subtitle: 'G Major',
      description: '4 steeper rails, 3 charged nodes, subtle sway, faster off-beat dampener & angle gates.',
      difficulty: 'Apprentice',
      maxTiltDeg: 27,
      targetDuration: 7.4,
      dampenerBpm: 94,
      dampenerWindow: 0.21,
      swayAmp: 0.6,
      swaySpeed: 0.45,
      mutedBars: [],
      angleGateEvery: 3,
      bars: makeBars(['G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'G4', 'A4']),
      sequence: [0, 2, 4, 2, 6, 5, 4, 1, 3, 5, 7, 6, 4, 0],
      starThresholds: [1450, 2250, 3050]
    },
    {
      id: 3,
      title: 'Resonator Drift',
      subtitle: 'A Minor Pentatonic',
      description: '5 rails, 5 mixed-charge nodes, restricted capacity & muted bar hazard. Keep nodes conflict-free.',
      difficulty: 'Adept',
      maxTiltDeg: 28,
      targetDuration: 6.8,
      dampenerBpm: 102,
      dampenerWindow: 0.19,
      swayAmp: 1.0,
      swaySpeed: 0.65,
      mutedBars: [4],
      angleGateEvery: 4,
      bars: makeBars(['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5']),
      sequence: [0, 2, 3, 5, 6, 8, 7, 5, 3, 2, 1, 6, 7, 5, 3, 0],
      starThresholds: [1750, 2700, 3650]
    },
    {
      id: 4,
      title: 'Brass Meridian',
      subtitle: 'F Lydian',
      description: '6 complex switchbacks, 6 nodes, narrow off-beat window & demanding load balance.',
      difficulty: 'Adept',
      maxTiltDeg: 29,
      targetDuration: 6.2,
      dampenerBpm: 112,
      dampenerWindow: 0.15,
      swayAmp: 1.4,
      swaySpeed: 0.85,
      mutedBars: [2, 6],
      angleGateEvery: 3,
      bars: makeBars(['F3', 'G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G4']),
      sequence: [0, 3, 5, 7, 8, 6, 4, 3, 1, 4, 7, 8, 5, 3, 0, 4],
      starThresholds: [1950, 2950, 3950]
    },
    {
      id: 5,
      title: 'Twilight Spirit',
      subtitle: 'D Dorian · Finale',
      description: 'Grand Finale: 6 switchback rails, 7 mixed-charge nodes, advanced balance & rapid off-beat timing.',
      difficulty: 'Grand Finale',
      maxTiltDeg: 31,
      targetDuration: 5.6,
      dampenerBpm: 122,
      dampenerWindow: 0.13,
      swayAmp: 1.9,
      swaySpeed: 1.0,
      mutedBars: [2, 6],
      angleGateEvery: 3,
      bars: makeBars(['D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5']),
      sequence: [0, 3, 4, 7, 8, 5, 4, 1, 0, 4, 8, 7, 5, 3, 1, 4, 7, 8],
      starThresholds: [2200, 3350, 4500]
    },
    {
      id: 6,
      title: 'Oceanic Counterweight',
      subtitle: 'E Minor',
      description: 'A slow harmonic tide sways the brass beam beneath your feet. Compensate with poise.',
      difficulty: 'Virtuoso',
      maxTiltDeg: 30,
      targetDuration: 5.5,
      swayAmp: 2.4,
      swaySpeed: 1.05,
      mutedBars: [3, 5],
      angleGateEvery: 4,
      bars: makeBars(['E3', 'F#3', 'G3', 'A3', 'B3', 'C4', 'D4', 'E4', 'F#4', 'G4']),
      sequence: [0, 2, 4, 7, 9, 8, 6, 4, 2, 0, 4, 6, 9, 7, 4, 2, 1, 7, 9],
      starThresholds: [2450, 3700, 4950]
    },
    {
      id: 7,
      title: 'Gilded Horizon',
      subtitle: 'Bb Major',
      description: 'Wide concert intervals demand daring hops and crisp braking on the outer bars.',
      difficulty: 'Maestro',
      maxTiltDeg: 31,
      targetDuration: 5.1,
      swayAmp: 2.8,
      swaySpeed: 1.25,
      mutedBars: [2, 5, 7],
      angleGateEvery: 3,
      bars: makeBars(['Bb3', 'C4', 'D4', 'Eb4', 'F4', 'G4', 'A4', 'Bb4', 'C5', 'D5']),
      sequence: [0, 4, 8, 9, 6, 4, 1, 3, 6, 9, 8, 4, 0, 3, 6, 8, 9, 6, 4, 0],
      starThresholds: [2700, 4100, 5450]
    },
    {
      id: 8,
      title: 'Nocturne Finale',
      subtitle: 'D Harmonic Minor',
      description: 'The grand conservatory test: sweeping tide, narrow corridors, and dramatic harmonic leaps.',
      difficulty: 'Grandmaster',
      maxTiltDeg: 32,
      targetDuration: 4.8,
      swayAmp: 3.3,
      swaySpeed: 1.4,
      mutedBars: [1, 4, 6],
      angleGateEvery: 3,
      bars: makeBars(['D4', 'E4', 'F4', 'G4', 'A4', 'Bb4', 'C#5', 'D5', 'E5', 'F5']),
      sequence: [0, 2, 5, 7, 9, 8, 7, 5, 3, 2, 0, 3, 7, 9, 7, 5, 3, 2, 7, 9, 8, 7],
      starThresholds: [3050, 4550, 6100]
    }
  ];
})(window);

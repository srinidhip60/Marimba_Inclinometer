/* ============================================================================
   MARIMBA INCLINOMETER — Inclined-Plane Physics & Pendulum Dynamics
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});
  const C = MI.CONSTANTS;

  const DEG_TO_RAD = Math.PI / 180;

  function stepTilt(state, input, level, dt) {
    const maxTilt = level.maxTiltDeg || C.DEFAULT_MAX_TILT_DEG;
    const sens = (input.settings && input.settings.tiltSensitivity) || 1;
    const pointerTarget = input.getPointerTargetAngle(maxTilt);

    if (pointerTarget !== null) {
      // Responsive direct drag steering with smooth damping
      const diff = pointerTarget - state.userTiltDeg;
      state.userTiltDeg += diff * Math.min(1, dt * 14);
      state.tiltVelDeg = diff * 6.5;
    } else {
      const dir = input.getTiltDirection();
      if (dir !== 0) {
        const accel = 135 * sens;
        state.tiltVelDeg += dir * accel * dt;
        const maxVel = 62 * sens;
        state.tiltVelDeg = Math.max(-maxVel, Math.min(maxVel, state.tiltVelDeg));
      } else {
        // Gentle leveling drift keeps gameplay poised and predictable
        state.tiltVelDeg *= Math.pow(0.06, dt);
        state.userTiltDeg *= Math.pow(0.72, dt);
        if (Math.abs(state.userTiltDeg) < 0.05 && Math.abs(state.tiltVelDeg) < 0.1) {
          state.userTiltDeg = 0;
        }
      }
      state.userTiltDeg += state.tiltVelDeg * dt;
    }

    if (state.userTiltDeg > maxTilt) {
      state.userTiltDeg = maxTilt;
      state.tiltVelDeg = Math.min(0, state.tiltVelDeg);
    } else if (state.userTiltDeg < -maxTilt) {
      state.userTiltDeg = -maxTilt;
      state.tiltVelDeg = Math.max(0, state.tiltVelDeg);
    }

    // Subtle harmonic counterweight sway in higher stages
    const swayDeg = level.swayAmp
      ? Math.sin(state.elapsed * level.swaySpeed) * level.swayAmp
      : 0;
    state.swayDeg = swayDeg;

    const prevTilt = state.tiltDeg;
    state.tiltDeg = Math.max(-maxTilt - 3, Math.min(maxTilt + 3, state.userTiltDeg + swayDeg));
    state.tiltRad = state.tiltDeg * DEG_TO_RAD;
    state.tiltAngularVel = (state.tiltDeg - prevTilt) / Math.max(0.001, dt);

    // Damped brass plumb-bob pendulum hangs vertically opposite the beam rotation
    const targetBob = -state.tiltRad;
    const bobForce = (targetBob - state.pendulumRad) * 26 - state.pendulumVel * 5.2;
    state.pendulumVel += bobForce * dt;
    state.pendulumRad += state.pendulumVel * dt;

    // Spirit bubble lags behind tilt slightly for authentic liquid-filled tube feel
    const bubbleTarget = Math.max(-1, Math.min(1, state.tiltDeg / maxTilt));
    state.bubblePos += (bubbleTarget - state.bubblePos) * Math.min(1, dt * 8.5);
  }

  function stepBall(ball, state, dt) {
    const events = {
      barImpact: false,
      impactSpeed: 0,
      wallHit: false,
      wallSpeed: 0
    };

    const sinT = Math.sin(state.tiltRad);
    const cosT = Math.cos(state.tiltRad);

    // Tangential and normal gravity components along the tilted marimba beam
    const gParallel = C.GRAVITY * sinT;
    const gNormal = C.GRAVITY * cosT;

    ball.vx += gParallel * dt;

    if (!ball.grounded || ball.y > 0.01) {
      ball.vy -= gNormal * dt;
      ball.vx *= Math.pow(C.AIR_DRAG, dt * 60);
    } else {
      ball.vx *= Math.pow(C.ROLL_FRICTION, dt * 60);
    }

    // Clamp extreme velocities for crisp readability
    ball.vx = Math.max(-720, Math.min(720, ball.vx));
    ball.vy = Math.max(-880, Math.min(820, ball.vy));

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.rotation += (ball.vx * dt) / ball.radius;

    // Surface collision with marimba bars (y = 0)
    if (ball.y <= 0) {
      const impact = -ball.vy;
      ball.y = 0;
      if (impact > 95) {
        events.barImpact = true;
        events.impactSpeed = impact;
        ball.vy = impact * C.BAR_RESTITUTION;
        ball.squash = Math.min(0.32, impact / 1200);
        ball.grounded = false;
      } else {
        ball.vy = 0;
        ball.grounded = true;
      }
    } else {
      ball.grounded = false;
    }

    // Brass end-stop bumper collisions
    const limitX = C.BEAM_HALF_WIDTH - ball.radius - 8;
    if (ball.x < -limitX) {
      ball.x = -limitX;
      const spd = Math.abs(ball.vx);
      ball.vx = spd * C.WALL_BOUNCE;
      if (spd > 130) {
        events.wallHit = true;
        events.wallSpeed = spd;
      }
    } else if (ball.x > limitX) {
      ball.x = limitX;
      const spd = Math.abs(ball.vx);
      ball.vx = -spd * C.WALL_BOUNCE;
      if (spd > 130) {
        events.wallHit = true;
        events.wallSpeed = spd;
      }
    }

    // Relax squash & record motion trail
    ball.squash *= Math.pow(0.002, dt);
    ball.trail.push({ x: ball.x, y: ball.y + ball.radius });
    if (ball.trail.length > 18) ball.trail.shift();

    return events;
  }

  MI.physics = {
    stepTilt,
    stepBall
  };
})(window);

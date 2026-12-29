/* ============================================================================
   MARIMBA INCLINOMETER — Centralized Finite State Machine
   Canonical States: MENU, LEVEL_SELECT, GAMEPLAY, PAUSED, VICTORY, GAME_OVER
   ============================================================================ */
(function (global) {
  'use strict';

  const MI = (global.MI = global.MI || {});

  const STATES = Object.freeze({
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    GAMEPLAY: 'GAMEPLAY',
    PAUSED: 'PAUSED',
    VICTORY: 'VICTORY',
    GAME_OVER: 'GAME_OVER'
  });

  // Explicit transition allow-list keeps navigation predictable and bug-free
  const TRANSITIONS = Object.freeze({
    [STATES.MENU]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY
    ],
    [STATES.LEVEL_SELECT]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY
    ],
    [STATES.GAMEPLAY]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY, // Clean restart
      STATES.PAUSED,
      STATES.VICTORY,
      STATES.GAME_OVER
    ],
    [STATES.PAUSED]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY, // Resume or restart
      STATES.PAUSED
    ],
    [STATES.VICTORY]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY  // Replay or next stage
    ],
    [STATES.GAME_OVER]: [
      STATES.MENU,
      STATES.LEVEL_SELECT,
      STATES.GAMEPLAY  // Retry stage
    ]
  });

  function isValidState(state) {
    return Object.prototype.hasOwnProperty.call(STATES, state);
  }

  class StateMachine {
    constructor(initialState = STATES.MENU) {
      this.current = isValidState(initialState) ? initialState : STATES.MENU;
      this.previous = null;
      this.history = [];
      this.listeners = new Set();
      this.enterHandlers = new Map();
      this.exitHandlers = new Map();
    }

    getState() {
      return this.current;
    }

    getPreviousState() {
      return this.previous;
    }

    is(state) {
      return this.current === state;
    }

    canTransition(nextState) {
      if (!isValidState(nextState)) return false;
      const allowed = TRANSITIONS[this.current] || [];
      return allowed.includes(nextState);
    }

    onEnter(state, handler) {
      if (!isValidState(state) || typeof handler !== 'function') return;
      if (!this.enterHandlers.has(state)) this.enterHandlers.set(state, []);
      this.enterHandlers.get(state).push(handler);
    }

    onExit(state, handler) {
      if (!isValidState(state) || typeof handler !== 'function') return;
      if (!this.exitHandlers.has(state)) this.exitHandlers.set(state, []);
      this.exitHandlers.get(state).push(handler);
    }

    subscribe(listener) {
      if (typeof listener !== 'function') return () => {};
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }

    transition(nextState, payload = {}) {
      if (!this.canTransition(nextState)) {
        if (global.console && global.console.warn) {
          global.console.warn(`[StateMachine] Blocked transition: ${this.current} -> ${nextState}`);
        }
        return false;
      }

      const prevState = this.current;
      const meta = Object.assign({ reason: 'transition' }, payload);

      // Run exit hooks for previous state
      const exits = this.exitHandlers.get(prevState) || [];
      for (let i = 0; i < exits.length; i++) {
        exits[i](nextState, meta);
      }

      this.previous = prevState;
      this.current = nextState;
      this.history.push({ from: prevState, to: nextState, reason: meta.reason, at: Date.now() });
      if (this.history.length > 24) this.history.shift();

      // Run enter hooks for next state
      const enters = this.enterHandlers.get(nextState) || [];
      for (let i = 0; i < enters.length; i++) {
        enters[i](prevState, meta);
      }

      // Notify subscribers (UI controller, analytics, audio, etc.)
      this.listeners.forEach((fn) => fn(nextState, prevState, meta));
      return true;
    }

    forceReset(state = STATES.MENU) {
      this.previous = this.current;
      this.current = isValidState(state) ? state : STATES.MENU;
      this.listeners.forEach((fn) => fn(this.current, this.previous, { reason: 'reset' }));
    }
  }

  MI.STATES = STATES;
  MI.STATE_TRANSITIONS = TRANSITIONS;
  MI.StateMachine = StateMachine;
})(window);

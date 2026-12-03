import { describe, expect, it } from "vitest";
import type { TimeBankState } from "../types/timeBank";
import {
  createInitialTimeBankState,
  timeBankReducer,
} from "./timeBankReducer";

describe('TIMER_CONTROLS', () => {
  it('starts a paused timer without changing its remaining time', () => {
    const state = createInitialTimeBankState();

    expect(timeBankReducer(state, { type: 'START_TIMER' })).toEqual({
      ...state,
      isRunning: true,
    });
  });

  it('pauses a running timer without changing its remaining time', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      isRunning: true,
      remainingSeconds: 12 * 60,
    };

    expect(timeBankReducer(state, { type: 'PAUSE_TIMER' })).toEqual({
      ...state,
      isRunning: false,
    });
  });

  it('ticks a running timer down by one second', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      isRunning: true,
      remainingSeconds: 10,
    };

    expect(timeBankReducer(state, { type: 'TICK_TIMER' })).toEqual({
      ...state,
      remainingSeconds: 9,
    });
  });

  it('does not tick a paused timer', () => {
    const state = createInitialTimeBankState();

    expect(timeBankReducer(state, { type: 'TICK_TIMER' })).toBe(state);
  });

  it('does not start a timer with no time remaining', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      remainingSeconds: 0,
    };

    expect(timeBankReducer(state, { type: 'START_TIMER' })).toBe(state);
  });

  it('completes focus and deposits its reward on the final tick', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      remainingSeconds: 1,
      isRunning: true,
    };

    expect(timeBankReducer(state, { type: 'TICK_TIMER' })).toEqual({
      ...state,
      mode: 'break',
      sessionNumber: 2,
      remainingSeconds: 0,
      isRunning: false,
      bankSeconds: state.config.shortBreakMinutes * 60,
      canUseBank: true,
    });
  });

  it('ends a break paused and loads the saved focus time when available', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 1,
      isRunning: true,
      bankSeconds: 3 * 60,
      savedFocusSeconds: 12 * 60,
      canUseBank: false,
    };

    expect(timeBankReducer(state, { type: 'TICK_TIMER' })).toEqual({
      ...state,
      mode: 'focus',
      remainingSeconds: 12 * 60,
      isRunning: false,
      savedFocusSeconds: 0,
      canUseBank: false,
    });
  });

  it('ends a break paused and loads a full focus duration when no time was saved', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 1,
      isRunning: true,
      bankSeconds: 3 * 60,
      savedFocusSeconds: 0,
      canUseBank: false,
    };

    expect(timeBankReducer(state, { type: 'TICK_TIMER' })).toEqual({
      ...state,
      mode: 'focus',
      remainingSeconds: state.config.focusMinutes * 60,
      isRunning: false,
      savedFocusSeconds: 0,
      canUseBank: false,
    });
  });
});

describe('START_BREAK', () => {
  it('uses the entire bank when no withdrawal amount is specified', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 0,
      bankSeconds: 15 * 60,
    };

    const next = timeBankReducer(state, { type: 'START_BREAK' });

    expect(next.mode).toBe('break');
    expect(next.remainingSeconds).toBe(15 * 60);
    expect(next.bankSeconds).toBe(0);
  });

  it('withdraws bank mid-focus, saves remaining focus, and locks bank access', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'focus',
      remainingSeconds: 20 * 60,
      isRunning: true,
      bankSeconds: 15 * 60,
      canUseBank: true,
    };

    const next = timeBankReducer(state, { type: 'START_BREAK' });

    expect(next).toEqual({
      ...state,
      mode: 'break',
      isRunning: true,
      remainingSeconds: 15 * 60,
      bankSeconds: 0,
      savedFocusSeconds: 20 * 60,
      canUseBank: false,
    });
  });

  it('withdraws the selected amount from the bank to start a break', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 0,
      bankSeconds: 15 * 60,
    };

    const next = timeBankReducer(state, {
      type: 'START_BREAK',
      seconds: 5 * 60,
    });

    expect(next).toEqual({
      ...state,
      mode: 'break',
      remainingSeconds: 5 * 60,
      isRunning: true,
      bankSeconds: 10 * 60,
      savedFocusSeconds: 0,
      canUseBank: false,
    });
  });

  it('returns unused time after a partial mid-focus withdrawal', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      isRunning: true,
      bankSeconds: 30 * 60,
      canUseBank: true,
    }

    const next = timeBankReducer(state, { type: "START_BREAK", seconds: 7 * 60 })

    expect(next).toEqual({
      ...state,
      mode: 'break',
      remainingSeconds: 7 * 60,
      isRunning: true,
      bankSeconds: 23 * 60,
      savedFocusSeconds: state.remainingSeconds,
      canUseBank: false,
    })
  });

  it('ignores a withdrawal that exceeds the bank balance', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      bankSeconds: 5 * 60,
    };

    expect(
      timeBankReducer(state, {
        type: 'START_BREAK',
        seconds: 6 * 60,
      }),
    ).toBe(state);
  });

  it('ignores START_BREAK when locked (canUseBank: false) or not in focus mode', () => {
    const lockedState: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'focus',
      remainingSeconds: 20 * 60,
      bankSeconds: 10 * 60,
      canUseBank: false,
    };
    expect(timeBankReducer(lockedState, { type: 'START_BREAK' })).toBe(lockedState);

    const breakState: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 10 * 60,
      bankSeconds: 10 * 60,
      canUseBank: false,
    };
    expect(timeBankReducer(breakState, { type: 'START_BREAK' })).toBe(breakState);
  });
});

describe('COMPLETE_FOCUS', () => {
  it('deposits a short reward, advances the session, and unlocks bank access', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'focus',
      isRunning: true,
      bankSeconds: 2 * 60,
      canUseBank: false,
    };

    const next = timeBankReducer(state, { type: 'COMPLETE_FOCUS' });

    expect(next).toEqual({
      ...state,
      mode: 'break',
      sessionNumber: 2,
      remainingSeconds: 0,
      isRunning: false,
      bankSeconds: 17 * 60,
      savedFocusSeconds: 0,
      canUseBank: true,
    });
  });

  it('holds the final session and deposits a short reward when strict hold is enabled', () => {
    const config = {
      ...createInitialTimeBankState().config,
      strictHold: true,
    };
    const state: TimeBankState = {
      ...createInitialTimeBankState(config),
      mode: 'focus',
      sessionNumber: config.sessionsPerSet,
      isRunning: true,
      bankSeconds: 1,
    };

    const next = timeBankReducer(state, { type: 'COMPLETE_FOCUS' });

    expect(next.sessionNumber).toBe(config.sessionsPerSet);
    expect(next.bankSeconds).toBe(1 + config.shortBreakMinutes * 60);
  });

  it('holds the final session when the long reward would add only a short break amount', () => {
    const config = createInitialTimeBankState().config;
    const state: TimeBankState = {
      ...createInitialTimeBankState(config),
      mode: 'focus',
      sessionNumber: config.sessionsPerSet,
      isRunning: true,
      bankSeconds: (config.longBreakMinutes - config.shortBreakMinutes) * 60,
    };

    const next = timeBankReducer(state, { type: 'COMPLETE_FOCUS' });

    expect(next.sessionNumber).toBe(config.sessionsPerSet);
    expect(next.bankSeconds).toBe(config.longBreakMinutes * 60);
  });

  it('deposits a long reward and resets the final session when enough capacity is available', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'focus',
      sessionNumber: 5,
      isRunning: true,
    };

    const next = timeBankReducer(state, { type: 'COMPLETE_FOCUS' });

    expect(next.sessionNumber).toBe(1);
    expect(next.mode).toBe('break');
    expect(next.isRunning).toBe(false);
    expect(next.bankSeconds).toBe(state.config.longBreakMinutes * 60);
  });
});

describe('SKIP_BREAK', () => {
  it('returns to focus session, autoplays it, and keeps the bank reward and withdrawal eligibility', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 0,
      bankSeconds: 15 * 60,
      savedFocusSeconds: 0,
      canUseBank: true,
    };

    expect(timeBankReducer(state, { type: 'SKIP_BREAK' })).toEqual({
      ...state,
      mode: 'focus',
      remainingSeconds: state.config.focusMinutes * 60,
      isRunning: true,
    });
  });

  it('cannot skip a break after its timer has started', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 5 * 60,
      isRunning: true,
      savedFocusSeconds: 0,
    };

    expect(timeBankReducer(state, { type: 'SKIP_BREAK' })).toBe(state);
  });
});

describe('EXIT_BREAK_EARLY', () => {
  it('returns unused break time to bank and restores savedFocusSeconds on EXIT_BREAK_EARLY', () => {
    const midBreakState: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 10 * 60,
      isRunning: true,
      bankSeconds: 0,
      savedFocusSeconds: 20 * 60,
      canUseBank: false,
    };

    const next = timeBankReducer(midBreakState, { type: 'EXIT_BREAK_EARLY' });

    expect(next).toEqual({
      ...midBreakState,
      mode: 'focus',
      remainingSeconds: 20 * 60,
      bankSeconds: 10 * 60,
      savedFocusSeconds: 0,
      canUseBank: false,
    });
  });

  it('returns unused partial-break time without exceeding the pre-break bank balance', () => {
    const bankState: TimeBankState = {
      ...createInitialTimeBankState(),
      remainingSeconds: 20 * 60,
      sessionNumber: 2,
      bankSeconds: 15 * 60,
      canUseBank: true,
    };
    const breakState = timeBankReducer(bankState, {
      type: 'START_BREAK',
      seconds: 5 * 60,
    });
    const partiallyUsedBreakState = {
      ...breakState,
      remainingSeconds: 2 * 60,
    };

    const next = timeBankReducer(partiallyUsedBreakState, { type: 'EXIT_BREAK_EARLY' });

    expect(next).toEqual({
      ...partiallyUsedBreakState,
      mode: 'focus',
      sessionNumber: 2,
      remainingSeconds: partiallyUsedBreakState.savedFocusSeconds,
      isRunning: true,
      bankSeconds: 12 * 60,
      savedFocusSeconds: 0,
      canUseBank: false,
    });
  });

  it('withdraws bank mid-focus and exit early', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      remainingSeconds: 20 * 60,
      isRunning: true,
      bankSeconds: 30 * 60,
      canUseBank: true,
    }
    const breakMidFocusState = timeBankReducer(state, {
      type: 'START_BREAK',
      seconds: 7 * 60
    })
    const partiallyUsedBreakState = {
      ...breakMidFocusState,
      remainingSeconds: 1 * 60,
    }

    const next = timeBankReducer(partiallyUsedBreakState, { type: "EXIT_BREAK_EARLY" })

    expect(next).toEqual({
      ...state,
      mode: 'focus',
      remainingSeconds: 20 * 60,
      isRunning: true,
      bankSeconds: 24 * 60,
      savedFocusSeconds: 0,
      canUseBank: false,
    })
  })

  it('restores a new full focus seconds if the savedFocusSeconds is empty', () => {
    const state: TimeBankState = {
      ...createInitialTimeBankState(),
      mode: 'break',
      remainingSeconds: 5 * 60,
      savedFocusSeconds: 0,
    }

    const next = timeBankReducer(state, { type: "EXIT_BREAK_EARLY" })

    expect(next).toEqual({
      ...state,
      mode: 'focus',
      remainingSeconds: state.config.focusMinutes * 60,
      isRunning: true,
      bankSeconds: 5 * 60,
      canUseBank: false,
    })
  })
})
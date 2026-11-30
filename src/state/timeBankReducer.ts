import { DEFAULT_CONFIG } from '../config/timeBankConfig';
import {
  capBankSeconds,
  getFocusSecondsAfterBreak,
  getNextSessionNumber,
  shouldHoldFinalSession,
  exitBreakEarly,
} from '../utils/bankMath';
import type {
  TimeBankAction,
  TimeBankConfig,
  TimeBankState,
} from '../types/timeBank';

export function createInitialTimeBankState(
  config: TimeBankConfig = DEFAULT_CONFIG,
): TimeBankState {
  return {
    config,
    mode: 'focus',
    sessionNumber: 1,
    remainingSeconds: config.focusMinutes * 60,
    isRunning: false,
    bankSeconds: 0,
    savedFocusSeconds: 0,
    canUseBank: true,
  };
}

function completeFocus(state: TimeBankState): TimeBankState {
  const shortBreakSeconds = state.config.shortBreakMinutes * 60;
  const longBreakSeconds = state.config.longBreakMinutes * 60;
  const maxBankSeconds = longBreakSeconds;
  const isFinalSession = state.sessionNumber === state.config.sessionsPerSet;
  const longBreakDeposit = capBankSeconds(
    state.bankSeconds,
    longBreakSeconds,
    maxBankSeconds,
  );
  const rewardSeconds =
    isFinalSession &&
    !shouldHoldFinalSession(
      longBreakDeposit.actualAddedSeconds,
      state.config,
    )
      ? longBreakSeconds
      : shortBreakSeconds;
  const rewardDeposit = capBankSeconds(
    state.bankSeconds,
    rewardSeconds,
    maxBankSeconds,
  );

  return {
    ...state,
    sessionNumber: getNextSessionNumber(
      state.sessionNumber,
      rewardDeposit.actualAddedSeconds,
      state.config,
    ),
    remainingSeconds: state.config.focusMinutes * 60,
    isRunning: false,
    bankSeconds: rewardDeposit.nextBankSeconds,
    savedFocusSeconds: 0,
    canUseBank: true,
  };
}

function completeBreak(state: TimeBankState): TimeBankState {
  const nextFocusSeconds = getFocusSecondsAfterBreak(
    state.savedFocusSeconds,
    state.config,
  );

  return {
    ...state,
    mode: 'focus',
    remainingSeconds: nextFocusSeconds,
    isRunning: false,
    savedFocusSeconds: 0,
    canUseBank: false,
  };
}

export function timeBankReducer(
  state: TimeBankState,
  action: TimeBankAction,
): TimeBankState {
  switch (action.type) {
    case 'START_TIMER': {
      if (state.isRunning || state.remainingSeconds <= 0) {
        return state;
      }

      return {
        ...state,
        isRunning: true,
      };
    }

    case 'PAUSE_TIMER': {
      if (!state.isRunning) {
        return state;
      }

      return {
        ...state,
        isRunning: false,
      };
    }

    case 'TICK_TIMER': {
      if (!state.isRunning || state.remainingSeconds <= 0) {
        return state;
      }

      if (state.remainingSeconds > 1) {
        return {
          ...state,
          remainingSeconds: state.remainingSeconds - 1,
        };
      }

      return state.mode === 'focus'
        ? completeFocus(state)
        : completeBreak(state);
    }

    case 'COMPLETE_FOCUS': {
      if (state.mode !== 'focus' || !state.isRunning) {
        return state;
      }

      return completeFocus(state);
    }

    case 'START_BREAK': {
      if (
        state.mode !== 'focus' ||
        state.canUseBank === false
      ) {
        return state;
      }

      const breakSeconds = action.seconds ?? state.bankSeconds;
      if (
        !Number.isInteger(breakSeconds) ||
        breakSeconds <= 0 ||
        breakSeconds > state.bankSeconds
      ) return state;

      return {
        ...state,
        mode: 'break',
        remainingSeconds: breakSeconds,
        isRunning: true,
        bankSeconds: state.bankSeconds - breakSeconds,
        savedFocusSeconds: state.remainingSeconds,
        canUseBank: false,
      };
    }

    case 'EXIT_BREAK_EARLY': {
      if (state.mode !== 'break') {
        return state;
      }

      const exitResult = exitBreakEarly(
        state.savedFocusSeconds,
        state.config,
      );

      return {
        ...state,
        mode: 'focus',
        bankSeconds: state.bankSeconds + state.remainingSeconds,
        remainingSeconds: exitResult.nextFocusSeconds,
        isRunning: true,
        savedFocusSeconds: exitResult.nextSavedFocusSeconds,
        canUseBank: false,
      };
    }

    default: {
      const _exhaustiveCheck: never = action;
      return _exhaustiveCheck;
    }
  }
}
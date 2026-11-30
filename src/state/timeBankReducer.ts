import { DEFAULT_CONFIG } from '../config/timeBankConfig';
import {
  capBankSeconds,
  getNextSessionNumber,
  withdrawBankForBreak,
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
    savedFocusSeconds: null,
    canUseBank: true,
  };
}

export function timeBankReducer(
  state: TimeBankState,
  action: TimeBankAction,
): TimeBankState {
  switch (action.type) {
    case 'COMPLETE_FOCUS': {
      if (state.mode !== 'focus' || !state.isRunning) {
        return state;
      }

      const shortBreakSeconds = state.config.shortBreakMinutes * 60;
      const longBreakSeconds = state.config.longBreakMinutes * 60;
      const maxBankSeconds = longBreakSeconds;
      const isFinalSession = state.sessionNumber === state.config.sessionsPerSet;
      const longBreakDeposit = capBankSeconds(
        state.bankSeconds,
        longBreakSeconds,
        maxBankSeconds,
      );
      const shouldHoldFinalSession = state.config.strictHold
        ? longBreakDeposit.actualAddedSeconds < longBreakSeconds
        : longBreakDeposit.actualAddedSeconds <= shortBreakSeconds;
      const rewardSeconds =
        isFinalSession && !shouldHoldFinalSession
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
        savedFocusSeconds: null,
        canUseBank: true,
      };
    }

    case 'START_BREAK': {
      if (
        state.mode !== 'focus' ||
        state.isRunning ||
        state.savedFocusSeconds !== null
      ) {
        return state;
      }

      const breakSeconds = action.seconds ?? state.bankSeconds;
      if (
        !Number.isInteger(breakSeconds) ||
        breakSeconds <= 0 ||
        breakSeconds > state.bankSeconds
      ) {
        return state;
      }

      return {
        ...state,
        mode: 'break',
        remainingSeconds: breakSeconds,
        isRunning: true,
        bankSeconds: state.bankSeconds - breakSeconds,
      };
    }

    case 'WITHDRAW_BANK_MID_FOCUS': {
      if (state.mode !== 'focus') {
        return state;
      }

      const withdrawal = withdrawBankForBreak(
        state.bankSeconds,
        state.remainingSeconds,
        state.canUseBank,
      );

      if (!withdrawal) {
        return state;
      }

      return {
        ...state,
        mode: 'break',
        remainingSeconds: withdrawal.breakSeconds,
        isRunning: true,
        bankSeconds: withdrawal.nextBankSeconds,
        savedFocusSeconds: withdrawal.savedFocusSeconds,
        canUseBank: withdrawal.nextCanUseBank,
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
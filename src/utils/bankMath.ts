import type {
  CapBankResult,
  ExitBreakResult,
  TimeBankConfig,
} from '../types/timeBank';

/**
 * Pure bank-cap math: adds `addedSeconds` into `currentBankSeconds`,
 * clamps at `maxBankSeconds`, and reports how many seconds actually fit.
 */
export function capBankSeconds(
  currentBankSeconds: number,
  addedSeconds: number,
  maxBankSeconds: number,
): CapBankResult {
  const safeAdded = Math.max(0, addedSeconds);
  const nextBankSeconds = Math.min(
    maxBankSeconds,
    currentBankSeconds + safeAdded,
  );
  const actualAddedSeconds = Math.max(0, nextBankSeconds - currentBankSeconds);

  return {
    nextBankSeconds,
    actualAddedSeconds,
  };
}

export function shouldHoldFinalSession(
  actualAddedSeconds: number,
  config: TimeBankConfig,
): boolean {
  const longBreakSeconds = config.longBreakMinutes * 60;
  const shortBreakSeconds = config.shortBreakMinutes * 60;

  return config.strictHold
    ? actualAddedSeconds < longBreakSeconds
    : actualAddedSeconds <= shortBreakSeconds;
}

/**
 * Post-focus session progression:
 * 1. Non-final sessions: advances (1 to [sessionsPerSet - 1])
 * 2. Final session (`sessionsPerSet`):
 *    - Opt-in (`holdFinalSessionUntilFullLongBreak: true`): hold if `actualAddedSeconds < longBreakSeconds`.
 *    - Opt-out (`holdFinalSessionUntilFullLongBreak: false`): hold if `actualAddedSeconds <= shortBreakSeconds`.
 */
export function getNextSessionNumber(
  currentSessionNumber: number,
  actualAddedSeconds: number,
  config: TimeBankConfig,
): number {
  const isFinalSession = currentSessionNumber === config.sessionsPerSet;

  if (!isFinalSession) {
    return currentSessionNumber + 1;
  }

  return shouldHoldFinalSession(actualAddedSeconds, config)
    ? config.sessionsPerSet
    : 1;
}

/**
 * Early break exit restores `savedFocusSeconds` for a mid-focus bank break,
 * or starts a fresh focus block for a standard break after finishing a focus session.
 */
export function exitBreakEarly(
  savedFocusSeconds: number | null,
  config: TimeBankConfig,
): ExitBreakResult {
  const isResumedFocus = savedFocusSeconds !== null;
  const nextFocusSeconds = isResumedFocus
    ? savedFocusSeconds
    : config.focusMinutes * 60;

  return {
    nextFocusSeconds,
    nextSavedFocusSeconds: null,
    isResumedFocus,
  };
}
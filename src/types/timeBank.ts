export interface TimeBankConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsPerSet: number;
  strictHold: boolean;
}

export type TimerMode = 'focus' | 'break';

export interface CapBankResult {
  nextBankSeconds: number;
  actualAddedSeconds: number;
}

export interface ExitBreakResult {
  nextFocusSeconds: number;
  nextSavedFocusSeconds: number;
}

export interface TimeBankState {
  config: TimeBankConfig;
  mode: TimerMode;
  sessionNumber: number;
  remainingSeconds: number;
  isRunning: boolean;
  bankSeconds: number;
  savedFocusSeconds: number;
  canUseBank: boolean;
}

export type TimeBankAction =
  | { type: 'START_TIMER' }
  | { type: 'PAUSE_TIMER' }
  | { type: 'TICK_TIMER' }
  | { type: 'COMPLETE_FOCUS' }
  | { type: 'START_BREAK'; seconds?: number }
  | { type: 'SKIP_BREAK' }
  | { type: 'SET_STRICT_HOLD'; strictHold: boolean }
  | { type: 'EXIT_BREAK_EARLY' };
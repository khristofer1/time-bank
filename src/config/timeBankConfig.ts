import type { TimeBankConfig } from "../types/timeBank";

export const DEFAULT_CONFIG: TimeBankConfig = {
  // focusMinutes: 30,
  focusMinutes: .05,
  // shortBreakMinutes: 15,
  shortBreakMinutes: .05,
  // longBreakMinutes: 30,
  longBreakMinutes: .05,
  sessionsPerSet: 5,
  strictHold: false,
};
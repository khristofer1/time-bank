import { expect, it } from "vitest";
import type { TimeBankState } from "../types/timeBank";
import {
  createInitialTimeBankState,
  timeBankReducer,
} from "./timeBankReducer";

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
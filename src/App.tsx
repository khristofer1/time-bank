import { useEffect, useReducer, useRef, useState } from 'react';
import {
  createInitialTimeBankState,
  timeBankReducer,
} from './state/timeBankReducer';
import {
  createBreakAlarmAudio,
  loadBreakAlarmBuffer,
  playBreakAlarm,
} from './utils/breakAlarm';

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function App() {
  const [breakMinutes, setBreakMinutes] = useState('');
  const [alarmError, setAlarmError] = useState<string | null>(null);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const alarmBufferPromiseRef = useRef<Promise<AudioBuffer> | null>(null);
  const moreActionsRef = useRef<HTMLDivElement | null>(null);
  const moreActionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const [state, dispatch] = useReducer(
    timeBankReducer,
    undefined,
    createInitialTimeBankState,
  );

  const previousTimerRef = useRef({
    mode: state.mode,
    isRunning: state.isRunning,
  });

  useEffect(() => {
    if (!state.isRunning) {
      return;
    }

    const intervalId = window.setInterval(() => {
      dispatch({ type: 'TICK_TIMER' });
    }, 1000);

    return () => clearInterval(intervalId);
  }, [state.isRunning]);

  useEffect(() => {
    if (!isMoreActionsOpen) {
      return;
    }

    function handlePointerDown(event: PointerEvent): void {
      if (
        event.target instanceof Node &&
        !moreActionsRef.current?.contains(event.target)
      ) {
        setIsMoreActionsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setIsMoreActionsOpen(false);
        moreActionsButtonRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMoreActionsOpen]);

  useEffect(() => {
    const previousTimer = previousTimerRef.current;
    const timerEndedNaturally =
      previousTimer.isRunning &&
      !state.isRunning &&
      ((previousTimer.mode === 'break' && state.mode === 'focus') ||
        (previousTimer.mode === 'focus' && state.mode === 'break'));

    previousTimerRef.current = {
      mode: state.mode,
      isRunning: state.isRunning,
    };

    if (timerEndedNaturally) {
      if (moreActionsRef.current?.contains(document.activeElement)) {
        moreActionsButtonRef.current?.focus();
      }
      setIsMoreActionsOpen(false);
      const context = audioContextRef.current;
      const bufferPromise = alarmBufferPromiseRef.current;
      if (!context || !bufferPromise) {
        setAlarmError('Start a timer once to enable the alarm.');
        return;
      }

      playBreakAlarm(context, bufferPromise).then(
        () => setAlarmError(null),
        (error: unknown) => {
          setAlarmError(
            error instanceof Error
              ? error.message
              : 'The break alarm could not be played.',
          );
        },
      );
    }
  }, [state.isRunning, state.mode]);

  function prepareAlarmAudio() {
    try {
      const context =
        audioContextRef.current ?? createBreakAlarmAudio();
      audioContextRef.current = context;
      const resumePromise = context.resume();
      const bufferPromise =
        alarmBufferPromiseRef.current ?? loadBreakAlarmBuffer(context);
      alarmBufferPromiseRef.current = bufferPromise;

      void Promise.all([resumePromise, bufferPromise]).then(
        () => setAlarmError(null),
        (error: unknown) => {
          setAlarmError(
            error instanceof Error
              ? error.message
              : 'The break alarm could not be prepared.',
          );
        },
      );
    } catch (error: unknown) {
      setAlarmError(
        error instanceof Error
          ? error.message
          : 'Audio playback could not be enabled.',
      );
    }
  }

  function dispatchTimerAction(action:
    | { type: 'START_TIMER' }
    | { type: 'START_BREAK'; seconds?: number }
    | { type: 'SKIP_BREAK' }
    | { type: 'EXIT_BREAK_EARLY' },
  ) {
    prepareAlarmAudio();
    dispatch(action);
  }

  function closeMoreActionsMenu(): void {
    setIsMoreActionsOpen(false);
    moreActionsButtonRef.current?.focus();
  }

  function startPrimaryTimer(): void {
    setIsMoreActionsOpen(false);

    if (!isPostFocusBreak) {
      dispatchTimerAction({ type: 'START_TIMER' });
    } else {
      dispatchTimerAction({ type: 'START_BREAK' });
    }
  }

  const isPostFocusBreak =
    state.mode === 'break' &&
    state.remainingSeconds === 0 &&
    state.savedFocusSeconds === 0;
  const canWithdrawForBreak =
    state.bankSeconds > 0 &&
    state.canUseBank &&
    (isPostFocusBreak || state.mode === 'focus');
  const color = state.mode === 'break'
    ? {
      text: 'text-cyan-300',
      border: 'border-cyan-400',
      fBorder: 'focus:border-cyan-400',
      title: 'text-cyan-400',
      bg3: 'bg-cyan-300',
      bg3Hover: 'hover:bg-cyan-300',
      bg4: 'bg-cyan-400',
      bg4Hover: 'hover:bg-cyan-400/10',
      accent: 'accent-cyan-400',
    }
    : {
      text: 'text-emerald-300',
      border: 'border-emerald-400',
      fBorder: 'focus:border-emerald-400',
      title: 'text-emerald-400',
      bg3: 'bg-emerald-300',
      bg3Hover: 'hover:bg-emerald-300',
      bg4: 'bg-emerald-400',
      bg4Hover: 'hover:bg-emerald-400/10',
      accent: 'accent-emerald-400',
    };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
      <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-8">
        <header className="mb-8 text-center">
          <p className={`text-sm font-semibold uppercase tracking-[0.25em] ${color.title}`}>
            Time Bank
          </p>
          <ol
            aria-label={`Session ${state.sessionNumber} of ${state.config.sessionsPerSet}`}
            className="mt-4 flex justify-center gap-3"
          >
            {Array.from({ length: state.config.sessionsPerSet }, (_, index) => {
              const sessionNumber = index + 1;
              const isCurrentSession = sessionNumber === state.sessionNumber;
              const isCompletedSession = sessionNumber < state.sessionNumber;
              const status = isCurrentSession
                ? state.mode === 'focus'
                  ? 'current focus session'
                  : 'current break session'
                : isCompletedSession
                  ? 'completed'
                  : 'upcoming';
              const dotColor = isCompletedSession
                ? 'bg-emerald-500'
                : isCurrentSession
                  ? state.mode === 'break'
                    ? `${color.bg4} animate-pulse`
                    : `${color.bg3} animate-pulse`
                  : 'bg-slate-700';

              return (
                <li
                  aria-current={isCurrentSession ? 'step' : undefined}
                  aria-label={`Session ${sessionNumber}: ${status}`}
                  className={`size-4 rounded-full ${dotColor}`}
                  key={sessionNumber}
                />
              );
            })}
          </ol>
          <p className="mt-1 text-slate-400">
            {state.mode === 'focus' ? 'Focus' : 'Break'}
            {state.isRunning ? ' · Running' : ' · Paused'}
          </p>
        </header>

        <p className={`mb-8 text-center font-mono text-7xl font-bold ${color.text}`}>
          {formatTime(state.remainingSeconds)}
        </p>

        <div className="mb-8 rounded-2xl bg-slate-800/70 py-4 text-center">
          <p className="text-sm text-slate-400">Time Bank</p>
          <p className="mt-1 font-mono text-2xl">
            {formatTime(state.bankSeconds)}
          </p>
        </div>

        <div className="flex gap-3">
          <div className="min-w-0 flex-1">
            {state.isRunning ? (
              <button
                className={`w-full rounded-xl ${color.bg4} py-3 font-semibold text-slate-950 transition ${color.bg3Hover}`}
                onClick={() => dispatch({ type: 'PAUSE_TIMER' })}
                type="button"
              >
                Pause
              </button>
            ) : (
              <button
                className={`w-full rounded-xl ${color.bg4} py-3 font-semibold text-slate-950 transition ${color.bg3Hover}`}
                onClick={startPrimaryTimer}
                type="button"
              >
                Start
              </button>
            )}
          </div>

          <div className="relative shrink-0" ref={moreActionsRef}>
            <button
              aria-controls="more-actions-panel"
              aria-expanded={isMoreActionsOpen}
              aria-label="More actions"
              className="grid size-12 place-items-center rounded-xl border border-slate-700 text-slate-200 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-300"
              id="more-actions-button"
              onClick={() => setIsMoreActionsOpen((isOpen) => !isOpen)}
              ref={moreActionsButtonRef}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="size-5"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <circle cx="5" cy="12" r="1.75" />
                <circle cx="12" cy="12" r="1.75" />
                <circle cx="19" cy="12" r="1.75" />
              </svg>
            </button>

            <div
              aria-labelledby="more-actions-button"
              className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-xl"
              hidden={!isMoreActionsOpen}
              id="more-actions-panel"
            >
              <div className="flex flex-col gap-3">
                {isPostFocusBreak && (
                  <button
                    className="rounded-xl border border-slate-700 py-3 font-semibold text-slate-200 transition hover:bg-slate-800"
                    onClick={() => {
                      closeMoreActionsMenu();
                      setBreakMinutes('');
                      dispatchTimerAction({ type: 'SKIP_BREAK' });
                    }}
                    type="button"
                  >
                    Skip break
                  </button>
                )}

                {canWithdrawForBreak && (
                  <>
                    <label className="flex flex-col gap-2 text-sm text-slate-300">
                      Break duration in minutes
                      <input
                        className={`rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 font-mono text-white outline-none ${color.fBorder}`}
                        type="number"
                        min={1}
                        max={state.bankSeconds / 60}
                        value={breakMinutes}
                        onChange={(event) => setBreakMinutes(event.target.value)}
                        aria-describedby="break-duration-help"
                      />
                    </label>
                    <p id="break-duration-help" className="text-xs text-slate-400">
                      Leave blank to use the full bank ({formatTime(state.bankSeconds)}). Fractions round to the nearest second.
                    </p>
                    <button
                      className={`rounded-xl border ${color.border} py-3 font-semibold ${color.text} transition ${color.bg4Hover} disabled:cursor-not-allowed disabled:opacity-40`}
                      disabled={!isValidBreakMinutes(breakMinutes, state.bankSeconds)}
                      onClick={() => {
                        const seconds = breakMinutes.trim()
                          ? Math.round(Number(breakMinutes) * 60)
                          : undefined;
                        closeMoreActionsMenu();
                        setBreakMinutes('');
                        dispatchTimerAction(
                          seconds === undefined
                            ? { type: 'START_BREAK' }
                            : { type: 'START_BREAK', seconds },
                        );
                      }}
                      type="button"
                    >
                      Start
                    </button>
                  </>
                )}

                {state.mode === 'break' && !isPostFocusBreak && (
                  <button
                    className="rounded-xl border border-slate-700 py-3 font-semibold text-slate-200 transition hover:bg-slate-800"
                    onClick={() => {
                      closeMoreActionsMenu();
                      dispatchTimerAction({ type: 'EXIT_BREAK_EARLY' });
                    }}
                    type="button"
                  >
                    End break early
                  </button>
                )}

                {!isPostFocusBreak &&
                  !canWithdrawForBreak &&
                  state.mode !== 'break' && (
                    <p className="text-sm text-slate-400">
                      No additional actions available.
                    </p>
                  )}
              </div>
            </div>
          </div>
        </div>

        {alarmError && (
          <p className="mt-4 text-sm text-amber-300" role="status">
            {alarmError}
          </p>
        )}

        <fieldset className="mt-8 border-t border-slate-800 pt-6">
          <legend className="mb-3 text-sm font-semibold text-slate-200">
            Session settings
          </legend>
          <label className="flex cursor-pointer gap-3 text-sm text-slate-300">
            <input
              className={`mt-0.5 size-4 ${color.accent}`}
              type="checkbox"
              checked={state.config.strictHold}
              onChange={(event) =>
                dispatch({
                  type: 'SET_STRICT_HOLD',
                  strictHold: event.target.checked,
                })
              }
            />
            <span>
              Strict final-session hold
              <span className="mt-1 block text-xs text-slate-400">
                Hold the final session until the full long-break reward fits in the bank.
              </span>
            </span>
          </label>
        </fieldset>
      </section>
    </main>
  );
}

function isValidBreakMinutes(value: string, bankSeconds: number): boolean {
  if (!value.trim()) {
    return bankSeconds > 0;
  }

  const minutes = Number(value);
  const seconds = minutes * 60;
  const wholeSeconds = Math.round(seconds);

  return (
    Number.isFinite(minutes) &&
    minutes > 0 &&
    wholeSeconds > 0 &&
    wholeSeconds <= bankSeconds
  );
}

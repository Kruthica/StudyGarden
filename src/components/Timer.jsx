import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_PLANT_ID,
  PLANT_STAGES,
  PLANT_TYPES,
  getGrowthStage,
  getPlantById,
  getPlantImagePath,
} from '../config/plants';
import { clearTimerState, loadTimerState, saveTimerState } from '../utils/storage';
import { DEFAULT_TIMER_MODE, TIMER_MODES, formatCountdown } from '../utils/time';

function createIdleTimer(mode = DEFAULT_TIMER_MODE, plantType = DEFAULT_PLANT_ID) {
  const durationMs = TIMER_MODES[mode].durationSeconds * 1000;
  return {
    status: 'idle',
    mode,
    plantType,
    totalMs: durationMs,
    endTime: null,
    remainingMs: durationMs,
  };
}

function getInitialTimer() {
  const saved = loadTimerState();
  if (!saved) {
    return createIdleTimer();
  }
  // If a running timer already finished while the page was closed,
  // initialize as idle and let the mount effect award the completed plant once.
  if (saved.status === 'running' && saved.remainingMs <= 0) {
    return createIdleTimer(saved.mode, saved.plantType);
  }
  return saved;
}

/**
 * Timestamp-accurate focus timer with live plant growth preview.
 * Uses `endTime - Date.now()` so background tab throttling cannot cause drift.
 */
export default function Timer({ onSessionFinish }) {
  const [timer, setTimer] = useState(getInitialTimer);
  const completedRef = useRef(false);

  const finishSession = useCallback(
    (snapshot, outcome) => {
      if (completedRef.current) return;
      completedRef.current = true;

      clearTimerState();
      setTimer(createIdleTimer(snapshot.mode, snapshot.plantType));

      const isCompleted = outcome === 'completed';
      const elapsedSeconds = isCompleted
        ? Math.round(snapshot.totalMs / 1000)
        : Math.max(0, Math.round((snapshot.totalMs - snapshot.remainingMs) / 1000));

      onSessionFinish({
        type: snapshot.plantType,
        stage: isCompleted ? 'full' : 'sprout',
        outcome,
        durationSeconds: elapsedSeconds,
        completedAt: isCompleted
          ? new Date(snapshot.endTime || Date.now()).toISOString()
          : new Date().toISOString(),
      });
    },
    [onSessionFinish]
  );

  // Recover a running session that finished while the tab was closed or refreshing.
  useEffect(() => {
    const saved = loadTimerState();
    if (saved && saved.status === 'running' && saved.remainingMs <= 0) {
      finishSession(saved, 'completed');
    }
  }, [finishSession]);

  // Keep countdown synced with wall-clock time, even across background tabs.
  useEffect(() => {
    if (timer.status !== 'running' || !timer.endTime) {
      return undefined;
    }

    const activeSnapshot = {
      mode: timer.mode,
      plantType: timer.plantType,
      totalMs: timer.totalMs,
      endTime: timer.endTime,
      remainingMs: timer.remainingMs,
    };

    const syncClock = () => {
      const nextRemaining = Math.max(0, activeSnapshot.endTime - Date.now());
      if (nextRemaining <= 0) {
        finishSession(activeSnapshot, 'completed');
      } else {
        setTimer((prev) =>
          prev.status === 'running' ? { ...prev, remainingMs: nextRemaining } : prev
        );
      }
    };

    const intervalId = window.setInterval(syncClock, 250);
    document.addEventListener('visibilitychange', syncClock);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncClock);
    };
  }, [timer.status, timer.endTime, timer.mode, timer.plantType, timer.totalMs, finishSession]);

  // Show remaining time in browser tab title during an active session.
  useEffect(() => {
    if (timer.status === 'running') {
      document.title = `${formatCountdown(timer.remainingMs)} — StudyGarden`;
    } else if (timer.status === 'paused') {
      document.title = `Paused (${formatCountdown(timer.remainingMs)}) — StudyGarden`;
    } else {
      document.title = 'StudyGarden — Study together, grow together';
    }
  }, [timer.status, timer.remainingMs]);

  function handleModeChange(nextMode) {
    if (timer.status !== 'idle') return;
    setTimer(createIdleTimer(nextMode, timer.plantType));
  }

  function handlePlantChange(nextPlantId) {
    if (timer.status !== 'idle') return;
    setTimer((prev) => ({ ...prev, plantType: nextPlantId }));
  }

  function handleStart() {
    completedRef.current = false;
    const durationMs = TIMER_MODES[timer.mode].durationSeconds * 1000;
    const nextState = {
      status: 'running',
      mode: timer.mode,
      plantType: timer.plantType,
      totalMs: durationMs,
      endTime: Date.now() + durationMs,
      remainingMs: durationMs,
    };
    saveTimerState(nextState);
    setTimer(nextState);
  }

  function handlePause() {
    if (timer.status !== 'running' || !timer.endTime) return;
    const remainingMs = Math.max(0, timer.endTime - Date.now());
    if (remainingMs <= 0) {
      finishSession(timer, 'completed');
      return;
    }
    const nextState = {
      status: 'paused',
      mode: timer.mode,
      plantType: timer.plantType,
      totalMs: timer.totalMs,
      endTime: null,
      remainingMs,
    };
    saveTimerState(nextState);
    setTimer(nextState);
  }

  function handleResume() {
    if (timer.status !== 'paused') return;
    completedRef.current = false;
    const nextState = {
      status: 'running',
      mode: timer.mode,
      plantType: timer.plantType,
      totalMs: timer.totalMs,
      endTime: Date.now() + timer.remainingMs,
      remainingMs: timer.remainingMs,
    };
    saveTimerState(nextState);
    setTimer(nextState);
  }

  function handleGiveUp() {
    if (timer.status === 'idle') return;
    const currentRemaining =
      timer.status === 'running' && timer.endTime
        ? Math.max(0, timer.endTime - Date.now())
        : timer.remainingMs;

    completedRef.current = false;
    finishSession({ ...timer, remainingMs: currentRemaining }, 'gave_up');
  }

  const progress =
    timer.status === 'idle'
      ? 0
      : Math.min(1, Math.max(0, (timer.totalMs - timer.remainingMs) / timer.totalMs));
  const currentStage = getGrowthStage(progress);
  const currentPlant = getPlantById(timer.plantType);
  const stageInfo = PLANT_STAGES[currentStage];
  const progressPercent = Math.round(progress * 100);

  return (
    <section className="card timer-card" aria-labelledby="timer-heading">
      <h2 id="timer-heading" className="card-title">
        Focus Timer
      </h2>

      <div className="mode-switch" role="group" aria-label="Session duration">
        {Object.values(TIMER_MODES).map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`mode-btn${timer.mode === preset.id ? ' mode-btn--active' : ''}`}
            onClick={() => handleModeChange(preset.id)}
            disabled={timer.status !== 'idle'}
            aria-pressed={timer.mode === preset.id}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="plant-stage-preview">
        <img
          src={getPlantImagePath(timer.plantType, currentStage)}
          alt={`${currentPlant.name} at ${stageInfo.label} stage`}
          className={`plant-stage-img${
            timer.status === 'running' ? ' plant-stage-img--growing' : ''
          }`}
        />
        <span className="stage-badge" aria-live="polite">
          {currentPlant.name} · {stageInfo.label}
        </span>
      </div>

      <p className="timer-readout" aria-live="off">
        {formatCountdown(timer.remainingMs)}
      </p>

      <div
        className="progress-track"
        role="progressbar"
        aria-label="Session progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPercent}
      >
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      <fieldset className="plant-picker-fieldset">
        <legend className="plant-picker-legend">Choose your plant</legend>
        <div className="plant-picker-grid">
          {PLANT_TYPES.map((plant) => {
            const isSelected = timer.plantType === plant.id;
            return (
              <button
                key={plant.id}
                type="button"
                className={`plant-choice-btn${isSelected ? ' plant-choice-btn--selected' : ''}`}
                onClick={() => handlePlantChange(plant.id)}
                disabled={timer.status !== 'idle'}
                aria-pressed={isSelected}
              >
                <img
                  src={getPlantImagePath(plant.id, 'full')}
                  alt=""
                  className="plant-choice-thumb"
                />
                <span className="plant-choice-name">{plant.name}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="timer-actions">
        {timer.status === 'idle' && (
          <button type="button" className="btn btn-primary" onClick={handleStart}>
            Start Focus
          </button>
        )}

        {timer.status === 'running' && (
          <>
            <button type="button" className="btn btn-secondary" onClick={handlePause}>
              Pause
            </button>
            <button type="button" className="btn btn-terracotta" onClick={handleGiveUp}>
              Give Up
            </button>
          </>
        )}

        {timer.status === 'paused' && (
          <>
            <button type="button" className="btn btn-primary" onClick={handleResume}>
              Resume
            </button>
            <button type="button" className="btn btn-terracotta" onClick={handleGiveUp}>
              Give Up
            </button>
          </>
        )}
      </div>
    </section>
  );
}

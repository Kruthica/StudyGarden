/**
 * Timer presets and formatting helpers.
 */

export const TIMER_MODES = {
  focus: {
    id: 'focus',
    label: '25 min focus',
    durationSeconds: 25 * 60,
  },
  test: {
    id: 'test',
    label: '10 sec test',
    durationSeconds: 10,
  },
};

export const DEFAULT_TIMER_MODE = 'focus';

/**
 * Formats milliseconds into MM:SS (rounding up so 00:00 only shows when truly done).
 */
export function formatCountdown(remainingMs) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats a session length in seconds into a human-readable label.
 */
export function formatDuration(seconds) {
  const safeSeconds = Math.max(0, Math.round(seconds));
  if (safeSeconds < 60) {
    return `${safeSeconds} sec`;
  }
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  if (remainder === 0) {
    return `${minutes} min`;
  }
  return `${minutes} min ${remainder} sec`;
}

/**
 * Formats an ISO timestamp into a friendly local date and time string.
 */
export function formatSessionDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

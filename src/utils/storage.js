import { DEFAULT_VOLUME } from '../config/audio.js';
import { DEFAULT_PLANT_ID, PLANT_STAGES, isValidPlantId } from '../config/plants.js';
import { DEFAULT_TIMER_MODE, TIMER_MODES } from './time.js';

const GARDEN_KEY = 'studygarden_garden_v1';
const TIMER_KEY = 'studygarden_timer_v1';
const VOLUME_KEY = 'studygarden_volume_v1';
const GUEST_MODE_KEY = 'studygarden_guest_mode_v1';
const PENDING_INVITE_KEY = 'studygarden_pending_invite_v1';
const MODE_KEY = 'studygarden_study_mode_v1';

function safeReadJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function safeReadText(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors (e.g., private browsing or full quota) so the app never crashes.
  }
}

function safeWriteText(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors.
  }
}

function safeRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Validates and sanitizes a single saved plant entry.
 * Returns null if the entry is unusable.
 */
function sanitizeGardenEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;

  const id = typeof entry.id === 'string' && entry.id.trim() ? entry.id : null;
  const type = isValidPlantId(entry.type) ? entry.type : DEFAULT_PLANT_ID;
  const stage = PLANT_STAGES[entry.stage] ? entry.stage : 'sprout';
  const outcome = entry.outcome === 'gave_up' ? 'gave_up' : 'completed';
  const durationSeconds =
    typeof entry.durationSeconds === 'number' &&
    Number.isFinite(entry.durationSeconds) &&
    entry.durationSeconds >= 0
      ? entry.durationSeconds
      : 0;

  const parsedDate = new Date(entry.completedAt);
  const completedAt = Number.isNaN(parsedDate.getTime())
    ? new Date().toISOString()
    : parsedDate.toISOString();

  if (!id) return null;

  return {
    id,
    type,
    stage,
    outcome,
    durationSeconds,
    completedAt,
  };
}

/**
 * Loads the saved guest garden array from localStorage, ignoring missing or corrupted data.
 */
export function loadGarden() {
  const parsed = safeReadJson(GARDEN_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.map(sanitizeGardenEntry).filter(Boolean);
}

export function saveGarden(plants) {
  if (!Array.isArray(plants)) return;
  safeWriteJson(GARDEN_KEY, plants);
}

export function clearGuestGarden() {
  safeRemove(GARDEN_KEY);
}

/**
 * Loads an active or paused timer snapshot from localStorage.
 * Returns null if nothing is saved or if data is corrupted.
 */
export function loadTimerState(storageKey = TIMER_KEY) {
  const parsed = safeReadJson(storageKey);
  if (!parsed || typeof parsed !== 'object') return null;

  const status = parsed.status;
  if (status !== 'running' && status !== 'paused') {
    return null;
  }

  const mode = TIMER_MODES[parsed.mode] ? parsed.mode : DEFAULT_TIMER_MODE;
  const plantType = isValidPlantId(parsed.plantType) ? parsed.plantType : DEFAULT_PLANT_ID;

  const totalMs =
    typeof parsed.totalMs === 'number' && Number.isFinite(parsed.totalMs) && parsed.totalMs > 0
      ? parsed.totalMs
      : TIMER_MODES[mode].durationSeconds * 1000;

  if (status === 'running') {
    if (typeof parsed.endTime !== 'number' || !Number.isFinite(parsed.endTime)) {
      return null;
    }
    return {
      status: 'running',
      mode,
      plantType,
      totalMs,
      endTime: parsed.endTime,
      remainingMs: Math.max(0, parsed.endTime - Date.now()),
    };
  }

  if (
    typeof parsed.remainingMs !== 'number' ||
    !Number.isFinite(parsed.remainingMs) ||
    parsed.remainingMs < 0
  ) {
    return null;
  }

  return {
    status: 'paused',
    mode,
    plantType,
    totalMs,
    endTime: null,
    remainingMs: Math.min(totalMs, parsed.remainingMs),
  };
}

export function saveTimerState(timerState, storageKey = TIMER_KEY) {
  if (!timerState || (timerState.status !== 'running' && timerState.status !== 'paused')) {
    clearTimerState(storageKey);
    return;
  }
  safeWriteJson(storageKey, {
    status: timerState.status,
    mode: timerState.mode,
    plantType: timerState.plantType,
    totalMs: timerState.totalMs,
    endTime: timerState.endTime,
    remainingMs: timerState.remainingMs,
  });
}

export function clearTimerState(storageKey = TIMER_KEY) {
  safeRemove(storageKey);
}

export function loadVolume() {
  const parsed = safeReadJson(VOLUME_KEY);
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) {
    return DEFAULT_VOLUME;
  }
  return Math.min(1, Math.max(0, parsed));
}

export function saveVolume(volume) {
  if (typeof volume !== 'number' || !Number.isFinite(volume)) return;
  safeWriteJson(VOLUME_KEY, Math.min(1, Math.max(0, volume)));
}

export function loadGuestModeFlag() {
  return safeReadText(GUEST_MODE_KEY) === 'true';
}

export function saveGuestModeFlag(isGuest) {
  if (isGuest) {
    safeWriteText(GUEST_MODE_KEY, 'true');
  } else {
    safeRemove(GUEST_MODE_KEY);
  }
}

export function loadPendingInvite() {
  const raw = safeReadText(PENDING_INVITE_KEY) || '';
  const digits = raw.replace(/\D/g, '');
  return digits.length === 6 ? digits : '';
}

export function savePendingInvite(code) {
  const digits = String(code || '').replace(/\D/g, '');
  if (digits.length === 6) {
    safeWriteText(PENDING_INVITE_KEY, digits);
  }
}

export function clearPendingInvite() {
  safeRemove(PENDING_INVITE_KEY);
}

export function loadSavedMode() {
  const mode = safeReadText(MODE_KEY);
  return mode === 'solo' || mode === 'together' ? mode : null;
}

export function saveSavedMode(mode) {
  if (mode === 'solo' || mode === 'together') {
    safeWriteText(MODE_KEY, mode);
  } else {
    safeRemove(MODE_KEY);
  }
}

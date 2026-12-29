import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import {
  clearGuestGarden,
  loadGarden,
  loadTimerState,
  saveGarden,
  saveTimerState,
} from '../src/utils/storage.js';

// Each test gets a fresh browser storage substitute. No real user data is read.
beforeEach(() => {
  const data = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: (key) => data.delete(key),
    },
  };
});

afterEach(() => {
  delete globalThis.window;
});

const plant = {
  id: 'guest-1',
  type: 'lavender',
  stage: 'full',
  outcome: 'completed',
  durationSeconds: 10,
  completedAt: '2026-12-01T09:30:00.000Z',
};

test('a guest can save, reload and clear a garden', () => {
  assert.deepEqual(loadGarden(), []);
  saveGarden([plant]);
  assert.deepEqual(loadGarden(), [plant]);
  clearGuestGarden();
  assert.deepEqual(loadGarden(), []);
});

test('malformed JSON does not prevent a subsequent save', () => {
  window.localStorage.setItem('studygarden_garden_v1', '{bad-json');
  assert.deepEqual(loadGarden(), []);
  saveGarden([plant]);
  assert.deepEqual(loadGarden(), [plant]);
});

test('unusable records do not hide other saved plants', () => {
  saveGarden([null, { id: ' ' }, plant]);
  assert.deepEqual(loadGarden(), [plant]);
});

test('a paused timer survives a reload and is cleared when idle', () => {
  const paused = {
    status: 'paused',
    mode: 'test',
    plantType: 'lavender',
    totalMs: 10000,
    remainingMs: 4200,
    endTime: null,
  };
  saveTimerState(paused);
  assert.deepEqual(loadTimerState(), paused);
  saveTimerState({ status: 'idle' });
  assert.equal(loadTimerState(), null);
});

test('guest mode tolerates browsers that block local storage', () => {
  Object.defineProperty(window, 'localStorage', {
    get() {
      throw new Error('Storage unavailable');
    },
  });
  assert.doesNotThrow(() => saveGarden([plant]));
  assert.deepEqual(loadGarden(), []);
  assert.equal(loadTimerState(), null);
});

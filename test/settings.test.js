import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, loadSettings, saveSettings } from '../src/settings.js';

function mockStorage(t, value) {
  const storage = new Map([['unrelated', 'keep']]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  const mock = {
    getItem: key => storage.get(key) ?? value,
    setItem: (key, data) => storage.set(key, data),
    removeItem: key => storage.delete(key)
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: mock });
  return storage;
}

test('preferences round-trip including custom spaces and reset removes only app settings', t => {
  const storage = mockStorage(t, null);
  const settings = {
    width: 200, contrast: 1.7, brightness: -100, charset: 'custom', customCharset: ' . ',
    dither: true, pngScale: 4, gifQuality: 0, invert: true, color: true, compare: true, foreground: '#abcdef', background: '#010203'
  };
  saveSettings(settings);
  assert.deepEqual(loadSettings(), settings);
  saveSettings(null);
  assert.deepEqual(loadSettings(), defaults);
  assert.deepEqual([...storage], [['unrelated', 'keep']]);
});

test('invalid values fall back independently while valid preferences survive', t => {
  mockStorage(t, JSON.stringify({
    width: 201, contrast: 1.43, brightness: '20', charset: 'custom', customCharset: '',
    dither: 1, pngScale: 3, gifQuality: 3, color: 1, compare: 'false', invert: true, foreground: '#fff', background: '#001122'
  }));
  assert.deepEqual(loadSettings(), { ...defaults, invert: true, background: '#001122' });
});

test('malformed storage falls back to defaults', t => {
  mockStorage(t, '{');
  assert.deepEqual(loadSettings(), defaults);
});

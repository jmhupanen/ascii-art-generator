import { CHARSETS } from './charsets.js';

export const gifQualities = [
  { label: 'Small', scale: 0.5, colors: 16, shades: 8 },
  { label: 'Balanced', scale: 0.75, colors: 64, shades: 16 },
  { label: 'Full', scale: 1, colors: 256, shades: 256 }
];

export const defaults = Object.freeze({
  width: 100,
  charset: 'standard',
  customCharset: CHARSETS.standard,
  contrast: 1,
  brightness: 0,
  dither: false,
  pngScale: 1,
  gifQuality: 1,
  invert: false,
  color: false,
  foreground: '#e4e7f5',
  background: '#151932',
  compare: false
});

const storageKey = 'ascii-art-generator.settings';

export function loadSettings() {
  const settings = { ...defaults };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || typeof saved !== 'object') return settings;

    const { width, contrast, brightness, charset, customCharset } = saved;
    if (Number.isInteger(width) && width >= 40 && width <= 200) settings.width = width;
    if (typeof contrast === 'number' && Number.isInteger(contrast * 10) &&
        contrast >= 0.5 && contrast <= 2) settings.contrast = contrast;
    if (Number.isInteger(brightness) && Math.abs(brightness) <= 100) settings.brightness = brightness;
    if (typeof charset === 'string' && Object.hasOwn(CHARSETS, charset)) settings.charset = charset;
    if (typeof customCharset === 'string' && customCharset.length && !/[\r\n\t]/.test(customCharset)) {
      settings.customCharset = customCharset;
      if (charset === 'custom') settings.charset = charset;
    }
    if (Number.isInteger(saved.gifQuality) && gifQualities[saved.gifQuality]) {
      settings.gifQuality = saved.gifQuality;
    }
    if ([1, 2, 4].includes(saved.pngScale)) settings.pngScale = saved.pngScale;
    for (const key of ['dither', 'invert', 'color', 'compare']) {
      if (typeof saved[key] === 'boolean') settings[key] = saved[key];
    }
    for (const key of ['foreground', 'background']) {
      if (typeof saved[key] === 'string' && /^#[0-9a-f]{6}$/i.test(saved[key])) settings[key] = saved[key];
    }
  } catch {
    // Storage may be blocked or contain malformed JSON.
  }
  return settings;
}

export function saveSettings(settings) {
  if (settings?.charset === 'custom' && !settings.customCharset) return;
  try {
    if (settings) localStorage.setItem(storageKey, JSON.stringify(settings));
    else localStorage.removeItem(storageKey);
  } catch {
    // Continue with in-memory settings if storage is unavailable.
  }
}

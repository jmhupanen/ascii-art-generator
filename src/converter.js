import { CHARSETS } from './charsets.js';

// Limit grid size and keep PNG height below 16,384 pixels at 12px per row.
const MAX_ROWS = 1000;
const MAX_CHARACTERS = 60_000; // Allow 3:1 portraits at the maximum width of 200.

export function dimensions(image, width) {
  // The upload thumbnail may be scaled by CSS.
  const sourceWidth = image.naturalWidth ?? image.displayWidth ?? image.width;
  const sourceHeight = image.naturalHeight ?? image.displayHeight ?? image.height;
  const rows = columns => Math.max(1, Math.floor(columns * sourceHeight / sourceWidth / 2));
  const fits = columns => {
    const height = rows(columns);
    return height <= MAX_ROWS && columns * height <= MAX_CHARACTERS;
  };
  if (!Number.isInteger(width) || width < 1 || !fits(1)) {
    throw new RangeError('Image too tall to fit even at one column. Crop the image.');
  }

  // Find the widest grid that fits, accounting for rounding to whole rows.
  let low = 1;
  let high = Math.min(width, MAX_CHARACTERS);
  if (fits(high)) return { width: high, height: rows(high) };
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return { width: low, height: rows(low) };
}

const samples = new WeakMap();

function samplePixels(image, width, height, canvas) {
  const cached = samples.get(canvas);
  if (cached?.image === image && cached.width === width && cached.height === height) {
    return cached.pixels;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  samples.set(canvas, { image, width, height, pixels });
  return pixels;
}

export function convertImage(image, settings, canvas, background, foreground) {
  const { width, height } = dimensions(image, settings.width);
  const characters = settings.charset === 'custom' ? settings.customCharset : CHARSETS[settings.charset];
  if (!characters) throw new RangeError('Enter at least one character.');
  const charset = Array.from(characters);
  const pixels = samplePixels(image, width, height, canvas);
  const rgb = background.match(/\d+/g).map(Number);
  // Border cells absorb diffusion outside the image.
  const stride = width + 2;
  const errors = settings.dither && charset.length > 1
    ? new Float32Array(stride * (height + 1)) : null;
  const lines = [];
  const colors = settings.color ? [] : null;

  for (let y = 0; y < height; y++) {
    let line = '';
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const alpha = pixels[offset + 3] / 255;
      let r = pixels[offset];
      let g = pixels[offset + 1];
      let b = pixels[offset + 2];
      if (alpha > 0 && alpha < 1) {
        r = Math.round(r * alpha + rgb[0] * (1 - alpha));
        g = Math.round(g * alpha + rgb[1] * (1 - alpha));
        b = Math.round(b * alpha + rgb[2] * (1 - alpha));
      }
      line += alpha === 0 ? ' ' : mapCharacter(r, g, b, charset, settings, errors, stride, y * stride + x + 1);
      if (colors) colors.push(`rgb(${r},${g},${b})`);
    }
    lines.push(line);
  }

  return { width, height, lines, colors, background, foreground };
}

function mapCharacter(r, g, b, charset, { contrast, invert, brightness = 0 }, errors, stride, i) {
  // Perceptual luminance (ITU-R BT.601)
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  const adjusted = (luminance / 255 - 0.5) * contrast + 0.5 + brightness / 100;
  const level = Math.max(0, Math.min(1, adjusted));
  const intensity = invert ? 1 - level : level;
  if (errors) {
    const value = intensity * (charset.length - 1) + errors[i];
    const index = Math.max(0, Math.min(charset.length - 1, Math.round(value)));
    const error = (value - index) / 16;
    errors[i + 1] += error * 7;
    errors[i + stride - 1] += error * 3;
    errors[i + stride] += error * 5;
    errors[i + stride + 1] += error;
    return charset[index];
  }
  // Give every character a full brightness interval, including the last.
  return charset[Math.min(Math.floor(intensity * charset.length), charset.length - 1)];
}

export function gridText(grid) {
  return grid.lines.join('\n') + '\n';
}

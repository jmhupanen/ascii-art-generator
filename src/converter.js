import { CHARSETS } from './charsets.js';

// Limit color spans and keep PNG height below 16,384 pixels at 12px per row.
const MAX_ROWS = 1000;
const MAX_CHARACTERS = 60_000; // Allow 3:1 portraits at the maximum width of 200.

export function dimensions(image, width) {
  const height = Math.max(1, Math.floor(width * image.height / image.width / 2));
  if (!Number.isInteger(width) || width < 1 || !Number.isFinite(height) ||
      height > MAX_ROWS || width * height > MAX_CHARACTERS) {
    throw new RangeError(`Maximum ${MAX_ROWS.toLocaleString('en-US')} rows and ${MAX_CHARACTERS.toLocaleString('en-US')} characters. Reduce width or crop the image.`);
  }
  return { width, height };
}

export function convertImage(image, settings, canvas, background, foreground) {
  const { width, height } = dimensions(image, settings.width);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const charset = CHARSETS[settings.charset];
  const rgb = background.match(/\d+/g).map(Number);
  const lines = [];
  const colors = settings.color ? [] : null;

  for (let y = 0; y < height; y++) {
    let line = '';
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const alpha = pixels[offset + 3] / 255;
      if (alpha > 0 && alpha < 1) {
        for (let c = 0; c < 3; c++) {
          pixels[offset + c] = pixels[offset + c] * alpha + rgb[c] * (1 - alpha);
        }
      }

      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      line += alpha === 0 ? ' ' : mapCharacter(r, g, b, charset, settings);
      if (colors) colors.push(`rgb(${r},${g},${b})`);
    }
    lines.push(line);
  }

  return { width, height, lines, colors, background, foreground };
}

function mapCharacter(r, g, b, charset, { contrast, invert }) {
  // Perceptual luminance (ITU-R BT.601)
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  const adjusted = (luminance / 255 - 0.5) * contrast + 0.5;
  const brightness = Math.max(0, Math.min(1, adjusted));
  return charset[Math.floor((invert ? 1 - brightness : brightness) * (charset.length - 1))];
}

export function gridText(grid) {
  return grid.lines.join('\n') + '\n';
}

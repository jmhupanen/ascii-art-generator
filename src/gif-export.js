import { GIFEncoder, quantize, applyPalette } from 'gifenc/dist/gifenc.esm.js';
import { convertImage } from './converter.js';
import { drawGrid } from './renderer.js';
import { defaults, gifQualities } from './settings.js';
import { processGif } from './gif.js';

export async function encodeGif(file, signal, settings, { background, foreground }, onProgress) {
  const { scale, colors, shades } = gifQualities[settings.gifQuality ?? defaults.gifQuality];
  const encoder = GIFEncoder();
  const sample = document.createElement('canvas');
  const output = document.createElement('canvas');
  const reduced = scale < 1 ? document.createElement('canvas') : null;
  const ctx = (reduced ?? output).getContext('2d', { willReadFrequently: true });

  await processGif(file, signal, (frame, { duration, repeat, frameIndex, frameCount }) => {
    const grid = convertImage(frame, settings, sample, background, foreground);
    drawGrid(output, grid, 20);
    // Resize the rendered grid so small exports retain the same glyph spacing.
    const width = Math.round(output.width * scale);
    const height = Math.round(output.height * scale);
    if (reduced) {
      if (reduced.width !== width) reduced.width = width;
      if (reduced.height !== height) reduced.height = height;
      ctx.drawImage(output, 0, 0, width, height);
    }
    const pixels = ctx.getImageData(0, 0, width, height).data;
    // Limit the color histogram for photos. Keep finer shades for text antialiasing.
    const format = settings.color ? 'rgb444' : 'rgb565';
    const palette = quantize(pixels, settings.color ? colors : shades, { format });
    const indices = applyPalette(pixels, palette, format);
    const colorDepth = Math.max(2, Math.ceil(Math.log2(palette.length)));
    encoder.writeFrame(indices, width, height, { palette, colorDepth, delay: duration, repeat });
    if (encoder.bytesView().length >= 64 * 1024 * 1024) {
      throw new RangeError('GIF output exceeds 64 MiB. Lower GIF quality or reduce the width.');
    }
    onProgress(frameIndex + 1, frameCount);
  });
  signal.throwIfAborted();
  encoder.finish();
  return new Blob([encoder.bytesView()], { type: 'image/gif' });
}

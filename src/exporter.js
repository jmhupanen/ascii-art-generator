import { gridText } from './converter.js';

export function copyGrid(grid) {
  return navigator.clipboard.writeText(gridText(grid));
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadText(grid) {
  download(new Blob([gridText(grid)], { type: 'text/plain' }), 'ascii-art.txt');
}

export async function downloadPng(grid) {
  const fontSize = 10;
  const charWidth = fontSize * 0.6;
  const lineHeight = fontSize * 1.2;
  const padding = 20;

  const pngCanvas = document.createElement('canvas');
  pngCanvas.width = Math.ceil(grid.width * charWidth) + padding * 2;
  pngCanvas.height = Math.ceil(grid.height * lineHeight) + padding * 2;

  const pngCtx = pngCanvas.getContext('2d');
  pngCtx.fillStyle = grid.background;
  pngCtx.fillRect(0, 0, pngCanvas.width, pngCanvas.height);
  pngCtx.font = `${fontSize}px "JetBrains Mono", "Courier New", monospace`;
  pngCtx.textBaseline = 'top';

  pngCtx.fillStyle = grid.foreground;
  grid.lines.forEach((line, y) => {
    const top = padding + y * lineHeight;
    if (grid.colors) {
      for (let x = 0; x < grid.width; x++) {
        pngCtx.fillStyle = grid.colors[y * grid.width + x];
        pngCtx.fillText(line[x], padding + x * charWidth, top);
      }
    } else {
      pngCtx.fillText(line, padding, top);
    }
  });

  const blob = await new Promise(resolve => pngCanvas.toBlob(resolve));
  if (!blob) throw new Error('PNG encoding failed');
  download(blob, 'ascii-art.png');
}

import { drawGrid } from './renderer.js';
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
  const pngCanvas = document.createElement('canvas');
  drawGrid(pngCanvas, grid, 20);
  const blob = await new Promise(resolve => pngCanvas.toBlob(resolve));
  if (!blob) throw new Error('PNG encoding failed');
  download(blob, 'ascii-art.png');
}

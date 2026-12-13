import { drawGrid, gridLayout } from './renderer.js';
import { gridText } from './converter.js';

export function copyGrid(grid) {
  return navigator.clipboard.writeText(gridText(grid));
}

export function download(blob, extension, sourceName = '') {
  const stem = sourceName.replace(/\.[^.]*$/, '').trim();
  const filename = `${stem ? stem + '-ascii' : 'ascii-art'}.${extension}`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadText(grid, sourceName) {
  download(new Blob([gridText(grid)], { type: 'text/plain' }), 'txt', sourceName);
}

export async function downloadPng(grid, scale = 1, sourceName) {
  const pngCanvas = document.createElement('canvas');
  drawGrid(pngCanvas, grid, 20 * scale, scale);
  const blob = await new Promise(resolve => pngCanvas.toBlob(resolve));
  if (!blob) throw new Error('PNG encoding failed');
  download(blob, 'png', sourceName);
}

function escapeXml(text) {
  return text.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '�')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function gridSvg(grid) {
  const padding = 20;
  const { width, height, charWidth, lineHeight, fontSize } = gridLayout(grid, padding);
  // Some SVG viewers ignore lists of x coordinates on a text element.
  // Position each cell separately, inheriting the foreground in monochrome.
  const rows = grid.lines.map((line, y) => {
    const content = Array.from(line, (char, x) => {
      const fill = grid.colors ? ` fill="${escapeXml(grid.colors[y * grid.width + x])}"` : '';
      return `<tspan x="${padding + x * charWidth}"${fill}>${escapeXml(char)}</tspan>`;
    }).join('');
    return `<text x="${padding}" y="${padding + y * lineHeight}">${content}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="100%" height="100%" fill="${escapeXml(grid.background)}"/>
<g xml:space="preserve" font-family="monospace" font-size="${fontSize}" dominant-baseline="text-before-edge" fill="${escapeXml(grid.foreground)}">
${rows.join('\n')}
</g>
</svg>`;
}

export function downloadSvg(grid, sourceName) {
  download(new Blob([gridSvg(grid)], { type: 'image/svg+xml;charset=utf-8' }), 'svg', sourceName);
}

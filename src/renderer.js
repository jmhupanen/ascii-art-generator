import { gridText } from './converter.js';

export function renderPreview(output, grid) {
  if (grid.colors) {
    const canvas = output.querySelector('canvas') ?? document.createElement('canvas');
    drawGrid(canvas, grid);
    canvas.style.width = grid.width * 0.6 + 'em';
    canvas.style.height = grid.height * 1.2 + 'em';
    canvas.setAttribute('aria-hidden', 'true');

    // Keep a selectable text layer over the colored glyphs.
    const text = document.createElement('span');
    text.textContent = gridText(grid);
    output.replaceChildren(canvas, text);
  } else {
    output.textContent = gridText(grid);
  }
  scaleAsciiOutput(output, grid);
}

export function scaleAsciiOutput(output, grid) {
  const container = output.parentElement;
  // clientWidth and clientHeight include padding. Fit the grid inside the content box.
  const style = getComputedStyle(container);
  const containerWidth = container.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const containerHeight = container.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);

  const fontSizeByWidth = containerWidth / (grid.width * 0.6);
  // Fractional line heights can round up across rows and create a tiny scrollbar.
  const fontSizeByHeight = (containerHeight - 2) / (grid.height * 1.2);

  const optimalFontSize = Math.min(fontSizeByWidth, fontSizeByHeight);
  const finalFontSize = container.closest?.(':fullscreen, .comparing')
    ? optimalFontSize
    : Math.max(4, Math.min(20, optimalFontSize));

  output.style.fontSize = `${finalFontSize}px`;
}

export function drawGrid(canvas, grid, padding = 0) {
  const fontSize = 10;
  const charWidth = fontSize * 0.6;
  const lineHeight = fontSize * 1.2;

  canvas.width = Math.ceil(grid.width * charWidth) + padding * 2;
  canvas.height = Math.ceil(grid.height * lineHeight) + padding * 2;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = grid.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${fontSize}px "JetBrains Mono", "Courier New", monospace`;
  ctx.textBaseline = 'top';

  ctx.fillStyle = grid.foreground;
  grid.lines.forEach((line, y) => {
    const top = padding + y * lineHeight;
    if (grid.colors) {
      let x = 0;
      for (const character of line) {
        ctx.fillStyle = grid.colors[y * grid.width + x];
        ctx.fillText(character, padding + x * charWidth, top);
        x++;
      }
    } else {
      ctx.fillText(line, padding, top);
    }
  });
}

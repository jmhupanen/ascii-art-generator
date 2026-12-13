import { gridText } from './converter.js';

export function gridSummary({ width, height }, requestedWidth) {
  const label = width < requestedWidth ? 'Auto-fit' : 'Generated';
  return `${label} · ${width} × ${height} · ${(width * height).toLocaleString('en-US')} characters`;
}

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

const fontFamily = '"JetBrains Mono", "Courier New", monospace';

export function gridLayout(grid, padding, scale = 1) {
  const fontSize = 10 * scale;
  const charWidth = 6 * scale;
  const lineHeight = 12 * scale;
  return {
    fontSize, charWidth, lineHeight,
    width: grid.width * charWidth + padding * 2,
    height: grid.height * lineHeight + padding * 2
  };
}

export function drawGrid(canvas, grid, padding = 0, scale = 1) {
  const { width, height, fontSize, charWidth, lineHeight } = gridLayout(grid, padding, scale);
  if (width > 16384 || height > 16384 || width * height > 16_777_216) {
    throw new RangeError('PNG too large. Reduce PNG scale or width, or use SVG.');
  }
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = grid.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `${fontSize}px ${fontFamily}`;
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

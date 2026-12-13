import { gridText } from './converter.js';

export function renderPreview(output, grid) {
  if (grid.colors) {
    const fragment = document.createDocumentFragment();
    let index = 0;
    for (const line of grid.lines) {
      for (const char of line) {
        const span = document.createElement('span');
        span.textContent = char;
        span.style.color = grid.colors[index++];
        fragment.appendChild(span);
      }
      fragment.appendChild(document.createTextNode('\n'));
    }
    output.replaceChildren(fragment);
  } else {
    output.textContent = gridText(grid);
  }
  scaleAsciiOutput(output, grid);
}

export function scaleAsciiOutput(output, grid) {
  const container = output.parentElement;
  const containerWidth = container.clientWidth - 32;
  const containerHeight = container.clientHeight - 32;

  const fontSizeByWidth = containerWidth / (grid.width * 0.6);
  const fontSizeByHeight = containerHeight / (grid.height * 1.2);

  const optimalFontSize = Math.min(fontSizeByWidth, fontSizeByHeight);
  const finalFontSize = Math.max(4, Math.min(20, optimalFontSize));

  output.style.fontSize = `${finalFontSize}px`;
}

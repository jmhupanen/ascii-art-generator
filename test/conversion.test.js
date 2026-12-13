import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARSETS } from '../src/charsets.js';
import { convertImage, dimensions } from '../src/converter.js';
import { drawGrid, gridSummary, renderPreview, scaleAsciiOutput } from '../src/renderer.js';
import { gridSvg, copyGrid, download, downloadText, downloadPng, downloadSvg } from '../src/exporter.js';

const background = 'rgb(20, 40, 60)';
const foreground = 'rgb(228, 231, 245)';
const gray = value => [value, value, value, 255];

function sample(rows, settings = {}) {
  const width = rows[0].length;
  const height = rows.length;
  const image = { width, height: height * 2 };
  const ctx = {
    drawImage(...args) {
      assert.deepEqual(args, [image, 0, 0, width, height]);
    },
    getImageData(...args) {
      assert.deepEqual(args, [0, 0, width, height]);
      return { data: new Uint8ClampedArray(rows.flat(2)) };
    }
  };
  const canvas = { getContext: () => ctx };
  const grid = convertImage(image, { width, charset: 'standard', contrast: 1, ...settings },
    canvas, background, foreground);
  assert.equal(canvas.width, width);
  assert.equal(canvas.height, height);
  return grid;
}

for (const charset of ['simple', 'blocks']) {
  test(`${charset} dithering improves mean column tones on a grayscale ramp`, t => {
    const ramp = Array.from({ length: 32 }, () =>
      Array.from({ length: 128 }, (_, x) => gray(Math.round(x * 255 / 127))));
    const plain = sample(ramp, { charset, color: true });
    const dithered = sample(ramp, { charset, color: true, dither: true });
    assert.deepEqual(dithered.colors, plain.colors);
    const chars = CHARSETS[charset];
    function meanError({ lines, width, height }) {
      let sum = 0;
      for (let x = 0; x < width; x++) {
        const total = lines.reduce((acc, line) => acc + chars.indexOf(line[x]), 0);
        sum += Math.abs(total / height / (chars.length - 1) - ramp[0][x][0] / 255);
      }
      return sum / width;
    }
    t.diagnostic(`Mean absolute error ${meanError(plain).toFixed(4)} → ${meanError(dithered).toFixed(4)}`);
    assert.ok(meanError(dithered) < meanError(plain) / 2);
  });
}

test('dithering leaves transparent cells empty and handles one custom glyph', () => {
  const rows = [[gray(64), [0, 0, 0, 0], gray(64)]];
  const options = { dither: true, charset: 'custom', customCharset: 'A' };
  assert.deepEqual(sample(rows, options).lines, ['A A']);
  assert.deepEqual(sample(rows, { ...options, customCharset: 'AB', invert: true }).lines, ['B B']);
});

test('PNG scales font, spacing and padding together and checks limits before allocation', () => {
  const grid = { width: 2, height: 2, lines: ['AB', 'CD'], colors: ['red','blue','red','blue'] };
  for (const scale of [1, 2, 4]) {
    const calls = [];
    const ctx = { fillRect() {}, fillText(...args) { calls.push(args); } };
    const canvas = { getContext: () => ctx };
    drawGrid(canvas, grid, 20 * scale, scale);
    assert.equal(canvas.width, 52 * scale);
    assert.equal(canvas.height, 64 * scale);
    assert.ok(ctx.font.startsWith(10 * scale + 'px '));
    assert.deepEqual(calls[3], ['D', 26 * scale, 32 * scale]);
  }
  const canvas = {};
  assert.throws(() => drawGrid(canvas, { width: 60, height: 1000 }, 40, 2), /too large/);
  assert.throws(() => drawGrid(canvas, { width: 200, height: 300 }, 80, 4), /too large/);
  assert.deepEqual(canvas, {});
});

test('monochrome SVG positions distant glyphs like color SVG without coordinate lists', () => {
  const grid = { width: 100, height: 1, lines: ['@' + ' '.repeat(98) + '@'], foreground, background };
  const mono = gridSvg(grid);
  const color = gridSvg({ ...grid, colors: Array(grid.width).fill('red') });
  assert.ok(mono.includes('font-family="monospace"'));
  assert.ok(mono.includes('<text x="20" y="20"><tspan x="20">@</tspan>'));
  assert.ok(mono.includes('<tspan x="614">@</tspan></text>'));
  assert.equal(mono, color.replaceAll(' fill="red"', ''));
});

test('SVG preserves spaces, escapes custom text and positions colored Unicode cells', () => {
  const grid = { width: 5, height: 1, lines: [' <&> '], foreground, background };
  const svg = gridSvg(grid);
  assert.ok(svg.includes('xml:space="preserve"'));
  assert.ok(svg.includes('<tspan x="20"> </tspan><tspan x="26">&lt;</tspan>'));
  assert.ok(svg.includes('<tspan x="32">&amp;</tspan><tspan x="38">&gt;</tspan><tspan x="44"> </tspan>'));
  assert.ok(svg.includes(`fill="${foreground}"`));
  assert.ok(svg.includes(`fill="${background}"`));
  const color = gridSvg({ ...grid, lines: ['🞀<&> '], colors: ['red', 'blue', 'green', 'red', 'red'] });
  assert.ok(color.includes('<tspan x="26" fill="blue">&lt;</tspan>'));
  assert.ok(color.includes('viewBox="0 0 70 52"'));
});

// Black, mid-gray and white at normal and low contrast, each with inversion.
const expected = {
  standard: ['@= ', ' +@', '#=:', ':+#'],
  extended: ['$x ', ' n$', 'qx_', '_nq'],
  blocks: ['\u2588\u2592 ', ' \u2592\u2588', '\u2593\u2592\u2591', '\u2591\u2592\u2593'],
  simple: ['#. ', ' .#', '#. ', ' .#']
};

for (const charset of Object.keys(CHARSETS)) {
  test(charset + ' maps black, gray and white across contrast and inversion', () => {
    for (const contrast of [0.5, 1, 2]) {
      for (const invert of [false, true]) {
        const grid = sample([[0, 128, 255].map(gray)], { charset, contrast, invert });
        const index = (contrast === 0.5 ? 2 : 0) + Number(invert);
        assert.deepEqual(grid.lines, [expected[charset][index]]);
      }
    }
  });
}

test('Simple spreads a grayscale ramp evenly across all three characters', () => {
  const ramp = Array.from({ length: 256 }, (_, i) => gray(i));
  const [line] = sample([ramp], { charset: 'simple' }).lines;
  assert.match(line, /^#{85,86}\.{85,86} {85,86}$/);
});

test('high contrast clips shadows and highlights', () => {
  assert.deepEqual(sample([[60, 195].map(gray)], { contrast: 2 }).lines, ['@ ']);
});

test('transparent pixels stay blank and partial alpha blends before mapping', () => {
  const row = [[255, 255, 255, 0], [220, 100, 40, 128]];
  const grid = sample([row], { color: true, invert: true });
  assert.equal(grid.colors[1], 'rgb(120,70,50)');
  assert.deepEqual(grid.lines, [' -']);
  assert.deepEqual(sample([row]).lines, [' *']);
});

test('extreme aspect ratios and inclusive row and character limits', () => {
  assert.deepEqual(dimensions({ width: 4000, height: 50 }, 100), { width: 100, height: 1 });
  const thumbnail = { width: 200, height: 200, naturalWidth: 800, naturalHeight: 400 };
  assert.equal(dimensions(thumbnail, 100).height, 25);
  assert.equal(dimensions({ width: 1, height: 50 }, 40).height, 1000);
  assert.equal(dimensions({ width: 1, height: 3 }, 200).height, 300);
  assert.equal(dimensions({ width: 100, height: 101 }, 101).height, 51);
});

test('output summary shows actual grid dimensions and counts all cells', () => {
  assert.equal(gridSummary({ width: 100, height: 56 }, 100), 'Generated · 100 × 56 · 5,600 characters');
  assert.equal(gridSummary(dimensions({ width: 1, height: 50 }, 100), 100),
    'Auto-fit · 40 × 1000 · 40,000 characters');
});

test('auto-fit chooses the widest grid within both limits', () => {
  assert.deepEqual(dimensions({ width: 20, height: 1001 }, 40), { width: 39, height: 975 });
  assert.deepEqual(dimensions({ width: 100, height: 301 }, 200), { width: 199, height: 299 });
  assert.deepEqual(dimensions({ displayWidth: 1, displayHeight: 2000 }, 100), { width: 1, height: 1000 });
});

test('rejects images that cannot fit a single column before touching the canvas', () => {
  for (const [width, image] of [
    [40, { width: 1, height: 2002 }],
    [100, { width: 0, height: 1 }]
  ]) {
    const canvas = {};
    assert.throws(() => convertImage(image, { width }, canvas), /Crop the image/);
    assert.deepEqual(canvas, {});
  }
});

for (const color of [false, true]) {
  test((color ? 'color' : 'monochrome') + ' exports match the preview', async t => {
    const grid = sample([[0, 128, 255].map(gray), [[220, 100, 40, 128], gray(255), gray(0)]],
      { color, charset: 'blocks' });
    let previewDraws;
    const draws = [];
    const downloads = {};
    const ctx = {
      fillRect(...args) {
        assert.equal(this.fillStyle, background);
        assert.deepEqual(args, previewDraws ? [0, 0, 58, 64] : [0, 0, 18, 24]);
      },
      fillText(text, x, y) {
        draws.push([text, this.fillStyle, x, y]);
      }
    };
    const png = new Blob([], { type: 'image/png' });
    const document = {
      createElement(tag) {
        if (tag === 'span') return { style: {} };
        if (tag === 'canvas') return { style: {}, setAttribute() {}, getContext: () => ctx, toBlob: done => done(png) };
        assert.equal(tag, 'a');
        return { click() { downloads[this.download] = this.href; } };
      }
    };
    let copied;
    t.after(() => {
      delete globalThis.document;
      delete globalThis.getComputedStyle;
      delete navigator.clipboard;
    });
    globalThis.document = document;
    globalThis.getComputedStyle = () => ({
      paddingLeft: '24px', paddingRight: '24px', paddingTop: '24px', paddingBottom: '24px'
    });
    navigator.clipboard = { writeText(text) { copied = text; } };
    t.mock.method(URL, 'createObjectURL', blob => blob);
    t.mock.method(URL, 'revokeObjectURL', () => {});
    const output = {
      parentElement: { clientWidth: 400, clientHeight: 400 },
      style: {},
      querySelector: () => null,
      replaceChildren(canvas, text) { this.textContent = text.textContent; }
    };
    renderPreview(output, grid);
    assert.equal(output.textContent, '\u2588\u2592 \n\u2593 \u2588\n');
    previewDraws = draws.splice(0);
    await copyGrid(grid);
    const sourceName = color ? 'sunset.v2.jpg' : undefined;
    const base = color ? 'sunset.v2-ascii' : 'ascii-art';
    downloadText(grid, sourceName);
    await downloadPng(grid, 1, sourceName);
    downloadSvg(grid, sourceName);
    assert.equal(copied, output.textContent);
    assert.equal(await downloads[base + '.txt'].text(), output.textContent);
    assert.equal(downloads[base + '.png'], png);
    assert.equal(await downloads[base + '.svg'].text(), gridSvg(grid));
    const gif = new Blob([], { type: 'image/gif' });
    download(gif, 'gif', 'My animation.GIF');
    assert.equal(downloads['My animation-ascii.gif'], gif);
    if (color) {
      assert.equal(previewDraws.length, 6);
      assert.deepEqual(draws, previewDraws.map(([char, rgb, x, y]) => [char, rgb, x + 20, y + 20]));
      assert.deepEqual(previewDraws.map(draw => draw[1]), grid.colors);
      assert.equal(previewDraws.map(draw => draw[0]).join(''), grid.lines.join(''));
    } else {
      assert.deepEqual(draws, grid.lines.map((line, i) => [line, foreground, 20, 20 + i * 12]));
    }
  });
}

test('preview fits inside padded dimensions unless limited by the minimum font size', t => {
  const output = { parentElement: { clientWidth: 800, clientHeight: 398 }, style: {} };
  globalThis.getComputedStyle = () => ({
    paddingLeft: '12px', paddingRight: '20px', paddingTop: '24px', paddingBottom: '24px'
  });
  t.after(() => { delete globalThis.getComputedStyle; });

  scaleAsciiOutput(output, { width: 100, height: 50 });
  assert.ok(parseFloat(output.style.fontSize) * 1.2 * 50 < 350);

  output.parentElement.clientWidth = 332;
  scaleAsciiOutput(output, { width: 100, height: 50 });
  assert.equal(output.style.fontSize, '5px');

  scaleAsciiOutput(output, { width: 100, height: 150 });
  assert.equal(output.style.fontSize, '4px');
});

test('sampling depends only on source and dimensions and preserves raw alpha', () => {
  let reads = 0;
  const ctx = {
    drawImage() {},
    getImageData() {
      reads++;
      return { data: new Uint8ClampedArray([220, 100, 40, 128, ...gray(0)]) };
    }
  };
  const canvas = { getContext: () => ctx };
  const image = { width: 1, height: 1 };
  const settings = { width: 1, charset: 'standard', contrast: 1 };
  const convert = (source = image, bg = background) =>
    convertImage(source, settings, canvas, bg, foreground);
  convert();
  Object.assign(settings, { contrast: 2, color: true, invert: true, charset: 'simple' });
  assert.equal(convert().colors[0], 'rgb(120,70,50)');
  assert.equal(convert(image, 'rgb(0,0,0)').colors[0], 'rgb(110,50,20)');
  assert.equal(reads, 1);
  settings.width = 2;
  convert();
  assert.equal(reads, 2);
  convert({ ...image });
  assert.equal(reads, 3);
});

test('custom density order preserves edge spaces and Unicode code points', () => {
  const pixels = [[0, 128, 255].map(gray)];
  const settings = { charset: 'custom', customCharset: ' @ ' };
  assert.deepEqual(sample(pixels, settings).lines, [' @ ']);
  settings.customCharset = '🞀. ';
  assert.deepEqual(sample(pixels, settings).lines, ['🞀. ']);
  settings.customCharset = '';
  assert.throws(() => sample(pixels, settings), /at least one character/);
});

test('brightness shifts luminance after contrast and clips before inversion', () => {
  const pixels = [[0, 128, 255].map(gray)];
  assert.deepEqual(sample(pixels, { brightness: -100 }).lines, ['@@@']);
  assert.deepEqual(sample(pixels, { brightness: 100 }).lines, ['   ']);
  assert.deepEqual(sample(pixels, { brightness: 50, contrast: 0.5, invert: true }).lines, ['#@@']);
});

test('short custom sets use every character across the grayscale ramp', () => {
  const pixels = [Array.from({ length: 256 }, (_, i) => gray(i))];
  const settings = { charset: 'custom', customCharset: 'AB' };
  const expected = 'A'.repeat(128) + 'B'.repeat(128);
  assert.equal(sample(pixels, settings).lines[0], expected);
  assert.equal(sample(pixels, { ...settings, invert: true }).lines[0], 'B'.repeat(128) + 'A'.repeat(128));
  assert.equal(sample(pixels, { ...settings, customCharset: '@#. ' }).lines[0],
    '@'.repeat(64) + '#'.repeat(64) + '.'.repeat(64) + ' '.repeat(64));
});
